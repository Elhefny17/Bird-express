import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, Vector3, SceneLoader } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { CELL } from "./layout";
import { publish } from "./roofs";

// ---------- الخط الأول: مونوريل حلقة حوالين وسط المدينة ----------
const K = 2.5;                    // نصف ضلع الحلقة بالبلوكات (2.5 = مربع 5×5 بلوك)
const H = 26;                     // ارتفاع مسار المونوريل
const SPEED = 18;                 // أقصى سرعة (م/ث)
const CARS = 4, CAR_LEN = 14, GAP = 2.5;
const STOP_T = 6;                 // ثواني الوقوف في كل محطة
// ---------- الخط التاني: قطار مترو على خط مستقيم مرتفع ----------
const LINE_Z = 3.5 * CELL;        // مكان الخط (منتصف شارع)
const LINE_HALF = 720;            // نصف طول الخط (م)
const H2 = 18;                    // ارتفاع خط القطار
const T_SPEED = 24;
const T_CARS = 3, T_LEN = 16;
const ST_LEN = 40;                // طول موديل المحطة
const FLIP_MONO = 0, FLIP_TRAIN = 0;   // لو الموديل ماشي بضهره: Math.PI
const R = K * CELL, P = 8 * R;

const cache = new Map<string, StandardMaterial>();
function mat(scene: Scene, c: string, glow = false): StandardMaterial {
  const key = c + (glow ? "g" : "");
  let m = cache.get(key);
  if (m) return m;
  m = new StandardMaterial("mm" + key, scene);
  m.diffuseColor = Color3.FromHexString(c);
  m.specularColor = Color3.Black();
  if (glow) { m.emissiveColor = Color3.FromHexString(c); m.disableLighting = true; }
  cache.set(key, m);
  return m;
}
function pos(s: number) {
  s = ((s % P) + P) % P;
  const side = Math.floor(s / (2 * R)), t = s - side * 2 * R;
  if (side === 0) return { x: -R + t, z: -R, dx: 1, dz: 0 };
  if (side === 1) return { x: R, z: -R + t, dx: 0, dz: 1 };
  if (side === 2) return { x: R - t, z: R, dx: -1, dz: 0 };
  return { x: -R, z: R - t, dx: 0, dz: -1 };
}
function note(t: string) {
  const d = document.createElement("div");
  d.style.cssText = "position:fixed;left:50%;top:40px;transform:translateX(-50%);z-index:30;padding:4px 12px;border-radius:8px;color:#fff;background:rgba(0,0,0,.6);font:12px monospace;pointer-events:none;max-width:90%";
  d.textContent = t;
  document.body.appendChild(d);
  window.setTimeout(() => d.remove(), 9000);
}

