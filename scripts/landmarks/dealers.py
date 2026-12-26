# Car dealers of Tallinn, Peetri and Laagri (Martin, 26 Dec 2026: "automargi esindused ... välja ehitada, panna suurelt autode logod peale") -> landmarks `d-<id>`. Notes: .claude/rules/places/dealers.md
# Measured (dealers-measure.py -> dealers.json): outlines from ETAK, every roof's height off the 1 m surface model. Which side is the front: the 10 cm photo (where the customers' cars and the road are).
# Which brand is sold where: src/dealers-data.json (`brands`, `src`), looked up on 26 Dec 2026. A guess: how the glass is divided, the colours of the cladding, the pylon by the door, gates at the back.
# Brand names are plain letters in the brand's colour, no drawn logos (mall-law.md, article 6).
import json, math
import numpy as np, shapely
from shapely.geometry import Polygon, Point, LineString
from matplotlib.textpath import TextPath
from matplotlib.font_manager import FontProperties
from build import *
from town2 import UP, label
import importlib.util as _I; _s = _I.spec_from_file_location('dm', ROOT + 'scripts/landmarks/dealers-measure.py'); _m = _I.module_from_spec(_s); _s.loader.exec_module(_m); gh = _m.gh
M = json.load(open(ROOT + 'scripts/landmarks/dealers.json')); WHI, BLK, STL, GLA = 0xeef0f0, 0x17191b, 0x9aa2a6, 0x26343c
# brand -> letters, board
B = {'TOYOTA': (0xe0101c, WHI), 'LEXUS': (WHI, BLK), 'KIA': (WHI, 0x1a2024), 'BMW': (0x1c69d4, WHI), 'MINI': (WHI, BLK), 'BYD': (WHI, 0x3a4046), 'LAND ROVER': (WHI, 0x0c4a37), 'FORD': (WHI, 0x123a8c), 'MAZDA': (WHI, 0x25282b), 'AUDI': (0xd2122e, 0xd9dcdd), 'RENAULT': (BLK, 0xf2c200),
  'DACIA': (WHI, 0x4e5b46), 'ŠKODA': (WHI, 0x0e6b43), 'HYUNDAI': (WHI, 0x0c3a78), 'CUPRA': (0xc08457, 0x23282b), 'SUZUKI': (0x1c3f94, WHI), 'HONDA': (0xd8142a, WHI), 'OPEL': (BLK, 0xf5e11c), 'CITROËN': (WHI, 0xb3202a), 'NISSAN': (WHI, 0xb0162f), 'SUBARU': (WHI, 0x14418b), 'GWM': (WHI, 0x2b2f33),
  'VOLKSWAGEN': (WHI, 0x0a2a55), 'VOLVO': (WHI, 0x1b2f4b), 'OMODA': (WHI, 0x2a2e33), 'JAECOO': (WHI, 0x39423d), 'MERCEDES-BENZ': (WHI, 0x101214), 'BENTLEY': (WHI, 0x1d3a2e), 'LAMBORGHINI': (0xd9b44a, BLK), 'PORSCHE': (0xc9242b, 0xd6d8d8), 'PEUGEOT': (WHI, 0x14161a), 'MAXUS': (WHI, 0x1f4f78), 'ALFA ROMEO': (WHI, 0x7d1420)}
