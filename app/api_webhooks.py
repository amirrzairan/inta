"""Webhook handlers: Telegram, Meta (Instagram/WhatsApp) and Bridge."""
from __future__ import annotations

import hmac
import hashlib
from fastapi import Request, HTTPException
from sqlalchemy.orm import Session

from .connectors import for_account
from .db import Account, Contact, Conversation, Message, SessionLocal, utcnow
from .services.automation import match_rules, record_automation_hit, ai_reply, welcome_text, welcome_keyboard
from .services.keyboard import normalize_keyboard
from .config import decrypt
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


def _send_and_log(db: Session, account: Account, conv, external_id: str, reply: str, buttons: list[list[dict]]) -> None:
    connector = for_account(account)
    res = connector.send(external_id, reply, buttons or [])
    db.add(Message(
        conversation_id=conv.id, direction="out", author=account.handle,
        body=reply, kind="automation",
        meta={"ok": res.ok, "detail": res.detail, "buttons": buttons or []},
        created_at=utcnow()
    ))
    conv.last_snippet = reply[:120]
    conv.last_message_at = utcnow()
    db.commit()
    log_activity(db, account.handle, "webhook.reply", f"{account.platform} {external_id} → {res.ok}", "success" if res.ok else "warning")


def _process_inbound(db: Session, account: Account, platform: str, external_id: str, name: str, username: str, text: str, kind: str = "text") -> None:
    """Shared inbound path: persist message, manage subscriber tags, fire automation / AI reply.

    Every webhook handler funnels here so behaviour is identical across platforms.
    Anyone who messages the bot is auto-added to the channel's subscriber list;
    ``/stop`` (or «لغو») unsubscribes, ``/start`` re-subscribes and greets.
    """
    text = (text or "").strip()
    contact, conv = _upsert_contact_conversation(
        db, account, platform, external_id, name, username, ""
    )
    tags = list(contact.tags or [])
    cmd = text.lower()

    # Unsubscribe
    if cmd.startswith("/stop") or cmd in ("لغو", "غیرفعال"):
        if "subscriber" in tags:
            tags = [t for t in tags if t != "subscriber"]
            contact.tags = tags
            db.commit()
        db.add(Message(
            conversation_id=conv.id, direction="in", author=name or username or external_id,
            body=text, kind=kind, created_at=utcnow()
        ))
        conv.last_snippet = text[:120]
        conv.last_message_at = utcnow()
        db.commit()
        _send_and_log(db, account, conv, external_id, "اشتراک شما لغو شد. برای عضویت دوباره /start بفرستید.", [])
        return

    # Auto-add subscriber on any inbound message (the list builds itself)
    is_start = cmd.startswith("/start")
    if "subscriber" not in tags:
        contact.tags = tags + ["subscriber"]
        db.commit()

    db.add(Message(
        conversation_id=conv.id, direction="in", author=name or username or external_id,
        body=text, kind=kind, created_at=utcnow()
    ))
    conv.last_snippet = text[:120]
    conv.last_message_at = utcnow()
    db.commit()

    buttons: list[list[dict]] = []
    if is_start:
        reply = welcome_text(db)
        buttons = welcome_keyboard(db)
    else:
        rule = match_rules(db, account.id, text, "keyword")
        if rule:
            reply = rule.reply
            record_automation_hit(db, rule)
            buttons = normalize_keyboard(rule.keyboard)
        elif "سلام" in text:
            reply = welcome_text(db)
            buttons = welcome_keyboard(db)
        else:
            reply = ai_reply(db, text, context=f"{platform} chat {external_id}")

    if reply:
        _send_and_log(db, account, conv, external_id, reply, buttons)


