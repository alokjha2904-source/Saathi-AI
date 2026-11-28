from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.security import create_access_token, get_current_user, hash_password, record_audit_log, verify_password

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    full_name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    password: str


@router.post("/login")
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == body.username).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    token = create_access_token(user.id, user.username, user.role, user.hospital_id)
    record_audit_log(db, "LOGIN", "USER", str(user.id), user.id, user.role, f"User {user.username} logged in")
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "role": user.role,
            "hospital_id": user.hospital_id,
        },
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_patient(body: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.username == body.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")

    user = User(
        username=body.username,
        full_name=body.full_name,
        phone=body.phone,
        email=body.email,
        password_hash=hash_password(body.password),
        role="PATIENT",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    record_audit_log(db, "REGISTER", "USER", str(user.id), user.id, user.role, "Patient registered")
    token = create_access_token(user.id, user.username, user.role, None)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "role": user.role,
            "hospital_id": None,
        },
    }


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "username": current_user.username,
        "full_name": current_user.full_name,
        "phone": current_user.phone,
        "email": current_user.email,
        "role": current_user.role,
        "hospital_id": current_user.hospital_id,
    }
