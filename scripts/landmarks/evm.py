# Eesti Vabaõhumuuseum (Martin, 26 Dec 2026): the main gate in detail, the farms simply. See .claude/rules/places/evm.md
# The gate: plan off the 10 cm orthophoto (2023), heights and looks off street photographs of September 2026 (looked at, not copied).
# The farms: the map's own blocks (LOD2) with log walls and thatched or shingled roofs, a door and small windows where a wall faces the yard; sails on the mills.
import json, math, os, re
import numpy as np
import shapely
from shapely.geometry import Polygon, Point, MultiPoint
from shapely.ops import unary_union
from build import LM
from lib import ROOT
from town2 import label, UP
from town3 import Frame
OSM = ROOT + 'scripts/evm/houses.json'
E = Frame(.8304, .5572, -5786.5, 646.4); G = 12.52  # s along the ticket office's front from its west corner, t towards the car park; the ground

def gate():
    P = Polygon([(E(s, t)[0], E(s, t)[2]) for s, t in ((-.9, .9), (27, .9), (27, -12.8), (-.9, -12.8))]); L = LM('evmvarav', P, None); o, q = L.body, L.det
    WOOD, DARK, BEAM, CREAM, TRIM, GL, LIME, CAP, IRON, ROOF = 0x9c6a50, 0x3d2d25, 0x4a352b, 0xe3dcbc, 0xd8d0b4, 0x27313a, 0xcdc3ad, 0xdedbd2, 0x23262a, 0x7d766a
    y = lambda h: G + h
    # ---- the hipped shingle roof over everything, its boarded underside, the rafters that show under the eaves
    ev, rd, sx, tx = 2.72, 5.7, 26.0, -11.9; e = [(0, 0), (sx, 0), (sx, tx), (0, tx)]; r0, r1 = (6.4, tx / 2), (sx - 6.4, tx / 2); V = lambda p, h: E(p[0], p[1], y(h))
    for f in ([e[0], e[1], r1, r0], [e[1], e[2], r1], [e[2], e[3], r0, r1], [e[3], e[0], r0]):
        Q = [V(p, rd if p in (r0, r1) else ev) for p in f]; n = np.cross(Q[1] - Q[0], Q[-1] - Q[0]); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n; o.poly(Q, n, ROOF, 'shingle')
    o.poly([V(p, ev - .16) for p in e], -UP, 0x8d7863, 'flat')
    for a, b, m in ((e[0], e[1], E.n), (e[1], e[2], E.u), (e[2], e[3], -E.n), (e[3], e[0], -E.u)): o.poly([V(a, ev - .16), V(b, ev - .16), V(b, ev + .02), V(a, ev + .02)], m, 0x77716a, 'metal')  # the gutter
    for a, b in ((e[0], r0), (e[3], r0), (e[1], r1), (e[2], r1), (r0, r1)): L.bar(V(a, ev + .06 if a != r0 else rd + .03), V(b, rd + .03), .2, 0x8b8579, 'flat')
    for s in np.arange(1.0, sx, 1.95): E.box(q, s - .09, s + .09, -1.75, -.12, y(ev - .42), y(ev - .16), BEAM, skip='t')
    # ---- the walls: t0 = the front; an open porch at the west end (s 0 .. 3.2)
    w0, w1, t0, t1 = 3.2, 23.4, -1.7, -10.6; h1 = y(ev - .16)
    E.box(o, w0, w1, t1, t0, y(-.4), h1, CREAM, 'boards', skip='tb')
    for t in (-3.6, -6.2, -8.9): E.box(o, .7, .95, t - .12, t + .12, y(-.2), h1, BEAM, skip='tb')  # posts of the porch
    f = lambda s0, s1, h0, h1_, c, k='flat', d=.04, t=t0: E.box(q, s0, s1, t, t + d, y(h0), y(h1_), c, k, skip='nb')
    # the bay window of the shop: brown frame, two panes with lace patterns, a white plinth
    f(w0, 5.05, .55, 2.5, WOOD, d=.16); E.box(o, w0 - .02, 5.1, t0, t0 + .22, y(-.1), y(.55), 0xe9e4d4, 'plaster', skip='nb')
    for a in (3.38, 4.28): f(a, a + .66, .72, 2.36, GL, 'glass', .2)
    for a in (3.38, 4.28):
        for i in range(3): c = E(a + .12 + .21 * i, t0 + .215, y(.92 + (i % 2) * .16)); L.det.poly([c + E.u * .1 * math.cos(k * math.pi / 4) + UP * .1 * math.sin(k * math.pi / 4) for k in range(8)], E.n, 0xdfe6e6, 'flat')
    f(w0 - .0, w0 + .02, .55, 2.5, WOOD, d=.2)
    # the west side of the shop looks into the porch: glass too
    E.box(q, w0 - .05, w0, t0 - 3.4, t0 - .3, y(.7), y(2.4), GL, 'glass', skip='e')
    # the door: dark frame, two leaves folded open, a mat, a step
    f(5.2, 6.75, 0, 2.5, DARK, d=.1); f(5.55, 6.3, .02, 2.2, 0x15181a, 'glass', .13)
    for s in (5.5, 6.38): E.box(q, s - .03, s + .03, t0 + .1, t0 + .72, y(.05), y(2.25), 0x5e6a70, 'glass')
    E.box(q, 5.0, 7.1, t0, t0 + 1.0, y(-.1), y(.07), 0xb8b0a0, 'slab', skip='nb'); E.box(q, 5.4, 6.5, t0 + .1, t0 + .9, y(.07), y(.085), 0x2c2c2c, skip='nb')
    # the band of high windows, the posters under it in cream frames
    f(7.2, 18.9, 1.78, 2.5, BEAM, d=.06)
    for i in range(9): s = 7.35 + i * 1.02 + (.12 if i > 2 else 0); f(s, s + .86, 1.9, 2.4, GL, 'glass', .09)
    for i, c in enumerate((0xc9493a, 0x23262b, 0x1f7a5c, 0xd0527e, 0x3c3a3f, 0x2a2540)):
        s = 7.75 + i * 1.03; w = .62; f(s - .07, s + w + .07, .82, 1.72, TRIM, d=.09); f(s, s + w, .9, 1.65, c, d=.11); f(s + .06, s + w - .06, 1.32, 1.58, (0xe8d9c4, 0x8f8b86, 0x9ec7b4, 0xe9b04c, 0xb9b5b0, 0xc4506a)[i], d=.115)
        for k in range(3): f(s + .08, s + w - .1 - .1 * k, 1.2 - .08 * k, 1.23 - .08 * k, 0xf4f1e8, d=.115)
    for s in (8.1, 9.8): f(s, s + .22, .2, .36, 0xb9b295, d=.05)  # vents
    # the big shop windows with folk costumes hung up in them, the red post box, the ticket machine
    f(13.95, 18.9, .5, 1.95, DARK, d=.08)
    for i in range(6): s = 14.05 + i * .8; f(s, s + .7, .6, 1.86, GL, 'glass', .11); f(s + .18, s + .52, .8, 1.62, (0xc8d4d2, 0x9fb7c4, 0x8fae7a, 0xc65a4a, 0xb0302e, 0xd9b34a)[i], d=.115)
    f(17.2, 17.65, .95, 1.45, 0xe0452a, d=.3); f(17.36, 17.48, 0, .95, 0x9a9a95, d=.2); f(19.15, 19.75, .1, 1.95, 0x2b2f33, d=.35); f(19.25, 19.65, 1.2, 1.6, 0x9fc6d0, d=.36); f(20.1, 22.8, .7, 1.7, 0x6f7f86, 'glass', .1); f(18.0, 18.75, 0, .8, 0x86857f, 'concrete', .65)
    # the back, towards the museum: a row of windows and a door
    for s in (6, 9, 12, 17, 20): E.box(q, s, s + 1.5, t1 - .05, t1, y(1.0), y(2.2), GL, 'glass', skip='s')
    E.box(q, 14.2, 15.3, t1 - .06, t1, y(0), y(2.1), WOOD, skip='s')
    # ---- EESTI VABAÕHUMUUSEUM: copper-red letters with a pale side on a light frame over the front eaves
    s0, s1, hb, hh = 3.7, 13.5, 3.12, .74
    word(q, 'EESTI VABAÕHUMUUSEUM', s0, s1, -.72, y(hb), hh)
    for h in (.12, .6): L.bar(E(s0, -.86, y(hb + h)), E(s1, -.86, y(hb + h)), .05, IRON)
    for s in np.linspace(s0 + .3, s1 - .3, 9): L.bar(E(s, -.86, y(ev + .1)), E(s, -.86, y(hb + .62)), .045, IRON)
    # ---- a bench, bicycle stands, bins
    for s in (9.6,):
        E.box(o, s, s + 1.75, -1.35, -.95, y(.4), y(.46), 0xe9e4d6); E.box(q, s, s + 1.75, -1.42, -1.36, y(.5), y(.92), 0xe9e4d6)
        for a in (.05, 1.62): E.box(q, s + a, s + a + .08, -1.38, -.97, y(0), y(.62), 0xe9e4d6)
    for i in range(4):
        s = 12.4 + i * .42; E.box(q, s - .025, s + .025, -1.35, -1.3, y(0), y(.8), 0xb9bec2, 'metal'); E.box(q, s - .025, s + .025, -.75, -.7, y(0), y(.8), 0xb9bec2, 'metal'); E.box(q, s - .025, s + .025, -1.35, -.7, y(.76), y(.81), 0xb9bec2, 'metal')
    E.box(q, 12.2, 13.9, -1.4, -.65, y(-.05), y(.1), 0x9a968c, 'concrete'); E.box(o, -.2, .35, .35, .9, y(-.1), y(.62), 0x9b9587, 'concrete')
    # ---- the gate: three limestone walls square to the front, two openings of 5 m between them (the leaves stand open, so one can drive in)
    for a, b in ((-12.4, -11.45), (-6.45, -5.45), (.45, 1.35)):
        E.box(o, a, b, -5.0, 0, y(-.4), y(1.82), LIME, 'stone', skip='tb'); E.box(o, a - .04, b + .04, -5.04, .04, y(1.82), y(1.93), CAP, 'concrete')
    def leaf(s, t, g, w=2.42):  # hung on the wall's side at s, open inwards: along t
        a, b = t, t - w; X = lambda d, h: E(s + g * .1, a - (a - b) * d, y(h))
        for h in (.14, 1.42): L.bar(X(0, h), X(1, h), .05, IRON, o=o)
        for d in (0, 1): L.bar(X(d, .08), X(d, 1.5), .06, IRON, o=o)
        for i in range(1, 16): d = i / 16; L.bar(X(d, .14), X(d, 1.42 if i % 2 else 1.55), .022, IRON)
        for i in range(4): L.bar(X(i / 4, .5), X((i + 1) / 4, 1.05), .02, IRON); L.bar(X(i / 4, 1.05), X((i + 1) / 4, .5), .02, IRON)
    for s, g in ((-11.45, 1), (-6.45, -1), (-5.45, 1), (.45, -1)): leaf(s, -2.2, g)
    for a, b in ((1.35, w0),):  # the lattice between the last wall and the shop
        n = 5
        for i in range(n): p, r = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; L.bar(E(p, -3, y(.1)), E(r, -3, y(1.8)), .03, IRON); L.bar(E(p, -3, y(1.8)), E(r, -3, y(.1)), .03, IRON)
        for h in (.1, 1.8): L.bar(E(a, -3, y(h)), E(b, -3, y(h)), .05, IRON, o=o)
    # the lamp mast on the middle wall with two floodlights and a camera
    L.bar(E(-5.95, -.9, y(1.9)), E(-5.95, -.9, y(5.3)), .11, 0xd9dcdc, 'metal'); E.box(q, -6.3, -6.02, -1.0, -.72, y(5.1), y(5.4), 0xe8e8e4); E.box(q, -5.88, -5.6, -1.0, -.72, y(5.1), y(5.4), 0xe8e8e4)
    # ---- the shed west of the gate: white-washed stone towards the car park, a brown roof falling to the back
    a, b, tf, tb = -20.8, -12.4, -.95, -6.0
    E.box(o, a, b, tb, tf, y(-.4), y(1.9), 0xe6e2d8, 'stone', skip='tb')
    for g, p, r in ((1, tf + .45, -3.0), (-1, tb - .4, -3.0)):
        Q = [E(a - .4, p, y(1.86)), E(b + .5, p, y(1.86)), E(b + .5, r, y(3.0)), E(a - .4, r, y(3.0))]; n = np.cross(Q[1] - Q[0], Q[3] - Q[0]); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n; o.poly(Q, n, 0x5a4238, 'shingle'); o.poly([v - UP * .1 for v in Q], -n, 0x4a372f, 'flat')
    for s, m in ((a, -E.u), (b, E.u)): o.poly([E(s, tf, y(1.9)), E(s, -3.0, y(2.95)), E(s, tb, y(1.9))], m, 0x5d463b, 'flat')
    # ---- inside: three flag poles, the signpost, two boards with the map
    for i, s in enumerate((1.9, 3.1, 4.4)): p = E(s, -14.2, 0); L.bar((p[0], G - .2, p[2]), (p[0], y(7.6), p[2]), .09, 0xe9ebea, 'metal', o=o); L.flag(p[0], p[2], y(7.4), 1.9, 'ee', t=1.2)
    def board(s, t, side=1):
        for d in (-.75, .75): E.box(o, s + d - .05, s + d + .05, t - .05, t + .05, y(-.1), y(2.2), 0x6b4a35)
        E.box(o, s - .7, s + .7, t - .03, t + .03, y(.75), y(1.95), 0x6b4a35); E.box(q, s - .62, s + .62, t + .03, t + .05, y(.82), y(1.88), 0xe8e6d6)
        E.box(q, s - .5, s + .3, t + .05, t + .06, y(1.0), y(1.7), 0x9dbb84); E.box(q, s + .02, s + .5, t + .05, t + .065, y(1.35), y(1.75), 0x9cc4d4)
        for i in range(3): L.bar(E(s - .45 + .2 * i, t + .07, y(1.05)), E(s - .1 + .2 * i, t + .07, y(1.6)), .02, 0xd9c79a)
        E.box(q, s - .95, s + .95, t - .3, t + .3, y(2.2), y(2.27), 0x7d766a, 'shingle')
    board(-14.6, -8.4)
    p = (-15.2, -13.5); E.box(o, p[0] - .06, p[0] + .06, p[1] - .06, p[1] + .06, y(-.2), y(2.9), 0x6b4a35)
    for i, (txt, g) in enumerate((('KOLU KÕRTS', 1), ('SUTLEPA KABEL', 1), ('SASSI-JAANI', -1), ('KALMA TUULIK', -1))):
        h = 2.55 - .3 * i; a, b = (p[0] - .1, p[0] + 1.35) if g > 0 else (p[0] - 1.35, p[0] + .1); E.box(q, a, b, p[1] + .06, p[1] + .1, y(h - .1), y(h + .13), 0x8f3d2b); E.text(q, (a + b) / 2, p[1] + .1, y(h - .05), txt, .11, 0xf3eeda, 's')
    return L

