from rest_framework import serializers
from api.models import Motor, AbsorberConfig, TestProfile, SimulationRun


class MotorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Motor
        fields = [
            'id', 'owner', 'name', 'description',
            'k_t', 'k_e', 'R', 'L', 'J_motor', 'V_max',
            'N', 'eta_f', 'eta_b',
            'tau_c', 'tau_s', 'omega_s', 'b_motor',
            'R_th', 'C_th', 'T_amb', 'alpha_cu', 'T_warn', 'T_limit',
            'datasheet_file', 'created_at', 'updated_at', 'is_public'
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']


class AbsorberConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = AbsorberConfig
        fields = [
            'id', 'owner', 'name', 'description',
            'J_rotor', 'Kp_abs', 'Ki_abs', 'tau_abs_max',
            'created_at', 'updated_at', 'is_public'
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']


class TestProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = TestProfile
        fields = [
            'id', 'owner', 'name', 'description', 'test_type',
            'config', 'duration', 'dt',
            'created_at', 'updated_at', 'is_public'
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'updated_at']


class SimulationRunSerializer(serializers.ModelSerializer):
    motor_name = serializers.CharField(source='motor.name', read_only=True)
    absorber_name = serializers.CharField(source='absorber.name', read_only=True)
    test_profile_name = serializers.CharField(source='test_profile.name', read_only=True)

    class Meta:
        model = SimulationRun
        fields = [
            'id', 'owner', 'motor', 'motor_name',
            'absorber', 'absorber_name',
            'test_profile', 'test_profile_name',
            'name', 'description', 'created_at',
            'status', 'error_message', 'results',
            'is_public', 'shared_with'
        ]
        read_only_fields = ['id', 'owner', 'created_at', 'status', 'error_message', 'results']
