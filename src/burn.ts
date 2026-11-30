import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, ParticleSystem, Vector3, Color4, Color3 } from "@babylonjs/core";

export function createBurn(scene: Scene, ray: (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, range: number) => any) {
  const mkTex = (name: string, stops: Array<[number, string]>) => {
    const t = new DynamicTexture(name, { width: 128, height: 128 }, scene, true);
    const g = t.getContext() as any;
    g.clearRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
    stops.forEach((s) => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    t.hasAlpha = true; t.update();
    return t;
  };
  const soot = mkTex("sootTex", [[0, "rgba(8,5,3,0.95)"], [0.55, "rgba(20,12,8,0.7)"], [1, "rgba(20,12,8,0)"]]);
  const flameTex = mkTex("bFlame", [[0, "rgba(255,255,230,1)"], [0.3, "rgba(255,170,60,0.85)"], [0.65, "rgba(230,70,10,0.4)"], [1, "rgba(60,10,0,0)"]]);
  const spots: any[] = [];
  for (let i = 0; i < 10; i++) {
    const decal = MeshBuilder.CreatePlane("soot" + i, { size: 1 }, scene);
    const dm = new StandardMaterial("sootM" + i, scene);
    dm.diffuseTexture = soot; dm.useAlphaFromDiffuseTexture = true; dm.specularColor = Color3.Black();
    dm.backFaceCulling = false; dm.zOffset = -8; dm.alpha = 0;
    decal.material = dm; decal.isPickable = false; decal.setEnabled(false);
    const em = new Vector3(0, -999, 0);
    const ps = new ParticleSystem("bf" + i, 90, scene);
    ps.particleTexture = flameTex; ps.emitter = em; ps.blendMode = ParticleSystem.BLENDMODE_ONEONE;
    ps.minLifeTime = 0.4; ps.maxLifeTime = 1.0; ps.minEmitPower = 0.8; ps.maxEmitPower = 2.2;
    ps.direction1 = new Vector3(-0.25, 1, -0.25); ps.direction2 = new Vector3(0.25, 1.6, 0.25);
    ps.gravity = new Vector3(0, 2.5, 0); ps.emitRate = 0; ps.updateSpeed = 0.016;
    ps.minInitialRotation = 0; ps.maxInitialRotation = 6.28;
    ps.addColorGradient(0, new Color4(1, 0.95, 0.7, 1)); ps.addColorGradient(0.35, new Color4(1, 0.55, 0.12, 0.8));
    ps.addColorGradient(0.75, new Color4(0.6, 0.15, 0.03, 0.4)); ps.addColorGradient(1, new Color4(0.1, 0.05, 0.03, 0));
    ps.addSizeGradient(0, 0.5); ps.addSizeGradient(0.4, 1.1); ps.addSizeGradient(1, 0.7);
    ps.start();
    spots.push({ decal, dm, ps, em, life: 0, age: 0, x: 0, y: 0, z: 0 });
  }
  function addSpot(h: any, k: number) {
    const sz = 1.6 * Math.pow(k, 0.5);
    for (const s of spots) if (s.life > 0 && Math.hypot(s.x - h.x, s.y - h.y, s.z - h.z) < sz * 0.8) { s.life = 8; return; }
    let sp: any = null;
    for (const s of spots) if (s.life <= 0) { sp = s; break; }
    if (!sp) { sp = spots[0]; for (const s of spots) if (s.life < sp.life) sp = s; }
    sp.life = 8; sp.age = 0; sp.x = h.x; sp.y = h.y; sp.z = h.z;
    sp.decal.setEnabled(true);
    sp.decal.position.set(h.x + h.nx * 0.07, h.y + h.ny * 0.07, h.z + h.nz * 0.07);
    sp.decal.scaling.setAll(sz * 1.6);
    sp.decal.lookAt(new Vector3(h.x + h.nx, h.y + h.ny, h.z + h.nz));
    sp.em.set(h.x + h.nx * 0.2, h.y + h.ny * 0.2, h.z + h.nz * 0.2);
    const sc = 0.5 * Math.pow(k, 0.5);
    sp.ps.minScaleX = sc; sp.ps.maxScaleX = sc; sp.ps.minScaleY = sc; sp.ps.maxScaleY = sc;
  }
  let tick = 0;
  function update(dt: number, mouth: Vector3, dir: Vector3, on: boolean, k: number) {
    tick -= dt;
    if (on && tick <= 0) {
      tick = 0.16;
      const rng = 7 * Math.pow(k, 0.6);
      for (const o of [[0, 0, 0], [0.12, 0.04, -0.12], [-0.12, -0.04, 0.12]]) {
        const dx = dir.x + o[0], dy = dir.y + o[1], dz = dir.z + o[2];
        const l = Math.hypot(dx, dy, dz);
        const h = ray(mouth.x, mouth.y, mouth.z, dx / l, dy / l, dz / l, rng);
        if (h) addSpot(h, k);
      }
    }
    for (const s of spots) {
      if (s.life <= 0) continue;
      s.life -= dt; s.age += dt;
      s.dm.alpha = 0.85 * Math.min(1, s.age / 0.6) * Math.min(1, s.life / 3);
      s.ps.emitRate = s.life > 0.5 ? 42 * Math.min(1, s.life / 2.5) * Math.min(1, s.age / 0.4) : 0;
      if (s.life <= 0) { s.decal.setEnabled(false); s.ps.emitRate = 0; s.em.y = -999; }
    }
  }
  return { update };
}
