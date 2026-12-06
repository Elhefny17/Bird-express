import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, Vector3, SceneLoader } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { CELL, ASPH } from "./layout";
import { publish } from "./roofs";

const MAX_CARS = 40;
const NEAR_MIN = 60, NEAR_MAX = 330, FAR = 420;
const LANE = 4.5;                 // بُعد حارة السيارة عن نص الطريق
const STOP = 11.5;                // مكان خط الوقوف قبل نص التقاطع
const GREEN = 8, YEL = 1.5, CYCLE = GREEN + YEL;
const CAR_YAW = 0;                // لو السيارات بتمشي بضهرها: Math.PI
const COL: Record<string, Color3> = { g: new Color3(0.15, 1, 0.3), y: new Color3(1, 0.85, 0.1), r: new Color3(1, 0.12, 0.1) };

export function setupTraffic(scene: Scene) {
  const tpl: any[] = [];
  const cars: any[] = [];
  (window as any).__cars = cars;
  let time = 0;

  async function loadTpl(rel: string): Promise<any> {
    try {
      const parts = rel.split("/");
      const file = encodeURIComponent(parts.pop() as string);
      const dir = parts.map(encodeURIComponent).join("/");
      const r: any = await SceneLoader.ImportMeshAsync("", "/models/" + dir + "/", file, scene);
      r.animationGroups.forEach((a: any) => a.stop());
      const root = r.meshes[0];
      r.meshes.forEach((m: any) => m.computeWorldMatrix(true));
      const b = root.getHierarchyBoundingVectors(true);
      const size = b.max.subtract(b.min);
      if (!(size.x > 0 && size.z > 0)) return null;
      r.meshes.forEach((m: any) => { m.isVisible = false; m.isPickable = false; });
      const name = rel.toLowerCase();
      const target = /bus/.test(name) ? 22 : /truck|fire/.test(name) ? 17 : 9.2;
      const xLong = size.x > size.z * 1.2;
      return { root, center: b.min.add(size.scale(0.5)), minY: b.min.y, scale: target / Math.max(size.x, size.z), len: target, nm: name, wid: (Math.min(size.x, size.z) * target) / Math.max(size.x, size.z), hgt: (size.y * target) / Math.max(size.x, size.z), yaw: xLong ? -Math.PI / 2 : 0 };
    } catch (e) { return null; }
  }
  fetch("/models/manifest.json").then((r) => r.json()).then(async (m: any) => {
    const list = ((m.vehicles || []) as string[]).filter((p) => /\/cars\//.test(p) && !/hover|bike/i.test(p));
    for (const rel of list) { const t = await loadTpl(rel); if (t) tpl.push(t); }
  }).catch(() => { /* skip */ });

  // ---------- الإشارات ----------
  function light(axis: number): string {
    const t = time % (2 * CYCLE);
    const mine = axis === 0 ? t : (t + CYCLE) % (2 * CYCLE);
    if (mine < GREEN) return "g";
    if (mine < CYCLE) return "y";
    return "r";
  }
  const pm = new StandardMaterial("tlPoleM", scene);
  pm.diffuseColor = new Color3(0.2, 0.2, 0.22); pm.specularColor = Color3.Black();
  const poleSrc = MeshBuilder.CreateCylinder("tlPole", { diameter: 0.7, height: 12.8, tessellation: 8 }, scene);
  poleSrc.material = pm; poleSrc.isVisible = false;
  const mkBead = (name: string) => {
    const m = new StandardMaterial(name + "M", scene);
    m.disableLighting = true; m.emissiveColor = COL.r.clone(); m.diffuseColor = Color3.Black();
    const b = MeshBuilder.CreateSphere(name, { diameter: 1.8, segments: 8 }, scene);
    b.material = m; b.isVisible = false;
    return { b, m };
  };
  const bA = mkBead("tlA"), bB = mkBead("tlB");
  const ints = new Map<string, TransformNode>();
  let lastKey = "", lastState = "";
  function makeInt(i: number, j: number): TransformNode {
    const n = new TransformNode("int", scene);
    const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL, o = ASPH / 2 + 1.6;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const p = poleSrc.createInstance("p"); p.position.set(cx + sx * o, 6.4, cz + sz * o); p.parent = n; p.isPickable = false;
      const a = bA.b.createInstance("a"); a.position.set(cx + sx * o, 12.0, cz + sz * o); a.parent = n; a.isPickable = false;
      const b = bB.b.createInstance("b"); b.position.set(cx + sx * o, 10.0, cz + sz * o); b.parent = n; b.isPickable = false;
    }
    return n;
  }
  function refreshLights(px: number, pz: number) {
    const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL);
    const key = ci + "," + cj;
    if (key !== lastKey) {
      lastKey = key;
      ints.forEach((n, k) => {
        const ab = k.split(",").map(Number);
        if (Math.abs(ab[0] - ci) > 4 || Math.abs(ab[1] - cj) > 4) { n.dispose(); ints.delete(k); }
      });
      for (let a = ci - 3; a <= ci + 3; a++) for (let b = cj - 3; b <= cj + 3; b++) {
        const k = a + "," + b;
        if (!ints.has(k)) ints.set(k, makeInt(a, b));
      }
    }
    const l0 = light(0), l1 = light(1);
    if (l0 + l1 !== lastState) { lastState = l0 + l1; bA.m.emissiveColor = COL[l0].clone(); bB.m.emissiveColor = COL[l1].clone(); }
  }

  // ---------- السيارات ----------
  function makeCar(): any {
    const t = tpl[Math.floor(Math.random() * tpl.length)];
    const holder = new TransformNode("car", scene);
    const fix = new TransformNode("carfix", scene);
    fix.parent = holder; fix.rotation.y = t.yaw; fix.scaling.setAll(t.scale);
    const c0: any = t.root.instantiateHierarchy(fix);
    if (!c0) { holder.dispose(); return null; }
    c0.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
    return { node: holder, len: t.len, nm: t.nm, wid: t.wid, hgt: t.hgt, axis: 0, dir: 1, lane: 0, s: 0, v: 0, v0: 10 };
  }
  function apply(c: any) {
    const x = c.axis === 0 ? c.s : c.lane, z = c.axis === 0 ? c.lane : c.s;
    c.node.position.set(x, 0, z);
    const yaw = c.axis === 0 ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI);
    c.node.rotation.y = yaw + CAR_YAW;
  }
  function spawn(c: any, px: number, pz: number): boolean {
    for (let t = 0; t < 30; t++) {
      const axis = Math.random() < 0.5 ? 0 : 1;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const roadIdx = Math.floor((axis === 0 ? pz : px) / CELL) + Math.floor(Math.random() * 5) - 2;
      const road = (roadIdx + 0.5) * CELL;
      const lane = axis === 0 ? road + (dir > 0 ? -LANE : LANE) : road + (dir > 0 ? LANE : -LANE);
      const along = (axis === 0 ? px : pz) + (Math.random() * 2 - 1) * NEAR_MAX;
      const x = axis === 0 ? along : lane, z = axis === 0 ? lane : along;
      const d = Math.hypot(x - px, z - pz);
      if (d < NEAR_MIN || d > NEAR_MAX) continue;
      if (Math.abs(along - (Math.round(along / CELL - 0.5) + 0.5) * CELL) < 22) continue;
      if (cars.some((o) => o !== c && o.axis === axis && Math.abs(o.lane - lane) < 1 && Math.abs(o.s - along) < 26)) continue;
      c.axis = axis; c.dir = dir; c.lane = lane; c.s = along; c.v0 = 9 + Math.random() * 6; c.v = c.v0 * 0.5;
      apply(c);
      return true;
    }
    return false;
  }

  function update(dt: number, px: number, pz: number) {
    if (!(window as any).__started) return;
    time += dt;
    refreshLights(px, pz);
    if (tpl.length && cars.length < MAX_CARS) {
      const c = makeCar();
      if (c) { if (spawn(c, px, pz)) cars.push(c); else c.node.dispose(); }
    }
    for (const c of cars) {
      const d = c.dir;
      const center = d > 0 ? (Math.floor(c.s / CELL - 0.5) + 1.5) * CELL : (Math.ceil(c.s / CELL - 0.5) - 0.5) * CELL;
      const front = c.s + (d * c.len) / 2;
      const toStop = (center - front) * d - STOP;
      let vmax = c.v0;
      if (toStop > -1) {
        const L = light(c.axis);
        const brake = (c.v * c.v) / 12;
        if (L === "r" || (L === "y" && toStop > brake)) vmax = Math.min(vmax, Math.sqrt(10 * Math.max(0, toStop)));
      }
      for (const o of cars) {
        if (o === c || o.axis !== c.axis || o.dir !== c.dir || Math.abs(o.lane - c.lane) > 1) continue;
        const gap = (o.s - c.s) * d - (o.len + c.len) / 2;
        if (gap > -1 && gap < 18) vmax = Math.min(vmax, Math.max(0, (gap - 2.5) * 1.5));
      }
      const B: any = (window as any).__bird;
      let blocked = false;
      if (B && B.y < 9) {
        const along = c.axis === 0 ? B.x : B.z, side = c.axis === 0 ? B.z : B.x;
        const ahead = (along - c.s) * d - c.len / 2;       // المسافة بين مقدمة العربية والطائر
        if (ahead > -2 && ahead < 26 && Math.abs(side - c.lane) < 6) {
          vmax = Math.min(vmax, Math.max(0, (ahead - 4) * 1.5));
          blocked = true;
        }
      }
      c.blockT = blocked && c.v < 1 ? (c.blockT || 0) + dt : 0;
      if (c.blockT > 1.4 && !c.honked) {
        c.honked = true;
        window.dispatchEvent(new CustomEvent("sky:horn", { detail: { x: c.node.position.x, z: c.node.position.z } }));
      }
      if (!blocked) c.honked = false;
      c.v += Math.max(-9 * dt, Math.min(4 * dt, vmax - c.v));
      if (c.v < 0) c.v = 0;
      c.s += d * c.v * dt;
      apply(c);
      if (Math.hypot(c.node.position.x - px, c.node.position.z - pz) > FAR) spawn(c, px, pz);
    }

    publish("cars", cars.map((c) => {
      const q = c.node.position;
      const m = c.m || (c.m = { x: 0, z: 0, hx: 1, hz: 1, top: 2, bot: 0, dx: 0, dz: 0 });
      m.dx = c.lx === undefined ? 0 : q.x - c.lx; m.dz = c.lz === undefined ? 0 : q.z - c.lz;
      c.lx = q.x; c.lz = q.z;
      m.x = q.x; m.z = q.z;
      const L = c.len / 2, W = (c.wid || c.len * 0.42) / 2;
      m.hx = c.axis === 0 ? L : W; m.hz = c.axis === 0 ? W : L;
      m.top = c.hgt || 2.2;
      return m;
    }));
  }

  function collide(p: any, r: number) {
    if (true) return;   // التصادم بقى في roofs.ts
    for (const c of cars) {
      const q = c.node.position;
      const rad = Math.max(2.4, c.len * 0.5) + r * 0.5;
      const dx = p.x - q.x, dz = p.z - q.z, dd = Math.hypot(dx, dz);
      if (dd < rad && p.y < 3) {
        const nx = dd > 1e-4 ? dx / dd : 1, nz = dd > 1e-4 ? dz / dd : 0;
        p.x = q.x + nx * rad; p.z = q.z + nz * rad;
      }
    }
  }

  return { update, collide };
}
