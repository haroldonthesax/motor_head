# User Guide

## 1. Motor Setup (left panel)

Fill in the motor parameters from your datasheet, or load a previously saved motor from the **Saved motors** dropdown.

| Field | Description |
|-------|-------------|
| **Motor Name** | A label for your library |
| **k_t** | Torque constant (N·m/A) |
| **k_e** | Back-EMF constant — select **V·s/rad** or **V/krpm** to match your datasheet |
| **V_max** | Maximum supply voltage (V) |

!!! tip "k_e not on the datasheet?"
    For an ideal motor, `k_t` and `k_e` are numerically equal in SI units. If only `k_t` is listed, use the same value for `k_e`.

Click **Save Motor** to store the configuration. It will appear in the **Saved motors** dropdown on future page loads.

---

## 2. Absorber Setup (left panel)

The absorber is the dynamometer load — the machine on the other end of the shaft that absorbs power from the motor under test.

| Field | Description |
|-------|-------------|
| **J_rotor** | Rotor moment of inertia (kg·m²) |
| **τ_max** | Maximum absorber torque (N·m) |
| **Kp / Ki** *(Advanced)* | Speed controller PID gains — controls how aggressively the absorber tracks its speed setpoint |

Click **▸ Advanced (PID gains)** to reveal the PID fields. The defaults (Kp=500, Ki=800) suit a mid-range servo absorber. See the table below for typical values by absorber type.

| Absorber type | J_rotor | τ_max | Kp | Ki |
|---------------|---------|-------|----|----|
| Small eddy-current brake | 0.002 | 5 | 200 | 300 |
| Servo motor (mid-range) | 0.01 | 20 | 500 | 800 |
| Hydraulic (high-power) | 0.5 | 200 | 100 | 150 |
| PM machine (EV/aerospace) | 0.005 | 80 | 1000 | 1500 |

!!! note
    Higher inertia absorbers need lower PID gains. Mismatched gains and inertia will produce oscillation in the speed trace — which is itself a useful diagnostic.

Click **Save Absorber** to store the configuration.

---

## 3. System Overview (centre canvas)

The canvas shows the motor and absorber connected by a shaft. Click either block to jump to and highlight its configuration panel.

---

## 4. Test Profile (right panel)

| Field | Description |
|-------|-------------|
| **Duration** | How long to run the simulation (s) |
| **Torque Command** | Constant torque demand on the motor shaft (N·m) |
| **Speed Command** | Target shaft speed for the absorber controller (rad/s) |

Click **Save Profile** to store it in your library for reuse. Editing any field after loading a saved profile will deselect it so you are never accidentally running a stale configuration.

---

## 5. Running a simulation

1. Ensure a motor and absorber are active (saved or loaded from library)
2. Set or load a test profile
3. Click **Run Simulation**

Results appear below the canvas: a summary of peak speed, peak torque, peak current, average efficiency, and peak temperature, followed by two charts:

- **Torque & Speed** — shaft torque (N·m) and speed (rad/s) vs time
- **Efficiency & Temperature** — electrical-to-mechanical efficiency (%) and winding temperature (°C) vs time
