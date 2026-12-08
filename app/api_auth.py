"""Authentication API: login, register, me, overview, activity, health."""
from __future__ import annotations

import os
import re
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func

from .config import current_claims, create_token
from .db import Account, ActivityLog, Conversation, Metric, SessionLocal, User, utcnow
from .seed import verify_password, log_activity, hash_password

router = APIRouter(prefix="/api", tags=["auth"])

# Public self-signup is a product decision: on by default, lock down with
# NEXA_OPEN_SIGNUP=0 in .env (then everyone gets a 403 until an admin invites them).
_OPEN_SIGNUP = os.environ.get("NEXA_OPEN_SIGNUP", "1").strip().lower() not in ("0", "false", "no")
_REGISTER_WINDOW_SECONDS = 3600
_REGISTER_MAX_PER_WINDOW = 10
_register_hits: dict[str, list[float]] = {}
_EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,255}\.[^@\s]{2,}$")


@router.post("/auth/register")
async def register(request: Request):
    """Open self-signup. Always creates a least-privilege member account."""
    if not _OPEN_SIGNUP:
        raise HTTPException(status_code=403, detail="Public sign-up is disabled")
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    hits = [t for t in _register_hits.get(ip, []) if now - t < _REGISTER_WINDOW_SECONDS]
    if len(hits) >= _REGISTER_MAX_PER_WINDOW:
        raise HTTPException(status_code=429, detail="Too many registrations — try again later")
    _register_hits[ip] = hits + [now]

    try:
        data = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")
    email = (data.get("email") or "").strip().lower()
    name = (data.get("name") or "").strip()[:120]
    password = data.get("password") or ""
    if not _EMAIL_RE.fullmatch(email):
        raise HTTPException(status_code=400, detail="Invalid email")
    if not isinstance(password, str) or len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    password = password[:256]

    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == email).first():
            raise HTTPException(status_code=400, detail="Email already registered")
        user = User(
            email=email,
            name=name or email.split("@")[0],
            password_hash=hash_password(password),
            role="member",
            is_active=True,
            avatar_color="#6366f1",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        token = create_token(user.id, user.email, user.role)
        log_activity(db, user.email, "auth.register", f"Public sign-up: {user.email}", "info")
        return {
            "token": token,
            "user": {
                "id": user.id,
                "email": user.email,
                "name": user.name,
                "role": user.role,
                "avatar_color": user.avatar_color,
            },
        }
    finally:
        db.close()



@router.post("/auth/login")
async def login(request: Request):
    data = await request.json()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email, User.is_active.is_(True)).first()
        if not user or not verify_password(password, user.password_hash):
            raise HTTPException(status_code=401, detail="Invalid credentials")
        user.last_login = utcnow()
        db.commit()
        token = create_token(user.id, user.email, user.role)
        log_activity(db, user.email, "auth.login", "Success", "success")
        return {
            "token": token,
            "user": {
                "id": user.id,
                "email": user.email,
                "name": user.name,
                "role": user.role,
                "avatar_color": user.avatar_color,
            },
        }
    finally:
        db.close()


@router.get("/auth/me")
def me(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == int(claims["sub"])).first()
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "avatar_color": user.avatar_color,
        }
    finally:
        db.close()


@router.get("/auth/overview")
def overview(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        users = db.query(User).filter(User.is_active.is_(True)).count()
        accounts = db.query(Account).count()
        open_convs = db.query(Conversation).filter(Conversation.status == "open").count()
        unread = db.query(func.coalesce(func.sum(Conversation.unread), 0)).scalar() or 0
        followers = db.query(func.coalesce(func.sum(Account.followers), 0)).scalar() or 0
        reach_30d = (
            db.query(func.coalesce(func.sum(Metric.reach), 0)).scalar() or 0
        )
        return {
            "users": users,
            "accounts": accounts,
            "open_conversations": open_convs,
            "unread_messages": int(unread),
            "followers": int(followers),
            "reach_30d": int(reach_30d),
            "role": claims["role"],
            "now": utcnow().isoformat(),
        }
    finally:
        db.close()


@router.get("/auth/activity")
def activity(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        logs = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(50).all()
        return [
            {
                "id": l.id,
                "actor": l.actor,
                "action": l.action,
                "detail": l.detail,
                "level": l.level,
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ]
    finally:
        db.close()


@router.get("/healthz")
def health():
    return {"status": "ok", "timestamp": utcnow().isoformat()}
