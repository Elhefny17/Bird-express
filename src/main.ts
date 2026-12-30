import { attachLoading } from "./loading";
import "./loadqueue";
import {
  Engine, Scene, ArcRotateCamera, HemisphericLight, MeshBuilder, Vector3,
  Color3, Color4, StandardMaterial, SceneLoader, TransformNode, DynamicTexture,
  AnimationGroup, Quaternion, Space,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { setupSky } from "./sky";
import { showMenu } from "./menu";
import { setupCity } from "./city";
import { setupNature } from "./nature";
import { setupFarGround } from "./farground";
import { setupBurnAll } from "./burnall";
import { setupEggStick } from "./eggstick";
import { setupCoinPlus } from "./coinplus";
import { makeSplat } from "./eggsplat";
import { setupReactor } from "./reactor";
import { setupHover } from "./hover";
import { setupChatters } from "./chatters";
import { setupAim } from "./aim";
import { setupSound } from "./sound";
import { setupVenues } from "./venues";
import { roofTop, resolve as resolveRoofs } from "./roofs";
import { setupMonorail } from "./monorail";
import { pickAnim } from "./anim";
import { setupFlocks } from "./flocks";
import { setupSkyTraffic } from "./skytraffic";
import { setupAnimals } from "./animals";
import { setupTraffic } from "./traffic";
import { setupCustomers } from "./customer";
import { setupSectors } from "./sectors";
import { setupNeeds } from "./needs";
import { setupCrowd } from "./crowd";
import { createDragonFire } from "./fire";
import { createBurn } from "./burn";
import { BIRDS } from "./storeData";
import { save } from "./save";
import * as LAYOUT from "./layout";
import { setupClouds } from "./clouds";

const FILE = "pigeon.glb";
const BIRD_SIZE = 3.4;   // طول الطائر بالمتر (الزبون 1.7 متر)
const BIRD_MUL: Record<string, number> = { pigeon: 1, "homing-pigeon": 1, ostrich1: 1.8, ostrich2: 1.8, sparrow: 0.6, robin: 0.6, crow: 1.1, owl: 1.2, kingfisher: 0.6, duck: 1.2, parrot: 0.9, falcon: 1.1, eagle: 1.6, dragon: 4 };   // حجم كل طائر نسبة للحمامة
let bk = BIRD_SIZE;
const CAM_DIST = 2.6;   // بُعد الكاميرا عن الطائر (مضروب في حجمه)
const CAM_AHEAD = 0.3;  // الكاميرا بتبص قدّام الطائر (يظهر الشارع والعمارات)
const LAND_ZOOM = 0.8;  // تقريب الشاشة العرضية (1 = بدون تقريب)
let FACING_OFFSET = 0;
const WALK_SPEED = 2.5;
const RUN_SPEED = 6.5;
const RUN_THRESHOLD = 0.55; // كام لازم تدفع العصا عشان تجري

const FLY_SPEED = 70;
const CLIMB_MAX = 60;
const DIVE_MAX = 55;
const SINK_RATE = 8;
const TAKEOFF_PUSH = 0.3;
const TURN_RATE = 2.0;
const MAX_ALT = 2000;
const FLAP_AXIS = new Vector3(0, 0, 1); // لو الجناحين بيتحركوا غلط جرّب (1,0,0) أو (0,1,0)
const FLAP_AMP = 1.1;
const FLAP_FREQ = 10;
const SPREAD_FACTOR = 1.6; // 1 = جناحين مفرودين لجنب بالكامل
const FLAP_UP = -1;       // لو الرفرفة معكوسة خليها -1
const TILT_RANGE = 30;      // درجات الإمالة للوصول لأقصى لف
const TILT_DEADZONE = 0.12; // منطقة ثابتة حوالين الصفر

function loadNum(key: string, def: number): number {
  try {
    const v = localStorage.getItem(key);
    return v === null ? def : parseFloat(v);
  } catch (_) { return def; }
}
function saveNum(key: string, v: number) {
  try { localStorage.setItem(key, String(v)); } catch (_) { /* ignore */ }
}
let dragSign = loadNum("dragSign", -1);
let tiltSign = loadNum("tiltSign", /iPhone|iPad|iPod/i.test(navigator.userAgent) ? -1 : 1);

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.53, 0.81, 0.92, 1);
const sky = setupSky(scene);
const city = setupCity(scene);
(window as any).__groundY = (x: number, z: number) => (city as any).groundY(x, z);
let roofRef = 0;   // ارتفاع الطائر في الفريم اللي فات (للأسطح المتحركة)
const _gy0 = city.groundY;
(city as any).groundY = (x: number, z: number) => Math.max(_gy0(x, z), roofTop(x, z, roofRef));
const cloudsLayer = setupClouds(scene);
showMenu((m) => sky.setMode(m));

const birdNode = new TransformNode("bird", scene);
birdNode.position.set(16, 0, 4);
const camTarget = new TransformNode("camTarget", scene);
camTarget.position.y = 0.5;

const camera = new ArcRotateCamera("cam", -Math.PI / 2, 0.95, 2.5, Vector3.Zero(), scene);
camera.minZ = 0.3;
camera.maxZ = 45000;
camera.lockedTarget = camTarget;

// أرض مربعات مؤقتة بتتحرك مع الطائر
const ground = MeshBuilder.CreateDisc("ground", { radius: 15000, tessellation: 96 }, scene);
ground.rotation.x = Math.PI / 2;
const gm = new StandardMaterial("gm", scene);
const tex = new DynamicTexture("chk", 256, scene, true);
const c = tex.getContext() as any;
c.fillStyle = "#4c9a4c"; c.fillRect(0, 0, 256, 256);
c.fillStyle = "#2c6e35"; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128);
tex.update();
tex.anisotropicFilteringLevel = 8;
tex.uScale = 150; tex.vScale = 150;
gm.diffuseTexture = tex;
gm.specularColor = new Color3(0, 0, 0);
gm.backFaceCulling = false;
ground.material = gm;

// حالة الطائر
let flying = false;
let prevYb = 0;
let takeoffGrace = 0;
let heading = 0;
let roll = 0;
let pitch = 0;
let flapT = 0;
let spreadAmt = 0;
let airSpeed = 0;
let lastDx = 0, lastDz = 1;

