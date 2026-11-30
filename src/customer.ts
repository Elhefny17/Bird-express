import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, Vector3, SceneLoader, Ray } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { save } from "./save";
import { TEST_MODE } from "./storeData";
import { CELL } from "./layout";

const PAY = 50;                                        // أجر الرحلة
const PERSON_RATIO = 0.55;   // طول الزبون = نسبة من حجم الطائر المختار
const MIN_FIRST = 150, MAX_FIRST = 500;                // بُعد أول زبون عنك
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
  function showPay() {
    pay.innerHTML = "";
    const t = document.createElement("div");
    t.textContent = "💰 +" + PAY + " 🪙";
    const b = document.createElement("button");
    b.textContent = "📺 ×2  (+" + PAY + ")";
    b.style.cssText = "margin-top:10px;padding:10px 16px;font-size:18px;border-radius:12px;border:none;background:#ffb300;font-weight:bold";
    b.onclick = () => {
      if (!TEST_MODE) { t.textContent = "🔜"; return; }
      b.disabled = true; b.textContent = "📺 ...";
      window.setTimeout(() => { save.add(PAY); t.textContent = "💰 +" + PAY * 2 + " 🪙"; b.remove(); }, 2500);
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
      const r: any = await SceneLoader.ImportMeshAsync("", "/models/people/", file, scene);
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
      return { r, holder, h, cur: null, idle: fa(/idle|stand|breath/i), walk: fa(/walk/i) || fa(/run/i), sit: fa(/sit|ride|seat|horse/i) };
    } catch (e) { return null; }
  }
  function setAnim(kind: string) {
    if (!cust) return;
    const want = kind === "walk" ? cust.walk : kind === "sit" ? (cust.sit || cust.idle) : cust.idle;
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

  let st = "wait", waitT = 1.2, cust: any = null, markerP: any = null, markerD: any = null;
  let pick = new Vector3(), drop = new Vector3(), stableT = 0, walkT = 0, mT = 0, leaveT = 0;
  const leaveDir = new Vector3(), mStart = new Vector3(), mEnd = new Vector3();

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
    const c = await loadPerson(PERSON_RATIO * bk);
    if (!c) { st = "wait"; waitT = 3; return; }
    cust = c;
    pick = randRoad(bird.position.x, bird.position.z, MIN_FIRST, MAX_FIRST);
    drop = randRoad(pick.x, pick.z, MIN_TRIP, MAX_TRIP);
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
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = -1e9;
    const metas: any[] = [];
    bird.getChildMeshes(false).forEach((m: any) => {
      if (m.getTotalVertices() <= 0) return;
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox;
      const a = Vector3.TransformCoordinates(bb.minimumWorld, inv), b = Vector3.TransformCoordinates(bb.maximumWorld, inv);
      x0 = Math.min(x0, a.x, b.x); x1 = Math.max(x1, a.x, b.x);
      z0 = Math.min(z0, a.z, b.z); z1 = Math.max(z1, a.z, b.z);
      y1 = Math.max(y1, a.y, b.y);
      metas.push(m);
    });
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2 - 0.08 * (z1 - z0);
    let backY = y1;
    try {
      const org = Vector3.TransformCoordinates(new Vector3(cx, y1 + 2 * bk, cz), wm);
      const pk = scene.pickWithRay(new Ray(org, new Vector3(0, -1, 0), 8 * bk), (m: any) => metas.indexOf(m) >= 0);
      if (pk && pk.hit && pk.pickedPoint) backY = Vector3.TransformCoordinates(pk.pickedPoint, inv).y;
    } catch (e) { /* نستخدم الصندوق */ }
    return new Vector3(cx, backY - 0.5 * cust.h, cz);
  }

  function startMount(bird: TransformNode, bk: number) {
    bird.computeWorldMatrix(true);
    const inv = bird.getWorldMatrix().clone().invert();
    mStart.copyFrom(Vector3.TransformCoordinates(cust.holder.getAbsolutePosition(), inv));
    mEnd.copyFrom(seatLocal(bird, bk));
    cust.holder.parent = bird;
    cust.holder.position.copyFrom(mStart);
    cust.holder.rotation.set(0, PERSON_YAW, 0);
    if (markerP) { markerP.root.dispose(false, true); markerP = null; }
    mT = 0; st = "mount"; setAnim("idle");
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
    mapBox.style.display = "none";
    mT = 0; st = "dismount"; setAnim("idle");
  }

  function update(dt: number, bird: TransformNode, flying: boolean, bk: number, camAlpha: number, fh: number) {
    if (!(window as any).__started) return;
    if (st === "wait") { waitT -= dt; if (waitT <= 0 && people.length) startTrip(bird, bk); return; }
    if (st === "loading") return;
    const p = bird.position;
    const spd = (2.2 * cust.h) / 1.7;
    const h = cust.holder;

    if (st === "leave") {
      leaveT -= dt;
      h.position.addInPlace(leaveDir.scale(spd * dt));
      if (leaveT <= 0) { disposeCust(); st = "wait"; waitT = 2.5; }
      return;
    }
    if (st === "dismount") {
      mT += dt / 1.1;
      const t = Math.min(1, mT);
      h.position.set(
        mStart.x + (mEnd.x - mStart.x) * t,
        mStart.y + (mEnd.y - mStart.y) * t + Math.sin(Math.PI * t) * 0.7 * cust.h,
        mStart.z + (mEnd.z - mStart.z) * t);
      if (t >= 1) { st = "leave"; leaveT = 4.5; setAnim("walk"); save.add(PAY); showPay(); }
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
        setColor("#ff5a4d"); setAnim("sit"); stableT = 0; st = "drop";
      }
    }

    const R = Math.max(5, 1.2 * bk);
    const toPick = st === "pickup" || st === "walkto";
    const tgt = toPick ? pick : drop;
    const mk = toPick ? markerP : markerD;
    if (mk) mk.disc.scaling.set(2 * R, 1, 2 * R);
    const dist = Math.hypot(tgt.x - p.x, tgt.z - p.z);
    drawMap(p.x, p.z, camAlpha, fh, tgt.x, tgt.z);
    lab.textContent = Math.round(dist) + " m";
    const landed = !flying && p.y < Math.max(4, 1.5 * bk);

    if (st === "pickup") {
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

  return { update };
}