export function setupMonorail(scene: Scene) {
  const root = new TransformNode("monorail", scene);
  const statics: any[] = [];
  const stat = (x: number, z: number, hx: number, hz: number, bot: number, top: number) => { statics.push({ x, z, hx, hz, bot, top, dx: 0, dz: 0 }); };
  publish("monorail-static", statics);
  const box = (parent: TransformNode, c: string, x: number, y: number, z: number, w: number, h: number, d: number, glow = false) => {
    const m = MeshBuilder.CreateBox("mb", { width: w, height: h, depth: d }, scene);
    m.material = mat(scene, c, glow); m.parent = parent; m.position.set(x, y, z); m.isPickable = false;
    return m;
  };
  // ----- المسارات -----
  const L2 = 2 * R + 4;
  box(root, "#8d99ae", 0, H, -R, L2, 1.2, 4); box(root, "#8d99ae", 0, H, R, L2, 1.2, 4);
  box(root, "#8d99ae", -R, H, 0, 4, 1.2, L2); box(root, "#8d99ae", R, H, 0, 4, 1.2, L2);
  box(root, "#ffd166", 0, H + 0.65, -R, L2, 0.15, 0.5, true); box(root, "#ffd166", 0, H + 0.65, R, L2, 0.15, 0.5, true);
  box(root, "#ffd166", -R, H + 0.65, 0, 0.5, 0.15, L2, true); box(root, "#ffd166", R, H + 0.65, 0, 0.5, 0.15, L2, true);
  box(root, "#8d99ae", 0, H2, LINE_Z, 2 * LINE_HALF + 4, 1.2, 4);
  box(root, "#7ae7ff", 0, H2 + 0.65, LINE_Z, 2 * LINE_HALF + 4, 0.15, 0.5, true);
  stat(0, -R, R + 2, 2, H - 0.6, H + 0.6); stat(0, R, R + 2, 2, H - 0.6, H + 0.6);
  stat(-R, 0, 2, R + 2, H - 0.6, H + 0.6); stat(R, 0, 2, R + 2, H - 0.6, H + 0.6);
  stat(0, LINE_Z, LINE_HALF + 2, 2, H2 - 0.6, H2 + 0.6);
  // ----- الأعمدة -----
  const pillars: Array<[number, number, number]> = [];
  const mkPillar = (h: number) => {
    const m = MeshBuilder.CreateCylinder("pil" + h, { diameter: 3, height: h, tessellation: 12 }, scene);
    m.material = mat(scene, "#6c757d"); m.isVisible = false; return m;
  };
  const pilA = mkPillar(H), pilB = mkPillar(H2);
  const seen = new Set<string>();
  const addPillar = (src: any, h: number, x: number, z: number) => {
    const k = x + "," + z + "," + h;
    if (seen.has(k)) return;
    seen.add(k); pillars.push([x, z, h]);
    const m = src.createInstance("pi" + k);
    m.parent = root; m.position.set(x, h / 2, z); m.isPickable = false;
  };
  for (let t = -R; t <= R; t += 60) for (const q of [[t, -R], [t, R], [-R, t], [R, t]]) addPillar(pilA, H, q[0], q[1]);
  for (let x = -LINE_HALF; x <= LINE_HALF; x += 60) addPillar(pilB, H2, x, LINE_Z);
  // ----- محطة من صناديق (للمونوريل، وللقطار لو مفيش موديل محطة) -----
  const boxStation = (x: number, y: number, z: number, rot: number) => {
    const st = new TransformNode("mst", scene);
    st.parent = root; st.position.set(x, y, z); st.rotation.y = rot;
    const al = rot === 0;
    stat(x, z, al ? 13 : 4.5, al ? 4.5 : 13, y + 0.6, y + 1.2);
    stat(x, z, al ? 14 : 5.5, al ? 5.5 : 14, y + 6.7, y + 7.3);
    box(st, "#e9ecef", 0, 0.9, 0, 26, 0.6, 9);
    box(st, "#1d3557", 0, 7, 0, 28, 0.6, 11);
    for (const sx of [-12, 12]) for (const sz of [-4, 4]) box(st, "#adb5bd", sx, 3.8, sz, 0.5, 6.4, 0.5);
    box(st, "#ffd166", 0, 6.5, 5.7, 10, 0.8, 0.2, true);
  };
  [[0, -R, 0], [R, 0, 1], [0, R, 0], [-R, 0, 1]].forEach((q) => boxStation(q[0], H, q[1], q[2] ? Math.PI / 2 : 0));

  // ----- الموديلات -----
  async function loadT(rel: string): Promise<any> {
    try {
      const parts = rel.split("/");
      const file = encodeURIComponent(parts.pop() as string);
      const dir = parts.map(encodeURIComponent).join("/");
      const r: any = await SceneLoader.ImportMeshAsync("", "/models/" + dir + "/", file, scene);
      r.animationGroups.forEach((a: any) => a.stop());
      r.meshes.forEach((m: any) => m.computeWorldMatrix(true));
      const rt = r.meshes[0];
      const b = rt.getHierarchyBoundingVectors(true);
      const size = b.max.subtract(b.min);
      r.meshes.forEach((m: any) => { m.isVisible = false; m.isPickable = false; });
      return { root: rt, size, center: b.min.add(size.scale(0.5)), minY: b.min.y };
    } catch (e) { return null; }
  }
  // نسخة من الموديل: طوله الأكبر على z المحلي، منتصفه في 0، وتحته على y = 0
  function inst(t: any, len: number, flip: number): TransformNode | null {
    const holder = new TransformNode("mi", scene);
    const fix = new TransformNode("mif", scene);
    fix.parent = holder;
    const longX = t.size.x > t.size.z;
    fix.scaling.setAll(len / Math.max(t.size.x, t.size.z, 0.001));
    fix.rotation.y = (longX ? -Math.PI / 2 : 0) + flip;
    const c: any = t.root.instantiateHierarchy(fix);
    if (!c) { holder.dispose(); return null; }
    c.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
    return holder;
  }
  function makeCars(tpl: any, n: number, unit: number, flip: number, beamY: number) {
    let cnt = n, ulen = unit;
    if (tpl) {
      const lo = Math.max(tpl.size.x, tpl.size.z), sh = Math.max(Math.min(tpl.size.x, tpl.size.z), 0.001);
      if (lo / sh > 5) { cnt = 1; ulen = n * unit + (n - 1) * GAP; }   // الموديل قطار كامل
    }
    const sc = tpl ? ulen / Math.max(tpl.size.x, tpl.size.z, 0.001) : 1;
    const wid = tpl ? Math.min(tpl.size.x, tpl.size.z) * sc : 3.9;
    const hgt = tpl ? tpl.size.y * sc : 3.4;
    const cars: any[] = [];
    for (let k = 0; k < cnt; k++) {
      let node: TransformNode | null = tpl ? inst(tpl, ulen, flip) : null;
      let dy = 0.6, cy = beamY + 2.6;
      if (node) node.parent = root;
      else {
        node = new TransformNode("mcar", scene); node.parent = root;
        box(node, "#f1f3f5", 0, 0, 0, 3.8, 3.2, ulen);
        box(node, "#4361ee", 0, -0.9, 0, 3.85, 0.7, ulen);
        box(node, "#1d3557", 0, 0.5, 0, 3.9, 1.0, ulen - 3);
        if (k === 0) box(node, "#fff3a0", 0, 0, ulen / 2 + 0.05, 2, 0.8, 0.2, true);
        dy = 2.3; cy = beamY + 2.3;
      }
      cars.push({ node, x: 0, z: 0, yPos: beamY + dy, cy, wid, hgt, m: { x: 0, z: 0, hx: 1, hz: 1, bot: 0, top: 0, dx: 0, dz: 0, init: 0 } });
    }
    return { cars, cnt, ulen, TL: cnt * (ulen + GAP) - GAP };
  }

  let mono: any = null, metro: any = null, msg = "";
  let dbgT = 0;
  const stopsA = [R, 3 * R, 5 * R, 7 * R];
  let head = 0, ni = 1, v = 0, dwell = 4;
  const mStops = [-LINE_HALF + 70, 0, LINE_HALF - 70];
  let tc = mStops[0], tdir = 1, ti = 1, tv = 0, tdwell = 4;

  fetch("/models/manifest.json").then((r) => r.json()).catch(() => ({})).then(async (m: any) => {
    const vs = ((m && m.vehicles) || []) as string[];
    const base = (p: string) => (p.split("/").pop() || "").toLowerCase();
    const monoP = vs.find((p) => /mono/.test(base(p)));
    const trainP = vs.find((p) => /train|metro|subway|tram/.test(base(p)) && !/station|mono/.test(base(p)));
    const stationP = vs.find((p) => /station/.test(base(p)));
    const monoT = monoP ? await loadT(monoP) : null;
    const trainT = trainP ? await loadT(trainP) : monoT;
    const stT = stationP ? await loadT(stationP) : null;
    mono = makeCars(monoT, CARS, CAR_LEN, FLIP_MONO, H);
    head = stopsA[0] + mono.TL / 2;
    metro = makeCars(trainT, T_CARS, T_LEN, FLIP_TRAIN, H2);
    publish("monorail-cars", mono.cars.map((c: any) => c.m)); publish("metro-cars", metro.cars.map((c: any) => c.m));
    mStops.forEach((x) => {
      if (stT) {
        const n = inst(stT, ST_LEN, 0);
        if (n) { n.parent = root; n.position.set(x, H2 + 0.6, LINE_Z); n.rotation.y = Math.PI / 2; return; }
      }
      boxStation(x, H2, LINE_Z, 0);
    });
    const nm = (p?: string) => (p ? (p.split("/").pop() as string) : "بدون موديل");
    msg = "🚝 مونوريل: " + nm(monoP) + " | 🚆 قطار: " + nm(trainP) + " | 🚉 محطة: " + nm(stationP);
  });

  function sync(c: any, run: any, beamY: number, alongX: boolean) {
    const m = c.m;
    m.dx = m.init ? c.x - m.x : 0; m.dz = m.init ? c.z - m.z : 0; m.init = 1;
    m.x = c.x; m.z = c.z;
    m.hx = alongX ? run.ulen / 2 : c.wid / 2; m.hz = alongX ? c.wid / 2 : run.ulen / 2;
    m.bot = beamY + 0.6; m.top = m.bot + c.hgt;
  }
  function updateMono(dt: number) {
    const TL = mono.TL;
    if (dwell > 0) { dwell -= dt; v = 0; }
    else {
      const c = (((head - TL / 2) % P) + P) % P;
      let d = stopsA[ni] - c;
      if (d < -2) d += P;
      const target = d > 0.4 ? Math.min(SPEED, Math.sqrt(2 * 2.2 * d) + 1.5) : 0;
      v += Math.max(-4 * dt, Math.min(2.2 * dt, target - v));
      head += v * dt;
      if (d <= 0.4 && v < 0.7) { dwell = STOP_T; v = 0; ni = (ni + 1) % 4; }
    }
    mono.cars.forEach((c: any, k: number) => {
      const p = pos(head - k * (mono.ulen + GAP) - mono.ulen / 2);
      c.x = p.x; c.z = p.z;
      c.node.position.set(p.x, c.yPos, p.z);
      c.node.rotation.y = Math.atan2(p.dx, p.dz);
      sync(c, mono, H, Math.abs(p.dx) > 0.5);
    });
  }
  function updateMetro(dt: number) {
    if (tdwell > 0) { tdwell -= dt; tv = 0; }
    else {
      const d = (mStops[ti] - tc) * tdir;
      const target = d > 0.4 ? Math.min(T_SPEED, Math.sqrt(2 * 2.5 * d) + 1.5) : 0;
      tv += Math.max(-4.5 * dt, Math.min(2.5 * dt, target - tv));
      tc += tdir * tv * dt;
      if (d <= 0.4 && tv < 0.7) {
        tdwell = STOP_T; tv = 0;
        if (ti + tdir < 0 || ti + tdir >= mStops.length) tdir = -tdir;
        ti += tdir;
      }
    }
    metro.cars.forEach((c: any, k: number) => {
      c.x = tc + tdir * ((metro.cnt - 1) / 2 - k) * (metro.ulen + GAP);
      c.z = LINE_Z;
      c.node.position.set(c.x, c.yPos, c.z);
      c.node.rotation.y = tdir > 0 ? Math.PI / 2 : -Math.PI / 2;
      sync(c, metro, H2, true);
    });
  }

  function tick(dt: number) {
    if (!(window as any).__started) return;
    msg = "";
    if (mono) updateMono(dt);
    if (metro) updateMetro(dt);
    dbgT += dt;
    if (dbgT > 10 && mono) { dbgT = -1e9; note("🚝 head=" + head.toFixed(0) + " v=" + v.toFixed(1) + " dwell=" + dwell.toFixed(1) + " | قطار=" + (metro ? tc.toFixed(0) : "-")); }
  }

  function collide(p: any, r: number) {
    for (const q of pillars) {
      if (p.y > q[2] + 2 || Math.abs(p.x - q[0]) > 20 || Math.abs(p.z - q[1]) > 20) continue;
      const dx = p.x - q[0], dz = p.z - q[1], d = Math.hypot(dx, dz), rad = 1.8 + r;
      if (d < rad) { const k = rad / Math.max(d, 1e-3); p.x = q[0] + dx * k; p.z = q[1] + dz * k; }
    }
  }
  (window as any).__trainPos = () => {
    const out: number[][] = [];
    for (const run of [mono, metro]) if (run) for (const c of run.cars) out.push([c.x, c.z]);
    return out;
  };
  scene.onBeforeRenderObservable.add(() => tick(Math.min(scene.getEngine().getDeltaTime() / 1000, 0.05)));
  return { update: (_dt: number) => { /* بيتحرك لوحده */ }, collide };
}
