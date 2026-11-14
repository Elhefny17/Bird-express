import {
  Engine, Scene, ArcRotateCamera, HemisphericLight,
  MeshBuilder, Vector3, Color3, Color4, StandardMaterial,
} from "@babylonjs/core";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.53, 0.81, 0.92, 1);

const camera = new ArcRotateCamera("cam", -Math.PI / 2, Math.PI / 3, 12, Vector3.Zero(), scene);
camera.attachControl(canvas, true);

new HemisphericLight("light", new Vector3(0, 1, 0), scene);

const ground = MeshBuilder.CreateGround("ground", { width: 50, height: 50 }, scene);
const groundMat = new StandardMaterial("groundMat", scene);
groundMat.diffuseColor = new Color3(0.3, 0.6, 0.3);
ground.material = groundMat;

const test = MeshBuilder.CreateSphere("test", { diameter: 2 }, scene);
test.position.y = 1;

engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());
