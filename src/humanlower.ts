// الحوض والرجلين بمفاصل كروية وأطراف مدرّجة
export function buildLower(c: any) {
  const { J, put, o, hip, sk, female, full } = c;
  const pants = o.shorts;
  put("c", hip, pants, "cloth", 0, 0.02, 0, female ? 0.38 : 0.36, 0.26, 0.24);
  const leg = (sd: number) => {
    const th = J(hip, sd * 0.1, 0, 0), kn = J(th, 0, -0.44, 0), an = J(kn, 0, -0.43, 0);
    const lc = o.trousers ? pants : sk, lk = o.trousers ? "cloth" : "skin";
    put("s", th, pants, "cloth", 0, 0, 0, 0.2, 0.2, 0.2);
    put("c", th, lc, lk, 0, -0.14, 0, 0.19, 0.3, 0.2);
    put("c", th, lc, lk, 0, -0.32, 0, 0.15, 0.24, 0.16);
    if (!o.trousers) put("c", th, pants, "cloth", 0, -0.12, 0, 0.215, 0.26, 0.225);
    put("s", kn, lc, lk, 0, 0, 0.005, 0.14, 0.14, 0.145);
    put("c", kn, lc, lk, 0, -0.11, -0.012, 0.14, 0.2, 0.15);
    put("c", kn, lc, lk, 0, -0.29, 0, 0.1, 0.3, 0.11);
    if (o.sock) put("c", kn, o.sock, "cloth", 0, -0.27, 0, 0.12, 0.3, 0.13);
    put("s", an, lc, lk, 0, 0, 0, 0.1, 0.1, 0.1);
    if (!o.barefoot) {
      put("b", an, "#222222", "cloth", 0, -0.035, 0.05, 0.11, 0.07, 0.24);
      put("s", an, "#222222", "cloth", 0, -0.03, 0.17, 0.11, 0.075, 0.1);
      if (full) put("b", an, "#f1f1f1", "cloth", 0, -0.075, 0.07, 0.115, 0.02, 0.29);
    } else { put("b", an, sk, "skin", 0, -0.035, 0.05, 0.095, 0.06, 0.22); put("s", an, sk, "skin", 0, -0.035, 0.16, 0.095, 0.06, 0.08); }
    return [th, kn, an];
  };
  const [tL, kL, aL] = leg(-1), [tR, kR, aR] = leg(1);
  return { tL, kL, aL, tR, kR, aR };
}
