"""Main application: FastAPI, CORS, static/media mounts, SPA fallback, lifespan."""
from __future__ import annotations

import html as html_lib
import json
import os
import re
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from .config import BASE_DIR, WEB_DIR, DATA_DIR, HOST, PORT
from .db import ensure_schema
from .seed import init_db
from .services.publisher import start_scheduler, stop_scheduler

from .api_auth import router as auth_router
from .api_users import router as users_router
from .api_accounts import router as accounts_router
from .api_inbox import router as inbox_router
from .api_content import router as content_router
from .api_v2 import router as v2_router
from .api_public import router as public_router
from .api_site import router as site_router
from fastapi.concurrency import run_in_threadpool
from .api_webhooks import handle_telegram, handle_instagram, handle_whatsapp, handle_facebook, handle_slack, handle_bridge, verify_meta_signature, verify_slack_signature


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
    app.state.meta_secret = os.environ.get("META_WEBHOOK_SECRET", "")
    if not app.state.meta_secret:
        print("[webhooks] META_WEBHOOK_SECRET not set — Meta inbound webhooks are disabled until it is configured.")
    yield
    # Shutdown
    stop_scheduler()


app = FastAPI(title="ARST API", version="2.4.0", lifespan=lifespan)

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


@app.middleware("http")
async def cache_control_middleware(request: Request, call_next):
    response = await call_next(request)
    # Never let browsers heuristically cache app HTML/CSS/JS — stale
    # front-ends after an update are the #1 production complaint.
    # Uploaded media may be cached briefly; everything else must revalidate.
    if "cache-control" not in response.headers:
        if request.url.path.startswith("/media"):
            response.headers["Cache-Control"] = "public, max-age=3600"
        else:
            response.headers["Cache-Control"] = "no-cache"
    return response

# Mount static assets and public website assets
WEB_ASSETS = WEB_DIR / "assets"
if WEB_ASSETS.exists():
    app.mount("/assets", StaticFiles(directory=str(WEB_ASSETS)), name="assets")

WEB_SITE = WEB_DIR / "site"
if WEB_SITE.exists():
    app.mount("/site", StaticFiles(directory=str(WEB_SITE)), name="site-assets")


@app.exception_handler(StarletteHTTPException)
async def branded_http_error(request: Request, exc: StarletteHTTPException):
    """Serve a branded 404 for browser navigations while keeping API errors JSON."""
    accepts_html = "text/html" in request.headers.get("accept", "")
    if exc.status_code == 404 and accepts_html and not request.url.path.startswith("/api/"):
        page = WEB_SITE / "404.html"
        if page.exists():
            return FileResponse(page, status_code=404, headers={"Cache-Control": "no-cache"})
    return JSONResponse(
        {"detail": exc.detail},
        status_code=exc.status_code,
        headers=getattr(exc, "headers", None),
    )


DATA_MEDIA = DATA_DIR / "media"
DATA_MEDIA.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(DATA_MEDIA)), name="media")


WEB_V2 = WEB_DIR / "v2"
if WEB_V2.exists():
    app.mount("/v2", StaticFiles(directory=str(WEB_V2), html=True), name="ui2")


@app.get("/healthz")
async def root_health():
    from .db import utcnow

    return {"status": "ok", "timestamp": utcnow().isoformat()}


