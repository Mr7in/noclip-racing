# The tokens of Keila and Paldiski (Martin, 20 Dec 2026: no Tallinn tokens there, ten of the town's own emblem each open a car).
# Six in the town, four around it. Hand seeds are snapped to the nearest street; the rest is farthest point sampling over the streets.
# Never on a bridge or in a tunnel, never within 16 m of another street. The heights are then
# checked in the game (W.ground at each: a token more than 4 m off is never picked up). Writes "towns" of src/poi-data.json: 0..9 Keila, 10..19 Paldiski.
#   python3 scripts/poi/town-tokens.py
import json, math, sys
sys.path.insert(0, 'scripts/paint')
import citydata as C
AREA = [(e - 542000, 6589000 - n) for e, n in json.load(open('scripts/area.json'))]
W = [w for w in C.ways('public/city', (542000 - 41500, 6589000 - 28000, 542000 - 11000, 6589000 + 4000)).values() if w['kind'] <= 3]
def inside(x, z):
    c = False
    for (xi, zi), (xj, zj) in zip(AREA, AREA[-1:] + AREA[:-1]):
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
    return c
G = {}
for n, w in enumerate(W):
    for p, q in zip(w['pts'], w['pts'][1:]):
        L = math.hypot(q[0] - p[0], q[1] - p[1]); k = max(1, int(L / 5))
        for i in range(k + 1):
            x, z = p[0] + (q[0] - p[0]) * i / k, p[1] + (q[1] - p[1]) * i / k
            G.setdefault((int(x // 20), int(z // 20)), []).append((x, z, n))
def free(x, z, n):
    a, b = int(x // 20), int(z // 20)
    return not any(m != n and math.hypot(X - x, Z - z) < 16 for i in (-1, 0, 1) for j in (-1, 0, 1) for X, Z, m in G.get((a + i, b + j), []))
P = []
for n, w in enumerate(W):
    if w['type'] or w['width'] < 4.4: continue
    for p, q in zip(w['pts'], w['pts'][1:]):
        L = math.hypot(q[0] - p[0], q[1] - p[1]); k = max(1, int(L / 15))
        if L > 20: continue  # a jump between two pieces of one way, not a street
        for i in range(k):
            t = (i + .5) / k; x, z, y = (p[j] + (q[j] - p[j]) * t for j in (0, 1, 3))
            if inside(x, z) and free(x, z, n): P.append((x, z, y, w['kind']))
def fill(have, pool, n):
    while len(have) < n: have.append(max(pool, key=lambda p: min(math.hypot(p[0] - h[0], p[1] - h[1]) for h in have)))
    return have
near = lambda s, R=160: min((p for p in P if math.hypot(p[0] - s[0], p[1] - s[1]) < R), key=lambda p: math.hypot(p[0] - s[0], p[1] - s[1]))
ring = lambda c, a, b, kind=3: [p for p in P if a <= math.hypot(p[0] - c[0], p[1] - c[1]) < b and p[3] <= kind]
def town(c, seeds, r, around, R):
    t = fill([near(s) for s in seeds], ring(c, 0, r), 6)
    return t + fill(t + [near(s) for s in around], ring(c, R[0], R[1], 2), 10)[6:]
K, A = (-17300, 14400), (-38700, 9700)
out = []
# Keila: the church, the ruins on Jõesaar; around: the An-12, Keila-Joa
out += town(K, [(-17527, 14554), (-17070, 14859)], 1250, [(-18895, 13020), (-25173, 4641)], (2500, 7000))
# Paldiski: St Nicholas, Peter's fortress; around: the lighthouse, Laulasmaa
out += town(A, [(-39028, 9833), (-39406, 9495)], 1300, [(-39905, 5760), (-28524, 7094)], (2500, 9000))
f = 'src/poi-data.json'; d = json.load(open(f)); d['towns'] = [[round(v, 2) for v in p[:3]] for p in out]
json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
for i, p in enumerate(out): print(i, [round(v, 1) for v in p], round(min(math.hypot(p[0] - q[0], p[1] - q[1]) for q in out if q is not p)))
