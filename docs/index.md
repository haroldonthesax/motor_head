# MotorHead Dyno Simulator

MotorHead is a web-based dynamometer simulator for BLDC motors using Field-Oriented Control (FOC) principles. It lets you define a motor and absorber from datasheet parameters, configure a test profile, run a simulation, and plot the results — without needing physical hardware.

## What you can do

- **Define motors** from datasheet parameters (torque constant, back-EMF, resistance, inductance, voltage, thermal model)
- **Define absorbers** (dynamometer load) with rotor inertia, torque limit, and speed controller gains
- **Save configurations** to a personal library and recall them for comparison runs
- **Run test profiles** — specify a torque command and speed command over a set duration
- **Visualise results** — torque, speed, phase current, efficiency, and winding temperature over time

## Quick links

- [User Guide](user-guide.md) — step-by-step walkthrough of the interface
- [How the Simulation Works](simulation-explained.md) — the physics and control loops behind the results
