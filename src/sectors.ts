// Sector Culling: القطاع اللي برا الكاميرا مجسماته ما تتفحصش أصلًا
import { Scene, AbstractMesh, BoundingBox, Vector3, TransformNode } from "@babylonjs/core";
import { CELL } from "./layout";

type Sector = { node: TransformNode; box: BoundingBox; meshes: AbstractMesh[] };

export function setupSectors(scene: Scene) {
  const out: AbstractMesh[] = [], list = { data: out, length: 0 };
  let others: AbstractMesh[] = [], sectors: Sector[] = [], count = -1, frame = 0;
  function regroup() {
    const map = new Map<TransformNode, Sector>();
    others = [];
    for (const m of scene.meshes) {
      let top: any = m;
      while (top.parent) top = top.parent;
      const hit = /^[dt](-?\d+),(-?\d+)$/.exec(top.name);
      if (!hit) { others.push(m); continue; }
      let s = map.get(top);
      if (!s) {
        const x = Number(hit[1]) * CELL, z = Number(hit[2]) * CELL, h = CELL * 0.75;
        s = { node: top, meshes: [], box: new BoundingBox(new Vector3(x - h, -10, z - h), new Vector3(x + h, 450, z + h)) };
        map.set(top, s);
      }
      s.meshes.push(m);
    }
    sectors = Array.from(map.values());
  }
  scene.getActiveMeshCandidates = () => {
    // إعادة التقسيم لما المجسمات تتغير
    if (frame++ % 8 === 0 && (scene.meshes.length !== count || frame % 32 === 1)) { count = scene.meshes.length; regroup(); }
    let n = 0;
    for (let i = 0; i < others.length; i++) out[n++] = others[i];
    const off = (window as any).__noSectors;
    for (const s of sectors) {
      if (!off && (!s.node.isEnabled() || !s.box.isInFrustum(scene.frustumPlanes))) continue;
      const ms = s.meshes;
      for (let i = 0; i < ms.length; i++) out[n++] = ms[i];
    }
    out.length = n; list.length = n;
    return list as any;
  };
}
