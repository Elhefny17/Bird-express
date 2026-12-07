import { Scene, TransformNode } from "@babylonjs/core";
import { rnd, shade, src } from "./humanmat";
import { shadow } from "./humanextra";
import { buildLower } from "./humanlower";
import { buildTorso, buildArms } from "./humanupper";
import { buildHead } from "./humanhead";

export function makeHuman(scene: Scene, o: any, H: number): any {
  const root = new TransformNode("fig", scene);
  const J = (p: TransformNode, x: number, y: number, z: number) => { const n = new TransformNode("j", scene); n.parent = p; n.position.set(x, y, z); return n; };
  const put = (shape: string, p: TransformNode, color: string, kind: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const m: any = src(scene, shape, color, kind).createInstance("hp");
    m.parent = p; m.position.set(x, y, z);
    m.scaling.set(w, shape === "c" ? h / 1.6 : h, d); m.isPickable = false;
    return m;
  };
  const sk = o.skin, female = o.style === "long" || o.style === "ponytail";
  const c: any = { scene, J, put, o, sk, dk: shade(sk, 0.78), female, full: o.lod === 0, cloth: o.shirt || sk, ck: o.shirt ? "cloth" : "skin" };
  c.hip = J(root, 0, 0.92, 0);
  const lo = buildLower(c);
  const spine = buildTorso(c);
  const hd = buildHead(c, spine);
  const ar = buildArms(c, spine);
  if (o.shadow) {
    const shd = shadow(scene).createInstance("hsh");
    shd.parent = root; shd.rotation.x = Math.PI / 2; shd.position.y = 0.025; shd.scaling.set(1.7, 1.7, 1); shd.isPickable = false;
  }
  root.scaling.setAll((H * rnd(0.94, 1.06)) / 1.95);
  root.scaling.x *= rnd(0.92, 1.1);
  return { root, hip: c.hip, spine, neck: hd.neck, lids: hd.lids, mouth: hd.mouth, lip: hd.lip, ...lo, ...ar,
    ph: rnd(0, 6.28), female, loud: false, kickT: 0, angry: 0, rt: -1, look: 0, lookTo: 0, heard: false };
}

