# Martin's list of 23 Dec 2026, from nothing or on the map's blocks: the bus station's platform roofs and Lux Express coaches, Elron's trains at Balti jaam, the trams of the
# Vana-Lõuna depot, the trolleys of Paldiski mnt 48, hotels Viru and Olümpia, Balti jaama turg, the icebreaker Suur Tõll, Glehn's Kalevipoeg ("Vanapagan"), the memorial's
# seaside platforms and the flags of its car park. Places: 2023 orthophoto (Maa- ja Ruumiamet), 1 m lidar, the photo model's front views; liveries after ERR's and PESA's photographs.
import math, numpy as np, shapely
from shapely.geometry import Polygon, LineString
from build import LM
UP = np.array([0, 1., 0])
WH, GL, DK, GR = 0xf2f3f1, 0x171c21, 0x24272b, 0x8d9396
v3 = lambda p, y: np.array([p[0], y, p[1]], float)
def grow(P, d=0): return Polygon(P).buffer(d, join_style=2)
def path(P):  # a polyline -> f( s ) = point, total length
    P = [np.array(p, float) for p in P]; S = [0]
    for a, b in zip(P, P[1:]): S.append(S[-1] + np.linalg.norm(b - a))
    def f(s):
        s = min(max(s, 0), S[-1]); i = max(i for i in range(len(P) - 1) if S[i] <= s + 1e-9); return P[i] + (P[i + 1] - P[i]) * (s - S[i]) / max(1e-9, S[i + 1] - S[i])
    return f, S[-1]
def label(o, put, n, txt, h, col):  # letters on a frame put( r, h ), centred
    from matplotlib.textpath import TextPath
    from matplotlib.font_manager import FontProperties
    U = None
    for q in TextPath((0, 0), txt, size=h * 1.37, prop=FontProperties(family='DejaVu Sans', weight='bold')).to_polygons(closed_only=True):
        if len(q) > 3: g = Polygon(q).buffer(0).simplify(h * .03); U = g if U is None else U.symmetric_difference(g)
    x0, _, x1, _ = U.bounds
    for t in shapely.constrained_delaunay_triangles(U).geoms: o.tri(*[put(p[0] - (x0 + x1) / 2, p[1]) for p in list(t.exterior.coords)[:3]], n, col, 'flat')
class Car:  # one body of a vehicle: middle a -> b on the ground line, y = the road or the rail's top
    def __init__(s, L, a, b, y, W, H, lean=(0, 0), nose=(0, 0), sole=.32, tw=.86):
        a, b = np.array(a, float), np.array(b, float); s.L, s.H, s.w, s.y, s.sole = L, H, W / 2, y, sole; s.len = np.linalg.norm(b - a); s.d = np.append((b - a) / s.len, 0)[[0, 2, 1]]; s.r = np.array([-s.d[2], 0, s.d[0]]); s.c = v3((a + b) / 2, y); s.lean, s.nose, s.tw = lean, nose, tw
    def at(s, x, z, h): return s.c + s.d * x + s.r * z + UP * h  # x along ( + = front ), z to the right
    def end(s, e, h):  # how far back the front ( e 1 ) or rear ( e 0 ) face lies at height h
        k = max(0, (h - 1.0) / (s.H - 1.0)); return s.lean[e] * k ** 1.35
    def shell(s, band, roof, face=None, under=0x1b1d1f):  # band( h ) -> colour, kind for the sides; heights where the colour changes come in band.h
        o = s.L.body; hs = sorted({s.sole, *band.h, s.H - .28}); X = s.len / 2
        def half(e, h, i):  # the plan's points at one end: i 0 = corner of the face, 1 = where the full width starts
            g = 1 if e else -1; n = s.nose[e]; return (g * (X - s.end(e, h) - (n if i else 0)), s.w * (1 if i or not n else s.tw))
        for h0, h1 in zip(hs, hs[1:]):
            c, k = band((h0 + h1) / 2)
            for g in (1, -1):
                P = [(0, 0), (0, 1), (1, 1), (1, 0)]
                for (e0, i0), (e1, i1) in zip(P, P[1:]):
                    (xa, wa), (xb, wb), (xc, wc), (xd, wd) = half(e0, h0, i0), half(e1, h0, i1), half(e1, h1, i1), half(e0, h1, i0); q = [s.at(xa, g * wa, h0), s.at(xb, g * wb, h0), s.at(xc, g * wc, h1), s.at(xd, g * wd, h1)]
                    if np.linalg.norm(q[1] - q[0]) < .01: continue
                    n = np.cross(q[1] - q[0], q[3] - q[0]); n /= np.linalg.norm(n); n *= np.sign(n @ s.r * g) or 1; o.poly(q, n, c, k)
            for e in (0, 1):
                fc, fk = (face or (lambda e, h: band(h)))(e, (h0 + h1) / 2); (x0, w0), (x1, w1) = half(e, h0, 0), half(e, h1, 0); g = 1 if e else -1; q = [s.at(x0, -w0, h0), s.at(x0, w0, h0), s.at(x1, w1, h1), s.at(x1, -w1, h1)]
                n = np.cross(q[1] - q[0], q[3] - q[0]); n /= np.linalg.norm(n); n *= np.sign(n @ s.d * g) or 1; o.poly(q, n, fc, fk)
        h = s.H - .28; A = [half(0, h, 0), half(0, h, 1), half(1, h, 1), half(1, h, 0)]; R = [(x * (1 if 0 < i < 3 else .985), w - .3) for i, (x, w) in enumerate(A)]
        for g in (1, -1):
            for i in range(3):
                q = [s.at(A[i][0], g * A[i][1], h), s.at(A[i + 1][0], g * A[i + 1][1], h), s.at(R[i + 1][0], g * R[i + 1][1], s.H), s.at(R[i][0], g * R[i][1], s.H)]
                if np.linalg.norm(q[1] - q[0]) > .01: o.poly(q, (s.r * g + UP) / 2 ** .5, *roof)
        for e, i in ((0, 0), (1, 3)): g = 1 if e else -1; o.poly([s.at(A[i][0], -A[i][1], h), s.at(A[i][0], A[i][1], h), s.at(R[i][0], R[i][1], s.H), s.at(R[i][0], -R[i][1], s.H)], (s.d * g + UP) / 2 ** .5, *roof)
        for i in range(3): o.poly([s.at(R[i][0], -R[i][1], s.H), s.at(R[i + 1][0], -R[i + 1][1], s.H), s.at(R[i + 1][0], R[i + 1][1], s.H), s.at(R[i][0], R[i][1], s.H)], UP, *roof)
        o.poly([s.at(-X, -s.w, s.sole), s.at(X, -s.w, s.sole), s.at(X, s.w, s.sole), s.at(-X, s.w, s.sole)], -UP, under, 'flat')
    def side(s, g, pts, col, kind='flat', d=.015, o=None): (o or s.L.det).poly([s.at(x, g * (s.w + d), h) for x, h in pts], s.r * g, col, kind)
    def rect(s, x0, x1, h0, h1, col, kind='flat', d=.015):
        for g in (1, -1): s.side(g, [(x0, h0), (x1, h0), (x1, h1), (x0, h1)], col, kind, d)
    def slant(s, x0, x1, h0, h1, k, col, d=.02):  # a parallelogram leaning by k
        for g in (1, -1): s.side(g, [(x0, h0), (x1, h0), (x1 + k, h1), (x0 + k, h1)], col, 'flat', d)
    def text(s, x, h, H, t, col):
        for g in (1, -1): label(s.L.det, lambda r, q, g=g: s.at(x + r * g * -1 if g < 0 else x + r, g * (s.w + .03), h + q) if g > 0 else s.at(x - r, g * (s.w + .03), h + q), s.r * g, t, H, col)
    def wheels(s, X, r, col=0x17181a, hub=0x8b8f92, d=.02):
        for x in X:
            for g in (1, -1):
                P = [(x + math.cos(a) * r, r + math.sin(a) * r) for a in np.linspace(0, 2 * math.pi, 15)[:-1]]; s.side(g, P, col, d=d); s.side(g, [(x + (p - x) * .55, r + (q - r) * .55) for p, q in P], hub, d=d + .012)
    def box(s, x0, x1, w, h0, h1, col, kind='metal'):  # on the roof
        s.L.prism([s.at(x0, -w, 0)[[0, 2]], s.at(x1, -w, 0)[[0, 2]], s.at(x1, w, 0)[[0, 2]], s.at(x0, w, 0)[[0, 2]]], s.y + h0, s.y + h1, col, kind, o=s.L.det)
