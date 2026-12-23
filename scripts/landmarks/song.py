# Tallinna laululava (Alar Kotli, 1960) and its two towers, from nothing. The stage in its own axes: s along the chord between the arch's feet (+ = south), m towards the
# field, y over the sea. Shape: a sheet hung between two arches (a saddle: it sags from front to back and rises over the middle). Arches, stand and walls are fitted to the
# 1 m lidar (sheet 589545) and the 2023 orthophoto; counts and sizes after the building's own description: front arch a 2 m steel tube, 73 m span; 42 steps, six stairs,
# four ways in at the foot and a double one at step 24; fire tower 42 m. Looks after photographs (Commons).
import math, numpy as np, shapely
from shapely.geometry import Polygon, LineString
from build import LM
O = np.array([3755.5, -924.]); D = np.array([-.383, .924]); N = np.array([.924, .383]); UP = np.array([0, 1., 0])
def P(s, m, y): q = O + D * s + N * m; return np.array([q[0], y, q[1]])
def V(s, m, y=0): q = D * s + N * m; v = np.array([q[0], y, q[1]], float); return v / np.linalg.norm(v)
WH, CO, LS, GL, WD, RF, DK = 0xf1f1ec, 0xd9dad6, 0xaaa597, 0x2c3a44, 0xa0755a, 0xa9b7c2, 0x2b3036
front = lambda s: (14.2 - .0116 * s * s, 43.3 - .0172 * s * s)          # the middle of the tube
back = lambda s: (-20.7 + .0118 * s * s, 28.8 - .0040 * s * s)          # the rear arch's outer edge
R0 = 89.; MC = 17.6 + R0; PITCH = .87; rake = lambda b: 12.0 + .27 * b + .0028 * b * b
def backn(s): k = .0236 * s; L = math.hypot(1, k); return np.array([k / L, -1 / L])   # out of the rear arch, in ( s, m )
def off(s, d): m, y = back(s); n = backn(s); return s - n[0] * d, m - n[1] * d        # d metres in from its outer edge
W0, W1, W2 = (38.2, .6), (51.9, 31.), (56., 39.6)                          # the side wall: from the foot to its end, the beam on to the tower
E0 = 34.4
def stage():
    hull = [P(*q, 0)[[0, 2]] for q in [(s, back(s)[0] - 1.2) for s in range(-36, 37, 4)] + [(47.5, -2.5), (47.5, 1.5), (53.4, 32), (53.4, 36), (40, 28), (20, 21), (0, 18.4), (-20, 21), (-40, 28), (-53.4, 36), (-53.4, 32), (-47.5, 1.5), (-47.5, -2.5)]]
    L = LM('laululava', Polygon(hull), None, foot=30); b, d = L.body, L.det
    # ---- the front arch: the tube, its walkway, the cable heads
    SS = np.linspace(-E0, E0, 37); C = [P(s, *front(s)) for s in SS]; ring = []
    for i, c in enumerate(C):
        t = C[min(i + 1, 36)] - C[max(i - 1, 0)]; t /= np.linalg.norm(t); u = np.cross(t, V(0, 1)); u /= np.linalg.norm(u); v = np.cross(u, t); ring.append((c, t, u, v))
    nk = 12; pt = lambda i, k: ring[i][0] + ring[i][2] * math.cos(2 * math.pi * k / nk) + ring[i][3] * math.sin(2 * math.pi * k / nk)
    for i in range(36):
        for k in range(nk):
            q = [pt(i, k), pt(i + 1, k), pt(i + 1, k + 1), pt(i, k + 1)]; b.poly(q, (np.mean(q, 0) - (C[i] + C[i + 1]) / 2) / .97, WH, 'plaster')
    sgn = 1 if ring[18][2][1] > 0 else -1; top = lambda i: ring[i][0] + ring[i][2] * sgn
    for i in range(2, 35):
        n = ring[i][2] * sgn
        for h in (.55, 1.0):
            if i < 34: L.bar(top(i) + n * h, top(i + 1) + ring[i + 1][2] * sgn * h, .07, DK)
        L.bar(top(i), top(i) + n * 1.0, .07, DK)
        if i % 3 == 0: f = (n * .5 + V(0, 1) * .87); L.bar(ring[i][0] + f * .85, ring[i][0] + f * 1.3, .75, WH, 'plaster')
    # ---- the sheet between the arches: metal above, boards below, both one skin so nothing shows through
    ns, nt = 44, 12; S = np.linspace(-E0, E0, ns + 1); grid = {}
    for i, s in enumerate(S):
        a = np.array([*off(s, 1.0), back(s)[1] + .05]); fm, fy = front(s); e = np.array([s, fm - .55, fy - .25])
        for j in range(nt + 1): t = j / nt; q = a + (e - a) * t; q[2] = a[2] + (e[2] - a[2]) * t ** 1.95; grid[i, j] = P(q[0], q[1], q[2])
    for i in range(ns):
        for j in range(nt):
            q = [grid[i, j], grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]]; n = np.cross(q[1] - q[0], q[3] - q[0]) + np.cross(q[3] - q[2], q[1] - q[2]); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n
            b.poly([p + UP * .22 for p in q], n, RF, 'metal'); b.poly([p - UP * .12 for p in q], -n, WD, 'flat')
    for i in range(2, ns - 1, 2):  # the cable net under the boards
        for j in range(nt): L.bar(grid[i, j] - UP * .17, grid[i, j + 1] - UP * .17, .1, 0x4a2c22)
    for j in range(2, nt, 2):
        for i in range(ns): L.bar(grid[i, j] - UP * .17, grid[i + 1, j] - UP * .17, .1, 0x4a2c22)
    # ---- the rear arch: a white beam, its high fascia outside, the parapet over the stand's top step inside
    T = np.linspace(-E0, E0, 41); at = lambda s, d_, y: P(*off(s, d_), y)
    for s, t in zip(T, T[1:]):
        y0, y1 = back(s)[1], back(t)[1]; m = (s + t) / 2; o = backn(m); out = V(o[0], o[1])
        for A, B, n, c in (((0, -2.7), (0, .35), out, WH), ((0, .35), (1.5, .35), UP, WH), ((1.5, .35), (1.5, -.5), -out, WH), ((0, -2.7), (1.3, -2.7), -UP, CO)):
            b.poly([at(s, A[0], y0 + A[1]), at(t, A[0], y1 + A[1]), at(t, B[0], y1 + B[1]), at(s, B[0], y0 + B[1])], n, c, 'plaster')
        g = lambda q: rake(math.hypot(off(q, 2.2)[0], MC - off(q, 2.2)[1]) - R0) - .8
        b.poly([at(s, 2.2, g(s)), at(t, 2.2, g(t)), at(t, 2.2, y1 + .05), at(s, 2.2, y0 + .05)], -out, WH, 'plaster')
    # ---- behind: the ground floor of limestone, a white slab, eleven tall windows between white piers
    B = np.linspace(-33.4, 33.4, 12)
    for i, (s, t) in enumerate(zip(B, B[1:])):
        for q, r in ((s, (s + t) / 2), ((s + t) / 2, t)):
            o = backn((q + r) / 2); out = V(o[0], o[1]); f = lambda dd, y, z=None: [at(q, dd, y), at(r, dd, y), at(r, dd, z[1]), at(q, dd, z[0])]
            yq, yr = back(q)[1] - 2.7, back(r)[1] - 2.7
            b.poly(f(1.3, 10.3, (15, 15)), out, LS, 'stone'); b.poly(f(1.2, 15.4, (yq, yr)), out, GL, 'glass')
            b.poly(f(.6, 14.9, (15.4, 15.4)), out, WH, 'plaster'); b.poly([at(q, .6, 15.4), at(r, .6, 15.4), at(r, 1.3, 15.4), at(q, 1.3, 15.4)], UP, CO, 'concrete'); b.poly([at(q, .6, 14.9), at(r, .6, 14.9), at(r, 1.4, 14.9), at(q, 1.4, 14.9)], -UP, CO, 'concrete')
            for y in np.arange(16.8, max(yq, yr), 1.45):
                if y < min(yq, yr): L.bar(at(q, 1.16, y), at(r, 1.16, y), .08, WH)
            for k in range(1, 3): u = q + (r - q) * k / 3 if r != t or k < 3 else q; L.bar(at(u, 1.14, 15.4), at(u, 1.14, back(u)[1] - 2.7), .09, WH)
            if 2 <= i <= 8:
                a0, a1 = (q + (r - q) * .3, r) if q == s else (q, q + (r - q) * .7); d.poly([at(a0, 1.22, 11.2), at(a1, 1.22, 11.2), at(a1, 1.22, 14.1), at(a0, 1.22, 14.1)], out, GL, 'glass'); L.bar(at(a0, 1.2, 11.2), at(a0, 1.2, 14.1), .12, WH); L.bar(at(a1, 1.2, 11.2), at(a1, 1.2, 14.1), .12, WH); L.bar(at(a0, 1.2, 14.1), at(a1, 1.2, 14.1), .12, WH)
    for s in B: b0 = off(s, .95); L.bar(P(*b0, 10.4), P(*b0, back(s)[1] - 2.6), .62, WH, 'plaster', o=b)
    # ---- the feet: both arches run into one block of concrete that goes on down to the ground behind the stand
    for g in (-1, 1):
        F = [(33.6, -7.5, 1.9, 18.5, 24.9), (36.4, -5.4, 1.7, 17, 22.9), (38.8, -3.6, 1.5, 10.5, 20.9), (46.8, -1.6, .7, 10.5, 11.2)]; c = lambda f: [P(g * f[0], f[1], f[3]), P(g * f[0], f[2], f[3]), P(g * f[0], f[2], f[4]), P(g * f[0], f[1], f[4])]
        for f, h in zip(F, F[1:]):
            a, e = c(f), c(h)
            for k, n in ((0, None), (1, V(0, 1)), (2, V(g * .7, 0, .7)), (3, V(0, -1))):
                if k: b.poly([a[k], a[(k + 1) % 4], e[(k + 1) % 4], e[k]], n, WH, 'plaster')
        b.poly(c(F[0]), V(-g, 0), WH, 'plaster'); b.poly(c(F[-1]), V(g, 0), WH, 'plaster')
        e0 = off(33.4, 1.3); L.prism([P(g * q[0], q[1], 0)[[0, 2]] for q in ((e0[0], e0[1]), (38.2, .2), (38.2, .9), (e0[0], e0[1] + 1.2))], 10.3, 20.5, LS, 'stone')  # closes the stand's back corner
        # the side wall of limestone, the white beam on it, on over the gate to the tower
        u = np.array(W1) - W0; u /= np.linalg.norm(u); v = np.array([u[1], -u[0]]); Q = lambda t, e: (lambda q: (g * q[0], q[1]))(np.array(W0) + u * t + v * e); ln = np.linalg.norm(np.array(W1) - W0); lt = np.linalg.norm(np.array(W2) - W0)
        bt = lambda t: 20.9 if t < 6 else 19.6 - .035 * (t - 6)
        L.prism([P(*Q(*q), 0)[[0, 2]] for q in ((0, 0), (6, 0), (6, .7), (0, .7))], 10.3, 19.2, LS, 'stone'); L.prism([P(*Q(*q), 0)[[0, 2]] for q in ((6, 0), (ln, 0), (ln, .7), (6, .7))], 10.3, 17.9, LS, 'stone')
        for t0, t1 in ((0, 6), (6, lt)):
            for e, n in ((-.12, -1), (.95, 1)):
                q = [P(*Q(t0, e), bt(t0 + .01) - 2.1), P(*Q(t1, e), bt(t1 - .01) - 2.1), P(*Q(t1, e), bt(t1 - .01)), P(*Q(t0, e), bt(t0 + .01))]; w = v * n; b.poly(q, V(g * w[0], w[1]), WH, 'plaster')
            for hh, n in ((0, 1), (-2.1, -1)): b.poly([P(*Q(t0, -.12), bt(t0 + .01) + hh), P(*Q(t1, -.12), bt(t1 - .01) + hh), P(*Q(t1, .95), bt(t1 - .01) + hh), P(*Q(t0, .95), bt(t0 + .01) + hh)], UP * n, WH, 'plaster')
        b.poly([P(*Q(lt, -.12), bt(lt) - 2.1), P(*Q(lt, .95), bt(lt) - 2.1), P(*Q(lt, .95), bt(lt)), P(*Q(lt, -.12), bt(lt))], V(g * u[0], u[1]), WH, 'plaster')
        w = u; b.poly([P(*Q(6, -.12), 18), P(*Q(6, .95), 18), P(*Q(6, .95), 20.9), P(*Q(6, -.12), 20.9)], V(g * w[0], w[1]), WH, 'plaster')
        L.prism([P(*Q(*q), 0)[[0, 2]] for q in ((ln - .8, -.2), (ln, -.2), (ln, .9), (ln - .8, .9))], 10.3, 17.6, LS, 'stone')
        yb = lambda t: rake(max(0, math.hypot(Q(t, 0)[0], MC - Q(t, 0)[1]) - R0)); K = np.linspace(0, ln, 9)  # the white string along the steps' ends
        for t0, t1 in zip(K, K[1:]):
            f = lambda t, e, h: P(*Q(t, e), yb(t) + h); n = V(-g * v[0], -v[1]); b.poly([f(t0, -.62, -.5), f(t1, -.62, -.5), f(t1, -.62, .62), f(t0, -.62, .62)], n, WH, 'plaster'); b.poly([f(t0, -.62, .62), f(t1, -.62, .62), f(t1, 0, .62), f(t0, 0, .62)], UP, WH, 'plaster')
        b.poly([P(*Q(ln, -.62), 10.5), P(*Q(ln, 0), 10.5), P(*Q(ln, 0), yb(ln) + .62), P(*Q(ln, -.62), yb(ln) + .62)], V(g * u[0], u[1]), WH, 'plaster')
    # ---- the stand
    inner = [off(s, 2.2) for s in np.linspace(-33.8, 33.8, 31)]; reg = Polygon([(-52.6, 32.6), (-W0[0], W0[1])] + inner + [(W0[0], W0[1]), (52.6, 32.6), (52.6, 60), (-52.6, 60)]).buffer(0)
    arc = lambda r, n=60, a=.66: [(r * math.sin(q), MC - r * math.cos(q)) for q in np.linspace(-a, a, n + 1)]
    rad = lambda A, b0, b1, w: [((R0 + bb) * math.sin(A) + e * math.cos(A), MC - (R0 + bb) * math.cos(A) + e * math.sin(A)) for bb, e in ((b0, -w), (b0, w), (b1, w), (b1, -w))]
    DOOR = [math.asin(q / R0) for q in (-29, -9.3, 9.3, 29)]; slot = shapely.unary_union([Polygon(rad(A, -1, 6.4, 1.35)) for A in DOOR]); H = lambda i: rake((i + 1) * PITCH)
    def ribs(g_): return [] if g_.is_empty else [x for x in getattr(g_, 'geoms', [g_]) if x.geom_type in ('LineString', 'Polygon')]
    for i in range(43):
        r = R0 + i * PITCH; y0 = 10.8 if i == 0 else H(i - 1); y1 = H(i); free = reg.difference(slot) if i < 9 else reg
        for l in ribs(LineString(arc(r)).intersection(free)):
            q = list(l.coords)
            for a, e in zip(q, q[1:]): mid = ((a[0] + e[0]) / 2, (a[1] + e[1]) / 2); b.poly([P(*a, y0), P(*e, y0), P(*e, y1), P(*a, y1)], V(-mid[0], MC - mid[1]), 0xcfd1ce, 'concrete')
        for g_ in ribs(Polygon(arc(r) + arc(r + PITCH)[::-1]).intersection(free)):
            for t in shapely.constrained_delaunay_triangles(g_).geoms: b.tri(*[P(*c, y1) for c in list(t.exterior.coords)[:3]], UP, 0xe4e5e1, 'concrete')
    for A in DOOR + [math.asin(-46 / 100), math.asin(46 / 100)]:  # six stairs: a half step on every step
        for i in range(9 if abs(A) < .4 else 14, 41):
            q = rad(A, i * PITCH, i * PITCH + .43, .75)
            if not reg.contains(Polygon(q)): continue
            y = H(i); h = (H(i + 1) - y) / 2; d.poly([P(*c, y + h) for c in q], UP, 0xf0f0ec, 'concrete'); d.poly([P(*q[0], y), P(*q[1], y), P(*q[1], y + h), P(*q[0], y + h)], V(-math.sin(A), math.cos(A)), 0xb4b6b3, 'concrete')
    for A in DOOR:  # the four ways in: a cutting with white cheeks, dark copings, rails, a dark door at its end
        for e in (-1, 1):
            for w0, w1 in ((1.05, 1.35),):
                q = [((R0 + bb) * math.sin(A) + e * w * math.cos(A), MC - (R0 + bb) * math.cos(A) + e * w * math.sin(A)) for bb, w in ((-.5, w0), (-.5, w1), (6.4, w1), (6.4, w0))]; yy = [12.5, 12.5, 15.3, 15.3]; side = V(e * math.cos(A), e * math.sin(A))
                b.poly([P(*q[0], 11), P(*q[3], 11), P(*q[3], yy[3]), P(*q[0], yy[0])], -side, WH, 'plaster'); b.poly([P(*q[1], 11), P(*q[2], 11), P(*q[2], yy[2]), P(*q[1], yy[1])], side, WH, 'plaster'); b.poly([P(*q[0], 11), P(*q[1], 11), P(*q[1], 12.5), P(*q[0], 12.5)], V(-math.sin(A), math.cos(A)), WH, 'plaster'); b.poly([P(*c, y + .02) for c, y in zip(q, yy)], UP, 0x4a4e52, 'concrete')
                m0, m1 = (np.array(q[0]) + q[1]) / 2, (np.array(q[2]) + q[3]) / 2
                for h in (.5, .95): L.bar(P(*m0, 12.5 + h), P(*m1, 15.3 + h), .06, 0xe8e8e4)
                for k in range(5): c = m0 + (m1 - m0) * k / 4; y = 12.5 + 2.8 * k / 4; L.bar(P(*c, y), P(*c, y + .95), .06, 0xe8e8e4)
        q = rad(A, 6.4, 6.6, 1.35); n = V(-math.sin(A), math.cos(A)); L.prism([P(*c, 0)[[0, 2]] for c in q], 11, 15.3, WH, 'plaster', top=(WH, 'plaster')); q = rad(A, 6.36, 6.5, .85); d.poly([P(*q[0], 12), P(*q[1], 12), P(*q[1], 14.1), P(*q[0], 14.1)], n, 0x23282c, 'flat')
        q = rad(A, -.5, 6.4, 1.05); b.poly([P(*c, 12.12) for c in q], UP, 0x9a9c9a, 'concrete')
    q = rad(0, 20, 24.4, 2.9); y0, y1 = 18, rake(24.4) + .55; n = V(0, 1)  # the double one at step 24
    L.prism([P(*c, 0)[[0, 2]] for c in q], y0, y1, WH, 'plaster', top=(WH, 'plaster'))
    for e in (-1.35, 1.35): d.poly([P(e - 1.1, 17.6 - 20 + .05, rake(20) + .25), P(e + 1.1, 17.6 - 20 + .05, rake(20) + .25), P(e + 1.1, 17.6 - 20 + .05, y1 - .35), P(e - 1.1, 17.6 - 20 + .05, y1 - .35)], n, 0x20262b, 'glass')
    return L

