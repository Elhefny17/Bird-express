import {
  Engine, Scene, ArcRotateCamera, HemisphericLight, MeshBuilder, Vector3,
  Color3, Color4, StandardMaterial, SceneLoader, TransformNode, DynamicTexture,
  AnimationGroup, Quaternion,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const FILE = "pigeon-base.glb";
const BIRD_SIZE = 0.6;
const FACING_OFFSET = 0;
const WALK_SPEED = 1.5;
const RUN_SPEED = 4;

const FLY_SPEED = 7;
const CLIMB_SPEED = 4;
const TURN_RATE = 1.6;
const MAX_ALT = 150;
const LONG_PRESS_MS = 450;
const FLAP_AXIS = new Vector3(0, 0, 1); // لو الجناحين بيتحركوا غلط جرّب (1,0,0) أو (0,1,0)
const FLAP_AMP = 0.8;
const FLAP_FREQ = 10;

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.53, 0.81, 0.92, 1);
new HemisphericLight("light", new Vector3(0, 1, 0), scene);

const birdNode = new TransformNode("bird", scene);
const camTarget = new TransformNode("camTarget", scene);
camTarget.parent = birdNode;
camTarget.position.y = 0.3;

const camera = new ArcRotateCamera("cam", -Math.PI / 2, 1.1, 2.5, Vector3.Zero(), scene);
camera.minZ = 0.01;
camera.lockedTarget = camTarget;

// أرض مربعات مؤقتة بتتحرك مع الطائر
const ground = MeshBuilder.CreateGround("ground", { width: 400, height: 400 }, scene);
const gm = new StandardMaterial("gm", scene);
const tex = new DynamicTexture("chk", 256, scene, true);
const c = tex.getContext() as any;
c.fillStyle = "#4c9a4c"; c.fillRect(0, 0, 256, 256);
c.fillStyle = "#3f8a3f"; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128);
tex.update();
tex.uScale = 100; tex.vScale = 100;
gm.diffuseTexture = tex;
gm.specularColor = new Color3(0, 0, 0);
ground.material = gm;

// حالة الطيران
let flying = false;
let takeoffGrace = 0;
let heading = 0;
let roll = 0;
let pitch = 0;
let flapT = 0;

// نص الحالة
const hud = document.createElement("div");
hud.style.cssText =
  "position:fixed;top:10px;left:10px;padding:6px 10px;border-radius:8px;font:14px sans-serif;" +
  "color:#fff;background:rgba(0,0,0,.45);z-index:10;direction:rtl;pointer-events:none";
document.body.appendChild(hud);

// زرار إمالة الهاتف
let tiltOn = false;
let tilt = 0;
const tiltBtn = document.createElement("button");
tiltBtn.textContent = "إمالة الهاتف: مقفول";
tiltBtn.style.cssText =
  "position:fixed;top:10px;right:10px;padding:8px 12px;font-size:13px;z-index:10;border-radius:8px";
document.body.appendChild(tiltBtn);
tiltBtn.addEventListener("click", async () => {
  const D: any = (window as any).DeviceOrientationEvent;
  if (!tiltOn && D && typeof D.requestPermission === "function") {
    try {
      const r = await D.requestPermission();
      if (r !== "granted") return;
    } catch (_) { return; }
  }
  tiltOn = !tiltOn;
  tiltBtn.textContent = tiltOn ? "إمالة الهاتف: شغال" : "إمالة الهاتف: مقفول";
});
window.addEventListener("deviceorientation", (e) => {
  if (e.gamma !== null) tilt = Math.max(-1, Math.min(1, (e.gamma as number) / 30));
});

// عصا التحكم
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
let pressTimer: number | undefined;
let pressMoved = false;
let startX = 0, startY = 0;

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
  startX = joy.x; startY = joy.y;
  pressMoved = false;
  window.clearTimeout(pressTimer);
  pressTimer = window.setTimeout(() => {
    if (joyId !== null && !pressMoved && !flying && Math.hypot(joy.x, joy.y) < 0.2) takeoff();
  }, LONG_PRESS_MS);
});
base.addEventListener("pointermove", (e) => {
  if (e.pointerId !== joyId) return;
  updateJoy(e);
  if (Math.hypot(joy.x - startX, joy.y - startY) > 0.15) pressMoved = true;
});
function endJoy(e: PointerEvent) {
  if (e.pointerId !== joyId) return;
  joyId = null; joy.x = 0; joy.y = 0;
  window.clearTimeout(pressTimer);
  knob.style.transform = "translate(0px,0px)";
}
base.addEventListener("pointerup", endJoy);
base.addEventListener("pointercancel", endJoy);

