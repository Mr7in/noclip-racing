# Nõmme: the footbridge over Ehitajate tee, the memorial by it, the market hall and the market (Martin, 26 Dec 2026: "täpselt selline, nagu ta piltide peal on, täpselt õiged värvid").
# Places and sizes: 2023 orthophoto turned into each thing's own axes, 1 m lidar, the bridge's published sizes (72 m, spans 23 + 30 + 23, way 3 m wide). Looks: photographs of 2017..2023
# (looked at, none copied). Market frame: a along the hall from its north corner at the street, b into the market.
import math, numpy as np, shapely
from shapely.geometry import Polygon, MultiPolygon
from build import LM
UP = np.array([0, 1., 0])
class Fr:  # a plan frame: P( a, b, y ) and boxes, walls with openings, hip roofs in it
    def __init__(s, L, o, u, v): s.L, s.o, s.u, s.v = L, np.array(o, float), np.array(u, float), np.array(v, float); s.U = np.array([s.u[0], 0, s.u[1]]); s.V = np.array([s.v[0], 0, s.v[1]])
    def P(s, a, b, y): p = s.o + s.u * a + s.v * b; return np.array([p[0], y, p[1]])
    def Q(s, pts, n, col, kind='plaster', o=None): (o or s.L.body).poly([s.P(*p) for p in pts], n, col, kind)
    def box(s, a0, a1, b0, b1, y0, y1, col, kind='plaster', o=None, top=None, bottom=False):
        s.Q([(a0, b0, y0), (a1, b0, y0), (a1, b0, y1), (a0, b0, y1)], -s.V, col, kind, o); s.Q([(a0, b1, y0), (a1, b1, y0), (a1, b1, y1), (a0, b1, y1)], s.V, col, kind, o)
        s.Q([(a0, b0, y0), (a0, b1, y0), (a0, b1, y1), (a0, b0, y1)], -s.U, col, kind, o); s.Q([(a1, b0, y0), (a1, b1, y0), (a1, b1, y1), (a1, b0, y1)], s.U, col, kind, o)
        s.Q([(a0, b0, y1), (a1, b0, y1), (a1, b1, y1), (a0, b1, y1)], UP, *(top or (col, kind)), o)
        if bottom: s.Q([(a0, b0, y0), (a1, b0, y0), (a1, b1, y0), (a0, b1, y0)], -UP, col, kind, o)
    def side(s, k, R):  # wall k of the rectangle R = ( a0, a1, b0, b1 ): put( r along, h height over the sea, d out ), normal, along, length
        a0, a1, b0, b1 = R
        return {'b0': (lambda r, h, d=0: s.P(a0 + r, b0 - d, h), -s.V, s.U, a1 - a0), 'b1': (lambda r, h, d=0: s.P(a1 - r, b1 + d, h), s.V, -s.U, a1 - a0),
                'a0': (lambda r, h, d=0: s.P(a0 - d, b1 - r, h), -s.U, -s.V, b1 - b0), 'a1': (lambda r, h, d=0: s.P(a1 + d, b0 + r, h), s.U, s.V, b1 - b0)}[k]
    def rect(s, F, r0, r1, h0, h1, d, col, kind='plaster'): s.L.det.poly([F[0](r0, h0, d), F[0](r1, h0, d), F[0](r1, h1, d), F[0](r0, h1, d)], F[1], col, kind)
    def pane(s, F, r0, r1, h0, h1, frame, nx=3, ny=2, glass=0x39444b, d=.03, w=.07):
        s.rect(F, r0, r1, h0, h1, d, frame); s.rect(F, r0 + w, r1 - w, h0 + w, h1 - w, d + .02, glass, 'glass')
        for i in range(1, nx): x = r0 + (r1 - r0) * i / nx; s.rect(F, x - .02, x + .02, h0 + w, h1 - w, d + .035, frame)
        for i in range(1, ny): y = h0 + (h1 - h0) * i / ny; s.rect(F, r0 + w, r1 - w, y - .02, y + .02, d + .035, frame)
    def hip(s, R, y0, T, y1, col, eave=.14, soffit=0x8d9384, trim=None):  # a roof from the outline R at y0 to the smaller T at y1
        a0, a1, b0, b1 = R; c0, c1, d0, d1 = T; C = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]; D = [(c0, d0), (c1, d0), (c1, d1), (c0, d1)]
        for i in range(4):
            p, q, r, t = C[i], C[(i + 1) % 4], D[(i + 1) % 4], D[i]; A = [s.P(*p, y0), s.P(*q, y0), s.P(*r, y1), s.P(*t, y1)]; n = np.cross(A[1] - A[0], A[2] - A[0]); n = n / np.linalg.norm(n); n = n if n[1] > 0 else -n
            s.L.body.poly(A, n, col, 'metal'); m = (-s.V, s.U, s.V, -s.U)[i]; s.L.body.poly([s.P(*p, y0 - eave), s.P(*q, y0 - eave), A[1], A[0]], m, trim or 0x7e8a86, 'plaster')
        s.Q([(*p, y0 - eave) for p in C], -UP, soffit, 'plaster'); (c1 - c0 > .05 and d1 - d0 > .05) and s.Q([(*p, y1) for p in D], UP, col, 'metal')
