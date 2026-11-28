from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.ml.crowd_predictor import crowd_engine
from app.models import CrowdPrediction, Department, Hospital

router = APIRouter(prefix="/api/v1/predictions", tags=["AI Crowd Prediction"])


@router.get("/hospital/{hospital_id}")
def get_hospital_crowd_forecast(hospital_id: int, db: Session = Depends(get_db)):
    hosp = db.query(Hospital).filter(Hospital.id == hospital_id).first()
    forecast = crowd_engine.forecast_hospital(hospital_id)
    forecast["hospital_name"] = hosp.name if hosp else f"Hospital #{hospital_id}"

    # Persist latest snapshot in crowd_predictions table
    depts = {d.code: d.id for d in db.query(Department).filter(Department.hospital_id == hospital_id).all()}
    for d in forecast["departments"]:
        dept_id = depts.get(d["department_code"])
        if dept_id:
            db.add(
                CrowdPrediction(
                    hospital_id=hospital_id,
                    department_id=dept_id,
                    horizon_hours=1,
                    predicted_patient_count=d["next_1h_patients"],
                    predicted_wait_minutes=d["estimated_wait_minutes"],
                    crowd_level=d["crowd_level"],
                    confidence_lower=d["confidence_interval"][0],
                    confidence_upper=d["confidence_interval"][1],
                    model_name=forecast["model_name"],
                    is_demo_prediction=forecast["is_demo_prediction"],
                )
            )
    db.commit()
    return forecast


@router.get("/evaluation")
def get_model_evaluation():
    return crowd_engine.get_evaluation_report()
