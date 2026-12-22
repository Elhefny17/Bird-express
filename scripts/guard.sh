#!/usr/bin/env bash
# حارس المدينة الأصلية: save يسجل البصمة ، check يقارن
set -euo pipefail
LIST=docs/city.sha256
files() { { echo src/city.ts; echo src/layout.ts; echo src/roofs.ts; find public/models -type f; } | LC_ALL=C sort; }
case "${1:-check}" in
  save)  files | tr '\n' '\0' | xargs -0 sha256sum > "$LIST"; echo "✅ اتسجلت بصمة $(wc -l < "$LIST") ملف" ;;
  check) if sha256sum --quiet -c "$LIST" && diff <(files) <(cut -c67- "$LIST") >/dev/null; then
           echo "✅ المدينة الأصلية زي ما هي"
         else echo "❌ المدينة الأصلية اتغيرت"; exit 1; fi ;;
esac
