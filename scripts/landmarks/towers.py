# Two of Tallinn's marks seen from everywhere (Martin, 26 Dec 2026): Oleviste's helm with its patches of old copper, the chimney of the power station
# (Energia avastuskeskus, Kultuurikatel). Notes: .claude/rules/places/towers.md
import os, json, math
import numpy as np
from build import *
from churches import R, frame, many, disc, GOLD
GR, BR, DK, MX = 0x84c2a6, 0x7f6853, 0x5f7068, 0x90ae99   # verdigris, copper gone brown, a black patina, brown under green runs

# Oleviste: eight sides, each with its own patches as the photo model has them (elev.py at 269, 314 ... 224; the same on photographs from Toompea and Lai).
# ( y0, y1, from, to, colour ): from, to = -1..1 across the side seen from outside, the first that fits wins, else green
HELM = [(6.75, 73.3), (6.3, 74.6), (5.75, 77), (5.3, 80), (4.85, 83), (4.2, 88), (3.62, 93.8), (2.95, 100.9), (2.35, 108.6), (1.52, 118), (.92, 127), (.12, 135.2)]
SIDES = {
    269: [(75, 77.5, -.35, .5, GR), (75, 103.2, -1, 1, BR), (108.5, 118.3, -1, 1, BR), (73, 75, -1, 1, DK)],
    314: [(73, 82.9, -1, 1, GR), (82.9, 100, -1, 1, BR), (100, 103.2, -1, -.2, BR), (108.5, 118.3, -1, 1, BR)],
    359: [(75, 82.9, -1, -.5, GR), (75, 86.6, -.5, .55, MX), (75, 103, -1, 1, BR), (108.3, 117.9, -1, 1, BR), (73, 75, -1, 1, GR)],
    44: [(75, 78.4, -1, .2, MX), (75, 95.8, -1, 1, BR), (108.3, 117.2, -1, .75, BR), (73, 75, -1, 1, MX)],
    89: [(73, 78.6, -1, 1, MX), (78.6, 93.7, -1, 1, DK)],
    134: [(73, 94.6, -1, 0, DK), (73, 96.8, 0, 1, DK)],
    179: [(73, 94.3, -1, 1, DK), (99.3, 106.7, .45, 1, BR)],
    224: [(75, 94.3, -1, -.5, DK), (94.3, 99.3, -1, -.5, GR), (73, 106.7, -1, 1, BR)],
}
def helm(L, c, off=0):
    w = lambda y: float(np.interp(y, [p[1] for p in HELM], [p[0] for p in HELM])); T = math.tan(math.pi / 8)
    for a, P in SIDES.items():
        put, n, t = frame(c, a); Y = sorted({round(y, 2) for y in [p[1] for p in HELM] + [v for p in P for v in p[:2]] if 73.3 <= y <= 135.2})
        for y0, y1 in zip(Y, Y[1:]):
            X = sorted({-1., 1.} | {v for p in P if p[0] < (y0 + y1) / 2 < p[1] for v in p[2:4]}); k = (w(y0) - w(y1)) / (y1 - y0); m = n + np.array([0, k, 0]); m /= np.linalg.norm(m)
            for x0, x1 in zip(X, X[1:]):
                q = next((p[4] for p in P if p[0] < (y0 + y1) / 2 < p[1] and p[2] < (x0 + x1) / 2 < p[3]), GR); h0, h1 = w(y0) * T, w(y1) * T
                L.body.poly([put(x0 * h0, y0, w(y0)), put(x1 * h0, y0, w(y0)), put(x1 * h1, y1, w(y1)), put(x0 * h1, y1, w(y1))], m, q, 'metal')
        G = lambda y, e: (lambda r, h, d=0: put(r, h, w(h) + d + e))   # on the leaning side
        for y in {269: (82.3, 96.1), 314: (89.8, 101.8), 359: (82, 95.7, 113.4), 44: (89.7,), 89: (82,), 134: (82,), 179: (82,), 224: (82, 89.8, 101.8)}[a]:   # hatches: a green frame, a dark opening
            g = G(y, .12); s = .5; L.det.poly([g(-s, y - s), g(s, y - s), g(s, y + s), g(-s, y + s)], n, 0x9cc9b4, 'metal'); g = G(y, .16); s = .27; L.det.poly([g(-s, y - s), g(s, y - s), g(s, y + s), g(-s, y + s)], n, 0x23282a, 'flat')
        for y in (107.9 if a in (89, 134) else 113.5, 118.7, 124.3): g = G(y, .1); L.det.poly([g(.27 * math.cos(q), y + .4 * math.sin(q)) for q in [i * math.pi / 4 for i in range(8)]], n, 0x2f3a35, 'flat')
        if a % 90 > 60:   # the green hatches at the foot
            for y in (75.3,): g = lambda r, h, e=0: put(r, h, w(y) + e); L.det.poly([g(-.8, y, .5), g(.8, y, .5), g(.8, y + 1.3, .5), g(0, y + 2.3, .5), g(-.8, y + 1.3, .5)], n, GR, 'metal'); L.det.poly([g(-.45, y + .2, .55), g(.45, y + .2, .55), g(.45, y + 1.3, .55), g(-.45, y + 1.3, .55)], n, 0x2a3330, 'flat')
    # the ball and the cross, the aerials up the south-east side
    put, n, t = frame(c, 359); L.bar(put(0, 134.6), put(0, 138.8), .13, 0x6d5a2a, 'flat', L.body); L.turn((c[0], 135.9, c[1]), [(0, -.55), (.48, -.28), (.55, 0), (.48, .28), (0, .55)], 8, GOLD, 'flat', o=L.body)
    L.bar(put(-.7, 138), put(.7, 138), .12, GOLD, 'flat'); L.bar(put(0, 137), put(0, 139), .12, GOLD, 'flat')
    p, n, t = frame(c, 62)
    for y in (116.8, 119.6, 122.4, 125.2): L.bar(p(0, y, w(y) - .2), p(0, y, w(y) + 2), .07, 0x9aa0a0, 'metal'); L.bar(p(0, y - .9, w(y) + 1.9), p(0, y + .9, w(y) + 1.9), .06, 0x9aa0a0, 'metal')

