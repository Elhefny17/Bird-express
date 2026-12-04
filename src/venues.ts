import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3 } from "@babylonjs/core";

// ناس بالكود (مكعبات وكور) بدل الموديلات: مفاصل بتتحرك بحركات بسيطة
const VENUE_H = 3.2;                 // طول الزائر بالمتر
const ACTIVE_R = 230, DROP_R = 330;  // بيظهروا لما تقرّب ويختفوا لما تبعد
const MAX_ACTIVE = 2;                // أقصى عدد أماكن فيها ناس في نفس الوقت
const COUNT: Record<string, number[]> = { funfair: [5, 4], pool: [3, 4], stadium: [6, 14] };   // [ماشيين/سابحين/لاعبين، راكبين/قاعدين/متفرجين]
const SKIN = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];
const SHIRT = ["#e63946", "#457b9d", "#ffd166", "#06d6a0", "#f8f9fa", "#9b5de5", "#f77f00"];
const SHORTS = ["#1d3557", "#f8f9fa", "#e63946", "#264653", "#ffb703"];
const SWIM = ["#ff4d6d", "#00b4d8", "#ffd60a", "#80ed99", "#9d4edd"];
const HAIR = ["#2b2118", "#5a3825", "#caa66a", "#111111"];

const venues: any[] = [];
export function registerVenue(v: any) { v.agents = []; v.jobs = []; v.on = false; venues.push(v); }
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pickOf = (a: string[]) => a[Math.floor(Math.random() * a.length)];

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

// مصادر الأجزاء (مكعب أو كورة بلون): كل الناس بتعمل منها نسخ، فالرسم سريع
const srcs = new Map<string, any>();
function src(scene: Scene, shape: string, color: string): any {
  const key = shape + color;
  const old = srcs.get(key);
  if (old && !old.isDisposed()) return old;
  const m: any = shape === "s" ? MeshBuilder.CreateSphere("fs", { diameter: 1, segments: 8 }, scene) : MeshBuilder.CreateBox("fb", { size: 1 }, scene);
  const mat = new StandardMaterial("fm" + key, scene);
  mat.diffuseColor = Color3.FromHexString(color); mat.specularColor = Color3.Black();
  m.material = mat; m.isVisible = false; m.isPickable = false;
  srcs.set(key, m);
  return m;
}
function figure(scene: Scene, o: { shirt?: string; shorts: string; skin: string; hair: string }): any {
  const root = new TransformNode("fig", scene);
  const joint = (p: TransformNode, x: number, y: number, z: number) => { const n = new TransformNode("j", scene); n.parent = p; n.position.set(x, y, z); return n; };
  const part = (p: TransformNode, shape: string, color: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = src(scene, shape, color).createInstance("fp");
    m.parent = p; m.position.set(x, y, z); m.scaling.set(w, h, d); m.isPickable = false;
  };
  const hip = joint(root, 0, 0.9, 0);
  const legL = joint(hip, -0.12, 0, 0), legR = joint(hip, 0.12, 0, 0);
  for (const l of [legL, legR]) { part(l, "b", o.skin, 0, -0.45, 0, 0.2, 0.9, 0.22); part(l, "b", "#222222", 0, -0.88, 0.05, 0.22, 0.12, 0.34); }
  part(hip, "b", o.shorts, 0, -0.1, 0, 0.5, 0.34, 0.3);
  const spine = joint(hip, 0, 0, 0);
  part(spine, "b", o.shirt || o.skin, 0, 0.34, 0, 0.5, 0.68, 0.28);
  part(spine, "s", o.skin, 0, 0.84, 0, 0.3, 0.32, 0.3);
  part(spine, "s", o.hair, 0, 0.92, -0.02, 0.32, 0.22, 0.32);
  const armL = joint(spine, -0.33, 0.62, 0), armR = joint(spine, 0.33, 0.62, 0);
  for (const a of [armL, armR]) part(a, "b", o.skin, 0, -0.31, 0, 0.13, 0.62, 0.13);
  root.scaling.setAll(VENUE_H / 1.9);
  return { root, hip, spine, legL, legR, armL, armR, ph: rnd(0, 6.28), kickT: 0, angry: 0 };
}
function pose(f: any, mode: string, t: number) {
  const w = t + f.ph;
  let ll = 0, lr = 0, al = 0, ar = 0, lean = 0, hy = 0.9;
  switch (mode) {
    case "walk": { const s = Math.sin(w * 7); ll = s * 0.7; lr = -s * 0.7; al = -s * 0.6; ar = s * 0.6; hy = 0.9 + Math.abs(Math.cos(w * 7)) * 0.04; lean = 0.05; break; }
    case "run": { const s = Math.sin(w * 11); ll = s; lr = -s; al = -s * 0.9; ar = s * 0.9; hy = 0.9 + Math.abs(Math.cos(w * 11)) * 0.07; lean = 0.25; break; }
    case "cheer": { al = -2.7 + Math.sin(w * 9) * 0.35; ar = -2.7 + Math.sin(w * 9 + 1.3) * 0.35; hy = 0.9 + Math.abs(Math.sin(w * 4.5)) * 0.18; break; }
    case "swim": { al = w * 6; ar = w * 6 + Math.PI; ll = Math.sin(w * 14) * 0.35; lr = -ll; break; }
    case "swing": { ll = lr = -1.1 + Math.sin(w * 3) * 0.3; al = ar = -2.4 + Math.sin(w * 6) * 0.25; hy = 0.25; break; }
    case "lounge": { ll = lr = -1.5; al = ar = -0.25; lean = -0.55; hy = 0.22; break; }
    default: { hy = 0.9 + Math.sin(w * 2) * 0.01; al = Math.sin(w * 1.5) * 0.05; ar = -al; }
  }
  if (f.kickT > 0) lr = -1.4 * Math.min(1, f.kickT / 0.15);
  if (f.angry > 0) { al = -2.4 + Math.sin(w * 18) * 0.6; ar = -2.4 + Math.sin(w * 18 + 2) * 0.6; }
  f.legL.rotation.x = ll; f.legR.rotation.x = lr; f.armL.rotation.x = al; f.armR.rotation.x = ar;
  f.spine.rotation.x = lean; f.hip.position.y = hy;
  f.root.rotation.x = mode === "swim" ? 1.45 : 0;
}

