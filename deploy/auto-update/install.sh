#!/usr/bin/env bash
# One-command installer for the ARST auto-update timer. Usage: sudo bash deploy/auto-update/install.sh
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo: sudo bash deploy/auto-update/install.sh" >&2
  exit 1
fi

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
UNIT_DIR=/etc/systemd/system

install -m 0755 "$SRC_DIR/arst-auto-update.sh" /usr/local/bin/arst-auto-update.sh
install -m 0644 "$SRC_DIR/arst-auto-update.service" "$UNIT_DIR/arst-auto-update.service"
install -m 0644 "$SRC_DIR/arst-auto-update.timer" "$UNIT_DIR/arst-auto-update.timer"

systemctl daemon-reload
systemctl enable --now arst-auto-update.timer
systemctl list-timers arst-auto-update.timer --no-pager
cat <<'MSG'
Done. The server now checks origin/main every 5 minutes and deploys automatically.
- Watch logs:   journalctl -u arst-auto-update -f
- Run once now: sudo systemctl start arst-auto-update.service
- Disable:      sudo systemctl disable --now arst-auto-update.timer
MSG
