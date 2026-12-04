import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, DynamicTexture, Vector3, Curve3 } from "@babylonjs/core";
import { registerVenue } from "./venues";

type Fn = (dt: number, t: number) => void;
const live: Array<{ node: TransformNode; fn: Fn }> = [];
const cache = new Map<string, StandardMaterial>();
let started = false, TT = 0;

function mat(scene: Scene, c: string, glow = false): StandardMaterial {
  const key = c + (glow ? "g" : "");
  let m = cache.get(key);
  if (m) return m;
  m = new StandardMaterial("fm" + key, scene);
  m.diffuseColor = Color3.FromHexString(c);
  m.specularColor = Color3.Black();
  if (glow) { m.emissiveColor = Color3.FromHexString(c); m.disableLighting = true; }
  cache.set(key, m);
  return m;
}
function stripes(scene: Scene, c1: string, c2: string): StandardMaterial {
  const key = "s" + c1 + c2;
  let m = cache.get(key);
  if (m) return m;
  const t = new DynamicTexture("st" + key, { width: 256, height: 64 }, scene, true);
  const g = t.getContext() as any;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(i * 32, 0, 32, 64); }
  t.update();
  m = new StandardMaterial("stm" + key, scene);
  m.diffuseTexture = t; m.specularColor = Color3.Black(); m.backFaceCulling = false;
  cache.set(key, m);
  return m;
}
function plazaMat(scene: Scene): StandardMaterial {
  let m = cache.get("plaza");
  if (m) return m;
  const t = new DynamicTexture("fplaza", { width: 256, height: 256 }, scene, true);
  const g = t.getContext() as any;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? "#f7d6e0" : "#fdf0d5"; g.fillRect(i * 32, j * 32, 32, 32); }
  t.update(); t.uScale = 11; t.vScale = 11;
  m = new StandardMaterial("fplazam", scene);
  m.diffuseTexture = t; m.specularColor = Color3.Black(); m.zOffset = -5;
  cache.set("plaza", m);
  return m;
}
function signMat(scene: Scene): StandardMaterial {
  const t = new DynamicTexture("fsign", { width: 512, height: 128 }, scene, true);
  const g = t.getContext() as any;
  g.fillStyle = "#3b1f5e"; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = "#ffd166"; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = "#ffd166"; g.font = "bold 60px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("🎡 FUN FAIR 🎢", 256, 68);
  t.update();
  const m = new StandardMaterial("fsignm", scene);
  m.diffuseTexture = t; m.emissiveColor = new Color3(0.6, 0.6, 0.6); m.specularColor = Color3.Black(); m.backFaceCulling = false;
  return m;
}