// نص الحالة

// أزرار فوق على اليمين
function mkBtn(label: string, top: number): HTMLButtonElement {
  const b = document.createElement("button");
  b.textContent = label;
  b.style.cssText =
    "position:fixed;top:" + top + "px;right:10px;padding:8px 12px;font-size:13px;z-index:10;border-radius:8px";
  document.body.appendChild(b);
  return b;
}
const tiltBtn = mkBtn("📱", 64); tiltBtn.style.fontSize = "22px";


// إمالة الهاتف (اختياري) بحساس الجاذبية
let tiltOn = false;
let tilt = 0;
let tiltRaw = 0;
let tiltZero = 0;
let needZero = false;
let gotTilt = false;

tiltBtn.addEventListener("click", async () => {
  const D: any = (window as any).DeviceMotionEvent;
  if (!tiltOn && D && typeof D.requestPermission === "function") {
    try {
      const r = await D.requestPermission();
      if (r !== "granted") return;
    } catch (_) { return; }
  }
  tiltOn = !tiltOn;
  tilt = 0;
  tiltRaw = 0;
  needZero = tiltOn; // الوضع الحالي للموبايل يبقى هو الصفر
  tiltBtn.style.background = tiltOn ? "#4caf50" : "";
});

window.addEventListener("devicemotion", (e) => {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x === null || a.y === null) return;
  gotTilt = true;
  const so: any = (screen as any).orientation;
  const ang0: number = so && typeof so.angle === "number" ? so.angle : ((window as any).orientation || 0);
  const A = ((ang0 % 360) + 360) % 360;
  const ax = a.x as number, ay = a.y as number;
  let sr = ax, su = ay; // يمين الشاشة وفوق الشاشة
  if (A === 90) { sr = -ay; su = ax; }
  else if (A === 270) { sr = ay; su = -ax; }
  else if (A === 180) { sr = -ax; su = -ay; }
  const r = (Math.atan2(-sr, su) * 180) / Math.PI;
  if (needZero) { tiltZero = r; needZero = false; }
  let d = r - tiltZero;
  d = ((d + 540) % 360) - 180;
  const target = Math.max(-1, Math.min(1, (d * tiltSign) / TILT_RANGE));
  tiltRaw += (target - tiltRaw) * 0.35; // تنعيم
  tilt = tiltRaw;
});

// عصا الاتجاهات (شمال)
const joy = { x: 0, y: 0 };
const base = document.createElement("div");
base.style.cssText =
  "position:fixed;left:24px;bottom:calc(24px + env(safe-area-inset-bottom));width:140px;height:140px;" +
  "border-radius:50%;background:rgba(255,255,255,.25);border:2px solid rgba(255,255,255,.6);" +
  "touch-action:none;z-index:10";
const knob = document.createElement("div");
knob.style.cssText =
  "position:absolute;left:40px;top:40px;width:60px;height:60px;border-radius:50%;" +
  "background:rgba(255,255,255,.8);pointer-events:none";
base.appendChild(knob);
document.body.appendChild(base);

let joyId: number | null = null;
let joyRect: DOMRect | null = null;
function updateJoy(e: PointerEvent) {
  const r = joyRect || (joyRect = base.getBoundingClientRect());
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const max = 70;
  const d = Math.hypot(dx, dy);
  if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
  joy.x = dx / max;
  joy.y = -dy / max;
  knob.style.transform = "translate(" + dx + "px," + dy + "px)";
}
base.addEventListener("pointerdown", (e) => {
  joyId = e.pointerId;
  joyRect = null;
  base.setPointerCapture(e.pointerId);
  updateJoy(e);
});
base.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) updateJoy(e); });
function endJoy(e: PointerEvent) {
  if (e.pointerId !== joyId) return;
  joyId = null; joy.x = 0; joy.y = 0;
  knob.style.transform = "translate(0px,0px)";
}
base.addEventListener("pointerup", endJoy);
base.addEventListener("pointercancel", endJoy);

// شريط الطيران والهبوط (يمين)
const alt = { v: 0 };
const altBase = document.createElement("div");
altBase.style.cssText =
  "position:fixed;right:24px;bottom:calc(24px + env(safe-area-inset-bottom));width:70px;height:180px;" +
  "box-sizing:border-box;border-radius:35px;background:rgba(255,255,255,.25);" +
  "border:2px solid rgba(255,255,255,.6);touch-action:none;z-index:10;color:#fff;font:16px sans-serif;" +
  "text-align:center";
altBase.innerHTML =
  "<div style='position:absolute;top:6px;left:0;right:0;pointer-events:none'>▲</div>" +
  "<div style='position:absolute;bottom:6px;left:0;right:0;pointer-events:none'>▼</div>";
const altKnob = document.createElement("div");
altKnob.style.cssText =
  "position:absolute;left:6px;top:61px;width:54px;height:54px;border-radius:50%;" +
  "background:rgba(255,255,255,.8);pointer-events:none";
altBase.appendChild(altKnob);
document.body.appendChild(altBase);

const ALT_TRAVEL = 61;
let altId: number | null = null;
function updateAlt(e: PointerEvent) {
  const r = altBase.getBoundingClientRect();
  let dy = e.clientY - (r.top + r.height / 2);
  dy = Math.max(-ALT_TRAVEL, Math.min(ALT_TRAVEL, dy));
  alt.v = -dy / ALT_TRAVEL;
  altKnob.style.transform = "translateY(" + dy + "px)";
}
altBase.addEventListener("pointerdown", (e) => {
  altId = e.pointerId;
  altBase.setPointerCapture(e.pointerId);
  updateAlt(e);
});
altBase.addEventListener("pointermove", (e) => { if (e.pointerId === altId) updateAlt(e); });
function endAlt(e: PointerEvent) {
  if (e.pointerId !== altId) return;
  altId = null; alt.v = 0;
  altKnob.style.transform = "translateY(0px)";
}
altBase.addEventListener("pointerup", endAlt);
altBase.addEventListener("pointercancel", endAlt);