# ---------------------------------------------------------------- the bridge
BA, BB = np.array([-3158.1, 5271.7]), np.array([-3223.8, 5301.2]); BL = float(np.linalg.norm(BB - BA))
def deck(t): return 58.36 + (58.40 - 58.36) * t / BL + .86 * math.sin(math.pi * min(1, max(0, t / BL)))  # the way's level: lidar, both ends and the middle
RED, RED2, WH, CAP = 0xe26372, 0xc94c5c, 0xe6e8ea, 0xc3c8cd
def bridge():
    u = (BB - BA) / BL; v = np.array([-u[1], u[0]]); L = LM('nommesild', Polygon([tuple(BA + u * t + v * s) for t, s in ((30, -.5), (31, -.5), (31, .5), (30, .5))]), None); L.nocut = True; F = Fr(L, BA, u, v); b = L.body; W = 1.5; n = 36; K = [BL * i / n for i in range(n + 1)]
    for t, r in zip(K, K[1:]):
        y, z = deck(t), deck(r)
        F.Q([(t, -W, y), (r, -W, z), (r, W, z), (t, W, y)], UP, 0x8b8c8d, 'flat', L.det); F.Q([(t, -W - .1, y - .3), (r, -W - .1, z - .3), (r, W + .1, z - .3), (t, W + .1, y - .3)], -UP, 0x4e4a47, 'flat')
        for g in (-1, 1):
            for d, c, m in ((W + .14, RED, 1), (W, RED2, -1)): F.Q([(t, g * d, y - (.78 if m > 0 else 0)), (r, g * d, z - (.78 if m > 0 else 0)), (r, g * d, z + .78), (t, g * d, y + .78)], F.V * g * m, c, 'plaster')  # the girder's web, seen from outside and from the way
            for h, w0, w1, c in ((.78, W - .12, W + .3, CAP), (-.78, W - .1, W + .3, RED)):  # its flanges
                F.Q([(t, g * w0, y + h + .04), (r, g * w0, z + h + .04), (r, g * w1, z + h + .04), (t, g * w1, y + h + .04)], UP, c, 'flat', L.det); F.Q([(t, g * w1, y + h - .03), (r, g * w1, z + h - .03), (r, g * w1, z + h + .04), (t, g * w1, y + h + .04)], F.V * g, RED if h > 0 else RED2, 'plaster', L.det); F.Q([(t, g * w0, y + h - .03), (r, g * w0, z + h - .03), (r, g * w1, z + h - .03), (t, g * w1, y + h - .03)], -UP, RED2, 'flat', L.det)
            F.Q([(t, g * (W - .22), y + .05), (r, g * (W - .22), z + .05), (r, g * W, z + .05), (t, g * W, y + .05)], UP, 0xb9b6ac, 'flat', L.det)
            F.Q([(t, g * (W - .1), y), (t, g * W, y), (t, g * W, y + .78), (t, g * (W - .1), y + .78)], F.U, RED, 'plaster', L.det)  # a stiffener every 2 m
            L.bar(F.P(t, g * (W + .09), y + 1.14), F.P(r, g * (W + .09), z + 1.14), .075, WH); L.bar(F.P(t, g * (W + .09), y + .8), F.P(t, g * (W + .09), y + 1.14), .06, WH)
        for q in (t,): F.Q([(q - .09, -W, deck(q) - .7), (q - .09, W, deck(q) - .7), (q - .09, W, deck(q) - .3), (q - .09, -W, deck(q) - .3)], -F.U, 0x9aa09c, 'plaster', L.det)  # cross beams
    for g in (-1, 1):  # flower boxes on the rail: at both ends and over the road
        for t in (2.2, 3.4, BL - 3.4, BL - 2.2, 33, 35.4, 37.8, 40.2):
            y = deck(t) + 1.0; a = g * (W + .2); w = L.det; F.box(t - .42, t + .42, a - .13, a + .13, y - .1, y + .16, 0xe9c9c3 if int(t * 10) % 3 else 0xeeeeee, 'flat', w)
            for i, (x, h, r, c) in enumerate(((-.3, .24, .2, 0x4f7a33), (.0, .3, .24, 0x5b8a3a), (.3, .22, .2, 0x4a7331), (-.18, .4, .12, 0xe0455c), (.14, .42, .13, 0xee7a83), (.36, .34, .1, 0xd93a50), (-.4, .3, .1, 0xf09aa0))): p = F.P(t + x, a, y + h); L.turn((p[0], p[1], p[2]) if False else (p[0], 0, p[2]), [(0, p[1] - r), (r, p[1]), (0, p[1] + r)], 5, c, 'flat')
    # the two portal frames, white, their legs leaning outwards, a tie at the foot
    for tt, tf, yf in ((22.6, 18.9, 53.3), (49.4, 52.9, 52.4)):
        yt = deck(tt) - .8
        for g in (-1, 1):
            A0, A1 = np.array([tf, g * 1.95, yf]), np.array([tt, g * 1.62, yt]); d = .3
            for i in range(4):
                (x0, w0), (x1, w1) = ((-d, -.17), (d, -.17), (d, .17), (-d, .17))[i], ((d, -.17), (d, .17), (-d, .17), (-d, -.17))[i]; k = 1.45
                F.Q([(A0[0] + x0, A0[1] + w0, yf), (A0[0] + x1, A0[1] + w1, yf), (A1[0] + x1 * k, A1[1] + w1, yt), (A1[0] + x0 * k, A1[1] + w0, yt)], (-F.V, F.U, F.V, -F.U)[i], WH, 'plaster')
        F.box(tt - .42, tt + .42, -1.75, 1.75, yt - .42, yt, WH, 'plaster', bottom=True); h = .34; f = (1.7 - 0) / (yt - yf); m = tf + (tt - tf) * f; F.box(m - .2, m + .2, -1.9, 1.9, yf + 1.5, yf + 1.5 + h, WH, 'plaster', bottom=True); F.box(tf - .7, tf + .7, -2.5, 2.5, yf - .8, yf + .12, 0xa9a69c, 'concrete')
    for g in (-1, 1):  # the years and the university's old short name on both webs, raised grey letters, and the light strip under them
        t0 = 44.5; a = math.degrees(math.atan2(F.V[0] * g, F.V[2] * g)); mid = F.P(t0, g * 1.64, 0); A = math.radians(a); L.ray(); S = mid[0] * math.cos(A) - mid[2] * math.sin(A); y = deck(t0) - .12
        for x, h, s in ((-3.05, .42, '1918 | 1936'), (0, .66, 'TTÜ'), (3.05, .42, '1986 | 2018')): L.text(a, S + x, y, h, s, 0xb3a596, d=.07, bold=False)
        F.box(t0 - 4.2, t0 + 4.2, g * 1.64 - .05, g * 1.64 + .05, y - .24, y - .17, WH, 'flat', L.det)
    for a, b in ((-3.7, 0), (BL, BL + 3.4)): F.Q([(a, -2.1, deck(a)), (b, -2.1, deck(a)), (b, 2.1, deck(a)), (a, 2.1, deck(a))], UP, 0xa9a69c, 'concrete', L.det)  # (what the wheels roll on is never part of the solid body: a body on it would stick)
    # abutments, and the paved terrace at the north-east end with its low limestone walls
    for t0, t1 in ((-3.7, .4), (BL - .4, BL + 3.4)): F.box(t0, t1, -2.1, 2.1, 56.2, deck(t0 if t0 > 0 else 0) - .06, 0xb4afa3, 'stone', top=(0xa9a69c, 'concrete'))
    for a0, a1, b0, b1, h in ((-11.4, -11, -4.6, 5.4, .95), (-11, -5, 5, 5.4, .5)): F.box(a0, a1, b0, b1, 57.3, 58.35 + h, 0xc4bca9, 'stone', top=(0xd2cbb9, 'slab'))
    return L
