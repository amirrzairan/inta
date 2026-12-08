## What changed

<!-- Short description of the change -->

## Why

<!-- Motivation / issue link -->

## Type of change

- [ ] Bug fix
- [ ] New feature
- [ ] Refactor / maintenance
- [ ] Docs
- [ ] Infra / CI

## Checklist

- [ ] `python -m compileall -q app bridge` passes
- [ ] `node --check app/web/assets/*.js` passes
- [ ] `uvicorn app.main:app` boots and `/healthz` returns 200
- [ ] No secrets or `.env` committed (data/ and bridge/sessions.json stay out of git)
- [ ] Docs updated if behavior changed
