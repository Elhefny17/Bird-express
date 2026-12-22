import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3, Texture, Material } from "@babylonjs/core";
import { CELL, riverX, isCountry } from "./layout";

const SIZE = 720, R = 3;
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const FIELDS = [[205, 176, 72], [96, 148, 52], [122, 170, 60], [72, 122, 46], [150, 112, 70], [224, 196, 92]];

// لون أي نقطة في الريف: نهر وضفاف وغابات وحقول
function paint(x: number, z: number): number[] {
  const d = Math.abs(x - riverX(z));
  if (d < 90) return [38, 108 + Math.sin(z / 23 + x / 11) * 6, 168];
  if (d < 108) return [190, 172, 130];
  if (d < 140) return [58, 106, 44];
  if (hash(Math.floor(x / 260), Math.floor(z / 260)) > 0.82) {
    const t = hash(Math.floor(x / 9), Math.floor(z / 9)) * 40;
    return [34 + t * 0.5, 82 + t, 36];
  }
  const col = Math.floor((x + Math.sin(z / 300) * 60) / 170);
  const zz = z + hash(col, 7) * 100, row = Math.floor(zz / 120);
  const fx = ((x + Math.sin(z / 300) * 60) % 170 + 170) % 170, fz = (zz % 120 + 120) % 120;
  if (col % 4 === 0 && fx < 9) return [198, 178, 138];
  if (fx < 4 || fz < 4) return [62, 104, 42];
  const c = FIELDS[Math.floor(hash(col, row) * FIELDS.length)], k = Math.floor(fx / 7) % 2 ? 1.06 : 0.95;
  return [c[0] * k, c[1] * k, c[2] * k];
}

export function setupCountry(scene: Scene) {
  // قطاعات ثابتة العدد بيعاد استخدامها
  const slots = Array.from({ length: (2 * R + 1) ** 2 }, (_, n) => {
    const mesh = MeshBuilder.CreateGround("country" + n, { width: SIZE, height: SIZE }, scene);
    const tx = new DynamicTexture("countryT" + n, { width: 256, height: 256 }, scene, true);
    tx.wrapU = tx.wrapV = Texture.CLAMP_ADDRESSMODE; tx.hasAlpha = true;
    const m = new StandardMaterial("countryM" + n, scene);
    m.diffuseTexture = tx; m.specularColor = Color3.Black(); m.emissiveColor = new Color3(0.22, 0.22, 0.22);
    m.transparencyMode = Material.MATERIAL_ALPHATEST;
    mesh.material = m; mesh.isPickable = false; mesh.position.y = 0.02; mesh.setEnabled(false);
    return { mesh, tx, key: "" };
  });
  const draw = (slot: typeof slots[number], cx: number, cz: number) => {
    const ctx = slot.tx.getContext() as any, img = ctx.createImageData(256, 256), s = SIZE / 256;
    let used = false;
    for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) {
      const x = cx * SIZE + (px + 0.5) * s, z = (cz + 1) * SIZE - (py + 0.5) * s;
      if (!isCountry(Math.round(x / CELL), Math.round(z / CELL))) continue;
      const c = paint(x, z), o = (py * 256 + px) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      used = true;
    }
    ctx.putImageData(img, 0, 0); slot.tx.update();
    slot.mesh.position.x = (cx + 0.5) * SIZE; slot.mesh.position.z = (cz + 0.5) * SIZE;
    slot.mesh.setEnabled(used);
  };
  let px = 0, pz = 0, vx = 0, vz = 0;
  scene.onBeforeRenderObservable.add(() => {
    const B = (window as any).__bird;
    if (!B) return;
    const h = Math.max(0, B.y);
    scene.fogEnd = Math.hypot(2400, h * 1.5); scene.fogStart = scene.fogEnd * 0.55;
    // تحميل مسبق: مركز التحميل قدّام الطائر
    vx = vx * 0.95 + (B.x - px) * 0.05; vz = vz * 0.95 + (B.z - pz) * 0.05; px = B.x; pz = B.z;
    const lead = (v: number) => Math.max(-SIZE, Math.min(SIZE, v * 240));
    const ax = Math.floor((B.x + lead(vx)) / SIZE), az = Math.floor((B.z + lead(vz)) / SIZE);
    const want: number[][] = [];
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) want.push([ax + i, az + j, i * i + j * j]);
    want.sort((a, b) => a[2] - b[2]);
    const next = want.find(([x, z]) => !slots.some((s) => s.key === x + "," + z));
    if (!next) return;
    const free = slots.find((s) => !want.some(([x, z]) => s.key === x + "," + z))!;
    free.key = next[0] + "," + next[1];
    draw(free, next[0], next[1]); // قطاع واحد في الفريم
  });
}
