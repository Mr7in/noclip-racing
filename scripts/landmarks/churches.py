# The churches (Martin, 26 Dec 2026): every church and chapel of the map. Shape: the map's own block (LOD2) with every tower, helm, dome and spire drawn
# anew, since the block has them as lumps or cut short; heights, widths and windows are read off elevation sheets of the photo model
# (scripts/landmarks/elev.py), S and y as everywhere in here. Outlines: scripts/landmarks/churches.json (OSM). Notes: .claude/rules/places/churches.md
import os, json, math
import numpy as np
from build import *
CH = {q['id']: q for q in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/churches.json'))}
R = math.radians; rng = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]
GLASS, LEAD, GOLD, BLACK = 0x2a3036, 0x6d675b, 0xd8a93a, 0x2b2926
def ctr(a, S1, S2): c, s = math.cos(R(a)), math.sin(R(a)); return S1 * c - S2 * s, -S1 * s - S2 * c  # the axis seen at S1 from heading a and at S2 from a + 90 -> x, z
def many(L, c, a, P, col, kind='metal', n=8, o=None):  # an n-sided body with a flat side to heading a; P = ( half width over the flats, y )
    L.turn((c[0], 0, c[1]), [(w / math.cos(math.pi / n), y) for w, y in P], n, col, kind, o=o or L.body, turn=R(a) + math.pi / n)
def frame(c, a, d=0):  # put( r, h, e ) on the side facing heading a, d in front of the axis
    n = np.array([math.sin(R(a)), 0, math.cos(R(a))]); t = np.array([n[2], 0, -n[0]]); p = np.array([c[0], 0, c[1]]) + n * d
    return (lambda r, h, e=0: p + t * r + np.array([0, h, 0]) + n * e), n, t
def lantern(L, c, a, w, y0, y1, hw, hy, hh, col, n=8, top='round', th=.22, kind='metal'):  # n walls with an arch through each: one sees the sky through it
    hs = w * math.tan(math.pi / n)
    for i in range(n):
        put, m, t = frame(c, a + 360 * i / n, w); A, B = put(-hs, 0), put(hs, 0)
        L.wall((A[0], A[2]), (B[0], B[2]), th, [(0, y0), (2 * hs, y0), (2 * hs, y1), (0, y1)], [L.arch(hs, hy, hw, hh, top)], col, kind)
def crossgable(L, c, a, w, ye, yp, wall, wkind, roof, rkind='metal', over=.3):  # a square tower's four gables and the roof between them
    for i in range(4):
        put, n, t = frame(c, a + 90 * i, w); L.body.poly([put(-w, ye), put(w, ye), put(0, yp)], n, wall, wkind)
        W = w + over; F, _, _ = frame(c, a + 90 * i, W); k = (yp - ye) / w; e, p, m = ye - over * k + .12, yp + .12, np.array([c[0], yp + .12, c[1]])
        for s in (-1, 1): q = np.cross(F(0, p) - m, F(s * W, e) - m); q /= np.linalg.norm(q); L.body.tri(m, F(0, p), F(s * W, e), q if q[1] > 0 else -q, roof, rkind)
        for s in (-1, 1): L.det.poly([F(0, p - .45), F(s * W, e - .45), F(s * W, e), F(0, p)], n, 0xd9d3c6, 'plaster')
def gable(L, c, a, w, y0, ye, yp, d0, d1, wall, roof, wkind='plaster', rkind='metal', over=.15, o=None):  # a gabled block facing a, from d0 to d1 in front of the axis
    o = o or L.body; put, n, t = frame(c, a, 0); h = w / 2
    o.poly([put(-h, y0, d1), put(h, y0, d1), put(h, ye, d1), put(0, yp, d1), put(-h, ye, d1)], n, wall, wkind)
    for s in (-1, 1):
        o.poly([put(s * h, y0, d0), put(s * h, y0, d1), put(s * h, ye, d1), put(s * h, ye, d0)], t * s, wall, wkind); m = np.array([0, h, 0]) + t * s * (yp - ye); m /= np.linalg.norm(m)
        k = (yp - ye) / h; o.poly([put(0, yp + .06, d0), put(0, yp + .06, d1 + over), put(s * (h + over), ye - over * k + .06, d1 + over), put(s * (h + over), ye - over * k + .06, d0)], m, roof, rkind)
def dome(L, c, r, y0, h, col, n=16, onion=0, kind='metal'):  # half a ball, or with onion: a belly wider than its foot and drawn out to a point
    if onion: P = [(r * k, y0 + h * v) for k, v in ((1, 0), (1 + onion * .7, .1), (1 + onion, .22), (1 + onion * .7, .36), (.86, .5), (.56, .64), (.3, .76), (.14, .88), (.05, 1))]
    else: P = [(r * math.cos(q), y0 + h * math.sin(q)) for q in [i * math.pi / 12 for i in range(6)]] + [(.02, y0 + h)]
    L.turn((c[0], 0, c[1]), P, n, col, kind, o=L.body)
def cross(L, c, y, h, a=0, col=GOLD, ball=.0, w=.09, orth=False):  # on a point: a ball, a cross facing a; orth: the three bars of the Russian one
    put, n, t = frame(c, a); L.bar(put(0, y - .3), put(0, y + h), w, col)
    if ball: L.turn((c[0], y + ball * .7, c[1]), [(0, -ball), (ball * .87, -ball * .5), (ball, 0), (ball * .87, ball * .5), (0, ball)], 8, col, 'flat')
    L.bar(put(-h * .27, y + h * .66), put(h * .27, y + h * .66), w, col)
    if orth: L.bar(put(-h * .14, y + h * .84), put(h * .14, y + h * .84), w, col); L.bar(put(-h * .17, y + h * .42), put(h * .17, y + h * .3), w, col)
def vane(L, c, y, h, a=0, ball=.45):  # a gilded ball and a weather vane
    put, n, t = frame(c, a); L.bar(put(0, y - .3), put(0, y + h), .1, 0x4a4a40); L.turn((c[0], y + .3, c[1]), [(0, -ball), (ball * .87, -ball * .5), (ball, 0), (ball * .87, ball * .5), (0, ball)], 8, GOLD, 'flat')
    for s in (-1, 1): L.det.poly([put(-.3, y + h * .62), put(1.3, y + h * .7), put(1.1, y + h * .9), put(-.3, y + h * .86)], n * s, GOLD, 'flat')
def disc(L, F, r, d, col, kind='plaster', n=16, dy=0): L.flatpoly(F, [(r * math.sin(-i / n * 2 * math.pi), dy + r * math.cos(i / n * 2 * math.pi)) for i in range(n)], d, col, kind)
def clock(L, a, S, y, r, face=0x23282b, hand=GOLD, rim=GOLD, F=None, h=(-50, 70)):
    F = F or L.at(a, S, y, 0, r, r)
    if not F: return
    disc(L, F, r * 1.12, .1, rim); disc(L, F, r, .14, face, 'flat')
    for i in range(12): q = i * math.pi / 6; u = np.array([math.sin(q), math.cos(q)]); v = np.array([u[1], -u[0]]) * r * .045; L.flatpoly(F, [tuple(u * r * .74 - v), tuple(u * r * .92 - v), tuple(u * r * .92 + v), tuple(u * r * .74 + v)][::-1], .17, hand, 'flat')
    for q, l in zip(h, (.5, .72)): u = np.array([math.sin(R(q)), math.cos(R(q))]); v = np.array([u[1], -u[0]]) * r * .05; L.flatpoly(F, [tuple(-u * r * .1 - v), tuple(u * r * l - v), tuple(u * r * l + v), tuple(-u * r * .1 + v)][::-1], .19, hand, 'flat')
def rose(L, a, S, y, r, glass=0x86b4bf, rim=0x8f8576, n=12, F=None, kind='glass'):
    F = F or L.at(a, S, y, 0, r, r)
    if not F: return
    disc(L, F, r * 1.2, .06, rim, 'stone', 20); disc(L, F, r, .1, glass, kind, 20); disc(L, F, r * .24, .16, rim)
    for i in range(n): q = i * 2 * math.pi / n; u = np.array([math.sin(q), math.cos(q)]); v = np.array([u[1], -u[0]]) * .05; L.flatpoly(F, [tuple(u * r * .2 - v), tuple(u * r - v), tuple(u * r + v), tuple(u * r * .2 + v)][::-1], .14, rim)
def skin(wall, roof, rkind='metal', wkind='plaster', drop=(), at=None, k=.25, plinth=None):  # drop: ( axis, heading, half width, y ): what stands there over y goes, a tower's top is drawn anew
    dr = [(np.array([c[0], c[1]]), math.sin(R(a)), math.cos(R(a)), w, y) for c, a, w, y in drop]
    def f(m, n, c, t):
        for o, s, q, w, y in dr:
            d = np.array([m[0], m[2]]) - o
            if m[1] > y and abs(d[0] * q - d[1] * s) < w and abs(d[0] * s + d[1] * q) < w: return None
        g = at(m, n) if at else None
        if g: return g
        if n[1] > k: return roof, rkind
        if plinth and m[1] < plinth[0]: return plinth[1], plinth[2]
        return wall, wkind
    return f
def start(id, osm, sk, split=(), foot=0, grow=.6, frac=.6, photo=False): return LM(id, Polygon(CH[osm]['p']).buffer(grow, join_style=2).simplify(.2), sk, foot=foot, split=split, frac=frac, photo=photo)

