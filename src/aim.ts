import { Scene, Matrix, Vector3 } from "@babylonjs/core";
import { save } from "./save";

const MAX_R = 260;   // أقصى مدى للقذف (م)
const G = 28;        // نفس جاذبية البيض في main.ts
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Opts = { scene: Scene; canvas: HTMLCanvasElement; birdNode: any; eggBtn: HTMLElement; groundY: (x: number, z: number) => number; size: () => number };

export function setupAim(o: Opts) {
  const { scene, canvas, birdNode, eggBtn } = o;
  let on = false, ax = innerWidth / 2, ay = innerHeight * 0.42;

  const btn = document.createElement("button");
  btn.textContent = "🎯";
  btn.style.cssText =
    "position:fixed;left:calc(24px + 140px + 16px);bottom:calc(24px + env(safe-area-inset-bottom));width:66px;height:66px;" +
    "border-radius:50%;border:3px solid rgba(255,255,255,.7);background:rgba(255,255,255,.25);color:#fff;font-size:28px;" +
    "z-index:10;touch-action:none;padding:0;display:none";
  document.body.appendChild(btn);

  const ch = document.createElement("div");
  ch.style.cssText = "position:fixed;left:0;top:0;z-index:12;pointer-events:none;display:none";
  ch.innerHTML =
    '<div style="position:absolute;left:-32px;top:-32px;width:64px;height:64px;border:3px solid #ff3b30;border-radius:50%;box-sizing:border-box;box-shadow:0 0 6px #000"></div>' +
    '<div style="position:absolute;left:-1.5px;top:-46px;width:3px;height:92px;background:#ff3b30"></div>' +
    '<div style="position:absolute;top:-1.5px;left:-46px;height:3px;width:92px;background:#ff3b30"></div>' +
    '<div style="position:absolute;left:-4px;top:-4px;width:8px;height:8px;border-radius:50%;background:#ff3b30"></div>';
  const lab = document.createElement("div");
  lab.style.cssText = "position:absolute;left:-40px;top:38px;width:80px;text-align:center;color:#fff;font:bold 13px sans-serif;text-shadow:0 0 4px #000";
  ch.appendChild(lab);
  document.body.appendChild(ch);

  let dragId: number | null = null, lx = 0, ly = 0;
  function setOn(v: boolean) {
    on = v; dragId = null;
    btn.style.background = on ? "rgba(255,59,48,.55)" : "rgba(255,255,255,.25)";
    btn.style.borderColor = on ? "#ff3b30" : "rgba(255,255,255,.7)";
    ch.style.display = on ? "block" : "none";
    if (on) { ax = innerWidth / 2; ay = innerHeight * 0.42; }
  }
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); setOn(!on); });

  // في وضع القناصة السحب بيحرّك العلامة، ومش بيلف الكاميرا
  window.addEventListener("pointerdown", (e: PointerEvent) => {
    if (!on || e.target !== canvas || dragId !== null) return;
    dragId = e.pointerId; lx = e.clientX; ly = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* skip */ }
    e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  window.addEventListener("pointermove", (e: PointerEvent) => {
    if (!on || e.pointerId !== dragId) return;
    ax = clamp(ax + (e.clientX - lx) * 1.3, 20, innerWidth - 20);
    ay = clamp(ay + (e.clientY - ly) * 1.3, 20, innerHeight - 20);
    lx = e.clientX; ly = e.clientY;
    e.stopImmediatePropagation();
  }, true);
  const up = (e: PointerEvent) => { if (e.pointerId === dragId) { dragId = null; e.stopImmediatePropagation(); } };
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);

  function aimPoint(): { x: number; y: number; z: number } | null {
    const cam: any = scene.activeCamera;
    if (!cam) return null;
    const r = canvas.getBoundingClientRect();
    const ray = scene.createPickingRay(ax - r.left, ay - r.top, Matrix.Identity(), cam);
    const p = birdNode.position;
    let h = 0, P: Vector3 | null = null;
    for (let k = 0; k < 3; k++) {
      if (ray.direction.y > -0.02) { P = null; break; }
      const t = (h - ray.origin.y) / ray.direction.y;
      if (t <= 0) { P = null; break; }
      P = ray.origin.add(ray.direction.scale(t));
      h = o.groundY(P.x, P.z);
    }
    let tx: number, tz: number;
    if (!P) {
      const hl = Math.hypot(ray.direction.x, ray.direction.z) || 1;
      tx = p.x + (ray.direction.x / hl) * MAX_R; tz = p.z + (ray.direction.z / hl) * MAX_R; h = o.groundY(tx, tz);
    } else { tx = P.x; tz = P.z; }
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > MAX_R) { tx = p.x + (dx / d) * MAX_R; tz = p.z + (dz / d) * MAX_R; h = o.groundY(tx, tz); }
    return { x: tx, y: h, z: tz };
  }

  // main.ts بيمرّر كل بيضة من هنا: لو القناصة شغّالة، البيضة بتنزل على العلامة
  (window as any).__aimShot = (e: any) => {
    if (!on) return e;
    const T = aimPoint();
    if (!T) return e;
    const p = birdNode.position, bk = o.size();
    const dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz) || 1;
    e.x = p.x + (dx / d) * 0.9 * bk; e.z = p.z + (dz / d) * 0.9 * bk; e.y = p.y + 0.35 * bk; e.py = e.y;
    const D = Math.hypot(T.x - e.x, T.z - e.z);
    const tf = clamp(D / 45, 0.5, 3.2);
    e.vx = (T.x - e.x) / tf; e.vz = (T.z - e.z) / tf;
    e.vy = (T.y + 0.15 - e.y + 0.5 * G * tf * tf) / tf;
    return e;
  };

  scene.onBeforeRenderObservable.add(() => {
    const id = save.selected("bird");
    const ok = !!(window as any).__started && getComputedStyle(eggBtn).display !== "none" && !/^ostrich|^dragon/.test(id);
    btn.style.display = ok ? "block" : "none";
    if (!ok && on) setOn(false);
    if (on) {
      ch.style.transform = "translate(" + ax + "px," + ay + "px)";
      const T = aimPoint();
      lab.textContent = T ? "🎯 " + Math.round(Math.hypot(T.x - birdNode.position.x, T.z - birdNode.position.z)) + " m" : "";
    }
  });
}
