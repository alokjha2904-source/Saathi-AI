from datetime import date, datetime
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.database import get_db
from app.ml.crowd_predictor import crowd_engine
from app.models import Appointment, Department, Doctor, Hospital, Notification, QueueHistory, QueueToken
from app.security import record_audit_log

router = APIRouter(prefix="/api/v1/appointments", tags=["Appointments & Smart Slots"])


class BookAppointmentRequest(BaseModel):
    patient_name: str
    patient_phone: str
    hospital_id: int
    department_id: int
    doctor_id: int
    appointment_date: str  # YYYY-MM-DD
    slot_time: str  # e.g. 12:00 PM
    notes: Optional[str] = None
    is_demo: bool = True
    hospital_name: Optional[str] = None
    hospital_city: Optional[str] = None
    department_name: Optional[str] = None
    doctor_name: Optional[str] = None


class AppointmentStatusUpdateRequest(BaseModel):
    status: str  # BOOKED, CHECKED_IN, WAITING, IN_CONSULTATION, COMPLETED, CANCELLED


class RescheduleRequest(BaseModel):
    appointment_date: str
    slot_time: str


@router.get("/slots")
def get_smart_slots(
    doctor_id: int = Query(...),
    appointment_date: str = Query(default_factory=lambda: date.today().isoformat()),
    db: Session = Depends(get_db),
):
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    dept = db.query(Department).filter(Department.id == doc.department_id).first()
    dept_code = dept.code if dept else "GEN"

    booked = [
        a.slot_time
        for a in db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == appointment_date,
            Appointment.status != "CANCELLED",
        )
        .all()
    ]

    try:
        dow = datetime.strptime(appointment_date, "%Y-%m-%d").weekday()
    except ValueError:
        dow = datetime.now().weekday()

    slots = crowd_engine.get_slot_recommendations(dept_code=dept_code, booked_slots=booked, day_of_week=dow)
    return {
        "doctor_id": doctor_id,
        "doctor_name": doc.name,
        "department_name": dept.name if dept else "General",
        "appointment_date": appointment_date,
        "advisory": "Estimated wait times are AI predictions based on historical/demo patterns. Never delay urgent medical care to avoid waiting.",
        "slots": slots,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def book_appointment(body: BookAppointmentRequest, db: Session = Depends(get_db)):
    hosp = db.query(Hospital).filter(Hospital.id == body.hospital_id).first()
    if not hosp:
        if body.hospital_name:
            hosp = Hospital(
                id=body.hospital_id,
                name=body.hospital_name,
                address=f"{body.hospital_city or 'City Center'}",
                city=body.hospital_city or "Bhubaneswar",
                latitude=29.8543,
                longitude=77.8880,
                phone="+91 1800 112 001",
                services_csv="24x7 Emergency,General Medicine,OPD",
                emergency_capable=True,
                is_participating=True,
                is_demo=body.is_demo,
            )
            db.add(hosp)
            db.flush()
        else:
            raise HTTPException(status_code=404, detail="Hospital not found")

    dept = db.query(Department).filter(Department.id == body.department_id, Department.hospital_id == hosp.id).first()
    if not dept:
        dept_name = body.department_name or "General Medicine"
        dept = db.query(Department).filter(Department.hospital_id == hosp.id, Department.name == dept_name).first()
        if not dept:
            dept = Department(
                id=body.department_id if not db.query(Department).filter(Department.id == body.department_id).first() else None,
                hospital_id=hosp.id,
                name=dept_name,
                code=dept_name[:3].upper(),
                floor="Ground Floor",
                avg_consult_minutes=12,
                active_counters=2,
            )
            db.add(dept)
            db.flush()

    doc = db.query(Doctor).filter(Doctor.id == body.doctor_id, Doctor.hospital_id == hosp.id).first()
    if not doc:
        if body.doctor_name:
            doc = db.query(Doctor).filter(Doctor.hospital_id == hosp.id, Doctor.name == body.doctor_name).first()
        if not doc:
            doc_name = body.doctor_name or "Dr. On-Duty Specialist (Demo)"
            doc = Doctor(
                id=body.doctor_id if not db.query(Doctor).filter(Doctor.id == body.doctor_id).first() else None,
                hospital_id=hosp.id,
                department_id=dept.id,
                name=doc_name,
                specialization=dept.name,
                qualification="MBBS, MD",
                consultation_timings="09:00 AM - 05:00 PM",
                is_available=True,
                max_patients_per_hour=6,
                is_demo=body.is_demo,
            )
            db.add(doc)
            db.flush()

    if not doc.is_available:
        raise HTTPException(status_code=400, detail="Selected doctor is currently unavailable")

    # Explicit double-booking check + DB UniqueConstraint enforcement
    existing = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doc.id,
            Appointment.appointment_date == body.appointment_date,
            Appointment.slot_time == body.slot_time,
            Appointment.active_lock_key == "ACTIVE",
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="This slot is already booked. Please choose another available slot.")

    appt_code = f"APT-{uuid.uuid4().hex[:8].upper()}"
    appt = Appointment(
        appointment_code=appt_code,
        patient_name=body.patient_name,
        patient_phone=body.patient_phone,
        hospital_id=hosp.id,
        department_id=dept.id,
        doctor_id=doc.id,
        appointment_date=body.appointment_date,
        slot_time=body.slot_time,
        status="BOOKED",
        active_lock_key="ACTIVE",
        is_walk_in=False,
        is_demo=body.is_demo,
        notes=body.notes,
    )
    db.add(appt)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Concurrent booking detected: slot is no longer available.")

    # Generate Digital Queue Token
    current_count = (
        db.query(QueueToken)
        .filter(
            QueueToken.hospital_id == hosp.id,
            QueueToken.department_id == dept.id,
            QueueToken.queue_date == body.appointment_date,
        )
        .count()
    )
    token_num = f"{dept.code}-{101 + current_count}"
    ahead_count = (
        db.query(QueueToken)
        .filter(
            QueueToken.hospital_id == hosp.id,
            QueueToken.department_id == dept.id,
            QueueToken.queue_date == body.appointment_date,
            QueueToken.status.in_(["BOOKED", "CHECKED_IN", "WAITING", "IN_CONSULTATION"]),
        )
        .count()
    )
    est_wait = max(5, ahead_count * dept.avg_consult_minutes // max(1, dept.active_counters))

    parts = body.patient_name.strip().split()
    display_name = parts[0] if len(parts) == 1 else f"{parts[0]} {parts[1][0]}."

    token = QueueToken(
        token_number=token_num,
        appointment_id=appt.id,
        hospital_id=hosp.id,
        department_id=dept.id,
        doctor_id=doc.id,
        patient_display_name=display_name,
        queue_date=body.appointment_date,
        position_order=current_count + 1,
        status="BOOKED",
        estimated_wait_minutes=est_wait,
        is_walk_in=False,
        is_demo=body.is_demo,
    )
    db.add(token)
    db.flush()

    db.add(QueueHistory(token_id=token.id, from_status=None, to_status="BOOKED", changed_by="PATIENT", notes=f"Online appointment {appt_code}"))
    db.add(Notification(title="Appointment Confirmed", message=f"Appointment {appt_code} confirmed at {hosp.name} ({dept.name}) on {body.appointment_date} {body.slot_time}. Token: {token_num}", category="APPOINTMENT"))
    db.commit()
    db.refresh(appt)
    db.refresh(token)

    record_audit_log(db, "BOOK_APPOINTMENT", "APPOINTMENT", appt_code, None, "PATIENT", f"Token {token_num}")

    return {
        "appointment_id": appt.id,
        "appointment_code": appt.appointment_code,
        "status": appt.status,
        "hospital_name": hosp.name,
        "department_name": dept.name,
        "doctor_name": doc.name,
        "appointment_date": appt.appointment_date,
        "slot_time": appt.slot_time,
        "token": {
            "id": token.id,
            "token_number": token.token_number,
            "status": token.status,
            "queue_position": ahead_count + 1,
            "patients_ahead": ahead_count,
            "estimated_wait_minutes": token.estimated_wait_minutes,
            "is_estimated_wait": True,
        },
    }


@router.get("")
def list_appointments(
    hospital_id: Optional[int] = None,
    doctor_id: Optional[int] = None,
    patient_phone: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Appointment)
    if hospital_id is not None and hospital_id > 0:
        q = q.filter(Appointment.hospital_id == hospital_id)
    if doctor_id is not None and doctor_id > 0:
        q = q.filter(Appointment.doctor_id == doctor_id)
    if patient_phone:
        q = q.filter(Appointment.patient_phone == patient_phone)
    appts = q.order_by(Appointment.created_at.desc()).all()

    results = []
    for a in appts:
        hosp = db.query(Hospital).filter(Hospital.id == a.hospital_id).first()
        dept = db.query(Department).filter(Department.id == a.department_id).first()
        doc = db.query(Doctor).filter(Doctor.id == a.doctor_id).first()
        tok = db.query(QueueToken).filter(QueueToken.appointment_id == a.id).first()
        results.append({
            "id": a.id,
            "appointment_code": a.appointment_code,
            "patient_name": a.patient_name,
            "patient_phone": a.patient_phone,
            "hospital_id": a.hospital_id,
            "hospital_name": hosp.name if hosp else f"Hospital #{a.hospital_id}",
            "hospital_city": hosp.city if hosp else "",
            "department_id": a.department_id,
            "department_name": dept.name if dept else "General Medicine",
            "doctor_id": a.doctor_id,
            "doctor_name": doc.name if doc else "On-Duty Doctor",
            "appointment_date": a.appointment_date,
            "slot_time": a.slot_time,
            "status": a.status,
            "token_id": tok.id if tok else None,
            "token_number": tok.token_number if tok else None,
            "queue_position": tok.position_order if tok else 1,
            "estimated_wait_minutes": tok.estimated_wait_minutes if tok else 10,
            "is_walk_in": a.is_walk_in,
            "is_demo": a.is_demo,
            "notes": a.notes,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        })
    return {"appointments": results}


@router.patch("/{appointment_code}/status")
def update_appointment_status(
    appointment_code: str,
    body: AppointmentStatusUpdateRequest,
    db: Session = Depends(get_db),
):
    allowed = {"BOOKED", "CHECKED_IN", "WAITING", "IN_CONSULTATION", "COMPLETED", "CANCELLED"}
    new_status = body.status.upper().strip()
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Status must be one of {sorted(allowed)}")

    appt = db.query(Appointment).filter(Appointment.appointment_code == appointment_code).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")

    old_status = appt.status
    appt.status = new_status
    if new_status in {"CANCELLED", "COMPLETED"}:
        appt.active_lock_key = f"{new_status}-{appt.id}"

    tok = db.query(QueueToken).filter(QueueToken.appointment_id == appt.id).first()
    if tok:
        tok.status = new_status
        db.add(QueueHistory(token_id=tok.id, from_status=old_status, to_status=new_status, changed_by="DOCTOR_PORTAL"))

    db.add(Notification(
        title=f"Appointment {new_status.replace('_', ' ').title()}",
        message=f"Appointment {appointment_code} ({appt.patient_name}) updated to {new_status}",
        category="APPOINTMENT",
    ))
    db.commit()
    record_audit_log(db, "UPDATE_APPOINTMENT_STATUS", "APPOINTMENT", appointment_code, None, "HOSPITAL_STAFF", f"{old_status} -> {new_status}")
    return {"appointment_code": appointment_code, "status": new_status}


@router.post("/{appointment_code}/cancel")
def cancel_appointment(appointment_code: str, db: Session = Depends(get_db)):
    appt = db.query(Appointment).filter(Appointment.appointment_code == appointment_code).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    appt.status = "CANCELLED"
    appt.active_lock_key = f"CANCELLED-{appt.id}"

    tok = db.query(QueueToken).filter(QueueToken.appointment_id == appt.id).first()
    if tok:
        old_status = tok.status
        tok.status = "CANCELLED"
        db.add(QueueHistory(token_id=tok.id, from_status=old_status, to_status="CANCELLED", changed_by="PATIENT"))

    db.commit()
    record_audit_log(db, "CANCEL_APPOINTMENT", "APPOINTMENT", appointment_code, None, "PATIENT")
    return {"appointment_code": appointment_code, "status": "CANCELLED"}


@router.post("/{appointment_code}/reschedule")
def reschedule_appointment(appointment_code: str, body: RescheduleRequest, db: Session = Depends(get_db)):
    appt = db.query(Appointment).filter(Appointment.appointment_code == appointment_code).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")

    conflict = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == appt.doctor_id,
            Appointment.appointment_date == body.appointment_date,
            Appointment.slot_time == body.slot_time,
            Appointment.active_lock_key == "ACTIVE",
            Appointment.id != appt.id,
        )
        .first()
    )
    if conflict:
        raise HTTPException(status_code=409, detail="Requested reschedule slot is already booked")

    appt.appointment_date = body.appointment_date
    appt.slot_time = body.slot_time
    appt.status = "BOOKED"
    appt.active_lock_key = "ACTIVE"
    tok = db.query(QueueToken).filter(QueueToken.appointment_id == appt.id).first()
    if tok:
        tok.queue_date = body.appointment_date
        tok.status = "BOOKED"
    db.commit()
    record_audit_log(db, "RESCHEDULE_APPOINTMENT", "APPOINTMENT", appointment_code, None, "PATIENT")
    return {"appointment_code": appointment_code, "appointment_date": appt.appointment_date, "slot_time": appt.slot_time, "status": appt.status}
