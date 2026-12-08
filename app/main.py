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
from .api_webhooks import handle_telegram, handle_instagram, handle_whatsapp, handle_bridge, verify_meta_signature


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Bootstrap DB + seed + scheduler
    ensure_schema()
    init_db()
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
        return FileResponse(html_file)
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
    # In real deployment, token matches secret_token from config
    payload = await request.json()
    # Find account by token or handle
    # For demo, we use the first telegram account
    from .db import SessionLocal, Account

    db = SessionLocal()
    account = db.query(Account).filter(Account.platform == "telegram").first()
    db.close()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    return handle_telegram(request, account, payload)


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
    # Find account
    from .db import SessionLocal, Account

    db = SessionLocal()
    account = db.query(Account).filter(Account.platform == platform).first()
    db.close()
    if not account:
        return {"ok": True}
    if platform == "instagram":
        return handle_instagram(request, account, data)
    elif platform == "whatsapp":
        return handle_whatsapp(request, account, data)
    return {"ok": True}


@app.post("/api/webhooks/bridge/{token}")
async def webhook_bridge(token: str, request: Request):
    payload = await request.json()
    from .db import SessionLocal, Account

    db = SessionLocal()
    account = db.query(Account).filter(Account.mode == "bridge", Account.bridge_token == token).first()
    db.close()
    if not account:
        raise HTTPException(status_code=403, detail="Invalid bridge token")
    return handle_bridge(request, account, payload)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=HOST, port=PORT)
