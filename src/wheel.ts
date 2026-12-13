import { TEST_MODE } from "./storeData";
import { SEGS, netDay, freeLeft, drawAndSave } from "./wheelcore";
import { wt } from "./wheeltext";
import { tr } from "./i18n";
import { save } from "./save";

const COLS = ["#ef476f", "#ffd166", "#06d6a0", "#118ab2", "#8338ec", "#ff9f1c"];

function drawWheel(cv: HTMLCanvasElement) {
  const g = cv.getContext("2d") as CanvasRenderingContext2D, R = cv.width / 2, n = SEGS.length, a0 = -Math.PI / 2;
  g.clearRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < n; i++) {
    g.beginPath(); g.moveTo(R, R);
    g.arc(R, R, R - 6, a0 + (i * 2 * Math.PI) / n, a0 + ((i + 1) * 2 * Math.PI) / n);
    g.closePath(); g.fillStyle = COLS[i % COLS.length]; g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke();
    g.save(); g.translate(R, R); g.rotate(a0 + ((i + 0.5) * 2 * Math.PI) / n);
    g.textAlign = "right"; g.fillStyle = "#fff"; g.font = "bold 30px sans-serif";
    g.fillText(SEGS[i] === "bird" ? "🐦" : SEGS[i], R - 24, 11);
    g.restore();
  }
  g.beginPath(); g.arc(R, R, 22, 0, 7); g.fillStyle = "#fff"; g.fill();
}

export function openWheel() {
  const ov = document.createElement("div");
  ov.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100010;background:rgba(10,12,20,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#fff;font-family:sans-serif;padding:16px;box-sizing:border-box";
  const mk = (css: string, txt?: string) => { const d = document.createElement("div"); d.style.cssText = css; if (txt) d.textContent = txt; return d; };
  const title = mk("font-size:24px;font-weight:bold", wt("title"));
  const info = mk("font-size:15px;min-height:22px;text-align:center", wt("wait"));
  const box = mk("position:relative;width:min(78vw,340px);height:min(78vw,340px)");
  const cv = document.createElement("canvas"); cv.width = 340; cv.height = 340;
  cv.style.cssText = "width:100%;height:100%;border-radius:50%;box-shadow:0 0 24px rgba(255,255,255,.25)";
  drawWheel(cv);
  const ptr = mk("position:absolute;left:50%;top:-14px;margin-left:-14px;width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-top:30px solid #fff;filter:drop-shadow(0 2px 3px #000)");
  box.appendChild(cv); box.appendChild(ptr);
  const btn = document.createElement("button");
  btn.style.cssText = "min-width:210px;height:54px;border-radius:27px;border:none;background:#34c759;color:#fff;font-size:19px;font-weight:bold";
  const res = mk("font-size:22px;font-weight:bold;min-height:30px;text-align:center;color:#ffd166");
  const close = document.createElement("button");
  close.textContent = wt("close");
  close.style.cssText = "height:42px;padding:0 24px;border-radius:21px;border:none;background:rgba(255,255,255,.2);color:#fff;font-size:15px";
  close.onclick = () => ov.remove();
  ov.append(title, info, box, btn, res, close);
  document.body.appendChild(ov);

  let day: string | null = null, busy = false, rot = 0;
  const refresh = () => {
    if (!day) { info.textContent = wt("online"); btn.style.display = "none"; return; }
    const left = freeLeft(day);
    info.textContent = wt("free") + ": " + left;
    btn.style.display = "block"; btn.disabled = false; btn.style.opacity = "1";
    btn.textContent = left > 0 ? wt("spin") : wt("adspin");
  };
  const watchAd = (): Promise<boolean> => new Promise((res2) => {
    const w: any = window as any;
    if (typeof w.__rewardedAd === "function") { w.__rewardedAd((ok: boolean) => res2(!!ok)); return; }
    if (TEST_MODE) { setTimeout(() => res2(true), 2500); return; }   // إعلان وهمي في وضع التجربة
    res2(false);
  });
  const spin = async () => {
    if (busy || !day) return;
    busy = true; btn.disabled = true; btn.style.opacity = "0.5"; res.textContent = "";
    const d2 = await netDay();                                          // اتأكد من الوقت والنت قبل ما تلف
    if (!d2) { day = null; busy = false; refresh(); return; }
    day = d2;
    const free = freeLeft(day) > 0;
    if (!free) { info.textContent = "📺 ..."; if (!(await watchAd())) { info.textContent = wt("noad"); busy = false; btn.disabled = false; btn.style.opacity = "1"; return; } }
    const out = drawAndSave(day, free);                                // النتيجة اتحددت واتحفظت هنا، قبل الحركة
    const n = SEGS.length, seg = 360 / n, jitter = (Math.random() - 0.5) * seg * 0.6;
    rot += 360 * 6 + ((360 - ((out.seg + 0.5) * seg + jitter)) - (rot % 360) + 360) % 360;
    cv.style.transition = "transform 4.8s cubic-bezier(.12,.7,.1,1)";
    cv.style.transform = "rotate(" + rot + "deg)";
    setTimeout(() => {
      res.textContent = "🎉 " + wt("win") + " " + (out.bird ? wt("bird") + ": " + tr(out.bird.name) : "+" + out.coins + " " + wt("coins"));
      window.dispatchEvent(new Event("sky:coin"));
      busy = false; refresh();
    }, 5000);
  };
  btn.onclick = spin;
  netDay().then((d) => { day = d; refresh(); });
  void save;
}
