#!/bin/bash
npx esbuild src/main.ts --bundle --external:@babylonjs/* --outfile=/tmp/chk.js --log-level=warning && echo "✅ الكود سليم"
