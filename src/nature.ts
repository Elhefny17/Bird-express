// الطبيعة حوالين المدينة + الأفق + التلاشي التدريجي
import { Scene, Mesh, MeshBuilder, StandardMaterial, Color3, VertexData, VertexBuffer, Material, MaterialPluginBase, DynamicTexture } from "@babylonjs/core";
import { h2, vnoise } from "./layout";

// Dithered Fade: يظهر نقطة نقطة بين inA و inB ويختفي بين outA و outB
class Dither extends MaterialPluginBase {
  constructor(m: Material, private tag: string, private r: number[]) {
    super(m, tag, 200, { [tag]: false }); this._enable(true);
  }
  getClassName() { return this.tag; }
  prepareDefines(d: any) { d[this.tag] = true; }
  getCustomCode(type: string): any {
    const [a, b, c, d] = (this.r || [0, 0, 0, 0]).map((v) => v.toFixed(1));   // بيتنادى مرة قبل ما r تتحدد
    return type !== "fragment" ? null : { CUSTOM_FRAGMENT_MAIN_BEGIN: [
      "#ifdef " + this.tag,
      "float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));",
      "float dd = distance(vPositionW.xz, vEyePosition.xz);",
      "if (dn >= smoothstep(" + a + ", " + b + ", dd) * (1.0 - smoothstep(" + c + ", " + d + ", dd))) discard;",
      "#endif",
    ].join("\n") };
  }
}
const faded = new Map<Material, Material>();
export function fade(mesh: Mesh) {   // المدينة البعيدة
  const m = mesh.material;
  if (!m || (m.metadata && m.metadata.faded)) return;
  let f = faded.get(m);
  if (!f) {
    if (m instanceof StandardMaterial) {
      const c = new StandardMaterial(m.name + "_fade", m.getScene());
      c.diffuseTexture = m.diffuseTexture; c.diffuseColor = m.diffuseColor; c.specularColor = m.specularColor;
      c.emissiveColor = m.emissiveColor; c.zOffset = m.zOffset; c.backFaceCulling = m.backFaceCulling;
      c.detailMap.texture = m.detailMap.texture; c.detailMap.isEnabled = m.detailMap.isEnabled;
      f = c;
    } else f = m.clone(m.name + "_fade") as Material;
    f.metadata = { faded: true }; new Dither(f, "DITHERCITY", [-2, -1, 940, 1150]); faded.set(m, f);
  }
  mesh.material = f;
}

const SEG = 160, RINGS = 52, IN = 850, OUT = 3700, STEP = 240, MAX_T = 7000, MAX_H = 1200;
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function land(x: number, z: number, r: number) {
  const rv = Math.abs(vnoise(x / 900, z / 900, 501) - 0.5), lk = vnoise(x / 520, z / 520, 502);
  const wood = vnoise(x / 380, z / 380, 503);
  const hill = Math.max(0, vnoise(x / 420, z / 420, 504) - 0.45) * 160;
  const mount = Math.pow(Math.max(0, vnoise(x / 1100, z / 1100, 505) - 0.52) / 0.48, 1.4) * 620;
  let y = (hill + mount * smooth(1500, 2300, r)) * smooth(1200, 1700, r);
  const wet = Math.max(1 - smooth(0.018, 0.028, rv), 1 - smooth(0.19, 0.22, lk)) * (1 - smooth(50, 90, y));
  const k = h2(Math.floor((x + vnoise(x / 300, z / 300, 507) * 120) / 170), Math.floor((z + vnoise(x / 300, z / 300, 508) * 120) / 170), 506);
  let c = k < 0.22 ? [0.8, 0.68, 0.32] : k < 0.4 ? [0.62, 0.66, 0.28] : k < 0.55 ? [0.55, 0.42, 0.27] : [0.36, 0.56, 0.24];
  c = mix(c, [0.3, 0.48, 0.21], smooth(8, 35, y));
  c = mix(c, [0.17, 0.33, 0.15], smooth(0.57, 0.66, wood));
  c = mix(c, [0.46, 0.43, 0.39], smooth(130, 190, y));
  c = mix(c, [0.95, 0.96, 0.98], smooth(230, 280, y + vnoise(x / 60, z / 60, 509) * 50));
  c = mix(c, [0.72, 0.66, 0.46], smooth(0, 0.3, wet));      // ضفة رملية
  c = mix(c, [0.16, 0.43, 0.66], smooth(0.35, 0.75, wet));  // مية
  const tone = 0.86 + vnoise(x / 90, z / 90, 514) * 0.28;
  y *= 1 - smooth(0.2, 0.8, wet);
  return { y: y - 1.5, c: [c[0] * tone, c[1] * tone, c[2] * tone], wet, forest: wood > 0.6 };
}

