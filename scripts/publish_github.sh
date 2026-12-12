#!/usr/bin/env bash
# One-shot publish. Needs: gh logged in as aivaynhi1999-png (gh auth login). Publishes PUBLIC repo + GitHub Pages ($0).
set -euo pipefail
cd "$(dirname "$0")/.."
gh repo create aivaynhi1999-png/pi-pioneer-toolkit --public --source=. --remote=origin --push 2>/dev/null || { git remote add origin https://github.com/aivaynhi1999-png/pi-pioneer-toolkit.git 2>/dev/null || true; git push -u origin main; }
# enable Pages with Actions as source
gh api -X POST repos/aivaynhi1999-png/pi-pioneer-toolkit/pages -f build_type=workflow 2>/dev/null || gh api -X PUT repos/aivaynhi1999-png/pi-pioneer-toolkit/pages -f build_type=workflow
echo "Pages enabled -> https://aivaynhi1999-png.github.io/pi-pioneer-toolkit/ (first deploy takes ~1-2 min)"