def bands(*B):  # [ ( from height, colour, kind ) ... ] rising
    f = lambda h: next((c, k) for y, c, k in reversed(B) if h >= y); f.h = [y for y, _, _ in B]; return f

def coach(L, c, d, y):  # Lux Express: Irizar i8 on Scania, graphite, gold letters, a red line that grows to the rear
    G = 0x44464b; c, d = np.array(c, float), np.array(d, float) / np.linalg.norm(d); C = Car(L, c - d * 6.95, c + d * 6.95, y, 2.55, 3.85, lean=(.15, .75), nose=(.12, .3))
    C.shell(bands((0, 0x232427, 'metal'), (1.55, GL, 'glass'), (3.15, G, 'metal')), (G, 'metal'), lambda e, h: (GL, 'glass') if (1.25 < h < 3.4 if e else 2 < h < 3.1) else (G, 'metal') if e else (0xb3262b, 'metal'))
    C.rect(-6.8, 6.4, .95, 1.55, G, 'metal'); C.rect(-6.85, 3.5, .8, .97, 0xd02a2e); C.rect(-6.9, -5.6, .5, 3.2, 0xb3262b, 'metal'); C.text(.2, 1.02, .42, 'LUX EXPRESS', 0xd9b36a)
    for x in (-4.1, -2.6, -1.1, .4, 1.9, 3.4): C.rect(x - .04, x + .04, 1.55, 3.15, 0x3a3c40)
    C.wheels([-3.9, -2.55, 4.1], .52); C.box(-4.6, -2.2, .9, 3.85, 4.02, 0x3a3b3f); C.box(.6, 2.6, .9, 3.85, 4.0, 0x3a3b3f)
    for g in (1, -1): L.bar(C.at(6.35, g * 1.15, 3.3), C.at(7.3, g * 1.42, 3.05), .07, DK); L.bar(C.at(7.3, g * 1.42, 3.05), C.at(7.25, g * 1.42, 2.35), .2, DK); C.L.det.poly([C.at(6.97, g * .75, .72), C.at(6.97, g * 1.1, .72), C.at(6.95, g * 1.1, .95), C.at(6.95, g * .75, .95)], C.d, 0xe9edf0, 'flat')

def bussijaam2():
    A = [(1925.5, 1089), (1930.4, 1092.4), (1952, 1052), (1947, 1049.4)]; B = [(1931, 1092.9), (1935.6, 1095.8), (1964, 1049.5), (1958.8, 1046.6)]; y = lambda z: 20.92 + (z - 1052) * .0214
    L = LM('bussijaam2', grow([(1927, 1070), (1928, 1070), (1928, 1071)], 1), None); L.nocut = True
    for P, col in ((A, 0x54585b), (B, 0xe6e2d3)):
        f = lambda u, v, h: v3(np.array(P[0]) * (1 - u) * (1 - v) + np.array(P[1]) * (1 - u) * v + np.array(P[2]) * u * v + np.array(P[3]) * u * (1 - v), 0) + UP * h; n = 7
        hy = lambda u: y(1090 - 40 * u) + 3.5; q = lambda u, v, d=0: f(u, v, hy(u) + .28 * (1 - 4 * v * (1 - v)) * 1 + d)  # a shallow butterfly roof: rain runs to the middle
        for v0, v1 in ((0, .5), (.5, 1)):
            for d, sg in ((.16, 1), (0, -1)): r = [q(0, v0, d), q(1, v0, d), q(1, v1, d), q(0, v1, d)]; m = np.cross(r[1] - r[0], r[3] - r[0]); m /= np.linalg.norm(m); m *= np.sign(m[1]) * sg; L.body.poly(r, m, col if sg > 0 else 0xdfe2e0, 'metal')
        for a, b in (((0, 0), (1, 0)), ((0, 1), (1, 1)), ((0, 0), (0, .5)), ((0, .5), (0, 1)), ((1, 0), (1, .5)), ((1, .5), (1, 1))): r = [q(*a, -.06), q(*b, -.06), q(*b, .2), q(*a, .2)]; m = np.cross(r[1] - r[0], r[3] - r[0]); m /= np.linalg.norm(m); m *= np.sign(m @ (r[0] - f(.5, .5, r[0][1]))) or 1; L.body.poly(r, m, 0x3b3f42, 'metal')
        for i in range(n + 1):
            u = .03 + .94 * i / n; p = f(u, .5, y(1090 - 40 * u)); L.turn(p, [(.13, 0), (.11, 3.5)], 8, 0x4b5054, 'metal', o=L.body)
            for v in (.14, .86): L.bar(f(u, .5, hy(u) - .55), f(u, v, hy(u) + .02), .09, 0x4b5054)
            if i < n:  # a bench and a glass screen between the posts, the platform's number on the post
                u2 = u + .94 / n * .5; a, b = f(u2 - .035, .5, y(1090 - 40 * u2)), f(u2 + .035, .5, y(1090 - 40 * u2)); L.bar(a + UP * .46, b + UP * .46, .32, 0x8a6a45); L.bar(a, a + UP * .45, .07, DK); L.bar(b, b + UP * .45, .07, DK)
            e = f(u, .93, hy(u) - .35); t = (f(1, .5, 0) - f(0, .5, 0)); t /= np.linalg.norm(t); w = np.array([t[2], 0, -t[0]])
            for sg in (1, -1): L.det.poly([e + w * sg * .03 * 0 + t * -sg * .03 + w * -.3, e + t * -sg * .03 + w * .3, e + t * -sg * .03 + w * .3 + UP * .5, e + t * -sg * .03 + w * -.3 + UP * .5], -t * sg, 0x1f4f9c, 'flat'); label(L.det, lambda r, h, sg=sg: e + t * -sg * .05 + w * r * sg + UP * (.1 + h), -t * sg, str(i + 1 + (8 if P is B else 0)), .3, WH)
    for c, d in (((1894, 1051.5), (.985, .17)), ((1893.4, 1055.4), (.985, .17)), ((1892.8, 1059.3), (.985, .17)), ((1892.2, 1063.2), (.985, .17)), ((1891.6, 1067.1), (.985, .17)), ((1889.4, 1074), (.985, .17)), ((1925.5, 1076.5), (.87, -.42)), ((1938.5, 1061.5), (.47, -.88))): coach(L, c, d, 20.4 if c[0] < 1910 else 21.1)
    return L