def handle_telegram(request: Request, account: Account, payload: dict) -> dict:
    """Telegram webhook payload handler — messages and inline-button callbacks."""
    db = SessionLocal()
    try:
        # Inline keyboard click → answer + treat payload as inbound text (automation can match it)
        cb = payload.get("callback_query")
        if cb:
            user = cb.get("from") or {}
            chat = ((cb.get("message") or {}).get("chat")) or {}
            external_id = str(chat.get("id") or user.get("id") or "")
            name = user.get("first_name", "") + (" " + user.get("last_name", "") if user.get("last_name") else "")
            username = user.get("username", "")
            data = cb.get("data", "") or ""
            token = decrypt(account.access_token) or ""
            if token:
                try:
                    import httpx

                    httpx.post(
                        f"https://api.telegram.org/bot{token}/answerCallbackQuery",
                        json={"callback_query_id": cb.get("id", ""), "text": "✓"},
                        timeout=8,
                    )
                except Exception:
                    pass
            if external_id and data:
                _process_inbound(db, account, "telegram", external_id, name, username, data, kind="callback")
            return {"ok": True}

        message = payload.get("message") or payload.get("edited_message")
        if not message:
            return {"ok": True}
        chat = message.get("chat", {})
        user = message.get("from", {})
        external_id = str(chat.get("id"))
        name = user.get("first_name", "") + (" " + user.get("last_name", "") if user.get("last_name") else "")
        username = user.get("username", "")
        text = message.get("text", "")

        _process_inbound(db, account, "telegram", external_id, name, username, text)
        return {"ok": True}
    finally:
        db.close()


def verify_meta_signature(request: Request, payload: bytes, signature: str) -> bool:
    """Verify Meta (Instagram/WhatsApp) signature using HMAC-SHA256."""
    try:
        secret = getattr(request.app.state, "meta_secret", "")
    except Exception:
        secret = ""
    if not secret:
        return True  # demo fallback: verification disabled unless META_WEBHOOK_SECRET is configured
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

        _process_inbound(db, account, "instagram", sender, "", "", text)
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

        _process_inbound(db, account, "whatsapp", sender, "", "", text)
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
        author = str(payload.get("author", "") or "")
        kind = str(payload.get("kind", "text") or "text")
        if not external_id or not text:
            return {"ok": True}

        _process_inbound(db, account, platform, external_id, author, author, text, kind=kind)
        return {"ok": True}
    finally:
        db.close()


def handle_facebook(request: Request, account: Account, payload: dict) -> dict:
    """Facebook Messenger (Pages API) webhook handler."""
    db = SessionLocal()
    try:
        for entry in payload.get("entry", []):
            for msg_ev in entry.get("messaging", []):
                sender = (msg_ev.get("sender") or {}).get("id", "")
                message = msg_ev.get("message") or {}
                if message.get("is_echo"):
                    continue  # skip our own outbound echoes
                text = (message.get("text") or "").strip()
                if sender and text:
                    _process_inbound(db, account, "facebook", sender, "", "", text)
        return {"ok": True}
    finally:
        db.close()


def handle_slack(request: Request, account: Account, payload: dict) -> dict:
    """Slack Events API handler (url_verification is answered in the route)."""
    db = SessionLocal()
    try:
        event = payload.get("event") or {}
        if event.get("type") != "message":
            return {"ok": True}
        if event.get("bot_id") or event.get("subtype"):  # ignore bots and edits/joins
            return {"ok": True}
        text = (event.get("text") or "").strip()
        channel = event.get("channel", "")
        user = event.get("user", "")
        if channel and text:
            _process_inbound(db, account, "slack", channel, user, user, text)
        return {"ok": True}
    finally:
        db.close()


def verify_slack_signature(secret: str, timestamp: str, body: bytes, signature: str) -> bool:
    """Slack signing-secret verification (v0 HMAC-SHA256, 5-minute tolerance)."""
    import time

    try:
        ts = int(timestamp)
    except (TypeError, ValueError):
        return False
    if abs(time.time() - ts) > 300:
        return False
    base = f"v0:{timestamp}:{body.decode('utf-8', 'replace')}".encode()
    digest = hmac.new(secret.encode(), base, hashlib.sha256).hexdigest()
    return hmac.compare_digest(f"v0={digest}", signature or "")
