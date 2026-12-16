"""Transparent prototype risk engine. Scores are screening indicators, not engineering opinions."""
from __future__ import annotations
import numpy as np
from sklearn.ensemble import RandomForestRegressor

FEATURES = [
    "sprinkler", "detection", "electrical", "combustibles", "housekeeping",
    "flood_exposure", "drainage", "elevation", "flood_barriers",
    "seismic_zone", "structure", "anchoring", "building_age"
]

def _synthetic_target(x):
    # Synthetic training labels generated from documented illustrative weights.
    # This is a demonstration model, not a validated loss-prediction dataset.
    sprinkler, detection, electrical, combustibles, housekeeping, flood, drainage, elevation, barriers, seismic, structure, anchoring, age = x.T
    fire = (0.27*(100-sprinkler) + 0.16*(100-detection) + 0.23*electrical +
            0.18*combustibles + 0.16*housekeeping)
    flood_score = (0.35*flood + 0.25*drainage + 0.22*(100-elevation) + 0.18*(100-barriers))
    quake = (0.36*seismic + 0.28*structure + 0.22*(100-anchoring) + 0.14*age)
    return np.column_stack([fire, flood_score, quake])

_rng = np.random.default_rng(42)
_X = _rng.uniform(0, 100, size=(3000, len(FEATURES)))
_Y = np.clip(_synthetic_target(_X) + _rng.normal(0, 5, size=(3000, 3)), 0, 100)
_MODEL = RandomForestRegressor(n_estimators=90, max_depth=12, min_samples_leaf=3, random_state=42, n_jobs=-1)
_MODEL.fit(_X, _Y)

def category(score: float) -> str:
    if score < 30: return "Low"
    if score < 60: return "Moderate"
    if score < 80: return "High"
    return "Critical"

def calculate(data: dict) -> dict:
    # Inputs use vulnerability/exposure scales: 0 = favourable, 100 = severe.
    f = [
        100-data["sprinkler"], 100-data["detection"], data["electrical"],
        data["combustibles"], data["housekeeping"], data["flood_exposure"],
        data["drainage"], 100-data["elevation"], 100-data["flood_barriers"],
        data["seismic_zone"], data["structure"], 100-data["anchoring"], data["building_age"]
    ]
    x = np.array([f], dtype=float)
    ml = np.clip(_MODEL.predict(x)[0], 0, 100)

    rule_fire = (0.27*f[0] + 0.16*f[1] + 0.23*f[2] + 0.18*f[3] + 0.16*f[4])
    rule_flood = (0.35*f[5] + 0.25*f[6] + 0.22*f[7] + 0.18*f[8])
    rule_quake = (0.36*f[9] + 0.28*f[10] + 0.22*f[11] + 0.14*f[12])
    rules = np.array([rule_fire, rule_flood, rule_quake])
    blended = np.round(0.70*rules + 0.30*ml, 1)

    recommendations = []
    def add(condition, hazard, priority, action, reason):
        if condition: recommendations.append({"hazard": hazard, "priority": priority, "action": action, "reason": reason})
    add(data["sprinkler"] < 60, "Fire", "Urgent", "Have a qualified fire-protection engineer assess the need, design and adequacy of automatic sprinkler protection.", "Sprinkler protection is absent or has a low self-assessed readiness score.")
    add(data["detection"] < 60, "Fire", "High", "Inspect fire detection, alarm coverage, testing records and notification arrangements.", "Detection readiness is below the prototype's preferred threshold.")
    add(data["electrical"] > 55, "Fire", "High", "Arrange an electrical inspection; address overloaded circuits, damaged wiring and thermal hot spots.", "Electrical condition is reported as a significant vulnerability.")
    add(data["combustibles"] > 55, "Fire", "High", "Segregate combustible storage, control ignition sources and review storage clearances.", "Combustible loading is elevated.")
    add(data["housekeeping"] > 60, "Fire", "Medium", "Introduce documented housekeeping rounds and remove accumulated waste.", "Housekeeping score indicates avoidable fuel or access concerns.")
    add(data["flood_exposure"] > 50, "Flood", "High", "Review site flood history and authoritative local flood maps; assess barriers and water-ingress pathways.", "The site is reported to have meaningful flood exposure.")
    add(data["drainage"] > 50, "Flood", "High", "Inspect and maintain drains, pumps, backflow protection and discharge routes.", "Drainage vulnerability is elevated.")
    add(data["elevation"] < 50, "Flood", "Medium", "Assess whether critical electrical and production equipment can be elevated or protected from water ingress.", "Critical assets may be exposed at low elevations.")
    add(data["flood_barriers"] < 50, "Flood", "Medium", "Evaluate deployable flood barriers, door seals and sump/pump resilience.", "Flood barrier readiness is limited.")
    add(data["seismic_zone"] > 55, "Earthquake", "High", "Confirm the site's seismic hazard using official local sources and obtain a structural review.", "Reported seismic exposure is elevated.")
    add(data["structure"] > 55, "Earthquake", "High", "Arrange a qualified structural assessment of the building's lateral-force-resisting system and condition.", "Structural vulnerability is elevated.")
    add(data["anchoring"] < 60, "Earthquake", "High", "Inspect anchorage and bracing of racks, tanks, utilities and critical equipment.", "Equipment anchoring readiness is limited.")
    add(data["building_age"] > 65, "Earthquake", "Medium", "Review original design basis, subsequent modifications and applicable retrofit needs with a structural engineer.", "Older building age warrants a closer engineering review.")
    if not recommendations:
        recommendations.append({"hazard":"General","priority":"Maintain","action":"Continue periodic inspections, maintenance, drills and evidence-based reassessments.","reason":"No input crossed the prototype's recommendation thresholds."})

    names = ["Fire", "Flood", "Earthquake"]
    scores = {n: float(s) for n, s in zip(names, blended)}
    overall = round(float(np.mean(blended)), 1)
    return {
        "scores": scores,
        "categories": {n: category(s) for n, s in scores.items()},
        "overall_score": overall,
        "overall_category": category(overall),
        "method": {"rule_based_weight": 0.70, "ml_weight": 0.30, "ml_model": "RandomForestRegressor trained on synthetic illustrative data"},
        "recommendations": recommendations,
        "disclaimer": "Prototype screening only. Scores are not actuarial estimates, FM Global scores, code-compliance findings or engineering advice. Inputs and ML training data are illustrative. Validate hazards with authoritative local data and qualified engineers."
    }
