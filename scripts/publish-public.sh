#!/usr/bin/env bash
# Pushes the public/ folder (public.json, index.html, scene.js, art/) to the
# "ripple-river" GitHub repo for GitHub Pages. Nothing outside public/ is
# ever touched by this script.
#
# One-time setup:
#   1. Create an empty public GitHub repo, e.g. yourname/ripple-river.
#   2. Create a GitHub token scoped to ONLY that repo (fine-grained token,
#      contents: read and write), and export it:
#        export RIPPLE_PUBLISH_TOKEN=ghp_xxx
#   3. export RIPPLE_PUBLIC_REPO=yourname/ripple-river
#   4. In the repo's Settings > Pages, set source to the gh-pages branch
#      (this script pushes to gh-pages).
#
# Run this after a heartbeat whenever public.json has changed.
set -euo pipefail

: "${RIPPLE_PUBLIC_REPO:?set RIPPLE_PUBLIC_REPO=yourname/ripple-river}"
: "${RIPPLE_PUBLISH_TOKEN:?set RIPPLE_PUBLISH_TOKEN to a repo-scoped token}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PUBLIC_DIR="$ROOT/public"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

git clone --depth 1 --branch gh-pages \
  "https://x-access-token:${RIPPLE_PUBLISH_TOKEN}@github.com/${RIPPLE_PUBLIC_REPO}.git" \
  "$WORK" 2>/dev/null || {
    git clone --depth 1 "https://x-access-token:${RIPPLE_PUBLISH_TOKEN}@github.com/${RIPPLE_PUBLIC_REPO}.git" "$WORK"
    git -C "$WORK" checkout --orphan gh-pages
    git -C "$WORK" rm -rf . >/dev/null 2>&1 || true
  }

# Only ever copy from public/. Never the agent's SOUL.md, memory, or config.
rsync -a --delete --exclude ".git" "$PUBLIC_DIR"/ "$WORK"/

cd "$WORK"
git add -A
if git diff --cached --quiet; then
  echo "nothing changed, not pushing"
  exit 0
fi
git -c user.email="ripple@localhost" -c user.name="Ripple" commit -m "update: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push origin gh-pages
echo "published to https://$(cut -d/ -f1 <<< "$RIPPLE_PUBLIC_REPO").github.io/$(cut -d/ -f2 <<< "$RIPPLE_PUBLIC_REPO")/"
