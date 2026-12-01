type D = { coins: number; birds: string[]; houses: string[]; bird: string; house: string };
const KEY = "skytaxi_save";
const def = (): D => ({
  coins: 0, birds: ["pigeon"], houses: ["bird-house"], bird: "pigeon", house: "bird-house",
});
try {   // افتح اللعبة وفي آخر الرابط #reset لمسح المشتريات والعملات (للتجربة)
  if (location.hash === "#reset") {
    localStorage.removeItem("skytaxi_save"); localStorage.removeItem("skytaxi_eggs");
    history.replaceState(null, "", location.pathname + location.search);
  }
} catch (_) { /* skip */ }
let d: D = def();
try {
  const r = localStorage.getItem(KEY);
  if (r) d = Object.assign(def(), JSON.parse(r));
} catch (_) { /* ignore */ }
const cbs: Array<() => void> = [];
function commit() {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) { /* ignore */ }
  cbs.forEach((f) => f());
}
type Kind = "bird" | "house";
export const save = {
  coins(): number { return d.coins; },
  add(n: number) { d.coins += n; commit(); },
  spend(n: number): boolean {
    if (d.coins < n) return false;
    d.coins -= n; commit(); return true;
  },
  owns(k: Kind, id: string): boolean { return (k === "bird" ? d.birds : d.houses).indexOf(id) >= 0; },
  own(k: Kind, id: string) {
    const a = k === "bird" ? d.birds : d.houses;
    if (a.indexOf(id) < 0) a.push(id);
    commit();
  },
  select(k: Kind, id: string) { if (k === "bird") d.bird = id; else d.house = id; commit(); },
  selected(k: Kind): string { return k === "bird" ? d.bird : d.house; },
  onChange(f: () => void) { cbs.push(f); },
};