def flirt(L, f, s0, y, n=3):  # Stadler FLIRT of Elron: orange, dark window band, white lines, a grey nose; cars of 23.5 m
    OR, l = 0xe2571c, 23.6
    for i in range(n):
        a, b = f(s0 + i * (l + .7)), f(s0 + i * (l + .7) + l); e0, e1 = i == 0, i == n - 1; C = Car(L, a, b, y, 3.3, 4.3, lean=(2.3 if e0 else 0, 2.3 if e1 else 0), nose=(1.5 if e0 else 0, 1.5 if e1 else 0), sole=.4, tw=.72)
        C.shell(bands((0, 0x3a3d40, 'metal'), (.95, OR, 'metal'), (1.95, GL, 'glass'), (3.0, OR, 'metal'), (3.6, 0x4b4f53, 'metal')), (0x5b6064, 'metal'), lambda e, h: (GL, 'glass') if h > 1.75 and h < 3.7 else (0xdfe1df, 'metal') if h > .9 else (0x3a3d40, 'metal') if (e0 if e == 0 else e1) else (0x2a2c2e, 'metal'))
        for x in (-6.2, 0, 6.2): C.rect(x - .75, x + .75, .95, 3.35, 0xe9eae8, 'metal', .02); C.rect(x - .5, x - .06, 1.5, 3.1, GL, 'glass', .035); C.rect(x + .06, x + .5, 1.5, 3.1, GL, 'glass', .035)
        for e, on in ((-1, e0), (1, e1)):
            if on: C.slant(*sorted((e * 8.4, e * 7.9)), .95, 3.6, e * 1.6, 0xf2f3f1, .022); C.slant(*sorted((e * 9.1, e * 8.9)), .95, 3.6, e * 1.6, 0xf2f3f1, .022)
        for x in (-l / 2 + 2.6, l / 2 - 2.6): C.wheels([x - 1.1, x + 1.1], .42, 0x232527, 0x55585a)
        C.box(-7, -2.5, 1.1, 4.3, 4.75, 0x6a6f73); C.box(2, 5.5, 1.1, 4.3, 4.7, 0x6a6f73)
        if i == 1: L.bar(C.at(-.8, 0, 4.4), C.at(.9, 0, 5.1), .07, DK); L.bar(C.at(.9, 0, 5.1), C.at(-.4, 0, 5.75), .07, DK); L.bar(C.at(-.4, -.8, 5.75), C.at(-.4, .8, 5.75), .08, DK)
        C.text(3.1, 3.12, .36, 'elron', 0xf2f3f1)
        if i: q = f(s0 + i * (l + .7) - .35); C2 = Car(L, f(s0 + i * (l + .7) - .75), f(s0 + i * (l + .7) + .05), y, 2.7, 3.9, sole=.6); C2.shell(bands((0, 0x26282a, 'flat')), (0x26282a, 'flat'))
def elron():
    L = LM('elron', grow([(-240, -370), (-239, -370), (-239, -369)], 1), None); L.nocut = True; y = 14.52
    T = [[(-166.61, -407.53), (-240.33, -359.23), (-293.76, -323.45)], [(-171.71, -415.73), (-246.64, -366.55), (-298.26, -330.11)], [(-221.36, -322.97), (-233.76, -314.89), (-424.79, -189.88)], [(-155.57, -390.89), (-573.49, -118.22)]]
    for t, s in zip(T, (9, 14, 16, 108)): flirt(L, path(t)[0], s, y)
    return L

def twist(L, f, s0, y, rev=False):  # PESA Twist of TLT: white, red slanted dashes along the skirt and the roof's edge, three bodies
    R, S = 0xe0342c, [9.9, 7.4, 9.9]; s = s0; N = len(S)
    for i, l in enumerate(S):
        a, b = f(s), f(s + l); s += l + .45; e0, e1 = i == 0, i == N - 1; C = Car(L, a, b, y, 2.35, 3.55, lean=(1.15 if e0 else 0, 1.15 if e1 else 0), nose=(.7 if e0 else 0, .7 if e1 else 0), sole=.2, tw=.8)
        C.shell(bands((0, WH, 'metal'), (1.1, GL, 'glass'), (2.72, WH, 'metal')), (0xe4e6e5, 'metal'), lambda e, h: ((GL, 'glass') if h > 1.1 and h < 2.75 else (R, 'metal') if h < .9 else (WH, 'metal')) if (e0 if e == 0 else e1) else (DK, 'flat'))
        x = -l / 2 + (1.6 if e0 else .4)
        while x < l / 2 - (2.4 if e1 else 1.2): C.slant(x, x + .62, .28, .85, .35, R); C.slant(x, x + .5, 2.95, 3.2, .18, R); x += 1.15
        for x in ((-1.4, 2.2) if i != 1 else (0,)): C.rect(x - .7, x + .7, .3, 2.72, 0x2a2e32, 'metal', .03); C.rect(x - .6, x - .05, .5, 2.6, GL, 'glass', .042); C.rect(x + .05, x + .6, .5, 2.6, GL, 'glass', .042)
        C.box(-l * .3, l * .3, .85, 3.55, 3.85, 0xcfd2d1)
        if i == 1: L.bar(C.at(-.7, 0, 3.85), C.at(.7, 0, 4.55), .06, DK); L.bar(C.at(.7, 0, 4.55), C.at(-.3, 0, 5.2), .06, DK); L.bar(C.at(-.3, -.75, 5.2), C.at(-.3, .75, 5.2), .07, DK)
        if i: C2 = Car(L, f(s - .45 - l - .5), f(s - l - .4), y, 2.1, 3.35, sole=.3); C2.shell(bands((0, 0x2b2d2f, 'flat')), (0x2b2d2f, 'flat'))
def trammid():
    L = LM('trammid', grow([(280, 1920), (281, 1920), (281, 1921)], 1), None); L.nocut = True; y = 21.72
    import json, os                                                                       # tracks of the map with room beside them, outside the halls (picked by hand of a script, 23 Dec 2026)
    for P, s in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/trammid.json')): f, _ = path(P); twist(L, f, s, y if f(s)[1] > 1885 else 21.5)
    return L

def trolley(L, c, d, y, long=False):  # Škoda 32 Tr / 33 Tr of TLT: white, blue slanted dashes on the high roof, dark glass, the poles laid down
    B, d = 0x1b7fd0, np.array(d, float) / np.linalg.norm(d); c = np.array(c, float); S = [(-9.2, -2.6), (-1.8, 9.2)] if long else [(-6, 6)]; p = np.array([-d[1], d[0]])
    for i, (x0, x1) in enumerate(S):
        e0, e1 = i == 0, i == len(S) - 1; C = Car(L, c + d * x0, c + d * x1, y, 2.55, 3.3, lean=(.12 if e0 else 0, .45 if e1 else 0), nose=(.1 if e0 else 0, .25 if e1 else 0), sole=.25)
        C.shell(bands((0, WH, 'metal'), (1.05, GL, 'glass'), (2.65, WH, 'metal')), (0xe8eaea, 'metal'), lambda e, h: ((GL, 'glass') if h > .95 and h < 2.95 else (B, 'metal') if h < .6 else (WH, 'metal')) if (e0 if e == 0 else e1) else (DK, 'flat'))
        l = x1 - x0; h = 3.72; C.box(-l / 2 + .7, l / 2 - 1.1, 1.12, 3.3, h, WH)
        x = -l / 2 + .9
        while x < l / 2 - 1.9:
            for g in (1, -1): L.det.poly([C.at(x, g * 1.135, 3.38), C.at(x + .5, g * 1.135, 3.38), C.at(x + .68, g * 1.135, 3.64), C.at(x + .18, g * 1.135, 3.64)], C.r * g, B, 'flat')
            x += .95
        for x in ((-4.2, -.3, 4.7) if not long else (-1.2, 1.6) if i == 0 else (-3, .3, 4.7)): C.side(1, [(x - .62, .3), (x + .62, .3), (x + .62, 2.62), (x - .62, 2.62)], 0x22262a, 'metal', .03); C.side(1, [(x - .54, .45), (x + .54, .45), (x + .54, 2.5), (x - .54, 2.5)], GL, 'glass', .04)
        C.slant(-l / 2 + .5, -l / 2 + 1.6, .3, 1.0, .45, B); C.text(l / 2 - 3.1 if e1 else 0, .42, .42, 'tlt', 0x14406e); C.wheels([-l / 2 + 2.6, *([l / 2 - 2.7] if e1 else [])], .48)
        if i: C2 = Car(L, c + d * -2.65, c + d * -1.75, y, 2.3, 3.15, sole=.35); C2.shell(bands((0, 0x2b2d2f, 'flat')), (0x2b2d2f, 'flat'))
        if e0:
            for g in (.35, -.35): L.bar(C.at(-l / 2 + 4.6, g, 3.85), C.at(-l / 2 - .6, g, 3.98), .06, 0x3a3d40)
