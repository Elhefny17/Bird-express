import { Scene, ParticleSystem, DynamicTexture, Vector3, Color4, Color3, PointLight } from "@babylonjs/core";

export function createDragonFire(scene: Scene) {
  const tex = (name: string, stops: Array<[number, string]>) => {
    const t = new DynamicTexture(name, { width: 128, height: 128 }, scene, true);
    const g = t.getContext() as any;
    g.clearRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
    stops.forEach((s) => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    t.hasAlpha = true; t.update();
    return t;
  };
  const flameTex = tex("fireFlame", [[0, "rgba(255,255,255,1)"], [0.22, "rgba(255,225,130,0.95)"], [0.55, "rgba(255,120,25,0.5)"], [1, "rgba(120,20,0,0)"]]);
  const smokeTex = tex("fireSmoke", [[0, "rgba(90,90,90,0.9)"], [0.6, "rgba(60,60,60,0.35)"], [1, "rgba(40,40,40,0)"]]);
  const sparkTex = tex("fireSpark", [[0, "rgba(255,255,230,1)"], [0.35, "rgba(255,190,80,0.8)"], [1, "rgba(255,120,0,0)"]]);
  const emitter = new Vector3(0, 0, 0);
  function mk(name: string, t: any, cap: number, add: boolean) {
    const ps = new ParticleSystem(name, cap, scene);
    ps.particleTexture = t;
    ps.emitter = emitter;
    ps.blendMode = add ? ParticleSystem.BLENDMODE_ONEONE : ParticleSystem.BLENDMODE_STANDARD;
    ps.minEmitBox = new Vector3(-0.05, -0.05, -0.05);
    ps.maxEmitBox = new Vector3(0.05, 0.05, 0.05);
    ps.emitRate = 0;
    ps.updateSpeed = 0.016;
    return ps;
  }
  const flame = mk("flame", flameTex, 1400, true);
  flame.minLifeTime = 0.25; flame.maxLifeTime = 0.6;
  flame.minEmitPower = 9; flame.maxEmitPower = 16;
  flame.minInitialRotation = 0; flame.maxInitialRotation = 6.28;
  flame.minAngularSpeed = -1.5; flame.maxAngularSpeed = 1.5;
  flame.gravity = new Vector3(0, 3, 0);
  flame.addColorGradient(0, new Color4(1, 1, 0.95, 1));
  flame.addColorGradient(0.2, new Color4(1, 0.82, 0.35, 0.95));
  flame.addColorGradient(0.55, new Color4(1, 0.4, 0.08, 0.6));
  flame.addColorGradient(1, new Color4(0.25, 0.04, 0, 0));
  flame.addSizeGradient(0, 0.25); flame.addSizeGradient(0.35, 0.8); flame.addSizeGradient(1, 1.5);

  const smoke = mk("fsmoke", smokeTex, 300, false);
  smoke.minLifeTime = 0.9; smoke.maxLifeTime = 1.6;
  smoke.minEmitPower = 2; smoke.maxEmitPower = 5;
  smoke.gravity = new Vector3(0, 3.5, 0);
  smoke.minInitialRotation = 0; smoke.maxInitialRotation = 6.28;
  smoke.addColorGradient(0, new Color4(0.25, 0.25, 0.25, 0));
  smoke.addColorGradient(0.25, new Color4(0.22, 0.22, 0.22, 0.32));
  smoke.addColorGradient(1, new Color4(0.1, 0.1, 0.1, 0));
  smoke.addSizeGradient(0, 0.5); smoke.addSizeGradient(1, 2.6);

  const spark = mk("fspark", sparkTex, 200, true);
  spark.minLifeTime = 0.35; spark.maxLifeTime = 0.9;
  spark.minEmitPower = 5; spark.maxEmitPower = 13;
  spark.gravity = new Vector3(0, -7, 0);
  spark.minSize = 0.06; spark.maxSize = 0.14;
  spark.color1 = new Color4(1, 0.9, 0.5, 1); spark.color2 = new Color4(1, 0.5, 0.1, 1);
  spark.colorDead = new Color4(0.4, 0.05, 0, 0);

  flame.start(); smoke.start(); spark.start();

  const light = new PointLight("fireLight", new Vector3(0, 0, 0), scene);
  light.diffuse = new Color3(1, 0.55, 0.2);
  light.specular = new Color3(1, 0.4, 0.1);
  light.range = 30;
  light.intensity = 0;

  let lastK = -1;
  function applyK(k: number) {
    const sz = 0.6 * k, pw = Math.pow(k, 0.6);
    const cfg: Array<[any, number, number, number]> = [[flame, 9, 16, 3], [smoke, 2, 5, 3.5], [spark, 5, 13, -7]];
    cfg.forEach((c) => {
      const ps = c[0];
      ps.minEmitPower = c[1] * pw; ps.maxEmitPower = c[2] * pw;
      ps.gravity = new Vector3(0, c[3] * pw, 0);
      ps.minScaleX = sz; ps.maxScaleX = sz; ps.minScaleY = sz; ps.maxScaleY = sz;
      ps.minEmitBox = new Vector3(-0.05 * k, -0.05 * k, -0.05 * k);
      ps.maxEmitBox = new Vector3(0.05 * k, 0.05 * k, 0.05 * k);
    });
    light.range = 30 * pw;
  }

  function update(mouth: Vector3, dir: Vector3, on: boolean, k = 1) {
    if (Math.abs(k - lastK) > 0.01) { lastK = k; applyK(k); }
    emitter.copyFrom(mouth);
    const sp = 0.16;
    flame.direction1.set(dir.x - sp, dir.y - sp * 0.6, dir.z - sp);
    flame.direction2.set(dir.x + sp, dir.y + sp * 0.8, dir.z + sp);
    smoke.direction1.set(dir.x - 0.3, dir.y + 0.2, dir.z - 0.3);
    smoke.direction2.set(dir.x + 0.3, dir.y + 0.8, dir.z + 0.3);
    spark.direction1.set(dir.x - 0.5, dir.y - 0.2, dir.z - 0.5);
    spark.direction2.set(dir.x + 0.5, dir.y + 0.6, dir.z + 0.5);
    flame.emitRate = on ? 520 : 0;
    smoke.emitRate = on ? 55 : 0;
    spark.emitRate = on ? 90 : 0;
    if (on) {
      light.position.set(mouth.x + dir.x * 1.6 * k, mouth.y + dir.y * 1.6 * k + 0.2, mouth.z + dir.z * 1.6 * k);
      light.intensity = 1.1 + Math.random() * 0.8;
    } else {
      light.intensity = Math.max(0, light.intensity - 0.12);
    }
  }
  return { update };
}