def word(o, txt, s0, s1, t, h, hh):  # raised letters filling s0 .. s1: copper face, pale sides 16 cm deep
    from matplotlib.textpath import TextPath
    from matplotlib.font_manager import FontProperties
    U = None
    for g in TextPath((0, 0), txt, size=10, prop=FontProperties(family='DejaVu Sans', weight='bold')).to_polygons(closed_only=True):
        if len(g) > 3: p = Polygon(g).buffer(0).simplify(.12); U = p if U is None else U.symmetric_difference(p)
    x0, _, x1, _ = U.bounds; cap = 7.29; X = lambda p, d: E(s0 + (p[0] - x0) / (x1 - x0) * (s1 - s0), t + d, h + p[1] / cap * hh)
    for g in shapely.constrained_delaunay_triangles(U).geoms: c = list(g.exterior.coords)[:3]; o.tri(*[X(p, .08) for p in c], E.n, 0xb4532f, 'flat'); o.tri(*[X(p, -.08) for p in c], -E.n, 0xded9cc, 'flat')
    for g in (U.geoms if U.geom_type != 'Polygon' else [U]):
        for r in [g.exterior, *g.interiors]:
            c = list(r.coords)
            for a, b in zip(c, c[1:]):
                Q = [X(a, .08), X(b, .08), X(b, -.08), X(a, -.08)]; n = np.cross(Q[1] - Q[0], Q[3] - Q[0]); l = np.linalg.norm(n)
                if l > 1e-6: o.poly(Q, n / l, 0xded9cc, 'flat')

