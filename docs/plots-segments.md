# Multi-Segment Test Profiles

A **test profile** defines what commands are sent to the motor and absorber over the course of a simulation. By chaining multiple segments, you can recreate real-world drive cycles, step-load tests, speed ramps, and load-drop events — all in a single run.

---

## How Segments Work

Each row in the segment table defines one **step**:

| Column | Meaning |
|--------|---------|
| **t (s)** | The time at which this step becomes active |
| **τ (N·m)** | Torque command sent to the DUT motor from this time onward |
| **ω (r/s)** | Speed setpoint the absorber PI controller tracks from this time onward |

Rows are sorted by `t` automatically when the simulation runs. The last segment stays active until the end of the simulation duration.

**Example — a two-step load test:**

| t (s) | τ (N·m) | ω (r/s) |
|-------|---------|---------|
| 0.0   | 0       | 10      |
| 0.2   | 5       | 10      |
| 6.0   | 10      | 10      |

The motor spins up unloaded for 0.2 s, then a 5 N·m load is applied, and at 6 s the load doubles to 10 N·m. You can read the thermal and efficiency response to each load step directly off the charts.

---

## Common Profile Patterns

### Step load test (default)
Two segments: one at zero torque to allow the motor to reach speed, then a constant load. Good for characterising steady-state efficiency and temperature rise.

| t | τ | ω |
|---|---|---|
| 0.0 | 0 | 5 |
| 0.2 | 3 | 5 |

### Speed sweep at constant torque
Increase the speed command across segments while holding torque constant. Shows how efficiency and current change as back-EMF builds at higher speeds.

| t | τ | ω |
|---|---|---|
| 0.0 | 2 | 5  |
| 3.0 | 2 | 15 |
| 6.0 | 2 | 30 |

### Load ramp (staircase)
Progressive torque loading. Useful for finding the thermal tipping point — the load at which temperature begins to run away rather than plateau.

| t | τ | ω |
|---|---|---|
| 0.0  | 0 | 10 |
| 0.5  | 2 | 10 |
| 5.0  | 5 | 10 |
| 10.0 | 8 | 10 |
| 15.0 | 12| 10 |

### Load drop / regeneration test
Apply a high load then suddenly drop it to zero. The speed trace overshoot and the current trace sign reversal reveal the absorber's dynamic response.

| t | τ | ω |
|---|---|---|
| 0.0 | 0  | 20 |
| 0.2 | 10 | 20 |
| 5.0 | 0  | 20 |

---

## Tips

!!! tip "Always start with t = 0"
    Add a segment at `t = 0` even if it is zero torque. This ensures the motor has time to spin up before load is applied — the take-off transient is more realistic and the inset zoom captures it cleanly.

!!! tip "Make the duration longer than your last segment"
    The simulation runs until **Duration (s)**, not until the last segment. Leave at least 2–3 seconds after your final step so the steady-state response is visible in the charts.

!!! tip "Save interesting profiles to the library"
    Click **Save Profile** before running if you want to recall a specific segment sequence later. Each saved profile stores the full segment table — it will be restored exactly when you load it from the dropdown.

!!! warning "Segments sort by t on run — order in the table doesn't matter"
    If you add a segment at t = 5 before one at t = 2, they will be sorted correctly automatically. However, overlapping start times are not allowed — the last one in the sorted list wins.
