# Vanasadam's A-terminal (Martin, 26 Dec 2026: "3D mudel ja foto lähevad konflikti ... peaksime avalikud hooned välja joonistama"): the plain box of build-malls.py stood inside the
# map's photo walls, which stick out 3 m before it. Drawn from nothing in the building's own frame: s along the front (heading 295.3 seen from the street, s to the right), t towards
# the street, h over the sea. Plan, heights, windows, lettering: the photo model's roofs and its four walls drawn square on (elev.py, 24 px a metre). Notes: .claude/rules/places/terminals.md
import math
import numpy as np, shapely
from shapely.geometry import Polygon
from matplotlib.textpath import TextPath
from matplotlib.font_manager import FontProperties
from shapely.ops import unary_union
from build import *
from town3 import Frame
from town2 import UP, label
F = Frame(math.cos(math.radians(295.3)), -math.sin(math.radians(295.3)))
WHITE, GREY, ROOF, BLUE, DARK, POST = 0xf0f3f4, 0xc3cace, 0x77797b, 0x2c55a6, 0x23292e, 0xd4d8da
SIDE = {'n': (-F.u, -F.n), 's': (F.u, F.n), 'w': (F.n, -F.u), 'e': (-F.n, F.u)}  # r = -s, s, t, -t: the elevation sheets' own scales
rng = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]
def face(side, at):  # put( r, h, d ) on the wall s = at (e, w) or t = at (n, s)
    d, m = SIDE[side]; p = F(0, at) if side in 'ns' else F(at, 0); return (lambda r, h, e=0: p + d * r + UP * h + m * e), m, d
def rect(L, G, r0, r1, h0, h1, e, c, k='flat', o=None): (o or L.det).poly([G[0](r0, h0, e), G[0](r1, h0, e), G[0](r1, h1, e), G[0](r0, h1, e)], G[1], c, k)
def pane(L, G, r, y, w, h, n=1, sill=0):  # a window: light frame, dark glass, n panes
    rect(L, G, r - w / 2 - .09, r + w / 2 + .09, y - .09, y + h + .09, .03, WHITE); rect(L, G, r - w / 2, r + w / 2, y, y + h, .05, 0x2c363d, 'glass')
    for i in range(1, n): x = r - w / 2 + w * i / n; rect(L, G, x - .04, x + .04, y, y + h, .08, GREY)
    if sill: L.box(G, r, y - .16, w + .24, .12, .16, GREY, 'metal')
def glazed(L, G, r0, r1, h0, h1, nx, ny=(), c=0x33434b, bar=0xaab2b6, w=.09):
    rect(L, G, r0, r1, h0, h1, .02, c, 'glass', L.body)
    for x in rng(r0, r1, nx + 1): rect(L, G, x - w / 2, x + w / 2, h0, h1, .07, bar)
    for y in ny: rect(L, G, r0, r1, y - w / 2, y + w / 2, .08, bar)
def disc(L, G, r, y, R, e, c, n=20, k='flat'): L.det.poly([G[0](r + R * math.sin(i / n * 2 * math.pi), y + R * math.cos(i / n * 2 * math.pi), e) for i in range(n)], G[1], c, k)
def plan(Q): return [(p[0], p[2]) for p in (F(*q) for q in Q)]
def post(L, s, t, y0, y1, r=.16, c=POST): p = F(s, t); L.turn((p[0], 0, p[2]), [(r, y0), (r, y1)], 7, c, 'metal', o=L.body)
def drum(L, side, at, r, R, y0, y1, c=0xf0f2f2, n=9):  # half a round tower on a wall
    G = face(side, at); A = [(-math.pi / 2 + math.pi * i / n) for i in range(n + 1)]; P = lambda a, y: G[0](r + R * math.sin(a), y, R * math.cos(a))
    for a, b in zip(A, A[1:]): m = (a + b) / 2; L.body.poly([P(a, y0), P(b, y0), P(b, y1), P(a, y1)], G[2] * math.sin(m) + G[1] * math.cos(m), c, 'metal')
    L.body.poly([P(a, y1) for a in A], UP, GREY, 'metal')
    if y0 > 2.5: L.body.poly([P(a, y0) for a in A], -UP, GREY, 'metal')

