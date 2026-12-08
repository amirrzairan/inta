"""Background publisher: APScheduler jobs for scheduled posts + metrics."""
from __future__ import annotations

from datetime import datetime, timezone

import httpx
from apscheduler.schedulers.background import BackgroundScheduler

from ..connectors import for_account
from ..db import Account, Post, SessionLocal, utcnow
from ..seed import log_activity

_scheduler: BackgroundScheduler | None = None


def publish_post(db, post: Post) -> dict:
    """Publish a post to every target account; returns per-platform results."""
    results: dict[str, dict] = {}
    targets = post.targets or []
    if not targets and post.account_id:
        targets = [{"account_id": post.account_id, "platform": ""}]
    for target in targets:
        account_id = target.get("account_id")
        account = db.get(Account, account_id) if account_id else None
        if account is None:
            results[str(account_id)] = {"ok": False, "detail": "account not found"}
            continue
        connector = for_account(account)
        res = connector.publish(post.body, post.media or [])
        results[account.platform] = {"ok": res.ok, "detail": res.detail}
    return results


def run_due_posts() -> None:
    """Publish all scheduled posts whose time has come."""
    db = SessionLocal()
    try:
        now = utcnow()
        naive_now = now.replace(tzinfo=None)  # SQLite returns naive datetimes
        due = [
            p
            for p in db.query(Post).filter(Post.status == "scheduled").all()
            if p.scheduled_at is not None
            and (p.scheduled_at.replace(tzinfo=None) if p.scheduled_at.tzinfo else p.scheduled_at) <= naive_now
        ]
        for post in due:
            results = publish_post(db, post)
            post.result = results
            post.published_at = now
            post.status = "published" if any(r.get("ok") for r in results.values()) else "failed"
            db.commit()
            log_activity(
                db, "system", "post.publish",
                f"Post #{post.id} '{post.title}' → {post.status}",
                "success" if post.status == "published" else "warning",
            )
    finally:
        db.close()


def refresh_metrics() -> None:
    """Pull follower counts from Instagram Graph when a real token exists."""
    db = SessionLocal()
    try:
        from ..config import decrypt

        today = utcnow().date().isoformat()
        for account in db.query(Account).filter(Account.platform == "instagram").all():
            token = decrypt(account.access_token)
            if not token:
                continue
            try:
                r = httpx.get(
                    "https://graph.facebook.com/v20.0/me",
                    params={"fields": "followers_count"},
                    headers={"Authorization": f"Bearer {token}"},
                    timeout=10,
                )
                if r.status_code < 300:
                    account.followers = int(r.json().get("followers_count", account.followers))
                    db.commit()
            except Exception:
                continue
    finally:
        db.close()


def start_scheduler() -> BackgroundScheduler:
    global _scheduler
    if _scheduler is not None:
        return _scheduler
    _scheduler = BackgroundScheduler(timezone=timezone.utc)
    _scheduler.add_job(run_due_posts, "interval", seconds=20, id="run_due_posts", max_instances=1)
    _scheduler.add_job(refresh_metrics, "interval", hours=6, id="refresh_metrics", max_instances=1)
    _scheduler.start()
    return _scheduler


def stop_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
