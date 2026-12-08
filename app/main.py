"""Main application: FastAPI, CORS, static/media mounts, SPA fallback, lifespan."""
from __future__ import annotations

import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles

from .config import BASE_DIR, WEB_DIR, DATA_DIR, HOST, PORT
from .db import ensure_schema
from .seed import init_db
from .services.publisher import start_scheduler, stop_scheduler

from .api_auth import router as auth_router
from .api_users import router as users_router
from .api_accounts import router as accounts_router
from .api_inbox import router as inbox_router
from .api_content import router as content_router
from fastapi.concurrency import run_in_threadpool
from .api_webhooks import handle_telegram, handle_instagram, handle_whatsapp, handle_bridge, verify_meta_signature


def _sync_owner_from_env() -> None:
    """One-time owner bootstrap driven by .env (NEXA_OWNER_RESET_ON_BOOT=1).

    Never throws: a bootstrap hook must not take the whole app down.
    """
    try:
        _sync_owner_from_env_inner()
    except Exception:
        import logging

        logging.getLogger("nexa").exception("Owner bootstrap failed — continuing boot without it")


def _sync_owner_from_env_inner() -> None:

    """Inner implementation (callers use _sync_owner_from_env, which never throws)."""
    if os.environ.get("NEXA_OWNER_RESET_ON_BOOT") != "1":
        return
    import logging

    email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    password = os.environ.get("ADMIN_PASSWORD", "")
    if not email or not password:
        logging.getLogger("nexa").warning("NEXA_OWNER_RESET_ON_BOOT=1 but ADMIN_EMAIL/ADMIN_PASSWORD missing — skipping owner reset")
        return

    from .db import SessionLocal, User
    from .seed import hash_password, log_activity

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        pw_hash = hash_password(password)
        if user:
            user.password_hash = pw_hash
            user.role = "owner"
            user.is_active = True
            user.invite_token = None
            user.invite_expires = None
            action = "updated"
        else:
            user = User(
                email=email,
                name=os.environ.get("ADMIN_NAME", "Owner"),
                password_hash=pw_hash,
                role="owner",
                is_active=True,
                avatar_color="#6366f1",
            )
            db.add(user)
            action = "created"
        db.commit()
        log_activity(db, email, "auth.owner_reset", f"Owner account {action} via NEXA_OWNER_RESET_ON_BOOT", "warning")
        logging.getLogger("nexa").warning(
            "Owner account %s via env bootstrap. REMOVE NEXA_OWNER_RESET_ON_BOOT and ADMIN_PASSWORD from .env now, then restart.",
            action,
        )
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Bootstrap DB + seed + scheduler
    ensure_schema()
    init_db()
    _sync_owner_from_env()
    scheduler = start_scheduler()
    app.state.scheduler = scheduler
    app.state.meta_secret = os.environ.get("META_WEBHOOK_SECRET", "nexa_demo_secret")
    yield
    # Shutdown
    stop_scheduler()


app = FastAPI(title="Nexa Social Suite API", version="1.1.0", lifespan=lifespan)

# CORS: allow preview host and local dev
origins = [
    "http://localhost",
    "http://127.0.0.1",
    "https://localhost",
    "https://127.0.0.1",
]
# Arena preview host pattern will be matched by the proxy; allow all for dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static assets and SPA fallback
WEB_ASSETS = WEB_DIR / "assets"
if WEB_ASSETS.exists():
    app.mount("/assets", StaticFiles(directory=str(WEB_ASSETS)), name="assets")

DATA_MEDIA = DATA_DIR / "media"
DATA_MEDIA.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(DATA_MEDIA)), name="media")


@app.get("/healthz")
async def root_health():
    from .db import utcnow

    return {"status": "ok", "timestamp": utcnow().isoformat()}


@app.get("/")
async def spa_fallback(request: Request):
    html_file = WEB_DIR / "index.html"
    if html_file.exists():
        # HTML must always be revalidated so browsers pick up new asset ?v= URLs
        return FileResponse(html_file, headers={"Cache-Control": "no-cache"})
    return HTMLResponse(
        "<html><body><h1>Nexa Social Suite</h1><p>API server running. SPA assets missing.</p></body></html>"
    )


# Include routers
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(accounts_router)
app.include_router(inbox_router)
app.include_router(content_router)


# Webhook endpoints
@app.post("/api/webhooks/telegram/{token}")
async def webhook_telegram(token: str, request: Request):
    # Verify Telegram's secret token (X-Telegram-Bot-Api-Secret-Token header).
    import os

    expected = os.environ.get("TELEGRAM_WEBHOOK_SECRET", "")
    if expected:
        provided = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "") or token
        import hmac as _hmac

        if not _hmac.compare_digest(provided, expected):
            raise HTTPException(status_code=403, detail="Invalid secret token")
    payload = await request.json()
    from .db import SessionLocal, Account

    db = SessionLocal()
    account = db.query(Account).filter(Account.platform == "telegram").first()
    db.close()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    return await run_in_threadpool(handle_telegram, request, account, payload)


@app.get("/api/webhooks/meta")
async def webhook_meta_verify(request: Request):
    """Meta webhook verification handshake (hub.challenge)."""
    import os

    params = request.query_params
    verify_token = os.environ.get("META_VERIFY_TOKEN", "nexa_verify_token")
    if params.get("hub.mode") == "subscribe" and params.get("hub.verify_token") == verify_token:
        from fastapi.responses import PlainTextResponse

        return PlainTextResponse(params.get("hub.challenge", ""))
    raise HTTPException(status_code=403, detail="Verification failed")


@app.post("/api/webhooks/meta")
async def webhook_meta(request: Request):
    signature = request.headers.get("X-Hub-Signature-256", "")
    payload = await request.body()
    if not verify_meta_signature(request, payload, signature):
        raise HTTPException(status_code=403, detail="Invalid signature")
    data = await request.json()
    object_type = data.get("object", "")
    entry = data.get("entry", [{}])[0]
    platform = entry.get("field", "")
    # Fallback: instagram/whatsapp events differ; route by object type too.
    if not platform:
        platform = "instagram" if object_type == "instagram" else ("whatsapp" if object_type == "whatsapp_business_account" else "")
    from .db import SessionLocal, Account

    db = SessionLocal()
    account = db.query(Account).filter(Account.platform == platform).first()
    db.close()
    if not account:
        return {"ok": True}
    if platform == "instagram":
        return await run_in_threadpool(handle_instagram, request, account, data)
    elif platform == "whatsapp":
        return await run_in_threadpool(handle_whatsapp, request, account, data)
    return {"ok": True}


@app.post("/api/webhooks/bridge/{token}")
async def webhook_bridge(token: str, request: Request):
    payload = await request.json()
    from .db import SessionLocal, Account
    from .config import decrypt

    db = SessionLocal()
    try:
        # bridge_token is stored Fernet-encrypted; compare after decrypt.
        account = next(
            (a for a in db.query(Account).filter(Account.mode == "bridge").all()
             if (decrypt(a.bridge_token) or "") == token and token),
            None,
        )
    finally:
        db.close()
    if not account:
        raise HTTPException(status_code=403, detail="Invalid bridge token")
    return await run_in_threadpool(handle_bridge, request, account, payload)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=HOST, port=PORT)