TROLLEYS = []  # filled by scripts/landmarks/trollipark.json: [ x, z, dx, dz, long ]
def trollid():
    import json, os
    L = LM('trollid', grow([(-1690, 530), (-1689, 530), (-1689, 531)], 1), None); L.nocut = True
    for x, z, dx, dz, lg in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/trollipark.json')): trolley(L, (x, z), (dx, dz), 6.0, lg)
    return L

def viru():
    # Hotell Viru (1972): brown bands of windows on both long sides in a white frame, blank white ends, the lettering on the roof (the front views of the photo model)
    F, BR = 0xe6e8e5, 0x8f7862
    def skin(m, n, k, t):
        if m[0] > 866.5 or m[2] > 31.5: return None
        if n[1] > .25: return 0xb3b4ae, 'concrete'
        return (F, 'plaster') if m[1] > 18 else (0xd3d5d1, 'plaster')
    L = LM('viru', Polygon([(814.2, -9.2), (860.1, -13), (862.8, -.7), (865, 26), (816.1, 29.9), (814, 3.1)]), skin, frac=.3, foot=6)
    for a, s0, s1 in ((184.8, -858.6, -814.6), (4.7, 813.6, 858.0)):
        m, w = (s0 + s1) / 2, s1 - s0; g = L.at(a, m, 47, 0, w * .9, 40)
        if not g: print('viru: no wall', a); continue
        put, n, t = g; q = lambda r, y, d: put(r, y - 47, d); W = w / 2 - .5
        L.det.poly([q(-W, 20.4, .06), q(W, 20.4, .06), q(W, 72.7, .06), q(-W, 72.7, .06)], n, BR, 'plaster')
        for y in np.linspace(22.4, 69.7, 18):
            L.det.poly([q(-W, y, .1), q(W, y, .1), q(W, y + 1.45, .1), q(-W, y + 1.45, .1)], n, 0x27313a, 'glass')
            L.box((lambda r, h, d=0, y=y: q(r, y - .16 + h, d), n, t), 0, 0, 2 * W, .13, .2, 0xb9aa9a)
            for x in np.arange(-W, W + .1, 1.62): k = .16 if round((x + W) / 1.62) % 2 else .34; L.det.poly([q(x - k / 2, y, .13), q(x + k / 2, y, .13), q(x + k / 2, y + 1.45, .13), q(x - k / 2, y + 1.45, .13)], n, BR if k > .2 else 0xd9d6cf, 'flat')
        G = (lambda r, h, d=0: q(r, h, d), n, t)
        for x in (-W - .55, W + .55): L.box(G, x, 19.6, 1.1, 53.9, .75, F, o=L.body)
        L.box(G, 0, 72.7, 2 * W + 2.2, .9, .85, F, o=L.body)
        L.det.poly([q(-W, 74, .1), q(W, 74, .1), q(W, 76.1, .1), q(-W, 76.1, .1)], n, 0x3a3b3a, 'metal'); label(L.det, lambda r, h: q(r, 74.25 + h, .5), n, 'HOTELL VIRU', 2.1, WH)
    return L

def olympia():
    # Hotell Olümpia (1980): four stepped light concrete pylons, a glass wall between them on every side in four stages with dark bands
    CO = 0xcdcbc4
    def skin(m, n, k, t):
        if n[1] > .25: return (0xd2d3d0 if m[1] > 60 else 0xa9aaa6), 'concrete'
        return (CO if m[1] > 27 else 0xbdbbb3), 'concrete'
    L = LM('olympia', Polygon([(934, 728), (967, 775), (1077, 697), (1037, 648)]), skin, frac=.4, foot=12)
    for a, s0, s1 in ((39.3, 322.6, 341.4), (219.3, -341.4, -322.6), (129.3, -1195.2, -1176.6), (309.3, 1174.2, 1192.4)):
        m, w = (s0 + s1) / 2, s1 - s0; miss = 0
        for y0, y1 in ((25.6, 54.4), (55.6, 70.8), (72, 85.4), (86.8, 94.6)):
            g = L.at(a, m, (y0 + y1) / 2, 0, w * .9, y1 - y0)
            if not g: miss += 1; continue
            put, n, t = g; yc = (y0 + y1) / 2; p0 = put(0, 0); e = [0]                       # the block's pylons are too wide: the glass goes in front of whatever stands in its place
            for S in np.linspace(s0, s1, 21):
                for y in (y0 + 1, yc, y1 - 1):
                    b = L.hit(math.radians(a), S, y)
                    if b and b[1] @ n > .8 and (b[0] - p0) @ n < 9: e.append((b[0] - p0) @ n)
            e = max(e); q = lambda r, y, d, e=e, put=put, yc=yc: put(r, y - yc, d + e)
            L.det.poly([q(-w / 2, y0 - 1.2, .05), q(w / 2, y0 - 1.2, .05), q(w / 2, y1 + .1, .05), q(-w / 2, y1 + .1, .05)], n, 0x22211f, 'flat')
            L.det.poly([q(-w / 2, y0, .1), q(w / 2, y0, .1), q(w / 2, y1, .1), q(-w / 2, y1, .1)], n, 0x4a4036, 'glass')
            for x in np.linspace(-w / 2, w / 2, 11): L.det.poly([q(x - .07, y0, .17), q(x + .07, y0, .17), q(x + .07, y1, .17), q(x - .07, y1, .17)], n, 0x8d8475, 'flat')
            for y in np.arange(y0, y1, 1.5): L.det.poly([q(-w / 2, y - .05, .15), q(w / 2, y - .05, .15), q(w / 2, y + .05, .15), q(-w / 2, y + .05, .15)], n, 0x7d7466, 'flat')
        g = L.at(a, m, 90, 0, w * .9, 6)
        if g: label(L.det, lambda r, h: q(r, 91.4 + h, .5), g[1], 'OLÜMPIA', 1.9, WH)
        if miss: print('olympia', a, 'missed', miss)
    for a, S, w, y in ((39.3, 291, 36, 18.4), (39.3, 383, 9, 17.5), (129.3, -1192, 17, 18.4), (129.3, -1174, 17, 18.4)): L.panel(a, S, y, w, 2.6, 0x2a343b, 'curtain', d=.08)
    return L

def turg():
    # Balti jaama turg: long limestone warehouses under grey sheet roofs with skylights, black-framed glass in the gables, the new grey gables to Kopli tänav
    def skin(m, n, k, t):
        if n[1] > .25: return 0x8f989d, 'metal'
        return ((0xcfc9ba, 'stone') if lum3(k) > 128 else (0x5f666b, 'metal') if k[0] < k[2] + 26 else (0x8a4f3a, 'stone'))
    L = LM('turg', Polygon([(-360.8, -506.9), (-358.2, -477.7), (-320.6, -455.8), (-291.6, -437.4), (-266.9, -426.8), (-253.4, -450.5), (-243.6, -444.9), (-194.9, -475.8), (-202.8, -483.3), (-309, -543.5), (-316.6, -529.8), (-324.2, -528.4)]), skin, frac=.4)
    T, N = np.array(L.body.T), np.array(L.body.N); A = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2
    ax = np.array([.8686, 0, .4955])                                                      # along the ridges
    for h in (30, 120, 210, 300):
        r = math.radians(h); nn = np.array([math.sin(r), 0, math.cos(r)]); G = {}
        for t, n, a in zip(T, N, A):
            if a > 3 and n @ nn > .97: G.setdefault(round(float(n @ t.mean(0)) / .8), []).append(t)
        u = np.array([math.cos(r), 0, -math.sin(r)])
        for g in G.values():
            s = np.concatenate(g) @ u; x0, x1 = s.min(), s.max(); w = x1 - x0; ys = np.concatenate(g)[:, 1]
            if h in (120, 300) and 9 < w and ys.max() - ys.min() > 5: k = max(1, round(w / 14)); [(L.win(h, x0 + w * (i + .5) / k, 15.2, 4.4, 4.6, bars=(4, 3), frame=0x1d2124, bar=0x1d2124, glass=0x33424a), L.win(h, x0 + w * (i + .5) / k, 21.2, 2.6, 1.5, bars=(3, 1), frame=0x1d2124, bar=0x1d2124, glass=0x33424a)) for i in range(k)]
            elif h in (30, 210) and w > 12: L.win(h, np.arange(x0 + 3, x1 - 2, 5.2), 16, 2.2, 2.7, bars=(2, 2), frame=0x1d2124, bar=0x1d2124, glass=0x33424a)
    for t, n, a in zip(T, N, A):                                                          # skylights on the south-west slopes
        if .5 < n[1] < .98 and n @ [-.4955, 0, .8686] > .2 and a > 25:
            up = np.array([0, 1., 0]) - n * n[1]; up /= np.linalg.norm(up); v = np.cross(up, n); c = t.mean(0); q = [(p - c) @ v for p in t]; w = min(7., (max(q) - min(q)) * .3)
            P = [c + v * x + up * y + n * .12 for x, y in ((-w / 2, -.9), (w / 2, -.9), (w / 2, .9), (-w / 2, .9))]; L.det.poly(P, n, 0x4c6a86, 'glass')
    L.text(30, -290, 23.2, 1.5, 'BALTI JAAMA TURG', 0x1d2124, d=.5) if L.at(30, -290, 23.9) else None
    return L