// سحب الشاشة يلف الكاميرا
let dragId: number | null = null, lastX = 0, lastY = 0;
let dragYaw = 0, dragPending = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (dragId !== null) return;
  dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== dragId) return;
  const da = dragSign * (e.clientX - lastX) * 0.006;
  dragPending += da;
  camera.beta = Math.min(2.5, Math.max(0.3, camera.beta - (e.clientY - lastY) * 0.006));
  lastX = e.clientX; lastY = e.clientY;
});
function endDrag(e: PointerEvent) { if (e.pointerId === dragId) dragId = null; }
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

// تحميل الحمامة
const anims: Record<string, AnimationGroup> = {};
let current = "";
function play(name: string) {
  if (flying) return;
  if (name === current || !anims[name]) return;
  Object.values(anims).forEach((a) => a.stop());
  anims[name].start(true);
  current = name;
}

type Wing = { node: TransformNode; rest: Quaternion; side: number; tip: boolean; spread: number };
const wings: Wing[] = [];

function getQ(n: TransformNode): Quaternion {
  if (!n.rotationQuaternion) n.rotationQuaternion = Quaternion.FromEulerVector(n.rotation);
  return n.rotationQuaternion;
}

// ---------- تحميل الطائر اللي اللاعب اختاره ----------
const BIRD_FLIP: Record<string, boolean> = {};   // طائر بيمشي بضهره: BIRD_FLIP.ostrich = true;
const NO_FLY: Record<string, boolean> = { ostrich1: true, ostrich2: true };      // طائر ما بيطيرش: NO_FLY.ostrich = true;
// أسماء أنيميشن المشي والجري بالظبط لطيور فيها أكتر من أنيميشن من نفس النوع
const BIRD_ANIMS: Record<string, { idle?: string; walk?: string; run?: string }> = {   // BIRD_EXACT
  "homing-pigeon": { walk: "walk.001" },
  ostrich2: { walk: "ostrich_walk", run: "ostrich_run" },
};
let birdRes: any = null, curBirdId = "", wantBirdId = "", flyGroup: any = null, loadTok = 0;
function qOf(n: any) {
  if (!n.rotationQuaternion) n.rotationQuaternion = Quaternion.FromEulerVector(n.rotation);
  return n.rotationQuaternion;
}
async function loadBirdById(id: string) {
  wantBirdId = id;
  const tok = ++loadTok;
  const it: any = BIRDS.find((b: any) => b.id === id) || BIRDS[0];
  const file = (it.file as string).split("/").pop() as string;
  let r: any = null;
  try { r = await SceneLoader.ImportMeshAsync("", "/models/birds/", encodeURIComponent(file), scene); }
  catch (e) { if (it.id !== "pigeon") save.select("bird", "pigeon"); return; }
  if (tok !== loadTok) {
    r.animationGroups.forEach((g: any) => g.dispose());
    r.meshes.forEach((m: any) => m.dispose(false, true));
    return;
  }
  if (birdRes) {
    birdRes.animationGroups.forEach((g: any) => g.dispose());
    birdRes.skeletons.forEach((sk: any) => sk.dispose());
    birdRes.meshes.forEach((m: any) => m.dispose(false, true));
  }
  birdRes = r; curBirdId = it.id; wings.length = 0; flyGroup = null; current = "";
  Object.keys(anims).forEach((k) => { delete anims[k]; });
  FACING_OFFSET = BIRD_FLIP[it.id] ? Math.PI : 0;
  bk = BIRD_SIZE * (BIRD_MUL[it.id] || 1);
  const root = r.meshes[0];
  root.computeWorldMatrix(true);
  let b = root.getHierarchyBoundingVectors(true);
  const size = b.max.subtract(b.min);
  const dm = [size.x, size.y, size.z].sort((a, b) => b - a);
  const ref = dm[0] > 1.5 * dm[1] ? dm[1] : dm[0];   // لو الجناحين أطول بكتير من الجسم نقيس بالجسم
  root.scaling.scaleInPlace(bk / Math.max(ref, 0.001));
  root.computeWorldMatrix(true);
  b = root.getHierarchyBoundingVectors(true);
  root.position.y -= b.min.y;
  gaitRoot = root; gaitBase = root.position.y;
  root.parent = birdNode;
  r.animationGroups.forEach((g: any) => g.stop());
  const fa = (re: RegExp) => r.animationGroups.find((g: any) => re.test(g.name));
  const BA: any = BIRD_ANIMS[it.id] || {};
  const byName = (n?: string) => (n ? r.animationGroups.find((g: any) => g.name.toLowerCase() === n.toLowerCase()) : null);
  const gi = byName(BA.idle) || fa(/idle|stand|breath|rest/i), gw = byName(BA.walk) || fa(/walk/i), gr = byName(BA.run) || fa(/run|trot|gallop|sprint/i);
  let gf = fa(/fly|flap|flight|glide|soar|air/i);
  if (!gf && r.animationGroups.length === 1 && !gi && !gw && !gr) gf = r.animationGroups[0];
  if (gi) anims["idle"] = gi;
  if (gw || gr) { anims["walk"] = gw || gr; anims["run"] = gr || gw; }
  flyGroup = gf || null;
  play("idle");
  if (!flyGroup) {
    scene.onAfterRenderObservable.addOnce(() => {
      if (birdRes !== r) return;
      try {
        birdNode.computeWorldMatrix(true);
        const inv = birdNode.getWorldMatrix().clone().invert();
        const loc = (n: any) => Vector3.TransformCoordinates(n.getAbsolutePosition(), inv);
        const SF = typeof SPREAD_FACTOR !== "undefined" ? SPREAD_FACTOR : 1;
        r.skeletons.forEach((sk: any) => sk.bones.forEach((bone: any) => {
          if (!/wing/i.test(bone.name)) return;
          const node = bone.getTransformNode();
          if (!node) return;
          const tip = /tip/i.test(bone.name);
          const pos = loc(node);
          let side = pos.x >= 0 ? 1 : -1;
          if (Math.abs(pos.x) < 0.001) side = /left/i.test(bone.name) ? -1 : 1;
          let spread = 0;
          if (!tip) {
            const tb = sk.bones.find((x: any) => x.name === bone.name + "Tip");
            const tn = tb ? tb.getTransformNode() : null;
            if (tn) {
              const sv = loc(tn).subtract(pos);
              if (Math.hypot(sv.x, sv.z) > 1e-4) {
                const target = side > 0 ? 0 : Math.PI;
                let d = Math.atan2(sv.z, sv.x) - target;
                d = Math.atan2(Math.sin(d), Math.cos(d));
                spread = d * SF;
              }
            }
          }
          wings.push({ node, rest: qOf(node).clone(), side, tip, spread } as any);
        }));
      } catch (e) { /* skip */ }
    });
  }
}
loadBirdById(save.selected("bird"));
save.onChange(() => {
  const id0 = save.selected("bird");
  const id = BIRDS.some((b: any) => b.id === id0) ? id0 : "pigeon";
  if (id !== id0) { save.select("bird", id); return; }
  if (id !== wantBirdId) loadBirdById(id);
});

