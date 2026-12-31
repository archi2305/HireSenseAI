import logging
import os
from datetime import timedelta
from urllib.parse import urlencode, urlparse

import httpx
from dotenv import dotenv_values, load_dotenv
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db
from utils.security import ACCESS_TOKEN_EXPIRE_MINUTES, create_access_token

logger = logging.getLogger("hiresense-oauth")

_BACKEND_DIR = os.path.dirname(os.path.dirname(__file__))
_DOTENV_PATH = os.path.join(_BACKEND_DIR, ".env")
load_dotenv(_DOTENV_PATH, override=False)

router = APIRouter()


def get_clean_env(key: str) -> str:
    file_vals = dotenv_values(_DOTENV_PATH) if os.path.exists(_DOTENV_PATH) else {}
    val = os.environ.get(key) or file_vals.get(key) or ""
    return str(val).replace("\n", "").replace("\r", "").strip().strip("\"'")


def _extract_origin(url_value: str) -> str:
    if not url_value:
        return ""
    parsed = urlparse(url_value)
    if parsed.scheme and parsed.netloc:
        return f"{parsed.scheme}://{parsed.netloc}"
    return ""


def _is_local_origin(origin: str) -> bool:
    return origin.startswith("http://localhost:") or origin.startswith("http://127.0.0.1:")


def get_frontend_url(request: Request | None = None) -> str:
    configured = get_clean_env("FRONTEND_URL").rstrip("/")
    if request:
        origin = request.headers.get("origin", "")
        referer_origin = _extract_origin(request.headers.get("referer", ""))
        local_origin = origin if _is_local_origin(origin) else (
            referer_origin if _is_local_origin(referer_origin) else ""
        )
        if local_origin:
            return local_origin
    return configured or "http://localhost:5173"


def get_backend_base_url(request: Request) -> str:
    configured = get_clean_env("BACKEND_URL").rstrip("/")
    if configured:
        return configured
    base_url = str(request.base_url).rstrip("/")
    if (".onrender.com" in base_url or ".railway.app" in base_url) and base_url.startswith("http://"):
        base_url = base_url.replace("http://", "https://", 1)
    return base_url


def auth_error_response(
    request: Request,
    status_code: int,
    error: str,
    detail: str,
    redirect_error: str,
    frontend_url: str | None = None,
):
    target_frontend = frontend_url or get_frontend_url(request)
    is_json_request = "application/json" in request.headers.get("accept", "")
    if is_json_request:
        return JSONResponse(status_code=status_code, content={"error": error, "detail": detail})
    return RedirectResponse(url=f"{target_frontend}/login?error={redirect_error}")


def _get_or_create_oauth_user(db: Session, email: str, name: str) -> models.User:
    normalized = email.strip().lower()
    user = db.query(models.User).filter(func.lower(models.User.email) == normalized).first()
    if user:
        return user
    try:
        user = models.User(fullname=name, email=normalized, hashed_password=None)
        db.add(user)
        db.commit()
        db.refresh(user)
        return user
    except Exception:
        db.rollback()
        existing = db.query(models.User).filter(func.lower(models.User.email) == normalized).first()
        if existing:
            return existing
        raise


