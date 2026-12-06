import { NAMES } from "./soundnames";

const LG = ["ar", "en", "fr", "zh", "ru", "de", "it"];

// زرار ولوحة الصوت في القائمة الرئيسية بس، وبتتغير مع لغة اللعبة
export function buildSoundUI(o: any) {
  const { ac, master, vol, V, saveVol, load, CATS, PREVIEW } = o;
  const li = () => { let l = "ar"; try { l = localStorage.getItem("skytaxi_lang") || "ar"; } catch (_) { /* skip */ } const i = LG.indexOf(l); return i < 0 ? 1 : i; };
  const nm = (k: string) => { const a = NAMES[k] || [k]; return a[li()] || a[1] || a[0]; };
  const EM: Record<string, string> = { master: "🔊" };
  CATS.forEach((c: any) => { EM[c[0]] = c[1]; });
  const btn = document.createElement("button");
  btn.textContent = "🔊";
  btn.style.cssText = "position:fixed;top:" + o.UI_TOP + "px;right:" + o.UI_RIGHT + "px;z-index:100000;width:46px;height:46px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(0,0,0,.5);color:#fff;font-size:22px;padding:0;display:none";
  const panel = document.createElement("div");
  panel.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100001;background:rgba(10,12,20,.9);display:none;overflow:auto;padding:16px;box-sizing:border-box;color:#fff;font-family:sans-serif";
  function fill() {
    panel.innerHTML = "";
    panel.dir = li() === 0 ? "rtl" : "ltr";
    const box = document.createElement("div");
    box.style.cssText = "max-width:520px;margin:0 auto";
    const head = document.createElement("div");
    head.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;font-size:20px;font-weight:bold";
    head.textContent = "🔊 " + nm("title");
    const close = document.createElement("button");
    close.textContent = "✕";
    close.style.cssText = "width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.2);color:#fff;font-size:20px";
    close.onclick = () => { panel.style.display = "none"; };
    head.appendChild(close);
    box.appendChild(head);
    ["master"].concat(CATS.map((c: any) => c[0])).forEach((k: string) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:10px;margin:10px 0;padding:8px 10px;background:rgba(255,255,255,.08);border-radius:12px";
      const em = document.createElement("div"); em.textContent = EM[k]; em.style.cssText = "font-size:24px;width:34px;text-align:center";
      const nn = document.createElement("div"); nn.textContent = nm(k); nn.style.cssText = "flex:1;font-size:15px";
      const sl = document.createElement("input");
      sl.type = "range"; sl.min = "0"; sl.max = "100"; sl.value = String(Math.round(V(k) * 100)); sl.style.cssText = "width:42%";
      const pc = document.createElement("div"); pc.style.cssText = "width:44px;text-align:center;font-size:13px"; pc.textContent = sl.value + "%";
      sl.oninput = () => {
        vol[k] = +sl.value / 100; pc.textContent = sl.value + "%"; saveVol();
        if (k === "master" && ac) master.gain.setTargetAtTime(vol.master, ac.currentTime, 0.05);
      };
      sl.onchange = () => {
        if (!ac || !PREVIEW[k]) return;
        ac.resume();
        load(PREVIEW[k]).then((buf: any) => {
          if (!buf) return;
          const s = ac.createBufferSource(); s.buffer = buf;
          const g = ac.createGain(); g.gain.value = 0.6 * V(k);
          s.connect(g); g.connect(master); s.start(0); s.stop(ac.currentTime + 1.8);
        });
      };
      row.appendChild(em); row.appendChild(nn); row.appendChild(sl); row.appendChild(pc);
      box.appendChild(row);
    });
    panel.appendChild(box);
  }
  btn.onclick = () => { fill(); panel.style.display = "block"; if (ac) ac.resume(); };
  document.body.appendChild(btn);
  document.body.appendChild(panel);
  window.setInterval(() => {
    const started = !!(window as any).__started;
    btn.style.display = started ? "none" : "block";
    if (started) panel.style.display = "none";
  }, 300);
}
