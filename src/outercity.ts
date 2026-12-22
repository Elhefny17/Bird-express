import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3, Mesh } from "@babylonjs/core";
import { CELL, districtOf, h2 } from "./layout";

const R = 14, MAX_B = 9000, MAX_T = 6000;
// [عدد المباني, أقل ارتفاع, زيادة الارتفاع, العرض, عدد الشجر]
const KIND: Record<string, number[]> = {
  downtown: [8, 22, 45, 20, 2], commercial: [8, 12, 22, 22, 3], residential: [8, 9, 12, 19, 6],
  suburb: [6, 5, 4, 13, 10], park: [0, 0, 0, 0, 16], farm: [1, 5, 2, 14, 4],
};
const WALLS = ["#d8d0c0", "#c9ccd1", "#b9a89a", "#e3ddd2", "#9fb0c2", "#c98f73"].map((c) => Color3.FromHexString(c));
const SPOTS = [[-32, -32], [0, -34], [32, -32], [-34, 0], [34, 0], [-32, 32], [0, 34], [32, 32]];

// المدينة الخفيفة حوالين المدينة الأصلية: من غير تصادمات
export function setupOuterCity(scene: Scene) {
  const tex = new DynamicTexture("outerWin", { width: 64, height: 64 }, scene, true);
  const c = tex.getContext() as any;
  c.fillStyle = "#ffffff"; c.fillRect(0, 0, 64, 64); c.fillStyle = "#6f8196";
  for (let x = 6; x < 64; x += 16) for (let y = 6; y < 64; y += 16) c.fillRect(x, y, 8, 9);
  tex.update();

  function prep(m: Mesh, max: number) {
    const mat = new StandardMaterial(m.name + "M", scene);
    mat.specularColor = Color3.Black(); mat.emissiveColor = new Color3(0.12, 0.12, 0.12);
    m.material = mat; m.isPickable = false; m.checkCollisions = false; m.alwaysSelectAsActiveMesh = true;
    const mx = new Float32Array(max * 16), col = new Float32Array(max * 4);
    m.thinInstanceSetBuffer("matrix", mx, 16, false);
    m.thinInstanceSetBuffer("color", col, 4, false);
    let n = 0;
    return {
      mat,
      reset() { n = 0; },
      add(x: number, y: number, z: number, w: number, h: number, d: number, k: Color3) {
        if (n >= max) return;
        const o = n * 16;
        mx.fill(0, o, o + 16);
        mx[o] = w; mx[o + 5] = h; mx[o + 10] = d; mx[o + 12] = x; mx[o + 13] = y; mx[o + 14] = z; mx[o + 15] = 1;
        col.set([k.r, k.g, k.b, 1], n * 4);
        n++;
      },
      flush() { m.thinInstanceCount = n; m.thinInstanceBufferUpdated("matrix"); m.thinInstanceBufferUpdated("color"); m.setEnabled(n > 0); },
    };
  }
  const house = prep(MeshBuilder.CreateBox("outerB", { size: 1 }, scene), MAX_B);
  house.mat.diffuseTexture = tex;
  const tree = prep(MeshBuilder.CreateIcoSphere("outerT", { radius: 0.5, subdivisions: 1 }, scene), MAX_T);
  const green = [new Color3(0.22, 0.45, 0.2), new Color3(0.3, 0.55, 0.22), new Color3(0.18, 0.38, 0.2)];

  function build(ci: number, cj: number) {
    house.reset(); tree.reset();
    // من القريب للبعيد عشان لو العدد خلص يبقى الناقص في الآخر
    for (let r = 0; r <= R; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const i = ci + di, j = cj + dj, key = i + "," + j;
      if (scene.getTransformNodeByName("d" + key)) continue;   // المربع الأصلي موجود
      const dist = districtOf(i, j) as string, k = KIND[dist];
      if (!k) continue;
      const cx = i * CELL, cz = j * CELL, far = r > 10 ? 0.6 : 1;
      for (let n = 0; n < k[0]; n++) {
        if (h2(i, j, 200 + n) > 0.9 * far) continue;
        const s = SPOTS[n], w = k[3] * (0.8 + h2(i, j, 210 + n) * 0.5), h = k[1] + h2(i, j, 220 + n) * k[2];
        house.add(cx + s[0] + (h2(i, j, 230 + n) - 0.5) * 8, h / 2, cz + s[1] + (h2(i, j, 240 + n) - 0.5) * 8,
          w, h, w, WALLS[Math.floor(h2(i, j, 250 + n) * WALLS.length)]);
      }
      if (dist === "downtown" && !scene.getTransformNodeByName("t" + key)) {
        const h = 90 + h2(i, j, 260) * 130;
        house.add(cx, h / 2, cz, 26, h, 26, WALLS[4]);
      }
      for (let n = 0; n < k[4] * far; n++) {
        const size = 6 + h2(i, j, 300 + n) * 6;
        tree.add(cx + (h2(i, j, 320 + n) - 0.5) * 112, size * 0.45, cz + (h2(i, j, 340 + n) - 0.5) * 112,
          size, size, size, green[n % 3]);
      }
    }
    house.flush(); tree.flush();
  }

  let last = "", frame = 0;
  scene.onBeforeRenderObservable.add(() => {
    const B = (window as any).__bird;
    if (!B || frame++ % 20) return;
    const ci = Math.round(B.x / CELL), cj = Math.round(B.z / CELL);
    let sig = ci + "," + cj + ":";
    for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) {
      const key = ci + a + "," + (cj + b);
      sig += (scene.getTransformNodeByName("d" + key) ? 1 : 0) + (scene.getTransformNodeByName("t" + key) ? 2 : 0);
    }
    if (sig !== last) { last = sig; build(ci, cj); }
  });
}
