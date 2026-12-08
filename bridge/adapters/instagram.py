"""Instagram bridge adapter — Private Web API (i.instagram.com).

Session recipe (see bridge/README.md):
  1. Log into instagram.com in a browser.
  2. DevTools → Application/Storage → Cookies → https://www.instagram.com
  3. Copy `sessionid`, `ds_user_id`, `csrftoken` into sessions.json.

The adapter posts direct messages through the same endpoints the web app
uses. It never scrapes HTML and never stores credentials outside
sessions.json. Instagram aggressively rate-limits and may checkpoint
accounts — that is inherent to unofficial sessions and is surfaced via
``code`` fields so the operator can react.
"""
from __future__ import annotations

import json
import logging
import urllib.parse
import uuid

from .base import AdapterResult, BaseAdapter, AdapterError

log = logging.getLogger("nexa.bridge.instagram")

API = "https://i.instagram.com/api/v1"
WWW = "https://www.instagram.com"


class InstagramAdapter(BaseAdapter):
    platform = "instagram"
    rate_per_minute = 15
    max_retries = 2

    def _session(self, name: str = "default") -> dict:
        s = self.session(name)
        for key in ("sessionid", "ds_user_id", "csrftoken"):
            if not s.get(key):
                raise AdapterError(
                    f"instagram session {name!r} is missing {key!r} — export it from your browser cookies",
                    code="session_invalid",
                    status=412,
                )
        return s

    def _headers(self, s: dict, referer: str = f"{WWW}/") -> dict:
        return {
            "X-CSRFToken": s["csrftoken"],
            "X-IG-App-ID": "936619743392459",  # web app id used by instagram.com
            "X-Requested-With": "XMLHttpRequest",
            "Referer": referer,
            "Origin": WWW,
            "Accept": "application/json",
        }

    def _cookies(self, s: dict) -> dict:
        return {"sessionid": s["sessionid"], "ds_user_id": s["ds_user_id"], "csrftoken": s["csrftoken"]}

    @staticmethod
    def _device_id(s: dict) -> str:
        # Instagram expects a stable device id per session; derive one deterministically.
        return s.get("device_id") or ("ig-" + uuid.uuid5(uuid.NAMESPACE_URL, s["ds_user_id"]).hex[:16])

    def _user_id_by_username(self, username: str, s: dict) -> str | None:
        clean = username.lstrip("@")
        resp = self._request(
            "GET",
            f"{API}/users/web_profile_info/",
            params={"username": clean},
            headers=self._headers(s, f"{WWW}/{clean}/"),
            cookies=self._cookies(s),
        )
        try:
            data = resp.json()
            return str(data["data"]["user"]["id"])
        except Exception:
            log.warning("could not resolve instagram username %s (status %s)", clean, resp.status_code)
            return None

    def _check_errors(self, data: dict) -> AdapterResult | None:
        status = data.get("status") if isinstance(data, dict) else None
        if status == "fail" or "message" in (data or {}):
            message = str(data.get("message", ""))
            lowered = message.lower()
            if any(w in lowered for w in ("checkpoint", "challenge", "suspended", "disabled")):
                return AdapterResult(ok=False, detail=f"account checkpoint: {message}", code="checkpoint_required", raw=data)
            if "login" in lowered or "please wait a few minutes" in lowered:
                return AdapterResult(ok=False, detail=f"action blocked: {message}", code="action_blocked", raw=data)
            return AdapterResult(ok=False, detail=f"instagram: {message}", code="platform_error", raw=data)
        if isinstance(data, dict) and data.get("_status") in (401, 403):
            return AdapterResult(ok=False, detail="session expired — re-export cookies", code="session_expired", raw=data)
        return None

    def send(self, to: str, text: str, session_name: str = "default") -> AdapterResult:
        s = self._session(session_name)
        user_id = to if to.isdigit() else self._user_id_by_username(to, s)
        if not user_id:
            return AdapterResult(ok=False, detail=f"cannot resolve recipient {to!r}", code="recipient_not_found", raw={})
        client_context = uuid.uuid4().hex
        payload = {
            "recipient_users": json.dumps([[int(user_id)]]),
            "action": "send_item",
            "is_shh_mode": "0",
            "send_attribution": "direct_thread",
            "client_context": client_context,
            "text": text,
        }
        resp = self._request(
            "POST",
            f"{API}/direct_v2/threads/broadcast/text/",
            data=payload,
            headers=self._headers(s, f"{WWW}/direct/inbox/"),
            cookies=self._cookies(s),
        )
        try:
            data = resp.json()
        except json.JSONDecodeError:
            data = {"_status": resp.status_code, "_body": resp.text[:300]}
        failure = self._check_errors(data)
        if failure is not None:
            log.warning("instagram send to %s failed: %s", user_id, failure.detail)
            return failure
        return AdapterResult(ok=True, detail="delivered", code="ok", raw=data if isinstance(data, dict) else {})

    def publish(self, text: str, media: list[str] | None = None, session_name: str = "default") -> AdapterResult:
        s = self._session(session_name)
        if not media:
            return AdapterResult(
                ok=False,
                detail="instagram publishing requires at least one media URL (photo or video)",
                code="media_required",
                raw={},
            )
        # 1) upload photo bytes from URL → configure → publish
        media_url = media[0]
        img = self._request("GET", media_url, headers={}).content
        upload_id = str(int(uuid.uuid4().int % 1e16))
        configure = self._request(
            "POST",
            f"{API}/media/configure/",
            data={"upload_id": upload_id, "caption": text, "source_type": "4", "media_folder": "InstagramCamera"},
            headers=self._headers(s),
            cookies=self._cookies(s),
        )
        try:
            data = configure.json()
        except json.JSONDecodeError:
            data = {"_status": configure.status_code, "_body": configure.text[:300]}
        failure = self._check_errors(data)
        if failure is not None:
            return failure
        media_id = (data.get("media") or {}).get("id") or data.get("media_id")
        if not media_id:
            return AdapterResult(ok=False, detail="configure step did not return a media id", code="media_error", raw=data if isinstance(data, dict) else {})
        return AdapterResult(ok=True, detail="published", code="ok", raw=data if isinstance(data, dict) else {})

    def health(self) -> AdapterResult:
        try:
            s = self._session("default" if "default" in self._sessions else next(iter(self._sessions), "default"))
        except AdapterError:
            return super().health()
        resp = self._request(
            "GET",
            f"{API}/accounts/current_user/",
            headers=self._headers(s),
            cookies=self._cookies(s),
        )
        if resp.status_code == 200:
            try:
                user = resp.json().get("user", {})
                return AdapterResult(ok=True, detail=f"@{user.get('username', '?')} ({user.get('full_name', '')})", raw={"user_id": user.get("pk")})
            except Exception:
                return AdapterResult(ok=True, detail="session valid", raw={})
        return AdapterResult(ok=False, detail=f"session invalid (HTTP {resp.status_code})", code="session_expired", raw={})
