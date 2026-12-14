import { Scene, TransformNode, SceneLoader } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { pickAnim } from "./anim";
import { CELL, BLOCK, SIDE, districtOf } from "./layout";

const MAX_ANIMALS = 16;
const NEAR_MIN = 50, NEAR_MAX = 250, FAR = 340;
const ANIMAL_YAW = -Math.PI / 2;   // لو الحيوان متجه غلط جرّب 0 أو Math.PI أو Math.PI / 2
const ANIM_SPEED = 1.2;            // سرعة أنيميشن المشي (لو الرجلين أسرع أو أبطأ من الجسم)
// [الاسم، الطول بالمتر، النوع: pet = شوارع بس، farm = شوارع وأعشاب]
const RULES: Array<[RegExp, number, string]> = [
  [/cat/i, 2.2, "pet"], [/dog|beagle|shepherd|shepard/i, 3.6, "pet"],
  [/cow/i, 8.0, "farm"], [/donkey/i, 6.5, "farm"], [/camel/i, 10.0, "farm"],
];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// أسماء أنيميشن المشي والجري بالظبط لكل حيوان (اللي لقيتها من المعمل)
const ANIM_EXACT: Array<[RegExp, { walk?: string; run?: string }]> = [
  [/cow/i, { walk: "dog_walk.001" }],
  [/donkey/i, { walk: "dog_walk.002" }],
  [/shepherd|shepard|german/i, { walk: "dog_walk.001" }],
];
const DEBUG_ANIMALS = false;   // false لما تتأكد إن الأنيميشن صح
function dbg(t: string) {
  if (!DEBUG_ANIMALS) return;
  let b = document.getElementById("animdbg");
  if (!b) {
    b = document.createElement("div"); b.id = "animdbg";
    b.style.cssText = "position:fixed;left:8px;bottom:70px;z-index:30;pointer-events:none;color:#fff;background:rgba(0,0,0,.6);font:11px monospace;padding:4px 8px;border-radius:8px;max-width:75%";
    document.body.appendChild(b);
  }
  const l = document.createElement("div"); l.textContent = t; b.appendChild(l);
  window.setTimeout(() => { l.remove(); }, 12000);
}
// أسماء أنيميشن المشي والجري بالظبط لكل حيوان (لو الملف فيه أكتر من أنيميشن مشي)
const ANIM: Array<[RegExp, { walk?: string; run?: string }]> = [
  [/cow/i, { walk: "dog_walk.001" }], [/donkey/i, { walk: "dog_walk.002" }],
  [/shepherd|shepard|german/i, { walk: "dog_walk.001" }],
];

const FARM_SHARE = 0.85;   // نسبة البقر والحمير والجمال اللي بتعيش في المزارع (الباقي في الشوارع)
// أماكن ممنوعة جوه المزرعة: الحظيرة والصومعة
const inBarn = (x: number, z: number) => (x > -41 && x < -11 && z > -39 && z < -17) || Math.hypot(x + 8, z + 30) < 7;

