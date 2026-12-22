import { Scene, Mesh, MeshBuilder, StandardMaterial, DynamicTexture, Color3, VertexData } from "@babylonjs/core";

const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number) => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f); return hash(i) * (1 - t) + hash(i + 1) * t; };
const mix = (a: number[], b: number[], t: number) => a.map((v, k) => v + (b[k] - v) * Math.max(0, Math.min(1, t)));

export function setupMountainSky(scene: Scene) {
  // حلقة جبال على الأفق، بتتحسب مرة واحدة وتتحرك مع الطائر
  const A = 200, RINGS = 18, pos: number[] = [], col: number[] = [], idx: number[] = [], nor: number[] = [];
  for (let r = 0; r <= RINGS; r++) for (let a = 0; a <= A; a++) {
    const t = r / RINGS, ang = (a % A) / A * Math.PI * 2, rad = 2700 + t * 1700;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const peak = (at: number, w: number, h: number) => h * Math.exp(-(((Math.atan2(Math.sin(ang - at), Math.cos(ang - at))) / w) ** 2));
    const ridge = 90 + noise(ang * 9) * 110 + peak(2.2, 0.22, 430) + peak(1.85, 0.14, 300) + peak(0.5, 0.2, 180);
    const rough = 0.7 + noise(ang * 31 + r * 0.7) * 0.4 + noise(ang * 67 - r * 1.3) * 0.2;
    const h = Math.pow(Math.sin(Math.PI * t), 1.4) * ridge * rough;
    pos.push(x, h - 12, z);
    let c = mix([0.24, 0.42, 0.22], [0.36, 0.4, 0.44], (h - 130) / 120);
    c = mix(c, [0.95, 0.97, 1], (h - 320 - noise(ang * 80) * 60) / 40);
    c = mix(c, [0.52, 0.7, 0.86], 0.3 + t * 0.35);
    col.push(c[0], c[1], c[2], 1);
  }
  for (let r = 0; r < RINGS; r++) for (let a = 0; a < A; a++) {
    const p = r * (A + 1) + a, q = p + A + 1;
    idx.push(p, q, p + 1, p + 1, q, q + 1);
  }
  VertexData.ComputeNormals(pos, idx, nor);
  const ring = new Mesh("mountainRing", scene), vd = new VertexData();
  vd.positions = pos; vd.indices = idx; vd.normals = nor; vd.colors = col; vd.applyToMesh(ring);
  const m = new StandardMaterial("mountainM", scene);
  m.specularColor = Color3.Black(); m.emissiveColor = new Color3(0.18, 0.22, 0.28);
  m.backFaceCulling = false; m.fogEnabled = false;
  ring.material = m; ring.isPickable = false; ring.alwaysSelectAsActiveMesh = true;

  // سحاب: صورة واحدة ناعمة متكررة
  const tx = new DynamicTexture("cloudT", { width: 256, height: 128 }, scene, true);
  const g = tx.getContext() as any;
  for (let k = 0; k < 26; k++) {
    const x = 50 + hash(k) * 156, y = 58 + hash(k + 40) * 32, rad = 18 + hash(k + 80) * 24;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, "rgba(255,255,255,0.8)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  tx.update(); tx.hasAlpha = true;
  const cm = new StandardMaterial("cloudM", scene);
  cm.diffuseTexture = tx; cm.useAlphaFromDiffuseTexture = true; cm.emissiveColor = new Color3(0.85, 0.87, 0.9);
  cm.disableLighting = true; cm.fogEnabled = false; cm.disableDepthWrite = true;
  const base = MeshBuilder.CreatePlane("cloud", { width: 520, height: 240 }, scene);
  base.material = cm; base.isPickable = false;
  const clouds = Array.from({ length: 18 }, (_, k) => {
    const c = k ? base.createInstance("cloud" + k) : base;
    c.billboardMode = Mesh.BILLBOARDMODE_Y; c.isPickable = false;
    const ang = hash(k + 3) * Math.PI * 2, rad = 1800 + hash(k + 9) * 2000, s = 0.6 + hash(k + 5);
    c.scaling.set(s, s, s);
    return { c, x: Math.cos(ang) * rad, z: Math.sin(ang) * rad, y: 620 + hash(k + 7) * 420 };
  });
  scene.onBeforeRenderObservable.add(() => {
    const B = (window as any).__bird;
    if (!B) return;
    ring.position.x = B.x; ring.position.z = B.z;
    for (const s of clouds) s.c.position.set(B.x + s.x, s.y, B.z + s.z);
  });
}