def _render_managed_site_page(filename: str, source: str) -> str:
    """Inject published CMS values for crawlable HTML; JS handles live preview/order."""
    slug = {"index.html": "home", "blog.html": "blog", "contact.html": "contact", "privacy.html": "privacy"}.get(filename)
    if not slug:
        return source
    try:
        from .db import SessionLocal, WebsitePage

        db = SessionLocal()
        try:
            row = db.query(WebsitePage).filter(WebsitePage.slug == slug).first()
            content = row.published_content if row and row.published_content else None
        finally:
            db.close()
        if not content:
            return source

        for key, value in content.items():
            if key.startswith("_") or key in {"seo_title", "seo_description", "accent"} or not isinstance(value, str):
                continue
            escaped = html_lib.escape(value)
            field_pattern = re.compile(
                rf'(<(?P<tag>[a-z0-9]+)[^>]*\sdata-site-field="{re.escape(key)}"[^>]*>)(.*?)(</(?P=tag)>)',
                re.IGNORECASE | re.DOTALL,
            )
            source = field_pattern.sub(lambda match: match.group(1) + escaped + match.group(4), source, count=1)

            safe_url = html_lib.escape(value, quote=True)
            href_pattern = re.compile(
                rf'(<a[^>]*\sdata-site-href="{re.escape(key)}"[^>]*\shref=")([^"]*)(")',
                re.IGNORECASE,
            )
            # Most templates put href before data-site-href; cover both orders.
            source = href_pattern.sub(lambda match: match.group(1) + safe_url + match.group(3), source, count=1)
            reverse_href = re.compile(
                rf'(<a[^>]*\shref=")([^"]*)("[^>]*\sdata-site-href="{re.escape(key)}")',
                re.IGNORECASE,
            )
            source = reverse_href.sub(lambda match: match.group(1) + safe_url + match.group(3), source, count=1)

        title = html_lib.escape(str(content.get("seo_title", "")))
        if title:
            source = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", source, count=1, flags=re.DOTALL | re.IGNORECASE)
            source = re.sub(
                r'(<meta\s+property="og:title"\s+content=")[^"]*(")',
                lambda match: match.group(1) + html_lib.escape(str(content.get("seo_title", "")), quote=True) + match.group(2),
                source,
                count=1,
                flags=re.IGNORECASE,
            )
        description = html_lib.escape(str(content.get("seo_description", "")), quote=True)
        if description:
            source = re.sub(
                r'(<meta\s+name="description"\s+content=")[^"]*(")',
                lambda match: match.group(1) + description + match.group(2),
                source,
                count=1,
                flags=re.IGNORECASE,
            )
            source = re.sub(
                r'(<meta\s+property="og:description"\s+content=")[^"]*(")',
                lambda match: match.group(1) + description + match.group(2),
                source,
                count=1,
                flags=re.IGNORECASE,
            )
        hidden = content.get("_hidden_sections", [])
        if isinstance(hidden, list):
            for section_id in hidden:
                source = re.sub(
                    rf'(<section[^>]*\sdata-site-section="{re.escape(str(section_id))}")',
                    r"\1 hidden",
                    source,
                    count=1,
                    flags=re.IGNORECASE,
                )
        accent = str(content.get("accent", ""))
        if re.fullmatch(r"#[0-9a-fA-F]{6}", accent):
            source = source.replace("</head>", f"<style>:root{{--violet:{accent};--violet-2:{accent}}}</style></head>", 1)
        return source
    except Exception:
        # The repository HTML is always a complete fallback.
        return source


def _site_page(filename: str) -> FileResponse | HTMLResponse:
    page = WEB_SITE / filename
    if page.exists():
        if page.suffix == ".html":
            source = page.read_text(encoding="utf-8")
            return HTMLResponse(_render_managed_site_page(filename, source), headers={"Cache-Control": "no-cache"})
        return FileResponse(page, headers={"Cache-Control": "no-cache"})
    return HTMLResponse(
        "<html><body><h1>ARST</h1><p>Public website assets are missing.</p></body></html>",
        status_code=503,
    )


@app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
async def landing_page():
    return _site_page("index.html")


@app.api_route("/blog", methods=["GET", "HEAD"], include_in_schema=False)
@app.api_route("/blog/", methods=["GET", "HEAD"], include_in_schema=False)
async def blog_page():
    return _site_page("blog.html")


@app.api_route("/contact", methods=["GET", "HEAD"], include_in_schema=False)
@app.api_route("/contact/", methods=["GET", "HEAD"], include_in_schema=False)
async def contact_page():
    return _site_page("contact.html")


@app.api_route("/privacy", methods=["GET", "HEAD"], include_in_schema=False)
@app.api_route("/privacy/", methods=["GET", "HEAD"], include_in_schema=False)
async def privacy_page():
    return _site_page("privacy.html")


