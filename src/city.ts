import {
  Scene, TransformNode, Mesh, MeshBuilder, StandardMaterial, Color3, DynamicTexture, Texture,
  SceneLoader, AbstractMesh, Vector3,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { BLOCK, SIDE, CELL, districtOf, h2, HOME_X, HOME_Z, SPAWN_X, SPAWN_Z } from "./layout";
import { save } from "./save";
import { HOUSES } from "./storeData";

const R_DETAIL = 3;        // نصف قطر المباني (بالبلوكات)
const R_DETAIL_KEEP = 5;
const R_TALL = 8;          // نصف قطر الأبراج
const R_TALL_KEEP = 10;
const BUDGET = 2;          // كام بلوك يتبني في الفريم
const POOL_MAX = 8;
const HALF = BLOCK / 2;
const DEPTH = 30;
const LAKE_W = 86;     // أكبر بُعد للبحيرة بالمتر
const LAKE_H = 1.2;    // ارتفاع موديل البحيرة
const LAKE_SINK = 0;   // نزّل البحيرة تحت الأرض بالمتر (سالب يرفعها)

function rngFor(i: number, j: number, salt: number) {
  let a = Math.floor(h2(i, j, salt) * 4294967296) | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Tmpl = { root: AbstractMesh; size: Vector3; center: Vector3; minY: number };
type Box = { x0: number; x1: number; z0: number; z1: number; top: number };
type Blk = { i: number; j: number; node: TransformNode | null };

function makeTile(scene: Scene, kind: string): StandardMaterial {
  const S = 512, k = S / CELL;
  const tex = new DynamicTexture("tile_" + kind, { width: S, height: S }, scene, true);
  const g = tex.getContext() as any;
  g.fillStyle = "#2b2b2f"; g.fillRect(0, 0, S, S);
  const sw = (BLOCK + 2 * SIDE) * k, so = (S - sw) / 2;
  g.fillStyle = "#8d8d88"; g.fillRect(so, so, sw, sw);
  const lw = BLOCK * k, lo = (S - lw) / 2;
  const fill: Record<string, string> = { urban: "#686864", lawn: "#4b8a45", park: "#3d8c3a", lake: "#d8c898" };
  g.fillStyle = fill[kind]; g.fillRect(lo, lo, lw, lw);
  if (kind === "lake") { g.fillStyle = "#1f78a8"; g.fillRect(lo + 14, lo + 14, lw - 28, lw - 28); }
  if (kind === "park") { g.fillStyle = "#b9a77a"; g.fillRect(S / 2 - 5, lo, 10, lw); g.fillRect(lo, S / 2 - 5, lw, 10); }
  const gate = ((CELL - (BLOCK + 2 * SIDE)) / 2) * k;
  g.fillStyle = "#e3b82c";
  for (let y = gate + 30; y < S - gate - 30; y += 56) { g.fillRect(0, y, 2, 28); g.fillRect(S - 2, y, 2, 28); }
  for (let x = gate + 30; x < S - gate - 30; x += 56) { g.fillRect(x, 0, 28, 2); g.fillRect(x, S - 2, 28, 2); }
  g.fillStyle = "#e8e8e8";
  for (const b of [-30, -18, -6, 6, 18, 30]) {
    const p = b < 0 ? S + b - 3 : b - 3;
    g.fillRect(p, gate + 6, 6, 16); g.fillRect(p, S - gate - 22, 6, 16);
    g.fillRect(gate + 6, p, 16, 6); g.fillRect(S - gate - 22, p, 16, 6);
  }
  tex.update();
  tex.anisotropicFilteringLevel = 8;
  tex.wrapU = Texture.CLAMP_ADDRESSMODE; tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  const m = new StandardMaterial("tileMat_" + kind, scene);
  m.diffuseTexture = tex;
  m.specularColor = Color3.Black();
  m.zOffset = -2;
  return m;
}

const SIDES = [
  { ox: 0, oz: -HALF, dx: 1, dz: 0, nx: 0, nz: -1, rot: Math.PI, len: BLOCK },
  { ox: 0, oz: HALF, dx: 1, dz: 0, nx: 0, nz: 1, rot: 0, len: BLOCK },
  { ox: -HALF, oz: 0, dx: 0, dz: 1, nx: -1, nz: 0, rot: -Math.PI / 2, len: BLOCK - 2 * DEPTH },
  { ox: HALF, oz: 0, dx: 0, dz: 1, nx: 1, nz: 0, rot: Math.PI / 2, len: BLOCK - 2 * DEPTH },
];

export function setupCity(scene: Scene) {
  const detail = new Map<string, Blk>();
  const tall = new Map<string, Blk>();
  const boxesD = new Map<string, Box[]>();
  const boxesT = new Map<string, Box[]>();
  const styles = new Map<string, any>();
  const homeCache = new Map<string, Tmpl | null>();
  let loaded: Record<string, Tmpl[]> = {};
  let nestPaths: string[] = [];
  let ready = false, first = true;
  let lastCi = 1e9, lastCj = 1e9;
  let todo: Array<[number, number, number, number]> = [];
  let homeNode: TransformNode | null = null, homeId = "";
  let info = "🏙️ ...";


  const tiles: Record<string, Mesh> = {};
  for (const k of ["urban", "lawn", "park", "lake"]) {
    const m = MeshBuilder.CreateGround("tile_" + k, { width: CELL, height: CELL }, scene);
    m.material = makeTile(scene, k);
    m.isVisible = false;
    tiles[k] = m;
  }

  function grassMat(name: string, r: number, g2: number, b: number): StandardMaterial {
    const S = 256;
    const tx = new DynamicTexture(name + "Tex", { width: S, height: S }, scene, true);
    const g = tx.getContext() as any;
    g.fillStyle = "#4f8a3b"; g.fillRect(0, 0, S, S);
    let sd = 987654;
    const rn = () => { sd = (Math.imul(sd, 1664525) + 1013904223) | 0; return (sd >>> 0) / 4294967296; };
    for (let n = 0; n < 26; n++) {
      const x = rn() * S, y = rn() * S, rad = 25 + rn() * 45;
      const c1 = rn() < 0.5 ? "rgba(30,80,30,0.18)" : "rgba(150,170,70,0.16)";
      for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        gr.addColorStop(0, c1);
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
    }
    const cols = ["#3f7a2f", "#5b9a45", "#6aa84f", "#447f33", "#7da34a", "#35692a", "#8bb35a"];
    for (let n = 0; n < 3200; n++) {
      const x = rn() * S, y = rn() * S, l = 3 + rn() * 6, a = rn() * 6.28;
      const col = cols[Math.floor(rn() * cols.length)];
      g.strokeStyle = col; g.globalAlpha = 0.35 + rn() * 0.5; g.lineWidth = 1 + rn();
      for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
        const px = x + ox, py = y + oy;
        if (px < -10 || px > S + 10 || py < -10 || py > S + 10) continue;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke();
      }
    }
    if (name.indexOf("Park") >= 0) {
      const fc = ["#ffe14d", "#ffffff", "#ff8fb3", "#c08bff", "#ff9a3c"];
      for (let n = 0; n < 90; n++) {
        const fx = rn() * S, fy = rn() * S, col = fc[Math.floor(rn() * fc.length)];
        for (let q = 0; q < 5; q++) {
          g.fillStyle = col; g.globalAlpha = 0.9;
          g.beginPath(); g.arc(fx + (rn() - 0.5) * 9, fy + (rn() - 0.5) * 9, 1.6 + rn() * 1.4, 0, 6.283); g.fill();
        }
      }
    }
    g.globalAlpha = 1;
    tx.update();
    tx.uScale = BLOCK / 6; tx.vScale = BLOCK / 6;
    tx.anisotropicFilteringLevel = 8;
    const m = new StandardMaterial(name, scene);
    m.diffuseTexture = tx;
    m.diffuseColor = new Color3(r, g2, b);
    m.specularColor = Color3.Black();
    m.zOffset = -3;
    const im = new Image();
    im.onload = () => {
      const pt = new Texture("/textures/grass.jpg", scene);
      pt.uScale = BLOCK / 8; pt.vScale = BLOCK / 8; pt.anisotropicFilteringLevel = 8;
      m.diffuseTexture = pt;
    };
    im.src = "/textures/grass.jpg";
    return m;
  }
  const grassPark = MeshBuilder.CreateGround("grassPark", { width: BLOCK, height: BLOCK }, scene);
  grassPark.material = grassMat("grassParkMat", 1, 1, 1);
  grassPark.isVisible = false;
  const grassLawn = MeshBuilder.CreateGround("grassLawn", { width: BLOCK, height: BLOCK }, scene);
  grassLawn.material = grassMat("grassLawnMat", 0.92, 0.95, 0.78);
  grassLawn.isVisible = false;
  const pathMat = new StandardMaterial("pathMat", scene);
  pathMat.diffuseColor = new Color3(0.78, 0.7, 0.52);
  pathMat.specularColor = Color3.Black();
  pathMat.zOffset = -4;
  const pathX = MeshBuilder.CreateGround("pathX", { width: BLOCK, height: 5 }, scene);
  const pathZ = MeshBuilder.CreateGround("pathZ", { width: 5, height: BLOCK }, scene);
  pathX.material = pathMat; pathZ.material = pathMat;
  pathX.isVisible = false; pathZ.isVisible = false;

  const ptx = new DynamicTexture("plazaTex", { width: 256, height: 256 }, scene, true);
  const pg = ptx.getContext() as any;
  pg.clearRect(0, 0, 256, 256);
  pg.save(); pg.beginPath(); pg.arc(128, 128, 126, 0, Math.PI * 2); pg.clip();
  pg.fillStyle = "#b4ada0"; pg.fillRect(0, 0, 256, 256);
  pg.strokeStyle = "rgba(90,85,75,0.55)"; pg.lineWidth = 2;
  for (let q = 0; q <= 256; q += 32) {
    pg.beginPath(); pg.moveTo(q, 0); pg.lineTo(q, 256); pg.stroke();
    pg.beginPath(); pg.moveTo(0, q); pg.lineTo(256, q); pg.stroke();
  }
  pg.restore();
  pg.strokeStyle = "#7d776c"; pg.lineWidth = 7;
  pg.beginPath(); pg.arc(128, 128, 123, 0, Math.PI * 2); pg.stroke();
  ptx.hasAlpha = true; ptx.update();
  const plazaMat = new StandardMaterial("plazaMat", scene);
  plazaMat.diffuseTexture = ptx;
  plazaMat.useAlphaFromDiffuseTexture = true;
  plazaMat.specularColor = Color3.Black();
  plazaMat.zOffset = -6;
  plazaMat.backFaceCulling = false;
  const plazaPark = MeshBuilder.CreateGround("plazaPark", { width: 24, height: 24 }, scene);
  plazaPark.material = plazaMat; plazaPark.isVisible = false;

  const stx = new DynamicTexture("blobTex", { width: 128, height: 128 }, scene, true);
  const sg = stx.getContext() as any;
  sg.clearRect(0, 0, 128, 128);
  const sgr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  sgr.addColorStop(0, "rgba(0,0,0,0.55)"); sgr.addColorStop(0.6, "rgba(0,0,0,0.25)"); sgr.addColorStop(1, "rgba(0,0,0,0)");
  sg.fillStyle = sgr; sg.fillRect(0, 0, 128, 128);
  stx.hasAlpha = true; stx.update();
  const blobMat = new StandardMaterial("blobMat", scene);
  blobMat.diffuseTexture = stx;
  blobMat.useAlphaFromDiffuseTexture = true;
  blobMat.disableLighting = true;
  blobMat.emissiveColor = Color3.Black();
  blobMat.specularColor = Color3.Black();
  blobMat.zOffset = -7;
  blobMat.disableDepthWrite = true;
  blobMat.backFaceCulling = false;
  const blobSrc = MeshBuilder.CreateGround("blobSrc", { width: 1, height: 1 }, scene);
  blobSrc.material = blobMat; blobSrc.isVisible = false;
  function shadow(x: number, z: number, r: number, parent: TransformNode) {
    const m = blobSrc.createInstance("sh");
    m.position.set(x, 0.09, z);
    m.scaling.set(r * 2, 1, r * 2);
    m.parent = parent;
    m.isPickable = false;
  }

  function placeLake(t: Tmpl, cx: number, cz: number, rotY: number, parent: TransformNode) {
    try {
      const sxz = LAKE_W / Math.max(t.size.x, t.size.z);
      const w = new TransformNode("lake", scene);
      w.parent = parent;
      const c = t.root.instantiateHierarchy(w);
      if (!c) { w.dispose(); return; }
      c.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
      w.scaling.set(sxz, LAKE_H / t.size.y, sxz);
      w.position.set(cx, 0.04 - LAKE_SINK, cz);
      w.rotation.y = rotY;
    } catch (e) { /* skip */ }
  }

  async function loadTmpl(rel: string): Promise<Tmpl | null> {
    try {
      const parts = rel.split("/");
      const file = encodeURIComponent(parts.pop() as string);
      const dir = parts.map(encodeURIComponent).join("/");
      const r = await SceneLoader.ImportMeshAsync("", "/models/" + dir + "/", file, scene);
      r.animationGroups.forEach((a) => a.stop());
      const root = r.meshes[0];
      r.meshes.forEach((m) => m.computeWorldMatrix(true));
      const b = root.getHierarchyBoundingVectors(true);
      const size = b.max.subtract(b.min);
      if (!(size.y > 0) || !isFinite(size.y) || !isFinite(size.x) || !isFinite(size.z)) return null;
      r.meshes.forEach((m) => { m.isVisible = false; m.isPickable = false; });
      return { root, size, center: b.min.add(size.scale(0.5)), minY: b.min.y };
    } catch (e) { return null; }
  }

  function place(t: Tmpl, x: number, y: number, z: number, h: number, foot: number, rotY: number,
                 parent: TransformNode, boxes?: Box[], edge?: { nx: number; nz: number; inset: number }, half?: number) {
    try {
      const s = Math.min(h / t.size.y, foot / Math.max(t.size.x, t.size.z));
      if (edge) {
        const d = (t.size.z * s) / 2 + edge.inset;
        x -= edge.nx * d; z -= edge.nz * d;
      }
      const w = new TransformNode("p", scene);
      w.parent = parent;
      const c = t.root.instantiateHierarchy(w);
      if (!c) { w.dispose(); return; }
      c.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
      w.scaling.setAll(s);
      w.position.set(x, y, z);
      w.rotation.y = rotY;
      if (boxes) {
        const swap = Math.abs(Math.sin(rotY)) > 0.5;
        const hx = half !== undefined ? half : ((swap ? t.size.z : t.size.x) * s) / 2;
        const hz = half !== undefined ? half : ((swap ? t.size.x : t.size.z) * s) / 2;
        boxes.push({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, top: y + t.size.y * s });
      }
    } catch (e) { /* skip */ }
  }

  function styleOf(ri: number, rj: number) {
    const key = ri + "," + rj;
    let st = styles.get(key);
    if (st) return st;
    const sub = (pool: Tmpl[], tag: number): Tmpl[] => {
      if (!pool || !pool.length) return [];
      const a = pool.filter((_, k) => h2(ri * 31 + k, rj * 17 + tag, 5) < 0.6);
      return a.length ? a : [pool[Math.floor(h2(ri, rj, 30 + tag) * pool.length)]];
    };
    st = {
      hm: 0.75 + 0.7 * h2(ri, rj, 21),
      tm: 0.5 + h2(ri, rj, 22),
      sets: { tower: sub(loaded.tower, 1), apt: sub(loaded.apt, 2), com: sub(loaded.com, 3), vil: sub(loaded.vil, 4), tree: sub(loaded.tree, 5) },
    };
    styles.set(key, st);
    return st;
  }
  function choose(st: any, type: string, rnd: () => number): Tmpl | null {
    let p: Tmpl[] = st.sets[type];
    if (!p || !p.length) {
      for (const k of ["apt", "com", "vil", "tower"]) { if (st.sets[k].length) { p = st.sets[k]; break; } }
    }
    return p && p.length ? p[Math.floor(rnd() * p.length)] : null;
  }

  function buildDetail(i: number, j: number) {
    const key = i + "," + j;
    const dist = districtOf(i, j);
    const rnd = rngFor(i, j, 1);
    const st = styleOf(Math.floor(i / 5), Math.floor(j / 5));
    const node = new TransformNode("d" + key, scene);
    const bl: Box[] = [];
    const cx = i * CELL, cz = j * CELL;
    const kind = dist === "park" ? "park" : (dist === "suburb" || dist === "lake") ? "lawn" : "urban";
    const inst = tiles[kind].createInstance("t" + key);
    inst.position.set(cx, 0, cz);
    inst.parent = node;
    inst.isPickable = false;
    if (kind === "park" || kind === "lawn") {
      const gi = (kind === "park" ? grassPark : grassLawn).createInstance("g" + key);
      gi.position.set(cx, 0.03, cz); gi.parent = node; gi.isPickable = false;
      if (kind === "park") {
        const px = pathX.createInstance("px" + key); px.position.set(cx, 0.05, cz); px.parent = node; px.isPickable = false;
        const pz = pathZ.createInstance("pz" + key); pz.position.set(cx, 0.05, cz); pz.parent = node; pz.isPickable = false;
      }
    }

    if (dist === "lake") {
      const lk = loaded.lake && loaded.lake[0];
      if (lk) placeLake(lk, cx, cz, h2(i, j, 9) < 0.5 ? 0 : Math.PI / 2, node);
    }

    if (dist !== "park" && dist !== "lake") {
      const sub = dist === "suburb";
      const hm = st.hm;
      for (const sd of SIDES) {
        let pos = 0;
        const wMin = sub ? 20 : 22, wMax = sub ? 26 : 30;
        while (true) {
          const w = wMin + rnd() * (wMax - wMin);
          if (pos + w > sd.len) break;
          const tpos = pos + w / 2 - sd.len / 2;
          pos += w + (sub ? 3 : 0.6);
          if (sub && rnd() < 0.25) continue;
          const r = rnd();
          let type = "vil", h = 8 + rnd() * 5;
          if (dist === "downtown") { type = r < 0.8 ? "tower" : "apt"; h = (type === "tower" ? 60 + rnd() * 90 : 40 + rnd() * 30) * hm; }
          else if (dist === "commercial") { type = r < 0.12 ? "tower" : r < 0.37 ? "apt" : "com"; h = (type === "tower" ? 60 + rnd() * 50 : type === "apt" ? 45 + rnd() * 30 : 18 + rnd() * 24) * hm; }
          else if (dist === "residential") { type = r < 0.8 ? "apt" : "com"; h = (type === "apt" ? 35 + rnd() * 45 : 16 + rnd() * 18) * hm; }
          const t = choose(st, type, rnd);
          if (t) place(t, cx + sd.ox + sd.dx * tpos, 0, cz + sd.oz + sd.dz * tpos, h,
            Math.min(w, sub ? 24 : DEPTH), sd.rot, node, bl, { nx: sd.nx, nz: sd.nz, inset: sub ? 7 : 0.5 });
        }
      }
    }

    if (dist !== "lake" && loaded.lamp && loaded.lamp.length) {
      const o = HALF + SIDE / 2;
      const pts: Array<[number, number]> = [[-o, -o], [o, -o], [-o, o], [o, o], [0, -o], [0, o], [-o, 0], [o, 0]];
      for (const [ax, az] of pts) place(loaded.lamp[0], cx + ax, 0, cz + az, 9, 3, 0, node, bl, undefined, 0.35);
    }

    if (dist === "park") {
      const pz = plazaPark.createInstance("pl" + key);
      pz.position.set(cx, 0.06, cz); pz.parent = node; pz.isPickable = false;
      const bs = loaded.bench && loaded.bench[0], bn = loaded.bin && loaded.bin[0];
      if (bs) for (const [bx, bz] of [[10, 10], [-10, 10], [10, -10], [-10, -10], [30, 8], [-30, -8], [8, -30], [-8, 30]]) {
        place(bs, cx + bx, 0.03, cz + bz, 1.8, 3.6, Math.atan2(-bx, -bz), node, bl);
      }
      if (bn) for (const [bx, bz] of [[14, 0], [-14, 0], [0, 14], [0, -14], [38, 5], [-38, -5]]) {
        place(bn, cx + bx, 0.03, cz + bz, 1.8, 1.4, 0, node, bl);
      }
    }

    if (st.sets.tree.length) {
      let n = dist === "park" ? 24 : dist === "suburb" || dist === "residential" ? 4 : dist === "commercial" ? 2 : dist === "downtown" ? 1 : dist === "lake" ? 6 : 0;
      if (dist !== "park") n = Math.round(n * st.tm);
      for (let k = 0; k < n; k++) {
        const t = st.sets.tree[Math.floor(rnd() * st.sets.tree.length)];
        let x: number, z: number;
        if (dist === "park") {
          const cc = Math.floor(h2(k, 3, 77) * 6);
          x = cx + (h2(cc, 1, 78) - 0.5) * 66 + (rnd() - 0.5) * 24;
          z = cz + (h2(cc, 2, 79) - 0.5) * 66 + (rnd() - 0.5) * 24;
          if (Math.abs(x - cx) < 5 || Math.abs(z - cz) < 5 || Math.hypot(x - cx, z - cz) < 14) continue;
          if (Math.hypot(x - SPAWN_X, z - SPAWN_Z) < 14 || Math.hypot(x - HOME_X, z - HOME_Z) < 12) continue;
        } else {
          const sd = SIDES[Math.floor(rnd() * 4)];
          const u = (rnd() - 0.5) * 70;
          x = cx + sd.nx * (HALF + 1.5) + sd.dx * u; z = cz + sd.nz * (HALF + 1.5) + sd.dz * u;
        }
        place(t, x, 0, z, 9 + rnd() * 6, 8, rnd() * 6.28, node, bl, undefined, 0.5);
        shadow(x, z, 4.5, node);
      }
    }
    boxesD.set(key, bl);
    detail.set(key, { i, j, node });
  }

  function buildTall(i: number, j: number) {
    const key = i + "," + j;
    const dist = districtOf(i, j);
    const rnd = rngFor(i, j, 2);
    const st = styleOf(Math.floor(i / 5), Math.floor(j / 5));
    const node = new TransformNode("t" + key, scene);
    const bl: Box[] = [];
    let h = 0;
    if (dist === "downtown") h = (110 + rnd() * 190) * st.hm;
    else if (dist === "commercial" && rnd() < 0.3) h = (70 + rnd() * 60) * st.hm;
    if (h > 0) {
      const t = choose(st, "tower", rnd);
      if (t) place(t, i * CELL, 0, j * CELL, Math.min(h, 340), 34, Math.floor(rnd() * 4) * Math.PI / 2, node, bl);
    }
    boxesT.set(key, bl);
    tall.set(key, { i, j, node });
  }

  function plan(ci: number, cj: number) {
    detail.forEach((b, key) => {
      if (Math.max(Math.abs(b.i - ci), Math.abs(b.j - cj)) > R_DETAIL_KEEP) {
        if (b.node) b.node.dispose();
        detail.delete(key); boxesD.delete(key);
      }
    });
    tall.forEach((b, key) => {
      if (Math.max(Math.abs(b.i - ci), Math.abs(b.j - cj)) > R_TALL_KEEP) {
        if (b.node) b.node.dispose();
        tall.delete(key); boxesT.delete(key);
      }
    });
    const list: Array<[number, number, number, number]> = [];
    for (let di = -R_DETAIL; di <= R_DETAIL; di++) {
      for (let dj = -R_DETAIL; dj <= R_DETAIL; dj++) {
        const i = ci + di, j = cj + dj;
        if (!detail.has(i + "," + j)) list.push([di * di + dj * dj, i, j, 0]);
      }
    }
    for (let di = -R_TALL; di <= R_TALL; di++) {
      for (let dj = -R_TALL; dj <= R_TALL; dj++) {
        const i = ci + di, j = cj + dj, key = i + "," + j;
        if (tall.has(key)) continue;
        const d = districtOf(i, j);
        if (d === "downtown" || d === "commercial") list.push([di * di + dj * dj + 40, i, j, 1]);
        else tall.set(key, { i, j, node: null });
      }
    }
    list.sort((a, b) => a[0] - b[0]);
    todo = list;
  }

  function update(p: Vector3) {
    if (!ready) return;
    const ci = Math.round(p.x / CELL), cj = Math.round(p.z / CELL);
    if (ci !== lastCi || cj !== lastCj) { lastCi = ci; lastCj = cj; plan(ci, cj); }
    let n = 0;
    const budget = first ? 6 : BUDGET;
    while (todo.length && n < budget) {
      const it = todo.shift() as [number, number, number, number];
      try { if (it[3] === 0) buildDetail(it[1], it[2]); else buildTall(it[1], it[2]); }
      catch (e) { (it[3] === 0 ? detail : tall).set(it[1] + "," + it[2], { i: it[1], j: it[2], node: null }); }
      n++;
    }
    if (first && !todo.length) first = false;
  }

  async function placeHome() {
    const id = save.selected("house");
    if (id === homeId) return;
    homeId = id;
    if (homeNode) { homeNode.dispose(); homeNode = null; }
    const it = HOUSES.find((h) => h.id === id) || HOUSES[0];
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const want = norm(it.file.split("/").pop() || "");
    const rel = nestPaths.find((p) => norm(p.split("/").pop() || "") === want) || nestPaths[0];
    if (!rel) return;
    let t = homeCache.get(rel);
    if (t === undefined) { t = await loadTmpl(rel); homeCache.set(rel, t); }
    if (!t || id !== homeId) return;
    homeNode = new TransformNode("home", scene);
    place(t, HOME_X, 0, HOME_Z, 5, 7, 0, homeNode);
  }

  async function init() {
    let man: any = {};
    try { man = await (await fetch("/models/manifest.json")).json(); }
    catch (e) { info = "🏙️ ❌ manifest"; return; }
    const paths: string[] = man.city || [];
    nestPaths = man.nests || [];
    const f = (re: RegExp, ex?: RegExp) => paths.filter((p) => re.test(p) && !(ex && ex.test(p)));
    const lowRise = /walk_up|storey|apartment_block/i;
    const trees = f(/\/trees\//, /grass/i);
    const defs: Record<string, string[]> = {
      tower: f(/\/skyscrapers\//, lowRise),
      apt: f(/\/apartments\//).concat(paths.filter((p) => /\/skyscrapers\//.test(p) && lowRise.test(p))),
      com: f(/\/commercial\//),
      vil: f(/\/villas\//),
      tree: trees,
      lamp: f(/\/props\//).filter((p) => /lamp/i.test(p)),
      bench: f(/\/props\//).filter((p) => /bench/i.test(p)),
      bin: f(/\/props\//).filter((p) => /bin|trash/i.test(p)),
      lake: f(/\/lake\//),
    };
    const keys = Object.keys(defs);
    let done = 0;
    const total = keys.reduce((a, k) => a + Math.min(defs[k].length, POOL_MAX), 0);
    const out: Record<string, Tmpl[]> = {};
    await Promise.all(keys.map(async (k) => {
      const res = await Promise.all(defs[k].slice(0, POOL_MAX).map(async (rel) => {
        const t = await loadTmpl(rel);
        done++; info = "🏙️ " + done + "/" + total;
        return t;
      }));
      out[k] = res.filter((x): x is Tmpl => !!x);
    }));
    loaded = out;

    const ground = scene.getMeshByName("ground");
    if (ground) {
      ground.position.y = -0.1;
      const sand = new StandardMaterial("sandMat", scene);
      sand.diffuseColor = new Color3(0.72, 0.65, 0.5);
      sand.specularColor = Color3.Black();
      sand.backFaceCulling = false;
      ground.material = sand;
      const ext = ground.getBoundingInfo().boundingBox.extendSize;
      const cur = Math.max(ext.x, ext.y, ext.z);
      if (cur > 0 && cur < 20000) ground.scaling.setAll(20000 / cur);
    }
    const cam = scene.activeCamera;
    if (cam) { cam.minZ = 1; if (cam.maxZ < 30000) cam.maxZ = 30000; }

    info = "🏙️ tw" + out.tower.length + " ap" + out.apt.length + " co" + out.com.length +
      " vi" + out.vil.length + " tr" + out.tree.length + " la" + out.lamp.length;
    ready = true;
    placeHome();
    save.onChange(() => { if (ready) placeHome(); });
  }
  init();

  function collide(p: Vector3, r: number) {
    const key = Math.round(p.x / CELL) + "," + Math.round(p.z / CELL);
    for (const list of [boxesD.get(key), boxesT.get(key)]) {
      if (!list) continue;
      for (const b of list) {
        if (p.y >= b.top) continue;
        if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.top - 1.5) { p.y = b.top; continue; }
        const x0 = b.x0 - r, x1 = b.x1 + r, z0 = b.z0 - r, z1 = b.z1 + r;
        if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) {
          const dl = p.x - x0, dr = x1 - p.x, df = p.z - z0, db = z1 - p.z;
          const m = Math.min(dl, dr, df, db);
          if (m === dl) p.x = x0; else if (m === dr) p.x = x1; else if (m === df) p.z = z0; else p.z = z1;
        }
      }
    }
  }

  function groundY(x: number, z: number): number {
    const key = Math.round(x / CELL) + "," + Math.round(z / CELL);
    let y = 0;
    for (const list of [boxesD.get(key), boxesT.get(key)]) {
      if (!list) continue;
      for (const b of list) {
        if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.top > y) y = b.top;
      }
    }
    return y;
  }

  return { collide, update, groundY };
}
