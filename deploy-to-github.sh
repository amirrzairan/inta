#!/usr/bin/env bash
# Build a GitHub repo for Nexa, push, and tag a release.
# Usage: ./deploy-to-github.sh <github-username> [repo-name] [tag]
set -euo pipefail

USER_NAME="${1:-}"
REPO_NAME="${2:-inta}"
TAG="${3:-v1.1.0}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v gh >/dev/null; then echo "Install GitHub CLI: https://cli.github.com" >&2; exit 1; fi
gh auth status >/dev/null 2>&1 || { echo "gh not authenticated — run: gh auth login" >&2; exit 1; }
if [[ -z "$USER_NAME" ]]; then echo "Usage: ./deploy-to-github.sh <github-username> [repo-name] [tag]" >&2; exit 1; fi

REMOTE_URL="https://github.com/$USER_NAME/$REPO_NAME.git"

if ! gh repo view "$USER_NAME/$REPO_NAME" >/dev/null 2>&1; then
  echo "==> Creating repository $USER_NAME/$REPO_NAME"
  gh repo create "$USER_NAME/$REPO_NAME" --public --description "Nexa Social Suite — unified social media management (Instagram, WhatsApp, Telegram) with AI automation"
else
  echo "==> Repository $USER_NAME/$REPO_NAME already exists"
fi

echo "==> Pushing to $REMOTE_URL"
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REMOTE_URL"
else
  git remote add origin "$REMOTE_URL"
fi
git push -u origin HEAD

echo "==> Tagging $TAG"
if git rev-parse "$TAG" >/dev/null 2>&1; then
  echo "Tag $TAG already exists locally — skipping"
else
  git tag -a "$TAG" -m "Nexa Social Suite $TAG"
fi
git push origin "$TAG"

echo "==> Triggered workflows:"
gh run list --limit 5 || true
echo ""
echo "Release: https://github.com/$USER_NAME/$REPO_NAME/releases/tag/$TAG"
