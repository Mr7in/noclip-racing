# Balti jaam (Martin, 26 Dec 2026: "ehita välja ka Balti jaamahoone, nii see vana kui uus. Ja ... kogu rongi ehita välja oma aladega"): the main building of 1870 / 1967 with its
# canopies and the glass gangway, the pavilion of the suburban trains, the hotel (2005), the steam engine L-2317 in the car park. Everything stands in the station's own frame:
# s along the front (heading 33 seen from Toompuiestee, s to the right), t towards the street, h over the sea. Plan and heights: the photo model's roofs, the 2023 orthophoto turned
# into the frame; looks: photographs (Wikipedia, 2009..2023; looked at only). Notes: .claude/rules/places/station.md
import math, os, json, struct, shapely
import numpy as np
from shapely.geometry import Polygon, LineString
from build import *
from town3 import Frame, BJ, RAIL
from town2 import UP, label
F = Frame(math.cos(math.radians(33)), -math.sin(math.radians(33)))
STONE, EDGE, ROOF, DARK, PALE = 0xd9d2c1, 0x8d8f8e, 0x55565a, 0x2b2f33, 0xdedcd4
rng = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]
def plan(*Q): return unary_union([Polygon([(p[0], p[2]) for p in (F(s0, t0), F(s1, t0), F(s1, t1), F(s0, t1))]) for s0, s1, t0, t1 in Q])
def col(o, s, t, y0, y1, r=.17, c=DARK, n=8): p = F(s, t); return p, [(r, y0), (r, y1)], n, c
def post(L, s, t, y0, y1, r=.17, c=DARK, o=None): p = F(s, t); L.turn((p[0], 0, p[2]), [(r, y0), (r, y1)], 8, c, 'metal', o=o or L.body)
def face(side, s, t):  # put( r, h, d ) on a wall of the frame seen from outside, r to the right
    d, m = {'n': (-F.u, -F.n), 's': (F.u, F.n), 'w': (F.n, -F.u), 'e': (-F.n, F.u)}[side]; p = F(s, t); return (lambda r, h, e=0: p + d * r + UP * h + m * e), m, d
def rect(L, G, r0, r1, h0, h1, e, c, k='flat', o=None): (o or L.det).poly([G[0](r0, h0, e), G[0](r1, h0, e), G[0](r1, h1, e), G[0](r0, h1, e)], G[1], c, k)
def glazed(L, G, r0, r1, h0, h1, nx, ny, glass=0x35454e, bar=0x23282b, e=.06, w=.09):
    rect(L, G, r0, r1, h0, h1, e, glass, 'glass')
    for x in rng(r0, r1, nx + 1): rect(L, G, x - w / 2, x + w / 2, h0, h1, e + .05, bar, 'metal')
    for y in (ny if hasattr(ny, '__iter__') else rng(h0, h1, ny + 1)): rect(L, G, r0, r1, y - w / 2, y + w / 2, e + .05, bar, 'metal')
SLAB = {  # the letters of TALLINN: strokes with slab serifs in a unit square ( x0, y0, x1, y1 ) or four corners
    'T': [(.0, .84, 1, 1), (0, .66, .1, .9), (.9, .66, 1, .9), (.4, 0, .6, .9), (.24, 0, .76, .12)],
    'A': [((.38, 1), (.02, 0), (.2, 0), (.5, .86)), ((.62, 1), (.5, .86), (.76, 0), (.98, 0)), (.24, .28, .76, .42), (0, 0, .32, .1), (.64, 0, 1, .1), (.36, .88, .64, 1)],
    'L': [(.16, 0, .36, 1), (.02, .88, .52, 1), (.02, 0, .98, .14), (.86, 0, .98, .34)],
    'I': [(.4, 0, .6, 1), (.22, .88, .78, 1), (.22, 0, .78, .12)],
    'N': [(.1, 0, .24, 1), (.76, 0, .9, 1), ((.08, 1), (.7, 0), (.9, 0), (.3, 1)), (0, .88, .3, 1), (.6, .88, 1, 1), (0, 0, .36, .12)],
}
def big(L, G, txt, r0, pitch, w, h, y, c=0x16181b, th=.28):
    for i, ch in enumerate(txt):
        for q in SLAB[ch]:
            P = [(q[0], q[1]), (q[2], q[1]), (q[2], q[3]), (q[0], q[3])] if not isinstance(q[0], tuple) else list(q)
            P = [(r0 + i * pitch + a * w, y + b * h) for a, b in P]
            for e, m in ((th / 2, 1), (-th / 2, -1)): L.body.poly([G[0](*p, e) for p in P], G[1] * m, c, 'metal')
            for a, b in zip(P, P[1:] + P[:1]):
                n = G[2] * (b[1] - a[1]) - UP * (b[0] - a[0]); k = np.linalg.norm(n)
                if k > .01: L.det.poly([G[0](*a, -th / 2), G[0](*b, -th / 2), G[0](*b, th / 2), G[0](*a, th / 2)], n / k, 0xd5d3cc, 'metal')
        for a in (.2, .8): L.bar(G[0](r0 + (i * pitch) + a * w, y - .55, 0), G[0](r0 + i * pitch + a * w, y + .1, 0), .07, 0x5d6062, 'metal'); L.bar(G[0](r0 + i * pitch + a * w, y - .5, -1.3), G[0](r0 + i * pitch + a * w, y + h * .55, -.1), .05, 0x5d6062, 'metal')
    L.bar(G[0](r0, y - .1, 0), G[0](r0 + pitch * (len(txt) - 1) + w, y - .1, 0), .1, 0x5d6062, 'metal')

