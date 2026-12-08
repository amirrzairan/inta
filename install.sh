#!/usr/bin/env bash
# =============================================================================
# Nexa Social Suite — Ubuntu/Debian installer (systemd + Nginx + Let's Encrypt)
# Usage:  sudo ./install.sh insta.amirrezasalehi.ir admin@insta.amirrezasalehi.ir
# =============================================================================
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
APP_DIR="${APP_DIR:-/opt/nexa}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

export DEBIAN_FRONTEND=noninteractive

# Clear, actionable error instead of an unexplained abort.
trap 'echo "" >&2; echo "!! Installation failed at: ${BASH_COMMAND}" >&2; echo "!! Check the output above. Common fixes: sudo nginx -t · sudo systemctl status nginx · sudo ss -ltnp | grep -E \":80|:443\"" >&2' ERR

if [[ $EUID -ne 0 ]]; then echo "Run as root (sudo)" >&2; exit 1; fi
if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Usage: sudo ./install.sh <domain> <email-for-letsencrypt>" >&2
  exit 1
fi

# Refuse placeholder domains — a classic copy-paste failure that makes Certbot
# try to issue against someone else's site (wastes time, hits rate limits).
LOWER_DOMAIN="${DOMAIN,,}"
if [[ "$LOWER_DOMAIN" == *"yourdomain"* || "$LOWER_DOMAIN" == *"example.com"* \
   || "$LOWER_DOMAIN" == *"example.org"* || "$LOWER_DOMAIN" == *"example.net"* \
   || "$LOWER_DOMAIN" == "localhost" || "$LOWER_DOMAIN" == *"test.com"* ]]; then
  echo "!! '$DOMAIN' looks like a placeholder/example domain — Certbot would request a certificate for someone else's site." >&2
  echo "!! Pass YOUR real domain: sudo ./install.sh app.mycompany.com admin@mycompany.com" >&2
  echo "!! No domain yet? Point a (free) one at this server first, e.g. DuckDNS/No-IP, or see docs/DEPLOYMENT.md §1 for a local HTTP-only install." >&2
  exit 1
fi

# Warn (not block) if the A/AAAA records do not point at this server's public IP.
PUBLIC_IP="$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || true)"
if [[ -n "$PUBLIC_IP" ]]; then
  RESOLVED_A="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ' || true)"
  RESOLVED_AAAA="$(getent ahostsv6 "$DOMAIN" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ' || true)"
  if [[ "$RESOLVED_A" == *"$PUBLIC_IP"* ]]; then
    echo "DNS A record for $DOMAIN -> $PUBLIC_IP (this server) ✓"
  else
    echo "!! WARNING: A record for $DOMAIN is '${RESOLVED_A:-none}' but this server's public IP is $PUBLIC_IP." >&2
    echo "!! Certbot's HTTP-01 challenge will FAIL until DNS points here. AAAA: ${RESOLVED_AAAA:-none}" >&2
  fi
fi

# systemd is required — fail fast with a helpful message in Docker/WSL etc.
if ! command -v systemctl >/dev/null; then
  echo "!! systemctl not found — this installer targets systemd-based Ubuntu/Debian." >&2
  echo "!! Inside Docker use: docker compose up -d --build" >&2
  exit 1
fi

# Helper: make sure nginx is running even if it never started at package install.
nginx_up() {
  systemctl enable --now nginx >/dev/null 2>&1 || true
  if nginx -t; then
    systemctl reload-or-restart nginx
  else
    echo "!! nginx config test failed — fix the config and run: sudo nginx -t && sudo systemctl restart nginx" >&2
    return 1
  fi
}

echo "==> Installing OS packages"
apt-get update
apt-get install -y python3 python3-venv python3-pip nginx certbot python3-certbot-nginx ufw rsync curl openssl ca-certificates
# Fresh installs (or policy-rc.d in minimal images) may leave nginx stopped — make sure it is up.
systemctl enable --now nginx || true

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
# Optional offline wheelhouse committed to the repo (vendor/wheels) or provided via env var.
PIP_FLAGS=()
if [[ -d "$APP_DIR/vendor/wheels" ]]; then
  echo "Using offline wheelhouse at $APP_DIR/vendor/wheels"
  PIP_FLAGS=(--find-links "$APP_DIR/vendor/wheels" --no-index)
elif [[ -n "${NEXA_PIP_FIND_LINKS:-}" ]]; then
  echo "Using wheelhouse from NEXA_PIP_FIND_LINKS=$NEXA_PIP_FIND_LINKS"
  PIP_FLAGS=(--find-links "$NEXA_PIP_FIND_LINKS")
fi
"$APP_DIR/.venv/bin/pip" install "${PIP_FLAGS[@]}" -r "$APP_DIR/requirements.txt"

echo "==> Generating .env (random secrets)"
if [[ ! -f "$APP_DIR/.env" ]]; then
  ADMIN_PASSWORD="$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-16)!"
  JWT_SECRET="$(openssl rand -hex 48)"
  FERNET_KEY="$($APP_DIR/.venv/bin/python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())")"
  cat > "$APP_DIR/.env" <<EOF
HOST=127.0.0.1
PORT=8080
DATABASE_URL=sqlite:///$APP_DIR/data/nexa.db
BASE_URL=https://$DOMAIN
JWT_SECRET=$JWT_SECRET
FERNET_KEY=$FERNET_KEY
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

echo "==> Waiting for the app to answer on 127.0.0.1:8080"
APP_OK=0
for _ in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:8080/healthz >/dev/null 2>&1; then APP_OK=1; break; fi
  sleep 2
done
if [[ "$APP_OK" != "1" ]]; then
  echo "!! App did not become healthy — inspect: journalctl -u nexa -n 80 --no-pager" >&2
  echo "!! Continuing anyway so TLS can still be issued (renew later after fixing the app)." >&2
else
  echo "App is healthy."
fi

echo "==> Configuring Nginx (HTTP first, then TLS via certbot)"
# Phase 1: HTTP-only site so the ACME HTTP-01 challenge can be served.
cat > /etc/nginx/sites-available/nexa <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    client_max_body_size 30m;

    location /.well-known/acme-challenge/ { root /var/www/certbot; }

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
mkdir -p /var/www/certbot
ln -sf /etc/nginx/sites-available/nexa /etc/nginx/sites-enabled/nexa
nginx_up

# Phase 2: issue certificate and switch to full HTTPS config.
certbot certonly --webroot -w /var/www/certbot -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL"
cp "$APP_DIR/deploy/nginx-host.conf" /etc/nginx/sites-available/nexa
sed -i "s|server_name _;|server_name $DOMAIN;|g" /etc/nginx/sites-available/nexa
sed -i "s|/etc/letsencrypt/live/nexa/|/etc/letsencrypt/live/$DOMAIN/|g" /etc/nginx/sites-available/nexa
nginx_up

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
