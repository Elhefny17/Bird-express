#!/bin/bash
# بيفحص إن اللعبة جاهزة للنشر
S=src/storeData.ts; bad=0
grep -q "UNLOCK_ALL = true" $S && { echo "❌ UNLOCK_ALL شغّال (كل حاجة مفتوحة)"; bad=1; } || echo "✅ UNLOCK_ALL مقفول"
grep -q "TEST_MODE = true" $S && { echo "❌ TEST_MODE شغّال (الدفع والإعلانات وهمية)"; bad=1; } || echo "✅ TEST_MODE مقفول"
grep -rq "STORE_VER\|skytaxi_ver" src && { echo "❌ فيه كود مسح تلقائي للمشتريات، اشيله"; bad=1; } || echo "✅ مفيش كود مسح للمشتريات"
grep -q 'PLAY_URL = ""' $S && echo "⚠️ PLAY_URL فاضي (حط رابط اللعبة على Google Play)"
grep -q "SHOW_DONATE = true" $S && echo "⚠️ زرار القهوة ظاهر (Google Play ممكن يعترض: SHOW_DONATE = false)"
npx esbuild src/main.ts --bundle --external:@babylonjs/* --outfile=/tmp/chk.js --log-level=warning && echo "✅ الكود سليم" || bad=1
[ $bad = 0 ] && echo "🚀 جاهز للبناء" || echo "⛔ لسه فيه حاجة لازم تتصلّح"
