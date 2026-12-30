import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, Vector3, SceneLoader, Ray, Space, Quaternion } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { save } from "./save";
import { TEST_MODE } from "./storeData";
import { CELL, districtOf, SIDE, ASPH } from "./layout";

const PAY = 50;   // FARE_BY_HEARTS
const fareNow = () => Math.max(1, Math.min(5, (window as any).__hearts ?? 5)) * (PAY / 5);                                        // أجر الرحلة
const PERSON_RATIO = 0.55;   // طول الزبون = نسبة من حجم الطائر المختار
const PERSON_H_MAX = 7.5;   // أقصى طول للزبون (حجمه مع التنين)
const PERSON_VS_BIRD = 1.15;   // طول الزبون = نسبة من حجم الطائر (بحد أقصى PERSON_H_MAX)
const MIN_FIRST = 150, MAX_FIRST = 650;                // بُعد أول زبون عنك
const MIN_TRIP = 1250, MAX_TRIP = 3500;                // طول الرحلة
const BEAM_H = 160;
const PERSON_YAW = -Math.PI / 2;   // لو الزبون متجه غلط جرّب 0 أو Math.PI أو Math.PI / 2
const MAP_R = 360;                                     // نصف قطر الخريطة بالمتر
const W = 124;                                         // حجم الخريطة بالبكسل
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function setupCustomers(scene: Scene) {
  let people: string[] = [];
  fetch("/models/manifest.json").then((r) => r.json()).then((m: any) => { people = (m.people || []) as string[]; }).catch(() => { /* skip */ });

  // ---------- الخريطة ----------
  const mapBox = document.createElement("div");
  mapBox.style.cssText = "position:fixed;right:76px;top:calc(6px + env(safe-area-inset-top));width:" + W + "px;z-index:20;pointer-events:none;display:none;text-align:center";
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = W;
  cv.style.cssText = "display:block;width:" + W + "px;height:" + W + "px;border-radius:50%;border:3px solid #5dff7a;box-sizing:border-box";
  const lab = document.createElement("div");
  lab.style.cssText = "margin-top:3px;color:#fff;font:bold 14px sans-serif;background:rgba(0,0,0,.55);border-radius:10px;padding:1px 8px;display:inline-block";
  mapBox.append(cv, lab);
  document.body.appendChild(mapBox);
  const g = cv.getContext("2d") as any;
  let tgtColor = "#5dff7a";

  function drawMap(px: number, pz: number, camAlpha: number, fh: number, tx: number, tz: number) {
    const C = W / 2, S = (C - 3) / MAP_R;
    const fx = -Math.cos(camAlpha), fz = -Math.sin(camAlpha);
    const proj = (x: number, z: number): [number, number] => {
      const dx = x - px, dz = z - pz;
      return [C + (dx * fz - dz * fx) * S, C - (dx * fx + dz * fz) * S];
    };
    g.clearRect(0, 0, W, W);
    g.save();
    g.beginPath(); g.arc(C, C, C - 2, 0, 6.283); g.clip();
    g.fillStyle = "rgba(24,34,46,0.88)"; g.fillRect(0, 0, W, W);
    g.strokeStyle = "rgba(190,200,210,0.35)"; g.lineWidth = 2;
    const rr = MAP_R * 1.5;
    const i0 = Math.floor((px - rr) / CELL - 0.5), i1 = Math.ceil((px + rr) / CELL - 0.5);
    for (let i = i0; i <= i1; i++) {
      const X = (i + 0.5) * CELL, a = proj(X, pz - rr), b = proj(X, pz + rr);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    const j0 = Math.floor((pz - rr) / CELL - 0.5), j1 = Math.ceil((pz + rr) / CELL - 0.5);
    for (let j = j0; j <= j1; j++) {
      const Z = (j + 0.5) * CELL, a = proj(px - rr, Z), b = proj(px + rr, Z);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    const t = proj(tx, tz);
    let bx = t[0], by = t[1];
    const ex = bx - C, ey = by - C, dm = Math.hypot(ex, ey), lim = C - 9, far = dm > lim;
    if (far) { bx = C + (ex / dm) * lim; by = C + (ey / dm) * lim; }
    g.fillStyle = tgtColor; g.strokeStyle = "#fff"; g.lineWidth = 2;
    g.beginPath(); g.arc(bx, by, far ? 6 : 8, 0, 6.283); g.fill(); g.stroke();
    if (!far) { g.strokeStyle = tgtColor; g.beginPath(); g.arc(bx, by, 14, 0, 6.283); g.stroke(); }
    const hp = (window as any).__homePos;
    if (hp) {
      const q = proj(hp.x, hp.z), ax = q[0] - C, ay = q[1] - C, am = Math.hypot(ax, ay) || 1, edge = C - 22;
      const hx = am > edge ? C + (ax / am) * edge : q[0], hy = am > edge ? C + (ay / am) * edge : q[1];
      if (am > edge) {
        g.save(); g.translate(C + (ax / am) * (C - 8), C + (ay / am) * (C - 8)); g.rotate(Math.atan2(ay, ax));
        g.fillStyle = "#ffa51f"; g.beginPath(); g.moveTo(7, 0); g.lineTo(-4, -6); g.lineTo(-4, 6); g.fill(); g.restore();
      }
      g.font = "15px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("🏠", hx, hy);
    }
    g.restore();
    const hx = Math.sin(fh), hz = Math.cos(fh);
    const ang = Math.atan2(hx * fz - hz * fx, hx * fx + hz * fz);
    g.save(); g.translate(C, C); g.rotate(ang);
    g.lineCap = "round"; g.strokeStyle = "#fff"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 9); g.lineTo(0, -5); g.stroke();                        // العمود
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 9); g.lineTo(-5, 14); g.moveTo(0, 9); g.lineTo(5, 14); g.stroke();   // الذيل
    g.fillStyle = "#fff"; g.strokeStyle = "#101820"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -15); g.lineTo(8, -3); g.lineTo(-8, -3); g.closePath(); g.fill(); g.stroke();   // الراس
    g.restore();
  }
  function setColor(c: string) { tgtColor = c; cv.style.borderColor = c; }

  // ---------- رسالة الأجر ----------
  const pay = document.createElement("div");
  pay.style.cssText =
    "position:fixed;left:50%;top:30%;transform:translateX(-50%);z-index:25;display:none;text-align:center;color:#fff;" +
    "font:bold 22px sans-serif;background:rgba(0,0,0,.75);border-radius:16px;padding:14px 22px;border:2px solid #ffd54f";
  document.body.appendChild(pay);
  let payTimer: number | undefined;
  function showPay(fare: number) {
    pay.innerHTML = "";
    const t = document.createElement("div");
    t.textContent = "💰 +" + fare + " 🪙";
    const b = document.createElement("button");
    b.textContent = "📺 ×2  (+" + fare + ")";
    b.style.cssText = "margin-top:10px;padding:10px 16px;font-size:18px;border-radius:12px;border:none;background:#ffb300;font-weight:bold";
    b.onclick = () => {
      if (!TEST_MODE) { t.textContent = "🔜"; return; }
      b.disabled = true; b.textContent = "📺 ...";
      window.setTimeout(() => { save.add(fare); t.textContent = "💰 +" + fare * 2 + " 🪙"; b.remove(); }, 2500);
    };
    pay.append(t, b);
    pay.style.display = "block";
    window.clearTimeout(payTimer);
    payTimer = window.setTimeout(() => { pay.style.display = "none"; }, 7000);
  }

  // ---------- العلامات ----------
  function mkMarker(color: Color3) {
    const root = new TransformNode("mk", scene);
    const mk = (a: number) => {
      const m = new StandardMaterial("mkm", scene);
      m.disableLighting = true; m.emissiveColor = color; m.alpha = a;
      m.backFaceCulling = false; m.disableDepthWrite = true; m.fogEnabled = false;
      return m;
    };
    const disc = MeshBuilder.CreateCylinder("mkd", { diameter: 1, height: 0.5, tessellation: 40 }, scene);
    disc.material = mk(0.4); disc.parent = root; disc.position.y = 0.25; disc.isPickable = false;
    const beam = MeshBuilder.CreateCylinder("mkb", { diameter: 1.5, height: BEAM_H, tessellation: 16 }, scene);
    beam.material = mk(0.22); beam.parent = root; beam.position.y = BEAM_H / 2; beam.isPickable = false;
    return { root, disc };
  }

  // ---------- الزبون ----------
  async function loadPerson(h: number): Promise<any> {
    if (!people.length) return null;
    const rel = people[Math.floor(Math.random() * people.length)];
    const file = encodeURIComponent(rel.split("/").pop() as string);
    try {
      (window as any).__urgent = true;
      const job = SceneLoader.ImportMeshAsync("", "/models/people/", file, scene);
      (window as any).__urgent = false;
      const r: any = await job;
      const root = r.meshes[0];
      root.computeWorldMatrix(true);
      let b = root.getHierarchyBoundingVectors(true);
      const size = b.max.subtract(b.min);
      root.scaling.scaleInPlace(h / Math.max(size.y, 0.001));
      root.computeWorldMatrix(true);
      b = root.getHierarchyBoundingVectors(true);
      root.position.y -= b.min.y;
      const holder = new TransformNode("cust", scene);
      root.parent = holder;
      r.animationGroups.forEach((a: any) => a.stop());
      const fa = (re: RegExp) => r.animationGroups.find((a: any) => re.test(a.name));
      return { r, holder, h, cur: null, idle: fa(/idle|stand|breath/i), walk: fa(/walk/i) || fa(/run/i), female: /wom|girl|lady|female/i.test(rel), sit: fa(/sit|ride|seat|horse/i), wave: fa(/wave|hello|greet/i) || fa(/happy|handshake|jump|cheer/i) };
    } catch (e) { return null; }
  }
  function setAnim(kind: string) {
    if (!cust) return;
    const want = kind === "walk" ? cust.walk : kind === "sit" ? (cust.sit || cust.idle) : kind === "wave" ? (cust.wave || cust.idle) : cust.idle;
    if (cust.cur === want) return;
    if (cust.cur) cust.cur.stop();
    if (want) want.start(true);
    cust.cur = want;
  }
  function faceTo(h: TransformNode, dx: number, dz: number) { h.rotation.y = Math.atan2(dx, dz) + PERSON_YAW; }

  function randRoad(cx: number, cz: number, minD: number, maxD: number): Vector3 {
    for (let t = 0; t < 40; t++) {
      const di = Math.round((Math.random() * 2 - 1) * (maxD / CELL)), dj = Math.round((Math.random() * 2 - 1) * (maxD / CELL));
      const i = Math.round(cx / CELL) + di, j = Math.round(cz / CELL) + dj;
      const ax = Math.random() < 0.5;
      const x = ax ? (i + 0.5) * CELL : i * CELL + (Math.random() - 0.5) * 60;
      const z = ax ? j * CELL + (Math.random() - 0.5) * 60 : (j + 0.5) * CELL;
      const d = Math.hypot(x - cx, z - cz);
      if (d >= minD && d <= maxD) return new Vector3(x, 0, z);
    }
    return new Vector3(cx + minD, 0, cz);
  }

  // يحوّل نقطة على منتصف الشارع لنقطة على الرصيف (جنب البلوك)
  function toSidewalk(v: Vector3): Vector3 {
    const off = ASPH / 2 + SIDE / 2;
    const rz = (Math.round(v.z / CELL - 0.5) + 0.5) * CELL;
    const rx = (Math.round(v.x / CELL - 0.5) + 0.5) * CELL;
    const side = Math.random() < 0.5 ? -off : off;
    if (Math.abs(v.z - rz) < Math.abs(v.x - rx)) return new Vector3(v.x, 0, rz + side);
    return new Vector3(rx + side, 0, v.z);
  }


  // أماكن معروفة: [اسم النوع في المدينة، الرمز، الوزن]
  const POI: Array<[string, string, number]> = [["funfair", "🎡", 3], ["stadium", "🏟️", 3], ["pool", "🏊", 3], ["lake", "🌊", 2], ["park", "🌳", 1], ["farm", "🌾", 2], ["downtown", "🏙️", 1]];
  function poiPoint(cx: number, cz: number, minD: number, maxD: number): { v: Vector3; k: string } {
    const ci = Math.round(cx / CELL), cj = Math.round(cz / CELL), n = Math.ceil(maxD / CELL);
    const found: Record<string, Array<[number, number]>> = {};
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const d = Math.hypot(i * CELL - cx, j * CELL - cz);
      if (d < minD || d > maxD) continue;
      const k = districtOf(i, j) as string;
      if (!POI.some((p) => p[0] === k)) continue;
      (found[k] = found[k] || []).push([i, j]);
    }
    const kinds = POI.filter((p) => found[p[0]] && found[p[0]].length);
    if (kinds.length && Math.random() < 0.9) {
      let tot = 0;
      kinds.forEach((p) => { tot += p[2]; });
      let r = Math.random() * tot, pk = kinds[0];
      for (const p of kinds) { r -= p[2]; if (r <= 0) { pk = p; break; } }
      const arr = found[pk[0]];
      const cell = arr[Math.floor(Math.random() * arr.length)];
      return { v: new Vector3(cell[0] * CELL + (Math.random() - 0.5) * 30, 0, cell[1] * CELL + CELL / 2), k: pk[1] };
    }
    return { v: randRoad(cx, cz, minD, maxD), k: "📍" };
  }


  let facingOff = 0;
  let st = "wait", waitT = 1.2, cust: any = null, markerP: any = null, markerD: any = null;
  let pick = new Vector3(), drop = new Vector3(), stableT = 0, walkT = 0, mT = 0, leaveT = 0;
  let pickKind = "📍", dropKind = "📍";
  const leaveDir = new Vector3(), mStart = new Vector3(), mEnd = new Vector3();
  let byeT = 0;
  let reactT = 0, reacted = true;
  window.addEventListener("sky:egghit", (e: any) => {
    if (!cust || !e || !e.detail || reactT > 0) return;
    if (st !== "pickup" && st !== "walkto" && st !== "bye" && st !== "leave") return;
    const q = cust.holder.position;
    if (Math.hypot(q.x - e.detail.x, q.z - e.detail.z) < 5) { reactT = 3.6; reacted = false; }
  });

  function disposeCust() {
    if (!cust) return;
    try {
      cust.r.animationGroups.forEach((a: any) => a.dispose());
      cust.r.skeletons.forEach((s: any) => s.dispose());
      cust.r.meshes.forEach((m: any) => m.dispose(false, true));
      cust.holder.dispose();
    } catch (e) { /* skip */ }
    cust = null;
  }

  async function startTrip(bird: TransformNode, bk: number) {
    st = "loading";
    const c = await loadPerson(Math.min(PERSON_H_MAX, PERSON_VS_BIRD * bk));
    if (!c) { st = "wait"; waitT = 3; return; }
    cust = c;
    const pa = poiPoint(bird.position.x, bird.position.z, MIN_FIRST, MAX_FIRST);
    pick = toSidewalk(pa.v); pickKind = pa.k;
    const pb = poiPoint(pick.x, pick.z, MIN_TRIP, MAX_TRIP);
    drop = toSidewalk(pb.v); dropKind = pb.k;
    c.holder.position.set(pick.x, 0, pick.z);
    setAnim("idle");
    markerP = mkMarker(new Color3(0.2, 1, 0.3));
    markerP.root.position.set(pick.x, 0, pick.z);
    stableT = 0; st = "pickup";
    setColor("#5dff7a"); mapBox.style.display = "block";
  }

  function seatLocal(bird: TransformNode, bk: number): Vector3 {
    bird.computeWorldMatrix(true);
    const wm = bird.getWorldMatrix();
    const inv = wm.clone().invert();
    const metas: any[] = [];
    const xs: number[] = [];
    let sx = 0, sz = 0, cnt = 0, y1 = -1e9, y0 = 1e9;
    const v = new Vector3();
    bird.getChildMeshes(false).forEach((m: any) => {
      if (m.getTotalVertices() <= 0) return;
      m.computeWorldMatrix(true);
      metas.push(m);
      const pos = m.getVerticesData("position");
      if (!pos) return;
      const mw = m.getWorldMatrix();
      const step = Math.max(1, Math.floor(pos.length / 3 / 500));
      for (let i = 0; i < pos.length; i += 3 * step) {
        Vector3.TransformCoordinatesFromFloatsToRef(pos[i], pos[i + 1], pos[i + 2], mw, v);
        Vector3.TransformCoordinatesToRef(v, inv, v);
        sx += v.x; sz += v.z; cnt++; xs.push(Math.abs(v.x));
        if (v.y > y1) y1 = v.y;
        if (v.y < y0) y0 = v.y;
      }
    });
    const cx = cnt ? sx / cnt : 0, cz = cnt ? sz / cnt : 0;
    xs.sort((a, b) => a - b);
    const halfW = xs.length ? xs[Math.floor(xs.length * 0.4)] : 0.3 * bk;
    let backY = y1;
    try {
      const org = Vector3.TransformCoordinates(new Vector3(cx, y1 + 2 * bk, cz), wm);
      const pk = scene.pickWithRay(new Ray(org, new Vector3(0, -1, 0), 8 * bk), (m: any) => metas.indexOf(m) >= 0);
      if (pk && pk.hit && pk.pickedPoint) backY = Vector3.TransformCoordinates(pk.pickedPoint, inv).y;
    } catch (e) { /* نستخدم أعلى نقطة */ }
    cust.body = { halfW, backY, bottomY: y0 };
    return new Vector3(cx, y0 + 0.35 * Math.max(0.1, backY - y0), cz);
  }

  function ridePose(bird: TransformNode, fh: number) {
    try {
      if (!cust) return;
      cust.r.animationGroups.forEach((a: any) => a.stop());
      cust.cur = null;
      const sk = cust.r.skeletons[0];
      if (!sk) return;
      const F = new Vector3(Math.sin(fh), 0, Math.cos(fh));
      const R = new Vector3(F.z, 0, -F.x);
      cust.holder.computeWorldMatrix(true);
      const tn = (b: any) => b.getTransformNode();
      const thighs = sk.bones.filter((b: any) => tn(b) && /up.?leg|thigh|upper.?leg/i.test(b.name) && !/twist|roll|foot|toe/i.test(b.name));
      if (thighs.length < 2) return;
      const a0 = tn(thighs[0]), a1 = tn(thighs[1]);
      const mid = a0.getAbsolutePosition().add(a1.getAbsolutePosition()).scale(0.5);
      const legLen = 0.47 * cust.h;
      const lat = Math.max(cust.body ? cust.body.halfW * 1.15 + 0.06 * cust.h : 0.1 * cust.h, 0.1 * cust.h);
      const th = Math.asin(Math.min(0.85, lat / legLen));
      [thighs[0], thighs[1]].forEach((b: any) => {
        const n = tn(b);
        const side = Vector3.Dot(n.getAbsolutePosition().subtract(mid), R) >= 0 ? 1 : -1;
        if (!n.rotationQuaternion) n.rotationQuaternion = Quaternion.FromEulerVector(n.rotation);
        const q0 = n.rotationQuaternion.clone();
        let bestQ = q0, bestE = 1e9;
        const kb = (b.children || []).find((x: any) => tn(x));
        for (const sp of [-1, 1]) {
          n.rotationQuaternion = q0.clone();
          n.rotate(F, side * sp * th, Space.WORLD);
          n.computeWorldMatrix(true);
          if (!kb) { bestQ = n.rotationQuaternion.clone(); break; }
          const kn = tn(kb);
          kn.computeWorldMatrix(true);
          const d = kn.getAbsolutePosition().subtract(n.getAbsolutePosition());
          d.normalize();
          const e = Math.abs(Vector3.Dot(d, R) * side - Math.sin(th)) + Math.abs(d.y + Math.cos(th));
          if (e < bestE) { bestE = e; bestQ = n.rotationQuaternion.clone(); }
        }
        n.rotationQuaternion = bestQ;
      });
    } catch (e) { /* نسيب الوضعية زي ما هي */ }
  }

  function startMount(bird: TransformNode, bk: number) {
    bird.computeWorldMatrix(true);
    const inv = bird.getWorldMatrix().clone().invert();
    mStart.copyFrom(Vector3.TransformCoordinates(cust.holder.getAbsolutePosition(), inv));
    mEnd.copyFrom(seatLocal(bird, bk));
    cust.holder.parent = bird;
    cust.holder.position.copyFrom(mStart);
    cust.holder.rotation.set(0, PERSON_YAW + facingOff, 0);
    if (markerP) { markerP.root.dispose(false, true); markerP = null; }
    mT = 0; st = "mount"; setAnim("idle"); window.dispatchEvent(new Event("sky:pickup"));
  }

  function startDismount(bird: TransformNode, bk: number) {
    const h = cust.holder;
    const w = h.getAbsolutePosition().clone();
    h.parent = null;
    h.position.copyFrom(w);
    h.rotation.set(0, 0, 0);
    const fh = bird.rotation.y;
    leaveDir.set(Math.cos(fh), 0, -Math.sin(fh));
    mStart.copyFrom(w);
    mEnd.set(bird.position.x + leaveDir.x * 0.6 * bk, bird.position.y, bird.position.z + leaveDir.z * 0.6 * bk);
    faceTo(h, leaveDir.x, leaveDir.z);
    if (markerD) { markerD.root.dispose(false, true); markerD = null; }
    /* الخريطة ثابتة */
    mT = 0; st = "dismount"; setAnim("idle");
  }

  function update(dt: number, bird: TransformNode, flying: boolean, bk: number, camAlpha: number, fh: number) {
    if (!(window as any).__started) return;
    mapBox.style.display = "block";
    facingOff = bird.rotation.y - fh;
    (window as any).__trip = st === "drop" ? drop : null;   // وجهة الزبون
    if (st === "wait") { drawMap(bird.position.x, bird.position.z, camAlpha, fh, bird.position.x, bird.position.z); waitT -= dt; if (waitT <= 0 && people.length) startTrip(bird, bk); return; }
    if (st === "loading") return;
    const p = bird.position;
    const spd = (2.2 * cust.h) / 1.7;
    const h = cust.holder;

    if (reactT > 0 && (st === "pickup" || st === "walkto" || st === "bye" || st === "leave")) {
      reactT -= dt;
      faceTo(h, p.x - h.position.x, p.z - h.position.z);
      if (reactT > 3.2) setAnim("idle");
      else if (!reacted) { reacted = true; setAnim("wave"); window.dispatchEvent(new CustomEvent("sky:angry", { detail: { female: !!cust.female } })); }
      if (reactT <= 0) setAnim(st === "walkto" || st === "leave" ? "walk" : "idle");
      return;
    }
    if (st === "bye") {
      byeT -= dt;
      faceTo(h, p.x - h.position.x, p.z - h.position.z);
      if (byeT <= 0) { st = "leave"; leaveT = 4.5; faceTo(h, leaveDir.x, leaveDir.z); setAnim("walk"); }
      return;
    }
    if (st === "leave") {
      drawMap(p.x, p.z, camAlpha, fh, p.x, p.z);
      leaveT -= dt;
      h.position.addInPlace(leaveDir.scale(spd * dt));
      if (leaveT <= 0) { disposeCust(); st = "wait"; waitT = 2.5; }
      return;
    }
    if (st === "dismount") {
      drawMap(p.x, p.z, camAlpha, fh, p.x, p.z);
      mT += dt / 1.1;
      const t = Math.min(1, mT);
      h.position.set(
        mStart.x + (mEnd.x - mStart.x) * t,
        mStart.y + (mEnd.y - mStart.y) * t + Math.sin(Math.PI * t) * 0.7 * cust.h,
        mStart.z + (mEnd.z - mStart.z) * t);
      if (t >= 1) { st = "bye"; byeT = 2.6; setAnim("wave"); const fare = fareNow(); save.add(fare); showPay(fare); window.dispatchEvent(new Event("sky:dropoff")); }
      return;
    }
    if (st === "mount") {
      mT += dt / 1.1;
      const t = Math.min(1, mT);
      h.position.set(
        mStart.x + (mEnd.x - mStart.x) * t,
        mStart.y + (mEnd.y - mStart.y) * t + Math.sin(Math.PI * t) * 0.7 * cust.h,
        mStart.z + (mEnd.z - mStart.z) * t);
      if (t >= 1) {
        h.position.copyFrom(mEnd);
        markerD = mkMarker(new Color3(1, 0.25, 0.2));
        markerD.root.position.set(drop.x, 0, drop.z);
        setColor("#ff5a4d"); setAnim("sit"); if (!cust.sit) ridePose(bird, fh); stableT = 0; st = "drop";
      }
    }

    const R = Math.max(5, 1.2 * bk);
    const toPick = st === "pickup" || st === "walkto";
    const tgt = toPick ? pick : drop;
    const mk = toPick ? markerP : markerD;
    if (mk) mk.disc.scaling.set(2 * R, 1, 2 * R);
    const dist = Math.hypot(tgt.x - p.x, tgt.z - p.z);
    drawMap(p.x, p.z, camAlpha, fh, tgt.x, tgt.z);
    lab.textContent = (toPick ? pickKind : dropKind) + " " + Math.round(dist) + " m";
    const landed = !flying && p.y < Math.max(4, 1.5 * bk);

    if (st === "pickup") {
      if (dist < 110) { setAnim("wave"); faceTo(h, p.x - h.position.x, p.z - h.position.z); } else setAnim("idle");
      if (landed && dist < R) { stableT += dt; if (stableT > 0.4) { st = "walkto"; walkT = 0; setAnim("walk"); } } else stableT = 0;
    } else if (st === "walkto") {
      walkT += dt;
      if (!landed) { st = "pickup"; stableT = 0; setAnim("idle"); return; }
      const fy = bird.rotation.y;
      const tx = p.x + Math.cos(fy) * 0.6 * bk, tz = p.z - Math.sin(fy) * 0.6 * bk;
      const dx = tx - h.position.x, dz = tz - h.position.z, d = Math.hypot(dx, dz);
      faceTo(h, dx, dz);
      if (d < Math.max(0.5, 0.25 * cust.h) || walkT > 10) startMount(bird, bk);
      else { h.position.x += (dx / d) * spd * dt; h.position.z += (dz / d) * spd * dt; }
    } else if (st === "drop") {
      if (landed && dist < R) { stableT += dt; if (stableT > 0.4) startDismount(bird, bk); } else stableT = 0;
    }
  }

  (window as any).__cust = () => (cust ? cust.holder : null);
  return { update };
}
