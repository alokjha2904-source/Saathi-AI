# CivicEye AI — Backend

## Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Python 3.10+ (for AI service)
- Redis (optional, for caching)

## Setup

### 1. Install dependencies
```bash
cd backend
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your database credentials
```

### 3. Initialize database
```bash
npm run init-db
```

### 4. Start the server
```bash
npm run dev      # development
npm start        # production
```

### 5. Start AI microservice (separate terminal)
```bash
cd backend/ai_service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/register | Register citizen |
| POST | /api/auth/login | Login |
| GET | /api/auth/profile | Get profile |
| POST | /api/reports | Submit report |
| GET | /api/reports/nearby | Nearby issues |
| GET | /api/reports/my | My reports |
| GET | /api/admin/reports | All reports (admin) |
| PATCH | /api/admin/reports/:id/status | Update status |
| GET | /api/analytics/category-distribution | Category stats |
| GET | /api/ai-reports/weekly | AI weekly report |

## Default Credentials
- Admin: admin@civiceye.in / admin123
