from typing import Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Appointment, AuditLog, Department, Doctor, EmergencyRequest, Hospital, Notification, QueueToken, User
from app.security import get_current_user_optional, record_audit_log

router = APIRouter(prefix="/api/v1", tags=["Emergency Coordination & Analytics"])

VALID_EMERGENCY_STATUSES = {
    "EMERGENCY_REQUEST_CREATED",
    "SENT_TO_HOSPITAL",
    "ACKNOWLEDGED",
    "ASSISTANCE_COORDINATED",
    "CLOSED",
}


class CreateEmergencyRequestBody(BaseModel):
    saathi_event_id: str
    hospital_id: int
    user_consent_given: bool
    patient_label: str = "SAATHI User"
    contact_phone_masked: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    incident_type: str = "Medical Emergency"
    urgency: str = "HIGH"
    is_demo: bool = True


class UpdateEmergencyStatusBody(BaseModel):
    status: str
    hospital_notes: Optional[str] = None


@router.post("/emergency/requests", status_code=status.HTTP_201_CREATED)
def create_emergency_request(body: CreateEmergencyRequestBody, db: Session = Depends(get_db)):
    if not body.user_consent_given:
        raise HTTPException(
            status_code=400,
            detail="Explicit user consent is required before sharing emergency details with a hospital.",
        )

    hosp = db.query(Hospital).filter(Hospital.id == body.hospital_id).first()
    if not hosp:
        raise HTTPException(status_code=404, detail="Selected hospital not found")

    req_code = f"EMR-{uuid.uuid4().hex[:8].upper()}"
    req = EmergencyRequest(
        request_code=req_code,
        saathi_event_id=body.saathi_event_id,
        patient_label=body.patient_label,
        contact_phone_masked=body.contact_phone_masked,
        latitude=body.latitude,
        longitude=body.longitude,
        incident_type=body.incident_type,
        urgency=body.urgency,
        hospital_id=body.hospital_id,
        user_consent_given=True,
        status="SENT_TO_HOSPITAL",
        is_demo=body.is_demo,
    )
    db.add(req)
    db.add(
        Notification(
            title="Emergency Request Sent",
            message=f"Consent-based emergency request {req_code} sent to {hosp.name}. Awaiting hospital acknowledgement.",
            category="EMERGENCY",
        )
    )
    db.commit()
    db.refresh(req)
    record_audit_log(db, "CREATE_EMERGENCY_REQUEST", "EMERGENCY_REQUEST", req_code, None, "PATIENT", f"Hospital {hosp.id}")
    return {
        "id": req.id,
        "request_code": req.request_code,
        "saathi_event_id": req.saathi_event_id,
        "hospital_id": req.hospital_id,
        "hospital_name": hosp.name,
        "status": req.status,
        "user_consent_given": req.user_consent_given,
        "acknowledged_by": req.acknowledged_by,
        "hospital_notes": req.hospital_notes,
        "disclaimer": "Hospital assistance is not confirmed until hospital staff explicitly acknowledges this request.",
    }


