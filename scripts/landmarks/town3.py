# Martin's second list of 23 Dec 2026: Balti jaam's platforms, the bus station's front, the Viru block with Kaubamaja and Euroopa maja, Lennusadam's plaza and ships, Rannamäe tee, the flags at Pirita tee.
# Places: 2023 orthophoto (Maa- ja Ruumiamet) turned along each site's own axis; looks: press photographs (looked at only).
import math, json, os, numpy as np, shapely
from shapely.geometry import Polygon, LineString
from build import LM
from town2 import UP, WH, GL, DK, GR, v3, grow, label
HERE = os.path.dirname(os.path.abspath(__file__))
class Frame:  # a site's own axes: s along ( ux, uz ), t to the right of it, h metres over the sea
    def __init__(f, ux, uz, x=0, z=0): l = math.hypot(ux, uz); f.u = np.array([ux / l, 0, uz / l]); f.n = np.array([-uz / l, 0, ux / l]); f.o = np.array([x, 0, z], float)
    def __call__(f, s, t, h=0): return f.o + f.u * s + f.n * t + UP * h
    def box(f, o, s0, s1, t0, t1, h0, h1, c, k='flat', top=None, skip=''):
        P = lambda *a: f(*a); u, n = f.u, f.n
        for key, q, m in (('n', [P(s0, t0, h0), P(s1, t0, h0), P(s1, t0, h1), P(s0, t0, h1)], -n), ('s', [P(s0, t1, h0), P(s1, t1, h0), P(s1, t1, h1), P(s0, t1, h1)], n), ('w', [P(s0, t0, h0), P(s0, t1, h0), P(s0, t1, h1), P(s0, t0, h1)], -u), ('e', [P(s1, t0, h0), P(s1, t1, h0), P(s1, t1, h1), P(s1, t0, h1)], u), ('t', [P(s0, t0, h1), P(s1, t0, h1), P(s1, t1, h1), P(s0, t1, h1)], UP), ('b', [P(s0, t0, h0), P(s1, t0, h0), P(s1, t1, h0), P(s0, t1, h0)], -UP)):
            if key in skip: continue
            o.poly(q, m, top[0] if key == 't' and top else c, top[1] if key == 't' and top else k)
    def text(f, o, s, t, h, txt, size, col, side):  # side: which way the letters look: n s w e
        d, m = {'n': (-f.u, -f.n), 's': (f.u, f.n), 'w': (f.n, -f.u), 'e': (-f.n, f.u)}[side]; p = f(s, t, h); label(o, lambda r, z: p + d * r + UP * z + m * .02, m, txt, size, col)
# ---------------- Balti jaam: the platforms ----------------
BJ = Frame(.8365, -.548)
RAIL = 14.52
def bj_plats():  # [ s0, s1, t0, t1, height at s0, s1 ] of every slab; src/platforms.js drives on the same
    H = 15.08
    P = [[-28, 47, -469.6, -463.6, H, H], [-64, 88, -459.6, -454.7, H, H], [-64, 88, -449.9, -445.2, H, H], [-64, 88, -440.4, -434.9, H, H], [-64, 88, -430.2, -424.9, H, H], [-64, 88, -420.4, -415.3, H, H], [-390, 1, -410.5, -404.7, H, H], [-164, -15, -400.5, -393.4, H, H]]
    P += [[88, 97, *p[2:4], H, 15.5] for p in P[1:6]] + [[97, 105.4, -459.6, -410.6, 15.5, 15.5], [-15, 1, -400.5, -391.2, H, H], [-6, 1, -404.7, -400.5, H, H], [1, 8.6, -410.5, -391.2, H, 14.92]]
    return P
def perroonid():
    P = bj_plats(); L = LM('perroonid', Polygon([(BJ(s, t)[0], BJ(s, t)[2]) for s, t in ((-390, -412), (-390, -391), (105, -391), (105, -470), (-64, -470))]), None); L.nocut = True; o, q = L.body, L.det
    json.dump(dict(u=[.8365, -.548], P=P), open(os.path.join(HERE, '../../src/platforms-data.json'), 'w'), separators=(',', ':'))
    PAVE, EDGE, YEL, POST = 0xb9b6ab, 0xf0f0ea, 0xe8bf22, 0x34383c
    for s0, s1, t0, t1, h0, h1 in P:
        f = lambda s, t, d=0: BJ(s, t, h0 + (h1 - h0) * (s - s0) / (s1 - s0) + d); n = max(1, round((s1 - s0) / 60)); full = s1 - s0 > 70
        for i in range(n):
            a, b = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n; q.poly([f(a, t0), f(b, t0), f(b, t1), f(a, t1)], UP, PAVE, 'slab')
            for t, m in ((t0, -BJ.n), (t1, BJ.n)): q.poly([f(a, t, -.9), f(b, t, -.9), f(b, t), f(a, t)], m, 0x9b9a93, 'concrete')
            if full:
                for t, g in ((t0, 1), (t1, -1)):
                    q.poly([f(a, t, .012), f(b, t, .012), f(b, t + g * .16, .012), f(a, t + g * .16, .012)], UP, EDGE, 'flat'); q.poly([f(a, t + g * .95, .012), f(b, t + g * .95, .012), f(b, t + g * 1.07, .012), f(a, t + g * 1.07, .012)], UP, YEL, 'flat')
        for s, m in ((s0, -BJ.u), (s1, BJ.u)): q.poly([f(s, t0, -.9), f(s, t1, -.9), f(s, t1), f(s, t0)], m, 0x9b9a93, 'concrete')
        if not full: continue
        # lamps: a dark mast with two arms of light across the platform, every 9.7 m; benches, a bin and the platform's number between them
        tm = (t0 + t1) / 2; k = 0; s = s0 + 5
        while s < s1 - 3:
            # a broad steel mast that leans out over its foot and back again, by turns to one side and the other, two arms of light on it (photographs, 26 Dec 2026)
            y = h0; w = 1 if k % 2 else -1; C = [(.62, .0, .34), (.52, .9, .3), (.3, 2.3, .26), (.02, 3.7, .22), (-.12, 4.45, .2)]
            BJ.box(o, s - .2, s + .2, tm + w * .62 - .28, tm + w * .62 + .28, y, y + .5, POST, 'metal', skip='b')
            for (a, h, b), (a1, h1, b1) in zip(C, C[1:]):
                A = [(tm + w * a - b / 2, h), (tm + w * a + b / 2, h), (tm + w * a1 + b1 / 2, h1), (tm + w * a1 - b1 / 2, h1)]
                for e, m in ((-.09, -BJ.u), (.09, BJ.u)): q.poly([BJ(s + e, t, y + v) for t, v in A], m, POST, 'metal')
                for (t, v), (t1, v1), m in ((A[0], A[3], -BJ.n), (A[1], A[2], BJ.n)): q.poly([BJ(s - .09, t, y + v), BJ(s + .09, t, y + v), BJ(s + .09, t1, y + v1), BJ(s - .09, t1, y + v1)], m, POST, 'metal')
            m = tm - w * .12
            for g in (-1, 1):
                L.bar(BJ(s, m, y + 4.4), BJ(s, m + g * 2.15, y + 4.75), .13, 0xc4c8c9, 'metal', q); q.poly([BJ(s - .1, m + g * .4, y + 4.36), BJ(s + .1, m + g * .4, y + 4.36), BJ(s + .1, m + g * 2.1, y + 4.66), BJ(s - .1, m + g * 2.1, y + 4.66)], -UP, 0xf8f9f4, 'flat')
            if k % 3 == 1:
                BJ.box(o, s + 3.6, s + 5.6, tm - .25, tm + .25, y + .38, y + .46, 0x8a6a45, 'flat'); BJ.box(q, s + 3.6, s + 5.6, tm - .03, tm + .03, y + .46, y + .85, 0x8a6a45, 'flat')
                for a in (3.8, 5.3): BJ.box(q, s + a, s + a + .08, tm - .2, tm + .2, y, y + .4, DK, 'metal')
                BJ.box(o, s + 6.3, s + 6.7, tm - .2, tm + .2, y, y + .85, 0x4c5358, 'metal')
            s += 9.7; k += 1
        # a light railing across the open end
        for t in np.arange(t0 + .3, t1 - .2, .22): BJ.box(q, s0 + .28, s0 + .32, t - .02, t + .02, h0, h0 + 1.05, 0xc9cdcf, 'metal', skip='b')
        BJ.box(o, s0 + .26, s0 + .34, t0 + .25, t1 - .25, h0 + 1.02, h0 + 1.1, 0xc9cdcf, 'metal')
    # signs with the platform's number and the track's, hung on their own posts near the hall
    for i, (s, t, a, b) in enumerate(((40, -466.6, '9', '8'), (80, -457.2, '8', '7'), (80, -447.5, '7', '6'), (80, -437.6, '6', '5'), (80, -427.5, '5', '4'), (80, -417.8, '4', '3'), (-22, -407.6, '3', '2'), (-22, -397, '2', '1'))):
        BJ.box(q, s - .05, s + .05, t - .05, t + .05, 15.08, 18.1, POST, 'metal'); BJ.box(q, s - .06, s + .06, t - 1.6, t + 1.6, 17.3, 18.1, 0x1c3f7c, 'flat')
        for side, e in (('w', -.07), ('e', .07)): g = -1 if side == 'w' else 1; BJ.text(q, s + e, t - 1.25, 17.45, a, .5, 0xffffff, side); BJ.text(q, s + e, t + 1.25, 17.45, b, .5, 0xffffff, side); BJ.text(q, s + e, t, 17.55, 'Tallinn', .27, 0xffffff, side)
    # buffer stops, planters behind them
    TR = [(-471.2, 49), (-461.7, 93), (-452.2, 92.5), (-442.6, 92.5), (-432.6, 92.5), (-422.6, 92.5), (-412.6, 92.5), (-402.6, -15.5), (-392.6, -16)]
    for t, s in TR[:-1]:
        BJ.box(o, s - .3, s, t - 1.35, t + 1.35, RAIL + .55, RAIL + 1.05, 0xc62a2c, 'flat'); BJ.box(q, s - .32, s - .3, t - .45, t + .45, RAIL + .55, RAIL + 1.05, WH, 'flat', skip='e')
        for g in (-.75, .75): BJ.box(q, s - .25, s - .05, t + g - .1, t + g + .1, RAIL - .1, RAIL + 1.3, DK, 'metal'); L.bar(BJ(s, t + g, RAIL + .9), BJ(s + 1.7, t + g, RAIL + .02), .12, DK, 'metal', q)
    # the overhead line: portals over all the tracks, a wire over each
    for s, a, b, y in ((-150, -414, -390.5, 14.5), (-104, -456, -390.5, 14.4), (-52, -462, -390.5, 14.5), (8, -472.3, -411.3, 14.5), (66, -472.3, -411.3, 14.5)):
        mid = [t for t in (-457.2, -437.6, -417.8, -407.6) if a + 4 < t < b - 4]
        for t in (a, *mid[::2], b): y1 = 15.08 if t in mid else y; BJ.box(o, s - .17, s + .17, t - .17, t + .17, y1 - .4, 22.6, 0x7b8286, 'metal')
        for h in (21.6, 22.4): BJ.box(q, s - .1, s + .1, a, b, h, h + .12, 0x7b8286, 'metal')
        t = a
        while t < b - 1.5: L.bar(BJ(s, t, 21.7), BJ(s, t + .9, 22.45), .07, 0x7b8286, 'metal', q); L.bar(BJ(s, t + .9, 22.45), BJ(s, t + 1.8, 21.7), .07, 0x7b8286, 'metal', q); t += 1.8
    for t, s in TR:
        a = -150 if t > -414 else -52
        for h in (20.15, 21.3): BJ.box(q, a, min(s, 66 if t < -411 else s), t - .012, t + .012, h, h + .024, 0x3b3f42, 'flat', skip='ew')
        for p in (-150, -104, -52, 8, 66):
            if a <= p <= s: L.bar(BJ(p, t, 21.6), BJ(p, t, 20.17), .04, 0x5a6064, 'metal', q)
    # (the canopy and the name TALLINN, on the roof's edge and not on the canopy: station.py)
    return L
