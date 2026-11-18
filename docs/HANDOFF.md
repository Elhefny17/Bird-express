# Sky Taxi - ملخص المشروع
Stack: Babylon.js + Vite + TypeScript, Codespaces, يتلعب على الموبايل (وضع عرضي).
تشغيل: npm run dev (Port 5173 Public). المستخدم بيشتغل من الموبايل، ومش بيحب سكريبتات كاملة: باتشات صغيرة بنسخة احتياطية.
## الملفات
src/main.ts (الطائر والتحكم) | src/city.ts (مدينة لا نهائية بالـ streaming) | src/layout.ts (المناطق والبحيرات)
src/sky.ts (سما HDR/JPG) | src/clouds.ts | src/menu.ts + i18n.ts + save.ts + storeData.ts (الصفحة الرئيسية والمتجر ar/en/fr)
public/models (city, birds, people, vehicles, nests, egg) | public/audio | public/sky | public/ui/store
tools/scan_assets.py (فحص الموديلات)
## شغال
تحكم الطيران (عصا + شريط ارتفاع + إمالة هاتف) | مدينة بأحياء وتصادم المباني | قائمة وسماء نهار/ليل | متجر برصيد محفوظ (TEST_MODE=true)
## لسه
- تصادم بيت الطائر (ما عدا الباب والنافذة) | شكل الحديقة والماية الواقعي
- فحص الطيور (تمشي وتطير؟) وربط الطائر المختار بالطيران | زرار القهوة (PayPal وUSDT/BTC/BNB/ETH/SOL، العناوين بعد انتهاء اللعبة)
- اللعبة نفسها: زبون وأسهم وأجر 50 ومضاعفة بإعلان | زرار البيضة | سيارات وإشارات وناس وحيوانات وقطارات | الصوت حسب المصدر