def aterminal():
    P = unary_union([Polygon(plan(q)) for q in ([(-342.6, -1511.3), (-332.6, -1511.3), (-332.6, -1509.5), (-221.2, -1509.5), (-221.2, -1470.8), (-229.5, -1469.6), (-309.5, -1469.6), (-312.5, -1472.8), (-342.6, -1472.8)],)])
    L = LM('aterminal', P, None); o, q = L.body, L.det; g = 1.7; box = lambda s0, s1, t0, t1, h0, h1, c=WHITE, k='plaster', top=None, skip='b', w=o: F.box(w, s0, s1, t0, t1, h0, h1, c, k, top, skip)
    roof = (ROOF, 'concrete')
    # ---- the hall: a white storey hung out over a darker ground floor on three sides
    box(-341.7, -253.9, -1509.4, -1472.9, 9.3, 16.8, top=roof, skip='')
    box(-341.7, -255, -1505.6, -1479.1, g, 9.3, 0xaab3b8, 'plaster', skip='bt'); box(-277.4, -253.9, -1479.1, -1476.8, g, 9.3, 0x7d888e, 'glass', skip='btn')
    # ---- the front between its two towers: stands before the storey, higher; the deep opening with the blue canopy roof
    box(-306.5, -283.4, -1476, -1472.15, 10, 18.3, top=roof, skip='ew'); box(-306.5, -283.4, -1476.4, -1475.9, 6.2, 10, 0x39474f, 'glass', skip='btnew')
    S = face('s', -1472.15); D = face('s', -1475.9)
    for x in rng(-306.5, -283.4, 5): rect(L, D, x - .14, x + .14, 8.3, 10, .08, WHITE)
    A, B = (lambda s, t, h: F(s, t, h)), 0x5b86b4; o.poly([A(-306.5, -1472.2, 6.4), A(-283.4, -1472.2, 6.4), A(-283.4, -1475.9, 8.4), A(-306.5, -1475.9, 8.4)], (UP * 3.7 + F.n * 2) / 4.2, B, 'metal')
    for i in range(8): pane(L, S, -305.85 + 2.91 * i, 11.9, 2.35, 1.55)
    for t, r0, r1, z in (('REISITERMINAL', -306.3, -296.7, 1.1), ('A', -296.5, -294.7, 1.75), ('PASSENGER TERMINAL', -294.5, -279.3, 1.1)):  # it runs on over the clock tower's face; squeezed to the measured width
        w = np.ptp([v[0] for v in TextPath((0, 0), t, size=z * 1.37, prop=FontProperties(family='DejaVu Sans', weight='bold')).vertices]); k = (r1 - r0) / w; label(q, lambda r, y: S[0]((r0 + r1) / 2 + r * k, 15.2 + y, .34), S[1], t, z, BLUE)
    # the clock tower
    box(-283.4, -277.4, -1482.1, -1471.95, 6.2, 17.8, top=roof); C = face('s', -1471.95); disc(L, C, -280.4, 12.3, 1.3, .06, 0x8894a0); disc(L, C, -280.4, 12.3, 1.16, .09, 0xf3f5f5); disc(L, C, -280.4, 12.3, .16, .16, BLUE, 8)
    for i in range(12):
        a = i / 6 * math.pi; x, y = math.sin(a), math.cos(a); q.poly([C[0](-280.4 + x * .84 - y * .05, 12.3 + y * .84 + x * .05, .12), C[0](-280.4 + x * .84 + y * .05, 12.3 + y * .84 - x * .05, .12), C[0](-280.4 + x * 1.08 + y * .05, 12.3 + y * 1.08 - x * .05, .12), C[0](-280.4 + x * 1.08 - y * .05, 12.3 + y * 1.08 + x * .05, .12)], C[1], DARK)
    for a, l in ((-.95, .62), (.95, .9)): L.bar(C[0](-280.4, 12.3, .16), C[0](-280.4 + math.sin(a) * l, 12.3 + math.cos(a) * l, .16), .08, DARK)
    # the north tower with its prow, standing on a dark foot
    pr = plan([(-312.4, -1482), (-312.4, -1473), (-309.5, -1469.7), (-306.5, -1472.15), (-306.5, -1482)]); L.prism(pr, 3, 17.8, WHITE, 'plaster', top=roof); L.prism(plan([(-311.9, -1481), (-311.9, -1473.4), (-309.5, -1470.6), (-307, -1472.6), (-307, -1481)]), g, 3, 0x2a3036, 'metal')
    o.poly([np.array([p[0], 3, p[1]]) for p in pr], -UP, GREY, 'flat')
    # roof lights: three hoods, open to the quay
    for s0, s1, t1 in ((-312.4, -306.5, -1474), (-295, -289.1, -1476), (-283.4, -277.4, -1474)):
        box(s0, s1, -1482, t1, 16.8, 17.85, 0xb9bfc2, 'metal', top=(0x6f6462, 'metal'))
        o.poly([F(s0, -1482, 17.85), F(s1, -1482, 17.85), F(s1, -1483.8, 19.4), F(s0, -1483.8, 19.4)], (UP * 1.8 + F.n * 1.55) / 2.375, WHITE, 'metal'); box(s0, s1, -1483.8, -1483.6, 16.8, 19.4, WHITE, 'metal'); N = face('n', -1483.8); rect(L, N, -s1 + .35, -s0 - .35, 17.8, 18.95, .04, 0x3d3539, 'glass')
        for x in rng(-s1 + .35, -s0 - .35, 8): rect(L, N, x - .05, x + .05, 17.8, 18.95, .07, WHITE)
        for s, m in ((s0, -F.u), (s1, F.u)): o.tri(F(s, -1482, 17.85), F(s, -1483.8, 17.85), F(s, -1483.8, 19.4), m, WHITE, 'metal')
    # ---- the storey's right part
    T = face('s', -1472.9)
    for x in (-275.8, -273.2, -270.3, -267.4): pane(L, T, x, 11.4, 2.35, 2.1, sill=1)
    for x in (-261.5, -258.55): pane(L, T, x, 11.75, 2.4, 1.05)
    groove = lambda G, r0, r1: [rect(L, G, a + .2, b - .2, 14.85, 15.3, .03, 0xa9b4ba) for a, b in zip(rng(r0, r1, round((r1 - r0) / 5.8) + 1), rng(r0, r1, round((r1 - r0) / 5.8) + 1)[1:])]
    groove(T, -277, -254.3)
    for s in (-268.4, -265.6, -257.4, -254.6): post(L, s, -1473.4, 6.4, 9.3, .2)
    # ---- the glass gallery along the street; from s -260 it climbs to the second house and leaves the ground
    top = [(-309.4, 6.25), (-260, 6.35), (-240, 10.6), (-229.6, 11)]; foot = [(-309.4, g), (-248, g), (-247.9, 3.2), (-229.6, 6.8)]; at = lambda T, s: float(np.interp(s, [a for a, _ in T], [b for _, b in T])); t0, t1 = -1472.8, -1469.7
    X = [-309.4, *np.arange(-306.6, -260, 2.9), -260, *np.arange(-257.4, -248, 2.6), -248, -247.9, *np.arange(-245, -240.2, 2.5), -240, -237.4, -234.8, -232.2, -229.6]
    for a, b in zip(X, X[1:]):
        ya, yb, fa, fb = at(top, a), at(top, b), at(foot, a), at(foot, b); lift = a > -248.5
        o.poly([F(a, t1, fa), F(b, t1, fb), F(b, t1, yb), F(a, t1, ya)], F.n, 0x35454c, 'glass'); o.poly([F(a, t0, ya + .16), F(b, t0, yb + .16), F(b, t1 + .3, yb + .16), F(a, t1 + .3, ya + .16)], UP, 0x9fb0b8, 'metal'); q.poly([F(a, t1 + .3, ya - .12), F(b, t1 + .3, yb - .12), F(b, t1 + .3, yb + .16), F(a, t1 + .3, ya + .16)], F.n, WHITE, 'metal'); q.poly([F(a, t1, ya - .1), F(b, t1, yb - .1), F(b, t1 + .3, yb - .12), F(a, t1 + .3, ya - .12)], -UP, GREY)
        if b - a > .5: L.bar(F(a, t1 + .06, fa), F(a, t1 + .06, ya), .12, 0xc9ced1, 'metal')
        if a > -254.2: o.poly([F(a, t0, fa), F(b, t0, fb), F(b, t0, yb), F(a, t0, ya)], -F.n, 0x35454c, 'glass')
        if lift: o.poly([F(a, t0, fa), F(b, t0, fb), F(b, t1, fb), F(a, t1, fa)], -UP, GREY, 'metal'); q.poly([F(a, t1 + .05, fa), F(b, t1 + .05, fb), F(b, t1 + .05, fb + .3), F(a, t1 + .05, fa + .3)], F.n, WHITE, 'metal')
    o.poly([F(-229.6, t0, 6.8), F(-229.6, t1, 6.8), F(-229.6, t1, 11), F(-229.6, t0, 11)], F.u, WHITE, 'metal'); o.poly([F(-309.4, t0, g), F(-309.4, t1, g), F(-309.4, t1, 6.25), F(-309.4, t0, 6.25)], -F.u, 0x35454c, 'glass'); o.poly([F(-248, t0, g), F(-248, t1, g), F(-248, t1, 3.2), F(-248, t0, 3.2)], F.u, 0x35454c, 'glass')
    for s in (-241, -233): post(L, s, -1470.2, g, at(foot, s), .16); post(L, s, -1472.3, g, at(foot, s), .16)
    V = face('s', t1)
    for s in (-296.8, -280.4, -267): rect(L, V, s - 1.5, s + 1.5, g, 4.5, .1, 0x1d2428, 'glass'); [rect(L, V, x - .06, x + .06, g, 4.5, .13, 0xc9ced1) for x in (s - 1.5, s, s + 1.5)]; L.box(V, s, 4.5, 3.8, .22, 1.5, WHITE, 'metal')
    # ---- the quay side: a row of windows, TALLINN, the glazed walkway on its slab and posts
    N = face('n', -1509.4)
    for i in range(22): pane(L, N, 267.3 + 2.905 * i, 11.35, 2.35, 2.15, sill=1)
    for i, ch in enumerate('TALLINN'): label(q, lambda r, y: N[0](284.9 + 3.43 * i + r, 14.15 + y, .16), N[1], ch, 1.55, BLUE)
    groove(N, 254.4, 332.4); box(-332.7, -254, -1509.2, -1505.6, 7.15, 7.75, GREY, 'metal', skip=''); W = face('n', -1509.1); glazed(L, W, 260.4, 332.6, 7.75, 9.3, 50); [rect(L, W, x - .16, x + .16, 7.75, 9.3, .1, WHITE) for x in np.arange(265.8, 332, 5.82)]
    K = face('n', -1505.6); rect(L, K, 262, 332.6, 2.6, 6.9, .03, 0x3b464c, 'glass'); [rect(L, K, x - .25, x + .25, g, 7.15, .08, GREY) for x in np.arange(265.8, 332, 5.82)]
    for x in np.arange(265.8, 332, 5.82): post(L, -x, -1508.8, g, 7.15, .13, 0xe8ebec); box(-x - .32, -x + .32, -1509.1, -1508.5, g, 3.3, 0xe3b53a, 'metal', skip='b', w=q)
    drum(L, 'n', -1509.4, 257.7, 2.75, 5.6, 13.4); box(-261, -254.6, -1511.9, -1505.6, g, 5.6, 0xb8bfc3, 'plaster')
    # ---- the look-out at the north corner and the wall to the north
    box(-342.5, -332.7, -1511.15, -1499.55, 9.3, 21.7, top=roof, skip=''); box(-342.3, -334, -1511, -1505.6, g, 9.3, 0xaab3b8, 'plaster', skip='bt')
    for sd, a, r0, r1 in (('n', -1511.15, 333.1, 342.1), ('w', -342.5, -1510.6, -1500.1), ('e', -332.7, 1500.1, 1510.6)): glazed(L, face(sd, a), r0, r1, 18.45, 19.95, 8, bar=0x6c767c)
    H = face('w', -341.7)
    for r0, r1 in ((-1498.5, -1491.4), (-1490.9, -1483.9), (-1483.3, -1476.4)): [pane(L, H, r0 + (r1 - r0) * (i + .5) / 3, 11.3, 2.15, 1.55) for i in range(3)]
    disc(L, H, -1474.5, 12.1, .85, .05, GREY); disc(L, H, -1474.5, 12.1, .72, .08, 0x2c363d, k='glass'); groove(H, -1499.4, -1473)
    for r in (-1498.8, -1495.9, -1493.1, -1489.8, -1487): pane(L, H, r, 3.95, 2.3, 1.2)
    rect(L, H, -1481.6, -1479.3, g, 4.4, .06, 0x8b959a, 'metal'); post(L, -341.2, -1473.4, g, 9.3, .28); drum(L, 'w', -342.5, -1505.4, 2.7, g, 13.4)
    # ---- the bridge to the second house, and that house on its legs
    box(-253.9, -248.8, -1509.4, -1505.4, 7.5, 10.5, WHITE, 'metal', top=roof, skip='ew')
    for sd, a, r0, r1 in (('n', -1509.4, 248.9, 253.8), ('s', -1505.4, -253.8, -248.9)): glazed(L, face(sd, a), r0, r1, 8.2, 9.7, 4)
    L.prism(plan([(-248.8, -1509.3), (-221.3, -1509.3), (-221.3, -1470.9), (-226, -1471.8), (-232, -1472.4), (-248.8, -1472.8)]), 7, 13.7, 0xf4f6f6, 'plaster', top=roof); o.poly([F(s, t, 7) for s, t in ((-248.8, -1509.3), (-221.3, -1509.3), (-221.3, -1471), (-248.8, -1472.8))], -UP, GREY, 'metal')
    for s in (-246.7, -241.8, -237.4, -232.6): pane(L, T, s, 11.65, .42, 1.1)
    U = face('s', -1471.75); [pane(L, U, *a) for a in ((-227.8, 11.65, .42, 1.1), (-227.8, 8.7, .42, 1.1))]; pane(L, face('s', -1471.1), -223.1, 11.65, .42, 1.1)
    M = face('n', -1509.3)
    for i in range(9): pane(L, M, 223.2 + 3 * i, 11.6, 2.15, 1.15, 3)
    for r in (223.2, 226.1, 229, 241.2, 244.1, 247): pane(L, M, r, 8.8, .95, 1.05)
    E = face('e', -221.3); [pane(L, E, r, 10.4, 5.3, 2, 5) for r in (1488.2, 1494.3)]; [pane(L, E, r, 11.85, .8, .8) for r in (1474.8, 1476.05, 1477.3)]
    for r, y in ((1476.1, 9.35), (1504.7, 12.15)): disc(L, E, r, y, .55, .05, GREY); disc(L, E, r, y, .43, .08, 0x2c363d, k='glass')
    box(-239, -230.6, -1508.4, -1500, g, 7, 0x4c585e, 'glass', skip='bt'); [box(-239.05, -230.55, -1508.45, -1499.95, y, y + .12, WHITE, 'metal', w=q) for y in (3.2, 4.5, 5.8)]
    for s in (-248, -222.1):
        for a, b in ((-1473.5, -1476.5), (-1483, -1479.6), (-1483.4, -1487), (-1494, -1490.6), (-1494.4, -1498), (-1508.4, -1505)): L.bar(F(s, a, g), F(s, b, 7), .3, 0xe8ebec, 'metal', o)
    for s in (-239.8, -230.4): post(L, s, -1476, g, 7, .2); post(L, s, -1490, g, 7, .2)
    for y in np.arange(2.6, 6.8, .7): box(-221.75, -221.65, -1508.8, -1485.4, y, y + .16, 0xf2f4f4, 'metal', w=q)
    # roof: the plant's sloped box, the ducts, the dark cube with a white A on its four sides
    zz = [(-246, 17.3), (-239.5, 18.2)]; o.poly([F(-246, -1497, 13.7), F(-239.5, -1497, 13.7), F(-239.5, -1497, 18.2), F(-246, -1497, 17.3)], -F.n, 0xaebcc4, 'metal'); o.poly([F(-246, -1483.5, 13.7), F(-239.5, -1483.5, 13.7), F(-239.5, -1483.5, 18.2), F(-246, -1483.5, 17.3)], F.n, 0x7e8c98, 'metal')
    o.poly([F(-246, -1497, 17.3), F(-239.5, -1497, 18.2), F(-239.5, -1483.5, 18.2), F(-246, -1483.5, 17.3)], (UP * 6.5 - F.u * .9) / 6.562, ROOF, 'metal'); box(-246, -245.95, -1497, -1483.5, 13.7, 17.3, 0xaebcc4, 'metal', skip='btnse'); box(-239.55, -239.5, -1497, -1483.5, 13.7, 18.2, 0xaebcc4, 'metal', skip='btnsw')
    box(-239.5, -233.2, -1487.3, -1485.3, 13.7, 15.4, 0x8f989e, 'metal'); [disc(L, face('s', -1483.5), x, 14.45, .6, .06, 0x2f373c, 12) for x in (-245, -243.4, -241.8, -240.2)]
    box(-223.8, -221.8, -1473.5, -1471.6, 13.7, 15.9, 0x3d474f, 'metal')
    for sd, a, r in (('s', -1471.6, -222.8), ('n', -1473.5, 222.8), ('e', -221.8, 1472.55), ('w', -223.8, -1472.55)): G = face(sd, a); label(q, lambda x, y: G[0](r + x, 14.25 + y, .04), G[1], 'A', 1.25, 0xf4f6f6)
    # plant on the hall's roof
    for s, t, w, d, h in ((-325, -1492, 5, 3, 1.4), (-300, -1496, 4, 3, 1.3), (-270, -1492, 6, 3, 1.5), (-262, -1500, 2, 2, 1)): box(s, s + w, t, t + d, 16.8, 16.8 + h, 0xb4babd, 'metal', w=q)
    return L
