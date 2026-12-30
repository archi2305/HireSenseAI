from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from utils.security import ALGORITHM, SECRET_KEY

RESET_TOKEN_EXPIRE_MINUTES = 15


def create_password_reset_token(email: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=RESET_TOKEN_EXPIRE_MINUTES)
    to_encode = {"sub": email.strip().lower(), "type": "password_reset", "exp": expire}
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def verify_password_reset_token(token: str) -> Optional[str]:
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("type") != "password_reset":
            return None
        sub = payload.get("sub")
        return sub.strip().lower() if isinstance(sub, str) and sub.strip() else None
    except jwt.PyJWTError:
        return None
