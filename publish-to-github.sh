#!/usr/bin/env bash
# Simple publish: push current branch + tag. No repo creation.
# Usage: ./publish-to-github.sh [tag]
set -euo pipefail

TAG="${1:-v1.1.0}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

git push -u origin HEAD
if ! git rev-parse "$TAG" >/dev/null 2>&1; then
  git tag -a "$TAG" -m "Nexa Social Suite $TAG"
fi
git push origin "$TAG"
echo "Pushed $(git branch --show-current) and tag $TAG"