def bus_front(L):
    # Tallinna bussijaam's own front, the hollow curve to the north-east: grey perforated sheets, two rows of windows in pairs, the orange name with the cube on the roof's edge, the slanting canopy over a glazed way in, orange at the corner
    q, o, A = L.det, L.body, 121; OG = 0xff7434; w = dict(bars=(2, 1), glass=0x33485a, bar=0xf0f1ef, frame=0xf3f4f2, sur=0xf3f4f2, surw=.14); P = [x + d for x in (-1896.7, -1891.4, -1885.6, -1881, -1876.4, -1870.4, -1866, -1860.8, -1856.4) for d in (-.95, .95)]
    L.win(A, P, 24.6, 1.5, 1.7, **w); L.win(A, [x for x in P if x < -1870], 21.3, 1.5, 1.7, **w)
    L.band(A, -1899, -1852.6, 27.1, .5, .22, 0x9aa1a5, 'metal'); L.band(A, -1899, -1852.6, 29.0, .4, .3, 0xb4babd, 'metal')
    for x in np.arange(-1898.5, -1853, .8): L.pil(A, x, 26.9, .05, 2.3, .28, 0x8d9498, 'metal')
    L.text(A, -1869.9, 27.35, 1.75, 'Tallinna Bussijaam', OG, d=1.15)
    g = L.at(A, -1855.6, 27)                                             # the cube: a hexagon and the three edges that meet in its middle
    put, n, t = g; H = [(1.75 * math.sin(math.radians(60 * k)), 1.75 * math.cos(math.radians(60 * k))) for k in range(6)]; pt = lambda r: put(r[0], r[1] + 1.9, 1.2)
    for k in range(6): L.bar(pt(H[k]), pt(H[(k + 1) % 6]), .26, OG, 'flat')
    for k in (1, 3, 5): L.bar(pt((0, 0)), pt(H[k]), .26, OG, 'flat')
    # the canopy, higher at its open side, four posts, the dark glass front under it, steps with a rail
    C = [(1932.2, 999.6), (1937.2, 996.2), (1943.4, 1006.2), (1937.2, 1009.8)]; top = [23.7, 24.6, 24.6, 23.7]; c = np.mean(C, 0)
    U = [v3(p, y) for p, y in zip(C, top)]; D = [p - UP * .75 for p in U]; o.poly(U, UP, 0x6d7274, 'metal'); o.poly(D, -UP, 0x55595c, 'metal')
    for i in range(4): a, b = i, (i + 1) % 4; e = np.cross(U[b] - U[a], UP); e = e if e @ (U[a] - v3(c, 24)) > 0 else -e; o.poly([D[a], D[b], U[b], U[a]], e / np.linalg.norm(e), 0x7f8588 if i != 1 else 0xe88a3a, 'metal')
    for p in ((1937.4, 997.6), (1939.2, 1000.6), (1941, 1003.5), (1942.4, 1006)): L.turn(v3(p, 19.0), [(.12, 0), (.12, 5)], 8, 0x3c4144, 'metal', o=o)
    L.panel(A, -1859.4, 20.4, 7.6, 3.0, 0x1c2429, 'curtain', d=.16); L.panel(A, -1853.7, 20.0, 2.8, 3.6, 0xe88a2c, 'metal', d=.2); L.panel(31, 1141.6, 20.0, 5, 3.6, 0xe88a2c, 'metal', d=.12)
    u, m = np.array([.49, 0, .872]), np.array([.872, 0, -.49]); B = np.array([1933.6, 0, 1001.2])
    for k in range(5):
        a, b = B + m * (.2), B + m * (3.6 - .36 * k); y0, y1 = 19.2 + .22 * k, 19.42 + .22 * k; e = u * 8.6
        q.poly([a + UP * y1, b + UP * y1, b + e + UP * y1, a + e + UP * y1], UP, 0xb7b5ae, 'concrete'); q.poly([b + UP * y0, b + e + UP * y0, b + e + UP * y1, b + UP * y1], m, 0x9d9b95, 'concrete')
        for z, g in ((a, -1), (a + e, 1)): r = b - a; q.poly([z + UP * y0, z + r + UP * y0, z + r + UP * y1, z + UP * y1], u * g, 0x9d9b95, 'concrete')
    for f in (0, .5, 1): p = B + u * 8.6 * f; L.bar(p + m * 1.9 + UP * 21.3, p + m * 3.8 + UP * 20.4, .06, 0xc9cdcf, 'metal'); L.bar(p + m * 3.7 + UP * 19.3, p + m * 3.7 + UP * 20.4, .06, 0xc9cdcf, 'metal')
# ---------------- the Viru block, Kaubamaja, Euroopa maja ----------------
VK = Frame(.9972, -.0750)                                  # east along the block, t to the south; near ( x, z ) itself
MET, MET2, PANE, DARKG = 0xb9bec1, 0xd9dcdc, 0x35464f, 0x1c2328
def shops(q, F, side, a, b, w, y0, y1, d, frame=0x2b3034, glass=0x33444c, lit=()):
    # a row of shop windows: panes w wide from a to b on the wall at depth w; side n s w e; lit: words over them
    n = max(1, round((b - a) / d))
    for i in range(n):
        p, r = a + (b - a) * i / n + .12, a + (b - a) * (i + 1) / n - .12; e = .09 if side in 'se' else -.09
        g = lambda e0, h0, h1, c, k, p=p, r=r: q.poly([F(p, w + e0, h0), F(r, w + e0, h0), F(r, w + e0, h1), F(p, w + e0, h1)] if side in 'ns' else [F(w + e0, p, h0), F(w + e0, r, h0), F(w + e0, r, h1), F(w + e0, p, h1)], {'n': -F.n, 's': F.n, 'w': -F.u, 'e': F.u}[side], c, k)
        g(e * .5, y0, y1, frame, 'metal', p - .12, r + .12); g(e, y0 + .15, y1 - .12, (0x4d626e, 0x8a7c60, 0x566a72, 0x6e6a5c, 0xa08a62)[(i * 7 + int(a)) % 5] if glass == 0x33444c else glass, 'glass')
        if i < len(lit) and lit[i]: g(e * 1.4, y1 - .75, y1 - .1, 0x15181b, 'flat'); m = (p + r) / 2; F.text(q, *((m, w + e * 1.6) if side in 'ns' else (w + e * 1.6, m)), y1 - .62, lit[i], min(.42, (r - p) / len(lit[i]) * 1.2), 0xf4f4f0, side)
