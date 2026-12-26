# The Open Air Museum, second pass (Martin, 26 Dec 2026): the three windmills on the Saaremaa hill (Leedri, Sutlepa, Kotlandi: the map has no block for them),
# Ülendi mill by the sea and the swing ground (the big open shelter, the swing's frame, tables, the bonfire's ring). See .claude/rules/places/evm.md
# Places and headings: the 10 cm orthophoto (2023). Sizes: the museum's own page (evm.ee, "Windmills": bases 3 m and 2.56 m, sails about 6, 4.57 and 4.26 m), the
# rest off the museum's photographs (looked at, not copied). What moves (the swing itself, the singer, the fire) is src/kiik.js.
import math
import numpy as np
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from build import LM
from town2 import UP
from town3 import Frame
OLD, DARKW, PALE, STONE = 0x81796c, 0x4a4239, 0x9d9484, 0xb3aa98

def slope(o, Q, col, kind):
    n = np.cross(Q[1] - Q[0], Q[3] - Q[0]); n = n / np.linalg.norm(n); o.poly(Q, n if n[1] > 0 else -n, col, kind)
    m = -(n if n[1] > 0 else -n); o.poly([q + m * .07 for q in Q], m, 0x4d443a, 'flat')

def blades(L, c, F, r, w, phase, plank=.46, col=0x6f675b):  # four sails: a stock, a rail beside it, boards on the inner half, rungs on the outer
    L.bar(c - F.n * .9, c + F.n * .22, .3, DARKW, o=L.body)
    for k in range(4):
        b = math.radians(phase + 90 * k); d = F.u * math.cos(b) + UP * math.sin(b); v = -F.u * math.sin(b) + UP * math.cos(b); a = c + F.n * (.08 + .1 * (k % 2))
        L.bar(a, a + d * r, .17, 0x5a5146, o=L.body); L.bar(a + d * r * .14 + v * w, a + d * r + v * w, .08, col, o=L.body)
        Q = [a + d * r * .14, a + d * r * plank, a + d * r * plank + v * w, a + d * r * .14 + v * w]
        for m in (F.n, -F.n): L.body.poly([q + m * .025 for q in Q], m, PALE, 'boards')
        n = 6
        for i in range(n + 1): p = a + d * r * (plank + (.985 - plank) * i / n); L.bar(p, p + v * w, .05, col)

def mill(L, x, z, a, g, base, wd, h, gab, r, sw, phase, stone=True, tail=6.0, roof=OLD, wall=OLD, logs=False):
    # a: the way the sails face (degrees, 0 = south). base: height of the foot; wd = (across, along); h: the wall; gab: the gable over it
    a = math.radians(a); F = Frame(math.cos(a), -math.sin(a), x, z); o, q = L.body, L.det; W, D = wd[0] / 2, wd[1] / 2; y0 = g + base; y1 = y0 + h
    if stone: L.turn(F(0, 0, 0), [(W * 1.52, g - .3), (W * .98, y0 - .05)], 14, STONE if stone is True else stone, 'stone', o=o)
    elif logs:
        for i in range(4): e = W * (1.25 - .06 * i); F.box(o, -e, e, -e, e, g - .2 + .3 * i, g + .1 + .3 * i, 0x6e5f4e, 'log', skip='b')
    F.box(o, -W, W, -D, D, y0, y1, wall, 'boards', skip='t')
    for t, m in ((D, F.n), (-D, -F.n)): o.poly([F(-W, t, y1), F(W, t, y1), F(0, t, y1 + gab)], m, wall, 'boards')
    k = .22; dy = gab / W * k
    for s in (1, -1): slope(o, [F(s * (W + k), -D - .3, y1 - dy), F(s * (W + k), D + .3, y1 - dy), F(0, D + .3, y1 + gab + .06), F(0, -D - .3, y1 + gab + .06)], roof, 'shingle')
    # the door at the back, a gallery and the ladder, the tail pole with its two stays down to the turning post
    F.box(q, -.42, .42, -D - .05, -D, y0 + .12, y0 + 1.75, DARKW, 'boards', skip='s'); F.box(q, -.3, .3, -D - .05, -D, y0 + h * .68, y0 + h * .68 + .42, 0x2c2722, skip='s')
    if tail:
        e = F(0, -D - tail, g + 1.05)
        L.bar(F(0, -D + .2, y0 + .1), e, .2, 0x8b8272, o=o); L.bar(F(0, -D - tail + .15, g - .2), F(0, -D - tail + .15, g + 1.35), .17, 0x6b6256, o=o); L.bar(F(.12, -D, y1 + gab * .5), e, .14, 0x8b8272)
        for s in (1, -1): L.bar(F(s * (W - .1), -D, y0 + .05), e, .11, 0x7b7265)
        if base > 1:
            for s in (.42, -.42): L.bar(F(s - .75, -D - 1.9, g - .1), F(s - .75, -D - .1, y0 + .1), .08, 0x7b7265)
            for i in range(1, 9): u = i / 9; p = lambda s: F(s - .75, -D - 1.9 + 1.8 * u, g - .1 + (base + .2) * u); L.bar(p(-.42), p(.42), .06, 0x7b7265)
            for sx in (1, -1):  # the braces from the body down over the stone foot
                L.bar(F(sx * W, -D, y0 + .5), F(sx * W * 1.6, -D - .4, g - .1), .15, 0x665d51)
    blades(L, F(0, D + .42, y1 + gab * .16), F, r, sw, phase)
    return Point(x, z).buffer(max(W, D) + .4)

