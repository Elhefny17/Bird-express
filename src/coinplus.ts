// زرار + جنب العملات (في القائمة وفي اللعبة) يفتح المتجر
export function setupCoinPlus() {
  const b = document.createElement("button");
  b.textContent = "+";
  b.style.cssText = "position:fixed;z-index:100005;width:34px;height:34px;border-radius:50%;border:none;background:#34c759;color:#fff;font:bold 22px/1 sans-serif;padding:0;box-shadow:0 2px 6px rgba(0,0,0,.4);display:none";
  b.onclick = () => { const o = (window as any).__openStore; if (o) o(); };
  document.body.appendChild(b);
  window.setInterval(() => {
    const pn = (window as any).__storePanel;
    if (pn && pn.style.display !== "none") { b.style.display = "none"; return; }
    let best: any = null;
    document.querySelectorAll("div,span").forEach((d: any) => {
      if (d.children.length || !/^🪙/.test(d.textContent || "")) return;
      const r = d.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(d).visibility !== "hidden" && (!best || r.top < best.top)) best = r;
    });
    if (!best) { b.style.display = "none"; return; }
    b.style.display = "block"; b.style.left = (best.right + 8) + "px"; b.style.top = (best.top + best.height / 2 - 17) + "px";
  }, 250);
}
