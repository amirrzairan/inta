"""Base adapter: session management, rate limiting, retries, logging.

Every adapter works the same way:

1. It loads its session from ``sessions.json`` (path overridable with the
   ``NEXA_BRIDGE_SESSIONS`` env var). Sessions are *user-owned credentials*,
   exported from a logged-in browser / client — never committed to git.
2. ``send()`` / ``publish()`` apply a per-platform token bucket, retry
   transient network failures with backoff, and return a uniform
   :class:`AdapterResult`.
3. Platform errors (expired session, checkpoint, ban) are surfaced with a
   stable ``code`` so callers can react programmatically.
"""
from __future__ import annotations

import json
import logging
import os
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import httpx

log = logging.getLogger("nexa.bridge")

SESSIONS_PATH = Path(os.environ.get("NEXA_BRIDGE_SESSIONS", Path(__file__).resolve().parent.parent / "sessions.json"))


class AdapterError(Exception):
    """Fatal, user-actionable error (bad session, unknown platform)."""

    def __init__(self, message: str, code: str = "adapter_error", status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


@dataclass
class AdapterResult:
    ok: bool
    detail: str = ""
    code: str = "ok"
    raw: dict[str, Any] = field(default_factory=dict)


class TokenBucket:
    """Simple per-thread token bucket to avoid hammering platform APIs."""

    def __init__(self, rate_per_minute: float, burst: int | None = None):
        self.rate = rate_per_minute / 60.0
        self.capacity = burst if burst is not None else max(1, int(rate_per_minute / 6))
        self.tokens = float(self.capacity)
        self.updated = time.monotonic()
        self.lock = threading.Lock()

    def acquire(self, timeout: float = 5.0) -> bool:
        deadline = time.monotonic() + timeout
        while True:
            with self.lock:
                now = time.monotonic()
                self.tokens = min(self.capacity, self.tokens + (now - self.updated) * self.rate)
                self.updated = now
                if self.tokens >= 1.0:
                    self.tokens -= 1.0
                    return True
                wait = (1.0 - self.tokens) / self.rate if self.rate > 0 else 0.5
            if time.monotonic() + wait > deadline:
                return False
            time.sleep(min(wait, 0.5))


class BaseAdapter:
    platform = "base"
    rate_per_minute = 20
    max_retries = 3
    timeout = 20.0

    def __init__(self) -> None:
        self._sessions = self._load_sessions()
        self._bucket = TokenBucket(self.rate_per_minute)
        self._client = httpx.Client(
            timeout=self.timeout,
            follow_redirects=True,
            headers=self.default_headers(),
        )

    # ---------------- sessions ----------------

    def _load_sessions(self) -> dict[str, Any]:
        if not SESSIONS_PATH.exists():
            return {}
        try:
            data = json.loads(SESSIONS_PATH.read_text(encoding="utf-8"))
            return data.get(self.platform, {}) if isinstance(data, dict) else {}
        except json.JSONDecodeError as exc:
            raise AdapterError(f"sessions.json is not valid JSON: {exc}", code="bad_sessions_file") from exc

    def session(self, key: str = "default") -> dict[str, Any]:
        entry = self._sessions.get(key)
        if not entry:
            raise AdapterError(
                f"no {self.platform} session named {key!r} in sessions.json — see bridge/README.md",
                code="session_missing",
                status=412,
            )
        return entry

    # ---------------- http plumbing ----------------

    def default_headers(self) -> dict[str, str]:
        return {
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        }

    def _request(self, method: str, url: str, **kwargs) -> httpx.Response:
        last_exc: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            if not self._bucket.acquire():
                raise AdapterError(f"rate limit bucket exhausted for {self.platform}", code="rate_limited", status=429)
            try:
                return self._client.request(method, url, **kwargs)
            except httpx.TransportError as exc:
                last_exc = exc
                sleep_s = min(2 ** attempt, 8)
                log.warning("bridge %s attempt %s failed: %s — retrying in %ss", self.platform, attempt, exc, sleep_s)
                time.sleep(sleep_s)
        raise AdapterError(f"network error talking to {self.platform}: {last_exc}", code="network_error", status=502)

    def post_json(self, url: str, payload: dict, headers: dict | None = None) -> dict:
        resp = self._request("POST", url, json=payload, headers=headers or {})
        try:
            return resp.json()
        except json.JSONDecodeError:
            return {"_status": resp.status_code, "_body": resp.text[:500]}

    # ---------------- contract ----------------

    def send(self, to: str, text: str) -> AdapterResult:  # pragma: no cover - overridden
        raise NotImplementedError

    def publish(self, text: str, media: list[str] | None = None) -> AdapterResult:
        return AdapterResult(ok=False, detail=f"publish not implemented for {self.platform}", code="not_supported", raw={})

    def health(self) -> AdapterResult:
        sessions = list(self._sessions.keys())
        if not sessions:
            return AdapterResult(ok=False, detail="no sessions configured", code="session_missing", raw={})
        return AdapterResult(ok=True, detail=f"sessions: {', '.join(sessions)}", raw={"sessions": sessions})

    def close(self) -> None:
        try:
            self._client.close()
        except Exception:
            pass