lum3 = lambda k: k[0] * .3 + k[1] * .6 + k[2] * .1

def toll():
    # the steam icebreaker Suur Tõll (1914), 75 m, at Lennusadam's quay: OSM's outline of the deck, houses, funnels, boats and masts where the orthophoto has them
    O = [(-140.2, -1821.1), (-140.2, -1819.1), (-138.6, -1816.9), (-133.9, -1814.3), (-126.3, -1812.3), (-109.2, -1810.9), (-89.7, -1810.1), (-85.4, -1810.3), (-75.4, -1811.8), (-70.1, -1814.3), (-66.4, -1816.8), (-69.9, -1820.2), (-75.6, -1823.2), (-88.3, -1826), (-101.8, -1826.9), (-120.7, -1827), (-128.2, -1826.3), (-134.4, -1825.1), (-139.1, -1822.6)]
    P0 = Polygon(O); L = LM('toll', P0, None); L.nocut = True; BK, RD, DE, CR = 0x1c1f22, 0x7d2f2a, 0x9c5348, 0xf0ece0; A, B = np.array([-140.2, -1820.1]), np.array([-66.4, -1816.8]); d = (B - A) / np.linalg.norm(B - A); r = np.array([-d[1], d[0]]); LEN = 73.9
    f = lambda x, z, y: v3(A + d * x + r * z, y); lp = lambda p: ((np.array(p) - A) @ d, (np.array(p) - A) @ r); Q = [lp(p) for p in P0.segmentize(2.5).exterior.coords[:-1]]
    sheer = lambda x: 4.6 + 2.6 * max(0, (x - 38) / 36) ** 2 + 1.0 * max(0, (20 - x) / 20) ** 2
    lv = [(-1.2, .80, 3.4), (.35, .87, 2.4), (None, 1, 0)]                               # height, breadth, how much shorter at the ends
    def ring(k):
        h, w, c = lv[k]; o = []
        for x, z in Q: x2 = LEN / 2 + (x - LEN / 2) * (1 - 2 * c / LEN); o.append(f(x2, z * w, sheer(x) + .9 if h is None else h))
        return o
    R = [ring(k) for k in range(3)]; mid = f(LEN / 2, 0, 0)
    for k in range(2):
        for i in range(len(Q)):
            j = (i + 1) % len(Q); q = [R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]]; n = np.cross(q[1] - q[0], q[3] - q[0]); n /= np.linalg.norm(n) or 1; c = np.mean(q, 0); n *= np.sign(n @ (c - mid - UP * c[1])) or 1; L.body.poly(q, n, RD if k == 0 else BK, 'metal')
    for i in range(len(Q)):                                                               # the bulwark's rail and inside
        j = (i + 1) % len(Q); a, b = R[2][i], R[2][j]; c = np.mean([a, b], 0) - mid; c[1] = 0; c /= np.linalg.norm(c); L.bar(a, b, .16, 0x5a4636); L.body.poly([a - UP * .9 - c * .1, b - UP * .9 - c * .1, b - c * .1, a - c * .1], -c, CR, 'metal')
    for x0 in range(0, 74, 2):                                                            # the deck
        w = lambda x: max([.05] + [abs(z) for p, z in Q if abs(p - x) < 2.2]); a, b = min(max(x0, .6), 73), min(x0 + 2, 73); L.body.poly([f(a, -w(a) + .1, sheer(a)), f(b, -w(b) + .1, sheer(b)), f(b, w(b) - .1, sheer(b)), f(a, w(a) - .1, sheer(a))], UP, DE, 'concrete')
    def house(x0, x1, w, y0, y1, col=CR, top=0xb8876a, win=True, port=False):
        L.prism([f(x, z, 0)[[0, 2]] for x, z in ((x0, -w), (x1, -w), (x1, w), (x0, w))], y0, y1, col, 'metal', top=(top, 'concrete'))
        for g in (1, -1):
            for x in np.arange(x0 + 1.1, x1 - .6, 1.9):
                s = [(-.35, -.4), (.35, -.4), (.35, .4), (-.35, .4)] if win else [(.24 * math.cos(q), .24 * math.sin(q)) for q in np.linspace(0, 6.283, 9)[:-1]]
                L.det.poly([f(x + p, g * (w + .03), (y0 + y1) / 2 + .25 + h) for p, h in s], v3(r * g, 0), GL, 'glass')
        n = v3(d, 0)
        for g, x in ((1, x1), (-1, x0)):
            for z in np.arange(-w + .8, w - .4, 1.3): L.det.poly([f(x + g * .03, z - .35, (y0 + y1) / 2 - .1), f(x + g * .03, z + .35, (y0 + y1) / 2 - .1), f(x + g * .03, z + .35, (y0 + y1) / 2 + .7), f(x + g * .03, z - .35, (y0 + y1) / 2 + .7)], n * g, GL, 'glass')
    house(17, 57, 4.6, 4.5, 7.2, win=False); house(20.5, 27, 3.2, 7.2, 9.4); house(46, 55, 3.9, 7.2, 9.7); house(48.5, 54, 3.4, 9.7, 12.1, col=0x8a5a38); house(30, 41, 2.4, 7.2, 8.6, win=False)
    for x in (31.5, 44):                                                                  # the two funnels: buff, black tops
        L.turn(f(x, 0, 7.2), [(1.75, 0), (1.62, 7.4), (1.62, 7.4), (1.7, 9.4), (1.45, 9.4), (1.4, 7.4)], 18, [0xd9b25e, BK, BK, BK, BK], 'metal', o=L.body)
        for g in (1, -1): L.turn(f(x + 2.6, g * 1.9, 7.2), [(.32, 0), (.3, 2.0), (.62, 2.3), (.55, 2.9), (0, 3.0)], 9, CR, 'metal')
    for x, h in ((13, 22), (60, 24)): L.turn(f(x, 0, 4.6), [(.26, 0), (.12, h)], 8, 0xc79a55, 'metal', o=L.body); [L.bar(f(x, 0, 4.6 + h * .92), f(x + e, g * 6, sheer(x) + .9), .05, DK) for e in (-2.5, 2.5) for g in (1, -1)]; L.bar(f(x, 0, 11), f(x + (9 if x < 30 else -7), 0, 13.5), .2, 0xc79a55)
    L.bar(f(13, 0, 25.6), f(60, 0, 27.6), .04, DK)
    for x in (22, 28.5, 37.5):
        for g in (1, -1):                                                                 # the boats in their davits
            c = lambda p, z, y, x=x, g=g: f(x + p, g * 5.4 + z, y); S = [(-3, .05), (-1.8, .8), (0, 1.0), (1.8, .8), (3, .05)]
            for (p, w), (q, u) in zip(S, S[1:]):
                for e in (1, -1): z = [c(p, e * w, 9.3), c(q, e * u, 9.3), c(q, 0, 8.3), c(p, 0, 8.3)]; n = np.cross(z[1] - z[0], z[3] - z[0]); n /= np.linalg.norm(n); n *= -np.sign(n[1]) or 1; L.det.poly(z, n, WH, 'metal')
                L.det.poly([c(p, -w, 9.32), c(q, -u, 9.32), c(q, u, 9.32), c(p, w, 9.32)], UP, 0xcfc8b4, 'plaster')
            for p in (-2, 2): L.bar(c(p, -g * .9, 7.2), c(p, -g * .6, 10.2), .1, CR); L.bar(c(p, -g * .6, 10.2), c(p, g * .1, 10.4), .1, CR)
    for g in (1, -1): label(L.det, lambda p, h, g=g: f(63.5 + p * -g if g < 0 else 63.5 + p, g * (4.55 - (p if g > 0 else -p) * .33 + .25), 5.6 + h) if 0 else f(52 + (p if g > 0 else -p), g * 8.25, 3.4 + h), v3(r * g, 0), 'SUUR TÕLL', .9, WH)
    # a gangway to the quay
    L.bar(f(33, 7.6, 4.7), f(33, 13.2, 1.6), .18, 0x8b8f92); L.bar(f(34.2, 7.6, 4.7), f(34.2, 13.2, 1.6), .18, 0x8b8f92); L.det.poly([f(33, 7.6, 4.75), f(34.2, 7.6, 4.75), f(34.2, 13.2, 1.65), f(33, 13.2, 1.65)], UP, 0x9aa0a3, 'metal')
    return L