function takeoff() {
  if (NO_FLY[curBirdId]) return;
  if (flying) return;
  if ((window as any).__tired?.()) return;
  flying = true;
  takeoffGrace = 0.5;
  spreadAmt = 0;
  airSpeed = 0;
  Object.values(anims).forEach((a) => a.stop());
  const ia = anims["idle"];
  if (ia) { ia.start(false); ia.goToFrame(ia.from); ia.pause(); }
  current = "";
  if (flyGroup) flyGroup.start(true);
}

function land() {
  flying = false;
  takeoffGrace = 0;
  airSpeed = 0;
  birdNode.position.y = city.groundY(birdNode.position.x, birdNode.position.z);
  current = "";
  play("idle");
}

// ---------- القلوب والاصطدام ----------
const MAX_HEARTS = 5;
const CRASH_SPEED = 50;   // السرعة العمودية على الجدار اللي بعدها قلب يروح (م/ث)
const SX = (LAYOUT as any).SPAWN_X ?? 16, SZ = (LAYOUT as any).SPAWN_Z ?? 4;
const gY = (x: number, z: number): number => ((city as any).groundY ? (city as any).groundY(x, z) : 0);
let hearts = MAX_HEARTS, dead = 0, invuln = 0, msgT = 0;
const heartsEl = document.createElement("div");
heartsEl.style.cssText =
  "position:fixed;left:12px;top:calc(8px + env(safe-area-inset-top));z-index:20;pointer-events:none;font-size:22px;" +
  "background:rgba(0,0,0,.5);border:2px solid rgba(255,255,255,.5);border-radius:14px;padding:4px 10px";
heartsEl.id = "heartsBox";
document.body.appendChild(heartsEl);
function updateHearts() {
  heartsEl.textContent = "";
  heartsEl.style.direction = "ltr";
  heartsEl.style.display = "flex";
  for (let k = 0; k < MAX_HEARTS; k++) {
    const col = document.createElement("div"), price = document.createElement("div"), h = document.createElement("div");
    col.style.cssText = "display:flex;flex-direction:column;align-items:center;line-height:1.1";
    price.style.cssText = "font:bold 9px sans-serif;color:#ffd54a;white-space:nowrap";
    price.style.opacity = k < hearts ? "1" : "0.4";
    price.textContent = (k + 1) * 10 + "🪙";
    h.textContent = k < hearts ? "❤️" : "🖤";
    col.append(price, h); heartsEl.appendChild(col);
  }
  (window as any).__hearts = hearts;
}
updateHearts();
const msgEl = document.createElement("div");
msgEl.style.cssText =
  "position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:20;pointer-events:none;color:#fff;" +
  "background:rgba(0,0,0,.65);padding:8px 16px;border-radius:12px;font:15px sans-serif;display:none;text-align:center";
document.body.appendChild(msgEl);
function say(t: string, sec = 2.2) { msgEl.textContent = t; msgEl.style.display = "block"; msgT = sec; }
function crash(h: any) {
  hearts = Math.max(0, hearts - 1);
  updateHearts();
  dead = 1.7; airSpeed = 0;
  say("💥 " + Math.round(h.vn) + " m/s | " + Math.round(h.angle) + "° | F " + Math.round(h.force) + (hearts <= 0 ? " | 💀" : ""));
}
function handleImpact(h: any) {
  if (!h || dead > 0 || invuln > 0) return;
  const solid = h.kind === "building" || h.kind === "stand";
  if (solid && h.direct && h.vn >= CRASH_SPEED) crash(h);
  else if (h.vn > 6) airSpeed *= 0.5;
}
function showPenalty() {
  const lost = Math.min(50, save.coins());
  if (lost > 0) save.spend(lost);
  const e = document.createElement("div");
  e.textContent = "-50 🪙";
  e.style.cssText = "position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:100015;pointer-events:none;direction:ltr;font:bold 46px sans-serif;color:#ff4d4d;text-shadow:0 3px 10px #000;transition:all 1s ease-in";
  document.body.appendChild(e);
  window.setTimeout(() => { e.style.top = "22%"; e.style.opacity = "0"; }, 1500);
  window.setTimeout(() => e.remove(), 2600);
}
function revive() {
  birdNode.rotation.set(0, heading, 0);
  roll = 0; pitch = 0;
  if (hearts <= 0) {
    hearts = MAX_HEARTS; updateHearts();
    birdNode.position.set(SX, 0, SZ);
    say("🏠");
    showPenalty();
  }
  land();
  invuln = 2;
}

// ---------- البيض ----------
const EGG_MAX = 6;
let eggs = (() => { try { const v = localStorage.getItem("skytaxi_eggs"); return v === null ? 10 : Math.max(0, parseInt(v, 10) || 0); } catch (e) { return 10; } })();
let eggRegen = 0, eggCool = 0;
const eggBtn = document.createElement("button");
eggBtn.style.cssText =
  "position:fixed;right:calc(24px + 70px + 16px);bottom:calc(24px + env(safe-area-inset-bottom));width:66px;height:66px;" +
  "border-radius:50%;border:3px solid rgba(255,255,255,.7);background:rgba(255,255,255,.25);color:#fff;font-size:22px;" +
  "z-index:10;touch-action:none;padding:0";
