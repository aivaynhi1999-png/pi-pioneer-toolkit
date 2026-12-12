#!/usr/bin/env bash
# Daily refresh (safe, local only, publishes nothing): new snapshot -> tests -> rebuild dist/.
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/fetch_snapshot.js
node scripts/build.js
npm test --silent
echo "refresh OK $(date -Is)  -> upload dist/ (Cloudflare Pages deploys on push/upload)"
