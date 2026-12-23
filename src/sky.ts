import {
  Scene, Color3, Color4, Vector3, HemisphericLight, DirectionalLight, MeshBuilder,
  StandardMaterial, DynamicTexture, TransformNode, Engine,
  PhotoDome,
} from "@babylonjs/core";

export type Mode = "day" | "night";

function wrap(v: number, R: number): number {
  return ((((v + R) % (2 * R)) + 2 * R) % (2 * R)) - R;
}

export function setupSky(scene: Scene) {
  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
  hemi.specular = Color3.Black();
  const dirLight = new DirectionalLight("dirLight", new Vector3(-0.4, -0.7, -0.3), scene);
  dirLight.specular = Color3.Black();

  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = 1100;
  scene.fogEnd = 3500;

  const sunDir = new Vector3(0.4, 0.7, 0.3).normalize();
  const moonDir = new Vector3(-0.3, 0.6, 0.5).normalize();

  // الشمس
  const sun = MeshBuilder.CreateSphere("sun", { diameter: 60, segments: 12 }, scene);
  sun.position = sunDir.scale(900);
  sun.infiniteDistance = true;
  sun.isPickable = false;
  const sunMat = new StandardMaterial("sunMat", scene);
  sunMat.disableLighting = true;
  sunMat.emissiveColor = new Color3(1, 0.95, 0.7);
  sunMat.fogEnabled = false;
  sun.material = sunMat;

  // القمر
  const moon = MeshBuilder.CreateSphere("moon", { diameter: 45, segments: 12 }, scene);
  moon.position = moonDir.scale(900);
  moon.infiniteDistance = true;
  moon.isPickable = false;
  const moonMat = new StandardMaterial("moonMat", scene);
  moonMat.disableLighting = true;
  moonMat.emissiveColor = new Color3(0.85, 0.9, 1);
  moonMat.fogEnabled = false;
  moon.material = moonMat;

  // النجوم
  const st = new DynamicTexture("stars", { width: 1024, height: 512 }, scene, false);
  const ctx = st.getContext() as any;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 500; i++) {
    const x = Math.random() * 1024, y = Math.random() * 512;
    const r = Math.random() * 1.4 + 0.4;
    ctx.globalAlpha = 0.5 + Math.random() * 0.5;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  st.update();
  const stars = MeshBuilder.CreateSphere("stars", { diameter: 1800, segments: 16 }, scene);
  stars.infiniteDistance = true;
  stars.isPickable = false;
  const starsMat = new StandardMaterial("starsMat", scene);
  starsMat.disableLighting = true;
  starsMat.backFaceCulling = false;
  starsMat.diffuseColor = Color3.Black();
  starsMat.specularColor = Color3.Black();
  starsMat.emissiveTexture = st;
  starsMat.alpha = 0.99;
  starsMat.alphaMode = Engine.ALPHA_ADD;
  starsMat.fogEnabled = true;
  starsMat.fogEnabled = false;
  stars.material = starsMat;

  // السحاب
  const cloudSrc = MeshBuilder.CreateSphere("cloudSrc", { diameter: 1, segments: 6 }, scene);
  cloudSrc.isVisible = false;
  const cloudMat = new StandardMaterial("cloudMat", scene);
  cloudMat.disableLighting = true;
  cloudMat.specularColor = Color3.Black();
  cloudSrc.material = cloudMat;

  type Cloud = { node: TransformNode; bx: number; bz: number; y: number };
  const clouds: Cloud[] = [];
  for (let i = 0; i < 0; i++) {
    const node = new TransformNode("cloud" + i, scene);
    const n = 4 + Math.floor(Math.random() * 3);
    for (let j = 0; j < n; j++) {
      const inst = cloudSrc.createInstance("c" + i + "_" + j);
      inst.parent = node;
      inst.position.set((Math.random() - 0.5) * 80, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 40);
      inst.scaling.set(35 + Math.random() * 35, 12 + Math.random() * 10, 25 + Math.random() * 20);
      inst.isPickable = false;
    }
    clouds.push({
      node,
      bx: (Math.random() * 2 - 1) * 600,
      bz: (Math.random() * 2 - 1) * 600,
      y: 150 + Math.random() * 120,
    });
  }

  let time = 0;

  // سما JPG حقيقية (لو الملفات موجودة في public/sky)
  let currentMode: Mode = "day";
  const domes: Record<string, PhotoDome | null> = { day: null, night: null };

  function applyDome() {
    (["day", "night"] as Mode[]).forEach((m) => {
      const d = domes[m];
      if (d) d.mesh.setEnabled(currentMode === m);
    });
    const has = !!domes[currentMode];
    sun.setEnabled(currentMode === "day" && !has);
    moon.setEnabled(currentMode === "night" && !has);
    stars.setEnabled(currentMode === "night" && !has);
  }

  (["day", "night"] as Mode[]).forEach((m) => {
    const url = "/sky/" + m + ".jpg";
    fetch(url, { method: "HEAD" })
      .then((r) => {
        const ct = r.headers.get("content-type") || "";
        if (!r.ok || ct.indexOf("image") < 0) return;
        const d = new PhotoDome("dome_" + m, url, { resolution: 32, size: 40000 }, scene);
        d.mesh.isPickable = false;
        d.mesh.infiniteDistance = true;
        if (d.mesh.material) (d.mesh.material as any).fogEnabled = false;
        domes[m] = d;
        applyDome();
      })
      .catch(() => {});
  });

  function setMode(mode: Mode) {
    currentMode = mode;
    const day = mode === "day";
    const sky = day ? new Color3(0.53, 0.81, 0.92) : new Color3(0.03, 0.05, 0.12);
    scene.clearColor = new Color4(sky.r, sky.g, sky.b, 1);
    scene.fogColor = sky;

    hemi.intensity = day ? 0.85 : 0.35;
    hemi.diffuse = day ? new Color3(1, 1, 1) : new Color3(0.45, 0.55, 0.9);
    hemi.groundColor = day ? new Color3(0.5, 0.55, 0.5) : new Color3(0.1, 0.12, 0.2);

    dirLight.direction = (day ? sunDir : moonDir).scale(-1);
    dirLight.intensity = day ? 0.9 : 0.35;
    dirLight.diffuse = day ? new Color3(1, 0.97, 0.9) : new Color3(0.6, 0.7, 1);

    applyDome();

    cloudMat.emissiveColor = day ? new Color3(0.96, 0.98, 1) : new Color3(0.16, 0.19, 0.3);
  }

  function update(pos: Vector3, dt: number) {
    time += dt;
    const R = 600;
    const drift = time * 3;
    clouds.forEach((c) => {
      c.node.position.x = pos.x + wrap(c.bx + drift - pos.x, R);
      c.node.position.z = pos.z + wrap(c.bz - pos.z, R);
      c.node.position.y = c.y;
    });
  }

  setMode("day");
  return { setMode, update };
}
