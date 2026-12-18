import { openWheel } from "./wheel";
import { wt } from "./wheeltext";
import type { Mode } from "./sky";
import { t, tr, getLang, setLang, LANGS } from "./i18n";
import type { Lang } from "./i18n";
import { save } from "./save";
import { BIRDS, HOUSES, COIN_PACKS, AD_REWARD, TEST_MODE, PLAY_URL, SHOW_DONATE, DONATE_PAYPAL_LINKS, DONATE_CRYPTO, UNLOCK_ALL } from "./storeData";
import type { Item } from "./storeData";

function el(tag: string, css = "", text = ""): HTMLElement {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}
const BTN = "border:none;border-radius:14px;font-weight:bold;color:#222;background:#ffb300;padding:11px 16px;font-size:16px;box-shadow:0 3px 10px rgba(0,0,0,.4)";
const GLASS = "background:rgba(0,0,0,.5);color:#fff;border:2px solid rgba(255,255,255,.5);border-radius:14px;padding:9px 14px;font-size:16px;font-weight:bold";
const fmt = (n: number) => n.toLocaleString("en");
const SAFE_T = "calc(12px + env(safe-area-inset-top))";
const SAFE_B = "calc(12px + env(safe-area-inset-bottom))";

export function showMenu(onMode: (m: Mode) => void) {
  let mode: Mode = "day";
  try { if (localStorage.getItem("skyMode") === "night") mode = "night"; } catch (_) { /* ignore */ }

  const ov = el("div",
    "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100;font-family:sans-serif;color:#fff;direction:ltr;" +
    "touch-action:manipulation;user-select:none;-webkit-user-select:none;" +
    "background:url(/ui/menu_bg.jpg) center/cover no-repeat,linear-gradient(#1b3a5c,#0b1a2c)");

  const title = el("div",
    "position:absolute;left:0;right:0;top:20%;text-align:center;font-size:44px;font-weight:bold;" +
    "text-shadow:0 3px 12px rgba(0,0,0,.6);display:none", "🕊️ Sky Taxi");
  const probe = new Image();
  probe.onerror = () => { title.style.display = "block"; };
  probe.src = "/ui/menu_bg.jpg";

  const coinBox = el("div", GLASS + ";position:absolute;left:12px;top:" + SAFE_T);
  const langBtn = el("button", GLASS + ";position:absolute;right:12px;top:" + SAFE_T, "🌐");
  const langMenu = el("div",
    "position:absolute;right:12px;top:calc(64px + env(safe-area-inset-top));display:none;flex-direction:column;gap:6px;z-index:5;max-height:calc(100vh - 80px);overflow:auto");

  const row = el("div",
    "position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);display:flex;align-items:center;justify-content:center;gap:16px");
  const round = (e: string) => el("button",
    "width:68px;height:68px;border-radius:50%;font-size:32px;border:4px solid transparent;background:rgba(255,255,255,.25)", e);
  const dayBtn = round("☀️");
  const nightBtn = round("🌙");
  const startBtn = el("button", BTN + ";padding:16px 34px;font-size:26px");
  row.append(dayBtn, startBtn, nightBtn);

  const rateBtn = el("button", GLASS + ";position:absolute;right:12px;bottom:" + SAFE_B);
  const storeBtn = el("button", GLASS + ";position:absolute;left:12px;bottom:" + SAFE_B);

  const panel = el("div",
    "position:absolute;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.78);display:none;overflow:auto;" +
    "padding:12px;box-sizing:border-box;z-index:10");

  const toastEl = el("div",
    "position:absolute;left:50%;bottom:90px;transform:translateX(-50%);background:rgba(0,0,0,.8);color:#fff;" +
    "padding:10px 18px;border-radius:12px;font-size:16px;display:none;z-index:20;text-align:center");
  let toastTimer: number | undefined;
  function toast(msg: string) {
    toastEl.textContent = msg;
    toastEl.style.display = "block";
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toastEl.style.display = "none"; }, 2200);
  }

  ov.append(title, coinBox, langBtn, langMenu, row, rateBtn, storeBtn, panel, toastEl);
  document.body.appendChild(ov);

  const coffeeBtn = el("button", GLASS + ";position:absolute;left:50%;transform:translateX(-50%);bottom:" + SAFE_B);
  if (!SHOW_DONATE) coffeeBtn.style.display = "none";
  const supportBox = el("div",
    "position:absolute;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.82);display:none;overflow:auto;" +
    "padding:12px;box-sizing:border-box;z-index:12");
  function renderSupport() {
    supportBox.innerHTML = "";
    supportBox.dir = getLang() === "ar" ? "rtl" : "ltr";
    const head = el("div", "display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;direction:ltr;gap:8px");
    const back = el("button", GLASS, "✕");
    back.onclick = () => { supportBox.style.display = "none"; };
    head.append(back, el("div", "font-size:20px;font-weight:bold;flex:1;text-align:center", t("coffee")), el("div", "width:44px"));
    supportBox.appendChild(head);
    supportBox.appendChild(el(
      "div",
      "white-space:pre-line;line-height:1.7;text-align:start;opacity:.95;margin:12px 4px 18px;font-size:14px",
      t("supportMsg")
    ));
    DONATE_PAYPAL_LINKS.forEach((p) => {
      const pp = el("button", BTN + ";width:100%;font-size:18px;margin-bottom:10px", p.label);
      pp.onclick = () => {
        window.open(p.url, "_blank", "noopener,noreferrer");
      };
      supportBox.appendChild(pp);
    });
    DONATE_CRYPTO.forEach((c) => {
      const card = el("div", "background:rgba(255,255,255,.12);border-radius:14px;padding:12px;margin-bottom:10px");
      card.appendChild(el("div", "font-size:17px;font-weight:bold", c.name + " (" + c.net + ")"));
      card.appendChild(el("div", "font-size:12px;opacity:.85;word-break:break-all;margin:6px 0;direction:ltr", c.addr));
      const b = el("button", BTN + ";padding:8px 14px;font-size:15px", t("copy"));
      b.onclick = () => {
        try {
          navigator.clipboard.writeText(c.addr).then(() => toast(t("copied") + " " + c.name + " " + c.net)).catch(() => toast(c.addr));
        } catch (e) { toast(c.addr); }
      };
      card.appendChild(b);
      supportBox.appendChild(card);
    });
  }
  coffeeBtn.addEventListener("click", () => { renderSupport(); supportBox.style.display = "block"; });
  ov.append(coffeeBtn, supportBox);

  // الوضع نهار/ليل
  function refreshMode() {
    dayBtn.style.borderColor = mode === "day" ? "#fff" : "transparent";
    dayBtn.style.opacity = mode === "day" ? "1" : "0.6";
    nightBtn.style.borderColor = mode === "night" ? "#fff" : "transparent";
    nightBtn.style.opacity = mode === "night" ? "1" : "0.6";
  }
  function choose(m: Mode) {
    mode = m;
    try { localStorage.setItem("skyMode", m); } catch (_) { /* ignore */ }
    onMode(m);
    refreshMode();
  }
  dayBtn.addEventListener("click", () => choose("day"));
  nightBtn.addEventListener("click", () => choose("night"));

  // اللغة
  function applyLang() {
    startBtn.textContent = "▶ " + t("start");
    rateBtn.textContent = "⭐ " + t("rate");
    coffeeBtn.textContent = t("coffee");
    storeBtn.textContent = "🛒 " + t("store");
    langMenu.innerHTML = "";
    LANGS.forEach((l) => {
      const b = el("button", GLASS + (l.id === getLang() ? ";background:#ffb300;color:#222" : ""), l.name);
      b.onclick = () => {
        setLang(l.id as Lang);
        langMenu.style.display = "none";
        applyLang();
        if (panel.style.display !== "none") renderStore();
      };
      langMenu.appendChild(b);
    });
  }
  langBtn.addEventListener("click", () => {
    langMenu.style.display = langMenu.style.display === "none" ? "flex" : "none";
  });

  function updateCoins() { coinBox.textContent = "🪙 " + fmt(save.coins()); }
  updateCoins();
  save.onChange(() => {
    updateCoins();
    if (panel.style.display !== "none") renderStore();
  });

  rateBtn.addEventListener("click", () => {
    if (PLAY_URL) window.open(PLAY_URL, "_blank");
    else toast(t("soon"));
  });

  // المتجر
  let view = "home";
  let inGame = false;
  function openStore() { view = "home"; panel.style.display = "block"; renderStore(); }
  storeBtn.addEventListener("click", openStore);
  (window as any).__storePanel = panel;
  (window as any).__openStore = () => {
    if (!inGame) { openStore(); return; }
    ov.style.display = "block"; ov.style.background = "none";
    Array.from(ov.children).forEach((c: any) => { if (c !== panel && c !== toastEl) c.style.visibility = "hidden"; });
    openStore();
  };

  function viewTitle(): string {
    if (view === "birds") return "🐦 " + t("birds");
    if (view === "houses") return "🏠 " + t("house");
    if (view === "coins") return "🪙 " + t("buyCoins");
    if (view === "ad") return "📺 " + t("watchAd");
    return "🛒 " + t("store");
  }

  function itemCard(kind: "bird" | "house", it: Item): HTMLElement {
    const c = el("div",
      "background:rgba(255,255,255,.12);border-radius:14px;padding:12px;margin-bottom:10px;display:flex;" +
      "align-items:center;justify-content:space-between;gap:10px");
    const info = el("div", "flex:1");
    info.appendChild(el("div", "font-size:18px;font-weight:bold", tr(it.name)));
    info.appendChild(el("div", "font-size:14px;opacity:.85;margin-top:4px",
      it.coins === 0 ? t("free") : it.usdOnly ? "$" + it.usd : "🪙 " + fmt(it.coins) + "  |  $" + it.usd));
    const act = el("div", "display:flex;flex-direction:column;gap:6px;min-width:110px");
    if (it.ready === false) {
      act.appendChild(el("div", "font-size:15px;opacity:.9;text-align:center;min-width:90px", "🔒 " + t("soon")));
    } else if ((UNLOCK_ALL || it.coins === 0 || save.owns(kind, it.id))) {
      const sel = save.selected(kind) === it.id;
      const b = el("button", BTN + (sel ? ";background:#7ed957" : ""), sel ? "✓ " + t("selected") : t("select"));
      b.onclick = () => { save.select(kind, it.id); };
      act.appendChild(b);
    } else {
      const b1 = el("button", BTN, "🪙 " + t("buy"));
      b1.onclick = () => {
        if (save.spend(it.coins)) { save.own(kind, it.id); toast(t("bought")); }
        else toast(t("notEnough"));
      };
      const b2 = el("button", BTN + ";background:#fff", "$" + it.usd);
      b2.onclick = () => {
        if (TEST_MODE) { save.own(kind, it.id); toast(t("testBought")); }
        else toast(t("soon"));
      };
      if (it.usdOnly) act.append(b2); else act.append(b1, b2);
    }
    const thumb = el("div",
      "width:72px;height:72px;flex:none;border-radius:12px;background:rgba(255,255,255,.1);" +
      "display:flex;align-items:center;justify-content:center;font-size:34px;overflow:hidden");
    thumb.textContent = kind === "bird" ? "🐦" : "🏠";
    const img = document.createElement("img");
    let tried = false;
    img.style.cssText = "width:100%;height:100%;object-fit:contain";
    img.onload = () => { thumb.textContent = ""; thumb.appendChild(img); };
    img.onerror = () => { if (!tried) { tried = true; img.src = "/ui/store/" + it.id + ".jpg"; } };
    img.src = "/ui/store/" + it.id + ".png";
    c.append(thumb, info, act);
    return c;
  }

  function renderStore() {
  if (view === "wheel") { view = "home"; openWheel(); }
    panel.innerHTML = "";
    panel.dir = getLang() === "ar" ? "rtl" : "ltr";
    const head = el("div", "display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;direction:ltr;gap:8px");
    const back = el("button", GLASS, view === "home" ? "✕" : "←");
    back.onclick = () => {
      if (view === "home") panel.style.display = "none"; if (inGame) ov.style.display = "none";
      else { view = "home"; renderStore(); }
    };
    head.append(back, el("div", "font-size:20px;font-weight:bold;text-align:center;flex:1", viewTitle()),
      el("div", GLASS, "🪙 " + fmt(save.coins())));
    panel.appendChild(head);

    if (TEST_MODE) {
      panel.appendChild(el("div", "font-size:13px;opacity:.8;margin-bottom:10px;text-align:center", "🧪 " + t("testNote")));
    }

    if (view === "home") {
      const grid = el("div", "display:grid;grid-template-columns:1fr 1fr;gap:12px");
      const tile = (icon: string, label: string, v: string) => {
        const b = el("button",
          "background:rgba(255,255,255,.15);color:#fff;border:2px solid rgba(255,255,255,.4);border-radius:18px;" +
          "min-height:130px;font-size:18px;font-weight:bold;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px");
        b.append(el("div", "font-size:42px", icon), el("div", "", label));
        b.onclick = () => { view = v; renderStore(); };
        return b;
      };
      grid.append(
        tile("🐦", t("birds"), "birds"),
        tile("🏠", t("house"), "houses"),
        tile("🪙", t("buyCoins"), "coins"),
        tile("🎡", wt("title").replace("🎡 ", ""), "wheel"),
        tile("📺", t("watchAd") + " (" + t("reward") + ")", "ad"),
      );
      panel.appendChild(grid);
    } else if (view === "birds") {
      BIRDS.forEach((it) => panel.appendChild(itemCard("bird", it)));
    } else if (view === "houses") {
      HOUSES.forEach((it) => panel.appendChild(itemCard("house", it)));
    } else if (view === "coins") {
      COIN_PACKS.forEach((p) => {
        const c = el("div",
          "background:rgba(255,255,255,.12);border-radius:14px;padding:12px;margin-bottom:10px;display:flex;align-items:center;gap:12px");
        c.appendChild(el("div", "font-size:36px", p.icon));
        const info = el("div", "flex:1");
        info.append(el("div", "font-size:18px;font-weight:bold", tr(p.name)),
          el("div", "font-size:15px;opacity:.9;margin-top:4px", "🪙 " + fmt(p.coins)));
        const b = el("button", BTN + ";background:#fff;min-width:90px", "$" + p.usd);
        b.onclick = () => {
          if (TEST_MODE) { save.add(p.coins); toast("+" + fmt(p.coins) + " 🪙"); }
          else toast(t("soon"));
        };
        c.append(info, b);
        panel.appendChild(c);
      });
    } else if (view === "ad") {
      const wrap = el("div", "text-align:center;margin-top:40px");
      const b = el("button", BTN + ";font-size:22px;padding:20px 30px", "📺 " + t("reward"));
      b.onclick = () => {
        if (!TEST_MODE) { toast(t("soon")); return; }
        b.textContent = t("adWait");
        (b as HTMLButtonElement).disabled = true;
        window.setTimeout(() => { save.add(AD_REWARD); toast(t("reward")); }, 3000);
      };
      wrap.appendChild(b);
      panel.appendChild(wrap);
    }
  }

  // ابدأ
  startBtn.addEventListener("click", () => {
    ov.style.display = "none"; inGame = true;
    (window as any).__started = true;
    const plusBtn = document.createElement("button");
    plusBtn.textContent = "+";
    plusBtn.style.cssText = "position:fixed;top:" + SAFE_T + ";z-index:21;width:34px;height:34px;border-radius:50%;border:none;background:#34c759;color:#fff;font:bold 22px/1 sans-serif;padding:0;box-shadow:0 2px 6px rgba(0,0,0,.4)";
    plusBtn.onclick = () => { const o = (window as any).__openStore; if (o) o(); };

    const hudBox = el("div",
      "position:fixed;left:12px;top:calc(56px + env(safe-area-inset-top));z-index:20;pointer-events:none;" + GLASS);
    const upd = () => { hudBox.textContent = "🪙 " + fmt(save.coins()); plusBtn.style.left = (hudBox.offsetWidth + 20) + "px"; };
    upd();
    save.onChange(upd);
    document.body.appendChild(hudBox);
    const placeCoin = () => {
      const he = document.getElementById("heartsBox");
      hudBox.style.top = "calc(8px + env(safe-area-inset-top))";
      hudBox.style.left = he ? (he.getBoundingClientRect().right + 8) + "px" : "12px";
      hudBox.style.padding = "4px 12px";
      hudBox.style.fontSize = "22px";
    };
    placeCoin();
    window.setTimeout(placeCoin, 300);
    const exitBtn = el("button", GLASS + ";position:fixed;right:12px;top:" + SAFE_T + ";z-index:20;font-size:22px;padding:6px 14px", "↩");
    exitBtn.addEventListener("click", () => { location.reload(); });
    document.body.appendChild(exitBtn);
  });

  applyLang();
  choose(mode);
}
