"""Webhook handlers: Telegram, Meta (Instagram/WhatsApp) and Bridge."""
from __future__ import annotations

import hmac
import hashlib
from fastapi import Request, HTTPException
from sqlalchemy.orm import Session

from .connectors import for_account
from .db import Account, Contact, Conversation, Message, SessionLocal, utcnow
from .services.automation import match_rules, record_automation_hit, ai_reply, welcome_text
from .seed import log_activity


def _upsert_contact_conversation(
    db: Session, account: Account, platform: str, external_id: str, name: str, username: str, avatar: str
) -> tuple[Contact, Conversation]:
    contact = (
        db.query(Contact)
        .filter(Contact.account_id == account.id, Contact.external_id == external_id)
        .first()
    )
    if not contact:
        contact = Contact(
            account_id=account.id, platform=platform, external_id=external_id,
            name=name, username=username, avatar=avatar, tags=[]
        )
        db.add(contact)
        db.flush()
    else:
        contact.name = name or contact.name
        contact.username = username or contact.username
        contact.avatar = avatar or contact.avatar
        db.flush()

    conv = (
        db.query(Conversation)
        .filter(Conversation.account_id == account.id, Contact.id == contact.id)
        .join(Contact)
        .first()
    )
    if not conv:
        conv = Conversation(
            account_id=account.id, contact_id=contact.id,
            platform=platform, subject="", status="open", unread=1,
            last_message_at=utcnow(), last_snippet=""
        )
        db.add(conv)
        db.flush()
    else:
        conv.unread = (conv.unread or 0) + 1
        conv.last_message_at = utcnow()
        db.flush()
    return contact, conv


def handle_telegram(request: Request, account: Account, payload: dict) -> dict:
    """Telegram webhook payload handler."""
    db = SessionLocal()
    try:
        message = payload.get("message") or payload.get("edited_message")
        if not message:
            return {"ok": True}
        chat = message.get("chat", {})
        user = message.get("from", {})
        external_id = str(chat.get("id"))
        name = user.get("first_name", "") + (" " + user.get("last_name", "") if user.get("last_name") else "")
        username = user.get("username", "")
        text = message.get("text", "")

        contact, conv = _upsert_contact_conversation(
            db, account, "telegram", external_id, name, username, ""
        )

        db.add(Message(
            conversation_id=conv.id, direction="in", author=name or username,
            body=text, kind="text", created_at=utcnow()
        ))
        db.commit()
        conv.last_snippet = text[:120]
        db.commit()

        # Automation
        rule = match_rules(db, account.id, text, "keyword")
        reply = None
        if rule:
            reply = rule.reply
            record_automation_hit(db, rule)
        elif "سلام" in text or "سلام" in text.lower():
            reply = welcome_text(db)
        else:
            reply = ai_reply(db, text, context=f"Telegram chat {external_id}")

        if reply:
            connector = for_account(account)
            res = connector.send(external_id, reply)
            db.add(Message(
                conversation_id=conv.id, direction="out", author=account.handle,
                body=reply, kind="automation", meta={"ok": res.ok, "detail": res.detail},
                created_at=utcnow()
            ))
            db.commit()
            conv.last_snippet = reply[:120]
            conv.last_message_at = utcnow()
            db.commit()
            log_activity(db, account.handle, "webhook.reply", f"Telegram {external_id} → {res.ok}", "success" if res.ok else "warning")

        return {"ok": True}
    finally:
        db.close()


def verify_meta_signature(request: Request, payload: bytes, signature: str) -> bool:
    """Verify Meta (Instagram/WhatsApp) signature using HMAC-SHA256."""
    secret = request.app.state.meta_secret if hasattr(request.app, "state") else ""
    if not secret:
        return True  # fallback for demo
    expected = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature.replace("sha256=", ""))


