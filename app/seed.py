"""Password hashing (PBKDF2-SHA256), DB init and demo seed data."""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from .config import DATA_DIR
from .db import Account, ActivityLog, Automation, Contact, Conversation, Message, Metric, Post, SessionLocal, User, ensure_schema, utcnow

PBKDF2_ITERATIONS = 240_000


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, iterations, salt_hex, hash_hex = stored.split("$")
        if algo != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), bytes.fromhex(salt_hex), int(iterations)
        )
        return hmac.compare_digest(dk.hex(), hash_hex)
    except Exception:
        return False


def log_activity(db: Session, actor: str, action: str, detail: str = "", level: str = "info") -> None:
    db.add(ActivityLog(actor=actor, action=action, detail=detail, level=level))
    db.commit()


def _ensure_owner(db: Session) -> User:
    owner = db.query(User).filter(User.role == "owner").first()
    if owner:
        return owner
    email = os.environ.get("ADMIN_EMAIL", "admin@nexa.local").strip().lower()
    password = os.environ.get("ADMIN_PASSWORD", "").strip()
    name = os.environ.get("ADMIN_NAME", "Owner")
    if not password:
        # Never ship a fixed credential. Local/demo first boot gets a random,
        # data-directory-only handoff file that is excluded from version control.
        password = secrets.token_urlsafe(24)
        credential_file = DATA_DIR / "initial-admin-password.txt"
        credential_file.write_text(f"Email: {email}\nPassword: {password}\n", encoding="utf-8")
        try:
            credential_file.chmod(0o600)
        except OSError:
            pass
    owner = User(
        email=email,
        name=name,
        password_hash=hash_password(password),
        role="owner",
        is_active=True,
        avatar_color="#6366f1",
    )
    db.add(owner)
    db.commit()
    db.refresh(owner)
    log_activity(db, email, "system.init", "Owner account created on first boot", "success")
    return owner


