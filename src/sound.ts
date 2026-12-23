import { buildSoundUI } from "./soundui";
import { CELL, districtOf } from "./layout";
import { save } from "./save";

const SIREN_EVERY = 70, SIREN_ON = 9;   // السرينة: تشتغل SIREN_ON ثانية كل SIREN_EVERY ثانية
const UI_TOP = 12, UI_RIGHT = 76;    // مكان زرار الصوت في القائمة
const A = "/audio/";
const CALL: Record<string, string> = {
  pigeon: "pigeon", "homing-pigeon": "pigeon", ostrich1: "ostrich", ostrich2: "ostrich", sparrow: "sparrow", robin: "robin",
  crow: "crow", owl: "owl", kingfisher: "kingfisher", duck: "duck", parrot: "parrot", falcon: "falcon", eagle: "eagle",
};
const BIG = new Set(["eagle", "falcon", "owl", "dragon", "duck", "crow", "ostrich1", "ostrich2", "parrot"]);   // رفرفة كبيرة
const F = {
  city: A + "city/traffic_loop.mp3", heli: A + "city/helicopter_loop.mp3", siren: A + "city/siren.mp3",
  horn: [A + "city/car_horn_01.mp3", A + "city/car_horn_02.mp3"], train: A + "city/train_passby.mp3",
  crowd: A + "people/crowd_murmur_loop.mp3",
  takeoff: A + "movement/takeoff.mp3", landing: A + "movement/landing.mp3",
  flapS: A + "movement/wing_flap_small.mp3", flapL: A + "movement/wing_flap_large.mp3",
  menu: A + "ui/main_menu_ambience.mp3", pickup: A + "ui/pickup.mp3", dropoff: A + "ui/dropoff.mp3", coin: A + "ui/coin.mp3",
  angry: [A + "people/angry_man_01.mp3", A + "people/angry_man_02.mp3", A + "people/angry_woman_01.mp3", A + "people/angry_woman_02.mp3"],
};
// الأصوات اللي اللاعب بيتحكم فيها: [المفتاح، الإيموجي، الاسم بالعربي، الاسم بالإنجليزي]
const CATS: Array<[string, string, string, string]> = [
  ["city", "🏙️", "المدينة", "City"], ["crowd", "👥", "الجماهير", "Crowds"], ["heli", "🚁", "الهليكوبتر", "Helicopter"],
  ["plane", "✈️", "الطيارات", "Planes"], ["train", "🚆", "القطار", "Train"], ["horn", "🚗", "الكلاكس", "Car horns"],
  ["siren", "🚨", "السرينة", "Siren"], ["call", "🐦", "صوت الطائر", "Bird call"], ["flap", "🪽", "الأجنحة", "Wings"],
  ["flight", "🛫", "الإقلاع والهبوط", "Takeoff & landing"], ["angry", "😡", "غضب الناس", "Angry people"],
  ["ui", "🔔", "التنبيهات", "Alerts"], ["menu", "🎵", "موسيقى القائمة", "Menu music"],
];
const PREVIEW: Record<string, string> = {
  master: F.coin, city: F.city, crowd: F.crowd, heli: F.heli, train: F.train, horn: F.horn[0], siren: F.siren,
  call: A + "birds/pigeon.mp3", flap: F.flapS, flight: F.takeoff, angry: F.angry[0], ui: F.coin, menu: F.menu,
};
const near = (d: number, range: number) => Math.pow(Math.max(0, 1 - d / range), 1.5);