# ---------------- the farms ----------------
H = json.load(open(OSM))  # [ OSM id, name, outline x, z ... ]: scripts/evm/houses.py
WHITE = {'1133061462', '1133061463'}; BOARDS = {'26855485', '26855508', '26855512'}
def zone(x, z): return 'evmlaas' if x < -6060 else 'evmpohi' if z < 145 else 'evmida' if x > -5600 else 'evmkesk'
def sails(L, x, z, top, r, a, col=0x6b6255):  # four lattice sails facing the way a (degrees, 0 = south)
    a = math.radians(a); n = np.array([math.sin(a), 0, math.cos(a)]); t = np.array([n[2], 0, -n[0]]); c = np.array([x, top, z], float)
    L.bar(c - n * 1.6, c + n * .25, .32, 0x4d4338)
    for k in range(4):
        b = math.radians(45 + 90 * k); d = t * math.cos(b) + UP * math.sin(b); w = t * -math.sin(b) + UP * math.cos(b); L.bar(c + n * .1, c + n * .1 + d * r, .17, 0x5b5146)
        for i in range(7): p = c + n * .1 + d * (r * (.24 + .125 * i)); L.bar(p - w * .1, p + w * 1.15, .05, col)
        L.bar(c + n * .1 + d * r * .24 + w * 1.1, c + n * .1 + d * r + w * 1.1, .06, col); L.bar(c + n * .1 + d * r * .24 + w * .55, c + n * .1 + d * r + w * .55, .05, col)
