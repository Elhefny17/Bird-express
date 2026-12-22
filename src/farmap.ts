import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3 } from "@babylonjs/core";
import { CELL, BLOCK, districtOf } from "./layout";

const K = 15;          // نصف قطر الخريطة بالمربعات (15 = 1.8 كم)
const SNAP = 3;        // بتتحدّث كل 3 مربعات
const TEX = 512;
const FLIP_Z = true;   // لو اتجاه الأحياء معكوس (فوق/تحت): غيّرها لـ true
const COL: Record<string, string> = {
  downtown: "#7d8794", commercial: "#8a9097", residential: "#6f9a58", suburb: "#72a05a", park: "#5a9a45",
  lake: "#3f78b5", stadium: "#6fa05a", funfair: "#c9a9d6", pool: "#8ec9d6", farm: "#b9a24a",
};

// أرض بعيدة تحت المدينة: خريطة ألوان الأحياء بتتحرك مع الطائر (بتشيل الفراغ تحت الأبراج البعيدة)
export function setupFarMap(scene: Scene) {
  const N = 2 * K + 1, S = N * CELL, PX = TEX / N;
  const dt = new DynamicTexture("farMapT", { width: TEX, height: TEX }, scene, true);
  const ctx = dt.getContext() as any;
  const gm = MeshBuilder.CreateGround("farMap", { width: S, height: S }, scene);
  const mat = new StandardMaterial("farMapM", scene);
  mat.diffuseTexture = dt; mat.specularColor = Color3.Black(); mat.emissiveColor = new Color3(0.32, 0.32, 0.32);
  gm.material = mat; gm.isPickable = false; gm.alwaysSelectAsActiveMesh = true; gm.position.y = -0.35;

  function redraw(ci: number, cj: number) {
    ctx.fillStyle = "#55585d"; ctx.fillRect(0, 0, TEX, TEX);
    const m = PX * (BLOCK / CELL), off = (PX - m) / 2;
    for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) {
      ctx.fillStyle = COL[districtOf(ci + i, cj + j) as string] || "#7f8a6a";
      ctx.fillRect((i + K) * PX + off, (FLIP_Z ? K - j : j + K) * PX + off, m, m);
    }
    dt.update();
  }
  let ci0 = 1e9, cj0 = 1e9;
  scene.onBeforeRenderObservable.add(() => {
    const B = (window as any).__bird;
    if (!B) return;
    const ci = Math.round(B.x / (CELL * SNAP)) * SNAP, cj = Math.round(B.z / (CELL * SNAP)) * SNAP;
    if (ci !== ci0 || cj !== cj0) {
      ci0 = ci; cj0 = cj; redraw(ci, cj);
      gm.position.x = ci * CELL; gm.position.z = cj * CELL;
    }
  });
}