# ---------------------------------------------------------------- the memorial: a figure of our own, not a copy of the 2011 sculpture (that is its sculptors' work)
def memorial():
    x, z, y = -3174.5, 5318.0, 53.62; F = None; L = LM('glehnkuju', Polygon([(x - 1, z - 1), (x + 1, z - 1), (x + 1, z + 1), (x - 1, z + 1)]), None); L.nocut = True; th = math.radians(200); u = np.array([math.cos(th), -math.sin(th)]); v = np.array([math.sin(th), math.cos(th)]); F = Fr(L, (x, z), u, v); BR, BR2, ST = 0x5d5140, 0x4a4033, 0xbfb7a5
    F.box(-1.5, 1.5, -1.5, 1.5, y - .3, y + .16, 0xaaa598, 'slab'); F.box(-.62, .62, -.55, .55, y + .16, y + 1.5, ST, 'stone'); F.box(-.72, .72, -.65, .65, y + 1.5, y + 1.62, 0xd0c9b8, 'slab')
    Y = y + 1.62; at = lambda a, b: tuple(F.P(a, b, 0)); T = lambda a, b, P, c=BR, n=9: L.turn(at(a, b), [(r, Y + h) for r, h in P], n, c, 'flat')
    for g in (-1, 1): T(g * .13, .02, [(.12, 0), (.1, .06), (.085, .45), (.11, .8)], BR2, 7); F.box(g * .13 - .07, g * .13 + .07, -.1, .24, Y, Y + .08, BR2, 'flat', L.det)
    T(0, 0, [(.33, .55), (.3, .75), (.25, 1.02), (.29, 1.3), (.27, 1.44), (.1, 1.52), (.075, 1.6)])  # a buttoned knee-long coat
    T(0, .02, [(.075, 1.56), (.115, 1.64), (.12, 1.74), (.1, 1.83), (.03, 1.88)], BR, 9); T(0, .09, [(.02, 1.5), (.09, 1.58), (.1, 1.67), (.04, 1.7)], BR2, 7)  # head and full beard
    L.bar(F.P(.29, 0, Y + 1.36), F.P(.4, .1, Y + 1.02), .13, BR); L.bar(F.P(.4, .1, Y + 1.02), F.P(.42, .34, Y + .92), .11, BR); L.bar(F.P(.42, .36, Y + .98), F.P(.44, .4, Y), .035, BR2)  # one hand on a stick
    L.bar(F.P(-.29, 0, Y + 1.36), F.P(-.36, .02, Y + 1.0), .13, BR); L.bar(F.P(-.36, .02, Y + 1.0), F.P(-.2, .27, Y + .98), .11, BR); F.box(-.3, -.06, .22, .3, Y + .92, Y + 1.12, 0x6d604c, 'flat', L.det)  # a rolled plan of the plots in the other
    L.ray(); a = 200; A = math.radians(a); m = F.P(0, .55, 0); S = m[0] * math.cos(A) - m[2] * math.sin(A); L.text(a, S, y + .98, .15, 'N. v. GLEHN', 0x3d382f, d=.02); L.text(a, S, y + .74, .1, '1841 - 1923', 0x3d382f, d=.02); L.text(a, S, y + .52, .1, 'NÕMME RAJAJA', 0x3d382f, d=.02)
    return L
