import { Scene, Mesh, MeshBuilder, StandardMaterial, Color3, Quaternion, Vector3, Matrix } from "@babylonjs/core";
import { CELL, riverX, isCountry } from "./layout";

const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
type Pool = { meshes: Mesh[]; buf: Float32Array; n: number; max: number; fix: Matrix };

function makePool(meshes: Mesh[], max: number, fix: Matrix): Pool {
  const buf = new Float32Array(max * 16);
  for (const m of meshes) {
    m.isVisible = true; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
    m.thinInstanceSetBuffer("matrix", buf, 16, false); m.setEnabled(false);
  }
  return { meshes, buf, n: 0, max, fix };
}
function put(p: Pool, x: number, y: number, z: number, sx: number, sy: number, sz: number, rot = 0) {
  if (p.n >= p.max) return;
  p.fix.multiply(Matrix.Compose(new Vector3(sx, sy, sz), Quaternion.RotationAxis(Vector3.Up(), rot), new Vector3(x, y, z)))
    .copyToArray(p.buf, p.n++ * 16);
}
// أخف موديلاتك (أشجار وفيلل)، وبنقيسها بالمتر
function fromModels(list: any[], count: number, max: number, height: number): Pool[] {
  const meshes = (t: any) => t.root.getChildMeshes(false).filter((m: any) => m.getTotalVertices() > 0 && m.clone);
  const verts = (t: any) => meshes(t).reduce((a: number, m: any) => a + m.getTotalVertices(), 0);
  return [...(list || [])].sort((a, b) => verts(a) - verts(b)).slice(0, count).map((t: any) => {
    const parts = meshes(t).map((src: any) => {
      const world = src.computeWorldMatrix(true).clone();
      const c = src.clone("scn_" + src.name, null) as Mesh;
      c.makeGeometryUnique(); c.parent = null;
      c.position.setAll(0); c.scaling.setAll(1); c.rotationQuaternion = Quaternion.Identity();
      c.bakeTransformIntoVertices(world);
      return c;
    });
    const s = height / t.size.y;
    return makePool(parts, max, Matrix.Translation(-t.center.x, -t.minY, -t.center.z).multiply(Matrix.Scaling(s, s, s)));
  });
}

export function setupScenery(scene: Scene) {
  let trees: Pool[] = [], houses: Pool[] = [], deck: Pool, pier: Pool, last = "";
  const box = (name: string, r: number, g: number, b: number) => {
    const m = MeshBuilder.CreateBox(name, { size: 1 }, scene);
    const mat = new StandardMaterial(name + "M", scene);
    mat.diffuseColor = new Color3(r, g, b); mat.specularColor = Color3.Black(); m.material = mat;
    return makePool([m], 80, Matrix.Identity());
  };
  scene.onBeforeRenderObservable.add(() => {
    const w = window as any, B = w.__bird;
    if (!B || !w.__tmpl) return;
    if (!trees.length) {
      trees = fromModels(w.__tmpl.tree, 2, 220, 10);
      houses = fromModels(w.__tmpl.vil, 3, 40, 9);
      deck = box("bridge", 0.6, 0.6, 0.62); pier = box("pier", 0.45, 0.45, 0.47);
    }
    const bx = Math.round(B.x / 240), bz = Math.round(B.z / 240), key = bx + "," + bz;
    if (key === last || !trees.length) return;
    last = key;
    const all = [...trees, ...houses, deck, pier];
    for (const p of all) p.n = 0;
    const free = (x: number, z: number) => isCountry(Math.round(x / CELL), Math.round(z / CELL)) && Math.abs(x - riverX(z)) > 105;
    const tree = (x: number, z: number, a: number) => {
      const s = 0.8 + a * 0.6;
      if (free(x, z)) put(trees[a < 0.5 ? 0 : trees.length - 1], x, 0, z, s, s, s, a * 6);
    };
    // من القريب للبعيد، علشان الحد الأقصى يقع على البعيد (LOD)
    const cells: number[][] = [];
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) cells.push([bx + i, bz + j, i * i + j * j]);
    cells.sort((a, b) => a[2] - b[2]);
    for (const [i, j, d] of cells) {
      const x0 = i * 240 - 120, z0 = j * 240 - 120;
      const village = hash(i, j) > 0.86 && free(x0 + 120, z0 + 120) && houses.length;
      if (village) for (let k = 0; k < 8; k++) {
        const x = x0 + 50 + (k % 4) * 45 + hash(k, i) * 12, z = z0 + 80 + Math.floor(k / 4) * 70 + hash(k, j) * 12;
        if (free(x, z)) put(houses[k % houses.length], x, 0, z, 1, 1, 1, Math.floor(hash(i + k, j) * 4) * Math.PI / 2);
      }
      const n = d > 6 ? 3 : village ? 6 : 10;
      for (let k = 0; k < n; k++) tree(x0 + hash(i * 13 + k, j) * 240, z0 + hash(i, j * 17 + k) * 240, hash(i + k, j - k));
    }
    // شجر على ضفتين النهر، وكوبري كل 960 متر
    for (let z = bz * 240 - 720; z <= bz * 240 + 720; z += 40)
      for (const side of [-1, 1]) tree(riverX(z) + side * (125 + hash(z, side) * 30), z, hash(side, z));
    for (let k = -2; k <= 2; k++) {
      const z = (Math.round(B.z / 960) + k) * 960, x = riverX(z);
      put(deck, x, 7, z, 250, 1.5, 16);
      for (const side of [-7.5, 7.5]) put(deck, x, 8.5, z + side, 250, 1.5, 0.6);
      for (let q = -2; q <= 2; q++) put(pier, x + q * 45, 3.5, z, 4, 7, 10);
    }
    for (const p of all) for (const m of p.meshes) {
      m.thinInstanceCount = p.n;
      m.thinInstanceBufferUpdated("matrix");
      m.setEnabled(p.n > 0);
    }
  });
}
