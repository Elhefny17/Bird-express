// الطبيعة حوالين المدينة + التلاشي التدريجي
import { Scene, Mesh, MeshBuilder, StandardMaterial, Color3, VertexData, VertexBuffer, Material, MaterialPluginBase } from "@babylonjs/core";
import { h2, vnoise } from "./layout";

// Dithered Fade: المجسمات البعيدة بتظهر نقطة نقطة مش فجأة
class Dither extends MaterialPluginBase {
  constructor(m: Material) { super(m, "Dither", 200, { DITHERFADE: false }); this._enable(true); }
  getClassName() { return "DitherPlugin"; }
  prepareDefines(d: any) { d.DITHERFADE = true; }
  getCustomCode(type: string): any {
    return type !== "fragment" ? null : { CUSTOM_FRAGMENT_MAIN_BEGIN: `
      float ditherN = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (ditherN < smoothstep(940.0, 1150.0, distance(vPositionW.xz, vEyePosition.xz))) discard;` };
  }
}
const faded = new Map<Material, Material>();
export function fade(mesh: Mesh) {
  const m = mesh.material;
  if (!m || (m.metadata && m.metadata.faded)) return;
  let f = faded.get(m);
  if (!f) {
    if (m instanceof StandardMaterial) {   // نسخة يدوي عشان الخامات المرسومة ما تضيعش
      const c = new StandardMaterial(m.name + "_fade", m.getScene());
      c.diffuseTexture = m.diffuseTexture; c.diffuseColor = m.diffuseColor; c.specularColor = m.specularColor;
      c.emissiveColor = m.emissiveColor; c.zOffset = m.zOffset; c.backFaceCulling = m.backFaceCulling;
      c.detailMap.texture = m.detailMap.texture; c.detailMap.isEnabled = m.detailMap.isEnabled;
      f = c;
    } else f = m.clone(m.name + "_fade") as Material;
    f.metadata = { faded: true }; new Dither(f); faded.set(m, f);
  }
  mesh.material = f;
}

const SEG = 128, RINGS = 34, IN = 850, OUT = 3700, STEP = 240;
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// شكل الأرض في أي نقطة: ارتفاع + لون
function land(x: number, z: number, r: number) {
  const river = Math.abs(vnoise(x / 900, z / 900, 501) - 0.5) < 0.022;
  const lake = vnoise(x / 520, z / 520, 502) < 0.2;
  const forest = vnoise(x / 380, z / 380, 503) > 0.62;
  const hill = Math.max(0, vnoise(x / 420, z / 420, 504) - 0.45) * 160;
  const mount = Math.pow(Math.max(0, vnoise(x / 1100, z / 1100, 505) - 0.52) / 0.48, 1.4) * 620;
  let y = (hill + mount * smooth(1500, 2300, r)) * smooth(1200, 1700, r);
  let c: number[];
  if ((river || lake) && y < 90) { y = 0; c = [0.22, 0.5, 0.75]; }
  else if (y > 250) c = [0.93, 0.95, 0.97];
  else if (y > 150) c = [0.47, 0.45, 0.42];
  else if (forest) c = [0.16, 0.36, 0.18];
  else if (y < 8) {   // حقول زراعية
    const k = h2(Math.floor(x / 160), Math.floor(z / 160), 506);
    c = k < 0.25 ? [0.83, 0.72, 0.32] : k < 0.5 ? [0.52, 0.68, 0.26] : [0.36, 0.58, 0.27];
  } else c = [0.33, 0.55, 0.26];
  return { y: y - 1.5, c, river: river || lake, forest };
}

