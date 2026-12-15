import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3 } from "@babylonjs/core";

// النار بتحرق أي حاجة تلمسها: عربيات وناس وحيوانات والزبون (لهب 7 ثواني)
export function setupBurnAll(scene: Scene) {
  const W: any = window;
  const t = new DynamicTexture("burnAllT", { width: 128, height: 128 }, scene, true);
  const g = t.getContext() as any;
  const gr = g.createRadialGradient(64, 90, 4, 64, 80, 60);
  gr.addColorStop(0, "rgba(255,255,220,1)"); gr.addColorStop(0.3, "rgba(255,170,50,.9)"); gr.addColorStop(0.7, "rgba(220,60,10,.45)"); gr.addColorStop(1, "rgba(60,10,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); t.hasAlpha = true; t.update();
  const m = new StandardMaterial("burnAllM", scene);
  m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.emissiveColor = Color3.White(); m.disableLighting = true; m.backFaceCulling = false;
  const srcM = MeshBuilder.CreatePlane("burnAllS", { size: 1 }, scene); srcM.material = m; srcM.isVisible = false;
  const burning = new Map<any, any>();
  let time = 0, chk = 0;
  const targets = () => {
    const out: any[] = [];
    for (const c of W.__cars || []) out.push({ n: c.node, h: c.hgt || 2.2, r: (c.len || 8) * 0.35 });
    for (const w of W.__walkers || []) out.push({ n: w.holder, h: w.h || 7.5, r: 0.2 * (w.h || 7.5) });
    for (const gp of W.__chatters || []) for (const p of gp.people) out.push({ n: p.holder, h: 7.5, r: 1.6 });
    const cu = W.__cust ? W.__cust() : null;
    if (cu) out.push({ n: cu, h: 7.5, r: 1.6 });
    for (const a of W.__animals || []) out.push({ n: a.holder, h: 0.6 * (a.L || 4), r: 0.35 * (a.L || 4) });
    for (const v of W.__venues || []) if (v.on) for (const a of v.agents) if (a.kind !== "swimmer") out.push({ n: a.f.root, h: 3.2, r: 0.8 });
    return out;
  };
  function ignite(n: any, h: number, r: number) {
    const old = burning.get(n);
    if (old) { old.t = 7; return; }
    const sc = (n.scaling && n.scaling.x) || 1, sz = Math.max(1.2, 0.4 * h), flames: any[] = [];
    for (let i = 0; i < 4; i++) {
      const f = srcM.clone("bf"); f.isVisible = true; f.billboardMode = 7; f.parent = n; f.isPickable = false;
      f.position.set((Math.random() - 0.5) * r * 1.2 / sc, h * (0.25 + Math.random() * 0.55) / sc, (Math.random() - 0.5) * r * 1.2 / sc);
      flames.push({ f, sz: sz / sc, ph: Math.random() * 6 });
    }
    burning.set(n, { t: 7, flames });
    const p = n.getAbsolutePosition();
    window.dispatchEvent(new CustomEvent("sky:egghit", { detail: { x: p.x, z: p.z } }));   // يتفاعلوا (غضب وصوت)
  }
  function update(dt: number, mouth: any, dir: any, active: boolean, bk: number) {
    time += dt; chk -= dt;
    if (active && chk <= 0) {
      chk = 0.15;
      const range = 3.2 * bk;
      for (const tg of targets()) {
        const n = tg.n;
        if (!n || n.isDisposed() || !n.isEnabled()) continue;
        const p = n.getAbsolutePosition(), vx = p.x - mouth.x, vy = p.y + tg.h * 0.5 - mouth.y, vz = p.z - mouth.z;
        const along = vx * dir.x + vy * dir.y + vz * dir.z;
        if (along < 0 || along > range) continue;
        const lat = Math.hypot(vx - dir.x * along, vy - dir.y * along, vz - dir.z * along);
        if (lat < 2 + 0.22 * along + tg.r + tg.h * 0.3) ignite(n, tg.h, tg.r);
      }
    }
    burning.forEach((b, n) => {
      b.t -= dt;
      const k = Math.min(1, Math.max(0, b.t / 1.5));
      if (n.isDisposed()) b.t = 0;
      b.flames.forEach((o: any) => { const w = k * o.sz; o.f.scaling.set(w * (0.8 + 0.3 * Math.sin(time * 14 + o.ph)), w * (1 + 0.4 * Math.sin(time * 11 + o.ph * 2)), 1); });
      if (b.t <= 0) { b.flames.forEach((o: any) => { try { o.f.dispose(); } catch (e) { /* skip */ } }); burning.delete(n); }
    });
  }
  return { update };
}
