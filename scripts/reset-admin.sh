#!/usr/bin/env bash
# =============================================================================
# Nexa Social Suite — reset/recover the owner account on a running server.
#
# Usage:
#   sudo ./scripts/reset-admin.sh <email>                 # generates a random password
#   sudo ./scripts/reset-admin.sh <email> 'new-password'  # uses the given password
#   sudo ./scripts/reset-admin.sh <email> --create        # create an owner if none exists
#
# It talks directly to the SQLite database at $NEXA_DB (default /opt/nexa/data/nexa.db).
# The same PBKDF2-SHA256 format as app/seed.py is produced (pbkdf2_sha256$240000$<salt>$<dk>).
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/nexa}"
DB_PATH="${NEXA_DB:-$APP_DIR/data/nexa.db}"
EMAIL="${1:-}"
ARG2="${2:-}"

if [[ $EUID -ne 0 && "${NEXA_ALLOW_NONROOT:-}" != "1" ]]; then echo "Run as root (sudo)" >&2; exit 1; fi
if [[ -z "$EMAIL" ]]; then
  echo "Usage: sudo $0 <email> [new-password|--create]" >&2
  exit 1
fi
if [[ ! -f "$DB_PATH" ]]; then
  echo "!! Database not found: $DB_PATH" >&2
  echo "!! Set NEXA_DB=/path/to/nexa.db if your data lives elsewhere." >&2
  exit 1
fi

python3 - "$DB_PATH" "$EMAIL" "$ARG2" <<'PY'
import hashlib
import hmac
import secrets
import sqlite3
import sys
from datetime import datetime, timezone

db_path, email, arg2 = sys.argv[1], sys.argv[2].strip().lower(), sys.argv[3]

random_password = arg2 == "" or arg2 == "--create"
new_password = "" if random_password else arg2
if random_password:
    # URL-safe, 20 chars, no ambiguous look-alikes
    alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
    new_password = "".join(secrets.choice(alphabet) for _ in range(20))

salt = secrets.token_bytes(16)
dk = hashlib.pbkdf2_hmac("sha256", new_password.encode(), salt, 240_000)
pw_hash = f"pbkdf2_sha256$240000${salt.hex()}${dk.hex()}"

db = sqlite3.connect(db_path)
db.row_factory = sqlite3.Row
try:
    row = db.execute("SELECT id, role, is_active FROM users WHERE lower(email) = ?", (email,)).fetchone()
    if row:
        db.execute(
            "UPDATE users SET password_hash = ?, is_active = 1, invite_token = NULL, invite_expires = NULL WHERE id = ?",
            (pw_hash, row["id"]),
        )
        action = "updated"
        role = row["role"]
    else:
        # created_at has only a client-side (ORM) default, so raw SQL must set it;
        # match SQLAlchemy's naive-UTC format: YYYY-MM-DD HH:MM:SS.ffffff
        now = datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S.%f')
        db.execute(
            "INSERT INTO users (email, name, password_hash, role, is_active, avatar_color, created_at) VALUES (?, ?, ?, 'owner', 1, '#6366f1', ?)",
            (email, email.split("@")[0], pw_hash, now),
        )
        action = "created"
        role = "owner"
    db.commit()
    print(f"OK: admin account {action}")
    print(f"    email:    {email}")
    print(f"    role:     {role}")
    print(f"    password: {new_password}")
    if random_password:
        print("    (random password generated — store it somewhere safe, then log in and change it)")
finally:
    db.close()
PY

echo "==> Securing database ownership (service user)"
SERVICE_USER="${NEXA_SERVICE_USER:-nexa}"
DB_DIR="$(dirname "$DB_PATH")"
if id "$SERVICE_USER" >/dev/null 2>&1; then
  chown "$SERVICE_USER":"$SERVICE_USER" "$DB_PATH" 2>/dev/null || true
  for f in "$DB_PATH-wal" "$DB_PATH-shm" "$DB_PATH-journal"; do
    [ -f "$f" ] && chown "$SERVICE_USER":"$SERVICE_USER" "$f" || true
  done
  chmod 660 "$DB_PATH" 2>/dev/null || true
fi

echo "==> Restarting nexa service"
systemctl restart nexa 2>/dev/null || echo "(nexa service restart skipped — not managed by systemd here)"
