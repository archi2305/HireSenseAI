import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db
from services.email_service import send_reset_password_email
from utils.security import get_password_hash
from utils.token import create_password_reset_token, verify_password_reset_token

logger = logging.getLogger("hiresense-password")
router = APIRouter()


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    normalized_email = req.email.strip().lower()
    user = db.query(models.User).filter(func.lower(models.User.email) == normalized_email).first()
    if user:
        token = create_password_reset_token(user.email)
        send_reset_password_email(user.email, token)

    # Always return the same generic message to prevent email enumeration.
    return {
        "message": "If an account exists for that email address, password reset instructions have been sent."
    }


@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    email = verify_password_reset_token(req.token)
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset link is invalid or has expired.",
        )

    user = db.query(models.User).filter(func.lower(models.User.email) == email).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not found.",
        )

    try:
        user.hashed_password = get_password_hash(req.new_password)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.exception("Password reset DB update failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to update password right now.")

    return {"message": "Your password has been updated. You can now sign in."}