@app.api_route("/robots.txt", methods=["GET", "HEAD"], include_in_schema=False)
async def robots_file():
    return _site_page("robots.txt")


@app.api_route("/sitemap.xml", methods=["GET", "HEAD"], include_in_schema=False)
async def sitemap_file():
    return _site_page("sitemap.xml")


@app.api_route("/manifest.webmanifest", methods=["GET", "HEAD"], include_in_schema=False)
async def manifest_file():
    return _site_page("manifest.webmanifest")


@app.get("/dashboard", include_in_schema=False)
async def dashboard_redirect():
    return RedirectResponse(url="/v2/", status_code=302)


@app.get("/login", include_in_schema=False)
async def login_redirect():
    return RedirectResponse(url="/classic", status_code=302)


@app.api_route("/classic", methods=["GET", "HEAD"], include_in_schema=False)
async def classic_panel():
    # Legacy panel kept at /classic (hash-routed SPA, same codebase as before).
    html_file = WEB_DIR / "index.html"
    if html_file.exists():
        return FileResponse(html_file, headers={"Cache-Control": "no-cache"})
    return HTMLResponse(
        "<html><body><h1>ARST</h1><p>API server running. SPA assets missing.</p></body></html>"
    )


# Include routers
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(accounts_router)
app.include_router(inbox_router)
app.include_router(content_router)
app.include_router(v2_router)
app.include_router(public_router)
app.include_router(site_router)


# Webhook endpoints
@app.post("/api/webhooks/telegram/{account_id}")
async def webhook_telegram(account_id: int, request: Request):
    """Route each Telegram update to its own bot and verify Telegram's secret header."""
    import hmac as _hmac

    from .db import Account, SessionLocal

    db = SessionLocal()
    try:
        account = db.get(Account, account_id)
        if not account or account.platform != "telegram":
            raise HTTPException(status_code=404, detail="Telegram account not found")
        expected = str((account.meta or {}).get("webhook_secret") or "")
        if not expected:
            raise HTTPException(status_code=503, detail="Telegram webhook secret is not configured")
        provided = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
        if not provided or not _hmac.compare_digest(provided, expected):
            raise HTTPException(status_code=403, detail="Invalid Telegram webhook signature")
        content_length = request.headers.get("content-length", "")
        if content_length.isdigit() and int(content_length) > 1_000_000:
            raise HTTPException(status_code=413, detail="Telegram update is too large")
        chunks = []
        body_size = 0
        async for chunk in request.stream():
            body_size += len(chunk)
            if body_size > 1_000_000:
                raise HTTPException(status_code=413, detail="Telegram update is too large")
            chunks.append(chunk)
        try:
            payload = json.loads(b"".join(chunks))
        except (json.JSONDecodeError, UnicodeDecodeError) as exc:
            raise HTTPException(status_code=400, detail="Invalid Telegram update JSON") from exc
        if not isinstance(payload, dict):
            raise HTTPException(status_code=400, detail="Invalid Telegram update payload")
        db.expunge(account)
    finally:
        db.close()
    return await run_in_threadpool(handle_telegram, request, account, payload)


@app.get("/api/webhooks/meta")
async def webhook_meta_verify(request: Request):
    """Meta webhook verification handshake (hub.challenge)."""
    import os

    params = request.query_params
    verify_token = os.environ.get("META_VERIFY_TOKEN", "")
    if not verify_token:
        raise HTTPException(status_code=503, detail="META_VERIFY_TOKEN is not configured on the server")
    if params.get("hub.mode") == "subscribe" and params.get("hub.verify_token") == verify_token:
        from fastapi.responses import PlainTextResponse

        return PlainTextResponse(params.get("hub.challenge", ""))
    raise HTTPException(status_code=403, detail="Verification failed")


