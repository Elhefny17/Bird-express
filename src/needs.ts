// الأكل والشرب: شريطين + علبتين عند البيت
import { Scene, Mesh, MeshBuilder, StandardMaterial, DynamicTexture, Color3, TransformNode, VertexBuffer } from "@babylonjs/core";
import { save } from "./save";
import { getLang } from "./i18n";
import { SPAWN_X, SPAWN_Z, h2 } from "./layout";

const PRICE = 25, TRIP = 25, LOW = 25, ARRIVE = 5, IDLE_SEC = 180, EAT_SEC = 5, KEY = "skytaxi_needs";
type K = "food" | "water";
// ar, en, fr, zh, ru, de, it
const IX: any = { ar: 0, en: 1, fr: 2, zh: 3, ru: 4, de: 5, it: 6 };
const TXT: Record<string, string[]> = {
  hungry: ["أنا جائع وعطشان، توجه للبيت", "I'm hungry and thirsty, go home", "J'ai faim et soif, rentre à la maison", "我又饿又渴，回家吧", "Я голоден и хочу пить, лети домой", "Ich habe Hunger und Durst, flieg nach Hause", "Ho fame e sete, torna a casa"],
  tired: ["أنا مرهق جدًا، أريد الأكل والماء، توجه للبيت", "I'm exhausted, I need food and water, go home", "Je suis épuisé, il me faut à manger et à boire, rentre à la maison", "我累坏了，需要食物和水，回家吧", "Я очень устал, мне нужны еда и вода, иди домой", "Ich bin erschöpft, ich brauche Futter und Wasser, geh nach Hause", "Sono esausto, ho bisogno di cibo e acqua, torna a casa"],
  nofood: ["أنا لست جائعًا", "I'm not hungry", "Je n'ai pas faim", "我不饿", "Я не голоден", "Ich habe keinen Hunger", "Non ho fame"],
  nowater: ["أنا لست عطشانًا", "I'm not thirsty", "Je n'ai pas soif", "我不渴", "Я не хочу пить", "Ich habe keinen Durst", "Non ho sete"],
  food: ["ادفع 25 🪙 للأكل", "Pay 25 🪙 to eat", "Payer 25 🪙 pour manger", "支付 25 🪙 进食", "Заплатить 25 🪙 за еду", "25 🪙 zum Fressen zahlen", "Paga 25 🪙 per mangiare"],
  water: ["ادفع 25 🪙 للشرب", "Pay 25 🪙 to drink", "Payer 25 🪙 pour boire", "支付 25 🪙 喝水", "Заплатить 25 🪙 за воду", "25 🪙 zum Trinken zahlen", "Paga 25 🪙 per bere"],
  free: ["وجبة مجانية (25٪)", "Free portion (25%)", "Portion gratuite (25 %)", "免费份量 (25%)", "Бесплатная порция (25%)", "Gratisportion (25 %)", "Porzione gratis (25%)"],
  nocoins: ["العملات لا تكفي", "Not enough coins", "Pas assez de pièces", "金币不足", "Недостаточно монет", "Nicht genug Münzen", "Monete insufficienti"],
  back: ["🏠 رجوع للبيت", "🏠 Return home", "🏠 Retour à la maison", "🏠 回家", "🏠 Домой", "🏠 Nach Hause", "🏠 Torna a casa"],
};
const tx = (k: string) => TXT[k][IX[getLang()] ?? 1];
const DIET: Record<string, string> = { pigeon: "grain", "homing-pigeon": "grain", sparrow: "grain", parrot: "grain", crow: "grain", duck: "plants", ostrich1: "plants", ostrich2: "plants", eagle: "meat", falcon: "meat", owl: "meat", dragon: "bigmeat", robin: "worms", kingfisher: "fish" };

