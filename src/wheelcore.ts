import { BIRDS } from "./storeData";
import { save } from "./save";

const KEY = "skytaxi_wheel";
const FREE_PER_DAY = 2;
const NO_WHEEL = ["dragon", "eagle", "falcon"];            // مش بيدخلوا العجلة
const ALL_OWNED_COINS = 300;                                // لو كل الطيور اتفتحت
// الجوايز ونسبها بالألف (المجموع 1000): 30%، 25%، 20%، 12%، 8%، 4.9%، طائر 0.1%
const PRIZES: Array<[string, number]> = [["30", 300], ["50", 250], ["100", 200], ["150", 120], ["200", 80], ["250", 49], ["bird", 1]];
// شرايح العجلة (شكل بس): الرقم أو "bird"
export const SEGS = ["30", "50", "100", "30", "150", "50", "200", "100", "250", "30", "50", "bird"];

type St = { day: string; used: number };
function load(): St { try { const v = JSON.parse(localStorage.getItem(KEY) || ""); if (v && typeof v.day === "string") return { day: v.day, used: +v.used || 0 }; } catch (_) { /* skip */ } return { day: "", used: 0 }; }
function store(s: St) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* skip */ } }

// تاريخ اليوم (UTC) من الإنترنت، مش من ساعة التليفون
// PHONE_FALLBACK: المواقع بالترتيب، وآخر حل ساعة الموبايل
async function siteDay(): Promise<string | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  const urls = [
    "https://www.cloudflare.com/cdn-cgi/trace",
    "https://one.one.one.one/cdn-cgi/trace",
    "https://timeapi.io/api/Time/current/zone?timeZone=UTC",
  ];
  for (const u of urls) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 4000);
    try {
      const r = await fetch(u, { cache: "no-store", signal: ctl.signal });
      if (!r.ok) continue;
      const text = await r.text();
      const ts = /^ts=(\d+)/m.exec(text);
      if (ts) return new Date(Number(ts[1]) * 1000).toISOString().slice(0, 10);
      const m = /"dateTime"\s*:\s*"(\d{4}-\d{2}-\d{2})/.exec(text);
      if (m) return m[1];
    } catch (_) { /* جرّب اللي بعده */ } finally { clearTimeout(tm); }
  }
  return null;
}
export async function netDay(): Promise<string | null> {
  const net = await siteDay(), saved = load();
  if (net) {
    // لو كان قدّم ساعة الموبايل قبل كده: مفيش لفات مجانية النهارده بس
    if (saved.day > net) store({ day: net, used: FREE_PER_DAY });
    return net;
  }
  // ساعة الموبايل: ومينفعش التاريخ يرجع لورا
  const phone = new Date().toISOString().slice(0, 10);
  return saved.day > phone ? saved.day : phone;
}
export function freeLeft(day: string): number { const s = load(); return s.day === day ? Math.max(0, FREE_PER_DAY - s.used) : FREE_PER_DAY; }

function rand1000(): number {
  const a = new Uint32Array(1);
  const lim = Math.floor(4294967296 / 1000) * 1000;
  do { crypto.getRandomValues(a); } while (a[0] >= lim);
  return a[0] % 1000;
}
function firstLockedBird(): any | null {
  for (const b of BIRDS as any[]) { if (NO_WHEEL.indexOf(b.id) < 0 && !save.owns("bird", b.id)) return b; }
  return null;
}
// بيختار النتيجة، وبيحفظ اللفة والجايزة فورًا (قبل أي حركة)
export function drawAndSave(day: string, free: boolean): { seg: number; coins: number; bird: any | null } {
  let r = rand1000(), key = PRIZES[0][0];
  for (const p of PRIZES) { if (r < p[1]) { key = p[0]; break; } r -= p[1]; }
  let coins = 0, bird: any = null;
  if (key === "bird") { bird = firstLockedBird(); if (!bird) coins = ALL_OWNED_COINS; } else coins = +key;
  const s = load();
  const cur: St = s.day === day ? s : { day, used: 0 };
  if (free) cur.used += 1;
  store(cur);
  if (bird) save.own("bird", bird.id); else save.add(coins);
  const idx: number[] = [];
  SEGS.forEach((g, i) => { if (g === key) idx.push(i); });
  return { seg: idx[Math.floor(Math.random() * idx.length)], coins, bird };
}
