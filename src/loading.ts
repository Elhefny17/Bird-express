import { Scene } from "@babylonjs/core";
import { PRELOAD } from "./preload";

const LG = ["ar", "en", "fr", "zh", "ru", "de", "it"];
const TXT = ["جاري التحميل...", "Loading...", "Chargement...", "加载中...", "Загрузка...", "Laden...", "Caricamento..."];
function txt(): string {
  let l = "ar";
  try { l = localStorage.getItem("skytaxi_lang") || "ar"; } catch (_) { /* skip */ }
  const i = LG.indexOf(l);
  return TXT[i < 0 ? 1 : i];
}
// الشاشة بتظهر أول ما الملف يتحمّل، قبل أي حاجة
const st = document.createElement("style");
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
document.body.appendChild(ov);

export function attachLoading(scene: Scene) {
  const w: any = window; w.__loads = w.__loads || { s: 0, d: 0 };
  PRELOAD.forEach((u) => {
    w.__loads.s++;
    const fin = () => { w.__loads.d++; };
    fetch(encodeURI(u)).then((r) => r.arrayBuffer()).then(fin, fin);
  });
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
    p = Math.max(p, p + (target - p) * 0.08);
    fill.style.width = Math.round(p * 100) + "%"; pct.textContent = txt() + " " + Math.round(p * 100) + "%";
    if ((stable && (L.s === 0 || L.d >= L.s) && now - t0 > 1500) || now - t0 > 60000) {
      done = true; fill.style.width = "100%"; pct.textContent = "100%";
      window.setTimeout(() => { ov.style.opacity = "0"; }, 250);
      window.setTimeout(() => { ov.remove(); scene.onBeforeRenderObservable.remove(ob); }, 800);
    }
  });
}
