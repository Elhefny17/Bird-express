import {
  Engine, Scene, ArcRotateCamera, HemisphericLight, MeshBuilder, Vector3,
  Color3, Color4, StandardMaterial, SceneLoader, TransformNode, DynamicTexture,
  AnimationGroup, Quaternion, Space,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { setupSky } from "./sky";
import { showMenu } from "./menu";
import { setupCity } from "./city";
import { setupClouds } from "./clouds";

const FILE = "pigeon-base.glb";
const BIRD_SIZE = 1.0;
const FACING_OFFSET = 0;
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
const dbg = document.createElement("div"); dbg.style.cssText = "position:fixed;top:60px;left:10px;color:#fff;background:rgba(0,0,0,.5);padding:4px 8px;font:13px monospace;z-index:20;pointer-events:none"; document.body.appendChild(dbg); // DBG
const engine = new Engine(canvas, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.53, 0.81, 0.92, 1);
const sky = setupSky(scene);
const city = setupCity(scene);
const cloudsLayer = setupClouds(scene);
showMenu((m) => sky.setMode(m));

const birdNode = new TransformNode("bird", scene);
birdNode.position.set(16, 0, 4);
const camTarget = new TransformNode("camTarget", scene);
camTarget.parent = birdNode;
camTarget.position.y = 0.5;

const camera = new ArcRotateCamera("cam", -Math.PI / 2, 1.1, 2.5, Vector3.Zero(), scene);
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
const tiltBtn = mkBtn("📱", 10); tiltBtn.style.fontSize = "22px";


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
function updateJoy(e: PointerEvent) {
  const r = base.getBoundingClientRect();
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
let dragYaw = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (dragId !== null) return;
  dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== dragId) return;
  const da = dragSign * (e.clientX - lastX) * 0.006;
  camera.alpha += da;
  dragYaw -= da;
  camera.beta = Math.min(2.0, Math.max(0.3, camera.beta - (e.clientY - lastY) * 0.006));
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

SceneLoader.ImportMeshAsync("", "/models/birds/", FILE, scene)
  .then((result) => {
    const root = result.meshes[0];
    let b = root.getHierarchyBoundingVectors(true);
    const size = b.max.subtract(b.min);
    root.scaling.scaleInPlace(BIRD_SIZE / Math.max(size.x, size.y, size.z));
    root.computeWorldMatrix(true);
    b = root.getHierarchyBoundingVectors(true);
    root.position.y -= b.min.y;
    root.parent = birdNode;
    result.animationGroups.forEach((g) => { anims[g.name.toLowerCase()] = g; g.stop(); });
    play("idle");

    scene.onAfterRenderObservable.addOnce(() => {
      birdNode.computeWorldMatrix(true);
      const inv = birdNode.getWorldMatrix().clone().invert();
      const loc = (n: TransformNode) => Vector3.TransformCoordinates(n.getAbsolutePosition(), inv);
      result.skeletons.forEach((sk) => {
        sk.bones.forEach((bone) => {
          if (!/wing/i.test(bone.name)) return;
          const node = bone.getTransformNode();
          if (!node) return;
          const tip = /tip/i.test(bone.name);
          const pos = loc(node);
          let side = pos.x >= 0 ? 1 : -1;
          if (Math.abs(pos.x) < 0.001) side = /left/i.test(bone.name) ? -1 : 1;
          let spread = 0;
          if (!tip) {
            const tb = sk.bones.find((x) => x.name === bone.name + "Tip");
            const tn = tb ? tb.getTransformNode() : null;
            if (tn) {
              const sv = loc(tn).subtract(pos);
              if (Math.hypot(sv.x, sv.z) > 1e-4) {
                const target = side > 0 ? 0 : Math.PI;
                let d = Math.atan2(sv.z, sv.x) - target;
                d = Math.atan2(Math.sin(d), Math.cos(d));
                spread = d * SPREAD_FACTOR;
              }
            }
          }
          wings.push({ node, rest: getQ(node).clone(), side, tip, spread });
        });
      });
    });
  })
  .catch((e) => { alert("Error: " + e); });

function takeoff() {
  if (flying) return;
  flying = true;
  takeoffGrace = 0.5;
  spreadAmt = 0;
  airSpeed = 0;
  Object.values(anims).forEach((a) => a.stop());
  const ia = anims["idle"];
  if (ia) { ia.start(false); ia.goToFrame(ia.from); ia.pause(); }
  current = "";
}

function land() {
  flying = false;
  takeoffGrace = 0;
  airSpeed = 0;
  birdNode.position.y = city.groundY(birdNode.position.x, birdNode.position.z);
  current = "";
  play("idle");
}

scene.onBeforeRenderObservable.add(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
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
  const moving = mag > 0.1;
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
      const speed = (running ? RUN_SPEED : WALK_SPEED) * (1 - 0.5 * city.waterAt(p.x, p.z));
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
    if (gy < p.y - 0.6) { takeoff(); takeoffGrace = 0; }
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

    if (p.y <= city.groundY(p.x, p.z) + 0.05 && takeoffGrace <= 0 && vy <= 0) land();
  }

  // ميل جسم الطائر
  const rollT = flying ? -steer * 0.6 : 0;
  const pitchT = flying ? -(vy / CLIMB_MAX) * 0.5 + (airSpeed / FLY_SPEED) * 0.15 : 0;
  city.collide(p, 1.2);
  city.update(p);
  const k = Math.min(1, dt * 6);
  roll += (rollT - roll) * k;
  pitch += (pitchT - pitch) * k;
  birdNode.rotation.set(pitch, heading, roll);

  // الأرض بتمشي مع الطائر
  ground.position.x = Math.round(p.x / 4) * 4;
  ground.position.z = Math.round(p.z / 4) * 4;
  sky.update(p, dt);
  cloudsLayer.update(p, dt);
  dbg.textContent = "speed " + airSpeed.toFixed(0) + " alt " + p.y.toFixed(0) + " x " + p.x.toFixed(0) + " z " + p.z.toFixed(0); // DBG

  // الكاميرا
  camera.radius += (((flying ? 5.5 : 4) * Math.max(0.4, Math.min(1, engine.getRenderHeight() / engine.getRenderWidth()))) - camera.radius) * Math.min(1, dt * 3);
  camTarget.position.y = 0.5 + Math.max(0, camera.beta - 1.3) * 1.5;

});

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());
