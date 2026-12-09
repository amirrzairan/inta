"""Channel accounts API: validated setup, lifecycle and connectivity diagnostics."""
from __future__ import annotations

import secrets
from datetime import timedelta
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field, ValidationError, field_validator
from sqlalchemy.orm import Session

from .config import BASE_URL, current_claims, decrypt, encrypt
from .connectors import for_account
from .db import Account, SessionLocal, User, utcnow
from .seed import log_activity
from .services.telegram import (
    CHANNEL_ADMIN_RIGHTS,
    DEFAULT_DESCRIPTION,
    DEFAULT_SHORT_DESCRIPTION,
    GROUP_ADMIN_RIGHTS,
    PUBLIC_COMMANDS,
    admin_link_digest,
    normalize_telegram_user_ids,
    telegram_settings,
)

router = APIRouter(prefix="/api/accounts", tags=["accounts"])

PLATFORMS = {"instagram", "whatsapp", "telegram", "facebook", "discord", "slack", "bale", "rubika", "eitaa", "soroush"}
BRIDGE_PLATFORMS = {"bale", "rubika", "eitaa", "soroush"}
TELEGRAM_API = "https://api.telegram.org/bot"


class SendTestPayload(BaseModel):
    to: str = Field(default="", max_length=255)
    text: str = Field(min_length=1, max_length=500)

    @field_validator("to")
    @classmethod
    def clean_destination(cls, value: str) -> str:
        return value.strip()

    @field_validator("text")
    @classmethod
    def clean_message(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Test message cannot be empty")
        return value


class TelegramBotSettingsPayload(BaseModel):
    description: str = Field(default=DEFAULT_DESCRIPTION, max_length=512)
    short_description: str = Field(default=DEFAULT_SHORT_DESCRIPTION, max_length=120)
    admin_user_ids: list[str] = Field(default_factory=list, max_length=50)

    @field_validator("description", "short_description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return value.strip()

    @field_validator("admin_user_ids")
    @classmethod
    def validate_admin_ids(cls, values: list[str]) -> list[str]:
        normalized = normalize_telegram_user_ids(values)
        if len(normalized) != len(values):
            raise ValueError("Telegram admin IDs must be unique positive numbers")
        return normalized


class TelegramConnectPayload(BaseModel):
    bot_token: str = Field(min_length=25, max_length=300)
    title: str = Field(default="", max_length=160)
    default_chat_id: str = Field(default="", max_length=255)

    @field_validator("bot_token")
    @classmethod
    def validate_token_shape(cls, value: str) -> str:
        value = value.strip()
        parts = value.split(":", 1)
        if len(parts) != 2 or not parts[0].isdigit() or len(parts[1]) < 20:
            raise ValueError("Telegram bot token format is invalid")
        if not all(ch.isalnum() or ch in "_-" for ch in parts[1]):
            raise ValueError("Telegram bot token format is invalid")
        return value

    @field_validator("title", "default_chat_id")
    @classmethod
    def clean_text(cls, value: str) -> str:
        return value.strip()


def _require_admin(claims: dict) -> None:
    if claims.get("role") not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Channel management requires owner or admin access")


def _safe_meta(meta: dict | None) -> dict:
    """Never return credentials, link challenges or administrator identities."""
    return {
        key: value
        for key, value in (meta or {}).items()
        if not any(
            word in key.lower()
            for word in ("secret", "token", "password", "key", "admin", "challenge")
        )
    }


def _account_dict(account: Account) -> dict:
    return {
        "id": account.id,
        "platform": account.platform,
        "mode": account.mode,
        "title": account.title,
        "handle": account.handle,
        "external_id": account.external_id,
        "status": account.status,
        "followers": account.followers,
        "created_at": account.created_at.isoformat(),
        "meta": _safe_meta(account.meta),
        "bridge_url": account.bridge_url,
        "has_access_token": bool(account.access_token),
        "has_bridge_token": bool(account.bridge_token),
    }


def _telegram_detail(value: object, token: str) -> str:
    """Keep diagnostics useful without ever echoing a bot credential."""
    detail = str(value or "Telegram API request failed")[:500]
    if token:
        detail = detail.replace(token, "[redacted]")
    return detail[:300]


def _telegram_call(token: str, method: str, payload: dict | None = None) -> tuple[bool, dict, str]:
    try:
        if payload is None:
            response = httpx.get(f"{TELEGRAM_API}{token}/{method}", timeout=12)
        else:
            response = httpx.post(f"{TELEGRAM_API}{token}/{method}", json=payload, timeout=15)
        try:
            data = response.json()
        except Exception:
            data = {}
        ok = response.status_code < 300 and data.get("ok") is True
        detail = "OK" if ok else _telegram_detail(data.get("description"), token)
        return ok, data, detail
    except Exception as exc:  # noqa: BLE001 - convert network failures to stable diagnostics
        return False, {}, _telegram_detail(exc, token)


def _telegram_bot(data: dict) -> dict | None:
    result = data.get("result") if isinstance(data, dict) else None
    if not isinstance(result, dict) or not result.get("is_bot") or not result.get("id"):
        return None
    return result


def _configure_telegram_bot(
    account: Account,
    payload: TelegramBotSettingsPayload | None = None,
) -> dict:
    """Apply the supported BotFather-style profile and command settings."""
    token = decrypt(account.access_token) or ""
    if not token:
        return {"ok": False, "code": "missing_token", "detail": "Telegram bot token is missing"}

    meta = dict(account.meta or {})
    if payload is not None:
        settings = {
            "description": payload.description or DEFAULT_DESCRIPTION,
            "short_description": payload.short_description or DEFAULT_SHORT_DESCRIPTION,
        }
        meta["telegram_admin_ids"] = payload.admin_user_ids
    else:
        settings = telegram_settings(meta)
        meta["telegram_admin_ids"] = normalize_telegram_user_ids(meta.get("telegram_admin_ids"))
    meta["telegram_bot_settings"] = settings

    operations = [
        ("commands", "setMyCommands", {"commands": PUBLIC_COMMANDS}),
        ("description", "setMyDescription", {"description": settings["description"]}),
        ("short_description", "setMyShortDescription", {"short_description": settings["short_description"]}),
        ("menu", "setChatMenuButton", {"menu_button": {"type": "commands"}}),
        (
            "group_admin_rights",
            "setMyDefaultAdministratorRights",
            {"rights": GROUP_ADMIN_RIGHTS, "for_channels": False},
        ),
        (
            "channel_admin_rights",
            "setMyDefaultAdministratorRights",
            {"rights": CHANNEL_ADMIN_RIGHTS, "for_channels": True},
        ),
    ]
    results = []
    for name, method, body in operations:
        ok, _data, detail = _telegram_call(token, method, body)
        results.append({"name": name, "ok": ok, "detail": detail})

    all_ok = all(item["ok"] for item in results)
    meta["telegram_configuration_status"] = "active" if all_ok else "partial"
    meta["telegram_configuration_applied_at"] = utcnow().isoformat()
    meta["telegram_configuration_errors"] = [
        {"name": item["name"], "detail": item["detail"]}
        for item in results
        if not item["ok"]
    ]
    account.meta = meta
    return {
        "ok": all_ok,
        "code": "configured" if all_ok else "partial",
        "detail": "Telegram bot settings applied" if all_ok else "Some Telegram bot settings could not be applied",
        "settings": settings,
        "admin_user_ids": normalize_telegram_user_ids(meta.get("telegram_admin_ids")),
        "results": results,
    }


def _telegram_admin_diagnostics(db: Session, account: Account) -> dict:
    allowed_admin_ids = normalize_telegram_user_ids((account.meta or {}).get("telegram_admin_ids"))
    effective_admin_ids = set(allowed_admin_ids)
    linked_admins = []
    for item in (account.meta or {}).get("telegram_admin_links") or []:
        if not isinstance(item, dict):
            continue
        try:
            user = db.get(User, int(item.get("arst_user_id") or 0))
        except (TypeError, ValueError):
            user = None
        active = bool(
            user is not None
            and user.is_active
            and user.role in {"owner", "admin"}
            and user.email == str(item.get("email") or "")
        )
        telegram_user_id = str(item.get("telegram_user_id") or "")
        if active and telegram_user_id.isdigit():
            effective_admin_ids.add(telegram_user_id)
        linked_admins.append({
            "telegram_user_id": telegram_user_id,
            "email": str(item.get("email") or ""),
            "linked_at": str(item.get("linked_at") or ""),
            "active": active,
            "role": user.role if user else "",
        })
    return {
        "admin_user_ids": sorted(effective_admin_ids, key=int),
        "allowed_admin_user_ids": allowed_admin_ids,
        "linked_admins": linked_admins,
    }


def _telegram_diagnostics(db: Session, account: Account) -> dict:
    """Read live Bot API configuration and destination permissions."""
    token = decrypt(account.access_token) or ""
    admin_diagnostics = _telegram_admin_diagnostics(db, account)
    status_result = _telegram_status(account)
    if not token or not status_result.get("ok"):
        return {
            **status_result,
            **admin_diagnostics,
            "bot": status_result.get("bot") or {},
            "checks": [],
            "settings": telegram_settings(account.meta),
            "commands": [],
            "menu_button": {},
            "destination": {
                "configured": bool(account.external_id),
                "chat_id": account.external_id or "",
                "reachable": False,
                "can_publish": False,
                "detail": status_result.get("detail", ""),
            },
        }

    bot = status_result.get("bot") or {}
    methods = {
        "commands": ("getMyCommands", None),
        "description": ("getMyDescription", None),
        "short_description": ("getMyShortDescription", None),
        "menu": ("getChatMenuButton", None),
    }
    live: dict[str, dict] = {}
    for name, (method, body) in methods.items():
        ok, data, detail = _telegram_call(token, method, body)
        live[name] = {"ok": ok, "result": data.get("result") if ok else None, "detail": detail}

    destination = {
        "configured": bool(account.external_id),
        "chat_id": account.external_id or "",
        "reachable": False,
        "chat_type": "",
        "member_status": "",
        "can_publish": False,
        "detail": "No default destination is configured",
    }
    if account.external_id:
        chat_ok, chat_data, chat_detail = _telegram_call(token, "getChat", {"chat_id": account.external_id})
        chat_result = chat_data.get("result") if isinstance(chat_data, dict) else None
        chat = chat_result if isinstance(chat_result, dict) else {}
        destination.update({
            "reachable": chat_ok,
            "chat_type": str(chat.get("type") or ""),
            "detail": chat_detail,
        })
        if chat_ok and bot.get("id"):
            member_ok, member_data, member_detail = _telegram_call(token, "getChatMember", {
                "chat_id": account.external_id,
                "user_id": bot["id"],
            })
            member_result = member_data.get("result") if isinstance(member_data, dict) else None
            member = member_result if isinstance(member_result, dict) else {}
            member_status = str(member.get("status") or "")
            chat_type = destination["chat_type"]
            can_publish = bool(
                member_ok
                and (
                    chat_type == "private"
                    or member_status == "creator"
                    or (
                        member_status == "administrator"
                        and (chat_type != "channel" or member.get("can_post_messages") is True)
                    )
                )
            )
            destination.update({
                "member_status": member_status,
                "can_publish": can_publish,
                "detail": (
                    "Destination permissions are ready"
                    if can_publish
                    else ("The bot does not have the required destination permissions" if member_ok else member_detail)
                ),
            })

    commands_result = live["commands"].get("result")
    commands = [item for item in commands_result if isinstance(item, dict)] if isinstance(commands_result, list) else []
    description_result = live["description"].get("result")
    description = description_result if isinstance(description_result, dict) else {}
    short_result = live["short_description"].get("result")
    short_description = short_result if isinstance(short_result, dict) else {}
    menu_result = live["menu"].get("result")
    menu = menu_result if isinstance(menu_result, dict) else {}
    checks = [
        {"key": "identity", "ok": True, "detail": "Bot token and identity are valid"},
        {
            "key": "webhook",
            "ok": status_result.get("code") == "ready",
            "detail": status_result.get("detail", ""),
        },
        {
            "key": "commands",
            "ok": live["commands"]["ok"] and {item.get("command") for item in commands} >= {item["command"] for item in PUBLIC_COMMANDS},
            "detail": "Bot command menu is configured" if live["commands"]["ok"] else live["commands"]["detail"],
        },
        {
            "key": "profile",
            "ok": live["description"]["ok"] and live["short_description"]["ok"],
            "detail": "Bot descriptions are configured" if live["description"]["ok"] and live["short_description"]["ok"] else "Bot description needs attention",
        },
        {
            "key": "menu",
            "ok": live["menu"]["ok"] and menu.get("type") == "commands",
            "detail": "Command menu button is active" if live["menu"]["ok"] else live["menu"]["detail"],
        },
    ]
    if destination["configured"]:
        checks.append({
            "key": "destination",
            "ok": destination["can_publish"],
            "detail": destination["detail"],
        })

    return {
        **status_result,
        "bot": {
            **bot,
            "can_join_groups": bool(bot.get("can_join_groups")),
            "can_read_all_group_messages": bool(bot.get("can_read_all_group_messages")),
            "supports_inline_queries": bool(bot.get("supports_inline_queries")),
        },
        "settings": {
            "description": str(description.get("description") or telegram_settings(account.meta)["description"]),
            "short_description": str(short_description.get("short_description") or telegram_settings(account.meta)["short_description"]),
        },
        "commands": commands,
        "menu_button": menu,
        **admin_diagnostics,
        "destination": destination,
        "checks": checks,
    }


def _public_https_base_url() -> bool:
    parsed = urlparse(BASE_URL)
    return bool(
        parsed.scheme == "https"
        and parsed.hostname
        and parsed.hostname.lower() not in {"localhost", "127.0.0.1", "::1"}
    )


def _telegram_webhook_url(account_id: int) -> str:
    return f"{BASE_URL}/api/webhooks/telegram/{account_id}" if BASE_URL else ""


def _register_telegram_webhook(account: Account) -> dict:
    """Register inbound delivery and return a UI-safe status document."""
    token = decrypt(account.access_token) or ""
    meta = dict(account.meta or {})
    if not token:
        meta["webhook_status"] = "missing_token"
        account.meta = meta
        account.status = "error"
        return {"ok": False, "code": "missing_token", "detail": "Telegram bot token is missing", "url": ""}
    if not _public_https_base_url():
        meta["webhook_status"] = "needs_base_url"
        account.meta = meta
        account.status = "pending"
        return {
            "ok": False,
            "code": "needs_base_url",
            "detail": "BASE_URL must be a public HTTPS address before Telegram inbound messages can be enabled",
            "url": "",
        }
    secret = meta.get("webhook_secret") or secrets.token_urlsafe(32)
    url = _telegram_webhook_url(account.id)
    ok, _data, detail = _telegram_call(token, "setWebhook", {
        "url": url,
        "secret_token": secret,
        "drop_pending_updates": False,
        "allowed_updates": ["message", "edited_message", "callback_query"],
    })
    meta["webhook_secret"] = secret
    meta["webhook_status"] = "active" if ok else "error"
    meta["webhook_url"] = url if ok else ""
    account.meta = meta
    account.status = "connected" if ok else "error"
    return {"ok": ok, "code": "active" if ok else "telegram_error", "detail": detail, "url": url if ok else ""}


def _telegram_status(account: Account, *, refresh: bool = True) -> dict:
    token = decrypt(account.access_token) or ""
    if not token:
        account.status = "error"
        return {"ok": False, "code": "missing_token", "detail": "Telegram bot token is missing"}
    bot_ok, bot_data, bot_detail = _telegram_call(token, "getMe")
    if not bot_ok:
        account.status = "error"
        return {"ok": False, "code": "invalid_token", "detail": bot_detail}
    bot = _telegram_bot(bot_data)
    if not bot:
        account.status = "error"
        return {"ok": False, "code": "invalid_identity", "detail": "Telegram returned an invalid bot identity"}
    hook_ok, hook_data, hook_detail = _telegram_call(token, "getWebhookInfo") if refresh else (False, {}, "")
    hook_result = hook_data.get("result") if isinstance(hook_data, dict) else None
    hook = hook_result if isinstance(hook_result, dict) else {}
    expected_url = _telegram_webhook_url(account.id)
    active = bool(hook_ok and expected_url and hook.get("url") == expected_url and not hook.get("last_error_message"))
    meta = dict(account.meta or {})
    meta.update({"bot_id": str(bot.get("id") or ""), "bot_username": bot.get("username") or "", "webhook_status": "active" if active else meta.get("webhook_status", "pending")})
    account.meta = meta
    account.status = "connected" if active else ("pending" if bot_ok else "error")
    return {
        "ok": bot_ok,
        "code": "ready" if active else ("outbound_only" if bot_ok else "invalid_token"),
        "detail": "Telegram bot and webhook are ready" if active else (hook_detail if not hook_ok else "Bot is valid; inbound webhook is not active"),
        "bot": {
            "id": bot.get("id"),
            "username": bot.get("username"),
            "first_name": bot.get("first_name"),
            "can_join_groups": bool(bot.get("can_join_groups")),
            "can_read_all_group_messages": bool(bot.get("can_read_all_group_messages")),
            "supports_inline_queries": bool(bot.get("supports_inline_queries")),
        },
        "webhook": {
            "active": active,
            "url": hook.get("url") or "",
            "pending_updates": hook.get("pending_update_count") or 0,
            "last_error": hook.get("last_error_message") or "",
        },
    }


def _connect_telegram(payload: TelegramConnectPayload, claims: dict) -> dict:
    bot_ok, bot_data, detail = _telegram_call(payload.bot_token, "getMe")
    if not bot_ok:
        raise HTTPException(status_code=422, detail=f"Telegram token could not be verified: {detail}")
    bot = _telegram_bot(bot_data)
    if not bot:
        raise HTTPException(status_code=422, detail="Telegram returned an invalid bot identity")
    bot_id = str(bot.get("id") or "")
    username = str(bot.get("username") or "")
    db = SessionLocal()
    try:
        duplicate = next((row for row in db.query(Account).filter(Account.platform == "telegram").all() if str((row.meta or {}).get("bot_id") or "") == bot_id), None)
        if duplicate:
            raise HTTPException(status_code=409, detail="This Telegram bot is already connected")
        account = Account(
            platform="telegram",
            mode="official",
            title=payload.title or bot.get("first_name") or (f"@{username}" if username else "Telegram Bot"),
            handle=f"@{username}" if username else "",
            external_id=payload.default_chat_id,
            access_token=encrypt(payload.bot_token),
            meta={"bot_id": bot_id, "bot_username": username, "webhook_status": "pending"},
            status="pending",
            followers=0,
        )
        db.add(account)
        db.commit()
        db.refresh(account)
        webhook = _register_telegram_webhook(account)
        configuration = _configure_telegram_bot(account)
        db.commit()
        db.refresh(account)
        log_activity(
            db,
            claims["email"],
            "account.telegram_connect",
            f"Telegram bot @{username or bot_id} · webhook={webhook['code']}",
            "success" if webhook["ok"] else "warning",
        )
        return {
            "ok": True,
            "account": _account_dict(account),
            "telegram": {
                "bot": {"id": bot.get("id"), "username": username, "first_name": bot.get("first_name")},
                "webhook": webhook,
                "configuration": configuration,
            },
        }
    finally:
        db.close()


@router.post("/telegram/inspect")
def inspect_telegram(payload: TelegramConnectPayload, claims: dict = Depends(current_claims)):
    """Verify a token for the setup wizard without persisting the credential."""
    _require_admin(claims)
    ok, data, detail = _telegram_call(payload.bot_token, "getMe")
    if not ok:
        raise HTTPException(status_code=422, detail=f"Telegram token could not be verified: {detail}")
    bot = _telegram_bot(data)
    if not bot:
        raise HTTPException(status_code=422, detail="Telegram returned an invalid bot identity")
    return {
        "ok": True,
        "bot": {
            "id": bot.get("id"),
            "username": bot.get("username"),
            "first_name": bot.get("first_name"),
            "can_join_groups": bool(bot.get("can_join_groups")),
            "supports_inline_queries": bool(bot.get("supports_inline_queries")),
        },
        "webhook_ready": _public_https_base_url(),
    }


@router.post("/telegram/connect", status_code=status.HTTP_201_CREATED)
def connect_telegram(payload: TelegramConnectPayload, claims: dict = Depends(current_claims)):
    """Verify a bot token, persist it encrypted and configure inbound delivery."""
    _require_admin(claims)
    return _connect_telegram(payload, claims)


@router.get("/{account_id}/telegram/status")
def telegram_status(account_id: int, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account or account.platform != "telegram":
            raise HTTPException(status_code=404, detail="Telegram account not found")
        result = _telegram_status(account)
        db.commit()
        return {**result, "account": _account_dict(account)}
    finally:
        db.close()


@router.post("/{account_id}/telegram/webhook")
def register_telegram_webhook(account_id: int, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account or account.platform != "telegram":
            raise HTTPException(status_code=404, detail="Telegram account not found")
        result = _register_telegram_webhook(account)
        db.commit()
        log_activity(db, claims["email"], "account.telegram_webhook", f"Telegram #{account.id} · {result['code']}", "success" if result["ok"] else "warning")
        return {**result, "account": _account_dict(account)}
    finally:
        db.close()


@router.get("/{account_id}/telegram/diagnostics")
def telegram_diagnostics(account_id: int, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account or account.platform != "telegram":
            raise HTTPException(status_code=404, detail="Telegram account not found")
        result = _telegram_diagnostics(db, account)
        db.commit()
        return {**result, "account": _account_dict(account)}
    finally:
        db.close()


@router.put("/{account_id}/telegram/settings")
def update_telegram_settings(
    account_id: int,
    payload: TelegramBotSettingsPayload,
    claims: dict = Depends(current_claims),
):
    _require_admin(claims)
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account or account.platform != "telegram":
            raise HTTPException(status_code=404, detail="Telegram account not found")
        result = _configure_telegram_bot(account, payload)
        db.commit()
        log_activity(
            db,
            claims["email"],
            "account.telegram_settings",
            f"Telegram #{account.id} · {result['code']}",
            "success" if result["ok"] else "warning",
        )
        return {**result, "account": _account_dict(account)}
    finally:
        db.close()


@router.post("/{account_id}/telegram/admin-link")
def create_telegram_admin_link(account_id: int, claims: dict = Depends(current_claims)):
    """Issue a one-time command that links a Telegram identity to this ARST admin."""
    _require_admin(claims)
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account or account.platform != "telegram":
            raise HTTPException(status_code=404, detail="Telegram account not found")
        code = secrets.token_urlsafe(12)
        expires_at = utcnow() + timedelta(minutes=10)
        meta = dict(account.meta or {})
        meta["telegram_admin_link_secret"] = {
            "digest": admin_link_digest(account.id, code),
            "expires_at": expires_at.isoformat(),
            "arst_user_id": str(claims.get("sub") or ""),
            "email": str(claims.get("email") or ""),
            "role": str(claims.get("role") or ""),
        }
        account.meta = meta
        db.commit()
        log_activity(
            db,
            claims["email"],
            "account.telegram_admin_link",
            f"Telegram #{account.id} · one-time admin link created",
            "info",
        )
        return {
            "ok": True,
            "command": f"/link {code}",
            "expires_at": expires_at.isoformat(),
            "bot_username": str((account.meta or {}).get("bot_username") or ""),
        }
    finally:
        db.close()


@router.delete("/{account_id}/telegram/admin-links/{telegram_user_id}")
def delete_telegram_admin_link(
    account_id: int,
    telegram_user_id: str,
    claims: dict = Depends(current_claims),
):
    _require_admin(claims)
    if not telegram_user_id.isdigit() or int(telegram_user_id) <= 0:
        raise HTTPException(status_code=422, detail="Invalid Telegram user ID")
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account or account.platform != "telegram":
            raise HTTPException(status_code=404, detail="Telegram account not found")
        meta = dict(account.meta or {})
        existing_links = [
            item for item in (meta.get("telegram_admin_links") or []) if isinstance(item, dict)
        ]
        found = any(
            str(item.get("telegram_user_id") or "") == telegram_user_id
            for item in existing_links
        )
        if not found:
            raise HTTPException(status_code=404, detail="Linked Telegram administrator not found")
        links = [
            item
            for item in existing_links
            if str(item.get("telegram_user_id") or "") != telegram_user_id
        ]
        meta["telegram_admin_links"] = links
        account.meta = meta
        db.commit()
        log_activity(
            db,
            claims["email"],
            "account.telegram_admin_unlink",
            f"Telegram user {telegram_user_id} unlinked from bot account #{account.id}",
            "info",
        )
        return {"ok": True}
    finally:
        db.close()


@router.post("/{account_id}/send-test")
def send_test(account_id: int, payload: SendTestPayload, claims: dict = Depends(current_claims)):
    """Send one test message through the real delivery path."""
    _require_admin(claims)
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account:
            raise HTTPException(status_code=404, detail="Account not found")
        to = payload.to or (account.external_id or "").strip()
        if not to:
            raise HTTPException(status_code=400, detail="A destination is required")
        result = for_account(account).send(to, payload.text)
        account.meta = {
            **(account.meta or {}),
            "last_test_at": utcnow().isoformat(),
            "last_test_ok": bool(result.ok),
        }
        db.commit()
        log_activity(db, claims["email"], "account.send_test", f"{account.platform} → {to}: {result.ok}", "success" if result.ok else "warning")
        return {"ok": result.ok, "detail": result.detail}
    finally:
        db.close()


@router.get("")
def list_accounts(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        return [_account_dict(account) for account in db.query(Account).order_by(Account.created_at.desc()).all()]
    finally:
        db.close()


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_account(request: Request, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    data = await request.json()
    platform = str(data.get("platform") or "").strip().lower()
    if platform not in PLATFORMS:
        raise HTTPException(status_code=400, detail="Invalid platform")
    if platform == "telegram":
        try:
            payload = TelegramConnectPayload(
                bot_token=data.get("access_token") or "",
                title=data.get("title") or "",
                default_chat_id=data.get("external_id") or "",
            )
        except ValidationError as exc:
            raise HTTPException(status_code=422, detail=exc.errors()[0].get("msg", "Invalid Telegram setup")) from exc
        return _connect_telegram(payload, claims)

    mode = "bridge" if platform in BRIDGE_PLATFORMS else "official"
    title = str(data.get("title") or "").strip()
    external_id = str(data.get("external_id") or "").strip()
    access_token = str(data.get("access_token") or "").strip()
    bridge_url = str(data.get("bridge_url") or "").strip()
    bridge_token = str(data.get("bridge_token") or "").strip()
    if not title:
        raise HTTPException(status_code=422, detail="Channel title is required")
    if mode == "official" and (not access_token or not external_id):
        raise HTTPException(status_code=422, detail="Access token and channel identifier are required")
    if mode == "bridge" and (not bridge_url or not bridge_token):
        raise HTTPException(status_code=422, detail="Bridge URL and bridge token are required")
    if bridge_url and urlparse(bridge_url).scheme not in {"http", "https"}:
        raise HTTPException(status_code=422, detail="Bridge URL must use http or https")

    db = SessionLocal()
    try:
        account = Account(
            platform=platform,
            mode=mode,
            title=title,
            handle=str(data.get("handle") or "").strip(),
            external_id=external_id,
            access_token=encrypt(access_token) if access_token else None,
            bridge_url=bridge_url,
            bridge_token=encrypt(bridge_token) if bridge_token else None,
            meta=data.get("meta") if isinstance(data.get("meta"), dict) else {},
            status="pending",
            followers=0,
        )
        db.add(account)
        db.commit()
        db.refresh(account)
        result = for_account(account).status()
        account.status = "connected" if result.ok else "error"
        db.commit()
        db.refresh(account)
        log_activity(db, claims["email"], "account.create", f"{platform} {title} · verified={result.ok}", "success" if result.ok else "warning")
        return {"ok": result.ok, "detail": result.detail, "account": _account_dict(account)}
    finally:
        db.close()


@router.put("/{account_id}")
async def update_account(account_id: int, request: Request, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    data = await request.json()
    db = SessionLocal()
    old_telegram_token = ""
    new_telegram_token = ""
    try:
        account = db.get(Account, account_id)
        if not account:
            raise HTTPException(status_code=404, detail="Account not found")
        if "title" in data:
            title = str(data["title"] or "").strip()
            if not title:
                raise HTTPException(status_code=422, detail="Channel title cannot be empty")
            account.title = title
        if "handle" in data:
            account.handle = str(data["handle"] or "").strip()
        if "external_id" in data:
            account.external_id = str(data["external_id"] or "").strip()
        if data.get("access_token"):
            new_token = str(data["access_token"]).strip()
            if account.platform == "telegram":
                try:
                    TelegramConnectPayload(bot_token=new_token)
                except ValidationError as exc:
                    raise HTTPException(status_code=422, detail="Telegram bot token format is invalid") from exc
                ok, bot_data, detail = _telegram_call(new_token, "getMe")
                if not ok:
                    raise HTTPException(status_code=422, detail=f"Telegram token could not be verified: {detail}")
                bot = _telegram_bot(bot_data)
                if not bot:
                    raise HTTPException(status_code=422, detail="Telegram returned an invalid bot identity")
                bot_id = str(bot.get("id") or "")
                duplicate = next(
                    (
                        row for row in db.query(Account).filter(Account.platform == "telegram", Account.id != account.id).all()
                        if str((row.meta or {}).get("bot_id") or "") == bot_id
                    ),
                    None,
                )
                if duplicate:
                    raise HTTPException(status_code=409, detail="This Telegram bot is already connected")
                old_telegram_token = decrypt(account.access_token) or ""
                new_telegram_token = new_token
                account.handle = f"@{bot.get('username')}" if bot.get("username") else account.handle
                account.meta = {
                    **(account.meta or {}),
                    "bot_id": bot_id,
                    "bot_username": bot.get("username") or "",
                    "webhook_status": "pending",
                }
            account.access_token = encrypt(new_token)
        if "bridge_url" in data:
            bridge_url = str(data["bridge_url"] or "").strip()
            if bridge_url and urlparse(bridge_url).scheme not in {"http", "https"}:
                raise HTTPException(status_code=422, detail="Bridge URL must use http or https")
            account.bridge_url = bridge_url
        if data.get("bridge_token"):
            account.bridge_token = encrypt(str(data["bridge_token"]).strip())
        if "meta" in data and isinstance(data["meta"], dict):
            safe_updates = {
                key: value
                for key, value in data["meta"].items()
                if not any(word in key.lower() for word in ("secret", "token", "password", "key"))
                and not key.lower().startswith(("telegram_", "webhook_"))
                and key.lower() not in {"bot_id", "bot_username"}
            }
            account.meta = {**(account.meta or {}), **safe_updates}

        if account.platform == "telegram" and new_telegram_token:
            webhook = _register_telegram_webhook(account)
            if not webhook["ok"] and webhook["code"] != "needs_base_url":
                db.rollback()
                raise HTTPException(status_code=422, detail=f"New Telegram token is valid, but webhook setup failed: {webhook['detail']}")
            _configure_telegram_bot(account)
        db.commit()
        db.refresh(account)

        # Only disable the old bot after the new credential/webhook has safely committed.
        if old_telegram_token and old_telegram_token != new_telegram_token:
            cleanup_ok, _cleanup_data, cleanup_detail = _telegram_call(
                old_telegram_token, "deleteWebhook", {"drop_pending_updates": False}
            )
            if not cleanup_ok:
                meta = dict(account.meta or {})
                meta["previous_webhook_cleanup"] = cleanup_detail
                account.meta = meta
                db.commit()

        log_activity(db, claims["email"], "account.update", f"{account.platform} {account.title}", "success")
        return _account_dict(account)
    finally:
        db.close()


@router.delete("/{account_id}")
def delete_account(account_id: int, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account:
            raise HTTPException(status_code=404, detail="Account not found")
        if account.platform == "telegram" and account.access_token:
            _telegram_call(decrypt(account.access_token) or "", "deleteWebhook", {"drop_pending_updates": False})
        platform, title = account.platform, account.title
        db.delete(account)
        db.commit()
        log_activity(db, claims["email"], "account.delete", f"{platform} {title}", "success")
        return {"ok": True}
    finally:
        db.close()


@router.post("/{account_id}/test")
def test_connection(account_id: int, claims: dict = Depends(current_claims)):
    _require_admin(claims)
    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account:
            raise HTTPException(status_code=404, detail="Account not found")
        if account.platform == "telegram":
            result = _telegram_status(account)
            db.commit()
            log_activity(db, claims["email"], "account.test", f"telegram {account.title} → {result['code']}", "success" if result["ok"] else "warning")
            return result
        connector_result = for_account(account).status()
        account.status = "connected" if connector_result.ok else "error"
        db.commit()
        log_activity(db, claims["email"], "account.test", f"{account.platform} {account.title} → {connector_result.ok}", "success" if connector_result.ok else "warning")
        return {"ok": connector_result.ok, "detail": connector_result.detail, "raw": connector_result.raw}
    finally:
        db.close()
