import { Scene, TransformNode, SceneLoader } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { CELL, BLOCK, SIDE, districtOf } from "./layout";

const MAX_ANIMALS = 10;
const NEAR_MIN = 50, NEAR_MAX = 250, FAR = 340;
const ANIMAL_YAW = -Math.PI / 2;   // لو الحيوان متجه غلط جرّب 0 أو Math.PI أو Math.PI / 2
// [اسم الملف، الطول بالمتر، النوع: pet = شوارع وبيوت، farm = حدائق وفلل]
const RULES: Array<[RegExp, number, string]> = [
  [/cat/i, 1.6, "pet"], [/dog|beagle|shepherd|shepard/i, 2.6, "pet"],
  [/cow/i, 5.6, "farm"], [/donkey/i, 5.0, "farm"], [/camel/i, 8.0, "farm"],
];

export function setupAnimals(scene: Scene) {
  let files: string[] = [];
  fetch("/models/manifest.json").then((r) => r.json()).then((m: any) => { files = (m.animals || []) as string[]; }).catch(() => { /* skip */ });
  const list: any[] = [];
  let loading = false;

  async function loadOne(): Promise<any> {
    const ok = files.filter((f) => RULES.some((r) => r[0].test(f)));
    if (!ok.length) return null;
    const rel = ok[Math.floor(Math.random() * ok.length)];
    const rule = RULES.find((r) => r[0].test(rel)) as any;
    const parts = rel.split("/");
    const file = encodeURIComponent(parts.pop() as string);
    const dir = parts.map(encodeURIComponent).join("/");
    try {
      const r: any = await SceneLoader.ImportMeshAsync("", "/models/" + dir + "/", file, scene);
      const root = r.meshes[0];
      root.computeWorldMatrix(true);
      let b = root.getHierarchyBoundingVectors(true);
      const size = b.max.subtract(b.min);
      root.scaling.scaleInPlace(rule[1] / Math.max(size.y, 0.001));
      root.computeWorldMatrix(true);
      b = root.getHierarchyBoundingVectors(true);
      root.position.y -= b.min.y;
      const holder = new TransformNode("animal", scene);
      root.parent = holder;
      r.animationGroups.forEach((a: any) => a.stop());
      const fa = (re: RegExp) => r.animationGroups.find((a: any) => re.test(a.name));
      return { r, holder, h: rule[1], kind: rule[2], idle: fa(/idle|stand|sit|rest|breath/i), walk: fa(/walk|run/i),
               cur: null, tx: 0, tz: 0, hx: 0, hz: 0, radius: 15, state: "idle", t: 1 };
    } catch (e) { return null; }
  }
  function dispose(a: any) {
    try {
      a.r.animationGroups.forEach((g: any) => g.dispose());
      a.r.skeletons.forEach((s: any) => s.dispose());
      a.r.meshes.forEach((m: any) => m.dispose(false, true));
      a.holder.dispose();
    } catch (e) { /* skip */ }
  }
  function setAnim(a: any, kind: string) {
    const want = kind === "walk" ? a.walk : a.idle;
    if (a.cur === want) return;
    if (a.cur) a.cur.stop();
    if (want) want.start(true);
    a.cur = want;
  }
  function pickTarget(a: any) {
    a.tx = a.hx + (Math.random() * 2 - 1) * a.radius;
    a.tz = a.hz + (Math.random() * 2 - 1) * a.radius;
    const p = a.holder.position;
    a.holder.rotation.y = Math.atan2(a.tx - p.x, a.tz - p.z) + ANIMAL_YAW;
    a.state = "walk"; setAnim(a, "walk");
  }
  function place(a: any, px: number, pz: number): boolean {
    const pet = a.kind === "pet";
    for (let t = 0; t < 40; t++) {
      const i = Math.round(px / CELL) + Math.round((Math.random() * 2 - 1) * 3);
      const j = Math.round(pz / CELL) + Math.round((Math.random() * 2 - 1) * 3);
      if (i === 0 && j === 0) continue;
      const d = districtOf(i, j);
      if (pet ? !(d === "residential" || d === "commercial" || d === "suburb") : !(d === "suburb" || d === "park")) continue;
      const cx = i * CELL, cz = j * CELL;
      let x: number, z: number;
      if (pet) {
        const off = (BLOCK / 2 + SIDE / 2) * (Math.random() < 0.5 ? -1 : 1);
        const ax = Math.random() < 0.5, al = (Math.random() - 0.5) * 80;
        x = ax ? cx + al : cx + off; z = ax ? cz + off : cz + al;
      } else {
        x = cx + (Math.random() - 0.5) * 50; z = cz + (Math.random() - 0.5) * 50;
      }
      const dist = Math.hypot(x - px, z - pz);
      if (dist < NEAR_MIN || dist > NEAR_MAX) continue;
      a.holder.position.set(x, 0, z);
      a.hx = x; a.hz = z; a.radius = pet ? 12 : 20;
      a.state = "idle"; a.t = Math.random() * 3; setAnim(a, "idle");
      return true;
    }
    return false;
  }

  function update(dt: number, px: number, pz: number) {
    if (!(window as any).__started) return;
    if (!loading && files.length && list.length < MAX_ANIMALS) {
      loading = true;
      loadOne().then((a) => {
        loading = false;
        if (!a) return;
        if (place(a, px, pz)) list.push(a); else dispose(a);
      });
    }
    for (const a of list) {
      const pp = a.holder.position;
      if (Math.hypot(pp.x - px, pp.z - pz) > FAR) { place(a, px, pz); continue; }
      if (a.state === "idle") { a.t -= dt; if (a.t <= 0) pickTarget(a); continue; }
      const dx = a.tx - pp.x, dz = a.tz - pp.z, d = Math.hypot(dx, dz);
      if (d < 0.8) { a.state = "idle"; a.t = 2 + Math.random() * 5; setAnim(a, "idle"); continue; }
      const sp = 0.5 * a.h * dt;
      pp.x += (dx / d) * sp; pp.z += (dz / d) * sp;
    }
  }

  function collide(p: any, r: number) {
    for (const a of list) {
      const pp = a.holder.position;
      const rad = 0.45 * a.h + r;
      const dx = p.x - pp.x, dz = p.z - pp.z, dd = Math.hypot(dx, dz);
      if (dd < rad && p.y < pp.y + a.h) {
        const nx = dd > 1e-4 ? dx / dd : 1, nz = dd > 1e-4 ? dz / dd : 0;
        p.x = pp.x + nx * rad; p.z = pp.z + nz * rad;
      }
    }
  }

  return { update, collide };
}
