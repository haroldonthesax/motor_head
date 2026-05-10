# Torque–Speed Curve — Reading the Chart

The **Torque–Speed (T-S) curve** is fundamentally different from the other three charts. It is not a time-domain trace — it is the motor's *performance envelope*: the maximum torque the motor can deliver at each shaft speed.

Think of it as the ceiling. Your actual operating point (from the time-domain run) sits somewhere on or below this curve. If it sits well below, the motor has headroom to spare. If it is near the curve, you are close to the electrical limit.

---

## How the Curve is Generated

The curve is not calculated from a formula — it is computed empirically by the simulator, which means it reflects all the real physics (friction, thermal effects, absorber saturation) rather than an idealised approximation.

1. The speed axis is divided into evenly-spaced operating points from near-stall to ≈ 92 % of no-load speed.
2. At each point, a 3-second simulation is run — the absorber is commanded to hold that exact speed, and the motor is commanded to produce its maximum possible torque.
3. The mean torque over the final 30 % of the run (steady state) is recorded as the achievable torque at that speed.

The result is an envelope that you can trust to reflect your specific motor *and* absorber configuration, not just an idealised motor alone.

---

## Shape of the Curve

### The steep left side — high torque at low speed

Near stall, back-EMF `k_e × ω` is small. Most of the bus voltage `V_max` is available to push current through the winding resistance `R`:

```
i_q ≈ (V_max − k_e × ω) / R
τ   ≈  k_t × i_q
```

At zero speed this gives the *stall torque* = `k_t × V_max / R`. This is the theoretical maximum torque the motor can produce, limited purely by voltage and resistance.

### The falling right side — torque drops at high speed

As speed rises, back-EMF grows. Less voltage is available for current. Torque falls. At the *no-load speed* (`V_max / k_e`), back-EMF exactly equals bus voltage, current falls to zero, and torque reaches zero. This is the right-hand intercept of the curve.

### The shape in between

For a perfect resistive motor the T-S curve would be a perfectly straight line connecting stall torque to no-load speed. Real effects that bend the curve:

| Effect | Where it shows up |
|--------|------------------|
| Stribeck friction | Rounds the low-speed end downward slightly |
| Thermal derating (for long sweeps) | Reduces torque below ideal at all speeds |
| Absorber saturation | Distorts the low-speed end (see below) |

---

## The Stat Card vs the T-S Curve

!!! note "They answer different questions"
    - The **Max Torque stat card** shows the peak torque from your *specific time-domain test run* — what the motor produced under your commanded torque profile. It is controlled by how hard you asked it to work.
    - The **T-S curve** shows the motor's *maximum capability* — what it *could* produce if pushed to its limit at each speed.

If your test profile commanded 3 N·m and the T-S curve shows 18 N·m at that operating speed, the motor has enormous headroom — you are running it at 17 % of its capability. If the stat card and T-S curve are close at your operating speed, you are near the motor's limit.

---

## The Absorber's Role at Low Speed

!!! warning "Low-speed accuracy depends on your absorber"
    At low shaft speeds, the motor can produce very high torques (see the steep left side above). If that torque exceeds the absorber's `τ_max` clamp, the absorber **saturates** — it cannot hold the commanded speed, and the shaft accelerates away from the setpoint.
    
    In that region, the T-S curve point is recorded at whatever speed the system *actually settled at*, not the commanded speed. The left portion of your curve may look compressed or unexpectedly flat if this is happening.
    
    **Fix:** Increase `τ_max` in the Absorber panel to a value large enough to hold the motor at low speed. A good starting point is `τ_max ≥ k_t × V_max / R` (the motor's stall torque).

---

## Using the Curve in Practice

| You want to know | Look at |
|-----------------|---------|
| Can the motor start under load? | Stall torque (left intercept) |
| Maximum no-load speed | Right intercept (where τ → 0) |
| Does my operating point have headroom? | Is your (ω_cmd, τ_cmd) well below the curve? |
| How does changing V_max affect capability? | Edit motor, re-run — curve shifts proportionally |
| Which of two motors is better for my application? | Overlay T-S curves by saving two motors and running each |

---

## Common Questions

**"Why does the curve show torque higher than the max torque stat card?"**  
Because they measure different things. The stat card shows what you *commanded* the motor to produce. The T-S curve shows what it *can* produce if you push it to its maximum. Unless your test profile commands maximum torque, the stat card will always be lower.

**"The left end of my curve looks chopped off or flat — why?"**  
The absorber's `τ_max` is too low for the motor's low-speed torque capability. The absorber saturated and could not hold those speed setpoints. Raise `τ_max` and regenerate the curve.

**"My curve doesn't reach zero torque at the right end."**  
The sweep stops at 92 % of the theoretical no-load speed to avoid numerical instability near the zero-crossing. The actual no-load speed can be estimated as `V_max / k_e` (in rad/s).

**"How do I get a higher stall torque?"**  
Stall torque = `k_t × V_max / R`. Increase `k_t` (choose a higher-torque-constant motor), increase `V_max` (higher bus voltage), or reduce `R` (lower winding resistance). All three shift the entire curve upward.

**"How do I get a higher top speed?"**  
No-load speed = `V_max / k_e`. Reduce `k_e` (lower back-EMF constant — corresponds to a higher KV rating) or increase `V_max`. Note that reducing `k_e` also reduces stall torque if `k_t` is unchanged — there is always a speed-vs-torque trade-off.

!!! tip "Motor selection shortcut"
    Generate the T-S curve first, before running long time-domain simulations. It tells you immediately whether the motor is even capable of reaching your target (ω, τ) operating point. If your target sits above the envelope, no amount of tuning will make it work — you need a different motor or bus voltage.