def poster(q, F, side, s, t, y0, W, H, c0, c1, words, sz=.8):  # an advertisement: two fields of colour and its words
    e = {'n': (0, -1), 's': (0, 1), 'w': (-1, 0), 'e': (1, 0)}[side]; m = {'n': -F.n, 's': F.n, 'w': -F.u, 'e': F.u}[side]
    P = lambda r, h, d: F(s + r, t + e[1] * d, h) if side in 'ns' else F(s + e[0] * d, t + r, h)
    q.poly([P(-W / 2 - .12, y0 - .12, .14), P(W / 2 + .12, y0 - .12, .14), P(W / 2 + .12, y0 + H + .12, .14), P(-W / 2 - .12, y0 + H + .12, .14)], m, 0x1a1c1e, 'flat')
    q.poly([P(-W / 2, y0, .17), P(W / 2, y0, .17), P(W / 2, y0 + H, .17), P(-W / 2, y0 + H, .17)], m, c0, 'flat'); q.poly([P(-W / 2, y0 + H * .1, .19), P(W / 2, y0 + H * .45, .19), P(W / 2, y0 + H * .8, .19), P(-W / 2, y0 + H * .62, .19)], m, c1, 'flat')
    k = H * .2 + sz * 1.5 * (len(words) - 1); q.poly([P(-W / 2, y0 + H - k, .205), P(W / 2, y0 + H - k, .205), P(W / 2, y0 + H, .205), P(-W / 2, y0 + H, .205)], m, c0, 'flat')
    for i, w in enumerate(words): F.text(q, s + e[0] * .22, t + e[1] * .22, y0 + H * .86 - sz * 1.5 * i - sz * .6, w, sz, 0xffffff, side)
def vkeskus(q, F, side, s, t, y, h, c=0xf6f7f6):  # "viru", "keskus" small under it
    F.text(q, s, t, y + h * .52, 'viru', h, c, side); F.text(q, s, t, y, 'keskus', h * .33, c, side)
def virukeskus():
    A = Polygon([(860.8, -14), (897.4, -15.6), (902, -20), (914, -21), (913.6, -39.4), (924, -40.4), (924, -44.4), (960.4, -46.6), (966.8, 45), (943.4, 47.6), (948, 107.6), (944, 110.6), (918, 112), (880, 114.8), (874, 113.4), (824, 113.8), (817.2, 30.2), (865.2, 26), (864.6, 14), (860.4, 0)])
    SP = (11.3, 12.6, 17.2, 20.2)
    def skin(m, n, k, t):
        x, y, z = m
        if n[1] > .25: return (0x6f7374, 'concrete') if y < 30 else (0x5c6062, 'concrete')
        if 918 < x < 968 and 20 < z < 50 and t[:, 1].max() > 36.4: return None              # (two stubs over the gable's edge)
        g = x > 913 and z < -20 and y > 20.2                                               # the office house over Narva mnt
        if g: return 0x4b6a80, 'curtain'
        if 879 < x < 902 and y > 20.6: return (0x5b7480, 'curtain') if abs(n[0]) > .5 else (0x9aa1a3, 'metal')
        if 900 < x < 926 and 28 < z < 50 and y > 12.6: return 0x5f8076, 'curtain'           # the glass hall beside the gable
        if y < 11.3: return (0x4a5c66, 'curtain')
        if x < 862 and z > 24: return (0xdfe0dc, 'plaster') if y > 12.6 else (0x3a4044, 'metal')
        if x > 940 and 47 < z < 108 and y < 22: return 0x5f8076, 'curtain'
        if x > 918 and .075 * x + .9972 * z > 115.9 and t[:, 1].max() > 22.5: return None
        return (0xc9cdcf, 'metal')
    L = LM('virukeskus', A, skin, frac=.35, foot=6, split=SP); L.less('viru'); o, q, F = L.body, L.det, VK  # (the map has hotel and centre in one block: the tower stood here a second time, 1 mm off the hotel's own)
    # Laikmaa street and the corner of Narva mnt: metal over an arcade of round columns, a dark canopy edge, names and posters
    for t in np.arange(29.5, 116, 7.2): L.turn(F(962.2, t, 4), [(.34, 0), (.34, 7.1)], 8, 0xc9cccc, 'metal', o=o)
    for s in np.arange(927, 960, 7.2): L.turn(F(s, 24.0, 4.6), [(.34, 0), (.34, 6.5)], 8, 0xc9cccc, 'metal', o=o)
    F.box(q, 960.6, 963.2, 25, 116.6, 11.0, 11.7, 0x4b5054, 'metal'); F.box(q, 925, 963.2, 22.9, 25.6, 11.0, 11.7, 0x4b5054, 'metal')
    shops(q, F, 'e', 28, 116, 960.75, 5.0, 10.6, 5.5, lit=('', 'ZARA', '', 'NIKE', '', 'ARKET', '', '', 'APOLLO', '', 'RIMI', '', '', ''))
    shops(q, F, 'n', 926, 960, 25.4, 5.6, 10.6, 5.6, lit=('', 'viru keskus', '', 'NIKE', '', ''))
    vkeskus(q, F, 'e', 960.95, 57, 14.2, 3.6); vkeskus(q, F, 'n', 938, 25.0, 14.2, 3.4)
    poster(q, F, 'e', 960.8, 34, 12.4, 10, 7.2, 0x14161b, 0x7c2744, ('TALVE', 'VALGUS')); poster(q, F, 'n', 954.5, 25.2, 12.4, 10, 7.2, 0x14161b, 0x27507c, ('TALVE', 'VALGUS')); poster(q, F, 'e', 960.8, 88, 12.4, 7, 7.2, 0x2a3b34, 0xb9a88a, ('ARKET',), .9)
    F.box(q, 960.6, 961.1, 25, 116.8, 20.1, 20.5, 0xe9ecec, 'metal')
    for y in (29.5, 36.5): F.box(q, 924.6, 961.1, 25.1, 48.6, y, y + .22, 0xb9c3c7, 'metal', skip='bt')
    F.box(o, 919.4, 960.75, 115.6, 117.1, 20.2, 35.9, 0xc9cdcf, 'metal', skip='b')
    # the gable to the south: a blank wall of panels with the big name, the glass cut in its corner
    vkeskus(q, F, 's', 944, 117.4, 23.5, 5.2); F.box(q, 919.6, 960.8, 116.6, 117.2, 35.9, 36.3, 0xe9ecec, 'metal')
    q.poly([F(953.5, 117.25, 27.4), F(960.6, 117.25, 25.6), F(960.6, 117.25, 35.9), F(957.6, 117.25, 35.9)], F.n, 0x3f6480, 'curtain'); q.poly([F(961.0, 108, 28), F(961.0, 117.2, 25.6), F(961.0, 117.2, 33.6), F(961.0, 104, 33)], F.u, 0x3f6480, 'curtain')
    # the low glass hall towards Gonsiori: ribs, a stone parapet, doors
    for t in np.arange(118.5, 177, 3.4): F.box(q, 936.9, 937.25, t - .06, t + .06, 7, 21, 0xdfe4e4, 'metal', skip='w')
    F.box(o, 937, 943.5, 118.5, 164, 10.4, 11.0, 0x9a8c80, 'concrete'); 
    for t in np.arange(121, 164, 6): L.turn(F(942.6, t, 6.6), [(.2, 0), (.2, 3.9)], 8, 0x8d9396, 'metal', o=o)
    # Gonsiori: shops under a canopy, the green screen, the round stair tower
    F.box(q, 814, 869, 174.6, 178.2, 11.2, 11.65, 0x595e61, 'metal'); F.box(q, 870, 907, 179.6, 182.6, 11.2, 11.65, 0x595e61, 'metal')
    shops(q, F, 's', 814.5, 859, 174.55, 7.0, 10.9, 4.6, lit=('', 'APOLLO', '', 'viru', '', 'RIMI', '')); shops(q, F, 's', 870.5, 906.5, 179.85, 7.0, 10.9, 4.6, lit=('', 'ZARA', '', 'viru', '', ''))
    for s in np.arange(872, 907, 1.1): F.box(q, s, s + .12, 180, 180.5, 12.4, 22.6, 0x8b9296, 'metal', skip='n')
    for y in np.arange(13, 22.5, 1.9): F.box(q, 870, 907, 180.3, 180.45, y, y + .12, 0x8b9296, 'metal', skip='n'); F.box(q, 870.6, 906.4, 180.2, 180.7, y + .12, y + .75, 0x5d7a3a, 'grass', skip='n')
    vkeskus(q, F, 's', 838, 174.9, 13.0, 2.9); poster(q, F, 's', 852, 174.7, 12.6, 6.4, 4.9, 0x20242c, 0xc2476b, ('viru',), 1.2); poster(q, F, 's', 822.5, 174.7, 12.6, 6.4, 4.9, 0x274a6b, 0x7fb0c9, ('APOLLO',), .8)
    L.turn(F(865.4, 172.7, 7), [(3.6, 0), (3.6, 16.4), (0, 16.6)], 20, 0xdfe1df, 'metal', o=o)
    # the park side: white stone over glass, a strip of windows, the way in under its canopy with the name, three pink flags
    shops(q, F, 'w', 92, 174, 813.4, 7.3, 11.0, 5.2, lit=('', '', '', '', '', 'viru', '', '', 'RIMI', '', '', ''))
    for a in np.arange(126, 172, 5.2): F.box(q, 813.15, 813.4, a, a + 3.9, 13.6, 15.5, 0x27333b, 'glass', skip='e')
    F.box(o, 803.5, 813.6, 98, 113, 11.6, 14.9, 0xe4e6e4, 'metal', top=(0x7b7f80, 'concrete')); F.box(q, 803.4, 803.5, 98.4, 112.6, 11.6, 11.75, 0xffffff, 'flat')
    for t in (98.7, 112.3): F.box(o, 803.8, 804.5, t - .35, t + .35, 7.0, 11.6, 0xdfe1df, 'metal')
    F.box(q, 813.1, 813.4, 99.5, 111.5, 7.4, 11.4, 0x1c2328, 'glass', skip='e'); vkeskus(q, F, 'w', 803.4, 105.5, 12.0, 2.2, 0x3c4347)
    for t in (90.5, 93.2, 95.9): L.bar(F(801.5, t, 6.8), F(801.0, t, 15.2), .12, 0xc9cccc, 'metal'); p = F(801.05, t, 14.8); L.flag(p[0], p[2], 14.8, 1.2, 'viru', 5.2, .1)
    # the inner office wing: its roof edge; lights along the car deck
    # the gallery over Gonsiori street to Kaubamaja: a glass box on four pairs of columns, the street runs under it
    F.box(o, 906.4, 936.8, 177.8, 215.8, 11.9, 18.4, 0x49636f, 'curtain', top=(0x54585a, 'concrete')); F.box(q, 906.1, 937.1, 177.8, 215.8, 11.5, 12.3, MET2, 'metal', skip='bt'); F.box(q, 906.1, 937.1, 177.8, 215.8, 17.9, 18.8, MET2, 'metal', skip='bt')
    for t in (184.2, 208.6):
        for s in (908, 935.2): L.turn(F(s, t, 6.6), [(.42, 0), (.42, 5.2)], 10, 0xc9cccc, 'metal', o=o)
    L.P = L.P.union(Polygon([F(s, t)[[0, 2]] for s, t in ((906.2, 176.5), (937, 176.5), (937, 215.4), (906.2, 215.4))])).buffer(0)
    return L
