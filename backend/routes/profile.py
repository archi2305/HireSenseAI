import logging
import os
import shutil
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from database import get_db
from routes.auth import get_current_user
from utils.security import get_password_hash, verify_password

logger = logging.getLogger("hiresense-profile")
router = APIRouter(prefix="/profile", tags=["profile"])

UPLOAD_DIR = "uploads/avatars"
os.makedirs(UPLOAD_DIR, exist_ok=True)
ALLOWED_AVATAR_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_AVATAR_BYTES = 5 * 1024 * 1024


class ProfileUpdate(BaseModel):
    fullname: Optional[str] = Field(default=None, max_length=120)
    company: Optional[str] = Field(default=None, max_length=120)
    job_role: Optional[str] = Field(default=None, max_length=120)
    bio: Optional[str] = Field(default=None, max_length=500)
    preferred_roles: Optional[List[str]] = None
    preferred_skills: Optional[List[str]] = None
    email_alerts: Optional[bool] = None
    weekly_reports: Optional[bool] = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


@router.get("/me")
def get_profile(current_user: models.User = Depends(get_current_user)):
    return {
        "fullname": current_user.fullname,
        "email": current_user.email,
        "company": current_user.company,
        "job_role": current_user.job_role,
        "bio": current_user.bio,
        "avatar_url": current_user.avatar_url,
        "preferred_roles": current_user.preferred_roles if current_user.preferred_roles else [],
        "preferred_skills": current_user.preferred_skills if current_user.preferred_skills else [],
        "email_alerts": current_user.email_alerts if current_user.email_alerts is not None else True,
        "weekly_reports": current_user.weekly_reports if current_user.weekly_reports is not None else False,
    }


@router.put("/me")
def update_profile(
    profile_data: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    data_dict = profile_data.model_dump(exclude_unset=True)
    for key, value in data_dict.items():
        setattr(current_user, key, value)
    try:
        db.commit()
        db.refresh(current_user)
    except Exception as exc:
        db.rollback()
        logger.exception("Profile update failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to update profile.")

    return {"message": "Profile updated successfully."}


@router.post("/avatar")
def upload_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")

    file_ext = os.path.splitext(os.path.basename(file.filename))[1].lower()
    if file_ext not in ALLOWED_AVATAR_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Invalid image format. Please upload PNG, JPG, JPEG, WEBP, or GIF.",
        )

    unique_filename = f"{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        if os.path.getsize(file_path) == 0:
            os.remove(file_path)
            raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
        if os.path.getsize(file_path) > MAX_AVATAR_BYTES:
            os.remove(file_path)
            raise HTTPException(status_code=400, detail="Image exceeds 5 MB limit.")

        url_path = f"/avatars/{unique_filename}"
        current_user.avatar_url = url_path
        db.commit()
        db.refresh(current_user)
        return {"avatar_url": url_path}
    except HTTPException:
        raise
    except Exception as exc:
        db.rollback()
        if os.path.exists(file_path):
            os.remove(file_path)
        logger.exception("Avatar upload failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to upload profile image.")


@router.post("/change-password")
def change_password(
    req: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    if not current_user.hashed_password:
        raise HTTPException(
            status_code=400,
            detail="This account uses social sign-in and has no password set. Use Forgot Password to set one.",
        )

    if not verify_password(req.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    try:
        current_user.hashed_password = get_password_hash(req.new_password)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.exception("Change password failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to update password.")

    return {"message": "Password changed successfully."}


@router.get("/activity")
def get_activity(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    total_analyzed = (
        db.query(models.ResumeAnalysis)
        .filter(models.ResumeAnalysis.user_id == current_user.id)
        .count()
    )
    high_matches = (
        db.query(models.ResumeAnalysis)
        .filter(
            models.ResumeAnalysis.user_id == current_user.id,
            models.ResumeAnalysis.ats_score >= 80,
        )
        .count()
    )
    return {
        "total_analyzed": total_analyzed,
        "reports_generated": total_analyzed,
        "high_matches": high_matches,
        "last_login": datetime.now(timezone.utc).isoformat(),
    }
