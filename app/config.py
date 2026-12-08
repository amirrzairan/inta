"""Application configuration, paths and secret bootstrapping.

JWT and Fernet keys are generated once on first boot and persisted in
``data/secrets.env`` (chmod 600) so sessions and encrypted tokens survive
restarts.
"""
from __future__ import annotations

import os
import secrets
from pathlib import Path

from cryptography.fernet import Fernet
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("NEXA_DATA_DIR", BASE_DIR / "data"))
MEDIA_DIR = DATA_DIR / "media"
SECRETS_FILE = DATA_DIR / "secrets.env"
WEB_DIR = Path(__file__).resolve().parent / "web"

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8080"))
BASE_URL = os.environ.get("BASE_URL", "").rstrip("/")

DATABASE_URL = os.environ.get(
    "DATABASE_URL", f"sqlite:///{DATA_DIR / 'nexa.db'}"
)

JWT_ALGORITHM = "HS256"
JWT_TTL_SECONDS = 12 * 60 * 60  # 12 hours

# ---------------------------------------------------------------------------
# Secret bootstrapping
# ---------------------------------------------------------------------------


def _load_secrets_file() -> dict[str, str]:
    values: dict[str, str] = {}
    if SECRETS_FILE.exists():
        for line in SECRETS_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                values[k.strip()] = v.strip()
    return values


def _save_secrets_file(values: dict[str, str]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    lines = ["# Nexa secrets — generated on first boot. Do not commit."]
    for k, v in values.items():
        lines.append(f"{k}={v}")
    SECRETS_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")
    os.chmod(SECRETS_FILE, 0o600)


def _bootstrap() -> tuple[str, str]:
    file_values = _load_secrets_file()
    jwt_secret = os.environ.get("JWT_SECRET") or file_values.get("JWT_SECRET")
    fernet_key = os.environ.get("FERNET_KEY") or file_values.get("FERNET_KEY")
    changed = False
    if not jwt_secret:
        jwt_secret = secrets.token_urlsafe(48)
        changed = True
    if not fernet_key:
        fernet_key = Fernet.generate_key().decode()
        changed = True
    if changed:
        _save_secrets_file(
            {"JWT_SECRET": jwt_secret, "FERNET_KEY": fernet_key}
        )
    return jwt_secret, fernet_key


JWT_SECRET, FERNET_KEY = _bootstrap()
_fernet = Fernet(FERNET_KEY.encode())


# ---------------------------------------------------------------------------
# Encryption helpers (platform tokens at rest)
# ---------------------------------------------------------------------------


def encrypt(value: str | None) -> str | None:
    if value is None or value == "":
        return None
    return _fernet.encrypt(value.encode()).decode()


def decrypt(value: str | None) -> str | None:
    if not value:
        return None
    try:
        return _fernet.decrypt(value.encode()).decode()
    except Exception:
        return None


# ---------------------------------------------------------------------------
# JWT helpers
# ---------------------------------------------------------------------------


def create_token(user_id: int, email: str, role: str) -> str:
    import time

    now = int(time.time())
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "iat": now,
        "exp": now + JWT_TTL_SECONDS,
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])


_bearer = HTTPBearer(auto_error=False)


def current_claims(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> dict:
    """FastAPI dependency: require a valid Bearer JWT."""
    if creds is None:
        raise HTTPException(status_code=401, detail="Missing authorization token")
    try:
        claims = decode_token(creds.credentials)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    request.state.claims = claims
    return claims


def optional_claims(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> dict | None:
    if creds is None:
        return None
    try:
        return decode_token(creds.credentials)
    except jwt.PyJWTError:
        return None
