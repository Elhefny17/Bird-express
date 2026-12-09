import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, Vector3 } from "@babylonjs/core";

let mats: any = null;
function getMats(scene: Scene) {
  if (mats) return mats;
  const mk = (n: string, c: string, a: number, spec: number, pw: number, emi: number) => {
    const m = new StandardMaterial(n, scene);
    const col = Color3.FromHexString(c);
    m.diffuseColor = col; m.emissiveColor = col.scale(emi);
    m.specularColor = new Color3(spec, spec, spec); m.specularPower = pw; m.alpha = a; m.backFaceCulling = false;
    return m;
  };
  mats = {
    white: mk("eggWhite", "#f1eddc", 0.82, 0.9, 90, 0.22),
    yolk: mk("eggYolk", "#f39c12", 1, 1.0, 120, 0.3),
    shell: mk("eggShell", "#ece0c8", 1, 0.15, 20, 0.2),
  };
  return mats;
}

// بيضة مكسورة بالكود: بياض بحواف متعرجة + صفار لامع + قشر متناثر
export function makeSplat(scene: Scene, x: number, y: number, z: number, size: number): TransformNode {
  const M = getMats(scene), s = size, rn = (a: number, b: number) => a + Math.random() * (b - a);
  const root = new TransformNode("splat", scene);
  root.position.set(x, y, z);
  root.rotation.y = rn(0, 6.28);
  // البياض: بقعة بقبة وحواف متعرجة
  const lobes = 3 + Math.floor(Math.random() * 3), ph = rn(0, 6.28), amp = rn(0.18, 0.3), N = 28, paths: Vector3[][] = [];
  for (const f of [0, 0.25, 0.5, 0.75, 1]) {
    const path: Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = 0.5 * s * f * (1 + amp * Math.sin(a * lobes + ph) + 0.07 * Math.sin(a * 7 + ph * 2));
      path.push(new Vector3(Math.cos(a) * r, 0.07 * s * (1 - f * f) + 0.004, Math.sin(a) * r));
    }
    paths.push(path);
  }
  const wh = MeshBuilder.CreateRibbon("eggPuddle", { pathArray: paths, sideOrientation: 2 }, scene);
  wh.parent = root; wh.material = M.white; wh.isPickable = false;
  // الصفار
  const yk = MeshBuilder.CreateSphere("eggYolk", { diameter: 1, segments: 12 }, scene);
  yk.parent = root; yk.position.set(rn(-0.06, 0.06) * s, 0.07 * s, rn(-0.06, 0.06) * s); yk.scaling.set(0.26 * s, 0.16 * s, 0.26 * s);
  yk.material = M.yolk; yk.isPickable = false;
  // نقط صغيرة متناثرة
  for (let i = 0; i < 5; i++) {
    const a = rn(0, 6.28), r = rn(0.55, 0.85) * s, d = rn(0.05, 0.12) * s;
    const dp = MeshBuilder.CreateSphere("eggDrop", { diameter: 1, segments: 6 }, scene);
    dp.parent = root; dp.position.set(Math.cos(a) * r, 0.006 * s, Math.sin(a) * r); dp.scaling.set(d, 0.012 * s, d * rn(0.7, 1.2));
    dp.material = M.white; dp.isPickable = false;
  }
  // قطع القشر
  const n = 5 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + rn(0, 0.6), r = rn(0.3, 0.7) * s;
    const sh = MeshBuilder.CreateSphere("eggShell", { diameter: 1, segments: 8, slice: 0.5 }, scene);
    sh.parent = root; sh.position.set(Math.cos(a) * r, rn(0.03, 0.08) * s, Math.sin(a) * r);
    sh.scaling.set(rn(0.18, 0.32) * s, rn(0.1, 0.17) * s, rn(0.16, 0.28) * s);
    sh.rotation.set(rn(0.2, 1.3), rn(0, 6.28), rn(-0.6, 0.6));
    sh.material = M.shell; sh.isPickable = false;
  }
  // بتتفرد على الأرض بسرعة
  let t = 0;
  const ob = scene.onBeforeRenderObservable.add(() => {
    t += scene.getEngine().getDeltaTime() / 1000;
    const k = Math.min(1, t / 0.18), e = 1 - Math.pow(1 - k, 3);
    if (root.isDisposed()) { scene.onBeforeRenderObservable.remove(ob); return; }
    root.scaling.set(0.4 + 0.6 * e, 1, 0.4 + 0.6 * e);
    if (k >= 1) scene.onBeforeRenderObservable.remove(ob);
  });
  return root;
}
