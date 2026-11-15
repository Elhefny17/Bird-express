import {
  Scene, Mesh, MeshBuilder, StandardMaterial, DynamicTexture, Color3, Vector3,
} from "@babylonjs/core";

const COUNT = 36;      // عدد السحايب
const MAX_TEX = 8;     // أقصى عدد صور بتتحمّل
const RANGE = 3000;    // السحاب بيتوزع حواليك في مسافة كده
const MIN_Y = 1500;     // أقل ارتفاع للسحاب
const MAX_Y = 1700;     // أعلى ارتفاع للسحاب
const MIN_W = 500;     // أصغر عرض للسحابة
const MAX_W = 1100;    // أكبر عرض للسحابة
const TEX_MAX = 512;   // الصور بتتصغر لحد كده عشان الموبايل
const DRIFT = 5;       // سرعة حركة السحاب

function wrap(v: number, R: number): number {
  return ((((v + R) % (2 * R)) + 2 * R) % (2 * R)) - R;
}
function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function readNight(): boolean {
  try { return localStorage.getItem("skyMode") === "night"; } catch (_) { return false; }
}

type Item = { mesh: Mesh; mat: StandardMaterial; bx: number; bz: number; y: number; w: number };

export function setupClouds(scene: Scene) {
  const items: Item[] = [];
  let time = 0;
  let night = false;
  let nextCheck = 0;
  const ov = document.createElement("div");
  ov.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;pointer-events:none;z-index:5;opacity:0;background:#fff";
  document.body.appendChild(ov);
  const dayTint = new Color3(1, 1, 1);
  const nightTint = new Color3(0.22, 0.26, 0.4);

  async function getList(): Promise<{ base: string; files: string[] } | null> {
    for (const p of ["/clouds/list.json", "/cloud/list.json"]) {
      try {
        const r = await fetch(p);
        if (!r.ok) continue;
        const j = await r.json();
        if (j && j.files && j.files.length) return j;
      } catch (_) { /* جرّب اللي بعده */ }
    }
    return null;
  }

  function loadTex(url: string, i: number): Promise<{ tex: DynamicTexture; aspect: number } | null> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const k = Math.min(1, TEX_MAX / Math.max(img.width, img.height));
          const w = Math.max(2, Math.round(img.width * k));
          const h = Math.max(2, Math.round(img.height * k));
          const tex = new DynamicTexture("cloudTex" + i, { width: w, height: h }, scene, true);
          const ctx = tex.getContext() as any;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          tex.hasAlpha = true;
          tex.update();
          resolve({ tex, aspect: h / w });
        } catch (_) { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  (async () => {
    const list = await getList();
    if (!list) return;
    const texs: { tex: DynamicTexture; aspect: number }[] = [];
    const n = Math.min(MAX_TEX, list.files.length);
    for (let i = 0; i < n; i++) {
      const t = await loadTex(list.base + encodeURIComponent(list.files[i]), i);
      if (t) texs.push(t);
    }
    if (!texs.length) return;

    for (let i = 0; i < COUNT; i++) {
      const t = texs[Math.floor(Math.random() * texs.length)];
      const mat = new StandardMaterial("cloudMat" + i, scene);
      mat.diffuseTexture = t.tex;
      mat.useAlphaFromDiffuseTexture = true;
      mat.disableLighting = true;
      mat.emissiveColor = new Color3(1, 1, 1);
      mat.specularColor = Color3.Black();
      mat.backFaceCulling = false;
      mat.disableDepthWrite = true;
      mat.fogEnabled = false;
      mat.alpha = 0.95;

      const w = MIN_W + Math.random() * (MAX_W - MIN_W);
      const mesh = MeshBuilder.CreatePlane("cloud" + i, { size: 1 }, scene);
      mesh.material = mat;
      mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
      mesh.isPickable = false;
      mesh.scaling.set(w, w * t.aspect, 1);
      items.push({
        mesh, mat, w,
        bx: (Math.random() * 2 - 1) * RANGE,
        bz: (Math.random() * 2 - 1) * RANGE,
        y: MIN_Y + Math.random() * (MAX_Y - MIN_Y),
      });
    }
  })();

  function update(pos: Vector3, dt: number) {
    if (!items.length) return;
    time += dt;
    nextCheck -= dt;
    if (nextCheck <= 0) { night = readNight(); nextCheck = 1; }
    const tint = night ? nightTint : dayTint;
    const drift = time * DRIFT;
    let inside = 0;
    for (const c of items) {
      const x = pos.x + wrap(c.bx + drift - pos.x, RANGE);
      const z = pos.z + wrap(c.bz - pos.z, RANGE);
      c.mesh.position.set(x, c.y, z);
      const dx = x - pos.x, dy = c.y - pos.y, dz = z - pos.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      inside = Math.max(inside, 1 - smooth(c.w * 0.12, c.w * 0.45, d));
      // لما تقرب من السحابة تبهت تدريجيًا (بتبقى ضباب خفيف لما تخترقها)
      const a = smooth(c.w * 0.06, c.w * 0.25, d) * (1 - smooth(RANGE * 0.8, RANGE, Math.hypot(dx, dz)));
      c.mat.alpha = 0.95 * a;
      c.mesh.isVisible = a > 0.01;
      c.mat.emissiveColor.copyFrom(tint);
    }
    ov.style.opacity = String(inside * 0.8);
    ov.style.background = night ? "#1c2238" : "#ffffff";
  }

  return { update };
}
