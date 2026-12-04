import { Scene, TransformNode, SceneLoader, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const VENUE_H = 3.2;                 // طول الزائر بالمتر
const ACTIVE_R = 230, DROP_R = 330;  // بيظهروا لما تقرّب ويختفوا لما تبعد
const MAX_ACTIVE = 2;                // أقصى عدد أماكن فيها ناس في نفس الوقت
const SEAT_YAW = Math.PI / 2;        // اتجاه راكب الكرسي (لو بيبص غلط: 0 أو -Math.PI / 2)
const FACE_FLIP = 0;                 // لو الناس بتمشي بضهرها: Math.PI
const COUNT: Record<string, number[]> = { funfair: [4, 4], pool: [3, 4], stadium: [6, 10] };

const venues: any[] = [];
export function registerVenue(v: any) { v.agents = []; v.plan = null; v.on = false; venues.push(v); }
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// أماكن الألعاب في الملاهي (x, z, نصف قطر) عشان الماشيين يتفادوها
const FUN_BLOCK: number[][] = [[-30, 14, 5], [-6, 14, 5], [16, 14, 13], [-24, -14, 6], [22, -16, 14], [-34, 8, 6], [-34, -6, 6], [34, 6, 6], [34, -6, 6], [0, -36, 6]];
function funPoint(): number[] {
  for (let t = 0; t < 30; t++) {
    const x = rnd(-30, 30), z = rnd(-30, 36);
    if (Math.hypot(x, z) > 32) continue;
    if (FUN_BLOCK.some((c) => Math.hypot(x - c[0], z - c[1]) < c[2])) continue;
    return [x, z];
  }
  return [0, 0];
}
function bounds(root: any) {
  let mn = new Vector3(1e9, 1e9, 1e9), mx = new Vector3(-1e9, -1e9, -1e9);
  root.getChildMeshes(false).forEach((m: any) => {
    if (m.getTotalVertices() <= 0) return;
    m.computeWorldMatrix(true);
    const bb = m.getBoundingInfo().boundingBox;
    mn = Vector3.Minimize(mn, bb.minimumWorld); mx = Vector3.Maximize(mx, bb.maximumWorld);
  });
  return { mn, mx };
}

export function setupVenues(scene: Scene) {
  let files: string[] = [];
  fetch("/models/manifest.json").then((r) => r.json()).then((m: any) => { files = (m.people || []) as string[]; }).catch(() => { /* skip */ });
  const tpls: any[] = [];
  let tplP: Promise<void> | null = null;
  let idc = 0, cd = 0;

  function templates(): Promise<void> {
    if (tplP) return tplP;
    tplP = (async () => {
      for (let w = 0; w < 40 && !files.length; w++) await new Promise((r) => setTimeout(r, 250));
      const pick = files.slice().sort(() => Math.random() - 0.5).slice(0, 3);
      for (const rel of pick) {
        try {
          const file = encodeURIComponent(rel.split("/").pop() as string);
          const container: any = await SceneLoader.LoadAssetContainerAsync("/models/people/", file, scene);
          tpls.push({ container, scale: 0, off: 0 });
        } catch (e) { /* skip */ }
      }
    })();
    return tplP;
  }
  function mk(): any {
    const tp = tpls.length ? tpls[Math.floor(Math.random() * tpls.length)] : null;
    if (!tp) return null;
    const e = tp.container.instantiateModelsToScene((n: string) => n + "_v" + (idc++), false);
    const root = e.rootNodes[0];
    if (!root) return null;
    const holder = new TransformNode("vp", scene);
    root.parent = holder;
    if (!tp.scale) {
      root.computeWorldMatrix(true);
      const b = bounds(root);
      tp.scale = VENUE_H / Math.max(b.mx.y - b.mn.y, 0.001);
      tp.off = -b.mn.y * tp.scale;
    }
    root.scaling.scaleInPlace(tp.scale);
    root.position.y = tp.off;
    e.animationGroups.forEach((g: any) => g.stop());
    const fa = (re: RegExp) => e.animationGroups.find((g: any) => re.test(g.name));
    return { e, holder, cur: null, idle: fa(/idle|stand|breath/i), walk: fa(/walk/i) || fa(/run/i), run: fa(/run/i) || fa(/walk/i),
             sit: fa(/sit|ride|seat|horse/i), cheer: fa(/happy|cheer|wave|jump|dance/i) };
  }
  function play(p: any, g: any, speed = 1) {
    if (p.cur === g) return;
    if (p.cur) p.cur.stop();
    if (g) { g.start(true); g.speedRatio = speed; }
    p.cur = g;
  }
  function pickTarget(v: any, a: any) {
    if (v.kind === "funfair") { const q = funPoint(); a.tx = v.cx + q[0]; a.tz = v.cz + q[1]; }
    else { a.tx = v.cx + rnd(-28, 28); a.tz = v.cz + rnd(-17, 17); }
  }

  async function fill(v: any) {
    await templates();
    if (!v.on || !tpls.length) return;
    const n = COUNT[v.kind] || [0, 0];
    const jobs: Array<() => void> = [];
    if (v.kind === "funfair") {
      for (let i = 0; i < n[0]; i++) jobs.push(() => {
        const p = mk(); if (!p) return;
        const q = funPoint();
        p.holder.position.set(v.cx + q[0], 0, v.cz + q[1]);
        play(p, p.idle);
        v.agents.push({ p, mode: "walk", tx: v.cx + q[0], tz: v.cz + q[1], sp: 0.8 * VENUE_H, wait: rnd(0, 3) });
      });
      for (let i = 0; i < n[1]; i++) jobs.push(() => {
        const ch = v.chairs && v.chairs.length ? v.chairs[(i * 3) % v.chairs.length] : null;
        if (!ch || ch.isDisposed()) return;
        const p = mk(); if (!p) return;
        p.holder.parent = ch;
        p.holder.position.set(0, -7.95, 0);
        p.holder.rotation.set(0, SEAT_YAW, 0);
        play(p, p.sit || p.idle);
        v.agents.push({ p, mode: "seat" });
      });
    } else if (v.kind === "pool") {
      for (let i = 0; i < n[0]; i++) jobs.push(() => {
        const p = mk(); if (!p) return;
        const dir = i % 2 ? -1 : 1, x0 = -22, x1 = 8;
        p.holder.position.set(v.cx + rnd(x0, x1), 0.75, v.cz + 8 + (i - 1) * 6);
        p.holder.rotation.set(1.45, (dir > 0 ? Math.PI / 2 : -Math.PI / 2) + FACE_FLIP, 0);
        play(p, p.run, 0.8);
        v.agents.push({ p, mode: "swim", dir, x0: v.cx + x0, x1: v.cx + x1, sp: 1.6 });
      });
      for (let i = 0; i < n[1]; i++) jobs.push(() => {
        const col = [0, 1, 3, 4, 5][i % 5];
        const x = v.cx - 24 + 7 * col, z = v.cz - 8;
        const p = mk(); if (!p) return;
        if (p.sit) { p.holder.position.set(x, 0.75, z - 0.3); p.holder.rotation.set(0, FACE_FLIP, 0); play(p, p.sit); }
        else { p.holder.position.set(x, 0.95, z + 1.0); p.holder.rotation.set(-1.45, 0, 0); play(p, p.idle, 0.3); }
        v.agents.push({ p, mode: "still" });
      });
    } else if (v.kind === "stadium") {
      for (let i = 0; i < n[0]; i++) jobs.push(() => {
        const p = mk(); if (!p) return;
        const a: any = { p, mode: "play", tx: 0, tz: 0, sp: 1.5 * VENUE_H, wait: rnd(0, 2) };
        p.holder.position.set(v.cx + rnd(-28, 28), 0.1, v.cz + rnd(-17, 17));
        pickTarget(v, a);
        v.agents.push(a);
      });
      for (let i = 0; i < n[1]; i++) jobs.push(() => {
        const sg = i % 2 ? 1 : -1, t = 1 + (i % 4);
        const p = mk(); if (!p) return;
        p.holder.position.set(v.cx + rnd(-28, 28), t + 1, v.cz + sg * (26.5 + 2 * t));
        p.holder.rotation.set(0, (sg > 0 ? Math.PI : 0) + FACE_FLIP, 0);
        play(p, p.cheer || p.idle, rnd(0.7, 1.2));
        v.agents.push({ p, mode: "still" });
      });
    }
    v.plan = jobs;
  }
  function clear(v: any) {
    for (const a of v.agents) { try { a.p.e.dispose(); a.p.holder.dispose(); } catch (e) { /* skip */ } }
    v.agents = []; v.plan = null; v.on = false;
  }
  function step(v: any, a: any, dt: number) {
    const h = a.p.holder;
    if (a.mode === "walk" || a.mode === "play") {
      if (a.wait > 0) { a.wait -= dt; play(a.p, a.p.idle); return; }
      const dx = a.tx - h.position.x, dz = a.tz - h.position.z, d = Math.hypot(dx, dz);
      if (d < 0.8) { a.wait = rnd(1, 4); pickTarget(v, a); return; }
      h.rotation.y = Math.atan2(dx, dz) + FACE_FLIP;
      play(a.p, a.mode === "play" ? a.p.run : a.p.walk);
      h.position.x += (dx / d) * a.sp * dt; h.position.z += (dz / d) * a.sp * dt;
    } else if (a.mode === "swim") {
      h.position.x += a.dir * a.sp * dt;
      if (h.position.x > a.x1) { a.dir = -1; h.rotation.y = -Math.PI / 2 + FACE_FLIP; }
      if (h.position.x < a.x0) { a.dir = 1; h.rotation.y = Math.PI / 2 + FACE_FLIP; }
    }
  }

  function update(dt: number, px: number, pz: number) {
    if (!(window as any).__started) return;
    for (let i = venues.length - 1; i >= 0; i--) {
      const v = venues[i];
      if (v.node.isDisposed()) { clear(v); venues.splice(i, 1); continue; }
      if (v.on && Math.hypot(v.cx - px, v.cz - pz) > DROP_R) clear(v);
    }
    if (venues.filter((v) => v.on).length < MAX_ACTIVE) {
      let best: any = null, bd = ACTIVE_R;
      for (const v of venues) {
        if (v.on) continue;
        const d = Math.hypot(v.cx - px, v.cz - pz);
        if (d < bd) { bd = d; best = v; }
      }
      if (best) { best.on = true; fill(best); }
    }
    cd -= dt;
    for (const v of venues) {
      if (!v.on) continue;
      if (v.plan && v.plan.length && cd <= 0) { cd = 0.7; const job = v.plan.shift(); try { job(); } catch (e) { /* skip */ } }
      for (const a of v.agents) step(v, a, dt);
    }
  }
  return { update };
}
