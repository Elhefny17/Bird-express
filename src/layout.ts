export const N = 9;                       // عدد البلوكات في كل اتجاه (رقم فردي)
export const BLOCK = 120;                 // عرض البلوك بالمتر
export const ROAD = 30;                   // عرض الشارع
export const CELL = BLOCK + ROAD;
export const H = (N - 1) / 2;
export const CITY_SIZE = N * CELL + ROAD;

export type Zone = "park" | "lake" | "downtown" | "commercial" | "residential" | "villas";
export const LAKE_BLOCKS: Array<[number, number]> = [[-2, 1]];

export function zoneOf(i: number, j: number): Zone {
  if (i === 0 && j === 0) return "park";
  for (const [a, b] of LAKE_BLOCKS) if (a === i && b === j) return "lake";
  const d = Math.max(Math.abs(i), Math.abs(j));
  if (d <= 1) return "downtown";
  if (d === 2) return "commercial";
  if (d === 3) return "residential";
  return "villas";
}
export function blockCenter(i: number, j: number): [number, number] {
  return [i * CELL, j * CELL];
}