def kaarli():
    a, ST, GR, RF = 22, 0xb9ad9c, 0x8fb3a0, 0x5b4a44; T = [ctr(a, -273.2, -483.95), ctr(a, -273.2, -467)]; w = 4.12
    L = start('kaarli', 'w26899910', skin(ST, GR, wkind='stone', drop=[(c, a, w + .7, 65) for c in T], at=lambda m, n: (0x9d9587, 'stone') if m[1] < 31 and n[1] > .25 else None), split=(65,), foot=24)
    wn = dict(top='round', bars=(3, 5), sur=0xcfc6b8, surw=.22, bar=0xd8d4ca, frame=0x9a9184, glass=GLASS)
    for c in T:
        crossgable(L, c, a, w, 65, 68.1, ST, 'stone', 0x7f9c8d); many(L, c, a, [(2.75, 67.2), (2.5, 68.6), (1.9, 73.6), (0, 88.2)], RF)
        for i in range(4): gable(L, c, a + 90 * i, .8, 72.6, 73.7, 74.5, 1, 2.35, RF, 0x6d5a52)
        cross(L, c, 87.6, 4.2, a + 90, 0x3a3330, ball=.32, w=.16)
        for i in range(4):
            h = a + 90 * i; F = frame(c, h, w)
            for q in (-1, 1): L.box(F, q * (w - .45), 53.2, .9, 11.6, .22, 0xc4b9a9, 'stone')
            L.flatpoly(F, L.arch(0, 57.4, 2.5, 7.9, 'round'), .05, 0xcfc6b8, 'stone'); L.flatpoly(F, L.arch(0, 57.6, 1.75, 7.1, 'round'), .1, 0xb98a3c); L.flatpoly(F, [(-.87, 57.6), (.87, 57.6), (.87, 58.7), (-.87, 58.7)], .12, BLACK, 'flat')
            for y in np.arange(59.4, 63.6, .6): L.flatpoly(F, [(-.8, y), (.8, y), (.8, y + .12), (-.8, y + .12)], .13, 0x7d5a26)
            for y, H, D in ((44.8, .6, .35), (46.9, .3, .2), (52.8, .5, .35), (56.8, .3, .2), (64.6, .4, .3)):
                if y > 53 or i in (1, 3, 0 if c is T[0] else 2) or 1: L.box(F, 0, y, 2 * w + 2 * D, H, D, 0xcac0b1, 'stone')
            if i != (2 if c is T[0] else 0) or 1:
                L.flatpoly(F, L.arch(0, 48.4, 1.5, 3.9, 'round'), .05, 0xcfc6b8, 'stone'); L.flatpoly(F, L.arch(0, 48.6, .95, 3.4, 'round'), .1, BLACK, 'flat')
                for x in (-.45, .45): L.flatpoly(F, L.arch(x, 45.8, .5, .9, 'round'), .1, BLACK, 'flat')
    # the west front: portal, rose, the arcade up the gable; slits of the towers
    L.win(292, [466.9, 483.8], 41, .6, 1.8, 'round', bars=(1, 1), sur=0xcfc6b8); L.win(292, [466.9, 483.8], 36, .6, 2, 'round', bars=(1, 1), sur=0xcfc6b8); L.win(292, [466.9, 483.8], 30.8, .7, 2, 'round', bars=(1, 1), sur=0xcfc6b8)
    for h, S in ((22, -273.2), (202, 273.2)): L.win(h, S, 41, .6, 1.8, 'round', bars=(1, 1), sur=0xcfc6b8); L.win(h, S, 36, .6, 2, 'round', bars=(1, 1), sur=0xcfc6b8); L.win(h, S, 30.8, .7, 2, 'round', bars=(1, 1), sur=0xcfc6b8)
    rose(L, 292, 475.35, 43.9, 2.05); F = L.at(292, 475.35, 33.5, 0, 4, 8)
    if F: G = (lambda r, k, e=0: F[0](r, k - 33.5, e), *F[1:]); L.flatpoly(G, L.arch(0, 29, 5, 9.4, 'round'), .05, 0xcfc6b8, 'stone'); L.flatpoly(G, L.arch(0, 29, 4, 8.8, 'round'), .1, 0x8f8576, 'stone'); L.flatpoly(G, L.arch(0, 29, 3.1, 8.3, 'round'), .15, 0x7c4c2a); L.flatpoly(G, L.arch(0, 35.5, 2.7, 1.6, 'round'), .19, 0x86a4b0, 'glass'); [L.flatpoly(G, [(x - .03, 29.2), (x + .03, 29.2), (x + .03, 35.2), (x - .03, 35.2)], .19, 0x4a2c18) for x in (-1.5, -.75, 0, .75, 1.5)]
    for i in range(-4, 5): L.panel(292, 475.35 + i * .78, 47.9 - abs(i) * .55 + .6, .42, 1.7, 0x5d554a, top='round')
    for h, sg in ((22, -1), (202, 1)):
        c = sg * 243.5; W = [sg * v for v in (267.7, 263, 258.4, 251, 235.8, 228.3)]
        L.win(h, W, 36, 1.45, 5.1, **wn); L.win(h, sg * 243.5, 36, 1.9, 7.6, **{**wn, 'bars': (3, 7)}); L.win(h, [c - 2.55, c + 2.55], 36, 1.4, 5.2, **wn)
        for S in W: rose(L, h, S, 32.1, .62, 0x39434a, n=4)
        for i in range(-6, 7): L.panel(h, c + i * 1.05, 50.2 - abs(i) * .66, .5, 1.5, 0x5d554a, top='round')
        L.panel(h, c, 29.2, 2, 4.8, 0x8a3b34, top='flat', d=.1); L.band(h, sg * 268.5 if sg < 0 else 225, -225 if sg < 0 else 268.5, 44.5, .55, .3, 0xcac0b1, 'stone', step=1.5); L.band(h, -268.5 if sg < 0 else 225, -225 if sg < 0 else 268.5, 34.9, .3, .16, 0xcac0b1, 'stone', step=1.5)
        F = L.at(h, c, 48.6)
        if F: L.bar(F[0](0, -.8, .2), F[0](0, .8, .2), .16, GOLD); L.bar(F[0](-.5, .25, .2), F[0](.5, .25, .2), .16, GOLD)
    L.win(292, [459.8, 490.6], 36, 1.5, 5.1, **wn); L.win(112, [-491, -459.6], 36, 1.4, 5.1, **wn)
    L.win(112, [-481.4, -479.9], 30.6, .8, 2.6, 'round', bars=(2, 3), sur=0xcfc6b8); [rose(L, 112, S, 40.8, .8, 0x39434a, n=6) for S in (-475.6, -469.8, -481)]
    L.panel(112, -475.6, 29.6, 1.8, 3.4, 0x5a3a26, top='round', d=.1)
    return L

def toomkirik():
    a, W, RF, CU = -1.1, 0xecebe5, 0x6f6c62, 0x474441; c = ctr(a, -79.6, 33.3)
    at = lambda m, n: ((0x7fae98, 'metal') if n[1] > .25 and m[0] > -49.3 and m[1] > 57.3 and m[2] > -40.5 else None)
    L = start('toomkirik', 'w26902813', skin(W, RF, drop=[(c, a, 7.6, 79)], at=at), split=(79,), foot=46)
    many(L, c, a, [(6.75, 78.9), (6.75, 79.3), (5.1, 80.3), (5.35, 81.6), (5.55, 83), (5.3, 84.2), (4.2, 85.2), (3.4, 86), (3.25, 88.6), (3.5, 88.8), (3.5, 89.2)], CU)
    lantern(L, c, a, 3.2, 89.2, 94.6, 1.35, 89.9, 3.6, CU); many(L, c, a, [(1, 89.2), (1, 94.6)], 0x3f2d27)
    many(L, c, a, [(3.55, 94.6), (3.6, 95.1), (2.75, 95.6), (2.7, 97.6), (2.9, 97.9), (2.5, 98.9), (1.65, 99.7), (1.5, 100.4)], CU); many(L, c, a, [(1.5, 100.4), (0, 112.3)], 0x66756e); vane(L, c, 111.6, 3.6, a)
    for i in range(4):
        h = a + 90 * i; F = frame(c, h, 0); S = c[0] * math.cos(R(h)) - c[1] * math.sin(R(h))
        L.hole(h, [S - 3, S + 3], 74.2, 1.25, 2.5, 'round', sur=0xdad7ce, surw=.15); L.band(h, S - 6, S + 6, 77.6, .28, .18, 0xdedbd2, step=2); L.band(h, S - 6.2, S + 6.2, 78.6, .45, .35, 0xe3e0d8, step=2)
        g = L.at(h, S, 77.5, 0, 2, 2)
        if g: clock(L, h, S, 78.1, 1.35, F=(lambda r, k, e=0, g=g: g[0](r, k + .6, e + .32), *g[1:])); L.box((lambda r, k, e=0, g=g: g[0](r, k - 77.5, e), *g[1:]), 0, 77.9, 3.3, 1.7, .28, W)
    g = dict(top='point', bars=(3, 5), sur=0xd9d6cc, surw=.2, bar=0x7d776a, frame=LEAD, glass=GLASS)
    L.win(a, [-70.1, -62.2, -54.2], 65.7, 1.15, 2.6, **{**g, 'bars': (2, 2)}); L.win(a, [-71, -54], 55.4, 1.6, 3.1, **g); L.win(a, [-73.5, -70.5, -58, -55.2], 48.8, 1.2, 1.9, 'flat', bars=(2, 2), sur=0xd9d6cc); L.win(a, [-65.6, -64.6, -61.9, -60.9], 55.2, .7, .9, 'flat', bars=(1, 1), sur=0xd9d6cc)
    L.hole(a, -63.3, 46.9, 2.4, 3.6, 'point', col=0x4a3828, sur=0xcfcabd, surw=.35); L.win(a, [-45, -40], 50.4, 1.7, 6.2, **g); L.win(a, -35.2, 50.4, 1.7, 6.2, **g); L.win(a, -31, 50.6, 1.3, 5.6, **g)
    e = a + 90; L.win(e, 21.6, 50.2, 1.9, 7, **g); L.win(e, [26.4, 37], 50.6, 1.3, 5.8, **g); L.win(e, 31.6, 50.6, 1.9, 6, **g); L.win(e, 42, 49.4, 1.5, 3.8, **g); L.win(e, 50.4, 47.8, 1.5, 4.2, **g)
    n = a + 180; L.win(n, 34.2, 49.8, 1.8, 6.4, **g); L.win(n, [39.7, 45.3], 49, 1.2, 3.6, **g); L.win(n, 53, 49.8, 1.8, 7.8, **g); L.win(n, 70, 49.6, 1.9, 8.2, **g); L.win(n, 78.5, 52, 1.6, 6.2, **g); L.win(n, [53.7, 61.7, 69.4], 65.6, 1.15, 2.6, **{**g, 'bars': (2, 2)})
    w = a + 270; L.win(w, -31.4, 70.4, 1, 1.8, 'flat', bars=(2, 2), sur=0xd9d6cc); L.panel(w, -33.3, 63.6, 2.2, 3.8, 0xcfd2d2, top='round'); L.win(w, -15.1, 51, 1.3, 4.6, **g)
    # the turret with the sanctus bell on the nave's east gable
    q = ctr(a, -49.7, 31.9); many(L, q, a, [(1.05, 70), (1.05, 76)], W, 'plaster'); lantern(L, q, a, 1.25, 76, 78.9, .6, 76.5, 1.9, 0x3c3a36); many(L, q, a, [(1.4, 78.9), (1.4, 79.1), (.9, 79.6), (.6, 80.4), (0, 81.6)], 0x5a5a50); cross(L, q, 81.2, 1.4, a, ball=.16, w=.06)
    return L

def niguliste_helm(L):  # called by specs.py
    a, CU, HI = -7.1, 0x434946, 0x525b56; c = ctr(a, 135.35, -75.25)
    many(L, c, a, [(8.15, 75.2), (8.15, 75.6), (7.3, 76.6), (6.6, 78.4), (5.9, 80.4), (4.9, 82), (4, 83.2)], CU, n=4)
    for i in range(4):
        gable(L, c, a + 90 * i, 8.6, 75.8, 79.9, 82.7, 2.5, 7.45, CU, HI, 'metal'); F = frame(c, a + 90 * i, 7.45); disc(L, F, 1.75, .12, HI, 'metal', dy=78.7); disc(L, F, 1.4, .16, 0x3c4c46, 'metal', dy=78.7)
        for s in (-1, 1): disc(L, (lambda r, h, e=0, s=s, F=F: F[0](r + s * 3.7, h, e), *F[1:]), .75, .2, HI, 'metal', 10, dy=76.7)
    many(L, c, a, [(3.95, 82.6), (3.9, 86.4), (4.1, 86.6), (4.1, 87), (3.6, 87.2), (3.6, 88.8)], CU); lantern(L, c, a, 3.6, 88.8, 94, 1.5, 89.3, 3.6, CU)
    many(L, c, a, [(3.75, 94), (3.8, 94.5), (3.6, 95.6), (3.3, 96.3), (2.7, 97.4), (2.6, 99)], CU); lantern(L, c, a, 2.55, 99, 103.4, 1.05, 99.4, 3.1, CU)
    many(L, c, a, [(2.7, 103.4), (2.75, 103.9), (2.1, 104.5), (1.75, 105.2), (2.05, 106.2), (2.1, 107), (1.75, 108), (1.35, 109.4)], CU); many(L, c, a, [(1.35, 109.4), (0, 122.2)], 0x76836c)
    many(L, c, a, [(2.9, 88.8), (0, 88.9)], HI); many(L, c, a, [(2, 99), (0, 99.1)], HI)
    vane(L, c, 121.6, 4, a)

def pyhavaimu():
    a, W, CU = 26.6, 0xecebe6, 0x5f5049; c = ctr(a, 338.3, -5.7)
    L = start('pyhavaimu', 'w28131871', skin(W, 0xb9704a, 'tiles', drop=[(c, a, 2.9, 34)]), split=(34,), foot=12)
    many(L, c, a, [(2.35, 26), (2.35, 46.2)], W, 'plaster'); many(L, c, a, [(2.45, 46.1), (2.3, 46.5), (2.25, 48), (1.7, 48.9), (1.55, 49.4), (1.5, 50.9)], CU); lantern(L, c, a, 1.48, 50.9, 53.7, .75, 51.2, 2.1, CU, th=.15); many(L, c, a, [(.5, 50.9), (.5, 53.7)], 0x3a302c)
    many(L, c, a, [(1.65, 53.7), (1.65, 54), (1, 54.6), (.95, 57.4)], CU); lantern(L, c, a, .95, 57.4, 59.2, .5, 57.6, 1.4, CU, th=.1); many(L, c, a, [(1.1, 59.2), (1.1, 59.5), (.7, 60.2), (.4, 61.2), (0, 64.6)], 0x7fa89c); cross(L, c, 64.2, 2.2, a, ball=.2, w=.07)
    for i in range(8): F = frame(c, a + 45 * i, 2.35); L.flatpoly(F, [(-.25, 39.8), (.25, 39.8), (.25, 40.6), (-.25, 40.6)], .05, BLACK, 'flat')
    F = frame(c, a + 270, 2.35); [L.flatpoly(F, [(-.2, y), (.2, y), (.2, y + .5), (-.2, y + .5)], .05, BLACK, 'flat') for y in (27.6, 30.2, 32.8, 35.4, 37.9)]
    G = L.at(a + 270, 9.5, 24)  # the stepped west gable
    if G:
        put, n, t = G
        for k in range(6):
            for s in (-1, 1): y = 34.2 - 1.32 * k; L.box((lambda r, h, e=0: put(r, h - 24, e - .9), n, t), 5.6 - 9.5 + s * (2.9 + 1.02 * k), y - 4, 1.04, 4, 1, W, o=L.body)
        L.panel(a + 270, [5.6 + s * (2.9 + 1.02 * k) for k in (1, 3) for s in (-1, 1)], 20.5, .7, 7, 0xdad8d0, top='point')
    g = dict(top='point', bars=(3, 4), sur=0xd9d6cc, surw=.18, bar=0x7d776a, frame=LEAD, glass=GLASS)
    L.win(a, [341.5, 348.8, 355.8, 363, 370.3], 19.6, 1.7, 3.8, **g); L.win(a, 363.2, 15.8, 1.3, 2.4, **g); L.hole(a, 343.8, 15.6, 1.7, 3.2, 'round', col=0x4a3828, sur=0xcfcabd); L.win(a, [378, 383], 18.4, 1.5, 3.4, **g)
    n = a + 180; L.win(n, [-369.4, -361.8, -354.6, -347.6], 19.4, 1.7, 3.9, **g); L.hole(n, -342.4, 15.6, 2.3, 4.6, 'point', col=0x4a3222, sur=0xcfcabd, surw=.4); L.win(n, -338, 16.6, .8, 2, 'round', bars=(1, 1), sur=0xcfcabd)
    F = L.at(n, -338.2, 22, 0, 3, 3)
    if F: L.flatpoly(F, [(-1.55, -1.7), (1.55, -1.7), (1.55, 1.7), (-1.55, 1.7)], .1, 0x2f4a63); clock(L, n, -338.2, 22, 1.2, face=0xe9e2cc, hand=0x2a2a2a, F=(lambda r, h, e=0: F[0](r, h, e + .1), *F[1:]))
    L.win(a + 90, [-8.4, -1.5], 19.6, 1.8, 3.4, **g); L.hole(a + 90, [-4.3, -1.8], 30, .5, .8, 'flat')
    return L