ALL = {'aterminal': aterminal}

# ---------------- Kruiisiterminal (Salto, Stuudio Tallinn 2021) ----------------
# A promenade 9.3 m up on concrete posts, two slopes rising out of it: the hall's roof with its panels, the stand of seats. Outline: src/cruise.json (lidar, orthophoto), which is also
# what a car drives on (src/cruise-rules.js); corners and heights of the slopes: the photo model; looks: Dezeen's photographs (2022), looked at only.
import json
CONC, WOOD, CORTEN, CGLASS = 0xc9c2b4, 0x9c7f63, 0x9a5636, 0x40545e
def kruiis():
    C = json.load(open(ROOT + 'src/cruise.json')); Y = C['y']; D = Polygon(C['deck'], [C['hole']]); St = Polygon(C['stair']); v = lambda p, y: np.array([p[0], y, p[1]], float)
    L = LM('kruiis', unary_union([D, St.buffer(-.3)]), None); L.named = 1; L.floor = Y + .1; o, q = L.body, L.det; g = 1.8; tri = lambda P: shapely.constrained_delaunay_triangles(P).geoms
    def flat(P, h, c, k='flat', to=o, up=1):
        for t in (tri(P) if not P.is_empty else ()): to.tri(*[v(p, h(p) if callable(h) else h) for p in list(t.exterior.coords)[:3]], UP * up, c, k)
    def wall(a, b, y0, y1, c, k='flat', to=o, both=False, d=0):  # y0, y1: a height or a pair (at a, at b); seen from the right of a -> b
        A, B = v(a, 0), v(b, 0); n = np.cross(B - A, UP); n /= np.linalg.norm(n); ya, yb = y0 if isinstance(y0, tuple) else (y0, y0); za, zb = y1 if isinstance(y1, tuple) else (y1, y1); P = [A + UP * ya + n * d, B + UP * yb + n * d, B + UP * zb + n * d, A + UP * za + n * d]
        to.poly(P, n, c, k)
        if both: to.poly(P[::-1], -n, c, k)
    land = shapely.LineString(C['land']); sea = shapely.LineString(C['sea']); O = C['land']; I = []
    for i in range(len(O)):  # the landward edge moved 2.3 m in, corner by corner
        d = [np.array(O[j + 1]) - np.array(O[j]) for j in (i - 1, i) if 0 <= j < len(O) - 1]; m = [np.array([-e[1], e[0]]) / np.linalg.norm(e) for e in d]; w = sum(m) / np.linalg.norm(sum(m)); w = w / (w @ m[0]) * 2.3; I.append(tuple(np.array(O[i]) + (w if D.buffer(1).contains(Point(*(np.array(O[i]) + w))) else -w)))
    top = Polygon(C['sea'] + I + C['deck'][-2:], [C['hole']]).buffer(0)
    # the floor: grey setts, the blue playground; the underside; planters hung outside the landward edge
    blue = Polygon([(1449.6, -1331), (1460.2, -1351.6), (1489, -1374.6), (1500.2, -1377.6), (1500.2, -1368)]).intersection(top)
    flat(top.difference(blue), Y, 0xa5a7a6, 'slab'); flat(blue, Y, 0x4b7fc9); flat(top, 8.3, 0xb5aea0, 'concrete', up=-1)
    for a, b, c, d in zip(O, O[1:], I, I[1:]):
        n = np.cross(v(b, 0) - v(a, 0), UP); n /= np.linalg.norm(n); n = n if (v(a, 0) - v(c, 0)) @ n > 0 else -n
        o.poly([v(a, 6.3), v(b, 6.3), v(d, 9), v(c, 9)], (n + UP * .85) / 1.31, 0x7f8f4a, 'grass'); o.poly([v(a, 5.25), v(b, 5.25), v(b, 6.3), v(a, 6.3)], n, CONC, 'concrete'); o.poly([v(a, 5.25), v(b, 5.25), v(d, 5.25), v(c, 5.25)], -UP, 0x9d968a, 'concrete'); o.poly([v(c, 5.25), v(d, 5.25), v(d, 8.3), v(c, 8.3)], -n, CONC, 'concrete')
    def beam(a, b, y0=8.3, y1=9.95, w=.34, c=CONC):  # an edge beam that is the parapet too
        A, B = np.array(a, float), np.array(b, float); e = (B - A) / math.dist(a, b); n = np.array([e[1], -e[0]]) * w / 2; L.prism([A + n, B + n, B - n, A - n], y0, y1, c, 'concrete', top=(0xd6cfc2, 'concrete'))
    for a, b in zip(C['sea'], C['sea'][1:]): beam(a, b)
    for a, b in zip(I, I[1:]): beam(a, b)
    H = C['hole']; [beam(a, b) for a, b in zip(H, H[1:] + H[:1])]
    # the two ends, open where the map's decks come in (4.8 m)
    def gap(a, b, m, w=2.75):
        A, B, M = (np.array(p, float) for p in (a, b, m)); e = (B - A) / np.linalg.norm(B - A); t = (M - A) @ e; l = np.linalg.norm(B - A)
        if t - w > .5: beam(A, A + e * (t - w))
        if l - t - w > .5: beam(A + e * (t + w), B)
        wall(a, b, 8.3, Y, CONC, 'concrete', both=True)
    gap(C['sea'][-1], I[0], (1500.4, -1374.4)); gap(I[-1], C['deck'][-2], (1318.3, -1221.4)); beam(C['deck'][-2], C['deck'][-1])
    # posts: two rows to the sea, one under the planters, along the courtyard
    def posts(line, step, ins, y1, w=.42):
        l = line.parallel_offset(ins, 'left'); l = l if D.contains(l.interpolate(.5, normalized=True)) else line.parallel_offset(ins, 'right')
        for i in range(int(l.length / step) + 1):
            p = l.interpolate(min(l.length, .4 + i * step)); r = l.interpolate(min(l.length, .5 + i * step)); a = math.atan2(r.y - p.y, r.x - p.x); u, m = np.array([math.cos(a), math.sin(a)]) * w / 2, np.array([-math.sin(a), math.cos(a)]) * w / 2; c = np.array([p.x, p.y])
            for s, t in ((u, m), (m, -u), (-u, -m), (-m, u)): o.poly([v(c + s - t, g), v(c + s + t, g), v(c + s + t, y1), v(c + s - t, y1)], v(s, 0) / (w / 2), CONC, 'concrete')
    posts(sea, 4.2, .3, 8.3); posts(land, 7.8, .35, 5.3, .5)
    # ---- the house under the promenade: glass to the sea and at its ends, rust-brown boards to the yard
    ho = D.buffer(-.01).intersection(Polygon([(1333, -1226), (1341.5, -1262), (1343.5, -1290), (1455, -1356), (1451, -1316)])).difference(sea.buffer(4.4)).difference(land.buffer(2.5)); ho = max(getattr(ho, 'geoms', [ho]), key=lambda p: p.area).simplify(.25); Q = list(shapely.geometry.polygon.orient(ho, 1).exterior.coords)
    for a, b in zip(Q, Q[1:]):
        l = math.dist(a, b); m = shapely.LineString([a, b]); yard = land.distance(m.centroid) < 2.9 and l > 3
        if l < .3: continue
        if (Polygon(Q).contains(Point(*(np.array([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) + (lambda n: (n / np.linalg.norm(n) * .2)[[0, 2]])(np.cross(v(b, 0) - v(a, 0), UP)))))): a, b = b, a
        P = lambda t: (a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l)
        wall(a, b, g, 8.3, CORTEN if yard else CGLASS, 'boards' if yard else 'glass'); n = max(1, round(l / (3.9 if yard else 1.9)))
        for i in range(n + 1): wall(P(max(0, l * i / n - .06)), P(min(l, l * i / n + .06)), g, 8.3, 0x7c4227 if yard else 0x1f262a, to=q, d=.05)
        if not yard: [wall(a, b, y - .05, y + .05, 0x1f262a, to=q, d=.05) for y in (3.9, 6.1)]
        elif l > 20: [wall(P(t - 1.1), P(t + 1.1), g, 4.3, 0x26313a, 'glass', to=q, d=.07) for t in (l * .12, l * .34)]
    # ---- a slope: roof polygon with a height at every corner, its board fascia and the glass under it
    def slope(P, tris, c, k):
        for t in tris:
            A = [v(P[i][:2], P[i][2]) for i in t]; n = np.cross(A[1] - A[0], A[2] - A[0]); n /= np.linalg.norm(n); n *= np.sign(n[1]); o.poly(A, n, c, k); o.poly([p - UP * .35 for p in A], -n, 0x8d7257, 'boards')
    def skirt(a, b, d, side, glass=True, ins=.9):  # fascia d high from the roof's edge a -> b; side: a point inside
        A, B = np.array(a[:2]), np.array(b[:2]); e = (B - A) / np.linalg.norm(B - A); n = np.array([-e[1], e[0]]); n = n if (np.array(side) - A) @ n > 0 else -n; F_ = (lambda p, r, y0, y1, *z, **w: wall(p, r, y0, y1, *z, **w) if np.cross(v(r, 0) - v(p, 0), UP) @ v(n, 0) < 0 else wall(r, p, y0[::-1] if isinstance(y0, tuple) else y0, y1[::-1] if isinstance(y1, tuple) else y1, *z, **w))
        lo = lambda y: max(Y, y - d); F_(a[:2], b[:2], (lo(a[2]), lo(b[2])), (a[2] + .12, b[2] + .12), WOOD, 'boards', both=True); q.poly([v(A, a[2] + .12), v(B, b[2] + .12), v(B + n * .5, b[2] + .12), v(A + n * .5, a[2] + .12)], UP, 0xe9e7e1, 'metal')
        if not glass: return
        l = np.linalg.norm(B - A); h = lambda t: a[2] + (b[2] - a[2]) * t / l - d + .3; T = [t for t in np.linspace(0, l, max(2, int(l / 1.9)) + 1) if h(t) > Y + .1]
        if len(T) < 2: return
        W = lambda t: tuple(A + e * t + n * ins); F_(W(T[0]), W(T[-1]), Y, (h(T[0]), h(T[-1])), CGLASS, 'glass')
        for t in T: F_(W(max(0, t - .05)), W(min(l, t + .05)), Y, h(t), 0xc4ced2, to=q, d=.05)
    A1, A2, A3, A4 = (1330, -1230.8, 9.8), (1346.9, -1276.4, 20.7), (1383.1, -1300, 18.9), (1404.9, -1290.9, 9.8); R = [A1, A2, A3, A4]; mid = (1365, -1272)
    slope(R, ((0, 1, 3), (1, 2, 3)), 0xb9bdc0, 'metal'); skirt(A1, A2, 2.1, mid); skirt(A2, A3, 2.2, mid); skirt(A3, A4, 2.1, mid); wall(A1[:2], A4[:2], Y - .2, 9.92, CONC, 'concrete', both=True)
    pl = []
    for t in ((A1, A2, A4), (A2, A3, A4)): m = np.array([[p[0], p[1], 1] for p in t]); pl.append((Polygon([p[:2] for p in t]), np.linalg.solve(m, [p[2] for p in t])))
    e = np.array([A4[0] - A1[0], A4[1] - A1[1]]); e /= np.linalg.norm(e); n = np.array([e[1], -e[0]]); al = lambda s, t: tuple(np.array(A1[:2]) + e * s + n * t); strip = lambda s0, s1, t0, t1: Polygon([al(s0, t0), al(s1, t0), al(s1, t1), al(s0, t1)])
    pan = Polygon([p[:2] for p in R]).buffer(-1.7).difference(unary_union([strip(40, 41.1, -5, 60), strip(65, 66.1, -5, 60), strip(-5, 110, 18.4, 19.4)]))
    for z, k in pl: flat(pan.intersection(z), (lambda p, k=k: k @ [p[0], p[1], 1] + .1), 0x262e48, 'flat')
    a, b = np.array(A2[:2]), np.array(A3[:2]); e = (b - a) / np.linalg.norm(b - a); n = np.array([e[1], -e[0]]); n = n if n[1] < 0 else -n; m = a + e * 17.5 + n * .12  # TALLINN to the sea
    label(q, lambda r, h: v(m - e * r, 14.2 + h) , v(n, 0), 'TALLINN', 2.5, 0xe9eef1)
    # ---- the stand: seats in rows between a front edge and the ridge, boards all round
    W, P1, P2, P3, P4, E = (1387.8, -1303.6, 10.4), (1402.2, -1312.5, 9.6), (1417.8, -1315.1, 13.4), (1443.7, -1332.1, 13.4), (1448.6, -1342.9, 9.6), (1459.2, -1350, 10.4); R1, R2 = (1429, -1310.6, 20.1), (1448.4, -1326.4, 18.4); mid = (1430, -1322)
    def rows(a, b, c, d, m):  # from the front edge a -> b up to c -> d in m steps
        f = lambda p, r, t: np.array(p, float) + (np.array(r, float) - np.array(p, float)) * t; X = lambda p, y=None: np.array([p[0], p[2] if y is None else y, p[1]])
        for i in range(m):
            p, r, s, t = f(a, c, i / m), f(b, d, i / m), f(b, d, (i + 1) / m), f(a, c, (i + 1) / m); ho = v((np.array(p) - np.array(t))[:2], 0); ho /= np.linalg.norm(ho) or 1
            o.poly([X(p, t[2]), X(r, s[2]), X(s), X(t)], UP, 0xd8d3c6, 'boards'); o.poly([X(p), X(r), X(r, s[2]), X(p, t[2])], ho, 0xa9a294, 'concrete')
    rows(P1, P2, W, R1, 12); rows(P2, P3, R1, R2, 14); rows(P3, P4, R2, E, 12)
    for a, b in ((P1, P2), (P2, P3), (P3, P4)): wall(a[:2], b[:2], Y, (a[2] + .5, b[2] + .5), WOOD, 'boards', both=True)
    wall(W[:2], P1[:2], Y, (W[2], P1[2] + .3), WOOD, 'boards', both=True); wall(P4[:2], E[:2], Y, (P4[2] + .3, E[2]), WOOD, 'boards', both=True)
    skirt(W, R1, 2.9, mid); skirt(R1, R2, 2.9, mid); skirt(R2, E, 2.8, mid)
    # ---- the great stair at the city end: a wedge of light steps
    A, B, G = C['stair']; h = lambda p: min(Y, Y + C['k'][0] * (p[0] - B[0]) + C['k'][1] * (p[1] - B[1])); flat(St, h, 0xdcd8cd, 'concrete')
    for a, b in ((A, B), (A, G)):  # its lowest 4 m is a detail, not solid: a car starting up straddles both sides there
        c = tuple(np.array(a) * .8 + np.array(b) * .2); wall(c, b, g, (h(c), h(b)), 0xc9b79b, 'boards', both=True)
        nrm = np.array([-(b[1] - a[1]), 0, b[0] - a[0]]); nrm = nrm / np.linalg.norm(nrm); nrm = nrm if (a, b) == (A, G) and nrm[2] > 0 or (a, b) == (A, B) and nrm[2] < 0 else -nrm
        q.poly([v(a, g), v(c, g), v(c, h(c)), v(a, h(a))], nrm, 0xc9b79b, 'boards')
    k = np.array(C['k']); kn = k / np.linalg.norm(k); lt = np.array([-kn[1], kn[0]])
    for i in range(1, 24):
        s = i * .29 / np.linalg.norm(k); c = np.array(A) + kn * s; l = shapely.LineString([c - lt * 30, c + lt * 30]).intersection(St.buffer(-.1))
        if l.length > .5: a, b = l.coords[0], l.coords[-1]; w = kn * .12; q.poly([v(p, h(p) + .03) for p in (np.array(a) - w, np.array(b) - w, np.array(b) + w, np.array(a) + w)], UP, 0x8f897c)
    # benches and lamps along the promenade, balls on the playground
    for i in range(14):
        p = sea.interpolate(20 + i * 14.5); r = sea.interpolate(20.5 + i * 14.5); u = np.array([r.x - p.x, r.y - p.y]) * 2; m = np.array([u[1], -u[0]]); m = m if D.contains(Point(p.x + m[0] * 3, p.y + m[1] * 3)) else -m; c = np.array([p.x, p.y]) + m * .75
        L.prism([c - u * 1.6 - m * .25, c + u * 1.6 - m * .25, c + u * 1.6 + m * .25, c - u * 1.6 + m * .25], Y, Y + .45, 0xb08d63, 'boards', o=q); f = c + u * 6 - m * .35; L.turn((f[0], 0, f[1]), [(.07, Y), (.05, Y + 5.2)], 5, 0x24282b, 'metal')
    for x, z, r in ((1462, -1346, .7), (1465.5, -1349, .45), (1470, -1352, .6), (1476, -1360, .75), (1481, -1362, .5), (1487, -1366, .6)): L.turn((x, Y + r * .9, z), [(r * math.sin(a), -r * math.cos(a)) for a in np.linspace(.4, math.pi, 6)], 9, 0x3a6fb8, 'plaster', o=q)
    return L
ALL['kruiis'] = kruiis

# ---------------- D-terminal (R-Konsult 2020) and its car park ----------------
# Frame DF: heading 21, s along the quay to the right as seen from the town, t towards the town. Measured as the A-terminal; looks: ERR's photographs (31 July 2020, 19 October 2022).
# White walls behind a screen of glass on a steel grid, a spine 20 m high through the whole house with the letter D on both ends, a vault over the hall.
DF = Frame(math.cos(math.radians(21)), -math.sin(math.radians(21)))
SIDE_D = {'n': (-DF.u, -DF.n), 's': (DF.u, DF.n), 'w': (DF.n, -DF.u), 'e': (-DF.n, DF.u)}
def dface(side, at): d, m = SIDE_D[side]; p = DF(0, at) if side in 'ns' else DF(at, 0); return (lambda r, h, e=0: p + d * r + UP * h + m * e), m, d
def dline(a, b):  # the wall from a to b ( s, t ), seen from the town with a on the left
    A, B = DF(*a), DF(*b); d = (B - A) / np.linalg.norm(B - A); m = np.cross(d, UP); m = m if m @ DF.n > 0 else -m; return (lambda r, h, e=0: A + d * r + UP * h + m * e), m, d
STEEL, SIGN, DGL = 0x8d979d, 0x8f9bb0, 0x3f6178
def screen(L, G, r0, r1, y0, y1, step=3.2, rails=(), e=.75):  # the steel grid the outer glass hangs on
    n = max(1, round((r1 - r0) / step))
    for x in rng(r0, r1, n + 1): rect(L, G, x - .05, x + .05, y0, y1, e, STEEL, 'metal')
    for y in (y0, y1, *rails): rect(L, G, r0, r1, y - .045, y + .045, e, STEEL, 'metal')
def strip(L, G, r0, r1, y0, y1, step=3.2, c=DGL):
    rect(L, G, r0, r1, y0, y1, .05, c, 'glass')
    for x in rng(r0, r1, max(1, round((r1 - r0) / step)) + 1): rect(L, G, x - .07, x + .07, y0, y1, .09, 0x55616a, 'metal')

def dterminal():
    B = lambda o, *a, **k: DF.box(o, *a, **k); pl = lambda Q: [(p[0], p[2]) for p in (DF(*q) for q in Q)]; R = (0x55585a, 'concrete'); g = 1.7; PB = lambda *q: Polygon(pl(q))
    P = unary_union([PB((1623, -213.5), (1728.6, -213.5), (1728.6, -118.2), (1720.2, -111.5), (1717.4, -111.5), (1710.8, -115.4), (1710.8, -118.4), (1699.4, -118.4), (1699.4, -144.2), (1677.2, -157.6), (1674, -153.2), (1659, -161.9), (1626, -161.9), (1623, -166)), PB((1713.8, -221.4), (1750.2, -221.4), (1750.2, -215.4), (1726.5, -215.4), (1726.5, -212), (1713.8, -212)), PB((1727.8, -162), (1732, -162), (1732, -149.8), (1727.8, -149.8))])
    L = LM('dterminal', P, None); L.named = 1; o, q = L.body, L.det
    # ---- masses: the storeys over an open ground floor to the quay and in the south wing
    B(o, 1629, 1726.2, -213.3, -203, 7.5, 16.7, WHITE, 'plaster', top=R, skip=''); B(o, 1629, 1726.2, -203, -176, g, 16.7, WHITE, 'plaster', top=R, skip='b'); B(o, 1629, 1657, -176, -162.3, g, 16.7, WHITE, 'plaster', top=R, skip='bn')
    L.prism(pl([(1657, -176), (1657, -162.3), (1659, -162), (1674, -153.4), (1677.4, -158), (1699.7, -144.4), (1699.7, -176)]), g, 16.1, WHITE, 'plaster', top=R)
    B(o, 1699.7, 1726.2, -176, -124.6, 7.3, 16.6, WHITE, 'plaster', top=R, skip=''); B(o, 1699.7, 1726.2, -124.6, -118.5, 7.3, 17.5, WHITE, 'plaster', top=R, skip=''); B(o, 1705.5, 1724, -176, -121.5, g, 7.3, 0x47545c, 'glass', skip='bt')
    B(o, 1623.2, 1726.4, -202.5, -195.3, g, 20.3, 0xf4f6f6, 'plaster', top=R, skip='b')
    B(o, 1726.2, 1728.2, -213, -118.5, 7.6, 13.3, WHITE, 'plaster', top=(0xb9bec0, 'metal'), skip='w'); B(o, 1728, 1732, -161.7, -150, g, 20.2, WHITE, 'plaster', top=R, skip='b')
    L.prism(pl([(1711, -119), (1711, -115.6), (1717.5, -111.7), (1720, -111.7), (1720, -119)]), g, 20.2, WHITE, 'plaster', top=R)
    for x in (1633.5, 1644.5, 1655.5, 1660, 1673, 1687, 1699, 1712, 1722): p = DF(x, -211.9); L.turn((p[0], 0, p[2]), [(.6, g), (.6, 7.5)], 9, WHITE, 'plaster', o=o)
    for t in (-137.2, -126): p = DF(1701, t); L.turn((p[0], 0, p[2]), [(.5, g), (.5, 7.3)], 9, WHITE, 'plaster', o=o)
    for t in (-206, -200.8, -195.2, -189.8, -184): p = DF(1727.4, t); L.turn((p[0], 0, p[2]), [(.45, g), (.45, 7.6)], 8, WHITE, 'plaster', o=o)
    # ---- the vault over the hall, turned 30 degrees; skylights on both its slopes
    c0, ax, ay = np.array([1693.3, -159.7]), np.array([.857, .515]), np.array([-.515, .857]); V = lambda a, b, h: DF(*(c0 + ax * a + ay * b), h); K = [(-9, 16.1), (-9, 16.9), (-6.6, 18.4), (-4.3, 19.5), (-2, 20.15), (0, 20.3), (2, 20.15), (4.3, 19.5), (6.6, 18.4), (9, 16.9), (9, 16.1)]; hw = 13.9
    for (b, h), (b1, h1) in zip(K, K[1:]):
        n = np.cross(V(1, b, h) - V(0, b, h), V(0, b1, h1) - V(0, b, h)); n /= np.linalg.norm(n); n = n if n[1] > .05 or (abs(n[1]) <= .05 and n @ (V(0, b, h) - V(0, 0, h)) > 0) else -n; glass = abs(b) + abs(b1) > 15 and h != h1 and min(h, h1) > 16.5
        o.poly([V(-hw, b, h), V(hw, b, h), V(hw, b1, h1), V(-hw, b1, h1)], n, 0x4a7690 if glass else 0xe9ebe9, 'glass' if glass else 'metal')
        if glass: [q.poly([V(x - .06, b, h) + n * .05, V(x + .06, b, h) + n * .05, V(x + .06, b1, h1) + n * .05, V(x - .06, b1, h1) + n * .05], n, 0xe4e8e8, 'metal') for x in rng(-hw, hw, 16)]
    for s in (-1, 1): m = DF.u * ax[0] + DF.n * ax[1]; o.poly([V(s * hw, b, h) for b, h in K], m * s, 0xe9ebe9, 'plaster')
    # ---- roof lights: the ridge across the west wing, the long lean-to behind the spine; panels
    def ridge(t0, t1):
        for s0, s1, h0, h1, m in ((1640, 1643.2, 17.3, 19.1, -DF.u), (1643.2, 1646.4, 19.1, 17.3, DF.u)): n = (UP * 3.2 + m * 1.8) / 3.67; o.poly([DF(s0, t0, h0), DF(s1, t0, h1), DF(s1, t1, h1), DF(s0, t1, h0)], n, 0x4a7690, 'glass'); [q.poly([DF(s0, t - .06, h0) + n * .05, DF(s1, t - .06, h1) + n * .05, DF(s1, t + .06, h1) + n * .05, DF(s0, t + .06, h0) + n * .05], n, 0xeef0f0, 'metal') for t in rng(t0, t1, round((t1 - t0) / 1.6) + 1)]
        B(o, 1639.8, 1646.6, t0 - .2, t1 + .2, 16.7, 17.3, WHITE, 'metal', skip='b')
        for t, m in ((t0, -DF.n), (t1, DF.n)): o.tri(DF(1640, t, 17.3), DF(1646.4, t, 17.3), DF(1643.2, t, 19.1), m, WHITE, 'metal')
    ridge(-211, -202.6); ridge(-195.2, -165.4)
    n = (UP * 5.6 + DF.n * 1.9) / 5.91; o.poly([DF(1660, -195.4, 19), DF(1714.2, -195.4, 19), DF(1714.2, -189.8, 17.1), DF(1660, -189.8, 17.1)], n, 0x4a7690, 'glass'); B(o, 1659.8, 1714.4, -195.4, -189.6, 16.7, 17.1, WHITE, 'metal', skip='bn'); [q.poly([DF(s - .07, -195.4, 19) + n * .05, DF(s + .07, -195.4, 19) + n * .05, DF(s + .07, -189.8, 17.1) + n * .05, DF(s - .07, -189.8, 17.1) + n * .05], n, 0xeef0f0, 'metal') for s in rng(1660, 1714.2, 34)]
    for s, m in ((1660, -DF.u), (1714.2, DF.u)): o.tri(DF(s, -195.4, 17.1), DF(s, -195.4, 19), DF(s, -189.8, 17.1), m, WHITE, 'metal')
    B(o, 1660, 1726, -186.8, -184.6, 16.7, 17.2, 0xd9dcdc, 'metal', skip='b'); B(o, 1711.8, 1715, -158, -124.6, 16.6, 17.8, 0xb9bec0, 'metal', skip='b')
    for s0, s1, t0, t1, y in ((1661, 1722, -183, -178, 16.8), (1660, 1679, -174, -164.5, 16.2)):
        for t in np.arange(t0, t1, 1.7):
            for s in np.arange(s0, s1, 7.6): q.poly([DF(s, t, y), DF(s + 6.8, t, y), DF(s + 6.8, t + 1.1, y + .2), DF(s, t + 1.1, y + .2)], (UP - DF.n * .18) / 1.016, 0x20283a, 'flat')
    # ---- the front to the town: the west wing with the name, the glazed corner, the long window over the way in
    S = dface('s', -162.3); screen(L, S, 1629.2, 1657, 2.4, 16.4, rails=(5.2, 9.4, 13.1)); w = np.ptp([v[0] for v in TextPath((0, 0), 'D-TERMINAL', size=2.5 * 1.37, prop=FontProperties(family='DejaVu Sans', weight='bold')).vertices]); label(q, lambda r, y: S[0](1649 + r * 14.6 / w, 11.9 + y, .95), S[1], 'D-TERMINAL', 2.5, SIGN)
    G = dline((1659, -162), (1674, -153.4)); l = 17.3; strip(L, G, .6, 10.6, 9.9, 14.2); strip(L, G, .6, 10.6, 5.6, 9.1); strip(L, G, .6, 10.6, 2.2, 4.8); screen(L, G, .2, l - .2, 5, 16, rails=(9.5, 14.4)); w1 = .95
    label(q, lambda r, y: G[0](14 + r, 13.6 + y, w1), G[1], 'TALLINNA SADAM', .5, SIGN); label(q, lambda r, y: G[0](14 + r, 11.7 + y, w1), G[1], 'TALLINK', .95, SIGN)
    G = dline((1677.4, -158), (1699.7, -144.4)); l = 26.1; strip(L, G, .8, l - .8, 10.6, 13.1); strip(L, G, .8, l - .8, 2.2, 6.9); screen(L, G, .2, l - .2, 7.4, 16.2, rails=(9.6, 14.2)); L.box(G, l * .5, 7, l, .3, 2.6, WHITE, 'metal')
    for x in (6.5, 10.5): rect(L, G, x - 1.5, x + 1.5, g, 4.4, .12, 0x223039, 'glass'); [rect(L, G, x + a - .05, x + a + .05, g, 4.4, .15, 0xdde2e4) for a in (-1.5, 0, 1.5)]
    W = dface('w', 1699.7); strip(L, W, -143.6, -125.4, 10.3, 13); screen(L, W, -144, -118.8, 7.4, 16.2, rails=(9.6, 14.2)); L.box(W, -122.9, 7.6, 1.9, 1.9, .9, 0xeef0f0, 'metal'); label(q, lambda r, y: W[0](-122.9 + r, 7.95 + y, .95), W[1], 'P', 1.2, 0x5a7395)
    E = dface('s', -118.5); screen(L, E, 1700, 1710.6, 7.4, 17.2, rails=(9.6, 14.2)); T = dface('s', -111.7); strip(L, T, 1717.7, 1719.6, 5, 14, 1.9)
    B(o, 1720.2, 1728, -118.6, -115.8, 5.5, 9.1, 0x4d6b7b, 'glass', top=(WHITE, 'metal'), skip='n'); G = dface('s', -115.8); [L.bar(G[0](a, ya, .08), G[0](b, yb, .08), .16, WHITE, 'metal') for a, ya, b, yb in ((1720.2, 5.6, 1728, 5.6), (1720.2, 9, 1728, 9), (1720.2, 5.6, 1722.8, 9), (1722.8, 9, 1725.4, 5.6), (1725.4, 5.6, 1728, 9))]
    # ---- the west end: windows in two rows either side of the spine, the white canopy, the spine's end with its boards
    X = dface('w', 1629)
    for r0, r1 in ((-213, -203), (-195, -163)): strip(L, X, r0 + .5, r1 - .5, 10.2, 13.7); strip(L, X, r0 + .5, r1 - .5, 5.4, 8.4); screen(L, X, r0, r1, 5.1, 16.4, rails=(9.4, 14.2))
    strip(L, X, -194.6, -164, g, 4.2, 2.4, 0x2d3b44); L.box(X, -181.5, 4.4, 27, .5, 3.7, WHITE, 'metal', o=o); [rect(L, X, r - 1.5, r + 1.5, g, 4, .13, 0x1b252b, 'glass') for r in (-188, -176)]
    for x in (-167.5, -181.5, -193.5): p = DF(1625.7, x); L.turn((p[0], 0, p[2]), [(.1, g), (.1, 4.4)], 6, 0xc9cfd2, 'metal')
    Z = dface('w', 1623.2); rect(L, Z, -202.2, -195.6, 13.2, 20, .06, 0xdfe2e8); label(q, lambda r, y: Z[0](-199.9 + r, 15.8 + y, .1), Z[1], 'D', 3.6, SIGN); label(q, lambda r, y: Z[0](-198.9 + r, 14 + y, .1), Z[1], 'TERMINAL', .8, SIGN); rect(L, Z, -202.2, -195.6, 11.4, 13, .06, SIGN); rect(L, Z, -202.2, -195.6, 9.6, 11.25, .06, SIGN); label(q, lambda r, y: Z[0](-198.9 + r, 12 + y, .1), Z[1], 'TALLINNA SADAM', .42, 0xffffff); label(q, lambda r, y: Z[0](-198.9 + r, 10 + y, .1), Z[1], 'TALLINK', .85, 0xffffff); rect(L, Z, -202.2, -195.6, 2.6, 9.4, .08, 0x16181c); label(q, lambda r, y: Z[0](-198.9 + r, 6.2 + y, .12), Z[1], 'TERE', 1.2, 0xe0503c)
    Z = dface('e', 1728.2 - 1.8); label(q, lambda r, y: Z[0](197.6 + r, 16.3 + y, .06), Z[1], 'D', 3.3, SIGN); label(q, lambda r, y: Z[0](198.8 + r, 14.7 + y, .06), Z[1], 'TERMINAL', .85, SIGN)
    # ---- the quay side and the east gallery
    N = dface('n', -213.3); strip(L, N, -1714, -1662, 10.5, 13); strip(L, N, -1655, -1629.8, 10.5, 13); screen(L, N, -1726, -1629.2, 7.7, 16.5, rails=(9.4, 13.2, 14.9)); K = dface('n', -203); rect(L, K, -1725, -1630, 2.4, 6.9, .03, 0x4a565d, 'glass')
    J = dface('e', 1728.2); strip(L, J, 182, 212.4, 9.9, 11.6, 3.9, 0x33454f); strip(L, J, 119.5, 149, 9.9, 11.6, 3.9, 0x33454f); strip(L, J, 163, 181, 9.9, 11.6, 3.9, 0x33454f)
    # ---- the head of the way to the ships, a glazed truss on posts
    B(o, 1714, 1726.3, -221, -212.8, 9.1, 12.9, WHITE, 'metal', skip=''); B(o, 1726.3, 1750, -221, -215.7, 9.1, 12.4, 0x4d6b7b, 'glass', top=(WHITE, 'metal'), skip='')
    for sd, t in (('n', -221), ('s', -215.7)):
        G = dface(sd, t); a, b = sorted(((-1 if sd == 'n' else 1) * 1726.3, (-1 if sd == 'n' else 1) * 1750)); rect(L, G, a, b, 9, 9.6, .06, WHITE); rect(L, G, a, b, 11.8, 12.5, .06, WHITE); Q = rng(a, b, 9); [L.bar(G[0](c, 9.5 if i % 2 else 11.9, .1), G[0](d, 11.9 if i % 2 else 9.5, .1), .15, WHITE, 'metal') for i, (c, d) in enumerate(zip(Q, Q[1:]))]
    G = dface('n', -221); strip(L, G, -1725.8, -1714.6, 9.7, 11.8, 2.8)
    for s, t in ((1715, -220), (1725.5, -220), (1737, -218.3), (1748.5, -218.3)): p = DF(s, t); L.turn((p[0], 0, p[2]), [(.35, g), (.35, 9.1)], 8, WHITE, 'metal', o=o)
    return L

def dpark():  # the car park beside it: four decks behind a steel mesh, its top a pair of slopes
    pl = lambda Q: [(p[0], p[2]) for p in (DF(*q) for q in Q)]; L = LM('dpark', Polygon(pl([(1731.9, -181.5), (1767.2, -181.5), (1767.2, -117.6), (1731.9, -117.6)])).difference(Polygon(pl([(1727, -162), (1732.05, -162), (1732.05, -149.8), (1727, -149.8)]))), None); o, q = L.body, L.det; g = 1.7; s0, s1, sm, t0, t1, tm = 1732.1, 1766.8, 1749.5, -181.2, -118.1, -134.3
    v = lambda s, t, h: DF(s, t, h); DECK, MESH, VOID = 0xa9aca9, 0x9aa1a5, 0x3b4248
    for Q in ([(s0, t0, 16), (sm, t0, 16), (sm, tm, 14.9), (s0, tm, 14.9)], [(sm, t0, 13), (s1, t0, 13), (s1, tm, 14.9), (sm, tm, 14.9)], [(s0, tm, 14.9), (s1, tm, 14.9), (s1, t1, 14.9), (s0, t1, 14.9)]): o.poly([v(*p) for p in Q], UP, DECK, 'concrete')
    o.tri(v(sm, t0, 13), v(sm, t0, 16), v(sm, tm, 14.9), DF.u, 0xc9ccc9, 'concrete')
    rim = lambda t, s: 15.4 if t >= tm else 15.4 + (tm - t) * (1.1 if s < sm else -1.9) / (tm - t0)
    def side(sd, at, r0, r1, H):
        G = dface(sd, at); a, b = G[0], G[1]; n = 8; X = rng(r0, r1, n + 1)
        for x, y in zip(X, X[1:]): o.poly([a(x, g), a(y, g), a(y, H(y)), a(x, H(x))], b, VOID, 'flat'); q.poly([a(x, H(x) - .9, .06), a(y, H(y) - .9, .06), a(y, H(y), .06), a(x, H(x), .06)], b, MESH, 'metal')
        rect(L, G, r0, r1, g, 3.4, .08, 0xb7b9b5, 'concrete')
        for h in (5.6, 8.2, 10.8): rect(L, G, r0, r1, h, h + .85, .06, 0xb3b6b4, 'concrete')
        for x in rng(r0, r1, round((r1 - r0) / 1.7) + 1): q.poly([a(x - .045, 3.4, .3), a(x + .045, 3.4, .3), a(x + .045, H(x), .3), a(x - .045, H(x), .3)], b, MESH, 'metal')
        for h in (4.6, 7.1, 9.7, 12.3): rect(L, G, r0, r1, h, h + .06, .3, MESH, 'metal')
    side('w', s0, t0, t1, lambda r: rim(r, s0)); side('e', s1, -t1, -t0, lambda r: rim(-r, s1)); side('s', t1, s0, s1, lambda r: 15.4); side('n', t0, -s1, -s0, lambda r: 16.5 if -r < sm else 13.5)
    DF.box(o, 1761.8, 1767.1, -123.3, -117.7, g, 18.4, WHITE, 'plaster', top=(0x55585a, 'concrete'), skip='b')
    for sd, at, r in (('s', -117.7, 1764.4), ('e', 1767.1, 120.5)): G = dface(sd, at); label(q, lambda x, y: G[0](r + x, 14 + y, .06), G[1], 'P', 3, 0xaab4c4)
    for s in (sm - 8, sm + 8):  # bays on the top deck
        for t in np.arange(tm + 2, t1 - 1, 2.6): q.poly([v(s - 2.4, t, 14.94), v(s + 2.4, t, 14.94), v(s + 2.4, t + .12, 14.94), v(s - 2.4, t + .12, 14.94)], UP, 0xeeeeea)
    return L
ALL.update(dterminal=dterminal, dpark=dpark)

# ---------------- Nautica (3DReid, opened 19 October 2017) ----------------
# Measured in the plan of the photo model turned 21 degrees ( s, t ); fronts off the same model square on (headings 45, 135, 225, 315), looks after the architect's own and ERR's photographs (2017). Names only of shops
# that hang there in the photographs AND stand on nautica.ee/en/shops on 26 Dec 2026. Three silver ends of folded triangular cassettes with blue-framed cut windows, between them a dark grey box and the blue canopy.
def nautica():
    SIL, DK, NBL, GL, RF, g = 0xc6cbd0, 0x43484d, 0x2347a8, 0x36464f, (0x8e979d, 'concrete'), 1.6; xz = lambda Q: [(p[0], p[2]) for p in (DF(*q) for q in Q)]
    A = [(1276, -44.7), (1293, -31), (1313.5, -31), (1335.5, 18), (1365, 5.5), (1345, -40), (1352, -43), (1337, -83), (1294, -64)]; C = [(1337, -83), (1393.5, -107.5), (1402, -90.5), (1343, -66)]
    H = [(1343, -66), (1402, -90.5), (1409, -74.5), (1433, -85), (1452, -40.2), (1370, -4), (1382, 24), (1373, 25), (1365, 5.5), (1345, -40), (1352, -43)]
    N = [(1393.5, -107.5), (1402, -111), (1421, -115.8), (1420, -105.5), (1427, -100), (1435, -110), (1458.7, -122.7), (1458.7, -74), (1451, -70.5), (1450, -73.5), (1439.5, -69), (1433, -85), (1409, -74.5), (1402, -90.5)]
    E = [(1370, -4), (1419, -26), (1427, -8), (1404.5, 2), (1413.5, 22), (1406, 33.5), (1393.5, 50.8), (1384, 55.5), (1360, 65), (1353, 49), (1369, 45), (1386, 33), (1382, 24)]
    S1 = [(1335.5, 18), (1340, 16), (1348.5, 36), (1342, 39)]; Y1 = [(1340, 16), (1365, 5.5), (1373, 25), (1348.5, 36)]; M = [(1342, 39), (1348.5, 36), (1373, 25), (1382, 24), (1386, 33), (1369, 45), (1353, 49), (1347.5, 51.3)]
    J = [(1347.5, 51.3), (1353, 49), (1360, 65), (1356.2, 69)]; T = [(1354, 69.8), (1356.2, 69), (1360, 65), (1384, 55.5), (1370, 79), (1357.5, 88.3)]; BAY = [(1420, -26.4), (1424, -23), (1428, -21), (1434, -24), (1440, -27), (1447, -30), (1451, -39.8)]
    P = unary_union([Polygon(xz(q)).buffer(.05) for q in (A, C, H, N, E, S1, Y1, M, J, T, BAY)]).buffer(-.05); L = LM('nautica', P, None); L.named = 1; o, q = L.body, L.det
    for Q, y, c in ((A, 12.6, DK), (C, 8.8, DK), (H, 10.9, 0xb4babd), (N, 12.1, SIL), (E, 9, DK), (S1, 12.4, DK), (Y1, 8.8, DK), (M, 10.9, DK), (J, 11.3, DK), (BAY, 6.8, 0xb4babd)): L.prism(xz(Q), g, y, c, 'metal', top=RF)
    top = lambda s, t: min(13.1, 11.2 + 1.9 * max(0, (t - 66) / 22.3)); V = lambda p, y: DF(p[0], p[1], y); ctr = np.mean([V(p, 0) for p in T], 0)
    for a, b in zip(T, T[1:] + T[:1]): d = V(b, 0) - V(a, 0); n = np.cross(d, UP); n = n / np.linalg.norm(n); n = n if n @ (V(a, 0) - ctr) > 0 else -n; o.poly([V(a, g), V(b, g), V(b, top(*b)), V(a, top(*a))], n, SIL, 'metal')
    o.poly([V(p, top(*p)) for p in (T[2], T[3], T[4], T[5], T[0], T[1])], UP, *RF)
    # a wall as seen from outside, a on the left
    def W(a, b): p, e = V(a, 0), V(b, 0); d = (e - p) / np.linalg.norm(e - p); m = -np.cross(d, UP); m = m if not P.contains(Point(*((p + e) / 2 + m * .6)[[0, 2]])) else -m; return ((lambda r, h, e=0: p + d * r + UP * h + m * e), m, d), float(np.linalg.norm(e - p))
    def folds(a, b, ya, yb, cw=2.5, ch=1.75):  # the cassettes: every cell two triangles folded out of the wall, each row half a cell on
        G, l = W(a, b); put, m, d = G; nx, ny = max(1, round(l / cw)), round((min(ya, yb) - g) / ch); y = lambda x, k: g + (ya + (yb - ya) * x / l - g) * k / ny
        for k in range(ny):
            X = [0] + [l * (i + (.5 if k % 2 else 1)) / nx for i in range(nx) if l * (i + (.5 if k % 2 else 1)) / nx < l - .01] + [l]
            for i, (x0, x1) in enumerate(zip(X, X[1:])):
                a0, a1, b0, b1 = put(x0, y(x0, k), .05), put(x1, y(x1, k), .05), put(x0, y(x0, k + 1), .05), put(x1, y(x1, k + 1), .05); f = lambda v: (m + v) / np.linalg.norm(m + v)
                q.tri(a0, a1, b0, f(-d * .2 - UP * .22), 0xbec4ca, 'metal'); q.tri(a1, b1, b0, f(d * .22 + UP * .3), 0xd6dadf, 'metal')
        return G, l
    def cut(G, pts, nx=3, ny=2, c=GL, w=.28):  # a window cut into the folds: blue frame, dark glass, posts; pts from the lower left round
        put, m, d = G; K = np.array(pts, float); mid = K.mean(0); out = [tuple(p + (p - mid) / np.linalg.norm(p - mid) * w * 1.4) for p in K]; q.poly([put(*p, .12) for p in out], m, NBL, 'metal'); q.poly([put(*p, .16) for p in K], m, c, 'glass'); lerp = lambda u, v, t: u + (v - u) * t
        for i in range(1, nx): p, e = lerp(K[0], K[1], i / nx), lerp(K[3], K[2], i / nx); q.poly([put(p[0] - .06, p[1], .19), put(p[0] + .06, p[1], .19), put(e[0] + .06, e[1], .19), put(e[0] - .06, e[1], .19)], m, 0x20262a, 'metal')
        for i in range(1, ny): p, e = lerp(K[0], K[3], i / ny), lerp(K[1], K[2], i / ny); q.poly([put(p[0], p[1] - .06, .19), put(e[0], e[1] - .06, .19), put(e[0], e[1] + .06, .19), put(p[0], p[1] + .06, .19)], m, 0x20262a, 'metal')
    def dark(a, b, y0, step=3.1):  # flat dark panels: their joints
        G, l = W(a, b)
        for x in rng(0, l, max(1, round(l / step)) + 1)[1:-1]: rect(L, G, x - .035, x + .035, g, y0, .03, 0x2d3135)
        return G, l
    def shop(G, r0, r1, y0, y1, nx, ny=3): rect(L, G, r0, r1, y0, y1, .05, GL, 'glass'); [rect(L, G, x - .06, x + .06, y0, y1, .09, 0x20262a, 'metal') for x in rng(r0, r1, nx + 1)]; [rect(L, G, r0, r1, y - .05, y + .05, .09, 0x20262a, 'metal') for y in rng(y0, y1, ny + 1)]
    def name(G, r, y, t, h, c, e=.14): label(q, lambda x, v: G[0](r + x, y + v, e), G[1], t, h, c)
    WT, RED = 0xf4f6f7, 0xd8232f
    # ---- the H&M end: two folded fronts to the car park, the west front, the way in from the harbour
    G, l = folds((1276, -44.7), (1293, -31), 12.6, 12.6); cut(G, [(1.6, 5.9), (12.6, 5.9), (11, 12), (.3, 12)], 5, 2); name(G, 17.6, 9.4, 'H&M', 1.5, RED, .2)
    G, l = folds((1293, -31), (1313.5, -31), 12.6, 12.6); cut(G, [(7.6, 3.6), (14.4, 3.6), (13, 10.4), (5.6, 10.4)], 3, 3)
    G, l = folds((1294, -64), (1276, -44.7), 12.6, 12.6); cut(G, [(l - 12.4, 3), (l - 3, 3), (l - .5, 11.4), (l - 9, 11.4)], 4, 3); name(G, l - 18, 9.4, 'H&M', 1.5, RED, .2)
    G, l = folds((1337, -83), (1294, -64), 12.6, 12.6); rect(L, G, l - 26, l - 14, g, 9.6, .14, GL, 'glass'); [rect(L, G, x - .07, x + .07, g, 9.6, .18, 0x20262a, 'metal') for x in rng(l - 26, l - 14, 7)]; rect(L, G, l - 26, l - 14, 4.4, 4.6, .18, 0x20262a, 'metal'); L.box(G, l - 20, 9.6, 13, 1.1, 3.4, NBL, 'metal', o=o); name(G, l - 20, 9.75, 'NAUTICA', .8, WT, 3.45); name(G, l - 32.5, 9, 'H&M', 1.4, RED, .2)
    # ---- the dark front to the car park
    G, l = dark((1313.5, -31), (1335.5, 18), 12.6); shop(G, .8, 3.4, 2.6, 11, 2); name(G, 8.6, 8.4, 'SÜDAMEAPTEEK', .8, WT); name(G, 8.6, 6.4, 'RIMI', 1.25, WT); shop(G, 13.2, 21.6, 2.4, 10.6, 5); shop(G, 25, 33, 2.4, 10.6, 5); name(G, 42.6, 7, 'SPORTSDIRECT.COM', 1.1, WT)
    G, l = dark((1335.5, 18), (1342, 39), 12.4); name(G, 2.6 - 1.2 + 3.6, 6.4, 'DEICHMANN', .95, WT); name(G, 7, 9.2, 'H&M', 1.5, RED); shop(G, 10.6, 21, 2.4, 10.4, 6)
    G, l = dark((1342, 39), (1347.5, 51.3), 10.9); L.box(G, l / 2, g, l, 11.5, .5, DK, 'metal', o=o); rect(L, G, 1.4, l - 1.4, g, 10.2, .53, GL, 'glass'); [rect(L, G, x - .06, x + .06, g, 10.2, .58, 0x20262a, 'metal') for x in rng(1.4, l - 1.4, 6)]; [rect(L, G, 1.4, l - 1.4, y - .06, y + .06, .58, 0x20262a, 'metal') for y in (4.4, 7.3)]
    put, m, d = G; c0, c1 = .7, l - .7  # the canopy: a blue edge high up, its dark soffit leaning back to the glass
    o.poly([put(c0, 12.7, .5), put(c1, 12.7, .5), put(c1, 12.7, 5), put(c0, 12.7, 5)], UP, NBL, 'metal'); o.poly([put(c0, 11.9, 5), put(c1, 11.9, 5), put(c1, 12.7, 5), put(c0, 12.7, 5)], m, 0x2f63d8, 'metal'); k = (m * 3 - UP * 4) / 5; o.poly([put(c0, 11.9, 5), put(c1, 11.9, 5), put(c1 - 1.3, 8.9, .5), put(c0 + 1.3, 8.9, .5)], k, 0x1c2230, 'metal')
    for a, x in ((c0, c0 + 1.3), (c1, c1 - 1.3)): o.tri(put(a, 12.7, .5), put(a, 11.9, 5), put(x, 8.9, .5), d if a == c1 else -d, 0x1c2230, 'metal'); o.tri(put(a, 12.7, .5), put(a, 12.7, 5), put(a, 11.9, 5), d if a == c1 else -d, NBL, 'metal')
    label(q, lambda x, v: put(l / 2 + x, 9.75 + v, 4.2), m, 'NAUTICA', 1.5, 0x7f8cf5)
    G, l = dark((1347.5, 51.3), (1356.2, 69), 11.3); shop(G, 1.6, 11, 2.4, 10, 5); rect(L, G, 11.8, 15, g, 8.8, .12, 0x15181b); name(G, 13.4, 7.3, 'OLYMPIC', .5, RED, .16); name(G, 13.4, 6.5, 'CASINO', .5, RED, .16); name(G, 17.3, 7.8, 'RIMI', .85, WT); name(G, 17.3, 6, 'JYSK', .85, WT)
    # ---- the south tip at the crossing: folded, its corner cut open over both sides
    G, l = folds((1354, 69.8), (1357.5, 88.3), top(1354, 69.8), 13.1); cut(G, [(5.2, 8.6), (8, 8), (8.6, 10.2), (5.8, 10.8)], 1, 1); cut(G, [(l - 5.4, g), (l - .05, g), (l - .05, 11.6), (l - 7, 9.4)], 3, 4)
    G, l = folds((1357.5, 88.3), (1370, 79), 13.1, top(1370, 79)); cut(G, [(.05, g), (6.4, g), (4.6, 9.8), (.05, 11.6)], 3, 4); cut(G, [(9.4, 9.2), (12.6, 8.8), (12.2, 10.6), (9, 11)], 1, 1)
    G, l = folds((1370, 79), (1384, 55.5), top(1370, 79), 11.2); cut(G, [(4, 8.2), (19, 7.4), (18.6, 9), (3.6, 9.9)], 7, 1)
    # ---- the street side: dark wing, plain hall and yard
    for a, b, y in (((1384, 55.5), (1393.5, 50.8), 9), ((1393.5, 50.8), (1406, 33.5), 9), ((1406, 33.5), (1413.5, 22), 9), ((1413.5, 22), (1404.5, 2), 9), ((1404.5, 2), (1427, -8), 9), ((1427, -8), (1419, -26), 9), ((1393.5, -107.5), (1337, -83), 8.8)): dark(a, b, y, 4)
    for a, b, y in (((1452, -40.2), (1439.5, -69), 10.9),): G, l = W(a, b); [rect(L, G, x - .03, x + .03, g, y, .03, 0x8b9296) for x in rng(0, l, 8)[1:-1]]
    # ---- the harbour end: two folded prows with the way in between them
    G, l = folds((1458.7, -74), (1458.7, -122.7), 12.1, 12.1); cut(G, [(12, 9.6), (29, 9.2), (28.6, 10.9), (11.6, 11.3)], 8, 1); name(G, 33, 9.3, 'H&M', 1.4, RED, .2); cut(G, [(35, 4.6), (45.5, 3.2), (47.6, 11.6), (39.5, 11.6)], 4, 3)
    G, l = folds((1458.7, -122.7), (1435, -110), 12.1, 12.1); cut(G, [(1.2, 5.8), (14, 5.8), (12, 11.6), (.5, 11.6)], 5, 2)
    folds((1435, -110), (1427, -100), 12.1, 12.1); G, l = folds((1420, -105.5), (1421, -115.8), 12.1, 12.1)
    G, l = W((1427, -100), (1420, -105.5)); rect(L, G, .3, l - .3, g, 9.6, .06, GL, 'glass'); [rect(L, G, x - .06, x + .06, g, 9.6, .1, 0x20262a, 'metal') for x in rng(.3, l - .3, 6)]; L.box(G, l / 2, 9.6, l, 1, 4, NBL, 'metal', o=o); name(G, l / 2, 9.75, 'NAUTICA', .75, WT, 4.05)
    G, l = folds((1421, -115.8), (1402, -111), 12.1, 12.1); cut(G, [(1.4, 3.4), (11, 3.4), (9.4, 11.2), (.6, 11.2)], 4, 3); folds((1402, -111), (1393.5, -107.5), 12.1, 12.1)
    # ---- roof lights
    for a, b, w, y in (((1371, -74), (1399, -86), 5, 10.9), ((1339, -58), (1346, -46), 5.4, 12.6), ((1364, 40), (1377, 30), 6, 10.9)):
        p, e = np.array(a, float), np.array(b, float); d = (e - p) / np.linalg.norm(e - p); u = np.array([-d[1], d[0]]) * w / 2; f = lambda v, h: DF(v[0], v[1], h); L.prism(xz([p - u, e - u, e + u, p + u]), y, y + .5, 0xdfe3e4, 'metal', o=o)
        for s in (-1, 1): n = np.cross(f(e, 0) - f(p, 0), f(p + u * s, 0) - f(p, y * 0 + 1.2)); n = n / np.linalg.norm(n); n = n if n[1] > 0 else -n; o.poly([f(p + u * s, y + .5), f(e + u * s, y + .5), f(e, y + 1.7), f(p, y + 1.7)], n, 0x5f8a80, 'glass')
        for v, s in ((p, -1), (e, 1)): o.tri(f(v - u, y + .5), f(v + u, y + .5), f(v, y + 1.7), (DF.u * d[0] + DF.n * d[1]) * s, 0xdfe3e4, 'metal')
    return L
ALL['nautica'] = nautica
