from datetime import date
import os
import sys
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app  # noqa: E402


def test_health_and_demo_hospitals():
    with TestClient(app) as client:
        r = client.get("/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        h = client.get("/api/v1/hospitals?lat=20.3541&lng=85.8145")
        assert h.status_code == 200
        data = h.json()
        assert len(data["hospitals"]) >= 3
        assert data["is_demo_dataset"] is True


def test_double_booking_prevention_and_token_generation():
    with TestClient(app) as client:
        h = client.get("/api/v1/hospitals").json()["hospitals"][0]
        dept = h["departments"][0]
        docs = client.get(f"/api/v1/hospitals/{h['id']}/doctors?department_id={dept['id']}").json()["doctors"]
        doc_id = docs[0]["id"]
        target_date = date.today().isoformat()

        payload = {
            "patient_name": "Test Patient",
            "patient_phone": "+919876543299",
            "hospital_id": h["id"],
            "department_id": dept["id"],
            "doctor_id": doc_id,
            "appointment_date": target_date,
            "slot_time": "03:30 PM",
            "is_demo": True,
        }
        r1 = client.post("/api/v1/appointments", json=payload)
        assert r1.status_code == 201
        body1 = r1.json()
        assert body1["appointment_code"].startswith("APT-")
        assert body1["token"]["token_number"]

        # Second booking for same doctor/date/slot must fail with 409 Conflict
        r2 = client.post("/api/v1/appointments", json=payload)
        assert r2.status_code == 409

        # Cancel frees the slot
        c = client.post(f"/api/v1/appointments/{body1['appointment_code']}/cancel")
        assert c.status_code == 200
        assert c.json()["status"] == "CANCELLED"


def test_ai_crowd_prediction_and_evaluation():
    with TestClient(app) as client:
        eval_resp = client.get("/api/v1/predictions/evaluation")
        assert eval_resp.status_code == 200
        eval_data = eval_resp.json()
        assert len(eval_data["models"]) == 3
        assert eval_data["is_synthetic_demo"] is True
        for m in eval_data["models"]:
            assert m["mae"] > 0
            assert m["rmse"] > 0

        fc = client.get("/api/v1/predictions/hospital/1")
        assert fc.status_code == 200
        fc_data = fc.json()
        assert fc_data["next_1h_total_patients"] > 0
        assert len(fc_data["departments"]) >= 5


def test_consent_based_emergency_coordination():
    with TestClient(app) as client:
        # Without consent -> 400
        bad = client.post("/api/v1/emergency/requests", json={
            "saathi_event_id": "SOS-TEST-1",
            "hospital_id": 1,
            "user_consent_given": False,
        })
        assert bad.status_code == 400

        # With explicit consent -> 201
        good = client.post("/api/v1/emergency/requests", json={
            "saathi_event_id": "SOS-TEST-2",
            "hospital_id": 1,
            "user_consent_given": True,
            "incident_type": "Road Accident",
            "urgency": "CRITICAL",
            "latitude": 20.3541,
            "longitude": 85.8145,
        })
        assert good.status_code == 201
        req_code = good.json()["request_code"]
        assert good.json()["status"] == "SENT_TO_HOSPITAL"

        # Hospital staff acknowledges
        ack = client.patch(f"/api/v1/emergency/requests/{req_code}/status", json={
            "status": "ACKNOWLEDGED",
            "hospital_notes": "Trauma bay 2 alerted.",
        })
        assert ack.status_code == 200
        assert ack.json()["status"] == "ACKNOWLEDGED"
