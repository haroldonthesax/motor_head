"""
Dyno simulation engine wrapper
Converts motor + absorber configs to dyno_sim parameters and runs simulations
"""
import numpy as np
from typing import Callable, Dict, Any


def stribeck_friction(omega: float, tau_c: float, tau_s: float, omega_s: float, b_motor: float) -> float:
    """Calculate Stribeck friction torque"""
    if abs(omega) < 1e-9:
        return 0.0
    sc = tau_c + (tau_s - tau_c) * np.exp(-(omega / omega_s)**2)
    return sc * np.sign(omega) + b_motor * omega


def simulate(
    motor_params: Dict[str, float],
    absorber_params: Dict[str, float],
    t_end: float,
    dt: float,
    tau_dut_profile: Callable,
    omega_cmd_profile: Callable,
    T_start: float = 25.0,
) -> Dict[str, np.ndarray]:
    """
    Run dyno simulation with given motor, absorber, and test profiles.

    Args:
        motor_params: Motor parameter dict (k_t, k_e, R, L, J_motor, V_max, N, etc.)
        absorber_params: Absorber dict (J_rotor, Kp_abs, Ki_abs, tau_abs_max)
        t_end: Simulation end time [s]
        dt: Timestep [s]
        tau_dut_profile: Function tau_dut(t) -> torque command
        omega_cmd_profile: Function omega_cmd(t) -> absorber speed command
        T_start: Initial temperature [°C]

    Returns:
        Dict with logged arrays: t, omega, tau_dut, tau_abs, i_q, P_in, P_out, eta, T, R, tau_cap
    """
    # Extract motor parameters
    J_motor = motor_params['J_motor']
    b_motor = motor_params['b_motor']
    tau_c = motor_params['tau_c']
    tau_s = motor_params['tau_s']
    omega_s = motor_params['omega_s']
    R = motor_params['R']
    L = motor_params['L']
    k_t = motor_params['k_t']
    k_e = motor_params['k_e']
    V_max = motor_params['V_max']
    N = motor_params['N']
    eta_f = motor_params['eta_f']
    eta_b = motor_params['eta_b']

    # Current controller gains (fixed)
    Kp_cur = 2.0
    Ki_cur = 100.0

    # Extract absorber parameters
    J_rotor = absorber_params['J_rotor']
    Kp_abs = absorber_params['Kp_abs']
    Ki_abs = absorber_params['Ki_abs']
    tau_abs_max = absorber_params.get('tau_abs_max', 30.0)

    # Thermal model
    R_th = motor_params.get('R_th', 2.0)
    C_th = motor_params.get('C_th', 50.0)
    T_amb = motor_params.get('T_amb', 25.0)
    alpha_cu = motor_params.get('alpha_cu', 0.00393)

    # Total inertia
    J_eff = J_rotor + J_motor * N**2

    # Initialize logging arrays
    t_arr = np.arange(0, t_end, dt)
    n = len(t_arr)

    omega_log = np.zeros(n)
    tau_dut_log = np.zeros(n)
    tau_abs_log = np.zeros(n)
    i_q_log = np.zeros(n)
    P_in_log = np.zeros(n)
    P_out_log = np.zeros(n)
    eta_log = np.zeros(n)
    T_log = np.full(n, T_start)
    R_log = np.full(n, R)
    tau_cap_log = np.zeros(n)

    # State variables
    omega = 0.0
    i_q = 0.0
    integral_c = 0.0
    integral_a = 0.0
    T_motor = T_start

    for i in range(n):
        t_now = t_arr[i]

        # Temperature-dependent winding resistance
        R_now = R * (1.0 + alpha_cu * (T_motor - T_amb))

        # Maximum torque capability
        omega_mot = omega * N
        v_headroom = max(V_max - k_e * omega_mot, 0.0)
        i_q_max_now = v_headroom / R_now if R_now > 0 else 0.0
        tau_cap_now = eta_f * N * k_t * i_q_max_now

        # DUT current controller
        tau_dut_cmd = tau_dut_profile(t_now)
        tau_mot_cmd = tau_dut_cmd / (eta_f * N) if (eta_f * N) > 0 else 0.0
        i_q_cmd = tau_mot_cmd / k_t if k_t > 0 else 0.0

        err_cur = i_q_cmd - i_q
        v_q = np.clip(Kp_cur * err_cur + Ki_cur * integral_c, -V_max, V_max)
        di_q = (v_q - R_now * i_q - k_e * omega_mot) / L if L > 0 else 0.0
        tau_motor = k_t * i_q
        tau_dut_out = eta_f * N * tau_motor

        # Absorber speed controller
        omega_cmd = omega_cmd_profile(t_now)
        err_spd = omega - omega_cmd
        tau_abs_raw = Kp_abs * err_spd + Ki_abs * integral_a
        tau_absorber = np.clip(tau_abs_raw, 0.0, tau_abs_max)

        # Shaft dynamics
        friction = stribeck_friction(omega, tau_c, tau_s, omega_s, b_motor)
        tau_net = tau_dut_out - tau_absorber - friction
        domega = tau_net / J_eff if J_eff > 0 else 0.0

        # Thermal model
        P_copper = i_q**2 * R_now
        P_gear = abs(tau_dut_out * omega) * (1 - eta_f)
        P_total_heat = P_copper + P_gear
        dT = (P_total_heat - (T_motor - T_amb) / R_th) / C_th if C_th > 0 else 0.0

        # Power and efficiency
        P_elec_in = max(v_q * i_q, 0.01)
        P_mech_out = abs(tau_dut_out * omega)
        if P_elec_in > 2.0 and abs(omega) > 0.5 and abs(i_q) > 0.1:
            eta_inst = np.clip(P_mech_out / P_elec_in, 0.0, 1.0)
        else:
            eta_inst = 0.0

        # Log
        omega_log[i] = omega
        tau_dut_log[i] = tau_dut_out
        tau_abs_log[i] = tau_absorber
        i_q_log[i] = i_q
        P_in_log[i] = abs(P_elec_in)
        P_out_log[i] = abs(P_mech_out)
        eta_log[i] = np.clip(eta_inst, 0, 1)
        T_log[i] = T_motor
        R_log[i] = R_now
        tau_cap_log[i] = tau_cap_now

        # Integrate state
        i_q += di_q * dt
        omega += domega * dt
        integral_c += err_cur * dt
        if tau_abs_raw >= 0 or integral_a > 0:
            integral_a += err_spd * dt
        T_motor += dT * dt

    return {
        't': t_arr.tolist(),
        'omega': omega_log.tolist(),
        'tau_dut': tau_dut_log.tolist(),
        'tau_abs': tau_abs_log.tolist(),
        'i_q': i_q_log.tolist(),
        'P_in': P_in_log.tolist(),
        'P_out': P_out_log.tolist(),
        'eta': eta_log.tolist(),
        'T': T_log.tolist(),
        'R': R_log.tolist(),
        'tau_cap': tau_cap_log.tolist(),
    }
