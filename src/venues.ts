import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3 } from "@babylonjs/core";

// ناس بالكود (مكعبات وكور) بدل الموديلات: مفاصل بتتحرك بحركات بسيطة
const VENUE_H = 3.2;                 // طول الزائر بالمتر
const ACTIVE_R = 230, DROP_R = 330;  // بيظهروا لما تقرّب ويختفوا لما تبعد
const MAX_ACTIVE = 2;                // أقصى عدد أماكن فيها ناس في نفس الوقت
const COUNT: Record<string, number[]> = { funfair: [5, 4], pool: [3, 4], stadium: [6, 14] };   // [ماشيين/سابحين/لاعبين، راكبين/قاعدين/متفرجين]
const SKIN = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];
const SHIRT = ["#e63946", "#457b9d", "#ffd166", "#06d6a0", "#f8f9fa", "#9b5de5", "#f77f00"];
const SHORTS = ["#1d3557", "#f8f9fa", "#e63946", "#264653", "#ffb703"];
const PANTS = ["#2b4a7a", "#3a3a3a", "#6b5b45", "#1f2d3d", "#5c6b73"];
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
  const mb: any = MeshBuilder;
  const m: any = shape === "s" ? MeshBuilder.CreateSphere("fs", { diameter: 1, segments: 10 }, scene)
    : shape === "c" ? (mb.CreateCapsule ? mb.CreateCapsule("fc", { radius: 0.5, height: 1.6, tessellation: 12, capSubdivisions: 4 }, scene) : MeshBuilder.CreateCylinder("fc", { diameter: 1, height: 1.6, tessellation: 12 }, scene))
    : MeshBuilder.CreateBox("fb", { size: 1 }, scene);
  const mat = new StandardMaterial("fm" + key, scene);
  mat.diffuseColor = Color3.FromHexString(color); mat.specularColor = Color3.Black();
  m.material = mat; m.isVisible = false; m.isPickable = false;
  srcs.set(key, m);
  return m;
}
function figure(scene: Scene, o: { shirt?: string; shorts: string; skin: string; hair: string; long?: boolean; trousers?: boolean }): any {
  const root = new TransformNode("fig", scene);
  const J = (p: TransformNode, x: number, y: number, z: number) => { const n = new TransformNode("j", scene); n.parent = p; n.position.set(x, y, z); return n; };
  const put = (shape: string, p: TransformNode, color: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = src(scene, shape, color).createInstance("fp");
    m.parent = p; m.position.set(x, y, z);
    m.scaling.set(w, shape === "c" ? h / 1.6 : h, d); m.isPickable = false;
  };
  const cloth = o.shirt || o.skin, pants = o.shorts;
  const hip = J(root, 0, 0.92, 0);
  put("c", hip, pants, 0, 0.02, 0, 0.36, 0.26, 0.23);
  const leg = (sd: number) => {
    const th = J(hip, sd * 0.1, 0, 0), kn = J(th, 0, -0.44, 0);
    put("c", th, o.trousers ? pants : o.skin, 0, -0.22, 0, 0.17, 0.48, 0.18);
    if (!o.trousers) put("c", th, pants, 0, -0.15, 0, 0.195, 0.32, 0.205);
    put("c", kn, o.trousers ? pants : o.skin, 0, -0.22, 0, 0.125, 0.48, 0.13);
    put("b", kn, "#1b1b1b", 0, -0.47, 0.05, 0.11, 0.08, 0.27);
    return [th, kn];
  };
  const [tL, kL] = leg(-1), [tR, kR] = leg(1);
  const spine = J(hip, 0, 0.02, 0);
  put("c", spine, cloth, 0, 0.17, 0, 0.32, 0.36, 0.2);
  put("c", spine, cloth, 0, 0.47, 0, 0.4, 0.4, 0.23);
  put("c", spine, o.skin, 0, 0.7, 0, 0.1, 0.14, 0.1);
  put("s", spine, o.skin, 0, 0.86, 0, 0.19, 0.24, 0.21);
  put("s", spine, o.hair, 0, 0.92, -0.012, 0.205, 0.17, 0.23);
  if (o.long) put("c", spine, o.hair, 0, 0.76, -0.1, 0.17, 0.3, 0.07);
  put("s", spine, "#111111", -0.045, 0.88, 0.1, 0.03, 0.03, 0.02);
  put("s", spine, "#111111", 0.045, 0.88, 0.1, 0.03, 0.03, 0.02);
  const arm = (sd: number) => {
    const sh = J(spine, sd * 0.235, 0.62, 0), el = J(sh, 0, -0.29, 0);
    put("c", sh, cloth, 0, -0.13, 0, 0.11, 0.3, 0.11);
    put("c", el, o.skin, 0, -0.13, 0, 0.085, 0.3, 0.085);
    put("s", el, o.skin, 0, -0.3, 0, 0.09, 0.09, 0.09);
    return [sh, el];
  };
  const [sL, eL] = arm(-1), [sR, eR] = arm(1);
  root.scaling.setAll((VENUE_H * rnd(0.94, 1.06)) / 1.95);
  return { root, hip, spine, tL, kL, tR, kR, sL, eL, sR, eR, ph: rnd(0, 6.28), kickT: 0, angry: 0 };
}
function pose(f: any, mode: string, t: number) {
  const w = t + f.ph;
  let tl = 0, tr = 0, kl = 0, kr = 0, sl = 0, sr = 0, el = -0.1, er = -0.1, lean = 0, hy = 0.92;
  switch (mode) {
    case "walk": {
      const p = w * 6.5, s = Math.sin(p), c = Math.cos(p);
      tl = s * 0.55; tr = -s * 0.55; kl = Math.max(0, -c) * 0.9; kr = Math.max(0, c) * 0.9;
      sl = -s * 0.5; sr = s * 0.5; el = er = -0.35; hy = 0.92 + Math.abs(c) * 0.025 - 0.015; lean = 0.05; break;
    }
    case "run": {
      const p = w * 10, s = Math.sin(p), c = Math.cos(p);
      tl = s * 0.95; tr = -s * 0.95; kl = Math.max(0, -c) * 1.6; kr = Math.max(0, c) * 1.6;
      sl = -s * 0.9; sr = s * 0.9; el = er = -1.4; hy = 0.92 + Math.abs(c) * 0.05 - 0.04; lean = 0.22; break;
    }
    case "cheer": {
      sl = -2.9 + Math.sin(w * 9) * 0.3; sr = -2.9 + Math.sin(w * 9 + 1.3) * 0.3; el = er = -0.25; kl = kr = 0.25;
      hy = 0.92 + Math.abs(Math.sin(w * 4.5)) * 0.15 - 0.05; break;
    }
    case "swim": {
      sl = w * 6; sr = w * 6 + Math.PI; el = er = -0.4;
      const s = Math.sin(w * 14); tl = s * 0.3; tr = -s * 0.3; kl = Math.max(0, s) * 0.4; kr = Math.max(0, -s) * 0.4; break;
    }
    case "swing": {
      tl = tr = -1.45 + Math.sin(w * 3) * 0.2; kl = kr = 1.3 + Math.sin(w * 3 + 1) * 0.25;
      sl = sr = -2.3 + Math.sin(w * 6) * 0.2; el = er = -0.5; hy = 0.1; break;
    }
    case "lounge": { tl = tr = -1.5; kl = kr = 0.12; sl = sr = -0.3; el = er = -1.0; lean = -0.6; hy = 0.12; break; }
    default: { const b = Math.sin(w * 2); hy = 0.92 + b * 0.006; sl = b * 0.04; sr = -b * 0.04; el = er = -0.12; kl = kr = 0.04; }
  }
  if (f.kickT > 0) { tr = -1.25 * Math.min(1, f.kickT / 0.15); kr = 0.3; }
  if (f.angry > 0) { sl = -2.4 + Math.sin(w * 18) * 0.6; sr = -2.4 + Math.sin(w * 18 + 2) * 0.6; el = er = -0.4; }
  f.tL.rotation.x = tl; f.tR.rotation.x = tr; f.kL.rotation.x = kl; f.kR.rotation.x = kr;
  f.sL.rotation.x = sl; f.sR.rotation.x = sr; f.eL.rotation.x = el; f.eR.rotation.x = er;
  f.spine.rotation.x = lean; f.hip.position.y = hy;
  f.root.rotation.x = mode === "swim" ? 1.45 : 0;
}

