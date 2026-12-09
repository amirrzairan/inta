"""UI 2.0 bridge: one aggregated state payload for the new cockpit.

The classic SPA talks to many small endpoints; the cockpit renderer wants a
single, cheap snapshot. This router reads the *same* SQLite database, so the
new UI is never a fork of the data — only of the presentation.

Unauthorized requests get a 401. The frontend never fabricates operational
records; operators must sign in to view the live workspace.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import timedelta

from fastapi import APIRouter, Depends

from .config import current_claims
from .db import (
    Account,
    ActivityLog,
    Automation,
    Contact,
    Conversation,
    Message,
    Metric,
    Post,
    SessionLocal,
    User,
    utcnow,
)

router = APIRouter(prefix="/api/v2", tags=["ui2"])

_STATUS_OK = {"connected", "ok", "active", "published", "scheduled", "pending", "open", "closed", "draft", "failed", "error", "disconnected"}


def _clamp_status(raw: str) -> str:
    val = (raw or "").strip().lower()
    return val if val in _STATUS_OK else "connected"


@router.get("/state")
def state(claims: dict = Depends(current_claims)):
    """Aggregated snapshot for the UI 2.0 cockpit."""
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == claims.get("email")).first()
        accounts = db.query(Account).order_by(Account.id.asc()).all()
        account_map = {a.id: a for a in accounts}

        conversations = (
            db.query(Conversation)
            .order_by(Conversation.last_message_at.desc())
            .limit(30)
            .all()
        )
        conv_ids = [c.id for c in conversations]
        messages = []
        if conv_ids:
            messages = (
                db.query(Message)
                .filter(Message.conversation_id.in_(conv_ids))
                .order_by(Message.created_at.asc())
                .all()
            )
        by_conv: dict[int, list[Message]] = defaultdict(list)
        for m in messages:
            by_conv[m.conversation_id].append(m)

        contacts = {c.id: c for c in db.query(Contact).all()}

        posts = db.query(Post).order_by(Post.created_at.desc()).limit(60).all()

        rules = db.query(Automation).order_by(Automation.created_at.desc()).all()
        team = (
            db.query(User).order_by(User.created_at.asc()).all()
            if claims.get("role") in {"owner", "admin"}
            else ([user] if user else [])
        )

        # Metrics summed per day (days are "YYYY-MM-DD" strings)
        metrics_rows = db.query(Metric).all()
        per_day: dict[str, dict[str, int]] = defaultdict(lambda: {"reach": 0, "engagement": 0, "followers": 0})
        for m in metrics_rows:
            day = m.day or ""
            per_day[day]["reach"] += m.reach or 0
            per_day[day]["engagement"] += m.engagement or 0
            per_day[day]["followers"] += m.followers or 0
        days = sorted(per_day.keys())[-30:]
        metrics = [
            {
                "day": i,
                "date": d,
                "reach": per_day[d]["reach"],
                "engagement": per_day[d]["engagement"],
                "followers": per_day[d]["followers"],
            }
            for i, d in enumerate(days)
        ]

        activity = (
            db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(40).all()
        )
        level_map = {"success": "ok", "warning": "warn", "info": "info", "danger": "bad", "error": "bad"}

        return {
            "demo": False,
            "generated_at": utcnow().isoformat(),
            "user": {
                "id": user.id if user else int(claims.get("sub") or 0),
                "name": (user.name if user else "") or claims.get("email", ""),
                "email": claims.get("email", ""),
                "role": claims.get("role", "member"),
            },
            "accounts": [
                {
                    "id": a.id,
                    "platform": a.platform,
                    "title": a.title or a.handle or a.platform,
                    "handle": a.handle or a.external_id,
                    "status": _clamp_status(a.status),
                    "followers": a.followers or 0,
                    "mode": a.mode or "official",
                }
                for a in accounts
            ],
            "conversations": [
                {
                    "id": c.id,
                    "name": (contacts.get(c.contact_id).name if contacts.get(c.contact_id) else "")
                    or (contacts.get(c.contact_id).username if contacts.get(c.contact_id) else "")
                    or f"#{c.contact_id}",
                    "username": contacts.get(c.contact_id).username if contacts.get(c.contact_id) else "",
                    "platform": c.platform or (account_map.get(c.account_id).platform if account_map.get(c.account_id) else ""),
                    "account_id": c.account_id,
                    "account_title": account_map.get(c.account_id).title if account_map.get(c.account_id) else "",
                    "status": c.status or "open",
                    "unread": c.unread or 0,
                    "tags": (contacts.get(c.contact_id).tags if contacts.get(c.contact_id) else []) or [],
                    "last": c.last_snippet or "",
                    "at": (c.last_message_at or c.created_at).isoformat() if (c.last_message_at or c.created_at) else None,
                    "messages": [
                        {
                            "dir": "out" if m.direction == "out" else "in",
                            "body": m.body or "",
                            "at": m.created_at.isoformat() if m.created_at else None,
                            "buttons": [
                                btn.get("text", "")
                                for row in ((m.meta or {}).get("buttons") or [])
                                for btn in (row if isinstance(row, list) else [row])
                                if isinstance(btn, dict)
                            ]
                            or None,
                        }
                        for m in by_conv.get(c.id, [])[-40:]
                    ],
                }
                for c in conversations
            ],
            "posts": [
                {
                    "id": p.id,
                    "title": p.title or (p.body or "")[:60],
                    "body": p.body or "",
                    "status": p.status or "draft",
                    "at": (p.published_at or p.scheduled_at or p.created_at).isoformat() if (p.published_at or p.scheduled_at or p.created_at) else None,
                    "platforms": list({
                        (t.get("platform") or account_map.get(t.get("account_id"), Account()).platform or "")
                        for t in (p.targets or [])
                        if isinstance(t, dict)
                    } - {""}),
                    "reach": 0,
                    "engagement": 0,
                }
                for p in posts
            ],
            "rules": [
                {
                    "id": r.id,
                    "name": r.name or f"Rule #{r.id}",
                    "trigger": r.trigger_type or "keyword",
                    "keywords": r.keywords or [],
                    "reply": r.reply or "",
                    "active": bool(r.active),
                    "hits": r.hits or 0,
                    "ai": bool(r.ai_enabled),
                }
                for r in rules
            ],
            "team": [
                {
                    "id": member.id,
                    "name": member.name or member.email,
                    "email": member.email,
                    "role": member.role,
                    "active": bool(member.is_active),
                    "color": member.avatar_color or "#6366f1",
                }
                for member in team
            ],
            "metrics": metrics,
            "activity": [
                {
                    "act": a.action or "activity",
                    "detail": a.detail or "",
                    "level": level_map.get((a.level or "info").lower(), "info"),
                    "at": a.created_at.isoformat() if a.created_at else None,
                }
                for a in activity
            ],
        }
    finally:
        db.close()


@router.get("/health")
def health(claims: dict = Depends(current_claims)):
    """Small heartbeat the cockpit can poll for its status chip."""
    db = SessionLocal()
    try:
        return {
            "ok": True,
            "accounts": db.query(Account).count(),
            "conversations": db.query(Conversation).count(),
            "pending_posts": db.query(Post).filter(Post.status == "scheduled").count(),
            "next_hour": (utcnow() + timedelta(hours=1)).isoformat(),
        }
    finally:
        db.close()