def baltijaam():
    P = plan((6, 103.6, -411.9, -374.6), (-6.9, 6.2, -380.5, -377.4)); L = LM('baltijaam', P, None, foot=16); o, q = L.body, L.det; g = 15.2; w = dict(bars=(1, 5), glass=0x2f3a42, bar=0x9a978e, frame=0x4c5052)
    # the block: beige stone slabs, a thin metal edge, the raised roof over the old hall with its strip of roof lights
    F.box(o, 15, 80, -405.8, -375.1, g, 28.3, STONE, 'slab', skip='bt'); F.box(o, 14.92, 80.08, -405.88, -375.02, 28.3, 28.52, EDGE, 'metal', top=(ROOF, 'concrete'), skip='b')
    F.box(o, 23.5, 71, -404.6, -391.4, 28.5, 29.7, PALE, 'plaster', top=(ROOF, 'concrete'), skip='b'); G = face('s', 23.5, -391.4); glazed(L, G, .4, 47.1, 28.65, 29.55, 24, 1)
    for s, t, a, b, h in ((18, -401, 1.6, 2.4, 1.3), (18.4, -396, 1.2, 1.8, 1), (19, -386, 2, 1.6, 1.2), (74.5, -399, 1.1, 7, 1), (76.5, -388, 1.4, 1.4, 1.1), (45, -383, 1.2, 1.2, .9), (60, -380, 5, .7, .8), (72, -379.4, 6, .7, .8), (33, -388, 2.4, .9, .8)): F.box(q, s, s + a, t, t + b, 28.5, 28.5 + h, 0xb9bcbc, 'metal', skip='b')
    L.ray()
    # the front to Toompuiestee: one great window between stone ends (s 24..69.6), the entrance bay beside it (70.3..79.4); small slits over it
    G = face('s', 0, -375.1); L.det.poly([G[0](23.9, 15.5, .02), G[0](79.6, 15.5, .02), G[0](79.6, 25.1, .02), G[0](23.9, 25.1, .02)], G[1], 0x1f2427, 'flat')
    glazed(L, G, 24, 69.6, 16.7, 25, 19, (16.75, 20.15, 21.6, 24.95)); glazed(L, G, 70.3, 79.5, 15.6, 25, 4, (15.6, 18.6, 20.15, 21.6, 24.95)); rect(L, G, 24, 69.6, 15.5, 16.7, .1, 0xcfcac0, 'slab')
    for x in rng(27.8, 75.4, 11): rect(L, G, x - .22, x + .22, 26.5, 27.4, .04, 0x57564f)
    for x in rng(25.2, 68.4, 10): rect(L, G, x - .9, x + .9, 16.9, 20, .11, (0xd8d6cf, 0x9dbcb6)[int(x) % 2], 'flat')   # (posters behind the glass)
    txt = lambda s, h, z, t, c, d=.4: label(q, lambda r, y: G[0](s + r, h + y, d), G[1], t, z, c)
    txt(29.8, 22.6, 1.75, 'SELVER', 0xd0202a); txt(50.4, 22.9, 1.2, 'Go Travel', 0x35b6b4); txt(75, 17.9, .8, 'BURGER', 0xd9391f)
    R = face('s', 0, -375.5); label(q, lambda r, y: R[0](49 + r, 29.3 + y, 0), R[1], 'GoGroup', 1.6, 0x24272a); [L.bar(R[0](s, 28.4, 0), R[0](s, 29.4, 0), .06, 0x5d6062) for s in (45, 47, 49, 51, 53)]
    # the track side and the ends: tall narrow windows; the clock looks east
    L.win(213, rng(-77.6, -17.4, 26), 21.4, 1.4, 5.4, **w); L.win(303, [-398.8, -397, -395.2, -391, -389.1, -387.2, -383.4, -381.6, -379.8], 21.5, .75, 5.2, **w)
    L.win(123, [382.6, 384.4, 387.7, 389.5, 392.7, 394.4, 397.4, 399.2], 21.6, .75, 5.4, **w); L.win(123, [382.6, 384.4, 387.7, 389.5], 16.9, .75, 2.2, **{**w, 'bars': (1, 2)})
    C = face('e', 80, -378.6); H = lambda r, h, e=0: C[0](r, h, e)
    for i in range(12):
        a = i / 6 * math.pi; x, y = math.sin(a), math.cos(a); q.poly([H(x * .85 - y * .05, 26.2 + y * .85 + x * .05, .06), H(x * .85 + y * .05, 26.2 + y * .85 - x * .05, .06), H(x * 1.15 + y * .05, 26.2 + y * 1.15 - x * .05, .06), H(x * 1.15 - y * .05, 26.2 + y * 1.15 + x * .05, .06)], C[1], DARK, 'flat')
    for a, l in ((-1.45, .8), (1.75, .55)): x, y = math.sin(a) * l, math.cos(a) * l; L.bar(H(0, 26.2, .1), H(x, 26.2 + y, .1), .07, DARK)
    # TALLINN on the edge of the roof, to the tracks
    big(L, face('w', 15.2, 0), 'TALLINN', -404.7, 2.78, 2.05, 2.15, 29.1)
    # the canopy along the first track and round the west end: a flat slab on dark posts; under it the wall is cream, with doors, boards and orange parcel lockers
    for s0, s1, t0, t1 in ((6.5, 80, -411.5, -405.8), (6.5, 15, -405.8, -377)): F.box(o, s0, s1, t0, t1, 20, 20.6, 0xd3d2cb, 'plaster', top=(ROOF, 'concrete'))
    for s in rng(8, 78, 13): post(L, s, -410.3, 15, 20)
    for t in (-404, -397.4, -390.8, -384.2, -378): post(L, 7.6, t, 15, 20)
    N = face('n', 0, -405.8); rect(L, N, -80, -15, 15.2, 20, .03, 0xe7e0c6, 'plaster')
    for x in rng(-77, -18.5, 12): glazed(L, N, x - 1.5, x + 1.5, 16.6, 19.2, 3, 1)
    for x in (-71.5, -45.2, -29.3): glazed(L, N, x - .95, x + .95, 15.3, 18, 2, 1, glass=0x23282b)
    W = face('w', 15, 0); rect(L, W, -405.8, -377, 15.2, 20, .03, 0xe7e0c6, 'plaster'); glazed(L, W, -402.6, -401.2, 15.3, 17.8, 1, 1, glass=0x1d2022); rect(L, W, -404.9, -403.1, 16.2, 17.7, .08, 0xf1f0ea); glazed(L, W, -389.4, -387.6, 15.3, 17.9, 2, 1, glass=0x23282b)
    F.box(o, 14.2, 15, -398.6, -391.4, 15.3, 17.5, 0xe2571b, 'metal', top=(0xc94c17, 'metal')); [rect(L, face('w', 14.2, 0), t - .02, t + .02, 15.4, 17.4, .02, 0x7d2f0d) for t in rng(-398.6, -391.4, 13)]
    F.box(q, 6.35, 6.6, -402.6, -399.6, 18.3, 19.6, 0x141618, 'metal'); label(q, lambda r, y: face('w', 6.35, -401.1)[0](r, 18.95 + y, .03), -F.u, 'Väljuvad rongid', .2, 0xf0a43a); [rect(L, face('w', 6.35, -401.1), -1.3, 1.3, y, y + .08, .03, 0xd98a2a) for y in (18.45, 18.6, 18.75)]
    # the low wing to the pavilion
    F.box(o, 80, 103.6, -402.2, -394.9, 15, 20.2, 0xd5cfbf, 'plaster', skip='bt'); F.box(o, 80, 103.6, -402.4, -394.7, 20.2, 20.5, EDGE, 'metal', top=(ROOF, 'concrete'))
    glazed(L, face('n', 0, -402.2), -102.6, -81, 16.6, 19.4, 14, 2); glazed(L, face('s', 0, -394.9), 84, 95, 16.2, 19.2, 6, 1); q.poly([face('s', 0, -394.9)[0](*p, .1) for p in ((97, 15.4), (103.4, 15.4), (103.4, 19.9), (99, 19.9), (97.4, 18))], F.n, 0x57702f, 'grass')
    # the bus stops' roof along Toompuiestee: out from the entrance, then narrowing to the east
    A = [(56.5, -375), (71, -375), (71, -369.3), (105.6, -364.6), (105.6, -360.4), (56.5, -360.4)]; Q = [(p[0], p[2]) for p in (F(*a) for a in A)]; L.prism(Q, 19.4, 19.95, 0xe2e1db, 'metal', top=(0x606165, 'concrete')); [o.tri(*[np.array([p[0], 19.4, p[1]]) for p in list(t.exterior.coords)[:3]], -UP, 0xc9cacb, 'metal') for t in __import__('shapely').constrained_delaunay_triangles(Polygon(Q)).geoms]
    for s in rng(58, 103.5, 8): post(L, s, -361.7, 15.3, 19.4, .24)
    for s, t in ((58, -368.6), (64.4, -368.6), (70, -370.4), (58, -374.2), (83, -366.4), (94, -364.9)): post(L, s, t, 15.3, 19.4, .24)
    for s in (62, 74.6, 87.2, 99.8): F.box(q, s, s + 2, -363.4, -362.9, 16, 16.08, 0x8a5a34, 'boards'); F.box(q, s, s + 2, -362.95, -362.9, 16.1, 16.5, 0x8a5a34, 'boards'); [F.box(q, s + a, s + a + .06, -363.4, -362.9, 15.5, 16, DARK, 'metal') for a in (.2, 1.7)]
    # the glass gangway to the hotel over the canopy
    F.box(o, -6.5, 15, -380.2, -377.8, 20.75, 21.35, 0x8b9294, 'metal', skip='ew'); F.box(o, -6.5, 15, -380.2, -377.8, 21.35, 25.1, 0x7f9ea6, 'glass', skip='tbew'); F.box(o, -6.6, 15, -380.3, -377.7, 25.1, 25.45, 0x9aa1a3, 'metal', skip='ew')
    for sd, t, sg in (('s', -377.8, 1), ('n', -380.2, -1)):
        K = face(sd, 0, t); X = [sg * v for v in rng(-6.5, 15, 15)]
        for x in X: rect(L, K, x - .06, x + .06, 21.3, 25.1, .05, 0x4d5557, 'metal')
        for a, b in zip(X[::2], X[1::2]): q.poly([K[0](a - .12, 21.4, .03), K[0](a + .12, 21.4, .03), K[0](b + .12, 25, .03), K[0](b - .12, 25, .03)], K[1], 0xc7ccca, 'metal')
        rect(L, K, min(X), max(X), 22.3, 22.38, .06, 0xb9a23c, 'metal')
    return L

