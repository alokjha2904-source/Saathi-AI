from datetime import date
from sqlalchemy.orm import Session
from app.models import (
    Appointment,
    Department,
    Doctor,
    DoctorSchedule,
    EmergencyRequest,
    Hospital,
    HospitalOperatingHours,
    QueueHistory,
    QueueToken,
    User,
)
from app.security import hash_password


def seed_demo_data(db: Session) -> None:
    """Seeds clearly labelled demonstration hospitals, doctors, schedules, queue tokens, and staff accounts."""
    if db.query(Hospital).count() > 0:
        return

    hospitals_data = [
        {
            "name": "KIIT KIMS Smart Hospital (Demo)",
            "address": "KIIT Campus 5, Patia, Bhubaneswar",
            "city": "Bhubaneswar",
            "latitude": 20.3541,
            "longitude": 85.8145,
            "phone": "+91 674 2725113",
            "services_csv": "24x7 Emergency,Trauma Care,General OPD,Cardiology,Pediatrics,Pharmacy,Diagnostics",
            "emergency_capable": True,
        },
        {
            "name": "Apollo Care Bhubaneswar (Demo)",
            "address": "Plot 251, Sainik School Road, Unit 15, Bhubaneswar",
            "city": "Bhubaneswar",
            "latitude": 20.3056,
            "longitude": 85.8318,
            "phone": "+91 674 6661016",
            "services_csv": "24x7 Emergency,ICU,Orthopedics,General Medicine,Cardiology,Lab",
            "emergency_capable": True,
        },
        {
            "name": "AIIMS Regional Outreach Center (Demo)",
            "address": "Sijua, Patrapada, Bhubaneswar",
            "city": "Bhubaneswar",
            "latitude": 20.2389,
            "longitude": 85.7745,
            "phone": "+91 674 2476789",
            "services_csv": "Emergency,General Medicine,Pediatrics,Gynecology,Women's Health",
            "emergency_capable": True,
        },
    ]

    hospitals = []
    for h_data in hospitals_data:
        h = Hospital(**h_data, is_participating=True, is_demo=True)
        db.add(h)
        db.flush()
        db.add(HospitalOperatingHours(hospital_id=h.id, day_of_week="Daily", open_time="00:00", close_time="23:59", is_24x7=True))
        hospitals.append(h)

    dept_templates = [
        ("General Medicine", "GEN", "Ground Floor", 10, 3),
        ("Emergency & Trauma", "EMG", "Ground Floor - Wing A", 8, 4),
        ("Cardiology", "CRD", "2nd Floor", 15, 2),
        ("Pediatrics", "PED", "1st Floor", 12, 2),
        ("Orthopedics", "ORT", "3rd Floor", 14, 2),
    ]

    doctors_templates = {
        "GEN": [
            ("Dr. Ananya Mohanty (Demo)", "General Physician", "MBBS, MD (Medicine)", "09:00 AM - 02:00 PM"),
            ("Dr. Rajeshwar Nayak (Demo)", "Internal Medicine", "MBBS, MD", "10:00 AM - 04:00 PM"),
        ],
        "EMG": [
            ("Dr. Siddharth Das (Demo)", "Emergency & Trauma", "MBBS, MD (Emergency Med)", "24x7 Rotational"),
        ],
        "CRD": [
            ("Dr. Meera Patnaik (Demo)", "Cardiologist", "MBBS, DM (Cardiology)", "09:30 AM - 01:30 PM"),
        ],
        "PED": [
            ("Dr.Subhashree Sen (Demo)", "Pediatrician", "MBBS, MD (Pediatrics)", "09:00 AM - 03:00 PM"),
        ],
        "ORT": [
            ("Dr. Vikramjit Panda (Demo)", "Orthopedic Surgeon", "MBBS, MS (Ortho)", "10:00 AM - 03:00 PM"),
        ],
    }

    created_depts = []
    created_doctors = []
    for h_idx, h in enumerate(hospitals):
        for name, code, floor, avg_min, counters in dept_templates:
            dept = Department(
                hospital_id=h.id,
                name=name,
                code=code,
                floor=floor,
                avg_consult_minutes=avg_min + h_idx,
                active_counters=counters,
            )
            db.add(dept)
            db.flush()
            created_depts.append(dept)

            for d_name, spec, qual, timings in doctors_templates.get(code, []):
                doc = Doctor(
                    hospital_id=h.id,
                    department_id=dept.id,
                    name=d_name,
                    specialization=spec,
                    qualification=qual,
                    consultation_timings=timings,
                    is_available=True,
                    max_daily_patients=24,
                    is_demo=True,
                )
                db.add(doc)
                db.flush()
                db.add(DoctorSchedule(doctor_id=doc.id, day_of_week="Daily", start_time="09:00", end_time="17:00", slot_duration_minutes=30))
                created_doctors.append(doc)

    # Demo Users for RBAC
    demo_users = [
        User(username="patient_demo", full_name="Priya Sharma (Demo)", phone="+919876543210", email="priya@demo.saathi.ai", password_hash=hash_password("demo123"), role="PATIENT"),
        User(username="admin_kims", full_name="Dr. Admin KIMS (Demo)", phone="+916742725113", email="admin@kims.demo.saathi.ai", password_hash=hash_password("admin123"), role="HOSPITAL_ADMIN", hospital_id=hospitals[0].id),
        User(username="reception_kims", full_name="Desk Reception (Demo)", phone="+916742725114", email="desk@kims.demo.saathi.ai", password_hash=hash_password("desk123"), role="RECEPTIONIST", hospital_id=hospitals[0].id),
        User(username="doctor_kims", full_name="Dr. Ananya Mohanty (Demo)", phone="+916742725115", email="ananya@kims.demo.saathi.ai", password_hash=hash_password("doc123"), role="DOCTOR", hospital_id=hospitals[0].id),
        User(username="platform_admin", full_name="SAATHI Platform Admin", phone="+911120000000", email="platform@saathi.ai", password_hash=hash_password("platform123"), role="PLATFORM_ADMIN"),
    ]
    for u in demo_users:
        db.add(u)
    db.flush()

    today_str = date.today().isoformat()
    first_hosp = hospitals[0]
    gen_dept = next(d for d in created_depts if d.hospital_id == first_hosp.id and d.code == "GEN")
    gen_doc = next(doc for doc in created_doctors if doc.department_id == gen_dept.id)

    sample_queue = [
        ("GEN-101", "Aarav Verma (Demo)", "09:00 AM", "IN_CONSULTATION", 0, False),
        ("GEN-102", "Sneha Mishra (Demo)", "09:30 AM", "WAITING", 10, False),
        ("GEN-103", "Rohan Behera (Demo)", "10:00 AM", "CHECKED_IN", 22, True),
        ("GEN-104", "Kavita Nair (Demo)", "10:30 AM", "BOOKED", 34, False),
    ]
    for idx, (tok_num, pat_name, slot, st, wait_m, walk_in) in enumerate(sample_queue, start=1):
        appt = Appointment(
            appointment_code=f"APT-DEMO-{100 + idx}",
            patient_user_id=demo_users[0].id if idx == 4 else None,
            patient_name=pat_name,
            patient_phone="+91987650000" + str(idx),
            hospital_id=first_hosp.id,
            department_id=gen_dept.id,
            doctor_id=gen_doc.id,
            appointment_date=today_str,
            slot_time=slot,
            status=st,
            active_lock_key="ACTIVE",
            is_walk_in=walk_in,
            is_demo=True,
        )
        db.add(appt)
        db.flush()

        tok = QueueToken(
            token_number=tok_num,
            appointment_id=appt.id,
            hospital_id=first_hosp.id,
            department_id=gen_dept.id,
            doctor_id=gen_doc.id,
            patient_display_name=pat_name.split(" ")[0] + " " + pat_name.split(" ")[1][0] + ".",
            queue_date=today_str,
            position_order=idx,
            status=st,
            estimated_wait_minutes=wait_m,
            is_walk_in=walk_in,
            is_demo=True,
        )
        db.add(tok)
        db.flush()
        db.add(QueueHistory(token_id=tok.id, from_status=None, to_status=st, changed_by="DEMO_SEED", notes="Initial demonstration queue"))

    db.add(
        EmergencyRequest(
            request_code="EMR-DEMO-01",
            saathi_event_id="SOS-DEMO-901",
            patient_label="Demo SOS User",
            contact_phone_masked="+91******3210",
            latitude=20.3541,
            longitude=85.8145,
            incident_type="Medical Emergency",
            urgency="HIGH",
            hospital_id=first_hosp.id,
            user_consent_given=True,
            status="SENT_TO_HOSPITAL",
            is_demo=True,
        )
    )
    db.commit()