export function setupNature(scene: Scene) {
  const pos = new Float32Array((SEG + 1) * (RINGS + 1) * 3), nor = new Float32Array(pos.length);
  const col = new Float32Array((SEG + 1) * (RINGS + 1) * 4), idx: number[] = [];
  for (let r = 0; r < RINGS; r++) for (let a = 0; a < SEG; a++) {
    const p = r * (SEG + 1) + a, q = p + SEG + 1;
    idx.push(p, p + 1, q, p + 1, q + 1, q);
  }
  const ground = new Mesh("natureGround", scene);
  const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.colors = col; vd.normals = nor;
  vd.applyToMesh(ground, true);
  const mat = new StandardMaterial("natureM", scene);
  mat.specularColor = Color3.Black(); mat.backFaceCulling = false; mat.emissiveColor = new Color3(0.08, 0.08, 0.08);
  ground.material = mat; ground.isPickable = false; ground.alwaysSelectAsActiveMesh = true;

  const make = (m: Mesh, color: string) => {
    const sm = new StandardMaterial(m.name + "M", scene);
    sm.diffuseColor = Color3.FromHexString(color); sm.specularColor = Color3.Black();
    m.material = sm; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
    return m;
  };
  const trees = make(MeshBuilder.CreateCylinder("natTree", { diameterTop: 0, diameterBottom: 1, height: 1, tessellation: 6 }, scene), "#2e6b34");
  const walls = make(MeshBuilder.CreateBox("natHouse", { size: 1 }, scene), "#e8dfcc");
  const roofs = make(MeshBuilder.CreateCylinder("natRoof", { diameterTop: 0, diameterBottom: 1.5, height: 1, tessellation: 4 }, scene), "#b4543c");

  function build(cx: number, cz: number) {
    let n = 0;
    for (let r = 0; r <= RINGS; r++) for (let a = 0; a <= SEG; a++, n++) {
      const rad = IN + (OUT - IN) * Math.pow(r / RINGS, 1.25), ang = (a % SEG) / SEG * Math.PI * 2;
      const x = cx + Math.cos(ang) * rad, z = cz + Math.sin(ang) * rad, l = land(x, z, rad);
      pos[n * 3] = x; pos[n * 3 + 1] = l.y; pos[n * 3 + 2] = z;
      col.set([l.c[0], l.c[1], l.c[2], 1], n * 4);
    }
    VertexData.ComputeNormals(pos, idx, nor);
    for (let i = 1; i < nor.length; i += 3) if (nor[i] < 0) { nor[i - 1] *= -1; nor[i] *= -1; nor[i + 1] *= -1; }
    ground.updateVerticesData(VertexBuffer.PositionKind, pos);
    ground.updateVerticesData(VertexBuffer.NormalKind, nor);
    ground.updateVerticesData(VertexBuffer.ColorKind, col);

    // غابات وقرى في أماكن ثابتة على الخريطة
    const t: number[] = [], w: number[] = [], rf: number[] = [], G = 70;
    const add = (list: number[], x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
      list.push(sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1);
    for (let i = Math.floor((cx - 2300) / G); i <= (cx + 2300) / G; i++)
      for (let j = Math.floor((cz - 2300) / G); j <= (cz + 2300) / G; j++) {
        const x = i * G + h2(i, j, 510) * 50, z = j * G + h2(i, j, 511) * 50, d = Math.hypot(x - cx, z - cz);
        if (d < 1180 || d > 2300) continue;
        const l = land(x, z, d);
        if (l.river || l.y > 130) continue;
        if (l.forest) add(t, x, l.y + 13, z, 30, 28, 30);
        else if (vnoise(x / 260, z / 260, 512) > 0.72) {
          add(w, x, l.y + 6, z, 18, 12, 18); add(rf, x, l.y + 17, z, 18, 10, 18);
        } else if (h2(i, j, 513) < 0.08) add(t, x, l.y + 8, z, 14, 18, 14);
      }
    for (const [m, list] of [[trees, t], [walls, w], [roofs, rf]] as Array<[Mesh, number[]]>) {
      m.setEnabled(list.length > 0);
      if (list.length) m.thinInstanceSetBuffer("matrix", new Float32Array(list), 16, true);
    }
  }
  let last = "";
  scene.onBeforeRenderObservable.add(() => {
    const sand = scene.getMeshByName("ground");   // الرمل ينزل تحت الطبيعة
    if (sand && sand.position.y > -6) sand.position.y = -6;
    const p = scene.activeCamera?.globalPosition;
    if (!p) return;
    const cx = Math.round(p.x / STEP) * STEP, cz = Math.round(p.z / STEP) * STEP, key = cx + "," + cz;
    if (key !== last) { last = key; build(cx, cz); }
  });
}
