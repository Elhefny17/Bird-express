export type Lang = "ar" | "en" | "fr";
export const LANGS: { id: Lang; name: string }[] = [
  { id: "ar", name: "العربية" },
  { id: "en", name: "English" },
  { id: "fr", name: "Français" },
];
type T3 = [string, string, string];
const S: Record<string, T3> = {
  start: ["ابدأ", "Start", "Démarrer"],
  rate: ["قيّمنا", "Rate us", "Évaluer"],
  store: ["المتجر", "Store", "Boutique"],
  birds: ["الطيور", "Birds", "Oiseaux"],
  house: ["البيت", "House", "Maison"],
  buyCoins: ["شراء عملات", "Buy Coins", "Acheter des pièces"],
  watchAd: ["مشاهدة إعلان", "Watch Ad", "Voir une pub"],
  free: ["مجاني", "Free", "Gratuit"],
  select: ["اختيار", "Select", "Choisir"],
  selected: ["مُختار", "Selected", "Choisi"],
  buy: ["شراء", "Buy", "Acheter"],
  notEnough: ["عملات غير كافية", "Not enough coins", "Pas assez de pièces"],
  soon: ["قريبًا", "Coming soon", "Bientôt"],
  bought: ["تم الشراء ✔", "Purchased ✔", "Acheté ✔"],
  testBought: ["تجريبي: تم مجانًا ✔", "Test: given free ✔", "Test : offert ✔"],
  testNote: ["وضع تجريبي: الدفع والإعلانات وهمية", "Test mode: payments and ads are fake", "Mode test : paiements et pubs factices"],
  adWait: ["جاري تشغيل الإعلان...", "Playing ad...", "Pub en cours..."],
  reward: ["+50 عملة", "+50 coins", "+50 pièces"],
  coffee: ["اشترِ لي قهوة", "Buy me a coffee", "Offrez-moi un café"],
  supportMsg: ["ادعم تطوير اللعبة ❤️", "Support the game's development ❤️", "Soutenez le développement du jeu ❤️"],
  copy: ["نسخ", "Copy", "Copier"],
  copied: ["تم النسخ ✔", "Copied ✔", "Copié ✔"],
};
const IDX: Record<Lang, number> = { ar: 0, en: 1, fr: 2 };
let lang: Lang = "ar";
try {
  const v = localStorage.getItem("skytaxi_lang");
  if (v === "ar" || v === "en" || v === "fr") lang = v;
} catch (_) { /* ignore */ }
export function t(k: string): string { const a = S[k]; return a ? a[IDX[lang]] : k; }
export function tr(a: T3): string { return a[IDX[lang]]; }
export function getLang(): Lang { return lang; }
export function setLang(l: Lang) {
  lang = l;
  try { localStorage.setItem("skytaxi_lang", l); } catch (_) { /* ignore */ }
}
