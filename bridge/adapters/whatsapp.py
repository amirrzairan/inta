"""WhatsApp bridge adapter — via a local whatsapp-web.js companion.

Why a companion? WhatsApp has no stable public API for user accounts, and
reverse-engineered web clients break constantly. The supported pattern is:

  1. Run the companion next to the bridge (default http://127.0.0.1:3001) —
     a ~30-line whatsapp-web.js service that exposes /send and /health.
  2. Scan the QR code once with your phone (WhatsApp → Linked devices).
  3. Point this adapter at it via sessions.json.

Session recipe (see bridge/README.md for the full companion source):
  sessions.json → { "whatsapp": { "default": { "endpoint": "http://127.0.0.1:3001",
                                               "token": "companion-shared-secret" } } }
"""
from __future__ import annotations

import logging
import re

import httpx

from .base import AdapterResult, BaseAdapter, AdapterError

log = logging.getLogger("nexa.bridge.whatsapp")

_PHONE_RE = re.compile(r"^\+?[1-9]\d{6,14}$")


class WhatsAppAdapter(BaseAdapter):
    platform = "whatsapp"
    rate_per_minute = 25

    def _session(self, name: str = "default") -> dict:
        s = self.session(name)
        if not s.get("endpoint"):
            raise AdapterError(
                f"whatsapp session {name!r} is missing 'endpoint' — run the companion, see bridge/README.md",
                code="session_invalid",
                status=412,
            )
        return s

    def _headers(self, s: dict) -> dict:
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if s.get("token"):
            headers["X-Companion-Token"] = s["token"]
        return headers

    @staticmethod
    def _normalize_phone(to: str) -> str:
        cleaned = re.sub(r"[\s\-().]", "", to)
        if not _PHONE_RE.match(cleaned):
            raise AdapterError(f"invalid phone number {to!r} — use international format, e.g. +491701234567", code="bad_target", status=400)
        return cleaned.lstrip("+")

    def send(self, to: str, text: str, session_name: str = "default") -> AdapterResult:
        s = self._session(session_name)
        phone = self._normalize_phone(to)
        try:
            resp = self._request(
                "POST",
                s["endpoint"].rstrip("/") + "/send",
                json={"to": f"{phone}@c.us", "body": text},
                headers=self._headers(s),
            )
        except httpx.ConnectError:
            return AdapterResult(
                ok=False,
                detail=f"cannot reach the whatsapp-web.js companion at {s['endpoint']} — is it running? (see bridge/README.md)",
                code="companion_unreachable",
                raw={},
            )
        except AdapterError as exc:
            return AdapterResult(ok=False, detail=str(exc), code=exc.code, raw={})
        try:
            data = resp.json()
        except Exception:
            data = {"_status": resp.status_code, "_body": resp.text[:300]}
        if resp.status_code < 300 and (data.get("ok", True) if isinstance(data, dict) else False):
            return AdapterResult(ok=True, detail="delivered", code="ok", raw=data if isinstance(data, dict) else {})
        message = str(data.get("error") or data.get("detail") or data)[:300]
        if resp.status_code in (401, 403):
            return AdapterResult(ok=False, detail=f"companion rejected the request ({message}) — check the companion token", code="companion_auth", raw=data if isinstance(data, dict) else {})
        if resp.status_code == 409:
            return AdapterResult(ok=False, detail="phone not linked — scan the companion QR code again", code="companion_not_linked", raw=data if isinstance(data, dict) else {})
        return AdapterResult(ok=False, detail=message, code="platform_error", raw=data if isinstance(data, dict) else {})

    def publish(self, text: str, media: list[str] | None = None, session_name: str = "default") -> AdapterResult:
        s = self._session(session_name)
        broadcast = s.get("broadcast_list") or []
        if not broadcast:
            return AdapterResult(ok=False, detail="whatsapp publish needs a 'broadcast_list' array in the session config", code="broadcast_missing", raw={})
        results = [self.send(number, text, session_name=session_name) for number in broadcast]
        ok = sum(1 for r in results if r.ok)
        return AdapterResult(
            ok=ok == len(results),
            detail=f"{ok}/{len(results)} delivered",
            code="ok" if ok == len(results) else "partial_delivery",
            raw={"delivered": ok, "total": len(results)},
        )

    def health(self) -> AdapterResult:
        try:
            s = self._session("default" if "default" in self._sessions else next(iter(self._sessions), "default"))
        except AdapterError as exc:
            return AdapterResult(ok=False, detail=str(exc), code=exc.code, raw={})
        try:
            resp = self._request("GET", s["endpoint"].rstrip("/") + "/health", headers=self._headers(s))
        except Exception as exc:
            return AdapterResult(ok=False, detail=f"companion unreachable: {exc}", code="companion_unreachable", raw={})
        if resp.status_code == 200:
            try:
                data = resp.json()
                linked = data.get("linked", data.get("ok", True))
                return AdapterResult(ok=bool(linked), detail="linked" if linked else "not linked — scan QR", raw=data)
            except Exception:
                return AdapterResult(ok=True, detail="companion reachable", raw={})
        return AdapterResult(ok=False, detail=f"companion health HTTP {resp.status_code}", code="companion_error", raw={})
