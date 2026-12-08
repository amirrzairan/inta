"""Telegram bridge adapter — user account via MTProto (Telethon).

Session recipe (see bridge/README.md):
  1. Create an app at my.telegram.org → API ID / API hash.
  2. Generate a StringSession once, locally:

         python -c "from telethon.sync import TelegramClient; \\
           from telethon.sessions import StringSession; \\
           c = TelegramClient(StringSession(), API_ID, API_HASH); \\
           c.start(); print(c.session.save())"

  3. Put api_id / api_hash / string_session into sessions.json.

Telethon is optional — install with ``pip install -r requirements-bridge.txt``.
Sending from a *user* account (not a bot) is what makes this a bridge; bots
should use the official Bot API via the normal Nexa connector instead.
"""
from __future__ import annotations

import logging
import re

from .base import AdapterResult, BaseAdapter, AdapterError

log = logging.getLogger("nexa.bridge.telegram")


class TelegramAdapter(BaseAdapter):
    platform = "telegram"
    rate_per_minute = 30

    def _session(self, name: str = "default") -> dict:
        s = self.session(name)
        for key in ("api_id", "api_hash", "string_session"):
            if not s.get(key):
                raise AdapterError(
                    f"telegram session {name!r} is missing {key!r} — see bridge/README.md",
                    code="session_invalid",
                    status=412,
                )
        return s

    def _client(self, s: dict):
        try:
            from telethon.sync import TelegramClient  # type: ignore
            from telethon.sessions import StringSession  # type: ignore
        except ImportError as exc:
            raise AdapterError(
                "telethon is not installed — pip install -r requirements-bridge.txt",
                code="dependency_missing",
                status=500,
            ) from exc
        client = TelegramClient(StringSession(s["string_session"]), int(s["api_id"]), s["api_hash"])
        client.connect()
        if not client.is_user_authorized():
            client.disconnect()
            raise AdapterError("telethon session is not authorized — regenerate the StringSession", code="session_expired", status=412)
        return client

    _TARGET_RE = re.compile(r"^(@[\w\d_]+|-?\d+|[\w._]+@[\w._-]+)$")

    def send(self, to: str, text: str, session_name: str = "default") -> AdapterResult:
        s = self._session(session_name)
        if not self._TARGET_RE.match(to.strip()):
            return AdapterResult(ok=False, detail=f"unsupported telegram target {to!r} (use @username, phone, or chat id)", code="bad_target", raw={})
        client = self._client(s)
        try:
            target: object
            cleaned = to.strip()
            target = int(cleaned) if re.fullmatch(r"-?\d+", cleaned) else cleaned
            message = client.send_message(target, text)
            result = AdapterResult(
                ok=True,
                detail="delivered",
                code="ok",
                raw={"message_id": getattr(message, "id", None), "chat_id": str(getattr(getattr(message, "peer_id", None), "channel_id", "") or getattr(getattr(message, "peer_id", None), "user_id", ""))},
            )
            log.info("telegram message sent to %s (id=%s)", cleaned, result.raw.get("message_id"))
            return result
        except Exception as exc:  # Telethon raises rich error types; keep the message stable for callers.
            msg = str(exc)
            if "FLOOD_WAIT" in msg:
                return AdapterResult(ok=False, detail=msg, code="flood_wait", raw={})
            if any(w in msg.upper() for w in ("AUTH_KEY", "SESSION_REVOKED", "UNAUTHORIZED")):
                return AdapterResult(ok=False, detail="session revoked — regenerate StringSession", code="session_expired", raw={})
            if any(w in msg.upper() for w in ("USER_PRIVACY", "PEER_ID_INVALID", "USERNAME_INVALID")):
                return AdapterResult(ok=False, detail=msg, code="recipient_not_found", raw={})
            return AdapterResult(ok=False, detail=msg, code="platform_error", raw={})
        finally:
            client.disconnect()

    def publish(self, text: str, media: list[str] | None = None, session_name: str = "default") -> AdapterResult:
        s = self._session(session_name)
        channel = s.get("channel")
        if not channel:
            return AdapterResult(ok=False, detail="telegram session has no 'channel' configured for publishing", code="channel_missing", raw={})
        client = self._client(s)
        try:
            if media:
                for url in media:
                    client.send_file(channel, url, caption=text if url == media[-1] else "")
                return AdapterResult(ok=True, detail="published with media", code="ok", raw={"channel": channel, "media": len(media)})
            message = client.send_message(channel, text)
            return AdapterResult(ok=True, detail="published", code="ok", raw={"message_id": getattr(message, "id", None), "channel": channel})
        except Exception as exc:
            return AdapterResult(ok=False, detail=str(exc), code="platform_error", raw={})
        finally:
            client.disconnect()

    def health(self) -> AdapterResult:
        try:
            s = self._session("default" if "default" in self._sessions else next(iter(self._sessions), "default"))
            client = self._client(s)
            me = client.get_me()
            username = getattr(me, "username", None) or getattr(me, "first_name", "?")
            client.disconnect()
            return AdapterResult(ok=True, detail=f"authorized as @{username}", raw={"user_id": getattr(me, "id", None)})
        except AdapterError as exc:
            return AdapterResult(ok=False, detail=str(exc), code=exc.code, raw={})
