#!/usr/bin/env bash
# Update Nexa in place: backup → fetch → pip install → restart → health check.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/nexa}"
cd "$APP_DIR"

echo "==> Backup"
BACKUP="$APP_DIR/data/backups/nexa-$(date +%Y%m%d-%H%M%S).tar.gz"
mkdir -p "$APP_DIR/data/backups"
tar -czf "$BACKUP" -C "$APP_DIR" data 2>/dev/null || true
echo "Backup: $BACKUP"

echo "==> Fetch latest code"
git fetch origin
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
git reset --hard "origin/$BRANCH"

echo "==> Update dependencies"
"$APP_DIR/.venv/bin/pip" install -r "$APP_DIR/requirements.txt"

echo "==> Restart service"
systemctl restart nexa

echo "==> Health check"
sleep 3
for i in 1 2 3 4 5; do
  if curl -fsS http://127.0.0.1:8080/healthz >/dev/null; then
    echo "OK — nexa is healthy"
    exit 0
  fi
  sleep 2
done
echo "WARNING: health check failed — inspect: journalctl -u nexa -n 100" >&2
exit 1
