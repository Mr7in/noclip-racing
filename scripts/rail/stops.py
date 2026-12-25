# Every platform of the map's railway stops (Martin, 26 Dec 2026), after build.py:  python3 scripts/rail/stops.py REFDIR  -> src/stops-data.json
# REFDIR/all.json is OSM's railway=* of the map (railway.md has the query). A platform is kept as a stretch of a line, not as an outline: [ line, from, to (m along it), side (1 = right of the
# way), inner edge, outer edge (m from the track's middle), 1 when the outer edge has a track too ]. The inner edge is 1.92 m from the track (the 550 mm platforms of 2009-2013).
# Balti jaam (scripts/landmarks/town3.py) and Ülemiste (src/linda.js) have their own.
import json, math, sys, os, struct, subprocess
import numpy as np
from pyproj import Transformer
R = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); T = Transformer.from_crs(4326, 3301, always_xy=True)
META = json.load(open(f'{ROOT}/src/rail-lines.json')); B = open(f'{ROOT}/public/rail.bin', 'rb').read(); o = 8; L = []
for m in META['lines']:
    n, = struct.unpack_from('<I', B, o); o += 4; P = np.frombuffer(B, '<i4', n * 2, o).reshape(-1, 2) / 100; o += n * 8 + n * 2 + n * 2; F = np.frombuffer(B, 'u1', n, o); o += n; o = o + 3 & ~3
    L.append({'id': m['id'], 'P': P, 'S': np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]), 'F': F})
def on(l, p):       # (metres along, metres to the right) of a point by a line
    P, S = l['P'], l['S']; k = int(((P - p) ** 2).sum(1).argmin()); best = (1e9, 0, 0)
    for i in (k - 1, k):
        if 0 <= i < len(P) - 1:
            d = P[i + 1] - P[i]; q = float(d @ d); t = max(0, min(1, float((p - P[i]) @ d) / q)); v = p - P[i] - d * t; D = float(np.hypot(*v))
            if D < best[0]: best = (D, S[i] + t * math.sqrt(q), D if d[0] * v[1] - d[1] * v[0] > 0 else -D)
    return best
E = json.load(open(f'{R}/all.json'))['elements']; N = {}; NM = []
for e in E:
    if e['type'] == 'node':
        x, y = T.transform(e['lon'], e['lat']); N[e['id']] = np.array((x - 542000, 6589000 - y)); t = e.get('tags', {})
        if t.get('railway') in ('halt', 'station', 'stop') and t.get('name') and t.get('train') != 'no' and t.get('tram') != 'yes': NM.append((t['name'], N[e['id']]))
OUT = {}; seen = []
for w in E:
    t = w.get('tags', {})
    if w['type'] != 'way' or t.get('railway') != 'platform' or t.get('tram') == 'yes' or t.get('bus') == 'yes' or 'subway' in t: continue
    P = np.array([N[n] for n in w['nodes']]); c = (P.min(0) + P.max(0)) / 2
    if -700 < c[0] < -100 and -520 < c[1] < 40 or 3000 < c[0] < 3700 and 1380 < c[1] < 1482: continue
    if t.get('operator') == 'TLT': continue
    fine = np.concatenate([P[i] + (P[i + 1] - P[i]) * np.linspace(0, 1, 12)[:, None] for i in range(len(P) - 1)]); best = None
    for li, l in enumerate(L):
        q = [on(l, p) for p in fine]; d = np.median([k[0] for k in q])
        if d < 9 and (best is None or d < best[0] - 0.3): best = (d, li, q)
    if not best: continue
    d, li, q = best; l = L[li]; s = [k[1] for k in q if k[0] < 12]; off = [k[2] for k in q if k[0] < 12]; side = 1 if np.median(off) > 0 else -1
    a, b = min(s), max(s)
    if b - a < 25: continue
    mid = (a + b) / 2; i = int(np.searchsorted(l['S'], mid)); i = max(1, min(len(l['P']) - 2, i)); p = l['P'][i]; g = l['P'][i + 1] - l['P'][i - 1]; g = g / np.hypot(*g); nr = np.array((-g[1], g[0])) * side
    # another track on the far side: an island
    far = 99
    for r in L:
        if r is l: continue
        k = on(r, p); v = 0
        if 3 < k[0] < 14:
            j = int(((r['P'] - p) ** 2).sum(1).argmin()); v = float((r['P'][j] - p) @ nr)
            if v > 3: far = min(far, k[0])
    area = max(off, key=abs) if w['nodes'][0] == w['nodes'][-1] else None
    if far < 6.4: continue                                         # (no room for a platform between two tracks: the way belongs to the other side)
    isl = far < 13; out = far - 1.92 if isl else min(6.5, max(4.6, abs(area))) if area else 5.2
    nm = min(NM, key=lambda k: float(np.hypot(*(k[1] - c)))); name = nm[0] if np.hypot(*(nm[1] - c)) < 260 else t.get('name')
    if not name: print('no name', w['id'], c.round()); continue
    # one platform once: another way may be the same island seen from its other track
    m = p + nr * (1.92 + out) / 2
    if any(np.hypot(*(m - k)) < 4.5 for k in seen): continue
    seen.append(m); OUT.setdefault(name, []).append([l['id'], round(a, 1), round(b, 1), side, 1.92, round(out, 2), int(isl)])
    print(name, l['id'], round(a), round(b), 'side', side, 'out', round(out, 2), 'island' if isl else '', c.round())
D = []
for n, PL in sorted(OUT.items()):
    C = []
    for k in PL: l = next(q for q in L if q['id'] == k[0]); i = int(np.searchsorted(l['S'], (k[1] + k[2]) / 2)); C.append(l['P'][min(i, len(l['P']) - 1)])
    c = np.mean(C, 0); D.append({'n': n, 'x': round(float(c[0]), 1), 'z': round(float(c[1]), 1), 'r': round(float(max(np.hypot(*(q - c)) + (k[2] - k[1]) / 2 for q, k in zip(C, PL))) + 12), 'p': PL})
# a train halts with its middle along the platform (OSM's stop is where its nose stands)
for k, st in META['stops'].items():
    l = next(q for q in L if q['id'] == k)
    for q in st:
        for d in D:
            for pl in d['p']:
                if d['n'] != q[1]: continue
                m = next(r for r in L if r['id'] == pl[0]); a, b = (on(l, m['P'][min(len(m['P']) - 1, int(np.searchsorted(m['S'], v)))]) for v in pl[1:3])
                if a[0] > (1 if not pl[6] else 13) or b[0] > (1 if not pl[6] else 13): continue
                a, b = sorted((a[1], b[1])); q[0] = round(float((a + b) / 2 if b - a < 66 else max(a + 33, min(b - 33, q[0]))), 2)
json.dump(META, open(f'{ROOT}/src/rail-lines.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(D, open(f'{ROOT}/src/stops-data.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(len(D), 'stops', sum(len(d['p']) for d in D), 'platforms')
