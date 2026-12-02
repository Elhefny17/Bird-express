// بيختار أنيميشن بالاسم الصريح، أو أنسب واحد لعظام الموديل لو فيه أكتر من واحد من نفس النوع
export function pickAnim(r: any, re: RegExp, exact?: string): any {
  const gs: any[] = r.animationGroups || [];
  if (exact) { const g = gs.find((x: any) => x.name === exact); if (g) return g; }
  const cands = gs.filter((x: any) => re.test(x.name));
  if (cands.length <= 1) return cands[0] || null;
  const names = new Set<string>();
  (r.skeletons || []).forEach((sk: any) => sk.bones.forEach((b: any) => {
    names.add(b.name);
    const n = b.getTransformNode ? b.getTransformNode() : null;
    if (n) names.add(n.name);
  }));
  let best = cands[0], bs = -1;
  cands.forEach((g: any) => {
    let s = 0;
    g.targetedAnimations.forEach((ta: any) => { if (ta.target && names.has(ta.target.name)) s++; });
    if (s > bs) { bs = s; best = g; }
  });
  return best;
}
