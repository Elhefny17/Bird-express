import { Vector3 } from "@babylonjs/core";

const SECONDS = 4;      // بنحمّل للمكان اللي الطائر هيوصله بعد كام ثانية
const MAX_LEAD = 180;   // أقصى مسافة قدامه بالمتر (عشان اللي تحته يفضل محمّل)
const ahead = new Vector3();
let lx = 0, lz = 0, vx = 0, vz = 0, last = 0;

export function predict(p: Vector3): Vector3 {
  const now = performance.now(), dt = (now - last) / 1000;
  if (last && dt > 0 && dt < 0.5) {
    const k = Math.min(1, dt * 2);   // تنعيم السرعة
    vx += ((p.x - lx) / dt - vx) * k;
    vz += ((p.z - lz) / dt - vz) * k;
  } else { vx = 0; vz = 0; }
  last = now; lx = p.x; lz = p.z;
  const lead = Math.hypot(vx, vz) * SECONDS;
  const s = lead > MAX_LEAD ? MAX_LEAD / lead : 1;
  ahead.set(p.x + vx * SECONDS * s, p.y, p.z + vz * SECONDS * s);
  return ahead;
}
