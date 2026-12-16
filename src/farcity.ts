import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3, Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import { CELL, districtOf } from "./layout";

const TALL_R = 8;    // بيتظبط أوتوماتيك من city.ts
const K = 16;        // نصف قطر الخريطة البعيدة بالمربعات (16 = 1.9 كم)
const PX = 32;       // بكسل لكل مربع في الخريطة
const COL: Record<string, string> = {
  downtown: "#767f8c", commercial: "#838a91", residential: "#93938a", suburb: "#7f9c69", park: "#5f9a4a",
  lake: "#3f78b5", stadium: "#86a869", funfair: "#c9a9d6", pool: "#8ec9d6", farm: "#b9a24a",
};

// المدينة البعيدة: خريطة ألوان الأحياء + أبراج مبسّطة، بتتحرك مع الطائر عشان ما يظهرش فراغ أزرق
export function setupFarCity(scene: Scene) {
  const N = 2 * K + 1, S = N * CELL;
  const dt = new DynamicTexture("farMap", { width: N * PX, height: N * PX }, scene, false);
  const ctx = dt.getContext() as any;
  const gm = MeshBuilder.CreateGround("farCity", { width: S, height: S }, scene);
  const mat = new StandardMaterial("farCityM", scene);
  mat.diffuseTexture = dt; mat.specularColor = Color3.Black(); mat.emissiveColor = new Color3(0.28, 0.28, 0.28); mat.zOffset = 6;
  gm.material = mat; gm.isPickable = false; gm.alwaysSelectAsActiveMesh = true; gm.position.y = -0.2;

  const tw = MeshBuilder.CreateBox("farTower", { size: 1 }, scene);
  tw.bakeTransformIntoVertices(Matrix.Translation(0, 0.5, 0));
  const tm = new StandardMaterial("farTowerM", scene);
  tm.diffuseColor = new Color3(0.64, 0.68, 0.74); tm.emissiveColor = new Color3(0.2, 0.22, 0.25); tm.specularColor = Color3.Black(); tm.zOffset = 2;
  tw.material = tm; tw.isPickable = false; tw.alwaysSelectAsActiveMesh = true;

  function redraw(ci: number, cj: number) {
    ctx.fillStyle = "#4a4d52"; ctx.fillRect(0, 0, N * PX, N * PX);
    const m = Math.round(PX * 0.8), off = (PX - m) / 2;
    for (let i = ci - K; i <= ci + K; i++) for (let j = cj - K; j <= cj + K; j++) {
      ctx.fillStyle = COL[districtOf(i, j) as string] || "#7f8a6a";
      ctx.fillRect((i - (ci - K)) * PX + off, (cj + K - j) * PX + off, m, m);
    }
    dt.update();
  }
  function towers(ci: number, cj: number) {
    const H: any = (window as any).__towerH;
    if (!H) return;
    const list: number[] = [];
    for (let i = ci - K; i <= ci + K; i++) for (let j = cj - K; j <= cj + K; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) <= TALL_R + 1) continue;
      const d = districtOf(i, j) as string;
      if (d !== "downtown" && d !== "commercial") continue;
      const h = H(i, j);
      if (h > 0) list.push(i * CELL, j * CELL, h);
    }
    const n = list.length / 3, buf = new Float32Array(Math.max(1, n) * 16);
    for (let k = 0; k < n; k++) Matrix.Compose(new Vector3(32, list[k * 3 + 2], 32), Quaternion.Identity(), new Vector3(list[k * 3], 0, list[k * 3 + 1])).copyToArray(buf, k * 16);
    tw.thinInstanceSetBuffer("matrix", buf, 16, true);
    tw.setEnabled(n > 0);
  }
  let ci0 = 1e9, cj0 = 1e9;
  scene.onBeforeRenderObservable.add(() => {
    const B = (window as any).__bird;
    if (!B) return;
    const ci = Math.round(B.x / CELL), cj = Math.round(B.z / CELL);
    if (ci0 === 1e9 || Math.abs(ci - ci0) >= 2 || Math.abs(cj - cj0) >= 2) {
      ci0 = ci; cj0 = cj; redraw(ci, cj); towers(ci, cj);
      gm.position.x = ci * CELL; gm.position.z = cj * CELL;
    }
  });
}
