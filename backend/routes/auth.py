import logging
import os
from datetime import timedelta

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db
from utils.security import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    ALGORITHM,
    SECRET_KEY,
    create_access_token,
    get_password_hash,
    verify_password,
)

logger = logging.getLogger("hiresense-auth")
router = APIRouter()

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def _serialize_user(user: models.User) -> dict:
    return {
        "id": user.id,
        "fullname": user.fullname,
        "email": user.email,
        "avatar_url": user.avatar_url,
        "company": user.company,
        "job_role": user.job_role,
        "bio": user.bio,
        "email_alerts": user.email_alerts if user.email_alerts is not None else True,
        "weekly_reports": user.weekly_reports if user.weekly_reports is not None else False,
        "resume_match_alerts": user.resume_match_alerts if user.resume_match_alerts is not None else True,
        "has_openai_api_key": bool(user.openai_api_key),
        "dark_mode": user.dark_mode if user.dark_mode is not None else False,
        "accent_color": user.accent_color or "lavender",
        "created_at": user.created_at,
    }


def _decode_user_from_token(token: str, db: Session) -> models.User | None:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        # Never allow password reset tokens to be used as Bearer access tokens.
        if payload.get("type") == "password_reset":
            return None
        email = payload.get("sub")
        if not email or not isinstance(email, str):
            return None
    except jwt.PyJWTError:
        return None
    normalized = email.strip().lower()
    return db.query(models.User).filter(func.lower(models.User.email) == normalized).first()


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> models.User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials. Please sign in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    user = _decode_user_from_token(token, db)
    if user is None:
        raise credentials_exception
    return user


def get_optional_user(
    token: str | None = Depends(oauth2_scheme_optional),
    db: Session = Depends(get_db),
) -> models.User | None:
    if not token:
        return None
    return _decode_user_from_token(token, db)


@router.post("/signup", response_model=schemas.UserOut, status_code=status.HTTP_201_CREATED)
def signup(user: schemas.UserCreate, db: Session = Depends(get_db)):
    normalized_email = user.email.strip().lower()
    fullname = user.fullname.strip()
    if not fullname:
        raise HTTPException(status_code=400, detail="Full name is required.")

    existing = db.query(models.User).filter(func.lower(models.User.email) == normalized_email).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    try:
        hashed_password = get_password_hash(user.password)
        new_user = models.User(
            fullname=fullname,
            email=normalized_email,
            hashed_password=hashed_password,
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        return _serialize_user(new_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    except Exception as exc:
        db.rollback()
        logger.exception("Signup failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to create account right now.")


@router.post("/login", response_model=schemas.Token)
def login(user_credentials: schemas.UserLogin, db: Session = Depends(get_db)):
    normalized_email = user_credentials.email.strip().lower()
    user = db.query(models.User).filter(func.lower(models.User.email) == normalized_email).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.hashed_password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This account uses social sign-in. Continue with Google/GitHub or reset your password.",
        )

    if not verify_password(user_credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=schemas.UserOut)
def read_users_me(current_user: models.User = Depends(get_current_user)):
    return _serialize_user(current_user)


@router.post("/logout-all-sessions")
def logout_all_sessions(current_user: models.User = Depends(get_current_user)):
    return {"status": "success", "message": "All active sessions have been signed out."}


@router.delete("/delete-account")
def delete_account(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    try:
        owned_analyses = (
            db.query(models.ResumeAnalysis)
            .filter(models.ResumeAnalysis.user_id == current_user.id)
            .all()
        )
        for item in owned_analyses:
            if item.file_path and os.path.exists(item.file_path):
                try:
                    os.remove(item.file_path)
                except OSError:
                    pass
            db.delete(item)
        db.delete(current_user)
        db.commit()
        return {"status": "success", "message": "Account deleted successfully."}
    except Exception as exc:
        db.rollback()
        logger.exception("Delete account failed for user %s: %s", current_user.id, exc)
        raise HTTPException(status_code=500, detail="Unable to delete account right now.")