def _seed_demo(db: Session) -> None:
    """Seed a small demo dataset on first boot (only when tables are empty)."""
    if db.query(Account).count() > 0:
        return

    ig = Account(
        platform="instagram", mode="official", title="ARST Brand",
        handle="@arst.brand", external_id="ig_17841400000000000",
        status="connected", followers=12840,
        meta={"page_id": "17841400000000000"},
    )
    tg = Account(
        platform="telegram", mode="official", title="ARST Channel",
        handle="@nexa_channel", external_id="nexa_bot",
        status="connected", followers=5210, meta={"bot_username": "nexa_bot"},
    )
    wa = Account(
        platform="whatsapp", mode="official", title="ARST Support",
        handle="+49 170 0000000", external_id="wa_100200300",
        status="connected", followers=0, meta={"phone_number_id": "100200300"},
    )
    db.add_all([ig, tg, wa])
    db.flush()

    contacts = [
        Contact(account_id=ig.id, platform="instagram", external_id="ig_user_1",
                name="Sara Mohammadi", username="sara.m", tags=["vip"]),
        Contact(account_id=tg.id, platform="telegram", external_id="tg_user_1",
                name="Ali Rezaei", username="alirezaei", tags=[]),
        Contact(account_id=wa.id, platform="whatsapp", external_id="wa_user_1",
                name="Maria Schneider", username="", tags=["support"]),
    ]
    db.add_all(contacts)
    db.flush()

    now = utcnow()
    convs = []
    for i, contact in enumerate(contacts):
        conv = Conversation(
            account_id=contact.account_id, contact_id=contact.id,
            platform=contact.platform, subject="",
            status="open", unread=1 if i == 0 else 0,
            last_message_at=now - timedelta(minutes=12 * (i + 1)),
            last_snippet="سلام، قیمت پکیج ماهانه چنده؟" if i == 0 else "Thanks for the quick reply!",
        )
        db.add(conv)
        convs.append(conv)
    db.flush()

    db.add_all([
        Message(conversation_id=convs[0].id, direction="in", author="Sara Mohammadi",
                body="سلام، قیمت پکیج ماهانه چنده؟", kind="text",
                created_at=now - timedelta(minutes=12)),
        Message(conversation_id=convs[0].id, direction="out", author="admin@nexa.local",
                body="سلام سارا! پکیج ماهانه ۴۹ یورو هست و شامل ۳۰ پست زمان‌بندی‌شده‌ست. می‌خوای دمو ببینید؟",
                kind="text", created_at=now - timedelta(minutes=9)),
        Message(conversation_id=convs[1].id, direction="in", author="Ali Rezaei",
                body="لینک کانال رو می‌فرستی؟", kind="text",
                created_at=now - timedelta(hours=2)),
        Message(conversation_id=convs[2].id, direction="in", author="Maria Schneider",
                body="Hi, I need help with my invoice.", kind="text",
                created_at=now - timedelta(hours=5)),
    ])

    db.add_all([
        Post(account_id=ig.id, title="معرفی ARST",
             body="مدیریت اینستاگرام، واتساپ و تلگرام در یک پنل. #سوشال_مدیا",
             targets=[{"account_id": ig.id, "platform": "instagram"},
                      {"account_id": tg.id, "platform": "telegram"}],
             status="published", published_at=now - timedelta(days=1),
             created_by="admin@nexa.local"),
        Post(account_id=ig.id, title="پست زمان‌بندی‌شده — تخفیف تابستانه",
             body="۲۰٪ تخفیف روی همه پکیج‌ها تا پایان ماه.",
             targets=[{"account_id": ig.id, "platform": "instagram"}],
             status="scheduled", scheduled_at=now + timedelta(days=2),
             created_by="admin@nexa.local"),
    ])

    db.add_all([
        Automation(name="قیمت و پکیج", account_id=None, trigger_type="keyword",
                   keywords=["قیمت", "پکیج", "price", "cost"],
                   reply="سلام! قیمت پکیج ماهانه ۴۹ یورو هست. برای جزئیات بیشتر به وب‌سایت مراجعه کنید یا همین‌جا بپرسید.",
                   active=True),
        Automation(name="خوش‌آمدگویی", account_id=None, trigger_type="welcome",
                   keywords=[], reply="سلام و خوش آمدید! چطور می‌تونم کمکتون کنم؟",
                   active=True),
    ])

    base_followers = {ig.id: 12840, tg.id: 5210, wa.id: 0}
    for account_id, start in base_followers.items():
        for d in range(14):
            day = (now - timedelta(days=13 - d)).date().isoformat()
            growth = d * (37 if account_id == ig.id else 12 if account_id == tg.id else 0)
            db.add(Metric(
                account_id=account_id, day=day,
                followers=start - (13 - d) * (37 if account_id == ig.id else 12 if account_id == tg.id else 0),
                reach=800 + d * 90, engagement=120 + d * 14, messages=8 + d,
            ))

    db.commit()
    log_activity(db, "system", "system.seed", "Demo data seeded", "info")


def _cleanup_legacy_demo(db: Session) -> None:
    """Remove untouched placeholder channels shipped by old releases.

    A row is only removed when its exact demo identity still matches and it has
    never received a credential, so a channel that an operator configured is
    never touched.
    """
    if os.environ.get("NEXA_SEED_DEMO") == "1":
        return
    placeholders = {
        ("instagram", "ARST Brand", "@arst.brand"),
        ("telegram", "ARST Channel", "@nexa_channel"),
        ("whatsapp", "ARST Support", "+49 170 0000000"),
    }
    removed = []
    removed_rules = []
    for account in db.query(Account).all():
        identity = (account.platform, account.title, account.handle)
        if identity in placeholders and not account.access_token and not account.bridge_token:
            removed.append(f"{account.platform}#{account.id}")
            db.delete(account)
    for rule in db.query(Automation).filter(Automation.account_id.is_(None), Automation.hits == 0).all():
        if rule.name in {"قیمت و پکیج", "خوش‌آمدگویی"}:
            removed_rules.append(rule.name)
            db.delete(rule)
    if removed or removed_rules:
        detail = []
        if removed:
            detail.append(f"channels: {', '.join(removed)}")
        if removed_rules:
            detail.append(f"rules: {', '.join(removed_rules)}")
        db.add(ActivityLog(
            actor="system",
            action="system.demo_cleanup",
            detail=f"Removed untouched legacy demo records ({'; '.join(detail)})",
            level="info",
        ))
        db.commit()


def init_db() -> None:
    ensure_schema()
    from .db import bootstrap_lock

    with bootstrap_lock():
        with SessionLocal() as db:
            _ensure_owner(db)
            _cleanup_legacy_demo(db)
            if os.environ.get("NEXA_SEED_DEMO") == "1":
                _seed_demo(db)
