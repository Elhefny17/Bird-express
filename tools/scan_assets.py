import os, json, struct, collections

M = "public/models"
A = "public/audio"

def read_glb(p):
    with open(p, "rb") as f:
        head = f.read(12)
        if len(head) < 12 or head[:4] != b"glTF":
            return None
        clen, ctype = struct.unpack("<II", f.read(8))
        data = f.read(clen)
    return json.loads(data.decode("utf-8"))

def info(j):
    acc = j.get("accessors", [])
    mt = []
    mn = [1e30] * 3
    mx = [-1e30] * 3
    for m in j.get("meshes", []):
        t = 0
        for pr in m.get("primitives", []):
            if pr.get("mode", 4) != 4:
                continue
            at = pr.get("attributes", {})
            if "indices" in pr:
                t += acc[pr["indices"]]["count"] // 3
            elif "POSITION" in at:
                t += acc[at["POSITION"]]["count"] // 3
            pa = at.get("POSITION")
            if pa is not None and "min" in acc[pa]:
                for i in range(3):
                    mn[i] = min(mn[i], acc[pa]["min"][i])
                    mx[i] = max(mx[i], acc[pa]["max"][i])
        mt.append(t)
    uses = collections.Counter(n["mesh"] for n in j.get("nodes", []) if "mesh" in n)
    tris = sum(mt[i] * c for i, c in uses.items()) if uses else sum(mt)
    size = [mx[i] - mn[i] for i in range(3)] if mn[0] < 1e29 else [0, 0, 0]
    anims = [a.get("name", "?") for a in j.get("animations", [])]
    return tris, size, anims

def dirsize(d):
    t = 0
    for dp, dn, fn in os.walk(d):
        for f in fn:
            try:
                t += os.path.getsize(os.path.join(dp, f))
            except Exception:
                pass
    return t / 1e6

rows, bad = [], []
for dp, dn, fn in os.walk(M):
    rel_dir = os.path.relpath(dp, M)
    if rel_dir.split(os.sep)[0] == "clouds":
        continue
    for f in sorted(fn):
        if f.startswith("."):
            continue
        p = os.path.join(dp, f)
        rel = os.path.normpath(os.path.join(rel_dir, f))
        if not f.lower().endswith(".glb"):
            bad.append(rel)
            continue
        try:
            tris, size, anims = info(read_glb(p))
        except Exception:
            bad.append(rel + " (مش بيتقري)")
            continue
        rows.append((rel, os.path.getsize(p) / 1e6, tris, size, anims))

os.makedirs("docs", exist_ok=True)
def line(r):
    rel, mb, tris, s, anims = r
    return "%s %.1fMB %dt %.1fx%.1fx%.1f %s" % (rel, mb, tris, s[0], s[1], s[2], ",".join(anims)[:60])

with open("docs/assets_report.txt", "w", encoding="utf-8") as out:
    for r in rows:
        out.write(line(r) + "\n")

per = collections.Counter(r[0].split(os.sep)[0] for r in rows)
print("== الموديلات:", len(rows))
for k, v in sorted(per.items()):
    print("  ", k, v)

print("\n== الطيور")
for r in rows:
    if r[0].startswith("birds"):
        print(line(r))

print("\n== باقي الموديلات")
for r in rows:
    if not r[0].startswith("birds"):
        print(line(r))

print("\n== تقيل (أكتر من 3MB أو 10000 مثلث)")
for r in rows:
    if r[1] > 3 or r[2] > 10000:
        print("  %s %.1fMB %dt" % (r[0], r[1], r[2]))

print("\n== شخصيات وحيوانات من غير أنيميشن")
for r in rows:
    if (r[0].startswith("people") or r[0].startswith("animals")) and not r[4]:
        print("  ", r[0])

if bad:
    print("\n== مش glb أو بايظة")
    for b in bad[:30]:
        print("  ", b)

print("\n== الصوت")
have = []
heavy = []
for dp, dn, fn in os.walk(A):
    for f in fn:
        if f.startswith("."):
            continue
        p = os.path.join(dp, f)
        rel = os.path.relpath(p, A).replace(os.sep, "/")
        have.append(rel)
        if os.path.getsize(p) > 1.5e6:
            heavy.append("%s %.1fMB" % (rel, os.path.getsize(p) / 1e6))
listed = []
if os.path.exists("docs/audio_list.txt"):
    listed = [l.strip() for l in open("docs/audio_list.txt", encoding="utf-8") if l.strip()]
missing = [l for l in listed if l not in have]
extra = [h for h in have if h not in listed]
print("موجود:", len(have), "| ناقص من القايمة:", len(missing))
for m in missing[:50]:
    print("  ناقص:", m)
for e in extra[:30]:
    print("  إضافي:", e)
for h in heavy[:20]:
    print("  تقيل:", h)

print("\n== الأحجام الكلية (MB)")
print("  models:", round(dirsize(M), 1), "| audio:", round(dirsize(A), 1), "| sky:", round(dirsize("public/sky"), 1))