def fashion(q, put, n, W, H, pal, words):
    # a season's fashion poster of our own: a drawn figure in a long coat, flat colours; put( r, h, d ) on the board. Not a copy of any campaign, no real person
    bg, bg2, coat, lapel, trou, scarf, bag, hat = pal; SKIN, HAIR = 0xd9a583, 0x3a241c; k = H / 11.5; z = [.02]
    def shp(P, c):
        z[0] += .012
        for t in shapely.constrained_delaunay_triangles(Polygon(P).buffer(0)).geoms: q.tri(*[put(x * k, y * k, z[0]) for x, y in list(t.exterior.coords)[:3]], n, c, 'flat')
    ell = lambda x, y, a, b, m=14: [(x + a * math.cos(2 * math.pi * i / m), y + b * math.sin(2 * math.pi * i / m)) for i in range(m)]
    w = W / k / 2
    shp([(-w, 0), (w, 0), (w, 11.5), (-w, 11.5)], bg); shp([(-w, 2.6), (w, 5.2), (w, 11.5), (.2, 11.5), (-w, 8.2)], bg2)
    shp([(-.72, 1.75), (-.12, 1.75), (.0, 4.2), (-.62, 4.2)], trou); shp([(.22, 1.75), (.85, 1.75), (.72, 4.2), (.05, 4.2)], trou)
    shp([(-.85, 1.42), (-.1, 1.42), (-.12, 1.85), (-.68, 1.85)], HAIR); shp([(.2, 1.42), (1.02, 1.42), (.82, 1.85), (.24, 1.85)], HAIR)
    shp([(-1.0, 7.95), (-.35, 8.3), (.4, 8.3), (1.02, 7.95), (1.12, 6.3), (1.42, 2.9), (.35, 2.65), (.05, 5.2), (-.4, 2.6), (-1.5, 2.95), (-1.1, 6.2)], coat)
    shp([(-1.0, 7.95), (-1.28, 7.4), (-1.72, 5.7), (-1.15, 4.75), (-.92, 5.0), (-1.28, 5.8), (-.92, 6.9)], lapel); shp([(1.02, 7.95), (1.3, 7.3), (1.55, 5.7), (1.52, 4.4), (1.22, 4.4), (1.2, 5.7), (.95, 6.9)], lapel)
    shp([(-1.12, 5.72), (1.13, 5.72), (1.1, 6.08), (-1.1, 6.08)], lapel); shp([(-.42, 8.25), (.0, 6.2), (-.72, 7.4)], lapel); shp([(.42, 8.25), (.0, 6.2), (.72, 7.4)], lapel)
    shp(ell(1.37, 4.25, .17, .2, 8), SKIN); shp([(.95, 4.0), (1.85, 4.0), (2.0, 2.95), (.82, 2.95)], bag); shp([(1.12, 4.0), (1.2, 4.32), (1.6, 4.32), (1.68, 4.0), (1.56, 4.0), (1.52, 4.2), (1.28, 4.2), (1.24, 4.0)], bag)
    shp([(-.62, 9.7), (.62, 9.7), (.7, 8.55), (.35, 8.3), (-.35, 8.3), (-.7, 8.55)], HAIR); shp([(-.18, 8.0), (.18, 8.0), (.18, 8.8), (-.18, 8.8)], SKIN); shp(ell(0, 9.2, .42, .6), SKIN)
    shp([(-.6, 8.15), (-.3, 8.55), (.3, 8.55), (.6, 8.15), (.3, 7.85), (.42, 6.6), (.08, 6.6), (-.05, 7.8)], scarf); shp([(-.16, 8.9), (.16, 8.9), (.0, 8.82)], 0xa33b36)
    shp(ell(0, 9.62, 1.12, .2), hat); shp([(-.52, 9.62), (.52, 9.62), (.42, 10.35), (.0, 10.25), (-.42, 10.35)], hat)
    shp([(-w, 0), (w, 0), (w, 1.2), (-w, 1.2)], bg); z[0] += .012
    for h, sz, t in words: label(q, lambda r, y: put(r, h * k + y, z[0]), n, t, sz * k, 0xf6f2ea)
