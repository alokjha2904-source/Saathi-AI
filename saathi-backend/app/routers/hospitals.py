import math
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.ml.crowd_predictor import crowd_engine
from app.models import Department, Doctor, DoctorSchedule, Hospital, HospitalOperatingHours, QueueToken, User
from app.security import record_audit_log, require_roles

router = APIRouter(prefix="/api/v1", tags=["Hospitals & Doctors"])


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = math.sin(d_lat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)), 2)


def _serialize_hospital(h: Hospital, db: Session, lat: Optional[float] = None, lng: Optional[float] = None) -> dict:
    depts = db.query(Department).filter(Department.hospital_id == h.id).all()
    hours = db.query(HospitalOperatingHours).filter(HospitalOperatingHours.hospital_id == h.id).all()
    doctors = db.query(Doctor).filter(Doctor.hospital_id == h.id).all()
    waiting_count = (
        db.query(QueueToken)
        .filter(QueueToken.hospital_id == h.id, QueueToken.status.in_(["BOOKED", "CHECKED_IN", "WAITING"]))
        .count()
    )
    est_wait = max(8, waiting_count * 6)
    distance = haversine_km(lat, lng, h.latitude, h.longitude) if (lat is not None and lng is not None) else None

    return {
        "id": h.id,
        "name": h.name,
        "address": h.address,
        "city": h.city,
        "latitude": h.latitude,
        "longitude": h.longitude,
        "distance_km": distance,
        "phone": h.phone,
        "services": [s.strip() for s in h.services_csv.split(",") if s.strip()],
        "emergency_capable": h.emergency_capable,
        "is_participating": h.is_participating,
        "is_demo": h.is_demo,
        "operating_hours": [
            {"day_of_week": op.day_of_week, "open_time": op.open_time, "close_time": op.close_time, "is_24x7": op.is_24x7}
            for op in hours
        ],
        "departments": [
            {
                "id": d.id,
                "name": d.name,
                "code": d.code,
                "floor": d.floor,
                "avg_consult_minutes": d.avg_consult_minutes,
                "active_counters": d.active_counters,
            }
            for d in depts
        ],
        "available_doctors_count": sum(1 for doc in doctors if doc.is_available),
        "current_waiting_patients": waiting_count,
        "estimated_wait_minutes": est_wait,
    }


@router.get("/hospitals")
def list_hospitals(
    q: Optional[str] = Query(None, description="Search by hospital name or city"),
    department: Optional[str] = Query(None, description="Filter by department name or code"),
    lat: Optional[float] = Query(None),
    lng: Optional[float] = Query(None),
    db: Session = Depends(get_db),
):
    hospitals = db.query(Hospital).all()
    results = []
    for h in hospitals:
        if q and q.lower() not in h.name.lower() and q.lower() not in h.address.lower():
            continue
        item = _serialize_hospital(h, db, lat, lng)
        if department and department.lower() != "all":
            has_dept = any(
                department.lower() in d["name"].lower() or department.lower() == d["code"].lower()
                for d in item["departments"]
            )
            if not has_dept:
                continue
        results.append(item)

    if lat is not None and lng is not None:
        results.sort(key=lambda x: x["distance_km"] if x["distance_km"] is not None else 9999.0)

    return {"hospitals": results, "is_demo_dataset": all(h["is_demo"] for h in results)}