document.body.appendChild(eggBtn);
function eggLabel() {
  eggBtn.textContent = eggs > 0 ? "🥚" + eggs : "🥚🪙10";
  try { localStorage.setItem("skytaxi_eggs", String(eggs)); } catch (e) { /* skip */ }
}
eggLabel();
const sfxCache: Record<string, HTMLAudioElement> = {};
function sfxLoad(u: string) {
  try { const a = new Audio(u); a.preload = "auto"; sfxCache[u] = a; a.load(); } catch (e) { /* skip */ }
}
function sfx(url: string, vol = 0.8) {
  try {
    if (!sfxCache[url]) sfxLoad(url);
    const b = sfxCache[url].cloneNode(true) as HTMLAudioElement;
    b.volume = vol;
    b.play().catch(() => { /* skip */ });
  } catch (e) { /* skip */ }
}
async function loadEggT(file: string): Promise<any> {
  try {
    const r = await SceneLoader.ImportMeshAsync("", "/models/egg/", file, scene);
    r.animationGroups.forEach((a) => a.stop());
    r.meshes.forEach((m) => m.computeWorldMatrix(true));
    const root = r.meshes[0];
    const b = root.getHierarchyBoundingVectors(true);
    const size = b.max.subtract(b.min);
    r.meshes.forEach((m) => { m.isVisible = false; m.isPickable = false; });
    return { root, size, center: b.min.add(size.scale(0.5)) };
  } catch (e) { return null; }
}
let eggT: any = null, splatT: any = null;
loadEggT("egg.glb").then((t) => { eggT = t; });
loadEggT("egg_broken.glb").then((t) => { splatT = t; });
const yolkMat = new StandardMaterial("yolkMat", scene);
yolkMat.diffuseColor = new Color3(0, 0, 0);
yolkMat.emissiveColor = new Color3(0.96, 0.82, 0.25);
yolkMat.backFaceCulling = false;
function spawnFrom(t: any, size: number, x: number, y: number, z: number, rotX = 0): any {
  const w = new TransformNode("eg", scene);
  const c = t.root.instantiateHierarchy(w);
  if (!c) { w.dispose(); return null; }
  c.position.subtractInPlace(t.center);
  w.scaling.setAll(size / Math.max(t.size.x, t.size.y, t.size.z, 0.001));
  w.position.set(x, y, z);
  w.rotation.x = rotX;
  return w;
}
const eggList: any[] = [];
const splats: any[] = [];
function onEggHit(x: number, y: number, z: number) { crowd.hit(x, y, z); }
function splat(x: number, y: number, z: number) {
  let n: any = null;
  try { n = makeSplat(scene, x, y + 0.03, z, 0.5 * bk); } catch (e) { n = null; }
  if (n) { /* بيضة مكسورة بالكود */ } else if (splatT) n = spawnFrom(splatT, 0.5 * bk, x, y + 0.06, z, Math.PI / 2);
  else {
    n = MeshBuilder.CreateDisc("sp", { radius: 0.25 * bk, tessellation: 12 }, scene);
    n.rotation.x = Math.PI / 2; n.position.set(x, y + 0.06, z); n.material = yolkMat;
  }
  splats.push({ n, t: 9 });
  window.dispatchEvent(new CustomEvent("sky:egghit", { detail: { x, z } }));
  onEggHit(x, y, z);
  sfx2("/audio/eggs/egg_splat_ground.mp3", 0.8);
}
// AUDIOFIX2: صوت لحظي (محمّل في الذاكرة)
const SFX_GATE = 0.01;
const AC2: any = (window as any).AudioContext || (window as any).webkitAudioContext;
const ac2: any = AC2 ? new AC2() : null;
const sfxB2: Record<string, any> = {};
const sfxL2: Record<string, number> = {};
function sfxLoad2(u: string) {
  if (!ac2) return;
  fetch(u).then((r) => {
    const ct = r.headers.get("content-type") || "";
    if (!r.ok || ct.indexOf("html") >= 0) throw new Error("no audio");
    return r.arrayBuffer();
  }).then((ab) => {
    const done = (buf: any) => {
      const d = buf.getChannelData(0);
      let i = 0;
      while (i < d.length && Math.abs(d[i]) < SFX_GATE) i++;
      sfxL2[u] = Math.max(0, i / buf.sampleRate - 0.005);
      sfxB2[u] = buf;
    };
    const pr = ac2.decodeAudioData(ab, done, () => { /* skip */ });
    if (pr && pr.catch) pr.catch(() => { /* skip */ });
  }).catch(() => { /* ملف ناقص: نتجاهله */ });
}
["/audio/eggs/egg_lay.mp3", "/audio/eggs/egg_splat_ground.mp3"].forEach(sfxLoad2);
window.addEventListener("pointerdown", () => { if (ac2 && ac2.state !== "running") ac2.resume(); }, true);
function sfx2(url: string, vol = 0.8) {
  try {
    if (!ac2) return;
    if (ac2.state !== "running") ac2.resume();
    const buf = sfxB2[url];
    if (!buf) { sfxLoad2(url); return; }
    const src = ac2.createBufferSource();
    src.buffer = buf;
    const g = ac2.createGain();
    g.gain.value = vol;
    src.connect(g); g.connect(ac2.destination);
    src.start(0, sfxL2[url] || 0);
  } catch (e) { /* skip */ }
}

