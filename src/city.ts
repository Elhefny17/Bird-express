import {
  Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, DynamicTexture,
  SceneLoader, AbstractMesh, Vector3,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { BLOCK, ROAD, CELL, H, zoneOf } from "./layout";

const CURB = 0.25;       // ارتفاع الرصيف
const POOL_MAX = 8;      // أقصى عدد موديلات من كل نوع
const MAX_TREES = 240;
const MAX_LAMPS = 700;

function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function solid(scene: Scene, name: string, r: number, g: number, b: number, zo = 0): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = new Color3(r, g, b);
  m.specularColor = Color3.Black();
  m.zOffset = zo;
  return m;
}

type Tmpl = { root: AbstractMesh; size: Vector3; center: Vector3; minY: number; name: string };
type Box = { x0: number; x1: number; z0: number; z1: number; top: number };

export function setupCity(scene: Scene) {
  const rnd = mulberry32(20261118);
  const boxes = new Map<string, Box[]>();

  const status = document.createElement("div");
  status.style.cssText =
    "position:fixed;bottom:6px;left:50%;transform:translateX(-50%);padding:3px 10px;border-radius:8px;" +
    "color:#fff;background:rgba(0,0,0,.5);font:12px monospace;z-index:20;pointer-events:none;white-space:nowrap";
  document.body.appendChild(status);
  let info = "🏙️";
  window.setInterval(() => {
    status.textContent = info + " | " + Math.round(scene.getEngine().getFps()) + " fps";
  }, 700);

  // ---------- الشوارع ----------
  const rt = new DynamicTexture("roadTex", { width: 1024, height: 256 }, scene, true);
  const g = rt.getContext() as any;
  g.fillStyle = "#2b2b2f"; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#e8e8e8"; g.fillRect(0, 16, 1024, 4); g.fillRect(0, 236, 1024, 4);
  g.fillStyle = "#f2c230";
  for (let x = 20; x < 1004; x += 136) g.fillRect(x, 126, 68, 5);
  g.fillStyle = "#e8e8e8";
  for (let y = 28; y < 228; y += 10) { g.fillRect(6, y, 30, 5); g.fillRect(988, y, 30, 5); }
  rt.update();
  rt.anisotropicFilteringLevel = 8;
  const roadMat = new StandardMaterial("roadMat", scene);
  roadMat.diffuseTexture = rt;
  roadMat.specularColor = Color3.Black();
  roadMat.zOffset = -4;

  const seg = MeshBuilder.CreateGround("seg", { width: BLOCK, height: ROAD }, scene);
  seg.material = roadMat;
  seg.isVisible = false;
  const inter = MeshBuilder.CreateGround("inter", { width: ROAD, height: ROAD }, scene);
  inter.material = solid(scene, "interMat", 0.169, 0.169, 0.184, -4);
  inter.isVisible = false;

  for (let a = -H - 1; a <= H; a++) {
    const pos = (a + 0.5) * CELL;
    for (let i = -H; i <= H; i++) {
      const s1 = seg.createInstance("sh" + a + "_" + i);
      s1.position.set(i * CELL, 0, pos);
      const s2 = seg.createInstance("sv" + a + "_" + i);
      s2.position.set(pos, 0, i * CELL);
      s2.rotation.y = Math.PI / 2;
    }
    for (let b = -H - 1; b <= H; b++) {
      const m = inter.createInstance("in" + a + "_" + b);
      m.position.set(pos, 0, (b + 0.5) * CELL);
    }
  }

  // ---------- البلوكات والحديقة والبحيرة ----------
  const slab = MeshBuilder.CreateBox("slab", { width: BLOCK, height: CURB, depth: BLOCK }, scene);
  slab.material = solid(scene, "slabMat", 0.62, 0.62, 0.6);
  slab.isVisible = false;
  const rimMat = solid(scene, "rimMat", 0.5, 0.5, 0.48);
  const waterMat = solid(scene, "waterMat", 0.1, 0.38, 0.58, -4);
  waterMat.specularColor = new Color3(0.7, 0.7, 0.7);
  waterMat.specularPower = 64;
  waterMat.alpha = 0.92;

  for (let i = -H; i <= H; i++) {
    for (let j = -H; j <= H; j++) {
      const z = zoneOf(i, j);
      const cx = i * CELL, cz = j * CELL;
      if (z === "lake") {
        const w = MeshBuilder.CreateGround("water" + i + "_" + j, { width: BLOCK - 4, height: BLOCK - 4 }, scene);
        w.position.set(cx, 0.05, cz);
        w.material = waterMat;
        const rims: Array<[number, number, number, number]> = [
          [cx, cz - (BLOCK / 2 - 2), BLOCK, 4], [cx, cz + (BLOCK / 2 - 2), BLOCK, 4],
          [cx - (BLOCK / 2 - 2), cz, 4, BLOCK - 8], [cx + (BLOCK / 2 - 2), cz, 4, BLOCK - 8],
        ];
        rims.forEach((r, n) => {
          const b = MeshBuilder.CreateBox("rim" + i + "_" + j + "_" + n, { width: r[2], height: 0.5, depth: r[3] }, scene);
          b.position.set(r[0], 0.15, r[1]);
          b.material = rimMat;
        });
      } else if (z === "park") {
        const p = MeshBuilder.CreateBox("park", { width: BLOCK, height: CURB + 0.05, depth: BLOCK }, scene);
        p.position.set(cx, (CURB + 0.05) / 2, cz);
        p.material = solid(scene, "parkMat", 0.25, 0.55, 0.25);
      } else {
        const m = slab.createInstance("sl" + i + "_" + j);
        m.position.set(cx, CURB / 2, cz);
      }
    }
  }

  // ---------- تحميل الموديلات ----------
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
      return { root, size, center: b.min.add(size.scale(0.5)), minY: b.min.y, name: rel };
    } catch (e) {
      return null;
    }
  }

  const counts: Record<string, number> = {};
  let placed = 0;
  function place(kind: string, t: Tmpl, x: number, y: number, z: number,
                 targetH: number, maxFoot: number, rotY: number, solidBox: boolean) {
    try {
      const s = Math.min(targetH / t.size.y, maxFoot / Math.max(t.size.x, t.size.z));
      const w = new TransformNode("p_" + kind, scene);
      const c = t.root.instantiateHierarchy(w);
      if (!c) { w.dispose(); return; }
      c.position.subtractInPlace(new Vector3(t.center.x, t.minY, t.center.z));
      w.scaling.setAll(s);
      w.position.set(x, y, z);
      w.rotation.y = rotY;
      placed++;
      counts[kind] = (counts[kind] || 0) + 1;
      if (solidBox) {
        const swap = Math.abs(Math.sin(rotY)) > 0.5;
        const hx = ((swap ? t.size.z : t.size.x) * s) / 2;
        const hz = ((swap ? t.size.x : t.size.z) * s) / 2;
        const key = Math.round(x / CELL) + "," + Math.round(z / CELL);
        let arr = boxes.get(key);
        if (!arr) { arr = []; boxes.set(key, arr); }
        arr.push({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, top: y + t.size.y * s });
      }
    } catch (e) { /* skip */ }
  }

  async function build() {
    let man: any = {};
    try { man = await (await fetch("/models/manifest.json")).json(); }
    catch (e) { info = "🏙️ ❌ manifest"; return; }
    const paths: string[] = man.city || [];
    const f = (re: RegExp, ex?: RegExp) => paths.filter((p) => re.test(p) && !(ex && ex.test(p)));
    const lowRise = /walk_up|storey|apartment_block/i;
    const treesAll = f(/\/trees\//, /grass/i);
    const treesNoSnow = treesAll.filter((p) => !/snow/i.test(p));
    const defs: Record<string, string[]> = {
      sky: f(/\/skyscrapers\//, lowRise),
      apt: f(/\/apartments\//).concat(paths.filter((p) => /\/skyscrapers\//.test(p) && lowRise.test(p))),
      com: f(/\/commercial\//),
      vil: f(/\/villas\//),
      tree: treesNoSnow.length ? treesNoSnow : treesAll,
      lamp: f(/\/props\//).filter((p) => /lamp/i.test(p)),
    };
    const keys = Object.keys(defs);
    const total = keys.reduce((a, k) => a + Math.min(defs[k].length, POOL_MAX), 0);
    let done = 0;
    const loaded: Record<string, Tmpl[]> = {};
    await Promise.all(keys.map(async (k) => {
      const res = await Promise.all(defs[k].slice(0, POOL_MAX).map(async (rel) => {
        const t = await loadTmpl(rel);
        done++;
        info = "🏙️ " + done + "/" + total;
        return t;
      }));
      loaded[k] = res.filter((x): x is Tmpl => !!x);
    }));

    const ground = scene.getMeshByName("ground");
    if (ground) {
      ground.position.y = -0.1;
      const sand = solid(scene, "sandMat", 0.74, 0.66, 0.5);
      sand.backFaceCulling = false;
      ground.material = sand;
    }
    if (scene.activeCamera) scene.activeCamera.minZ = 1;

    const pick = (type: string): Tmpl | null => {
      let p = loaded[type];
      if (!p || !p.length) {
        p = loaded.apt?.length ? loaded.apt : loaded.com?.length ? loaded.com
          : loaded.vil?.length ? loaded.vil : loaded.sky;
      }
      return p && p.length ? p[Math.floor(rnd() * p.length)] : null;
    };
    const rot = () => Math.floor(rnd() * 4) * Math.PI / 2;
    let trees = 0, lamps = 0;

    for (let i = -H; i <= H; i++) {
      for (let j = -H; j <= H; j++) {
        const zone = zoneOf(i, j);
        if (zone === "lake") continue;
        const cx = i * CELL, cz = j * CELL;

        if (zone === "park") {
          if (loaded.tree?.length) {
            for (let n = 0; n < 18; n++) {
              const t = loaded.tree[Math.floor(rnd() * loaded.tree.length)];
              place("tree", t, cx + (rnd() - 0.5) * 96, CURB + 0.05, cz + (rnd() - 0.5) * 96,
                9 + rnd() * 7, 10, rnd() * 6.28, false);
            }
          }
          continue;
        }

        if (zone === "downtown") {
          const t = pick("sky");
          if (t) {
            const h = (i === 1 && j === 1) ? 320 : 110 + rnd() * 150;
            place("sky", t, cx, CURB, cz, h, 64, rot(), true);
          }
        } else {
          const lots: Array<[number, number]> = [[-30, -30], [30, -30], [-30, 30], [30, 30]];
          for (const [ox, oz] of lots) {
            let type = "vil", hMin = 9, hMax = 14, foot = 44;
            if (zone === "commercial") {
              if (rnd() < 0.25) { type = "apt"; hMin = 40; hMax = 70; foot = 46; }
              else { type = "com"; hMin = 20; hMax = 44; foot = 46; }
            } else if (zone === "residential") {
              if (rnd() < 0.2) { type = "com"; hMin = 20; hMax = 40; foot = 44; }
              else { type = "apt"; hMin = 40; hMax = 80; foot = 42; }
            } else if (rnd() < 0.15) { continue; }
            const t = pick(type);
            if (t) place(type, t, cx + ox, CURB, cz + oz, hMin + rnd() * (hMax - hMin), foot, rot(), true);
          }
        }

        // أشجار وأعمدة إنارة على أطراف البلوك
        const sides: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const sd of sides) {
          if (loaded.lamp?.length && lamps < MAX_LAMPS) {
            for (const u of [-40, 0, 40]) {
              place("lamp", loaded.lamp[0],
                cx + sd[0] * 57.5 + sd[1] * u, CURB, cz + sd[1] * 57.5 + sd[0] * u, 9, 4, 0, false);
              lamps++;
            }
          }
          if (loaded.tree?.length && trees < MAX_TREES) {
            for (const u of [-28, 28]) {
              if (rnd() < 0.5 || trees >= MAX_TREES) continue;
              const t = loaded.tree[Math.floor(rnd() * loaded.tree.length)];
              place("tree", t, cx + sd[0] * 55 + sd[1] * u, CURB, cz + sd[1] * 55 + sd[0] * u,
                10 + rnd() * 6, 10, rnd() * 6.28, false);
              trees++;
            }
          }
        }
      }
    }

    info = "🏙️ sky" + (counts.sky || 0) + " apt" + (counts.apt || 0) + " com" + (counts.com || 0) +
      " vil" + (counts.vil || 0) + " tree" + (counts.tree || 0) + " lamp" + (counts.lamp || 0) +
      " | " + placed;
  }
  build();

  // تصادم الطائر مع المباني
  function collide(p: Vector3, r: number) {
    const list = boxes.get(Math.round(p.x / CELL) + "," + Math.round(p.z / CELL));
    if (!list) return;
    for (const b of list) {
      if (p.y >= b.top) continue;
      if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.top - 1.5) {
        p.y = b.top;
        continue;
      }
      const x0 = b.x0 - r, x1 = b.x1 + r, z0 = b.z0 - r, z1 = b.z1 + r;
      if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) {
        const dl = p.x - x0, dr = x1 - p.x, df = p.z - z0, db = z1 - p.z;
        const m = Math.min(dl, dr, df, db);
        if (m === dl) p.x = x0;
        else if (m === dr) p.x = x1;
        else if (m === df) p.z = z0;
        else p.z = z1;
      }
    }
  }

  return { collide };
}