export function setupNeeds(scene: Scene) {
  const n: any = { food: 100, water: 100, warned: false, arrived: false };
  try { Object.assign(n, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (_) { /* skip */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(n)); } catch (_) { /* skip */ } };

  // ---------- الواجهة ----------
  const css = (e: HTMLElement, s: string) => { e.style.cssText = s; document.body.appendChild(e); return e; };
  const hud = css(document.createElement("div"), "position:fixed;left:12px;top:56px;z-index:20;display:none;gap:6px;direction:ltr;pointer-events:none");
  const bar = (icon: string) => {
    const b = document.createElement("div"), t = document.createElement("span"), o = document.createElement("div"), f = document.createElement("div");
    b.style.cssText = "display:flex;align-items:center;gap:4px;padding:3px 7px;border-radius:11px;background:rgba(10,25,40,.6);border:1px solid rgba(255,255,255,.4);font:14px sans-serif;color:#fff";
    t.textContent = icon; o.style.cssText = "width:62px;height:9px;border-radius:5px;background:rgba(255,255,255,.22);overflow:hidden";
    f.style.cssText = "height:100%"; o.appendChild(f); b.append(t, o); hud.appendChild(b); return f;
  };
  const fills = { food: bar("🌽"), water: bar("💧") };
  const msg = css(document.createElement("div"), "position:fixed;left:50%;top:30%;transform:translateX(-50%);z-index:100010;display:none;max-width:80vw;width:max-content;padding:14px 46px 14px 18px;border-radius:14px;background:rgba(15,30,50,.93);border:2px solid #ffc21a;color:#fff;font:bold 16px sans-serif;text-align:center");
  const msgT = document.createElement("span"), x = document.createElement("button");
  x.textContent = "×"; x.style.cssText = "position:absolute;right:6px;top:6px;width:32px;height:32px;border-radius:50%;border:none;background:#e5484d;color:#fff;font:bold 22px/1 sans-serif";
  x.onclick = () => { msg.style.display = "none"; };
  msg.append(msgT, x);
  const say = (k: string) => { msg.dataset.k = k; msgT.textContent = tx(k); msg.dir = getLang() === "ar" ? "rtl" : "ltr"; msg.style.display = "block"; };
  const btnCss = "position:fixed;z-index:30;display:none;border:2px solid #fff;border-radius:16px;color:#fff;font:bold 15px sans-serif;padding:11px 14px;max-width:46vw;box-shadow:0 4px 12px rgba(0,0,0,.4);";
  const pay = css(document.createElement("button"), btnCss + "right:92px;bottom:calc(140px + env(safe-area-inset-bottom));background:#1fa847");
  const back = css(document.createElement("button"), btnCss + "left:50%;transform:translateX(-50%);bottom:calc(120px + env(safe-area-inset-bottom));background:#e8890c");

  // ---------- العلب ----------
  const paint = (name: string, base: string, mark: (g: any, i: number) => void, count: number) => {
    const t = new DynamicTexture(name, { width: 128, height: 128 }, scene, true), g = t.getContext() as any;
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < count; i++) mark(g, i);
    t.update(); return t;
  };
  const mat = (name: string, tex: DynamicTexture | null, color = "#ffffff") => {
    const m = new StandardMaterial(name, scene);
    if (tex) m.diffuseTexture = tex;
    m.diffuseColor = Color3.FromHexString(color); m.specularColor = new Color3(0.05, 0.05, 0.05); return m;
  };
  const speck = (g: any, i: number) => { g.fillStyle = h2(i, 1, 7) < 0.5 ? "rgba(0,0,0,.22)" : "rgba(255,255,255,.14)"; g.fillRect(h2(i, 2, 7) * 128, h2(i, 3, 7) * 128, 3, 3); };
  const wood = mat("nWood", paint("nWoodT", "#8a5a2e", (g, i) => {
    if (i < 46) { g.fillStyle = i % 3 ? "rgba(50,28,10,.45)" : "rgba(200,150,95,.35)"; g.fillRect(0, i * 2.8, 128, 1 + h2(i, 4, 7) * 2); } else speck(g, i);
  }, 500));
  // حبة خشنة: نكسر نعومة الكرة
  const rough = (name: string, seed: number, amt: number) => {
    const m = MeshBuilder.CreateIcoSphere(name, { radius: 0.5, subdivisions: 2, flat: true, updatable: true }, scene);
    const p = m.getVerticesData(VertexBuffer.PositionKind)!;
    for (let i = 0; i < p.length; i += 3) {
      const k = 1 + (h2(Math.round(p[i] * 90), Math.round(p[i + 1] * 90 + p[i + 2] * 37), seed) - 0.5) * amt;
      p[i] *= k; p[i + 1] *= k; p[i + 2] *= k;
    }
    m.updateVerticesData(VertexBuffer.PositionKind, p); return m;
  };
  function pile(diet: string, root: TransformNode) {
    const add = (m: Mesh, i: number, sx: number, sy: number, sz: number, mt: StandardMaterial, lift = 0) => {
      const a = h2(i, 5, 9) * 6.28, r = Math.sqrt(h2(i, 6, 9)) * 0.42;
      m.parent = root; m.material = mt; m.scaling.set(sx, sy, sz); m.isPickable = false;
      m.position.set(Math.cos(a) * r, lift + (0.45 - r) * 0.28, Math.sin(a) * r);
      m.rotation.set(h2(i, 7, 9), a * 2, h2(i, 8, 9));
    };
    const tex = (name: string, base: string, line: string) => mat(name, paint(name + "T", base, (g, i) => {
      if (i < 16) { g.strokeStyle = line; g.lineWidth = 2 + h2(i, 9, 7) * 4; g.beginPath(); g.moveTo(h2(i, 1, 8) * 128, 0); g.lineTo(h2(i, 2, 8) * 128, 128); g.stroke(); } else speck(g, i);
    }, 300));
    if (diet === "grain") {
      const ms = [mat("nCorn", null, "#e9b21f"), mat("nWheat", null, "#c99a55"), mat("nSeed", null, "#7a5528")];
      for (let i = 0; i < 70; i++) add(rough("g", i % 5, 0.3), i, 0.11, 0.08, 0.14, ms[i % 3]);
    } else if (diet === "meat" || diet === "bigmeat") {
      const red = tex("nMeat", "#9c2a2a", "rgba(235,205,195,.75)"), big = diet === "bigmeat";
      for (let i = 0; i < (big ? 6 : 16); i++) add(rough("m", i, 0.6), i, big ? 0.5 : 0.24, big ? 0.3 : 0.15, big ? 0.4 : 0.2, red, 0.02);
    } else if (diet === "fish") {
      const skin = tex("nFish", "#8fa9b8", "rgba(40,60,80,.55)");
      for (let i = 0; i < 9; i++) {
        const b = rough("f", i, 0.15); add(b, i, 0.42, 0.09, 0.15, skin, 0.03);
        const t = MeshBuilder.CreateCylinder("tail", { diameterTop: 0, diameterBottom: 1, height: 1, tessellation: 3 }, scene);
        t.parent = b; t.material = skin; t.position.x = -0.6; t.rotation.z = -Math.PI / 2; t.scaling.set(0.8, 0.35, 0.4);
      }
    } else if (diet === "plants") {
      const leaf = tex("nLeaf", "#4d8a2a", "rgba(200,230,150,.7)"), gr = mat("nWheat2", null, "#c99a55");
      for (let i = 0; i < 24; i++) add(rough("l", i, 0.5), i, 0.3, 0.035, 0.17, leaf, (i % 4) * 0.02);
      for (let i = 30; i < 55; i++) add(rough("g2", i % 5, 0.3), i, 0.09, 0.07, 0.12, gr, 0.07);
    } else {
      const w = mat("nWorm", null, "#c4766a"), berry = mat("nBerry", null, "#7d1f4a");
      for (let i = 0; i < 16; i++) {
        const t = MeshBuilder.CreateTorus("w", { diameter: 1, thickness: 0.22, tessellation: 10 }, scene); add(t, i, 0.18, 0.18, 0.11, w, 0.02);
      }
      for (let i = 30; i < 46; i++) add(rough("b", i, 0.2), i, 0.11, 0.11, 0.11, berry, 0.05);
    }
  }
  function makeBowl(kind: K) {
    const root = new TransformNode("bowl_" + kind, scene), fill = new TransformNode("fill_" + kind, scene);
    fill.parent = root; fill.position.y = 0.2;
    const part = (m: Mesh, y: number) => { m.parent = root; m.material = wood; m.position.y = y; m.isPickable = false; return m; };
    part(MeshBuilder.CreateCylinder("base", { diameter: 1.15, height: 0.16, tessellation: 14 }, scene), 0.08);
    for (let i = 0; i < 14; i++) {   // ألواح خشب غير متساوية
      const a = (i / 14) * 6.283, p = part(MeshBuilder.CreateBox("plank", { width: 0.27, height: 0.34 + h2(i, 3, 3) * 0.08, depth: 0.09 }, scene), 0.24);
      p.position.x = Math.cos(a) * 0.57; p.position.z = Math.sin(a) * 0.57; p.rotation.y = -a + Math.PI / 2; p.rotation.x = -0.12;
    }
    const ring = part(MeshBuilder.CreateTorus("band", { diameter: 1.2, thickness: 0.06, tessellation: 24 }, scene), 0.18);
    ring.material = mat("nIron", null, "#3b3b40");
    const circle = MeshBuilder.CreateTorus("zone_" + kind, { diameter: 1, thickness: 0.07, tessellation: 32 }, scene);
    const cm = new StandardMaterial("zm", scene); cm.emissiveColor = new Color3(0.2, 1, 0.35); cm.disableLighting = true; circle.material = cm; circle.isPickable = false;
    return { root, fill, circle };
  }
  const bowls = { food: makeBowl("food"), water: makeBowl("water") };
  const water = MeshBuilder.CreateDisc("water", { radius: 0.53, tessellation: 28 }, scene);
  water.rotation.x = Math.PI / 2; water.parent = bowls.water.fill; water.position.y = 0.14; water.isPickable = false;
  const wm = mat("nWater", paint("nWaterT", "#2f86c9", (g, i) => {
    g.strokeStyle = "rgba(225,245,255,.55)"; g.lineWidth = 2; g.beginPath(); g.arc(h2(i, 1, 4) * 128, h2(i, 2, 4) * 128, 5 + h2(i, 3, 4) * 18, 0, 3.6); g.stroke();
  }, 26));
  wm.alpha = 0.82; wm.specularColor = Color3.White(); wm.emissiveColor = new Color3(0.08, 0.14, 0.2); wm.backFaceCulling = false; water.material = wm;

  // ---------- المنطق ----------
  let diet = "", scale = 0, eating: K | null = null, eatT = 0, from = 0, trip: any = null, homeD0 = 0, forced = false, saveT = 0, lx = 0, lz = 0, at: K | null = null, clock = 0;
  const blocked = () => n.food <= 0 || n.water <= 0;
  const drain = (v: number) => { n.food = Math.max(0, n.food - v); n.water = Math.max(0, n.water - v); };
  window.addEventListener("sky:pickup", () => { trip = { left: TRIP, d0: 0 }; });
  window.addEventListener("sky:dropoff", () => { if (trip) drain(trip.left); trip = null; store(); });
  // المكالمة من زرار الطيران
  (window as any).__tired = () => { if (eating) return true; if (!blocked()) return false; say("tired"); return true; };
  (window as any).__homePos = { x: SPAWN_X - 8, z: SPAWN_Z };

  let bird: TransformNode | null = null;
  back.onclick = () => { if (!bird) return; bird.position.set(SPAWN_X, 0, SPAWN_Z); n.arrived = true; n.food = Math.min(n.food, ARRIVE); n.water = Math.min(n.water, ARRIVE); msg.style.display = "none"; };
  // ستارة سينما: تقفل، الطائر ينتقل، وتفتح
  function curtain(middle: () => void, done: () => void) {
    const half = (side: string) => {
      const e = css(document.createElement("div"), "position:fixed;top:0;bottom:0;" + side + ":0;width:51%;z-index:100030;background:repeating-linear-gradient(90deg,#4a0409 0px,#a80f1c 22px,#d3202f 32px,#8a0a15 46px,#4a0409 60px);box-shadow:0 0 30px rgba(0,0,0,.7);border-bottom:14px solid #d9a520;box-sizing:border-box;transition:transform .7s cubic-bezier(.6,0,.3,1)");
      e.style.transform = "translateX(" + (side === "left" ? "-105%" : "105%") + ")";
      return e;
    };
    const l = half("left"), r = half("right");
    void l.offsetWidth;
    l.style.transform = r.style.transform = "translateX(0)";
    window.setTimeout(middle, 750);
    window.setTimeout(() => { l.style.transform = "translateX(-105%)"; r.style.transform = "translateX(105%)"; }, 1900);
    window.setTimeout(() => { l.remove(); r.remove(); done(); }, 2700);
  }
  const jumpHome = back.onclick as any;
  let closing = false;
  back.onclick = (ev) => {
    if (closing) return;
    closing = true;
    curtain(() => jumpHome.call(back, ev), () => { closing = false; });
  };

  pay.onclick = () => {
    if (!at || eating) return;
    const k = at;
    if (n[k] >= 99.5) { say(k === "food" ? "nofood" : "nowater"); return; }
    if (save.spend(PRICE)) from = n[k];
    else if (n[k] < LOW) { n[k] = LOW; store(); return; }   // وجبة مجانية
    else { say("nocoins"); return; }
    eating = k; eatT = 0; msg.style.display = "none";
  };

  function placeBtn(btn: HTMLElement) {
    let left = window.innerWidth, bottom = 0;
    ["eggBtn", "fireBtn"].forEach((id) => {
      const r = document.getElementById(id)?.getBoundingClientRect();
      if (r && r.width && r.left < left) { left = r.left; bottom = r.bottom; }
    });
    if (!bottom) return;
    btn.style.left = "auto"; btn.style.top = "auto"; btn.style.transform = "none"; btn.style.maxWidth = "34vw";
    btn.style.right = (window.innerWidth - left + 10) + "px";
    btn.style.bottom = Math.max(6, window.innerHeight - bottom) + "px";
  }

  return {
    update(dt: number, b: TransformNode, flying: boolean, bk: number, birdId: string, alt: { v: number }) {
      bird = b;
      const w = window as any, on = !!w.__started, p = b.position;
      hud.style.display = on ? "flex" : "none";
      if (!on) return;
      clock += dt;
      const relayout = Math.floor(clock * 2) !== Math.floor((clock - dt) * 2);
      const he = relayout ? document.getElementById("heartsBox") : null;
      if (he) { const r = he.getBoundingClientRect(); hud.style.top = r.bottom + 6 + "px"; hud.style.left = r.left + "px"; }

      // الشكل حسب نوع وحجم الطائر
      const d = DIET[birdId] || "grain", s = Math.max(0.6, Math.min(2.6, bk));
      if (d !== diet) { diet = d; bowls.food.fill.getChildMeshes(true).forEach((m) => m.dispose()); pile(d, bowls.food.fill); }
      if (s !== scale) {
        scale = s;
        (["food", "water"] as K[]).forEach((k, i) => {
          const z = SPAWN_Z + (i ? 1 : -1) * (1.7 + 0.9 * s), o = bowls[k];
          o.root.position.set(SPAWN_X - 4, 0, z); o.root.scaling.setAll(s);
          o.circle.position.set(SPAWN_X - 4 + 1.15 * s, 0.06, z); o.circle.scaling.set(1.2 * s, 1, 1.2 * s);
        });
      }
      w.__bowls = { food: bowls.food.circle.position, water: bowls.water.circle.position };
      water.rotation.y = Math.sin(clock * 0.7) * 0.25; water.position.y = 0.14 + Math.sin(clock * 2.3) * 0.008;

      // النقصان: رحلة الزبون
      const moved = Math.hypot(p.x - lx, p.z - lz); lx = p.x; lz = p.z;
      const drop = w.__trip;
      if (trip && drop) {
        const dist = Math.hypot(drop.x - p.x, drop.z - p.z);
        if (!trip.d0) trip.d0 = Math.max(1, dist);
        const should = TRIP * 0.9 * Math.max(0, Math.min(1, 1 - dist / trip.d0)), used = TRIP - trip.left;
        if (should > used) { drain(should - used); trip.left -= should - used; }
      }
      // في طريق البيت: من 25 لحد 5 ، وبعد الوصول الـ5 تخلص في 3 دقايق حركة
      const home = Math.hypot(p.x - SPAWN_X, p.z - SPAWN_Z), low = Math.min(n.food, n.water);
      if (low > LOW + 0.01) { n.warned = false; n.arrived = false; homeD0 = 0; }
      else {
        if (!n.warned) { n.warned = true; say("hungry"); }
        if (!n.arrived && !trip) {
          if (!homeD0) homeD0 = Math.max(20, home);
          const target = ARRIVE + (LOW - ARRIVE) * Math.max(0, Math.min(1, home / homeD0));
          if (n.food > target) n.food = target;
          if (n.water > target) n.water = target;
        }
        if (home < 14 && !flying && !n.arrived) { n.arrived = true; n.food = Math.min(n.food, ARRIVE); n.water = Math.min(n.water, ARRIVE); }
        if (n.arrived && !trip && !eating && moved > 0.01 && moved < 5) drain((ARRIVE / IDLE_SEC) * dt);
      }
      // مرهق: ينزل ويمشي
      if (blocked() && flying) { alt.v = -1; forced = true; if (msg.style.display === "none") say("tired"); }
      else if (forced && !flying) { alt.v = 0; forced = false; }
      if (blocked() && msg.dataset.k === "hungry") msg.style.display = "none";
      if (back.textContent !== tx("back")) back.textContent = tx("back"); back.style.display = blocked() && home > 14 ? "block" : "none";

      // الأكل والشرب
      at = null;
      (["food", "water"] as K[]).forEach((k) => {
        const c = bowls[k].circle.position;
        if (!flying && p.y < 2 && Math.hypot(p.x - c.x, p.z - c.z) < 0.8 * scale + 0.2) at = k;
      });
      if (eating) {
        eatT += dt;
        const q = Math.min(1, eatT / EAT_SEC);
        n[eating] = from + (100 - from) * q;
        const f = bowls[eating].fill;
        if (eating === "food") f.scaling.set(1 - 0.5 * q, 1 - 0.7 * q, 1 - 0.5 * q); else f.position.y = 0.2 - 0.12 * q;
        w.__eatPitch = 0.45 + Math.max(0, Math.sin(eatT * 9)) * 0.25;
        if (q >= 1) { f.scaling.setAll(1); f.position.y = 0.2; eating = null; store(); }
      } else w.__eatPitch = 0;
      w.__eating = !!eating;
      w.__eatDir = eating ? { x: -1, z: 0 } : null;   // وشه ناحية العلبة

      const k = at as K | null;
      pay.style.display = k && !eating ? "block" : "none";
      if (k) { const label = save.coins() < PRICE && n[k] < LOW ? tx("free") : tx(k); if (pay.textContent !== label) pay.textContent = label; }
      (["food", "water"] as K[]).forEach((k2) => {
        fills[k2].style.width = n[k2] + "%";
        fills[k2].style.background = n[k2] <= LOW ? "#ff4d4d" : k2 === "food" ? "#ffb020" : "#35b7ff";
      });
      if (relayout || pay.style.right === "92px") { placeBtn(pay); placeBtn(back); }
      saveT += dt; if (saveT > 2) { saveT = 0; store(); }
    },
  };
}
