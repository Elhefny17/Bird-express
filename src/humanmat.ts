import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3 } from "@babylonjs/core";

export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.min(255, Math.round(v * k));
  return "#" + ((1 << 24) | (c((n >> 16) & 255) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).slice(1);
}
const texCache = new Map<string, any>();
function tex(scene: Scene, hex: string, kind: string): any {
  const key = hex + kind;
  const old = texCache.get(key);
  if (old) return old;
  const t = new DynamicTexture("ht" + key, { width: 64, height: 64 }, scene, true);
  const g = t.getContext() as any;
  g.fillStyle = hex; g.fillRect(0, 0, 64, 64);
  const amp = kind === "skin" ? 0.06 : kind === "hair" ? 0.16 : 0.09;
  for (let i = 0; i < 300; i++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255," + amp + ")" : "rgba(0,0,0," + amp + ")";
    if (kind === "hair") g.fillRect(Math.random() * 64, 0, 1, 64 * (0.3 + Math.random() * 0.7));
    else g.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  t.update();
  texCache.set(key, t);
  return t;
}
const srcs = new Map<string, any>();
export function src(scene: Scene, shape: string, color: string, kind: string): any {
  const key = shape + color + kind;
  const old = srcs.get(key);
  if (old && !old.isDisposed()) return old;
  const mb: any = MeshBuilder;
  const m: any = shape === "s" ? MeshBuilder.CreateSphere("hs", { diameter: 1, segments: 16 }, scene)
    : shape === "c" ? (mb.CreateCapsule ? mb.CreateCapsule("hc", { radius: 0.5, height: 1.6, tessellation: 20, capSubdivisions: 6 }, scene) : MeshBuilder.CreateCylinder("hc", { diameter: 1, height: 1.6, tessellation: 20 }, scene))
    : MeshBuilder.CreateBox("hb", { size: 1 }, scene);
  const c = Color3.FromHexString(color);
  const mat = new StandardMaterial("hm" + key, scene);
  if (kind === "eye") { mat.diffuseColor = c; } else { mat.diffuseTexture = tex(scene, color, kind); mat.diffuseColor = Color3.White(); }
  if (kind === "skin") { mat.specularColor = new Color3(0.1, 0.1, 0.1); mat.specularPower = 28; mat.emissiveColor = c.scale(0.14); }
  else if (kind === "hair") { mat.specularColor = new Color3(0.28, 0.28, 0.28); mat.specularPower = 48; mat.emissiveColor = c.scale(0.08); }
  else if (kind === "eye") { mat.specularColor = new Color3(0.5, 0.5, 0.5); mat.emissiveColor = c.scale(0.5); }
  else { mat.specularColor = new Color3(0.04, 0.04, 0.04); mat.emissiveColor = c.scale(0.07); }
  m.material = mat; m.isVisible = false; m.isPickable = false;
  srcs.set(key, m);
  return m;
}