export function setupSound() {
  const AC: any = (window as any).AudioContext || (window as any).webkitAudioContext;
  const vol: Record<string, number> = { master: 0.85 };
  CATS.forEach((c) => { vol[c[0]] = 1; });
  try { const sv = localStorage.getItem("skytaxi_vol"); if (sv) Object.assign(vol, JSON.parse(sv)); } catch (_) { /* skip */ }
  const saveVol = () => { try { localStorage.setItem("skytaxi_vol", JSON.stringify(vol)); } catch (_) { /* skip */ } };
  const V = (k: string) => (typeof vol[k] === "number" ? vol[k] : 1);
  (window as any).__vol = (k: string) => V(k) * vol.master;   // لصوت الغضب بتاع ناس الشارع

  const ac: any = AC ? new AC() : null;
  const master: any = ac ? ac.createGain() : null;
  if (ac) { master.gain.value = vol.master; master.connect(ac.destination); }
  window.addEventListener("pointerdown", () => { if (ac && ac.state !== "running") ac.resume(); }, true);

  const cache: Record<string, Promise<any>> = {};
  function load(url: string): Promise<any> {
    if (url in cache) return cache[url];
    cache[url] = fetch(url).then((r) => { if (!r.ok) throw new Error("x"); return r.arrayBuffer(); })
      .then((ab) => new Promise((res, rej) => { const pr = ac.decodeAudioData(ab, res, rej); if (pr && pr.catch) pr.catch(rej); }))
      .catch(() => null);
    return cache[url];
  }

  // ---------- الأصوات القصيرة (من غير تداخل) ----------
  let voices = 0;                                  // أصوات مهمة شغّالة: الأصوات المستمرة بتخفت وقتها
  const busy: Record<string, number> = {}, gbusy: Record<string, number> = {};
  function play(key: string, cat: string, url: string, base: number, cd: number, grp?: string) {
    if (!ac || ac.state !== "running") return;
    if (V(cat) <= 0.001) return;
    const now = ac.currentTime;
    if ((busy[key] || 0) > now) return;
    if (grp && (gbusy[grp] || 0) > now) return;
    busy[key] = now + cd;
    if (grp) gbusy[grp] = now + 0.4;
    load(url).then((buf: any) => {
      if (!buf) return;
      const s = ac.createBufferSource(); s.buffer = buf;
      const g = ac.createGain(); g.gain.value = base * V(cat);
      s.connect(g); g.connect(master);
      const len = Math.min(buf.duration, 8);
      if (grp) { gbusy[grp] = ac.currentTime + len; voices++; s.onended = () => { voices = Math.max(0, voices - 1); }; }
      busy[key] = Math.max(busy[key], ac.currentTime + Math.min(len, cd));
      s.start(0);
    });
  }
  // ---------- الأصوات المستمرة ----------
  const loops: Record<string, { g: any; t: number }> = {};
  function loopTo(key: string, url: string, target: number) {
    if (!ac) return;
    let l = loops[key];
    if (!l) {
      if (!(target > 0.01)) return;
      l = loops[key] = { g: null, t: 0 };
      load(url).then((buf: any) => {
        if (!buf) return;
        const s = ac.createBufferSource(); s.buffer = buf; s.loop = true;
        const g = ac.createGain(); g.gain.value = 0;
        s.connect(g); g.connect(master); s.start(0);
        l.g = g;
      });
    }
    l.t = isFinite(target) ? Math.max(0, Math.min(1, target)) : 0;
  }
  // صوت الطيارات: ضوضاء مفلترة بالكود (مفيش ملف طيارة)
  let plane: any = null;
  function planeLoop(target: number, k: number) {
    if (!ac) return;
    if (!plane) {
      if (!(target > 0.01)) return;
      const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; d[i] = last * 8; }
      const s = ac.createBufferSource(); s.buffer = buf; s.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 400; lp.Q.value = 0.8;
      const g = ac.createGain(); g.gain.value = 0;
      s.connect(lp); lp.connect(g); g.connect(master); s.start(0);
      plane = { g, lp, t: 0, k: 0 };
    }
    plane.t = isFinite(target) ? Math.max(0, Math.min(1, target)) : 0; plane.k = k;
  }
  let duckK = 1;
  function applyLoops(dt: number) {
    duckK += ((voices > 0 ? 0.6 : 1) - duckK) * Math.min(1, dt * 4);
    const now = ac.currentTime;
    for (const k in loops) { const l = loops[k]; if (l.g) l.g.gain.setTargetAtTime(l.t * duckK, now, 0.3); }
    if (plane) { plane.g.gain.setTargetAtTime(plane.t * duckK, now, 0.3); plane.lp.frequency.setTargetAtTime(300 + 900 * plane.k, now, 0.3); }
  }

  // ---------- أحداث اللعبة ----------
  let px = 0, py = 0, pz = 0, first = true, wasFly = false;
  window.addEventListener("sky:pickup", () => { play("pickup", "ui", F.pickup, 0.8, 0.5, "ui"); });
  window.addEventListener("sky:dropoff", () => {
    play("dropoff", "ui", F.dropoff, 0.8, 0.5, "ui");
    window.setTimeout(() => play("coin", "ui", F.coin, 0.8, 0.5), 1300);
  });
  window.addEventListener("sky:horn", (e: any) => {
    const d = e && e.detail ? Math.hypot(e.detail.x - px, e.detail.z - pz) : 0;
    if (d > 140) return;
    play("horn", "horn", F.horn[Math.floor(Math.random() * F.horn.length)], 0.15 + 0.6 * near(d, 140), 2.5, "amb");
  });
  window.addEventListener("sky:angry", (e: any) => {
    const fem = !!(e && e.detail && e.detail.female);
    play("angry", "angry", F.angry[(fem ? 2 : 0) + Math.floor(Math.random() * 2)], 0.7, 1.2, "react");
  });

  const zone: Record<string, number> = { funfair: 1e9, pool: 1e9, stadium: 1e9 };
  function scan(x: number, z: number) {
    const best: Record<string, number> = { funfair: 1e9, pool: 1e9, stadium: 1e9 };
    const ci = Math.round(x / CELL), cj = Math.round(z / CELL);
    for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) {
      const d = districtOf(i, j) as string;
      if (!(d in best)) continue;
      const dist = Math.max(0, Math.max(Math.abs(i * CELL - x), Math.abs(j * CELL - z)) - 48);
      if (dist < best[d]) best[d] = dist;
    }
    for (const k in best) zone[k] = best[k];
  }

  let tScan = 0, tFlap = 0, callT = 20 + Math.random() * 20, sirenT = 150 + Math.random() * 100, lastTrain = -99;
  let lastSiren = -99;
  window.addEventListener("sky:fire", () => { play("fire", "call", A + "birds/dragon.mp3", 0.9, 2.5); });
  const warm = () => { [...F.angry, ...F.horn, F.pickup, F.dropoff, F.coin, F.takeoff, F.landing].forEach((u) => { load(u); }); };
  window.addEventListener("pointerdown", warm, { once: true });
  window.setInterval(() => { if (ac && ac.state !== "running" && (window as any).__started) ac.resume(); }, 1500);
  function update(dt: number, x: number, y: number, z: number, flying: boolean) {
    if (!ac || ac.state !== "running") return;
    const started = !!(window as any).__started;
    if (!started) { loopTo("menu", F.menu, 0.5 * V("menu")); applyLoops(dt); return; }
    loopTo("menu", F.menu, 0);
    const now = performance.now() / 1000;
    const vy = first || dt <= 0 ? 0 : (y - py) / dt;
    first = false; px = x; py = y; pz = z;
    tScan -= dt;
    if (tScan <= 0) { tScan = 0.4; scan(x, z); }
    const low = Math.max(0, 1 - y / 250);

    // المرور: بس لو فيه عربيات حواليك (وبيختفي لما تطير)
    const cars: any[] = (window as any).__cars || [];
    let carK = 0, sirenD = 1e9;
    for (const c of cars) {
      const q = c.node.position, d = Math.hypot(x - q.x, z - q.z);
      if (d < 90) carK += near(d, 90);
      if (c.nm && /police|ambul|fire/.test(c.nm) && d < sirenD) sirenD = d;
    }
    loopTo("city", F.city, 0.3 * Math.min(1, carK * 0.5) * Math.max(0, 1 - y / 35) * V("city"));
    // الجماهير: جوه الملعب أو الملاهي أو السباحة بس
    const inside = Math.max(near(zone.funfair, 6), near(zone.stadium, 6), near(zone.pool, 6));
    loopTo("crowd", F.crowd, 0.7 * inside * Math.max(0, 1 - Math.max(0, y - 60) / 80) * V("crowd"));
    // الهليكوبتر والطيارات: القريب بس
    const air: any = (window as any).__air;
    let dh = 1e9, dp = 1e9;
    if (air && air.helis) for (const h of air.helis) { const d = Math.hypot(x - h.x, y - h.alt, z - h.z); if (isFinite(d) && d < dh) dh = d; }
    if (air && air.planes) for (const p of air.planes) { const d = Math.hypot(x - p.x, y - p.y, z - p.z); if (isFinite(d) && d < dp) dp = d; }
    loopTo("heli", F.heli, 0.7 * near(dh, 130) * V("heli"));
    planeLoop(0.5 * near(dp, 170) * V("plane"), near(dp, 170));
    // القطار: لما يقرّب
    const tp: any = (window as any).__trainPos;
    if (tp && y < 150 && now - lastTrain > 25) {
      let dm = 1e9;
      for (const q of tp()) dm = Math.min(dm, Math.hypot(x - q[0], z - q[1]));
      if (dm < 160) { lastTrain = now; play("train", "train", F.train, 0.5 + 0.4 * near(dm, 160), 20, "amb"); }
    }
    // سرينة نادرة وقريب من الأرض
    loopTo("siren", F.siren, flying ? 0 : 0.28 * near(sirenD, 70) * ((now % SIREN_EVERY) < SIREN_ON ? 1 : 0) * V("siren"));   // السرينة: قريب وقصير ومتقطّع
    // إقلاع وهبوط
    if (flying && !wasFly) play("takeoff", "flight", F.takeoff, 0.7, 1.5, "fly");
    if (!flying && wasFly) play("landing", "flight", F.landing, 0.7, 1.5, "fly");
    wasFly = flying;
    // رفرفة خفيفة وقت الصعود والهبوط بس
    if (flying && Math.abs(vy) > 2.5) {
      tFlap -= dt;
      if (tFlap <= 0) { const big = BIG.has(save.selected("bird")); tFlap = big ? 1.1 : 0.8; play("flap", "flap", big ? F.flapL : F.flapS, 0.25, 0.3, "fly"); }
    }
    // صوت الطائر المختار
    callT -= dt;
    if (callT <= 0) {
      callT = 25 + Math.random() * 30;
      const f = CALL[save.selected("bird")];
      if (f) play("call", "call", A + "birds/" + f + ".mp3", 0.5, 4, "amb");
    }
    applyLoops(dt);
  }

  // ---------- زرار وقايمة الصوت (في القائمة الرئيسية بس) ----------
  function buildUI() {
    let lang = "ar";
    try { lang = localStorage.getItem("skytaxi_lang") || "ar"; } catch (_) { /* skip */ }
    const ar = lang === "ar";
    const btn = document.createElement("button");
    btn.textContent = "🔊";
    btn.style.cssText = "position:fixed;top:" + UI_TOP + "px;right:" + UI_RIGHT + "px;z-index:100000;width:46px;height:46px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(0,0,0,.5);color:#fff;font-size:22px;padding:0;display:none";
    const panel = document.createElement("div");
    panel.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100001;background:rgba(10,12,20,.9);display:none;overflow:auto;padding:16px;box-sizing:border-box;color:#fff;font-family:sans-serif";
    panel.dir = ar ? "rtl" : "ltr";
    const box = document.createElement("div");
    box.style.cssText = "max-width:520px;margin:0 auto";
    const head = document.createElement("div");
    head.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;font-size:20px;font-weight:bold";
    head.textContent = ar ? "🔊 التحكم في الصوت" : "🔊 Sound";
    const close = document.createElement("button");
    close.textContent = "✕";
    close.style.cssText = "width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.2);color:#fff;font-size:20px";
    close.onclick = () => { panel.style.display = "none"; };
    head.appendChild(close);
    box.appendChild(head);
    const rows: string[][] = [["master", "🔊", ar ? "الصوت الكلي" : "Master volume"]];
    CATS.forEach((c) => rows.push([c[0], c[1], ar ? c[2] : c[3]]));
    rows.forEach((r) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:10px;margin:10px 0;padding:8px 10px;background:rgba(255,255,255,.08);border-radius:12px";
      const em = document.createElement("div"); em.textContent = r[1]; em.style.cssText = "font-size:24px;width:34px;text-align:center";
      const nm = document.createElement("div"); nm.textContent = r[2]; nm.style.cssText = "flex:1;font-size:15px";
      const sl = document.createElement("input");
      sl.type = "range"; sl.min = "0"; sl.max = "100"; sl.value = String(Math.round(V(r[0]) * 100));
      sl.style.cssText = "width:42%";
      const pc = document.createElement("div"); pc.style.cssText = "width:44px;text-align:center;font-size:13px"; pc.textContent = sl.value + "%";
      sl.oninput = () => {
        vol[r[0]] = +sl.value / 100; pc.textContent = sl.value + "%"; saveVol();
        if (r[0] === "master" && ac) master.gain.setTargetAtTime(vol.master, ac.currentTime, 0.05);
      };
      sl.onchange = () => {
        if (!ac) return;
        ac.resume();
        const url = PREVIEW[r[0]];
        if (!url) return;
        load(url).then((buf: any) => {
          if (!buf) return;
          const s = ac.createBufferSource(); s.buffer = buf;
          const g = ac.createGain(); g.gain.value = 0.6 * V(r[0]);
          s.connect(g); g.connect(master); s.start(0); s.stop(ac.currentTime + 1.8);
        });
      };
      row.appendChild(em); row.appendChild(nm); row.appendChild(sl); row.appendChild(pc);
      box.appendChild(row);
    });
    panel.appendChild(box);
    btn.onclick = () => { panel.style.display = "block"; if (ac) ac.resume(); };
    document.body.appendChild(btn);
    document.body.appendChild(panel);
    window.setInterval(() => {
      const started = !!(window as any).__started;
      btn.style.display = started ? "none" : "block";
      if (started) panel.style.display = "none";
    }, 300);
  }
  buildSoundUI({ ac, master, vol, V, saveVol, load, CATS, PREVIEW, UI_TOP, UI_RIGHT });
  return { update };
}
