"""Platform connectors — Strategy pattern.

Every connector exposes the same contract:
``send()`` and, where supported, ``publish()`` / ``broadcast()`` / ``status()``,
all returning a uniform :class:`SendResult`. Higher layers never need to know
which platform they are talking to.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import httpx

from ..config import decrypt
from ..db import Account
from ..services.keyboard import normalize_keyboard, buttons_fallback_text

GRAPH_BASE = "https://graph.facebook.com/v20.0"
TELEGRAM_BASE = "https://api.telegram.org/bot"


@dataclass
class SendResult:
    ok: bool
    detail: str = ""
    raw: dict = field(default_factory=dict)


def _kb(buttons) -> list[list[dict]]:
    """Normalize arbitrary button JSON; [] when absent/invalid."""
    return normalize_keyboard(buttons) if buttons else []


def _with_fallback(text: str, buttons) -> str:
    """Plain text + numbered button list (for platforms without native buttons)."""
    kb = _kb(buttons)
    return (text + buttons_fallback_text(kb))[:4000] if kb else text


class BaseConnector:
    platform = "base"

    def __init__(self, account: Account):
        self.account = account
        self.token = decrypt(account.access_token) or ""
        self.meta = account.meta or {}

    def send(self, external_id: str, text: str, buttons=None) -> SendResult:  # pragma: no cover
        raise NotImplementedError

    def publish(self, text: str, media: list | None = None) -> SendResult:
        return SendResult(ok=False, detail="publish not supported on this platform")

    def status(self) -> SendResult:
        return SendResult(ok=True, detail="connected")


# ---------------------------------------------------------------------------
# Instagram (Graph API)
# ---------------------------------------------------------------------------


class InstagramConnector(BaseConnector):
    platform = "instagram"

    def send(self, external_id: str, text: str, buttons=None) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing access token")
        page_id = self.meta.get("page_id") or self.account.external_id
        try:
            r = httpx.post(
                f"{GRAPH_BASE}/{page_id}/messages",
                json={"recipient": {"id": external_id}, "message": {"text": _with_fallback(text, buttons)}},
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=15,
            )
            data = r.json()
            if r.status_code < 300 and "message_id" in data:
                return SendResult(ok=True, detail="Delivered", raw=data)
            return SendResult(ok=False, detail=str(data.get("error", {}).get("message", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def publish(self, text: str, media: list | None = None) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing access token")
        ig_user_id = self.meta.get("ig_user_id") or self.account.external_id
        try:
            # Text-only posts are not allowed by the Graph API; create a
            # container with the caption and publish it.
            container = httpx.post(
                f"{GRAPH_BASE}/{ig_user_id}/media",
                json={"caption": text[:2200]},
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=20,
            ).json()
            container_id = container.get("id")
            if not container_id:
                return SendResult(ok=False, detail=str(container.get("error", {}).get("message", "container failed"))[:300], raw=container)
            r = httpx.post(
                f"{GRAPH_BASE}/{ig_user_id}/media_publish",
                json={"creation_id": container_id},
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=20,
            )
            data = r.json()
            if r.status_code < 300:
                return SendResult(ok=True, detail="Published", raw=data)
            return SendResult(ok=False, detail=str(data.get("error", {}).get("message", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def status(self) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing access token")
        try:
            r = httpx.get(
                f"{GRAPH_BASE}/me",
                params={"fields": "id,name"},
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=10,
            )
            if r.status_code < 300:
                return SendResult(ok=True, detail="Token valid", raw=r.json())
            return SendResult(ok=False, detail=r.text[:300])
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])


# ---------------------------------------------------------------------------
# Facebook (Messenger + Pages, Graph API)
# ---------------------------------------------------------------------------


class FacebookConnector(BaseConnector):
    platform = "facebook"

    def send(self, external_id: str, text: str, buttons=None) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing page access token")
        page_id = self.meta.get("page_id") or self.account.external_id
        kb = _kb(buttons)
        url_rows = [[b for b in row if b.get("url")] for row in kb]
        url_rows = [r for r in url_rows if r]
        data_btns = [b for row in kb for b in row if "data" in b]
        message = {"text": (text + buttons_fallback_text(url_rows))[:2000]}
        if data_btns:
            message["quick_replies"] = [
                {"content_type": "text", "title": b["text"][:20], "payload": b["data"][:1000]}
                for b in data_btns[:13]
            ]
        try:
            r = httpx.post(
                f"{GRAPH_BASE}/{page_id}/messages",
                json={"recipient": {"id": external_id}, "message": message},
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=15,
            )
            data = r.json()
            if r.status_code < 300 and "message_id" in data:
                return SendResult(ok=True, detail="Delivered", raw=data)
            return SendResult(ok=False, detail=str(data.get("error", {}).get("message", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def publish(self, text: str, media: list | None = None) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing page access token")
        page_id = self.meta.get("page_id") or self.account.external_id
        try:
            r = httpx.post(
                f"{GRAPH_BASE}/{page_id}/feed",
                json={"message": text[:5000]},
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=20,
            )
            data = r.json()
            if r.status_code < 300:
                return SendResult(ok=True, detail="Published to page", raw=data)
            return SendResult(ok=False, detail=str(data.get("error", {}).get("message", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def status(self) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing page access token")
        try:
            r = httpx.get(
                f"{GRAPH_BASE}/me",
                params={"fields": "id,name"},
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=10,
            )
            if r.status_code < 300:
                return SendResult(ok=True, detail="Token valid", raw=r.json())
            return SendResult(ok=False, detail=r.text[:300])
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])


# ---------------------------------------------------------------------------
# Discord (official Bot API)
# ---------------------------------------------------------------------------


DISCORD_BASE = "https://discord.com/api/v10"


class DiscordConnector(BaseConnector):
    platform = "discord"

    def _headers(self) -> dict:
        return {"Authorization": f"Bot {self.token}", "Content-Type": "application/json"}

    def send(self, external_id: str, text: str, buttons=None) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing bot token")
        channel = external_id or self.meta.get("channel_id") or self.account.external_id
        kb = _kb(buttons)
        payload = {"content": text[:2000]}
        rows = []
        for row in kb[:5]:
            comps = []
            for b in row[:5]:
                if b.get("url"):
                    comps.append({"type": 2, "style": 5, "label": b["text"][:80], "url": b["url"]})
                else:
                    comps.append({"type": 2, "style": 1, "label": b["text"][:80], "custom_id": b["data"][:100]})
            if comps:
                rows.append({"type": 1, "components": comps})
        if rows:
            payload["components"] = rows
        try:
            r = httpx.post(
                f"{DISCORD_BASE}/channels/{channel}/messages",
                json=payload,
                headers=self._headers(),
                timeout=15,
            )
            data = r.json()
            if r.status_code < 300 and "id" in data:
                return SendResult(ok=True, detail="Delivered", raw={"id": data.get("id")})
            return SendResult(ok=False, detail=str(data.get("message", r.text))[:300] if isinstance(data, dict) else str(r.text)[:300])
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def publish(self, text: str, media: list | None = None) -> SendResult:
        return self.send(self.meta.get("channel_id") or str(self.account.external_id or ""), text)

    def status(self) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing bot token")
        try:
            r = httpx.get(f"{DISCORD_BASE}/users/@me", headers=self._headers(), timeout=10)
            if r.status_code < 300:
                data = r.json()
                return SendResult(ok=True, detail=f"Bot valid: {data.get('username', '')}", raw={"id": data.get("id"), "username": data.get("username")})
            return SendResult(ok=False, detail=r.text[:300])
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])


# ---------------------------------------------------------------------------
# Slack (official Bot / Web API)
# ---------------------------------------------------------------------------


SLACK_BASE = "https://slack.com/api"


class SlackConnector(BaseConnector):
    platform = "slack"

    def send(self, external_id: str, text: str, buttons=None) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing bot token (xoxb-…)")
        channel = external_id or self.meta.get("channel_id") or self.account.external_id
        kb = _kb(buttons)
        payload = {"channel": channel, "text": text[:4000]}
        if kb:
            elements = []
            for row in kb:
                for b in row:
                    btn = {"type": "button", "text": {"type": "plain_text", "text": b["text"][:75]}}
                    if b.get("url"):
                        btn["url"] = b["url"]
                    else:
                        btn["action_id"] = f"arst_{b['data'][:180]}"
                        btn["value"] = b["data"][:200]
                    elements.append(btn)
            payload["blocks"] = [
                {"type": "section", "text": {"type": "mrkdwn", "text": text[:3000]}},
                {"type": "actions", "elements": elements[:10]},
            ]
        try:
            r = httpx.post(
                f"{SLACK_BASE}/chat.postMessage",
                json=payload,
                headers={"Authorization": f"Bearer {self.token}", "Content-Type": "application/json"},
                timeout=15,
            )
            data = r.json()
            if data.get("ok"):
                return SendResult(ok=True, detail="Delivered", raw={"ts": data.get("ts")})
            return SendResult(ok=False, detail=str(data.get("error", "unknown_error"))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def publish(self, text: str, media: list | None = None) -> SendResult:
        return self.send(self.meta.get("channel_id") or str(self.account.external_id or ""), text)

    def status(self) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing bot token (xoxb-…)")
        try:
            r = httpx.post(
                f"{SLACK_BASE}/auth.test",
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=10,
            )
            data = r.json()
            if data.get("ok"):
                return SendResult(ok=True, detail=f"Workspace: {data.get('team', '')}", raw={"team": data.get("team"), "user": data.get("user")})
            return SendResult(ok=False, detail=str(data.get("error", "unknown_error"))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])


# ---------------------------------------------------------------------------
# WhatsApp (Cloud API)
# ---------------------------------------------------------------------------


class WhatsAppConnector(BaseConnector):
    platform = "whatsapp"

    def send(self, external_id: str, text: str, buttons=None) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing access token")
        phone_id = self.meta.get("phone_number_id") or self.account.external_id
        kb = _kb(buttons)
        data_btns = [b for row in kb for b in row if "data" in b]
        url_btns = [b for row in kb for b in row if "url" in b]
        payload = {
            "messaging_product": "whatsapp",
            "to": external_id,
            "type": "text",
            "text": {"body": _with_fallback(text, buttons)[:4096]},
        }
        if kb and not url_btns and 1 <= len(data_btns) <= 3:
            payload = {
                "messaging_product": "whatsapp",
                "to": external_id,
                "type": "interactive",
                "interactive": {
                    "type": "button",
                    "body": {"text": text[:1024]},
                    "action": {
                        "buttons": [
                            {"type": "reply", "reply": {"id": b["data"][:256], "title": b["text"][:20]}}
                            for b in data_btns
                        ]
                    },
                },
            }
        try:
            r = httpx.post(
                f"{GRAPH_BASE}/{phone_id}/messages",
                json=payload,
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=15,
            )
            data = r.json()
            if r.status_code < 300:
                return SendResult(ok=True, detail="Delivered", raw=data)
            return SendResult(ok=False, detail=str(data.get("error", {}).get("message", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def publish(self, text: str, media: list | None = None) -> SendResult:
        # Broadcast via template messages requires an approved template;
        # fall back to a plain send to the account's own number if set.
        target = self.meta.get("broadcast_to")
        if target:
            return self.send(target, text)
        return SendResult(ok=False, detail="WhatsApp broadcast needs an approved template or broadcast_to in meta")

    def status(self) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing access token")
        phone_id = self.meta.get("phone_number_id") or self.account.external_id
        try:
            r = httpx.get(
                f"{GRAPH_BASE}/{phone_id}",
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=10,
            )
            if r.status_code < 300:
                return SendResult(ok=True, detail="Token valid", raw=r.json())
            return SendResult(ok=False, detail=r.text[:300])
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])


# ---------------------------------------------------------------------------
# Telegram (Bot API)
# ---------------------------------------------------------------------------


class TelegramConnector(BaseConnector):
    platform = "telegram"

    def send(self, external_id: str, text: str, buttons=None) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing bot token")
        kb = _kb(buttons)
        payload = {"chat_id": external_id, "text": text[:4096]}
        if kb:
            ik = []
            for row in kb:
                out_row = []
                for b in row:
                    if b.get("url"):
                        out_row.append({"text": b["text"], "url": b["url"]})
                    else:
                        out_row.append({"text": b["text"], "callback_data": b["data"][:64]})
                ik.append(out_row)
            payload["reply_markup"] = {"inline_keyboard": ik}
        try:
            r = httpx.post(
                f"{TELEGRAM_BASE}{self.token}/sendMessage",
                json=payload,
                timeout=15,
            )
            data = r.json()
            if data.get("ok"):
                return SendResult(ok=True, detail="Delivered", raw=data)
            return SendResult(ok=False, detail=str(data.get("description", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def publish(self, text: str, media: list | None = None) -> SendResult:
        chat_id = self.meta.get("chat_id") or self.account.external_id
        return self.send(str(chat_id), text)

    def broadcast(self, text: str) -> SendResult:
        return self.publish(text)

    def status(self) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing bot token")
        try:
            r = httpx.get(f"{TELEGRAM_BASE}{self.token}/getMe", timeout=10)
            data = r.json()
            if data.get("ok"):
                return SendResult(ok=True, detail="Bot valid", raw=data)
            return SendResult(ok=False, detail=str(data.get("description", r.text))[:300])
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def set_webhook(self, url: str, secret: str) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing bot token")
        try:
            r = httpx.post(
                f"{TELEGRAM_BASE}{self.token}/setWebhook",
                json={"url": url, "secret_token": secret, "drop_pending_updates": False},
                timeout=15,
            )
            data = r.json()
            if data.get("ok"):
                return SendResult(ok=True, detail="Webhook set", raw=data)
            return SendResult(ok=False, detail=str(data.get("description", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])


# ---------------------------------------------------------------------------
# Bridge (unofficial / self-hosted adapter on loopback)
# ---------------------------------------------------------------------------


class BridgeConnector(BaseConnector):
    platform = "bridge"

    def __init__(self, account: Account):
        super().__init__(account)
        self.url = (account.bridge_url or "http://127.0.0.1:9099").rstrip("/")
        self.bridge_token = decrypt(account.bridge_token) or ""

    def _headers(self) -> dict:
        return {"X-Bridge-Token": self.bridge_token, "Content-Type": "application/json"}

    def send(self, external_id: str, text: str, buttons=None) -> SendResult:
        kb = _kb(buttons)
        payload = {"platform": self.account.platform, "to": external_id, "text": text}
        if kb:
            payload["buttons"] = kb
        try:
            r = httpx.post(
                f"{self.url}/send",
                json=payload,
                headers=self._headers(),
                timeout=20,
            )
            data = r.json()
            if r.status_code < 300 and data.get("ok"):
                return SendResult(ok=True, detail="Delivered via bridge", raw=data)
            return SendResult(ok=False, detail=str(data.get("detail", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def publish(self, text: str, media: list | None = None) -> SendResult:
        try:
            r = httpx.post(
                f"{self.url}/publish",
                json={"platform": self.account.platform, "text": text, "media": media or []},
                headers=self._headers(),
                timeout=30,
            )
            data = r.json()
            if r.status_code < 300 and data.get("ok"):
                return SendResult(ok=True, detail="Published via bridge", raw=data)
            return SendResult(ok=False, detail=str(data.get("detail", r.text))[:300], raw=data)
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])

    def status(self) -> SendResult:
        try:
            r = httpx.get(f"{self.url}/health", headers=self._headers(), timeout=10)
            if r.status_code < 300:
                return SendResult(ok=True, detail="Bridge reachable", raw=r.json())
            return SendResult(ok=False, detail=r.text[:300])
        except Exception as exc:  # noqa: BLE001
            return SendResult(ok=False, detail=str(exc)[:300])


# ---------------------------------------------------------------------------
# Factory
# ---------------------------------------------------------------------------

_OFFICIAL = {
    "instagram": InstagramConnector,
    "facebook": FacebookConnector,
    "whatsapp": WhatsAppConnector,
    "telegram": TelegramConnector,
    "discord": DiscordConnector,
    "slack": SlackConnector,
}


def for_account(account: Account) -> BaseConnector:
    if account.mode == "bridge":
        return BridgeConnector(account)
    cls = _OFFICIAL.get(account.platform, BaseConnector)
    return cls(account)
