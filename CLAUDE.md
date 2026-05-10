# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the Project

**Docker (recommended):**
```bash
docker-compose up
# App at http://localhost:8000 — default login: admin / admin
```

**Local (requires PostgreSQL):**
```bash
pip install -r requirements.txt
cp .env.example .env  # fill in DB credentials
python manage.py migrate
python manage.py runserver
```

**Tests:**
```bash
python manage.py test
python manage.py test api.tests.TestClassName  # single test class
```

**MkDocs (documentation):**
```bash
mkdocs serve   # dev server at http://127.0.0.1:8000/docs/
mkdocs build   # outputs to static/docs/ (also runs in entrypoint.sh)
```

## Architecture

Motor Head is a BLDC motor + dynamometer simulator. Users configure a Motor, an Absorber (dyno load), and a TestProfile (RPM/torque sequence), then run simulations that visualize FOC behavior over time.

**Data flow:**
1. User saves Motor / AbsorberConfig / TestProfile via DRF REST endpoints (`/api/motors/`, `/api/absorbers/`, `/api/test-profiles/`)
2. `POST /api/simulations/run_simulation/` triggers `dyno/simulator.py::simulate()`, which returns 11 time-series arrays (torque, speed, current, power, efficiency, temperature, etc.)
3. Results stored in `SimulationRun` and returned as JSON; the frontend renders them with Chart.js

**Backend layout:**
- [api/models.py](api/models.py) — four core models: `Motor`, `AbsorberConfig`, `TestProfile`, `SimulationRun`
- [api/views.py](api/views.py) — DRF ViewSets; custom actions: `run_simulation`, `torque_speed_curve`, `share`
- [api/serializers.py](api/serializers.py) — DRF serializers for all four models
- [api/urls.py](api/urls.py) — `DefaultRouter` registers all four resource prefixes
- [dyno/simulator.py](dyno/simulator.py) — pure NumPy simulation: Stribeck friction, PI current + speed controllers, thermal derating; no Django dependencies
- [motorhead/settings.py](motorhead/settings.py) — PostgreSQL, DRF `IsAuthenticatedOrReadOnly`, WhiteNoise for static files
- [entrypoint.sh](entrypoint.sh) — runs migrations, creates `admin/admin` superuser, builds MkDocs on container start

**Frontend layout:**
- [templates/index.html](templates/index.html) — single-page app; sidebar panels (Motor, Absorber, TestProfile) + 2×2 Chart.js grid + stat strip
- [static/js/app.js](static/js/app.js) — vanilla JS; handles all API calls (fetch + CSRF), Chart.js rendering, local library save/load, segment editor, CSV export

**Ownership & sharing:**
- Objects are user-owned; `is_public` flag makes them readable by all
- `SimulationRun.shared_with` (M2M) grants access to specific users
- `POST /api/simulations/{id}/share/` manages sharing

## Key Conventions

- The simulation engine (`dyno/simulator.py`) is pure-NumPy with no Django imports — keep it that way so it stays independently testable
- CSRF token is read from the `csrftoken` cookie in `app.js` and sent as `X-CSRFToken` on all mutating fetch calls
- `entrypoint.sh` is the Docker startup script; migrations and superuser creation happen there, not in application code
- Celery + Redis are installed (`requirements.txt`) but not yet wired to any views — async task support is scaffolded for future use