def flag(L, c, y, h, w=3.6, along=(.8, .6)):  # a mast from y, h high, the Estonian flag at its top: two-sided, a little swell
    c = np.array(c, float); L.turn((c[0], 0, c[1]), [(.09, y), (.05, y + h), (0, y + h + .1)], 6, 0xf2f2f0, 'flat'); u = np.array([along[0], 0, along[1]]); u /= np.linalg.norm(u); n = np.array([-u[2], 0, u[0]]); H = w * 7 / 11; k = 6
    f = lambda x, z: np.array([c[0], y + h - .15 - z, c[1]]) + u * x + n * (.16 * math.sin(x * 2.1) * x / w) - UP * (.1 * x / w)
    for j, col in enumerate((0x1f73d1, 0x111315, 0xf6f6f4)):
        for i in range(k): a, b = w * i / k, w * (i + 1) / k; z0, z1 = H * j / 3, H * (j + 1) / 3; L.det.poly([f(a, z1), f(b, z1), f(b, z0), f(a, z0)], n, col, 'flat')

def firetower():
    x0, x1, z0, z1 = 3813.1, 3818.1, -965., -958.6; G = 10.6
    L = LM('tuletorn', Polygon([(x0 - .5, z0 - .5), (x1 + .5, z0 - .5), (x1 + .5, z1 + 1), (x0 - .5, z1 + 1)]), None, foot=8); box = lambda a, b, c, d_: [(a, c), (b, c), (b, d_), (a, d_)]; zc = -960.9
    L.prism(box(x0, x1, z0, zc), G, 49.6, LS, 'stone', top=(CO, 'concrete'))                                  # the limestone shaft
    L.prism(box(x0 + .35, x1 - .35, zc, z1 - .55), G, 50.4, 0xdfe0dc, 'plaster')                               # the stair behind its glass, to the south
    L.prism(box(x0 - .1, x1 + .1, zc + .1, z1 + .9), G, 12.4, WH, 'plaster', top=(WH, 'plaster'))
    L.ray(); X = (x0 + x1) / 2; Z = (zc + z1 - .55) / 2; w = x1 - x0 - .7; dz = z1 - .55 - zc
    for i in range(8):  # landings: white balcony fronts, a strip of glass between each two
        y = 15.4 + i * 3.35; L.prism(box(x0 + .15, x1 - .15, zc + .15, z1 + .05), y, y + 1.15, WH, 'plaster', top=(WH, 'plaster'))
        for a, S, ww in ((0, X, w - .5), (90, -Z, dz - .35), (270, Z, dz - .35)): L.win(a, S, y - 2.1, ww, 1.95, bars=(3 if a == 0 else 2, 1), glass=GL, frame=WH, bar=WH)
    for a, S, ww in ((0, X, w - .3), (90, -Z, dz - .3), (270, Z, dz - .3)): L.win(a, S, 40.3, ww, 9.4, bars=(3 if a == 0 else 2, 7), glass=0x35505a, frame=WH, bar=WH)
    L.hole(0, X, 12.4, 1.1, 2.1, 'flat', 0x23282c)
    for y in (18, 25, 32, 39, 45): L.panel(270, zc - 1.2, y, .5, .5, 0x3a3a36, 'flat', d=.04); L.panel(180, -X + .9, y, .5, .5, 0x3a3a36, 'flat', d=.04)
    L.prism(box(x0 + .3, x1 - .3, z0 + .5, z1 - .8), 49.6, 51.3, 0x3a4a54, 'glass'); L.prism(box(x0 - .55, x1 + .55, z0 - .4, z1 + .2), 51.3, 51.75, WH, 'plaster', top=(CO, 'concrete'))  # the lookout under its slab
    r = box(x0 - .45, x1 + .45, z0 - .3, z1 + .1)
    for i in range(4):
        a, b = np.array(r[i]), np.array(r[(i + 1) % 4]); k = max(2, round(np.linalg.norm(b - a) / 1.1))
        for h in (.45, .8, 1.15): L.bar((a[0], 51.75 + h, a[1]), (b[0], 51.75 + h, b[1]), .06, WH)
        for j in range(k): c = a + (b - a) * j / k; L.bar((c[0], 51.75, c[1]), (c[0], 52.9, c[1]), .07, WH)
    cx, cz = X, -962.6
    for a in range(4): L.bar((cx + .8 * math.cos(a * math.pi / 2 + .78), 51.7, cz + .8 * math.sin(a * math.pi / 2 + .78)), (cx + .55 * math.cos(a * math.pi / 2 + .78), 53.5, cz + .55 * math.sin(a * math.pi / 2 + .78)), .22, WH)
    L.turn((cx, 0, cz), [(.45, 53.3), (.7, 53.5), (1.65, 54.2), (1.65, 54.35), (1.4, 54.3), (.3, 53.75), (0, 53.75)], 14, 0x35302c, 'flat')
    flag(L, (x1 - .5, z0 + .5), 51.7, 9.8, 4.4)
    return L

