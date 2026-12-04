import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, DynamicTexture, Vector3, Curve3 } from "@babylonjs/core";
import { registerVenue } from "./venues";

const cache = new Map<string, StandardMaterial>();

function mat(scene: Scene, c: string): StandardMaterial {
  let m = cache.get(c);
  if (m) return m;
  m = new StandardMaterial("pm" + c, scene);
  m.diffuseColor = Color3.FromHexString(c);
  m.specularColor = Color3.Black();
  cache.set(c, m);
  return m;
}
function stripes(scene: Scene): StandardMaterial {
  let m = cache.get("stripes");
  if (m) return m;
  const t = new DynamicTexture("pstripe", { width: 256, height: 64 }, scene, true);
  const g = t.getContext() as any;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#f8f9fa" : "#ef476f"; g.fillRect(i * 32, 0, 32, 64); }
  t.update();
  m = new StandardMaterial("pstripem", scene);
  m.diffuseTexture = t; m.specularColor = Color3.Black(); m.backFaceCulling = false;
  cache.set("stripes", m);
  return m;
}
function deckMat(scene: Scene): StandardMaterial {
  let m = cache.get("deck");
  if (m) return m;
  const t = new DynamicTexture("pdeck", { width: 256, height: 256 }, scene, true);
  const g = t.getContext() as any;
  g.fillStyle = "#f2e8d5"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#d9cdb6"; g.lineWidth = 3;
  for (let i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  t.update(); t.uScale = 12; t.vScale = 12;
  m = new StandardMaterial("pdeckm", scene);
  m.diffuseTexture = t; m.specularColor = Color3.Black(); m.zOffset = -5;
  cache.set("deck", m);
  return m;
}
function waterMat(scene: Scene): StandardMaterial {
  let m = cache.get("water");
  if (m) return m;
  let sd = 4321;
  const rn = () => { sd = (Math.imul(sd, 1664525) + 1013904223) | 0; return (sd >>> 0) / 4294967296; };
  const t = new DynamicTexture("pwater", { width: 256, height: 256 }, scene, true);
  const g = t.getContext() as any;
  const gr = g.createLinearGradient(0, 0, 256, 256);
  gr.addColorStop(0, "#19a8d8"); gr.addColorStop(1, "#46d1ee");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let n = 0; n < 150; n++) {
    const x = rn() * 256, y = rn() * 256, r = 6 + rn() * 20;
    g.strokeStyle = rn() < 0.6 ? "rgba(255,255,255,0.3)" : "rgba(0,70,110,0.25)";
    g.lineWidth = 1 + rn() * 1.5;
    for (const ox of [0, -256, 256]) for (const oy of [0, -256, 256]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0.2, 2.2 + rn()); g.stroke(); }
  }
  t.update(); t.uScale = 5; t.vScale = 5;
  m = new StandardMaterial("pwaterm", scene);
  m.diffuseTexture = t; m.specularColor = new Color3(1, 1, 1); m.specularPower = 90; m.alpha = 0.92; m.zOffset = -6;
  scene.onBeforeRenderObservable.add(() => {
    const d = scene.getEngine().getDeltaTime() / 1000;
    t.uOffset += d * 0.02; t.vOffset += d * 0.013;
  });
  cache.set("water", m);
  return m;
}