# ---------------------------------------------------------------- the market hall (Robert Natus, 1930; burnt 2010, rebuilt the same year)
MO, MU, MV = (-3165.1, 5369.8), (.401, .916), (.916, -.401); G = 53.5
GR, TR, RF, WF = 0xb3bd98, 0x66715a, 0xa9b4b8, 0xe4e6df
poly = lambda R, m=0: Polygon([tuple(np.array(MO) + np.array(MU) * a + np.array(MV) * b) for a, b in ((R[0] - m, R[2] - m), (R[1] + m, R[2] - m), (R[1] + m, R[3] + m), (R[0] - m, R[3] + m))])
def hall():
    L = LM('turuhoone', poly((-.8, 39.8, -1.2, 12.9)), None, foot=54); F = Fr(L, MO, MU, MV); b = L.body
    def block(R, y0, y1, skip=(), col=GR):
        for k in ('a0', 'a1', 'b0', 'b1'):
            if k in skip: continue
            f = F.side(k, R); b.poly([f[0](0, y0), f[0](f[3], y0), f[0](f[3], y1), f[0](0, y1)], f[1], col, 'plaster')
    def dress(R, k, y0, y1, band, n, r0=0, r1=None, board=True, panes=True):  # posts between the bays, boarding drawn as thin lines, a row of windows under the eaves
        f = F.side(k, R); r1 = f[3] if r1 is None else r1; w = (r1 - r0) / n
        for i in range(n + 1): x = min(max(r0 + i * w, r0 + .07), r1 - .07); F.rect(f, x - .07, x + .07, y0, y1, .05, TR)
        F.rect(f, r0, r1, band - .1, band, .06, TR); F.rect(f, r0, r1, y1 - .14, y1, .06, TR); F.rect(f, r0, r1, y0, y0 + .3, .04, 0x8d8f86)
        if board:
            for h in np.arange(y0 + .5, band - .12, .3): F.rect(f, r0, r1, h, h + .025, .012, 0x9ba585)
        if panes:
            for i in range(n): F.pane(f, r0 + i * w + .12, r0 + (i + 1) * w - .12, band + .04, y1 - .18, WF, 4, 2 if y1 - band < 1 else 3)
    Wn, We, C = (0, 13.4, 0, 11.6), (25.6, 39, 0, 11.6), (13.4, 25.6, -.7, 12.3); EV, CL0, CL1 = 56.45, 57.75, 59.35
    for R, end in ((Wn, 'a0'), (We, 'a1')):
        block(R, G - .4, EV); o = .75; a0, a1 = (R[0] - o, R[1]) if end == 'a0' else (R[0], R[1] + o); cl = (R[0] + 3.3, R[1], 2.9, 8.9) if end == 'a0' else (R[0], R[1] - 3.3, 2.9, 8.9)
        F.hip((a0, a1, -o, 11.6 + o), EV, cl, CL0, RF); block(cl, CL0 - .3, CL1); n = 6
        for k in ('b0', 'b1', end):
            if k == end: dress(R, k, G, EV - .1, 55.65, 5); dress(cl, k, CL0, CL1, CL0 + .3, 3, board=False)
            else: dress(R, k, G, EV - .1, 55.65, 8); dress(cl, k, CL0, CL1, CL0 + .3, 6, board=False)
        t0, t1 = (cl[0] - .6, cl[1]) if end == 'a0' else (cl[0], cl[1] + .6); F.hip((t0, t1, 2.3, 9.5), CL1 + .05, (cl[0] + 2.4, cl[1], 5.85, 5.95) if end == 'a0' else (cl[0], cl[1] - 2.4, 5.85, 5.95), 60.5, RF)
        p = F.P(cl[0] + 2.4 if end == 'a0' else cl[1] - 2.4, 5.9, 0); L.turn(p, [(.05, 60.45), (.03, 61.3), (0, 61.5)], 5, 0x5c6468, 'flat')
    block(C, G - .4, 59.55); up = (15.9, 23.1, 2.6, 9)
    for k, n in (('b0', 8), ('b1', 8), ('a0', 6), ('a1', 6)): dress(C, k, G if k[0] == 'b' else 57.8, 59.5, 58.45, n, panes=True)
    F.hip((12.7, 26.3, -1.4, 13), 59.6, up, 61.15, RF); block(up, 60.9, 62.6)
    for k, n in (('b0', 4), ('b1', 4), ('a0', 4), ('a1', 4)): dress(up, k, 61.15, 62.55, 61.5, n, board=False)
    F.hip((15.2, 23.8, 1.9, 9.7), 62.65, (18.9, 20.1, 5.2, 6.4), 64.1, RF); cu = (18.95, 20.05, 5.25, 6.35); block(cu, 63.9, 64.75, col=TR); F.hip((18.55, 20.45, 4.85, 6.75), 64.75, (19.48, 19.52, 5.78, 5.82), 65.35, RF); L.turn(F.P(19.5, 5.8, 0), [(.04, 65.3), (.02, 66), (0, 66.1)], 5, 0x5c6468, 'flat')
    # the way in from the street: a porch roof, glazed doors, the name; the back door to the market is the same without the name
    for k, name in (('b0', 1), ('b1', 0)):
        f = F.side(k, C); m = f[3] / 2; F.rect(f, m - 2.6, m + 2.6, G, 56.5, .07, 0x5f6a53)
        for i in range(4): x = m - 2.3 + i * 1.18; F.rect(f, x, x + 1.06, G + .05, 55.75, .1, 0x6f7a60 if i % 3 else 0x4b5543); F.pane(f, x + .18, x + .88, G + 1.1, 55.55, TR, 2, 3, d=.11); F.pane(f, x, x + 1.06, 55.85, 56.4, WF, 3, 1, d=.1)
        A = [f[0](m - 3.4, 56.95, 0), f[0](m + 3.4, 56.95, 0), f[0](m + 3.4, 56.6, 1.5), f[0](m - 3.4, 56.6, 1.5)]; b.poly(A, UP, RF, 'metal'); b.poly([p - UP * .14 for p in A], -UP, 0x8d9384, 'plaster'); b.poly([A[3], A[2], A[2] - UP * .14, A[3] - UP * .14], f[1], TR, 'plaster')
        if name:
            L.ray(); a = math.degrees(math.atan2(f[1][0], f[1][2])); A_ = math.radians(a); p = f[0](m, 0, 0); L.text(a, p[0] * math.cos(A_) - p[2] * math.sin(A_), 57.3, .62, 'NÕMME TURG', 0xf1f1ec, d=.22); L.text(a, p[0] * math.cos(A_) - p[2] * math.sin(A_), 57.25, .62, 'NÕMME TURG', 0x4a5243, d=.12)
    for R, end in ((Wn, 'a0'), (We, 'a1')): f = F.side(end, R); m = f[3] / 2; F.rect(f, m - .6, m + .6, G, 55.6, .1, 0x5f6a53); F.pane(f, m - .4, m + .4, G + 1.1, 55.4, TR, 2, 3, d=.12)
    # the planting along the street front, and the slatted gate at the south corner
    for a0, a1 in ((27, 38.6),): F.box(a0, a1, -4.3, -1.9, G - .1, G + .42, 0xc98a35, 'grass', L.det); F.box(a0 + .4, a1 - .4, -2.8, -1.2, G - .1, G + .95, 0x47652f, 'grass', L.det)
    for i in range(14): F.box(39.1 + i * .17, 39.21 + i * .17, -.5, -.46, G + .1, G + 1.7, 0x7d8a63, 'plaster', L.det)
    return L