def vanapagan():
    # Glehn's Kalevipoeg (1908, rebuilt 1990), whom everybody calls Vanapagan or Glehn's devil for his horns: about 8 m of rough granite blocks
    L = LM('vanapagan', grow([(-4865, 5550), (-4863.4, 5550), (-4863.4, 5552.4)], .6), None); L.nocut = True; rnd = np.random.default_rng(7); O = np.array([-4864.2, 52.6, 5551.3]); h = math.radians(20); D = np.array([math.sin(h), 0, math.cos(h)]); R = np.array([D[2], 0, -D[0]])
    C = [0x8b857c, 0x9a938a, 0x7a746d, 0xa29a90, 0x857a72]
    def rock(x, y, z, a, b, c):  # a boulder: an uneven ball with flat faces
        n, m = 7, 5; j = 1 + rnd.uniform(-.13, .13, (m + 1, n)); o = O + R * x + UP * y + D * z; col = C[rnd.integers(5)]
        p = lambda i, k: o + (R * a * math.cos(2 * math.pi * k / n) * math.sin(math.pi * i / m) + D * c * math.sin(2 * math.pi * k / n) * math.sin(math.pi * i / m)) * j[i, k % n] - UP * b * math.cos(math.pi * i / m) * (j[i, k % n] if 0 < i < m else 1)
        for i in range(m):
            for k in range(n):
                q = [p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)]; u = np.cross(q[2] - q[0], q[3] - q[1]); l = np.linalg.norm(u)
                if l > 1e-6: u /= l; u *= np.sign(u @ (np.mean(q, 0) - o)) or 1; L.body.poly(q, u, col, 'concrete')
    for x, z, s in ((-1.3, .2, 1), (0, -.4, 1.1), (1.3, .3, .95), (0, .9, .9)): rock(x, .1, z, s * 1.1, .7, s)
    for g in (-1, 1):
        for y, w in ((.9, .62), (1.7, .56), (2.45, .6), (3.2, .68)): rock(g * .62, y, .05 * g, w, .55, w * .95)
        for (x, y, z), w in (((1.55, 5.9, 0), .55), ((1.85, 5.1, .1), .46), ((1.95, 4.3, .25), .42), ((1.9, 3.6, .45), .4)): rock(g * x, y, z * g, w, .5, w)
    for y, w, c in ((3.95, 1.15, .8), (4.75, 1.2, .82), (5.55, 1.35, .88), (6.15, 1.1, .75)): rock(0, y, 0, w, .6, c)
    rock(0, 6.75, .05, .5, .4, .5); rock(0, 7.45, .1, .66, .68, .62); rock(0, 7.0, .5, .34, .42, .3); rock(0, 7.45, .72, .16, .22, .16)
    for g in (-1, 1): P = [O + R * g * x + UP * y + D * .05 for x, y in ((.38, 7.9), (.66, 8.3), (.72, 8.75))]; L.bar(P[0], P[1], .24, 0x7a746d, o=L.body); L.bar(P[1], P[2], .15, 0x7a746d, o=L.body); L.det.poly([O + R * (g * .24 + x) + UP * (7.62 + y) + D * .74 for x, y in ((-.09, -.06), (.09, -.06), (.09, .06), (-.09, .06))], D, 0x1b1a19, 'flat')
    L.bar(O + R * 1.95 + UP * .2 + D * .75, O + R * 1.95 + UP * 5.2 + D * .75, .34, 0x6f6a63, 'concrete', o=L.body)
    return L

