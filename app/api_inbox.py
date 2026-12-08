"""Inbox API: conversations, messages, replies, status, contacts."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session, joinedload

from .config import current_claims
from .connectors import for_account
from .db import Account, Contact, Conversation, Message, SessionLocal, utcnow
from .seed import log_activity

router = APIRouter(prefix="/api/inbox", tags=["inbox"])


@router.get("/conversations")
def list_conversations(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        convs = (
            db.query(Conversation)
            .options(joinedload(Conversation.contact), joinedload(Conversation.account))
            .order_by(Conversation.last_message_at.desc())
            .limit(50)
            .all()
        )
        return [
            {
                "id": c.id,
                "account": {
                    "id": c.account.id,
                    "platform": c.account.platform,
                    "title": c.account.title,
                },
                "contact": {
                    "id": c.contact.id,
                    "name": c.contact.name,
                    "username": c.contact.username,
                    "avatar": c.contact.avatar,
                    "tags": c.contact.tags or [],
                },
                "subject": c.subject,
                "status": c.status,
                "unread": c.unread,
                "last_message_at": c.last_message_at.isoformat() if c.last_message_at else None,
                "last_snippet": c.last_snippet,
            }
            for c in convs
        ]
    finally:
        db.close()


@router.get("/conversations/{conv_id}")
def get_conversation(conv_id: int, claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        conv = db.get(Conversation, conv_id)
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found")
        messages = (
            db.query(Message)
            .filter(Message.conversation_id == conv_id)
            .order_by(Message.created_at.asc())
            .all()
        )
        conv.unread = 0
        db.commit()
        return {
            "id": conv.id,
            "account": {
                "id": conv.account.id,
                "platform": conv.account.platform,
                "title": conv.account.title,
            },
            "contact": {
                "id": conv.contact.id,
                "name": conv.contact.name,
                "username": conv.contact.username,
                "avatar": conv.contact.avatar,
                "tags": conv.contact.tags or [],
            },
            "subject": conv.subject,
            "status": conv.status,
            "assignee": conv.assignee,
            "messages": [
                {
                    "id": m.id,
                    "direction": m.direction,
                    "author": m.author,
                    "body": m.body,
                    "kind": m.kind,
                    "meta": m.meta,
                    "created_at": m.created_at.isoformat(),
                }
                for m in messages
            ],
        }
    finally:
        db.close()


@router.post("/conversations/{conv_id}/reply")
async def reply(conv_id: int, request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    body = data.get("body", "").strip()
    if not body:
        raise HTTPException(status_code=400, detail="Empty message")
    from .services.keyboard import normalize_keyboard

    buttons = normalize_keyboard(data.get("buttons")) if data.get("buttons") else []
    db = SessionLocal()
    try:
        conv = db.get(Conversation, conv_id)
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found")
        account = db.get(Account, conv.account_id)
        connector = for_account(account)
        res = connector.send(conv.contact.external_id, body, buttons)
        msg = Message(
            conversation_id=conv_id,
            direction="out",
            author=claims["email"],
            body=body,
            kind="text",
            meta={"ok": res.ok, "detail": res.detail, "buttons": buttons},
            created_at=utcnow(),
        )
        db.add(msg)
        conv.last_snippet = body[:120]
        conv.last_message_at = utcnow()
        conv.unread = 0
        db.commit()
        log_activity(
            db,
            claims["email"],
            "inbox.reply",
            f"Conv {conv_id} → {res.ok}",
            "success" if res.ok else "warning",
        )
        return {
            "ok": res.ok,
            "detail": res.detail,
            "message": {"id": msg.id, "created_at": msg.created_at.isoformat()},
        }
    finally:
        db.close()


@router.post("/conversations/{conv_id}/status")
async def update_status(conv_id: int, request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    status = data.get("status", "")
    assignee = data.get("assignee", "")
    if status and status not in ("open", "pending", "closed"):
        raise HTTPException(status_code=400, detail="Invalid status")
    db = SessionLocal()
    try:
        conv = db.get(Conversation, conv_id)
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found")
        if status:
            conv.status = status
        if assignee:
            conv.assignee = assignee
        db.commit()
        log_activity(db, claims["email"], "inbox.status", f"Conv {conv_id} → {status}", "success")
        return {"ok": True, "status": conv.status, "assignee": conv.assignee}
    finally:
        db.close()


@router.get("/contacts")
def list_contacts(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        contacts = db.query(Contact).order_by(Contact.last_seen.desc()).limit(100).all()
        return [
            {
                "id": c.id,
                "account_id": c.account_id,
                "platform": c.platform,
                "name": c.name,
                "username": c.username,
                "avatar": c.avatar,
                "tags": c.tags,
                "last_seen": c.last_seen.isoformat() if c.last_seen else None,
            }
            for c in contacts
        ]
    finally:
        db.close()
