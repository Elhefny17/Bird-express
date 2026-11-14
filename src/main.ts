import {
  Engine, Scene, ArcRotateCamera, HemisphericLight, MeshBuilder, Vector3,
  Color3, Color4, StandardMaterial, SceneLoader, TransformNode, DynamicTexture,
  AnimationGroup,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const FILE = "pigeon-base.glb";
const BIRD_SIZE = 0.6;
const FACING_OFFSET = 0; // لو الحمامة بتمشي بضهرها غيّره لـ Math.PI
const WALK_SPEED = 1.5;
const RUN_SPEED = 4;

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

// أرض مربعات مؤقتة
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
  })
  .catch((e) => { document.title = "Error: " + e; alert("Error: " + e); });

// الحركة
let heading = 0;
scene.onBeforeRenderObservable.add(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  camTarget.position.y = 0.3 + Math.max(0, camera.beta - 1.3) * 1.5;
  const mag = Math.min(1, Math.hypot(joy.x, joy.y));
  if (mag > 0.1) {
    const fx = -Math.cos(camera.alpha), fz = -Math.sin(camera.alpha);
    const rx = fz, rz = -fx;
    let dx = fx * joy.y + rx * joy.x;
    let dz = fz * joy.y + rz * joy.x;
    const len = Math.hypot(dx, dz);
    dx /= len; dz /= len;
    const running = mag > 0.8;
    const speed = running ? RUN_SPEED : WALK_SPEED;
    birdNode.position.x += dx * speed * dt;
    birdNode.position.z += dz * speed * dt;
    const target = Math.atan2(dx, dz) + FACING_OFFSET;
    let diff = target - heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    heading += diff * Math.min(1, dt * 10);
    birdNode.rotation.y = heading;
    play(running ? "run" : "walk");
  } else {
    play("idle");
  }
});

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());
