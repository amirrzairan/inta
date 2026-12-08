"""Authentication API: login, me, overview, activity, health."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func

from .config import current_claims, create_token
from .db import Account, ActivityLog, Conversation, Metric, SessionLocal, User, utcnow
from .seed import verify_password, log_activity

router = APIRouter(prefix="/api", tags=["auth"])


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
