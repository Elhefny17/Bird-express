import { Scene, TransformNode, MeshBuilder, StandardMaterial, DynamicTexture, Color3, SceneLoader } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { CELL, BLOCK, SIDE } from "./layout";

const MAX_WALKERS = 16;
const NEAR_MIN = 40, NEAR_MAX = 260, FAR = 340;
const WALK = 1.4;
const PERSON_H = 7.5;   // طول الشخص بالمتر (موحّد، زي حجمه مع التنين)
const PERSON_YAW = -Math.PI / 2;
const ANGRY = ["/audio/people/angry_man_01.mp3", "/audio/people/angry_man_02.mp3", "/audio/people/angry_woman_01.mp3", "/audio/people/angry_woman_02.mp3"];

export function setupCrowd(scene: Scene) {
  let people: string[] = [];
  fetch("/models/manifest.json").then((r) => r.json()).then((m: any) => { people = (m.people || []) as string[]; }).catch(() => { /* skip */ });
  const walkers: any[] = [];
  (window as any).__walkers = walkers;
  let loading = false;

  const bt = new DynamicTexture("angryTex", { width: 128, height: 128 }, scene, true);
  const bg = bt.getContext() as any;
  bg.clearRect(0, 0, 128, 128); bg.font = "100px sans-serif"; bg.textAlign = "center"; bg.textBaseline = "middle";
  bg.fillText("😡", 64, 70);
  bt.hasAlpha = true; bt.update();
  const bm = new StandardMaterial("angryMat", scene);
  bm.diffuseTexture = bt; bm.useAlphaFromDiffuseTexture = true; bm.emissiveColor = Color3.White();
  bm.disableLighting = true; bm.backFaceCulling = false;
  const bubSrc = MeshBuilder.CreatePlane("angryBub", { size: 1 }, scene);
  bubSrc.material = bm; bubSrc.isVisible = false;

  async function loadWalker(h: number): Promise<any> {
    if (!people.length) return null;
    const rel = people[Math.floor(Math.random() * people.length)];
    const file = encodeURIComponent(rel.split("/").pop() as string);
    try {
      const r: any = await SceneLoader.ImportMeshAsync("", "/models/people/", file, scene);
      const root = r.meshes[0];
      root.computeWorldMatrix(true);
      let b = root.getHierarchyBoundingVectors(true);
      const size = b.max.subtract(b.min);
      root.scaling.scaleInPlace(h / Math.max(size.y, 0.001));
      root.computeWorldMatrix(true);
      b = root.getHierarchyBoundingVectors(true);
      root.position.y -= b.min.y;
      const holder = new TransformNode("walker", scene);
      root.parent = holder;
      r.animationGroups.forEach((a: any) => a.stop());
      const fa = (re: RegExp) => r.animationGroups.find((a: any) => re.test(a.name));
      return { r, holder, h, idle: fa(/idle|stand|breath/i), walk: fa(/walk/i) || fa(/run/i), wave: fa(/wave|hello|greet/i) || fa(/angry|happy|jump/i), dx: 0, dz: 1, left: 0, state: "walk", hitT: 0, bub: null, female: /wom|girl|lady|female/i.test(rel) };
    } catch (e) { return null; }
  }
  function face(w: any) { w.holder.rotation.y = Math.atan2(w.dx, w.dz) + PERSON_YAW; }
  function disposeW(w: any) {
    try {
      if (w.bub) w.bub.dispose();
      w.r.animationGroups.forEach((a: any) => a.dispose());
      w.r.skeletons.forEach((s: any) => s.dispose());
      w.r.meshes.forEach((m: any) => m.dispose(false, true));
      w.holder.dispose();
    } catch (e) { /* skip */ }
  }
  function place(w: any, px: number, pz: number): boolean {
    for (let t = 0; t < 25; t++) {
      const i = Math.round(px / CELL) + Math.round((Math.random() * 2 - 1) * 2);
      const j = Math.round(pz / CELL) + Math.round((Math.random() * 2 - 1) * 2);
      const off = (BLOCK / 2 + SIDE / 2) * (Math.random() < 0.5 ? -1 : 1);
      const alongX = Math.random() < 0.5;
      const along = (Math.random() - 0.5) * 80;
      const x = alongX ? i * CELL + along : i * CELL + off;
      const z = alongX ? j * CELL + off : j * CELL + along;
      const d = Math.hypot(x - px, z - pz);
      if (d < NEAR_MIN || d > NEAR_MAX) continue;
      w.holder.position.set(x, 0, z);
      w.dx = alongX ? (Math.random() < 0.5 ? 1 : -1) : 0;
      w.dz = alongX ? 0 : (Math.random() < 0.5 ? 1 : -1);
      w.left = 60 + Math.random() * 60;
      w.state = "walk"; w.hitT = 0;
      face(w);
      if (w.walk) { if (w.idle) w.idle.stop(); w.walk.start(true); }
      return true;
    }
    return false;
  }

  function update(dt: number, px: number, pz: number, bk: number) {
    if (!(window as any).__started) return;
    if (!loading && people.length && walkers.length < MAX_WALKERS) {
      loading = true;
      loadWalker(PERSON_H).then((w) => {
        loading = false;
        if (!w) return;
        if (place(w, px, pz)) walkers.push(w); else disposeW(w);
      });
    }
    for (const w of walkers) {
      const pp = w.holder.position;
      if (Math.hypot(pp.x - px, pp.z - pz) > FAR) { place(w, px, pz); continue; }
      if (w.state === "hit") {
        w.hitT -= dt;
        if (w.hitT > 2.6) {   // أول 0.8 ثانية: يبص على الطائر
          const sdx = w.dx, sdz = w.dz; w.dx = px - pp.x; w.dz = pz - pp.z; face(w); w.dx = sdx; w.dz = sdz;
          continue;
        }
        if (!w.reacted) {     // بعدها: يلوّح ويظهر الغضب ويطلع الصوت
          w.reacted = true;
          if (w.idle) w.idle.stop();
          if (w.wave) w.wave.start(true);
          if (w.bub) w.bub.isVisible = true;
          try { const a = new Audio(ANGRY[(w.female ? 2 : 0) + Math.floor(Math.random() * 2)]); a.volume = Math.min(1, 0.9 * ((window as any).__vol ? (window as any).__vol("angry") : 1)); a.play().catch(() => { /* skip */ }); } catch (e) { /* skip */ }
        }
        const k = Math.max(0, w.hitT / 2.6), t = 2.6 - w.hitT;
        pp.y = Math.abs(Math.sin(t * 8)) * 0.4 * (w.h / 1.7) * k;
        w.holder.rotation.z = Math.sin(t * 28) * 0.16 * k;
        if (w.bub) w.bub.position.set(pp.x, pp.y + w.h * 1.25, pp.z);
        if (w.hitT <= 0) {
          w.state = "walk"; w.holder.rotation.z = 0; pp.y = 0; face(w);
          if (w.bub) { w.bub.dispose(); w.bub = null; }
          if (w.wave) w.wave.stop();
          if (w.walk) { if (w.idle) w.idle.stop(); w.walk.start(true); }
        }
        continue;
      }
      const sp = WALK * (w.h / 1.7) * dt;
      pp.x += w.dx * sp; pp.z += w.dz * sp;
      w.left -= sp;
      if (w.left <= 0) { w.dx = -w.dx; w.dz = -w.dz; w.left = 60 + Math.random() * 60; face(w); }
    }
  }

  function hit(x: number, y: number, z: number): boolean {
    for (const w of walkers) {
      if (w.state === "hit") continue;
      const pp = w.holder.position;
      const rad = (0.5 * w.h) / 1.7 + 0.7;
      if (Math.hypot(pp.x - x, pp.z - z) < rad && y > pp.y - 0.2 && y < pp.y + w.h + 0.4) {
        w.state = "hit"; w.hitT = 3.4; w.reacted = false;
        if (w.walk) w.walk.stop();
        if (w.idle) w.idle.start(true);
        const b = bubSrc.clone("bub");
        b.isVisible = false; b.billboardMode = 7; b.scaling.setAll(w.h * 0.55);
        w.bub = b;
        return true;
      }
    }
    return false;
  }

  function collide(p: any, r: number) {
    for (const w of walkers) {
      const pp = w.holder.position;
      const rad = 0.3 * w.h + r;
      const dx = p.x - pp.x, dz = p.z - pp.z, dd = Math.hypot(dx, dz);
      if (dd < rad && p.y < pp.y + w.h) {
        const nx = dd > 1e-4 ? dx / dd : 1, nz = dd > 1e-4 ? dz / dd : 0;
        p.x = pp.x + nx * rad; p.z = pp.z + nz * rad;
      }
    }
  }

  return { update, hit, collide };
}