# id: walls, ( heading the front looks to, how much of it is glass (m, 0 all), the names on it: '' the dealer's brands ) ...
S = dict(elke1=(0xdfe1e1, (205, 0, ''), (115, 0, 'TOYOTA')), elke2=(0xdfe1e1, (155, 0, ''), (68, 40, 'TOYOTA')), amserv=(0xe4e6e6, (148, 74, ''), (238, 0, 'TOYOTA')), lexus=(0x3a3d40, (195, 0, ''), (295, 0, 'LEXUS')), kia=(0x9a2f2c, (270, 0, ''), (0, 0, 'KIA')), inch1=(0xd4d7d8, (150, 0, ''), (15, 0, 'BMW')),
  inch2=(0xc9cdcf, (236, 0, ''), (326, 0, 'BMW')), inch3=(0x4a4f54, (306, 0, ''), (216, 40, 'FORD')), audi=(0xc3c7c9, (155, 0, ''), (245, 30, 'AUDI')), abc=(0xd9dada, (350, 0, ''), (258, 0, 'RENAULT')), rohe=(0xd3d8d6, (196, 0, ''), (15, 0, 'ŠKODA')), topauto=(0xcfd2d3, (295, 0, ''), (203, 0, 'HYUNDAI')),
  rocca=(0xd0d3d4, (158, 0, ''), (68, 0, 'HONDA')), eurost=(0xb9bdbf, (225, 0, ''), (135, 0, 'NISSAN')), spirit=(0xc6cacb, (150, 0, ''), (240, 0, 'SUBARU')), moller1=(0xe2e4e5, (118, 0, ''), (205, 45, 'VOLKSWAGEN')), moller2=(0xe2e4e5, (250, 0, ''), (337, 60, 'VOLKSWAGEN')), info=(0xb4b8ba, (112, 0, '*')),
  merc=(0x2a2d30, (146, 0, ''), (52, 0, 'MERCEDES-BENZ')), premium=(0x4b4e52, (12, 0, ''), (283, 0, 'BENTLEY')), porsche=(0xb9bcbe, (70, 0, ''), (110, 0, 'PORSCHE')), city=(0xd9dada, (306, 0, ''), (216, 30, 'RENAULT')), sko=(0xd3d8d6, (306, 0, ''), (216, 30, 'ŠKODA')), bassa=(0xcdd0d1, (195, 0, ''), (285, 0, 'HYUNDAI')), united=(0xc9cccd, (240, 0, ''), (58, 0, 'MAXUS')))
def width(t, h): X = np.concatenate([q[:, 0] for q in TextPath((0, 0), t, size=h * 1.37, prop=FontProperties(family='DejaVu Sans', weight='bold')).to_polygons(closed_only=True)]); return X.max() - X.min()
rng = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]

