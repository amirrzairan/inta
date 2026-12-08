#!/usr/bin/env bash
# ARST auto-update — poll origin/main; deploy when it moved (backup → reset → deps → restart → health).
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/nexa}"
BRANCH="${BRANCH:-main}"
LOCK=/var/lock/arst-auto-update.lock
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:8080/healthz}"

log() { logger -t arst-auto-update "$*"; echo "[arst-auto-update] $*"; }

exec 9>"$LOCK"
if ! flock -n 9; then
  log "another instance is running — skip"
  exit 0
fi

cd "$APP_DIR"
git fetch origin "$BRANCH" --quiet
LOCAL="$(git rev-parse HEAD)"
REMOTE="$(git rev-parse "origin/$BRANCH")"

if [ "$LOCAL" = "$REMOTE" ]; then
  exit 0
fi
log "update available: ${LOCAL:0:7} -> ${REMOTE:0:7}"

BACKUP="$APP_DIR/data/backups/nexa-auto-$(date +%Y%m%d-%H%M%S).tar.gz"
mkdir -p "$APP_DIR/data/backups"
tar -czf "$BACKUP" -C "$APP_DIR" data 2>/dev/null || true
log "backup: $BACKUP"

git reset --hard "origin/$BRANCH"

if ! git diff --quiet "$LOCAL" "$REMOTE" -- requirements.txt; then
  log "requirements.txt changed — installing dependencies"
  "$APP_DIR/.venv/bin/pip" install -r "$APP_DIR/requirements.txt"
fi

systemctl restart nexa

for i in $(seq 1 15); do
  sleep 2
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    log "OK — healthy after update to ${REMOTE:0:7}"
    exit 0
  fi
done
log "ERROR — health check failed after update; inspect: journalctl -u nexa -n 100"
exit 1
