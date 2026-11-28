# SAATHI AI — Smart Assistance, Safety & Healthcare Intelligence Platform

## What Was Upgraded (Preserving All Existing SAATHI SOS Features)

### 1. Android Application (`app/`)
All existing SAATHI personal safety features remain intact:
- Hardware Shake-to-SOS, Volume-Down Hold, 4-Tap SOS, 3-second cancellation window
- `EmergencyDispatcher` SMS + GPS + `EmergencyService` Foreground Service + 112 calling
- Safety Circle, Walk With Me, AI Emergency Assistant, Nearby Safe Places, Demo Mode, Hindi/English, Accessibility

**New Integrated Modules:**
- **4-Section Bottom Navigation** ([SaathiBottomBar.kt](file:///c:/Users/alokj/Downloads/Saathi/app/src/main/java/com/saathi/app/ui/components/SaathiBottomBar.kt), [SaathiApp.kt](file:///c:/Users/alokj/Downloads/Saathi/app/src/main/java/com/saathi/app/SaathiApp.kt)):
  - **Safety**: Original `HomeScreen` + SOS + Quick Actions
  - **Healthcare** ([HealthcareScreen.kt](file:///c:/Users/alokj/Downloads/Saathi/app/src/main/java/com/saathi/app/ui/screens/healthcare/HealthcareScreen.kt)): Hospital Discovery, Department Filtering, Maps Navigation, Hospital Load Balancing Comparison, Doctor Discovery, Online Appointment Booking, and Smart Wait-Time Slot Optimization
  - **Smart Hospital** ([SmartHospitalScreen.kt](file:///c:/Users/alokj/Downloads/Saathi/app/src/main/java/com/saathi/app/ui/screens/healthcare/SmartHospitalScreen.kt)): Digital Queue Token Card, Check-In / Cancel, Live Queue Monitoring, and AI Crowd Forecast
  - **Profile**: Existing `ProfileScreen` & Settings
- **Consent-Based SOS-to-Hospital Coordination** ([EmergencyActiveScreen.kt](file:///c:/Users/alokj/Downloads/Saathi/app/src/main/java/com/saathi/app/ui/screens/emergency/EmergencyActiveScreen.kt)): Optional, non-blocking card during active SOS that requires explicit user consent before sharing SOS event ID, coordinates, and incident type with a selected participating hospital.

---

### 2. FastAPI Backend & PostgreSQL Schema (`saathi-backend/`)
- **14 Relational Tables** in `app/models.py`: `users`, `hospitals`, `hospital_operating_hours`, `departments`, `doctors`, `doctor_schedules`, `appointments` (with DB-level `uq_active_doctor_slot` unique constraint preventing double booking), `queue_tokens`, `patient_check_ins`, `queue_history`, `crowd_predictions`, `emergency_requests`, `notifications`, `audit_logs`.
- **RBAC Security** (`app/security.py`): JWT Bearer auth + roles (`PATIENT`, `DOCTOR`, `RECEPTIONIST`, `HOSPITAL_ADMIN`, `PLATFORM_ADMIN`).
- **AI Crowd Prediction Engine** (`app/ml/crowd_predictor.py`):
  - Compares Statistical Baseline (Historical Mean) vs. Random Forest Regressor vs. Gradient Boosting Regressor using a **time-based 75% train / 25% test split** (no data leakage).
  - Evaluates with MAE, RMSE, department-wise error, and time-of-day period breakdown.
  - Explicitly labels synthetic 90-day demonstration data (`is_demo_prediction=True`).

**Run Backend:**
```powershell
saathi-backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir saathi-backend --host 0.0.0.0 --port 8000
```
*(Set `DATABASE_URL=postgresql://user:pass@localhost:5432/saathi_ai` in `.env` for PostgreSQL; defaults to local SQLite `saathi_ai.db` for zero-setup demo.)*

---

### 3. Hospital Administration Web Dashboard (`saathi-hospital-dashboard/`)
React.js + Tailwind CSS Healthcare Command Center with Dark/Light mode:
- **Hospital Overview** (KPIs + department load)
- **AI Crowd Forecast** (1h/3h predictions, hourly trend bar chart, MAE/RMSE model comparison)
- **Queue Management** (walk-in registration, digital token generation, live status updates)
- **Doctor Management** (add doctors, toggle availability)
- **Analytics** (weekly appointments vs walk-ins, cancellation rate)
- **SOS Coordination Inbox** (acknowledge / coordinate / close consent-based SOS requests)

**Run Dashboard:**
```powershell
cd saathi-hospital-dashboard
npm run dev
```
*(Demo Hospital Admin login: `admin_kims` / `admin123`)*
