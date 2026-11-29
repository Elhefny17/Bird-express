import { Scene, TransformNode, MeshBuilder, StandardMaterial, Color3, Vector3, SceneLoader } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { save } from "./save";
import { TEST_MODE } from "./storeData";
import { CELL } from "./layout";

const PAY = 50;                          // أجر الرحلة
const PERSON_H = 1.7;                    // طول الزبون بالمتر
const MIN_FIRST = 150, MAX_FIRST = 500;  // بُعد أول زبون عنك
const MIN_TRIP = 250, MAX_TRIP = 700;    // طول الرحلة
const BEAM_H = 140;

export function setupCustomers(scene: Scene) {
  let people: string[] = [];
  fetch("/models/manifest.json").then((r) => r.json()).then((m: any) => { people = (m.people || []) as string[]; }).catch(() => { /* skip */ });

  const hud = document.createElement("div");
  hud.style.cssText =
    "position:fixed;left:50%;top:calc(6px + env(safe-area-inset-top));transform:translateX(-50%);z-index:20;pointer-events:none;" +
    "display:none;text-align:center;color:#fff;font:bold 15px sans-serif;background:rgba(0,0,0,.5);border-radius:14px;" +
    "padding:2px 14px;border:2px solid #5dff7a";
  const arrow = document.createElement("div");
  arrow.textContent = "▲";
  arrow.style.cssText = "font-size:32px;line-height:34px;color:#5dff7a";
  const lab = document.createElement("div");
  hud.append(arrow, lab);
  document.body.appendChild(hud);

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

  function mkMarker(color: Color3) {
    const root = new TransformNode("mk", scene);
    const mk = (a: number) => {
      const m = new StandardMaterial("mkm", scene);
      m.disableLighting = true; m.emissiveColor = color; m.alpha = a;
      m.backFaceCulling = false; m.disableDepthWrite = true;
      return m;
    };
    const disc = MeshBuilder.CreateCylinder("mkd", { diameter: 1, height: 0.5, tessellation: 40 }, scene);
    disc.material = mk(0.4); disc.parent = root; disc.position.y = 0.25; disc.isPickable = false;
    const beam = MeshBuilder.CreateCylinder("mkb", { diameter: 1.5, height: BEAM_H, tessellation: 16 }, scene);
    beam.material = mk(0.2); beam.parent = root; beam.position.y = BEAM_H / 2; beam.isPickable = false;
    return { root, disc };
  }

  async function loadPerson(): Promise<any> {
    if (!people.length) return null;
    const rel = people[Math.floor(Math.random() * people.length)];
    const file = encodeURIComponent(rel.split("/").pop() as string);
    try {
      const r: any = await SceneLoader.ImportMeshAsync("", "/models/people/", file, scene);
      const root = r.meshes[0];
      root.computeWorldMatrix(true);
      let b = root.getHierarchyBoundingVectors(true);
      const size = b.max.subtract(b.min);
      root.scaling.scaleInPlace(PERSON_H / Math.max(size.y, 0.001));
      root.computeWorldMatrix(true);
      b = root.getHierarchyBoundingVectors(true);
      root.position.y -= b.min.y;
      const holder = new TransformNode("cust", scene);
      root.parent = holder;
      r.animationGroups.forEach((g: any) => g.stop());
      const fa = (re: RegExp) => r.animationGroups.find((g: any) => re.test(g.name));
      return { r, holder, idle: fa(/idle|stand|breath/i), walk: fa(/walk/i) || fa(/run/i) };
    } catch (e) { return null; }
  }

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
  let pick = new Vector3(), drop = new Vector3(), boardT = 0, leaveT = 0;
  const leaveDir = new Vector3();

  function disposeCust() {
    if (!cust) return;
    try {
      cust.r.animationGroups.forEach((g: any) => g.dispose());
      cust.r.skeletons.forEach((s: any) => s.dispose());
      cust.r.meshes.forEach((m: any) => m.dispose(false, true));
      cust.holder.dispose();
    } catch (e) { /* skip */ }
    cust = null;
  }
  function setHud(color: string) { arrow.style.color = color; hud.style.borderColor = color; hud.style.display = "block"; }

  async function startTrip(bird: TransformNode) {
    st = "loading";
    const c = await loadPerson();
    if (!c) { st = "wait"; waitT = 3; return; }
    cust = c;
    pick = randRoad(bird.position.x, bird.position.z, MIN_FIRST, MAX_FIRST);
    drop = randRoad(pick.x, pick.z, MIN_TRIP, MAX_TRIP);
    c.holder.position.set(pick.x, 0, pick.z);
    if (c.idle) c.idle.start(true);
    markerP = mkMarker(new Color3(0.2, 1, 0.3));
    markerP.root.position.set(pick.x, 0, pick.z);
    boardT = 0; st = "pickup";
    setHud("#5dff7a");
  }

  function board(bird: TransformNode, bk: number) {
    let top = 0;
    bird.getChildMeshes(false).forEach((m: any) => {
      if (m.getTotalVertices() > 0) { m.computeWorldMatrix(true); top = Math.max(top, m.getBoundingInfo().boundingBox.maximumWorld.y); }
    });
    const seatY = Math.max(0.4 * bk, (top - bird.position.y) * 0.9);
    cust.holder.parent = bird;
    cust.holder.position.set(0, seatY, -0.05 * bk);
    cust.holder.rotation.set(0, 0, 0);
    if (markerP) { markerP.root.dispose(false, true); markerP = null; }
    markerD = mkMarker(new Color3(1, 0.25, 0.2));
    markerD.root.position.set(drop.x, 0, drop.z);
    st = "drop"; boardT = 0;
    setHud("#ff5a4d");
  }

  function dropOff(bird: TransformNode) {
    const h = cust.holder;
    h.parent = null;
    const fh = bird.rotation.y;
    const side = new Vector3(Math.cos(fh), 0, -Math.sin(fh));
    h.position.set(bird.position.x + side.x * 3.5, bird.position.y, bird.position.z + side.z * 3.5);
    h.rotation.set(0, Math.atan2(side.x, side.z), 0);
    leaveDir.copyFrom(side);
    if (cust.walk) { if (cust.idle) cust.idle.stop(); cust.walk.start(true); }
    if (markerD) { markerD.root.dispose(false, true); markerD = null; }
    leaveT = 3.5; st = "leave";
    hud.style.display = "none";
    save.add(PAY);
    showPay();
  }

  function update(dt: number, bird: TransformNode, flying: boolean, bk: number, camAlpha: number) {
    if (!(window as any).__started) return;
    if (st === "wait") { waitT -= dt; if (waitT <= 0 && people.length) startTrip(bird); return; }
    if (st === "loading") return;
    if (st === "leave") {
      leaveT -= dt;
      cust.holder.position.addInPlace(leaveDir.scale(1.5 * dt));
      if (leaveT <= 0) { disposeCust(); st = "wait"; waitT = 2.5; }
      return;
    }
    const R = Math.max(9, 2.2 * bk);
    const p = bird.position;
    const tgt = st === "pickup" ? pick : drop;
    const mk = st === "pickup" ? markerP : markerD;
    if (mk) mk.disc.scaling.set(2 * R, 1, 2 * R);
    const dx = tgt.x - p.x, dz = tgt.z - p.z, dist = Math.hypot(dx, dz);
    const fx = -Math.cos(camAlpha), fz = -Math.sin(camAlpha);
    const sx = dx * fz + dz * -fx, su = dx * fx + dz * fz;
    arrow.style.transform = "rotate(" + (Math.atan2(sx, su) * 180) / Math.PI + "deg)";
    lab.textContent = Math.round(dist) + " m";
    if (!flying && dist < R && p.y < Math.max(4, 1.5 * bk)) {
      boardT += dt;
      if (boardT > 0.5) { boardT = 0; if (st === "pickup") board(bird, bk); else dropOff(bird); }
    } else boardT = 0;
  }

  return { update };
}
