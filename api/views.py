import numpy as np
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.shortcuts import get_object_or_404

from api.models import Motor, AbsorberConfig, TestProfile, SimulationRun
from api.serializers import MotorSerializer, AbsorberConfigSerializer, TestProfileSerializer, SimulationRunSerializer
from dyno.simulator import simulate


class MotorViewSet(viewsets.ModelViewSet):
    """Motor datasheet CRUD and simulation endpoints"""
    serializer_class = MotorSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return Motor.objects.filter(owner=user) | Motor.objects.filter(is_public=True)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        motor = self.get_object()
        if motor.owner != self.request.user:
            return Response({'detail': 'Not authorized'}, status=status.HTTP_403_FORBIDDEN)
        serializer.save()


class AbsorberConfigViewSet(viewsets.ModelViewSet):
    """Absorber configuration CRUD"""
    serializer_class = AbsorberConfigSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return AbsorberConfig.objects.filter(owner=user) | AbsorberConfig.objects.filter(is_public=True)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        absorber = self.get_object()
        if absorber.owner != self.request.user:
            return Response({'detail': 'Not authorized'}, status=status.HTTP_403_FORBIDDEN)
        serializer.save()


class TestProfileViewSet(viewsets.ModelViewSet):
    """Custom test profile CRUD"""
    serializer_class = TestProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return TestProfile.objects.filter(owner=user) | TestProfile.objects.filter(is_public=True)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        profile = self.get_object()
        if profile.owner != self.request.user:
            return Response({'detail': 'Not authorized'}, status=status.HTTP_403_FORBIDDEN)
        serializer.save()


class SimulationRunViewSet(viewsets.ModelViewSet):
    """Simulation run CRUD and execution"""
    serializer_class = SimulationRunSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return SimulationRun.objects.filter(owner=user) | SimulationRun.objects.filter(is_public=True)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=False, methods=['post'])
    def run_simulation(self, request):
        """
        Execute a simulation given motor, absorber, and test profile.

        Request body:
        {
            "motor_id": 1,
            "absorber_id": 1,
            "test_profile_id": 1,
            "name": "My test run"
        }
        """
        motor_id = request.data.get('motor_id')
        absorber_id = request.data.get('absorber_id')
        test_profile_id = request.data.get('test_profile_id')
        name = request.data.get('name', 'Simulation Run')

        # Validate inputs
        motor = get_object_or_404(Motor, id=motor_id, owner=request.user)
        absorber = get_object_or_404(AbsorberConfig, id=absorber_id, owner=request.user)
        test_profile = get_object_or_404(TestProfile, id=test_profile_id, owner=request.user)

        # Create simulation record
        sim = SimulationRun.objects.create(
            owner=request.user,
            motor=motor,
            absorber=absorber,
            test_profile=test_profile,
            name=name,
            status='running'
        )

        try:
            # Extract parameters
            motor_params = {
                'k_t': motor.k_t,
                'k_e': motor.k_e,
                'R': motor.R,
                'L': motor.L,
                'J_motor': motor.J_motor,
                'V_max': motor.V_max,
                'N': motor.N,
                'eta_f': motor.eta_f,
                'eta_b': motor.eta_b,
                'tau_c': motor.tau_c,
                'tau_s': motor.tau_s,
                'omega_s': motor.omega_s,
                'b_motor': motor.b_motor,
                'R_th': motor.R_th,
                'C_th': motor.C_th,
                'T_amb': motor.T_amb,
                'alpha_cu': motor.alpha_cu,
            }

            absorber_params = {
                'J_rotor': absorber.J_rotor,
                'Kp_abs': absorber.Kp_abs,
                'Ki_abs': absorber.Ki_abs,
                'tau_abs_max': absorber.tau_abs_max,
            }

            # Parse test profile config to create callable profiles
            config = test_profile.config

            def tau_profile(t):
                # Extract tau_dut command from config
                if 'tau_sequence' in config:
                    for event in config['tau_sequence']:
                        if event['start'] <= t < event.get('end', float('inf')):
                            return event['value']
                return config.get('tau_constant', 0.0)

            def omega_profile(t):
                # Extract omega_cmd from config
                if 'omega_sequence' in config:
                    for event in config['omega_sequence']:
                        if event['start'] <= t < event.get('end', float('inf')):
                            return event['value']
                return config.get('omega_constant', 5.0)

            # Run simulation
            results = simulate(
                motor_params=motor_params,
                absorber_params=absorber_params,
                t_end=test_profile.duration,
                dt=test_profile.dt,
                tau_dut_profile=tau_profile,
                omega_cmd_profile=omega_profile,
                T_start=motor.T_amb
            )

            # Save results
            sim.status = 'completed'
            sim.results = results
            sim.save()

            return Response(
                SimulationRunSerializer(sim).data,
                status=status.HTTP_201_CREATED
            )

        except Exception as e:
            sim.status = 'failed'
            sim.error_message = str(e)
            sim.save()
            return Response(
                {'detail': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )

    @action(detail=False, methods=['post'])
    def torque_speed_curve(self, request):
        motor_id = request.data.get('motor_id')
        absorber_id = request.data.get('absorber_id')
        n_points = int(request.data.get('n_points', 20))

        motor = get_object_or_404(Motor, id=motor_id, owner=request.user)
        absorber = get_object_or_404(AbsorberConfig, id=absorber_id, owner=request.user)

        motor_params = {
            'k_t': motor.k_t, 'k_e': motor.k_e, 'R': motor.R, 'L': motor.L,
            'J_motor': motor.J_motor, 'V_max': motor.V_max, 'N': motor.N,
            'eta_f': motor.eta_f, 'eta_b': motor.eta_b,
            'tau_c': motor.tau_c, 'tau_s': motor.tau_s, 'omega_s': motor.omega_s,
            'b_motor': motor.b_motor, 'R_th': motor.R_th, 'C_th': motor.C_th,
            'T_amb': motor.T_amb, 'alpha_cu': motor.alpha_cu,
        }
        absorber_params = {
            'J_rotor': absorber.J_rotor, 'Kp_abs': absorber.Kp_abs,
            'Ki_abs': absorber.Ki_abs, 'tau_abs_max': absorber.tau_abs_max,
        }

        omega_max = (motor.V_max / motor.k_e) if motor.k_e > 0 else 200.0
        omega_points = np.linspace(1.0, omega_max * 0.92, n_points)
        tau_max_cmd = motor.k_t * motor.V_max / motor.R * 2.0

        tau_achieved = []
        for omega_cmd in omega_points:
            results = simulate(
                motor_params=motor_params,
                absorber_params=absorber_params,
                t_end=3.0, dt=0.005,
                tau_dut_profile=lambda t: tau_max_cmd,
                omega_cmd_profile=lambda t, o=omega_cmd: o,
                T_start=motor.T_amb,
            )
            n = len(results['tau_dut'])
            tau_ss = float(np.mean(results['tau_dut'][int(0.7 * n):]))
            tau_achieved.append(max(tau_ss, 0.0))

        return Response({'omega': omega_points.tolist(), 'tau': tau_achieved})

    @action(detail=True, methods=['post'])
    def share(self, request, pk=None):
        """Share simulation with other users"""
        sim = self.get_object()
        if sim.owner != request.user:
            return Response({'detail': 'Not authorized'}, status=status.HTTP_403_FORBIDDEN)

        user_ids = request.data.get('user_ids', [])
        for uid in user_ids:
            from django.contrib.auth.models import User
            user = get_object_or_404(User, id=uid)
            sim.shared_with.add(user)

        return Response(SimulationRunSerializer(sim).data)