@router.get("/hospitals/compare")
def compare_hospitals_load_balancing(
    department: str = Query("General Medicine"),
    lat: Optional[float] = Query(20.3541),
    lng: Optional[float] = Query(85.8145),
    db: Session = Depends(get_db),
):
    """Hospital Load Balancing: compares distance, department availability, and predicted wait time."""
    hospitals = db.query(Hospital).filter(Hospital.is_participating == True).all()
    comparisons = []
    for h in hospitals:
        item = _serialize_hospital(h, db, lat, lng)
        matching_dept = next(
            (d for d in item["departments"] if department.lower() in d["name"].lower() or department.lower() == d["code"].lower()),
            None,
        )
        if not matching_dept:
            continue

        forecast = crowd_engine.forecast_hospital(h.id)
        dept_fc = next((d for d in forecast["departments"] if d["department_code"] == matching_dept["code"]), None)
        pred_wait = dept_fc["estimated_wait_minutes"] if dept_fc else item["estimated_wait_minutes"]
        crowd_level = dept_fc["crowd_level"] if dept_fc else "MODERATE"

        comparisons.append({
            "hospital_id": h.id,
            "hospital_name": h.name,
            "distance_km": item["distance_km"],
            "department_name": matching_dept["name"],
            "available_doctors": item["available_doctors_count"],
            "estimated_wait_minutes": pred_wait,
            "crowd_level": crowd_level,
            "services": item["services"],
            "is_demo": h.is_demo,
            "load_score": round((pred_wait * 0.7) + ((item["distance_km"] or 2.0) * 4.0), 1),
        })

    comparisons.sort(key=lambda x: x["load_score"])
    if comparisons:
        comparisons[0]["recommended_for_low_wait"] = True
    return {"department": department, "hospitals": comparisons}


@router.get("/hospitals/{hospital_id}/doctors")
def list_hospital_doctors(
    hospital_id: int,
    department_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Doctor).filter(Doctor.hospital_id == hospital_id)
    if department_id is not None:
        query = query.filter(Doctor.department_id == department_id)
    doctors = query.all()
    depts = {d.id: d for d in db.query(Department).filter(Department.hospital_id == hospital_id).all()}

    return {
        "doctors": [
            {
                "id": doc.id,
                "hospital_id": doc.hospital_id,
                "department_id": doc.department_id,
                "department_name": depts[doc.department_id].name if doc.department_id in depts else "General",
                "department_code": depts[doc.department_id].code if doc.department_id in depts else "GEN",
                "name": doc.name,
                "specialization": doc.specialization,
                "qualification": doc.qualification,
                "consultation_timings": doc.consultation_timings,
                "is_available": doc.is_available,
                "max_daily_patients": doc.max_daily_patients,
                "is_demo": doc.is_demo,
            }
            for doc in doctors
        ]
    }


class CreateDoctorRequest(BaseModel):
    hospital_id: int
    department_id: int
    name: str
    specialization: str
    qualification: str = "MBBS, MD"
    consultation_timings: str = "09:00 AM - 02:00 PM"
    max_daily_patients: int = 24


class UpdateDoctorRequest(BaseModel):
    is_available: Optional[bool] = None
    consultation_timings: Optional[str] = None
    max_daily_patients: Optional[int] = None


@router.post("/doctors")
def create_doctor(
    body: CreateDoctorRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("HOSPITAL_ADMIN", "PLATFORM_ADMIN")),
):
    doc = Doctor(
        hospital_id=body.hospital_id,
        department_id=body.department_id,
        name=body.name,
        specialization=body.specialization,
        qualification=body.qualification,
        consultation_timings=body.consultation_timings,
        max_daily_patients=body.max_daily_patients,
        is_available=True,
        is_demo=False,
    )
    db.add(doc)
    db.flush()
    db.add(DoctorSchedule(doctor_id=doc.id, day_of_week="Daily", start_time="09:00", end_time="17:00", slot_duration_minutes=30))
    db.commit()
    db.refresh(doc)
    record_audit_log(db, "CREATE_DOCTOR", "DOCTOR", str(doc.id), current_user.id, current_user.role, doc.name)
    return {"id": doc.id, "name": doc.name, "is_available": doc.is_available}


@router.patch("/doctors/{doctor_id}")
def update_doctor(
    doctor_id: int,
    body: UpdateDoctorRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("HOSPITAL_ADMIN", "PLATFORM_ADMIN", "DOCTOR")),
):
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    if body.is_available is not None:
        doc.is_available = body.is_available
    if body.consultation_timings is not None:
        doc.consultation_timings = body.consultation_timings
    if body.max_daily_patients is not None:
        doc.max_daily_patients = body.max_daily_patients
    db.commit()
    db.refresh(doc)
    record_audit_log(db, "UPDATE_DOCTOR", "DOCTOR", str(doc.id), current_user.id, current_user.role, f"available={doc.is_available}")
    return {"id": doc.id, "name": doc.name, "is_available": doc.is_available, "consultation_timings": doc.consultation_timings, "max_daily_patients": doc.max_daily_patients}
