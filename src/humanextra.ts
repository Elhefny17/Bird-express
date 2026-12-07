import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3 } from "@babylonjs/core";

let shadowSrc: any = null;
export function shadow(scene: Scene): any {
  if (shadowSrc && !shadowSrc.isDisposed()) return shadowSrc;
  const m = MeshBuilder.CreateDisc("hsh", { radius: 0.5, tessellation: 24 }, scene);
  const t = new DynamicTexture("hshT", { width: 64, height: 64 }, scene, true);
  const g = t.getContext() as any;
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, "rgba(0,0,0,0.45)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  t.hasAlpha = true; t.update();
  const mat = new StandardMaterial("hshM", scene);
  mat.diffuseTexture = t; mat.useAlphaFromDiffuseTexture = true; mat.specularColor = Color3.Black(); mat.zOffset = -3; mat.backFaceCulling = false;
  m.material = mat; m.isVisible = false; m.isPickable = false;
  shadowSrc = m;
  return m;
}
const numSrcs = new Map<string, any>();
export function numSrc(scene: Scene, num: number, color: string): any {
  const key = num + color;
  const old = numSrcs.get(key);
  if (old) return old;
  const m = MeshBuilder.CreatePlane("hn", { size: 1 }, scene);
  const t = new DynamicTexture("hnT" + key, { width: 128, height: 128 }, scene, true);
  const g = t.getContext() as any;
  g.clearRect(0, 0, 128, 128); g.font = "bold 96px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.6)"; g.strokeText(String(num), 64, 68);
  g.fillStyle = color; g.fillText(String(num), 64, 68);
  t.hasAlpha = true; t.update();
  const mat = new StandardMaterial("hnM" + key, scene);
  mat.diffuseTexture = t; mat.useAlphaFromDiffuseTexture = true; mat.emissiveColor = new Color3(0.5, 0.5, 0.5); mat.specularColor = Color3.Black(); mat.backFaceCulling = false;
  m.material = mat; m.isVisible = false; m.isPickable = false;
  numSrcs.set(key, m);
  return m;
}
