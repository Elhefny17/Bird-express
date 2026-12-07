import { Scene, TransformNode, SceneLoader, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const FLOCKS = 3, PER_FLOCK = 7;
const FLOCK_YAW = 0;        // لو الطيور بتطير بضهرها جرّب Math.PI
const BIRD_LEN = 3.4;       // طول الطائر في السرب بالمتر
const FLY_RE = /fly|flap|flight|glide|soar|air/i;

export function setupFlocks(scene: Scene) {
  const flocks: any[] = [];
  let idc = 0;

  function bounds(root: any) {
    let mn = new Vector3(1e9, 1e9, 1e9), mx = new Vector3(-1e9, -1e9, -1e9);
    root.getChildMeshes(false).forEach((m: any) => {
      if (m.getTotalVertices() <= 0) return;
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox;
      mn = Vector3.Minimize(mn, bb.minimumWorld); mx = Vector3.Maximize(mx, bb.maximumWorld);
    });
    return { mn, mx };
  }
  async function loadSpecies(rel: string): Promise<any> {
    try {
      const file = encodeURIComponent(rel.split("/").pop() as string);
      const container: any = await SceneLoader.LoadAssetContainerAsync("/models/birds/", file, scene);
      return { container, hasFly: container.animationGroups.some((g: any) => FLY_RE.test(g.name)), scale: 0, offset: null };
    } catch (e) { return null; }
  }
  function spawnBird(sp: any): any {
    const entries = sp.container.instantiateModelsToScene((n: string) => n + "_fk" + (idc++), false);
    const root = entries.rootNodes[0];
    const holder = new TransformNode("flockbird", scene);
    root.parent = holder;
    if (!sp.scale) {
      root.computeWorldMatrix(true);
      const b = bounds(root);
      const size = b.mx.subtract(b.mn);
      const dm = [size.x, size.y, size.z].sort((a, c) => c - a);
      const ref = dm[0] > 1.5 * dm[1] ? dm[1] : dm[0];
      sp.scale = BIRD_LEN / Math.max(ref, 0.001);
      sp.offset = b.mn.add(size.scale(0.5)).scale(-sp.scale);
    }
    root.scaling.scaleInPlace(sp.scale);
    root.position.copyFrom(sp.offset);
    const fly = entries.animationGroups.find((g: any) => FLY_RE.test(g.name));
    entries.animationGroups.forEach((g: any) => g.stop());
    if (fly) { fly.speedRatio = 0.9 + Math.random() * 0.4; fly.start(true); }
    return { holder, ph: Math.random() * 6, fly: !!fly };
  }

  fetch("/models/manifest.json").then((r) => r.json()).then(async (m: any) => {
    const cand = ((m.birds || []) as string[]).filter((p) => !/dragon|ostrich/i.test(p));
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
    const species: any[] = [];
    let fallback: any = null;
    for (const rel of cand) {      // بنختار بس الطيور اللي ليها أنيميشن طيران
      const sp = await loadSpecies(rel);
      if (!sp) continue;
      if (sp.hasFly) species.push(sp); else { try { sp.container.dispose(); } catch (e) { /* skip */ } }
      if (species.length >= 4) break;
    }
    if (!species.length) return;
    for (let f = 0; f < FLOCKS; f++) {
      const sp = species[f % species.length];
      const birds: any[] = [];
      for (let i = 0; i < PER_FLOCK; i++) birds.push(spawnBird(Math.random() < 0.7 ? sp : species[Math.floor(Math.random() * species.length)]));
      flocks.push({ birds, cx: 0, cz: 0, R: 300, th: Math.random() * 6.28, alt: 120, speed: 22, fresh: true });
    }
  }).catch(() => { /* skip */ });

  function update(dt: number, px: number, pz: number) {
    if (!(window as any).__started) return;
    const t = performance.now() / 1000;
    for (const f of flocks) {
      if (f.fresh || Math.hypot(f.cx - px, f.cz - pz) > 1300) {
        f.cx = px + (Math.random() * 2 - 1) * 500; f.cz = pz + (Math.random() * 2 - 1) * 500;
        f.R = 250 + Math.random() * 200; f.alt = 68 + Math.random() * 8; f.speed = 18 + Math.random() * 8; f.fresh = false;
      }
      f.th += (f.speed / f.R) * dt;
      const cxp = f.cx + Math.cos(f.th) * f.R, czp = f.cz + Math.sin(f.th) * f.R;
      const fx = -Math.sin(f.th), fz = Math.cos(f.th);
      const rx = fz, rz = -fx;
      const h = Math.atan2(fx, fz) + FLOCK_YAW;
      f.birds.forEach((b: any, i: number) => {
        const k = Math.ceil(i / 2), side = i === 0 ? 0 : (i % 2 ? 1 : -1);
        const oz = -k * 5, ox = side * k * 5;
        b.holder.position.set(cxp + fx * oz + rx * ox, f.alt + Math.sin(t * 1.6 + b.ph) * 1.5 + (i % 3) * 1.2, czp + fz * oz + rz * ox);
        b.holder.rotation.y = h; b.holder.rotation.z = -0.2 + (b.fly ? 0 : Math.sin(t * 7 + b.ph) * 0.18);
      });
    }
  }
  return { update };
}
