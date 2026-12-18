export type Lang = "ar" | "en" | "fr" | "zh" | "ru" | "de" | "it";
export const LANGS: { id: Lang; name: string }[] = [
  { id: "ar", name: "العربية" }, { id: "en", name: "English" }, { id: "fr", name: "Français" },
  { id: "zh", name: "中文" }, { id: "ru", name: "Русский" }, { id: "de", name: "Deutsch" }, { id: "it", name: "Italiano" },
];
// الترتيب: ar, en, fr, zh, ru, de, it
const S: Record<string, string[]> = {
  start: ["ابدأ", "Start", "Démarrer", "开始", "Старт", "Start", "Inizia"],
  rate: ["قيّمنا", "Rate us", "Évaluer", "给我们评分", "Оценить", "Bewerten", "Valutaci"],
  store: ["المتجر", "Store", "Boutique", "商店", "Магазин", "Shop", "Negozio"],
  birds: ["الطيور", "Birds", "Oiseaux", "鸟类", "Птицы", "Vögel", "Uccelli"],
  house: ["البيت", "House", "Maison", "房屋", "Дом", "Haus", "Casa"],
  buyCoins: ["شراء عملات", "Buy Coins", "Acheter des pièces", "购买金币", "Купить монеты", "Münzen kaufen", "Compra monete"],
  watchAd: ["مشاهدة إعلان", "Watch Ad", "Voir une pub", "观看广告", "Смотреть рекламу", "Werbung ansehen", "Guarda un annuncio"],
  free: ["مجاني", "Free", "Gratuit", "免费", "Бесплатно", "Kostenlos", "Gratis"],
  select: ["اختيار", "Select", "Choisir", "选择", "Выбрать", "Wählen", "Seleziona"],
  selected: ["مُختار", "Selected", "Choisi", "已选择", "Выбрано", "Gewählt", "Selezionato"],
  buy: ["شراء", "Buy", "Acheter", "购买", "Купить", "Kaufen", "Acquista"],
  notEnough: ["عملات غير كافية", "Not enough coins", "Pas assez de pièces", "金币不足", "Недостаточно монет", "Nicht genug Münzen", "Monete insufficienti"],
  soon: ["قريبًا", "Coming soon", "Bientôt", "即将推出", "Скоро", "Demnächst", "Prossimamente"],
  bought: ["تم الشراء ✔", "Purchased ✔", "Acheté ✔", "购买成功 ✔", "Куплено ✔", "Gekauft ✔", "Acquistato ✔"],
  testBought: ["تجريبي: تم مجانًا ✔", "Test: given free ✔", "Test : offert ✔", "测试：免费获得 ✔", "Тест: бесплатно ✔", "Test: gratis ✔", "Test: gratis ✔"],
  testNote: ["وضع تجريبي: الدفع والإعلانات وهمية", "Test mode: payments and ads are fake", "Mode test : paiements et pubs factices", "测试模式：支付和广告均为模拟", "Тестовый режим: платежи и реклама ненастоящие", "Testmodus: Zahlungen und Werbung sind simuliert", "Modalità test: pagamenti e annunci simulati"],
  adWait: ["جاري تشغيل الإعلان...", "Playing ad...", "Pub en cours...", "正在播放广告...", "Реклама идёт...", "Werbung läuft...", "Annuncio in corso..."],
  reward: ["+50 عملة", "+50 coins", "+50 pièces", "+50 金币", "+50 монет", "+50 Münzen", "+50 monete"],
  coffee: ["دعم المطوّر ❤️", "Support the developer ❤️", "Soutenir le développeur ❤️", "支持开发者 ❤️", "Поддержать разработчика ❤️", "Entwickler unterstützen ❤️", "Supporta lo sviluppatore ❤️"],
  supportMsg: ["ادعم تطوير اللعبة ❤️", "Support the game's development ❤️", "Soutenez le développement du jeu ❤️", "支持游戏开发 ❤️", "Поддержите разработку игры ❤️", "Unterstütze die Entwicklung des Spiels ❤️", "Sostieni lo sviluppo del gioco ❤️"],
  copy: ["نسخ", "Copy", "Copier", "复制", "Копировать", "Kopieren", "Copia"],
  copied: ["تم النسخ ✔", "Copied ✔", "Copié ✔", "已复制 ✔", "Скопировано ✔", "Kopiert ✔", "Copiato ✔"],
};
const IDX: Record<Lang, number> = { ar: 0, en: 1, fr: 2, zh: 3, ru: 4, de: 5, it: 6 };
let lang: Lang = "ar";
try {
  const v = localStorage.getItem("skytaxi_lang");
  if (v && v in IDX) lang = v as Lang;
} catch (_) { /* ignore */ }
export function t(k: string): string { const a = S[k]; return a ? (a[IDX[lang]] || a[1]) : k; }
export function tr(a: string[]): string { return a[IDX[lang]] || a[1] || a[0]; }
export function getLang(): Lang { return lang; }
export function setLang(l: Lang) {
  lang = l;
  try { localStorage.setItem("skytaxi_lang", l); } catch (_) { /* ignore */ }
}
