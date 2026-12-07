import { numSrc } from "./humanextra";

// الجذع: صدر وخصر وياقة وحافة قميص وتراپيزيوس
export function buildTorso(c: any) {
  const { scene, J, put, o, hip, female, full, cloth, ck } = c;
  const spine = J(hip, 0, 0.02, 0);
  put("c", spine, cloth, ck, 0, 0.17, 0, female ? 0.29 : 0.31, 0.3, 0.2);
  put("c", spine, cloth, ck, 0, 0.46, 0, female ? 0.37 : 0.41, 0.4, 0.235);
  if (o.shirt) put("c", spine, cloth, ck, 0, 0.03, 0, 0.34, 0.1, 0.22);
  if (o.trousers && full) put("b", spine, "#2a2118", "cloth", 0, 0.04, 0, 0.33, 0.035, 0.205);
  for (const sd of [-1, 1]) {
    put("s", spine, cloth, ck, sd * 0.235, 0.62, 0, 0.13, 0.13, 0.13);
    if (full) {
      const trap = put("c", spine, cloth, ck, sd * 0.1, 0.665, 0, 0.07, 0.2, 0.09); trap.rotation.z = -sd * 1.15;
      put("s", spine, cloth, ck, sd * 0.1, 0.52, 0.09, 0.17, 0.14, 0.1);
    }
  }
  if (o.shirt && full) put("c", spine, cloth, ck, 0, 0.67, 0, 0.17, 0.08, 0.14);
  if (o.number) {
    const pl = numSrc(scene, o.number, "#ffffff").createInstance("hnn");
    pl.parent = spine; pl.position.set(0, 0.46, -0.125); pl.scaling.set(0.28, 0.28, 1); pl.isPickable = false;
  }
  return spine;
}

// الدراعين: كتف وكوع ورسغ وكف بأصابع وإبهام
export function buildArms(c: any, spine: any) {
  const { J, put, o, sk, full, cloth, ck } = c;
  const arm = (sd: number) => {
    const sh = J(spine, sd * 0.235, 0.62, 0), el = J(sh, 0, -0.29, 0), wr = J(el, 0, -0.28, 0);
    const fc = o.longSleeve ? cloth : sk, fk = o.longSleeve ? ck : "skin";
    put("s", sh, cloth, ck, 0, 0, 0, 0.12, 0.12, 0.12);
    put("c", sh, cloth, ck, 0, -0.13, 0, 0.105, 0.3, 0.105);
    if (full && o.shirt) put("c", sh, cloth, ck, 0, -0.25, 0, 0.115, 0.07, 0.115);
    put("s", el, fc, fk, 0, 0, 0, 0.085, 0.085, 0.085);
    put("c", el, fc, fk, 0, -0.07, 0, 0.09, 0.14, 0.09);
    put("c", el, fc, fk, 0, -0.18, 0, 0.07, 0.2, 0.07);
    put("c", wr, sk, "skin", 0, -0.05, 0.003, 0.075, 0.1, 0.04);
    if (full) { put("c", wr, sk, "skin", 0, -0.12, 0.003, 0.07, 0.06, 0.03); put("s", wr, sk, "skin", -sd * 0.035, -0.04, 0.02, 0.028, 0.06, 0.03); }
    return [sh, el];
  };
  const [sL, eL] = arm(-1), [sR, eR] = arm(1);
  return { sL, eL, sR, eR };
}
