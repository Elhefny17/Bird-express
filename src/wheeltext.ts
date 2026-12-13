// نصوص عجلة الحظ بالترتيب: عربي، إنجليزي، فرنسي، صيني، روسي، ألماني، إيطالي
const LG = ["ar", "en", "fr", "zh", "ru", "de", "it"];
const T: Record<string, string[]> = {
  title: ["🎡 عجلة الحظ", "🎡 Lucky Wheel", "🎡 Roue de la chance", "🎡 幸运转盘", "🎡 Колесо удачи", "🎡 Glücksrad", "🎡 Ruota della fortuna"],
  free: ["لفات مجانية اليوم", "Free spins today", "Tours gratuits aujourd'hui", "今日免费次数", "Бесплатных вращений сегодня", "Gratis-Drehungen heute", "Giri gratis oggi"],
  spin: ["لف!", "SPIN!", "TOURNER !", "转动！", "КРУТИТЬ!", "DREHEN!", "GIRA!"],
  adspin: ["لف مقابل إعلان 📺", "Spin for an ad 📺", "Tourner avec une pub 📺", "看广告转动 📺", "Крутить за рекламу 📺", "Drehen mit Werbung 📺", "Gira con annuncio 📺"],
  online: ["يتطلب اتصال بالإنترنت", "Internet connection required", "Connexion Internet requise", "需要联网", "Требуется интернет", "Internetverbindung erforderlich", "Connessione Internet richiesta"],
  noad: ["الإعلان غير متاح الآن", "Ad not available now", "Pub indisponible", "广告暂不可用", "Реклама недоступна", "Werbung nicht verfügbar", "Annuncio non disponibile"],
  win: ["مبروك!", "Congratulations!", "Félicitations !", "恭喜！", "Поздравляем!", "Glückwunsch!", "Complimenti!"],
  coins: ["عملة", "coins", "pièces", "金币", "монет", "Münzen", "monete"],
  bird: ["طائر جديد", "New bird", "Nouvel oiseau", "新鸟", "Новая птица", "Neuer Vogel", "Nuovo uccello"],
  close: ["إغلاق", "Close", "Fermer", "关闭", "Закрыть", "Schließen", "Chiudi"],
  wait: ["لحظة...", "One moment...", "Un instant...", "请稍候...", "Минуту...", "Einen Moment...", "Un attimo..."],
};
export function wt(k: string): string {
  let l = "ar";
  try { l = localStorage.getItem("skytaxi_lang") || "ar"; } catch (_) { /* skip */ }
  const i = LG.indexOf(l), a = T[k] || [k];
  return a[i < 0 ? 1 : i] || a[1] || a[0];
}
