#!/usr/bin/env python3
"""Nexa Bridge — optional local adapter service.

Listens on 127.0.0.1:9099 ONLY (never expose it). The Nexa app talks to it
over loopback with a shared ``X-Bridge-Token``. It routes /send and /publish
calls to the platform adapter selected by the ``platform`` field.
"""
from __future__ import annotations

import hmac
import logging
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from adapters import for_platform, supported_platforms
from adapters.base import AdapterError, SESSIONS_PATH

logging.basicConfig(
    level=os.environ.get("NEXA_BRIDGE_LOG", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
log = logging.getLogger("nexa.bridge")

BRIDGE_TOKEN = os.environ.get("NEXA_BRIDGE_TOKEN", "change-me-bridge-token")
HOST = os.environ.get("NEXA_BRIDGE_HOST", "127.0.0.1")
PORT = int(os.environ.get("NEXA_BRIDGE_PORT", "9099"))

app = FastAPI(title="Nexa Bridge", version="1.1.0", docs_url=None, redoc_url=None, openapi_url=None)


def _check_token(request: Request) -> None:
    token = request.headers.get("X-Bridge-Token", "")
    if not hmac.compare_digest(token, BRIDGE_TOKEN):
        raise HTTPException(status_code=401, detail="invalid bridge token")


@app.exception_handler(AdapterError)
async def adapter_error_handler(_: Request, exc: AdapterError):
    return JSONResponse({"ok": False, "detail": str(exc), "code": exc.code}, status_code=exc.status)


@app.get("/health")
def health(request: Request):
    _check_token(request)
    from adapters.base import BaseAdapter

    try:
        sessions_doc = SESSIONS_PATH.read_text(encoding="utf-8") if SESSIONS_PATH.exists() else "{}"
        import json

        doc = json.loads(sessions_doc)
        summary = {p: sorted((doc.get(p) or {}).keys()) for p in supported_platforms()}
    except Exception as exc:
        summary = {"error": str(exc)}
    return {"ok": True, "platforms": summary}


@app.get("/sessions")
def sessions(request: Request):
    _check_token(request)
    import json

    if not SESSIONS_PATH.exists():
        return {"ok": True, "sessions": {}}
    doc = json.loads(SESSIONS_PATH.read_text(encoding="utf-8"))
    # Never return secrets — names only.
    redacted = {p: sorted((doc.get(p) or {}).keys()) for p in supported_platforms()}
    return {"ok": True, "sessions": redacted}


@app.post("/send")
async def send(request: Request):
    _check_token(request)
    payload = await request.json()
    platform = (payload.get("platform") or "").lower()
    to = str(payload.get("to") or "").strip()
    text = str(payload.get("text") or "").strip()
    session_name = str(payload.get("session") or "default")
    if not platform or not to or not text:
        raise HTTPException(status_code=400, detail="platform, to and text are required")
    adapter = for_platform(platform)
    result = adapter.send(to, text, session_name=session_name)
    adapter.close()
    log.info("send platform=%s ok=%s code=%s", platform, result.ok, result.code)
    return {"ok": result.ok, "detail": result.detail, "code": result.code, "raw": result.raw}


@app.post("/publish")
async def publish(request: Request):
    _check_token(request)
    payload = await request.json()
    platform = (payload.get("platform") or "").lower()
    text = str(payload.get("text") or "").strip()
    media = payload.get("media") or []
    session_name = str(payload.get("session") or "default")
    if not platform or not text:
        raise HTTPException(status_code=400, detail="platform and text are required")
    adapter = for_platform(platform)
    result = adapter.publish(text, media, session_name=session_name)
    adapter.close()
    log.info("publish platform=%s ok=%s code=%s", platform, result.ok, result.code)
    return {"ok": result.ok, "detail": result.detail, "code": result.code, "raw": result.raw}


@app.get("/adapters/{platform}/health")
def adapter_health(platform: str, request: Request):
    _check_token(request)
    adapter = for_platform(platform)
    result = adapter.health()
    adapter.close()
    return {"ok": result.ok, "detail": result.detail, "code": result.code, "raw": result.raw}


if __name__ == "__main__":
    import uvicorn

    log.info("nexa-bridge listening on %s:%s (loopback only)", HOST, PORT)
    uvicorn.run(app, host=HOST, port=PORT, log_level="warning")