def radiotower():
    q = np.array([[3778.4, -854.1], [3770.6, -862.2], [3766.2, -858.0], [3774.0, -849.9]]); u = q[0] - q[1]; ln = np.linalg.norm(u); u /= ln; v = np.array([u[1], -u[0]]); v = v if v @ (q[1] - q[2]) > 0 else -v; wd = np.linalg.norm(q[1] - q[2])
    A = lambda t, e: q[2] + u * t + v * e; box = lambda t0, t1, e0, e1: [A(t0, e0), A(t1, e0), A(t1, e1), A(t0, e1)]
    L = LM('raaditorn', Polygon([A(-.8, -2.2), A(ln + 5, -2.2), A(ln + 5, wd + 1.6), A(-.8, wd + 1.6)]), None, foot=9); G = 11.2
    L.prism(box(.2, ln - 2.4, .1, wd - 1.3), G, 22.1, LS, 'stone')                                                # the limestone core
    for i in range(3): y = 14.5 + i * 2.5; L.prism(box(0, ln - 2.7, 1.1, wd + .25), y, y + 2.42, WH, 'plaster', top=(CO, 'concrete'))   # three floors with a band of windows, out over the ground floor
    for i in range(4): y = 13.9 + i * 2.5; L.prism(box(ln - 3.2, ln + 1.9, -.2, wd - 1.6), y, y + 1.15, WH, 'plaster', top=(0x7d7f7e, 'concrete'))   # the balconies at the end
    L.prism(box(-.25, ln - 2.5, -.15, wd + .5), 22.05, 22.5, WH, 'plaster', top=(0x9a9c9a, 'concrete')); L.prism(box(2.2, 9.4, .9, 4.2), 22.5, 24.7, WH, 'plaster'); L.prism(box(1.5, 10.1, .3, 4.9), 24.7, 25.05, WH, 'plaster', top=(CO, 'concrete'))
    L.ray(); hd = lambda n: math.degrees(math.atan2(n[0], n[1])) % 360; S = lambda p, a: p[0] * math.cos(math.radians(a)) - p[1] * math.sin(math.radians(a)); a, e, k = hd(v), hd(u), hd(-u); bk = hd(-v)
    for i in range(3):
        y = 14.5 + i * 2.5; w = (ln - 2.7) / 5
        for j in range(5): L.win(a, S(A(w * (j + .5), wd), a), y + .95, w - .12, 1.3, bars=(2, 1), glass=0x38505a, frame=0xc9d0d4, bar=0xc9d0d4)
        for h in (e, k): L.win(h, S(A(5, wd - 1.4), h), y + .95, 2.9, 1.3, bars=(2, 1), glass=0x38505a, frame=0xc9d0d4, bar=0xc9d0d4)
        for t in (3, 7.5): L.win(bk, S(A(t, 0), bk), y + .7, 1.1, 1.2, bars=(1, 1), sill=WH)
    for t in (3.2, 5.8, 8.4): L.win(a, S(A(t, wd), a), 22.95, 1.8, 1.3, bars=(2, 1), glass=GL)
    L.hole(a, S(A(8.6, wd), a), 11.9, 1.2, 2.1, 'flat', 0x23282c)
    r = box(1.6, 10, .4, 4.8)
    for i in range(4):
        p, o = r[i], r[(i + 1) % 4]; c = max(2, round(np.linalg.norm(o - p) / 1.3))
        for h in (.5, 1.05): L.bar((p[0], 25.05 + h, p[1]), (o[0], 25.05 + h, o[1]), .06, WH)
        for j in range(c): m = p + (o - p) * j / c; L.bar((m[0], 25.05, m[1]), (m[0], 26.1, m[1]), .07, WH)
    for t in (3, 5.8, 8.6): m = A(t, 2.6); L.turn((m[0], 0, m[1]), [(.09, 25), (.05, 32.5), (0, 32.6)], 6, 0xf2f2f0, 'flat')
    return L

