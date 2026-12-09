#!/bin/sh
# usage: scripts/set-ca.sh 0xTOKEN [https://x.com/handle]
# Writes the token CA (and optionally the X link) into brand.js, bumps the cache key and deploys to Cloudflare.
set -e; cd "$(dirname "$0")/.."
sed -i '' "s|ca:'[^']*'|ca:'$1'|" public/brand.js
if [ -n "$2" ]; then sed -i '' "s|x:'[^']*'|x:'$2'|" public/brand.js; fi
V=$(date +%s)
sed -i '' "s/?v=[0-9]*/?v=$V/g" public/*.html
npx wrangler deploy
git add -A && git commit -qm "Token CA $1" && git push -q