def pavil():
    P = plan((103.7, 146.4, -455.8, -394.6)); L = LM('pavil', P, None, foot=16); o, q = L.body, L.det; g = 15.2
    # flat roofs: the wide one before the platforms, the strips round the little yard; under the first one stands open on posts to the tracks
    top = lambda s0, s1, t0, t1, c=ROOF, e=0xd9d8d2: F.box(o, s0, s1, t0, t1, 20.2, 20.8, e, 'metal', top=(c, 'concrete'))
    top(103.6, 118.6, -455.5, -395); top(118.6, 146.2, -403.2, -395); top(134.6, 146.2, -442.6, -403.2, 0xc9c9c6); top(118.6, 134.6, -442.6, -415.4)
    for t in rng(-454.4, -405, 7): post(L, 104.6, t, 15, 20.2, .2); post(L, 109.6, t, 15, 20.2, .2)
    for s, t in ((114, -454.4), (118, -454.4), (118, -448)): post(L, s, t, 15, 20.2, .2)
    W = 0xd8d2c4
    F.box(o, 111, 118.6, -442.6, -395, g, 20.2, W, 'plaster', skip='bt'); F.box(o, 103.6, 111, -402.4, -395, g, 20.2, W, 'plaster', skip='bt'); F.box(o, 118.6, 146, -402.8, -395.2, g, 20.2, W, 'plaster', skip='bt'); F.box(o, 134.8, 146, -442.4, -402.8, g, 20.2, W, 'plaster', skip='bt'); F.box(o, 118.6, 134.8, -442.4, -415.6, g, 20.2, W, 'plaster', skip='bt')
    glazed(L, face('w', 111, 0), -441.6, -404, 15.6, 19.6, 24, (15.6, 18.2, 19.6)); glazed(L, face('e', 146, 0), 396.6, 440.8, 16.2, 19.9, 28, (16.2, 18.7, 19.9), glass=0x3b4a52); rect(L, face('e', 146, 0), 411, 414, 19, 19.8, .16, 0xc03a55); glazed(L, face('s', 0, -395.2), 119.5, 145, 16.1, 19.8, 15, (16.1, 18.6, 19.8)); glazed(L, face('s', 0, -395), 104.6, 117.6, 16.1, 19.8, 8, (16.1, 18.6, 19.8)); glazed(L, face('n', 0, -442.5), -145, -119.4, 16.1, 19.8, 15, (16.1, 18.6, 19.8))
    # the hall: a white shell bent over glass, drawn in at its long sides
    n = 12; T0, T1 = -442, -417.6; m = (T0 + T1) / 2; half = (T1 - T0) / 2; arc = lambda t: 23.7 + 2.5 * (1 - ((t - m) / half) ** 2); inn = lambda t: 118.9 + .9 * ((t - m) / half) ** 2; T = rng(T0, T1, n + 1)
    for a, b in zip(T, T[1:]):
        for d, nn, c in ((.0, 1, 0xeceae4), (-.45, -1, 0xc9c9c4)):
            A = [F(inn(a), a, arc(a) + d), F(262 - inn(a), a, arc(a) + d), F(262 - inn(b), b, arc(b) + d), F(inn(b), b, arc(b) + d)]; v = np.cross(A[1] - A[0], A[3] - A[0]); v /= np.linalg.norm(v); v *= np.sign(v[1]) * nn; o.poly(A, v, c, 'metal')
        for S, m1 in ((lambda t: inn(t), -F.u), (lambda t: 262 - inn(t), F.u)): o.poly([F(S(a), a, arc(a) - .45), F(S(b), b, arc(b) - .45), F(S(b), b, arc(b)), F(S(a), a, arc(a))], m1, 0xeceae4, 'metal')
        if a > T0 + 1 and b < T1 - 1:
            for S, m1 in ((120.6, -F.u), (141.4, F.u)): o.poly([F(S, a, 20.8), F(S, b, 20.8), F(S, b, arc(b) - .4), F(S, a, arc(a) - .4)], m1, 0x3c4d56, 'glass'); L.bar(F(S, a, 20.8) + m1 * .06, F(S, a, arc(a) - .4) + m1 * .06, .1, 0xd9d8d2)
    for t, m1 in ((T0, -F.n), (T1, F.n)): o.poly([F(119.8, t, arc(t) - .45), F(142.2, t, arc(t) - .45), F(142.2, t, arc(t)), F(119.8, t, arc(t))], m1, 0xeceae4, 'metal')
    for sd, t in (('n', T[1]), ('s', T[-2])): G = face(sd, 0, t); a, b = sorted(((120.6 if sd == 's' else -120.6), (141.4 if sd == 's' else -141.4))); o.poly([G[0](a, 20.8), G[0](b, 20.8), G[0](b, 23.9), G[0](a, 23.9)], G[1], 0x3c4d56, 'glass'); glazed(L, G, a, b, 20.9, 23.8, 14, 1)
    label(q, lambda r, y: face('e', 146.2, -419)[0](r, 20.9 + y, .1), F.u, 'BALTI JAAM', 1.1, 0x23272b)
    return L