def issanda():
    a, W, TQ, BR = 18, 0xeedfb6, 0x9ac4c1, 0x57443d; c = ctr(a, 272.5, 251.2); d = ctr(a, 291, 259.8); wh = 0xf4f1e8
    L = start('issanda', 'w26889132', skin(W, TQ, drop=[(c, a, 3.9, 40), (d, a, 6.6, 35.6)]), split=(35.6, 40))
    many(L, c, a, [(3.15, 28), (3.15, 40.2)], W, 'plaster'); many(L, c, a, [(3.35, 40), (3.35, 40.4), (2.9, 41), (3.05, 42.4), (2.8, 43.6), (1.9, 44.8), (1.65, 45.6), (1.65, 47.2)], BR); lantern(L, c, a, 1.6, 47.2, 49.8, .8, 47.4, 2.1, wh, th=.15, kind='plaster'); many(L, c, a, [(.6, 47.2), (.6, 49.8)], 0x3a302c)
    many(L, c, a, [(1.9, 49.8), (1.9, 50.2), (1, 51.2), (.85, 51.6), (.85, 52.6), (.6, 53), (.68, 54), (.5, 55), (0, 56.4)], BR); cross(L, c, 56, 2.6, a, ball=.28, w=.09, orth=True)
    for i in range(8):
        F = frame(c, a + 45 * i, 3.15); L.flatpoly(F, L.arch(0, 36.8, 1.1, 2.5, 'round'), .05, wh); L.flatpoly(F, L.arch(0, 36.95, .8, 2.2, 'round'), .09, 0x4f6a78, 'glass'); disc(L, F, .1, .2, GOLD, dy=40)
        if i % 2 == 0: gable(L, c, a + 45 * i, .9, 42.8, 43.7, 44.3, 1.4, 3.1, wh, BR)
        F = frame(d, a + 45 * i, 5.7); L.flatpoly(F, L.arch(0, 35.9, 1.9, 3.4, 'round'), .06, wh); L.flatpoly(F, L.arch(0, 36.05, 1.5, 3, 'round'), .1, GLASS, 'glass'); [L.flatpoly(F, [(x - .03, 36), (x + .03, 36), (x + .03, 38.8), (x - .03, 38.8)], .14, wh) for x in (-.36, 0, .36)]; [L.flatpoly(F, [(-.72, y), (.72, y), (.72, y + .06), (-.72, y + .06)], .14, wh) for y in (36.8, 37.6)]
    many(L, d, a, [(5.7, 35), (5.7, 39.6)], 0x4c3b35); many(L, d, a, [(6, 39.6), (6, 40), (5.3, 40.3)], wh, 'plaster'); dome(L, d, 5.1, 40.2, 5.3, 0x705a55); many(L, d, a, [(.55, 45.2), (.4, 45.9), (.55, 46.3), (0, 47)], 0x705a55); cross(L, d, 46.8, 2, a, ball=.3, w=.08, orth=True)
    g = dict(top='round', bars=(4, 10), sur=wh, surw=.2, bar=wh, frame=wh, glass=GLASS)
    L.win(a, [283.9, 292.3, 300.7], 18.9, 1.9, 8.2, **g); L.win(a, 276.3, 23.6, 1.6, 3.3, **{**g, 'bars': (3, 4)}); L.win(a + 90, [255.2, 263.7], 18.6, 1.9, 8.2, **g); L.win(a + 180, [-293.6, -285.2], 18.8, 1.9, 8.3, **g); L.win(a + 180, -276.8, 23.6, 1.8, 3.5, **{**g, 'bars': (3, 4)}); L.panel(a + 180, -276.8, 16.8, 2.4, 4.8, 0x8a8f88, d=.1)
    L.band(a, 280, 306, 29, .5, .35, wh, step=1.5); L.band(a + 180, -307, -276, 29, .5, .35, wh, step=1.5); L.pil(a, [288.2, 296.8], 16.5, 1.7, 9.6, 1, W); L.pil(a + 90, [250.8, 259.4, 267.9], 16.5, 1.7, 9.6, .9, W)
    return L


def nevski():
    a, W, BR, RF, DM, wh = 20, 0xe9ddd7, 0xa3684c, 0x6c6864, 0x413f40, 0xf5f2ec; c = ctr(a, -80.2, -91)
    L = start('nevski', 'w26899255', skin(W, RF, drop=[(c, a, 19, 64.2)], plinth=(46, 0x85766a, 'stone')), split=(46, 64.2), foot=43)
    many(L, c, a, [(13, 64), (13, 64.3), (7, 66.6)], RF, n=4); many(L, c, a, [(5.6, 64.3), (5.6, 72.6)], W, 'plaster')
    many(L, c, a, [(6, 72.4), (6, 72.8), (5.2, 73.8)], RF); many(L, c, a, [(5.2, 73.6), (5.2, 81.4), (5.6, 81.8), (5.6, 82.3)], wh, 'plaster', n=16); dome(L, c, 5.55, 82.3, 6.4, DM); many(L, c, a, [(1.3, 88.2), (1.15, 89.6), (1.5, 90), (.75, 91.6), (0, 92.6)], DM); cross(L, c, 92.4, 3.6, a, ball=.5, w=.14, orth=True)
    for i in range(8):
        F = frame(c, a + 45 * i, 5.6)
        for x in (-1.15, 1.15): L.flatpoly(F, L.arch(x, 67.6, 1.9, 4.4, 'round'), .05, wh); L.flatpoly(F, L.arch(x, 67.9, 1.3, 3.8, 'round'), .1, GLASS, 'glass')
        L.box(F, 0, 66.6, 4.7, .5, .15, BR); L.box(F, 0, 72, 4.9, .4, .3, wh); F = frame(c, a + 45 * i, 5.2); L.flatpoly(F, L.arch(0, 74.8, 1.5, 5.4, 'round'), .14, wh); L.flatpoly(F, L.arch(0, 75, .95, 5, 'round'), .18, GLASS, 'glass'); F = frame(c, a + 45 * i + 22.5, 5.2); L.flatpoly(F, [(-.5, 75), (.5, 75), (.5, 79.8), (-.5, 79.8)], .12, BR)
    for S1 in (-8.65, 8.65):
        for S2 in (-8.65, 8.65):
            t = ctr(a, -80.2 + S1, -91 + S2); many(L, t, a, [(3.25, 64.2), (3.25, 69.2)], wh, 'plaster'); lantern(L, t, a, 3.25, 69.2, 74, 1.4, 69.5, 3.4, wh, kind='plaster', th=.3); many(L, t, a, [(1.3, 69.2), (1.3, 74)], 0x4a3d36); many(L, t, a, [(3.5, 74), (3.5, 74.8)], wh, 'plaster')
            dome(L, t, 3.35, 74.8, 4.3, DM, n=12); many(L, t, a, [(.8, 78.9), (.7, 80), (.45, 81.6), (0, 83)], DM); cross(L, t, 82.8, 2.8, a, ball=.32, w=.1, orth=True)
            for i in range(8): gable(L, t, a + 45 * i, 2.6, 64.3, 65.1, 66.8, 2.6, 3.7, wh, RF); F = frame(t, a + 45 * i, 3.25); L.box(F, 0, 67.4, 2.7, .45, .06, BR); L.box(F, 0, 68.4, 2.7, .3, .1, BR)
    for h, C, D in ((20, -80.2, 14.35), (110, -91, 17.8), (200, 80.2, 15.75), (290, 91, 17.85)):  # D: how far the middle bay stands out
        gable(L, c, h, 11.6, 63.4, 64.4, 68.4, 5, D, wh, RF, over=.4); F = frame(c, h, D); L.flatpoly(F, L.arch(0, 64.2, 6.4, 2.6, 'seg'), .05, BR); L.flatpoly(F, L.arch(0, 64.4, 4.6, 2.1, 'seg'), .09, 0xd0a044)
        for o in (-8.7, 8.7):
            L.panel(h, C + o, 55, 3.4, 7.2, BR); L.win(h, C + o, 56.2, 1.15, 4.3, 'round', bars=(2, 5), sur=wh, surw=.45, bar=0x555, d=.34); L.panel(h, C + o, 47.6, 3, 4.6, BR); L.win(h, C + o, 48.2, 1.15, 2.9, 'round', bars=(2, 3), sur=wh, surw=.5, bar=0x555, d=.34)
        if h != 110:
            L.panel(h, C, 55.6, 8.4, 6.6, BR); L.win(h, [C - 2.35, C, C + 2.35], 56, 1.2, 4.6, 'round', bars=(2, 5), sur=wh, surw=.4, bar=0x555, d=.56)
            L.hole(h, [C - .95, C + .95], 46.6, 1.8, 5.2, 'round', sur=wh, surw=.4); L.panel(h, C, 53, 2.6, 1.3, 0xd0a044, top='seg', d=.08)
        else: L.win(h, [C - 2.2, C, C + 2.2], 55, 1, 4, 'round', bars=(2, 5), sur=wh, surw=.4, bar=0x555)
        L.pil(h, [C + o for o in (-12.4, -6, 6, 12.4)], 46, 1.5, 16.6, .3, wh); L.band(h, C - 13.2, C + 13.2, 62.6, .9, .55, wh, step=1.2); L.band(h, C - 13.2, C + 13.2, 52.9, .7, .4, wh, step=1.2)
    lo = dict(top='round', bars=(2, 3), sur=wh, surw=.4, bar=0x555)
    L.win(20, [-101.6, -99.3, -97, -94.7, -57.7, -55.6], 48, .95, 2.8, **lo); L.win(200, [94.8, 97.1, 99.3, 101.5, 57, 59, 61.4], 48, .95, 2.8, **lo); L.win(290, [80.8, 83, 85.2, 96.4, 98.6, 100.8], 48, .95, 2.8, **lo); L.win(110, [-101.8, -99, -97, -91.6, -89.4, -86, -83.8], 48, .95, 2.8, **lo)
    return L