@router.get("/google/login")
async def google_login(request: Request):
    google_client_id = get_clean_env("GOOGLE_CLIENT_ID")
    if not google_client_id:
        return auth_error_response(
            request, 503, "missing_configuration", "Google OAuth is not configured", "google_not_configured"
        )

    redirect_uri = f"{get_backend_base_url(request)}/auth/google/callback"
    request.session["oauth_frontend_url_google"] = get_frontend_url(request)

    params = {
        "client_id": google_client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "consent",
    }
    return RedirectResponse("https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(params))


@router.get("/google/callback")
async def google_callback(request: Request, db: Session = Depends(get_db)):
    frontend_url = request.session.pop("oauth_frontend_url_google", None) or get_frontend_url(request)
    google_client_id = get_clean_env("GOOGLE_CLIENT_ID")
    google_client_secret = get_clean_env("GOOGLE_CLIENT_SECRET")
    if not google_client_id or not google_client_secret:
        return auth_error_response(
            request, 503, "missing_configuration", "Google OAuth is not configured", "google_not_configured", frontend_url
        )

    code = request.query_params.get("code")
    if not code:
        return auth_error_response(request, 401, "oauth_failed", "Missing authorization code", "oauth_failed", frontend_url)

    redirect_uri = f"{get_backend_base_url(request)}/auth/google/callback"
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            token_res = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": google_client_id,
                    "client_secret": google_client_secret,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                },
                headers={"Accept": "application/json"},
            )
            token_res.raise_for_status()
            access_token = token_res.json().get("access_token")
            if not access_token:
                raise ValueError("missing_google_access_token")

            user_res = await client.get(
                "https://openidconnect.googleapis.com/v1/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            user_res.raise_for_status()
            user_info = user_res.json()
    except Exception as exc:
        logger.warning("Google OAuth failed: %s", exc)
        return auth_error_response(request, 401, "oauth_failed", "Google sign-in failed", "oauth_failed", frontend_url)

    email = user_info.get("email")
    name = user_info.get("name") or user_info.get("given_name") or "Google User"
    if not email:
        return auth_error_response(request, 400, "missing_email", "Email unavailable from Google", "missing_email", frontend_url)

    try:
        user = _get_or_create_oauth_user(db, email, name)
    except Exception as exc:
        logger.exception("Google OAuth DB error: %s", exc)
        return auth_error_response(request, 500, "oauth_failed", "Unable to sign in", "oauth_failed", frontend_url)

    app_token = create_access_token(
        data={"sub": user.email}, expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    query = urlencode({"token": app_token})
    return RedirectResponse(url=f"{frontend_url}/oauth-success?{query}")


@router.get("/github/login")
async def github_login(request: Request):
    github_client_id = get_clean_env("GITHUB_CLIENT_ID")
    if not github_client_id:
        return auth_error_response(
            request, 503, "missing_configuration", "GitHub OAuth is not configured", "github_not_configured"
        )

    redirect_uri = f"{get_backend_base_url(request)}/auth/github/callback"
    request.session["oauth_frontend_url_github"] = get_frontend_url(request)

    params = {
        "client_id": github_client_id,
        "redirect_uri": redirect_uri,
        "scope": "read:user user:email",
    }
    return RedirectResponse("https://github.com/login/oauth/authorize?" + urlencode(params))


@router.get("/github/callback")
async def github_callback(request: Request, db: Session = Depends(get_db)):
    frontend_url = request.session.pop("oauth_frontend_url_github", None) or get_frontend_url(request)
    github_client_id = get_clean_env("GITHUB_CLIENT_ID")
    github_client_secret = get_clean_env("GITHUB_CLIENT_SECRET")
    if not github_client_id or not github_client_secret:
        return auth_error_response(
            request, 503, "missing_configuration", "GitHub OAuth is not configured", "github_not_configured", frontend_url
        )

    code = request.query_params.get("code")
    if not code:
        return auth_error_response(request, 401, "oauth_failed", "Missing authorization code", "oauth_failed", frontend_url)

    redirect_uri = f"{get_backend_base_url(request)}/auth/github/callback"
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            token_res = await client.post(
                "https://github.com/login/oauth/access_token",
                data={
                    "client_id": github_client_id,
                    "client_secret": github_client_secret,
                    "code": code,
                    "redirect_uri": redirect_uri,
                },
                headers={"Accept": "application/json"},
            )
            token_res.raise_for_status()
            access_token = token_res.json().get("access_token")
            if not access_token:
                raise ValueError("missing_github_access_token")

            user_res = await client.get(
                "https://api.github.com/user",
                headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
            )
            user_res.raise_for_status()
            user_data = user_res.json()

            email = user_data.get("email")
            if not email:
                emails_res = await client.get(
                    "https://api.github.com/user/emails",
                    headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
                )
                if emails_res.is_success:
                    emails_data = emails_res.json()
                    primary = next((item.get("email") for item in emails_data if item.get("primary")), None)
                    email = primary or (emails_data[0].get("email") if emails_data else None)
    except Exception as exc:
        logger.warning("GitHub OAuth failed: %s", exc)
        return auth_error_response(request, 401, "oauth_failed", "GitHub sign-in failed", "oauth_failed", frontend_url)

    if not email:
        return auth_error_response(request, 400, "missing_email", "Email unavailable from GitHub", "missing_email", frontend_url)

    name = user_data.get("name") or user_data.get("login") or "GitHub User"
    try:
        user = _get_or_create_oauth_user(db, email, name)
    except Exception as exc:
        logger.exception("GitHub OAuth DB error: %s", exc)
        return auth_error_response(request, 500, "oauth_failed", "Unable to sign in", "oauth_failed", frontend_url)

    app_token = create_access_token(
        data={"sub": user.email}, expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    query = urlencode({"token": app_token})
    return RedirectResponse(url=f"{frontend_url}/oauth-success?{query}")
