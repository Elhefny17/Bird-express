import { Scene, Vector3 } from "@babylonjs/core";
import { makeSplat } from "./eggsplat";

const MAX_STUCK = 40, LIFE = 45;

// بيضة بتلزق في اللي وقعت عليه (عربية، إنسان، حيوان، زبون) وتتحرك معاه
export function setupEggStick(scene: Scene, size: () => number) {
  const stuck: Array<{ root: any; t: number }> = [];
  const W: any = window;
  const wp = (n: any) => { n.computeWorldMatrix(true); return n.getAbsolutePosition(); };
  function attach(node: any, wx: number, wy: number, wz: number, ox: number, oy: number, oz: number, sz: number, up: boolean) {
    node.computeWorldMatrix(true);
    const m = node.getWorldMatrix(), inv = m.clone().invert(), sc = new Vector3();
    m.decompose(sc);
    const root: any = makeSplat(scene, 0, 0, 0, sz / Math.max(0.01, sc.x));
    root.parent = node;
    root.position.copyFrom(Vector3.TransformCoordinates(new Vector3(wx, wy, wz), inv));
    if (up) root.rotation.set(0, Math.random() * 6.28, 0);
    else { const n = Vector3.TransformNormal(new Vector3(ox, oy, oz), inv); root.rotation.set(Math.PI / 2, Math.atan2(n.x, n.z), 0); }
    stuck.push({ root, t: LIFE });
    while (stuck.length > MAX_STUCK) { const o: any = stuck.shift(); try { o.root.dispose(); } catch (e) { /* skip */ } }
  }
  function cyl(node: any, h: number, r: number, x: number, y: number, z: number, sz: number): boolean {
    if (!node || node.isDisposed()) return false;
    const p = wp(node), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d > r || y < p.y || y > p.y + h) return false;
    const ux = d > 1e-3 ? dx / d : 0, uz = d > 1e-3 ? dz / d : 1, r0 = 0.16 * h;
    const ly = Math.max(p.y + 0.3 * h, Math.min(p.y + 0.85 * h, y));
    attach(node, p.x + ux * r0, ly, p.z + uz * r0, ux, 0, uz, sz, false);
    return true;
  }
  function car(c: any, x: number, y: number, z: number, sz: number): boolean {
    const node = c.node;
    if (!node || node.isDisposed()) return false;
    const p = wp(node), hgt = c.hgt || 2.2, wid = c.wid || c.len * 0.42;
    const hx = (c.axis === 0 ? c.len : wid) / 2, hz = (c.axis === 0 ? wid : c.len) / 2, dx = x - p.x, dz = z - p.z;
    if (Math.abs(dx) > hx + 0.3 || Math.abs(dz) > hz + 0.3 || y < p.y || y > p.y + hgt + 0.3) return false;
    const nx = dx / hx, nz = dz / hz, sy = Math.max(p.y + 0.3, Math.min(p.y + hgt - 0.2, y));
    if (y > p.y + hgt * 0.75 || (Math.abs(nx) < 0.85 && Math.abs(nz) < 0.85)) {
      attach(node, Math.max(p.x - hx, Math.min(p.x + hx, x)), p.y + hgt + 0.03, Math.max(p.z - hz, Math.min(p.z + hz, z)), 0, 1, 0, sz, true);
    } else if (Math.abs(nx) >= Math.abs(nz)) {
      const sg = dx >= 0 ? 1 : -1; attach(node, p.x + sg * (hx + 0.03), sy, z, sg, 0, 0, sz, false);
    } else {
      const sg = dz >= 0 ? 1 : -1; attach(node, x, sy, p.z + sg * (hz + 0.03), 0, 0, sg, sz, false);
    }
    return true;
  }
  W.__eggStick = (x: number, y: number, z: number): boolean => {
    const sz = Math.max(0.5, 0.45 * size());
    for (const c of W.__cars || []) if (car(c, x, y, z, sz)) return true;
    for (const w of W.__walkers || []) if (cyl(w.holder, w.h || 7.5, 0.22 * (w.h || 7.5), x, y, z, sz * 0.9)) return true;
    for (const g of W.__chatters || []) for (const p of g.people) if (cyl(p.holder, 7.5, 1.7, x, y, z, sz * 0.9)) return true;
    const cu = W.__cust ? W.__cust() : null;
    if (cu && cyl(cu, 7.5, 1.7, x, y, z, sz * 0.9)) return true;
    for (const a of W.__animals || []) if (cyl(a.holder, 0.6 * (a.L || 4), 0.4 * (a.L || 4), x, y, z, sz)) return true;
    for (const v of W.__venues || []) if (v.on) for (const a of v.agents) if (a.kind !== "swimmer" && cyl(a.f.root, 3.2, 0.7, x, y, z, sz * 0.5)) return true;
    return false;
  };
  scene.onBeforeRenderObservable.add(() => {
    const dt = scene.getEngine().getDeltaTime() / 1000;
    for (let i = stuck.length - 1; i >= 0; i--) {
      stuck[i].t -= dt;
      if (stuck[i].t <= 0) { try { stuck[i].root.dispose(); } catch (e) { /* skip */ } stuck.splice(i, 1); }
    }
  });
}
