# register.py: every structure of the map in one list, from OSM itself and not from the map build, held against what the game has.
#   python3 scripts/structures/register.py [Tallinn.osm.pbf]     (pip install osmium pyproj; without a path the bbbike extract is fetched to .cache)
# Why: the map build leaves things out without a word (foot tunnels, noise walls), and a check of the built geometry never sees what is not there.
# Writes scripts/structures/register.json: { type: [ { x, z, len, osm, game, note } ] }, game = 'yes' | 'no' | 'n/a' and a summary on stdout.
# Drive results (phys-drive.py's json files) are merged in with DRIVE=dir: a deck place is 'green' only with 0 stuck, fell, off and air.
# The extract ends at about x -17170; the west beyond it (Keila, Paldiski, Laitse) is not in the list yet.
import osmium, json, collections, math, sys, os, glob, urllib.request
from pyproj import Transformer
PBF = sys.argv[1] if len(sys.argv) > 1 else '.cache/Tallinn.osm.pbf'
if not os.path.exists(PBF): urllib.request.urlretrieve('https://download.bbbike.org/osm/bbbike/Tallinn/Tallinn.osm.pbf', PBF)
T = Transformer.from_crs(4326, 3301, always_xy=True)
def at(lon, lat): e, n = T.transform(lon, lat); return round(e - 542000, 1), round(6589000 - n, 1)
CAR = set('motorway trunk primary secondary tertiary unclassified residential living_street service road busway motorway_link trunk_link primary_link secondary_link tertiary_link'.split())
FOOT = set('footway path cycleway pedestrian steps track bridleway'.split()); RAIL = {'rail', 'tram', 'light_rail', 'narrow_gauge'}
def kind(t):
    h, r = t.get('highway'), t.get('railway'); b = t.get('bridge') not in (None, 'no'); u = t.get('tunnel') not in (None, 'no'); inside = t.get('tunnel') == 'building_passage' or t.get('indoor') == 'yes'
    if h in CAR and b: return 'car_bridge'
    if h in CAR and u: return None if inside else 'car_tunnel'
    if h in FOOT and b: return 'foot_bridge'
    if h in FOOT and u: return None if inside else 'foot_tunnel'
    if r in RAIL and b: return 'rail_bridge'
    if t.get('barrier') == 'retaining_wall': return 'retaining_wall'
    if t.get('barrier') in ('noise_barrier', 'sound_barrier') or t.get('wall') == 'noise_barrier': return 'noise_wall'
    if t.get('man_made') == 'embankment' or t.get('barrier') == 'berm': return 'embankment'
raw = collections.defaultdict(list)
for o in osmium.FileProcessor(PBF).with_locations():
    if o.is_node():
        if o.tags.get('railway') == 'level_crossing': raw['level_crossing'].append((o.id, [at(o.lon, o.lat)], None))
    elif o.is_way():
        k = kind(dict(o.tags))
        if k:
            P = [at(n.lon, n.lat) for n in o.nodes if n.location.valid()]
            if P: raw[k].append((o.id, P, o.tags.get('name')))
# --- the game's own pieces, from the packs as they are served
WT = [q for t in json.load(open('src/way-tunnels.json')) for q in (list(zip(t['at'][::2], t['at'][1::2])) if t.get('at') else [])]; WID = {t['id'] for t in json.load(open('src/way-tunnels.json')) if t.get('id') is not None}
W, D, WALL = [], set(), []
for f in glob.glob('public/city/pk_o_*.txt'):
    for l in open(f, encoding='utf8'):
        if '\t' not in l: continue
        d = json.loads(l.split('\t', 1)[1])
        for w in d.get('w') or []:
            if w[0] <= 3 and not (len(w) > 10 and w[10]): W.append((w[0], 2 if len(w) > 12 and w[12] in WID else w[4], w[7]))
        for q in d.get('d') or []: D.add(tuple(q[4]))
        r = d.get('rw') or []
        for k in range(0, len(r), 8): WALL.append((r[k], r[k + 1], r[k + 3], r[k + 4]))