def vaana():
    # Vääna-Jõesuu's cable-stayed footbridge (1989, engineer Jaan Linno). One pylon of two 0.40 m tubes, 10.7 m, two steel plates between them; the 32.8 m deck, 2 m wide, hangs on three pairs
    # of stays at 6, 12 and 21 m; two back-stays to an anchor. Sizes: the bridge's own description (visitharku.com). Place and deck level: 2023 orthophoto, 1 m lidar. Colours: photographs
    a = np.array([-22489.3, 1398.6]); u = np.array([-19., -37]) / math.hypot(19, 37); v = np.array([-u[1], u[0]]); ln = 32.8; Y = 2.98; CR, BL, WDK = 0xe3d08a, 0x1f63a8, 0x9a9184
    L = LM('vaanasild', Polygon([tuple(a + u * t + v * s) for t, s in ((14, -1), (18, -1), (18, 1), (14, 1))]), None); L.nocut = True; Q = lambda t, s, y: np.array([*(a + u * t + v * s), y])[[0, 2, 1]]; U = np.array([u[0], 0, u[1]]); W = np.array([v[0], 0, v[1]])
    h = lambda t: Y + .12 * math.sin(math.pi * min(1, max(0, t / ln)))
    for i in range(82):  # planks across
        t, r = i * .4, i * .4 + .37; c = (WDK, 0xa39a8c, 0x8d8478, 0xaaa194)[i * 7 % 4]; L.body.poly([Q(t, -1, h(t)), Q(r, -1, h(r)), Q(r, 1, h(r)), Q(t, 1, h(t))], UP, c, 'flat')
    K = np.linspace(0, ln, 13)
    for t, r in zip(K, K[1:]):
        L.body.poly([Q(t, -1.05, h(t) - .5), Q(r, -1.05, h(r) - .5), Q(r, 1.05, h(r) - .5), Q(t, 1.05, h(t) - .5)], -UP, 0x5d564c, 'flat')
        for g in (-1, 1): L.body.poly([Q(t, g * 1.08, h(t) - .52), Q(r, g * 1.08, h(r) - .52), Q(r, g * 1.08, h(r) + .03), Q(t, g * 1.08, h(t) + .03)], W * g, CR, 'plaster')
    def rail(t0, t1, w0, w1, y0, y1, n):
        for g in (-1, 1):
            f = lambda k, z: Q(t0 + (t1 - t0) * k, g * (w0 + (w1 - w0) * k), y0(k) + z)
            for z, w in ((1.1, .11), (.75, .07), (.42, .07)):
                for k in range(n): L.bar(f(k / n, z), f((k + 1) / n, z), w, CR, 'plaster')
            for k in range(n + 1): L.bar(f(k / n, -.1), f(k / n, 1.1), .08, CR, 'plaster')
            L.body.poly([f(0, .7), f(1, .7), f(1, .85), f(0, .85)], W * g, CR, 'plaster')  # (what a car meets)
    rail(0, ln, 1.06, 1.06, lambda k: h(k * ln), None, 16)
    # the pylon and its plates: ovals cut out of a sheet
    PY = 1.42; T0 = -.7; top = 2.6 + 10.7
    for g in (-1, 1): c = Q(T0, g * PY, 0); L.turn((c[0], 0, c[2]), [(.201, 1.6), (.201, top), (0, top + .05)], 12, CR, 'plaster', o=L.body); L.bar(Q(T0 - .35, g * PY, top - .25), Q(T0 + .35, g * PY, top - .25), .26, CR, 'plaster')
    e = PY - .19; pl = Polygon([(-e, 6.3), (e, 6.3), (e, top - .5), (-e, top - .5)]); oval = lambda y0, y1: Polygon([(e * .985 * math.cos(q), (y0 + y1) / 2 + (y1 - y0) / 2 * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 29)[:-1]])
    pl = pl.difference(oval(8.75, top - 1.15)).difference(oval(3.9, 7.95))
    for g_ in getattr(pl, 'geoms', [pl]):
        for t in shapely.constrained_delaunay_triangles(g_).geoms:
            for o in (-1, 1): L.det.tri(*[Q(T0 + o * .05, c[0], c[1]) for c in list(t.exterior.coords)[:3]], U * o, BL, 'plaster')
    for g in (-1, 1):
        for i, t in enumerate((6, 12, 21.3)): L.bar(Q(T0 + .2, g * PY, top - .55 + .2 * i), Q(t, g * 1.14, h(t) - .2), .055, 0x5b5f62); L.bar(Q(t, g * .9, h(t) - .3), Q(t, g * 1.25, h(t) - .3), .2, CR, 'plaster')
        L.bar(Q(T0 - .2, g * PY, top - .25), Q(-15.5, g * PY, 3.2), .07, 0x5b5f62); L.prism([Q(*p, 0)[[0, 2]] for p in ((-16.4, g * PY - .6), (-15, g * PY - .6), (-15, g * PY + .6), (-16.4, g * PY + .6))], 2, 3.35, 0xa5a199, 'concrete')
    # the abutments: concrete under the pylon with the paved way up to it, boulders' pier on the beach side with the wide ramp down
    A = lambda P_, y0, y1, c=0xa5a199: L.prism([Q(*p, 0)[[0, 2]] for p in P_], y0, y1, c, 'concrete', top=(c, 'concrete'))
    A(((-1.6, -1.9), (.5, -1.9), (.5, 1.9), (-1.6, 1.9)), .4, Y - .02); A(((ln - .4, -1.4), (ln + 1.2, -1.4), (ln + 1.2, 1.4), (ln - .4, 1.4)), -1, Y - .02)
    for (t, w, y), (r, x, z) in (((-1.6, 1.3, Y - .02), (-9.5, 2.1, 2.93)), ((ln + 1.2, 1.1, Y - .02), (ln + 11, 1.75, 1.66))):
        q = [Q(t, -w, y), Q(t, w, y), Q(r, x, z), Q(r, -x, z)]; L.body.poly(q, UP, 0x9b978d, 'concrete')
        for i, j in ((1, 2), (3, 0), (2, 3)): p, o = q[i], q[j]; n = np.cross(o - p, UP); n /= np.linalg.norm(n); m = (p + o) / 2 - np.mean(q, 0); n = n if n @ m > 0 else -n; L.body.poly([p - UP * 1.6, o - UP * 1.6, o, p], n, 0x8f8b82, 'concrete')
    rail(ln + 1.2, ln + 10, 1.1, 1.65, lambda k: Y - .02 - 1.18 * k, None, 5)
    return L