// سحب الشاشة يلف الكاميرا
let dragId: number | null = null, lastX = 0, lastY = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (dragId !== null) return;
  dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== dragId) return;
  camera.alpha += (e.clientX - lastX) * 0.006;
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
  if (name === current || !anims[name]) return;
  Object.values(anims).forEach((a) => a.stop());
  anims[name].start(true);
  current = name;
}

type Wing = { node: TransformNode; rest: Quaternion; side: number; tip: boolean };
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

    // نحفظ وضع الجناحين الأصلي بعد أول رسمة
    scene.onAfterRenderObservable.addOnce(() => {
      result.skeletons.forEach((sk) => {
        sk.bones.forEach((bone) => {
          if (!/wing/i.test(bone.name)) return;
          const node = bone.getTransformNode();
          if (!node) return;
          wings.push({
            node,
            rest: getQ(node).clone(),
            side: /left/i.test(bone.name) ? 1 : -1,
            tip: /tip/i.test(bone.name),
          });
        });
      });
    });
  })
  .catch((e) => { alert("Error: " + e); });

function takeoff() {
  if (flying) return;
  flying = true;
  takeoffGrace = 0.7;
  Object.values(anims).forEach((a) => a.stop());
  current = "";
}

function land() {
  flying = false;
  takeoffGrace = 0;
  birdNode.position.y = 0;
  current = "";
  play("idle");
}

scene.onBeforeRenderObservable.add(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  const mag = Math.min(1, Math.hypot(joy.x, joy.y));
  const p = birdNode.position;
  let rollT = 0, pitchT = 0;

  if (!flying) {
    if (mag > 0.1) {
      const fx = -Math.cos(camera.alpha), fz = -Math.sin(camera.alpha);
      const rx = fz, rz = -fx;
      let dx = fx * joy.y + rx * joy.x;
      let dz = fz * joy.y + rz * joy.x;
      const len = Math.hypot(dx, dz);
      dx /= len; dz /= len;
      const running = mag > 0.8;
      const speed = running ? RUN_SPEED : WALK_SPEED;
      p.x += dx * speed * dt;
      p.z += dz * speed * dt;
      const target = Math.atan2(dx, dz) + FACING_OFFSET;
      let diff = target - heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      heading += diff * Math.min(1, dt * 10);
      play(running ? "run" : "walk");
    } else {
      play("idle");
    }
  } else {
    const steer = Math.abs(joy.x) > 0.1 ? joy.x : (tiltOn ? tilt : 0);
    let climb = Math.abs(joy.y) > 0.1 ? joy.y : 0;
    if (takeoffGrace > 0) {
      takeoffGrace -= dt;
      climb = Math.max(climb, 0.8);
    }
    heading += steer * TURN_RATE * dt;
    p.x += Math.sin(heading) * FLY_SPEED * dt;
    p.z += Math.cos(heading) * FLY_SPEED * dt;
    p.y = Math.max(0, Math.min(MAX_ALT, p.y + climb * CLIMB_SPEED * dt));
    rollT = -steer * 0.6;
    pitchT = -climb * 0.5;

    // رفرفة الجناحين
    const gliding = climb < -0.3;
    flapT += dt * FLAP_FREQ * (gliding ? 0.4 : 1);
    const amp = FLAP_AMP * (gliding ? 0.3 : 1);
    wings.forEach((w) => {
      const ang = Math.sin(flapT - (w.tip ? 0.8 : 0)) * amp * (w.tip ? 0.7 : 1) * w.side;
      w.node.rotationQuaternion = w.rest.multiply(Quaternion.RotationAxis(FLAP_AXIS, ang));
    });

    if (p.y <= 0.02 && takeoffGrace <= 0) land();
  }

  const k = Math.min(1, dt * 6);
  roll += (rollT - roll) * k;
  pitch += (pitchT - pitch) * k;
  birdNode.rotation.set(pitch, heading, roll);

  // الأرض بتمشي مع الطائر
  ground.position.x = Math.round(p.x / 4) * 4;
  ground.position.z = Math.round(p.z / 4) * 4;

  // الكاميرا
  if (flying && dragId === null) {
    const want = Math.atan2(-Math.cos(heading), -Math.sin(heading));
    let d = want - camera.alpha;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    camera.alpha += d * Math.min(1, dt * 2.5);
  }
  camera.radius += ((flying ? 3.5 : 2.5) - camera.radius) * Math.min(1, dt * 3);
  camTarget.position.y = 0.3 + Math.max(0, camera.beta - 1.3) * 1.5;

  hud.textContent = flying
    ? "طيران | الارتفاع: " + p.y.toFixed(1)
    : "على الأرض | اضغط مطولًا على العصا للإقلاع";
});

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());
