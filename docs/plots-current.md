# Phase Current i_q — Reading the Chart

The **Phase Current** chart shows `i_q` — the quadrature (torque-producing) component of the motor's phase current — over time. Of the four charts, this one gives the most direct window into the motor's internal electrical behaviour.

---

## What is i_q?

Field-Oriented Control (FOC) decomposes the stator current into two orthogonal components locked to the spinning rotor field:

| Component | Symbol | Role |
|-----------|--------|------|
| d-axis | i_d | Flux control — held at zero in this simulation (no flux weakening) |
| **q-axis** | **i_q** | **Torque production — directly sets shaft torque** |

The relationship is exact:

```
τ = k_t × i_q
```

This means the `i_q` chart is a torque chart in disguise — but it also reveals the electrical dynamics (current rise time, voltage saturation, current ripple) that the torque trace smooths over.

---

## Reading the Trace

### Take-off peak (see inset)

At launch, back-EMF is zero and the full bus voltage `V_max` is available to drive current through the winding inductance `L` and resistance `R`:

```
di_q/dt = (v_q − R·i_q − k_e·ω) / L
```

Current rises rapidly — the rate set by `L/R` (the electrical time constant). For most BLDC motors `L/R` is in the range 1–20 ms, so the peak is reached within the first few milliseconds.

**Flat top during take-off = voltage saturation.** If the current controller has asked for more current than the bus voltage can deliver, `v_q` is clipped to `V_max` and `i_q` plateaus at a hard ceiling. This is expected and harmless for short bursts. It means the motor is producing its absolute electrical maximum torque.

### Falling back after peak

As speed rises, back-EMF `k_e × ω` builds and subtracts from `v_q`, reducing the net voltage driving the current. `i_q` falls from its peak. The rate of fall mirrors the acceleration of the shaft — they are tightly coupled.

### Steady-state plateau

When speed has settled at `ω_cmd`, `i_q` plateaus at the value needed to sustain the commanded torque against friction and absorber load. This is your **continuous current draw** — the number to check against the motor's datasheet rated current.

!!! warning "Steady-state i_q above rated current"
    If the plateau `i_q` exceeds the motor's rated continuous current, the motor will overheat in sustained operation. The temperature chart will confirm this. Either reduce the torque command, improve cooling (reduce `R_th`), or select a motor with a higher rated current.

---

## Why i_q is the Root Cause of Heat and Efficiency

### Heat

Copper losses scale with the **square** of current:

```
P_copper = i_q² × R
```

Doubling current quadruples heat generation. The rapid temperature rise visible in the take-off transient of the Efficiency & Temperature chart is caused entirely by this `i_q²` spike.

### Efficiency

Low efficiency at launch exists because `i_q` is at its peak while speed (and therefore mechanical output `τ × ω`) is near zero. All that current is generating heat, not motion. As speed builds and `i_q` falls, efficiency rises — the motor converts an increasing fraction of electrical input to mechanical output.

### Torque accuracy

Since `τ = k_t × i_q`, any ripple, noise, or oscillation on the current trace appears as torque ripple. A clean current trace means clean, smooth torque delivery.

---

## Diagnosing Problems from the Current Trace

| Symptom | Likely cause | Try this |
|---------|--------------|----------|
| High flat plateau far above commanded torque | Absorber not holding speed — motor is fighting harder than expected | Check absorber `τ_max` and PID gains |
| Sinusoidal oscillation at steady state | Absorber PI controller oscillating | Reduce `Kp`, then `Ki` |
| Current never peaks at launch | Torque command is below the motor's easy capability | Normal for lightly loaded tests |
| Current spikes repeatedly | Absorber speed controller hunting | Tune PID gains; reduce `Ki` first |
| Plateau i_q = 0 | Motor reached `ω_cmd` with no load torque — frictionless condition | Normal for zero-friction absorber at light load |

---

## Common Questions

**"The i_q chart and the torque chart look identical — why have both?"**  
They are proportional (`τ = k_t × i_q`), but the current chart gives the absolute electrical current value, which you can directly compare to the motor's rated current and calculate heat directly. The torque chart is more physically intuitive; the current chart is more diagnostically useful.

**"My i_q is negative at some point — is that an error?"**  
Negative `i_q` means the motor is in regenerative braking — it is absorbing mechanical power and returning electrical current to the bus. This can occur briefly during deceleration if the absorber suddenly reduces its load. In the current simulation model this is physically correct behaviour.

**"How do I reduce the peak current at launch?"**  
Increase winding inductance `L` (reduces current rise rate) or add a soft-start ramp to the torque command in the test profile config. Higher `L` also reduces steady-state current ripple.