def shnelli():
    P = plan((-50, -6, -384.2, -367.6)); L = LM('shnelli', P, None, foot=16); o, q = L.body, L.det; g = 14.8; BRN, WHT = 0x8f827c, 0xe3e4e6
    F.box(o, -49.5, -10.4, -375.2, -368.1, 18.6, 36.7, BRN, 'slab', skip='bt'); F.box(o, -49.5, -10.4, -383.7, -375.2, g, 36.7, WHT, 'plaster', skip='bt'); F.box(o, -10.4, -6.5, -383.7, -375.2, g, 36.7, WHT, 'plaster', skip='btw')
    F.box(o, -49.5, -10.4, -375.2, -368.1, 18.5, 18.6, 0xc9c8c4, 'plaster', skip='tnsew'); F.box(o, -49.6, -6.4, -383.8, -368, 36.7, 36.95, EDGE, 'metal', top=(ROOF, 'concrete'), skip='b'); F.box(o, -11, -6.6, -378, -375.4, 36.9, 37.8, 0xb9bcbc, 'metal', skip='b')
    # the corner of green glass where the gangway comes in
    F.box(o, -10.4, -6.6, -375.2, -371.4, g, 36.7, 0x3d6f6a, 'glass', skip='b', top=(ROOF, 'concrete'))
    for y in np.arange(15.4, 36.8, 2.85): rect(L, face('s', 0, -371.4), -10.4, -6.6, y, y + .14, .05, 0x9fb5b0, 'metal'); rect(L, face('e', -6.6, 0), 371.4, 375.2, y, y + .14, .05, 0x9fb5b0, 'metal')
    for s in (-9.1, -7.9): rect(L, face('s', 0, -371.4), s - .05, s + .05, 15, 36.7, .06, 0x9fb5b0, 'metal')
    Y = [20.4 + 2.86 * i for i in range(6)]; W = lambda G, x, y, w, h: (rect(L, G, x - w / 2 - .08, x + w / 2 + .08, y - .08, y + h + .08, .03, 0xc9c6c0), rect(L, G, x - w / 2, x + w / 2, y, y + h, .06, 0x2e3a43, 'glass'), rect(L, G, x - .04, x + .04, y, y + h, .09, 0xb9b6b0))
    S, N, E, V = face('s', 0, -368.1), face('n', 0, -383.7), face('e', -6.5, 0), face('w', -49.5, 0)
    for y in Y:
        for x in (-47.3, -44.4, -41, -38, -34.7, -31.7, -28.4, -25.4, -22.1, -19.2, -15.8, -12.9): W(S, x, y - .1, 2.5, 1.15)
        for x in (8.2, 18.6, 22.4, 25, 28.8, 31.3, 35.1, 37.6, 41.4, 44): W(N, x, y - .1, 1.8, .95)
        W(E, 378.7, y - .1, 1.1, 1.3); W(V, -376.4, y - .1, 1.1, 1.3)
    rect(L, N, 12, 15, 23.8, 33.6, .08, 0x1c7f9c); rect(L, face('e', -10.4, 0), 370, 371.3, 20.6, 30.5, .08, 0x1c93b4)
    # the ground floor stands back behind posts; the forecourt's names over it
    F.box(o, -49.4, -10.5, -375.2, -371.6, g, 18.5, 0x3a474e, 'glass', skip='tbn'); [rect(L, face('s', 0, -371.6), x - .05, x + .05, 15, 18.5, .05, 0xc9cbca, 'metal') for x in rng(-49.4, -10.5, 24)]
    for s in rng(-49, -11, 8): post(L, s, -368.6, 14.9, 18.5, .22, 0x74706b)
    label(q, lambda r, y: S[0](-16.6 + r, 19 + y, .16), S[1], 'GO HOTEL SHNELLI', .62, 0xf2f3f1); glazed(L, N, 26, 43.5, 15.2, 18.2, 11, 1)
    for t in rng(-382.4, -377, 5):   # the panels on the roof
        for s in np.arange(-44, -13, 4.2): q.poly([F(s, t, 37), F(s + 4, t, 37), F(s + 4, t + 1.05, 37.22), F(s, t + 1.05, 37.22)], np.array([0, 1, 0]) - F.n * .2, 0x1c2536, 'glass')
    return L