CELL = 40
def grid(S):
    G = collections.defaultdict(list)
    for s in S:
        for i in range(int(min(s[0], s[2]) // CELL), int(max(s[0], s[2]) // CELL) + 1):
            for j in range(int(min(s[1], s[3]) // CELL), int(max(s[1], s[3]) // CELL) + 1): G[i, j].append(s)
    return G
segs = lambda f, st=2: [(f[k], f[k + 1], f[k + st], f[k + st + 1]) for k in range(0, len(f) - st - 1, st)]
def dist(p, s):
    dx, dz = s[2] - s[0], s[3] - s[1]; t = max(0, min(1, ((p[0] - s[0]) * dx + (p[1] - s[1]) * dz) / (dx * dx + dz * dz or 1))); return math.hypot(p[0] - s[0] - t * dx, p[1] - s[1] - t * dz)
def near(G, p, r):
    i, j = int(p[0] // CELL), int(p[1] // CELL); return any(dist(p, s) < r for a in (-1, 0, 1) for b in (-1, 0, 1) for s in G.get((i + a, j + b), ()))
gDeck = grid([s for w in W if w[1] == 1 for s in segs(w[2])]); gTun = grid([s for w in W if w[1] == 2 for s in segs(w[2])]); gRoad = grid([s for w in W if w[1] != 2 for s in segs(w[2])])
gFoot = grid([s for q in D for s in segs(q, 3)])
S = json.load(open('src/structures-data.json'))['b'] + json.load(open('src/structures-hand.json'))['b']
hand = json.load(open('src/hand-tunnels.json')); gHand = grid([s for h in hand for s in segs(h['p'], 3)])
def cross(P):
    n = 0
    for (a, b), (c, d) in zip(P, P[1:]):
        for i in range(int(min(a, c) // CELL), int(max(a, c) // CELL) + 1):
            for j in range(int(min(b, d) // CELL), int(max(b, d) // CELL) + 1):
                for e, f, g, h in gRoad.get((i, j), ()):
                    q = (c - a) * (h - f) - (d - b) * (g - e)
                    if abs(q) < 1e-9: continue
                    t = ((e - a) * (h - f) - (f - b) * (g - e)) / q; u = ((e - a) * (d - b) - (f - b) * (c - a)) / q
                    n += 0 <= t <= 1 and 0 <= u <= 1
    return n
def groups(L, r):
    p = list(range(len(L)))
    def fd(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for i in range(len(L)):
        for j in range(i):
            if math.dist(L[i][1][0], L[j][1][0]) < 900 and min(math.dist(a, b) for a in L[i][1] for b in L[j][1]) < r: p[fd(i)] = fd(j)
    G = collections.defaultdict(list)
    for i, o in enumerate(L): G[fd(i)].append(o)
    return list(G.values())
ln = lambda P: sum(math.dist(a, b) for a, b in zip(P, P[1:]))
def rows(k, r, test):
    out = []
    for g in groups(raw[k], r):
        P = [q for o in g for q in o[1]]; game, note = test(g); L = max(g, key=lambda o: ln(o[1]))[1]; m = L[len(L) // 2] if len(L) > 2 else ((L[0][0] + L[-1][0]) / 2, (L[0][1] + L[-1][1]) / 2)
        if not any(near(gRoad, q, 60) for q in P): game, note = 'n/a', 'outside the game\'s streets'
        out.append({'x': round(m[0]), 'z': round(m[1]), 'len': round(sum(ln(o[1]) for o in g)), 'osm': [o[0] for o in g], 'game': game, **({'note': note} if note else {}), **({'name': n} if (n := next((o[2] for o in g if o[2]), None)) else {})})
    return sorted(out, key=lambda o: (o['game'], o['x']))
mid = lambda o: ((o[1][0][0] + o[1][-1][0]) / 2, (o[1][0][1] + o[1][-1][1]) / 2)
def on(G, r):
    def t(g): miss = [o for o in g if not any(near(G, q, r) for q in [mid(o), *o[1]])]; return ('yes', None) if not miss else ('no', f'{len(miss)} of {len(g)} ways')
    return t
def foot(g):
    c = sum(cross(o[1]) for o in g)
    if any(near(gHand, mid(o), 25) for o in g): return 'yes', 'hand-tunnels.json'
    return ('no', f'under {c} street lines') if c else ('n/a', 'under no street of the game (rail, yard, house)')
R = {
 'car_bridge': rows('car_bridge', 40, on(gDeck, 8)), 'car_tunnel': rows('car_tunnel', 40, lambda g: ('yes', None) if any(near(gTun, mid(o), 12) or any(math.dist(mid(o), q) < 40 for q in WT) or near(gHand, mid(o), 25) for o in g) else ('no', 'under a street') if any(cross(o[1]) for o in g) else ('n/a', 'garage or yard')),
 'rail_bridge': rows('rail_bridge', 40, lambda g: ('yes', None) if any(math.dist(mid(o), (sum(b['o'][k][0] for k in range(len(b['o']))) / len(b['o']), sum(b['o'][k][1] for k in range(len(b['o']))) / len(b['o']))) < 60 for o in g for b in S) else ('no', None)),
 'foot_bridge': rows('foot_bridge', 15, on(gFoot, 8)), 'foot_tunnel': rows('foot_tunnel', 15, foot),
 'level_crossing': rows('level_crossing', 20, lambda g: ('no', 'a structure is built here') if any(near(gDeck, o[1][0], 6) for o in g) else ('yes', 'street only: no signs, gates or panels')),
 'noise_wall': rows('noise_wall', 10, lambda g: ('no', 'the map build does not read barrier=noise_barrier')),
 'retaining_wall': rows('retaining_wall', 5, lambda g: ('n/a', 'the game takes walls from the lidar: compare by height, not by line')), 'embankment': rows('embankment', 20, lambda g: ('n/a', 'terrain')),
}
json.dump(R, open('scripts/structures/register.json', 'w'), separators=(',', ':'))
for k, v in R.items():
    c = collections.Counter(o['game'] for o in v); print(f"{k:15} places {len(v):4}  in the game {c['yes']:4}  missing {c['no']:4}  n/a {c['n/a']:4}  {sum(o['len'] for o in v) / 1000:6.1f} km")