def dealer(k):
    D = M[k]; brands = DATA[k]['brands']; wall, *F = S[k]; P = Polygon(D['p']); g = D['g']; L = LM('d-' + k, P.buffer(-.02), None); L.named = 1; o, q = L.body, L.det; MS = [(Polygon(m['p']), m['y']) for m in D['m']]
    main = 0x3c4144 if sum(((wall >> s) & 255) for s in (16, 8, 0)) > 330 else 0x8d9294
    def frame(a, b):  # an outer wall a -> b seen from outside: put( r, h, e ), r from its left end
        a, b = np.array(a, float), np.array(b, float); l = math.dist(a, b); d = (b - a) / l; n = np.array([-d[1], d[0]])  # seen from outside with +r to the right
        if P.contains(Point((a + b) / 2 + n * .3)): a, b = b, a; d = -d; n = -n
        return (lambda r, h, e=0: np.array([a[0] + d[0] * r + n[0] * e, h, a[1] + d[1] * r + n[1] * e])), np.array([n[0], 0, n[1]]), l
    def rect(G, r0, r1, h0, h1, e, c, kind='flat', to=None): (to or q).poly([G[0](r0, h0, e), G[0](r1, h0, e), G[0](r1, h1, e), G[0](r0, h1, e)], G[1], c, kind)
    def box(G, r0, r1, h0, h1, e0, e1, c, kind='metal', to=None):
        t = to or q; f = G[0]; u = f(1, 0) - f(0, 0); rect(G, r0, r1, h0, h1, e1, c, kind, t)
        t.poly([f(r0, h0, e0), f(r0, h0, e1), f(r0, h1, e1), f(r0, h1, e0)], -u, c, kind); t.poly([f(r1, h0, e0), f(r1, h0, e1), f(r1, h1, e1), f(r1, h1, e0)], u, c, kind)
        t.poly([f(r0, h1, e0), f(r1, h1, e0), f(r1, h1, e1), f(r0, h1, e1)], UP, c, kind); t.poly([f(r0, h0, e0), f(r1, h0, e0), f(r1, h0, e1), f(r0, h0, e1)], -UP, c, kind)
    def name(G, r, h, t, H, c, e, w):
        W = width(t, H); s = min(1, w / W); label(q, lambda x, v: G[0](r + x * s, h + v, e), G[1], t, H, c)
    # ---- the masses: outer walls down to the ground, a wall over a lower neighbour from its roof up
    outer = []
    for i, (m, y) in enumerate(MS):
        for t in shapely.constrained_delaunay_triangles(m).geoms: o.tri(*[(x, y, z) for x, z in list(t.exterior.coords)[:3]], UP, 0x7b7e80 if i % 2 else 0xa9acad, 'concrete')
        E = list(m.exterior.coords)
        for a, b in zip(E, E[1:]):
            l = math.dist(a, b); a, b = np.array(a), np.array(b)
            if l < .05: continue
            C = sorted({0., 1.} | {float(s) for mm, _ in MS if mm is not m for v in mm.exterior.coords for s in [np.dot(np.array(v) - a, b - a) / l ** 2] if .001 < s < .999 and np.linalg.norm(a + (b - a) * s - v) < .15}); n = np.array([b[1] - a[1], a[0] - b[0]]) / l
            if m.contains(Point((a + b) / 2 + n * .05)): n = -n
            for s, e in zip(C, C[1:]):
                p0, p1 = a + (b - a) * s, a + (b - a) * e; c = Point((p0 + p1) / 2 + n * .25); near = next((yy for mm, yy in MS if mm is not m and mm.buffer(.05).contains(c)), None); y0 = D['foot'] - .8 if near is None else near
                if y0 >= y - .05: continue
                o.poly([(p0[0], y0, p0[1]), (p1[0], y0, p1[1]), (p1[0], y, p1[1]), (p0[0], y, p0[1])], np.array([n[0], 0, n[1]]), wall, 'metal')
                if near is None and math.dist(p0, p1) > .4: outer.append((frame(p0, p1), y))
    # ---- the fronts
    used = set(); spots = []
    for fi, (az, glass, txt) in enumerate(F):
        v = np.array([math.sin(math.radians(az)), 0, -math.cos(math.radians(az))]); W = [(i, G, y) for i, (G, y) in enumerate(outer) if i not in used and G[1] @ v > .8 and G[2] > 5.5 and y - g > 4]
        if not W: print(k, 'no front to', az); continue
        W.sort(key=lambda w: -w[1][2] * min(1.4, (w[2] - g) / 8)); names = (brands if txt in ('', '*') else [txt]); lead = W[0]
        for j, (i, G, y) in enumerate(W):
            used.add(i); l = G[2]; H = y - g; gl = min(l - .8, glass or 999) if j == 0 else (l - .8 if not glass else 0)
            if gl < 4: continue
            top = g + min(H * .6, 5.6); r0, r1 = .4, .4 + gl; board = main
            rect(G, r0, r1, g + .25, top, .06, GLA, 'glass', o); box(G, r0, r1, g - .4, g + .25, 0, .1, 0x5c6164, 'concrete')
            [rect(G, x - .05, x + .05, g + .25, top, .11, STL, 'metal') for x in rng(r0, r1, max(1, round(gl / 2.4)) + 1)]; rect(G, r0, r1, g + 2.75, g + 2.85, .1, STL, 'metal')
            box(G, r0 - .3, r1 + .3, top, y + .35, 0, .3, board, 'metal', o); rect(G, r0 - .3, r1 + .3, top, top + .12, .32, WHI, 'metal')  # the board over the glass, a lit line under it
            if j == 0 or (txt == '*' and gl > 24):  # the names: each on a field of its brand's colours, as large as the board takes
                nn = names if txt != '*' else (['VOLVO'] if j == 0 else ['OMODA', 'JAECOO'] if j == 1 else []); n = len(nn); bh = y + .35 - top
                for u, t in enumerate(nn):
                    c, bg = B[t]; w = min((gl + .6) / n, bh * 7.5); m = r0 - .3 + (gl + .6) * (u + .5) / n; rect(G, m - w / 2 + .12, m + w / 2 - .12, top + .12, y + .35, .33, bg, 'metal', o); hh = min(bh * .58, 3, (w - 1.2) / max(1e-6, width(t, 1)) * 1.35); name(G, m, top + .12 + (bh - .12 - hh) / 2, t, hh, c, .42, w - 1.1)
                d0 = r0 + gl / 2; box(G, d0 - 2.3, d0 - 1.9, g, g + 3.6, 0, 1.5, WHI, 'metal', o); box(G, d0 + 1.9, d0 + 2.3, g, g + 3.6, 0, 1.5, WHI, 'metal', o); box(G, d0 - 2.3, d0 + 2.3, g + 3.2, g + 3.6, 0, 1.5, WHI, 'metal', o); rect(G, d0 - .04, d0 + .04, g + .1, g + 3.2, .12, WHI, 'metal')
                if j == 0: spots.append((G, d0))
                if (j == 0 or k == 'lexus') and k in STRIP: L.extra = (*L.extra, Polygon([(p[0], p[2]) for p in (G[0](-1, 0, .1), G[0](l + 1, 0, .1), G[0](l + 1, 0, STRIP[k]), G[0](-1, 0, STRIP[k]))]))
                if j == 0 and k in YARD:  # a house newer than the map stands in the grass: its asphalt before the front, laid on the game's ground, with parking lines
                    nx, nz = max(2, round((l + 8) / 5)), 6; f = lambda a, b, up: (lambda p: np.array([p[0], gh(p[0], p[2]) + up, p[2]]))(G[0](-4 + (l + 8) * a / nx, 0, .1 + 24 * b / nz))
                    for a in range(nx):
                        for b in range(nz): o.poly([f(a, b, .07), f(a + 1, b, .07), f(a + 1, b + 1, .07), f(a, b + 1, .07)], UP, 0x46484a, 'concrete')
                    for x in rng(0, l, int(l / 2.6) + 1): A = [(x - .06, 15), (x + .06, 15), (x + .06, 20), (x - .06, 20)]; q.poly([(lambda p: np.array([p[0], gh(p[0], p[2]) + .1, p[2]]))(G[0](r, 0, e)) for r, e in A], UP, WHI, 'flat')
                if j == 0 and fi == 0:  # the pylon at the end of the front
                    x = r1 - .9; h = 4.4; c, bg = B[nn[0]]; box(G, x - 1.1, x + 1.1, g - .4, g + h, 3.2, 3.6, main, 'metal', o); th = min(1.4, (h - .8) / len(nn))
                    for u, t in enumerate(nn): c, bg = B[t]; y1 = g + h - .15 - u * th; rect(G, x - 1.05, x + 1.05, y1 - th + .08, y1, 3.62, bg, 'metal'); name(G, x, y1 - th / 2 - .16, t, .36, c, 3.66, 1.85)
    # ---- the other walls: a run of windows high up, gates of the workshop on the longest
    R = sorted([(G, y) for i, (G, y) in enumerate(outer) if i not in used and G[2] > 9], key=lambda w: -w[0][2])
    for i, (G, y) in enumerate(R[:5]):
        l = G[2]; H = y - g
        if H < 3.6: continue
        if i < 2: [(rect(G, x - 1.7, x + 1.7, g, g + 3.2, .07, 0xb8bdbf, 'metal'), rect(G, x - 1.5, x + 1.5, g + 1.5, g + 2.1, .1, GLA, 'glass')) for x in rng(4, l - 4, max(1, min(6, int((l - 4) / 6))) + 1)[:-1]]
        else: rect(G, 1.5, l - 1.5, g + H * .62, g + H * .62 + 1.1, .06, GLA, 'glass')
    # ---- on the roof: two plant boxes
    m, y = max(MS, key=lambda s: s[0].area); c = m.representative_point()
    for dx, dz, w in ((0, 0, 2.2), (6, 3, 1.4)):
        Q = Polygon([(c.x + dx - w, c.y + dz - w * .7), (c.x + dx + w, c.y + dz - w * .7), (c.x + dx + w, c.y + dz + w * .7), (c.x + dx - w, c.y + dz + w * .7)])
        if m.contains(Q): L.prism(list(Q.exterior.coords)[:-1], y, y + 1.5, 0xb3b8ba, 'metal', o=q)
    G, r = spots[0]; p = G[0](r, 0, 11); L.spot = [round(float(p[0]), 1), round(float(p[2]), 1)]; SPOT[k] = L.spot
    return L
STRIP = dict(lexus=7, kia=7, topauto=7, info=9); YARD = {'amserv', 'inch3'}
SPOT = {}; DATA = json.load(open(ROOT + 'src/dealers-data.json'))['places']
ALL = {'d-' + k: (lambda k=k: dealer(k)) for k in S}
if __name__ == '__main__':
    p = ROOT + 'src/dealers-data.json'; d = json.load(open(p)); [dealer(k) for k in S]
    for k in S: d['places'][k]['at'] = SPOT[k]
    open(p, 'w').write(json.dumps(d, ensure_ascii=False, indent='\t') + '\n')
