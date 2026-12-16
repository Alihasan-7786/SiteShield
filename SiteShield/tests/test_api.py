import sqlite3

import pytest
from fastapi.testclient import TestClient

from app import main


@pytest.fixture()
def client(tmp_path, monkeypatch):
    database = tmp_path / "test_siteshield.db"
    monkeypatch.setattr(main, "DB", database)
    with sqlite3.connect(database) as connection:
        connection.execute(
            """CREATE TABLE assessments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                property_name TEXT NOT NULL,
                location TEXT NOT NULL,
                property_type TEXT NOT NULL,
                inputs_json TEXT NOT NULL,
                result_json TEXT NOT NULL
            )"""
        )
    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture()
def sample_assessment():
    return {
        "property_name": "Test Distribution Warehouse",
        "location": "Chennai, Tamil Nadu, India",
        "property_type": "Warehouse",
        "sprinkler": 25,
        "detection": 60,
        "electrical": 70,
        "combustibles": 65,
        "housekeeping": 45,
        "flood_exposure": 75,
        "drainage": 60,
        "elevation": 35,
        "flood_barriers": 25,
        "seismic_zone": 40,
        "structure": 45,
        "anchoring": 30,
        "building_age": 65,
    }


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_create_and_retrieve_assessment(client, sample_assessment):
    created = client.post("/api/assessments", json=sample_assessment)
    assert created.status_code == 200
    record = created.json()
    assert record["overall_score"] >= 0
    assert set(record["scores"]) == {"Fire", "Flood", "Earthquake"}

    history = client.get("/api/assessments")
    assert history.status_code == 200
    assert len(history.json()) == 1
    assert history.json()[0]["id"] == record["id"]

    detail = client.get(f"/api/assessments/{record['id']}")
    assert detail.status_code == 200
    assert detail.json()["inputs"] == sample_assessment


def test_history_detail_not_found(client):
    response = client.get("/api/assessments/999")
    assert response.status_code == 404


def test_simulation_returns_before_and_after(client, sample_assessment):
    response = client.post(
        "/api/simulate",
        json={
            "baseline": sample_assessment,
            "proposed": {
                "sprinkler": 100,
                "detection": 100,
                "drainage": 100,
                "flood_barriers": 100,
                "anchoring": 100,
                "electrical": 0,
                "combustibles": 0,
                "housekeeping": 0,
            },
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert "overall_score" in body["before"]
    assert "overall_score" in body["after"]
    assert isinstance(body["score_change"], (int, float))


def test_assessment_rejects_out_of_range_values(client, sample_assessment):
    sample_assessment["sprinkler"] = 101
    response = client.post("/api/assessments", json=sample_assessment)
    assert response.status_code == 422
