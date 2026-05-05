from django.urls import path, include
from rest_framework.routers import DefaultRouter
from api.views import MotorViewSet, AbsorberConfigViewSet, TestProfileViewSet, SimulationRunViewSet

router = DefaultRouter()
router.register(r'motors', MotorViewSet, basename='motor')
router.register(r'absorbers', AbsorberConfigViewSet, basename='absorber')
router.register(r'test-profiles', TestProfileViewSet, basename='test-profile')
router.register(r'simulations', SimulationRunViewSet, basename='simulation')

urlpatterns = [
    path('', include(router.urls)),
    path('auth/', include('rest_framework.urls')),
]