def kaubamaja():
    # The department store of 1960 / 1973, second build (Martin, 24 Dec 2026). Every window, wall and canopy off the elevations of the photo model (Maa-amet), looks off
    # photographs: Commons "Kaubamaja street in Tallinn" and "Tallinna Kaubamaja Laikmaa street" (2021), In Your Pocket (the corner at Gonsiori). Three things it is known by:
    # tall dark windows in threes under a row of small square ones in pale limestone; the sign turning on the glass lift shaft over Gonsiori; the hanging fashion poster on the corner.
    A = Polygon([(905.4, 148), (974.4, 142.8), (976.4, 168.6), (978, 168.4), (983.6, 241.6), (979, 242), (977.6, 211.4), (931, 215.2), (933, 238.4), (920.6, 239.8), (921, 246.4), (966, 242.8), (965.6, 238.4), (977.6, 237.6), (980, 267), (969, 268.4), (968.4, 260), (914.8, 264.2)])
    LIME, WHT, EAVE, MESH, DARK, PANE, SPAN, ORG = 0xd3cfc2, 0xe3e5e3, 0x55534e, 0x8b8f8e, 0x23282b, 0x3f5560, 0x2b2e2f, 0xe8590c
    def skin(m, n, k, t):
        x, y, z = m; s, d = .9972 * x - .075 * z, .075 * x + .9972 * z
        if s > 961.4: return None                                                            # (the map's own block of the bus stops' canopy)
        if n[1] > .25: return (0xd9dad6, 'metal') if y > 30 else (0x6a6e70, 'concrete')
        if y < 11.4: return 0x4a5a62, 'curtain'
        if y > 28.2: return 0xc3c7c7, 'metal'
        if d > 310: return WHT, 'plaster'
        return (LIME, 'slab') if d < 243.2 else (WHT, 'plaster')
    L = LM('kaubamaja', A, skin, frac=.35, foot=6, split=(11.4,)); o, q, F = L.body, L.det, VK
    NN = {'n': -F.n, 's': F.n, 'w': -F.u, 'e': F.u}; G = {'n': -1, 'w': -1, 's': 1, 'e': 1}
    def pane(side, w, a, b, y0, y1, c, k='flat', d=.06, out=None):                           # a flat piece on the wall at w: a..b along it
        e = w + G[side] * d; P = (lambda r, h: F(r, e, h)) if side in 'ns' else (lambda r, h: F(e, r, h)); (out or q).poly([P(a, y0), P(b, y0), P(b, y1), P(a, y1)], NN[side], c, k)
    def tall(side, w, C, y0=13.0, hw=.83):                                                   # three storeys of glass in one dark frame
        for c in C:
            pane(side, w, c - hw, c + hw, y0, 23.5, SPAN, 'metal')
            for a, b in ((13.25, 16.7), (17.6, 20.7), (21.45, 23.3)):
                if b > y0 + .4: pane(side, w, c - hw + .12, c + hw - .12, max(a, y0 + .15), b, PANE, 'glass', .09)
    def small(side, w, C, Y=(25.6,), hw=.58, hh=.6):
        for c in C:
            for y in Y: pane(side, w, c - hw, c + hw, y - hh, y + hh, SPAN, 'metal'); pane(side, w, c - hw + .1, c + hw - .1, y - hh + .1, y + hh - .1, PANE, 'glass', .09)
    N, W0, E0 = 216.1, 892.18, 960.68
    C = [954.7 - 3 * i for i in range(9)]; D = [915.6 - 3 * i for i in range(7)]; T = [s for s in C + D + [926.7, 924.5]]
    for s in T: tall('n', N, [s], 13.0 if s > 937.7 or s < 905.4 else 19.1, .83 if s not in (926.7, 924.5) else .55)
    small('n', N, C + D); ws = [221.7 + 3 * i for i in range(4)]; es = [221.5 + 3 * i for i in range(4)]
    tall('w', W0, ws); small('w', W0, ws + [236.9, 239.5]); small('w', W0, [236.9, 239.5], (20.9,)); tall('e', E0, es); small('e', E0, es); small('e', E0, [236.5, 239.1], (25.6, 20.9, 16.8, 12.9))
    # the clock on Gonsiori's wall: a square of strokes
    pane('n', N, 925.1, 927.3, 24.6, 26.8, 0xb9b5a8, 'plaster'); pane('n', N, 926.15, 926.25, 25.7, 26.5, DARK, d=.08); pane('n', N, 925.6, 926.2, 25.65, 25.75, DARK, d=.08)
    # the dark eaves round the tall house
    for b in ((891.4, 961.4, 215.3, 216.3), (891.4, 892.4, 216.3, 243.3), (960.5, 961.4, 216.3, 243.3)): F.box(q, *b, 27.55, 28.15, EAVE, 'metal')
    # the lift shaft of glass and steel on Gonsiori, from the gallery's roof to the eaves; the sign turns on it (L.spin, src/landmarks.js)
    F.box(o, 916.5, 922.7, 213.3, 216.2, 18.6, 28.0, 0x5f7d8c, 'glass', top=(0x8d9396, 'metal'), skip='sb')
    for s in (916.4, 919.5, 922.6): F.box(q, s, s + .14, 213.2, 213.34, 18.6, 28.1, 0xb9c0c2, 'metal', skip='sb')
    for y in (21.0, 23.4, 25.8, 28.0): F.box(q, 916.4, 922.8, 213.2, 213.34, y, y + .14, 0xb9c0c2, 'metal', skip='s'); F.box(q, 916.4, 916.54, 213.3, 216, y, y + .14, 0xb9c0c2, 'metal', skip='e'); F.box(q, 922.7, 922.84, 213.3, 216, y, y + .14, 0xb9c0c2, 'metal', skip='w')
    L.turn(F(919.6, 214.6, 28), [(.16, 0), (.16, 1.7)], 8, 0xc9cdcf, 'metal'); p = F(919.6, 214.6)
    from matplotlib.textpath import TextPath
    from matplotlib.font_manager import FontProperties
    k = Polygon(max(TextPath((0, 0), 'K', size=6.6, prop=FontProperties(family='DejaVu Sans', weight='bold')).to_polygons(closed_only=True), key=len)).simplify(.02); x0, y0, x1, y1 = k.bounds
    L.spin = dict(x=round(float(p[0]), 2), y=29.6, z=round(float(p[2]), 2), t=.45, turn=14, p=[round(float(v), 2) for a in list(k.exterior.coords)[:-1] for v in (a[0] - (x0 + x1) / 2, a[1] - y0)])
    # Kaubamaja tänav: the grey mesh box over the pavement on its row of columns, the white panel with the name
    F.box(o, 885.5, 892.8, 234.6, 315.5, 11.0, 17.3, MESH, 'metal', top=(0x6a6e70, 'concrete'), skip='e')
    for t in np.arange(235.0, 315, 6.0): F.box(o, 885.5, 886.1, t, t + .6, 5.4, 11.0, 0xa9a59a, 'concrete', skip='tb')
    for t in np.arange(238.6, 315, 4.05): pane('w', 885.5, t, t + .07, 11.05, 17.25, 0x6d7170)
    for y in (13.1, 15.2): pane('w', 885.5, 234.7, 315.4, y, y + .06, 0x6d7170)
    F.box(q, 885.2, 885.5, 271.1, 283.8, 10.7, 17.6, 0xeef0ef, 'flat', skip='e'); F.text(q, 885.17, 277.45, 13.6, 'kaubamaja', 1.3, ORG, 'w')
    # Laikmaa: two ribbons of windows over the bus stops, the long canopy, the name on its white box
    for w, y0, y1 in ((957.13, 15.75, 17.35), (959.03, 12.05, 13.4)):
        pane('e', w, 243.8, 283.4, y0, y1, SPAN, 'metal')
        for t in np.arange(244.0, 283, 1.8): pane('e', w, t, t + 1.62, y0 + .12, y1 - .12, PANE, 'glass', .09)
    F.box(o, 959, 966.2, 243, 315.6, 10.5, 11.7, 0xb6bab9, 'metal', top=(0x6a6f71, 'metal'), skip='w')
    for t in np.arange(246, 316, 11.4): L.turn(F(965.4, t, 5.2), [(.14, 0), (.14, 5.3)], 8, 0x9aa1a4, 'metal', o=o)
    F.box(q, 966.2, 966.5, 273.6, 281.1, 10.1, 12.1, 0xeef0ef, 'flat', skip='w'); F.text(q, 966.53, 277.35, 10.75, 'kaubamaja', .85, ORG, 'e')
    # the white band of the canopy round the old house
    # (clear of the map's two passages, the Gonsiori underpass and the arcade's pavement: a solid that reaches into one is closed with a wall across it)
    for b in ((890.9, 904.1, 212.9, 216.2), (904.1, 906.2, 213.9, 216.2), (937, 939, 213.9, 216.2), (939, 962.7, 212.9, 216.2), (960.7, 962.7, 216.2, 241), (890.9, 892.3, 216.2, 234.6)): F.box(o, *b, 10.2, 11.4, 0xe6e8e6, 'metal', top=(0x7a7f80, 'metal'))
    # Gonsiori's white box with the name, out over the pavement beside the gallery
    F.box(q, 897.7, 906.3, 194, 199.2, 12.2, 14.4, 0xeef0ef, 'flat'); L.turn(F(899, 196.6, 6), [(.4, 0), (.4, 6.2)], 10, 0xc9cccc, 'metal')
    F.text(q, 897.67, 196.6, 13.1, 'kaubamaja', .5, ORG, 'w'); F.text(q, 902, 193.97, 12.95, 'kaubamaja', .82, ORG, 'n'); F.text(q, 902, 199.23, 12.95, 'kaubamaja', .82, ORG, 's')
    # the house of 1973 at Rävala: a glass front in a white frame, the stairs' windows, upright fins to Laikmaa
    pane('s', 331.85, 900.5, 944.6, 12.8, 26.9, 0x3b4746, 'curtain'); F.box(q, 900.1, 945, 331.7, 332.3, 26.9, 27.4, 0xf0f2f0, 'plaster', skip='n'); F.box(q, 900.1, 945, 331.7, 332.3, 12.2, 12.8, 0xf0f2f0, 'plaster', skip='n')
    for s in (900.1, 944.6): F.box(q, s, s + .4, 331.7, 332.3, 12.8, 26.9, 0xf0f2f0, 'plaster', skip='ntb')
    small('s', 331.85, [898.3], (26.2, 23.1, 20, 16.8, 13.7), 1.1, .8); pane('s', 339.75, 946.3, 949.1, 12.8, 26.7, 0x3b4746, 'curtain')
    small('w', 892.72, [317.5, 319.5], (26.3, 23.2, 20.1, 17.0, 13.9), .6, .5); pane('w', 892.72, 322.4, 326.4, 12, 27, 0x4d4a3a, 'curtain'); small('e', 956.7, [312.7], (26.2, 23.1, 19.8, 16.7, 13.7), 1.1, .8)
    pane('e', 956.7, 315.3, 339.0, 13, 26.7, 0x37423f, 'curtain')
    for t in np.arange(315.3, 339.4, 1.48): F.box(q, 956.75, 957.0, t - .17, t + .17, 13, 26.7, 0xdfe2e1, 'metal', skip='wtb')
    F.box(o, 890, 946, 331.8, 334.7, 10.8, 11.9, 0xb6bab9, 'metal', top=(0x6a6f71, 'metal'))
    # shop windows at the pavement
    shops(q, F, 'n', 892.6, 905.8, 216.05, 7.0, 9.9, 4.4); shops(q, F, 'n', 937.6, 960.2, 216.05, 7.0, 9.9, 4.5); shops(q, F, 'e', 217, 242, 960.75, 7.0, 9.9, 5); shops(q, F, 'e', 244, 284, 960.8, 7.0, 10.2, 5)
    shops(q, F, 'w', 217, 234, 892.1, 7.0, 9.9, 5.6); shops(q, F, 'w', 236, 312, 892.15, 7.0, 10.6, 6); shops(q, F, 's', 894, 945, 331.95, 7.4, 10.6, 5.3)
    # the hanging posters across both corners of Gonsiori
    R2 = math.sqrt(.5); PW, PH, Y0 = 5.0, 11.5, 12.6
    for (s, t), g, pal in (((892.1, 216.0), (-1, 1), (0x2f4336, 0xc98a4b, 0xb98a5a, 0x8f6238, 0x2a2523, 0x7a1f2b, 0x5a1c26, 0x3b2a22)), ((960.8, 216.0), (1, -1), (0x5b2b22, 0xd8c3a0, 0x3f5a45, 0x2b4233, 0x3a2a22, 0xd0803a, 0x8a4a22, 0x24302a))):
        m = (g[0] * R2, -R2); r = (-R2, g[1] * R2); nn = F.u * m[0] + F.n * m[1]
        put = lambda a, h, d, s=s, t=t, m=m, r=r: F(s + m[0] * (.35 + d) + r[0] * a, t + m[1] * (.35 + d) + r[1] * a, Y0 + h)
        q.poly([put(-PW / 2 - .1, -.1, 0), put(PW / 2 + .1, -.1, 0), put(PW / 2 + .1, PH + .1, 0), put(-PW / 2 - .1, PH + .1, 0)], nn, 0x2a2d2f, 'metal')
        fashion(q, put, nn, PW, PH, pal, ((.62, .42, 'MOOD 2026'), (.2, .24, 'kaubamaja')))
        for h in (.3, PH - .3): L.bar(put(-1.6, h, 0), F(s - m[0] * .4 + r[0] * 1.6 * 0, t + .3, Y0 + h), .1, 0x4b5054, 'metal')
    for a, b, c, d in ((885.2, 893.4, 234.4, 315.7), (889.3, 906.3, 212.6, 234.5), (936.9, 963, 212.6, 243), (956, 966.8, 243, 316), (889.3, 946.2, 331, 335), (897.3, 906.4, 193.6, 199.5)):  # the photo model's own canopies, arcade and sign box go too
        L.P = L.P.union(Polygon([F(s, t)[[0, 2]] for s, t in ((a, c), (b, c), (b, d), (a, d))]))
    L.P = L.P.buffer(0)
    return L
