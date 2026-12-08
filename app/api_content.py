"""Content API: AI studio, uploads, posts/scheduling, calendar, automation, analytics, settings."""
from __future__ import annotations

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .config import current_claims
from .db import Account, Automation, Post, SessionLocal, utcnow
from .services.automation import generate_post, match_rules
from .seed import log_activity

router = APIRouter(prefix="/api", tags=["content"])


@router.post("/posts")
async def create_post(request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    title = data.get("title", "")
    body = data.get("body", "")
    media = data.get("media", [])
    targets = data.get("targets", [])
    scheduled_at_str = data.get("scheduled_at")
    status = "scheduled" if scheduled_at_str else "draft"
    scheduled_at = datetime.fromisoformat(scheduled_at_str) if scheduled_at_str else None
    db = SessionLocal()
    try:
        post = Post(
            title=title, body=body, media=media, targets=targets,
            status=status, scheduled_at=scheduled_at, created_by=claims["email"]
        )
        db.add(post)
        db.commit()
        db.refresh(post)
        log_activity(db, claims["email"], "post.create", f"Post #{post.id} '{title}'", "success")
        return {
            "id": post.id, "title": post.title, "body": post.body, "media": post.media,
            "targets": post.targets, "status": post.status, "scheduled_at": post.scheduled_at.isoformat() if post.scheduled_at else None,
            "created_at": post.created_at.isoformat(), "created_by": post.created_by,
        }
    finally:
        db.close()


@router.get("/posts")
def list_posts(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        posts = db.query(Post).order_by(Post.created_at.desc()).limit(50).all()
        return [
            {
                "id": p.id, "title": p.title, "body": p.body, "media": p.media,
                "targets": p.targets, "status": p.status, "scheduled_at": p.scheduled_at.isoformat() if p.scheduled_at else None,
                "published_at": p.published_at.isoformat() if p.published_at else None,
                "result": p.result, "created_at": p.created_at.isoformat(), "created_by": p.created_by,
            }
            for p in posts
        ]
    finally:
        db.close()


@router.post("/posts/{post_id}/publish")
def publish_now(post_id: int, claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        from .services.publisher import publish_post

        post = db.get(Post, post_id)
        if not post:
            raise HTTPException(status_code=404, detail="Post not found")
        results = publish_post(db, post)
        post.result = results
        post.published_at = utcnow()
        post.status = "published" if any(r.get("ok") for r in results.values()) else "failed"
        db.commit()
        log_activity(db, claims["email"], "post.publish", f"Post #{post.id} → {post.status}", "success" if post.status == "published" else "warning")
        return {"ok": post.status == "published", "result": results}
    finally:
        db.close()


@router.post("/studio/generate")
async def studio_generate(request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    topic = data.get("topic", "")
    tone = data.get("tone", "professional")
    db = SessionLocal()
    try:
        from .services.automation import generate_post

        body = generate_post(db, topic, tone)
        return {"body": body}
    finally:
        db.close()


@router.get("/analytics")
def analytics(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        from .db import Account, Metric

        accounts = db.query(Account).all()
        metrics = db.query(Metric).order_by(Metric.day.desc()).limit(100).all()
        return {
            "accounts": [{"id": a.id, "platform": a.platform, "title": a.title, "followers": a.followers} for a in accounts],
            "metrics": [
                {"account_id": m.account_id, "day": m.day, "followers": m.followers, "reach": m.reach, "engagement": m.engagement, "messages": m.messages}
                for m in metrics
            ]
        }
    finally:
        db.close()


@router.get("/settings")
def get_settings(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        import json as _json

        from .db import Setting

        settings = db.query(Setting).all()
        out = {s.key: s.value for s in settings}
        raw_kb = out.get("welcome_keyboard", "")
        if raw_kb:
            try:
                from .services.keyboard import normalize_keyboard

                out["welcome_keyboard"] = normalize_keyboard(_json.loads(raw_kb))
            except Exception:
                out["welcome_keyboard"] = []
        else:
            out["welcome_keyboard"] = []
        return out
    finally:
        db.close()


@router.put("/settings")
async def update_settings(request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    db = SessionLocal()
    try:
        from .db import Setting

        import json as _json

        from .services.keyboard import normalize_keyboard

        for k, v in data.items():
            if k == "welcome_keyboard":
                v = _json.dumps(normalize_keyboard(v), ensure_ascii=False)
            s = db.get(Setting, k)
            if s:
                s.value = str(v)
            else:
                db.add(Setting(key=k, value=str(v)))
        db.commit()
        log_activity(db, claims["email"], "settings.update", "Success", "success")
        return {"ok": True}
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Automations
# ---------------------------------------------------------------------------


@router.get("/automations")
def list_automations(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        rules = db.query(Automation).order_by(Automation.created_at.desc()).all()
        return [
            {
                "id": r.id,
                "name": r.name,
                "account_id": r.account_id,
                "trigger_type": r.trigger_type,
                "keywords": r.keywords,
                "reply": r.reply,
                "keyboard": r.keyboard or [],
                "ai_enabled": r.ai_enabled,
                "active": r.active,
                "hits": r.hits,
                "created_at": r.created_at.isoformat(),
            }
            for r in rules
        ]
    finally:
        db.close()


@router.post("/automations")
async def create_automation(request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    name = data.get("name", "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Name required")
    trigger = data.get("trigger_type", "keyword")
    if trigger not in ("keyword", "welcome", "comment"):
        raise HTTPException(status_code=400, detail="Invalid trigger type")
    db = SessionLocal()
    try:
        from .services.keyboard import normalize_keyboard

        rule = Automation(
            name=name,
            account_id=data.get("account_id") or None,
            trigger_type=trigger,
            keywords=data.get("keywords", []),
            reply=data.get("reply", ""),
            keyboard=normalize_keyboard(data.get("keyboard")),
            ai_enabled=bool(data.get("ai_enabled", False)),
            active=bool(data.get("active", True)),
        )
        db.add(rule)
        db.commit()
        db.refresh(rule)
        log_activity(db, claims["email"], "automation.create", f"Rule #{rule.id} '{name}'", "success")
        return {"id": rule.id, "name": rule.name, "active": rule.active}
    finally:
        db.close()


@router.put("/automations/{rule_id}")
async def update_automation(rule_id: int, request: Request, claims: dict = Depends(current_claims)):
    data = await request.json()
    db = SessionLocal()
    try:
        rule = db.get(Automation, rule_id)
        if not rule:
            raise HTTPException(status_code=404, detail="Automation not found")
        for field in ("name", "reply", "trigger_type", "account_id"):
            if field in data:
                setattr(rule, field, data[field])
        if "keywords" in data:
            rule.keywords = data["keywords"]
        if "keyboard" in data:
            from .services.keyboard import normalize_keyboard

            rule.keyboard = normalize_keyboard(data["keyboard"])
        if "ai_enabled" in data:
            rule.ai_enabled = bool(data["ai_enabled"])
        if "active" in data:
            rule.active = bool(data["active"])
        db.commit()
        log_activity(db, claims["email"], "automation.update", f"Rule #{rule_id}", "success")
        return {"ok": True, "active": rule.active}
    finally:
        db.close()


@router.delete("/automations/{rule_id}")
def delete_automation(rule_id: int, claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        rule = db.get(Automation, rule_id)
        if not rule:
            raise HTTPException(status_code=404, detail="Automation not found")
        db.delete(rule)
        db.commit()
        log_activity(db, claims["email"], "automation.delete", f"Rule #{rule_id}", "success")
        return {"ok": True}
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Calendar
# ---------------------------------------------------------------------------


@router.get("/calendar")
def calendar(claims: dict = Depends(current_claims)):
    db = SessionLocal()
    try:
        posts = (
            db.query(Post)
            .filter(Post.status.in_(["scheduled", "published", "failed"]))
            .order_by(Post.scheduled_at.asc())
            .all()
        )
        return [
            {
                "id": p.id,
                "title": p.title,
                "status": p.status,
                "scheduled_at": p.scheduled_at.isoformat() if p.scheduled_at else None,
                "published_at": p.published_at.isoformat() if p.published_at else None,
                "targets": p.targets,
            }
            for p in posts
        ]
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Media upload
# ---------------------------------------------------------------------------


@router.post("/uploads")
async def upload_media(request: Request, claims: dict = Depends(current_claims)):
    from pathlib import Path
    import uuid

    from .config import MEDIA_DIR

    form = await request.form()
    file = form.get("file")
    if file is None:
        raise HTTPException(status_code=400, detail="No file provided")
    allowed = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".mp4", ".mov", ".pdf"}
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in allowed:
        raise HTTPException(status_code=400, detail=f"File type {suffix!r} not allowed")
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}{suffix}"
    dest = MEDIA_DIR / name
    content = await file.read()
    if len(content) > 30 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 30MB limit")
    dest.write_bytes(content)
    db = SessionLocal()
    try:
        log_activity(db, claims["email"], "upload.create", name, "success")
    finally:
        db.close()
    return {"ok": True, "url": f"/media/{name}", "name": name}
