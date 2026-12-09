"""Webhook handlers: Telegram, Meta (Instagram/WhatsApp) and Bridge."""
from __future__ import annotations

import hmac
import hashlib
from datetime import datetime, timezone

from fastapi import Request, HTTPException
from sqlalchemy.orm import Session

from .connectors import for_account
from .db import Account, Contact, Conversation, Message, SessionLocal, User, utcnow
from .services.automation import match_rules, record_automation_hit, ai_reply, welcome_text, welcome_keyboard
from .services.keyboard import normalize_keyboard
from .config import decrypt
from .seed import log_activity
from .services.telegram import admin_link_digest, parse_command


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


def _consume_telegram_admin_link(
    db: Session,
    account: Account,
    code: str,
    telegram_user_id: str,
    chat_type: str,
) -> str:
    """Consume one role-backed, short-lived link challenge from an ARST admin."""
    if chat_type != "private" or not telegram_user_id:
        return "برای اتصال حساب مدیر، این دستور را فقط در گفت‌وگوی خصوصی با ربات ارسال کنید."
    challenge = (account.meta or {}).get("telegram_admin_link_secret") or {}
    if not isinstance(challenge, dict) or not challenge.get("digest"):
        return "کد اتصال فعال نیست یا قبلاً استفاده شده است. از پنل ARST یک کد جدید بسازید."
    try:
        expires_at = datetime.fromisoformat(str(challenge.get("expires_at") or ""))
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
    except ValueError:
        expires_at = datetime.min.replace(tzinfo=timezone.utc)
    try:
        arst_user = db.get(User, int(challenge.get("arst_user_id") or 0))
    except (TypeError, ValueError):
        arst_user = None
    valid = (
        expires_at > datetime.now(timezone.utc)
        and arst_user is not None
        and arst_user.is_active
        and arst_user.role in {"owner", "admin"}
        and arst_user.email == str(challenge.get("email") or "")
        and hmac.compare_digest(
            str(challenge.get("digest") or ""),
            admin_link_digest(account.id, code),
        )
    )
    if not valid:
        return "کد اتصال نامعتبر یا منقضی شده است. از پنل ARST یک کد جدید بسازید."

    links = [
        item
        for item in ((account.meta or {}).get("telegram_admin_links") or [])
        if isinstance(item, dict)
        and str(item.get("telegram_user_id") or "") != telegram_user_id
        and str(item.get("arst_user_id") or "") != str(challenge.get("arst_user_id") or "")
    ]
    links.append({
        "telegram_user_id": telegram_user_id,
        "arst_user_id": str(challenge.get("arst_user_id") or ""),
        "email": str(challenge.get("email") or ""),
        "role": str(challenge.get("role") or ""),
        "linked_at": utcnow().isoformat(),
    })
    meta = dict(account.meta or {})
    meta["telegram_admin_links"] = links
    meta.pop("telegram_admin_link_secret", None)
    account.meta = meta
    db.commit()
    log_activity(
        db,
        str(challenge.get("email") or "telegram"),
        "telegram.admin_linked",
        f"Telegram user {telegram_user_id} linked to bot account #{account.id}",
        "success",
    )
    return "حساب تلگرام شما با دسترسی مدیریتی ARST پیوند خورد. برای بررسی /admin_status را بفرستید."


def _is_telegram_admin(db: Session, account: Account, telegram_user_id: str) -> bool:
    """Authorize manual allowlist entries or still-active linked ARST administrators."""
    if not telegram_user_id:
        return False
    direct_ids = {
        str(value).strip()
        for value in ((account.meta or {}).get("telegram_admin_ids") or [])
        if str(value).strip().isdigit()
    }
    if telegram_user_id in direct_ids:
        return True
    for link in (account.meta or {}).get("telegram_admin_links") or []:
        if not isinstance(link, dict) or str(link.get("telegram_user_id") or "") != telegram_user_id:
            continue
        try:
            user = db.get(User, int(link.get("arst_user_id") or 0))
        except (TypeError, ValueError):
            user = None
        if (
            user is not None
            and user.is_active
            and user.role in {"owner", "admin"}
            and user.email == str(link.get("email") or "")
        ):
            return True
    return False


