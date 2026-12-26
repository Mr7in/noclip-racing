# The rescue mode's two homes (Martin, 26 Dec 2026: "build both houses out nicer, above all Lilleküla"): Lilleküla fire station, Paldiski mnt 47,
# and Tallinna Kiirabi's main base, Retke tee 1. Notes: .claude/rules/rescue.md
# Every wall's place: the 2023 orthophoto turned along the site's axis and the 1 m lidar roof. Looks: press photographs of the renovated station (2024) and Martin's own.
from build import *
from town3 import Frame
UP = np.array([0, 1., 0])
def room(o, F, s0, s1, t0, t1, g, top, wall, ceil, open_='', skirt=None):  # seen from inside: walls, ceiling, a floor that lies on the map's own ground g( s, t )
    Y = lambda s, t: g(s, t) + .03
    n = max(1, round((s1 - s0) / 4)); m = max(1, round((t1 - t0) / 4)); S = np.linspace(s0, s1, n + 1); T = np.linspace(t0, t1, m + 1)
    for i in range(n):
        for j in range(m): o.poly([F(a, b, Y(a, b)) for a, b in ((S[i], T[j]), (S[i + 1], T[j]), (S[i + 1], T[j + 1]), (S[i], T[j + 1]))], UP, 0x77797a, 'plaster')
    b = min(g(s0, t0), g(s1, t1)) - .2
    for k, p, q, nn in (('n', (s0, t0), (s1, t0), F.n), ('s', (s0, t1), (s1, t1), -F.n), ('w', (s0, t0), (s0, t1), F.u), ('e', (s1, t0), (s1, t1), -F.u)):
        if k in open_: continue
        h = b + 1.5
        if skirt: o.poly([F(*p, b), F(*q, b), F(*q, h), F(*p, h)], nn, skirt, 'plaster')
        else: h = b
        o.poly([F(*p, h), F(*q, h), F(*q, top), F(*p, top)], nn, wall, 'plaster')
    o.poly([F(s0, t0, top), F(s1, t0, top), F(s1, t1, top), F(s0, t1, top)], -UP, ceil, 'flat')
class Face:  # a wall's own sheet: r to the right as seen from outside, h over the foot, d out of the wall
    def __init__(f, L, F, a, b, y): f.L = L; f.a = F(*a, y); f.b = F(*b, y); f.t = (f.b - f.a) / np.linalg.norm(f.b - f.a); f.n = np.array([-f.t[2], 0, f.t[0]]); f.w = np.linalg.norm(f.b - f.a)
    def __call__(f, r, h, d=0): return f.a + f.t * r + UP * h + f.n * d
    def rect(f, r0, r1, h0, h1, d, c, k='flat', o=None): (o or f.L.det).poly([f(r0, h0, d), f(r1, h0, d), f(r1, h1, d), f(r0, h1, d)], f.n, c, k)
    def slab(f, r0, r1, h0, h1, d0, d1, c, k='flat', o=None):  # a box between depths d0 (in) and d1 (out)
        o = o or f.L.det; P = f
        o.poly([P(r0, h0, d1), P(r1, h0, d1), P(r1, h1, d1), P(r0, h1, d1)], f.n, c, k)
        for r, n in ((r0, -f.t), (r1, f.t)): o.poly([P(r, h0, d0), P(r, h0, d1), P(r, h1, d1), P(r, h1, d0)], n, c, k)
        for h, n in ((h0, -UP), (h1, UP)): o.poly([P(r0, h, d0), P(r1, h, d0), P(r1, h, d1), P(r0, h, d1)], n, c, k)
    def text(f, r, h, txt, size, c, d):
        from town2 import label; label(f.L.det, lambda x, z: f(r + x, h + z, d), f.n, txt, size, c)
    def window(f, r0, r1, h0, h1, n=3, dep=.16, fr=0x1f2326, gl=0x27313a, rows=1, sill=0, hole=False):  # hole: let into an opening of the wall with its reveal; else frame and panes lie on it
        q = f.L.det; b = .06; dep = dep if hole else -.02
        if hole:
          for a, c, m in (((r0, h0), (r0, h1), f.t), ((r1, h0), (r1, h1), -f.t), ((r0, h1), (r1, h1), -UP), ((r0, h0), (r1, h0), UP)): q.poly([f(*a, .012), f(*c, .012), f(*c, -dep), f(*a, -dep)], m, 0xdedfdc, 'flat')
        f.rect(r0, r1, h0, h1, -dep, gl, 'glass', f.L.body if hole else q)
        for i in range(n + 1): x = r0 + (r1 - r0 - b) * i / n; f.rect(x, x + b, h0, h1, -dep + .03, fr)
        for i in range(rows + 1): y = h0 + (h1 - h0 - b) * i / rows; f.rect(r0, r1, y, y + b, -dep + .03, fr)
        if sill: f.slab(r0 - .06, r1 + .06, h0 - .06, h0, 0, .07, sill, 'metal')
    def gate(f, r0, r1, h, dep, cols=3, rows=5, gl=0x1c2328, fr=0x3b4145):  # an overhead door of glass panels, shut (solid: it stands in the body)
        f.rect(r0, r1, 0, h, -dep, gl, 'glass', f.L.body); b = .05
        for i in range(cols + 1): x = r0 + (r1 - r0 - b) * i / cols; f.slab(x, x + b, 0, h, -dep, -dep + .04, fr, 'flat')
        for i in range(rows + 1): y = (h - b) * i / rows; f.slab(r0, r1, y, y + b, -dep, -dep + .04, fr, 'flat')
    def raised(f, r0, r1, h, dep, cols=3, gl=0x1c2328, fr=0x3b4145):  # the same door run up under the ceiling: its last panel looks out over the opening
        f.slab(r0, r1, h - .16, h, -dep - .05, -dep, fr); 
        for i in range(4): f.L.det.poly([f(r0, h + .12, -dep - .25 - i * .8), f(r1, h + .12, -dep - .25 - i * .8), f(r1, h + .12, -dep - .98 - i * .8), f(r0, h + .12, -dep - .98 - i * .8)], -UP, gl, 'glass')