export function buildPool(scene: Scene, node: TransformNode, cx: number, cz: number, bl: any[]) {
  const M = (c: string) => mat(scene, c);
  const put = (m: any, x: number, y: number, z: number) => { m.parent = node; m.position.set(cx + x, y, cz + z); m.isPickable = false; return m; };
  const box = (c: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = MeshBuilder.CreateBox("pb", { width: w, height: h, depth: d }, scene); m.material = M(c); return put(m, x, y, z);
  };
  const solid = (x0: number, x1: number, z0: number, z1: number, top: number) =>
    bl.push({ x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z1, top, kind: "stand" });

  const deck = MeshBuilder.CreateGround("pdeckg", { width: 90, height: 90 }, scene);
  deck.material = deckMat(scene); put(deck, 0, 0.08, 0);

  // الحمام الكبير
  const PX = -6, PZ = 8, PW = 40, PD = 22;
  box("#f8f9fa", PX, 0.4, PZ - PD / 2 - 0.6, PW + 2.4, 0.7, 1.2); box("#f8f9fa", PX, 0.4, PZ + PD / 2 + 0.6, PW + 2.4, 0.7, 1.2);
  box("#f8f9fa", PX - PW / 2 - 0.6, 0.4, PZ, 1.2, 0.7, PD); box("#f8f9fa", PX + PW / 2 + 0.6, 0.4, PZ, 1.2, 0.7, PD);
  const w1 = MeshBuilder.CreateGround("pw1", { width: PW, height: PD }, scene);
  w1.material = waterMat(scene); put(w1, PX, 0.3, PZ);

  // الحمام الدايري
  const kx = 26, kz = -22;
  const ring = MeshBuilder.CreateTorus("pring", { diameter: 15, thickness: 1.2, tessellation: 40 }, scene);
  ring.material = M("#f8f9fa"); put(ring, kx, 0.45, kz);
  const w2 = MeshBuilder.CreateDisc("pw2", { radius: 7, tessellation: 40 }, scene);
  w2.rotation.x = Math.PI / 2; w2.material = waterMat(scene); put(w2, kx, 0.3, kz);

  // برج الغطس
  const dx = PX - PW / 2 + 3, dz = PZ + PD / 2 + 4;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box("#adb5bd", dx + sx * 1.2, 2.5, dz + sz * 1.2, 0.35, 5, 0.35);
  box("#e63946", dx, 5.1, dz, 3.4, 0.3, 3.4);
  box("#ffd166", dx, 5.5, dz - 4.2, 1.2, 0.25, 6);
  box("#adb5bd", dx + 2.1, 2.6, dz, 0.3, 5.2, 0.9);
  solid(dx - 2, dx + 2.6, dz - 2, dz + 2, 5.6);

  // الزحليقة
  const tx = 22, tz = 8;
  box("#3a86ff", tx, 4.5, tz, 3.2, 9, 3.2);
  box("#e63946", tx, 9.3, tz, 4.4, 0.5, 4.4);
  solid(tx - 2.2, tx + 2.2, tz - 2.2, tz + 2.2, 9.6);
  const pts = Curve3.CreateCatmullRomSpline([
    new Vector3(cx + tx - 1.5, 9.1, cz + tz), new Vector3(cx + tx + 3, 7.6, cz + tz + 4), new Vector3(cx + tx + 5, 5.6, cz + tz),
    new Vector3(cx + tx + 2, 3.6, cz + tz - 4), new Vector3(cx + tx - 4, 2.2, cz + tz - 1), new Vector3(cx + tx - 9, 1.1, cz + tz),
  ], 12, false).getPoints();
  const tube = MeshBuilder.CreateTube("pslide", { path: pts, radius: 0.9, tessellation: 10 }, scene);
  tube.material = M("#ff6b6b"); tube.parent = node; tube.isPickable = false;

  // كراسي استلقاء
  const cols = ["#118ab2", "#ffd166", "#06d6a0", "#ef476f"];
  for (let i = 0; i < 12; i++) {
    const x = PX - 18 + (i % 6) * 7, z = i < 6 ? PZ - PD / 2 - 5 : PZ + PD / 2 + 5;
    box("#f8f9fa", x, 0.5, z, 0.9, 0.35, 2.4);
    box(cols[i % 4], x, 0.72, z, 0.8, 0.15, 2.2);
  }
  // شمسيات
  for (let i = 0; i < 6; i++) {
    const x = PX - 18 + i * 7, z = PZ - PD / 2 - 5.8;
    const pole = MeshBuilder.CreateCylinder("ppole", { diameter: 0.2, height: 4.6, tessellation: 8 }, scene); pole.material = M("#adb5bd"); put(pole, x, 2.3, z);
    const top = MeshBuilder.CreateCylinder("ptop", { diameterTop: 0.2, diameterBottom: 7, height: 1, tessellation: 20 }, scene); top.material = stripes(scene); put(top, x, 4.9, z);
  }
  // غرف التغيير
  box("#a8dadc", 0, 3.5, -36, 24, 7, 9);
  box("#1d3557", 0, 7.3, -36, 26, 0.7, 11);
  box("#457b9d", -6, 2, -31.4, 3, 4, 0.3); box("#457b9d", 6, 2, -31.4, 3, 4, 0.3);
  solid(-12, 12, -40.5, -31.5, 7.7);
  registerVenue({ kind: "pool", node, cx, cz });
}
