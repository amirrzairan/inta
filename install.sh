#!/usr/bin/env bash
# =============================================================================
# Nexa Social Suite — Ubuntu/Debian installer (systemd + Nginx + Let's Encrypt)
# Usage:  sudo ./install.sh yourdomain.com admin@yourdomain.com
# =============================================================================
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
APP_DIR="${APP_DIR:-/opt/nexa}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ $EUID -ne 0 ]]; then echo "Run as root (sudo)" >&2; exit 1; fi
if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Usage: sudo ./install.sh <domain> <email-for-letsencrypt>" >&2
  exit 1
fi

echo "==> Installing OS packages"
apt-get update
apt-get install -y python3 python3-venv python3-pip nginx certbot python3-certbot-nginx ufw rsync curl

echo "==> Creating nexa system user"
id -u nexa &>/dev/null || useradd -r -m -s /usr/sbin/nologin nexa

echo "==> Deploying app to $APP_DIR"
mkdir -p "$APP_DIR"
if [[ "$REPO_DIR" != "$APP_DIR" ]]; then
  rsync -a --delete \
    --exclude '.git' --exclude 'data' --exclude '.venv' --exclude 'node_modules' --exclude '.env' \
    "$REPO_DIR/" "$APP_DIR/"
else
  echo "Source is already $APP_DIR — skipping file sync"
fi
chown -R nexa:nexa "$APP_DIR"

echo "==> Creating Python venv & installing dependencies"
python3 -m venv "$APP_DIR/.venv"
"$APP_DIR/.venv/bin/pip" install --upgrade pip
"$APP_DIR/.venv/bin/pip" install -r "$APP_DIR/requirements.txt"

echo "==> Generating .env (random secrets)"
if [[ ! -f "$APP_DIR/.env" ]]; then
  ADMIN_PASSWORD="$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-16)!"
  JWT_SECRET="$(openssl rand -hex 48)"
  FERNET_KEY="$(openssl rand -base64 32 | tr '+/' '-_')=="
  cat > "$APP_DIR/.env" <<EOF
HOST=127.0.0.1
PORT=8080
DATABASE_URL=sqlite:///$APP_DIR/data/nexa.db
BASE_URL=https://$DOMAIN
JWT_SECRET=$JWT_SECRET
FERNET_KEY=$($APP_DIR/.venv/bin/python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())")
ADMIN_EMAIL=admin@$DOMAIN
ADMIN_PASSWORD=$ADMIN_PASSWORD
ADMIN_NAME=Owner
EOF
  echo "Admin login: admin@$DOMAIN / $ADMIN_PASSWORD  (CHANGE AFTER FIRST LOGIN)"
fi
chown nexa:nexa "$APP_DIR/.env"
chmod 600 "$APP_DIR/.env"

mkdir -p "$APP_DIR/data" "$APP_DIR/data/media"
chown -R nexa:nexa "$APP_DIR/data"

echo "==> Installing systemd units"
cp "$APP_DIR/deploy/nexa.service" /etc/systemd/system/nexa.service
cp "$APP_DIR/deploy/nexa-bridge.service" /etc/systemd/system/nexa-bridge.service
sed -i "s|/opt/nexa|$APP_DIR|g" /etc/systemd/system/nexa.service /etc/systemd/system/nexa-bridge.service
systemctl daemon-reload
systemctl enable --now nexa

echo "==> Configuring Nginx (HTTP first, cert via certbot)"
cp "$APP_DIR/deploy/nginx-host.conf" /etc/nginx/sites-available/nexa
sed -i "s|server_name _;|server_name $DOMAIN;|g" /etc/nginx/sites-available/nexa
ln -sf /etc/nginx/sites-available/nexa /etc/nginx/sites-enabled/nexa
# Temporarily serve HTTP-only until cert exists
python3 - "$DOMAIN" <<'PY'
import re, sys, pathlib
p = pathlib.Path("/etc/nginx/sites-available/nexa")
text = p.read_text()
text = re.sub(r"listen 443 ssl;.*?(?=\n})", "", text, flags=re.S)
text = re.sub(r"server \{[^}]*return 301 https[^}]*\}", "", text, flags=re.S)
p.write_text(text)
PY
systemctl reload nginx
certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect
cp "$APP_DIR/deploy/nginx-host.conf" /etc/nginx/sites-available/nexa
sed -i "s|server_name _;|server_name $DOMAIN;|g" /etc/nginx/sites-available/nexa
systemctl reload nginx

echo "==> Configuring UFW firewall"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo ""
echo "============================================================"
echo " Nexa Social Suite installed."
echo "   URL:   https://$DOMAIN"
echo "   Logs:  journalctl -u nexa -f"
echo "   Update: sudo $APP_DIR/update.sh"
echo "============================================================"
