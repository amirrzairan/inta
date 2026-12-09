"""Users API: CRUD, invitations, password change, RBAC guards."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .config import DATA_DIR, current_claims, create_token
from .db import SessionLocal, User, utcnow
from .seed import hash_password, log_activity

router = APIRouter(prefix="/api/users", tags=["users"])


def _require_admin(claims: dict):
    if claims.get("role") not in ("owner", "admin"):
        raise HTTPException(status_code=403, detail="Forbidden")


def _get_managed(db: Session, claims: dict, target_id: int) -> User:
    user = db.query(User).filter(User.id == target_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    # Everyone can manage their own profile/password; elevated roles can manage others.
    role = claims.get("role")
    if str(user.id) == str(claims.get("sub")):
        return user
    if role == "owner":
        return user
    if role == "admin" and user.role == "owner":
        raise HTTPException(status_code=403, detail="Cannot manage owner")
    if role == "member":
        raise HTTPException(status_code=403, detail="Forbidden")
    return user


@router.get("")
def list_users(claims: dict = Depends(current_claims)):
    _require_admin(claims)
    db = SessionLocal()
    try:
        users = db.query(User).all()
        return [{"id": u.id, "email": u.email, "name": u.name, "role": u.role, "is_active": u.is_active, "avatar_color": u.avatar_color} for u in users]
    finally:
        db.close()


@router.post("")
async def create_user(request: Request, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    data = await request.json()
    email = data.get("email", "")
    name = data.get("name", "")
    role = data.get("role", "member")
    password = data.get("password", "")
    if role not in ("owner", "admin", "member"):
        raise HTTPException(status_code=400, detail="Invalid role")
    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == email).first():
            raise HTTPException(status_code=400, detail="Email exists")
        user = User(
            email=email, name=name, password_hash=hash_password(password) if password else "",
            role=role, is_active=True, avatar_color="#6366f1"
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        log_activity(db, claims["email"], "user.create", f"User {email} ({role})", "success")
        return {"id": user.id, "email": user.email, "name": user.name, "role": user.role}
    finally:
        db.close()


@router.post("/invites")
async def create_invite(request: Request, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    data = await request.json()
    email = data.get("email", "")
    role = data.get("role", "member")
    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == email).first():
            raise HTTPException(status_code=400, detail="Email exists")
        token = secrets.token_urlsafe(24)
        expires = utcnow() + timedelta(days=7)
        user = User(
            email=email, name="", password_hash="",
            role=role, is_active=False, avatar_color="#6366f1",
            invite_token=token, invite_expires=expires
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        log_activity(db, claims["email"], "user.invite", f"Invite {email} ({role})", "success")
        return {"id": user.id, "email": user.email, "invite_token": token, "expires": expires.isoformat()}
    finally:
        db.close()


@router.post("/invites/{token}/accept")
async def accept_invite(token: str, request: Request):
    data = await request.json()
    password = data.get("password", "")
    name = data.get("name", "")
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.invite_token == token, User.is_active.is_(False)).first()
        if not user:
            raise HTTPException(status_code=404, detail="Invalid or expired invite")
        expires = user.invite_expires
        if expires and expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires and expires < utcnow():
            raise HTTPException(status_code=400, detail="Invite expired")
        user.password_hash = hash_password(password)
        user.name = name or user.email.split("@")[0]
        user.is_active = True
        user.invite_token = None
        user.invite_expires = None
        token_jwt = create_token(user.id, user.email, user.role)  # build before commit
        db.commit()
        log_activity(db, user.email, "user.invite.accept", "Success", "success")
        return {"token": token_jwt, "user": {"id": user.id, "email": user.email, "name": user.name, "role": user.role}}
    finally:
        db.close()


@router.put("/{user_id}")
async def update_user(user_id: int, request: Request, claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        user = _get_managed(db, claims, user_id)
        data = await request.json()
        if "name" in data:
            user.name = data["name"]
        if "role" in data and claims["role"] == "owner":
            if data["role"] in ("owner", "admin", "member"):
                user.role = data["role"]
        if "is_active" in data and claims["role"] == "owner":
            user.is_active = bool(data["is_active"])
        if "avatar_color" in data:
            user.avatar_color = data["avatar_color"]
        db.commit()
        log_activity(db, claims["email"], "user.update", f"User {user_id}", "success")
        return {"id": user.id, "email": user.email, "name": user.name, "role": user.role, "is_active": user.is_active}
    finally:
        db.close()


@router.post("/{user_id}/password")
async def change_password(user_id: int, request: Request, claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        user = _get_managed(db, claims, user_id)
        data = await request.json()
        password = data.get("password", "")
        if not isinstance(password, str) or len(password) < 8:
            raise HTTPException(status_code=422, detail="Password must be at least 8 characters")
        from .seed import hash_password

        user.password_hash = hash_password(password)
        db.commit()
        if user.role == "owner":
            try:
                (DATA_DIR / "initial-admin-password.txt").unlink(missing_ok=True)
            except OSError:
                pass
        log_activity(db, claims["email"], "user.password", f"User {user_id}", "success")
        return {"ok": True}
    finally:
        db.close()


@router.delete("/{user_id}")
def delete_user(user_id: int, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    db = SessionLocal()
    try:
        user = _get_managed(db, claims, user_id)
        db.delete(user)
        db.commit()
        log_activity(db, claims["email"], "user.delete", f"User {user_id}", "success")
        return {"ok": True}
    finally:
        db.close()