@app.post("/api/webhooks/meta")
async def webhook_meta(request: Request):
    if not getattr(request.app.state, "meta_secret", ""):
        raise HTTPException(status_code=503, detail="META_WEBHOOK_SECRET is not configured")
    signature = request.headers.get("X-Hub-Signature-256", "")
    payload = await request.body()
    if not verify_meta_signature(request, payload, signature):
        raise HTTPException(status_code=403, detail="Invalid signature")
    data = await request.json()
    object_type = data.get("object", "")
    entry = data.get("entry", [{}])[0]
    platform = entry.get("field", "")
    # Fallback: instagram/whatsapp/facebook events differ; route by object type too.
    if not platform:
        platform = {"instagram": "instagram", "whatsapp_business_account": "whatsapp", "page": "facebook"}.get(object_type, "")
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
    elif platform == "facebook":
        return await run_in_threadpool(handle_facebook, request, account, data)
    return {"ok": True}


@app.post("/api/webhooks/slack")
async def webhook_slack(request: Request):
    """Slack Events API: URL verification, events and interactions with mandatory HMAC verification.

    Also accepts Interactivity payloads (button clicks) when the app registers this URL
    as its Interactivity Request URL — Slack posts them form-encoded as ``payload={json}``.
    """
    import os
    from fastapi.responses import JSONResponse, PlainTextResponse

    payload_bytes = await request.body()
    content_type = request.headers.get("content-type", "")
    secret = os.environ.get("SLACK_SIGNING_SECRET", "")
    if not secret:
        raise HTTPException(status_code=503, detail="SLACK_SIGNING_SECRET is not configured")
    timestamp = request.headers.get("X-Slack-Request-Timestamp", "")
    signature = request.headers.get("X-Slack-Signature", "")
    if not verify_slack_signature(secret, timestamp, payload_bytes, signature):
        raise HTTPException(status_code=403, detail="Invalid Slack signature")

    # --- Interactivity (button clicks) arrives form-encoded ---
    if content_type.startswith("application/x-www-form-urlencoded"):
        import json as _json
        from urllib.parse import parse_qs

        raw = parse_qs(payload_bytes.decode("utf-8", errors="replace")).get("payload", [""])[0]
        try:
            interactive = _json.loads(raw)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid interactivity payload")
        if interactive.get("type") == "block_actions":
            from .db import SessionLocal, Account
            from .api_webhooks import _process_inbound

            actions = interactive.get("actions") or []
            action = actions[0] if actions else {}
            user = interactive.get("user") or {}
            text = str(action.get("value") or action.get("action_id") or "")[:500]
            channel_id = (interactive.get("container") or {}).get("channel_id") or (interactive.get("channel") or {}).get("id") or ""
            db = SessionLocal()
            try:
                account = db.query(Account).filter(Account.platform == "slack").first()
                if account and text:
                    _process_inbound(
                        db, account, "slack", str(channel_id or user.get("id") or ""),
                        user.get("name") or user.get("username") or "", user.get("name") or "",
                        text, kind="callback",
                    )
            finally:
                db.close()
        return JSONResponse({"ok": True})

    try:
        data = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")

    # One-time URL verification handshake
    if data.get("type") == "url_verification":
        return PlainTextResponse(str(data.get("challenge", "")))

    if data.get("type") != "event_callback":
        return {"ok": True}

    from .db import SessionLocal, Account

    db = SessionLocal()
    account = db.query(Account).filter(Account.platform == "slack").first()
    db.close()
    if not account:
        return {"ok": True}
    return await run_in_threadpool(handle_slack, request, account, data)


@app.post("/api/webhooks/relay/{token}")
async def webhook_relay(token: str, request: Request):
    """Generic authenticated relay for companion bots (e.g. the Discord gateway adapter in bridge/).

    Any account whose decrypted bridge_token matches {token} may push inbound messages;
    routing/automation are identical to the bridge path. Returns 403 on mismatch.
    """
    payload = await request.json()
    from .db import SessionLocal, Account
    from .config import decrypt

    db = SessionLocal()
    try:
        account = None
        for a in db.query(Account).all():
            if not a.bridge_token or not token:
                continue
            try:
                if (decrypt(a.bridge_token) or "") == token:
                    account = a
                    break
            except Exception:
                continue
    finally:
        db.close()
    if not account:
        raise HTTPException(status_code=403, detail="Invalid relay token")
    return await run_in_threadpool(handle_bridge, request, account, payload)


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
