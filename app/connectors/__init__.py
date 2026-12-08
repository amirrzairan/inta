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

GRAPH_BASE = "https://graph.facebook.com/v20.0"
TELEGRAM_BASE = "https://api.telegram.org/bot"


@dataclass
class SendResult:
    ok: bool
    detail: str = ""
    raw: dict = field(default_factory=dict)


class BaseConnector:
    platform = "base"

    def __init__(self, account: Account):
        self.account = account
        self.token = decrypt(account.access_token) or ""
        self.meta = account.meta or {}

    def send(self, external_id: str, text: str) -> SendResult:  # pragma: no cover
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

    def send(self, external_id: str, text: str) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing access token")
        page_id = self.meta.get("page_id") or self.account.external_id
        try:
            r = httpx.post(
                f"{GRAPH_BASE}/{page_id}/messages",
                json={"recipient": {"id": external_id}, "message": {"text": text}},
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
# WhatsApp (Cloud API)
# ---------------------------------------------------------------------------


class WhatsAppConnector(BaseConnector):
    platform = "whatsapp"

    def send(self, external_id: str, text: str) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing access token")
        phone_id = self.meta.get("phone_number_id") or self.account.external_id
        try:
            r = httpx.post(
                f"{GRAPH_BASE}/{phone_id}/messages",
                json={
                    "messaging_product": "whatsapp",
                    "to": external_id,
                    "type": "text",
                    "text": {"body": text[:4096]},
                },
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

    def send(self, external_id: str, text: str) -> SendResult:
        if not self.token:
            return SendResult(ok=False, detail="Missing bot token")
        try:
            r = httpx.post(
                f"{TELEGRAM_BASE}{self.token}/sendMessage",
                json={"chat_id": external_id, "text": text[:4096]},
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

    def send(self, external_id: str, text: str) -> SendResult:
        try:
            r = httpx.post(
                f"{self.url}/send",
                json={"platform": self.account.platform, "to": external_id, "text": text},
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
    "whatsapp": WhatsAppConnector,
    "telegram": TelegramConnector,
}


def for_account(account: Account) -> BaseConnector:
    if account.mode == "bridge":
        return BridgeConnector(account)
    cls = _OFFICIAL.get(account.platform, BaseConnector)
    return cls(account)
