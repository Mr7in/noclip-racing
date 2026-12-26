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