def lasnamae():  # the church of the icon "Quick to Hearken"
    a, W, RF = -5.8, 0xf2f1ed, 0x7a5049; c = ctr(a, 5453.6, 2226.1)
    sk = skin(W, RF, drop=[(c, a, 6.7, 70.2)], at=None); f = lambda m, n, k, t: sk(m, n, k, t) and ((RF, 'metal') if .02 < n[1] <= .25 and sum(k) < 330 and m[1] > 50 else sk(m, n, k, t))
    L = start('lasnamae', 'w459857016', f, split=(70.2,), foot=43)
    many(L, c, a, [(5.4, 70), (5.4, 77.6), (5.6, 77.8), (5.6, 78.2)], W, 'plaster'); dome(L, c, 5.5, 78, 5.9, RF, 20); many(L, c, a, [(.5, 83.8), (.3, 84.6), (0, 85.6)], GOLD); cross(L, c, 85.4, 3.4, a, ball=.45, w=.13, orth=True)
    for S1, S2, w, y, h in ((5466, 2226.2, 5.35, 60.7, 5.3), (5466.4, 2217.8, 2.95, 60.7, 3.2), (5466.4, 2234.6, 2.95, 60.7, 3.2)): dome(L, ctr(a, S1, S2), w, y, h, RF, 20)
    for i in range(8):
        F = frame(c, a + 45 * i, 5.4); L.flatpoly(F, L.arch(0, 70.6, 3.6, 7.9, 'round'), .22, W); L.flatpoly(F, L.arch(0, 71, 2.6, 6.8, 'round'), .26, 0xdcdad4); L.flatpoly(F, L.arch(0, 71.6, .8, 5.2, 'round'), .3, 0x4a3a36, 'glass')
        for x in (-2.1, 2.1): L.turn(F[0](x, 70.3, .12), [(.22, 0), (.2, 6.4), (.34, 6.8)], 6, W)
    g = dict(top='round', bars=(1, 5), sur=0xdedcd6, surw=.25, bar=0x8a7a70, frame=0x6a4d44, glass=0x3d3230)
    for h, C in ((a, 5453.6), (a + 180, -5453.6), (a + 270, -2226.1)):
        L.win(h, [C - 1.4, C + 1.4], 59.4, .75, 4, **g); L.win(h, C, 59.4, .8, 4.8, **g); L.win(h, [C - 8.3, C + 8.3], 59.7, .85, 3.9, **g); L.win(h, [C - 8.3, C + 8.3], 47.1, .8, 3.4, **g); L.hole(h, [C, C - 8.3, C + 8.3], 67.4 if 0 else 65.8, .5, .7, 'flat')
        L.pil(h, [C + o for o in (-12.6, -5.3, 5.3, 12.6)], 45, .7, 19, .3, W); L.panel(h, C, 45.4, 2.2, 4, 0x8c5228, top='round', d=.12)
    L.win(a + 270, [-2227.6, -2226.1, -2224.7], 52.4, .6, 2.3, **{**g, 'bars': (1, 2)}); L.win(a, [5433, 5437.2], 47.3, .7, 2.8, **g); L.win(a + 180, [-5437.2, -5433.2], 47.3, .7, 2.8, **g)
    L.win(a + 90, [2217.8, 2223.7, 2226.3, 2229, 2234.4], 48.4, .9, 3.6, **g)
    return L

def nikolai():
    a, W, RF = -4, 0xf0ece2, 0x8d8f8e; c = ctr(a, 476.3, 296); T = [ctr(a, 468.6, s) for s in (287.8, 303.8)]
    L = start('nikolai', 'w26900845', skin(W, RF, drop=[(c, a, 5.7, 20)] + [(t, a, 3.6, 18) for t in T]), split=(18, 20))
    many(L, c, a, [(5, 18.6), (5, 20.6), (5.2, 20.8), (4.9, 21), (4.9, 24.6), (5.3, 25), (5.3, 25.6), (4.9, 26.1)], W, 'plaster', n=16); dome(L, c, 4.75, 26, 6, RF); many(L, c, a, [(.5, 31.8), (.35, 32.8), (.5, 33.1), (0, 33.7)], RF); cross(L, c, 33.4, 2.2, a, ball=.3, w=.09, orth=True)
    for i in range(12): F = frame(c, a + 30 * i, 4.9); L.flatpoly(F, [(-.6, 21.3), (.6, 21.3), (.6, 23.5), (-.6, 23.5)], .1, 0xffffff); L.flatpoly(F, [(-.45, 21.4), (.45, 21.4), (.45, 23.3), (-.45, 23.3)], .13, GLASS, 'glass'); L.flatpoly(F, [(-.03, 21.4), (.03, 21.4), (.03, 23.3), (-.03, 23.3)], .16, 0xffffff)
    for t in T:
        many(L, t, a, [(3.15, 17), (3.15, 20.4), (3.35, 20.6), (3.35, 20.9), (3.15, 21)], W, 'plaster', n=4); lantern(L, t, a, 3.15, 21, 27.2, 2.1, 22, 4.4, W, n=4, top='flat', th=.5, kind='plaster'); many(L, t, a, [(1.7, 21), (1.7, 27.2)], 0x35332f, 'flat', n=4)
        many(L, t, a, [(3.5, 27.2), (3.5, 27.8), (3.3, 28)], W, 'plaster', n=4); many(L, t, a, [(3.4, 28), (2.3, 28.8), (2, 29.2)], RF, n=4); dome(L, t, 2.05, 29.1, 2.1, RF, 12); cross(L, t, 31.2, 1.9, a, ball=.25, w=.08, orth=True)
        for i in range(4): F = frame(t, a + 90 * i, 3.15); [L.box(F, x, 21, .5, 6.2, .14, 0xffffff) for x in (-2.6, 2.6)]; L.bar(F[0](-1, 23.2, -.2), F[0](1, 23.2, -.2), .1, 0x4a4a46)
    g = dict(bars=(2, 4), sur=0xffffff, surw=.15, bar=0xe8e6e0, frame=0xe8e6e0)
    L.win(a, 468.4, 9.8, 1.4, 3.6, **g); L.win(a, [472.6, 478.2], 10.2, 1.4, 3.8, **g); L.panel(a, 475.4, 8.6, 1.9, 4.6, 0xb08a4a, d=.1); L.col(a, [471.2, 474, 476.8, 479.6], 8.6, .38, 6.8, 0xffffff, out=.5)
    L.win(a + 180, [-478.8, -473.4, -469.1], 10.2, 1.4, 3.6, **g); L.col(a + 180, [-480, -477, -474.9, -472], 8.6, .38, 6.8, 0xffffff, out=.5); L.win(a + 270, [-299.5, -293.7], 11.2, 1.3, 2.9, **g); L.panel(a + 270, -296.4, 7.6, 2.2, 5, 0x7a5a3a, d=.1); L.panel(a + 270, [-304, -289], 10.8, 1.8, 3, 0xdcd8cc)
    for h, s0, s1 in ((a, 464, 486), (a + 180, -486, -464), (a + 270, -308, -285)): L.band(h, s0, s1, 15.6, .5, .3, 0xffffff, step=1.4)
    return L

def peeterpauli():
    W, RF = 0xf0ede8, 0xb5c3c8; a = -1.8
    L = start('peeterpauli', 'w26885900', skin(W, RF)); g = dict(top='point', bars=(4, 5), sur=0xdcd8d0, surw=.15, bar=0x8a8a86, frame=0x6d6d69)
    L.win(a, [485, 489.8, 494.6, 499.1], 9.5, 1.7, 4.9, **g); L.win(a + 180, [-504.3, -499.5, -494.8, -490, -480.5], 9.5, 1.7, 4.6, **g); [rose(L, a + 180, S, 18, .55, GLASS, 0xdcd8d0, n=8) for S in (-504.3, -499.4, -494.8, -490, -485)]
    for h, SS in ((a, [480.5]), (a + 180, [-480.5]), (a + 90, [158.2, 172]), (a + 270, [-172, -158.2])): L.panel(h, SS, 20.4, 1.5, 3.3, 0xc06a4c, top='round'); L.win(h, SS, 20.8, 1.1, 2.7, 'round', bars=(2, 3), sur=0xffffff, surw=.1); [L.band(h, S - 2.5, S + 2.5, y, .3, .2, 0xffffff, step=1.2) for S in SS for y in (20, 22.8, 24.9)]
    L.win(a + 270, [-172, -158.2], 12.2, 1.1, 1.2, sur=0xdcd8d0); L.band(a + 270, -174, -156, 15, .4, .25, 0xffffff, step=1.5); L.panel(a + 270, -165, 6.8, 2, 3.8, 0x4d3a2c, d=.1); L.panel(a + 270, -165, 10.8, 3.6, 1.3, 0xffffff, top='round', d=.1); L.text(a + 270, -165, 17.8, .42, 'HIC VERE EST DOMUS DEI', 0x9a958c)
    for s in ((158.2,), (172,)): q = ctr(a, 480.4, s[0]); cross(L, q, 26.9, 1.6, a + 90, w=.09)
    return L

def siimeon():
    q = CH['w26902322']; a, W, RF, wh = q['a'], 0xe4e3d8, 0xa9b6b2, 0xffffff; c = ctr(a, 1169, 250.9); d = ctr(a, 1188, 248)
    L = start('siimeon', 'w26902322', skin(W, RF, drop=[(c, a, 3, 16.9), (d, a, 1.6, 14.2)]), split=(14.2, 16.9))
    crossgable(L, c, a, 2.65, 16.9, 19.4, W, 'plaster', RF); many(L, c, a, [(2.3, 18.2), (1.7, 19.6), (.7, 22), (.55, 23.2)], RF); dome(L, c, .62, 23.1, 2.4, 0x7d8a90, 10, onion=.25); cross(L, c, 25.3, 1.7, a, ball=.16, w=.07, orth=True)
    many(L, d, a, [(1.2, 13.6), (1.2, 17.2)], W, 'plaster'); dome(L, d, 1.3, 17.2, 3.4, 0x7d8a90, 12, onion=.25); cross(L, d, 20.4, 1.7, a, ball=.18, w=.07, orth=True)
    for h, S, D in ((a, 1169, 1187.4), (a + 90, 250.9, 248), (a + 180, -1169, -1188.5), (a + 270, -250.9, -248)):
        L.win(h, S, 14.2, 1.5, 2, bars=(2, 2), sur=wh); L.panel(h, S, 10.6, 2.4, 2.2, wh); disc(L, L.at(h, S, 11.7), .6, .09, 0xb9b7aa) if L.at(h, S, 11.7) else 0; [L.box(frame(c, h, 2.6), 0, y, 5.4, .22, .14, wh) for y in (10, 13.4, 16.6)]
        L.win(h, [D - .8, D + .8], 10.4, .8, 1.4, bars=(1, 2), sur=wh)
    g = dict(bars=(2, 4), sur=wh, surw=.18); L.win(a, [1164.5, 1181.5, 1184.5, 1189.5, 1193], 3.6, 1.1, 2.6, **g); L.win(a + 180, [-1190, -1186.8, -1177, -1172.8], 3.6, 1.1, 2.6, **g); L.panel(a + 270, -251, 2.6, 2.4, 2.8, 0x6d5a44, d=.1); L.win(a + 270, [-255.6, -246.6], 3.6, 1, 2.2, **g)
    return L

def kaasani():
    a, W, RF, wh = -4.4, 0xe9e4d6, 0x6e5a52, 0xffffff; c = ctr(a, 1176.5, -611.7); d = ctr(a, 1194.7, -606.8)
    L = start('kaasani', 'w26897507', skin(W, RF, drop=[(c, a, 3.6, 25.7), (d, a, 5.4, 19.2)]), split=(19.2, 25.7))
    many(L, c, a, [(2.7, 25.6), (2.7, 27.6), (2.5, 28.3), (1.8, 28.5), (1.75, 29.6)], RF); lantern(L, c, a, 1.75, 29.6, 32.3, .85, 30.1, 1.8, W, th=.15, kind='plaster'); many(L, c, a, [(.6, 29.6), (.6, 32.3)], 0x3a302c); many(L, c, a, [(1.95, 32.3), (1.8, 32.6), (.85, 32.8), (0, 40)], RF); cross(L, c, 39.6, 2, a, ball=.22, w=.08, orth=True)
    many(L, d, a, [(4.9, 19), (4.9, 19.4), (4.55, 19.5), (4.55, 22.6)], W, 'plaster'); many(L, d, a, [(4.75, 22.6), (4.7, 23.2), (4, 25), (1.5, 26.4), (0, 27.6)], RF); cross(L, d, 27.4, 1.7, a, ball=.2, w=.08, orth=True)
    for i in range(8): F = frame(d, a + 45 * i, 4.55); L.flatpoly(F, [(-.5, 20.4), (.5, 20.4), (.5, 21.8), (-.5, 21.8)], .06, wh); L.flatpoly(F, [(-.38, 20.5), (.38, 20.5), (.38, 21.7), (-.38, 21.7)], .1, GLASS, 'glass'); [L.box(F, x, 19.5, .22, 3.1, .08, wh) for x in (-1.75, 1.75)]
    g = dict(bars=(2, 4), sur=wh, surw=.16)
    L.win(a + 270, 612.1, [22.8, 19.2][0], .8, 1.3, bars=(2, 2), sur=wh); L.win(a + 270, 612.1, 19, .8, 1.3, bars=(2, 2), sur=wh); L.win(a, [1181.3, 1185, 1190.8, 1194, 1200], 13.4, 1, 2.6, **g); L.win(a, 1196, 17.2, 1, 1.7, **g); L.win(a + 180, [-1180, -1185, -1196, -1202.8], 13.4, 1, 2.6, **g); L.win(a + 90, -607, 13.4, 1, 2.4, **g)
    L.panel(a + 270, 613.5, 12.4, 1.2, 2.6, 0x6a4a34, d=.1); L.win(a + 270, [604.6, 606.6], 13.2, .8, 2.4, **g)
    many(L, c, a, [(3.3, 25.2), (3.45, 25.4), (3.45, 25.75), (2.7, 25.8)], wh, 'plaster')
    return L

