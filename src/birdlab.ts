import {
  Engine, Scene, ArcRotateCamera, HemisphericLight, Vector3, SceneLoader, Color4,
  MeshBuilder, StandardMaterial, Color3, TransformNode, Quaternion,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const canvas = document.getElementById("c") as HTMLCanvasElement;
const bar = document.getElementById("bar") as HTMLElement;
const info = document.getElementById("info") as HTMLElement;
const engine = new Engine(canvas, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.55, 0.7, 0.9, 1);
const cam = new ArcRotateCamera("cam", -Math.PI / 2, 1.15, 5, Vector3.Zero(), scene);
cam.minZ = 0.05;
cam.attachControl(canvas, true);
new HemisphericLight("l", new Vector3(0.3, 1, 0.2), scene);
const ground = MeshBuilder.CreateGround("g", { width: 400, height: 400 }, scene);
const gm = new StandardMaterial("gm", scene);
gm.diffuseColor = new Color3(0.35, 0.6, 0.35);
gm.specularColor = Color3.Black();
ground.material = gm;
const node = new TransformNode("bird", scene);
cam.lockedTarget = node as any;

let cur: any = null, mode = "", ang = 0, t = 0, flip = false, axis = 2, flyAnim = false;
let wings: Array<{ n: any; rest: any; side: number }> = [];
const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const say = (s: string) => { info.textContent = s; };

const rowBirds = document.createElement("div");
const rowAnims = document.createElement("div");
const rowTests = document.createElement("div");
bar.append(rowBirds, rowAnims, rowTests);
function btn(label: string, fn: () => void, parent: HTMLElement) {
  const b = document.createElement("button");
  b.textContent = label; b.onclick = fn; parent.appendChild(b);
  return b;
}
const findAnim = (re: RegExp) => (cur ? cur.animationGroups.find((g: any) => re.test(g.name)) : null);

function resetPose() {
  mode = "";
  if (!cur) return;
  cur.animationGroups.forEach((g: any) => g.stop());
  wings.forEach((w) => { w.n.rotationQuaternion = w.rest.clone(); });
  node.position.set(0, 0, 0); node.rotation.set(0, 0, 0);
}

function setMode(m: string) {
  if (!cur) return;
  resetPose();
  if (m === "") {
    const i = findAnim(/idle|stand|breath/i);
    if (i) i.start(true);
    say("إيقاف"); return;
  }
  mode = m;
  let g: any = null, what = "";
  const only = cur.animationGroups.length === 1 ? cur.animationGroups[0] : null;
  if (m === "walk") { g = findAnim(/walk/i) || findAnim(/run|trot/i); what = "مشي"; }
  if (m === "run") { g = findAnim(/run|gallop|trot|sprint/i) || findAnim(/walk/i); what = "جري"; }
  if (m === "fly") { g = findAnim(/fly|flap|flight|glide|soar|air|wing/i) || only; what = "طيران"; }
  flyAnim = m === "fly" && !!g;
  if (g) { g.start(true); say(what + " ✅ أنيميشن: " + g.name); }
  else if (m === "fly") say(wings.length ? "طيران ⚠️ مفيش أنيميشن: رفرفة بالكود حوالين محور " + "XYZ"[axis] + " (غيّر المحور لو غلط)" : "طيران ❌ مفيش أنيميشن ولا عظام جناح");
  else say(what + " ❌ مفيش أنيميشن (هيتحرك منزلق من غير رجلين)");
}

async function loadBird(rel: string) {
  if (cur) {
    resetPose();
    cur.animationGroups.forEach((a: any) => a.dispose());
    cur.skeletons.forEach((s: any) => s.dispose());
    cur.meshes.forEach((m: any) => m.dispose(false, true));
    cur = null;
  }
  wings = [];
  say("تحميل " + rel + " ...");
  try {
    const parts = rel.split("/");
    const file = encodeURIComponent(parts.pop() as string);
    const dir = parts.map(encodeURIComponent).join("/");
    const r: any = await SceneLoader.ImportMeshAsync("", "/models/" + dir + "/", file, scene);
    r.animationGroups.forEach((a: any) => a.stop());
    const root = r.meshes[0];
    root.computeWorldMatrix(true);
    let b = root.getHierarchyBoundingVectors(true);
    const size = b.max.subtract(b.min);
    root.scaling.scaleInPlace(1.2 / Math.max(size.x, size.y, size.z, 0.001));
    root.computeWorldMatrix(true);
    b = root.getHierarchyBoundingVectors(true);
    root.position.y -= b.min.y;
    root.parent = node;
    cur = r;
    const seen = new Set<any>();
    const addW = (n: any, name: string) => {
      if (!n || seen.has(n)) return;
      seen.add(n);
      if (!n.rotationQuaternion) n.rotationQuaternion = Quaternion.FromEulerVector(n.rotation);
      wings.push({ n, rest: n.rotationQuaternion.clone(), side: /right|[_.\- ]r$|^r[_.\- ]/i.test(name) ? -1 : 1 });
    };
    let bones = 0, legs = 0;
    r.skeletons.forEach((sk: any) => sk.bones.forEach((bo: any) => {
      bones++;
      if (/wing/i.test(bo.name)) addW(bo.getTransformNode(), bo.name);
      if (/leg|foot|thigh|toe|claw|knee|calf|hoof|paw/i.test(bo.name)) legs++;
    }));
    r.meshes.forEach((m: any) => { if (/wing/i.test(m.name)) addW(m, m.name); });
    rowAnims.innerHTML = "";
    r.animationGroups.forEach((g: any) => btn("▶ " + g.name, () => { resetPose(); g.start(true); say("أنيميشن: " + g.name); }, rowAnims));
    const idle = findAnim(/idle|stand|breath/i);
    if (idle) idle.start(true);
    cam.radius = 4;
    say(rel.split("/").pop() + " | عظام " + bones + " | أجنحة " + wings.length + " | رجلين " + legs +
        " | أنيميشن: " + (r.animationGroups.map((g: any) => g.name).join(", ") || "مفيش"));
  } catch (e) { say("خطأ: " + e); }
}

btn("🚶 مشي", () => setMode("walk"), rowTests);
btn("🏃 جري", () => setMode("run"), rowTests);
btn("🕊️ طيران", () => setMode("fly"), rowTests);
btn("⏹ إيقاف", () => setMode(""), rowTests);
btn("↔ اتجاه", () => { flip = !flip; say("قلبت الاتجاه"); }, rowTests);
btn("محور XYZ", () => { axis = (axis + 1) % 3; say("محور الرفرفة: " + "XYZ"[axis]); }, rowTests);

fetch("/models/manifest.json").then((r) => r.json()).then((man: any) => {
  ["birds", "animals", "people"].forEach((k) => {
    const h = document.createElement("b"); h.textContent = " " + k + ": "; h.style.color = "#ffd54f"; rowBirds.appendChild(h);
    ((man[k] || []) as string[]).forEach((rel: string) =>
      btn((rel.split("/").pop() as string).replace(".glb", "").slice(0, 16), () => loadBird(rel), rowBirds));
  });
}).catch((e) => say("manifest: " + e));

scene.onBeforeRenderObservable.add(() => {
  const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
  t += dt;
  if (!cur || !mode) return;
  const sp = mode === "walk" ? 1.6 : mode === "run" ? 4.5 : 9;
  const R = mode === "fly" ? 14 : 6;
  ang += (sp / R) * dt;
  node.position.set(Math.cos(ang) * R, mode === "fly" ? 6 + Math.sin(ang * 3) * 1.2 : 0, Math.sin(ang) * R);
  node.rotation.y = -ang + (flip ? Math.PI : 0);
  if (mode === "fly" && !flyAnim) {
    for (const w of wings) w.n.rotationQuaternion = w.rest.multiply(Quaternion.RotationAxis(AXES[axis], w.side * Math.sin(t * 12) * 0.9));
  }
});

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());
