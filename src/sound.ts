import { CELL, districtOf } from "./layout";
import { save } from "./save";

const MASTER = 0.85;
const A = "/audio/";
// الطائر → ملف صوته
const CALL: Record<string, string> = {
  pigeon: "pigeon", "homing-pigeon": "pigeon", ostrich1: "ostrich", ostrich2: "ostrich", sparrow: "sparrow", robin: "robin",
  crow: "crow", owl: "owl", kingfisher: "kingfisher", duck: "duck", parrot: "parrot", falcon: "falcon", eagle: "eagle", dragon: "dragon",
};
const BIG = new Set(["eagle", "falcon", "owl", "dragon", "duck", "crow", "ostrich1", "ostrich2", "parrot"]);   // رفرفة كبيرة
const F = {
  city: A + "city/traffic_loop.mp3", heli: A + "city/helicopter_loop.mp3", siren: A + "city/siren.mp3",
  horn: [A + "city/car_horn_01.mp3", A + "city/car_horn_02.mp3"], train: A + "city/train_passby.mp3",
  crowd: A + "people/crowd_murmur_loop.mp3",
  wind: A + "movement/wind_loop.mp3", gust: A + "movement/wind_gust.mp3",
  takeoff: A + "movement/takeoff.mp3", landing: A + "movement/landing.mp3",
  flapS: A + "movement/wing_flap_small.mp3", flapL: A + "movement/wing_flap_large.mp3",
  menu: A + "ui/main_menu_ambience.mp3", pickup: A + "ui/pickup.mp3", dropoff: A + "ui/dropoff.mp3", coin: A + "ui/coin.mp3",
};
const near = (d: number, range: number) => Math.pow(Math.max(0, 1 - d / range), 1.5);

