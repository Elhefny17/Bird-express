#!/bin/bash
npx esbuild src/main.ts --bundle --external:@babylonjs/* --outfile=/tmp/chk.js --log-level=warning && git add -A && git commit -qm "${1:-checkpoint}" && echo "✅ اتحفظ"