def peeteli():
    a, W, RF = 28.5, 0xf1f0ea, 0xa9b8b6; c = ctr(a, -1291.4, 793.9)
    L = start('peeteli', 'w26903564', skin(W, RF, drop=[(c, a, 3, 34.4)], at=lambda m, n: (0xb7b1a4, 'concrete') if m[1] < 11 and m[0] * math.cos(R(a)) - m[2] * math.sin(R(a)) < -1318 else None), split=(34.4,))
    many(L, c, a, [(2.9, 34.4), (2.9, 34.6), (0, 37.2)], 0x7d7a72, n=4); cross(L, c, 37, 2.2, a + 90, 0x3a3a36, w=.1)
    for h, S in ((a, -1291.6), (a + 90, 793.7), (a + 180, 1291.4), (a + 270, -794.2)): L.hole(h, S, 29.8, 1.6, 4.1, 'round', sur=0xdedcd4, surw=.18)
    g = dict(bars=(3, 3), sur=0xdedcd4, surw=.1); L.win(a, [-1312.7, -1309.7, -1307.8, -1306, -1304.2, -1301.4], 12.2, 1.1, 1.5, **g); L.win(a, [-1309.7, -1307.8, -1306, -1304.2], 8, 1.1, 2.2, **g); L.win(a, -1291.6, 11.6, .9, 1.8, **g)
    L.hole(a + 90, [799.8, 802.2, 804.7], 6.2, 1.7, 3.4, 'round', sur=0xdedcd4); L.win(a + 90, [799.8, 802.2, 804.7], 12.6, 1.4, 1.9, **g); L.band(a + 90, 798, 807, 12.1, .25, .3, 0xd8d6cc, step=3); F = L.at(a + 90, 802.2, 18.6)
    if F: L.flatpoly(F, [(-.16, -1.3), (.16, -1.3), (.16, 1.1), (-.16, 1.1)], .08, 0x3c4a50); L.flatpoly(F, [(-.75, .2), (.75, .2), (.75, .5), (-.75, .5)], .08, 0x3c4a50)
    L.win(a + 90, [787.4, 790.4], 12.2, 1.6, 1.5, **g); L.win(a + 90, [787.4, 790.4], 8, 1.6, 1.6, **g); L.win(a + 180, [1293.2, 1295.4, 1297.6, 1302.6, 1304.8, 1307, 1310.2, 1312.4], 8.2, 1.1, 4.4, 'round', bars=(2, 6), sur=0xdedcd4, surw=.12); L.win(a + 270, [-794.4], 12, 1.2, 1.6, **g); L.panel(a, -1312.8, 5.6, 1.7, 2.8, 0x7a4a34, d=.1)
    return L

def metodisti():
    a, W, LO = 90.2, 0xe6e8e6, 0xbab6ae; c = ctr(a, 330.2, -2030.3)
    L = start('metodisti', 'w26889130', skin(W, W, drop=[(c, a, 3.2, 25.4)], at=lambda m, n: (LO, 'slab') if m[1] < 10.2 and abs(n[1]) < .3 else (0x8b8a86, 'concrete') if m[1] < 11 and n[1] > .8 else None), split=(10.2, 25.4))
    many(L, c, a, [(3.1, 24), (2.3, 26.6), (1.5, 31), (0, 45)], W, n=4); cross(L, c, 44.6, 2.6, a + 90, 0xdfe3e3, w=.1)
    st = dict(frame=0x3a4146, glass=0x2b353c, bar=0x59626a)
    def strip(h, s0, s1, y, H, rows=1): n = max(1, round((s1 - s0) / 4.6)); w = (s1 - s0) / n; L.win(h, [s0 + w * (i + .5) for i in range(n)], y, w - .06, H, bars=(3, rows), **st)
    strip(a, 344, 397, 6.8, 1.5); strip(a, 350, 375, 4, 1.4); strip(a + 180, -400, -341, 6.8, 1.5); strip(a + 180, -400, -378, 3.6, 1.8); strip(a + 90, -2026, -2004.5, 6.8, 1.5)
    for h, g in ((a, 1), (a + 180, -1)): strip(h, *sorted((g * 354.5, g * 377)), 10.6, 2.4, 2); strip(h, *sorted((g * 354.5, g * 368)), 13.1, 1.5, 1)
    L.hole(a + 270, [2018.5, 2030], 3.4, 7, 4.6, 'flat', col=0x3b4043)
    return L

def advent():
    a, W = -4.6, 0xeceae4; c = ctr(a, 725.6, 200.6)
    L = start('advent', 'w26903304', skin(W, 0xb9694a, 'tiles', drop=[(c, a, 1.6, 20.9)]), split=(20.9,)); many(L, c, a, [(1.1, 18), (1.1, 21.4)], W, 'plaster'); many(L, c, a, [(1.25, 21.3), (1.2, 22.2), (.7, 22.7), (0, 23)], 0x7fa89c); cross(L, c, 22.9, 1.6, a + 90, w=.07)
    g = dict(top='round', bars=(6, 3), sur=0xd6d3c8, surw=.12); L.win(a, [706.7, 711.6, 716.5, 721.4], 7.2, 2.6, 2, **g); L.win(a + 180, [-721.4, -716.5, -711.6, -706.6], 7.2, 2.6, 2, **g); s = dict(bars=(2, 2), sur=0xd6d3c8, surw=.08)
    L.win(a, [706.7, 711.6, 716.5, 721.4], 10, 1.1, .7, **s); L.win(a + 180, [-721.4, -716.5, -711.6, -706.6, -702, -699.5], 10.1, 1.1, .7, **s); L.pil(a, [709.2, 714, 719, 723.6], 5.6, .9, 3.6, .7, W); L.panel(a + 90, 200.4, 6, 2, 3.6, 0x8a5a3c, d=.1); L.win(a + 90, [196.4, 204.6], 9, .8, .9, **s)
    L.win(a + 270, [-203, -199.9], 13, 1.2, 1.3, **s); L.win(a + 270, [-203, -199.9, -193.7], 10, 1.2, 1.2, **s); L.win(a + 270, [-203, -199.9, -193.7, -196.6], 6.6, 1.2, 1.9, **s); L.win(a + 90, 192, [10.4, 7.4][0], 1.2, 1.2, **s); L.win(a + 90, 192, 7.4, 1.2, 1.6, **s)
    return L

def eelim():
    q = CH['w26895307']; a, W, RF, tr = q['a'], 0xe6eade, 0xa23a3e, 0x8f4a3c; c = ctr(a, -628.8, -1039)
    L = start('eelim', 'w26895307', skin(W, RF, drop=[(c, a, 1.3, 36.7)]), split=(36.7,)); many(L, c, a, [(1.05, 35), (1.05, 38), (1.1, 38.2), (1, 39.8), (.55, 40.3), (0, 44.7)], [W, 0x55504a, 0x55504a, 0x55504a, 0x55504a], ['plaster', 'metal', 'metal', 'metal', 'metal']); cross(L, c, 44.4, 1.5, a, 0x55504a, w=.06)
    gable(L, ctr(a, -621.7, 0), a, 5.2, 20.6, 23.4, 28, 1045, 1049, W, RF); gable(L, ctr(a, 0, -1039.4), a + 270, 6.4, 20.6, 23.6, 29, 630.5, 633.75, W, RF); L.ray()
    s = dict(bars=(3, 2), sur=tr, surw=.1); L.panel(a, -621.7, 21.8, 1.6, 2.6, 0x6d5a44, d=.1); L.win(a, [-624.5, -619.8, -614.8], 25.3, 2, .9, **s); L.win(a, [-630, -626.8, -617.8, -615.2], 23.3, 1.3, .9, **s); L.win(a, [-611.2, -608.7], 26, 1.4, 1.8, **s); L.win(a, -609.8, 23, 1.6, 1.8, **s); L.win(a + 180, [615.6, 620, 624.5], 25.6, 2, 1, **s); L.win(a + 180, [618.6, 622.6, 627.4, 630.4], 23, 1.4, 1.4, **s)
    L.win(a + 90, [-1042.8, -1040, -1037.3, -1034.4, -1031], 26.2, 1.4, 1, **s); L.win(a + 90, [-1046.7, -1043, -1033.6, -1030.4], 22.9, 1.7, 1.8, **s); L.win(a + 270, 1044, 25.8, 1.7, 1.1, **s); L.win(a + 270, [1034.6, 1043.4], 22.8, 1.5, 1.2, **s); L.panel(a + 270, 1039.4, 22, 1.8, 2.8, 0x6d5a44, d=.1)
    return L

def simple(id, osm, wall, roof, wins=(), tops=None, rk='metal', wk='plaster', drop=(), split=(), at=None, doors=(), pil=(), foot=0, plinth=None, sur=0xf4f2ea, frac=.6, photo=False):
    def f():
        a = CH[osm]['a']; dr = [(ctr(a, *d[:2]), a, d[2], d[3]) for d in drop]; L = start(id, osm, skin(wall, roof, rk, wk, drop=dr, at=at, plinth=plinth), split=sorted({*split, *[d[3] for d in drop]}), foot=foot, frac=frac, photo=photo)
        for h, S, y, w, H, top, *o in wins: L.win(a + h, S, y, w, H, top, **{'bars': (2, max(2, round(H / .8))), 'sur': sur, 'surw': .14, **(o[0] if o else {})})
        for h, S, y, w, H, top, col in doors: L.panel(a + h, S, y, w + .5, H + .25, sur, top=top, d=.07); L.panel(a + h, S, y, w, H, col, top=top, d=.11)
        for h, S, y, w, H, D in pil: L.pil(a + h, S, y, w, H, D, wall, wk)
        if tops: tops(L, a)
        return L
    return f
def kaarlikabel(L, a):
    for S in (-4947.7, -4938.7):
        c = ctr(a, S, 2378.8); crossgable(L, c, a, 2.15, 61.2, 62.8, 0xb5afa6, 'stone', 0x8e6a58); many(L, c, a, [(1.4, 62), (1.15, 63), (0, 67.3)], 0x8e6a58); cross(L, c, 67, 1.2, a, 0x4a3a34, w=.06)
        for i in range(4): F = frame(c, a + 90 * i, 2.2); L.flatpoly(F, L.arch(0, 56.6, 1.6, 4, 'round'), .05, 0xd2cdc2); L.flatpoly(F, L.arch(0, 56.8, 1.2, 3.6, 'round'), .09, BLACK, 'flat')
def vanakaarli(L, a):
    for S in (1978.1, 1984.8):
        c = ctr(a, S, -437.6); crossgable(L, c, a, 1.75, 31.2, 32.5, 0xc9beae, 'plaster', 0x9db0b4); many(L, c, a, [(1.15, 31.9), (.95, 32.8), (0, 38.7)], 0x8fa2a8); cross(L, c, 38.4, 1.2, a, 0x4a4a4a, w=.06)
        for i in range(4): F = frame(c, a + 90 * i, 1.8); L.flatpoly(F, L.arch(0, 27.6, 1.4, 3.3, 'round'), .05, 0xddd5c8); L.flatpoly(F, L.arch(0, 27.8, 1, 2.9, 'round'), .09, BLACK, 'flat')
    for h, S in ((0, 1981.4), (180, -1981.4)): L.hole(a + h, S, 20, 3, 4.4, 'round', sur=0xddd5c8)
def nommejoh(L, a):  # St John the Baptist's in Nõmme: blue domes
    B = 0x2f8fc4; c = ctr(a, -2824.9, -6297.2); many(L, c, a, [(2.05, 60), (2.05, 64.8), (2.2, 65), (2.2, 65.3)], 0xf4f3ee, 'plaster', n=12); dome(L, c, 2.1, 65.2, 4.6, B, 14, onion=.22); cross(L, c, 69.5, 2, a + 90, ball=.24, w=.08, orth=True)
    for i in range(6): F = frame(c, a + 60 * i, 2.05); L.flatpoly(F, L.arch(0, 61.8, .6, 2.4, 'round'), .1, GLASS, 'glass')
    for S1, y in ((-2831, 58.8), (-2818.3, 59)): t = ctr(a, S1, -6297.2); many(L, t, a, [(.55, y), (.55, y + 1.5)], 0xf4f3ee, 'plaster'); dome(L, t, .6, y + 1.5, 1.5, B, 10, onion=.22); cross(L, t, y + 2.9, 1.1, a + 90, ball=.12, w=.05, orth=True)
