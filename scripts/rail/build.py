# The main railway lines of the map (Martin, 25 Dec 2026), .claude/rules/places/railway.md:
#   python3 scripts/rail/build.py REFDIR      -> public/rail.bin, src/rail-lines.json
# REFDIR also holds all.json: every railway=* way and node of the map (Overpass, the query is in railway.md): the branch lines, the platforms, the barriers.
# REFDIR holds yard.json and OpenStreetMap's relations as rel_<id>.json (api/0.6/relation/<id>/full.json): Elron's R31 and R14 both ways, and Rail Baltica (rbfull.json).
# A line is a chain of points every STEP metres with the height of its rail head: over the ground's dips on a bank, level with every street it crosses,
# at the deck's own height on a bridge. What stands beside it (the next track, a street) decides how the bank ends on that side.
import json, math, os, sys, glob, struct, heapq
import numpy as np
from pyproj import Transformer
R = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); T = Transformer.from_crs(4326, 3301, always_xy=True)
STEP, GRADE = 12.5, 0.0125
rnd = lambda v: round(v, 2)

# ---------- the ground (the game's smoothed 5 m terrain) ----------
M = json.load(open(f'{ROOT}/public/city/manifest.json'))['terrain']; TILES = {}
def ground(x, z):
    E, N, S = x + 542000 - M['e0'], 6589000 - z - M['n0'], M['tile'] * M['cell']; k = (int(E // S), int(N // S))
    if k not in TILES:
        f = f'{ROOT}/public/city/s_{k[0]}_{k[1]}.bin'; TILES[k] = np.fromfile(f, '<i2').reshape(M['tile'] + 1, -1) / 20 if os.path.exists(f) else None
    t = TILES[k]
    if t is None: return float('nan')
    a, b = (E - k[0] * S) / M['cell'], (N - k[1] * S) / M['cell']; i, j = int(a), int(b); a -= i; b -= j
    return float((t[j, i] * (1 - a) + t[j, i + 1] * a) * (1 - b) + (t[j + 1, i] * (1 - a) + t[j + 1, i + 1] * a) * b)

# ---------- OSM ----------
def load(f):
    D = json.load(open(f'{R}/{f}'))['elements']; N = {}
    for e in D:
        if e['type'] == 'node': E_, N_ = T.transform(e['lon'], e['lat']); N[e['id']] = (E_ - 542000, 6589000 - N_, e.get('tags', {}))
    W = {e['id']: e for e in D if e['type'] == 'way'}; rel = [e for e in D if e['type'] == 'relation'][-1]
    return N, W, rel
NODES, EDGES, SRC = {}, {}, {}
def add(f, tag):
    N, W, rel = load(f); NODES.update(N)
    for w in W.values():
        if w.get('tags', {}).get('railway') not in ('rail', 'construction', 'proposed'): continue
        for a, b in zip(w['nodes'], w['nodes'][1:]):
            d = math.dist(N[a][:2], N[b][:2])
            for p, q in ((a, b), (b, a)): EDGES.setdefault(p, {})[q] = d; SRC.setdefault((p, q), set()).add(tag)
    ways = [m['ref'] for m in rel['members'] if m['type'] == 'way' and W.get(m['ref'], {}).get('tags', {}).get('railway') in ('rail',)]
    stops = [(m['ref'], N[m['ref']]) for m in rel['members'] if m['type'] == 'node' and m['ref'] in N and 'stop' in m.get('role', 'stop')]
    return ways, stops, W
R31o = add('rel_1405240.json', 'eo'); R31i = add('rel_9725783.json', 'ei'); R14o = add('rel_1405182.json', 'wo'); R14i = add('rel_9726752.json', 'wi')
Y = [e for f in ('yard', 'keila') for e in json.load(open(f'{R}/{f}.json'))['elements']]
for e in Y:       # every track and switch of Balti jaam's throat (api map.json, x -1060..-100, z -480..900; keila.json: Keila's, x -18900..-16900, z 14300..14900)
    if e['type'] == 'node': E_, N_ = T.transform(e['lon'], e['lat']); NODES.setdefault(e['id'], (E_ - 542000, 6589000 - N_, e.get('tags', {})))
for w in Y:
    if w['type'] != 'way' or w.get('tags', {}).get('railway') != 'rail': continue
    for a, b in zip(w['nodes'], w['nodes'][1:]):
        if a in NODES and b in NODES:
            for p, q in ((a, b), (b, a)): EDGES.setdefault(p, {}).setdefault(q, math.dist(NODES[a][:2], NODES[b][:2])); SRC.setdefault((p, q), set())
def ends(rt):
    ws, _, W = rt; deg = {}
    for w in ws:
        for n in (W[w]['nodes'][0], W[w]['nodes'][-1]): deg[n] = deg.get(n, 0) + 1
    return [n for n, k in deg.items() if k == 1]
def route(a, b, tag):   # the shortest way for a train: no turning back at a switch, its own route's tracks before others'
    Q = [(0, a, None)]; best = {}; prev = {}
    while Q:
        d, n, p = heapq.heappop(Q)
        if (n, p) in best: continue
        best[(n, p)] = d
        if n == b: out = [n]; k = (n, p); 
        if n == b:
            while k in prev: k = prev[k]; out.append(k[0])
            return out[::-1]
        for q, l in EDGES[n].items():
            if q == p: continue
            if p is not None:
                ux, uz = NODES[n][0] - NODES[p][0], NODES[n][1] - NODES[p][1]; vx, vz = NODES[q][0] - NODES[n][0], NODES[q][1] - NODES[n][1]
                if ux * vx + uz * vz < 0.5 * math.hypot(ux, uz) * math.hypot(vx, vz): continue
            if (q, n) not in best: 
                nd = d + l * (1 if tag in SRC[(n, q)] else 2.5); k = (q, n)
                if k not in prev or nd < prev_d.get(k, 1e18): prev[k] = (n, p); prev_d[k] = nd; heapq.heappush(Q, (nd, q, n))
    raise SystemExit(f'no way {a} {b}')
prev_d = {}
def go(a, b, tag): prev_d.clear(); return route(a, b, tag)
near = lambda L, x, z: min(L, key=lambda n: math.hypot(NODES[n][0] - x, NODES[n][1] - z))
bi, bo = near(ends(R31i), -170, -400), near(ends(R14i), -170, -400)            # Balti jaam: where trains from the east, and from the west, end
eo, ei = near(ends(R31o), 60000, 10000), near(ends(R31i), 60000, 10000); pl = near(ends(R14o), -28500, 10600)
print('Balti jaam', NODES[bi][:2], NODES[bo][:2], 'Paldiski', NODES[pl][:2])
LEGS = {'ei': go(ei, bi, 'ei'), 'wo': go(bi, pl, 'wo'), 'wi': go(pl, bo, 'wi'), 'eo': go(bo, eo, 'eo')}
kw = next(n for n, q in R14i[1] if q[2].get('name') == 'Keila')          # half the trains turn at Keila: out on the outbound track, over a switch to the inbound one's platform
LEGS['wk'] = go(bi, near(LEGS['wi'], *NODES[kw][:2]), 'wo')

def inside(p, O):
    c = False
    for (x0, z0), (x1, z1) in zip(O, O[1:] + O[:1]):
        if (z0 > p[1]) != (z1 > p[1]) and p[0] < (x1 - x0) * (p[1] - z0) / (z1 - z0) + x0: c = not c
    return c
AREAS = [[(e - 542000, 6589000 - n) for e, n in json.load(open(f'{ROOT}/scripts/{f}.json'))] for f in ('area', 'area-west') if os.path.exists(f'{ROOT}/scripts/{f}.json')]
land = lambda p: any(inside(p, O) for O in AREAS)   # the map's own land (scripts/area.json, area-west.json)
def resample(P):
    s = [0]
    for a, b in zip(P, P[1:]): s.append(s[-1] + math.dist(a, b))
    n = max(2, round(s[-1] / STEP) + 1); u = np.linspace(0, s[-1], n)
    return np.stack([np.interp(u, s, [p[k] for p in P]) for k in (0, 1)], 1), s[-1]
def smooth(P):  # OSM's chords -> an even curve (the ends stay)
    Q = P.copy()
    for _ in range(3): Q[1:-1] = Q[1:-1] * 0.5 + (Q[:-2] + Q[2:]) * 0.25
    return Q
def clip(P):    # the longest stretch over the map's own land
    ok = [land(p) and ground(*p) == ground(*p) for p in P]; best = (0, 0); i = 0
    while i < len(P):
        if ok[i]:
            j = i
            while j < len(P) and any(ok[j:j + 60]): j += 1   # (a gap of up to 750 m of empty chunks is no edge)
            if j - i > best[1] - best[0]: best = (i, j)
            i = j
        i += 1
    return P[best[0]:best[1]]
LINES = []
for k, ids in LEGS.items():
    P, _ = resample([NODES[n][:2] for n in ids]); P = clip(smooth(P)); P, L = resample([tuple(p) for p in P]); LINES.append({'id': k, 'P': P, 'g': 1.52, 'lift': 0.45}); print(k, len(P), 'points', round(L / 1000, 1), 'km', P[0].round(), P[-1].round())

# Rail Baltica: its two main tracks, and the platform track, from Ülemiste to where the map ends in the south
N, W, _ = load('rbfull.json'); NODES.update(N); RB = {}
for w in W.values():
    t = w.get('tags', {})
    if t.get('railway') != 'construction' or t.get('gauge') != '1435': continue
    for a, b in zip(w['nodes'], w['nodes'][1:]):
        for p, q in ((a, b), (b, a)): EDGES.setdefault(p, {})[q] = math.dist(N[a][:2], N[b][:2]) * (1 if t.get('usage') == 'main' else 1.6); SRC.setdefault((p, q), set()).add('rb')
def node(x, z): return min((n for n in N if n in EDGES), key=lambda n: math.hypot(N[n][0] - x, N[n][1] - z))
for k, a, b in (('rb1', (2949, 1466), (476, 25223)), ('rb2', (2734, 1472), (481, 25221)), ('rb3', (3035, 1466), (3841, 1460))):
    P, _ = resample([NODES[n][:2] for n in go(node(*a), node(*b), 'rb')]); P = clip(smooth(P)); P, L = resample([tuple(p) for p in P]); LINES.append({'id': k, 'P': P, 'g': 1.435, 'lift': 0.45 if k == 'rb3' else 1.1}); print(k, len(P), round(L / 1000, 1), 'km', P[0].round(), P[-1].round())

# ---------- the other lines: every main and branch track none of the above runs on (Muuga, Kopli, Kohila, Riisipere, Kloogaranna) ----------
ALL = json.load(open(f'{R}/all.json'))['elements']; AN = {}
for e in ALL:
    if e['type'] == 'node': E_, N_ = T.transform(e['lon'], e['lat']); AN[e['id']] = (E_ - 542000, 6589000 - N_)
DONE = {}
def lay(P):
    for a, b in zip(P, P[1:]):
        for k in range(6): p = (a[0] + (b[0] - a[0]) * k / 6, a[1] + (b[1] - a[1]) * k / 6); DONE.setdefault((int(p[0] // 25), int(p[1] // 25)), []).append(p)
for L in LINES: lay(L['P'])
def off(p):                # how far the nearest line so far is
    a, b = int(p[0] // 25), int(p[1] // 25); m = 99
    for u in (a - 1, a, a + 1):
        for v in (b - 1, b, b + 1):
            for q in DONE.get((u, v), ()): m = min(m, math.dist(p, q))
    return m
WS = [w for w in ALL if w['type'] == 'way' and w.get('tags', {}).get('railway') == 'rail' and w['tags'].get('usage') in ('main', 'branch') and 'service' not in w['tags']]
AT = {}
for w in WS:
    for n in (w['nodes'][0], w['nodes'][-1]): AT.setdefault(n, []).append(w['id'])
BY = {w['id']: w for w in WS}; used = set(); CH = []
def turn(a, b, c): u, v = (b[0] - a[0], b[1] - a[1]), (c[0] - b[0], c[1] - b[1]); return (u[0] * v[0] + u[1] * v[1]) / (math.hypot(*u) * math.hypot(*v) or 1)
for w in sorted(WS, key=lambda w: w['id']):
    if w['id'] in used: continue
    used.add(w['id']); C = list(w['nodes'])
    for _ in (0, 1):       # grown at both ends, straight on
        while True:
            o = [(turn(AN[C[-2]], AN[C[-1]], AN[(q := BY[i]['nodes'] if BY[i]['nodes'][0] == C[-1] else BY[i]['nodes'][::-1])[1]]), i, q) for i in AT.get(C[-1], ()) if i not in used]
            o = [k for k in o if k[0] > 0.9]
            if not o: break
            _, i, q = max(o); used.add(i); C += q[1:]
        C = C[::-1]
    CH.append(([AN[n] for n in C], any(BY[i]['tags'].get('electrified') == 'contact_line' for i in used if BY[i]['nodes'][0] in C)))
nb = 0
for C, el in sorted(CH, key=lambda c: -len(c[0])):
    P, l = resample(C)
    if l < 40: continue
    P = smooth(P); ok = [land(p) and not (2700 < p[0] < 3850 and 1395 < p[1] < 1482) and ground(*p) == ground(*p) and off(p) > (2.2 if 3 < i < len(P) - 4 else 0) for i, p in enumerate(P)]; i = 0
    while i < len(P):      # only where no line has been laid, over the map's own land
        j = i
        while j < len(P) and ok[j]: j += 1
        if j - i > 8:
            Q, l = resample([tuple(p) for p in P[i:j]]); LINES.append({'id': f'b{nb}', 'P': Q, 'g': 1.52, 'lift': 0.45, 'e': int(el)}); nb += 1; print(LINES[-1]['id'], len(Q), round(l / 1000, 2), 'km', Q[0].round(), Q[-1].round(), 'wire' if el else '')
            lay(Q)
        i = j + 1

# ---------- the map's streets and bridges ----------
G = {}; CELL = 25
for f in glob.glob(f'{ROOT}/public/city/pk_o_*.txt'):
    for l in open(f, encoding='utf8'):
        i = l.find('\t')
        if i < 0: continue
        for w in json.loads(l[i + 1:]).get('w') or []:
            if w[4] != 0 or len(w) < 10 or (len(w) > 10 and w[10]) or not isinstance(w[9], list): continue
            g, y = w[7], w[9]
            for k in range(0, len(g) - 3, 2):
                q = (g[k], g[k + 1], g[k + 2], g[k + 3], y[k // 2] if k // 2 < len(y) else None, y[k // 2 + 1] if k // 2 + 1 < len(y) else None, w[1] / 2, w[0])
                for a in range(int(min(q[0], q[2]) // CELL), int(max(q[0], q[2]) // CELL) + 1):
                    for b in range(int(min(q[1], q[3]) // CELL), int(max(q[1], q[3]) // CELL) + 1): G.setdefault((a, b), []).append(q)
DECKS = [b for n in ('structures-data', 'structures-hand') for b in json.load(open(f'{ROOT}/src/{n}.json'))['b'] if b.get('r') and not b.get('g')]
for b in DECKS: xs, zs = [p[0] for p in b['o']], [p[1] for p in b['o']]; b['bb'] = (min(xs), max(xs), min(zs), max(zs))
def deck(p, m=0):
    for b in DECKS:
        B = b['bb']
        if B[0] - m <= p[0] <= B[1] + m and B[2] - m <= p[1] <= B[3] + m and inside(p, b['o']): return b
def crossings(P):
    out = []
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]; seen = set()
        for u in range(int(min(a[0], b[0]) // CELL), int(max(a[0], b[0]) // CELL) + 1):
            for v in range(int(min(a[1], b[1]) // CELL), int(max(a[1], b[1]) // CELL) + 1):
                for q in G.get((u, v), []):
                    if q in seen: continue
                    seen.add(q); rx, rz, sx, sz = b[0] - a[0], b[1] - a[1], q[2] - q[0], q[3] - q[1]; den = rx * sz - rz * sx
                    if abs(den) < 1e-9: continue
                    t = ((q[0] - a[0]) * sz - (q[1] - a[1]) * sx) / den; s = ((q[0] - a[0]) * rz - (q[1] - a[1]) * rx) / den
                    if not (0 <= t < 1 and 0 <= s <= 1): continue
                    p = (a[0] + rx * t, a[1] + rz * t)
                    if deck(p, 3) or q[4] is None: continue
                    sn = abs(den) / (math.hypot(rx, rz) * math.hypot(sx, sz))
                    if sn < 0.3: continue
                    out.append((i + t, q[4] + (q[5] - q[4]) * s, q[6] / sn, q[7], (sx / math.hypot(sx, sz), sz / math.hypot(sx, sz)), q[6]))
    return out

# heights fixed by hand: the station's plateau at Ülemiste (the lidar saw the building pit there; the deck west of it stands at 43.0, the yard east of it at 44.8)
HOLD = [[2700, 42.95], [2860, 43.0], [3190, 43.6], [3450, 44.4], [3600, 45.0], [3700, 45.4]]
HOLD_RB = HOLD[:3] + [[3450, 44.5], [3600, 45.6], [3700, 46.1]]    # (the ground under Rail Baltica's tracks lies higher)
hold = lambda p: np.interp(p[0], [h[0] for h in (HOLD_RB if p[1] > 1450 else HOLD)], [h[1] for h in (HOLD_RB if p[1] > 1450 else HOLD)]) if 1395 < p[1] < 1482 and 2700 < p[0] < 3700 else None
PLAT = json.load(open(f'{ROOT}/src/platforms-data.json')); ux, uz = PLAT['u']; ul = math.hypot(ux, uz); ux /= ul; uz /= ul
bj = lambda p: -700 < p[0] < -100 and -520 < p[1] < 0
SH = [r for r in (json.load(open(f'{ROOT}/scripts/rail/streets.json')) if os.path.exists(f'{ROOT}/scripts/rail/streets.json') else []) if abs(r[3]) > .2 or r[-1] == 'keep']    # streets.py: the street as the game has it, where the map's height for it was off
X = []
def near_i(M, p):
    if 'ix' not in M:
        M['ix'] = {}
        for k, q in enumerate(M['P']): M['ix'].setdefault((int(q[0] // 25), int(q[1] // 25)), []).append(k)
    a, b = int(p[0] // 25), int(p[1] // 25); return [k for u in (a - 1, a, a + 1) for v in (b - 1, b, b + 1) for k in M['ix'].get((u, v), ())]
for L in LINES:
    P = L['P']; n = len(P); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; nr = np.stack([-d[:, 1], d[:, 0]], 1); L['nr'] = nr
    h = np.array([max(ground(*(P[i] + nr[i] * o)) for o in (-1.5, 0, 1.5)) for i in range(n)])
    # a heap or a road's bank the line goes through, not over (narrower than 150 m, over 1 m): the game lowers its ground there (src/railway-rules.js cutNodes)
    w = 6; pad = np.pad(h, w, 'edge'); lo = np.array([pad[i:i + 2 * w + 1].min() for i in range(n)]); pad = np.pad(lo, w, 'edge'); op = np.array([pad[i:i + 2 * w + 1].max() for i in range(n)])
    h = np.where(h > op + 1, op + 0.2, h); h0 = h.copy(); L['x'] = np.zeros(n, int)
    cap = np.full(n, 1e9); fade = np.ones(n); fixed = np.full(n, np.nan)
    C = crossings(P); L['C'] = C
    for i in range(n):
        b = deck(P[i])
        if b:
            O, r = b['o'], b['r'][0]; a, c = np.array(r[0]), np.array(r[-1]); l = np.linalg.norm(c - a); e = (c - a) / l; us = [float((np.array(o) - a) @ e) for o in O]; u0, u1 = min(us), max(us)
            if b.get('y'): fixed[i] = b['y'][0] + (b['y'][1] - b['y'][0]) * (float((P[i] - a) @ e) - u0) / (u1 - u0) - 0.1
        v = hold(P[i])
        if v is not None and np.isnan(fixed[i]): fixed[i] = v
        if L['id'][0] == 'b' and np.isnan(fixed[i]):   # (a branch leaves a line at that line's height)
            q = min(((math.dist(P[i], M['P'][k]), M['y'][k]) for M in LINES[:LINES.index(L)] if 'y' in M for k in near_i(M, P[i])), default=(99, 0))
            if q[0] < 9: fixed[i] = q[1]
        if bj(P[i]): fade[i] = 0
        if L['g'] < 1.5 and P[i][0] < 4000 and P[i][1] < 1600: fade[i] = max(0, min(1, (P[i][0] - 3700) / 300))
    for t, y, w, kind, sd, hw in C:
        if kind > 3 and L['g'] < 1.5: continue
        for i in range(max(0, int(t) - 14), min(n, int(t) + 16)):
            e = max(0, abs(i - t) * STEP - w - 2.5); cap[i] = min(cap[i], y + 0.2 - 0.09 + e * (0.03 if L['id'][0] == 'b' else GRADE if L['g'] > 1.5 else 0.022)); fade[i] = min(fade[i], min(1, e / 25)); L['x'][i] |= e < 14
        X.append([rnd(float(np.interp(t, range(n), P[:, 0]))), rnd(float(np.interp(t, range(n), P[:, 1]))), kind, L['id'], rnd(w), sd, hw, y])
    for x, z, k, _, v, *_r in SH:
        if k != L['id']: continue
        i = int(np.hypot(P[:, 0] - x, P[:, 1] - z).argmin())
        for j in range(max(0, i - 1), min(n, i + 2)): fixed[j] = v + .02
    dk = [i for i in range(n) if not np.isnan(fixed[i])]
    y = h + 0.2 + L['lift'] * fade
    L['fixed'] = fixed
    for i in dk: y[i] = fixed[i]
    # fill: never steeper than a train climbs; a run over the ground's dips
    for k in range(3):
        for i in range(1, n):
            if np.isnan(fixed[i]): y[i] = max(y[i], y[i - 1] - GRADE * STEP)
        for i in range(n - 2, -1, -1):
            if np.isnan(fixed[i]): y[i] = max(y[i], y[i + 1] - GRADE * STEP)
        y = np.where(np.isnan(fixed), np.minimum(y, np.maximum(cap, h0 + 0.12)), fixed)
        for i in dk:
            for s in (-1, 1):       # up to a deck no step: the bank meets it
                j = i + s; v = fixed[i]
                while 0 <= j < n and np.isnan(fixed[j]) and y[j] < v - GRADE * 1.6 * STEP * abs(j - i): y[j] = v - GRADE * 1.6 * STEP * abs(j - i); j += s
        z = y.copy(); z[1:-1] = y[1:-1] * 0.5 + (y[:-2] + y[2:]) * 0.25
        y = np.where(np.isnan(fixed) & (cap > 1e8), np.maximum(z, h0 + 0.12), y)
    # the last point before a deck stands at the deck's very end, at its height: the bank goes up to it and not under it
    for i in range(1, n - 1):
        for s_ in (1, -1):
            if deck(P[i]) is None and (b := deck(P[i + s_])) is not None:
                a, c = P[i].copy(), P[i + s_].copy()
                for _ in range(20):
                    m_ = (a + c) / 2
                    if deck(m_): c = m_
                    else: a = m_
                P[i] = a; y[i] = fixed[i + s_] if not np.isnan(fixed[i + s_]) else y[i]
    L['y'] = y; L['h'] = h0; L['deck'] = np.array([1 if deck(p) else 0 for p in P])
    f = y - h0; print(L['id'], 'crossings', len(C), 'bank over ground: median %.2f, 95 %% %.2f, most %.2f at %s' % (np.median(f), np.percentile(f, 95), f.max(), P[int(f.argmax())].round()), 'steepest', [(('%.1f %%' % (np.diff(y)[i] / STEP * 100)), P[i].round().tolist(), round(float(y[i]), 1), round(float(h0[i]), 1)) for i in np.argsort(-np.abs(np.diff(y)))[:4]])

# ---------- one track where two lines run on the same rails; each side: open slope, the next track, or a street's edge ----------
H = {}
for li, L in enumerate(LINES):
    for i, p in enumerate(L['P']): H.setdefault((int(p[0] // CELL), int(p[1] // CELL)), []).append((li, i))
def around(p):
    a, b = int(p[0] // CELL), int(p[1] // CELL)
    for u in (a - 1, a, a + 1):
        for v in (b - 1, b, b + 1): yield from H.get((u, v), ())
def slant(p, nr, b):      # railway.js slant(): metres along the way for each metre to the right, along the deck's end
    t = (nr[1], -nr[0]); best, k = 7, 0; O = b['o']
    for a, c in zip(O, O[1:] + O[:1]):
        ex, ez = c[0] - a[0], c[1] - a[1]; den = t[0] * ez - t[1] * ex
        if abs(den) < 1e-6: continue
        u = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den; w = ((a[0] - p[0]) * t[1] - (a[1] - p[1]) * t[0]) / den
        if not -.02 <= w <= 1.02 or abs(u) >= best: continue
        best = abs(u); k = (ex * t[0] + ez * t[1]) / (-ex * t[1] + ez * t[0])
    return max(-1.7, min(1.7, k))
for li, L in enumerate(LINES):
    P, n = L['P'], len(L['P']); L['dup'] = np.zeros(n, int); L['side'] = np.zeros((n, 2))
    for i in range(n):
        S = [99, 99]
        for lj, j in around(P[i]):
            if lj == li: continue
            q = LINES[lj]; v = q['P'][j] - P[i]; t = np.array([L['nr'][i][1], -L['nr'][i][0]])
            if abs(v @ t) > STEP * 0.6: continue
            o = float(v @ L['nr'][i])
            if abs(o) < 0.9:
                if lj < li: L['dup'][i] = 1; L['y'][i] = q['y'][j]
            elif abs(o) < 11 and abs(q['y'][j] - L['y'][i]) < 1.2: S[0 if o < 0 else 1] = min(S[0 if o < 0 else 1], abs(o) / 2)
        if L['deck'][i]:                                                  # on a bridge: to the next track, or to the parapet
            b = deck(P[i])
            for s in (0, 1):
                e = 0.5
                while e < 9 and inside(P[i] + L['nr'][i] * (e + 0.3) * (-1 if s == 0 else 1), b['o']): e += 0.25
                L['side'][i][s] = -min(S[s], e)
            continue
        for s in (0, 1):
            if S[s] < 99: L['side'][i][s] = -S[s]; continue      # (negative: half way to the next track)
            sg = -1 if s == 0 else 1; e = 99
            u = (int(P[i][0] // CELL), int(P[i][1] // CELL))
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    for q in G.get((u[0] + a, u[1] + b), []):
                        dx, dz = q[2] - q[0], q[3] - q[1]; l2 = dx * dx + dz * dz or 1; t = max(0, min(1, ((P[i][0] - q[0]) * dx + (P[i][1] - q[1]) * dz) / l2)); v = np.array([q[0] + dx * t, q[1] + dz * t]) - P[i]; D = float(np.hypot(*v))
                        if D < 40 and float(v @ L['nr'][i]) * sg > 0.6 * D and q[7] <= 4: e = min(e, D - q[6] - 0.7)
            # and out along the bank itself, step by step: the first street, or footway beside a bridge, that lies lower than the bank there. At a bridge's end the last row lies along the deck's end
            # (railway.js slant), and the street under the bridge comes near it from ahead, not from the side: the bank lay over it and threw a car (26 Dec 2026)
            fo = 1 if i + 1 < n and L['deck'][i + 1] else -1 if i and L['deck'][i - 1] else 0; sl = slant(P[i], L['nr'][i], deck(P[i + fo])) if fo else 0; t = np.array([L['nr'][i][1], -L['nr'][i][0]]); nb_ = fo or any(0 <= i + k < n and L['deck'][i + k] for k in (-2, 2))
            for o in np.arange(2.3, 17, .3):
                if o > e: break
                v = P[i] + L['nr'][i] * o * sg + t * max(-9, min(9, max(-5, min(5, o * sg)) * sl)); u = (int(v[0] // CELL), int(v[1] // CELL)); hit = False
                for q in G.get(u, []):
                    if q[7] > 4 and not nb_ or q[4] is None or q[4] > L['y'][i] - .9: continue
                    dx, dz = q[2] - q[0], q[3] - q[1]; w = max(0, min(1, ((v[0] - q[0]) * dx + (v[1] - q[1]) * dz) / (dx * dx + dz * dz or 1)))
                    if math.hypot(q[0] + dx * w - v[0], q[1] + dz * w - v[1]) < q[6] + .6: hit = True; break
                if hit: e = min(e, o - .3); break
            L['side'][i][s] = max(2.3, e) if e < 30 else 99

# ---------- write ----------
out = bytearray(struct.pack('<4sI', b'RAIL', len(LINES))); meta = []
for L in LINES:
    n = len(L['P']); out += struct.pack('<I', n); out += (np.round(L['P'] * 100)).astype('<i4').tobytes(); out += np.round(L['y'] * 100).astype('<i2').tobytes()
    sd = np.clip(np.round(L['side'] * 8), -127, 127).astype('i1'); out += sd.tobytes(); out += (L['dup'] + 2 * L['deck'] + 4 * L['x']).astype('u1').tobytes()
    while len(out) % 4: out += b'\0'
    meta.append({**({} if L.get('e', 1) else {'e': 0}), 'id': L['id'], 'g': L['g'], 'n': n, 'len': rnd(float(np.linalg.norm(np.diff(L['P'], axis=0), axis=1).sum()))})
open(f'{ROOT}/public/rail.bin', 'wb').write(out)
ST = {}
for k, rt in (('ei', R31i), ('wo', R14o), ('wi', R14i), ('eo', R31o), ('wk', R14o)):
    L = next(l for l in LINES if l['id'] == k); s = [0]; P = L['P']
    for a, b in zip(P, P[1:]): s.append(s[-1] + math.dist(a, b))
    q = []
    for _, (x, z, t) in rt[1]:
        d = np.hypot(P[:, 0] - x, P[:, 1] - z); i = int(d.argmin())
        if d[i] < 30 and (not q or abs(s[i] - q[-1][0]) > 200): q.append([rnd(s[i]), t.get('name', '')])
    if k in ('ei', 'eo'): i = int(np.hypot(P[:, 0] - 3325, P[:, 1] - 1432).argmin()); q.append([rnd(s[i]), 'Ülemiste'])     # (OSM's stop there went with the old platforms)
    ST[k] = sorted(q)
# car crossings, one a place: the horn sounds before them
# the level crossings as places: one street over one or more tracks -> [ x, z, the street's direction, half its width, from and to (m along the street, the outer tracks), height, 1 = barriers ]
BAR = [(AN[e['id']], e['tags'].get('crossing:barrier')) for e in ALL if e['type'] == 'node' and e.get('tags', {}).get('railway') == 'level_crossing']
SITE = []
for x in sorted((x for x in X if x[2] <= 3), key=lambda x: (x[2], x[3])):
    for q in SITE:
        v = (x[0] - q[0], x[1] - q[1]); a = v[0] * q[2] + v[1] * q[3]; b = abs(v[0] * q[3] - v[1] * q[2])
        if b < 9 and q[5] - 26 < a < q[6] + 26: q[5] = min(q[5], a); q[6] = max(q[6], a); q[4] = max(q[4], x[6]); q[8].add(x[3]); break
    else: SITE.append([x[0], x[1], x[5][0], x[5][1], x[6], 0, 0, x[7], {x[3]}])
XS = []
for q in SITE:
    b = [k[1] for k in BAR if math.hypot(k[0][0] - q[0] - q[2] * (q[5] + q[6]) / 2, k[0][1] - q[1] - q[3] * (q[5] + q[6]) / 2) < 28]; run = any(not k.startswith(('b', 'rb')) for k in q[8])
    XS.append([*map(rnd, q[:2]), *[round(v, 3) for v in q[2:4]], *map(rnd, q[4:8]), int(run and 'no' not in b), sorted(q[8])])
print('crossings as places', len(XS), 'with barriers', sum(q[8] for q in XS))
json.dump({'step': STEP, 'sites': XS, 'lines': meta, 'stops': ST, 'x': [x[:2] + [x[4]] for x in X if x[2] <= 3 and x[3] in LEGS]}, open(f'{ROOT}/src/rail-lines.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('rail.bin', len(out), 'bytes; stops', {k: len(v) for k, v in ST.items()}, [n for _, n in ST['ei']], 'car crossings', sum(x[2] <= 3 for x in X))
np.save('/tmp/rail_lines.npy', np.array([(L['id'], L['P'], L['y'], L['h'], L['side'], L['dup']) for L in LINES], dtype=object), allow_pickle=True)
