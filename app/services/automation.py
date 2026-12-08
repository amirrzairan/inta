"""Automation engine: keyword rules, AI replies and post generation."""
from __future__ import annotations

import httpx
from sqlalchemy.orm import Session

from ..db import Automation, Setting
from .keyboard import normalize_keyboard
import json


def _settings(db: Session) -> dict[str, str]:
    return {s.key: s.value for s in db.query(Setting).all()}


def match_rules(db: Session, account_id: int | None, text: str, trigger: str = "keyword") -> Automation | None:
    """Score active rules by keyword hits; return the best match."""
    lowered = (text or "").lower()
    rules = (
        db.query(Automation)
        .filter(Automation.active.is_(True), Automation.trigger_type == trigger)
        .all()
    )
    best: Automation | None = None
    best_score = 0
    for rule in rules:
        if rule.account_id is not None and account_id is not None and rule.account_id != account_id:
            continue
        score = 0
        for kw in rule.keywords or []:
            if kw and kw.lower() in lowered:
                score += len(kw)
        if trigger == "welcome":
            score = 1
        if score > best_score:
            best_score = score
            best = rule
    return best


def record_automation_hit(db: Session, rule: Automation) -> None:
    rule.hits = (rule.hits or 0) + 1
    db.commit()


def ai_reply(db: Session, text: str, context: str = "") -> str | None:
    """Call an OpenAI-compatible LLM if configured; None on failure."""
    cfg = _settings(db)
    api_key = cfg.get("ai_api_key", "")
    base_url = cfg.get("ai_base_url", "https://api.openai.com/v1").rstrip("/")
    model = cfg.get("ai_model", "gpt-4o-mini")
    if not api_key:
        return None
    system = cfg.get("ai_system_prompt", "You are a helpful customer support assistant. Reply concisely in the same language as the user.")
    try:
        r = httpx.post(
            f"{base_url}/chat/completions",
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": f"{context}\n\nUser: {text}" if context else text},
                ],
                "max_tokens": 512,
                "temperature": 0.7,
            },
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=30,
        )
        data = r.json()
        if r.status_code < 300:
            return data["choices"][0]["message"]["content"].strip()
    except Exception:
        return None
    return None


_TEMPLATES = [
    "✨ {topic}\n\n{body}\n\n#arst #socialmedia",
    "🚀 {topic}\n\n{body}\n\nهمین امروز شروع کنید!",
    "💡 {topic}\n\n{body}\n\nبرای مشاوره دایرکت بدید.",
]


def generate_post(db: Session, topic: str, tone: str = "professional") -> str:
    """Generate a post body — via LLM when configured, else a local template."""
    ai = ai_reply(db, f"Write a short social media post about: {topic}. Tone: {tone}. Include 2-3 hashtags.")
    if ai:
        return ai
    import random

    template = random.choice(_TEMPLATES)
    return template.format(topic=topic, body=f"در این پست درباره‌ی «{topic}» صحبت می‌کنیم. همراه ما باشید!")


def welcome_text(db: Session) -> str:
    cfg = _settings(db)
    return cfg.get("welcome_text", "سلام و خوش آمدید! چطور می‌تونم کمکتون کنم؟")


def welcome_keyboard(db: Session) -> list[list[dict]]:
    """Welcome message buttons stored as JSON in Setting['welcome_keyboard']."""
    cfg = _settings(db)
    raw = cfg.get("welcome_keyboard", "")
    if not raw:
        return []
    try:
        return normalize_keyboard(json.loads(raw))
    except Exception:
        return []
