import { Scene } from "@babylonjs/core";
import { save } from "./save";

// زرار تثبيت الطائر في الجو (جنب زرار القنص)
export function setupHover(scene: Scene) {
  let on = false;
  const btn = document.createElement("button");
  btn.textContent = "⏸️";
  btn.style.cssText =
    "position:fixed;left:calc(24px + 140px + 16px + 78px);bottom:calc(24px + env(safe-area-inset-bottom));width:66px;height:66px;" +
    "border-radius:50%;border:3px solid rgba(255,255,255,.7);background:rgba(255,255,255,.25);color:#fff;font-size:26px;" +
    "z-index:10;touch-action:none;padding:0;display:none";
  document.body.appendChild(btn);
  const paint = () => {
    (window as any).__hover = on;
    btn.style.background = on ? "rgba(52,199,89,.6)" : "rgba(255,255,255,.25)";
    btn.style.borderColor = on ? "#34c759" : "rgba(255,255,255,.7)";
  };
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); on = !on; paint(); });
  scene.onBeforeRenderObservable.add(() => {
    const ok = !!(window as any).__started && !/^ostrich/.test(save.selected("bird"));
    btn.style.display = ok ? "block" : "none";
    if (!ok && on) { on = false; paint(); }
  });
}