def cut(r0, r1, h): return [(r0, -.6), (r1, -.6), (r1, h), (r0, h)]
def grid(S, T, V):  # the map's ground, probed in the game ( scripts/walls/probe.py )
    from scipy.interpolate import RegularGridInterpolator as R
    f = R((np.array(T, float), np.array(S, float)), np.array(V, float), bounds_error=False, fill_value=None); return lambda s, t: float(f((t, s)))
# ---------------- Lilleküla päästekomando ----------------
LK = Frame(.841, -.541, -1448.23, 554.57)
LG = grid([10, 16, 22, 28, 34, 40, 46], [-3, 0, 3, 6, 10, 14], [[5.63, 5.66, 5.67, 5.68, 5.69, 5.72, 5.74], [5.66, 5.68, 5.68, 5.69, 5.71, 5.73, 5.75], [5.56, 5.70, 5.71, 5.59, 5.61, 5.62, 5.64], [5.58, 5.58, 5.59, 5.61, 5.62, 5.63, 5.64], [5.60, 5.61, 5.70, 5.63, 5.64, 5.63, 5.64], [5.62, 5.63, 5.72, 5.72, 5.72, 5.72, 5.64]])
WHT, PLN, DARK, GUT, CON, CONS, BRICK = 0xf4f3ee, 0xe9e8e2, 0x202427, 0x8f979b, 0x9b9a94, 0x8c8b86, 0x9c4a34
def lillekula():
    F = LK; Y = 5.66; P = [(1.6, 1.6), (47.9, 1.6), (47.9, 10), (59.2, 10), (59.2, 19.6), (28, 19.6), (28, 40.4), (15.6, 40.4), (15.6, 28.2), (1.6, 28.2)]
    L = LM('lillekula', Polygon([(F(s, t)[0], F(s, t)[2]) for s, t in P]), None); o, q = L.body, L.det
    xz = lambda s, t: (F(s, t)[0], F(s, t)[2])
    # --- the old house of 1932 (Herbert Johanson): front to the street, four doors under one thin canopy
    H = 8.15; E = 47.8; DOORS = [(7.25, 10.65), (11.95, 15.35), (16.7, 20.1), (22.6, 26.0)]; OPEN = (1, 2); DH = 3.5; UW = [(7.45, 10.1), (12.4, 15.05), (17.3, 19.95), (23.2, 25.85)]
    front = Face(L, F, (E, 2.5), (20.2, 2.5), Y)
    L.wall(xz(E, 2.5), xz(20.2, 2.5), .5, [(0, -.6), (27.6, -.6), (27.6, H), (0, H)], [cut(a, b, DH) for a, b in DOORS] + [[(a, 5.4), (b, 5.4), (b, 7.05), (a, 7.05)] for a, b in UW], WHT, 'plaster', Y)
    for i, (a, b) in enumerate(DOORS):
        if i in OPEN: front.raised(a, b, DH, .38)
        else: front.gate(a, b, DH, .38)
        front.slab(a - .07, a, 0, DH, 0, .03, PLN); front.slab(b, b + .07, 0, DH, 0, .03, PLN)
    room(o, F, 20.7, 41.2, 3.0, 13.6, LG, Y + 4.35, 0xdcdedb, 0xb9bcba, 'n', 0x9aa3a8)
    for a, b in DOORS:  # the garage: strip lights, hose reels' cabinets at the back, yellow lines between the bays
        m = E - (a + b) / 2
        for g in (-1, 1): F.box(q, m + g * 1.95 - .05, m + g * 1.95 + .05, 3.6, 12.8, LG(m, 8) + .035, LG(m, 8) + .05, 0xe2b81e, skip='b')
        F.box(q, m - .09, m + .09, 4.4, 12.4, Y + 4.22, Y + 4.3, 0xffffff); F.box(o, m - 1.5, m + 1.5, 13.0, 13.6, Y, Y + 2.1, 0xb5262a, 'metal')
        for k in range(1, 4): F.box(q, m - 1.5 + k * .75 - .012, m - 1.5 + k * .75 + .012, 12.98, 13.0, Y + .1, Y + 2.0, 0x6d1518)
    # a concrete apron from the forecourt to the doors: the map has a strip of grass along both fronts
    for a, b, t0, t1 in ((20.2, 47.8, .5, 3.02), (2.0, 15.6, 1.2, 7.4)):
        n = round((b - a) / 3)
        for i in range(n): u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; q.poly([F(*z, LG(*z) + .022) for z in ((u, t0), (v, t0), (v, t1), (u, t1))], UP, 0x6c6d6b, 'plaster')
    # shell behind the front
    for (s0, t0), (s1, t1), n in (((20.2, 2.5), (20.2, 15.3), -F.u), ((E, 2.5), (E, 15.3), F.u), ((20.2, 15.3), (E, 15.3), F.n)): o.poly([F(s0, t0, Y - .5), F(s1, t1, Y - .5), F(s1, t1, Y + H), F(s0, t0, Y + H)], n, WHT, 'plaster')
    R = lambda s, t, h: F(s, t, Y + h); rs0, rs1 = 20.2 - .35, E + .35; e = H + .02; rg = H + .75
    ends = [R(rs0, 2.1, e), R(rs1, 2.1, e), R(rs1, 15.7, e), R(rs0, 15.7, e)]; ra, rb = R(rs0 + 5, 8.9, rg), R(rs1 - 5, 8.9, rg)  # a low hipped sheet roof
    for poly, n in (([ends[0], ends[1], rb, ra], -F.n * .1 + UP), ([ends[3], ends[2], rb, ra], F.n * .1 + UP), ([ends[0], ends[3], ra], -F.u * .1 + UP), ([ends[1], ends[2], rb], F.u * .1 + UP)): o.poly(poly, n / np.linalg.norm(n), 0xd3d5d4, 'metal')
    o.poly([R(rs0, 2.1, H - .1), R(rs1, 2.1, H - .1), R(rs1, 15.7, H - .1), R(rs0, 15.7, H - .1)], -UP, WHT, 'flat')
    F.box(q, rs0, rs1, 1.98, 2.1, Y + H - .12, Y + H + .04, GUT, 'metal'); F.box(q, rs0, rs1, 15.7, 15.82, Y + H - .12, Y + H + .04, GUT, 'metal')
    F.box(o, rs0, rs0 + .02, 2.1, 15.7, Y + H - .1, Y + H + .03, GUT, 'metal'); F.box(o, rs1 - .02, rs1, 2.1, 15.7, Y + H - .1, Y + H + .03, GUT, 'metal')
    front.slab(0, 27.6, H - .42, H - .1, 0, .12, WHT)
    for r in (.35, 27.25): front.slab(r - .06, r + .06, .1, H - .1, 0, .13, GUT, 'metal')
    # the canopy, the fin it dies into, the lamps
    front.slab(5.75, 27.3, 3.93, 4.14, 0, 1.0, WHT, 'plaster', o); front.slab(5.7, 27.35, 4.14, 4.2, 0, 1.06, GUT, 'metal')
    front.slab(5.6, 5.86, 3.15, 6.0, 0, .62, WHT, 'plaster', o); front.slab(5.6, 5.86, 3.7, 4.6, .62, 1.0, WHT, 'plaster')
    for r in (1.1, 4.75, 11.3, 16.05, 21.5, 26.8): front.slab(r - .06, r + .06, (4.6 if r > 6 else 4.35), (4.85 if r > 6 else 4.6), 0, .13, DARK)
    for a, b in UW: front.window(a, b, 5.4, 7.05, 3, .2, sill=GUT, hole=True)
    # the stair's tall arched window with the brick between
    r0, r1 = 2.45, 3.7; A = [(r0, 5.45), (r1, 5.45), (r1, 6.8)] + [((r0 + r1) / 2 + .625 * math.cos(math.pi * i / 12), 6.8 + .625 * math.sin(math.pi * i / 12)) for i in range(1, 12)] + [(r0, 6.8)]
    c = (r0 + r1) / 2; q.poly([front(c + (x - c) * 1.1, 5.4 + (h - 5.4) * 1.045, .012) for x, h in A], front.n, DARK, 'flat'); q.poly([front(x, h, .024) for x, h in A], front.n, 0x3b5068, 'glass')
    front.rect(c - .03, c + .03, 5.45, 7.4, .036, DARK); front.rect(r0, r1, 6.75, 6.81, .036, DARK)
    front.rect(r0, r1, 3.45, 5.4, .02, BRICK, 'plaster')
    for i in range(12):  # herringbone: slanted pale joints
        for j in range(4):
            x, h, g = r0 + .02 + j * .31, 3.5 + i * .157, 1 if j % 2 else -1; w = .29; q.poly([front(x, h + (0 if g > 0 else w * .5), .03), front(x + w, h + (w * .5 if g > 0 else 0), .03), front(x + w, h + .022 + (w * .5 if g > 0 else 0), .03), front(x, h + .022 + (0 if g > 0 else w * .5), .03)], front.n, 0xc98a72, 'flat')
    front.window(r0, r1, 1.6, 3.4, 2, .1, rows=2); front.slab(1.55, 4.5, 1.2, 1.36, 0, .3, WHT, 'plaster'); front.window(2.5, 3.7, .12, .42, 2, .1); front.slab(2.0, 4.2, -.1, .1, 0, .22, 0xd6d5cf)
    front.rect(.72, 1.12, 3.55, 3.87, .03, 0xe9eef2); front.text(.92, 3.63, '47', .16, 0x23457a, .04)
    # the niche between doors three and four, its bowl of flowers
    r0, r1 = 21.1, 21.75; N = [(r0, 1.35), (r1, 1.35), (r1, 2.35)] + [(21.425 + .325 * math.cos(math.pi * i / 8), 2.35 + .325 * math.sin(math.pi * i / 8)) for i in range(1, 8)] + [(r0, 2.35)]
    q.poly([front(x, h, .02) for x, h in N], front.n, 0xcfcfc8, 'plaster'); q.poly([front(21.425 + (x - 21.425) * .72, 1.35 + (h - 1.35) * .9, .03) for x, h in N], front.n, 0xb9b9b2, 'plaster')
    b = front(21.425, .95, .3); L.turn(b, [(.05, 0), (.28, .12), (.42, .42), (.4, .46)], 10, WHT); L.turn(b + UP * .44, [(.38, 0), (.3, .12), (0, .2)], 9, [0x3f6b34, 0x4f7c3d]); 
    for i in range(7): p = b + np.array([math.sin(i * 2.4) * .24, .6 + .04 * (i % 3), math.cos(i * 2.4) * .24]); L.turn(p, [(0, 0), (.06, .04), (0, .09)], 5, (0xd8475a, 0xe8d9e2, 0xc33a7a)[i % 3])
    # ends and yard side
    west = Face(L, F, (20.2, 2.5), (20.2, 15.3), Y); east = Face(L, F, (E, 15.3), (E, 2.5), Y); back = Face(L, F, (20.2, 15.3), (E, 15.3), Y)
    west.window(2.0, 3.1, 5.4, 6.9, 2, sill=GUT); west.window(2.0, 3.1, 1.4, 3.0, 2, sill=GUT); west.window(4.8, 5.9, 5.4, 6.9, 2, sill=GUT)
    east.window(10.2, 11.3, 5.4, 6.9, 2, sill=GUT); east.window(10.2, 11.3, 1.4, 3.2, 2, sill=GUT); east.window(6.3, 7.6, 5.7, 6.9, 2, sill=GUT)
    for r in (2.2, 6.0, 9.8, 13.4, 16.6): back.window(r, r + 2.2, 5.4, 6.95, 3, sill=GUT)
    for r in (8.8, 13.4, 17.2): back.gate(r, r + 3.3, 3.4, -.03)
    # --- the tower: 22 m, the balconies all round near the top, corner balconies under them, the small round one facing the street
    s0, s1, t0, t1 = 40.85, 45.15, 11.5, 15.8; TW = 22.0; F.box(o, s0, s1, t0, t1, Y - .3, Y + 20.6, WHT, 'plaster')
    RAIL = 0x25292c
    def ring(a0, a1, b0, b1, y, h=1.0, gaps=()):  # a railing round a slab's edge
        P = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]
        for i in range(4):
            if i in gaps: continue
            p, r = P[i], P[(i + 1) % 4]; n = max(2, round(math.hypot(r[0] - p[0], r[1] - p[1]) / .16)); L.bar(F(*p, y + h), F(*r, y + h), .06, RAIL); L.bar(F(*p, y + .12), F(*r, y + .12), .035, RAIL)
            for k in range(n + 1): u, v = p[0] + (r[0] - p[0]) * k / n, p[1] + (r[1] - p[1]) * k / n; L.bar(F(u, v, y), F(u, v, y + h), .05 if k % 7 == 0 else .022, RAIL)
    B = Y + 17.35; d = .95; F.box(o, s0 - d, s1 + d, t0 - d, t1 + d, B, B + .28, WHT, 'plaster'); F.box(q, s0 - d * .5, s1 + d * .5, t0 - d * .5, t1 + d * .5, B - .28, B, WHT, 'plaster'); ring(s0 - d + .08, s1 + d - .08, t0 - d + .08, t1 + d - .08, B + .28)
    top = Y + 20.6; F.box(o, s0 - .28, s1 + .28, t0 - .28, t1 + .28, top, top + .3, WHT, 'plaster'); F.box(q, s0 - .5, s1 + .5, t0 - .5, t1 + .5, top + .3, top + .55, WHT, 'plaster', top=(GUT, 'metal'))
    F.box(o, s0 + .2, s1 - .2, t0 + .2, t1 - .2, top + .5, top + .95, 0xc3c8ca, 'metal'); m = F((s0 + s1) / 2, (t0 + t1) / 2, top + .9); L.turn(m, [(.06, 0), (.035, 3.4), (0, 3.45)], 6, 0xd9dcdb, 'metal')
    sides = [Face(L, F, (s1, t0), (s0, t0), Y), Face(L, F, (s0, t0), (s0, t1), Y), Face(L, F, (s0, t1), (s1, t1), Y), Face(L, F, (s1, t1), (s1, t0), Y)]
    for i, f in enumerate(sides):
        for k in range(3): x = 1.05 + k * .77; f.window(x, x + .62, 18.55, 19.75, 1, .12); f.window(x, x + .62, 14.9, 16.1, 1, .12)
        if i in (0, 1): f.window(1.75, 2.55, 11.55, 13.55, 2, .12); f.window(1.95, 2.35, 9.1, 9.9, 1, .1)
    for g in (0, 1):  # the corner balconies on the street side
        c = (s0 if g == 0 else s1); a0, a1 = (c - .85, c + .9) if g == 0 else (c - .9, c + .85); F.box(o, a0, a1, t0 - .85, t0 + .9, Y + 13.95, Y + 14.15, WHT, 'plaster'); ring(a0 + .06, a1 - .06, t0 - .79, t0 + .84, Y + 14.15, .95)
    f = sides[0]; c = f(2.15, 11.3, 0); K = [(-.85, 0)] + [(.85 * math.sin(a), .85 * math.cos(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 9)] + [(.85, 0)]
    pt = lambda x, y, h: c + f.t * x + f.n * (y * 1.05) + UP * h; pts = K[1:-1]
    o.poly([pt(x, y, .16) for x, y in pts], UP, WHT, 'plaster'); q.poly([pt(x, y, 0) for x, y in pts], -UP, WHT, 'plaster')
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        n = pt((xa + xb) / 2, (ya + yb) / 2, 0) - c; n /= np.linalg.norm(n); q.poly([pt(xa, ya, 0), pt(xb, yb, 0), pt(xb, yb, .16), pt(xa, ya, .16)], n, WHT, 'plaster'); L.bar(pt(xa * .95, ya * .95, 1.1), pt(xb * .95, yb * .95, 1.1), .05, RAIL)
        for k in range(3): x, y = xa + (xb - xa) * k / 3, ya + (yb - ya) * k / 3; L.bar(pt(x * .95, y * .95, .16), pt(x * .95, y * .95, 1.1), .022, RAIL)
    # --- the low wing with the sheet roof and the steps
    WS1, W0, W1, wh = 58.7, 10.4, 18.9, 3.35; wing = Face(L, F, (WS1, W0), (E, W0), Y)
    for (a, b), (c, d2), n in (((WS1, W0), (E, W0), -F.n), ((WS1, W0), (WS1, W1), F.u), ((E - 4, W1), (WS1, W1), F.n), ((E - 4, 15.3), (E - 4, W1), -F.u)): o.poly([F(a, b, Y - .5), F(c, d2, Y - .5), F(c, d2, Y + wh), F(a, b, Y + wh)], n, WHT, 'plaster')
    r0, r1, mid = E - 4, WS1 + .3, 14.65; e0 = Y + wh
    for a, b, h0, b1, h1, n in ((r0, W0 - .4, e0, mid, e0 + 2.6, -F.n), (r0, W1 + .4, e0, mid, e0 + 2.6, F.n)):
        n = n * 2.6 + UP * 4.6; o.poly([F(a, b, h0), F(r1, b, h0), F(r1, b1, h1), F(a, b1, h1)], n / np.linalg.norm(n), 0xa9b2b6, 'metal')
    o.poly([F(WS1, W0, e0), F(WS1, W1, e0), F(WS1, mid, e0 + 2.42)], F.u, WHT, 'plaster'); o.poly([F(r0, 15.3, e0), F(r0, W1, e0), F(r0, 15.3, e0 + 2.1)], -F.u, WHT, 'plaster')
    F.box(q, r0, r1, W0 - .5, W0 - .4, e0 - .1, e0 + .04, GUT, 'metal')
    F.box(o, 51.4, 53.4, 11.2, 13.4, e0 + .4, e0 + 2.0, WHT, 'plaster', top=(0xa9b2b6, 'metal')); Face(L, F, (53.4, 11.2), (51.4, 11.2), Y).window(.45, 1.55, wh + .75, wh + 1.75, 2, .08)
    for s in (50.4, 55.6): F.box(o, s - .45, s + .45, 14.2, 15.2, e0 + 2.0, e0 + 3.6, WHT, 'plaster')
    wing.window(1.0, 4.0, 1.0, 2.5, 3, sill=GUT); wing.window(5.0, 6.4, 1.0, 2.5, 2, sill=GUT)
    F.box(o, E, E + 2.7, 8.5, W0, Y - .3, Y + .62, 0xd9d8d2, 'plaster', top=(0xa7a59d, 'slab'))
    for k in range(3): F.box(o, E + .2, E + 2.5, 8.5 - .3 * (k + 1), 8.5 - .3 * k, Y - .3, Y + .62 - .16 * (k + 1), 0xb4b2ab, 'concrete')
    F.box(q, E, E + 3.0, 8.2, W0, Y + 3.0, Y + 3.14, 0xa9b2b6, 'metal'); L.bar(F(E + 2.6, 8.6, Y + .6), F(E + 2.6, 8.6, Y + 3.0), .12, WHT)
    wing.slab(8.9, 10.1, .62, 2.85, 0, .05, DARK); wing.slab(9.1, 9.9, .8, 2.7, .05, .06, 0x2c3a44, 'glass')
    # --- the new house of 2024: grey boarded concrete, its upper floor stands out over the doors
    NH = 9.35; RC = 5.0; US = 4.0; bx = Face(L, F, (15.6, 2.0), (2.0, 2.0), Y); WN = (.9, 12.7, 5.2, 8.35)
    L.wall(xz(15.6, 2.0), xz(2.0, 2.0), .35, [(0, US), (13.6, US), (13.6, NH), (0, NH)], [[(WN[0], WN[2]), (WN[1], WN[2]), (WN[1], WN[3]), (WN[0], WN[3])]], CON, 'concrete', Y)
    for a, b, m, k in (((WN[0], WN[2]), (WN[0], WN[3]), bx.t, 0), ((WN[1], WN[2]), (WN[1], WN[3]), -bx.t, 0), ((WN[0], WN[3]), (WN[1], WN[3]), -UP, 0), ((WN[0], WN[2]), (WN[1], WN[2]), UP, 0)): o.poly([bx(*a, -.3), bx(*b, -.3), bx(*b, -1.5), bx(*a, -1.5)], m, 0x55565a, 'concrete')
    bx.rect(WN[0], WN[1], WN[2], WN[3], -1.5, 0x232c33, 'glass', o)
    for i in range(9): x = WN[0] + (WN[1] - WN[0] - .08) * i / 8; bx.slab(x, x + .08, WN[2], WN[3], -1.5, -1.42, 0x15181a)
    bx.rect(WN[0], WN[1], WN[2], WN[2] + 1.05, -.22, 0x7f979f, 'glass'); bx.slab(WN[0], WN[1], WN[2] + 1.02, WN[2] + 1.09, -.25, -.19, 0xb9c0c2, 'metal')
    o.poly([bx(0, US, 0), bx(13.6, US, 0), bx(13.6, US, -RC), bx(0, US, -RC)], -UP, 0x4a4b4d, 'concrete')
    side = [Face(L, F, (2.0, 2.0), (2.0, 27.6), Y), Face(L, F, (27.2, 27.6), (27.2, 21.0), Y)]
    o.poly([F(2.0, 2.0, Y + US), F(2.0, 27.6, Y + US), F(2.0, 27.6, Y + NH), F(2.0, 2.0, Y + NH)], -F.u, CONS, 'concrete'); o.poly([F(2.0, 2.0 + RC - .6, Y - .5), F(2.0, 27.6, Y - .5), F(2.0, 27.6, Y + US), F(2.0, 2.0 + RC - .6, Y + US)], -F.u, CONS, 'concrete')
    o.poly([F(15.6, 2.0, Y + US), F(15.6, 21.0, Y + US), F(15.6, 21.0, Y + NH), F(15.6, 2.0, Y + NH)], F.u, CONS, 'concrete'); o.poly([F(15.6, 2.0 + RC - .6, Y - .5), F(15.6, 21.0, Y - .5), F(15.6, 21.0, Y + US), F(15.6, 2.0 + RC - .6, Y + US)], F.u, CONS, 'concrete')
    for (a, b), (c, d2), n in (((15.6, 21.0), (27.2, 21.0), -F.n), ((27.2, 21.0), (27.2, 27.6), F.u), ((2.0, 27.6), (27.2, 27.6), F.n)): o.poly([F(a, b, Y - .5), F(c, d2, Y - .5), F(c, d2, Y + NH), F(a, b, Y + NH)], n, CONS, 'concrete')
    o.poly([F(2.0, 2.0, Y + NH), F(15.6, 2.0, Y + NH), F(15.6, 27.6, Y + NH), F(2.0, 27.6, Y + NH)], UP, 0x7d8180, 'flat'); o.poly([F(15.6, 21.0, Y + NH), F(27.2, 21.0, Y + NH), F(27.2, 27.6, Y + NH), F(15.6, 27.6, Y + NH)], UP, 0x7d8180, 'flat')
    for a, b, c, d2 in ((1.94, 15.66, 1.94, 2.12), (1.94, 2.12, 1.94, 27.66), (15.48, 15.66, 1.94, 21.0), (15.48, 27.26, 20.94, 21.12), (27.08, 27.26, 20.94, 27.66), (1.94, 27.26, 27.48, 27.66)): F.box(q, a, b, c, d2, Y + NH - .06, Y + NH + .14, 0x2b2f32, 'metal')
    low = Face(L, F, (15.6, 2.0 + RC), (2.0, 2.0 + RC), Y); ND = [(4.1, 7.9), (8.6, 12.4)]; NO = 1; NHH = 3.75
    L.wall(xz(15.6, 2.0 + RC), xz(2.0, 2.0 + RC), .4, [(0, -.6), (13.6, -.6), (13.6, US), (0, US)], [cut(a, b, NHH) for a, b in ND], 0x3a3937, 'plaster', Y)
    for i, (a, b) in enumerate(ND):
        if i == NO: low.raised(a, b, NHH, .3)
        else: low.gate(a, b, NHH, .3, 4, 5)
        for x in (a - .28, b + .28): low.slab(x - .07, x + .07, 2.5, 2.72, 0, .1, DARK); low.rect(x - .05, x + .05, 2.54, 2.66, .11, 0xff2a20)
    room(o, F, 2.4, 11.9, 2.4 + RC, 20.4, LG, Y + 4.6, 0xb9bbb9, 0x8f9394, 'n', 0x5f666a)
    for g in (4.1 + 1.9, 8.6 + 1.9): m = 15.6 - g; F.box(q, m - .09, m + .09, 9, 19, Y + 4.46, Y + 4.54, 0xffffff); F.box(o, m - 1.4, m + 1.4, 19.8, 20.4, Y, Y + 2.1, 0x3d4448, 'metal')
    for i in range(20): x = .25 + i * .18; low.slab(x, x + .09, .05, US - .05, 0, .06, 0x6b5a45)  # the slatted wall left of the doors
    bx.text(2.75, US + .06, 'PÄÄSTE', .72, 0xe01b1b, .22); bx.slab(1.0, 4.5, US + .02, US + .07, .02, .2, 0x8e1414)
    for r in (1.2, 3.7, 8.2, 12.9): p = low(r, -.1, 1.6); L.turn(p, [(.09, 0), (.09, .95), (0, 1.0)], 8, [0xe7c21c, 0xe7c21c], o=o)
    w = side[0]
    for a, b, h0, h1, n in ((13.6, 16.8, 5.2, 7.9, 2), (18.2, 24.2, 6.2, 7.9, 4), (13.9, 14.9, 2.2, 3.3, 1), (18.2, 24.2, 1.6, 3.0, 4)): w.window(a, b, h0, h1, n, .2)
    for a, b in ((13.4, 17.0), (18.0, 24.4)):
        for k in range(6): w.slab(a, b, 8.2, 8.26, .15 + k * .2, .23 + k * .2, 0x3a3e41, 'metal')
    yard = Face(L, F, (15.6, 21.0), (27.2, 21.0), Y); yard.window(1.5, 9.5, 5.6, 7.6, 5, .2); Face(L, F, (2.0, 27.6), (15.0, 27.6), Y).window(2, 9, 5.6, 7.6, 5, .2)
    # the glazed bridge between the houses, the gate under it
    F.box(o, 15.6, 20.2, 9.1, 12.2, Y + 4.1, Y + 7.9, 0x5c6266, 'curtain', top=(0x7d8180, 'flat'))
    G = Face(L, F, (20.2, 5.2), (15.6, 5.2), Y); G.slab(0, 4.6, 1.75, 1.82, -.03, .03, DARK, 'flat', o); G.slab(0, 4.6, .1, .17, -.03, .03, DARK, 'flat', o)
    for i in range(33): x = .05 + i * .139; G.slab(x - .015, x + .015, .1, 1.8, -.015, .015, DARK, 'flat', o if i % 4 == 0 else q)
    p = F(16.2, 4.4, Y); L.turn(p, [(.16, 0), (.16, 1.9), (0, 1.95)], 8, [0xc92a22, 0xf2f2ef], o=o)
    # the garage wing in the yard
    F.box(o, 16.1, 27.5, 27.6, 40.0, Y - .5, Y + 6.2, CONS, 'concrete', top=(0x7d8180, 'flat')); Y2 = Face(L, F, (27.5, 40.0), (27.5, 27.6), Y)
    for r in (.9, 4.8, 8.6): Y2.gate(r, r + 3.2, 4.0, -.03, 3, 5)
    # yellow keep-clear lines on the forecourt, in front of all six doors
    for a, b, t0 in ((E - 26.6, E - 6.7, 1.7), (3.0, 11.8, 1.4)):
        def ln(p, r, w=.12):
            p, r = np.array(p, float), np.array(r, float); d = (r - p) / np.linalg.norm(r - p); n = np.array([-d[1], d[0]]) * w / 2; k = max(1, round(np.linalg.norm(r - p) / 3))
            for i in range(k): u, v = p + (r - p) * i / k, p + (r - p) * (i + 1) / k; q.poly([F(*z, LG(*z) + .045) for z in (u + n, v + n, v - n, u - n)], UP, 0xe3b51d, 'flat')
        ln((a, t0), (b, t0)); ln((a, -4.6), (b, -4.6)); ln((a, t0), (a, -4.6)); ln((b, t0), (b, -4.6)); n = round((b - a) / 6)
        for i in range(n): u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; ln((u, t0), (v, -4.6)); ln((v, t0), (u, -4.6))
    L.flag(m_ := F(43, 13.65)[0], F(43, 13.65)[2], top + 4.2, 1.9)
    return L
# ---------------- Tallinna Kiirabi, Retke tee 1 ----------------
RT = Frame(.816, .579, -1828, 3838)
RG = grid([-14, -8, 0, 6, 12, 20, 28, 34, 40, 46, 50], [-10, -6, -3, 0, 3, 6, 10, 14, 18, 22], [[20.21, 20.39, 20.71, 20.81, 21.03, 21.18, 21.29, 21.35, 21.36, 21.41, 21.50], [20.16, 20.38, 20.77, 20.98, 21.10, 21.21, 21.32, 21.36, 21.39, 21.42, 21.52], [20.28, 20.50, 20.78, 20.95, 21.08, 21.22, 21.32, 21.38, 21.42, 21.45, 21.54], [20.17, 20.41, 20.88, 21.01, 21.14, 21.28, 21.37, 21.42, 21.45, 21.48, 21.56], [20.19, 20.44, 20.91, 21.07, 21.22, 21.34, 21.28, 21.32, 21.46, 21.48, 21.57], [20.22, 20.49, 20.97, 21.0, 21.15, 21.26, 21.32, 21.34, 21.48, 21.50, 21.58], [20.25, 20.55, 20.85, 21.06, 21.21, 21.30, 21.35, 21.36, 21.49, 21.51, 21.59], [20.29, 20.62, 21.13, 21.15, 21.26, 21.33, 21.37, 21.37, 21.50, 21.52, 21.60], [20.30, 20.64, 21.02, 21.18, 21.28, 21.36, 21.38, 21.38, 21.52, 21.53, 21.61], [20.31, 20.64, 21.02, 21.20, 21.30, 21.37, 21.40, 21.40, 21.52, 21.52, 21.63]])
def kiirabi():
    F = RT; GRY, BASE, ORA, PAN, DK = 0xa9aeb1, 0x74797d, 0xe2781f, 0x4b5054, 0x2b2f32
    P = [(-26.5, 3), (-19, 3), (-19, -4.6), (-13.4, -4.6), (-13.4, -11), (-6, -11), (-6, -2), (.6, -2), (2.4, -.6), (44.6, -1.6), (44.6, 23.4), (36.4, 23.4), (36.4, 44), (4, 44), (2, 49.5), (-3.6, 49.5), (-3.6, 57), (-10.4, 57), (-10.4, 51), (-17, 51), (-17, 44), (-26, 44)]
    L = LM('kiirabi', Polygon([(F(s, t)[0], F(s, t)[2]) for s, t in P]), None); o, q = L.body, L.det; xz = lambda s, t: (F(s, t)[0], F(s, t)[2])
    def block(s0, s1, t0, t1, y0, y1, c, k='plaster', roof=0x6f7477, skip=''): F.box(o, s0, s1, t0, t1, y0, y1, c, k, top=(roof, 'flat'), skip=skip); [F.box(q, *b, y1 - .1, y1 + .16, DK, 'metal') for b in ((s0 - .06, s1 + .06, t0 - .06, t0 + .12), (s0 - .06, s1 + .06, t1 - .12, t1 + .06), (s0 - .06, s0 + .12, t0, t1), (s1 - .12, s1 + .06, t0, t1))]
    # the hall: grey plaster over a darker base with the orange band between
    def dress(f, w, y=0, band=True, gaps=()):
        x = 0
        for a, b in sorted(gaps) + [(w, w)]:
            if a > x + .05: f.rect(x, a, -.6, 1.75, .02, BASE, 'plaster'); band and f.slab(x, a, 1.75, 2.35, 0, .035, ORA)
            x = b
    block(3.2, 36.0, 0, 43.0, 20.4, 27.1, GRY); G = 21.2
    n1 = Face(L, F, (36.0, 0), (3.2, 0), G); s1 = Face(L, F, (3.2, 43), (36, 43), G); e1 = Face(L, F, (36.0, 43), (36.0, 23), G)
    dress(n1, 32.8, gaps=[(20.0, 23.6), (26, 27.2)]); dress(s1, 32.8, gaps=[(6, 9.6), (14, 17.6), (22, 25.6)]); dress(e1, 20)
    def sect(f, a, b, h, c=0xd9dcdc):  # a sectional steel door, shut
        f.slab(a - .1, b + .1, 0, h + .1, 0, .03, DK); f.slab(a, b, 0, h, .03, .05, c, 'flat')
        for k in range(1, 6): f.rect(a, b, h * k / 6 - .015, h * k / 6 + .015, .055, 0x9aa0a2)
        f.rect(a + .4, b - .4, h * .52, h * .64, .056, 0x2a343b, 'glass')
    sect(n1, 20.0, 23.6, 3.6); n1.slab(26, 27.2, 0, 2.3, 0, .05, DK); [sect(s1, a, a + 3.6, 3.6) for a in (6, 14, 22)]
    for r in (3.5, 9.5, 15.5): n1.window(r, r + 3.4, 4.0, 4.9, 4, .1)
    for r in (2, 7, 12, 17): e1.window(r - .5, r + 2.5, 4.0, 4.9, 3, .1)
    # the ambulance garage at its east end, two doors to the drive: the north one open
    A0, A1, B0, B1, AH = 36.0, 44.0, -1.1, 23.0, 5.2; GA = 21.42; ef = Face(L, F, (A1, B1), (A1, B0), GA); D = [(2.4, 6.0), (7.2, 10.8), (12.0, 15.6), (16.8, 20.4)]; OP = (2, 3); dh = 3.45
    L.wall(xz(A1, B1), xz(A1, B0), .35, [(0, -.6), (24.1, -.6), (24.1, AH), (0, AH)], [cut(a, b, dh) for a, b in D], GRY, 'plaster', GA)
    for i, (a, b) in enumerate(D):
        if i in OP: ef.raised(a, b, dh, .28, gl=0xc9cdcd)
        else: sect(ef, a, b, dh); ef.rect(a, b, -.2, dh, -.05, 0xd9dcdc, 'flat', o)
    dress(ef, 24.1, gaps=[(a - .12, b + .12) for a, b in D])
    for (a, b), (c, d), n in (((A0, B0), (A1, B0), -F.n), ((A0, B1), (A1, B1), F.n), ((A0, B0), (A0, 0), -F.u)): o.poly([F(a, b, 20.6), F(c, d, 20.6), F(c, d, GA + AH), F(a, b, GA + AH)], n, GRY, 'plaster')
    o.poly([F(A0, B0, GA + AH), F(A1, B0, GA + AH), F(A1, B1, GA + AH), F(A0, B1, GA + AH)], UP, 0x6f7477, 'flat')
    for b in ((A0, A1 + .06, B0 - .06, B0 + .12), (A0, A1 + .06, B1 - .12, B1 + .06), (A1 - .12, A1 + .06, B0, B1)): F.box(q, *b, GA + AH - .1, GA + AH + .16, DK, 'metal')
    dress(Face(L, F, (A1, B0), (A0, B0), GA), 8); dress(Face(L, F, (A0, B1), (A1, B1), GA), 8)
    room(o, F, 36.4, 43.6, B0 + .4, B1 - .4, RG, GA + 4.4, 0xd5d8d8, 0xb4babd, 'e', 0x2f5fa8)
    for a, b in D: m = B1 - (a + b) / 2; F.box(q, 37.2, 42.8, m - .08, m + .08, GA + 4.26, GA + 4.34, 0xffffff); [F.box(q, 37, 43.4, m + g * 1.9 - .05, m + g * 1.9 + .05, RG(40, m) + .035, RG(40, m) + .05, 0xe2b81e, skip='b') for g in (-1, 1)]
    ef.text(9.0, 3.95, 'TALLINNA KIIRABI', .75, 0xc8202a, .05)
    # the office: dark panels, storeys of windows in orange frames
    OY, OH = 20.4, 29.7
    block(-17.8, -9.4, -3.8, 50.0, 18.8, OH, PAN, 'metal'); block(-9.4, 0, -.6, 9.6, 19.4, OH, PAN, 'metal', skip='w'); block(-9.4, 1.6, 34.6, 47.2, 19.4, OH, PAN, 'metal', skip='w'); block(-9.7, 3.9, 11.6, 34.6, 19.4, 31.2, 0x8f9598, 'plaster')
    def storeys(f, w, rows=((1.0, 2.6), (4.1, 5.8), (7.2, 8.7)), off=.9, gap=.7, ww=2.3):
        n = int((w - 2 * off + gap) / (ww + gap))
        for h0, h1 in rows:
            for i in range(n):
                x = off + i * (ww + gap); f.slab(x - .1, x + ww + .1, h0 - .1, h1 + .1, 0, .07, ORA); f.rect(x, x + ww, h0, h1, .08, 0x27323b, 'glass'); [f.rect(x + ww * k - .03, x + ww * k + .03, h0, h1, .09, DK) for k in (1 / 3, 2 / 3)]
                if (i * 7 + int(h0)) % 5 == 0: f.rect(x, x + ww / 3, h0, h1, .085, ORA)
    storeys(Face(L, F, (0, -.6), (-9.4, -.6), 20.6), 9.4); storeys(Face(L, F, (-9.4, -3.8), (-17.8, -3.8), 20.4), 8.4); storeys(Face(L, F, (-17.8, -3.8), (-17.8, 50), 20.1), 53.8); storeys(Face(L, F, (0, 9.6), (0, -.6), 20.9), 10.2)
    storeys(Face(L, F, (-17.8, 50), (-9.4, 50), 20.4), 8.4); storeys(Face(L, F, (-9.4, 47.2), (1.6, 47.2), 21.0), 11.0); storeys(Face(L, F, (3.9, 34.6), (3.9, 11.6), 27.2), 23, ((.9, 2.8),))
    # the long low wing on the street, the gatehouse and its boom, the porch in the south
    block(-24.6, -20.6, 4.4, 42.6, 18.8, 23.1, GRY); wl = Face(L, F, (-24.6, 4.4), (-24.6, 42.6), 19.8); dress(wl, 38.2)
    for r in range(3, 36, 4): wl.window(r, r + 2.6, 2.45, 3.05, 3, .06)
    block(-12.6, -7.4, -10.4, -5.6, 19.6, 24.2, GRY); gh = Face(L, F, (-7.4, -5.6), (-7.4, -10.4), 20.5); gh.window(1.2, 3.6, 1.1, 2.3, 3, .06); dress(Face(L, F, (-7.4, -10.4), (-12.6, -10.4), 20.4), 5.2)
    F.box(o, -7.4, 3.2, -6.4, -5.9, 24.0, 24.45, GRY, 'plaster'); F.box(o, 2.7, 3.2, -6.4, -.02, 24.0, 24.45, GRY, 'plaster'); F.box(o, 2.7, 3.2, -6.4, -5.9, 20.5, 24.0, GRY, 'plaster')
    block(-9.8, -4.2, 50.0, 56.2, 19.6, 24.4, GRY); 
    for i in range(3): s = 9.5 + i * 11; F.box(q, s, s + 1.6, 12 + 9 * i, 13.6 + 9 * i, 27.1, 27.9, 0xd8dcdc, 'metal')
    for i in range(14):  # the solar panels on the hall
        t = 4 + i * 2.7; a = 17 + (i % 3); q.poly([F(a, t, 27.2), F(33, t, 27.2), F(33, t + 1.3, 27.75), F(a, t + 1.3, 27.75)], (UP * 1.3 - F.n * .55) / 1.41, 0x25324a, 'glass')
    return L
ALL = dict(lillekula=lillekula, kiirabi=kiirabi)
