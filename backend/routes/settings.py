import logging
import os

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db
from routes.auth import get_current_user

logger = logging.getLogger("hiresense-settings")
router = APIRouter()


def _safe_settings_response(user: models.User) -> dict:
    return {
        "fullname": user.fullname,
        "email": user.email,
        "company": user.company,
        "job_role": user.job_role,
        "email_alerts": user.email_alerts if user.email_alerts is not None else True,
        "weekly_reports": user.weekly_reports if user.weekly_reports is not None else False,
        "resume_match_alerts": user.resume_match_alerts if user.resume_match_alerts is not None else True,
        "has_openai_api_key": bool(user.openai_api_key),
        "dark_mode": user.dark_mode if user.dark_mode is not None else False,
        "accent_color": user.accent_color or "lavender",
    }


@router.get("/")
def get_settings(current_user: models.User = Depends(get_current_user)):
    return _safe_settings_response(current_user)


@router.put("/")
def update_settings(
    update_data: schemas.SettingsUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    payload = update_data.model_dump(exclude_unset=True)
    # Do not overwrite an existing key with an empty string unless intentionally cleared.
    for key, value in payload.items():
        if key == "openai_api_key" and value == "":
            continue
        setattr(current_user, key, value)

    try:
        db.commit()
        db.refresh(current_user)
    except Exception as exc:
        db.rollback()
        logger.exception("Settings update failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to save settings.")

    return _safe_settings_response(current_user)


@router.post("/test-api-key")
async def test_api_key(current_user: models.User = Depends(get_current_user)):
    if not current_user.openai_api_key:
        raise HTTPException(status_code=400, detail="No API key configured.")

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            res = await client.get(
                "https://api.openai.com/v1/models",
                headers={"Authorization": f"Bearer {current_user.openai_api_key}"},
            )
            if res.status_code == 200:
                return {"status": "ok", "message": "API key connection verified."}
            return {"status": "error", "message": f"Provider rejected the key (HTTP {res.status_code})."}
    except Exception:
        return {"status": "error", "message": "Unable to reach provider API."}


@router.get("/export-data")
def export_data(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    analyses = (
        db.query(models.ResumeAnalysis)
        .filter(models.ResumeAnalysis.user_id == current_user.id)
        .order_by(models.ResumeAnalysis.created_at.desc())
        .all()
    )
    return {
        "id": current_user.id,
        "fullname": current_user.fullname,
        "email": current_user.email,
        "company": current_user.company,
        "job_role": current_user.job_role,
        "settings": {
            "dark_mode": current_user.dark_mode,
            "accent_color": current_user.accent_color,
            "alerts": {
                "email": current_user.email_alerts,
                "weekly": current_user.weekly_reports,
                "matches": current_user.resume_match_alerts,
            },
        },
        "analyses": [
            {
                "id": a.id,
                "resume_name": a.resume_name,
                "job_role": a.job_role,
                "ats_score": a.ats_score,
                "matched_skills": a.matched_skills or [],
                "missing_skills": a.missing_skills or [],
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in analyses
        ],
    }


def _delete_user_analyses(db: Session, user_id: int) -> int:
    rows = (
        db.query(models.ResumeAnalysis)
        .filter(models.ResumeAnalysis.user_id == user_id)
        .all()
    )
    count = len(rows)
    for row in rows:
        if row.file_path and os.path.exists(row.file_path):
            try:
                os.remove(row.file_path)
            except OSError:
                pass
        db.delete(row)
    db.commit()
    return count


@router.delete("/clear-history")
def clear_history(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    try:
        deleted = _delete_user_analyses(db, current_user.id)
        return {"status": "success", "deleted": deleted, "message": "Your analysis history has been cleared."}
    except Exception as exc:
        db.rollback()
        logger.exception("Clear history failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to clear history.")


@router.delete("/delete-all-resumes")
def delete_all_resumes(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    try:
        deleted = _delete_user_analyses(db, current_user.id)
        return {"status": "success", "deleted": deleted, "message": "All your resumes have been deleted."}
    except Exception as exc:
        db.rollback()
        logger.exception("Delete all resumes failed: %s", exc)
        raise HTTPException(status_code=500, detail="Unable to delete resumes.")
