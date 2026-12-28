import {
  Scene, TransformNode, Mesh, MeshBuilder, StandardMaterial, Color3, DynamicTexture, Texture,
  SceneLoader, AbstractMesh, Vector3, Matrix,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { buildFarm } from "./farm";
import { buildPool } from "./pool";
import { buildFunfair } from "./funfair";
import { buildStadium } from "./stadium";
import { BLOCK, SIDE, CELL, districtOf, h2, HOME_X, HOME_Z, SPAWN_X, SPAWN_Z } from "./layout";
import { save } from "./save";
import { HOUSES } from "./storeData";
import { setupFarCopy } from "./farcopy";

const R_DETAIL = 3;        // نصف قطر المباني (بالبلوكات)
const R_DETAIL_KEEP = 4;
const R_TALL = 8;          // نصف قطر الأبراج
const R_TALL_KEEP = 10;
const BUDGET = 2;          // كام بلوك يتبني في الفريم
const POOL_MAX = 8;
const HALF = BLOCK / 2;
const DEPTH = 30;
const LAKE_W = 86;     // أكبر بُعد للبحيرة بالمتر
const LAKE_H = 0.12;
const BANK = 8;   // عرض الحافة اللي تقف عليها (متر)
const LAKE_WATER = true;  // false = سيب ألوان موديل البحيرة الأصلية    // ارتفاع موديل البحيرة
const LAKE_SINK = -0.3;   // نزّل البحيرة تحت الأرض بالمتر (سالب يرفعها)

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
  const movers: any[] = [];
  const SEA_LEVEL = 0.35;             // ارتفاع سطح الماية فوق الأرض (متر)
  const BOAT_MIN = 6, BOAT_MAX = 16;  // طول القارب بالمتر (بعد التكبير)
  const BOATS_MOVE = true;
  const lakeZones = new Map<string, { cx: number; cz: number; hx: number; hz: number }>();
  let loaded: Record<string, Tmpl[]> = {};
  let nestPaths: string[] = [];
  let ready = false, first = true;
  let far: ((p: Vector3) => void) | null = null;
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

  function srand(seed: number) {
    let sd = seed;
    return () => { sd = (Math.imul(sd, 1664525) + 1013904223) | 0; return (sd >>> 0) / 4294967296; };
  }
  function parkMacroTex(): DynamicTexture {
    const S = 1024;
    const tx = new DynamicTexture("parkMacro", { width: S, height: S }, scene, true);
    const g = tx.getContext() as any;
    const rn = srand(424242);
    g.fillStyle = "#5a8d3e"; g.fillRect(0, 0, S, S);
    const blob = (x: number, y: number, r: number, col: string) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const tones = ["rgba(35,85,35,0.28)", "rgba(150,175,70,0.26)", "rgba(95,140,50,0.22)", "rgba(190,180,90,0.16)", "rgba(20,60,30,0.2)"];
    for (let n = 0; n < 240; n++) blob(rn() * S, rn() * S, 35 + rn() * 120, tones[Math.floor(rn() * tones.length)]);
    for (let x = 0; x < S; x += 80) {
      g.fillStyle = ((x / 80) & 1) ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.04)";
      g.fillRect(x, 0, 80, S);
    }
    const gc = ["#3f7a2f", "#5b9a45", "#6aa84f", "#447f33", "#7da34a", "#35692a", "#8bb35a"];
    for (let n = 0; n < 9000; n++) {
      const x = rn() * S, y = rn() * S, l = 4 + rn() * 7, a = rn() * 6.28;
      g.strokeStyle = gc[Math.floor(rn() * gc.length)]; g.globalAlpha = 0.3 + rn() * 0.4; g.lineWidth = 1 + rn();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.globalAlpha = 1;
    g.lineCap = "round";
    const seg = (x1: number, y1: number, x2: number, y2: number, w: number) => {
      g.strokeStyle = "#9d8c66"; g.lineWidth = w + 9; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = "#c4b48c"; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    };
    seg(0, 512, S, 512, 46); seg(512, 0, 512, S, 46);
    g.strokeStyle = "#9d8c66"; g.lineWidth = 45; g.beginPath(); g.arc(512, 512, 400, 0, 6.283); g.stroke();
    g.strokeStyle = "#c4b48c"; g.lineWidth = 36; g.beginPath(); g.arc(512, 512, 400, 0, 6.283); g.stroke();
    const fc = ["#ffe14d", "#ffffff", "#ff8fb3", "#c08bff", "#ff9a3c", "#ff5a5a"];
    for (let c = 0; c < 80; c++) {
      const x0 = rn() * S, y0 = rn() * S;
      if (Math.abs(x0 - 512) < 45 || Math.abs(y0 - 512) < 45 || Math.abs(Math.hypot(x0 - 512, y0 - 512) - 400) < 45 || Math.hypot(x0 - 512, y0 - 512) < 150) continue;
      const col = fc[Math.floor(rn() * fc.length)];
      for (let q = 0; q < 36; q++) {
        const a = rn() * 6.28, d = rn() * 28;
        g.fillStyle = col; g.globalAlpha = 0.92;
        g.beginPath(); g.arc(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 2 + rn() * 2.6, 0, 6.283); g.fill();
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = "rgba(20,70,30,0.92)";
    g.fillRect(0, 0, S, 16); g.fillRect(0, S - 16, S, 16); g.fillRect(0, 0, 16, S); g.fillRect(S - 16, 0, 16, S);
    tx.update();
    tx.anisotropicFilteringLevel = 8;
    tx.wrapU = Texture.CLAMP_ADDRESSMODE; tx.wrapV = Texture.CLAMP_ADDRESSMODE;
    return tx;
  }
  function lawnTex(): DynamicTexture {
    const S = 512;
    const tx = new DynamicTexture("lawnTex", { width: S, height: S }, scene, true);
    const g = tx.getContext() as any;
    const rn = srand(99991);
    g.fillStyle = "#6b9a46"; g.fillRect(0, 0, S, S);
    const tones = ["rgba(40,90,40,0.25)", "rgba(165,185,80,0.24)", "rgba(100,145,55,0.2)", "rgba(200,190,100,0.14)"];
    for (let n = 0; n < 40; n++) {
      const x = rn() * S, y = rn() * S, r = 30 + rn() * 70, col = tones[Math.floor(rn() * tones.length)];
      for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
    tx.update();
    return tx;
  }
  function detailTex(name: string): DynamicTexture {
    const S = 256;
    const dt = new DynamicTexture(name, { width: S, height: S }, scene, true);
    const g = dt.getContext() as any;
    const rn = srand(777);
    g.fillStyle = "#808080"; g.fillRect(0, 0, S, S);
    for (let n = 0; n < 5000; n++) {
      const x = rn() * S, y = rn() * S, l = 3 + rn() * 7, a = rn() * 6.28;
      const v = rn() < 0.5 ? 150 + rn() * 70 : 40 + rn() * 60;
      g.strokeStyle = "rgb(" + Math.floor(v) + "," + Math.floor(v) + "," + Math.floor(v) + ")";
      g.globalAlpha = 0.55; g.lineWidth = 1 + rn();
      for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
      }
    }
    g.globalAlpha = 1;
    dt.update();
    dt.anisotropicFilteringLevel = 8;
    return dt;
  }
  function grassMaterial(name: string, macro: DynamicTexture, tile: number): StandardMaterial {
    const m = new StandardMaterial(name, scene);
    macro.uScale = tile; macro.vScale = tile;
    m.diffuseTexture = macro;
    m.specularColor = Color3.Black();
    m.zOffset = -3;
    try {
      const dm = (m as any).detailMap;
      const dt = detailTex(name + "D");
      dt.uScale = BLOCK / 2.2; dt.vScale = BLOCK / 2.2;
      dm.texture = dt; dm.isEnabled = true; dm.diffuseBlendLevel = 0.75;
    } catch (e) { /* ignore */ }
    return m;
  }
  const parkMat = grassMaterial("parkMat", parkMacroTex(), 1);
  const lawnMat = grassMaterial("lawnMat", lawnTex(), BLOCK / 20);
  const grassPark = MeshBuilder.CreateGround("grassPark", { width: BLOCK, height: BLOCK }, scene);
  grassPark.material = parkMat; grassPark.isVisible = false;
  const grassLawn = MeshBuilder.CreateGround("grassLawn", { width: BLOCK, height: BLOCK }, scene);
  grassLawn.material = lawnMat; grassLawn.isVisible = false;
  const lawnImg = new Image();
  lawnImg.onload = () => {
    const pt = new Texture("/textures/grass.jpg", scene);
    pt.uScale = BLOCK / 8; pt.vScale = BLOCK / 8; pt.anisotropicFilteringLevel = 8;
    lawnMat.diffuseTexture = pt;
  };
  lawnImg.src = "/textures/grass.jpg";

  const flowerSrc = MeshBuilder.CreateDisc("flowerSrc", { radius: 0.32, tessellation: 8 }, scene);
  flowerSrc.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2));
  const flowerMat = new StandardMaterial("flowerMat", scene);
  flowerMat.diffuseColor = Color3.Black();
  flowerMat.emissiveColor = Color3.White();
  flowerMat.specularColor = Color3.Black();
  flowerMat.backFaceCulling = false;
  flowerMat.zOffset = -8;
  flowerSrc.material = flowerMat;
  flowerSrc.isVisible = false;
  function flowersFor(node: TransformNode, key: string, cx: number, cz: number, rnd: () => number) {
    try {
      const pal = [[1, 0.88, 0.3], [1, 1, 1], [1, 0.56, 0.7], [0.75, 0.55, 1], [1, 0.6, 0.24], [1, 0.35, 0.35]];
      const N = 320;
      const mats = new Float32Array(N * 16);
      const cols = new Float32Array(N * 4);
      let n = 0;
      for (let c = 0; c < 36 && n < N; c++) {
        const col = pal[Math.floor(rnd() * pal.length)];
        const ccx = (rnd() - 0.5) * 80, ccz = (rnd() - 0.5) * 80;
        for (let q = 0; q < 9 && n < N; q++) {
          const x = ccx + (rnd() - 0.5) * 6, z = ccz + (rnd() - 0.5) * 6;
          const r = Math.hypot(x, z);
          if (Math.abs(x) < 3.5 || Math.abs(z) < 3.5 || r < 14 || Math.abs(r - 37.5) < 3) continue;
          if (Math.hypot(cx + x - SPAWN_X, cz + z - SPAWN_Z) < 8 || Math.hypot(cx + x - HOME_X, cz + z - HOME_Z) < 8) continue;
          Matrix.Translation(cx + x, 0.1, cz + z).copyToArray(mats, n * 16);
          cols[n * 4] = col[0]; cols[n * 4 + 1] = col[1]; cols[n * 4 + 2] = col[2]; cols[n * 4 + 3] = 1;
          n++;
        }
      }
      if (!n) return;
      const m = flowerSrc.clone("fl" + key);
      m.isVisible = true; m.isPickable = false; m.parent = node;
      m.thinInstanceSetBuffer("matrix", mats.slice(0, n * 16), 16, true);
      m.thinInstanceSetBuffer("color", cols.slice(0, n * 4), 4, true);
      m.alwaysSelectAsActiveMesh = true;
    } catch (e) { /* skip */ }
  }
  const pathX = MeshBuilder.CreateGround("pathX", { width: 1, height: 1 }, scene);
  const pathZ = pathX;
  pathX.isVisible = false;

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

  function waterize(t: Tmpl) {
    try {
      const wtx = new DynamicTexture("waterTex", { width: 256, height: 256 }, scene, true);
      const g = wtx.getContext() as any;
      const rn = srand(5150);
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, "#1d6f95"); gr.addColorStop(1, "#2a93b8");
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      for (let n = 0; n < 160; n++) {
        const x = rn() * 256, y = rn() * 256, r = 6 + rn() * 22;
        g.strokeStyle = rn() < 0.5 ? "rgba(255,255,255,0.20)" : "rgba(10,50,80,0.22)";
        g.lineWidth = 1 + rn() * 1.5;
        for (const ox of [0, -256, 256]) for (const oy of [0, -256, 256]) {
          g.beginPath(); g.arc(x + ox, y + oy, r, 0.2, 2.2 + rn()); g.stroke();
        }
      }
      wtx.update();
      wtx.uScale = 4; wtx.vScale = 4;
      const wm = new StandardMaterial("waterMat2", scene);
      wm.diffuseTexture = wtx;
      wm.diffuseColor = new Color3(0.85, 0.95, 1);
      wm.specularColor = new Color3(1, 1, 1);
      wm.specularPower = 110;
      wm.alpha = 0.9;
      wm.backFaceCulling = false;
      scene.onBeforeRenderObservable.add(() => {
        const dt = scene.getEngine().getDeltaTime() / 1000;
        wtx.uOffset += dt * 0.012; wtx.vOffset += dt * 0.007;
      });
      const ms = t.root.getChildMeshes().filter((m) => m.getTotalVertices() > 0);
      if (!ms.length) return;
      const area = (m: AbstractMesh) => { const e = m.getBoundingInfo().boundingBox.extendSizeWorld; return e.x * e.z; };
      const best = Math.max(...ms.map(area));
      ms.forEach((m) => {
        const e = m.getBoundingInfo().boundingBox.extendSizeWorld;
        if (area(m) >= best * 0.6 && e.y <= Math.max(e.x, e.z) * 0.5) m.material = wm;
      });
    } catch (e) { /* skip */ }
  }

  function placeLake(t: Tmpl, cx: number, cz: number, rotY: number, parent: TransformNode) {
    return;
    try {
      const sxz = LAKE_W / Math.max(t.size.x, t.size.z);
      const w = new TransformNode("lake", scene);
      w.parent = parent;
      const c = t.root.instantiateHierarchy(w);
      if (!c) { w.dispose(); return; }
      c!.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
      w.scaling.set(sxz, LAKE_H / t.size.y, sxz);
      w.position.set(cx, 0.04 - LAKE_SINK, cz);
      const swp = Math.abs(Math.sin(rotY)) > 0.5;
      lakeZones.set(Math.round(cx / CELL) + "," + Math.round(cz / CELL), {
        cx, cz, hx: ((swp ? t.size.z : t.size.x) * sxz) / 2, hz: ((swp ? t.size.x : t.size.z) * sxz) / 2,
      });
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
      if (!(size.y >= 0) || !isFinite(size.y) || !isFinite(size.x) || !isFinite(size.z)) return null;
      r.meshes.forEach((m) => { m.isVisible = false; m.isPickable = false; });
      return { root, size, center: b.min.add(size.scale(0.5)), minY: b.min.y };
    } catch (e) { return null; }
  }

  let queue: Array<() => void> | null = null;   // SLICE
  const pending: Array<{ node: TransformNode; jobs: Array<() => void> }> = [];
  const SLICE_MS = 3;
  function place(...a: Parameters<typeof placeNow>) {
    if (queue) queue.push(() => placeNow(...a)); else placeNow(...a);
  }
  function runSlices() {
    const p = pending[0];
    if (!p) return;
    if (!p.node.isDisposed()) {
      const t0 = performance.now();
      do { p.jobs.shift()?.(); } while (p.jobs.length && performance.now() - t0 < SLICE_MS);
      if (p.jobs.length) return;
      p.node.metadata = null;
      if (detail.get(p.node.name.slice(1))?.node === p.node) p.node.setEnabled(true);
    }
    pending.shift();
  }

  function placeNow(t: Tmpl, x: number, y: number, z: number, h: number, foot: number, rotY: number,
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
      c!.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
      w.scaling.setAll(s);
      w.position.set(x, y, z);
      w.rotation.y = rotY;
      w.computeWorldMatrix(true);
      w.getChildMeshes(false).forEach((m) => { m.computeWorldMatrix(true); m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; });
      if (boxes) {   // WORLDBOX: الصندوق من الشكل الفعلي بعد الوضع
        let bx = x, bz = z, top = y + t.size.y * s, hx = 1, hz = 1;
        const hf: any = typeof half !== "undefined" ? half : undefined;
        if (hf !== undefined) { hx = hf; hz = hf; }
        else {
          w.computeWorldMatrix(true);
          let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9, d1 = -1e9;
          w.getChildMeshes(false).forEach((mm) => {
            mm.computeWorldMatrix(true);
            if (mm.getTotalVertices() <= 0) return;
            const bb = mm.getBoundingInfo().boundingBox;
            a0 = Math.min(a0, bb.minimumWorld.x); a1 = Math.max(a1, bb.maximumWorld.x);
            c0 = Math.min(c0, bb.minimumWorld.z); c1 = Math.max(c1, bb.maximumWorld.z);
            d1 = Math.max(d1, bb.maximumWorld.y);
          });
          if (a1 > a0 && c1 > c0) { bx = (a0 + a1) / 2; bz = (c0 + c1) / 2; hx = (a1 - a0) / 2; hz = (c1 - c0) / 2; top = d1; }
          else { const sw = Math.abs(Math.sin(rotY)) > 0.5; hx = ((sw ? t.size.z : t.size.x) * s) / 2; hz = ((sw ? t.size.x : t.size.z) * s) / 2; }
        }
        boxes.push({ x0: bx - hx, x1: bx + hx, z0: bz - hz, z1: bz + hz, top, kind: (hx < 2.2 && hz < 2.2) ? "prop" : "building" } as any);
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

  const SEA2_LEVEL = 0.2;
  const BOAT2_MIN = 4, BOAT2_MAX = 22;
  const movers2: any[] = [];
  let waterMats: any = null;
  let seaTold = false;

  function getWater() {
    if (waterMats) return waterMats;
    const mk = (name: string, seed: number, scale: number, alpha: number, tint: string) => {
      let sd = seed;
      const rn = () => { sd = (Math.imul(sd, 1664525) + 1013904223) | 0; return (sd >>> 0) / 4294967296; };
      const tx = new DynamicTexture(name + "T", { width: 256, height: 256 }, scene, true);
      const g = tx.getContext() as any;
      g.fillStyle = tint; g.fillRect(0, 0, 256, 256);
      for (let n = 0; n < 150; n++) {
        const x = rn() * 256, y = rn() * 256, r = 6 + rn() * 22;
        g.strokeStyle = rn() < 0.5 ? "rgba(255,255,255,0.22)" : "rgba(10,50,90,0.25)";
        g.lineWidth = 1 + rn() * 1.5;
        for (const ox of [0, -256, 256]) for (const oy of [0, -256, 256]) {
          g.beginPath(); g.arc(x + ox, y + oy, r, 0.2, 2.2 + rn()); g.stroke();
        }
      }
      tx.update(); tx.uScale = scale; tx.vScale = scale;
      const m = new StandardMaterial(name, scene);
      m.diffuseTexture = tx; m.diffuseColor = new Color3(0.9, 0.97, 1);
      m.specularColor = new Color3(1, 1, 1); m.specularPower = 120;
      m.alpha = alpha; m.backFaceCulling = false;
      return { m, tx };
    };
    const a = mk("waterA", 5150, 6, 0.82, "#1f78a4");
    const b = mk("waterB", 7777, 9, 0.3, "#2a9cc8");
    scene.onBeforeRenderObservable.add(() => {
      const d = scene.getEngine().getDeltaTime() / 1000;
      a.tx.uOffset += d * 0.02; a.tx.vOffset += d * 0.012;
      b.tx.uOffset -= d * 0.015; b.tx.vOffset += d * 0.02;
    });
    const mkp = (name: string, mat: any, zo: number) => {
      const p = MeshBuilder.CreateGround(name, { width: BLOCK - 6, height: BLOCK - 6 }, scene);
      mat.zOffset = zo; p.material = mat; p.isVisible = false;
      return p;
    };
    waterMats = { pa: mkp("waterPA", a.m, -6), pb: mkp("waterPB", b.m, -7) };
    return waterMats;
  }

  function buildSea2(cx: number, cz: number, node: TransformNode, bl: Box[]) {
    let kids = 0, boats = 0;
    try {
      const wm = getWater();
      const w1 = wm.pa.createInstance("wa" + cx + "_" + cz);
      w1.position.set(cx, SEA2_LEVEL + 0.02, cz); w1.parent = node; w1.isPickable = false;
      const w2 = wm.pb.createInstance("wb" + cx + "_" + cz);
      w2.position.set(cx, SEA2_LEVEL + 0.05, cz); w2.parent = node; w2.isPickable = false;
      const t = loaded.lake && loaded.lake[0];
      if (t) {
        const ms0 = t.root.getChildMeshes().filter((m) => m.getTotalVertices() > 0);
        let waterTop = t.minY + t.size.y, ba = 0;
        for (const m of ms0) {
          const bb = m.getBoundingInfo().boundingBox, e = bb.extendSizeWorld, a = e.x * e.z;
          if (a > ba) { ba = a; waterTop = bb.maximumWorld.y; }
        }
        const sc = (BLOCK - 6) / Math.max(t.size.x, t.size.z, 0.001);
        const w = new TransformNode("sea", scene);
        w.parent = node;
        const c: any = t.root.instantiateHierarchy(w);
        if (c) {
          c!.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
          w.scaling.setAll(sc);
          w.position.set(cx, SEA2_LEVEL - 0.1 - (waterTop - t.minY) * sc, cz);
          w.computeWorldMatrix(true);
          const all = c.getChildMeshes(false);
          all.forEach((mm: any) => mm.computeWorldMatrix(true));
          kids = all.length;
          let top: any = c;
          while (top.getChildren().length === 1) top = top.getChildren()[0];
          for (const g of top.getChildren() as any[]) {
            const list: any[] = [];
            if (g.getTotalVertices && g.getTotalVertices() > 0) list.push(g);
            if (g.getChildMeshes) g.getChildMeshes(false).forEach((mm: any) => { if (mm.getTotalVertices() > 0) list.push(mm); });
            if (!list.length) continue;
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
            for (const mm of list) {
              mm.computeWorldMatrix(true);
              const bb = mm.getBoundingInfo().boundingBox;
              x0 = Math.min(x0, bb.minimumWorld.x); x1 = Math.max(x1, bb.maximumWorld.x);
              y0 = Math.min(y0, bb.minimumWorld.y); y1 = Math.max(y1, bb.maximumWorld.y);
              z0 = Math.min(z0, bb.minimumWorld.z); z1 = Math.max(z1, bb.maximumWorld.z);
            }
            const len = Math.max(x1 - x0, z1 - z0);
            if (len < BOAT2_MIN || len > BOAT2_MAX || y1 - y0 < 1) continue;
            g.computeWorldMatrix(true);
            const ab = g.getAbsolutePosition();
            const box: any = { x0, x1, z0, z1, top: y1, kind: "boat" };
            bl.push(box);
            movers2.push({ node: g, box, t: Math.random() * 10, phase: Math.random() * 6.28, speed: 0.35, amp: 7,
              axis: (x1 - x0) >= (z1 - z0) ? 0 : 1, x0: ab.x, y0: ab.y, z0: ab.z, bx0: x0, bx1: x1, bz0: z0, bz1: z1 });
            boats++;
          }
        }
      }
    } catch (e) { /* skip */ }
  }

  function animateBoats2() {
    if (!movers2.length) return;
    const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000);
    for (let i = movers2.length - 1; i >= 0; i--) {
      const m = movers2[i];
      if (m.node.isDisposed()) { movers2.splice(i, 1); continue; }
      m.t += dt;
      const off = Math.sin(m.t * m.speed + m.phase) * m.amp;
      const dx = m.axis === 0 ? off : 0, dz = m.axis === 1 ? off : 0;
      m.node.setAbsolutePosition(new Vector3(m.x0 + dx, m.y0 + Math.sin(m.t * 1.3 + m.phase) * 0.06, m.z0 + dz));
      m.box.x0 = m.bx0 + dx; m.box.x1 = m.bx1 + dx;
      m.box.z0 = m.bz0 + dz; m.box.z1 = m.bz1 + dz;
    }
  }

  function buildDetail(i: number, j: number) {
    const key = i + "," + j;
    const dist = districtOf(i, j);
    const rnd = rngFor(i, j, 1);
    const st = styleOf(Math.floor(i / 5), Math.floor(j / 5));
    const node = new TransformNode("d" + key, scene);
    const bl: Box[] = [];
    const cx = i * CELL, cz = j * CELL;
    const kind = dist === "park" ? "park" : dist === "suburb" ? "lawn" : dist === "lake" ? "lake" : "urban";
    const inst = tiles[kind].createInstance("t" + key);
    inst.position.set(cx, 0, cz);
    inst.parent = node;
    inst.isPickable = false;
    if (kind === "park" || kind === "lawn") {
      const gi = (kind === "park" ? grassPark : grassLawn).createInstance("g" + key);
      gi.position.set(cx, 0.03, cz); gi.parent = node; gi.isPickable = false;
    }

    if (dist === "lake") {
      const lk = loaded.lake && loaded.lake[0];
      // البحر بيتحط من buildTall
    }

    if (dist === "lake") buildSea2(cx, cz, node, bl);

    if ((dist as any) === "stadium") { try { buildStadium(scene, node, cx, cz, bl); } catch (e) { /* skip */ } }

    if ((dist as any) === "funfair") { try { buildFunfair(scene, node, cx, cz, bl); } catch (e) { /* skip */ } }

    if ((dist as any) === "pool") { try { buildPool(scene, node, cx, cz, bl); } catch (e) { /* skip */ } }

    if ((dist as any) === "farm") { try { buildFarm(scene, node, cx, cz, bl); } catch (e) { /* skip */ } }

    if ((dist as any) !== "funfair" && dist !== "park" && dist !== "lake" && (dist as any) !== "stadium" && (dist as any) !== "pool" && (dist as any) !== "farm") {
      const sub = dist === "suburb";
      const hm = st.hm;
      for (const sd of SIDES) {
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
          const t = choose(st, type, rnd);
          if (t) place(t, cx + sd.ox + sd.dx * tpos, 0, cz + sd.oz + sd.dz * tpos, h,
            Math.min(w, sub ? 26 : DEPTH), sd.rot, node, bl, { nx: sd.nx, nz: sd.nz, inset: sub ? 4 : 0.5 });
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
      flowersFor(node, key, cx, cz, rnd);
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
          if (Math.hypot(x - SPAWN_X, z - SPAWN_Z) < 14 || Math.hypot(x - (SPAWN_X - 26), z - SPAWN_Z) < 36) continue;
        } else {
          const sd = SIDES[Math.floor(rnd() * 4)];
          const u = (rnd() - 0.5) * 70;
          x = cx + sd.nx * (HALF + 1.5) + sd.dx * u; z = cz + sd.nz * (HALF + 1.5) + sd.dz * u;
        }
        place(t, x, 0, z, 9 + rnd() * 6, 8, rnd() * 6.28, node, bl, undefined, 0.5);
        shadow(x, z, 4.5, node);
      }
    }
    if (dist === "suburb") gardenFor(node, key, cx, cz, rnd, st, bl);
    boxesD.set(key, bl);
    detail.set(key, { i, j, node });
  }

  function placeSea(t: Tmpl, cx: number, cz: number, parent: TransformNode, bl: Box[]) {
    return;
    try {
      const ms0 = t.root.getChildMeshes().filter((m) => m.getTotalVertices() > 0);
      let waterTop = t.minY + t.size.y, ba = 0;
      for (const m of ms0) {
        const bb = m.getBoundingInfo().boundingBox, e = bb.extendSizeWorld, a = e.x * e.z;
        if (a > ba) { ba = a; waterTop = bb.maximumWorld.y; }
      }
      const sc = (BLOCK - 6) / Math.max(t.size.x, t.size.z, 0.001);
      const w = new TransformNode("sea", scene);
      w.parent = parent;
      const c = t.root.instantiateHierarchy(w);
      if (!c) { w.dispose(); return; }
      c!.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
      w.scaling.setAll(sc);
      w.position.set(cx, SEA_LEVEL - (waterTop - t.minY) * sc, cz);
      w.computeWorldMatrix(true);
      c!.getChildMeshes().forEach((mm) => mm.computeWorldMatrix(true));
      if (!BOATS_MOVE) return;
      let top: any = c;
      while (top.getChildren().length === 1) top = top.getChildren()[0];
      for (const g of top.getChildren() as any[]) {
        const list: any[] = [];
        if (g.getTotalVertices && g.getTotalVertices() > 0) list.push(g);
        if (g.getChildMeshes) g.getChildMeshes(false).forEach((mm: any) => { if (mm.getTotalVertices() > 0) list.push(mm); });
        if (!list.length) continue;
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (const mm of list) {
          mm.computeWorldMatrix(true);
          const bb = mm.getBoundingInfo().boundingBox;
          x0 = Math.min(x0, bb.minimumWorld.x); x1 = Math.max(x1, bb.maximumWorld.x);
          y0 = Math.min(y0, bb.minimumWorld.y); y1 = Math.max(y1, bb.maximumWorld.y);
          z0 = Math.min(z0, bb.minimumWorld.z); z1 = Math.max(z1, bb.maximumWorld.z);
        }
        const len = Math.max(x1 - x0, z1 - z0), hgt = y1 - y0;
        if (len < BOAT_MIN || len > BOAT_MAX || hgt < 1) continue;
        g.computeWorldMatrix(true);
        const ab = g.getAbsolutePosition();
        const box: any = { x0, x1, z0, z1, top: y1, kind: "boat" };
        bl.push(box);
        movers.push({
          node: g, box, t: Math.random() * 10, phase: Math.random() * 6.28, speed: 0.35, amp: 7,
          axis: (x1 - x0) >= (z1 - z0) ? 0 : 1, x0: ab.x, y0: ab.y, z0: ab.z, bx0: x0, bx1: x1, bz0: z0, bz1: z1,
        });
      }
    } catch (e) { /* skip */ }
  }

  function animateBoats() {
    if (!movers.length) return;
    const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000);
    for (let i = movers.length - 1; i >= 0; i--) {
      const m = movers[i];
      if (m.node.isDisposed()) { movers.splice(i, 1); continue; }
      m.t += dt;
      const off = Math.sin(m.t * m.speed + m.phase) * m.amp;
      const dx = m.axis === 0 ? off : 0, dz = m.axis === 1 ? off : 0;
      m.node.setAbsolutePosition(new Vector3(m.x0 + dx, m.y0 + Math.sin(m.t * 1.3 + m.phase) * 0.06, m.z0 + dz));
      m.box.x0 = m.bx0 + dx; m.box.x1 = m.bx1 + dx;
      m.box.z0 = m.bz0 + dz; m.box.z1 = m.bz1 + dz;
    }
  }

  function buildTall(i: number, j: number) {
    const key = i + "," + j;
    const dist = districtOf(i, j);
    const rnd = rngFor(i, j, 2);
    const st = styleOf(Math.floor(i / 5), Math.floor(j / 5));
    const node = new TransformNode("t" + key, scene);
    const bl: Box[] = [];
    if (dist === "lake") {
      const sea = loaded.lake && loaded.lake[0];
      if (sea) placeSea(sea, i * CELL, j * CELL, node, bl);
    }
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

  let leadAt = 0;
  let ai = 0, aj = 0, vx = 0, vz = 0, px = 0, pz = 0, pt = 0;
  const retired = new Map<string, { b: Blk; bx: Box[] }>();
  const RETIRED_MAX = 4, LEAD_SECONDS = 5, LEAD_CELLS = 1;
  const near = (b: Blk, ci: number, cj: number) => Math.min(
    Math.max(Math.abs(b.i - ci), Math.abs(b.j - cj)), Math.max(Math.abs(b.i - ai), Math.abs(b.j - aj)));

  function predict(p: Vector3) {
    const now = performance.now(), dt = (now - pt) / 1000;
    if (pt && dt > 0 && dt < 0.5) {
      const k = Math.min(1, dt * 2);
      vx += ((p.x - px) / dt - vx) * k; vz += ((p.z - pz) / dt - vz) * k;
    } else { vx = 0; vz = 0; }
    pt = now; px = p.x; pz = p.z;
    const d = Math.hypot(vx, vz) * LEAD_SECONDS, s = d > LEAD_CELLS * CELL ? (LEAD_CELLS * CELL) / d : 1;
    return { i: Math.round((p.x + vx * LEAD_SECONDS * s) / CELL), j: Math.round((p.z + vz * LEAD_SECONDS * s) / CELL) };
  }

  function want(i: number, j: number, pri: number, list: Array<[number, number, number, number]>) {
    const key = i + "," + j;
    if (detail.has(key) || list.some((q) => q[3] === 0 && q[1] === i && q[2] === j)) return;
    const old = retired.get(key);
    if (old) { retired.delete(key); old.b.node!.setEnabled(true); detail.set(key, old.b); boxesD.set(key, old.bx); }
    else list.push([pri, i, j, 0]);
  }

  function plan(ci: number, cj: number) {
    detail.forEach((b, key) => {
      if (near(b, ci, cj) > R_DETAIL_KEEP) {
        if (b.node && districtOf(b.i, b.j) !== "lake") {
          b.node.setEnabled(false);
          retired.set(key, { b, bx: boxesD.get(key) || [] });
          if (retired.size > RETIRED_MAX) {
            const k = retired.keys().next().value as string;
            retired.get(k)!.b.node!.dispose(); retired.delete(k);
          }
        } else if (b.node) b.node.dispose();
        detail.delete(key); boxesD.delete(key); lakeZones.delete(key);
      }
    });
    tall.forEach((b, key) => {
      if (near(b, ci, cj) > R_TALL_KEEP) {
        if (b.node) b.node.dispose();
        tall.delete(key); boxesT.delete(key);
      }
    });
    const list: Array<[number, number, number, number]> = [];
    for (let di = -R_DETAIL; di <= R_DETAIL; di++) {
      for (let dj = -R_DETAIL; dj <= R_DETAIL; dj++) {
        const i = ci + di, j = cj + dj;
        want(i, j, di * di + dj * dj, list);
      }
    }
    for (let di = -R_TALL; di <= R_TALL; di++) {
      for (let dj = -R_TALL; dj <= R_TALL; dj++) {
        const i = ci + di, j = cj + dj, key = i + "," + j;
        if (tall.has(key)) continue;
        const d = districtOf(i, j);
        if (d === "downtown" || d === "commercial" || d === "lake") list.push([di * di + dj * dj + 40, i, j, 1]);
        else tall.set(key, { i, j, node: null });
      }
    }
    for (let di = -R_DETAIL; di <= R_DETAIL; di++)
      for (let dj = -R_DETAIL; dj <= R_DETAIL; dj++) want(ai + di, aj + dj, di * di + dj * dj + 0.5, list);
    list.sort((a, b) => a[0] - b[0]);
    todo = list;
  }

  function update(p: Vector3) {
    if (!ready) return;
    animateBoats2();
    animateBoats();
    if (far) far(p);
    const ci = Math.round(p.x / CELL), cj = Math.round(p.z / CELL);
    const a = predict(p);
    if (a.i !== ai || a.j !== aj) {
      if (performance.now() - leadAt < 1500 && ci === lastCi && cj === lastCj) { a.i = ai; a.j = aj; } else leadAt = performance.now();
    }
    if (ci !== lastCi || cj !== lastCj || a.i !== ai || a.j !== aj) { lastCi = ci; lastCj = cj; ai = a.i; aj = a.j; plan(ci, cj); }
    let n = 0;
    const budget = first ? 6 : BUDGET;
    const t0 = performance.now();
    runSlices();
    while (!pending.length && todo.length && (first ? n < budget : n < 1 || (n < BUDGET * 2 && performance.now() - t0 < 6))) {
      const it = todo.shift() as [number, number, number, number];
      try {
        if (it[3] === 0) {
          queue = first ? null : [];
          buildDetail(it[1], it[2]);
          const node = detail.get(it[1] + "," + it[2])?.node, jobs = queue as Array<() => void> | null;
          queue = null;
          if (node && jobs && jobs.length) { node.metadata = { building: true }; node.setEnabled(false); pending.push({ node, jobs }); }
        } else buildTall(it[1], it[2]);
      }
      catch (e) { queue = null; (it[3] === 0 ? detail : tall).set(it[1] + "," + it[2], { i: it[1], j: it[2], node: null }); }
      n++;
    }
    if (first && !todo.length) first = false;
  }

  const col = MeshBuilder.CreateSphere("birdCol", { diameter: 1, segments: 4 }, scene);
  col.isVisible = false; col.isPickable = false; col.checkCollisions = true;
  col.ellipsoid = new Vector3(0.42, 0.42, 0.42);
  let hasLast = false, lx = 0, ly = 0, lz = 0;
  const NO_COLLIDE = /door|window|glass|opening|entrance|hole/i;

  function placeSolid(t: Tmpl, x: number, y: number, z: number, h: number, foot: number, rotY: number, parent: TransformNode) {
    try {
      const s = Math.min(h / t.size.y, foot / Math.max(t.size.x, t.size.z));
      const w = new TransformNode("homeW", scene);
      w.parent = parent;
      const c = t.root.instantiateHierarchy(w, { doNotInstantiate: true });
      if (!c) { w.dispose(); return; }
      c!.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
      w.scaling.setAll(s);
      w.position.set(x, y, z);
      w.rotation.y = rotY;
      w.computeWorldMatrix(true);
      w.getChildMeshes().forEach((m) => {
        m.isVisible = true;
        m.isPickable = false;
        m.computeWorldMatrix(true);
        const mn = m.material ? (m.material.name || "") : "";
        m.checkCollisions = m.getTotalVertices() > 0 && !NO_COLLIDE.test(m.name) && !NO_COLLIDE.test(mn);
      });
    } catch (e) { /* skip */ }
  }

  function collideHome(p: Vector3) {
    if (!homeNode) { hasLast = false; return; }
    if (Math.hypot(p.x - homeCx, p.z - homeCz) > homeR || p.y > 14) { hasLast = false; return; }
    if (!hasLast) { hasLast = true; lx = p.x; ly = p.y; lz = p.z; return; }
    col.position.set(lx, ly + 0.45, lz);
    col.moveWithCollisions(new Vector3(p.x - lx, p.y - ly, p.z - lz));
    p.x = col.position.x; p.y = col.position.y - 0.45; p.z = col.position.z;
    lx = p.x; ly = p.y; lz = p.z;
  }

  // حجم كل بيت (الارتفاع والعرض بالمتر): القلاع أكبر عشان تناسب التنين
  const HOUSE_SIZE /*x2*/: Record<string, { h: number; foot: number }> = {
    "bird-house": { h: 10, foot: 14 },
    "wooden-house": { h: 14, foot: 18 },
    "timberwood-lodge": { h: 18, foot: 24 },
    "ironwood-nest": { h: 20, foot: 24 },
    "sky-nest-tower": { h: 44, foot: 20 },
    "starlight-perch": { h: 28, foot: 24 },
    "dragon-castle": { h: 40, foot: 52 },
    "bloodmoon-castle": { h: 52, foot: 56 },
    "dreadfang-castle": { h: 56, foot: 56 },
    "darkflame-castle": { h: 60, foot: 56 },
  };
  let homeCx = HOME_X, homeCz = HOME_Z, homeR = 12;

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
    const cfg = HOUSE_SIZE[it.id] || { h: 12, foot: 18 };
    homeCx = SPAWN_X - 6 - cfg.foot / 2; homeCz = SPAWN_Z; homeR = Math.max(12, cfg.foot * 0.8);
    placeSolid(t, homeCx, 0, homeCz, cfg.h, cfg.foot, 0, homeNode);
  }

  const gFl = ["#ffe14d", "#ffffff", "#ff8fb3", "#c08bff", "#ff9a3c", "#ff5a5a"].map((c, k) => {
    const m = MeshBuilder.CreateDisc("gfl" + k, { radius: 0.3, tessellation: 8 }, scene);
    const mt = new StandardMaterial("gflM" + k, scene);
    mt.diffuseColor = Color3.Black();
    mt.emissiveColor = Color3.FromHexString(c);
    mt.specularColor = Color3.Black();
    mt.backFaceCulling = false;
    mt.zOffset = -8;
    m.material = mt; m.isVisible = false;
    return m;
  });
  const lawnOvTx = new DynamicTexture("lawnOvTx", { width: 512, height: 512 }, scene, true);
  {
    const g = lawnOvTx.getContext() as any;
    let sd = 31337;
    const rn = () => { sd = (Math.imul(sd, 1664525) + 1013904223) | 0; return (sd >>> 0) / 4294967296; };
    g.clearRect(0, 0, 512, 512);
    const tones = ["rgba(30,85,35,0.30)", "rgba(165,190,75,0.28)", "rgba(110,150,55,0.24)", "rgba(200,185,100,0.20)", "rgba(140,110,70,0.16)"];
    for (let n = 0; n < 70; n++) {
      const x = rn() * 512, y = rn() * 512, r = 25 + rn() * 80, col = tones[Math.floor(rn() * tones.length)];
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    lawnOvTx.hasAlpha = true;
    lawnOvTx.update();
  }
  const lawnOv = MeshBuilder.CreateGround("lawnOv", { width: BLOCK, height: BLOCK }, scene);
  const lawnOvMat = new StandardMaterial("lawnOvMat", scene);
  lawnOvMat.diffuseTexture = lawnOvTx;
  lawnOvMat.useAlphaFromDiffuseTexture = true;
  lawnOvMat.specularColor = Color3.Black();
  lawnOvMat.backFaceCulling = false;
  lawnOvMat.zOffset = -5;
  lawnOv.material = lawnOvMat; lawnOv.isVisible = false;

  function gardenFor(node: TransformNode, key: string, cx: number, cz: number, rnd: () => number, st: any, bl: Box[]) {
    try {
      const ov = lawnOv.createInstance("lo" + key);
      ov.position.set(cx, 0.045, cz); ov.rotation.y = Math.floor(rnd() * 4) * Math.PI / 2; ov.parent = node; ov.isPickable = false;
      const nF = 10 + Math.floor(rnd() * 8);
      for (let c = 0; c < nF; c++) {
        const k = Math.floor(rnd() * gFl.length);
        const ccx = (rnd() - 0.5) * 70, ccz = (rnd() - 0.5) * 70;
        for (let q = 0; q < 5; q++) {
          const m = gFl[k].createInstance("gf" + key + "_" + c + "_" + q);
          m.rotation.x = Math.PI / 2;
          m.position.set(cx + ccx + (rnd() - 0.5) * 5, 0.1, cz + ccz + (rnd() - 0.5) * 5);
          m.parent = node; m.isPickable = false;
        }
      }
      if (st.sets.tree.length) {
        const nT = Math.round(6 * st.tm);
        for (let n = 0; n < nT; n++) {
          const t = st.sets.tree[Math.floor(rnd() * st.sets.tree.length)];
          place(t, cx + (rnd() - 0.5) * 30, 0, cz + (rnd() - 0.5) * 30, 8 + rnd() * 6, 8, rnd() * 6.28, node,
            place.length >= 11 ? bl : undefined, undefined, 0.5);
        }
      }
    } catch (e) { /* skip */ }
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
    scene.collisionsEnabled = true;
    if (LAKE_WATER && loaded.lake && loaded.lake[0]) waterize(loaded.lake[0]);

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
    far = setupFarCopy(scene, { tiles, grassPark, grassLawn, styleOf, choose, rngFor, detail, tall, SIDES, HALF, DEPTH });
    if (!HOUSES.some((h) => h.id === save.selected("house"))) save.select("house", HOUSES[0].id);
    placeHome();
    save.onChange(() => { if (ready) placeHome(); });
  }
  init();

  let prevX = 0, prevY = 0, prevZ = 0, hasPrev = false;

  function collideBoxes(p: Vector3, r: number): any {
    const dt = Math.max(0.001, Math.min(0.05, scene.getEngine().getDeltaTime() / 1000));
    const vx = hasPrev ? (p.x - prevX) / dt : 0;
    const vy = hasPrev ? (p.y - prevY) / dt : 0;
    const vz = hasPrev ? (p.z - prevZ) / dt : 0;
    let hit: any = null;
    const kx = Math.round(p.x / CELL), kz = Math.round(p.z / CELL);
    const lists: any[] = [];
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      const k = (kx + a) + "," + (kz + c);
      lists.push(boxesD.get(k), boxesT.get(k));
    }
    for (const list of lists) {
      if (!list) continue;
      for (const b of list as any[]) {
        if (p.y >= b.top) continue;
        const x0 = b.x0 - r, x1 = b.x1 + r, z0 = b.z0 - r, z1 = b.z1 + r;
        if (!(p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1)) continue;
        if (hasPrev && prevY >= b.top - 0.3) { p.y = b.top; continue; }   // نازل من فوق: يحط على السطح
        const dl = p.x - x0, dr = x1 - p.x, df = p.z - z0, db = z1 - p.z;
        const m = Math.min(dl, dr, df, db);
        let nx = 0, nz = 0;
        if (m === dl) { p.x = x0; nx = -1; }
        else if (m === dr) { p.x = x1; nx = 1; }
        else if (m === df) { p.z = z0; nz = -1; }
        else { p.z = z1; nz = 1; }
        const vn = Math.max(0, -(vx * nx + vz * nz));
        const vh = Math.sqrt(Math.max(0, vx * vx + vz * vz - vn * vn));
        const vt = Math.hypot(vh, vy);
        const angle = (Math.atan2(vn, vt) * 180) / Math.PI;
        if (!hit || vn > hit.vn) {
          hit = { kind: b.kind || "building", vn, vt, speed: Math.hypot(vx, vy, vz), angle,
                  force: 0.5 * vn * vn, direct: angle >= 35 && vn >= 8 };
        }
      }
    }
    return hit;
  }

  function collide(p: Vector3, r: number): any {
    if (hasPrev && Math.hypot(p.x - prevX, p.z - prevZ) > 40) hasPrev = false;   // نقلة مش طيران
    const hit = collideBoxes(p, r);
    if (typeof collideHome === "function") collideHome(p);
    prevX = p.x; prevY = p.y; prevZ = p.z; hasPrev = true;
    return hit;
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


  function waterAt(x: number, z: number): number {
    const zn = lakeZones.get(Math.round(x / CELL) + "," + Math.round(z / CELL));
    if (!zn) return 0;
    const m = Math.min(zn.hx - BANK - Math.abs(x - zn.cx), zn.hz - BANK - Math.abs(z - zn.cz));
    return Math.max(0, Math.min(1, m / 3));
  }

  function groundBelow(x: number, z: number, yMax: number): number {
    const key = Math.round(x / CELL) + "," + Math.round(z / CELL);
    let y = 0;
    for (const list of [boxesD.get(key), boxesT.get(key)]) {
      if (!list) continue;
      for (const b of list as any[]) {
        if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.top <= yMax + 0.3 && b.top > y) y = b.top;
      }
    }
    return y;
  }

  function rayBoxes(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, range: number): any {
    let bestT = range, best: any = null;
    const kx = Math.round(ox / CELL), kz = Math.round(oz / CELL);
    for (let a = -1; a <= 1; a++) for (let q = -1; q <= 1; q++) {
      const k = (kx + a) + "," + (kz + q);
      for (const list of [boxesD.get(k), boxesT.get(k)]) {
        if (!list) continue;
        for (const b of list as any[]) {
          let t0 = 0, t1 = bestT, nx = 0, ny = 0, nz = 0, ok = true;
          const slab = (o: number, d: number, lo: number, hi: number, ax: number) => {
            if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) ok = false; return; }
            let ta = (lo - o) / d, tb = (hi - o) / d;
            if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
            if (ta > t0) { t0 = ta; nx = 0; ny = 0; nz = 0; const sg = d > 0 ? -1 : 1; if (ax === 0) nx = sg; else if (ax === 1) ny = sg; else nz = sg; }
            if (tb < t1) t1 = tb;
            if (t0 > t1) ok = false;
          };
          slab(ox, dx, b.x0, b.x1, 0); slab(oy, dy, 0, b.top, 1); slab(oz, dz, b.z0, b.z1, 2);
          if (ok && t0 > 0 && t0 < bestT && (nx || ny || nz)) { bestT = t0; best = { x: ox + dx * t0, y: oy + dy * t0, z: oz + dz * t0, nx, ny, nz }; }
        }
      }
    }
    if (dy < -1e-4) {
      const tg = -oy / dy;
      if (tg > 0 && tg < bestT) best = { x: ox + dx * tg, y: 0, z: oz + dz * tg, nx: 0, ny: 1, nz: 0 };
    }
    return best;
  }

  return { collide, update, groundY, rayBoxes, groundBelow, waterAt };
}
// SMOOTH2
