// النسخة الخفيفة: نفس مباني وشوارع المدينة وفي نفس أماكنها، من غير تصادمات
import { Scene, Mesh, MeshBuilder, StandardMaterial, DynamicTexture, Color3, Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import { CELL, districtOf, h2 } from "./layout";
import { fade } from "./nature";

const TALL_SHOW = 7.5;
const R = 9.5, MODEL_RING = 4, HIGH = 350;
type Item = { t: any; x: number; z: number; s: number; r: number; tree?: boolean };

export function setupFarCopy(scene: Scene, c: any) {
  const groups: any[] = [];
  function group(mesh: Mesh) {   // مجموعة نسخ (Thin Instances)
    mesh.isPickable = false; mesh.checkCollisions = false; mesh.isVisible = true;
    mesh.alwaysSelectAsActiveMesh = true; mesh.setEnabled(false);
    const g = { mesh, buf: new Float32Array(64 * 16), n: 0, bound: null as Float32Array | null }; groups.push(g); return g;
  }
  const tm = new Matrix(), ts = new Vector3(), tp = new Vector3(), tq = new Quaternion();
  const put = (g: any, x: number, y: number, z: number, w: number, h: number, d: number, rot = 0) => {
    ts.set(w, h, d); tp.set(x, y, z); Quaternion.RotationYawPitchRollToRef(rot, 0, 0, tq);
    Matrix.ComposeToRef(ts, tq, tp, tm);
    if ((g.n + 1) * 16 > g.buf.length) { const bigger = new Float32Array(g.buf.length * 2); bigger.set(g.buf); g.buf = bigger; }
    tm.copyToArray(g.buf, g.n * 16); g.n++;
  };
  const copy = (m: Mesh, name: string) => {
    const k = ((m as any).sourceMesh || m).clone(name, null, true) as Mesh;
    k.makeGeometryUnique(); k.parent = null; k.rotationQuaternion = null;
    k.position.setAll(0); k.rotation.setAll(0); k.scaling.setAll(1);
    return k;
  };
  const flat = (name: string, color: string) => {
    const m = MeshBuilder.CreateBox(name, { size: 1 }, scene), mat = new StandardMaterial(name + "M", scene);
    mat.diffuseColor = Color3.FromHexString(color); mat.specularColor = Color3.Black(); m.material = mat;
    return group(m);
  };

  // الأرض والشوارع بنفس خامة المدينة
  const ground: any = {};
  for (const k of ["urban", "lawn", "park", "lake"]) ground[k] = group(copy(c.tiles[k], "far_" + k));
  const grass: any = { park: group(copy(c.grassPark, "far_gp")), lawn: group(copy(c.grassLawn, "far_gl")) };

  // موديلات المدينة نفسها، متجمعة حسب الخامة عشان أوامر الرسم تقل
  const models = new Map<any, any[]>();
  function parts(t: any) {
    let list = models.get(t);
    if (list) return list;
    const shift = Matrix.Translation(-t.center.x, -t.minY, -t.center.z), byMat = new Map<any, Mesh[]>();
    for (const m of t.root.getChildMeshes(false) as Mesh[]) {
      if (!m.getTotalVertices() || !m.clone) continue;
      const world = m.computeWorldMatrix(true).multiply(shift), k = copy(m, "far_part");
      k.bakeTransformIntoVertices(world);
      if (!byMat.has(m.material)) byMat.set(m.material, []);
      byMat.get(m.material)!.push(k);
    }
    list = [];
    byMat.forEach((ms, mat) => {
      let merged: Mesh | null = null;
      try { merged = ms.length > 1 ? Mesh.MergeMeshes(ms, false, true) : ms[0]; } catch (e) { merged = null; }
      if (merged && ms.length > 1) ms.forEach((x) => x.dispose());
      for (const x of merged ? [merged] : ms) {
        if (mat) { const mm = mat.clone(mat.name + "_far"); mm.backFaceCulling = false; x.material = mm; }
        list!.push(group(x));
      }
    });
    models.set(t, list);
    return list;
  }

  // مباني بعيدة: صندوق بنفس مقاس ومكان المبنى + واجهة شبابيك
  const tex = new DynamicTexture("farWin", { width: 64, height: 128 }, scene, true);
  const g2 = tex.getContext() as any;
  g2.fillStyle = "#e9e9e6"; g2.fillRect(0, 0, 64, 128); g2.fillStyle = "#56708c";
  for (let y = 4; y < 128; y += 12) for (let x = 4; x < 64; x += 12) g2.fillRect(x, y, 7, 8);
  tex.update();
  const facades = ["#d9d2c5", "#c3ccd6", "#c7ab98", "#e6e2da", "#a9bfd3"].map((col, n) => {
    const g = flat("far_box" + n, col);
    (g.mesh.material as StandardMaterial).diffuseTexture = tex;
    return g;
  });
  const leaf = group(MeshBuilder.CreateIcoSphere("far_leaf", { radius: 0.5, subdivisions: 1 }, scene));
  const leafMat = new StandardMaterial("far_leafM", scene);
  leafMat.diffuseColor = new Color3(0.25, 0.48, 0.22); leafMat.specularColor = Color3.Black(); leaf.mesh.material = leafMat;

  const water = flat("far_water", "#3f86c4"), white = flat("far_white", "#e4e6ea"),
    wheat = flat("far_wheat", "#d9b84a"), field = flat("far_field", "#5d9a3c");
  const ring = group(MeshBuilder.CreateTorus("far_ring", { diameter: 1, thickness: 0.18, tessellation: 20 }, scene));
  const ringMat = new StandardMaterial("far_ringM", scene);
  ringMat.diffuseColor = new Color3(0.55, 0.57, 0.6); ringMat.specularColor = Color3.Black(); ring.mesh.material = ringMat;

  // نفس خطوات buildDetail بالظبط عشان المكان والشكل يتطابقوا
  const cache = new Map<string, Item[]>();
  function plan(i: number, j: number): Item[] {
    const key = i + "," + j;
    let out = cache.get(key);
    if (out) return out;
    out = [];
    const dist = districtOf(i, j) as string, rnd = c.rngFor(i, j, 1);
    const st = c.styleOf(Math.floor(i / 5), Math.floor(j / 5)), cx = i * CELL, cz = j * CELL;
    if (["downtown", "commercial", "residential", "suburb"].includes(dist)) {
      const sub = dist === "suburb", hm = st.hm;
      for (const sd of c.SIDES) {
        let pos = 0;
        const wMin = sub ? 17 : 22, wMax = sub ? 23 : 30;
        while (true) {
          const w = wMin + rnd() * (wMax - wMin);
          if (pos + w > sd.len) break;
          const tpos = pos + w / 2 - sd.len / 2;
          pos += w + (sub ? 1 : 0.6);
          if (sub && rnd() < 0.05) continue;
          const r = rnd();
          let type = "vil", h = 13 + rnd() * 6;
          if (dist === "downtown") { type = r < 0.8 ? "tower" : "apt"; h = (type === "tower" ? 60 + rnd() * 90 : 40 + rnd() * 30) * hm; }
          else if (dist === "commercial") { type = r < 0.12 ? "tower" : r < 0.37 ? "apt" : "com"; h = (type === "tower" ? 60 + rnd() * 50 : type === "apt" ? 45 + rnd() * 30 : 18 + rnd() * 24) * hm; }
          else if (dist === "residential") { type = r < 0.8 ? "apt" : "com"; h = (type === "apt" ? 35 + rnd() * 45 : 16 + rnd() * 18) * hm; }
          const t = c.choose(st, type, rnd);
          if (!t) continue;
          const s = Math.min(h / t.size.y, Math.min(w, sub ? 26 : c.DEPTH) / Math.max(t.size.x, t.size.z));
          const d = (t.size.z * s) / 2 + (sub ? 4 : 0.5);
          out.push({ t, s, r: sd.rot, x: cx + sd.ox + sd.dx * tpos - sd.nx * d, z: cz + sd.oz + sd.dz * tpos - sd.nz * d });
        }
      }
    }
    const trees = st.sets.tree;
    let n = dist === "park" ? 20 : dist === "suburb" || dist === "residential" ? 4 : dist === "commercial" ? 2 : dist === "downtown" ? 1 : 0;
    if (dist !== "park") n = Math.round(n * st.tm);
    for (let k = 0; k < n && trees.length; k++) {
      const t = trees[Math.floor(rnd() * trees.length)];
      let x: number, z: number;
      if (dist === "park") { x = cx + (rnd() - 0.5) * 80; z = cz + (rnd() - 0.5) * 80; }
      else {
        const sd = c.SIDES[Math.floor(rnd() * 4)], u = (rnd() - 0.5) * 70;
        x = cx + sd.nx * (c.HALF + 1.5) + sd.dx * u; z = cz + sd.nz * (c.HALF + 1.5) + sd.dz * u;
      }
      const s = Math.min((9 + rnd() * 6) / t.size.y, 8 / Math.max(t.size.x, t.size.z));
      out.push({ t, s, r: rnd() * 6.28, x, z, tree: true });
    }
    if (cache.size > 1500) cache.clear();
    cache.set(key, out);
    return out;
  }

  function special(dist: string, x: number, z: number) {
    if (dist === "lake") put(water, x, 0.15, z, 86, 0.1, 86);
    else if (dist === "stadium") { put(field, x, 0.2, z, 60, 0.2, 45); put(ring, x, 4, z, 72, 42, 58); }
    else if (dist === "pool") { put(white, x, 0.2, z, 70, 0.2, 50); put(water, x, 0.4, z, 50, 0.2, 30); }
    else if (dist === "farm") for (let n = 0; n < 4; n++)
      put(n % 3 ? field : wheat, x + (n % 2 ? 24 : -24), 0.2, z + (n > 1 ? 24 : -24), 45, 0.2, 45);
    else if (dist === "funfair") for (let n = 0; n < 3; n++) put(ring, x + n * 24 - 24, 5, z, 22, 14, 22);
  }

  function* build(ci: number, cj: number, high: boolean) {
    for (const g of groups) g.n = 0;
    let done = 0;
    const n = Math.ceil(R);
    for (let di = -n; di <= n; di++) for (let dj = -n; dj <= n; dj++) {
      const i = ci + di, j = cj + dj, key = i + "," + j;
      if (Math.hypot(di, dj) > R - h2(i, j, 900) * 1.5) continue;   // حافة غير مربعة
      if (++done % 14 === 0) yield;   // SMOOTH
      const real = c.detail.get(key);
      if (real && real.node && !real.node.metadata?.building && !high) continue;                     // المربع الأصلي ظاهر
      const dist = districtOf(i, j) as string, cx = i * CELL, cz = j * CELL;
      const kind = dist === "park" ? "park" : dist === "suburb" ? "lawn" : dist === "lake" ? "lake" : "urban";
      put(ground[kind], cx, 0, cz, 1, 1, 1);
      if (grass[kind]) put(grass[kind], cx, 0.03, cz, 1, 1, 1);
      special(dist, cx, cz);
      const models_ = Math.max(Math.abs(di), Math.abs(dj)) <= MODEL_RING && !high;
      for (const it of plan(i, j)) {
        if (models_) for (const g of parts(it.t)) put(g, it.x, 0, it.z, it.s, it.s, it.s, it.r);
        else if (it.tree) put(leaf, it.x, it.t.size.y * it.s * 0.5, it.z, 8, it.t.size.y * it.s, 8);
        else {
          const h = it.t.size.y * it.s;
          put(facades[Math.floor(h2(Math.round(it.x), Math.round(it.z), 5) * facades.length)], it.x, h / 2, it.z,
            it.t.size.x * it.s * 0.9, h, it.t.size.z * it.s * 0.9, it.r);
        }
      }
      const tw = c.tall.get(key);
      if (!(tw && tw.node && Math.hypot(di, dj) <= TALL_SHOW)) {   // SAME_TOWER
        const rnd = c.rngFor(i, j, 2), st = c.styleOf(Math.floor(i / 5), Math.floor(j / 5));
        let h = 0;
        if (dist === "downtown") h = (110 + rnd() * 190) * st.hm;
        else if (dist === "commercial" && rnd() < 0.3) h = (70 + rnd() * 60) * st.hm;
        const t = h > 0 ? c.choose(st, "tower", rnd) : null;
        if (t) {
          const k = Math.min(Math.min(h, 340) / t.size.y, 34 / Math.max(t.size.x, t.size.z)), rot = Math.floor(rnd() * 4) * Math.PI / 2;
          for (const g of parts(t)) put(g, cx, 0, cz, k, k, k, rot);
        }
      }
    }
    for (const g of groups) {
      if (g.n) fade(g.mesh);
      g.mesh.setEnabled(g.n > 0);
      if (!g.n) continue;
      if (g.bound !== g.buf) { g.mesh.thinInstanceSetBuffer("matrix", g.buf, 16, false); g.bound = g.buf; }
      g.mesh.thinInstanceCount = g.n;
      g.mesh.thinInstanceBufferUpdated("matrix");
    }
    c.detail.forEach((b: any) => { if (b.node && !b.node.metadata?.building) b.node.setEnabled(!high); });
  }

  let last = "", frame = 0, high = false, lastCell = "", lastBuild = 0;
  let job: Generator | null = null;
  return (p: Vector3) => {
    if (job) { if (job.next().done) job = null; return; }
    if (frame++ % 15) return;
    const ci = Math.round(p.x / CELL), cj = Math.round(p.z / CELL);
    high = high ? p.y > HIGH - 30 : p.y > HIGH;
    c.tall.forEach((b: any) => { if (b.node) b.node.setEnabled(Math.hypot(b.i - ci, b.j - cj) <= TALL_SHOW); });
    let sig = ci + "," + cj + "," + high;
    c.detail.forEach((b: any, k: string) => { sig += b.node && !b.node.metadata?.building ? "|" + k : ""; });
    c.tall.forEach((b: any, k: string) => { sig += b.node ? "t" + k : ""; });
    const cell = ci + "," + cj + "," + high, now = performance.now();
    if (sig !== last && (cell !== lastCell || now - lastBuild > 2000)) { last = sig; lastCell = cell; lastBuild = now; job = build(ci, cj, high); }
  };
}