def marjaplatvorm():
    # Maarjamäe: the edges of the plaza over Pirita tee's slope (a concrete parapet that rises into the two stands, hanging over the grass) and, across the road, the two
    # concrete platforms on the shore with their ends turned up. Plans off the 2023 orthophoto, heights off the 1 m lidar, looks after ERR's photographs (2024)
    CO, DC = 0x9c978c, 0x7f7b72; L = LM('marjaplatvorm', grow([(3975, -2180), (3976, -2180), (3976, -2179)], 1), None); L.nocut = True
    up = lambda q: (lambda n: n / (np.linalg.norm(n) or 1))(np.cross(q[1] - q[0], q[3] - q[0]))
    def face(q, out, col=CO, kind='concrete'): n = up(q); n *= np.sign(n @ np.array(out, float)) or 1; L.body.poly(q, n, col, kind)
    # x, z, top, underside, the ground 1 m outside; from the north tip to the south one
    W = [(3999.0, -2194.2, 16.0, 9.2, 4.6), (3996.6, -2188.7, 13.6, 8.8, 4.2), (3994.0, -2182.8, 11.9, 8.5, 4.4), (3989.8, -2172.9, 11.85, 8.4, 4.2), (3985.6, -2162.8, 11.85, 8.4, 4.5), (3983.6, -2157.8, 12.3, 8.5, 4.8), (3980.6, -2150.3, 16.0, 9.3, 4.6)]
    o = np.array([-.92, 0, .39]); inn = -o
    for a, b in zip(W, W[1:]):
        A, B = np.array([a[0], 0, a[1]]), np.array([b[0], 0, b[1]])
        face([A + UP * a[3] + o * .1, B + UP * b[3] + o * .1, B + UP * b[2] + o * .55, A + UP * a[2] + o * .55], o)                               # the leaning front
        face([A + UP * a[2] + o * .55, B + UP * b[2] + o * .55, B + UP * b[2] + inn * .35, A + UP * a[2] + inn * .35], UP); face([A + UP * 10.9 + inn * .35, B + UP * 10.9 + inn * .35, B + UP * b[2] + inn * .35, A + UP * a[2] + inn * .35], inn)
        face([A + UP * a[3] + o * .1, B + UP * b[3] + o * .1, B + UP * (b[3] - .35) + inn * 9, A + UP * (a[3] - .35) + inn * 9], -UP, DC)          # the underside, back into the slope
        face([A + UP * (a[4] - .6) + o * 1.6, B + UP * (b[4] - .6) + o * 1.6, B + UP * b[3] + inn * 8.6, A + UP * a[3] + inn * 8.6], UP, 0x465f2b, 'grass')
    def flank(P, Y, G, out):  # a stand's outer wall
        for (a, b), (y0, y1), (g0, g1) in zip(zip(P, P[1:]), zip(Y, Y[1:]), zip(G, G[1:])):
            A, B = v3(a, 0), v3(b, 0); out3 = v3(out, 0); face([A + UP * g0, B + UP * g1, B + UP * y1, A + UP * y0], out3); face([A + UP * y0, B + UP * y1, B + UP * y1 - out3 * .7, A + UP * y0 - out3 * .7], UP); face([A + UP * (y0 - 1.2) - out3 * .7, B + UP * (y1 - 1.2) - out3 * .7, B + UP * y1 - out3 * .7, A + UP * y0 - out3 * .7], -out3)
    flank([(3999.0, -2194.2), (4004, -2189.5), (4012, -2181.4), (4022, -2170.6), (4031.6, -2160.2)], [16.0, 16.05, 15.7, 15.8, 15.9], [4.2, 6.5, 11, 12, 12], (.73, -.68))
    flank([(3980.6, -2150.3), (3987, -2145.4), (3995, -2138.6), (4005, -2130), (4015, -2121.2)], [16.0, 16.05, 15.7, 15.9, 15.4], [4.4, 7.5, 11.5, 13.5, 13.9], (-.66, .75))
    # the shore: s along the slab, its four corners; h( t ) = how high the top lies along it
    def slab(w0, w1, e1, e0, H):
        c = lambda t, u, y: v3((np.array(w0) * (1 - t) + np.array(w1) * t) * (1 - u) + (np.array(e0) * (1 - t) + np.array(e1) * t) * u, y); f = lambda t: float(np.interp(t, *zip(*H))); T = [t for t, _ in H]; m = c(.5, .5, 0)
        for a, b in zip(T, T[1:]):
            face([c(a, 0, f(a)), c(b, 0, f(b)), c(b, 1, f(b)), c(a, 1, f(a))], UP, 0xa8a296); face([c(a, 0, f(a) - 1), c(b, 0, f(b) - 1), c(b, 1, f(b) - 1), c(a, 1, f(a) - 1)], -UP, DC)
            for u in (0, 1): face([c(a, u, f(a) - 1.05), c(b, u, f(b) - 1.05), c(b, u, f(b) + .12), c(a, u, f(a) + .12)], c(.5, u, 0) - m)
        for t in (0, 1): face([c(t, 0, f(t) - 1), c(t, 1, f(t) - 1), c(t, 1, f(t)), c(t, 0, f(t))], c(t, .5, 0) - m)
        for a, b in ((.2, .42), (.6, .82)): L.prism([c(a, .28, 0)[[0, 2]], c(b, .28, 0)[[0, 2]], c(b, .74, 0)[[0, 2]], c(a, .74, 0)[[0, 2]]], .6, 4.3, DC, 'concrete')
    slab((3930.2, -2230.8), (3939.4, -2253.9), (3945.5, -2248.4), (3935.9, -2224.9), [(0, 7.4), (.16, 5.25), (.82, 5.25), (1, 7.2)]); slab((3920.3, -2208.6), (3929.3, -2229.8), (3934.9, -2223.9), (3926.2, -2202.6), [(0, 7.7), (.18, 5.25), (.88, 5.25), (1, 6.3)])
    return L

def eestilipud():
    # the car park of the memorial to the victims of communism: Estonian flags on the island in the middle (number and places a guess: the orthophoto shows a row of shadows there)
    L = LM('eestilipud', grow([(4138, -2294), (4139, -2294), (4139, -2293)], 1), None); L.nocut = True
    for i in range(7):
        x, z, g = 4126 + 4 * i, -2294.6 + .12 * i, 11.85 + .02 * i; L.turn((x, g - .2, z), [(.09, 0), (.05, 9.4)], 8, 0xf0f1ef, 'metal', o=L.body); L.turn((x, g + 9.2, z), [(0, 0), (.11, .1), (0, .22)], 8, 0xd9b25e, 'metal'); L.turn((x, g - .1, z), [(.3, 0), (.3, .25), (.12, .3)], 10, 0x9a9c9a, 'concrete')
        w = lambda s: .16 * math.sin(s * 3.2 + i) * s / 2.4; k = 7
        for j in range(3):
            for q in range(k):
                a, b = 2.4 * q / k, 2.4 * (q + 1) / k; y = g + 9 - .5 * j - 0; P = [np.array([x + .07 + a, y - .5 - a * .06, z + w(a)]), np.array([x + .07 + b, y - .5 - b * .06, z + w(b)]), np.array([x + .07 + b, y - b * .06, z + w(b)]), np.array([x + .07 + a, y - a * .06, z + w(a)])]; n = np.cross(P[1] - P[0], P[3] - P[0]); n /= np.linalg.norm(n); L.det.poly(P, n, (0x1f7fd1, 0x17181a, 0xf6f7f6)[j], 'flat')
    return L