def rahu(L, a):
    c = ctr(a, -5600.1, -3688.7); many(L, c, a, [(1.1, 59.4), (1.1, 60.2)], 0xf0eee6, 'plaster'); lantern(L, c, a, 1.05, 60.2, 61.8, .5, 60.4, 1.1, 0x6b625c, th=.12); many(L, c, a, [(1.25, 61.8), (1, 62), (0, 63.6)], 0xc2cbcc); cross(L, c, 63.4, 1.5, a, 0x4a4a46, w=.07)
def mahe(L, a): c = ctr(a, 9580.8, 1058.6); many(L, c, a, [(2.15, 37.9), (2.15, 38.1), (1.2, 39.4), (0, 41.8)], 0x5f8a7c, n=4); cross(L, c, 41.6, 1.4, a + 90, w=.07)
def kopli(L, a): c = ctr(a, -4371.2, 2025.2); many(L, c, a, [(.75, 24.2), (.75, 25.8)], 0xe8dcb0, 'plaster'); dome(L, c, .8, 25.8, 2, 0x5f9a7c, 12, onion=.25); cross(L, c, 27.6, 1.5, a, ball=.16, w=.07, orth=True)
def kurbade(L, a):
    c = ctr(a, -651.4, 2586.8); many(L, c, a, [(3.9, 13.4), (3.9, 13.6), (1.5, 14.9)], 0xb9c4c6, n=4); lantern(L, c, a, 1.4, 14.9, 16.9, .7, 15.1, 1.4, 0xf0eee8, th=.14, kind='plaster'); many(L, c, a, [(.5, 14.9), (.5, 16.9)], 0x4a3a30); many(L, c, a, [(1.6, 16.8), (1.5, 17), (0, 18.3)], 0xb9c4c6); cross(L, c, 18.1, 1.6, a + 90, ball=.18, w=.07, orth=True)
def sutlepa(L, a): c = ctr(a, -5677.4, -422.1); many(L, c, a, [(.95, 16), (.95, 19.6)], 0x6b5644, 'plaster', n=4); many(L, c, a, [(1.1, 19.5), (0, 21.6)], 0x5d5148, n=4); cross(L, c, 21.4, .9, a + 90, 0x3a302a, w=.05); [L.flatpoly(frame(c, a + 90 * i, .95), [(-.4, 18.2), (.4, 18.2), (.4, 19), (-.4, 19)], .04, BLACK, 'flat') for i in range(4)]
def seek(L, a):  # St John's Almshouse church
    c = ctr(a, -1037.4, -744.7); many(L, c, a, [(1.75, 17.6), (1.75, 17.8), (.85, 18.7), (.75, 18.9)], 0x7c988c, n=4); many(L, c, a, [(.72, 18.7), (.72, 21)], 0x4a5a54, n=4); many(L, c, a, [(.85, 21), (0, 22.2)], 0x7c988c, n=4); cross(L, c, 22, 1.2, a + 90, ball=.13, w=.06, orth=True)
    [L.panel(a + 90 * i, S, 15.4, 1.1, 1.9, 0xcfc3a4, top='round') for i, S in enumerate((-1037.6, -744.8, 1037.4, 744.7))]
G9 = dict(bars=(3, 3))
ALL = dict(kaarli=kaarli, toomkirik=toomkirik, pyhavaimu=pyhavaimu, issanda=issanda, nevski=nevski, lasnamae=lasnamae, nikolai=nikolai, peeterpauli=peeterpauli, siimeon=siimeon, kaasani=kaasani, peeteli=peeteli, metodisti=metodisti, advent=advent, eelim=eelim)
ALL['rootsimihkli'] = simple('rootsimihkli', 'w26889860', 0xe3e1da, 0xb06f4e, [(0, [-216.4, -209, -202.2, -195, -188.4], 24, 1.6, 2.8, 'seg'), (180, [187.2, 194.2, 201.7, 209.2, 216.6], 23.8, 1.9, 3.6, 'seg'), (180, [174.8, 181], 24.2, 1.3, 3, 'flat'), (180, [175, 178, 181], 28, 1, 1.6, 'flat'), (270, [118, 125.4], 24.2, 1.6, 3, 'seg'), (90, [-122.9, -126.8], 28, .9, 1.4, 'flat')], rk='tiles', doors=[(180, 178.1, 22.6, 1.9, 3.6, 'round', 0x5a4636)], pil=[(180, [184, 190.6, 198, 205.6, 213, 220], 21.6, .9, 8.6, .18)])
ALL['kalju'] = simple('kalju', 'w26885196', 0xe6e0cf, 0xaab6bc, [(180, [-872.8, -870.4, -861.2, -858.6], 13.8, 1.2, 3.1, 'point'), (90, [646.6, 649.8], 13.8, 1.1, 3, 'point'), (90, [646.2, 647.2], 18.2, .7, 1.5, 'point'), (0, [870, 872.6], 14.6, 1.2, 2.7, 'point')], doors=[(180, -865.8, 12, 1.7, 3.6, 'point', 0xb9c6cc), (90, 643.6, 11.8, 1.8, 3, 'round', 0x9a8a72)])
ALL['jaaniseek'] = simple('jaaniseek', 'w26888895', 0xe8e2cf, 0xa9583e, [(180, [1023, 1026.4, 1030.1, 1033.8], 7.2, .9, 1.2, 'flat'), (270, [742, 746.4], 7.2, .8, 1.2, 'flat'), (90, -745.6, 10, .7, .8, 'flat')], seek, rk='tiles', drop=[(-1037.4, -744.7, 2, 17.6)], doors=[(180, 1020.2, 6.2, 1.2, 2.2, 'flat', 0x6a5a48), (270, 744.4, 6, 1.1, 2.2, 'round', 0x4a3c30)], photo=True)
ALL['vanausulised'] = simple('vanausulised', 'w26897429', 0x9aa06a, 0xa9563f, [(0, [-137.3, -134.1], 7.4, 1.1, 1.7, 'flat'), (180, [124.2, 126.6, 129, 131.4, 137.9], 7.3, 1, 1.9, 'flat')], doors=[(0, -131.6, 6.4, 1.2, 2.2, 'flat', 0x8a3a30)])
ALL['endla'] = simple('endla', 'w26897846', 0xe3dccb, 0xa04a4a, [(0, [-1402.6, -1397.6, -1394], 8.6, 1.3, 1.5, 'flat'), (0, -1397.5, 11.7, 1.4, 1.4, 'flat'), (180, [1394.1, 1396.4, 1398.2], 8.6, .9, 1.5, 'flat'), (180, 1397, 11.6, 1.2, 1.4, 'flat'), (90, [-1033.6, -1030.2], 8.6, .9, 1.6, 'flat'), (90, [-1032.2, -1030], 11.6, .9, 1.5, 'flat'), (270, [1029, 1031.2], 11.6, .9, 1.5, 'flat')])
ALL['nevskikabel'] = simple('nevskikabel', 'w26894572', 0xdba794, 0xaebcc6, [(270, 1123.7, 21.4, .7, 1.6, 'round'), (0, 1149.6, 21.4, .7, 1.6, 'round')], doors=[(90, -1124.6, 19.8, 1.2, 2.4, 'round', 0x5a4636)], photo=True)
ALL['vanakaarli'] = simple('vanakaarli', 'w26896429', 0xc9beae, 0x9db0b4, [], vanakaarli, drop=[(1978.1, -437.6, 2.1, 31.2), (1984.8, -437.6, 2.1, 31.2)], doors=[(180, -1984.7, 20, 1.1, 2.6, 'round', 0x4a4038)])
ALL['kaitsevae'] = simple('kaitsevae', 'w26892202', 0xe6ddc8, 0x4f7a68, [(180, -146.2, 27.8, 1.4, 2.6, 'flat', G9), (0, 138.6, 28, .7, 2.2, 'round'), (270, [2166.4], 28, .8, 2.4, 'round')], doors=[(90, -2168, 26.4, 1.7, 3.6, 'round', 0x4a4038)], photo=True, at=lambda m, n: (0x4f7a68, 'metal') if m[1] > 30.9 else None)
ALL['kurbade'] = simple('kurbade', 'w26914543', 0xf0eee8, 0xb9c4c6, [(0, -651.6, 12.4, .9, 1, 'flat'), (180, 650.9, 12.4, .8, 1, 'flat'), (0, -652.9, 9.4, 1, .8, 'flat')], kurbade, drop=[(-651.4, 2586.8, 4.2, 13.4)], split=(10.6,), at=lambda m, n: (0xb5765a, 'plaster') if m[1] < 10.6 and abs(n[1]) < .3 else None, doors=[(270, -2587, 7.8, 1.4, 2.2, 'round', 0x5a4030)])
ALL['kopli'] = simple('kopli', 'w26916888', 0xe9dcae, 0x7cae8c, [(0, [-4374.5, -4371, -4367.6], 14.4, 1.1, 1.9, 'flat'), (0, -4361.2, 14, .9, 2.2, 'flat'), (180, [4368, 4374], 14.4, 1.1, 1.9, 'flat'), (270, [-2028.4, -2022.4], 15.2, 1.6, .8, 'flat')], kopli, doors=[(270, -2025.4, 13, 1.3, 2.4, 'round', 0x5a4a3a)], photo=True)
ALL['mustamae'] = simple('mustamae', 'w590667431', 0xb9aea6, 0xe2e4e2, [(0, rng(-3823.8, -3809.6, 16), 12.3, .5, 5, 'flat', dict(bars=(1, 1), sur=0)), *[(0, rng(-3804.1, -3793.4, 5), y, .35, 1.4, 'flat', dict(bars=(1, 1), sur=0)) for y in (12.3, 14.3, 16.2)], *[(0, rng(-3802.8, -3794.8, 4), y, .35, 1.4, 'flat', dict(bars=(1, 1), sur=0)) for y in (13.2, 15.2)], (180, rng(3810.4, 3824.8, 15), 13, .6, 3, 'flat', dict(bars=(1, 1), sur=0)), (180, rng(3793.4, 3802, 9), 12, .55, 2.9, 'flat', dict(bars=(1, 1), sur=0)), (90, 804.2, 11.6, 1.2, 8, 'flat', dict(bars=(1, 4), sur=0)), (0, -3807.5, 13.4, 2.2, 7, 'flat', dict(bars=(2, 4), sur=0))], lambda L, a: [L.bar(F[0](0, -2.6, .12), F[0](0, 2.2, .12), .14, 0x9a8468) or L.bar(F[0](-.8, 1, .12), F[0](.8, 1, .12), .14, 0x9a8468) for F in [L.at(a + 90, 807.4, 16), L.at(a + 270, -807.6, 16)] if F], wk='slab', rk='metal')
ALL['mormoon'] = simple('mormoon', 'w26886727', 0xe9e8e4, 0x9c9490, [(0, [-1654.6, -1651.8, -1649], 8, 1.1, 1, 'flat'), (90, [818, 820, 821.8, 823.8, 828], 7.4, 1.4, 1.6, 'flat'), (90, [831.6, 834.2, 836.8], 8.3, 1.9, .5, 'flat'), (180, [1643.4, 1647, 1651, 1655.4], 7.4, 1.6, 1.2, 'flat')], sur=0, doors=[(0, -1661.4, 6.2, 1.8, 3, 'flat', 0x3c4448), (0, -1667.8, 6.2, 1.8, 10, 'flat', 0x9c8a7c)])
ALL['kaarlikabel'] = simple('kaarlikabel', 'w26875815', 0xb5afa6, 0x8a7060, [(0, [-4945.8, -4940.1], 50.6, .8, 1.8, 'round'), (180, [4943.4], 50.4, 1.3, 2.4, 'round'), (90, 2379, 50.4, .8, 2.2, 'round'), (180, 4946.4, 50.6, .8, 1.8, 'round')], kaarlikabel, wk='stone', drop=[(-4947.7, 2378.8, 2.5, 61.2), (-4938.7, 2378.8, 2.5, 61.2)], doors=[(0, -4943, 49, 1.9, 3.2, 'round', 0x3f332a)])
ALL['pyhavaimukabel'] = simple('pyhavaimukabel', 'w26875441', 0xecebe6, 0xc3cccf, [(0, -4821.2, 53.6, .9, 3.2, 'flat', dict(sur=0)), (270, [-2812.4, -2811.5, -2810.5], 54.8, .7, 1.4, 'flat', dict(sur=0)), (90, [2804.4, 2806.3], 50.8, 1.7, 6, 'flat', dict(bars=(3, 1), sur=0, glass=0x5a4a50))], doors=[(270, -2804.6, 50.4, 1.1, 3, 'flat', 0x9a4a3c)], photo=True)
ALL['sutlepa'] = simple('sutlepa', 'w26855512', 0x7a6552, 0x8a7a62, [(90, [-426, -423.4, -421.6], 11.6, .8, .7, 'flat', dict(sur=0x5a4838)), (180, [5668, 5673], 11.2, .7, .8, 'flat', dict(sur=0x5a4838))], sutlepa, rk='grass', drop=[(-5677.4, -422.1, 1.2, 17)])
ALL['kochi'] = simple('kochi', 'w26903321', 0xd6c3a6, 0xb4c0c2, [(0, [2506, 2507.4], 14.4, .8, 1.5, 'round'), (0, 2506.8, 9.8, .9, 1.9, 'round'), (90, [5534.7, 5536], 14.2, .8, 1.8, 'round'), (180, [-2507.2, -2505.8], 14.4, .8, 1.5, 'round')], lambda L, a: (rose(L, a + 270, -5535, 15.6, .65, GLASS, 0xf0e8d8, n=6), [L.band(a + h, s - 3, s + 3, y, .3, .18, 0xf0e8d8, step=1) for h, s in ((0, 2506.6), (90, 5535.2), (180, -2506.6), (270, -5535)) for y in (12.4, 16.7)]), doors=[(90, 5535.2, 9, 1.1, 2.6, 'round', 0x5a4636), (270, -5535, 8.6, 1.1, 2.8, 'round', 0x5a4636)])
ALL['nommesaksa'] = simple('nommesaksa', 'w48655901', 0xf0efe9, 0xb7c2c6, [(0, [-92.4, -87, -80, -76.6], 53.8, .8, 3, 'flat', G9), (180, [84, 87.1, 91.6], 53.8, .8, 3, 'flat', G9)], lambda L, a: cross(L, ctr(a, -95.4, -6393), 61, 1.8, a + 90, 0x3a3a36, w=.08), doors=[(270, 6392.6, 50.4, 2.2, 9.2, 'flat', 0xc9b48a), (270, 6392.6, 50.4, 1.9, 2.8, 'flat', 0x4a3a30)])
ALL['liiva'] = simple('liiva', 'w26909860', 0xb3aaa0, 0xc3cdd2, [], lambda L, a: ([rose(L, a, S, 51.8, .65, GLASS, 0x8d857b, n=4) for S in (-6299.4, -6296.3, -6293.2)], [(L.bar(F[0](0, -.9, .1), F[0](0, .9, .1), .1, 0x5a534b), L.bar(F[0](-.55, .3, .1), F[0](.55, .3, .1), .1, 0x5a534b)) for F in [L.at(a + 90, 1135.6, 52)] if F]), wk='stone', doors=[(90, 1135.6, 44.4, 2.2, 3.4, 'flat', 0x5a3a34)])
ALL['birgitta'] = simple('birgitta', 'r19625825', 0xddd8cc, 0xbdbab2, [(0, [5317.8, 5321.6, 5327.4, 5331.6, 5335.4, 5339.4, 5343], 8.4, 1.4, 3.6, 'flat', dict(sur=0)), (0, [5358, 5360], 8, 1.3, 7, 'flat', dict(sur=0)), (0, [5376.4, 5378.4], 8, 1, 7, 'flat', dict(sur=0)), (90, rng(3550.6, 3560.4, 6), 8, .8, 4.2, 'flat', dict(sur=0)), (90, [3530.6, 3546.8], 8.4, 1.2, 5.6, 'flat', dict(sur=0)), (270, [-3561.6, -3557, -3553], 8.8, 2, 5.4, 'flat', dict(sur=0)), (270, -3568.6, 9, 1.6, 5.4, 'flat', dict(sur=0)), (180, [-5341.6, -5339, -5355, -5322.4], 8.4, 1.4, 4, 'flat', dict(sur=0))], lambda L, a: 0, wk='slab', rk='flat')
ALL['nommebaptist'] = simple('nommebaptist', 'w26867682', 0xdde8e2, 0x8f9aa2, [(0, [-5771, -5767, -5763.2], 55.8, 2, .9, 'flat', dict(bars=(4, 1))), (0, [-5771, -5767, -5763.2], 52.4, 2, 1.2, 'flat', dict(bars=(4, 2))), (90, rng(-3342.4, -3331.6, 5), 53.2, 1.1, 1.6, 'flat'), (180, 5748.8, 53, 1.2, 2, 'flat', G9), (180, [5758.6, 5763, 5768, 5771.6], 55.8, 1.8, 1, 'flat')], lambda L, a: [(L.bar(F[0](0, -1.1, .1), F[0](0, 1, .1), .16, 0x6d7a78), L.bar(F[0](-.6, .3, .1), F[0](.6, .3, .1), .16, 0x6d7a78)) for F in [L.at(a + 180, 5751.8, 57)] if F], doors=[(180, 5752, 51.6, 2.2, 2.4, 'flat', 0x8a8a7a)])
ALL['rahu'] = simple('rahu', 'w26867964', 0xeceae2, 0xc2cbcc, [(180, [5573, 5576, 5579.4, 5582.6, 5586, 5589.2, 5592, 5595.4], 52.8, 1.2, 1, 'flat'), (0, -5600.1, 55.6, .8, .9, 'flat'), (180, 5600.1, 55.6, .8, .9, 'flat'), (0, -5600.1, 52.4, .7, 1.4, 'round')], rahu, drop=[(-5600.1, -3688.7, 2.2, 60)], doors=[(270, 3688.6, 50.8, 1.5, 2.8, 'round', 0x4a4038)])
ALL['nommejoh'] = simple('nommejoh', 'w26866238', 0xf2f1ec, 0x8f9a9e, [(270, [6296.6, 6298], 57, 1, 1, 'flat'), (0, [-2827.6, -2822.4], 54, 1, 2.4, 'round'), (180, [2822.4, 2827.6], 54, 1, 2.4, 'round')], nommejoh, drop=[(-2824.9, -6297.2, 2.6, 61), (-2831, -6297.2, .9, 59), (-2818.3, -6297.2, .9, 59)], at=lambda m, n: (0x2f8fc4, 'metal') if n[1] > .2 and m[1] < 60 and m[0] * math.cos(R(-6.7)) - m[2] * math.sin(R(-6.7)) > -2819.8 else None, doors=[(270, 6297.3, 51.6, 2.2, 3.4, 'round', 0x3a3430)])
ALL['nommevennaste'] = simple('nommevennaste', 'w26868108', 0xa9bfae, 0xb3bcc0, [(180, [5555.6, 5563], 57.6, 1.3, 1.4, 'flat'), (90, -4401.6, 60.2, 1.4, 1.3, 'flat'), (0, [-5563.4, -5559, -5554.4], 57.2, 1.1, 1.6, 'flat')])
ALL['mahe'] = simple('mahe', 'w26884183', 0xeae8e2, 0x4f8272, [(180, [-9592.6, -9589.4, -9585.5, -9582.2], 31.2, 1.1, 2.3, 'flat', G9), (0, 9585.4, 31.2, 1.1, 2.2, 'flat'), (0, 9590.4, 31.2, .9, 1.1, 'flat'), (90, 1058.6, 31, .5, 3.2, 'flat', dict(bars=(1, 4)))], mahe, drop=[(9580.8, 1058.6, 2.6, 38)], doors=[(270, -1058.6, 29.8, 1.4, 2.6, 'flat', 0x5a4636)])

