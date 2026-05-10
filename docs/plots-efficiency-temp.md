# Efficiency & Temperature — Reading the Chart

The **Efficiency & Temperature** chart tracks the *energy quality* and *thermal health* of the motor over the simulation run.

- **Left axis (amber)** — Instantaneous electrical-to-mechanical efficiency (%)
- **Right axis (red)** — Winding temperature (°C)

---

## Efficiency

Efficiency is computed instantaneously as:

```
η = P_mech_out / P_elec_in = |τ × ω| / (v_q × i_q)
```

It is reported only when the motor is meaningfully loaded (P_in > 2 W, |ω| > 0.5 rad/s, |i_q| > 0.1 A) to suppress the divide-by-near-zero artefact at startup.

### Why efficiency collapses at launch

At zero speed, mechanical output power = `τ × ω = 0` by definition, even though the winding is drawing its peak current and generating maximum heat. For that brief instant the motor is 0 % efficient — every watt of electrical input is dissipated as copper loss. This is not a flaw in the motor or the simulation; it is unavoidable physics for any series-RL back-EMF circuit.

The inset zoom makes this collapse visible as the efficiency trace starts near zero and climbs rapidly once speed builds.

### The efficiency rise and plateau

| Region | Shape | What is happening |
|--------|-------|-------------------|
| Take-off (inset) | Near zero | High current, near-zero speed — almost all input is heat |
| Acceleration | Steep rise | Mechanical power grows faster than I²R losses as speed increases |
| Steady state | Plateau | Motor at its design operating point — this is the number to quote |

The plateau value is the most meaningful efficiency figure. It is the number to compare across motor or operating point configurations.

### What affects the plateau efficiency?

**Winding resistance `R`** is the dominant loss term at low-to-moderate speeds. Halving `R` roughly halves copper losses and lifts efficiency noticeably.

**Back-EMF constant `k_e`** sets the speed at which back-EMF balances the bus voltage. A higher `k_e` means the motor operates with lower current for a given torque at a given speed, reducing I²R losses.

**Operating speed relative to rated speed** — efficiency peaks somewhere in the mid-speed range. Operating near stall (low ω) or near no-load (very low torque) both hurt efficiency.

!!! tip "Comparing operating points"
    Run two simulations with different speed commands and compare the steady-state efficiency plateau. You can quickly find the motor's sweet-spot operating speed without any formula derivation.

---

## Temperature

Temperature is modelled with a lumped thermal circuit:

```
dT/dt = (P_heat − (T − T_amb) / R_th) / C_th

P_heat = i_q² × R_now  +  |τ × ω| × (1 − η_f)
```

### Reading the trace

**Slope (rate of rise)** is set by thermal capacitance `C_th`. A motor with a small thermal mass heats quickly — useful for a compact motor that will be thermally limited.

**Asymptote (where it levels off)** is set by thermal resistance `R_th`:

```
T_steady_state ≈ T_amb + P_heat × R_th
```

A high `R_th` (poor heat path — no heatsink, no airflow) produces a high final temperature. Halving `R_th` (better cooling) halves the temperature rise above ambient.

**Thermal time constant** `τ_th = R_th × C_th` is readable directly from the trace. It is the time to reach ≈ 63 % of the final temperature. Small motors have `τ_th` of seconds; large motors can have `τ_th` of minutes.

### Coupling between temperature and torque

As temperature rises, winding resistance increases:

```
R_now = R × (1 + α_cu × (T − T_amb))
```

This reduces current for the same applied voltage, which reduces available torque. A long-run simulation will show a slow decline in the torque trace (on the Torque & Speed chart) that is directly caused by the temperature rise you see here. This is *thermal derating* — it is real and important for continuous-duty applications.

---

## Common Questions

**"My efficiency plateau is only 60 %. Is that bad?"**  
It depends on the motor and operating point. Small motors with high winding resistance at low speeds commonly plateau in the 50–70 % range. Large motors at rated speed typically achieve 85–95 %. Try raising `V_max` or the speed command to move the operating point up the efficiency curve.

**"Temperature keeps climbing — it hasn't flattened by end of run."**  
The motor has not reached thermal equilibrium. Extend simulation duration until the temperature trace flattens. The asymptote tells you whether the motor will eventually be safe or will thermally runaway.

**"Why does temperature start rising before speed does?"**  
The inset captures this: current flows the instant the torque command steps on (`t = 0.2 s`), generating I²R heat immediately. Speed takes longer to build because of rotor inertia. Heat is instantaneous; acceleration is not.

!!! warning "Temperature still rising at end of run"
    The motor has not reached equilibrium. Extend duration and re-run to find the true steady-state temperature. A motor that never plateaus will eventually fail thermally in continuous operation.

!!! tip "Thermal time constant rule of thumb"
    If your test duration is less than `3 × R_th × C_th` seconds, the temperature trace has not reached 95 % of its final value. Make sure your run is long enough to see the true thermal ceiling.
