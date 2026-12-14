import { Scene, TransformNode, MeshBuilder, StandardMaterial, DynamicTexture, Color3, SceneLoader, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { CELL, BLOCK, SIDE } from "./layout";

const H = 7.5;                       // نفس طول ناس الشارع
const MAX_GROUPS = 3;                // عدد المجموعات الواقفة حواليك
const NEAR_MIN = 50, NEAR_MAX = 220, FAR = 300;
const GAP = 0.55 * H;                // المسافة بين اتنين بيتكلموا
const HIT_R = 3.2;                   // مدى تأثير البيضة (م)
const CHAT_YAW = 0;                  // لو لسه بيدّوا ضهرهم لبعض: Math.PI (أو ±Math.PI / 2)
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function bounds(root: any) {
  let mn = new Vector3(1e9, 1e9, 1e9), mx = new Vector3(-1e9, -1e9, -1e9);
  root.getChildMeshes(false).forEach((m: any) => {
    if (m.getTotalVertices() <= 0) return;
    m.computeWorldMatrix(true);
    const bb = m.getBoundingInfo().boundingBox;
    mn = Vector3.Minimize(mn, bb.minimumWorld); mx = Vector3.Maximize(mx, bb.maximumWorld);
  });
  return { mn, mx };
}
// بيحدد الموديل بيبص ناحية فين من عظمة الرجل الشمال واليمين (بيرجّع الزاوية، أو null لو ما لقيش)
function calibrate(e: any, holder: TransformNode): number | null {
  try {
    holder.computeWorldMatrix(true);
    const nodes: any[] = [];
    e.rootNodes.forEach((r: any) => { r.computeWorldMatrix(true); r.getChildTransformNodes(false).forEach((n: any) => nodes.push(n)); });
    const isL = (nm: string) => /left/.test(nm) || /(^|[._:\s-])l([._:\s-]|$)/.test(nm);
    const isR = (nm: string) => /right/.test(nm) || /(^|[._:\s-])r([._:\s-]|$)/.test(nm);
    for (const kw of [/thigh|upleg|upperleg|upper_leg/, /foot|ankle/, /shoulder|upperarm|upper_arm/]) {
      const L = nodes.find((n) => { const nm = String(n.name).toLowerCase(); return isL(nm) && kw.test(nm); });
      const R = nodes.find((n) => { const nm = String(n.name).toLowerCase(); return isR(nm) && kw.test(nm); });
      if (L && R) {
        L.computeWorldMatrix(true); R.computeWorldMatrix(true);
        const a = L.getAbsolutePosition(), b = R.getAbsolutePosition();
        const rx = b.x - a.x, rz = b.z - a.z;
        if (Math.hypot(rx, rz) < 1e-4) continue;
        return Math.atan2(-rz, rx);     // الأمام = يمين × فوق
      }
    }
  } catch (e2) { /* skip */ }
  return null;
}

export function setupChatters(scene: Scene) {
  let files: string[] = [];
  fetch("/models/manifest.json").then((r) => r.json()).then((m: any) => { files = (m.people || []) as string[]; }).catch(() => { /* skip */ });
  const tpls: any[] = [];
  let tplP: Promise<void> | null = null, idc = 0, building = false;
  const groups: any[] = [];
  (window as any).__chatters = groups;
  let bx = 0, bz = 0;

  const bt = new DynamicTexture("chatAngry", { width: 128, height: 128 }, scene, true);
  const bg = bt.getContext() as any;
  bg.clearRect(0, 0, 128, 128); bg.font = "100px sans-serif"; bg.textAlign = "center"; bg.textBaseline = "middle";
  bg.fillText("😡", 64, 70);
  bt.hasAlpha = true; bt.update();
  const bm = new StandardMaterial("chatAngryMat", scene);
  bm.diffuseTexture = bt; bm.useAlphaFromDiffuseTexture = true; bm.emissiveColor = Color3.White();
  bm.disableLighting = true; bm.backFaceCulling = false;
  const bubSrc = MeshBuilder.CreatePlane("chatBub", { size: 1 }, scene);
  bubSrc.material = bm; bubSrc.isVisible = false;

  function templates(): Promise<void> {
    if (tplP) return tplP;
    tplP = (async () => {
      for (let w = 0; w < 40 && !files.length; w++) await new Promise((r) => setTimeout(r, 250));
      const pick = files.slice().sort(() => Math.random() - 0.5).slice(0, 3);
      for (const rel of pick) {
        try {
          const file = encodeURIComponent(rel.split("/").pop() as string);
          const container: any = await SceneLoader.LoadAssetContainerAsync("/models/people/", file, scene);
          tpls.push({ container, scale: 0, off: 0, female: /wom|girl|lady|female/i.test(rel) });
        } catch (e) { /* skip */ }
      }
    })();
    return tplP;
  }
  function mk(): any {
    const tp = tpls.length ? tpls[Math.floor(Math.random() * tpls.length)] : null;
    if (!tp) return null;
    const e = tp.container.instantiateModelsToScene((n: string) => n + "_c" + (idc++), false);
    const root = e.rootNodes[0];
    if (!root) return null;
    const holder = new TransformNode("chatter", scene);
    root.parent = holder;
    if (!tp.scale) {
      root.computeWorldMatrix(true);
      const b = bounds(root);
      tp.scale = H / Math.max(b.mx.y - b.mn.y, 0.001);
      tp.off = -b.mn.y * tp.scale;
    }
    root.scaling.scaleInPlace(tp.scale);
    root.position.y = tp.off;
    const yo = calibrate(e, holder);
    e.animationGroups.forEach((g: any) => g.stop());
    const fa = (re: RegExp) => e.animationGroups.find((g: any) => re.test(g.name));
    const idle = fa(/idle|stand|breath/i), talk = fa(/talk|speak|chat/i) || idle;
    const wave = fa(/wave|hello|greet/i) || fa(/angry|happy|jump/i) || idle;
    return { e, holder, female: !!tp.female, idle, talk, listen: idle || talk, wave, cur: null, hitT: 0, bub: null, reacted: true, alertT: 0, face: 0, yawOff: yo === null ? 0 : yo };
  }
  const faceTo = (p: any, ang: number) => { p.holder.rotation.y = ang - p.yawOff + CHAT_YAW; };
  function play(p: any, g: any) {
    if (p.cur === g) return;
    if (p.cur) p.cur.stop();
    if (g) { g.start(true); g.speedRatio = 0.95 + Math.random() * 0.1; }
    p.cur = g;
  }
  function disposeGroup(g: any) {
    for (const p of g.people) { try { if (p.bub) p.bub.dispose(); p.e.dispose(); p.holder.dispose(); } catch (e) { /* skip */ } }
  }
  async function spawn(px: number, pz: number) {
    await templates();
    if (!tpls.length) return;
    for (let t = 0; t < 30; t++) {
      const i = Math.round(px / CELL) + Math.round((Math.random() * 2 - 1) * 2);
      const j = Math.round(pz / CELL) + Math.round((Math.random() * 2 - 1) * 2);
      const off = (BLOCK / 2 + SIDE / 2) * (Math.random() < 0.5 ? -1 : 1);
      const alongX = Math.random() < 0.5, along = (Math.random() - 0.5) * 70;
      const gx = alongX ? i * CELL + along : i * CELL + off, gz = alongX ? j * CELL + off : j * CELL + along;
      const d = Math.hypot(gx - px, gz - pz);
      if (d < NEAR_MIN || d > NEAR_MAX) continue;
      const n = Math.random() < 0.6 ? 2 : 3, people: any[] = [];
      for (let k = 0; k < n; k++) {
        const p = mk(); if (!p) break;
        const o = (k - (n - 1) / 2) * GAP;
        p.holder.position.set(gx + (alongX ? o : 0), 0, gz + (alongX ? 0 : o));
        people.push(p);
      }
      if (people.length < 2) { disposeGroup({ people }); return; }
      people.forEach((p, k) => {
        // اتنين: بيبصوا لبعض. تلاتة: الأطراف بتبص للي في النص، والنص بيبص لواحد منهم
        const other = people.length === 2 ? people[1 - k] : (k === 1 ? people[Math.random() < 0.5 ? 0 : 2] : people[1]);
        p.face = Math.atan2(other.holder.position.x - p.holder.position.x, other.holder.position.z - p.holder.position.z);
        faceTo(p, p.face);
        play(p, p.listen);
      });
      groups.push({ people, x: gx, z: gz, speaker: 0, st: rnd(0.5, 2) });
      return;
    }
  }

  window.addEventListener("sky:egghit", (e: any) => {
    if (!e || !e.detail) return;
    for (const g of groups) {
      let any = false;
      for (const p of g.people) {
        const q = p.holder.position;
        if (p.hitT <= 0 && Math.hypot(q.x - e.detail.x, q.z - e.detail.z) < HIT_R) { p.hitT = 3.6; p.reacted = false; any = true; }
      }
      if (any) g.people.forEach((p: any) => { if (p.hitT <= 0) p.alertT = 2.4; });   // اللي جنبه كمان يبص عليك
    }
  });

  function update(dt: number, px: number, pz: number) {
    if (!(window as any).__started) return;
    bx = px; bz = pz;
    if (!building && groups.length < MAX_GROUPS) {
      building = true;
      spawn(px, pz).catch(() => { /* skip */ }).then(() => { building = false; });
    }
    for (let gi = groups.length - 1; gi >= 0; gi--) {
      const g = groups[gi];
      if (Math.hypot(g.x - px, g.z - pz) > FAR) { disposeGroup(g); groups.splice(gi, 1); continue; }
      g.st -= dt;
      if (g.st <= 0) { g.speaker = (g.speaker + 1 + (g.people.length > 2 && Math.random() < 0.5 ? 1 : 0)) % g.people.length; g.st = rnd(3, 5); }
      g.people.forEach((p: any, idx: number) => {
        const q = p.holder.position;
        if (p.hitT > 0) {
          p.hitT -= dt;
          if (p.hitT > 2.8) { faceTo(p, Math.atan2(bx - q.x, bz - q.z)); play(p, p.listen); return; }   // أول 0.8 ثانية: يبص عليك
          if (!p.reacted) {
            p.reacted = true;
            play(p, p.wave);
            const b = bubSrc.clone("bub");
            b.isVisible = true; b.billboardMode = 7; b.scaling.setAll(H * 0.55);
            p.bub = b;
            window.dispatchEvent(new CustomEvent("sky:angry", { detail: { female: p.female } }));
          }
          if (p.bub) p.bub.position.set(q.x, H * 1.25, q.z);
          if (p.hitT <= 0) {
            if (p.bub) { p.bub.dispose(); p.bub = null; }
            faceTo(p, p.face);
          }
          return;
        }
        if (p.alertT > 0) { p.alertT -= dt; faceTo(p, Math.atan2(bx - q.x, bz - q.z)); play(p, p.listen); if (p.alertT <= 0) faceTo(p, p.face); return; }
        play(p, idx === g.speaker ? p.talk : p.listen);
      });
    }
  }

  function collide(p: any, r: number) {
    for (const g of groups) {
      if (Math.abs(p.x - g.x) > 30 || Math.abs(p.z - g.z) > 30) continue;
      for (const q of g.people) {
        const pp = q.holder.position, rad = 0.22 * H + r * 0.5;
        const dx = p.x - pp.x, dz = p.z - pp.z, d = Math.hypot(dx, dz);
        if (d < rad && p.y < H + 0.3) { const k = rad / Math.max(d, 1e-3); p.x = pp.x + dx * k; p.z = pp.z + dz * k; }
      }
    }
  }
  return { update, collide };
}