export function poseHuman(f: any, mode: string, t: number) {
  const w = t + f.ph;
  let tl = 0, tr = 0, kl = 0, kr = 0, sl = 0, sr = 0, el = -0.1, er = -0.1, lean = 0, hy = 0.92;
  let hz = 0, hyaw = 0, syaw = 0, nx = 0.03, ny = 0, fl = 0, fr = 0;
  switch (mode) {
    case "walk": {
      const p = w * 6.5, s = Math.sin(p), c = Math.cos(p);
      tl = s * 0.55; tr = -s * 0.55; kl = Math.max(0, -c) * 0.9; kr = Math.max(0, c) * 0.9;
      sl = -s * 0.5; sr = s * 0.5; el = er = -0.35; hy = 0.92 + Math.abs(c) * 0.025 - 0.015; lean = 0.05;
      hz = c * 0.04; hyaw = s * 0.1; syaw = -s * 0.14; fl = Math.max(-0.15, tl * 0.6); fr = Math.max(-0.15, tr * 0.6); break;
    }
    case "wade": {
      const p = w * 3.2, s = Math.sin(p), c = Math.cos(p);
      tl = s * 0.35; tr = -s * 0.35; kl = Math.max(0, -c) * 0.6; kr = Math.max(0, c) * 0.6;
      sl = -0.7 + Math.sin(w * 2.2) * 0.35; sr = -0.7 + Math.sin(w * 2.2 + 2) * 0.35; el = er = -0.7;
      hy = 0.92 + Math.abs(c) * 0.012 - 0.01; lean = 0.04; syaw = -s * 0.08; break;
    }
    case "run": {
      const p = w * 10, s = Math.sin(p), c = Math.cos(p);
      tl = s * 0.95; tr = -s * 0.95; kl = Math.max(0, -c) * 1.6; kr = Math.max(0, c) * 1.6;
      sl = -s * 0.9; sr = s * 0.9; el = er = -1.4; hy = 0.92 + Math.abs(c) * 0.05 - 0.04; lean = 0.22;
      hz = c * 0.05; hyaw = s * 0.18; syaw = -s * 0.25; fl = Math.max(-0.2, tl * 0.7); fr = Math.max(-0.2, tr * 0.7); break;
    }
    case "cheer": {
      sl = -2.9 + Math.sin(w * 9) * 0.3; sr = -2.9 + Math.sin(w * 9 + 1.3) * 0.3; el = er = -0.25; kl = kr = 0.25;
      hy = 0.92 + Math.abs(Math.sin(w * 4.5)) * 0.15 - 0.05; nx = -0.35; break;
    }
    case "swim": {
      sl = w * 6; sr = w * 6 + Math.PI; el = er = -0.4;
      const s = Math.sin(w * 14); tl = s * 0.3; tr = -s * 0.3; kl = Math.max(0, s) * 0.4; kr = Math.max(0, -s) * 0.4;
      nx = -0.9; ny = Math.sin(w * 3) * 0.5; break;
    }
    case "swing": {
      tl = tr = -1.45 + Math.sin(w * 3) * 0.2; kl = kr = 1.3 + Math.sin(w * 3 + 1) * 0.25;
      sl = sr = -2.3 + Math.sin(w * 6) * 0.2; el = er = -0.5; hy = 0.1; nx = -0.2; break;
    }
    default: {
      const b = Math.sin(w * 2); hy = 0.92 + b * 0.006; sl = b * 0.04; sr = -b * 0.04; el = er = -0.12; kl = kr = 0.04;
      ny = Math.sin(w * 0.5) * 0.4; hz = Math.sin(w * 0.7) * 0.03;
    }
  }
  if (f.kickT > 0) { tr = -1.25 * Math.min(1, f.kickT / 0.15); kr = 0.3; }
  if (f.rt >= 0 && f.rt < 0.8) { ny = f.look * 0.8; syaw += f.look * 0.2; nx = 0.05; }
  const shout = f.angry > 0 || mode === "cheer";
  if (f.angry > 0) { sr = -2.6 + Math.sin(w * 14) * 0.6; er = -0.3 + Math.sin(w * 14) * 0.3; sl = -0.5; el = -1.8; ny = f.look * 0.5; nx = -0.1; }
  f.tL.rotation.x = tl; f.tR.rotation.x = tr; f.kL.rotation.x = kl; f.kR.rotation.x = kr;
  f.sL.rotation.x = sl; f.sR.rotation.x = sr; f.eL.rotation.x = el; f.eR.rotation.x = er;
  f.aL.rotation.x = fl; f.aR.rotation.x = fr;
  f.spine.rotation.x = lean; f.spine.rotation.y = syaw; f.spine.rotation.z = mode === "swim" ? Math.sin(w * 3) * 0.3 : 0;
  f.hip.position.y = hy; f.hip.rotation.z = hz; f.hip.rotation.y = hyaw;
  f.neck.rotation.x = nx; f.neck.rotation.y = ny;
  f.root.rotation.x = mode === "swim" ? 1.45 : 0;
  f.spine.scaling.y = 1 + Math.sin(w * 2.2) * 0.012;
  const bc = (t + f.ph * 3) % 4.2, bl = bc < 0.16 ? Math.sin((bc / 0.16) * Math.PI) : 0;
  for (const lid of f.lids) { lid.scaling.y = 0.02 + bl * 0.02; lid.position.y = 0.193 - bl * 0.014; }
  const open = shout ? 0.6 + 0.4 * Math.sin(w * 16) : 0;
  if (f.lip) f.lip.position.y = 0.093 - open * 0.028;
  if (f.mouth) { f.mouth.scaling.y = 0.002 + open * 0.03; f.mouth.position.y = 0.1 - open * 0.012; }
}
