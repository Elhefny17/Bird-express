import { Scene, MeshBuilder, StandardMaterial, DynamicTexture, Color3 } from "@babylonjs/core";

// علامة 😡 فوق راس أي حد البيضة وقعت جنبه (ناس الملعب والسباحة والملاهي والزبون)
export function setupReactor(scene: Scene) {
  const t = new DynamicTexture("reactTex", { width: 128, height: 128 }, scene, true);
  const g = t.getContext() as any;
  g.clearRect(0, 0, 128, 128); g.font = "100px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("😡", 64, 70);
  t.hasAlpha = true; t.update();
  const m = new StandardMaterial("reactMat", scene);
  m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.emissiveColor = Color3.White(); m.disableLighting = true; m.backFaceCulling = false;
  const srcM = MeshBuilder.CreatePlane("reactSrc", { size: 1 }, scene);
  srcM.material = m; srcM.isVisible = false;
  const act: any[] = [];
  const pop = (get: () => any, h: number) => {
    const b = srcM.clone("rb"); b.isVisible = false; b.billboardMode = 7; b.scaling.setAll(h * 0.55); b.isPickable = false;
    act.push({ b, get, h, t: 3.8 });
  };
  window.addEventListener("sky:egghit", (e: any) => {
    if (!e || !e.detail) return;
    const x = e.detail.x, z = e.detail.z, cand: any[] = [];
    const vs: any[] = (window as any).__venues || [];
    for (const v of vs) for (const a of v.agents || []) {
      const q = a.f.root.getAbsolutePosition(), d = Math.hypot(q.x - x, q.z - z);
      if (d < 14) cand.push({ d, a });
    }
    cand.sort((p, q) => p.d - q.d);
    cand.slice(0, 5).forEach((c) => pop(() => c.a.f.root.getAbsolutePosition(), 3.2));
    const cu = (window as any).__cust ? (window as any).__cust() : null;
    if (cu && !cu.isDisposed() && Math.hypot(cu.position.x - x, cu.position.z - z) < 7) pop(() => cu.position, 7.5);
  });
  scene.onBeforeRenderObservable.add(() => {
    const dt = scene.getEngine().getDeltaTime() / 1000;
    for (let i = act.length - 1; i >= 0; i--) {
      const a = act[i];
      a.t -= dt;
      let p: any = null;
      try { p = a.get(); } catch (e) { p = null; }
      if (a.t <= 0 || !p) { a.b.dispose(); act.splice(i, 1); continue; }
      a.b.isVisible = a.t < 3.0;
      a.b.position.set(p.x, p.y + a.h * 1.25, p.z);
    }
  });
}
