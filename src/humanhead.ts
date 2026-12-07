// الراس: جمجمة وفك وذقن وخدود وعيون بجفون وحواجب وأنف وشفايف وفم وودان وشعر
export function buildHead(c: any, spine: any) {
  const { J, put, o, sk, dk, female, full } = c;
  const neck = J(spine, 0, 0.7, 0);
  const lids: any[] = [];
  put("c", neck, sk, "skin", 0, 0.03, 0, 0.1, 0.14, 0.1);
  put("s", neck, sk, "skin", 0, 0.17, 0, 0.195, 0.235, 0.215);
  put("s", neck, sk, "skin", 0, 0.09, 0.012, 0.155, 0.14, 0.18);
  put("s", neck, sk, "skin", 0, 0.055, 0.075, 0.07, 0.05, 0.06);
  for (const sd of [-1, 1]) {
    if (full) {
      put("s", neck, "#f5f5f5", "eye", sd * 0.045, 0.18, 0.092, 0.042, 0.03, 0.02);
      put("s", neck, o.eye, "eye", sd * 0.045, 0.18, 0.102, 0.022, 0.022, 0.01);
      put("s", neck, "#050505", "eye", sd * 0.045, 0.18, 0.108, 0.01, 0.01, 0.005);
      lids.push(put("s", neck, sk, "skin", sd * 0.045, 0.193, 0.094, 0.048, 0.02, 0.026));
      const br = put("b", neck, o.hair, "hair", sd * 0.045, 0.222, 0.096, 0.058, 0.013, 0.018); br.rotation.z = sd * -0.12;
      put("s", neck, sk, "skin", sd * 0.068, 0.125, 0.065, 0.055, 0.05, 0.05);
      put("s", neck, sk, "skin", sd * 0.1, 0.17, 0, 0.026, 0.055, 0.042);
      put("s", neck, dk, "skin", sd * 0.103, 0.17, 0.004, 0.012, 0.035, 0.02);
    } else put("s", neck, "#222222", "eye", sd * 0.045, 0.18, 0.1, 0.03, 0.03, 0.015);
  }
  let mouth: any = null, lip: any = null;
  if (full) {
    put("c", neck, sk, "skin", 0, 0.16, 0.1, 0.028, 0.08, 0.035);
    put("s", neck, sk, "skin", 0, 0.128, 0.115, 0.034, 0.03, 0.034);
    mouth = put("s", neck, "#3a1010", "eye", 0, 0.1, 0.092, 0.045, 0.002, 0.02);
    put("s", neck, "#a85a52", "skin", 0, 0.108, 0.098, 0.058, 0.012, 0.022);
    lip = put("s", neck, "#b96a60", "skin", 0, 0.093, 0.097, 0.05, 0.014, 0.022);
  }
  if (o.cap) {
    put("s", neck, o.cap, "cloth", 0, 0.225, -0.014, 0.215, 0.16, 0.235);
    put("b", neck, "#103a5c", "eye", 0, 0.185, 0.104, 0.15, 0.035, 0.018);
  } else if (o.style !== "bald") {
    put("s", neck, o.hair, "hair", 0, 0.225, -0.012, 0.21, 0.155, 0.23);
    put("s", neck, o.hair, "hair", 0, 0.255, 0.07, 0.17, 0.05, 0.08);
    if (!female) for (const sd of [-1, 1]) put("c", neck, o.hair, "hair", sd * 0.092, 0.17, 0.03, 0.02, 0.07, 0.04);
    if (o.style === "long") { put("c", neck, o.hair, "hair", 0, 0.05, -0.11, 0.19, 0.34, 0.08); for (const sd of [-1, 1]) put("c", neck, o.hair, "hair", sd * 0.095, 0.08, -0.04, 0.04, 0.22, 0.1); }
    if (o.style === "ponytail") { put("s", neck, "#8a4a6a", "cloth", 0, 0.16, -0.125, 0.04, 0.04, 0.04); put("c", neck, o.hair, "hair", 0, 0.08, -0.15, 0.06, 0.22, 0.06); }
    if (o.style === "beard") { put("s", neck, o.hair, "hair", 0, 0.075, 0.03, 0.16, 0.11, 0.17); put("s", neck, o.hair, "hair", 0, 0.118, 0.1, 0.07, 0.014, 0.022); }
  }
  return { neck, lids, mouth, lip };
}
