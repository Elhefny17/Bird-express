import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3, Mesh } from "@babylonjs/core";
import { CELL, districtOf, h2 } from "./layout";

const R = 14, NEAR = 5, MID = 9;   // مستويات التفاصيل (بالمربعات)
const PER_FRAME = 90;              // كام مربع يتجهز في الفريم
// [عدد المباني, أقل ارتفاع, زيادة الارتفاع, العرض, عدد الشجر]
const KIND: Record<string, number[]> = {
  downtown: [8, 22, 45, 20, 2], commercial: [8, 12, 22, 22, 3], residential: [8, 9, 12, 19, 6],
  suburb: [6, 5, 4, 13, 10], park: [0, 0, 0, 0, 16], farm: [1, 5, 2, 14, 4],
};
const WALLS = ["#d8d0c0", "#c9ccd1", "#b9a89a", "#e3ddd2", "#9fb0c2", "#c98f73"].map((c) => Color3.FromHexString(c));
const GREEN = [new Color3(0.22, 0.45, 0.2), new Color3(0.3, 0.55, 0.22), new Color3(0.18, 0.38, 0.2)];
const SPOTS = [[-32, -32], [0, -34], [32, -32], [-34, 0], [34, 0], [-32, 32], [0, 34], [32, 32]];
type Cell = { dist: string; b: number[]; t: number[] };
const cache = new Map<string, Cell>();   // بيانات المربع بتتحسب مرة وتتعاد

function cellOf(i: number, j: number): Cell {
  const key = i + "," + j;
  let c = cache.get(key);
  if (c) return c;
  const dist = districtOf(i, j) as string, k = KIND[dist];
  c = { dist, b: [], t: [] };
  if (k) {
    const cx = i * CELL, cz = j * CELL;
    for (let n = 0; n < k[0]; n++) {
      if (h2(i, j, 200 + n) > 0.9) continue;
      const s = SPOTS[n], w = k[3] * (0.8 + h2(i, j, 210 + n) * 0.5), h = k[1] + h2(i, j, 220 + n) * k[2];
      c.b.push(cx + s[0] + (h2(i, j, 230 + n) - 0.5) * 8, h, cz + s[1] + (h2(i, j, 240 + n) - 0.5) * 8,
        w, Math.floor(h2(i, j, 250 + n) * WALLS.length));
    }
    for (let n = 0; n < k[4]; n++)
      c.t.push(cx + (h2(i, j, 320 + n) - 0.5) * 112, 6 + h2(i, j, 300 + n) * 6, cz + (h2(i, j, 340 + n) - 0.5) * 112);
  }
  if (cache.size > 4000) cache.delete(cache.keys().next().value as string);
  cache.set(key, c);
  return c;
}

export function setupOuterCity(scene: Scene) {
  const tex = new DynamicTexture("outerWin", { width: 64, height: 64 }, scene, true);
  const ctx = tex.getContext() as any;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 64, 64); ctx.fillStyle = "#6f8196";
  for (let x = 6; x < 64; x += 16) for (let y = 6; y < 64; y += 16) ctx.fillRect(x, y, 8, 9);
  tex.update();

  function pool(m: Mesh, max: number) {   // مصفوفات ثابتة بنعيد استخدامها
    const mat = new StandardMaterial(m.name + "M", scene);
    mat.specularColor = Color3.Black(); mat.emissiveColor = new Color3(0.12, 0.12, 0.12);
    m.material = mat; m.isPickable = false; m.checkCollisions = false; m.alwaysSelectAsActiveMesh = true;
    const mx = new Float32Array(max * 16), col = new Float32Array(max * 4);
    m.thinInstanceSetBuffer("matrix", mx, 16, false);
    m.thinInstanceSetBuffer("color", col, 4, false);
    m.setEnabled(false);
    let n = 0;
    return {
      mat,
      reset() { n = 0; },
      add(x: number, y: number, z: number, w: number, h: number, k: Color3) {
        if (n >= max) return;
        const o = n * 16;
        mx[o] = w; mx[o + 5] = h; mx[o + 10] = w; mx[o + 12] = x; mx[o + 13] = y; mx[o + 14] = z; mx[o + 15] = 1;
        const q = n * 4; col[q] = k.r; col[q + 1] = k.g; col[q + 2] = k.b; col[q + 3] = 1;
        n++;
      },
      flush() { m.thinInstanceCount = n; m.thinInstanceBufferUpdated("matrix"); m.thinInstanceBufferUpdated("color"); m.setEnabled(n > 0); },
    };
  }
  const near = pool(MeshBuilder.CreateBox("outerB", { size: 1 }, scene), 1200);
  near.mat.diffuseTexture = tex;
  const far = pool(MeshBuilder.CreateBox("outerFar", { size: 1 }, scene), 5000);
  const tree = pool(MeshBuilder.CreateIcoSphere("outerT", { radius: 0.5, subdivisions: 1 }, scene), 3500);

  const order: number[][] = [];   // من القريب للبعيد
  for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) order.push([a, b, Math.max(Math.abs(a), Math.abs(b))]);
  order.sort((p, q) => p[2] - q[2]);

  function* build(ci: number, cj: number, real: Set<string>, high: boolean) {
    near.reset(); far.reset(); tree.reset();
    let done = 0;
    for (const [di, dj, r] of order) {
      const i = ci + di, j = cj + dj, key = i + "," + j;
      if (real.has("d" + key)) continue;
      const c = cellOf(i, j);
      const lv = r <= NEAR && !high ? 0 : r <= MID ? 1 : 2;
      for (let n = 0; n < c.b.length; n += 5) {
        if (lv === 2 && n % 10) continue;        // بعيد: نص المباني
        (lv === 0 ? near : far).add(c.b[n], c.b[n + 1] / 2, c.b[n + 2], c.b[n + 3], c.b[n + 1], WALLS[c.b[n + 4]]);
      }
      if (c.dist === "downtown" && !real.has("t" + key)) {
        const h = 90 + h2(i, j, 260) * 130;
        far.add(i * CELL, h / 2, j * CELL, 26, h, WALLS[4]);
      }
      const step = lv === 0 ? 3 : lv === 1 ? 6 : 12;   // كل ما يبعد الشجر يقل
      for (let n = 0; n < c.t.length; n += step) {
        const s = c.t[n + 1] * (lv === 2 ? 1.6 : 1);
        tree.add(c.t[n], s * 0.45, c.t[n + 2], s, s, GREEN[(n / 3) % 3]);
      }
      if (++done % PER_FRAME === 0) yield;
    }
    near.flush(); far.flush(); tree.flush();
  }

  let job: Generator | null = null, last = "", frame = 0;
  scene.onBeforeRenderObservable.add(() => {
    if (job) { if (job.next().done) job = null; return; }
    const B = (window as any).__bird;
    if (!B || frame++ % 20) return;
    const ci = Math.round(B.x / CELL), cj = Math.round(B.z / CELL), high = B.y > 250;
    const real = new Set<string>();
    for (const t of scene.transformNodes) if (/^[dt]-?\d+,/.test(t.name)) real.add(t.name);
    const sig = ci + "," + cj + "," + high + "," + [...real].sort().join();
    if (sig !== last) { last = sig; job = build(ci, cj, real, high); }
  });
}
