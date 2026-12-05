import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, DynamicTexture } from "@babylonjs/core";

const cache = new Map<string, StandardMaterial>();
function mat(scene: Scene, c: string): StandardMaterial {
  let m = cache.get(c);
  if (m) return m;
  m = new StandardMaterial("fmm" + c, scene);
  m.diffuseColor = Color3.FromHexString(c); m.specularColor = Color3.Black();
  cache.set(c, m);
  return m;
}
function fieldMat(scene: Scene): StandardMaterial {
  let m = cache.get("field");
  if (m) return m;
  const t = new DynamicTexture("farmField", { width: 512, height: 512 }, scene, true);
  const g = t.getContext() as any;
  const P = (v: number) => (v + 45) * (512 / 90);
  g.fillStyle = "#6b4a2b"; g.fillRect(0, 0, 512, 512);
  const rows = (x0: number, z0: number, x1: number, z1: number, c1: string, c2: string, vertical: boolean) => {
    g.fillStyle = "#7a5a35"; g.fillRect(P(x0), P(z0), P(x1) - P(x0), P(z1) - P(z0));
    const n = Math.floor((vertical ? x1 - x0 : z1 - z0) / 2.2);
    for (let k = 0; k < n; k++) {
      g.fillStyle = k % 2 ? c1 : c2;
      if (vertical) g.fillRect(P(x0 + k * 2.2), P(z0), 7, P(z1) - P(z0));
      else g.fillRect(P(x0), P(z0 + k * 2.2), P(x1) - P(x0), 7);
    }
  };
  rows(-40, -14, -6, 14, "#4f8a35", "#3f7a2c", true);
  rows(4, -34, 38, -6, "#d9b84a", "#c9a73a", false);
  rows(4, 6, 38, 34, "#5a9a3a", "#4a8a2c", false);
  g.fillStyle = "#7fb356"; g.fillRect(P(-40), P(18), P(-6) - P(-40), P(40) - P(18));
  g.fillStyle = "#a88a5a"; g.fillRect(P(-5), P(-45), P(5) - P(-5), P(45) - P(-45));
  t.update();
  m = new StandardMaterial("farmFieldM", scene);
  m.diffuseTexture = t; m.specularColor = Color3.Black(); m.zOffset = -5;
  cache.set("field", m);
  return m;
}

export function buildFarm(scene: Scene, node: TransformNode, cx: number, cz: number, bl: any[]) {
  const put = (m: any, x: number, y: number, z: number) => { m.parent = node; m.position.set(cx + x, y, cz + z); m.isPickable = false; return m; };
  const box = (c: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = MeshBuilder.CreateBox("fb", { width: w, height: h, depth: d }, scene); m.material = mat(scene, c); return put(m, x, y, z);
  };
  const cyl = (c: string, x: number, y: number, z: number, dia: number, h: number) => {
    const m = MeshBuilder.CreateCylinder("fc", { diameter: dia, height: h, tessellation: 16 }, scene); m.material = mat(scene, c); return put(m, x, y, z);
  };
  const ball = (c: string, x: number, y: number, z: number, dia: number) => {
    const m = MeshBuilder.CreateSphere("fs", { diameter: dia, segments: 8 }, scene); m.material = mat(scene, c); return put(m, x, y, z);
  };
  const solid = (x0: number, x1: number, z0: number, z1: number, top: number) =>
    bl.push({ x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z1, top, kind: "stand" });

  const gr = MeshBuilder.CreateGround("farmg", { width: 90, height: 90 }, scene);
  gr.material = fieldMat(scene); put(gr, 0, 0.08, 0);

  // سور خشب ببوابتين
  const post = MeshBuilder.CreateBox("fpost", { width: 0.5, height: 2.4, depth: 0.5 }, scene);
  post.material = mat(scene, "#7a5230"); post.isVisible = false;
  for (let k = -44; k <= 44; k += 8) for (const q of [[k, -44], [k, 44], [-44, k], [44, k]]) {
    if (Math.abs(q[0]) < 7 && Math.abs(q[1]) === 44) continue;
    const p = post.createInstance("fp"); p.parent = node; p.position.set(cx + q[0], 1.2, cz + q[1]); p.isPickable = false;
  }
  for (const y of [0.9, 1.8]) {
    box("#8b6239", -25.5, y, -44, 37, 0.25, 0.2); box("#8b6239", 25.5, y, -44, 37, 0.25, 0.2);
    box("#8b6239", -25.5, y, 44, 37, 0.25, 0.2); box("#8b6239", 25.5, y, 44, 37, 0.25, 0.2);
    box("#8b6239", -44, y, 0, 0.2, 0.25, 88); box("#8b6239", 44, y, 0, 0.2, 0.25, 88);
  }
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
  [[-8, -20], [-4, -17], [0, -22], [-12, -14], [2, -14], [-3, -26], [6, -20]].forEach((q, i) => {
    const b = cyl("#d8b648", q[0], 1.5, q[1], 3, 3.4); b.rotation.z = Math.PI / 2; b.rotation.y = i * 0.7;
  });
  // حوض مية
  box("#6b4a2b", 14, 0.55, 30, 7, 1.1, 2.2); box("#2f8fd0", 14, 1.12, 30, 6.4, 0.1, 1.6);
  // أشجار
  [[40, 38], [-40, 40], [41, -40], [-41, -4], [10, 41], [-20, 41]].forEach((q) => {
    cyl("#6b4a2b", q[0], 2.5, q[1], 0.9, 5); ball("#3f8a3a", q[0], 7, q[1], 6.4); ball("#4a9a42", q[0] + 1, 9, q[1], 4.2);
  });
  // فزّاعة في حقل القمح
  cyl("#7a5230", 20, 2, -20, 0.25, 4); box("#7a5230", 20, 3.3, -20, 3, 0.2, 0.2); ball("#e0b070", 20, 4.4, -20, 0.9);
  const hat = MeshBuilder.CreateCylinder("fh", { diameterTop: 0.2, diameterBottom: 1.4, height: 0.8, tessellation: 12 }, scene);
  hat.material = mat(scene, "#4a3a22"); put(hat, 20, 5.1, -20);
}