def euroopamaja():
    # Euroopa maja, Laikmaa / Rävala: a glass box of five storeys that reaches out over the corner, black stone and a glass hall under it
    F = VK; P = [F(s, t)[[0, 2]] for s, t in ((992.4, 307.6), (1021.4, 307.6), (1021.4, 356.2), (992.4, 356.2))]
    L = LM('euroopamaja', Polygon(P), None); L.foot = 6; o, q = L.body, L.det; G0, G1, S0, S1, T0, T1 = 18.6, 34.4, 992.2, 1021.6, 307.8, 356.4
    F.box(o, S0, S1, T0, T1, G0, G1, 0x7fa39b, 'curtain', top=(0x5d6163, 'concrete')); F.box(q, S0 + .3, S1 - .3, T0, T1 - .3, G0 - .04, G0, 0x23272a, 'metal', skip='nsewt')
    F.box(o, 994, S1 - .5, T0, 336, 5, G0, 0x2f3336, 'slab', skip='tb'); F.box(o, 1006, S1 - .5, 336, 350, 5, G0, 0x33454d, 'curtain', skip='tb')
    for y in np.arange(G0 + 3.1, G1 - 1, 3.15):  # the outer skin of glass on its rails, a storey each
        F.box(q, S0 - .35, S0, T0 + 1, T1 + .35, y, y + .16, 0xdfe6e4, 'metal'); F.box(q, S0 - .35, S1 + .35, T1, T1 + .35, y, y + .16, 0xdfe6e4, 'metal'); F.box(q, S1, S1 + .35, T0 + 1, T1, y, y + .16, 0xdfe6e4, 'metal')
    for t in np.arange(T0 + 1.2, T1, 2.7): F.box(q, S0 - .32, S0 - .22, t, t + .08, G0, G1 + .5, 0xc9d3d1, 'metal'); F.box(q, S1 + .22, S1 + .32, t, t + .08, G0, G1 + .5, 0xc9d3d1, 'metal')
    for s in np.arange(S0 + .3, S1, 2.7): F.box(q, s, s + .08, T1 + .22, T1 + .32, G0, G1 + .5, 0xc9d3d1, 'metal')
    F.box(q, S0 - .3, S1 + .3, T0, T1 + .3, G1 + .5, G1 + .62, 0xc9d3d1, 'metal', skip='tb')
    for s in np.arange(S0 + 2, S1 - 1, 1.3): F.box(q, s, s + .5, 338, T1 - 2, G0 - .2, G0 - .05, 0x4a4f52, 'metal', skip='t')
    shops(q, F, 'w', 309, 330, 993.95, 5.4, 9.4, 4.2, lit=('', 'EUROOPA MAJA', '', '', '')); poster(q, F, 'w', 993.95, 333.2, 5.6, 4.6, 8.5, 0x24485c, 0x9fc0c8, ('EUROOPA', 'MAJA'), .62)
    F.box(o, 1002, 1002.7, 345.6, 346.3, 5, G0, 0x2b2f32, 'metal', skip='tb'); shops(q, F, 's', 995, 1005.6, 336.1, 5.6, 12.5, 3.5); F.text(q, 1000.3, 336.4, 13.6, 'EUROOPA MAJA', 1.0, 0xf2f4f3, 's')
    return L
# ---------------- Lennusadam: the museum's ships ashore and afloat, piers and yachts, the yellow crane ----------------
def hull(L, a, b, y, dep, beam, low, up, wl, deck=0x7b7f80, sheer=1.1, stern=.82, chine=.8, o=None, n=14, stripe=None):
    """a ship's hull from its stern a to its bow b: keel at y, the deck dep over it, painted low under the height wl, up over it; -> f( along, across, height over the deck )"""
    o = o or L.body; a, b = np.array(a, float), np.array(b, float); LEN = np.linalg.norm(b - a); d = (b - a) / LEN; r = np.array([-d[1], d[0]])
    w = lambda t: beam / 2 * (stern + (1 - stern) * min(1, t / .3) if t < .55 else max(0, 1 - ((t - .55) / .45) ** 2.3) ** .9); h = lambda t: dep + sheer * max(0, (t - .5) / .5) ** 2
    P = lambda t, z, q: v3(a + d * (LEN * (t if q > .5 or t < .9 else t - .035 * (1 - q)) - (0 if q > .5 else 0)) + r * z, y + q)
    T = np.linspace(0, 1, n + 1); lv = [(0, .12), (wl * .55, chine * .82), (wl, .93), (None, 1)]
    for t0, t1 in zip(T, T[1:]):
        for g in (1, -1):
            for (q0, c0), (q1, c1) in zip(lv, lv[1:]):
                A = [P(t0, g * w(t0) * c0, q0), P(t1, g * w(t1) * c0, q0), P(t1, g * w(t1) * c1, h(t1) if q1 is None else q1), P(t0, g * w(t0) * c1, h(t0) if q1 is None else q1)]; m = np.cross(A[1] - A[0], A[3] - A[0]); l = np.linalg.norm(m)
                if l < 1e-6: m = np.cross(A[2] - A[0], A[3] - A[0]); l = np.linalg.norm(m)
                if l < 1e-6: continue
                m = m / l; m = m if m @ v3(r * g, 0) + (m @ v3(d, 0)) * .5 > 0 else -m; o.poly(A, m, low if q1 is not None else up, 'metal')
            if stripe and stripe[0] <= t0 < stripe[1]: o_ = L.det; A = [P(t0, g * (w(t0) + .03), wl), P(t1, g * (w(t1) + .03), wl), P(t1, g * (w(t1) + .03), h(t1)), P(t0, g * (w(t0) + .03), h(t0))]; o_.poly(A, v3(r * g, 0), stripe[2], 'metal')
        o.poly([P(t0, -w(t0), h(t0)), P(t1, -w(t1), h(t1)), P(t1, w(t1), h(t1)), P(t0, w(t0), h(t0))], UP, deck, 'metal')
    m = [P(0, -w(0) * c, h(0) if q is None else q) for q, c in lv]; k = [P(0, w(0) * c, h(0) if q is None else q) for q, c in lv]
    for i in range(3): o.poly([m[i], k[i], k[i + 1], m[i + 1]], v3(-d, 0), low if i < 2 else up, 'metal')
    f = lambda s, z, q=0: v3(a + d * s + r * z, y + dep + q); f.d, f.r, f.L, f.w, f.h = v3(d, 0), v3(r, 0), LEN, w, h
    for g in (1, -1):  # the rail
        for t0, t1 in zip(T, T[1:]):
            if LEN > 20: p, q = P(t0, g * w(t0) * .97, h(t0) + .95), P(t1, g * w(t1) * .97, h(t1) + .95); L.bar(p, q, .05, 0xc9cdcf, 'metal'); L.bar(P(t0, g * w(t0) * .97, h(t0)), p, .05, 0xc9cdcf, 'metal')
    return f
