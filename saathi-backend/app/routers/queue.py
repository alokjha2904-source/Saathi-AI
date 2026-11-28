from datetime import date
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Appointment, Department, Doctor, Hospital, PatientCheckIn, QueueHistory, QueueToken, User
from app.security import get_current_user_optional, record_audit_log

router = APIRouter(prefix="/api/v1/queue", tags=["Digital Token & Live Queue"])

VALID_STATUSES = {"BOOKED", "CHECKED_IN", "WAITING", "IN_CONSULTATION", "COMPLETED", "CANCELLED"}


class WalkInRequest(BaseModel):
    patient_name: str
    patient_phone: str = "+910000000000"
    hospital_id: int
    department_id: int
    doctor_id: Optional[int] = None
    is_demo: bool = True


class UpdateTokenStatusRequest(BaseModel):
    status: str
    doctor_id: Optional[int] = None
    notes: Optional[str] = None


def _build_token_view(tok: QueueToken, db: Session) -> dict:
    dept = db.query(Department).filter(Department.id == tok.department_id).first()
    hosp = db.query(Hospital).filter(Hospital.id == tok.hospital_id).first()
    doc = db.query(Doctor).filter(Doctor.id == tok.doctor_id).first() if tok.doctor_id else None
    appt = db.query(Appointment).filter(Appointment.id == tok.appointment_id).first() if tok.appointment_id else None

    active_ahead = (
        db.query(QueueToken)
        .filter(
            QueueToken.hospital_id == tok.hospital_id,
            QueueToken.department_id == tok.department_id,
            QueueToken.queue_date == tok.queue_date,
            QueueToken.position_order < tok.position_order,
            QueueToken.status.in_(["BOOKED", "CHECKED_IN", "WAITING", "IN_CONSULTATION"]),
        )
        .count()
    )

    avg_c = dept.avg_consult_minutes if dept else 12
    counters = dept.active_counters if dept else 2
    est_wait = 0 if tok.status in {"IN_CONSULTATION", "COMPLETED", "CANCELLED"} else max(5, active_ahead * avg_c // max(1, counters))

    return {
        "id": tok.id,
        "token_number": tok.token_number,
        "appointment_code": appt.appointment_code if appt else None,
        "slot_time": appt.slot_time if appt else "Walk-In",
        "hospital_id": tok.hospital_id,
        "hospital_name": hosp.name if hosp else "Hospital",
        "department_id": tok.department_id,
        "department_name": dept.name if dept else "Department",
        "doctor_id": tok.doctor_id,
        "doctor_name": doc.name if doc else "Unassigned",
        "patient_display_name": tok.patient_display_name,
        "queue_date": tok.queue_date,
        "position_order": tok.position_order,
        "queue_position": active_ahead + 1 if tok.status not in {"COMPLETED", "CANCELLED"} else 0,
        "patients_ahead": active_ahead if tok.status not in {"COMPLETED", "CANCELLED"} else 0,
        "status": tok.status,
        "estimated_wait_minutes": est_wait,
        "is_estimated_wait": True,
        "is_walk_in": tok.is_walk_in,
        "is_demo": tok.is_demo,
    }


@router.get("/tokens")
def list_queue_tokens(
    hospital_id: Optional[int] = Query(None),
    department_id: Optional[int] = Query(None),
    queue_date: str = Query(default_factory=lambda: date.today().isoformat()),
    db: Session = Depends(get_db),
):
    q = db.query(QueueToken).filter(QueueToken.queue_date == queue_date)
    if hospital_id is not None:
        q = q.filter(QueueToken.hospital_id == hospital_id)
    if department_id is not None:
        q = q.filter(QueueToken.department_id == department_id)
    tokens = q.order_by(QueueToken.position_order.asc()).all()
    return {"queue_date": queue_date, "tokens": [_build_token_view(t, db) for t in tokens]}


@router.get("/tokens/{token_id}")
def get_token_detail(token_id: int, db: Session = Depends(get_db)):
    tok = db.query(QueueToken).filter(QueueToken.id == token_id).first()
    if not tok:
        raise HTTPException(status_code=404, detail="Queue token not found")
    return _build_token_view(tok, db)


@router.post("/walk-in", status_code=status.HTTP_201_CREATED)
def register_walk_in(
    body: WalkInRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    dept = db.query(Department).filter(Department.id == body.department_id, Department.hospital_id == body.hospital_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    today_str = date.today().isoformat()
    count = (
        db.query(QueueToken)
        .filter(
            QueueToken.hospital_id == body.hospital_id,
            QueueToken.department_id == body.department_id,
            QueueToken.queue_date == today_str,
        )
        .count()
    )
    token_num = f"{dept.code}-W{101 + count}"
    appt_code = f"WLK-{uuid.uuid4().hex[:6].upper()}"
    parts = body.patient_name.strip().split()
    display_name = parts[0] if len(parts) == 1 else f"{parts[0]} {parts[1][0]}."

    doc_id = body.doctor_id
    if doc_id is None:
        doc = db.query(Doctor).filter(Doctor.department_id == body.department_id, Doctor.is_available == True).first()
        doc_id = doc.id if doc else None

    tok = QueueToken(
        token_number=token_num,
        appointment_id=None,
        hospital_id=body.hospital_id,
        department_id=body.department_id,
        doctor_id=doc_id,
        patient_display_name=display_name,
        queue_date=today_str,
        position_order=count + 1,
        status="WAITING",
        estimated_wait_minutes=max(10, count * dept.avg_consult_minutes // max(1, dept.active_counters)),
        is_walk_in=True,
        is_demo=body.is_demo,
    )
    db.add(tok)
    db.flush()
    db.add(PatientCheckIn(token_id=tok.id, checked_in_by=current_user.username if current_user else "RECEPTION"))
    db.add(QueueHistory(token_id=tok.id, from_status=None, to_status="WAITING", changed_by=current_user.username if current_user else "RECEPTION", notes=f"Walk-in {appt_code}"))
    db.commit()
    db.refresh(tok)
    record_audit_log(db, "WALK_IN_REGISTER", "QUEUE_TOKEN", tok.token_number, current_user.id if current_user else None, current_user.role if current_user else "RECEPTIONIST")
    return _build_token_view(tok, db)


@router.patch("/tokens/{token_id}/status")
def update_token_status(
    token_id: int,
    body: UpdateTokenStatusRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    new_status = body.status.upper()
    if new_status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of {sorted(VALID_STATUSES)}")

    tok = db.query(QueueToken).filter(QueueToken.id == token_id).first()
    if not tok:
        raise HTTPException(status_code=404, detail="Token not found")

    old_status = tok.status
    tok.status = new_status
    if body.doctor_id is not None:
        tok.doctor_id = body.doctor_id

    if tok.appointment_id:
        appt = db.query(Appointment).filter(Appointment.id == tok.appointment_id).first()
        if appt:
            appt.status = new_status
            if new_status == "CANCELLED":
                appt.active_lock_key = f"CANCELLED-{appt.id}"

    if new_status == "CHECKED_IN":
        db.add(PatientCheckIn(appointment_id=tok.appointment_id, token_id=tok.id, checked_in_by=current_user.username if current_user else "SELF"))

    actor = current_user.username if current_user else "STAFF"
    db.add(QueueHistory(token_id=tok.id, from_status=old_status, to_status=new_status, changed_by=actor, notes=body.notes))
    db.commit()
    db.refresh(tok)
    record_audit_log(db, "UPDATE_QUEUE_STATUS", "QUEUE_TOKEN", tok.token_number, current_user.id if current_user else None, current_user.role if current_user else "STAFF", f"{old_status}->{new_status}")
    return _build_token_view(tok, db)