@router.get("/emergency/requests")
def list_emergency_requests(
    hospital_id: Optional[int] = Query(None),
    saathi_event_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    q = db.query(EmergencyRequest)
    if hospital_id is not None:
        q = q.filter(EmergencyRequest.hospital_id == hospital_id)
    if saathi_event_id is not None:
        q = q.filter(EmergencyRequest.saathi_event_id == saathi_event_id)
    items = q.order_by(EmergencyRequest.created_at.desc()).all()
    hospitals = {h.id: h.name for h in db.query(Hospital).all()}

    return {
        "requests": [
            {
                "id": r.id,
                "request_code": r.request_code,
                "saathi_event_id": r.saathi_event_id,
                "patient_label": r.patient_label,
                "contact_phone_masked": r.contact_phone_masked,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "incident_type": r.incident_type,
                "urgency": r.urgency,
                "hospital_id": r.hospital_id,
                "hospital_name": hospitals.get(r.hospital_id, "Hospital"),
                "user_consent_given": r.user_consent_given,
                "status": r.status,
                "acknowledged_by": r.acknowledged_by,
                "hospital_notes": r.hospital_notes,
                "is_demo": r.is_demo,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in items
        ]
    }


@router.patch("/emergency/requests/{request_code}/status")
def update_emergency_request_status(
    request_code: str,
    body: UpdateEmergencyStatusBody,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    new_status = body.status.upper()
    if new_status not in VALID_EMERGENCY_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of {sorted(VALID_EMERGENCY_STATUSES)}")

    req = db.query(EmergencyRequest).filter(EmergencyRequest.request_code == request_code).first()
    if not req:
        raise HTTPException(status_code=404, detail="Emergency request not found")

    req.status = new_status
    if body.hospital_notes is not None:
        req.hospital_notes = body.hospital_notes
    if new_status in {"ACKNOWLEDGED", "ASSISTANCE_COORDINATED"}:
        req.acknowledged_by = current_user.full_name if current_user else "Hospital Duty Coordinator"

    db.add(
        Notification(
            title=f"Emergency Request {new_status.replace('_', ' ').title()}",
            message=f"Request {req.request_code} updated to {new_status} by hospital staff.",
            category="EMERGENCY",
        )
    )
    db.commit()
    db.refresh(req)
    record_audit_log(db, "UPDATE_EMERGENCY_STATUS", "EMERGENCY_REQUEST", req.request_code, current_user.id if current_user else None, current_user.role if current_user else "HOSPITAL_ADMIN", new_status)
    return {
        "request_code": req.request_code,
        "status": req.status,
        "acknowledged_by": req.acknowledged_by,
        "hospital_notes": req.hospital_notes,
    }


@router.get("/analytics/overview")
def get_hospital_analytics(hospital_id: int = Query(1), db: Session = Depends(get_db)):
    total_appointments = db.query(Appointment).filter(Appointment.hospital_id == hospital_id).count()
    cancelled_appointments = db.query(Appointment).filter(Appointment.hospital_id == hospital_id, Appointment.status == "CANCELLED").count()
    waiting_tokens = db.query(QueueToken).filter(QueueToken.hospital_id == hospital_id, QueueToken.status.in_(["BOOKED", "CHECKED_IN", "WAITING"])).count()
    in_consult = db.query(QueueToken).filter(QueueToken.hospital_id == hospital_id, QueueToken.status == "IN_CONSULTATION").count()
    completed = db.query(QueueToken).filter(QueueToken.hospital_id == hospital_id, QueueToken.status == "COMPLETED").count()
    available_doctors = db.query(Doctor).filter(Doctor.hospital_id == hospital_id, Doctor.is_available == True).count()
    total_doctors = db.query(Doctor).filter(Doctor.hospital_id == hospital_id).count()
    active_emergencies = db.query(EmergencyRequest).filter(EmergencyRequest.hospital_id == hospital_id, EmergencyRequest.status != "CLOSED").count()

    depts = db.query(Department).filter(Department.hospital_id == hospital_id).all()
    dept_load = []
    wait_values = []
    for d in depts:
        dept_waiting = db.query(QueueToken).filter(QueueToken.department_id == d.id, QueueToken.status.in_(["BOOKED", "CHECKED_IN", "WAITING"])).count()
        dept_consult = db.query(QueueToken).filter(QueueToken.department_id == d.id, QueueToken.status == "IN_CONSULTATION").count()
        avg_wait = max(5, dept_waiting * d.avg_consult_minutes // max(1, d.active_counters))
        wait_values.append(avg_wait)
        dept_load.append({
            "department_id": d.id,
            "department_name": d.name,
            "department_code": d.code,
            "waiting_patients": dept_waiting,
            "in_consultation": dept_consult,
            "avg_wait_minutes": avg_wait,
        })

    cancellation_rate = round((cancelled_appointments / total_appointments) * 100, 1) if total_appointments > 0 else 0.0
    avg_wait_overall = round(sum(wait_values) / len(wait_values), 1) if wait_values else 10.0

    return {
        "hospital_id": hospital_id,
        "total_appointments": total_appointments,
        "waiting_patients": waiting_tokens,
        "in_consultation": in_consult,
        "completed_today": completed,
        "available_doctors": available_doctors,
        "total_doctors": total_doctors,
        "active_emergency_requests": active_emergencies,
        "average_wait_minutes": avg_wait_overall,
        "cancellation_rate_percent": cancellation_rate,
        "department_load": dept_load,
        "weekly_volume_demo": [
            {"day": "Mon", "appointments": 92, "walk_ins": 34},
            {"day": "Tue", "appointments": 78, "walk_ins": 26},
            {"day": "Wed", "appointments": 81, "walk_ins": 29},
            {"day": "Thu", "appointments": 74, "walk_ins": 24},
            {"day": "Fri", "appointments": 85, "walk_ins": 31},
            {"day": "Sat", "appointments": 64, "walk_ins": 28},
            {"day": "Sun", "appointments": 41, "walk_ins": 22},
        ],
        "is_demo_analytics": True,
    }


@router.get("/notifications")
def list_notifications(db: Session = Depends(get_db)):
    items = db.query(Notification).order_by(Notification.created_at.desc()).limit(25).all()
    return {
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "category": n.category,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in items
        ]
    }


@router.get("/audit-logs")
def list_audit_logs(db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(40).all()
    return {
        "logs": [
            {
                "id": l.id,
                "actor_role": l.actor_role,
                "action": l.action,
                "resource_type": l.resource_type,
                "resource_id": l.resource_id,
                "details": l.details,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ]
    }
