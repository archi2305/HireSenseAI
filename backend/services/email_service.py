import logging
import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

logger = logging.getLogger("hiresense-email")

SMTP_SERVER = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", 587))
SMTP_USER = os.environ.get("SMTP_USER", "")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")


def send_reset_password_email(to_email: str, token: str) -> bool:
    reset_link = f"{FRONTEND_URL}/reset-password?token={token}"

    if SMTP_USER and SMTP_PASSWORD:
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = "Reset your HireSense AI password"
            msg["From"] = SMTP_USER
            msg["To"] = to_email
            body = (
                "Hello,\n\n"
                "We received a request to reset your HireSense AI password.\n"
                f"Reset link (expires in 15 minutes): {reset_link}\n\n"
                "If you did not request this, you can safely ignore this email."
            )
            msg.attach(MIMEText(body, "plain"))
            with smtplib.SMTP(SMTP_SERVER, SMTP_PORT, timeout=15) as server:
                server.starttls()
                server.login(SMTP_USER, SMTP_PASSWORD)
                server.sendmail(SMTP_USER, [to_email], msg.as_string())
            logger.info("Password reset email dispatched to %s", to_email)
            return True
        except Exception as exc:
            logger.exception("SMTP dispatch failed for %s: %s", to_email, exc)
            return False

    # Development fallback: log without exposing the reset link in API responses.
    logger.warning("SMTP is not configured; password reset requested for %s (token generated).", to_email)
    if os.environ.get("DEBUG_RESET_LINKS", "false").lower() in {"1", "true", "yes"}:
        logger.info("DEV reset link: %s", reset_link)
    return True
