import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3 } from "@babylonjs/core";

let mats: any = null;
function getMats(scene: Scene) {
  if (mats) return mats;
  const mk = (n: string, c: string, a: number, spec: number, emi: number) => {
    const m = new StandardMaterial(n, scene);
    const col = Color3.FromHexString(c);
    m.diffuseColor = col; m.emissiveColor = col.scale(emi);
    m.specularColor = new Color3(spec, spec, spec); m.specularPower = 60; m.alpha = a; m.backFaceCulling = false;
    return m;
  };
  mats = { white: mk("eggWhite", "#f4f1e6", 0.88, 0.5, 0.25), yolk: mk("eggYolk", "#f2a516", 1, 0.8, 0.35), shell: mk("eggShell", "#efe3cc", 1, 0.1, 0.2) };
  return mats;
}

// بيضة مكسورة بالكود: بياض + صفار + قشر
export function makeSplat(scene: Scene, x: number, y: number, z: number, size: number): TransformNode {
  const M = getMats(scene), s = size;
  const root = new TransformNode("splat", scene);
  root.position.set(x, y, z);
  root.rotation.y = Math.random() * 6.28;
  const blob = (dx: number, dz: number, w: number, d: number) => {
    const b = MeshBuilder.CreateSphere("sw", { diameter: 1, segments: 8 }, scene);
    b.parent = root; b.position.set(dx * s, 0.01 * s, dz * s); b.scaling.set(w * s, 0.04 * s, d * s);
    b.material = M.white; b.isPickable = false;
  };
  blob(0, 0, 1.0, 0.85); blob(0.32, 0.2, 0.55, 0.45); blob(-0.3, -0.18, 0.5, 0.6); blob(0.1, -0.4, 0.4, 0.3); blob(-0.45, 0.25, 0.3, 0.25);
  const yk = MeshBuilder.CreateSphere("sy", { diameter: 1, segments: 10 }, scene);
  yk.parent = root; yk.position.set(0.02 * s, 0.05 * s, 0); yk.scaling.set(0.34 * s, 0.2 * s, 0.34 * s);
  yk.material = M.yolk; yk.isPickable = false;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + Math.random() * 0.5, r = (0.5 + Math.random() * 0.35) * s;
    const sh = MeshBuilder.CreateSphere("ss", { diameter: 1, segments: 6, slice: 0.5 }, scene);
    sh.parent = root; sh.position.set(Math.cos(a) * r, 0.05 * s, Math.sin(a) * r);
    sh.scaling.set((0.16 + Math.random() * 0.12) * s, (0.1 + Math.random() * 0.06) * s, (0.14 + Math.random() * 0.1) * s);
    sh.rotation.set(Math.random() * 2.2, Math.random() * 6.28, Math.random() * 1.2);
    sh.material = M.shell; sh.isPickable = false;
  }
  return root;
}