export function setupVenues(scene: Scene) {
  let T = 0, cd = 0;
  const fig = (o: any = {}) => figure(scene, { shirt: o.shirt, shorts: o.shorts || pickOf(SHORTS), skin: pickOf(SKIN), hair: pickOf(HAIR) });

  function build(v: any) {
    v.on = true; v.agents = []; v.jobs = []; v.goalT = 0;
    const n = COUNT[v.kind] || [0, 0];
    const add = (f: () => void) => v.jobs.push(f);
    if (v.kind === "funfair") {
      for (let i = 0; i < n[0]; i++) add(() => {
        const f = fig({ shirt: pickOf(SHIRT) }), q = funPoint();
        f.root.position.set(v.cx + q[0], 0, v.cz + q[1]);
        v.agents.push({ f, kind: "walker", tx: v.cx + q[0], tz: v.cz + q[1], wait: rnd(0, 3), sp: 0.8 * VENUE_H });
      });
      for (let i = 0; i < n[1]; i++) add(() => {
        const ch = v.chairs && v.chairs.length ? v.chairs[(i * 3) % v.chairs.length] : null;
        if (!ch || ch.isDisposed()) return;
        const f = fig({ shirt: pickOf(SHIRT) });
        f.root.parent = ch; f.root.position.set(0, -7.95, 0); f.root.rotation.y = Math.PI / 2;
        v.agents.push({ f, kind: "rider" });
      });
    } else if (v.kind === "pool") {
      for (let i = 0; i < n[0]; i++) add(() => {
        const f = fig({ shorts: pickOf(SWIM) });
        f.root.position.set(v.cx + rnd(-22, 8), 0.75, v.cz + 8 + (i - 1) * 6);
        v.agents.push({ f, kind: "swimmer", dir: i % 2 ? -1 : 1, x0: v.cx - 22, x1: v.cx + 8, sp: 1.6 });
      });
      for (let i = 0; i < n[1]; i++) add(() => {
        const col = [0, 1, 3, 4, 5][i % 5];
        const f = fig({ shorts: pickOf(SWIM) });
        f.root.position.set(v.cx - 24 + 7 * col, 0.82, v.cz - 8.3);
        v.agents.push({ f, kind: "sitter" });
      });
    } else if (v.kind === "stadium") {
      const m = src(scene, "s", "#f5f5f5").createInstance("ball");
      m.scaling.setAll(0.7); m.position.set(v.cx, 0.4, v.cz); m.isPickable = false;
      v.ball = { x: v.cx, z: v.cz, vx: 0, vz: 0, m };
      for (let i = 0; i < n[0]; i++) add(() => {
        const team = i % 2;
        const f = fig({ shirt: team ? "#1d70e0" : "#e63946", shorts: team ? "#1b1b1b" : "#f8f9fa" });
        const hx = v.cx + (team ? 1 : -1) * rnd(8, 22), hz = v.cz + rnd(-14, 14);
        f.root.position.set(hx, 0.1, hz);
        v.agents.push({ f, kind: "player", team, hx, hz, kcd: 0, moving: false, chase: false });
      });
      for (let i = 0; i < n[1]; i++) add(() => {
        const sg = i % 2 ? 1 : -1, t = 1 + (i % 4);
        const f = fig({ shirt: pickOf(SHIRT) });
        f.root.position.set(v.cx + rnd(-28, 28), t + 1, v.cz + sg * (26.5 + 2 * t));
        f.root.rotation.y = sg > 0 ? Math.PI : 0;
        v.agents.push({ f, kind: "spectator", cheerT: rnd(0, 3) });
      });
    }
  }
  function clear(v: any) {
    for (const a of v.agents) { try { a.f.root.dispose(); } catch (e) { /* skip */ } }
    if (v.ball) { try { v.ball.m.dispose(); } catch (e) { /* skip */ } v.ball = null; }
    v.agents = []; v.jobs = []; v.on = false;
  }

  function football(v: any, dt: number) {
    const b = v.ball;
    if (!b) return;
    if (v.goalT > 0) v.goalT -= dt;
    b.x += b.vx * dt; b.z += b.vz * dt;
    const fr = Math.max(0, 1 - 1.0 * dt);
    b.vx *= fr; b.vz *= fr;
    const lx = b.x - v.cx, lz = b.z - v.cz;
    if (Math.abs(lx) > 31) {
      if (Math.abs(lz) < 3.5) { v.goalT = 3.2; b.x = v.cx; b.z = v.cz; b.vx = 0; b.vz = 0; }
      else { b.vx = -b.vx * 0.6; b.x = v.cx + Math.sign(lx) * 31; }
    }
    if (Math.abs(lz) > 20) { b.vz = -b.vz * 0.6; b.z = v.cz + Math.sign(lz) * 20; }
    b.m.position.set(b.x, 0.4, b.z);
    const ps = v.agents.filter((a: any) => a.kind === "player");
    const dist = (a: any) => Math.hypot(a.f.root.position.x - b.x, a.f.root.position.z - b.z);
    for (const team of [0, 1]) ps.filter((a: any) => a.team === team).sort((p: any, q: any) => dist(p) - dist(q)).forEach((a: any, k: number) => { a.chase = k < 2; });
    for (const a of ps) {
      const r = a.f.root, play = v.goalT <= 0;
      const tx = a.chase && play ? b.x : a.hx + Math.sin(T * 0.4 + a.f.ph) * 4;
      const tz = a.chase && play ? b.z : a.hz + Math.cos(T * 0.35 + a.f.ph) * 3;
      const dx = tx - r.position.x, dz = tz - r.position.z, d = Math.hypot(dx, dz);
      a.moving = d > 1.0 && play;
      if (a.moving) { r.rotation.y = Math.atan2(dx, dz); const s = Math.min(5.2 * dt, d); r.position.x += (dx / d) * s; r.position.z += (dz / d) * s; }
      a.kcd -= dt;
      if (play && a.kcd <= 0 && dist(a) < 2.4) {
        const gx = v.cx + (a.team === 0 ? 31.5 : -31.5) - b.x, gz = v.cz + rnd(-3, 3) - b.z, gd = Math.hypot(gx, gz) || 1, sp = rnd(11, 18);
        b.vx = (gx / gd) * sp; b.vz = (gz / gd) * sp; a.kcd = 0.9; a.f.kickT = 0.3;
      }
    }
  }
  function stepAgent(v: any, a: any, dt: number) {
    const f = a.f, r = f.root;
    if (f.angry > 0) f.angry -= dt;
    if (f.kickT > 0) f.kickT -= dt;
    let mode = "idle";
    switch (a.kind) {
      case "walker": {
        if (a.wait > 0) { a.wait -= dt; break; }
        const dx = a.tx - r.position.x, dz = a.tz - r.position.z, d = Math.hypot(dx, dz);
        if (d < 0.8) { a.wait = rnd(1, 4); const q = funPoint(); a.tx = v.cx + q[0]; a.tz = v.cz + q[1]; break; }
        r.rotation.y = Math.atan2(dx, dz);
        r.position.x += (dx / d) * a.sp * dt; r.position.z += (dz / d) * a.sp * dt;
        mode = "walk"; break;
      }
      case "swimmer": {
        r.position.x += a.dir * a.sp * dt;
        if (r.position.x > a.x1) a.dir = -1;
        if (r.position.x < a.x0) a.dir = 1;
        r.rotation.y = a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        mode = "swim"; break;
      }
      case "rider": mode = "swing"; break;
      case "sitter": mode = "lounge"; break;
      case "spectator": {
        a.cheerT -= dt;
        if (Math.random() < dt * 0.08) a.cheerT = rnd(1.5, 3);
        mode = v.goalT > 0 || a.cheerT > 0 ? "cheer" : "idle"; break;
      }
      case "player": mode = v.goalT > 0 ? "cheer" : a.moving ? "run" : "idle"; break;
    }
    pose(f, mode, T);
  }

  // لما بيضة تقع جنب حد، يغضب
  window.addEventListener("sky:egghit", (e: any) => {
    if (!e || !e.detail) return;
    let hit = false;
    for (const v of venues) for (const a of v.agents) {
      const q = a.f.root.getAbsolutePosition();
      if (Math.hypot(q.x - e.detail.x, q.z - e.detail.z) < 5) { a.f.angry = 2.5; hit = true; }
    }
    if (hit) window.dispatchEvent(new Event("sky:angry"));
  });

  function update(dt: number, px: number, pz: number) {
    if (!(window as any).__started) return;
    T += dt;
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
      if (best) build(best);
    }
    cd -= dt;
    for (const v of venues) {
      if (!v.on) continue;
      if (v.jobs.length && cd <= 0) { cd = 0.25; const j = v.jobs.shift(); try { j(); } catch (e) { /* skip */ } }
      if (v.kind === "stadium") football(v, dt);
      for (const a of v.agents) stepAgent(v, a, dt);
    }
  }
  return { update };
}