def l2317():
    # the steam engine L-2317 (2-10-0, 1950s) on its piece of track, chimney to the west, seen from the first platform and the car park; its place: the 2023 orthophoto
    P = plan((-98, -70, -371, -367)); L = LM('l2317', P, None); L.nocut = True; o, q = L.body, L.det; t0 = -369; y = 15.35; BL, RD, GRY = 0x1b1c1e, 0xa3271f, 0x3a3c3e
    F.box(o, -98, -70.4, t0 - 1.7, t0 + 1.7, 14.6, y - .15, 0x7c766b, 'concrete', skip='b')
    for g in (-.76, .76): F.box(q, -97.6, -70.8, t0 + g - .04, t0 + g + .04, y - .15, y, 0x6b5a4c, 'metal', skip='b')
    X = lambda s, r, h: F(s, t0 + r, y + h)
    def tube(s0, s1, r, h, c, n=14, r1=None):
        r1 = r1 or r
        for i in range(n):
            a, b = i / n * 2 * math.pi, (i + 1) / n * 2 * math.pi; m = (a + b) / 2; o.poly([X(s0, r * math.sin(a), h + r * math.cos(a)), X(s1, r1 * math.sin(a), h + r1 * math.cos(a)), X(s1, r1 * math.sin(b), h + r1 * math.cos(b)), X(s0, r * math.sin(b), h + r * math.cos(b))], F.n * math.sin(m) + UP * math.cos(m), c, 'metal')
        for s, k, m in ((s0, r, -F.u), (s1, r1, F.u)): o.poly([X(s, k * math.sin(i / n * 2 * math.pi), h + k * math.cos(i / n * 2 * math.pi)) for i in range(n)], m, c, 'metal')
    def wheel(s, r, side, c=RD, n=12):
        e = side * .82; o.poly([X(s + r * math.sin(i / n * 2 * math.pi), e, r + r * math.cos(i / n * 2 * math.pi)) for i in range(n)], F.n * side, 0xd8d4c8, 'metal'); q.poly([X(s + (r - .07) * math.sin(i / n * 2 * math.pi), e + side * .02, r + (r - .07) * math.cos(i / n * 2 * math.pi)) for i in range(n)], F.n * side, c, 'metal')
        for i in range(6): a = i / 6 * 2 * math.pi; q.poly([X(s + (r * .3) * math.sin(a - .3), e + side * .03, r + r * .3 * math.cos(a - .3)), X(s + r * .3 * math.sin(a + .3), e + side * .03, r + r * .3 * math.cos(a + .3)), X(s + r * .85 * math.sin(a + .16), e + side * .03, r + r * .85 * math.cos(a + .16)), X(s + r * .85 * math.sin(a - .16), e + side * .03, r + r * .85 * math.cos(a - .16))], F.n * side, 0x4a1512, 'flat')
    # engine: smokebox, boiler, domes, cab
    tube(-96.3, -93.6, .98, 3.05, BL); tube(-93.6, -86.6, .93, 3.05, GRY); tube(-96.42, -96.3, .8, 3.05, 0x2a2c2e); o.poly([X(-96.44, .3 * math.sin(i / 5 * math.pi * 2 + .6), 3.05 + .3 * math.cos(i / 5 * math.pi * 2 + .6)) for i in range(5)], -F.u, RD, 'metal')
    F.box(o, -86.8, -84.4, t0 - 1.2, t0 + 1.2, y + 1.6, y + 4.05, GRY, 'metal', skip='b')
    for s, r, h0, h1 in ((-95.2, .34, 3.9, 4.75), (-91.8, .45, 3.8, 4.6), (-88.6, .42, 3.8, 4.55)): p = X(s, 0, 0); L.turn((p[0], y, p[2]), [(r * 1.15, h0), (r, h0 + .3), (r, h1), (r * .5, h1 + .16), (0, h1 + .17)], 10, BL, 'metal', o=o)
    F.box(o, -84.4, -81.6, t0 - 1.5, t0 + 1.5, y + 1.35, y + 4.15, BL, 'metal', skip='b'); F.box(o, -84.7, -81.2, t0 - 1.6, t0 + 1.6, y + 4.15, y + 4.35, GRY, 'metal')
    for sd, t in (('n', t0 - 1.5), ('s', t0 + 1.5)): G = face(sd, -83 * 0, t); m = -1 if sd == 'n' else 1; rect(L, G, m * -83 - .9, m * -83 - .1, y + 2.9, y + 3.8, .03, 0x8fa3ab, 'glass'); rect(L, G, m * -83 + .1, m * -83 + .9, y + 2.9, y + 3.8, .03, 0x8fa3ab, 'glass'); label(q, lambda r, h: G[0](m * -83 + r, y + 2.15 + h, .04), G[1], 'Л-2317', .34, 0xe8e4d6)
    for side in (-1, 1):
        F.box(o, -96.2, -84.4, t0 + side * 1.05 - .4, t0 + side * 1.05 + .4, y + 1.72, y + 1.8, RD, 'metal'); F.box(o, -96.1, -94.5, t0 + side * 1.2 - .33, t0 + side * 1.2 + .33, y + .62, y + 1.35, BL, 'metal'); wheel(-96.0 + .2, .45, side)
        for i in range(5): wheel(-93.3 + i * 1.6, .75, side)
        F.box(q, -94, -86.7, t0 + side * .95 - .05, t0 + side * .95 + .05, y + .5, y + .64, 0xb9b8b2, 'metal'); L.bar(X(-96.9, side * 1.4, 1.75), X(-84.5, side * 1.45, 2.65), .05, 0xb9b8b2, 'metal')
    F.box(o, -97, -96.8, t0 - 1.4, t0 + 1.4, y + .75, y + 1.35, RD, 'metal'); o.poly([X(-97.6, 0, .15), X(-96.9, 1.3, .15), X(-96.9, 1.3, .75), X(-97.2, 0, .75)], (-F.u + F.n * .5) / 1.118, RD, 'metal'); o.poly([X(-97.6, 0, .15), X(-96.9, -1.3, .15), X(-96.9, -1.3, .75), X(-97.2, 0, .75)], (-F.u - F.n * .5) / 1.118, RD, 'metal')
    for r in (-.9, .9): p = X(-97, r, 1.6); q.poly([p + F.n * .16 * math.sin(i * math.pi / 4) + UP * .16 * math.cos(i * math.pi / 4) for i in range(8)], -F.u, 0xf1e9c8, 'flat')
    # tender
    F.box(o, -80.9, -71.3, t0 - 1.5, t0 + 1.5, y + 1.05, y + 3.2, BL, 'metal', top=(0x141414, 'grass'), skip='b'); F.box(o, -80.9, -76, t0 - 1.5, t0 + 1.5, y + 3.2, y + 3.75, BL, 'metal', top=(0x18181a, 'grass'), skip='b'); F.box(q, -80.95, -71.25, t0 - 1.53, t0 + 1.53, y + 1.05, y + 1.2, RD, 'metal', skip='bt')
    for side in (-1, 1): [wheel(s, .5, side) for s in (-80, -78, -74.4, -72.4)]
    return L

