"""Authenticated visual page-builder API for the ARST public website."""
from __future__ import annotations

from copy import deepcopy

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from .config import current_claims
from .db import ActivityLog, SessionLocal, WebsitePage, utcnow
from .site_builder import SITE_PAGES, default_content, page_schema, validate_content

router = APIRouter(prefix="/api/site", tags=["website page builder"])


class PageDraftPayload(BaseModel):
    content: dict


def _require_site_editor(claims: dict) -> None:
    if claims.get("role") not in {"owner", "admin"}:
        raise HTTPException(status_code=403, detail="Website editor access required")


def _ensure_page(db, slug: str) -> WebsitePage:
    page_schema(slug)
    row = db.query(WebsitePage).filter(WebsitePage.slug == slug).first()
    if row:
        return row
    initial = default_content(slug)
    row = WebsitePage(
        slug=slug,
        status="published",
        published_content=deepcopy(initial),
        draft_content=deepcopy(initial),
        revision=1,
        updated_by="system",
        published_at=utcnow(),
        updated_at=utcnow(),
    )
    db.add(row)
    db.flush()
    return row


def _page_dict(row: WebsitePage, include_schema: bool = True) -> dict:
    schema = page_schema(row.slug)
    result = {
        "slug": row.slug,
        "name": schema["name"],
        "path": schema["path"],
        "description": schema["description"],
        "status": row.status,
        "revision": row.revision,
        "updated_by": row.updated_by,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        "published_at": row.published_at.isoformat() if row.published_at else None,
        "content": validate_content(row.slug, row.draft_content or default_content(row.slug)),
    }
    if include_schema:
        result["fields"] = schema["fields"]
        result["sections"] = schema["sections"]
    return result


@router.get("/pages")
def list_site_pages(claims: dict = Depends(current_claims)):
    _require_site_editor(claims)
    db = SessionLocal()
    try:
        rows = [_ensure_page(db, slug) for slug in SITE_PAGES]
        db.commit()
        return [_page_dict(row, include_schema=False) for row in rows]
    finally:
        db.close()


@router.get("/pages/{slug}")
def get_site_page(slug: str, claims: dict = Depends(current_claims)):
    _require_site_editor(claims)
    db = SessionLocal()
    try:
        row = _ensure_page(db, slug)
        db.commit()
        db.refresh(row)
        return _page_dict(row)
    finally:
        db.close()


@router.put("/pages/{slug}")
def save_site_page_draft(slug: str, payload: PageDraftPayload, claims: dict = Depends(current_claims)):
    _require_site_editor(claims)
    normalized = validate_content(slug, payload.content)
    db = SessionLocal()
    try:
        row = _ensure_page(db, slug)
        row.draft_content = normalized
        row.status = "draft" if normalized != (row.published_content or {}) else "published"
        row.updated_by = claims.get("email", "admin")
        row.updated_at = utcnow()
        db.add(ActivityLog(
            actor=row.updated_by,
            action="website.page_save",
            detail=f"Saved draft for /{slug} (revision {row.revision})",
            level="info",
        ))
        db.commit()
        db.refresh(row)
        return _page_dict(row)
    finally:
        db.close()


@router.post("/pages/{slug}/publish")
def publish_site_page(slug: str, claims: dict = Depends(current_claims)):
    _require_site_editor(claims)
    db = SessionLocal()
    try:
        row = _ensure_page(db, slug)
        row.published_content = validate_content(slug, row.draft_content or default_content(slug))
        row.draft_content = deepcopy(row.published_content)
        row.status = "published"
        row.revision = max(1, row.revision) + 1
        row.updated_by = claims.get("email", "admin")
        row.updated_at = utcnow()
        row.published_at = row.updated_at
        db.add(ActivityLog(
            actor=row.updated_by,
            action="website.page_publish",
            detail=f"Published /{slug} revision {row.revision}",
            level="success",
        ))
        db.commit()
        db.refresh(row)
        return _page_dict(row)
    finally:
        db.close()


@router.post("/pages/{slug}/discard")
def discard_site_page_draft(slug: str, claims: dict = Depends(current_claims)):
    _require_site_editor(claims)
    db = SessionLocal()
    try:
        row = _ensure_page(db, slug)
        row.draft_content = deepcopy(row.published_content or default_content(slug))
        row.status = "published"
        row.updated_by = claims.get("email", "admin")
        row.updated_at = utcnow()
        db.add(ActivityLog(
            actor=row.updated_by,
            action="website.page_discard",
            detail=f"Discarded draft for /{slug}",
            level="warning",
        ))
        db.commit()
        db.refresh(row)
        return _page_dict(row)
    finally:
        db.close()


@router.post("/pages/{slug}/defaults")
def restore_site_page_defaults(slug: str, claims: dict = Depends(current_claims)):
    """Load repository defaults into the draft without changing the live page."""
    _require_site_editor(claims)
    db = SessionLocal()
    try:
        row = _ensure_page(db, slug)
        row.draft_content = default_content(slug)
        row.status = "draft" if row.draft_content != (row.published_content or {}) else "published"
        row.updated_by = claims.get("email", "admin")
        row.updated_at = utcnow()
        db.add(ActivityLog(
            actor=row.updated_by,
            action="website.page_defaults",
            detail=f"Loaded defaults into draft for /{slug}",
            level="warning",
        ))
        db.commit()
        db.refresh(row)
        return _page_dict(row)
    finally:
        db.close()