def speedway():
    # Hipodroomi Speedway's buildings (Martin, 23 Dec 2026; the oval itself: scripts/tracks/speedway.py, src/speedway.js). Nothing like it stands there: the law here is a short oval's own look: a white
    # wall right at the outer edge, posts and cables of a catch fence leaning in over it, grass banks behind the banked bends, a grandstand at the finish, a scoring pylon in the infield.
    import json, os
    D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/speedway-data.json'))); P = np.array(D['P'], float); n = len(P)
    h = np.roll(P, -1, 0) - np.roll(P, 1, 0); h /= np.linalg.norm(h, axis=1)[:, None]; N = np.c_[-h[:, 1], h[:, 0]]; y = np.array(D['y']); sl = np.array(D['sl'])  # N: outwards
    L = LM('speedway', Polygon(P + N * 8), None); L.nocut = True; o, q = L.body, L.det
    def at(i, e, h=0): i %= n; return v3(P[i] + N[i] * (7 + e), y[i] - sl[i] * 7 + h)          # e metres outside the asphalt's edge, h over it
    GAP = [(80, 96)]; gap = lambda i: any(a <= i % n < b for a, b in GAP)         # the one way in, by the grandstand's south end (Martin, 23 Dec 2026: from the spectators' side, shut towards the trolley park)
    WALL, BLUE, TQ = 0xe9eae6, 0x1c4f9c, 0x17b8b0
    for i in range(0, n, 4):
        j = i + 4
        if gap(i) or gap(j - 1): continue
        nn = (v3(N[i], 0) + v3(N[j % n], 0)) / 2; nn /= np.linalg.norm(nn); A, B = (lambda e, h, i=i: at(i, e, h)), (lambda e, h, j=j: at(j, e, h))
        o.poly([A(.25, -.4), B(.25, -.4), B(.25, 1.05), A(.25, 1.05)], -nn, WALL, 'concrete'); o.poly([A(.25, 1.05), B(.25, 1.05), B(.5, 1.05), A(.5, 1.05)], UP, WALL, 'concrete')
        c = BLUE if (i // 20) % 2 else TQ; q.poly([A(.235, .78), B(.235, .78), B(.235, .98), A(.235, .98)], -nn, c, 'flat')
        bk = max(0, -sl[i]) * 14; up = 1.05 if bk < .25 else 0
        if bk < .25: o.poly([A(.5, -.6), B(.5, -.6), B(.5, 1.05), A(.5, 1.05)], nn, WALL, 'concrete')
        else:  # the bank's grass back, down to the ground
            w = 1.2 + 2 * bk; w2 = 1.2 + 2 * max(0, -sl[j % n]) * 14
            o.poly([A(.5, 0), B(.5, 0), B(.5, 1.05), A(.5, 1.05)], nn, WALL, 'concrete'); o.poly([A(.5, .02), B(.5, .02), B(1.1, .02), A(1.1, .02)], UP, 0x55752f, 'flat')
            o.poly([A(1.1, .02), B(1.1, .02), at(j, 1.1 + w2, max(0, -sl[j % n]) * -14 - .45), at(i, 1.1 + w, -bk - .45)], (nn * .45 + UP) / np.linalg.norm(nn * .45 + UP), 0x4f6d2c, 'flat')
        # the catch fence: a post every 4 m, leaning in at the top, six cables
        T = [(.38, 1.05), (.38, 3.3), (-.35, 4.1)]
        for (e0, h0), (e1, h1) in zip(T, T[1:]): L.bar(A(e0, h0), A(e1, h1), .07, 0x8d9498, 'metal', q)
        for e, hh in ((.38, 1.6), (.38, 2.15), (.38, 2.7), (.38, 3.25), (0, 3.7), (-.35, 4.1)): L.bar(A(e, hh), B(e, hh), .02, 0x9aa1a5, 'metal', q)
    for a, b in GAP:
        for i in (a - a % 4, b + -b % 4):
            for k in range(3): o.poly([at(i, .2, .35 * k), at(i, .55, .35 * k), at(i, .55, .35 * k + .35), at(i, .2, .35 * k + .35)], v3(h[i], 0) * (1 if i == a - a % 4 else -1), (0xc8242c, WALL)[k % 2], 'flat')
    # names on the wall, read from the track
    def name(i, t, H=.5):
        d, nn = v3(h[i], 0), v3(N[i], 0); label(q, lambda r, z: at(i, .225, .16 + z) - d * r, -nn, t, H, 0x17191b)
    for i in (20, 60, 450, 520, 560, 910, 960): name(i, ('HIPODROOMI SPEEDWAY', 'TALLINN RACING')[(i // 10) % 2])
    # the grandstand along the finish: ten rows on a steel frame, a roof on eight trusses
    c0 = 0; d, nn = v3(h[c0], 0), v3(N[c0], 0); O = v3(P[c0] + N[c0] * 7, y[c0]); f = lambda r, e, h: O + d * r + nn * e + UP * h; X, E0, R = 48, 4.2, 10
    box = lambda a, b, e0, e1, h0, h1, c, k='flat', o=o: [o.poly(p, m, c, k) for p, m in (([f(a, e0, h0), f(b, e0, h0), f(b, e0, h1), f(a, e0, h1)], -nn), ([f(a, e1, h0), f(b, e1, h0), f(b, e1, h1), f(a, e1, h1)], nn), ([f(a, e0, h1), f(b, e0, h1), f(b, e1, h1), f(a, e1, h1)], UP), ([f(a, e0, h0), f(a, e1, h0), f(a, e1, h1), f(a, e0, h1)], -d), ([f(b, e0, h0), f(b, e1, h0), f(b, e1, h1), f(b, e0, h1)], d), ([f(a, e0, h0), f(b, e0, h0), f(b, e1, h0), f(a, e1, h0)], -UP))]
    box(-X, X, E0 - .2, E0, -.4, 1.9, 0xb9bdbd, 'concrete')
    for k in range(R):
        e, z = E0 + k * .85, 1.1 + k * .48; o.poly([f(-X, e, z), f(X, e, z), f(X, e + .85, z), f(-X, e + .85, z)], UP, 0xaeb2b2, 'concrete'); o.poly([f(-X, e, z - .48), f(X, e, z - .48), f(X, e, z), f(-X, e, z)], -nn, 0x9da2a2, 'concrete')
        for m in range(8):  # blocks of seats in Estonia's colours, with aisles between them
            a = -X + 12 * m + .6; box(a, a + 10.8, e + .42, e + .5, z + .1, z + .82, (0x1f7fd1, 0x26292d, 0xeff0ee)[(m + (k > 6)) % 3], 'flat', q); box(a, a + 10.8, e + .12, e + .5, z + .3, z + .38, (0x1f7fd1, 0x26292d, 0xeff0ee)[(m + (k > 6)) % 3], 'flat', q)
    e1, zt = E0 + R * .85, 1.1 + R * .48
    o.poly([f(-X, e1, -.4), f(X, e1, -.4), f(X, e1, zt + .8), f(-X, e1, zt + .8)], nn, 0x6f7a80, 'metal')
    for g in (-1, 1): o.poly([f(g * X, E0, -.4), f(g * X, e1, -.4), f(g * X, e1, zt + .8), f(g * X, e1 - .3, zt), f(g * X, E0, 1.1)], d * g, 0x6f7a80, 'metal')
    zr = zt + 4.2
    for k in range(9):
        r = -X + 12 * k; r = min(max(r, -X + .3), X - .3); box(r - .15, r + .15, e1 - .1, e1 + .2, -.4, zr, 0xe6e8e7, 'metal'); L.bar(f(r, e1, zr), f(r, E0 + .5, zr + 1.1), .22, 0xe6e8e7, 'metal', q); L.bar(f(r, e1, zr - 1.6), f(r, E0 + 4.2, zr + .55), .12, 0xe6e8e7, 'metal', q)
    for s, g, c in ((.0, 1, 0xd8dcdb), (-.14, -1, 0xeceeed)): o.poly([f(-X - .6, e1 + .6, zr + s), f(X + .6, e1 + .6, zr + s), f(X + .6, E0, zr + 1.25 + s), f(-X - .6, E0, zr + 1.25 + s)], UP * g, c, 'metal')
    box(-X - .6, X + .6, E0 - .1, E0, zr + .75, zr + 2.1, BLUE, 'flat'); label(q, lambda r, z: f(-r, E0 - .13, zr + 1.0 + z), -nn, 'HIPODROOMI SPEEDWAY', .85, 0xf4f5f3)
    # the arch over the way in, at the street: two posts and a board, read from the street
    A0, A1 = np.array([-2022., 660.5]), np.array([-2015., 659.8]); u = (A1 - A0) / np.linalg.norm(A1 - A0); m = np.array([-u[1], u[0]]); G = lambda r, e, h: v3(A1 + m * r + u * e, 5.55 + h); du, dm = v3(u, 0), v3(m, 0)
    for g in (-1, 1):
        for k in range(4):
            a = [(-.25, -.25), (.25, -.25), (.25, .25), (-.25, .25)]; (r0, e0), (r1, e1) = a[k], a[(k + 1) % 4]; nm = [-du, dm, du, -dm][k]; o.poly([G(g * 5.6 + r0, e0, -.6), G(g * 5.6 + r1, e1, -.6), G(g * 5.6 + r1, e1, 6.6), G(g * 5.6 + r0, e0, 6.6)], nm, WALL, 'metal')
    for s, nm in ((-1, -du), (1, du)):
        o.poly([G(-6.1, s * .3, 5.1), G(6.1, s * .3, 5.1), G(6.1, s * .3, 7.0), G(-6.1, s * .3, 7.0)], nm, BLUE, 'flat'); sg = s
        label(q, lambda r, z: G(-r * sg, s * .33, 6.0 + z), nm, 'HIPODROOMI SPEEDWAY', .62, 0xf4f5f3); label(q, lambda r, z: G(-r * sg, s * .33, 5.35 + z), nm, 'SISSESÕIT' if s < 0 else 'HEAD TEED', .4, 0xffc52e)
    for hh, nm in ((7.0, UP), (5.1, -UP)): o.poly([G(-6.1, -.3, hh), G(6.1, -.3, hh), G(6.1, .3, hh), G(-6.1, .3, hh)], nm, BLUE, 'flat')
    # the scoring pylon in the infield, the start line's gantry board beside it
    e = -26; box(-1.3, 1.3, e - 1.3, e + 1.3, -.5, 14, 0x1d2023, 'metal'); box(-1.55, 1.55, e - 1.55, e + 1.55, 14, 16.4, TQ, 'flat')
    for g, m in ((1, nn), (-1, -nn)):
        for k in range(10): label(q, lambda r, z, k=k: f(r * g * 1, e + g * 1.33, 12.5 - k * 1.2 + z), m, str(k + 1), .82, 0xffc52e)
        label(q, lambda r, z: f(r * g, e + g * 1.58, 14.8 + z), m, 'TLN', .9, 0x101214)
    return L
ALL = dict(speedway=speedway, bussijaam2=bussijaam2, elron=elron, trammid=trammid, trollid=trollid, viru=viru, olympia=olympia, turg=turg, toll=toll, vanapagan=vanapagan, marjaplatvorm=marjaplatvorm, eestilipud=eestilipud)
