#!/bin/bash
S=src/storeData.ts
case "$1" in
  unlock) sed -i 's/export const UNLOCK_ALL = false;/export const UNLOCK_ALL = true;/; s/export const TEST_MODE = false;/export const TEST_MODE = true;/' $S
          echo "🔓 الوضع التجريبي كله: كل الطيور والبيوت مفتوحة، والدفع والإعلانات وهمية";;
  lock)   sed -i 's/export const UNLOCK_ALL = true;/export const UNLOCK_ALL = false;/' $S
          echo "🔒 المتجر مقفول (ما عدا المجاني). افتح اللعبة وفي آخر الرابط #reset مرة واحدة عشان تتمسح المشتريات القديمة";;
  live)   sed -i 's/export const UNLOCK_ALL = true;/export const UNLOCK_ALL = false;/; s/export const TEST_MODE = true;/export const TEST_MODE = false;/' $S
          echo "🛒 وضع النشر: مفيش حاجة مجانية بالدولار ولا إعلانات وهمية";;
  *) echo "الاستخدام: bash tools/store.sh unlock | lock | live";;
esac
grep -n "UNLOCK_ALL =\|TEST_MODE =" $S