def _telegram_command_reply(
    db: Session,
    account: Account,
    text: str,
    telegram_user_id: str,
    chat_type: str,
    external_id: str,
) -> tuple[bool, str]:
    command, arguments = parse_command(text)
    if not command or command == "start":
        return False, ""
    is_admin = _is_telegram_admin(db, account, telegram_user_id)
    if command == "help":
        admin_line = "\n/admin_status — وضعیت مدیریتی اتصال" if is_admin else ""
        return True, (
            "راهنمای ربات ARST\n"
            "/start — شروع گفتگو\n"
            "/status — وضعیت عمومی ربات\n"
            "/id — نمایش شناسه‌های تلگرام\n"
            "/stop — لغو اشتراک\n"
            "/link CODE — اتصال امن حساب مدیر"
            f"{admin_line}"
        )
    if command == "status":
        ready = account.status == "connected" and (account.meta or {}).get("webhook_status") == "active"
        return True, (
            "ربات ARST فعال و آماده دریافت پیام است ✅"
            if ready
            else "ربات فعال است، اما دریافت پیام‌های ورودی نیازمند بررسی مدیر است."
        )
    if command == "id":
        return True, f"Telegram user ID: {telegram_user_id or '—'}\nChat ID: {external_id or '—'}"
    if command == "link":
        if not arguments:
            return True, "کد یک‌بارمصرف را از پنل ARST بسازید و به شکل /link CODE ارسال کنید."
        return True, _consume_telegram_admin_link(
            db, account, arguments.split()[0], telegram_user_id, chat_type
        )
    if command == "admin_status":
        if not is_admin:
            return True, "این فرمان فقط برای مدیران پیوندخورده یا شناسه‌های مجاز فعال است."
        webhook = str((account.meta or {}).get("webhook_status") or "unknown")
        destination = account.external_id or "تنظیم نشده"
        return True, (
            f"وضعیت مدیریتی {account.title}\n"
            f"Webhook: {webhook}\n"
            f"Default destination: {destination}\n"
            f"Account status: {account.status}"
        )
    if command == "stop":
        return False, ""
    return True, "این فرمان شناخته نشد. برای دیدن فرمان‌های معتبر /help را بفرستید."


def _process_inbound(
    db: Session,
    account: Account,
    platform: str,
    external_id: str,
    name: str,
    username: str,
    text: str,
    kind: str = "text",
    actor_id: str = "",
    chat_type: str = "",
) -> None:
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
    telegram_command, telegram_arguments = parse_command(text) if platform == "telegram" else ("", "")

    # Unsubscribe
    is_stop = telegram_command == "stop" if platform == "telegram" else cmd.startswith("/stop")
    if is_stop or cmd in ("لغو", "غیرفعال"):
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
    is_start = telegram_command == "start" if platform == "telegram" else cmd.startswith("/start")
    if "subscriber" not in tags:
        contact.tags = tags + ["subscriber"]
        db.commit()

    stored_text = "/link [redacted]" if telegram_command == "link" and telegram_arguments else text
    db.add(Message(
        conversation_id=conv.id, direction="in", author=name or username or external_id,
        body=stored_text, kind=kind, created_at=utcnow()
    ))
    conv.last_snippet = stored_text[:120]
    conv.last_message_at = utcnow()
    db.commit()

    buttons: list[list[dict]] = []
    if is_start:
        reply = welcome_text(db)
        buttons = welcome_keyboard(db)
    elif platform == "telegram" and kind == "text" and telegram_command:
        handled, reply = _telegram_command_reply(
            db, account, text, actor_id, chat_type, external_id
        )
        if not handled:
            reply = ""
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
        account = db.get(Account, account.id) or account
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
                _process_inbound(
                    db,
                    account,
                    "telegram",
                    external_id,
                    name,
                    username,
                    data,
                    kind="callback",
                    actor_id=str(user.get("id") or ""),
                    chat_type=str(chat.get("type") or ""),
                )
            return {"ok": True}

        message = payload.get("message") or payload.get("edited_message")
        if not message:
            return {"ok": True}
        chat = message.get("chat", {})
        user = message.get("from", {})
        external_id = str(chat.get("id") or "")
        name = user.get("first_name", "") + (" " + user.get("last_name", "") if user.get("last_name") else "")
        username = user.get("username", "")
        text = message.get("text", "")
        if not external_id:
            return {"ok": True}

        _process_inbound(
            db,
            account,
            "telegram",
            external_id,
            name,
            username,
            text,
            actor_id=str(user.get("id") or ""),
            chat_type=str(chat.get("type") or ""),
        )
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
        return False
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