# ---- outside the city: no photo model there, so the block alone; looks after photographs where one was found (Saha, Randvere, Rannamõisa, Jüri, Paldiski Nikolai), else a guess
def saha():
    a, ST = 34.6, 0xb9b2a2; L = start('saha', 'w26852428', skin(ST, 0xb5583a, 'tiles', 'stone')); c = ctr(a, 10428.4, -9159.6)
    L.turn((c[0], 0, c[1]), [(1.25, 44.4), (1.25, 53.6)], 12, ST, 'stone', o=L.body); L.turn((c[0], 0, c[1]), [(1.5, 53.5), (0, 57)], 12, 0xb5583a, 'tiles', o=L.body); L.ray(); g = dict(top='point', bars=(2, 3), sur=0xcac3b3, surw=.15, bar=0x8a8272, frame=LEAD, glass=GLASS)
    L.hole(a + 270, 9154.6, 44.6, 1.9, 3.6, 'point', sur=0xcac3b3, surw=.3); L.win(a + 270, 9154.4, 50, .9, 1.7, **g); L.hole(a + 270, 9154, 56.4, .5, .9, 'flat'); L.win(a + 90, -9154.2, 46.8, 1.3, 3.1, **g); L.hole(a + 90, -9154, 55.6, .5, .9, 'flat'); L.win(a, [10435.6, 10440], 46.8, .9, 2.6, **g); L.win(a + 180, [-10440, -10435], 46.8, .8, 2.6, **g)
    for h, SS in ((a + 90, (-9158.6, -9150.2)), (a + 270, (9150.2,)), (a, (10442,)), (a + 180, (-10442,))): L.pil(h, SS, 44.4, 1.1, 2.8, 1.1, ST, 'stone')
    L.band(a + 90, -9158.8, -9149.6, 50.6, .18, .12, 0xcac3b3, 'stone', step=2); L.band(a + 270, 9150, 9159, 52.6, .18, .12, 0xcac3b3, 'stone', step=2); return L
def randvere():
    a, W, RD = 9.3, 0xeeeade, 0x9c3a38; c = ctr(a, 10543.4, 6016.4); L = start('randvere', 'w26898524', skin(W, RD, drop=[(c, a, 2.9, 15.25)]), split=(15.25,))
    many(L, c, a, [(1.35, 13), (1.35, 18)], W, 'plaster', n=4); many(L, c, a, [(1.6, 17.9), (1.1, 18.6), (.5, 20.6), (0, 23.2)], RD, n=4); cross(L, c, 23, 1.5, a + 90, 0x3a3a36, w=.07)
    for i in range(4): F = frame(c, a + 90 * i, 1.35); L.flatpoly(F, [(-.35, 16), (.35, 16), (.35, 17.3), (-.35, 17.3)], .05, BLACK, 'flat')
    g = dict(top='point', bars=(3, 4), sur=0xf8f6ee, surw=.12, glass=GLASS); L.win(a, [10545.8, 10549.4, 10553], 5, 1.2, 2.9, **g); L.win(a + 180, [-10553, -10549.4, -10545.8], 5, 1.2, 2.9, **g)
    p = ctr(a, 0, 6016.6); gable(L, p, a + 270, 2.4, 6.2, 6.4, 7.6, -10542.2, -10540.8, W, RD); L.panel(a + 270, -6016.6, 3.5, 1.4, 2.8, 0x8a6a48, top='point', d=.1); return L
def rannamoisa():
    a, W, RD = 69.5, 0xf0efe9, 0xa03c3c; c = ctr(a, -4681.6, 12747.2); L = start('rannamoisa', 'w81647511', skin(W, RD))
    many(L, c, a, [(.8, 44), (.8, 47.6)], W, 'plaster', n=4); lantern(L, c, a, .8, 47.6, 49.4, .7, 47.8, 1.3, W, n=4, th=.15, kind='plaster'); crossgable(L, c, a, .85, 49.4, 50.3, W, 'plaster', RD, over=.12); cross(L, c, 50.2, 1.2, a + 90, 0x3a3a36, w=.06)
    for q in (12742.6, 12751.8): t = ctr(a, -4681.9, q); many(L, t, a, [(.45, 41), (.45, 44)], W, 'plaster', n=4); many(L, t, a, [(.55, 44), (0, 45.6)], RD, n=4)
    g = dict(top='point', bars=(3, 5), sur=0xffffff, surw=.14, glass=GLASS); L.win(a, rng(-4679, -4666.6, 5), 36.8, 1.3, 3.6, **g); L.win(a + 180, rng(4666.6, 4679, 5), 36.8, 1.3, 3.6, **g); L.win(a + 270, [-12750.4, -12744], 36.8, 1.3, 3.8, **g); L.win(a + 90, 12747, 37, 1.3, 2.8, **g)
    gable(L, ctr(a, 0, 12747.2), a + 270, 2.6, 35.2, 38.4, 39.8, 4681.5, 4683.2, W, RD); L.ray(); L.panel(a + 270, -12747.2, 35.6, 1.5, 2.8, 0x8a4a40, d=.1); rose(L, a + 270, -12747.2, 42.6, .7, GLASS, 0xffffff, n=6); L.pil(a, rng(-4680.8, -4664.9, 6), 35.4, .6, 5, .4, W); L.pil(a + 180, rng(4664.9, 4680.8, 6), 35.4, .6, 5, .4, W); return L
