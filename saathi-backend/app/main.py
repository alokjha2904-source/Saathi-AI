from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import appointments, auth, emergency, hospitals, predictions, queue
from app.seed import seed_demo_data

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Unified backend for SAATHI AI Personal Safety, Smart Healthcare, AI Crowd Prediction, and Hospital Coordination.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Tighten via CORS_ORIGINS in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "SAATHI AI Backend",
        "version": settings.VERSION,
        "demo_mode": settings.DEMO_MODE,
    }


app.include_router(auth.router)
app.include_router(hospitals.router)
app.include_router(appointments.router)
app.include_router(queue.router)
app.include_router(predictions.router)
app.include_router(emergency.router)
