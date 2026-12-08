"""Shared keyboard helpers — inline buttons (دکمه‌های شیشه‌ای) for every platform.

Button model (JSON):
    [[{"text": "قیمت", "url": "https://…"}, {"text": "خرید", "data": "buy"}], […]]

- ``url``  → link button (opens a URL; cannot carry a callback)
- ``data`` → callback button (payload echoed back to the bot on click)
- a button with neither gets ``data`` = its own text
"""
from __future__ import annotations

MAX_ROWS = 8
MAX_COLS = 8
MAX_TEXT = 64
MAX_DATA = 64
MAX_URL = 512


def normalize_keyboard(raw) -> list[list[dict]]:
    """Validate arbitrary JSON into a clean keyboard; returns [] when nothing valid."""
    rows_in = raw if isinstance(raw, list) else []
    rows: list[list[dict]] = []
    for row in rows_in[:MAX_ROWS]:
        if not isinstance(row, list):
            continue
        out_row: list[dict] = []
        for btn in row[:MAX_COLS]:
            if not isinstance(btn, dict):
                continue
            text = str(btn.get("text") or "").strip()[:MAX_TEXT]
            if not text:
                continue
            url = str(btn.get("url") or "").strip()[:MAX_URL]
            data = str(btn.get("data") or "").strip()[:MAX_DATA]
            button: dict = {"text": text}
            if url:
                button["url"] = url
            else:
                button["data"] = data or text
            out_row.append(button)
        if out_row:
            rows.append(out_row)
    return rows


def buttons_fallback_text(rows: list[list[dict]]) -> str:
    """Numbered plain-text rendering for platforms without button support."""
    lines: list[str] = []
    n = 0
    for row in rows:
        for btn in row:
            n += 1
            if btn.get("url"):
                lines.append(f"{n}) {btn['text']}: {btn['url']}")
            else:
                lines.append(f"{n}) {btn['text']}")
    return ("\n" + "\n".join(lines)) if lines else ""


def has_data_buttons(rows: list[list[dict]]) -> bool:
    return any("data" in b for row in rows for b in row)


def has_url_buttons(rows: list[list[dict]]) -> bool:
    return any("url" in b for row in rows for b in row)


def count_buttons(rows: list[list[dict]]) -> int:
    return sum(len(r) for r in rows)