# ---------------------------------------------------------------- the market: kiosks, the roofs over the stalls, the fountain (the stalls themselves: src/nomme-turg.js, they break)
YE, RD, KR = 0xd9a441, 0xb8504a, 0x9fb1bf
KIOSK = [('K2', (2, 23.4, 24.1, 32), YE), ('K3', (27, 33.6, 26, 35.9), RD), ('K4', (18.4, 23.1, 36.4, 55.2), RD), ('K5', (25.3, 32, 46.8, 56), RD), ('K6', (24.7, 31.6, 56.7, 66.8), RD), ('K7', (0, 10, 58, 64.6), YE), ('K8', (11.4, 21.5, 58.2, 66), YE), ('K9', (-.6, 9.4, 68, 75.8), YE), ('K10', (10.8, 20.4, 68, 76.4), YE), ('K11', (23.8, 31, 67.8, 77.8), RD), ('K12', (36, 45, 27.4, 65), RD), ('K1', (-15, -10.4, -.2, 14), YE)]
STALLS = [(-14.6, -8, 16.6, 44.6), (-6, .9, 17, 45), (-16.6, -10, 47, 75.4), (-8.2, -1.9, 48, 76)]; SIGN = {'K2': 'VORST JA JUUST', 'K4': 'KOHVIK', 'K7': 'KALA', 'K8': 'SAI JA KOOK', 'K9': 'MESI', 'K10': 'MAIUSED', 'K5': 'LILLED', 'K6': 'KÄSITÖÖ', 'K3': 'PÄHKLID', 'K12': 'AIAKAUP', 'K11': 'LIHA'}  # what they sell, no firm's name
def market():
    L = LM('nommeturg', MultiPolygon([poly(R, .3) for _, R, _ in KIOSK] + [poly(R, .3) for R in STALLS]), None, foot=54); F = Fr(L, MO, MU, MV); b = L.body
    for name, R, col in KIOSK:
        W = (R[0] + .6, R[1] - .6, R[2] + .6, R[3] - .6); E = 56.25; TRM = 0xb5542f if col == YE else 0x7d2c2c
        for k in ('a0', 'a1', 'b0', 'b1'):
            f = F.side(k, W); b.poly([f[0](0, G - .4), f[0](f[3], G - .4), f[0](f[3], E), f[0](0, E)], f[1], col, 'plaster'); F.rect(f, 0, f[3], G, G + .22, .03, 0x9a9da0)
            for h in np.arange(G + .4, E - .1, .24): F.rect(f, 0, f[3], h, h + .02, .01, tuple_dark(col))
            for x in (.05, f[3] - .05): F.rect(f, x - .05, x + .05, G + .2, E, .035, col)
            n = max(1, int((f[3] - .8) // 2.3)); w = f[3] / n
            for i in range(n):
                m = (i + .5) * w
                if i == n // 2 and k in ('a0', 'b1'): F.rect(f, m - .58, m + .58, G + .02, G + 2.25, .04, TRM); F.rect(f, m - .47, m + .47, G + .05, G + 2.15, .055, 0x3a3136); F.pane(f, m - .32, m + .32, G + 1.1, G + 2.0, 0x4a4045, 2, 3, d=.06)
                else: F.rect(f, m - .86, m + .86, G + .72, G + 2.18, .04, TRM); F.pane(f, m - .76, m + .76, G + .82, G + 2.08, 0xdfe6ec, 3, 2 if i % 2 else 1, d=.05)
        a0, a1, b0, b1 = R; s = min(a1 - a0, b1 - b0) / 2 - .03; F.hip(R, E + .1, (a0 + s, a1 - s, b0 + s, b1 - s), E + .1 + (1.75 if name == 'K12' else 1.3), KR, trim=0x8fa0ac)
        if name in SIGN:
            k = 'b1' if name in ('K2',) else 'a0' if a0 > 10 else 'a1'; f = F.side(k, W); L.ray(); a = math.degrees(math.atan2(f[1][0], f[1][2])); A = math.radians(a); p = f[0](f[3] / 2, 0, 0); L.text(a, p[0] * math.cos(A) - p[2] * math.sin(A), G + 2.28, .3, SIGN[name], 0xf4efe2, d=.06)
    for R in STALLS:  # brown sheet roofs in four lengths, a clear strip between them, on posts (knocked down with their stall)
        a0, a1, b0, b1 = R; m = (a0 + a1) / 2; n = 4; w = (b1 - b0) / n; y0, y1 = 56.05, 56.75
        for i in range(n):
            for c0, c1, col in ((b0 + i * w, b0 + (i + 1) * w - .55, 0x6e5852), (b0 + (i + 1) * w - .55, b0 + (i + 1) * w, 0xdfe4e4)):
                for p, q in ((a0, m), (a1, m)):
                    A = [(p, c0, y0), (p, c1, y0), (q, c1, y1), (q, c0, y1)]; nn = F.U * (-.2 if p < q else .2) + UP; nn /= np.linalg.norm(nn); F.Q(A, nn, col, 'metal'); F.Q([(x, y, z - .06) for x, y, z in A], -nn, 0xcbbfae, 'plaster')
        for p, s in ((a0, -1), (a1, 1)): F.Q([(p, b0, y0 - .22), (p, b1, y0 - .22), (p, b1, y0 + .02), (p, b0, y0 + .02)], F.U * s, 0x8f97a6, 'plaster', L.det)
        for q, s in ((b0, -1), (b1, 1)): L.det.tri(F.P(a0, q, y0), F.P(a1, q, y0), F.P(m, q, y1), F.V * s, 0xe6d9a8, 'plaster')
        for i in range(n + 1): q = min(max(b0 + i * w, b0 + .12), b1 - .12); F.box(m - .09, m + .09, q - .09, q + .09, G - .3, y1 - .06, 0xb58a5a, 'plaster'); [L.bar(F.P(m, q, y0 - .75), F.P(m + g * (a1 - a0) * .4, q, y0 + .02), .09, 0xb58a5a) for g in (-1, 1)]
        for p, s in ((a0, -1), (a1, 1)):  # striped blinds along the eaves
            for i in range(int((b1 - b0) / .5)): c = 0xf3efe2 if i % 2 else 0xe2b93d; q = b0 + i * .5; F.Q([(p + s * .02, q, y0 - .05), (p + s * .02, q + .5, y0 - .05), (p + s * .75, q + .5, y0 - .42), (p + s * .75, q, y0 - .42)], F.U * s * .4 + UP * .9, c, 'flat', L.det); F.Q([(p + s * .75, q, y0 - .42), (p + s * .75, q + .5, y0 - .42), (p + s * .75, q + .5, y0 - .62), (p + s * .75, q, y0 - .62)], F.U * s, c, 'flat', L.det)
    # the fountain: a granite trough 10 m long; its water and jets are drawn by the game
    T = (13.2, 15.9, 36.6, 46.6); t = .42
    for R in ((T[0], T[1], T[2], T[2] + t), (T[0], T[1], T[3] - t, T[3]), (T[0], T[0] + t, T[2] + t, T[3] - t), (T[1] - t, T[1], T[2] + t, T[3] - t)): F.box(*R, G - .2, G + .5, 0xaeb0b0, 'slab')
    F.Q([(T[0] + t, T[2] + t, G + .1), (T[1] - t, T[2] + t, G + .1), (T[1] - t, T[3] - t, G + .1), (T[0] + t, T[3] - t, G + .1)], UP, 0x6e7f80, 'flat')
    for R in ((8.4, 11.6, 36.4, 43.4), (2.2, 4.8, 35.4, 41.4)):  # beds in a palisade of short logs
        F.box(*R, G - .1, G + .2, 0xb98f4e, 'plaster', L.det, top=(0x3f5a2b, 'grass'))
        for i in range(9): r = .2 + .1 * ((i * 7) % 3) / 2; p = F.P(R[0] + .5 + (i * 1.37) % (R[1] - R[0] - 1), R[2] + .6 + (i * 2.31) % (R[3] - R[2] - 1.2), 0); L.turn(p, [(0, G + .3), (r, G + .5), (r * .7, G + .5 + r), (0, G + .55 + r * 1.3)], 6, (0x4c6b30, 0xc8414b, 0x5c7d3a, 0xe0b23c)[i % 4], 'flat')
    p = F.P(15.2, 50.4, 0); L.turn(p, [(.05, G), (.05, G + 2.3), (2.4, G + 2.25), (0, G + 3)], 8, 0xeadfae, 'flat')  # the café's parasol
    return L
def tuple_dark(c): return sum(int(((c >> s) & 255) * .86) << s for s in (16, 8, 0))
