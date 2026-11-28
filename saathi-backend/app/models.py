from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(80), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    phone = Column(String(30), nullable=True)
    email = Column(String(120), nullable=True)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(40), nullable=False, default="PATIENT")  # PATIENT, DOCTOR, RECEPTIONIST, HOSPITAL_ADMIN, PLATFORM_ADMIN
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    address = Column(String(255), nullable=False)
    city = Column(String(80), nullable=False, default="Bhubaneswar")
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    phone = Column(String(40), nullable=False)
    services_csv = Column(String(500), nullable=False, default="Emergency,OPD,Pharmacy")
    emergency_capable = Column(Boolean, default=True)
    is_participating = Column(Boolean, default=True)
    is_demo = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    departments = relationship("Department", back_populates="hospital", cascade="all, delete-orphan")
    operating_hours = relationship("HospitalOperatingHours", back_populates="hospital", cascade="all, delete-orphan")


class HospitalOperatingHours(Base):
    __tablename__ = "hospital_operating_hours"

    id = Column(Integer, primary_key=True, index=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    day_of_week = Column(String(20), nullable=False)  # Mon..Sun or Daily
    open_time = Column(String(10), nullable=False, default="00:00")
    close_time = Column(String(10), nullable=False, default="23:59")
    is_24x7 = Column(Boolean, default=True)

    hospital = relationship("Hospital", back_populates="operating_hours")


class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    name = Column(String(120), nullable=False)
    code = Column(String(20), nullable=False)
    floor = Column(String(40), nullable=False, default="Ground Floor")
    avg_consult_minutes = Column(Integer, nullable=False, default=12)
    active_counters = Column(Integer, nullable=False, default=2)

    hospital = relationship("Hospital", back_populates="departments")
    doctors = relationship("Doctor", back_populates="department", cascade="all, delete-orphan")


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)
    name = Column(String(120), nullable=False)
    specialization = Column(String(120), nullable=False)
    qualification = Column(String(120), nullable=False, default="MBBS, MD")
    consultation_timings = Column(String(120), nullable=False, default="09:00 AM - 02:00 PM")
    is_available = Column(Boolean, default=True)
    max_daily_patients = Column(Integer, default=24)
    is_demo = Column(Boolean, default=True)

    department = relationship("Department", back_populates="doctors")
    schedules = relationship("DoctorSchedule", back_populates="doctor", cascade="all, delete-orphan")


class DoctorSchedule(Base):
    __tablename__ = "doctor_schedules"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    day_of_week = Column(String(20), nullable=False, default="Daily")
    start_time = Column(String(10), nullable=False, default="09:00")
    end_time = Column(String(10), nullable=False, default="17:00")
    slot_duration_minutes = Column(Integer, nullable=False, default=30)

    doctor = relationship("Doctor", back_populates="schedules")


class Appointment(Base):
    __tablename__ = "appointments"
    __table_args__ = (
        UniqueConstraint("doctor_id", "appointment_date", "slot_time", "active_lock_key", name="uq_active_doctor_slot"),
    )

    id = Column(Integer, primary_key=True, index=True)
    appointment_code = Column(String(32), unique=True, nullable=False, index=True)
    patient_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    patient_name = Column(String(120), nullable=False)
    patient_phone = Column(String(30), nullable=False)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    appointment_date = Column(String(20), nullable=False)  # YYYY-MM-DD
    slot_time = Column(String(20), nullable=False)  # e.g. 09:00 AM
    status = Column(String(30), nullable=False, default="BOOKED")  # BOOKED, CHECKED_IN, WAITING, IN_CONSULTATION, COMPLETED, CANCELLED
    # Allows cancelled slots to be rebooked while strictly preventing active double booking at DB level
    active_lock_key = Column(String(40), nullable=False, default="ACTIVE")
    is_walk_in = Column(Boolean, default=False)
    is_demo = Column(Boolean, default=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class QueueToken(Base):
    __tablename__ = "queue_tokens"

    id = Column(Integer, primary_key=True, index=True)
    token_number = Column(String(24), nullable=False, index=True)
    appointment_id = Column(Integer, ForeignKey("appointments.id"), nullable=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=True)
    patient_display_name = Column(String(80), nullable=False)
    queue_date = Column(String(20), nullable=False)
    position_order = Column(Integer, nullable=False, default=1)
    status = Column(String(30), nullable=False, default="BOOKED")  # BOOKED, CHECKED_IN, WAITING, IN_CONSULTATION, COMPLETED, CANCELLED
    estimated_wait_minutes = Column(Integer, nullable=False, default=15)
    is_walk_in = Column(Boolean, default=False)
    is_demo = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class PatientCheckIn(Base):
    __tablename__ = "patient_check_ins"

    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(Integer, ForeignKey("appointments.id"), nullable=True)
    token_id = Column(Integer, ForeignKey("queue_tokens.id"), nullable=False)
    checked_in_at = Column(DateTime(timezone=True), default=utcnow)
    checked_in_by = Column(String(80), nullable=False, default="SELF")


class QueueHistory(Base):
    __tablename__ = "queue_history"

    id = Column(Integer, primary_key=True, index=True)
    token_id = Column(Integer, ForeignKey("queue_tokens.id"), nullable=False)
    from_status = Column(String(30), nullable=True)
    to_status = Column(String(30), nullable=False)
    changed_by = Column(String(80), nullable=False, default="SYSTEM")
    notes = Column(String(255), nullable=True)
    changed_at = Column(DateTime(timezone=True), default=utcnow)


class CrowdPrediction(Base):
    __tablename__ = "crowd_predictions"

    id = Column(Integer, primary_key=True, index=True)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)
    forecast_timestamp = Column(DateTime(timezone=True), default=utcnow)
    horizon_hours = Column(Integer, nullable=False, default=1)  # 1 or 3
    predicted_patient_count = Column(Float, nullable=False)
    predicted_wait_minutes = Column(Integer, nullable=False)
    crowd_level = Column(String(20), nullable=False)  # LOW, MODERATE, HIGH
    confidence_lower = Column(Float, nullable=False)
    confidence_upper = Column(Float, nullable=False)
    model_name = Column(String(80), nullable=False)
    is_demo_prediction = Column(Boolean, default=True)


class EmergencyRequest(Base):
    __tablename__ = "emergency_requests"

    id = Column(Integer, primary_key=True, index=True)
    request_code = Column(String(32), unique=True, nullable=False, index=True)
    saathi_event_id = Column(String(40), nullable=False)
    patient_label = Column(String(80), nullable=False, default="SAATHI User")
    contact_phone_masked = Column(String(30), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    incident_type = Column(String(80), nullable=False, default="Medical Emergency")
    urgency = Column(String(20), nullable=False, default="HIGH")
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=False)
    user_consent_given = Column(Boolean, nullable=False, default=True)
    status = Column(String(40), nullable=False, default="SENT_TO_HOSPITAL")
    # EMERGENCY_REQUEST_CREATED, SENT_TO_HOSPITAL, ACKNOWLEDGED, ASSISTANCE_COORDINATED, CLOSED
    acknowledged_by = Column(String(80), nullable=True)
    hospital_notes = Column(Text, nullable=True)
    is_demo = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    title = Column(String(160), nullable=False)
    message = Column(String(500), nullable=False)
    category = Column(String(40), nullable=False, default="APPOINTMENT")
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_user_id = Column(Integer, nullable=True)
    actor_role = Column(String(40), nullable=False, default="SYSTEM")
    action = Column(String(80), nullable=False)
    resource_type = Column(String(60), nullable=False)
    resource_id = Column(String(60), nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)
