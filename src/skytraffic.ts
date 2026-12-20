import { Scene, TransformNode, SceneLoader, Vector3, Space } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const PLANES = 3, HELIS = 2;
const PLANE_ALT = 130, HELI_ALT = 130;   // الارتفاع بالمتر (العمارات توصل 340 متر، لو عايزهم فوقها خلّيها 360)
const AIR_YAW = 0;                  // لو الطيارات بتمشي بضهرها جرّب Math.PI
const PLANE_LEN = 60, HELI_LEN = 22;

export function setupSkyTraffic(scene: Scene) {
  const planes: any[] = [], helis: any[] = [];
  let time = 0;

  async function loadTpl(rel: string, len: number): Promise<any> {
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
      r.meshes.forEach((m: any) => { m.isVisible = false; m.isPickable = false; });
      return { root, center: b.min.add(size.scale(0.5)), scale: len / Math.max(size.x, size.z, 0.001), yaw: size.x > size.z * 1.25 ? -Math.PI / 2 : 0 };
    } catch (e) { return null; }
  }
  function make(t: any): any {
    const holder = new TransformNode("air", scene);
    const fix = new TransformNode("airfix", scene);
    fix.parent = holder; fix.rotation.y = t.yaw; fix.scaling.setAll(t.scale);
    const c: any = t.root.instantiateHierarchy(fix);
    if (!c) { holder.dispose(); return null; }
    c.position.subtractInPlace(t.center);
    const rotors = holder.getChildren((n: any) => /rotor|blade|prop/i.test(n.name), false);
    return { node: holder, rotors };
  }

  fetch("/models/manifest.json").then((r) => r.json()).then(async (m: any) => {
    const list = ((m.vehicles || []) as string[]).filter((p) => /aircraft/i.test(p));
    const pr = list.find((p) => /plane|jet/i.test(p)), hr = list.find((p) => /heli/i.test(p));
    if (pr) {
      const t = await loadTpl(pr, PLANE_LEN);
      if (t) for (let i = 0; i < PLANES; i++) {
        const e = make(t);
        if (e) planes.push({ node: e.node, x: 0, y: 0, z: 0, dx: 1, dz: 0, speed: 80, ph: Math.random() * 6, fresh: true });
      }
    }
    if (hr) {
      const t = await loadTpl(hr, HELI_LEN);
      if (t) for (let i = 0; i < HELIS; i++) {
        const e = make(t);
        if (e) helis.push({ node: e.node, rotors: e.rotors, cx: 0, cz: 0, R: 250, th: Math.random() * 6.28, alt: 250, x: 0, z: 0, fresh: true });
      }
    }
  }).catch(() => { /* skip */ });

  function respawn(p: any, px: number, pz: number) {
    const a = Math.random() * 6.283;
    p.dx = Math.cos(a); p.dz = Math.sin(a);
    const off = (Math.random() * 2 - 1) * 700;
    p.x = px - p.dx * 2300 - p.dz * off;
    p.z = pz - p.dz * 2300 + p.dx * off;
    p.y = PLANE_ALT + Math.random() * 20; p.base = p.y;
    p.speed = 70 + Math.random() * 25;
  }

  function update(dt: number, px: number, pz: number) {
    if (!(window as any).__started) return;
    time += dt;
    for (const p of planes) {
      if (p.fresh) { respawn(p, px, pz); p.fresh = false; }
      p.x += p.dx * p.speed * dt; p.z += p.dz * p.speed * dt;
      if ((p.x - px) * p.dx + (p.z - pz) * p.dz > 2400) respawn(p, px, pz);
      const gyf = (window as any).__groundY;
      if (gyf) {   // اطلع فوق أي مبنى قدّامك
        let need = 0;
        for (const dd of [0, 50, 110, 190, 280]) need = Math.max(need, gyf(p.x + p.dx * dd, p.z + p.dz * dd));
        p.y += Math.max(-18 * dt, Math.min(40 * dt, Math.max(p.base || p.y, need + 35) - p.y));
      }
      p.node.position.set(p.x, p.y, p.z);
      p.node.rotation.y = Math.atan2(p.dx, p.dz) + AIR_YAW;
      p.node.rotation.z = Math.sin(time * 0.4 + p.ph) * 0.05;
    }
    for (const h of helis) {
      if (h.fresh || Math.hypot(h.cx - px, h.cz - pz) > 1300) {
        h.cx = px + (Math.random() * 2 - 1) * 500; h.cz = pz + (Math.random() * 2 - 1) * 500;
        h.R = 200 + Math.random() * 120; h.alt = HELI_ALT + Math.random() * 20; h.base = h.alt; h.fresh = false;
      }
      h.th += (26 / h.R) * dt;
      h.x = h.cx + Math.cos(h.th) * h.R; h.z = h.cz + Math.sin(h.th) * h.R;
      const gyf = (window as any).__groundY;
      if (gyf) {
        let need = 0;
        for (const dd of [0, 40, 90, 150]) need = Math.max(need, gyf(h.x - Math.sin(h.th) * dd, h.z + Math.cos(h.th) * dd));
        h.alt += Math.max(-12 * dt, Math.min(25 * dt, Math.max(h.base || h.alt, need + 25) - h.alt));
      }
      h.node.position.set(h.x, h.alt, h.z);
      h.node.rotation.y = Math.atan2(-Math.sin(h.th), Math.cos(h.th)) + AIR_YAW;
      h.node.rotation.z = 0.2;
      for (const r of h.rotors) r.rotate(Vector3.Up(), 30 * dt, Space.LOCAL);
    }
  }

  function collide(p: any, r: number) {
    const push = (x: number, y: number, z: number, rad: number) => {
      const dx = p.x - x, dy = p.y - y, dz = p.z - z, d = Math.hypot(dx, dy, dz);
      const R = rad + r * 0.5;
      if (d < R) { const k = R / Math.max(d, 1e-3); p.x = x + dx * k; p.y = y + dy * k; p.z = z + dz * k; }
    };
    for (const e of planes) push(e.x, e.y, e.z, 22);
    for (const e of helis) push(e.x, e.alt, e.z, 9);
  }

  (window as any).__air = { planes, helis };
  return { update, collide };
}