def jyri():  # the block has no tower: its foot from the outline, its heights measured off a photograph against the nave's ridge
    a, ST, RF = 16.1, 0xbba988, 0x707a7e; c = ctr(a, 7709.4, -11015.6); L = start('jyri', 'w26846095', skin(ST, RF, wkind='stone', drop=[(c, a, 3.6, 58)]), split=(58,), foot=43)
    many(L, c, a, [(2.8, 44), (2.8, 58.6), (2.55, 58.9), (2.55, 64.4)], ST, 'stone', n=4); many(L, c, a, [(2.85, 64.4), (2.85, 64.8), (2.2, 65.6)], 0x8d99a0, n=4); many(L, c, a, [(2.3, 65.2), (1.8, 68), (0, 80)], 0x8d99a0); cross(L, c, 79.6, 2.2, a + 90, 0x3a3a36, ball=.2, w=.09)
    for i in range(4): F = frame(c, a + 90 * i, 2.55); [L.flatpoly(F, L.arch(x, 59.6, .95, 3.4, 'point'), .06, BLACK, 'flat') for x in (-.8, .8)]; gable(L, c, a + 90 * i, 2, 65, 65.8, 68, 1, 2.6, 0x8d99a0, 0x8d99a0, 'metal')
    g = dict(top='point', bars=(3, 5), sur=0xd3c6a8, surw=.18, bar=0x8a8272, frame=LEAD, glass=GLASS); L.ray(); L.win(a, [7714.6, 7719.4], 46, 1.4, 4.2, **g); L.win(a, 7728.7, 46.4, 2, 6, **g); L.win(a + 180, [-7719.4, -7714.6], 46, 1.4, 4.2, **g); L.win(a + 180, -7728.7, 46.4, 2, 6, **g); L.win(a + 90, -11015.6, 46, 1.3, 3.6, **g)
    L.panel(a + 270, 11015.6, 43.9, 1.8, 3.6, 0x5a4230, top='point', d=.1); L.win(a + 270, 11015.6, 49.4, 1.2, 3, **g); return L
def pnikolai():
    a, W, RD = 30.9, 0xe2ded4, 0xa8463f; c = ctr(a, -38517.7, 11610.7); L = start('pnikolai', 'w203246515', skin(W, RD, drop=[(c, a, 3, 17.2)]), split=(17.2,))
    many(L, c, a, [(2.35, 16), (2.35, 22.2), (2.75, 22.4), (2.75, 22.8), (0, 23.8)], W, 'plaster', n=4); cross(L, c, 23.6, 1.4, a + 90, 0x3a3a36, w=.07); L.ray()
    for i in range(4): F = frame(c, a + 90 * i, 2.35); L.flatpoly(F, L.arch(0, 18, 1.4, 3.2, 'round'), .05, 0xf2efe6); L.flatpoly(F, L.arch(0, 18.1, 1.1, 2.9, 'round'), .09, 0x9a6a50); L.box(F, 0, 17.3, 5, .25, .2, 0xf2efe6)
    g = dict(bars=(3, 5), sur=0xf2efe6, surw=.12); L.win(a, rng(-38512.6, -38495, 6), 10.4, 1.2, 2.8, **g); L.win(a + 180, rng(38495, 38512.6, 6), 10.4, 1.2, 2.8, **g); L.win(a, -38525.6, 10.2, 1.2, 2.6, **g); L.win(a + 180, 38525.6, 10.2, 1.2, 2.6, **g); L.win(a + 270, [-11614.8, -11606.8], 10.2, 1.2, 2.6, **g); L.panel(a + 270, -11610.8, 9, 1.8, 3.4, 0xb07a66, d=.1); return L
ALL.update(saha=saha, randvere=randvere, rannamoisa=rannamoisa, jyri=jyri, pnikolai=pnikolai)
def pgeorgi():  # a limestone shell with a new roof; the tower ends in a low cap
    a, ST, RD = 33.9, 0xaaa28f, 0xb0583c; L = start('pgeorgi', 'w75268463', skin(ST, RD, 'tiles', 'stone', at=lambda m, n: (0x77746a, 'metal') if n[1] > .25 and m[1] > 25.6 and m[0] * math.cos(R(33.9)) - m[2] * math.sin(R(33.9)) < -37859 else None))
    g = dict(top='round', bars=(4, 8), sur=0xbdb5a2, surw=.25, bar=0xd8d4c8, frame=0xd8d4c8, glass=0x3a4248); L.win(a, [-37865.4, -37858, -37850.6], 11.2, 1.9, 5, **g); L.win(a + 180, [37850.6, 37858, 37865.4], 11.2, 1.9, 5, **g); L.win(a + 90, 13391, 11.4, 1.7, 5, **g)
    for h, S in ((a, -37864.4), (a + 90, 13391), (a + 180, 37864.4), (a + 270, -13391)): L.hole(h, S, 22, .4, 2.2, 'flat')
    L.pil(a, [-37868.6, -37861.8, -37854.4, -37847.4], 9.4, 1.2, 8.4, .7, ST, 'stone'); L.pil(a + 180, [37868.6, 37861.8, 37854.4, 37847.4], 9.4, 1.2, 8.4, .7, ST, 'stone'); L.band(a, -37869.6, -37843.4, 18.1, .5, .3, 0xbdb5a2, 'stone', step=2); L.band(a + 180, 37843.4, 37869.6, 18.1, .5, .3, 0xbdb5a2, 'stone', step=2)
    L.hole(a + 270, -13391, 9.6, 2.2, 5, 'round', sur=0xbdb5a2, surw=.4); L.pil(a + 270, [-13396, -13393.4, -13388.6, -13386], 9.4, .9, 8.6, .3, 0xb5ad9a, 'stone'); return L
def maardu():  # red brick with cream bands, dark onions
    a, BR, CR, RF = 21.9, 0xb4684a, 0xe6d9ba, 0x454f4a; c = ctr(a, 16793.4, -726.9); d = ctr(a, 16808, -726.4); L = start('maardu', 'w26904732', skin(BR, RF, drop=[(c, a, 4.6, 54.2), (d, a, 2.9, 54.6)], plinth=(42.6, 0xcfc6b0, 'stone')), split=(42.6, 54.2, 54.6), foot=40)
    many(L, c, a, [(3.75, 54), (3.75, 54.4), (2.9, 55.6)], RF, n=4); many(L, c, a, [(2.8, 54.6), (2.8, 57.4)], BR, 'plaster'); lantern(L, c, a, 2.75, 57.4, 62.8, 1.35, 58, 3.8, BR, kind='plaster'); many(L, c, a, [(1.4, 57.4), (1.4, 62.8)], 0x3c2f28)
    for y in (57.2, 59.9, 62.5): many(L, c, a, [(2.86, y), (2.95, y + .1), (2.95, y + .35), (2.8, y + .4)], CR, 'plaster')
    many(L, c, a, [(3.15, 62.9), (3.1, 63.1), (.9, 68.6)], RF); many(L, c, a, [(.8, 68.4), (.8, 70.6), (1, 70.7)], BR, 'plaster'); dome(L, c, 1.25, 70.7, 5, RF, 14, onion=.3); cross(L, c, 75.5, 2.4, a, ball=.25, w=.09, orth=True)
    many(L, d, a, [(1.65, 54), (1.65, 56.8), (1.8, 57), (1.8, 57.2)], [BR, CR, CR], 'plaster', n=12); dome(L, d, 1.6, 57.2, 4.6, RF, 14, onion=.3); cross(L, d, 61.6, 2, a, ball=.22, w=.08, orth=True)
    for i in range(6): F = frame(d, a + 60 * i, 1.65); L.flatpoly(F, L.arch(0, 54.8, .5, 1.6, 'round'), .06, GLASS, 'glass')
    g = dict(top='round', bars=(2, 3), sur=CR, surw=.18, bar=0x8a8272); L.win(a, [16797.4, 16799.8, 16802.2], 44.8, .8, 2.2, **g); L.win(a, [16805.8, 16808, 16810.2], 46, .9, 3, **g); L.win(a, 16793, 47.6, .8, 2, **g); L.win(a + 180, [-16802.2, -16799.8, -16797.4], 44.8, .8, 2.2, **g); L.win(a + 180, [-16810.2, -16808, -16805.8], 46, .9, 3, **g); L.win(a + 270, 727, 49.4, .9, 2, **g); L.panel(a + 270, 727, 43, 1.7, 3.4, 0x5a3a2c, top='round', d=.1)
    for h, s0, s1, y in ((a, 16797, 16817, 48.6), (a + 180, -16817, -16797, 48.6), (a, 16790, 16797, 53.4), (a + 270, 723.4, 730.6, 53.4), (a + 180, -16797, -16790, 53.4)): L.band(h, s0, s1, y, .4, .2, CR, step=1.2)
    return L
def psergi():  # L1: tower and cupola where the block has them, looks a guess
    a, W, RF = 31.7, 0xeeece4, 0x4d7f70; c = ctr(a, -37870.4, 12147.8); d = ctr(a, -37861.4, 12146.4); L = start('psergi', 'w213129992', skin(W, RF, drop=[(c, a, 3.4, 22), (d, a, 1.9, 26)]), split=(22, 26))
    many(L, c, a, [(2.3, 19), (2.3, 28)], W, 'plaster'); many(L, c, a, [(2.6, 28), (.7, 36.4)], RF); many(L, c, a, [(.6, 36.2), (.6, 37.4)], W, 'plaster'); dome(L, c, .8, 37.4, 3.4, GOLD, 12, onion=.3); cross(L, c, 40.6, 1.8, a, ball=.18, w=.08, orth=True)
    many(L, d, a, [(1, 24.6), (1, 27.6)], W, 'plaster'); dome(L, d, 1.1, 27.6, 3.2, GOLD, 12, onion=.3); cross(L, d, 30.6, 1.6, a, ball=.16, w=.07, orth=True)
    for i in range(8): F = frame(c, a + 45 * i, 2.3); L.flatpoly(F, L.arch(0, 24, 1, 2.8, 'round'), .06, BLACK, 'flat')
    g = dict(top='round', bars=(2, 3), sur=0xffffff, surw=.15); L.win(a, [-37875.6, -37871, -37866, -37858, -37853.6], 16.6, .9, 2.2, **g); L.win(a + 180, [37853.6, 37858, 37866, 37871, 37875.6], 16.6, .9, 2.2, **g); return L
ALL.update(pgeorgi=pgeorgi, maardu=maardu, psergi=psergi)
ALL['viimsi'] = simple('viimsi', 'w26874157', 0xeceae3, 0x8f979a, [(0, rng(3803, 3828, 7), 4.6, .8, 3, 'flat', dict(bars=(1, 3), sur=0)), (180, rng(-3828, -3803, 7), 4.6, .8, 3, 'flat', dict(bars=(1, 3), sur=0))], lambda L, a: cross(L, ctr(a, 3794.4, 9372.6 * -1 if 0 else 9369.8), 17.2, 2.2, a + 90, 0x3a3a36, w=.1))
ALL['viimsivaba'] = simple('viimsivaba', 'w209359787', 0xece8de, 0x9a5a48, [(0, rng(8045, 8060, 5), 5.6, 1.1, 2, 'flat'), (180, rng(-8060, -8046, 5), 5.6, 1.1, 2, 'flat'), (0, 8040.4, 14.6, .8, 2.4, 'round'), (270, -5791.4, 14.6, .8, 2.4, 'round')], lambda L, a: cross(L, ctr(a, 8040.4, 5791.4), 19.8, 1.8, a + 90, 0x3a3a36, w=.09))
ALL['rohuneeme'] = simple('rohuneeme', 'w226570922', 0xf0eee6, 0x8f4a3c, [(0, [7434, 7437.4, 7440.6], 12.8, .8, 1.9, 'point'), (180, [-7440.6, -7437.4, -7434], 12.8, .8, 1.9, 'point')], lambda L, a: cross(L, ctr(a, 7431.6, 12034.8), 19.1, 1.3, a + 90, 0x3a3a36, w=.06), doors=[(270, -12034.8, 11.8, 1.3, 2.3, 'point', 0x6a4a34)])
