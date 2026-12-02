#!/bin/bash
S=src/storeData.ts
for k in UNLOCK_ALL TEST_MODE; do grep -q "export const $k = " $S || echo "export const $k = false;" >> $S; done
case "$1" in
  test) sed -i 's/UNLOCK_ALL = false/UNLOCK_ALL = true/; s/TEST_MODE = false/TEST_MODE = true/' $S
        echo "🧪 الوضع التجريبي شغّال: كل الطيور والبيوت مفتوحة، والدفع والإعلانات وهمية";;
  off)  sed -i 's/UNLOCK_ALL = true/UNLOCK_ALL = false/; s/TEST_MODE = true/TEST_MODE = false/' $S
        echo "🔒 الوضع الحقيقي: مفيش حاجة مفتوحة غير المجاني";;
  *) echo "الاستخدام: bash tools/store.sh test | off";;
esac
grep -n "UNLOCK_ALL =\|TEST_MODE =" $S
