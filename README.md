# MotorHead - Dyno Simulator

A Django-based web application for simulating BLDC motors on dynamometers using FOC (Field-Oriented Control) principles. Design motor + dyno systems visually with drag-and-drop, run custom tests, and visualize torque, current, efficiency, and thermal behavior in real-time.

## Features

- **Motor Datasheet Upload & Parsing** — Extract parameters from standard BLDC datasheets
- **Visual System Design** — Drag-and-drop motor + absorber blocks with Fabric.js
- **Custom Test Profiles** — Define torque/speed commands and test sequences
- **Real-time Simulation** — Run FOC motor simulations with thermal derating
- **2D Graphing** — Plot torque, speed, efficiency, temperature, current with Chart.js
- **User Accounts** — Save and share motor configs, test profiles, and results
- **PostgreSQL Backend** — Persistent storage for all simulations

## Tech Stack

- **Backend:** Django 4.2 + Django REST Framework
- **Database:** PostgreSQL
- **Frontend:** Vanilla JS + Fabric.js (canvas) + Chart.js (graphing)
- **Simulation Engine:** NumPy-based FOC motor + dyno simulator

## Quick Start

### Prerequisites
- Python 3.9+
- PostgreSQL 12+
- Node.js (for frontend tooling, optional)

### Setup

1. **Clone the repo**
   ```bash
   git clone https://github.com/haroldonthesax/motor_head.git
   cd motor_head
   ```

2. **Create virtual environment**
   ```bash
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure database** (create `.env`)
   ```env
   SECRET_KEY=your-secret-key-here
   DEBUG=True
   DB_NAME=motorhead
   DB_USER=postgres
   DB_PASSWORD=postgres
   DB_HOST=localhost
   DB_PORT=5432
   ```

5. **Initialize database**
   ```bash
   python manage.py migrate
   python manage.py createsuperuser
   ```

6. **Run dev server**
   ```bash
   python manage.py runserver
   ```

7. **Open in browser**
   - App: http://localhost:8000/
   - Admin: http://localhost:8000/admin/

## Project Structure

```
motor_head/
├── motorhead/          # Django project config
├── api/                # REST API (motors, absorbers, test profiles, simulations)
├── dyno/               # Simulation engine (FOC + dyno physics)
├── templates/          # HTML templates
├── static/
│   └── js/             # Frontend JavaScript
├── manage.py
└── requirements.txt
```

## API Endpoints

### Motors
- `POST /api/motors/` — Create motor
- `GET /api/motors/` — List motors
- `GET /api/motors/{id}/` — Get motor details
- `PATCH /api/motors/{id}/` — Update motor

### Absorbers
- `POST /api/absorbers/` — Create absorber config
- `GET /api/absorbers/` — List absorbers

### Test Profiles
- `POST /api/test-profiles/` — Create custom test profile
- `GET /api/test-profiles/` — List profiles

### Simulations
- `POST /api/simulations/run_simulation/` — Run a simulation
- `GET /api/simulations/` — List simulation results
- `GET /api/simulations/{id}/` — Get simulation details & results
- `POST /api/simulations/{id}/share/` — Share with other users

## Usage Example

1. **Create a Motor**
   ```bash
   curl -X POST http://localhost:8000/api/motors/ \
     -H "Content-Type: application/json" \
     -d '{
       "name": "BLDC 100W",
       "k_t": 0.1,
       "k_e": 0.1,
       "R": 0.5,
       "L": 0.002,
       "J_motor": 0.001,
       "V_max": 24,
       "is_public": false
     }'
   ```

2. **Create an Absorber**
   ```bash
   curl -X POST http://localhost:8000/api/absorbers/ \
     -H "Content-Type: application/json" \
     -d '{
       "name": "Dyno Load",
       "J_rotor": 0.5,
       "Kp_abs": 500,
       "Ki_abs": 800,
       "is_public": false
     }'
   ```

3. **Define a Test Profile**
   ```bash
   curl -X POST http://localhost:8000/api/test-profiles/ \
     -H "Content-Type: application/json" \
     -d '{
       "name": "Torque Step Test",
       "test_type": "custom",
       "duration": 10,
       "dt": 0.001,
       "config": {
         "tau_constant": 3.0,
         "omega_constant": 5.0
       }
     }'
   ```

4. **Run Simulation**
   ```bash
   curl -X POST http://localhost:8000/api/simulations/run_simulation/ \
     -H "Content-Type: application/json" \
     -d '{
       "motor_id": 1,
       "absorber_id": 1,
       "test_profile_id": 1,
       "name": "My test run"
     }'
   ```

## Simulation Physics

The simulator models:
- **FOC Current Control** — PI controller with voltage limiting
- **Motor Dynamics** — Torque constant, back-EMF, inductance, resistance
- **Absorber Speed Control** — PID controller to maintain load speed
- **Thermal Effects** — Temperature-dependent winding resistance + derating
- **Friction Model** — Stribeck friction (static + viscous components)
- **Efficiency Calculation** — Real-time electrical-to-mechanical conversion

## Development

### Running Tests
```bash
python manage.py test
```

### Database Migrations
```bash
python manage.py makemigrations
python manage.py migrate
```

### Create Superuser
```bash
python manage.py createsuperuser
```

## TODO / Future Features

- [ ] Datasheet PDF parsing (OCR for parameter extraction)
- [ ] Advanced test profiles (ramps, chirps, cycles)
- [ ] Efficiency map visualization (2D contour plot)
- [ ] Torque-speed curve generation
- [ ] Export results to CSV/PDF
- [ ] Real-time WebSocket streaming for long simulations
- [ ] Multi-user collaboration & commenting on results
- [ ] Motor parameter fitting from measured data
- [ ] Integration with CAD tools for 3D system design

## Contributing

1. Fork the repo
2. Create a branch (`git checkout -b feature/my-feature`)
3. Commit changes (`git commit -am 'Add feature'`)
4. Push (`git push origin feature/my-feature`)
5. Open a pull request

## License

MIT License - see LICENSE file for details

## Contact

Questions? Open an issue or contact the maintainer.

---

**Built with ❤️ for motor control engineers and hobbyists**