def cabin(L, f, s0, s1, hw, h0, h1, col, lean=0, win=True, o=None):  # a deckhouse, its front leaning back
    o = o or L.body; Q = [(s0, -hw), (s1, -hw), (s1, hw), (s0, hw)]; tp = [(s0, -hw * .96), (s1 - lean, -hw * .94), (s1 - lean, hw * .94), (s0, hw * .96)]
    for i in range(4): j = (i + 1) % 4; A = [f(*Q[i], h0), f(*Q[j], h0), f(*tp[j], h1), f(*tp[i], h1)]; m = np.cross(A[1] - A[0], A[3] - A[0]); m /= np.linalg.norm(m); c = np.mean(A, 0) - f((s0 + s1) / 2, 0, (h0 + h1) / 2); o.poly(A, m if m @ c > 0 else -m, col, 'metal')
    o.poly([f(*p, h1) for p in tp], UP, 0x8d9294, 'metal')
    if not win: return
    y0, y1 = h0 + (h1 - h0) * .52, h0 + (h1 - h0) * .86; k = lambda e, y: e - lean * (y - h0) / (h1 - h0)
    for z in np.arange(-hw + .25, hw - .5, .95): L.det.poly([f(k(s1, y0) + .04, z, y0), f(k(s1, y0) + .04, z + .75, y0), f(k(s1, y1) + .04, z + .75, y1), f(k(s1, y1) + .04, z, y1)], f.d, GL, 'glass')
    for g in (1, -1):
        for s in np.arange(s0 + .6, s1 - lean - .9, 1.5): L.det.poly([f(s, g * (hw + .03), y0), f(s + .7, g * (hw + .03), y0), f(s + .7, g * (hw + .02), y1), f(s, g * (hw + .02), y1)], f.r * g, GL, 'glass')
def mast(L, f, s, h0, h1, col=0x8d9396, arms=(.6, .8), rad=True):
    for g in (1, -1): L.bar(f(s - .5, g * .6, h0), f(s, 0, h0 + (h1 - h0) * .6), .1, col, 'metal')
    L.bar(f(s + .7, 0, h0), f(s, 0, h0 + (h1 - h0) * .6), .1, col, 'metal'); L.bar(f(s, 0, h0), f(s, 0, h1), .12, col, 'metal')
    for a in arms: L.bar(f(s, -1.5, h0 + (h1 - h0) * a), f(s, 1.5, h0 + (h1 - h0) * a), .08, col, 'metal')
    if rad: L.bar(f(s + .5, -.9, h0 + (h1 - h0) * .5), f(s + .5, .9, h0 + (h1 - h0) * .5), .2, 0xe6e8e7, 'metal')
def gun(L, f, s, h=0): L.turn(f(s, 0, h), [(.75, 0), (.7, .7), (.45, 1.25), (0, 1.3)], 10, 0x6f7678, 'metal', o=L.body); L.bar(f(s + .3, 0, h + .9), f(s + 2.9, 0, h + 1.35), .13, 0x4b5052, 'metal')
def hullno(L, f, t, y, txt, size, col=0xf4f5f3):  # letters on both bows
    for g in (1, -1):
        s = f.L * t; w0, w1 = f.w(t - .05), f.w(t + .05); e = f.d * (.1 * f.L) + f.r * g * (w1 - w0); e /= np.linalg.norm(e); n = np.cross(e, UP) ; n = n if n @ (f.r * g) > 0 else -n; p = f(s, g * f.w(t), y) + n * .16; q = e * (1 if np.cross(UP, n) @ e > 0 else -1); label(L.det, lambda r, h: p + q * r + UP * h, n, txt, size, col)
