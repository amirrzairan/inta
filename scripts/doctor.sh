#!/usr/bin/env bash
# =============================================================================
# Nexa Social Suite — one-shot server diagnostics ("doctor").
# Checks: service, health, code version vs origin/main, static asset cache-bust,
# owner account presence. Prints PASS/FAIL + the exact fix command for each.
# Never prints password hashes or secret values from .env.
#
# Usage:  sudo /opt/nexa/scripts/doctor.sh
# =============================================================================
set -uo pipefail

APP_DIR="${APP_DIR:-/opt/nexa}"
ok()   { printf '  \033[32mPASS\033[0m %s\n' "$*"; }
bad()  { printf '  \033[31mFAIL\033[0m %s\n' "$*"; }
info() { printf '  \033[36m..  \033[0m %s\n' "$*"; }
hr()   { printf '\n== %s ==\n' "$*"; }

hr "1/7 Install dir"
if [[ -d "$APP_DIR/.git" ]]; then
  ok "$APP_DIR is a git checkout"
else
  bad "$APP_DIR is not a git checkout — set APP_DIR=/path/to/nexa"
  exit 1
fi
cd "$APP_DIR"
LOCAL="$(git rev-parse --short HEAD)"
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if git fetch origin --quiet 2>/dev/null; then
  REMOTE="$(git rev-parse --short "origin/$BRANCH" 2>/dev/null || echo unknown)"
  if [[ "$LOCAL" == "$REMOTE" ]]; then
    ok "code is up to date ($BRANCH @ $LOCAL)"
  else
    bad "code is BEHIND: local $LOCAL vs origin/$BRANCH $REMOTE"
    info "Fix: sudo $APP_DIR/update.sh"
  fi
else
  info "could not reach origin (offline?) — local is $BRANCH @ $LOCAL"
fi

hr "2/7 Service status"
if systemctl is-active --quiet nexa; then
  ok "nexa.service is active"
else
  bad "nexa.service is NOT active"
  info "Fix: sudo systemctl restart nexa && journalctl -u nexa -n 30 --no-pager"
fi

hr "3/7 HTTP health (localhost:8080)"
HTTPC="$(curl -s -o /dev/null -w '%{http_code}' -m 5 http://127.0.0.1:8080/healthz)"; HTTPC="${HTTPC:-000}"
if [[ "$HTTPC" == "200" ]]; then
  ok "/healthz → 200"
else
  bad "/healthz → $HTTPC (expected 200)"
  info "Fix: journalctl -u nexa -n 50 --no-pager"
fi

hr "4/7 nginx → app proxy (localhost:443)"
NGINXC="$(curl -sk -o /dev/null -w '%{http_code}' -m 5 https://127.0.0.1/ -H 'Host: '"$(hostname)")"; NGINXC="${NGINXC:-000}"
info "nginx answers: HTTP $NGINXC (301/200 both fine — 502 means nginx can't reach app)"
if [[ "$NGINXC" == "000" ]]; then bad "nginx/443 did not answer (down or DNS)"; elif [[ "$NGINXC" == "502" ]]; then bad "nginx cannot reach 127.0.0.1:8080 — proxy broken"; else ok "nginx path looks alive"; fi

hr "5/7 Built frontend version"
EXPECTED_VERSION="$(cat "$APP_DIR/VERSION" 2>/dev/null | tr -d '[:space:]')"
if [[ -n "$EXPECTED_VERSION" ]] && grep -q "v=$EXPECTED_VERSION" "$APP_DIR/app/web/index.html" 2>/dev/null; then
  ok "index.html serves cache-busted v$EXPECTED_VERSION assets"
else
  bad "index.html does NOT reference the current VERSION ($EXPECTED_VERSION) — server still runs an older build"
  info "Fix: sudo $APP_DIR/update.sh   then hard-refresh (Ctrl+Shift+R)"
fi

hr "6/7 Login API probe (must answer 401, not hang or 500)"
PROBE="$(curl -s -m 6 -w '\n%{http_code}' -X POST http://127.0.0.1:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"doctor@probe.invalid","password":"not-a-real-password"}')"
PCODE="${PROBE##*\n}"
if [[ "$PCODE" == "401" ]]; then
  ok "login API answers 401 for bad credentials (backend + DB path healthy)"
  info "so the auth service works — the failing password simply doesn't match."
  info "Fix: sudo $APP_DIR/scripts/reset-admin.sh <email> '<password>'"
else
  bad "login API answered HTTP $PCODE (expected 401) — backend problem, not passwords"
  info "Fix: journalctl -u nexa -n 50 --no-pager"
fi

hr "7/7 Accounts inside the database (emails + roles only)"
DB="${NEXA_DB:-$APP_DIR/data/nexa.db}"
if [[ -f "$DB" ]]; then
  python3 - "$DB" <<'PY'
import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
try:
    rows = db.execute("SELECT email, role, is_active FROM users ORDER BY role, email").fetchall()
    owners = [r for r in rows if r[1] == 'owner']
    if not owners:
        print("  FAIL no owner account found — recreate with:")
        print("       sudo /opt/nexa/scripts/reset-admin.sh you@example.com 'new-password'")
    else:
        for email, role, active in rows:
            print(f"  ..   {role:6} active={active}  {email}")
        if not any(e.lower() == 'amirrza2000@yahoo.com'.lower() for e, _, _ in owners):
            print("  ..   note: amirrza2000@yahoo.com is NOT an owner here")
            print("       (the login page pre-fills it, but the DB decides who gets in)")
        print("  OK   account list printed — pick your email, or (re)set your password with:")
        print("       sudo /opt/nexa/scripts/reset-admin.sh <email> '<password>'")
finally:
    db.close()
PY
else
  bad "database not found at $DB"
fi

hr "Done"
echo "If everything above is OK but the site still fails in the browser, the problem is"
echo "the browser cache: open an Incognito window, or DevTools → Application → Storage → Clear."