function birdRear(): any {
  birdNode.computeWorldMatrix(true);
  const wm = birdNode.getWorldMatrix();
  const inv = wm.clone().invert();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  birdNode.getChildMeshes(false).forEach((m: any) => {
    if (m.getTotalVertices() <= 0) return;
    m.computeWorldMatrix(true);
    const bb = m.getBoundingInfo().boundingBox;
    const a = Vector3.TransformCoordinates(bb.minimumWorld, inv), b = Vector3.TransformCoordinates(bb.maximumWorld, inv);
    x0 = Math.min(x0, a.x, b.x); x1 = Math.max(x1, a.x, b.x);
    y0 = Math.min(y0, a.y, b.y); y1 = Math.max(y1, a.y, b.y);
    z0 = Math.min(z0, a.z, b.z); z1 = Math.max(z1, a.z, b.z);
  });
  const fwdPos = Math.cos(FACING_OFFSET) >= 0;   // الطائر ماشي ناحية +z المحلي ولا -z
  const rear = new Vector3((x0 + x1) / 2, y0 + 0.45 * (y1 - y0), fwdPos ? z0 : z1);
  return Vector3.TransformCoordinates(rear, wm);
}
function layEgg() {
  if (eggCool > 0 || dead > 0) return;
  if (eggs <= 0) {
    if (!save.spend(10)) { if (typeof say === "function") say("🪙 10 ✖", 1.6); return; }
    eggs = 1;
  }
  eggs--; eggCool = 0.6; eggLabel();
  const p = birdNode.position;
  const fx = Math.sin(heading - FACING_OFFSET), fz = Math.cos(heading - FACING_OFFSET);
  const vx = flying ? lastDx * airSpeed : 0, vz = flying ? lastDz * airSpeed : 0;
  const rp = birdRear();
  const x = rp.x, z = rp.z, y = rp.y;
  let n: any = null;
  if (eggT) n = spawnFrom(eggT, 0.28 * bk, x, y, z);
  else { n = MeshBuilder.CreateSphere("egg", { diameter: 0.2 * bk }, scene); n.scaling.y = 1.3; n.position.set(x, y, z); n.material = yolkMat; }
  if (p.y - gY(p.x, p.z) < 0.3 * bk) {   // قريب من الأرض: بيضة سليمة من غير كسر
    if (n) n.position.y = gY(x, z) + 0.22;
    splats.push({ n, t: 25 });
    sfx2("/audio/eggs/egg_lay.mp3", 0.7);
    return;
  }
  if (n) { if (n.getChildMeshes) n.getChildMeshes(false).forEach((m: any) => { m.renderingGroupId = 1; }); else n.renderingGroupId = 1; }
  eggList.push(((window as any).__aimShot || ((e: any) => e))({ n, x, y, z, py: y, vx: vx - fx * (2.5 + 0.5 * bk), vy: flying ? 1.5 : 2, vz: vz - fz * (2.5 + 0.5 * bk) }));
  sfx2("/audio/eggs/egg_lay.mp3", 0.7);
}
eggBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); layEgg(); });

// ---------- قفز النعامة ----------
const JUMP_V = 9, JUMP_G = 26;   // قوة القفزة والجاذبية (كل ما JUMP_V زاد، القفزة أعلى)
let jumpVy = 0, jumpCool = 0, jumpY = 0;
const gBelow = (x: number, z: number, y: number): number => {
  const c: any = city;
  return c.groundBelow ? c.groundBelow(x, z, y) : (c.groundY ? c.groundY(x, z) : 0);
};
function stepJump(p: any, dt: number) {
  let y = jumpY;
  const gy = gBelow(p.x, p.z, y);
  jumpCool -= dt;
  if (y <= gy + 0.02 && alt.v > 0.3 && jumpCool <= 0) { jumpVy = JUMP_V * Math.sqrt(bk); jumpCool = 0.35; }
  jumpVy -= JUMP_G * dt;
  y += jumpVy * dt;
  if (y <= gy) { y = gy; jumpVy = 0; }
  p.y = y;
}

// ---------- نار التنين ----------
const fire = createDragonFire(scene);
const FIRE_FWD = 0.06;   // بُعد بداية النار عن عظمة الراس (نسبة من حجم التنين)
const burn = createBurn(scene, (a: number, b: number, c: number, d: number, e: number, f2: number, g: number) => ((city as any).rayBoxes ? (city as any).rayBoxes(a, b, c, d, e, f2, g) : null));
let firing = false, fireShown = false, headNode: any = null, headFor: any = null;
const fireBtn = document.createElement("button");
fireBtn.textContent = "🔥";
fireBtn.style.cssText =
  "position:fixed;right:calc(24px + 70px + 16px);bottom:calc(24px + env(safe-area-inset-bottom));width:66px;height:66px;" +
  "border-radius:50%;border:3px solid rgba(255,170,60,.9);background:rgba(255,90,0,.35);color:#fff;font-size:30px;" +
  "z-index:10;touch-action:none;padding:0;display:none";
document.body.appendChild(fireBtn);
fireBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault(); firing = true;
  try { fireBtn.setPointerCapture(e.pointerId); } catch (_) { /* skip */ }
});
["pointerup", "pointercancel"].forEach((ev) => fireBtn.addEventListener(ev, () => { firing = false; }));
function dragonHead(): any {
  if (headFor !== birdRes) {
    headFor = birdRes; headNode = null;
    if (birdRes) {
      let jaw: any = null, head: any = null;
      birdRes.skeletons.forEach((sk: any) => sk.bones.forEach((b: any) => {
        if (!jaw && /jaw|mouth|snout|beak/i.test(b.name)) jaw = b;
        if (!head && /head/i.test(b.name)) head = b;
      }));
      const bb = jaw || head;
      headNode = bb ? bb.getTransformNode() : null;
    }
  }
  return headNode;
}

const customers = setupCustomers(scene);
setupSectors(scene);
scene.skipPointerMovePicking = true;
const needs = setupNeeds(scene);
const crowd = setupCrowd(scene);

const traffic = setupTraffic(scene);

const animals = setupAnimals(scene);

// ---------- هزة الجسم مع المشي للطيور اللي من غير أنيميشن مشي ----------
let gaitRoot: any = null, gaitBase = 0, gaitT = 0;
function gait(dt: number, moving: boolean, run: boolean) {
  if (!gaitRoot) return;
  const active = moving && !flying && !anims["walk"];
  if (active) gaitT += dt * (run ? 14 : 9);
  gaitRoot.position.y = gaitBase + (active ? Math.abs(Math.sin(gaitT)) * 0.06 * bk : 0);
}

const skyT = setupSkyTraffic(scene);

const flocks = setupFlocks(scene);

const monoT = setupMonorail(scene);

const vn = setupVenues(scene);

const snd = setupSound();

setupAim({ scene, canvas, birdNode, eggBtn, groundY: (x: number, z: number) => (city as any).groundY(x, z), size: () => (typeof bk !== "undefined" ? bk : 3.4) });

const chat = setupChatters(scene);

setupHover(scene);

setupReactor(scene);

setupCoinPlus();

attachLoading(scene);

setupEggStick(scene, () => (typeof bk !== "undefined" ? bk : 3.4));

const burnAll = setupBurnAll(scene);

setupFarGround(scene);
setupNature(scene);

