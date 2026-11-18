export const BLOCK = 96;                      // عرض البلوك (المباني)
export const SIDE = 3;                        // الرصيف
export const ASPH = 18;                       // الأسفلت
export const CELL = BLOCK + 2 * SIDE + ASPH;  // 120 متر
export const HOME_X = 16, HOME_Z = 12;         // مكان بيت الطائر
export const SPAWN_X = 16, SPAWN_Z = 4;      // مكان بداية الطائر
export type District = "park" | "lake" | "downtown" | "commercial" | "residential" | "suburb";

export function h2(i: number, j: number, s: number): number {
  let x = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 144665)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}
export function vnoise(x: number, y: number, s: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function lakeAt(i: number, j: number): boolean {
  if (i >= 1 && i <= 2 && j >= -1 && j <= 0) return true;
  const si = Math.floor(i / 8), sj = Math.floor(j / 8);
  if (h2(si, sj, 41) > 0.35) return false;
  const oi = si * 8 + 2 + Math.floor(h2(si, sj, 42) * 4);
  const oj = sj * 8 + 2 + Math.floor(h2(si, sj, 43) * 4);
  if (Math.hypot(oi + 0.5 - 1.5, oj + 1) < 5) return false;
  return i >= oi && i <= oi + 1 && j >= oj && j <= oj + 1;
}
export function districtOf(i: number, j: number): District {
  if (i === 0 && j === 0) return "park";
  if (lakeAt(i, j)) return "lake";
  const d = Math.hypot(i, j);
  const u = vnoise(i / 6, j / 6, 11) * 0.7 + vnoise(i / 2.5, j / 2.5, 12) * 0.3 + 0.3 * Math.max(0, 1 - d / 7);
  const m = vnoise(i / 8 + 50, j / 8 + 50, 13);
  const r = h2(i, j, 14);
  
  if (d > 1 && r < 0.04) return "park";
  if (u > 0.66) return "downtown";
  if (u > 0.54) return "commercial";
  if (u > 0.42) return "residential";
  return "suburb";
}