export function setupNature(scene: Scene) {
  const nv = (SEG + 1) * (RINGS + 1);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 4), uv = new Float32Array(nv * 2), idx: number[] = [];
  for (let r = 0; r < RINGS; r++) for (let a = 0; a < SEG; a++) {
    const p = r * (SEG + 1) + a, q = p + SEG + 1;
    idx.push(p, p + 1, q, p + 1, q + 1, q);
  }
  const ground = new Mesh("natureGround", scene);
  const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.colors = col; vd.normals = nor; vd.uvs = uv;
  vd.applyToMesh(ground, true);

  // خامة تفاصيل للأرض: حبيبات وخطوط زرع
  const tex = new DynamicTexture("natTex", { width: 256, height: 256 }, scene, true);
  const g = tex.getContext() as any;
  g.fillStyle = "#e6e6e6"; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 12) { g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(0, y, 256, 5); }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = h2(i, 1, 520) < 0.5 ? "rgba(0,0,0,.14)" : "rgba(255,255,255,.3)";
    g.fillRect(h2(i, 2, 521) * 256, h2(i, 3, 522) * 256, 3, 3);
  }
  tex.update();
  const mat = new StandardMaterial("natureM", scene);
  mat.diffuseTexture = tex; mat.specularColor = Color3.Black(); mat.backFaceCulling = false; mat.emissiveColor = new Color3(0.1, 0.1, 0.1);
  ground.material = mat; ground.isPickable = false; ground.alwaysSelectAsActiveMesh = true;
  new Dither(mat, "DITHERLAND", [-2, -1, 3300, 3500]);   // آخر 200 متر

  // شجر وبيوت (Thin Instances) بمصفوفات ثابتة بنعيد استخدامها
  function pool(m: Mesh, max: number) {
    const sm = new StandardMaterial(m.name + "M", scene);
    sm.specularColor = Color3.Black(); sm.emissiveColor = new Color3(0.08, 0.08, 0.08);
    m.material = sm; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
    new Dither(sm, "DITHERPROP", [1170, 1350, 2100, 2300]);
    const mx = new Float32Array(max * 16), cl = new Float32Array(max * 4);
    m.thinInstanceSetBuffer("matrix", mx, 16, false); m.thinInstanceSetBuffer("color", cl, 4, false);
    m.setEnabled(false);
    let n = 0;
    return {
      reset() { n = 0; },
      add(x: number, y: number, z: number, w: number, h: number, c: number[], shade = 1) {
        if (n >= max) return;
        const o = n * 16;
        mx[o] = w; mx[o + 5] = h; mx[o + 10] = w; mx[o + 12] = x; mx[o + 13] = y; mx[o + 14] = z; mx[o + 15] = 1;
        const q = n * 4; cl[q] = c[0] * shade; cl[q + 1] = c[1] * shade; cl[q + 2] = c[2] * shade; cl[q + 3] = 1; n++;
      },
      flush() { m.thinInstanceCount = n; m.thinInstanceBufferUpdated("matrix"); m.thinInstanceBufferUpdated("color"); m.setEnabled(n > 0); },
    };
  }
  const blob = (x: number, y: number, z: number, d: number) => {
    const s = MeshBuilder.CreateIcoSphere("blob", { radius: d / 2, subdivisions: 1 }, scene); s.position.set(x, y, z); return s;
  };
  const crown = Mesh.MergeMeshes([blob(0, 0.6, 0, 0.8), blob(0.26, 0.4, 0.12, 0.55), blob(-0.24, 0.42, -0.14, 0.6)], true)!;
  crown.name = "natCrown";
  const trees = pool(crown, MAX_T);
  const pine = MeshBuilder.CreateCylinder("natPine", { diameterTop: 0, diameterBottom: 0.7, height: 1, tessellation: 7 }, scene);
  pine.bakeCurrentTransformIntoVertices();
  const pines = pool(pine, MAX_T);
  const walls = pool(MeshBuilder.CreateBox("natHouse", { size: 1 }, scene), MAX_H);
  const roofs = pool(MeshBuilder.CreateCylinder("natRoof", { diameterTop: 0, diameterBottom: 1.45, height: 1, tessellation: 4 }, scene), MAX_H);
  const GREEN = [[0.2, 0.42, 0.18], [0.3, 0.52, 0.2], [0.16, 0.34, 0.2], [0.42, 0.55, 0.2]];
  const WALL = [[0.93, 0.89, 0.8], [0.96, 0.95, 0.92], [0.86, 0.72, 0.55]], ROOF = [[0.7, 0.3, 0.22], [0.55, 0.25, 0.2], [0.3, 0.34, 0.42]];

  function* build(cx: number, cz: number) {
    let n = 0;
    for (let r = 0; r <= RINGS; r++) {
      const rad = IN + (OUT - IN) * Math.pow(r / RINGS, 1.2);
      for (let a = 0; a <= SEG; a++, n++) {
        const ang = ((a % SEG) / SEG) * Math.PI * 2, x = cx + Math.cos(ang) * rad, z = cz + Math.sin(ang) * rad, l = land(x, z, rad);
        pos[n * 3] = x; pos[n * 3 + 1] = l.y; pos[n * 3 + 2] = z;
        uv[n * 2] = x / 90; uv[n * 2 + 1] = z / 90;
        col[n * 4] = l.c[0]; col[n * 4 + 1] = l.c[1]; col[n * 4 + 2] = l.c[2]; col[n * 4 + 3] = 1;
      }
      if (r % 3 === 2) yield;
    }
    VertexData.ComputeNormals(pos, idx, nor);
    for (let i = 1; i < nor.length; i += 3) if (nor[i] < 0) { nor[i - 1] *= -1; nor[i] *= -1; nor[i + 1] *= -1; }
    yield;
    trees.reset(); pines.reset(); walls.reset(); roofs.reset();
    const G = 68;
    let done = 0;
    for (let i = Math.floor((cx - 2300) / G); i <= (cx + 2300) / G; i++)
      for (let j = Math.floor((cz - 2300) / G); j <= (cz + 2300) / G; j++) {
        if (++done % 220 === 0) yield;
        const x = i * G + h2(i, j, 510) * 44, z = j * G + h2(i, j, 511) * 44, d = Math.hypot(x - cx, z - cz);
        if (d < 1170 || d > 2300) continue;
        const l = land(x, z, d);
        if (l.wet > 0.1 || l.y > 140) continue;
        if (l.forest) {
          for (let k = 0; k < 3; k++) {
            const tx = x + (h2(i, j, 530 + k) - 0.5) * 60, tz = z + (h2(i, j, 540 + k) - 0.5) * 60, s = 17 + h2(i, j, 550 + k) * 14;
            const c = GREEN[Math.floor(h2(i, j, 560 + k) * 4)];
            if (l.y > 45) pines.add(tx, l.y + s * 0.6, tz, s, s * 1.4, c, 0.85); else trees.add(tx, l.y - 2, tz, s, s, c);
          }
        } else if (vnoise(x / 260, z / 260, 512) > 0.72) {
          const s = 11 + h2(i, j, 515) * 7;
          walls.add(x, l.y + s * 0.35, z, s, s * 0.7, WALL[Math.floor(h2(i, j, 516) * 3)]);
          roofs.add(x, l.y + s * 0.98, z, s, s * 0.56, ROOF[Math.floor(h2(i, j, 517) * 3)]);
          if (h2(i, j, 518) < 0.5) trees.add(x + 18, l.y - 1, z + 10, 10, 11, GREEN[1]);
        } else if (h2(i, j, 513) < 0.1) trees.add(x, l.y - 1, z, 15, 16, GREEN[Math.floor(h2(i, j, 519) * 4)]);
      }
    ground.updateVerticesData(VertexBuffer.PositionKind, pos);
    ground.updateVerticesData(VertexBuffer.NormalKind, nor);
    ground.updateVerticesData(VertexBuffer.ColorKind, col);
    ground.updateVerticesData(VertexBuffer.UVKind, uv);
    trees.flush(); pines.flush(); walls.flush(); roofs.flush();
  }

  // الأفق: سما متدرجة لونها عند الأرض هو نفس لون الضباب
  const skyGrad = MeshBuilder.CreateSphere("skyGrad", { diameter: 30000, segments: 32, sideOrientation: Mesh.BACKSIDE }, scene);
  const sp = skyGrad.getVerticesData(VertexBuffer.PositionKind)!, sc = new Float32Array((sp.length / 3) * 4);
  const paint = () => {
    const low = scene.fogColor, top = low.g > 0.4 ? [0.22, 0.52, 0.86] : [0.005, 0.01, 0.04];
    for (let i = 0; i < sp.length / 3; i++) {
      const c = mix([low.r, low.g, low.b], top, smooth(0.02, 0.45, sp[i * 3 + 1] / 15000));
      sc[i * 4] = c[0]; sc[i * 4 + 1] = c[1]; sc[i * 4 + 2] = c[2]; sc[i * 4 + 3] = 1;
    }
    skyGrad.setVerticesData(VertexBuffer.ColorKind, sc, true);
  };
  const skyMat = new StandardMaterial("skyGradM", scene);
  skyMat.disableLighting = true; skyMat.emissiveColor = Color3.White(); skyMat.fogEnabled = false;
  skyGrad.material = skyMat; skyGrad.infiniteDistance = true; skyGrad.isPickable = false;
  paint();

  let last = "", job: Generator | null = null, painted = -1;
  ["sun", "moon", "stars"].forEach((name) => {
    const m = scene.getMeshByName(name);
    if (m) { m.scaling.scaleInPlace(12); m.position.scaleInPlace(12); m.applyFog = false; }
  });
  scene.onBeforeRenderObservable.add(() => {
    const sand = scene.getMeshByName("ground");
    if (sand && sand.position.y > -6) sand.position.y = -6;
    if (scene.fogColor.g !== painted) { painted = scene.fogColor.g; paint(); }   // نهار/ليل
    const p = scene.activeCamera?.globalPosition;
    if (!p) return;
    if (job) { if (job.next().done) job = null; return; }
    const cx = Math.round(p.x / STEP) * STEP, cz = Math.round(p.z / STEP) * STEP, key = cx + "," + cz;
    if (key !== last) { last = key; job = build(cx, cz); }
  });
}