export function setupSound() {
  const AC: any = (window as any).AudioContext || (window as any).webkitAudioContext;
  const ac: any = AC ? new AC() : null;
  const master: any = ac ? ac.createGain() : null;
  if (ac) { master.gain.value = MASTER; master.connect(ac.destination); }
  window.addEventListener("pointerdown", () => { if (ac && ac.state !== "running") ac.resume(); }, true);

  const cache: Record<string, Promise<any>> = {};
  function load(url: string): Promise<any> {
    if (cache[url]) return cache[url];
    cache[url] = fetch(url).then((r) => { if (!r.ok) throw new Error("x"); return r.arrayBuffer(); })
      .then((ab) => new Promise((res, rej) => { const pr = ac.decodeAudioData(ab, res, rej); if (pr && pr.catch) pr.catch(rej); }))
      .catch(() => null);
    return cache[url];
  }
  let active = 0;                       // عدد الأصوات القصيرة الشغّالة
  const busy: Record<string, number> = {};
  function play(key: string, url: string, vol: number, cd: number, free = false) {
    if (!ac || ac.state !== "running") return;
    const now = ac.currentTime;
    if ((busy[key] || 0) > now) return;
    if (!free && active >= 3) return;
    busy[key] = now + cd;
    load(url).then((buf: any) => {
      if (!buf) return;
      const src = ac.createBufferSource(); src.buffer = buf;
      const g = ac.createGain(); g.gain.value = vol;
      src.connect(g); g.connect(master);
      if (!free) { active++; src.onended = () => { active = Math.max(0, active - 1); }; }
      src.start(0);
      busy[key] = Math.max(busy[key], ac.currentTime + Math.min(buf.duration, 6) * 0.9);
    });
  }
  const loops: Record<string, { g: any; t: number }> = {};
  function loopTo(key: string, url: string, target: number) {
    if (!ac) return;
    let l = loops[key];
    if (!l) {
      if (!(target > 0.01)) return;
      l = loops[key] = { g: null, t: 0 };
      load(url).then((buf: any) => {
        if (!buf) return;
        const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
        const g = ac.createGain(); g.gain.value = 0;
        src.connect(g); g.connect(master); src.start(0);
        l.g = g;
      });
    }
    l.t = isFinite(target) ? Math.max(0, Math.min(1, target)) : 0;
  }
  function applyLoops() { for (const k in loops) { const l = loops[k]; if (l.g) l.g.gain.setTargetAtTime(l.t, ac.currentTime, 0.35); } }

  let px = 0, py = 0, pz = 0, first = true, wasFly = false;
  let tFlap = 0, tScan = 0, callT = 20 + Math.random() * 20, sirenT = 40 + Math.random() * 40, lastTrain = -99, lastGust = -99, lastBig = -99;
  const zone: Record<string, number> = { funfair: 1e9, pool: 1e9, stadium: 1e9, lake: 1e9 };
  function scan(x: number, z: number) {
    const best: Record<string, number> = { funfair: 1e9, pool: 1e9, stadium: 1e9, lake: 1e9 };
    const ci = Math.round(x / CELL), cj = Math.round(z / CELL);
    for (let i = ci - 4; i <= ci + 4; i++) for (let j = cj - 4; j <= cj + 4; j++) {
      const d = districtOf(i, j) as string;
      if (!(d in best)) continue;
      const dist = Math.max(0, Math.hypot(i * CELL - x, j * CELL - z) - 50);
      if (dist < best[d]) best[d] = dist;
    }
    for (const k in best) zone[k] = best[k];
  }

  window.addEventListener("sky:pickup", () => { play("pickup", F.pickup, 0.8, 1, true); lastBig = performance.now() / 1000; });
  window.addEventListener("sky:dropoff", () => {
    play("dropoff", F.dropoff, 0.8, 1, true);
    window.setTimeout(() => play("coin", F.coin, 0.8, 1, true), 500);
  });
  window.addEventListener("sky:horn", (e: any) => {
    const d = e && e.detail ? Math.hypot(e.detail.x - px, e.detail.z - pz) : 0;
    if (d > 140) return;
    play("horn", F.horn[Math.floor(Math.random() * F.horn.length)], 0.15 + 0.6 * near(d, 140), 2.5);
  });

  function update(dt: number, x: number, y: number, z: number, flying: boolean) {
    if (!ac || ac.state !== "running") return;
    const started = !!(window as any).__started;
    if (!started) { loopTo("menu", F.menu, 0.5); applyLoops(); return; }
    loopTo("menu", F.menu, 0);
    const now = performance.now() / 1000;
    const sp = first || dt <= 0 ? 0 : Math.hypot(x - px, y - py, z - pz) / dt;
    first = false; px = x; py = y; pz = z;
    tScan -= dt;
    if (tScan <= 0) { tScan = 0.4; scan(x, z); }
    const low = Math.max(0, 1 - y / 250), lowZ = Math.max(0.3, low);

    loopTo("city", F.city, 0.4 * low);
    loopTo("wind", F.wind, flying ? Math.min(0.65, 0.08 + sp / 70) : 0);
    loopTo("crowd", F.crowd, 0.7 * Math.max(near(zone.funfair, 260), near(zone.stadium, 300), near(zone.pool, 150)) * lowZ);
    const air: any = (window as any).__air;
    let dh = 1e9;
    if (air && air.helis) for (const h of air.helis) {
      const d = Math.hypot(x - h.x, y - h.alt, z - h.z);
      if (isFinite(d) && d < dh) dh = d;
    }
    loopTo("heli", F.heli, 0.7 * near(dh, 380));

    const tp: any = (window as any).__trainPos;
    if (tp && y < 150 && now - lastTrain > 25) {
      let dm = 1e9;
      for (const q of tp()) dm = Math.min(dm, Math.hypot(x - q[0], z - q[1]));
      if (dm < 130) { lastTrain = now; play("train", F.train, 0.7, 20); }
    }
    sirenT -= dt;
    if (sirenT <= 0) { sirenT = 70 + Math.random() * 60; if (y < 160) play("siren", F.siren, 0.25, 60); }

    if (flying && !wasFly) { play("takeoff", F.takeoff, 0.7, 1.5); lastBig = now; }
    if (!flying && wasFly) { play("landing", F.landing, 0.7, 1.5); lastBig = now; }
    wasFly = flying;
    if (flying && sp > 2) {
      tFlap -= dt;
      if (tFlap <= 0) {
        const big = BIG.has(save.selected("bird"));
        tFlap = big ? 0.9 : 0.55;
        play("flap", big ? F.flapL : F.flapS, big ? 0.5 : 0.4, 0.3, true);
      }
    }
    if (flying && sp > 28 && now - lastGust > 14) { lastGust = now; play("gust", F.gust, 0.5, 10); }
    callT -= dt;
    if (callT <= 0) {
      callT = 25 + Math.random() * 30;
      const f = CALL[save.selected("bird")];
      if (f && active === 0 && now - lastBig > 3) play("call", A + "birds/" + f + ".mp3", 0.5, 4);
    }
    applyLoops();
  }
  return { update };
}
