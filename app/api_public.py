"""Public website endpoints (no dashboard authentication required)."""
from __future__ import annotations

import hashlib
import re
import threading
import time
from collections import defaultdict, deque
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field, field_validator

from .config import JWT_SECRET, current_claims
from .db import ActivityLog, SessionLocal, WebsiteMessage

router = APIRouter(prefix="/api/public", tags=["public website"])

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
_RATE_WINDOW = 60 * 60
_RATE_LIMIT = 5
_rate_lock = threading.Lock()
_rate_events: dict[str, deque[float]] = defaultdict(deque)
_rate_last_cleanup = 0.0


class ContactPayload(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=255)
    company: str = Field(default="", max_length=160)
    topic: Literal["demo", "sales", "support", "partnership", "other"] = "demo"
    message: str = Field(min_length=12, max_length=4000)
    consent: bool = False
    website: str = Field(default="", max_length=200)  # honeypot

    @field_validator("name", "company", "message")
    @classmethod
    def clean_text(cls, value: str) -> str:
        return " ".join(value.strip().split())

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not _EMAIL_RE.match(value):
            raise ValueError("Invalid email address")
        return value


def _rate_key(request: Request, email: str) -> str:
    # Store neither the raw address nor the visitor IP in the limiter key.
    host = request.client.host if request.client else "unknown"
    return hashlib.sha256(f"{JWT_SECRET}:{host}:{email}".encode()).hexdigest()


def _check_rate_limit(key: str) -> None:
    global _rate_last_cleanup
    now = time.monotonic()
    with _rate_lock:
        # Periodically discard one-off keys so random-address spam cannot grow
        # the in-process limiter map forever.
        if now - _rate_last_cleanup > _RATE_WINDOW:
            stale = [k for k, events in _rate_events.items() if not events or now - events[-1] > _RATE_WINDOW]
            for stale_key in stale:
                _rate_events.pop(stale_key, None)
            _rate_last_cleanup = now
        events = _rate_events[key]
        while events and now - events[0] > _RATE_WINDOW:
            events.popleft()
        if len(events) >= _RATE_LIMIT:
            raise HTTPException(status_code=429, detail="Too many messages. Please try again later.")
        events.append(now)


@router.post("/contact", status_code=status.HTTP_201_CREATED)
def submit_contact(payload: ContactPayload, request: Request):
    """Store a landing-page contact request with basic spam protection."""
    # Bots tend to fill hidden fields. Return a neutral success so they do not
    # learn which trap was triggered, but do not persist their submission.
    if payload.website:
        return {"ok": True}
    if not payload.consent:
        raise HTTPException(status_code=400, detail="Consent is required")

    key = _rate_key(request, payload.email)
    _check_rate_limit(key)
    host = request.client.host if request.client else "unknown"
    ip_hash = hashlib.sha256(f"{JWT_SECRET}:{host}".encode()).hexdigest()

    db = SessionLocal()
    try:
        row = WebsiteMessage(
            name=payload.name,
            email=payload.email,
            company=payload.company,
            topic=payload.topic,
            message=payload.message,
            status="new",
            ip_hash=ip_hash,
            user_agent=(request.headers.get("user-agent") or "")[:500],
        )
        db.add(row)
        db.flush()
        db.add(ActivityLog(
            actor="website",
            action="website.contact",
            detail=f"New contact request · {payload.topic} · #{row.id}",
            level="info",
        ))
        db.commit()
        return {"ok": True, "id": row.id}
    finally:
        db.close()


@router.get("/contact/messages")
def list_contact_messages(
    limit: int = 50,
    claims: dict = Depends(current_claims),
):
    """Owner/admin retrieval endpoint for contact requests."""
    if claims.get("role") not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Admin access required")
    limit = max(1, min(limit, 100))
    db = SessionLocal()
    try:
        rows = db.query(WebsiteMessage).order_by(WebsiteMessage.created_at.desc()).limit(limit).all()
        return [
            {
                "id": row.id,
                "name": row.name,
                "email": row.email,
                "company": row.company,
                "topic": row.topic,
                "message": row.message,
                "status": row.status,
                "created_at": row.created_at.isoformat(),
            }
            for row in rows
        ]
    finally:
        db.close()
