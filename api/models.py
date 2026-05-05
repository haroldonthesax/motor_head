from django.db import models
from django.contrib.auth.models import User
from django.core.validators import MinValueValidator, MaxValueValidator
import json

class Motor(models.Model):
    """Motor datasheet with extracted parameters"""
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='motors')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    # Motor parameters (extracted from datasheet or user-defined)
    k_t = models.FloatField(validators=[MinValueValidator(0)], help_text="Torque constant [N·m/A]")
    k_e = models.FloatField(validators=[MinValueValidator(0)], help_text="Back-EMF constant [V·s/rad]")
    R = models.FloatField(validators=[MinValueValidator(0)], help_text="Winding resistance [Ω]")
    L = models.FloatField(validators=[MinValueValidator(0)], help_text="Winding inductance [H]")
    J_motor = models.FloatField(validators=[MinValueValidator(0)], help_text="Motor inertia [kg·m²]")
    V_max = models.FloatField(validators=[MinValueValidator(0)], help_text="Max supply voltage [V]")

    # Gearbox parameters
    N = models.FloatField(default=1.0, validators=[MinValueValidator(0.1)], help_text="Gear ratio")
    eta_f = models.FloatField(default=0.95, validators=[MinValueValidator(0), MaxValueValidator(1)], help_text="Forward efficiency")
    eta_b = models.FloatField(default=0.90, validators=[MinValueValidator(0), MaxValueValidator(1)], help_text="Backward efficiency")

    # Friction model
    tau_c = models.FloatField(default=0.05, validators=[MinValueValidator(0)], help_text="Coulomb friction torque [N·m]")
    tau_s = models.FloatField(default=0.09, validators=[MinValueValidator(0)], help_text="Static friction torque [N·m]")
    omega_s = models.FloatField(default=1.0, validators=[MinValueValidator(0.01)], help_text="Stribeck velocity [rad/s]")
    b_motor = models.FloatField(default=0.01, validators=[MinValueValidator(0)], help_text="Viscous friction coefficient")

    # Thermal model
    R_th = models.FloatField(default=2.0, validators=[MinValueValidator(0)], help_text="Thermal resistance [°C/W]")
    C_th = models.FloatField(default=50.0, validators=[MinValueValidator(0)], help_text="Thermal capacitance [J/°C]")
    T_amb = models.FloatField(default=25.0, help_text="Ambient temperature [°C]")
    alpha_cu = models.FloatField(default=0.00393, help_text="Copper temp coefficient [1/°C]")
    T_warn = models.FloatField(default=80.0, help_text="Temperature warning threshold [°C]")
    T_limit = models.FloatField(default=120.0, help_text="Thermal limit shutoff [°C]")

    # Metadata
    datasheet_file = models.FileField(upload_to='datasheets/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_public = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} (owner: {self.owner.username})"


class AbsorberConfig(models.Model):
    """Dynamometer absorber (load motor) configuration"""
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='absorber_configs')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    # Absorber parameters
    J_rotor = models.FloatField(default=0.5, validators=[MinValueValidator(0)], help_text="Absorber rotor inertia [kg·m²]")
    Kp_abs = models.FloatField(default=500.0, validators=[MinValueValidator(0)], help_text="Speed controller proportional gain")
    Ki_abs = models.FloatField(default=800.0, validators=[MinValueValidator(0)], help_text="Speed controller integral gain")

    # Control limits
    tau_abs_max = models.FloatField(default=30.0, validators=[MinValueValidator(0)], help_text="Max absorber torque [N·m]")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_public = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} (owner: {self.owner.username})"


class TestProfile(models.Model):
    """Custom test profile definition"""
    TEST_TYPE_CHOICES = [
        ('custom', 'Custom'),
        ('step_torque', 'Torque Step Response'),
        ('torque_speed_curve', 'Torque-Speed Curve'),
        ('efficiency_map', 'Efficiency Map'),
        ('thermal', 'Thermal Test'),
    ]

    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='test_profiles')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    test_type = models.CharField(max_length=50, choices=TEST_TYPE_CHOICES, default='custom')

    # Test parameters stored as JSON for flexibility
    config = models.JSONField(default=dict, help_text="Test configuration (profile data)")

    # Duration
    duration = models.FloatField(default=10.0, validators=[MinValueValidator(0.1)], help_text="Test duration [s]")
    dt = models.FloatField(default=0.001, validators=[MinValueValidator(0.00001)], help_text="Simulation timestep [s]")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_public = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} ({self.test_type}) - {self.owner.username}"


class SimulationRun(models.Model):
    """Results from running a simulation"""
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='simulations')
    motor = models.ForeignKey(Motor, on_delete=models.CASCADE)
    absorber = models.ForeignKey(AbsorberConfig, on_delete=models.CASCADE)
    test_profile = models.ForeignKey(TestProfile, on_delete=models.CASCADE)

    # Metadata
    name = models.CharField(max_length=255, blank=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    # Status
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('running', 'Running'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ]
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    error_message = models.TextField(blank=True)

    # Results (stored as JSON)
    results = models.JSONField(null=True, blank=True)

    # Sharing
    is_public = models.BooleanField(default=False)
    shared_with = models.ManyToManyField(User, related_name='shared_simulations', blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Sim: {self.motor.name} + {self.test_profile.name} @ {self.created_at}"
