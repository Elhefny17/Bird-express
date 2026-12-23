#!/bin/bash
set -e
if [ ! -f src/loading.ts ] || [ ! -f src/main.ts ]; then echo "❌ شغّل الأمر من مجلد المشروع"; exit 1; fi
if grep -q "lgmove" src/loading.ts; then echo "⚠️ شاشة التحميل اتعدّلت قبل كده."; else
mkdir -p .backup_ui && cp src/loading.ts src/main.ts .backup_ui/
python3 - <<'PYEOF'
import sys
s = open("src/loading.ts", encoding="utf-8").read()
a = s.find("const ov = document.createElement")
b = s.find("document.body.appendChild(ov);")
if a < 0 or b < 0 or b < a:
    print("❌ مش لاقي كود شاشة التحميل في loading.ts. مفيش حاجة اتغيّرت."); sys.exit(1)
NEW = r'''const st = document.createElement("style");
st.textContent = "@keyframes lgmove{from{background-position:0 0,0 0}to{background-position:28px 0,0 0}}";
document.head.appendChild(st);
const ov = document.createElement("div");
ov.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100020;box-sizing:border-box;padding-bottom:11vh;" +
  "background:linear-gradient(rgba(5,14,30,.25),rgba(5,14,30,.7)),url(/ui/menu_bg.jpg) center/cover no-repeat,linear-gradient(#0b1730,#1b3a63);" +
  "display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:12px;color:#fff;font-family:sans-serif;transition:opacity .5s";
const title = document.createElement("div"); title.textContent = "🕊️ Bird Express";
title.style.cssText = "font-size:24px;font-weight:bold;letter-spacing:1px;text-shadow:0 2px 8px rgba(0,0,0,.8)";
const bar = document.createElement("div");
bar.style.cssText = "width:min(78vw,420px);height:20px;border-radius:12px;background:rgba(0,0,0,.45);border:2px solid rgba(255,255,255,.55);" +
  "box-shadow:0 4px 16px rgba(0,0,0,.55),inset 0 2px 5px rgba(0,0,0,.5);padding:2px;box-sizing:border-box;overflow:hidden";
const fill = document.createElement("div");
fill.style.cssText = "width:0%;height:100%;border-radius:9px;transition:width .25s;" +
  "background:repeating-linear-gradient(45deg,rgba(255,255,255,.3) 0 10px,rgba(255,255,255,0) 10px 20px),linear-gradient(90deg,#ff9800,#ffd54f);" +
  "background-size:28px 28px,100% 100%;animation:lgmove .8s linear infinite;box-shadow:0 0 10px rgba(255,179,0,.7)";
bar.appendChild(fill);
const pct = document.createElement("div"); pct.style.cssText = "font-size:15px;font-weight:bold;text-shadow:0 2px 6px rgba(0,0,0,.8)"; pct.textContent = txt() + " 0%";
ov.append(title, bar, pct);
'''
s = s[:a] + NEW + s[b:]
open("src/loading.ts", "w", encoding="utf-8").write(s)
print("✅ شاشة التحميل اتعدّلت")
PYEOF
fi
sed -i '/\/\/ DBG$/d' src/main.ts
if grep -q "dbg" src/main.ts; then echo "⚠️ لسه فيه dbg في main.ts: $(grep -n dbg src/main.ts | head -3)"; else echo "✅ العداد اتشال"; fi
