import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, DynamicTexture } from "@babylonjs/core";
import { fmat, buildCrops } from "./crops";

function groundMat(scene: Scene): StandardMaterial {
  const t = new DynamicTexture("farmGround", { width: 512, height: 512 }, scene, true);
  const g = t.getContext() as any;
  const P = (v: number) => (v + 45) * (512 / 90);
  g.fillStyle = "#6b4a2b"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#7fb356"; g.fillRect(P(-40), P(18), P(-6) - P(-40), P(40) - P(18));
  g.fillStyle = "#a88a5a"; g.fillRect(P(-5), P(-45), P(5) - P(-5), P(45) - P(-45));
  for (let i = 0; i < 1500; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,.08)" : "rgba(255,255,255,.06)"; g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  t.update();
  const m = new StandardMaterial("farmGroundM", scene);
  m.diffuseTexture = t; m.specularColor = Color3.Black(); m.zOffset = -5;
  return m;
}

export function buildFarm(scene: Scene, node: TransformNode, cx: number, cz: number, bl: any[]) {
  const put = (m: any, x: number, y: number, z: number) => { m.parent = node; m.position.set(cx + x, y, cz + z); m.isPickable = false; return m; };
  const box = (c: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = MeshBuilder.CreateBox("fb", { width: w, height: h, depth: d }, scene); m.material = fmat(scene, c); return put(m, x, y, z);
  };
  const cyl = (c: string, x: number, y: number, z: number, dia: number, h: number) => {
    const m = MeshBuilder.CreateCylinder("fc", { diameter: dia, height: h, tessellation: 16 }, scene); m.material = fmat(scene, c); return put(m, x, y, z);
  };
  const ball = (c: string, x: number, y: number, z: number, dia: number) => {
    const m = MeshBuilder.CreateSphere("fs", { diameter: dia, segments: 8 }, scene); m.material = fmat(scene, c); return put(m, x, y, z);
  };
  const solid = (x0: number, x1: number, z0: number, z1: number, top: number) =>
    bl.push({ x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z1, top, kind: "stand" });

  const gr = MeshBuilder.CreateGround("farmg", { width: 90, height: 90 }, scene);
  gr.material = groundMat(scene); put(gr, 0, 0.08, 0);

  // سور خشب ببوابتين (شمال وجنوب) وتصادم
  const post = MeshBuilder.CreateBox("fpost", { width: 0.5, height: 2.4, depth: 0.5 }, scene);
  post.material = fmat(scene, "#7a5230"); post.isVisible = false;
  for (let k = -44; k <= 44; k += 8) for (const q of [[k, -44], [k, 44], [-44, k], [44, k]]) {
    if (Math.abs(q[0]) < 7 && Math.abs(q[1]) === 44) continue;
    const p = post.createInstance("fp"); p.parent = node; p.position.set(cx + q[0], 1.2, cz + q[1]); p.isPickable = false;
  }
  for (const y of [0.9, 1.8]) {
    box("#8b6239", -25.5, y, -44, 37, 0.25, 0.2); box("#8b6239", 25.5, y, -44, 37, 0.25, 0.2);
    box("#8b6239", -25.5, y, 44, 37, 0.25, 0.2); box("#8b6239", 25.5, y, 44, 37, 0.25, 0.2);
    box("#8b6239", -44, y, 0, 0.2, 0.25, 88); box("#8b6239", 44, y, 0, 0.2, 0.25, 88);
  }
  solid(-44, -7, -44.3, -43.7, 2.4); solid(7, 44, -44.3, -43.7, 2.4);
  solid(-44, -7, 43.7, 44.3, 2.4); solid(7, 44, 43.7, 44.3, 2.4);
  solid(-44.3, -43.7, -44, 44, 2.4); solid(43.7, 44.3, -44, 44, 2.4);
  // الحظيرة
  box("#a63a2e", -26, 5, -28, 24, 10, 16);
  const r1 = box("#4a2f27", -32, 12.6, -28, 13.2, 0.8, 17); r1.rotation.z = 0.395;
  const r2 = box("#4a2f27", -20, 12.6, -28, 13.2, 0.8, 17); r2.rotation.z = -0.395;
  box("#f4f1de", -26, 3.6, -19.85, 7, 7.4, 0.3); box("#5b2a22", -26, 3.5, -19.7, 6.2, 7, 0.3);
  solid(-38, -14, -36, -20, 15.5);
  // الصومعة
  cyl("#c9ced6", -8, 10, -30, 7, 20); ball("#a9b0ba", -8, 20, -30, 7);
  solid(-11.6, -4.4, -33.6, -26.4, 23.5);
  // بالات قش
  [[-8, -20], [-4, -17], [0, -22], [-12, -14], [2, -14], [-3, -26]].forEach((q, i) => {
    const b = cyl("#d8b648", q[0], 1.5, q[1], 3, 3.4); b.rotation.z = Math.PI / 2; b.rotation.y = i * 0.7;
    solid(q[0] - 1.7, q[0] + 1.7, q[1] - 1.7, q[1] + 1.7, 3.2);
  });
  // حوض مية
  box("#6b4a2b", 14, 0.55, 30, 7, 1.1, 2.2); box("#2f8fd0", 14, 1.12, 30, 6.4, 0.1, 1.6);
  solid(10.5, 17.5, 28.9, 31.1, 1.3);
  // أشجار
  [[40, 38], [-40, 40], [41, -40], [-41, -4], [10, 41], [-20, 41]].forEach((q) => {
    cyl("#6b4a2b", q[0], 2.5, q[1], 0.9, 5); ball("#3f8a3a", q[0], 7, q[1], 6.4); ball("#4a9a42", q[0] + 1, 9, q[1], 4.2);
    solid(q[0] - 3, q[0] + 3, q[1] - 3, q[1] + 3, 10.2);
  });
  // فزّاعة
  cyl("#7a5230", 20, 2, -20, 0.25, 4); box("#7a5230", 20, 3.3, -20, 3, 0.2, 0.2); ball("#e0b070", 20, 4.4, -20, 0.9);
  solid(18.5, 21.5, -21.5, -18.5, 5.5);
  buildCrops(scene, node, cx, cz);
}
