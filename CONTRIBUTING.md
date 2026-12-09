# Contributing to ARST (Amirreza Salehi Social Tooling)

> Service unit/paths/env vars intentionally stay `nexa*` for production stability; the product brand is **ARST**.

## Development setup

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```

On first boot, a random local owner password is written to the gitignored `data/initial-admin-password.txt` with mode `0600`. Read it once and change the password; a successful owner password change removes the handoff file automatically. You can instead set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your local environment.

## Ground rules

1. **No secrets in git.** `.env`, `data/`, and `bridge/sessions.json` are ignored. Use `.env.example` / `bridge/sessions.json.example` as templates.
2. **Backend**: keep routers thin; business logic belongs in `app/services/`. All DB access via `SessionLocal` sessions inside routers, closed in `finally`.
3. **Frontend**: no build step, no CDN. ES2020, RTL-aware CSS logical properties, `esc()` for any user/API string injected into HTML.
4. **Connectors**: must keep the `SendResult` contract. Never let a platform exception leak un-caught to the caller.
5. **Migrations**: additive-only via `ensure_schema()` (new columns). Destructive changes need an explicit migration note in the PR.

## Before opening a PR

```bash
python -m compileall -q app bridge
node --check app/web/assets/core.js && node --check app/web/assets/views.js && node --check app/web/assets/app.js
uvicorn app.main:app --port 8080 &  # then curl /healthz
```

CI runs the same checks plus an endpoint smoke test and a Docker build.