def jaamaala():
    # the ground of the yard and between the platforms: ballast, where the map has a lawn. It leaves every track's own bed free (src/railway.js draws the main tracks' beds, the map the sidings')
    here = os.path.dirname(os.path.abspath(__file__)); T = [LineString(q) for q in json.load(open(here + '/bj-tracks.json'))]; H = json.load(open(here + '/bj-ground.json')); D = json.load(open(ROOT + 'src/rail-lines.json')); b = open(ROOT + 'public/rail.bin', 'rb').read(); o = 8; main = []
    slabs = [Polygon([(p[0], p[2]) for p in (BJ(s0, t0), BJ(s1, t0), BJ(s1, t1), BJ(s0, t1))]) for s0, s1, t0, t1, *_ in json.load(open(ROOT + 'src/platforms-data.json'))['P']]
    box = Polygon([(p[0], p[2]) for p in (BJ(-640, -485), BJ(93, -485), BJ(93, -366), BJ(-640, -366))])
    for m in D['lines']:   # (rail.bin: scripts/rail/build.py)
        n = struct.unpack_from('<I', b, o)[0]; P = np.frombuffer(b, '<i4', n * 2, o + 4).reshape(-1, 2) / 100; o += 4 + n * 13; o = (o + 3) & ~3; g = LineString(P)
        if g.intersects(box): main.append(g.intersection(box.buffer(20)))
    A = unary_union([t.intersection(box).buffer(4.4, cap_style=2) for t in T]).buffer(3).buffer(-3)
    A = A.difference(unary_union([*[m.buffer(1.95, cap_style=2) for m in main], *[t.buffer(1.75, cap_style=2) for t in T], *slabs, plan((-60, 104, -391, -360))])).buffer(-.05).buffer(.05).simplify(.12)
    L = LM('jaamaala', box, None); L.nocut = True; h = np.array(H['h'])
    def y(x, z):
        s, t = (x * BJ.u[0] + z * BJ.u[2] - H['s0']) / H['d'], (z * BJ.u[0] - x * BJ.u[2] - H['t0']) / H['d']; i, j = int(np.clip(s, 0, h.shape[0] - 2)), int(np.clip(t, 0, h.shape[1] - 2)); a, c = np.clip(s - i, 0, 1), np.clip(t - j, 0, 1)
        return (h[i, j] * (1 - a) + h[i + 1, j] * a) * (1 - c) + (h[i, j + 1] * (1 - a) + h[i + 1, j + 1] * a) * c + .07
    for s in range(-640, 100, 15):
        for t in range(-485, -365, 15):
            q = A.intersection(Polygon([(p[0], p[2]) for p in (BJ(s, t), BJ(s + 15, t), BJ(s + 15, t + 15), BJ(s, t + 15))]))
            for g in getattr(q, 'geoms', [q]):
                if g.geom_type != 'Polygon' or g.area < .3: continue
                for k in shapely.constrained_delaunay_triangles(g).geoms: L.det.tri(*[np.array([x, y(x, z), z]) for x, z in list(k.exterior.coords)[:3]], UP, 0x8b8378, 'grass')
    return L
ALL = dict(jaamaala=jaamaala, baltijaam=baltijaam, pavil=pavil, shnelli=shnelli, l2317=l2317)