def tuulikud():
    P = [Point(x, z).buffer(2.6) for x, z in ((-6059.4, 21.4), (-6054.4, 47.3), (-6058.2, 75.4))]; L = LM('evmtuul', unary_union(P), None)
    mill(L, -6059.4, 21.4, 141, 13.7, 3.0, (3.0, 3.2), 3.6, 1.75, 6.0, 1.05, 48, stone=0xb7b1a4)         # Leedri: 189 hewn dolomite blocks
    mill(L, -6054.4, 47.3, 90, 13.5, .45, (2.7, 2.5), 3.75, 1.15, 4.57, .95, 92, stone=0x8f877a, tail=5.2, wall=0x5e554a, roof=0x625a50)  # Sutlepa: 1748, stands low
    mill(L, -6058.2, 75.4, 132, 13.55, 2.56, (2.9, 3.1), 3.5, 1.8, 5.6, 1.1, 40, stone=0x9f9583)         # Kotlandi: quarried limestone, no mortar
    return L

A, D4, B4 = (-5688.14, 44.53), (-5672.91, 66.21), (-5697.56, 51.25)
S = Frame(D4[0] - A[0], D4[1] - A[1], *A)  # the shelter: s from its open north-west end, t from the sea side inland
K = Frame(1, 0, -5746.2, 22.7)             # the swing: it goes along s (east), the axle lies along t; src/kiik.js has the same middle, axle and heights
G, AX = 6.08, 4.25                         # the ground, the axle's height over it