def farms(id):
    def f():
        R = [h for h in H if zone(np.mean(h[2][::2]), np.mean(h[2][1::2])) == id]; U = [(h, Polygon(list(zip(h[2][::2], h[2][1::2])))) for h in R]
        P = unary_union([p.buffer(.8, join_style=2) for _, p in U]); tree = [(p.buffer(1.2), h) for h, p in U]
        rnd = lambda s: (math.sin(s * 12.9898) * 43758.5453) % 1
        def skin(m, n, k, t):
            h = next((h for p, h in tree if p.contains(Point(m[0], m[2]))), None); i = h[0] if h else '0'; v = rnd(int(i) % 9973)
            if n[1] < -.5: return 0x4b443b, 'flat'
            if n[1] > .2:
                if i in WHITE: return 0xa3a29d, 'metal'
                if h and Polygon(list(zip(h[2][::2], h[2][1::2]))).area > 75 and i not in BOARDS: return (0x9a8d76, 0x8c806b, 0xa3967e)[int(v * 3)], 'thatch'
                return (0x857d70, 0x766e62, 0x8e867a)[int(v * 3)], 'shingle'
            if i in WHITE: return 0xd3cfc4, 'plaster'
            if i in BOARDS: return {'26855485': 0xb59a68, '26855508': 0x8e4736, '26855512': 0x8b8374}[i], 'boards'
            return (0x7a6a56, 0x6e5f4e, 0x857461)[int(v * 3)], 'log'
        L = LM(id, P, skin, frac=.5); n0 = 0
        for h, p in U:  # a door and two small windows on each long side
            q = p.minimum_rotated_rectangle; c = list(q.exterior.coords)[:4]; e = [np.subtract(c[(i + 1) % 4], c[i]) for i in range(2)]; j = int(np.linalg.norm(e[1]) > np.linalg.norm(e[0])); l = np.linalg.norm(e[j]); u = e[j] / l; o = np.array([q.centroid.x, q.centroid.y])
            if l < 3.6: continue
            T = np.array([t for t in L.body.T if p.buffer(1).contains(Point(np.mean([v[0] for v in t]), np.mean([v[2] for v in t])))]).reshape(-1, 3)
            if not len(T): continue
            g = ground(h[0], o); hv = int(h[0]) % 7
            for sg in (1, -1):
                n = np.array([-u[1], u[0]]) * sg; a = math.atan2(n[0], n[1]); S = o[0] * math.cos(a) - o[1] * math.sin(a); d = math.degrees(a); k = (.06 + .02 * hv) * l
                L.panel(d, S + k, g + .1, 1.05, 1.75, 0x4d3b2c, 'boards', d=.06)
                if l > 7 and h[0] not in WHITE: L.win(d, [S - l * .24, S + l * .34], g + .95, .62, .6, bars=(2, 2), frame=0xcfc6b2, bar=0xcfc6b2)
                if h[0] in WHITE: L.win(d, np.arange(S - l / 2 + 1.6, S + l / 2 - 1, 2.6), g + 1.0, 1.3, 1.3, bars=(2, 1)); L.win(d, np.arange(S - l / 2 + 1.6, S + l / 2 - 1, 2.6), g + 3.8, 1.3, 1.3, bars=(2, 1))
            n0 += 1
        for i, x, z, dy, r, a, off in MILLS:
            if zone(x, z) == id: g = ground(i, (x, z)); b = math.radians(a); sails(L, x + math.sin(b) * off, z + math.cos(b) * off, g + dy, r, a)
        print(id, len(R), 'houses,', n0, 'with doors'); return L
    return f
GY = {h[0]: h[3] for h in H}
def ground(i, o): return GY[i]
MILLS = [('228768987', -5550, 298, 7.6, 6.2, 315, 2.6), ('921824767', -6245, 184, 11.0, 7.6, 290, 4.4)]  # hub height over the ground, sail length, heading, how far in front of the middle (guesses)
ALL = dict(evmvarav=gate, evmkesk=farms('evmkesk'), evmpohi=farms('evmpohi'), evmlaas=farms('evmlaas'), evmida=farms('evmida'))
