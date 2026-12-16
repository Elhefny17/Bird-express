import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, Vector3, Mesh } from "@babylonjs/core";

const rn = (a: number, b: number) => a + Math.random() * (b - a);
let T: any = null;
const live: Array<{ root: any; t: number }> = [];

function build(scene: Scene) {
  const mk = (n: string, c: string, a: number, spec: number, pw: number, emi: number) => {
    const m = new StandardMaterial(n, scene);
    const col = Color3.FromHexString(c);
    m.diffuseColor = col; m.emissiveColor = col.scale(emi);
    m.specularColor = new Color3(spec, spec, spec); m.specularPower = pw; m.alpha = a; m.backFaceCulling = false;
    return m;
  };
  const white = mk("eggWhite", "#f1eddc", 0.82, 0.9, 90, 0.22), yolkM = mk("eggYolk", "#f39c12", 1, 1.0, 120, 0.3), shellM = mk("eggShell", "#ece0c8", 1, 0.15, 20, 0.2);
  const hide = (m: any, mt: any) => { m.material = mt; m.isVisible = false; m.isPickable = false; return m; };
  const puddles: any[] = [];
  for (let v = 0; v < 4; v++) {
    const lobes = 3 + (v % 3), ph = v * 1.7, amp = 0.2 + 0.03 * v, N = 28, paths: Vector3[][] = [];
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      const path: Vector3[] = [];
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2, r = 0.5 * f * (1 + amp * Math.sin(a * lobes + ph) + 0.07 * Math.sin(a * 7 + ph * 2));
        path.push(new Vector3(Math.cos(a) * r, 0.07 * (1 - f * f) + 0.004, Math.sin(a) * r));
      }
      paths.push(path);
    }
    puddles.push(hide(MeshBuilder.CreateRibbon("eggPuddleT" + v, { pathArray: paths, sideOrientation: 2 }, scene), white));
  }
  const yolk = hide(MeshBuilder.CreateSphere("eggYolkT", { diameter: 1, segments: 12 }, scene), yolkM);
  const merged = (n: number, slice: boolean, mt: any) => {
    const parts: any[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rn(0, 0.6), r = rn(0.3, 0.8);
      const p = MeshBuilder.CreateSphere("ep", { diameter: 1, segments: 7, slice: slice ? 0.5 : 1 }, scene);
      p.position.set(Math.cos(a) * r, slice ? rn(0.03, 0.08) : 0.006, Math.sin(a) * r);
      if (slice) { p.scaling.set(rn(0.18, 0.32), rn(0.1, 0.17), rn(0.16, 0.28)); p.rotation.set(rn(0.2, 1.3), rn(0, 6.28), rn(-0.6, 0.6)); }
      else { const d = rn(0.05, 0.12); p.scaling.set(d, 0.012, d * rn(0.7, 1.2)); }
      p.bakeCurrentTransformIntoVertices();
      parts.push(p);
    }
    const m: any = Mesh.MergeMeshes(parts, true, true);
    return hide(m, mt);
  };
  const shells = [merged(6, true, shellM), merged(7, true, shellM)];
  const drops = merged(5, false, white);
  scene.onBeforeRenderObservable.add(() => {
    const dt = scene.getEngine().getDeltaTime() / 1000;
    for (let i = live.length - 1; i >= 0; i--) {
      const o = live[i];
      o.t += dt;
      if (o.root.isDisposed()) { live.splice(i, 1); continue; }
      const k = Math.min(1, o.t / 0.18), e = 1 - Math.pow(1 - k, 3);
      o.root.scaling.set(0.4 + 0.6 * e, 1, 0.4 + 0.6 * e);
      if (k >= 1) live.splice(i, 1);
    }
  });
  return { puddles, yolk, shells, drops };
}

// بيضة مكسورة: نسخ جاهزة (من غير ما تبني مجسمات وقت الصدمة)
export function makeSplat(scene: Scene, x: number, y: number, z: number, size: number): TransformNode {
  if (!T) T = build(scene);
  const root = new TransformNode("splat", scene), s = size;
  root.position.set(x, y, z); root.rotation.y = rn(0, 6.28);
  const add = (src: any, sx: number, sy: number, sz: number, px = 0, py = 0, pz = 0) => {
    const i = src.createInstance("sp"); i.parent = root; i.position.set(px, py, pz); i.scaling.set(sx, sy, sz); i.isPickable = false;
  };
  add(T.puddles[Math.floor(Math.random() * 4)], s, s, s);
  add(T.yolk, 0.26 * s, 0.16 * s, 0.26 * s, rn(-0.06, 0.06) * s, 0.07 * s, rn(-0.06, 0.06) * s);
  add(T.shells[Math.floor(Math.random() * 2)], s, s, s);
  add(T.drops, s, s, s);
  live.push({ root, t: 0 });
  return root;
}