def kiik():
    sh = Polygon([(S(s, t)[0], S(s, t)[2]) for s, t in ((0, 0), (26.4, 0), (26.4, 11.6), (0, 11.6))]); um = Point(-5767.4, 4.4).buffer(3.4); sw = Point(-5746.2, 22.7).buffer(2.4)
    L = LM('evmkiik', unary_union([sh.buffer(.9, join_style=2), um, sw]), None); o, q = L.body, L.det; g = 6.1
    # ---- the shelter: log posts, tie beams, a shingle roof down to 2.5 m, a plank floor, the far end closed with dark boards
    LOGW, FLOOR, YEL = 0x8f8371, 0x857a6b, 0xc79a4e; T, SS = 11.6, 26.4; ev, rd = g + 2.55, g + 7.0
    for s, tt in ((0, None),):
        for t0, t1 in ((0, T / 2), (T, T / 2)): slope(o, [S(-.6, t0, ev), S(SS + .4, t0, ev), S(SS + .4, t1, rd), S(-.6, t1, rd)], 0x8a8073, 'shingle')
    L.bar(S(-1.5, T / 2, rd + .06), S(SS + .6, T / 2, rd + .06), .2, LOGW)
    # The car is carried by the terrain, never by a landmark's floor: a low solid slab pushed it down through the ground (26 Dec 2026). So everything low here is drawn
    # only (details), and what must stop a car is a block of src/kiik.js (`SOLID`): the table rows, the stage, the fire, benches, the swing's frame
    S.box(q, .5, SS - .5, 1.0, T - 1.0, g - .3, g + .1, FLOOR, 'boards', top=(FLOOR, 'boards'), skip='b')
    st = [1.0 + 4.9 * i for i in range(6)]; ps = 1.25
    for s in st:
        for t in (ps, T - ps): L.turn(S(s, t, 0), [(.25, g - .3), (.21, g + 2.95)], 7, LOGW, 'flat', o=o)
        L.bar(S(s, .7, g + 3.0), S(s, T - .7, g + 3.0), .34, 0x9d927f, o=o); L.bar(S(s, 3.4, g + 5.1), S(s, T - 3.4, g + 5.1), .2, LOGW)
        for t, f in ((ps, 1), (T - ps, -1)): L.bar(S(s, t, g + 1.9), S(s, t + f * 1.1, g + 2.9), .13, LOGW)
        for t0 in (.3, T - .3): L.bar(S(s, t0, ev + .12), S(s, T / 2, rd - .16), .16, 0x7f7463)
    for i in range(1, 22, 2): s = 1.0 + 24.5 * i / 22; [L.bar(S(s, t0, ev + .12), S(s, T / 2, rd - .14), .12, 0x7f7463) for t0 in (.3, T - .3)]
    for t in (ps, T - ps): L.bar(S(.2, t, g + 2.82), S(SS - .2, t, g + 2.82), .3, LOGW, o=o)
    BO = 0x3b322a
    S.box(o, SS - .95, SS - .85, 1.0, T - 1.0, g, g + 3.0, BO, 'boards', skip='b'); o.poly([S(SS - .9, .9, ev + .3), S(SS - .9, T - .9, ev + .3), S(SS - .9, T / 2, rd - .1)], -S.u, BO, 'boards'); o.poly([S(SS - .84, .9, ev + .3), S(SS - .84, T - .9, ev + .3), S(SS - .84, T / 2, rd - .1)], S.u, BO, 'boards')
    for t in (1.05, T - 1.15): S.box(o, 20.6, SS - .9, t, t + .1, g, g + 2.7, BO, 'boards', skip='b')
    S.box(q, 21.2, SS - 1, 2.6, T - 2.6, g + .1, g + .5, 0x5d5145, 'boards', skip='b')  # a low stage at the closed end
    # tables on crossed legs with their benches, two rows; the aisle between them is open, so a car can roll in as far as the stage
    for t in (3.05, T - 3.05):
        for i in range(5):
            s = 2.3 + 3.6 * i; h = g + .1
            S.box(q, s, s + 2.7, t - .38, t + .38, h + .7, h + .77, YEL, 'boards')
            for e in (-1, 1): S.box(q, s, s + 2.7, t + e * .82 - .14, t + e * .82 + .14, h + .4, h + .46, YEL, 'boards')
            for u in (.35, 2.35):
                for e in (-1, 1): L.bar(S(s + u, t - e * .5, h), S(s + u, t + e * .34, h + .72), .09, 0xb0873f)
                for e in (-1, 1): S.box(q, s + u - .04, s + u + .04, t + e * .82 - .1, t + e * .82 + .1, h, h + .4, 0xb0873f)
    # ---- the swing's frame: two pairs of legs, the thick axle, sills, braces, and a string of little flags from the axle's ends
    for t in (-1.55, 1.55):
        for e in (-1, 1): L.bar(K(e * 1.75, t * 1.06, G - .2), K(-e * .12, t, G + AX + .28), .2, 0x7d7262)
        L.bar(K(-2.0, t * 1.06, G + .08), K(2.0, t * 1.06, G + .08), .2, 0x6f6455); L.bar(K(-.5, t * 1.01, G + 3.25), K(.5, t * 1.01, G + 3.25), .13, 0x7d7262)
    L.bar(K(0, -2.05, G + AX), K(0, 2.05, G + AX), .27, 0x6b6052)
    COL = (0xb3262e, 0xe9e4d6, 0x2e4f8f, 0xe0b13a, 0x3f7d4a)
    for e in (-1, 1):
        p = K(e * 7.5, -1.9, 0); L.bar((p[0], G - .2, p[2]), (p[0], G + 3.5, p[2]), .11, 0x8b8070, o=o); a, b = K(e * .15, -2.0, G + AX), np.array([p[0], G + 3.4, p[2]]); N = 13; c = lambda u: a + (b - a) * u - UP * .75 * 4 * u * (1 - u)
        for i in range(N):
            L.bar(c(i / N), c((i + 1) / N), .015, 0xd8d2c2); u = (i + .5) / N; m, d = c(u), (b - a) / np.linalg.norm(b - a) * .15
            for n in (K.n, -K.n): q.tri(m - d, m + d, m - UP * .34, n, COL[(i + (e > 0) * 2) % 5], 'flat')
    # a pair of small speakers on stands and a table with his cake beside the swing
    for e in (-1, 1): s = e * 4.6; L.bar(K(s, -1.7, G - .1), K(s, -1.7, G + 1.35), .06, 0x222222); [L.bar(K(s, -1.7, G + .5), K(s + .4 * math.cos(k), -1.7 + .4 * math.sin(k), G - .03), .035, 0x222222) for k in (0, 2.1, 4.2)]; K.box(o, s - .19, s + .19, -1.88, -1.5, G + 1.3, G + 1.95, 0x1d1e20); K.box(q, s - .15, s + .15, -1.895, -1.88, G + 1.35, G + 1.68, 0x4a4c50); K.box(q, s - .07, s + .07, -1.895, -1.88, G + 1.74, G + 1.88, 0x5b5d62)
    K.box(q, 5.6, 6.9, -1.2, -.5, G + .7, G + .76, YEL, 'boards'); [K.box(q, a, a + .07, b, b + .07, G, G + .7, 0xb0873f) for a in (5.65, 6.78) for b in (-1.15, -.62)]
    c = K(6.0, -.85, 0); L.turn(c, [(.19, G + .76), (.19, G + .9), (0, G + .9)], 12, [0xf3e7e2, 0xf3a9c0], 'flat'); L.turn(c, [(.12, G + .9), (.12, G + 1.0), (0, G + 1.0)], 10, [0xf3a9c0, 0xfbf5ee], 'flat')
    for i in range(3): p = K(6.4 + .15 * i, -.95 + .12 * (i % 2), 0); L.turn(p, [(.05, G + .76), (.055, G + .9), (0, G + .9)], 7, [0xd9a441, 0xf6efe0], 'flat')  # beer
    # ---- the bonfire's ring with its logs, two benches by it; two tables with benches nearer to the sea
    f = Frame(1, 0, -5724.6, 8.2); h = 6.17
    for i in range(12): b = 2 * math.pi * i / 12; r = 1.25; L.turn(f(r * math.cos(b), r * math.sin(b), 0), [(.3, h - .1), (.24, h + .2), (0, h + .27)], 5, 0x8c877d + 0x050505 * (i % 3), 'flat', turn=i)
    for i in range(9): b = 2 * math.pi * i / 9; L.bar(f(.8 * math.cos(b), .8 * math.sin(b), h - .05), f(.1 * math.cos(b + 2.6), .1 * math.sin(b + 2.6), h + 1.55), .15, (0x5b4a3a, 0x3a3029, 0x6d5a45)[i % 3])
    for s, t, w in ((4.2, 1.1, 1), (-3.9, .4, 1)): f.box(q, s - .17, s + .17, t - 1.2, t + 1.2, h + .34, h + .42, 0x8f8270, 'boards'); [f.box(q, s - .14, s + .14, t + e - .1, t + e + .1, h - .1, h + .34, 0x6f6455) for e in (-.9, .9)]
    for x, z in ((-5739, -4.8), (-5733.4, -2.2)):
        m = Frame(.42, -.9, x, z); m.box(q, -1.1, 1.1, -.4, .4, h + .62, h + .69, 0x9a8d79, 'boards')
        for e in (-1, 1): m.box(q, -1.1, 1.1, e * .85 - .14, e * .85 + .14, h + .32, h + .38, 0x9a8d79, 'boards'); [L.bar(m(u, -e * .9, h - .1), m(u, e * .3, h + .64), .08, 0x7b7060) for u in (-.8, .8)]
    # ---- Ülendi mill: a small one on a foot of crossed logs, its sails to the sea bay's lawn
    mill(L, -5767.4, 4.4, 60, 6.55, 1.05, (2.5, 2.4), 3.1, 1.25, 4.26, .9, 45, stone=False, logs=True, tail=4.6, wall=0x6b6256)
    return L
ALL = dict(evmtuul=tuulikud, evmkiik=kiik)