def handle_instagram(request: Request, account: Account, payload: dict) -> dict:
    """Instagram Graph webhook handler (messages)."""
    db = SessionLocal()
    try:
        entry = payload.get("entry", [{}])[0]
        changes = entry.get("changes", [{}])[0]
        value = changes.get("value", {})
        sender = value.get("sender", {}).get("id", "")
        text = value.get("text", "")
        if not sender or not text:
            return {"ok": True}

        contact, conv = _upsert_contact_conversation(
            db, account, "instagram", sender, "", "", ""
        )

        db.add(Message(
            conversation_id=conv.id, direction="in", author=sender,
            body=text, kind="text", created_at=utcnow()
        ))
        db.commit()
        conv.last_snippet = text[:120]
        db.commit()

        rule = match_rules(db, account.id, text, "keyword")
        reply = None
        if rule:
            reply = rule.reply
            record_automation_hit(db, rule)
        elif "سلام" in text or "سلام" in text.lower():
            reply = welcome_text(db)
        else:
            reply = ai_reply(db, text, context=f"Instagram chat {sender}")

        if reply:
            connector = for_account(account)
            res = connector.send(sender, reply)
            db.add(Message(
                conversation_id=conv.id, direction="out", author=account.handle,
                body=reply, kind="automation", meta={"ok": res.ok, "detail": res.detail},
                created_at=utcnow()
            ))
            db.commit()
            conv.last_snippet = reply[:120]
            conv.last_message_at = utcnow()
            db.commit()
            log_activity(db, account.handle, "webhook.reply", f"Instagram {sender} → {res.ok}", "success" if res.ok else "warning")

        return {"ok": True}
    finally:
        db.close()


def handle_whatsapp(request: Request, account: Account, payload: dict) -> dict:
    """WhatsApp Cloud API webhook handler."""
    db = SessionLocal()
    try:
        entry = payload.get("entry", [{}])[0]
        changes = entry.get("changes", [{}])[0]
        value = changes.get("value", {})
        messages = value.get("messages", [])
        if not messages:
            return {"ok": True}
        msg = messages[0]
        sender = msg.get("from", "")
        text = msg.get("text", {}).get("body", "")
        if not sender or not text:
            return {"ok": True}

        contact, conv = _upsert_contact_conversation(
            db, account, "whatsapp", sender, "", "", ""
        )

        db.add(Message(
            conversation_id=conv.id, direction="in", author=sender,
            body=text, kind="text", created_at=utcnow()
        ))
        db.commit()
        conv.last_snippet = text[:120]
        db.commit()

        rule = match_rules(db, account.id, text, "keyword")
        reply = None
        if rule:
            reply = rule.reply
            record_automation_hit(db, rule)
        elif "سلام" in text or "سلام" in text.lower():
            reply = welcome_text(db)
        else:
            reply = ai_reply(db, text, context=f"WhatsApp chat {sender}")

        if reply:
            connector = for_account(account)
            res = connector.send(sender, reply)
            db.add(Message(
                conversation_id=conv.id, direction="out", author=account.handle,
                body=reply, kind="automation", meta={"ok": res.ok, "detail": res.detail},
                created_at=utcnow()
            ))
            db.commit()
            conv.last_snippet = reply[:120]
            conv.last_message_at = utcnow()
            db.commit()
            log_activity(db, account.handle, "webhook.reply", f"WhatsApp {sender} → {res.ok}", "success" if res.ok else "warning")

        return {"ok": True}
    finally:
        db.close()


def handle_bridge(request: Request, account: Account, payload: dict) -> dict:
    """Bridge adapter webhook handler."""
    db = SessionLocal()
    try:
        platform = payload.get("platform", "unknown")
        external_id = payload.get("from", "")
        text = payload.get("text", "")
        if not external_id or not text:
            return {"ok": True}

        contact, conv = _upsert_contact_conversation(
            db, account, platform, external_id, "", "", ""
        )

        db.add(Message(
            conversation_id=conv.id, direction="in", author=external_id,
            body=text, kind="text", created_at=utcnow()
        ))
        db.commit()
        conv.last_snippet = text[:120]
        db.commit()

        rule = match_rules(db, account.id, text, "keyword")
        reply = None
        if rule:
            reply = rule.reply
            record_automation_hit(db, rule)
        elif "سلام" in text or "سلام" in text.lower():
            reply = welcome_text(db)
        else:
            reply = ai_reply(db, text, context=f"Bridge {platform} {external_id}")

        if reply:
            connector = for_account(account)
            res = connector.send(external_id, reply)
            db.add(Message(
                conversation_id=conv.id, direction="out", author=account.handle,
                body=reply, kind="automation", meta={"ok": res.ok, "detail": res.detail},
                created_at=utcnow()
            ))
            db.commit()
            conv.last_snippet = reply[:120]
            conv.last_message_at = utcnow()
            db.commit()
            log_activity(db, account.handle, "webhook.reply", f"Bridge {platform} {external_id} → {res.ok}", "success" if res.ok else "warning")

        return {"ok": True}
    finally:
        db.close()