def lennulaevad():
    L = LM('lennulaevad', Polygon([(-300, -1965), (-30, -1965), (-30, -1762), (-300, -1770)]), None); L.nocut = True; NG, LG, W, AF = 0x7f888c, 0xa7aeb1, 0xeceeed, 0x6b2a26; q0 = 4.25
    def cradle(f, y, dep):  # blocks and posts under a ship ashore
        for t in (.12, .3, .48, .66, .8):
            c = f(f.L * t, 0, 0)
            for z in (-1, 1): p = f(f.L * t, z * f.w(t) * .75, 0); p[1] = q0 - .1; k = f(f.L * t, z * f.w(t) * .7, 0); k[1] = y + dep * .34; L.bar(p, k, .28, 0xc98a2a, 'metal', L.body)
            L.bar(np.array([c[0], q0 + .3, c[2]]) - f.r * 1.2, np.array([c[0], q0 + .3, c[2]]) + f.r * 1.2, .7, 0x6d5a44, 'flat', L.body)
    # ashore: EML Kalev, a minesweeper; PVL 105 Torm; EML Suurop; EML Grif
    y = 5.0; f = hull(L, (-294.2, -1779.3), (-261, -1796.4), y, 5.0, 8.0, AF, NG, 2.1); cradle(f, y, 5); cabin(L, f, 9, 22.5, 2.7, 0, 2.6, NG); cabin(L, f, 15.5, 22, 2.3, 2.6, 5.0, NG, .5); mast(L, f, 15, 2.6, 13.5); gun(L, f, 28.5, .35); L.turn(f(10.5, 0, 2.6), [(.9, 0), (.75, 1.9), (0, 1.9)], 10, 0x3d4244, 'metal', o=L.body); hullno(L, f, .84, -1.5, 'M414', 1.35)
    for z in (-2, 2): L.turn(f(3.5, z, 0), [(.55, 0), (.55, 1.3), (0, 1.3)], 10, 0xd9b030, 'metal')
    L.bar(f(6.4, 1.6, 0), f(4.2, 1.6, 4.2), .18, NG, 'metal'); L.bar(f(4.2, 1.6, 4.2), f(1, 1.6, 3.6), .15, NG, 'metal')
    f = hull(L, (-257.3, -1778.3), (-223.8, -1794.6), y, 4.3, 6.2, AF, LG, 1.7, stripe=(.6, .67, 0x1f4f9c)); cradle(f, y, 4.3); cabin(L, f, 11, 20.5, 2.1, 0, 2.3, LG, 1.0); cabin(L, f, 13.5, 18.5, 1.8, 2.3, 4.2, LG, .6); mast(L, f, 13, 2.3, 9.5); L.turn(f(24.5, 0, .2), [(1.1, 0), (1.0, 1.2), (0, 1.3)], 12, LG, 'metal', o=L.body); hullno(L, f, .82, -1.2, '105', 1.1, 0x23282b)
    f = hull(L, (-222, -1775.2), (-191.9, -1788.7), y, 3.9, 5.7, AF, NG, 1.5); cradle(f, y, 3.9); cabin(L, f, 8, 18, 1.9, 0, 2.2, NG, .7); cabin(L, f, 13, 17, 1.7, 2.2, 3.9, NG, .3); mast(L, f, 12.2, 2.2, 10.5); gun(L, f, 22.5, .2); hullno(L, f, .8, -1.2, 'P421', 1.15); hull(L, (-218.8, -1782.8), (-201.8, -1789.6), 4.4, 1.0, 2.2, 0x1d5fb0, 0x1d5fb0, .4, deck=0x1d5fb0, sheer=.2)
    f = hull(L, (-169, -1769.6), (-147.6, -1779.4), y, 3.3, 5.1, AF, LG, 1.3); cradle(f, y, 3.3); cabin(L, f, 7, 14.5, 1.7, 0, 2.1, LG, 1.1); mast(L, f, 8.6, 2.1, 7.6); L.turn(f(17, 0, .2), [(.9, 0), (.85, .5), (.5, 1), (0, 1.1)], 12, 0x7f888c, 'metal', o=L.body); hullno(L, f, .78, -1.0, 'P401', 1.0)
    # the research ship Mare, the round green vessel, buoys, anchors
    f = hull(L, (-44.9, -1764.4), (-56.4, -1777.4), 4.7, 3.0, 4.8, 0x20483a, 0x2f6a54, 1.4, deck=0x8a6a45); cradle(f, 4.7, 3.0); cabin(L, f, 4, 10, 1.7, 0, 2.4, W); mast(L, f, 5, 2.4, 7.4, W); hullno(L, f, .8, -1.0, 'MARE', .7)
    c = np.array([-75.2, 0, -1794]); L.turn(c + UP * 4.2, [(3.9, 0), (5.6, 1.1), (5.7, 2.0), (0, 2.0)], 24, [0x274a3c, 0x2f6a54, 0x7c8a80], 'metal', o=L.body); fr = Frame(1, .1, c[0], c[2]); fr.box(L.body, -3.4, 3.4, .4, 3.8, 6.2, 8.3, 0xb8c0b8, 'metal', skip='b'); fr.box(L.det, -2.8, 2.8, .32, .4, 7.1, 8.0, GL, 'glass')
    for x, z, col in ((-51.8, -1744.5, 0x202224), (-51.4, -1740, 0x202224), (-51, -1734, 0xe06a2a), (-280.6, -1776.2, 0x7a4a35), (-276, -1776.4, 0x7a4a35), (-272, -1776.3, 0x7a4a35)): L.turn((x, 4.15, z), [(.7, 0), (1.5, .8), (1.4, 1.7), (.25, 2.6), (.15, 4.0), (0, 4.1)], 12, col, 'metal', o=L.body)
    for x, z in ((-56.6, -1757), (-56, -1752), (-58, -1748)): L.bar((x, 4.3, z), (x + 2.4, 5.6, z + .6), .25, 0x1d1f21, 'metal', L.body); L.bar((x + 2.2, 4.4, z - .9), (x + 2.6, 6.2, z + 2.0), .2, 0x1d1f21, 'metal')
    # the harbour crane on its portal
    K = Frame(1, 0, -139.2, -1805); YE = 0xe3b32a
    for s in (-4.6, 4.6):
        for t in (-4.4, 4.4): L.bar(K(s, t, 4.2), K(s * .42, t * .42, 14), .7, YE, 'metal', L.body)
        L.bar(K(s, -4.4, 5.2), K(s, 4.4, 5.2), .6, YE, 'metal', L.body)
    K.box(L.body, -2.8, 2.8, -2.8, 2.8, 13.6, 14.6, YE, 'metal'); L.turn(K(0, 0, 14.6), [(1.6, 0), (1.6, 1.4)], 14, 0x8a7a40, 'metal'); K.box(L.body, -2.1, 2.1, -4.4, 2.0, 16, 20.6, YE, 'metal'); K.box(L.det, -1.7, 1.7, 1.98, 2.06, 17.6, 19.8, GL, 'glass')
    for g in (-1, 1): L.bar(K(g * 1.4, 1.8, 17), K(g * .35, 24, 33), .3, YE, 'metal'); L.bar(K(g * 1.2, -2, 20.6), K(g * .5, -1, 28), .25, YE, 'metal'); L.bar(K(g * .5, -1, 28), K(g * .35, 24, 33), .1, DK, 'metal')
    for i in range(9): a, b = i / 9, (i + 1) / 9; e = lambda g, k: K(g * (1.4 - 1.05 * k), 1.8 + 22.2 * k, 17 + 16 * k); L.bar(e(1 if i % 2 else -1, a), e(-1 if i % 2 else 1, b), .14, YE, 'metal')
    L.bar(K(0, 24, 33), K(0, 24, 9), .05, DK, 'metal'); L.turn(K(0, 24, 8.2), [(.35, 0), (.35, .8), (0, .8)], 8, YE, 'metal')
    for o in (L.body, L.det): o.T = [tuple(np.array(p, float) - UP * 1.8 for p in t) for t in o.T]     # (all of it was drawn for a quay at 4.25 m: it lies at 2.45)
    # afloat: PVL 106 Maru at the first pier, Valvas at the breakwater's far side, workboats inside it
    f = hull(L, (-216.6, -1827.2), (-215.8, -1863), -1.9, 5.0, 6.4, AF, W, 1.9, stripe=(.6, .68, 0x1f4f9c)); cabin(L, f, 9, 20, 2.2, 0, 2.4, W, .6); cabin(L, f, 13, 19, 1.9, 2.4, 4.4, W, .4); mast(L, f, 12.5, 2.4, 11); gun(L, f, 25.5, .2); hullno(L, f, .82, -1.2, '106', 1.1, 0x23282b)
    f = hull(L, (-38.6, -1957.6), (-36.2, -1903.2), -2.6, 6.6, 11.2, AF, W, 2.5, sheer=1.8, stripe=(.66, .73, 0x1f4f9c), n=18); cabin(L, f, 12, 29, 4.2, 0, 2.7, W); cabin(L, f, 16, 28, 3.6, 2.7, 5.2, W); cabin(L, f, 21, 27.5, 3.2, 5.2, 7.6, W, .5); L.turn(f(17.5, 0, 5.2), [(1.3, 0), (1.15, 3.2), (0, 3.2)], 14, 0xe8ebea, 'metal', o=L.body); mast(L, f, 20, 5.2, 17, 0xd9dcdb); L.bar(f(33.5, 0, .3), f(33.5, 0, 9.5), .4, 0xe3b32a, 'metal', L.body); L.bar(f(33.5, 0, 8.8), f(45, 0, 6.2), .3, 0xe3b32a, 'metal'); hullno(L, f, .85, -1.7, 'VALVAS', 1.1, 0x23282b)
    for a, b, c1, c2 in (((-57.2, -1923), (-56.6, -1908.6), 0x20483a, 0x6a705f), ((-57.6, -1892.6), (-58, -1879.4), 0x3a4a2a, 0x3f86b8)): f = hull(L, a, b, -1.1, 2.4, 4.0, c1, c2, 1.1, deck=0x8a7a5a); cabin(L, f, 3.4, 8, 1.3, 0, 2.2, W); mast(L, f, 3.6, 2.2, 6.5, W)
    # the piers: three broad ones off the quay, three long ones with fingers off the breakwater, and the boats at them
    WD, det = 0xb3a78f, L.det; G = Frame(1, 0)
    def pier(x0, x1, z0, z1, h=.75): G.box(L.body, x0, x1, z0, z1, -.3, h, 0x8f8a7e, 'concrete', top=(WD, 'slab'), skip='b')
    for x, z0, z1 in ((-210.4, -1863.6, -1826), (-181.4, -1862.4, -1823), (-152.2, -1860.4, -1822)): pier(x - 2.9, x + 2.9, z0, z1); G.box(L.body, x - 1, x + 1, z1, -1814.2, 1.3, 1.5, 0x9aa1a4, 'metal')
    rnd = np.random.RandomState(5)
    def yacht(x, z, g, l):  # bow away from the pier
        c = [(0xf3f4f2, 0xf3f4f2), (0xf3f4f2, 0x1f4a86), (0xf3f4f2, 0x8a2430), (0xf3f4f2, 0x2a3036)][rnd.choice(4, p=[.6, .2, .1, .1])]; f = hull(L, (x, z), (x + rnd.uniform(-.2, .2), z + g * l), -.35, 1.35, l * .31, c[1], c[0], .55, deck=0xd9d2c0, sheer=.25, stern=.7, o=det, n=6); cabin(L, f, l * .3, l * .62, l * .09, 0, .5, c[0], .5, win=False, o=det)
        if rnd.rand() < .82: L.bar(f(l * .58, 0, .4), f(l * .58, 0, l * 1.25), .1, 0xd9dcdb, 'metal'); L.bar(f(l * .58, 0, 1.5), f(l * .14, 0, 1.4), .16, (0x23466f, 0xe9e6dc, 0x7a2a2a)[rnd.randint(3)], 'flat')
    for zc, x0, xe, w0, w1 in ((-1862.6, -124.6, -56, -1876, -1846.4), (-1903.6, -122.8, -55.6, -1918, -1894), (-1949.2, -124, -54.6, -1962, -1940)):
        pier(x0, xe, zc - 1.3, zc + 1.3); pier(x0 - 3, x0, w0, w1)
        for x in np.arange(x0 + 4.6, xe - 5, 8.6):
            for g in (1, -1):
                G.box(det, x - .3, x + .3, min(zc + g * 1.3, zc + g * 10.5), max(zc + g * 1.3, zc + g * 10.5), .1, .55, WD, 'slab', skip='b')
                for k in (2.3, 6.1):
                    if rnd.rand() < .78: yacht(x + k, zc + g * 2.2, g, rnd.uniform(6.8, 9.6))
    return L
def eestilipud():
    # the row of Estonian flags along the memorial's car park by Pirita tee (Martin, 23 Dec 2026). The line and its ends: the poles and their shadows on the 2023 orthophoto; one every 7 m is a guess
    A, B = np.array([4043.2, -2326.5]), np.array([4101.6, -2420.8]); N = 17; L = LM('eestilipud', Polygon([(4042, -2326), (4044, -2325), (4102, -2421), (4100, -2422)]), None); L.nocut = True
    Y = json.load(open(os.path.join(HERE, 'flags-y.json')))
    for i in range(N):
        x, z = A + (B - A) * i / (N - 1); g = float(np.interp(i / (N - 1), np.linspace(0, 1, len(Y)), Y)); L.turn((x, g - .3, z), [(.1, 0), (.05, 9.6)], 8, 0xf0f1ef, 'metal', o=L.body); L.turn((x, g + 9.3, z), [(0, 0), (.11, .1), (0, .22)], 8, 0xd9b25e, 'metal'); L.turn((x, g - .2, z), [(.32, 0), (.32, .4), (0, .4)], 10, 0xa8a59c, 'concrete')
        L.flag(x, z, g + 9.2, 2.6)
    return L
ALL = dict(perroonid=perroonid, virukeskus=virukeskus, kaubamaja=kaubamaja, euroopamaja=euroopamaja, lennulaevad=lennulaevad, eestilipud=eestilipud)