def oleviste_top(L):  # called by specs.py: over the tower's walls
    c = (407.85, -515.8); a = -1
    many(L, c, a, [(7.85, 72.7), (8.15, 73), (8.15, 73.35), (0, 73.4)], 0x3d4442, n=4)   # the dark cornice with the walk on it
    for i in range(4):
        put, n, t = frame(c, a + 90 * i, 8)
        for h in (73.9, 74.45): L.bar(put(-8, h), put(8, h), .06, 0x2b3130, 'metal')
        for r in np.linspace(-8, 8, 17): L.bar(put(r, 73.3), put(r, 74.5), .05, 0x2b3130, 'metal')
        put, n, t = frame(c, a + 90 * i + 45, 7 * math.sqrt(2)); p = put(0, 0); q = (p[0], p[2])   # the four small spires on the corners
        many(L, q, a, [(1.15, 73.3), (1.15, 74.9), (1.3, 75), (1.3, 75.25), (.8, 75.6), (.42, 78.6), (0, 83.2)], GR); L.bar(p + np.array([0, 82.6, 0]), p + np.array([0, 84.2, 0]), .07, 0x6d5a2a, 'flat'); L.turn((p[0], 83.5, p[2]), [(0, -.2), (.2, 0), (0, .2)], 6, GOLD, 'flat')
    helm(L, c)

def korsten():
    # brick, 1948: the lidar's top 93 m over the sea = 90 m over the yard (102.5 m from the foundation, kultuurikatel.ee). Widths off the photo model, bands and galleries off a photograph from Oleviste
    P = Polygon(json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/outlines.json'))['korsten']); c = (P.centroid.x, P.centroid.y); L = LM('korsten', P.buffer(.9), None, foot=5); n = 24
    turn = lambda Q, col, kind, o=None: L.turn((c[0], 0, c[1]), Q, n, col, kind, o=o or L.body); r = lambda y: 4.4 + (3.0 - 4.4) * (y - 12.4) / (93 - 12.4)
    turn([(5.75, 1.6), (5.6, 4.3)], 0xa39d8e, 'stone'); turn([(5.6, 4.3), (5.12, 5)], 0x7c776c, 'concrete')
    turn([(5.12, 5), (5.05, 11.4)], 0x9a7665, 'brick'); turn([(5.05, 11.4), (5.3, 11.7), (5.3, 12), (4.5, 12.4)], 0x8a6858, 'brick')
    Y = [12.4, 26, 42, 60, 78, 90.6]; K = [0xa87c69, 0xb68471, 0xc89078, 0xd4977b, 0xca8d74]
    for y0, y1, k in zip(Y, Y[1:], K): turn([(r(y0), y0), (r(y1), y1)], k, 'brick')
    turn([(r(90.6), 90.6), (r(90.6) + .12, 90.8), (r(93) + .12, 92.8), (r(93), 93), (r(93) - .5, 93), (r(93) - .5, 90)], 0xa87662, 'brick'); turn([(2.5, 90), (0, 90.02)], 0x17120f, 'flat')
    y = 13.2
    while y < 90: L.turn((c[0], 0, c[1]), [(r(y) + .035, y), (r(y) + .035, y + .13)], n, 0x2f2622, 'metal', o=L.det); y += 1.62
    for y in (76.7, 88.7):   # two galleries
        e = r(y); turn([(e, y - .05), (e + 1.05, y), (e + 1.05, y + .14), (e, y + .16)], 0x33302d, 'metal')
        for i in range(n):
            f = lambda j, R0, h: np.array([c[0] + R0 * math.sin(j * 2 * math.pi / n), h, c[1] + R0 * math.cos(j * 2 * math.pi / n)])
            L.bar(f(i, e + 1, y), f(i, e + 1, y + 1.1), .06, 0x33302d, 'metal'); L.bar(f(i, e + 1, y + 1.1), f(i + 1, e + 1, y + 1.1), .06, 0x33302d, 'metal'); L.bar(f(i, e + 1, y + .55), f(i + 1, e + 1, y + .55), .04, 0x33302d, 'metal')
            if i % 3 == 0: L.bar(f(i, e, y - 1), f(i, e + .95, y), .07, 0x33302d, 'metal')
    p, m, t = frame(c, 250)   # the ladder in its hoops, lightning rods
    for s in (-.22, .22): L.bar(p(s, 5.2, 5.4), p(s, 11.8, 5.5), .05, 0x33302d, 'metal'); L.bar(p(s, 12.2, r(12.4) + .35), p(s, 92, r(92) + .35), .05, 0x33302d, 'metal')
    for y in np.arange(13, 92, 1.3): L.bar(p(-.4, y, r(y) + .05), p(-.4, y, r(y) + .95), .035, 0x33302d, 'metal'); L.bar(p(.4, y, r(y) + .05), p(.4, y, r(y) + .95), .035, 0x33302d, 'metal'); L.bar(p(-.4, y, r(y) + .95), p(.4, y, r(y) + .95), .035, 0x33302d, 'metal')
    for i in range(5): q, m, t = frame(c, i * 72 + 20, r(93)); L.bar(q(0, 91), q(0, 95.8), .06, 0x3a3835, 'metal', L.body)
    return L
ALL = dict(korsten=korsten)
