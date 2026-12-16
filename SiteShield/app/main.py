from pathlib import Path
import sqlite3, json
from datetime import datetime, timezone
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from typing import Optional
from app.risk_engine import calculate

DB = Path(__file__).resolve().parent.parent / "siteshield.db"
app = FastAPI(title="SiteShield API", version="1.0.0", description="Prototype property hazard screening")
STATIC = Path(__file__).resolve().parent / "static"

def connect():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con

with connect() as con:
    con.execute("""CREATE TABLE IF NOT EXISTS assessments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        property_name TEXT NOT NULL,
        location TEXT NOT NULL,
        property_type TEXT NOT NULL,
        inputs_json TEXT NOT NULL,
        result_json TEXT NOT NULL
    )""")

class Assessment(BaseModel):
    property_name: str = Field(min_length=2, max_length=100)
    location: str = Field(min_length=2, max_length=120)
    property_type: str = Field(default="Factory")
    sprinkler: int = Field(ge=0, le=100)
    detection: int = Field(ge=0, le=100)
    electrical: int = Field(ge=0, le=100)
    combustibles: int = Field(ge=0, le=100)
    housekeeping: int = Field(ge=0, le=100)
    flood_exposure: int = Field(ge=0, le=100)
    drainage: int = Field(ge=0, le=100)
    elevation: int = Field(ge=0, le=100)
    flood_barriers: int = Field(ge=0, le=100)
    seismic_zone: int = Field(ge=0, le=100)
    structure: int = Field(ge=0, le=100)
    anchoring: int = Field(ge=0, le=100)
    building_age: int = Field(ge=0, le=100)

@app.get("/api/health")
def health():
    return {"status":"ok", "app":"SiteShield"}

@app.post("/api/assessments")
def create_assessment(payload: Assessment):
    data = payload.model_dump()
    result = calculate(data)
    created = datetime.now(timezone.utc).isoformat()
    with connect() as con:
        cur = con.execute(
            "INSERT INTO assessments(created_at,property_name,location,property_type,inputs_json,result_json) VALUES(?,?,?,?,?,?)",
            (created, data["property_name"], data["location"], data["property_type"], json.dumps(data), json.dumps(result))
        )
        aid = cur.lastrowid
    return {"id": aid, "created_at": created, "property": {k:data[k] for k in ("property_name","location","property_type")}, "inputs": data, **result}

@app.get("/api/assessments")
def list_assessments():
    with connect() as con:
        rows = con.execute("SELECT id,created_at,property_name,location,property_type,result_json FROM assessments ORDER BY id DESC LIMIT 30").fetchall()
    return [{"id":r["id"],"created_at":r["created_at"],"property_name":r["property_name"],"location":r["location"],"property_type":r["property_type"],"result":json.loads(r["result_json"])} for r in rows]

@app.get("/api/assessments/{assessment_id}")
def get_assessment(assessment_id: int):
    with connect() as con:
        row = con.execute("SELECT * FROM assessments WHERE id=?", (assessment_id,)).fetchone()
    if not row: raise HTTPException(404, "Assessment not found")
    return {"id":row["id"],"created_at":row["created_at"],"property": {"property_name":row["property_name"],"location":row["location"],"property_type":row["property_type"]},"inputs":json.loads(row["inputs_json"]),**json.loads(row["result_json"])}


@app.post("/api/simulate")
def simulate(payload: dict):
    """Compare a saved assessment's baseline inputs with proposed changes."""
    baseline_raw = payload.get("baseline")
    proposed_raw = payload.get("proposed")
    if not isinstance(baseline_raw, dict) or not isinstance(proposed_raw, dict):
        raise HTTPException(400, "Both baseline and proposed objects are required")
    try:
        baseline = Assessment(**baseline_raw).model_dump()
        proposed = Assessment(**{**baseline, **proposed_raw}).model_dump()
    except Exception as exc:
        raise HTTPException(422, str(exc))
    before = calculate(baseline)
    after = calculate(proposed)
    delta = round(before["overall_score"] - after["overall_score"], 1)
    reduction = round((delta / before["overall_score"] * 100), 1) if before["overall_score"] else 0
    return {
        "before": before,
        "after": after,
        "score_change": delta,
        "reduction_percent": reduction,
        "improved": delta > 0,
        "disclaimer": "Scenario comparison only. It assumes the changed inputs are achieved and does not predict actual loss reduction. Scores are illustrative screening indicators, not engineering advice."
    }

app.mount("/static", StaticFiles(directory=STATIC), name="static")

@app.get("/")
def home():
    return FileResponse(STATIC / "index.html")
