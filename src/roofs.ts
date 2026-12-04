// أسطح متحركة وثابتة (عربيات، قطارات، مسارات): الطائر يقف عليها من فوق، يتزحزح من الجنب، ويتحرك معاها لو واقف عليها
export type Mover = { x: number; z: number; hx: number; hz: number; bot: number; top: number; dx: number; dz: number };
const groups = new Map<string, Mover[]>();
let ride: Mover | null = null;

export function publish(name: string, list: Mover[]) { groups.set(name, list); }

// أعلى سطح تحت النقطة (x,z) كان الطائر فوقه في الفريم اللي فات
export function roofTop(x: number, z: number, refY: number): number {
  let y = 0;
  groups.forEach((list) => {
    for (const m of list) {
      if (m.top > y && m.top <= refY + 0.05 && Math.abs(x - m.x) < m.hx && Math.abs(z - m.z) < m.hz) y = m.top;
    }
  });
  return y;
}

export function resolve(p: any, r: number, prevY: number) {
  if (ride && Math.abs(p.y - ride.top) < 0.5 && Math.abs(p.x - ride.x) < ride.hx + 2 && Math.abs(p.z - ride.z) < ride.hz + 2) {
    p.x += ride.dx; p.z += ride.dz;
  }
  let on: Mover | null = null;
  groups.forEach((list) => {
    for (const m of list) {
      const ex = m.hx + r * 0.35, ez = m.hz + r * 0.35;
      const dx = p.x - m.x, dz = p.z - m.z;
      if (Math.abs(dx) >= ex || Math.abs(dz) >= ez) continue;
      if (p.y >= m.top) { if (p.y - m.top < 0.35 && Math.abs(dx) < m.hx && Math.abs(dz) < m.hz) on = m; continue; }
      if (p.y < m.bot - 0.3) continue;
      if (prevY >= m.top - 0.3) { p.y = m.top; on = m; continue; }
      const px = ex - Math.abs(dx), pz = ez - Math.abs(dz);
      if (px < pz) p.x = m.x + (dx >= 0 ? ex : -ex); else p.z = m.z + (dz >= 0 ? ez : -ez);
    }
  });
  ride = on;
}
