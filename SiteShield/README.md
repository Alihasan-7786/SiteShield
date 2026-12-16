# SiteShield — Property Risk Intelligence

A full-stack student prototype for structured screening of factory, warehouse and industrial-property vulnerabilities across **fire, flood and earthquake** hazards.

> **Scope notice:** SiteShield is an independent educational prototype. It is not affiliated with FM Global, does not reproduce proprietary scoring methods, and is not an engineering assessment, insurance rating, probability-of-loss model or code-compliance tool.

## Features

- **Property risk assessment:** 13 configurable 0–100 indicators across fire, flood and earthquake.
- **Hybrid screening engine:** transparent weighted rules blended with a Random Forest demonstration model.
- **Loss-prevention recommendations:** prioritized actions generated from reported vulnerabilities.
- **What-if simulator:** compare baseline and proposed protection changes without modifying the saved assessment.
- **Geographic context:** OpenStreetMap/Nominatim location lookup, latitude/longitude, interactive Leaflet map and nearby recent earthquake catalogue events from USGS.
- **Assessment history:** SQLite persistence; select a saved record to reopen its original inputs, results and simulator baseline.
- **Printable report:** browser print / save as PDF.
- **REST API:** FastAPI endpoints and interactive OpenAPI documentation.
- **Automated checks:** API tests and a GitHub Actions workflow.

## Technology

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript |
| Backend | Python, FastAPI, Uvicorn |
| Data | SQLite |
| ML demonstration | NumPy, scikit-learn RandomForestRegressor |
| Geographic UI | Leaflet + OpenStreetMap |
| Earthquake catalogue | USGS FDSN Event API |
| Testing / CI | Pytest, FastAPI TestClient, GitHub Actions |

## Run locally (Windows PowerShell)

Open a terminal in the repository's `SiteShield` directory:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8004
```

Open:

- Dashboard: http://127.0.0.1:8004
- API health: http://127.0.0.1:8004/api/health
- Interactive API docs: http://127.0.0.1:8004/docs

If PowerShell blocks environment activation, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that terminal, then activate again.

## Test the project

Install development dependencies and run the automated API tests:

```powershell
python -m pip install -r requirements-dev.txt
python -m compileall -q app
python -m pytest -q
```

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/assessments` | Calculate and save an assessment |
| GET | `/api/assessments` | List the 30 most recent assessments |
| GET | `/api/assessments/{assessment_id}` | Retrieve a saved assessment and its original inputs |
| POST | `/api/simulate` | Compare baseline and proposed inputs |

## Geographic data and limitations

- **Geocoding:** OpenStreetMap Nominatim. Usage is subject to its public service policy; do not send bulk or high-frequency requests.
- **Map tiles:** OpenStreetMap contributors, displayed through Leaflet.
- **Earthquake catalogue:** USGS FDSN Event API. The interface requests events within 100 km for the previous 30 days.
- The geographic module currently provides location context and observed earthquake catalogue records. It does **not** calculate a site-specific seismic hazard, flood probability, flood depth, or future event probability. Flood layers are not currently connected to authoritative local datasets.
- Internet access is required for geocoding, map tiles and USGS queries. The core assessment and saved history run locally.

## Model transparency

The Random Forest is trained at runtime on synthetic illustrative data generated in `app/risk_engine.py`. It demonstrates how a machine-learning component can be integrated; it has **not** been trained or validated on real claims, engineering inspections or observed property losses. The combined scores are prototype screening indicators only. Do not describe them as validated predictions or actual loss-reduction estimates.

Before any operational use, replace illustrative inputs and weights with validated engineering variables, authoritative hazard datasets, reviewed methodology, representative labeled data and qualified engineering oversight.

## Suggested demo flow

1. Load the demo property and run a risk assessment.
2. Review the three hazard indicators and prioritized recommendations.
3. Adjust the simulator sliders and compare a hypothetical improvement scenario.
4. Search a location in Geographic Hazard Context and inspect the map and USGS catalogue records.
5. Open Assessment History and select an earlier assessment to restore its original result and simulator baseline.
6. Open `/docs` to demonstrate the API.

## Resume-ready project description

**SiteShield | Full-Stack Property Risk Intelligence Platform** — Built a FastAPI and SQLite application with an interactive dashboard to screen industrial properties across fire, flood and earthquake vulnerabilities. Implemented a hybrid rules + Random Forest demonstration engine, prioritized loss-prevention recommendations, a what-if improvement simulator, persistent assessment history, and geographic context using OpenStreetMap and USGS earthquake catalogue data. Added API tests and GitHub Actions CI. The ML component uses synthetic data and is explicitly documented as an unvalidated prototype.

## Repository structure

```text
SiteShield/
├── .github/workflows/tests.yml
├── app/
│   ├── main.py
│   ├── risk_engine.py
│   └── static/
│       ├── index.html
│       ├── style.css
│       └── app.js
├── tests/test_api.py
├── .gitignore
├── LICENSE
├── README.md
├── requirements.txt
└── requirements-dev.txt
```


### v1.2.1 patch
- Fixed geographic map initialization by defining the Leaflet map lifecycle and loading Leaflet before the application script.
- Map initialization now handles an unavailable external map library without breaking the rest of the dashboard.
