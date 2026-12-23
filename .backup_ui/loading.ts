import { Scene } from "@babylonjs/core";

const LG = ["ar", "en", "fr", "zh", "ru", "de", "it"];
const TXT = ["جاري التحميل...", "Loading...", "Chargement...", "加载中...", "Загрузка...", "Laden...", "Caricamento..."];
function txt(): string {
  let l = "ar";
  try { l = localStorage.getItem("skytaxi_lang") || "ar"; } catch (_) { /* skip */ }
  const i = LG.indexOf(l);
  return TXT[i < 0 ? 1 : i];
}
// الشاشة بتظهر أول ما الملف يتحمّل، قبل أي حاجة
const ov = document.createElement("div");
ov.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100020;background:linear-gradient(#0b1730,#1b3a63);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;color:#fff;font-family:sans-serif;transition:opacity .5s";
const title = document.createElement("div"); title.textContent = "🕊️ Bird Express"; title.style.cssText = "font-size:30px;font-weight:bold";
const bar = document.createElement("div"); bar.style.cssText = "width:min(72vw,320px);height:14px;border-radius:7px;background:rgba(255,255,255,.2);overflow:hidden";
const fill = document.createElement("div"); fill.style.cssText = "width:0%;height:100%;background:linear-gradient(90deg,#34c759,#7be495);border-radius:7px;transition:width .25s";
bar.appendChild(fill);
const pct = document.createElement("div"); pct.style.cssText = "font-size:15px"; pct.textContent = txt() + " 0%";
ov.append(title, bar, pct);
document.body.appendChild(ov);

export function attachLoading(scene: Scene) {
  const t0 = performance.now();
  let p = 0, lastN = 0, lastChange = t0, done = false;
  const ob = scene.onBeforeRenderObservable.add(() => {
    if (done) return;
    const now = performance.now(), L: any = (window as any).__loads || { s: 0, d: 0 };
    const n = scene.meshes.length;
    if (Math.abs(n - lastN) > 3) { lastN = n; lastChange = now; }
    const stable = now - lastChange > 1500 && n > 150;
    const modelP = L.s ? L.d / L.s : 0;
    const target = Math.min(0.97, 0.1 + 0.45 * modelP + 0.4 * (stable ? 1 : Math.min(0.9, n / 600)));
    p += (target - p) * 0.08;
    fill.style.width = Math.round(p * 100) + "%"; pct.textContent = txt() + " " + Math.round(p * 100) + "%";
    if ((stable && (L.s === 0 || L.d >= L.s) && now - t0 > 1500) || now - t0 > 30000) {
      done = true; fill.style.width = "100%"; pct.textContent = "100%";
      window.setTimeout(() => { ov.style.opacity = "0"; }, 250);
      window.setTimeout(() => { ov.remove(); scene.onBeforeRenderObservable.remove(ob); }, 800);
    }
  });
}
