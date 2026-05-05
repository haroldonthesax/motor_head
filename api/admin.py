from django.contrib import admin
from api.models import Motor, AbsorberConfig, TestProfile, SimulationRun


@admin.register(Motor)
class MotorAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'k_t', 'k_e', 'created_at')
    list_filter = ('owner', 'created_at', 'is_public')
    search_fields = ('name', 'description')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(AbsorberConfig)
class AbsorberConfigAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'J_rotor', 'created_at')
    list_filter = ('owner', 'created_at', 'is_public')
    search_fields = ('name', 'description')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(TestProfile)
class TestProfileAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'test_type', 'duration', 'created_at')
    list_filter = ('owner', 'test_type', 'created_at', 'is_public')
    search_fields = ('name', 'description')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(SimulationRun)
class SimulationRunAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'motor', 'status', 'created_at')
    list_filter = ('owner', 'status', 'created_at', 'is_public')
    search_fields = ('name', 'description')
    readonly_fields = ('created_at', 'status', 'error_message')
