import { SceneLoader } from "@babylonjs/core";

// الناس والحيوانات والعربيات والقطارات والطيارات والأسراب بتتحمّل بالدور، واحد واحد،
// عشان اللعبة ما تهنّجش في أول ثواني. الطائر والمدينة بيتحمّلوا زي ما هم.
const GAP = 350;   // ملي ثانية بين كل تحميل والتاني (زوّدها لو لسه بتهنّج)
let chain: Promise<unknown> = Promise.resolve();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const track = <T>(p: Promise<T>): Promise<T> => {
  const w: any = window; w.__loads = w.__loads || { s: 0, d: 0 }; w.__loads.s++;
  const fin = () => { w.__loads.d++; };
  p.then(fin, fin);
  return p;
};
function queued<T>(run: () => Promise<T>): Promise<T> {
  const p = chain.then(run, run);
  chain = p.then(() => sleep(GAP), () => sleep(GAP));
  return p;
}
const SL: any = SceneLoader;
const origImport = SL.ImportMeshAsync.bind(SL);
SL.ImportMeshAsync = function (names: any, root: any, file: any, scene: any, ...rest: any[]) {
  if (!(window as any).__urgent && /\/(people|animals|vehicles)\//.test(String(root))) return queued(() => origImport(names, root, file, scene, ...rest));
  return track(origImport(names, root, file, scene, ...rest));
};
if (SL.LoadAssetContainerAsync) {
  const origC = SL.LoadAssetContainerAsync.bind(SL);
  SL.LoadAssetContainerAsync = function (root: any, file: any, scene: any, ...rest: any[]) {
    return queued(() => origC(root, file, scene, ...rest));
  };
}