scene.onBeforeRenderObservable.add(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  const turnStep = dragPending * Math.min(1, dt * 16);
  dragPending -= turnStep; camera.alpha += turnStep; dragYaw -= turnStep;
  chat.update(dt, birdNode.position.x, birdNode.position.z);
  if ((window as any).__aimOn) {   // وضع القناصة: الطائر يلف مع الكاميرا
    const aimH = Math.atan2(-Math.cos(camera.alpha), -Math.sin(camera.alpha)) + FACING_OFFSET;
    let aimD = aimH - heading; aimD = Math.atan2(Math.sin(aimD), Math.cos(aimD));
    heading += aimD * Math.min(1, dt * 8);
    birdNode.rotation.y = heading;
  }
  snd.update(dt, birdNode.position.x, birdNode.position.y, birdNode.position.z, flying);
  vn.update(dt, birdNode.position.x, birdNode.position.z);
  (window as any).__bird = birdNode.position;
  monoT.update(dt);
  flocks.update(dt, birdNode.position.x, birdNode.position.z);
  skyT.update(dt, birdNode.position.x, birdNode.position.z);
  gait(dt, Math.hypot(joy.x, joy.y) > 0.1, Math.hypot(joy.x, joy.y) > 0.55);
  animals.update(dt, birdNode.position.x, birdNode.position.z);
  traffic.update(dt, birdNode.position.x, birdNode.position.z);
  eggBtn.id = "eggBtn"; fireBtn.id = "fireBtn";
  needs.update(dt, birdNode, flying, typeof bk !== "undefined" ? bk : 1, curBirdId, alt);
  customers.update(dt, birdNode, flying, typeof bk !== "undefined" ? bk : 1, camera.alpha, heading - FACING_OFFSET);
  crowd.update(dt, birdNode.position.x, birdNode.position.z, typeof bk !== "undefined" ? bk : 1);
  {
    const isDr = curBirdId === "dragon";
    if (isDr !== fireShown) {
      fireShown = isDr;
      fireBtn.style.display = isDr ? "block" : "none";
      const eb: any = typeof eggBtn !== "undefined" ? eggBtn : null;
      if (eb) eb.style.display = isDr ? "none" : "block";
      if (!isDr) firing = false;
    }
    const fh = heading - FACING_OFFSET;
    const dir = new Vector3(Math.sin(fh), -0.1, Math.cos(fh)).normalize();
    const hn = dragonHead();
    const mouth = hn ? hn.getAbsolutePosition().add(dir.scale(FIRE_FWD * bk)) : birdNode.position.add(new Vector3(dir.x * 0.8 * bk, 0.5 * bk, dir.z * 0.8 * bk));
    fire.update(mouth, dir, firing && isDr, bk);
    burn.update(dt, mouth, dir, firing && isDr, bk);
    burnAll.update(dt, mouth, dir, firing && isDr, bk);
    if (firing && isDr && !(window as any).__wasFire) window.dispatchEvent(new Event("sky:fire"));
    (window as any).__wasFire = firing && isDr;
  }
  eggCool -= dt;
  for (let i = eggList.length - 1; i >= 0; i--) {
    const e = eggList[i];
    e.vy -= 28 * dt;
    e.py = e.y;
    e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
    if (e.n) e.n.position.set(e.x, e.y, e.z);
    if ((window as any).__eggStick && (window as any).__eggStick(e.x, e.y, e.z)) { window.dispatchEvent(new CustomEvent("sky:egghit", { detail: { x: e.x, z: e.z } })); onEggHit(e.x, e.y, e.z); sfx2("/audio/eggs/egg_splat_person.mp3", 0.8); if (e.n) e.n.dispose(); eggList.splice(i, 1); continue; }
    if (crowd.hit(e.x, e.y, e.z)) { splat(e.x, e.y, e.z); if (e.n) e.n.dispose(); eggList.splice(i, 1); continue; }
    const gyy = gY(e.x, e.z);
    if (e.y <= gyy + 0.15) {
      if (e.py >= gyy - 0.1) splat(e.x, gyy, e.z);   // نزلت من فوق: على الأرض أو السطح
      if (e.n) e.n.dispose();
      eggList.splice(i, 1);
    }
  }
  for (let i = splats.length - 1; i >= 0; i--) {
    splats[i].t -= dt;
    if (splats[i].t <= 0) { if (splats[i].n) splats[i].n.dispose(); splats.splice(i, 1); }
  }
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) msgEl.style.display = "none"; }
  if (invuln > 0) invuln -= dt;
  if (dead > 0) {
    dead -= dt;
    const pp = birdNode.position;
    pp.y = Math.max(gY(pp.x, pp.z), pp.y - 35 * dt);
    birdNode.rotation.z += 7 * dt;
    if (dead <= 0) revive();
    return;
  }
  const mag = Math.min(1, Math.hypot(joy.x, joy.y));
  const p = birdNode.position;
  let vy = 0;

  // إمالة الهاتف: بتلف الحمامة بس لما الموبايل يتميل فعلًا
  let steer = 0;
  if (tiltOn && Math.abs(tilt) > TILT_DEADZONE) steer = tilt;
  const dYaw = steer * TURN_RATE * dt;
  const yawAdd = dYaw + dragYaw;
  dragYaw = 0;
  camera.alpha -= dYaw;

  // اتجاه العصا بالنسبة للكاميرا
  const moving = mag > 0.1 && !(window as any).__eating;
  let dx = 0, dz = 0;
  if (moving) {
    const fx = -Math.cos(camera.alpha), fz = -Math.sin(camera.alpha);
    const rx = fz, rz = -fx;
    dx = fx * joy.y + rx * joy.x;
    dz = fz * joy.y + rz * joy.x;
    const len = Math.hypot(dx, dz);
    dx /= len; dz /= len;
  }

  if (!flying) {
    if (alt.v > TAKEOFF_PUSH) takeoff();
    if (moving) {
      const running = mag > RUN_THRESHOLD;
      const speed = ((running ? RUN_SPEED : WALK_SPEED) * Math.pow(bk, 0.75)) * (1 - 0.5 * city.waterAt(p.x, p.z));
      p.x += dx * speed * dt;
      p.z += dz * speed * dt;
      const target = Math.atan2(dx, dz) + FACING_OFFSET;
      let diff = target - heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      heading += diff * Math.min(1, dt * 10);
      play(running ? "run" : "walk");
    } else {
      heading += yawAdd;
      play("idle");
    }
  }

  if (!flying) {
    const gy = city.groundY(p.x, p.z);
    if (gy < p.y - 0.6) { takeoff(); takeoffGrace = 0; if (!flying) p.y = gy; }
    else if (gy <= p.y + 0.6) p.y = gy - 0.2 * city.waterAt(p.x, p.z);
  }

  if (flying) {
    const target = moving ? FLY_SPEED * mag : 0;
    airSpeed += (target - airSpeed) * Math.min(1, dt * 6);
    if (moving) {
      lastDx = dx; lastDz = dz;
      const th = Math.atan2(dx, dz) + FACING_OFFSET;
      let diff = th - heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      heading += diff * Math.min(1, dt * 8);
    } else {
      heading += yawAdd;
    }
    p.x += lastDx * airSpeed * dt;
    p.z += lastDz * airSpeed * dt;

    // الارتفاع: تسيب الشريط = تنزل، حوالي 17% = تثبت، أكتر = تطلع
    const a = Math.abs(alt.v) < 0.05 ? 0 : alt.v;
    vy = a >= 0
      ? -SINK_RATE + a * (CLIMB_MAX + SINK_RATE)
      : -SINK_RATE + a * (DIVE_MAX - SINK_RATE);
    if (takeoffGrace > 0) {
      takeoffGrace -= dt;
      vy = Math.max(vy, 25);
    }
    if ((window as any).__hover && Math.abs(alt.v) < 0.05 && takeoffGrace <= 0) vy = 0;   // وضع التثبيت
    p.y = Math.max(0, Math.min(MAX_ALT, p.y + vy * dt));

    // رفرفة الجناحين
    const gliding = (vy < 8 && airSpeed > 10) || vy < -4;
    flapT += dt * FLAP_FREQ * (gliding ? 0.35 : (vy > 2 ? 1.25 : 1));
    spreadAmt += (1 - spreadAmt) * Math.min(1, dt * 8);
    const amp = FLAP_AMP * (gliding ? 0.15 : 1);
    birdNode.computeWorldMatrix(true);
    const bm = birdNode.getWorldMatrix();
    const upW = Vector3.TransformNormal(new Vector3(0, 1, 0), bm).normalize();
    const fwdW = Vector3.TransformNormal(new Vector3(0, 0, 1), bm).normalize();
    const flapMain = (Math.sin(flapT) * amp + (gliding ? 0.1 : 0.12)) * FLAP_UP;
    wings.filter((w) => !w.tip).concat(wings.filter((w) => w.tip)).forEach((w) => {
      w.node.rotationQuaternion = w.rest.clone();
      if (!w.tip) {
        w.node.rotate(upW, w.spread * spreadAmt, Space.WORLD);
        w.node.rotate(fwdW, w.side * flapMain, Space.WORLD);
      } else {
        w.node.rotate(fwdW, w.side * Math.sin(flapT - 0.9) * amp * 0.5 * FLAP_UP, Space.WORLD);
      }
      w.node.computeWorldMatrix(true);
    });

    if (p.y <= city.groundY(p.x, p.z) + 0.05 && prevYb >= city.groundY(p.x, p.z) - 0.05 && takeoffGrace <= 0 && vy <= 0) land();
  }

  // ميل جسم الطائر
  const rollT = flying ? -steer * 0.6 : 0;
  const pitchT = flying ? -(vy / CLIMB_MAX) * 0.5 + (airSpeed / FLY_SPEED) * 0.15 : 0;
  if (NO_FLY[curBirdId]) stepJump(p, dt);
  crowd.collide(p, Math.max(1.2, 0.5 * bk));
  traffic.collide(p, Math.max(1.2, 0.5 * (typeof bk !== "undefined" ? bk : 1)));
  animals.collide(p, Math.max(1.2, 0.5 * (typeof bk !== "undefined" ? bk : 1)));
  skyT.collide(p, Math.max(1.2, 0.5 * (typeof bk !== "undefined" ? bk : 1)));
  monoT.collide(p, Math.max(1.2, 0.5 * (typeof bk !== "undefined" ? bk : 1)));
  resolveRoofs(p, Math.max(1.2, 0.5 * (typeof bk !== "undefined" ? bk : 1)), roofRef);
  vn.collide(p, Math.max(1.2, 0.5 * (typeof bk !== "undefined" ? bk : 1)));
  chat.collide(p, Math.max(1.2, 0.5 * (typeof bk !== "undefined" ? bk : 1)));
  handleImpact(city.collide(p, Math.max(1.2, 0.5 * bk)));
  jumpY = p.y;
  prevYb = p.y; roofRef = p.y;
  city.update(p);
  const k = Math.min(1, dt * 6);
  roll += (rollT - roll) * k;
  pitch += (pitchT - pitch) * k;
  const eatDir = (window as any).__eatDir;
  if (eatDir) heading = Math.atan2(eatDir.x, eatDir.z) + FACING_OFFSET;
  birdNode.rotation.set(pitch + ((window as any).__eatPitch || 0), heading, roll);

  // الأرض بتمشي مع الطائر
  ground.position.x = Math.round(p.x / 4) * 4;
  ground.position.z = Math.round(p.z / 4) * 4;
  sky.update(p, dt);
  cloudsLayer.update(p, dt);

  // الكاميرا
  camera.radius += (((flying ? 5.5 : 4) * Math.max(0.4, Math.min(1, engine.getRenderHeight() / engine.getRenderWidth()))) - camera.radius) * Math.min(1, dt * 3);
  camTarget.position.set(p.x - Math.cos(camera.alpha) * CAM_AHEAD * bk, p.y + 0.55 * bk, p.z - Math.sin(camera.alpha) * CAM_AHEAD * bk);
  camera.radius = CAM_DIST * bk * Math.max(LAND_ZOOM, Math.min(1, engine.getRenderHeight() / engine.getRenderWidth()));
  {
    const ty = p.y + 0.55 * bk;
    const cb = Math.min(1, Math.max(-1, (0.6 - ty) / camera.radius));
    camera.beta = Math.min(camera.beta, Math.min(2.5, Math.acos(cb)));
  }

});

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());
