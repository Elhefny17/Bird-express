import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, DynamicTexture } from "@babylonjs/core";
import { registerVenue } from "./venues";

let A: any = null;
function assets(scene: Scene) {
  if (A) return A;
  let sd = 2468;
  const rn = () => { sd = (Math.imul(sd, 1664525) + 1013904223) | 0; return (sd >>> 0) / 4294967296; };
  const K = 16, PW = 63, PH = 41;
  const pt = new DynamicTexture("pitchTex", { width: PW * K, height: PH * K }, scene, true);
  const g = pt.getContext() as any;
  for (let n = 0; n < 12; n++) { g.fillStyle = n & 1 ? "#3d8a38" : "#4a9a42"; g.fillRect((n * PW * K) / 12, 0, (PW * K) / 12 + 1, PH * K); }
  g.strokeStyle = "#f4f4f0"; g.fillStyle = "#f4f4f0"; g.lineWidth = 4;
  const R = (x: number, y: number, w: number, h: number) => g.strokeRect(x * K, y * K, w * K, h * K);
  const C = (x: number, y: number, r: number, a0 = 0, a1 = 6.283) => { g.beginPath(); g.arc(x * K, y * K, r * K, a0, a1); g.stroke(); };
  const D = (x: number, y: number) => { g.beginPath(); g.arc(x * K, y * K, 0.3 * K, 0, 6.283); g.fill(); };
  R(0.2, 0.2, PW - 0.4, PH - 0.4);
  g.beginPath(); g.moveTo((PW / 2) * K, 0); g.lineTo((PW / 2) * K, PH * K); g.stroke();
  C(PW / 2, PH / 2, 5.5); D(PW / 2, PH / 2);
  R(0.2, PH / 2 - 12.1, 9.9, 24.2); R(0.2, PH / 2 - 5.5, 3.3, 11);
  R(PW - 10.1, PH / 2 - 12.1, 9.9, 24.2); R(PW - 3.5, PH / 2 - 5.5, 3.3, 11);
  D(6.6, PH / 2); D(PW - 6.6, PH / 2);
  C(6.6, PH / 2, 5.5, -0.93, 0.93); C(PW - 6.6, PH / 2, 5.5, Math.PI - 0.93, Math.PI + 0.93);
  pt.update();
  const mat = (c: string) => { const m = new StandardMaterial("st" + c, scene); m.diffuseColor = Color3.FromHexString(c); m.specularColor = Color3.Black(); return m; };
  const pm = new StandardMaterial("pitchMat", scene);
  pm.diffuseTexture = pt; pm.specularColor = Color3.Black(); pm.zOffset = -5;
  const am = mat("#3a7d34"); am.zOffset = -4;
  const stx = new DynamicTexture("seatTex", { width: 256, height: 64 }, scene, true);
  const sg = stx.getContext() as any;
  sg.fillStyle = "#2c3038"; sg.fillRect(0, 0, 256, 64);
  const pal = ["#c0392b", "#c0392b", "#2c6fbb", "#e8c53a", "#ecf0f1"];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 16; c++) { sg.fillStyle = pal[Math.floor(rn() * pal.length)]; sg.fillRect(c * 16 + 2, r * 16 + 3, 12, 10); }
  stx.update(); stx.uScale = 14;
  const sm = new StandardMaterial("seatM", scene);
  sm.diffuseTexture = stx; sm.specularColor = Color3.Black();
  const lm = mat("#fff2c0"); lm.emissiveColor = new Color3(1, 0.95, 0.75); lm.disableLighting = true;
  const box = (name: string, m: any) => { const b = MeshBuilder.CreateBox(name, { size: 1 }, scene); b.material = m; b.isVisible = false; return b; };
  A = { pm, am, seat: box("sSeat", sm), conc: box("sConc", mat("#a3a39e")), roof: box("sRoof", mat("#d6dadf")),
        metal: box("sMetal", mat("#6d727a")), white: box("sWhite", mat("#f3f3f3")), light: box("sLight", lm) };
  return A;
}

export function buildStadium(scene: Scene, node: TransformNode, cx: number, cz: number, bl: any[]) {
  const a = assets(scene);
  registerVenue({ kind: "stadium", node, cx, cz });
  const put = (src: any, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m = src.createInstance("sp");
    m.position.set(cx + x, y + h / 2, cz + z); m.scaling.set(w, h, d); m.parent = node; m.isPickable = false;
  };
  const solid = (x0: number, x1: number, z0: number, z1: number, top: number) =>
    bl.push({ x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z1, top, kind: "stand" });
  const ap = MeshBuilder.CreateGround("apron", { width: 71, height: 49 }, scene);
  ap.position.set(cx, 0.08, cz); ap.material = a.am; ap.parent = node; ap.isPickable = false;
  const pi = MeshBuilder.CreateGround("pitch", { width: 63, height: 41 }, scene);
  pi.position.set(cx, 0.1, cz); pi.material = a.pm; pi.parent = node; pi.isPickable = false;
  for (const sg of [-1, 1]) {
    for (let t = 0; t < 6; t++) put(a.seat, 0, 0, sg * (26.5 + 2 * t), 66, t + 1, 2);
    put(a.conc, 0, 0, sg * 37.2, 66, 7.5, 0.8);
    put(a.roof, 0, 11.5, sg * 31, 70, 0.6, 15);
    for (const x of [-30, -15, 0, 15, 30]) put(a.metal, x, 0, sg * 37.6, 0.8, 11.5, 0.8);
    for (const x of [-30, 0, 30]) put(a.metal, x, 0, sg * 24.3, 0.5, 11.5, 0.5);
    solid(-33, 33, sg > 0 ? 25.5 : -38, sg > 0 ? 38 : -25.5, 12.1);
    for (let t = 0; t < 5; t++) put(a.seat, sg * (36.9 + 1.8 * t), 0, 0, 1.8, t + 1, 44);
    put(a.conc, sg * 45.6, 0, 0, 0.8, 6.2, 44);
    solid(sg > 0 ? 35.9 : -46, sg > 0 ? 46 : -35.9, -22, 22, 6.2);
    put(a.white, sg * 31.5, 0, -3, 0.15, 2.4, 0.15); put(a.white, sg * 31.5, 0, 3, 0.15, 2.4, 0.15);
    put(a.white, sg * 31.5, 2.3, 0, 0.15, 0.15, 6.15);
    for (const sz of [-1, 1]) {
      put(a.metal, sg * 42, 0, sz * 41, 0.9, 32, 0.9);
      put(a.light, sg * 42, 31, sz * 41, 6, 3, 1.2);
      solid(sg * 42 - 0.6, sg * 42 + 0.6, sz * 41 - 0.6, sz * 41 + 0.6, 33);
    }
  }
}