export function setupAnimals(scene: Scene) {
  let files: string[] = [];
  const counts: Record<string, number> = {};
  fetch("/models/manifest.json").then((r) => r.json()).then((m: any) => {
    files = ((m.animals || []) as string[]).filter((f) => RULES.some((r) => r[0].test(f)));
  }).catch(() => { /* skip */ });
  const list: any[] = [];
  (window as any).__animals = list;
  let loading = false;

  function pickFile(): string | null {
    if (!files.length) return null;
    let best = 1e9;
    files.forEach((f) => { best = Math.min(best, counts[f] || 0); });
    const c = files.filter((f) => (counts[f] || 0) === best);
    return c[Math.floor(Math.random() * c.length)];
  }

  async function loadOne(): Promise<any> {
    const rel = pickFile();
    if (!rel) return null;
    counts[rel] = (counts[rel] || 0) + 1;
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
      root.scaling.scaleInPlace(rule[1] / Math.max(size.x, size.y, size.z, 0.001));
      root.computeWorldMatrix(true);
      b = root.getHierarchyBoundingVectors(true);
      root.position.y -= b.min.y;
      const holder = new TransformNode("animal", scene);
      root.parent = holder;
      r.animationGroups.forEach((g: any) => g.stop());
      const fa = (re: RegExp) => r.animationGroups.find((g: any) => re.test(g.name));
      const exA: any = (ANIM_EXACT.find((x) => x[0].test(rel)) || [null, {}])[1];
      const nodeNames = new Set<string>();
      (r.transformNodes || []).forEach((n: any) => nodeNames.add(n.name));
      (r.meshes || []).forEach((n: any) => nodeNames.add(n.name));
      (r.skeletons || []).forEach((sk: any) => sk.bones.forEach((b: any) => nodeNames.add(b.name)));
      const byName = (n?: string) => (n ? r.animationGroups.find((g: any) => g.name.toLowerCase() === n.toLowerCase()) : null);
      const best = (re: RegExp) => {
        let bg: any = null, bs = -1;
        r.animationGroups.forEach((g: any) => {
          if (!re.test(g.name)) return;
          let sc = 0;
          g.targetedAnimations.forEach((ta: any) => { if (ta.target && nodeNames.has(ta.target.name)) sc++; });
          if (sc > bs) { bs = sc; bg = g; }
        });
        return bg;
      };
      const gw = byName(exA.walk) || best(/walk/i), gr = byName(exA.run) || best(/run|gallop|trot|canter/i);
      dbg(rel.split("/").pop() + " → " + (gw ? gw.name : gr ? gr.name + " (جري)" : "❌"));
      let gi = fa(/idle|stand|sit|rest|breath|graz/i);
      if (!gi && r.animationGroups.length === 1 && !gw && !gr) gi = r.animationGroups[0];
      return {
        r, root, baseY: root.position.y, holder, L: rule[1], kind: rule[2], idle: gi, walk: gw || gr,
        speed: gw ? 0.8 * rule[1] : gr ? 2.0 * rule[1] : 0.6 * rule[1], hasAnim: !!(gw || gr),
        cur: null, axis: -1, cx: 0, cz: 0, hx: 0, hz: 0, tx: 0, tz: 0, state: "idle", t: 1, gt: 0,
      };
    } catch (e) { counts[rel] = Math.max(0, (counts[rel] || 1) - 1); return null; }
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
    if (want) { want.speedRatio = kind === "walk" ? ANIM_SPEED : 1; want.start(true); }
    a.cur = want;
  }
  function pickTarget(a: any) {
    const pp = a.holder.position;
    const s = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 25);
    if (a.axis === 0) { a.tx = clamp(pp.x + s, a.cx - 46, a.cx + 46); a.tz = pp.z; }
    else if (a.axis === 1) { a.tz = clamp(pp.z + s, a.cz - 46, a.cz + 46); a.tx = pp.x; }
    else if (a.axis === -2) {
      for (let t = 0; t < 10; t++) {
        const x = clamp(pp.x + (Math.random() * 2 - 1) * 16, a.cx - 37, a.cx + 37), z = clamp(pp.z + (Math.random() * 2 - 1) * 16, a.cz - 37, a.cz + 37);
        if (!inBarn(x - a.cx, z - a.cz)) { a.tx = x; a.tz = z; break; }
      }
    }
    else { a.tx = a.hx + (Math.random() * 2 - 1) * 6; a.tz = a.hz + (Math.random() * 2 - 1) * 6; }
    a.holder.rotation.y = Math.atan2(a.tx - pp.x, a.tz - pp.z) + ANIMAL_YAW;
    a.state = "walk"; setAnim(a, "walk");
  }
  function place(a: any, px: number, pz: number): boolean {
    if (a.kind === "farm" && Math.random() < FARM_SHARE) {
      const ci = Math.round(px / CELL), cj = Math.round(pz / CELL), cells: number[][] = [];
      for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 3; j++) {
        if ((districtOf(i, j) as string) === "farm" && Math.hypot(i * CELL - px, j * CELL - pz) < 280) cells.push([i, j]);
      }
      if (cells.length) {
        const c = cells[Math.floor(Math.random() * cells.length)], fx = c[0] * CELL, fz = c[1] * CELL;
        for (let t = 0; t < 30; t++) {
          const x = (Math.random() * 2 - 1) * 36, z = (Math.random() * 2 - 1) * 36;
          if (inBarn(x, z)) continue;
          a.holder.position.set(fx + x, 0, fz + z);
          a.cx = fx; a.cz = fz; a.hx = fx + x; a.hz = fz + z; a.axis = -2;
          a.state = "idle"; a.t = Math.random() * 3; setAnim(a, "idle");
          return true;
        }
      }
    }
    const lawn = a.kind === "farm" && Math.random() < 0.35;
    for (let t = 0; t < 50; t++) {
      const i = Math.round(px / CELL) + Math.round((Math.random() * 2 - 1) * 3);
      const j = Math.round(pz / CELL) + Math.round((Math.random() * 2 - 1) * 3);
      const d = districtOf(i, j) as string;
      if (d === "lake" || d === "stadium") continue;
      if (lawn && !(d === "suburb" || d === "park")) continue;
      const cx = i * CELL, cz = j * CELL;
      let x: number, z: number;
      if (lawn) { x = cx + (Math.random() - 0.5) * 12; z = cz + (Math.random() - 0.5) * 12; a.axis = -1; }
      else {
        const off = (BLOCK / 2 + SIDE / 2) * (Math.random() < 0.5 ? -1 : 1);
        const ax = Math.random() < 0.5, al = (Math.random() - 0.5) * 80;
        x = ax ? cx + al : cx + off; z = ax ? cz + off : cz + al;
        a.axis = ax ? 0 : 1;
      }
      const dist = Math.hypot(x - px, z - pz);
      if (dist < NEAR_MIN || dist > NEAR_MAX) continue;
      a.holder.position.set(x, 0, z);
      a.cx = cx; a.cz = cz; a.hx = x; a.hz = z;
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
      if (a.state === "idle") { a.root.position.y = a.baseY; a.t -= dt; if (a.t <= 0) pickTarget(a); continue; }
      const dx = a.tx - pp.x, dz = a.tz - pp.z, d = Math.hypot(dx, dz);
      if (d < 0.8) { a.state = "idle"; a.t = 2 + Math.random() * 5; setAnim(a, "idle"); continue; }
      const sp = a.speed * dt;
      pp.x += (dx / d) * sp; pp.z += (dz / d) * sp;
      if (!a.hasAnim) { a.gt += dt * 8; a.root.position.y = a.baseY + Math.abs(Math.sin(a.gt)) * 0.04 * a.L; }
    }
  }

  function collide(p: any, r: number) {
    for (const a of list) {
      const pp = a.holder.position;
      const rad = 0.35 * a.L + r;
      const dx = p.x - pp.x, dz = p.z - pp.z, dd = Math.hypot(dx, dz);
      if (dd < rad && p.y < pp.y + 0.5 * a.L) {
        const nx = dd > 1e-4 ? dx / dd : 1, nz = dd > 1e-4 ? dz / dd : 0;
        p.x = pp.x + nx * rad; p.z = pp.z + nz * rad;
      }
    }
  }

  return { update, collide };
}
