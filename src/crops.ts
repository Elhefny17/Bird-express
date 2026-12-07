import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, Matrix, Quaternion, Vector3 } from "@babylonjs/core";

const cache = new Map<string, StandardMaterial>();
export function fmat(scene: Scene, c: string): StandardMaterial {
  let m = cache.get(c);
  if (m) return m;
  m = new StandardMaterial("fm" + c, scene);
  m.diffuseColor = Color3.FromHexString(c); m.specularColor = Color3.Black();
  cache.set(c, m);
  return m;
}

// زرع بنسخ خفيفة جدًا (thin instances): قمح وذرة وكرنب وعشب
export function buildCrops(scene: Scene, node: TransformNode, cx: number, cz: number) {
  const rn = (a: number, b: number) => a + Math.random() * (b - a);
  const mk = (mesh: any, color: string, list: number[][]) => {
    mesh.material = fmat(scene, color);
    const buf = new Float32Array(list.length * 16);
    list.forEach((q, i) => {
      Matrix.Compose(new Vector3(q[4], q[5], q[6]), Quaternion.FromEulerAngles(q[7], q[3], q[8]), new Vector3(q[0], q[1], q[2])).copyToArray(buf, i * 16);
    });
    mesh.thinInstanceSetBuffer("matrix", buf, 16, true);
    mesh.parent = node; mesh.position.set(cx, 0, cz); mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true;
  };
  const up = (m: any, h: number) => { m.bakeTransformIntoVertices(Matrix.Translation(0, h / 2, 0)); return m; };
  // قمح: عود + سنبلة
  const stalk: number[][] = [], ear: number[][] = [];
  for (let x = 4.5; x < 38; x += 0.9) for (let z = -33.5; z < -6; z += 0.9) {
    const px = x + rn(-0.3, 0.3), pz = z + rn(-0.3, 0.3), s = rn(0.85, 1.15), ry = rn(0, 6.28), tx = rn(-0.1, 0.1), tz = rn(-0.1, 0.1);
    stalk.push([px, 0.08, pz, ry, 1, s, 1, tx, tz]);
    ear.push([px + tz * 3 * s, 0.08 + 2.85 * s, pz - tx * 3 * s, ry, 0.2, 0.7 * s, 0.2, tx, tz]);
  }
  mk(up(MeshBuilder.CreateCylinder("wst", { diameterTop: 0.05, diameterBottom: 0.09, height: 3, tessellation: 5 }, scene), 3), "#b9a850", stalk);
  mk(MeshBuilder.CreateSphere("wear", { diameter: 1, segments: 5 }, scene), "#e0bf55", ear);
  // ذرة: ساق + أوراق + كوز
  const cs: number[][] = [], lv: number[][] = [], cb: number[][] = [];
  for (let x = 6; x < 37; x += 2.6) for (let z = 8; z < 33; z += 2.6) {
    const px = x + rn(-0.3, 0.3), pz = z + rn(-0.3, 0.3), s = rn(0.9, 1.15), ry = rn(0, 6.28);
    cs.push([px, 0.08, pz, ry, 1, s, 1, 0, 0]);
    for (let k = 0; k < 3; k++) lv.push([px, 0.08 + (2.4 + k * 1.2) * s, pz, ry + k * 2.1 + rn(0, 0.8), 1, 1, 1, -0.45, 0]);
    cb.push([px + 0.22, 0.08 + 3.6 * s, pz, ry, 0.38, 0.9, 0.38, 0, 0]);
  }
  mk(up(MeshBuilder.CreateCylinder("cst", { diameterTop: 0.14, diameterBottom: 0.24, height: 6, tessellation: 6 }, scene), 6), "#6aa84f", cs);
  const leaf = MeshBuilder.CreateBox("clf", { width: 0.14, height: 0.03, depth: 2.4 }, scene);
  leaf.bakeTransformIntoVertices(Matrix.Translation(0, 0, 1.2));
  mk(leaf, "#7cb85a", lv);
  mk(MeshBuilder.CreateSphere("ccb", { diameter: 1, segments: 5 }, scene), "#e6c84a", cb);
  // كرنب
  const cab: number[][] = [], lf: number[][] = [];
  for (let x = -38; x < -7; x += 2.3) for (let z = -13; z < 13; z += 2.1) {
    const px = x + rn(-0.2, 0.2), pz = z + rn(-0.2, 0.2), s = rn(0.85, 1.15);
    cab.push([px, 0.08 + 0.55 * s, pz, rn(0, 6.28), 1.1 * s, 0.85 * s, 1.1 * s, 0, 0]);
    lf.push([px, 0.2, pz, rn(0, 6.28), 1.9 * s, 1, 1.9 * s, 0, 0]);
  }
  mk(MeshBuilder.CreateSphere("cab", { diameter: 1, segments: 6 }, scene), "#7fba4f", cab);
  mk(MeshBuilder.CreateCylinder("cleaf", { diameter: 1, height: 0.2, tessellation: 8 }, scene), "#4f8a35", lf);
  // عشب المرعى
  const gr: number[][] = [];
  for (let i = 0; i < 450; i++) gr.push([rn(-39, -7), 0.08, rn(19, 40), rn(0, 6.28), rn(0.8, 1.4), rn(0.7, 1.5), rn(0.8, 1.4), 0, 0]);
  mk(up(MeshBuilder.CreateCylinder("grs", { diameterTop: 0, diameterBottom: 0.6, height: 0.9, tessellation: 4 }, scene), 0.9), "#5f9b3d", gr);
}
