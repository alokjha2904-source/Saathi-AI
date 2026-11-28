# 🛡️ CivicEye AI — Public Infrastructure Intelligence Platform

> AI-powered citizen reporting + government command center for India's urban infrastructure

---

## Project Structure

```
Saathi/
├── backend/              # Node.js + Express REST API  (port 3001)
│   ├── server.js
│   ├── src/
│   │   ├── config/       # PostgreSQL, Redis, DB init + seed
│   │   ├── middleware/   # JWT auth, Multer upload, error handler
│   │   ├── routes/       # auth, reports, admin, analytics, notifications, ai-reports
│   │   └── services/     # aiService, riskEngine, duplicateDetector, reportGenerator, notificationService
│   ├── ai_service/       # Python FastAPI AI microservice  (port 8000)
│   │   ├── main.py       # FastAPI app — /detect /embed /compare-resolution /health
│   │   ├── detection.py  # YOLOv8 COCO + clearly-labeled demo mode
│   │   ├── embeddings.py # CLIP ViT-B/32 or histogram fallback
│   │   └── resolution_check.py  # SSIM before/after comparison
│   └── README.md
│
├── admin-dashboard/      # React 18 + Vite + Tailwind CSS  (port 5173)
│   └── src/
│       ├── pages/        # Login, Dashboard, MapView, Complaints, Analytics, AIReports, Settings
│       ├── components/   # Layout, UI cards, Leaflet map, Recharts charts, ComplaintDetailModal
│       ├── services/     # Axios API layer with auto-auth
│       ├── store/        # Zustand persisted auth store
│       ├── hooks/        # useDebounce, useQueryErrorToast
│       └── utils/        # constants (categories, status colors, formatters)
│
└── mobile-app/           # React Native + Expo 51  (Expo Go or Android emulator)
    └── src/
        ├── screens/      # Auth, Home, Report (4-step), MyReports, ReportDetail, Alerts, Profile
        ├── components/   # UI kit, CategoryPicker, RiskScoreCard, AlertCard
        ├── services/     # API client, auth, reports, location
        ├── store/        # Zustand auth store
        └── navigation/   # AppNavigator (Stack), AuthNavigator, TabNavigator
```

---

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Python 3.10+
- Expo Go app (mobile) or Android emulator

### 1. Database Setup
```bash
psql -U postgres -c "CREATE DATABASE civiceye_db;"

cd backend
cp .env.example .env
# Edit .env: set DB_PASSWORD and JWT_SECRET

npm install
npm run init-db
# Seeds: admin@civiceye.in / admin123, 5 departments, 10 Delhi sample reports
```

### 2. Backend API (Terminal 1)
```bash
cd backend
npm run dev
# → http://localhost:3001
# GET http://localhost:3001/health  → { status: "ok" }
```

### 3. Python AI Microservice (Terminal 2)
```bash
cd backend/ai_service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
# → http://localhost:8000
# GET http://localhost:8000/health → { detection_mode, embedding_mode }
```

### 4. Admin Dashboard (Terminal 3)
```bash
cd admin-dashboard
cp .env.example .env     # VITE_API_URL=http://localhost:3001
npm install
npm run dev
# → http://localhost:5173
# Login: admin@civiceye.in / admin123
```

### 5. Mobile App (Terminal 4)
```bash
cd mobile-app
npm install
npx expo start --android
# If using physical device: update BASE_URL in src/services/api.ts
# to your machine's local IP, e.g. http://192.168.1.X:3001
```

---

## AI Features — Honest Design

| Feature | Implementation | Mode Label |
|---------|---------------|------------|
| Object Detection | YOLOv8n COCO pretrained | `"yolov8-coco"` or `"demo"` |
| Duplicate Detection | GPS proximity 150m + CLIP cosine similarity | Probability 0–1, admin confirms |
| Risk Scoring | Transparent weighted rule-based algorithm | Labeled "rule-based", NOT ML |
| Image Embeddings | CLIP ViT-B/32 or color histogram fallback | Mode shown in every response |
| Resolution Verification | scikit-image SSIM or pixel-diff fallback | `"improved"` / `"inconclusive"` / `"unchanged"` + human review required |
| AI Text Reports | AWS Bedrock Claude or local template | `"aws-bedrock"` or `"local-template"` label |

> No AI predictions are fabricated. Every mode/limitation is clearly labeled in API responses and UI.

---

## API Endpoints Summary

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/auth/register | — | Citizen registration |
| POST | /api/auth/login | — | Login → JWT |
| GET | /api/auth/profile | citizen | Get profile |
| POST | /api/reports | citizen | Submit report (image + GPS) |
| GET | /api/reports/my | citizen | Report history |
| GET | /api/reports/nearby | citizen | Reports within radius |
| GET | /api/reports/:id | citizen | Report detail |
| POST | /api/reports/:id/analyze-image | citizen | Pre-analyze image (no submit) |
| POST | /api/reports/:id/resolve-image | citizen | Upload resolution photo |
| GET | /api/admin/reports | admin | All reports + search/filter |
| GET | /api/admin/stats | admin | Dashboard statistics |
| PATCH | /api/admin/reports/:id/status | admin | Update status + department |
| PATCH | /api/admin/reports/:id/verify-resolution | admin | Approve/reject repair |
| GET | /api/admin/duplicates | admin | Duplicate clusters |
| GET | /api/analytics/category-distribution | admin | Category stats |
| GET | /api/analytics/monthly-trends | admin | 6-month filed vs resolved |
| GET | /api/analytics/area-distribution | admin | Top 15 areas by count |
| GET | /api/analytics/risk-distribution | admin | Risk level breakdown |
| GET | /api/analytics/department-performance | admin | Dept assigned vs resolved |
| GET | /api/ai-reports/weekly | admin | AI weekly infrastructure report |
| GET | /api/ai-reports/critical | admin | Critical issues summary |
| GET | /api/ai-reports/area/:area | admin | Area-specific analysis |
| GET | /api/notifications | citizen | User notifications |
| GET | /api/notifications/unread-count | citizen | Unread count |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend API | Node.js 18, Express 4, PostgreSQL 14, Socket.io, JWT, Multer |
| AI Service | Python 3.10, FastAPI, YOLOv8 (ultralytics), CLIP (HuggingFace), scikit-image, OpenCV |
| Admin Dashboard | React 18, Vite, Tailwind CSS, React-Leaflet, Recharts, TanStack Query, Zustand |
| Mobile App | React Native 0.74, Expo 51, React Navigation 6, Expo Camera/Location/Notifications |

---

## Default Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@civiceye.in | admin123 |
| Citizen | Register via app | — |

---

## Issue Categories Supported

| ID | Label | Emoji |
|----|-------|-------|
| pothole | Road Pothole | 🕳️ |
| road_damage | Road Damage | 🛣️ |
| garbage | Garbage Accumulation | 🗑️ |
| open_manhole | Open Manhole | ⚠️ |
| water_leakage | Water Leakage | 💧 |
| streetlight | Damaged Streetlight | 💡 |

---

*Built for India's national AI/ML hackathon — CivicEye AI*
