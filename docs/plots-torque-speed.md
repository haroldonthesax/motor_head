# Torque & Speed — Reading the Chart

The **Torque & Speed** chart is the primary time-domain view of your simulation. Two signals share a common time axis:

- **Left axis (blue)** — Shaft torque delivered by the DUT motor (N·m)
- **Right axis (purple)** — Shaft angular velocity (rad/s)

---

## The Take-Off Transient

The most information-dense moment is the first fraction of a second — the *take-off transient* shown enlarged in the inset. Here is what happens physically:

### Why there is a torque spike

At `t = 0`, shaft speed `ω = 0`, so back-EMF = `k_e × ω = 0`. The full bus voltage `V_max` appears across the winding resistance `R`, driving peak current `i_q ≈ V_max / R` and therefore peak torque `τ = k_t × i_q`. As the shaft accelerates, back-EMF grows and steals voltage headroom — current falls, and the torque trace drops from its spike toward steady state.

```
At launch:    i_q ≈ V_max / R         → peak torque
Accelerating: i_q ≈ (V_max - k_e·ω) / R → torque falls
Steady state: i_q balanced by load    → torque plateaus
```

### Why the speed ramp has a particular slope

Newton's second law for rotation:

```
dω/dt = τ_net / J_eff
```

where `J_eff = J_motor + J_rotor`. A heavier absorber rotor (high `J_rotor`) gives a shallower, slower ramp. Swap the absorber from a small eddy-current brake to a large flywheel and the ramp will visibly widen. This slope is one of the most direct ways to back-calculate total system inertia from a real dyno test.

| Effect on ramp slope | Change to make |
|----------------------|----------------|
| Steeper (faster) | Reduce `J_rotor` or increase torque command |
| Shallower (slower) | Increase `J_rotor` or reduce torque command |

---

## Steady State

Once the absorber PI controller has settled the speed at `ω_cmd`, both traces flatten. In ideal steady state, motor torque equals absorber load torque plus friction. Watch for:

**Oscillation or ripple** — Absorber `Kp` / `Ki` gains too high for the combined inertia. Halving `Kp` usually cures oscillation without affecting steady-state accuracy.

**Slow downward drift in torque** — Thermal derating at work. Rising winding temperature increases winding resistance `R`, which reduces current and torque. Cross-reference with the temperature trace on the Efficiency & Temperature chart.

**Torque never reaches the commanded value** — Either the motor is hitting a voltage saturation limit (raise `V_max`) or the absorber `τ_max` clamp is too low and the shaft is free-spinning past `ω_cmd`.

---

## Quick Diagnostic Reference

!!! success "Good result"
    Torque peaks cleanly at launch, speed ramps smoothly to `ω_cmd`, both signals settle flat. Steady-state torque matches the test profile command.

!!! warning "Speed overshoot before settling"
    Absorber gains are too aggressive for this inertia. Reduce `Kp` in the Advanced absorber section.

!!! warning "Speed never reaches ω_cmd"
    Motor cannot overcome the load. Check that `τ_max` (absorber) is not too restrictive, or reduce the speed command.

!!! warning "Torque ripple at steady state"
    Absorber PI oscillation. Reduce `Kp`, then `Ki` if needed.