export function buildFunfair(scene: Scene, node: TransformNode, cx: number, cz: number, bl: any[]) {
  const reg: any = { kind: "funfair", node, cx, cz, chairs: [] };
  registerVenue(reg);
  if (!started) {
    started = true;
    scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000);
      TT += dt;
      for (let i = live.length - 1; i >= 0; i--) {
        if (live[i].node.isDisposed()) { live.splice(i, 1); continue; }
        live[i].fn(dt, TT);
      }
    });
  }
  const M = (c: string, glow = false) => mat(scene, c, glow);
  const add = (n: TransformNode, fn: Fn) => live.push({ node: n, fn });
  const solid = (x0: number, x1: number, z0: number, z1: number, top: number) =>
    bl.push({ x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z1, top, kind: "stand" });
  const tn = (name: string, parent: TransformNode, x: number, y: number, z: number) => {
    const n = new TransformNode(name, scene); n.parent = parent; n.position.set(x, y, z); return n;
  };
  const put = (m: any, p: TransformNode, x: number, y: number, z: number) => { m.parent = p; m.position.set(x, y, z); m.isPickable = false; return m; };
  const box = (p: TransformNode, c: string, x: number, y: number, z: number, w: number, h: number, d: number, glow = false) => {
    const m = MeshBuilder.CreateBox("fb", { width: w, height: h, depth: d }, scene); m.material = M(c, glow); return put(m, p, x, y, z);
  };
  const cyl = (p: TransformNode, c: string, x: number, y: number, z: number, dia: number, h: number, mt?: any) => {
    const m = MeshBuilder.CreateCylinder("fc", { diameter: dia, height: h, tessellation: 24 }, scene); m.material = mt || M(c); return put(m, p, x, y, z);
  };
  const ball = (p: TransformNode, c: string, x: number, y: number, z: number, d: number) => {
    const m = MeshBuilder.CreateSphere("fs", { diameter: d, segments: 6 }, scene); m.material = M(c, true); return put(m, p, x, y, z);
  };
  const cone = (p: TransformNode, mt: any, x: number, y: number, z: number, dia: number, h: number) => {
    const m = MeshBuilder.CreateCylinder("fk", { height: h, diameterTop: 0.4, diameterBottom: dia, tessellation: 24 }, scene); m.material = mt; return put(m, p, x, y, z);
  };

  // الساحة
  const gr = MeshBuilder.CreateGround("fgr", { width: 90, height: 90 }, scene);
  gr.material = plazaMat(scene); gr.parent = node; gr.position.set(cx, 0.08, cz); gr.isPickable = false;

  // ---------- العجلة الدوّارة ----------
  {
    const root = tn("ferris", node, cx - 18, 0, cz + 14);
    const R = 22, H = 27;
    const wheel = tn("fwheel", root, 0, H, 0);
    const rim = MeshBuilder.CreateTorus("frim", { diameter: 2 * R, thickness: 0.8, tessellation: 56 }, scene);
    rim.material = M("#e84a5f"); rim.rotation.x = Math.PI / 2; put(rim, wheel, 0, 0, 0);
    for (let k = 0; k < 8; k++) { const sp = box(wheel, "#f4f1de", 0, 0, 0, 0.3, 2 * R, 0.3); sp.rotation.z = (k * Math.PI) / 8; }
    const cabins: TransformNode[] = [];
    const cols = ["#ffd166", "#06d6a0", "#118ab2", "#ef476f"];
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI * 2) / 16;
      const c = tn("cab", wheel, Math.cos(a) * R, Math.sin(a) * R, 0);
      box(c, cols[k % 4], 0, -1.6, 0, 3.4, 2.4, 3);
      box(c, "#f4f1de", 0, -0.2, 0, 3.8, 0.4, 3.4);
      cabins.push(c);
    }
    for (let k = 0; k < 24; k++) { const a = (k * Math.PI * 2) / 24; ball(wheel, "#fff3a0", Math.cos(a) * (R + 0.6), Math.sin(a) * (R + 0.6), 0, 0.9); }
    const axle = cyl(wheel, "#3d405b", 0, 0, 0, 2, 9); axle.rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const L = Math.hypot(12, H);
      const leg = box(root, "#3d405b", sx * 6, H / 2, sz * 3.2, 0.9, L, 0.9);
      leg.rotation.z = sx * Math.atan2(12, H);
      solid(sx * 12 - 2 + (-18), sx * 12 + 2 + (-18), sz * 3.2 - 2 + 14, sz * 3.2 + 2 + 14, 22);
    }
    for (let k = -21; k <= 21; k += 6) solid(-18 + k - 3, -18 + k + 3, 14 - 5, 14 + 5, H + Math.sqrt(Math.max(0, R * R - k * k)) * 0.97);
    add(wheel, (dt) => { wheel.rotation.z -= dt * 0.14; cabins.forEach((c) => { c.rotation.z = -wheel.rotation.z; }); });
  }

  // ---------- الكاروسيل ----------
  {
    const root = tn("carousel", node, cx + 16, 0, cz + 14);
    cyl(root, "#6d597a", 0, 0.5, 0, 23, 1);
    const plat = tn("carplat", root, 0, 1, 0);
    cyl(plat, "#ffb4a2", 0, 0.2, 0, 21, 0.4);
    cyl(plat, "#e5989b", 0, 5, 0, 1.6, 10);
    cone(plat, stripes(scene, "#ef476f", "#f8f9fa"), 0, 13.5, 0, 24, 5);
    const horses: TransformNode[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const h = tn("hs", plat, Math.cos(a) * 7, 0, Math.sin(a) * 7);
      h.rotation.y = -a;
      cyl(h, "#f4f1de", 0, 5, 0, 0.25, 9);
      const body = tn("hb", h, 0, 2, 0);
      box(body, i % 2 ? "#ffd166" : "#f8f9fa", 0, 0, 0, 1.2, 1.3, 3);
      box(body, i % 2 ? "#ffd166" : "#f8f9fa", 0, 1.2, 1.5, 0.9, 1.3, 1.1);
      horses.push(body);
    }
    solid(16 - 12, 16 + 12, 14 - 12, 14 + 12, 11.5); solid(16 - 6, 16 + 6, 14 - 6, 14 + 6, 15.5);
    add(plat, (dt, t) => { plat.rotation.y += dt * 0.6; horses.forEach((b, i) => { b.position.y = 2 + Math.sin(t * 2.2 + i * 0.8) * 0.8; }); });
  }

  // ---------- برج السقوط ----------
  {
    const root = tn("drop", node, cx - 24, 0, cz - 14);
    box(root, "#3d405b", 0, 0.5, 0, 7, 1, 7);
    cyl(root, "#adb5bd", 0, 20, 0, 3, 40);
    box(root, "#e63946", 0, 41, 0, 7, 2, 7);
    const ring = tn("dring", root, 0, 3, 0);
    const tor = MeshBuilder.CreateTorus("dt", { diameter: 5, thickness: 1.3, tessellation: 24 }, scene);
    tor.material = M("#e63946"); put(tor, ring, 0, 0, 0);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; box(ring, "#ffd166", Math.cos(a) * 3.4, -1, Math.sin(a) * 3.4, 1.4, 0.5, 1.4); }
    solid(-24 - 3.5, -24 + 3.5, -14 - 3.5, -14 + 3.5, 42);
    add(ring, (dt, t) => {
      const c = t % 13;
      ring.position.y = c < 7 ? 3 + 35 * (c / 7) : c < 8 ? 38 : c < 9.2 ? 38 - 35 * Math.pow((c - 8) / 1.2, 2) : 3;
    });
  }

  // ---------- الكراسي الطائرة ----------
  {
    const root = tn("swings", node, cx + 22, 0, cz - 16);
    cyl(root, "#adb5bd", 0, 13, 0, 1.6, 26);
    const top = tn("stop", root, 0, 26, 0);
    cyl(top, "#8338ec", 0, 0, 0, 26, 0.8);
    cone(top, stripes(scene, "#ffbe0b", "#fb5607"), 0, 2.4, 0, 28, 4);
    const sw: TransformNode[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      const s = tn("sw", top, Math.cos(a) * 10, 0, Math.sin(a) * 10);
      s.rotation.y = -a;
      cyl(s, "#d9d9d9", 0, -4, 0, 0.12, 8);
      box(s, ["#06d6a0", "#ef476f", "#ffd166", "#118ab2"][i % 4], 0, -8.2, 0, 1.8, 0.5, 1.8);
      sw.push(s);
    }
    solid(22 - 13, 22 + 13, -16 - 13, -16 + 13, 27.5); solid(22 - 6, 22 + 6, -16 - 6, -16 + 6, 29.5);
    reg.chairs = sw;
    add(top, (dt, t) => { const w = 0.5 - 0.5 * Math.cos(t * 0.35); top.rotation.y += dt * 1.6 * w; sw.forEach((s) => { s.rotation.z = 0.05 + 0.65 * w; }); });
  }

  // ---------- القطار الأفعواني ----------
  {
    const ys = [8, 30, 16, 34, 10, 26, 8, 32, 14, 28, 9, 22];
    const ctrl: Vector3[] = [];
    for (let k = 0; k < 12; k++) { const a = (k * Math.PI * 2) / 12, r = 36 + 3 * Math.sin(3 * k); ctrl.push(new Vector3(cx + Math.cos(a) * r, ys[k], cz + Math.sin(a) * r)); }
    const pts = Curve3.CreateCatmullRomSpline(ctrl, 14, true).getPoints();
    const root = tn("coaster", node, 0, 0, 0);
    const tube = MeshBuilder.CreateTube("ctube", { path: pts, radius: 0.6, tessellation: 8 }, scene);
    tube.material = M("#3a86ff"); put(tube, root, 0, 0, 0);
    for (let i = 0; i < pts.length; i += 7) {
      const p = pts[i];
      if (p.y > 3) { cyl(root, "#8d99ae", p.x, p.y / 2, p.z, 0.8, p.y); solid(p.x - cx - 0.6, p.x - cx + 0.6, p.z - cz - 0.6, p.z - cz + 0.6, p.y); }
    }
    const N = pts.length;
    const carts: TransformNode[] = [];
    for (let j = 0; j < 3; j++) { const c = tn("cart", root, 0, 0, 0); box(c, "#ff595e", 0, 0.9, 0, 2.4, 1.1, 3.6); carts.push(c); }
    let s = 0;
    add(root, (dt) => {
      const y0 = pts[Math.floor(s) % N].y;
      s += dt * (6 + 11 * (1 - Math.min(1, y0 / 34)));
      carts.forEach((c, j) => {
        const f = (((s - j * 3.2) % N) + N) % N, a = Math.floor(f), q = pts[(a + 1) % N], p = pts[a], k = f - a;
        c.position.set(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k + 0.4, p.z + (q.z - p.z) * k);
        c.lookAt(new Vector3(q.x, q.y + 0.4, q.z));
      });
    });
  }

  // ---------- البوابة ----------
  {
    const g = tn("gate", node, cx, 0, cz + 46);
    box(g, "#ff6b6b", -9, 5, 0, 2, 10, 2); box(g, "#ff6b6b", 9, 5, 0, 2, 10, 2);
    box(g, "#ff6b6b", 0, 11, 0, 20, 2, 2);
    const sg = MeshBuilder.CreatePlane("fsg", { width: 20, height: 5 }, scene);
    sg.material = signMat(scene); sg.rotation.y = Math.PI; put(sg, g, 0, 14.5, 0);
    for (let k = -9; k <= 9; k += 2) ball(g, "#fff3a0", k, 10, 1.2, 0.7);
    solid(-10, -8, 45, 47, 11); solid(8, 10, 45, 47, 11);
  }

  // ---------- الخيام ----------
  [[-34, 8], [-34, -6], [34, 6], [34, -6], [0, -36]].forEach((p, i) => {
    const t = tn("tent", node, cx + p[0], 0, cz + p[1]);
    box(t, ["#ffb703", "#8ecae6", "#fb8500", "#b5179e", "#06d6a0"][i], 0, 1.5, 0, 6, 3, 6);
    cone(t, stripes(scene, "#e63946", "#f1faee"), 0, 4.8, 0, 8.5, 3.2);
    solid(p[0] - 3.5, p[0] + 3.5, p[1] - 3.5, p[1] + 3.5, 6.5);
  });
}
