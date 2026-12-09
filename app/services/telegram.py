"""Telegram bot defaults, command parsing and admin-link helpers.

This module has no network or database dependencies, so webhook handling and the
accounts API can share one authorization policy without importing each other.
"""
from __future__ import annotations

import hashlib
from typing import Iterable

DEFAULT_DESCRIPTION = (
    "دستیار رسمی ARST برای دریافت پیام، پیگیری درخواست‌ها و ارتباط امن با تیم پشتیبانی."
)
DEFAULT_SHORT_DESCRIPTION = "پشتیبانی و ارتباط امن با تیم ARST"

PUBLIC_COMMANDS = [
    {"command": "start", "description": "شروع گفتگو و عضویت"},
    {"command": "help", "description": "راهنمای استفاده از ربات"},
    {"command": "status", "description": "بررسی آماده‌بودن ربات"},
    {"command": "id", "description": "نمایش شناسه تلگرام من"},
    {"command": "stop", "description": "لغو دریافت پیام‌های اطلاع‌رسانی"},
    {"command": "link", "description": "اتصال امن حساب مدیر ARST"},
]

# These are requested defaults only. Telegram chat owners still decide whether
# to grant the bot administrator access when adding it to a group or channel.
_BASE_ADMIN_RIGHTS = {
    "is_anonymous": False,
    "can_manage_chat": True,
    "can_delete_messages": False,
    "can_manage_video_chats": False,
    "can_restrict_members": False,
    "can_promote_members": False,
    "can_change_info": False,
    "can_invite_users": False,
    "can_post_stories": False,
    "can_edit_stories": False,
    "can_delete_stories": False,
}
GROUP_ADMIN_RIGHTS = {
    **_BASE_ADMIN_RIGHTS,
    "can_pin_messages": True,
    "can_manage_topics": True,
}
CHANNEL_ADMIN_RIGHTS = {
    **_BASE_ADMIN_RIGHTS,
    "can_post_messages": True,
    "can_edit_messages": True,
}


def normalize_telegram_user_ids(values: Iterable[object] | None) -> list[str]:
    """Return unique positive Telegram user IDs in stable order."""
    result: list[str] = []
    seen: set[str] = set()
    for raw in values or []:
        value = str(raw or "").strip()
        if not value.isdigit() or int(value) <= 0:
            continue
        value = str(int(value))
        if value in seen:
            continue
        seen.add(value)
        result.append(value)
    return result


def telegram_settings(meta: dict | None) -> dict:
    data = (meta or {}).get("telegram_bot_settings") or {}
    if not isinstance(data, dict):
        data = {}
    return {
        "description": str(data.get("description") or DEFAULT_DESCRIPTION)[:512],
        "short_description": str(data.get("short_description") or DEFAULT_SHORT_DESCRIPTION)[:120],
    }


def parse_command(text: str) -> tuple[str, str]:
    """Parse `/command@bot arguments`; return empty strings for regular text."""
    value = str(text or "").strip()
    if not value.startswith("/"):
        return "", ""
    head, _, arguments = value.partition(" ")
    command = head[1:].split("@", 1)[0].strip().lower()
    if not command or not command.replace("_", "").isalnum():
        return "", ""
    return command, arguments.strip()


def admin_link_digest(account_id: int, code: str) -> str:
    return hashlib.sha256(f"arst-telegram-link:{account_id}:{code}".encode()).hexdigest()
