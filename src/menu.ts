import type { Mode } from "./sky";

export function showMenu(onMode: (m: Mode) => void) {
  let mode: Mode = "day";
  try {
    if (localStorage.getItem("skyMode") === "night") mode = "night";
  } catch (_) { /* ignore */ }

  const ov = document.createElement("div");
  ov.style.cssText =
    "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100;display:flex;flex-direction:column;" +
    "align-items:center;justify-content:center;gap:26px;" +
    "background:linear-gradient(rgba(0,0,0,.2),rgba(0,0,0,.5));color:#fff;font-family:sans-serif;" +
    "touch-action:none;user-select:none;-webkit-user-select:none";

  const title = document.createElement("div");
  title.textContent = "🕊️ Bird Express";
  title.style.cssText =
    "font-size:44px;font-weight:bold;text-shadow:0 3px 12px rgba(0,0,0,.6);text-align:center";

  const row = document.createElement("div");
  row.style.cssText = "display:flex;align-items:center;justify-content:center;gap:18px";

  function round(label: string): HTMLButtonElement {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText =
      "width:68px;height:68px;border-radius:50%;font-size:32px;border:4px solid transparent;" +
      "background:rgba(255,255,255,.25)";
    return b;
  }
  const dayBtn = round("☀️");
  const nightBtn = round("🌙");

  const start = document.createElement("button");
  start.textContent = "▶ Start";
  start.style.cssText =
    "padding:16px 38px;font-size:26px;font-weight:bold;border:none;border-radius:16px;" +
    "background:#ffb300;color:#222;box-shadow:0 4px 14px rgba(0,0,0,.4)";

  function refresh() {
    dayBtn.style.borderColor = mode === "day" ? "#fff" : "transparent";
    dayBtn.style.opacity = mode === "day" ? "1" : "0.6";
    nightBtn.style.borderColor = mode === "night" ? "#fff" : "transparent";
    nightBtn.style.opacity = mode === "night" ? "1" : "0.6";
  }
  function choose(m: Mode) {
    mode = m;
    try { localStorage.setItem("skyMode", m); } catch (_) { /* ignore */ }
    onMode(m);
    refresh();
  }
  dayBtn.addEventListener("click", () => choose("day"));
  nightBtn.addEventListener("click", () => choose("night"));
  start.addEventListener("click", () => ov.remove());

  row.appendChild(dayBtn);
  row.appendChild(start);
  row.appendChild(nightBtn);
  ov.appendChild(title);
  ov.appendChild(row);
  document.body.appendChild(ov);

  choose(mode);
}
