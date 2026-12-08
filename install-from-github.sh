#!/usr/bin/env bash
# Install/update Nexa from GitHub (or local clone) on Ubuntu/Debian.
# Usage: sudo ./install-from-github.sh <domain> <email> [git-url]
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
GIT_URL="${3:-https://github.com/amirrzairan/inta.git}"
APP_DIR="${APP_DIR:-/opt/nexa}"

if [[ $EUID -ne 0 ]]; then echo "Run as root (sudo)" >&2; exit 1; fi
if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Usage: sudo ./install-from-github.sh <domain> <email> [git-url]" >&2
  exit 1
fi

apt-get update
apt-get install -y git python3 python3-venv python3-pip nginx certbot python3-certbot-nginx ufw rsync curl

if [[ -d "$APP_DIR/.git" ]]; then
  echo "==> Updating existing Nexa at $APP_DIR"
  cd "$APP_DIR"
  git fetch origin
  git reset --hard origin/"$(git rev-parse --abbrev-ref HEAD)"
else
  echo "==> Cloning $GIT_URL to $APP_DIR"
  git clone "$GIT_URL" "$APP_DIR"
fi

# Delegate the rest to the regular installer (it syncs from the app dir)
export APP_DIR
bash "$APP_DIR/install.sh" "$DOMAIN" "$EMAIL"
