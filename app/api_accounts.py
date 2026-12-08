"""Accounts API: CRUD channels, webhook registration, connectivity test."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .config import current_claims, encrypt, decrypt
from .connectors import for_account
from .db import Account, SessionLocal
from .seed import log_activity

router = APIRouter(prefix="/api/accounts", tags=["accounts"])


@router.post("/{account_id}/send-test")
async def send_test(account_id: int, request: Request, claims: dict = Depends(current_claims)):
    """Send one test message through the account's connector (verifies the real delivery path)."""
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account:
            raise HTTPException(status_code=404, detail="Account not found")
        data = await request.json()
        to = (data.get("to") or "").strip()
        text = (data.get("text") or "").strip()[:500]
        if not to or not text:
            raise HTTPException(status_code=400, detail="Both 'to' and 'text' are required")
        connector = for_account(account)
        res = connector.send(to, text)
        log_activity(db, claims["email"], "account.send_test", f"{account.platform} → {to}: {res.ok}", "success" if res.ok else "warning")
        return {"ok": res.ok, "detail": res.detail}
    finally:
        db.close()


@router.get("")
def list_accounts(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        accounts = db.query(Account).all()
        return [
            {
                "id": a.id, "platform": a.platform, "mode": a.mode, "title": a.title,
                "handle": a.handle, "external_id": a.external_id, "status": a.status,
                "followers": a.followers, "created_at": a.created_at.isoformat(),
                "meta": a.meta, "bridge_url": a.bridge_url,
                "has_access_token": bool(a.access_token), "has_bridge_token": bool(a.bridge_token),
            }
            for a in accounts
        ]
    finally:
        db.close()


@router.post("")
async def create_account(request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    platform = data.get("platform", "")
    mode = data.get("mode", "official")
    title = data.get("title", "")
    handle = data.get("handle", "")
    external_id = data.get("external_id", "")
    access_token = data.get("access_token", "")
    bridge_url = data.get("bridge_url", "")
    bridge_token = data.get("bridge_token", "")
    meta = data.get("meta", {})
    if platform not in ("instagram", "whatsapp", "telegram", "facebook", "discord", "slack", "bale", "rubika", "eitaa", "soroush"):
        raise HTTPException(status_code=400, detail="Invalid platform")
    db = SessionLocal()
    try:
        account = Account(
            platform=platform, mode=mode, title=title, handle=handle,
            external_id=external_id, access_token=encrypt(access_token) if access_token else None,
            bridge_url=bridge_url, bridge_token=encrypt(bridge_token) if bridge_token else None,
            meta=meta, status="connected", followers=0
        )
        db.add(account)
        db.commit()
        db.refresh(account)
        log_activity(db, claims["email"], "account.create", f"{platform} {title}", "success")
        return {
            "id": account.id, "platform": account.platform, "mode": account.mode, "title": account.title,
            "handle": account.handle, "external_id": account.external_id, "status": account.status,
            "followers": account.followers, "created_at": account.created_at.isoformat(),
            "meta": account.meta, "bridge_url": account.bridge_url,
            "has_access_token": bool(account.access_token), "has_bridge_token": bool(account.bridge_token),
        }
    finally:
        db.close()


@router.put("/{account_id}")
async def update_account(account_id: int, request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account:
            raise HTTPException(status_code=404, detail="Account not found")
        if "title" in data:
            account.title = (data["title"] or "").strip() or account.title
        if "handle" in data:
            account.handle = data["handle"].strip()
        if "external_id" in data:
            account.external_id = data["external_id"].strip()
        # Blank credential fields mean "keep the stored one" — never wipe a
        # saved token just because the edit form left the field empty.
        if data.get("access_token"):
            account.access_token = encrypt(data["access_token"].strip())
        if "bridge_url" in data:
            account.bridge_url = data["bridge_url"].strip()
        if data.get("bridge_token"):
            account.bridge_token = encrypt(data["bridge_token"].strip())
        if "meta" in data and isinstance(data["meta"], dict):
            account.meta = {**(account.meta or {}), **data["meta"]}
        db.commit()
        log_activity(db, claims["email"], "account.update", f"{account.platform} {account.title}", "success")
        return {
            "id": account.id, "platform": account.platform, "mode": account.mode, "title": account.title,
            "handle": account.handle, "external_id": account.external_id, "status": account.status,
            "followers": account.followers, "created_at": account.created_at.isoformat(),
            "meta": account.meta, "bridge_url": account.bridge_url,
            "has_access_token": bool(account.access_token), "has_bridge_token": bool(account.bridge_token),
        }
    finally:
        db.close()


@router.delete("/{account_id}")
def delete_account(account_id: int, claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account:
            raise HTTPException(status_code=404, detail="Account not found")
        db.delete(account)
        db.commit()
        log_activity(db, claims["email"], "account.delete", f"{account.platform} {account.title}", "success")
        return {"ok": True}
    finally:
        db.close()


@router.post("/{account_id}/test")
def test_connection(account_id: int, claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account:
            raise HTTPException(status_code=404, detail="Account not found")
        connector = for_account(account)
        res = connector.status()
        account.status = "connected" if res.ok else "error"
        db.commit()
        log_activity(db, claims["email"], "account.test", f"{account.platform} {account.title} → {res.ok}", "success" if res.ok else "warning")
        return {"ok": res.ok, "detail": res.detail, "raw": res.raw}
    finally:
        db.close()