export function setupVenues(scene: Scene) {
  let T = 0, cd = 0;
  const fig = (o: any = {}) => figure(scene, { shirt: o.shirt, shorts: o.shorts || (o.trousers ? pickOf(PANTS) : pickOf(SHORTS)), skin: pickOf(SKIN), hair: pickOf(HAIR), long: Math.random() < 0.35, trousers: !!o.trousers });

  function build(v: any) {
    v.on = true; v.agents = []; v.jobs = []; v.goalT = 0;
    const n = COUNT[v.kind] || [0, 0];
    const add = (f: () => void) => v.jobs.push(f);
    if (v.kind === "funfair") {
      for (let i = 0; i < n[0]; i++) add(() => {
        const f = fig({ shirt: pickOf(SHIRT), trousers: Math.random() < 0.6 }), q = funPoint();
        f.root.position.set(v.cx + q[0], 0, v.cz + q[1]);
        v.agents.push({ f, kind: "walker", tx: v.cx + q[0], tz: v.cz + q[1], wait: rnd(0, 3), sp: 0.8 * VENUE_H });
      });
      for (let i = 0; i < n[1]; i++) add(() => {
        const ch = v.chairs && v.chairs.length ? v.chairs[(i * 3) % v.chairs.length] : null;
        if (!ch || ch.isDisposed()) return;
        const f = fig({ shirt: pickOf(SHIRT), trousers: Math.random() < 0.6 });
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
        const f = fig({ shirt: pickOf(SHIRT), trousers: Math.random() < 0.6 });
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
