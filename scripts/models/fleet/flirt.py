# flirt.py OUTDIR : Elron's three-car electric Stadler FLIRT (1300 series), built from nothing after photographs (Wikimedia Commons: 1311, 1324, 1330, 1401 at Balti jaam and Saue) and the
# published body width of 3.5 m (think-railways.com). Replaces the Swiss RABe 523 shell that wore the paint until 25 Dec 2026. Then: node pack-elron.mjs OUTDIR ../../../public/models/fleet.glb
# Frame: x along the train from its middle (the cab car 9.35 .. 30.5, the middle car -9.2 .. 9.2), y over the rail head, z across. Estimated: the total length (61 m), every height, the doors' places.
# One atlas of 2048 x 512 a car: the side (one chart for both sides), the front, the roof, plain swatches. The livery is drawn in metres, so a line is changed in one place.
import sys, math, numpy as np, cairocffi as C
from PIL import Image
OUT = sys.argv[1]; K = 78; Y0, Y1 = .4, 4.15; W_, H_ = 2048, 512
OR, DK, BK, GL, WH, RD = (.945, .425, .165), (.29, .31, .335), (.10, .105, .115), (.085, .105, .125), (.955, .955, .94), (.70, .075, .09)
SW = {'dark': (.12, .122, .13), 'grey': (.30, .315, .33), 'light': (.60, .61, .62), 'orange': OR, 'black': (.06, .062, .068), 'steel': (.45, .44, .43), 'roof': (.27, .285, .30), 'lamp': (1, .97, .86)}
PROF = [(.45, 1.52), (.62, 1.66), (.95, 1.74), (1.3, 1.75), (2.2, 1.75), (3.0, 1.74), (3.3, 1.71), (3.55, 1.62), (3.75, 1.46), (3.9, 1.2), (4.02, .86), (4.09, .45), (4.12, 0)]
wy = lambda y: float(np.interp(y, [p[0] for p in PROF], [p[1] for p in PROF]))
XJ, NE = 26.1, 2.7          # where the nose begins; how square its plan is
fy = lambda y: float(np.interp(y, [.45, .8, 1.2, 1.5, 1.8, 2.4, 3.0, 3.45, 3.75, 3.92, 4.03, 4.09, 4.12], [3.95, 4.25, 4.4, 4.36, 4.2, 3.74, 3.12, 2.55, 1.98, 1.5, .98, .5, 0]))
sur = lambda y: float(np.interp(y, [1.36, 1.55, 2.0, 2.4, 2.9, 3.3, 3.6, 3.75, 4.2], [.0, .66, .80, .93, 1.12, 1.32, 1.56, 1.8, 1.8]))      # half the width of the dark surround of the windscreen

def paint(cab):
    X0 = 9.3 if cab else -9.3
    S = C.ImageSurface(C.FORMAT_ARGB32, W_, H_); c = C.Context(S); c.set_source_rgb(*SW['dark']); c.paint()
    def frame(px, py, sx, sy, u0, v1): c.identity_matrix(); c.reset_clip(); c.translate(px, py); c.scale(sx, -sy); c.translate(-u0, -v1)
    def poly(P, col, a=1): c.move_to(*P[0]); [c.line_to(*q) if len(q) == 2 else c.curve_to(*q) for q in P[1:]]; c.close_path(); c.set_source_rgba(*col, a); c.fill()
    def rr(x0, y0, x1, y1, r, col): c.new_sub_path(); c.arc(x1 - r, y1 - r, r, 0, math.pi / 2); c.arc(x0 + r, y1 - r, r, math.pi / 2, math.pi); c.arc(x0 + r, y0 + r, r, math.pi, 1.5 * math.pi); c.arc(x1 - r, y0 + r, r, 1.5 * math.pi, 2 * math.pi); c.close_path(); c.set_source_rgb(*col); c.fill()
    def line(P, w, col): c.move_to(*P[0]); [c.line_to(*q) if len(q) == 2 else c.curve_to(*q) for q in P[1:]]; c.set_line_width(w); c.set_source_rgb(*col); c.stroke()
    def window(x0, x1, y0, y1): rr(x0 - .04, y0 - .04, x1 + .04, y1 + .04, .12, (.05, .055, .06)); rr(x0, y0, x1, y1, .1, GL); poly([(x0 + .1, y1 - .06), (x0 + .45, y1 - .06), (x0 + .2, y0 + .06), (x0 + .05, y0 + .06)], (.24, .28, .31), .55)
    # ---- the side ----
    frame(0, 0, K, K, X0, Y1); c.rectangle(X0 - .1, Y0 - .1, 21.6 if cab else 18.8, 4); c.clip()
    x1 = 30.7 if cab else 9.4; poly([(X0 - .1, 0), (x1, 0), (x1, 5), (X0 - .1, 5)], OR)
    if cab:
        poly([(16.0, 2.6), (16.0, 3.34), (XJ, 3.34), (XJ, 1.86), (24, 1.5), (20, 1.5)], DK)                                              # the outer dark band, down to the cab's window
        bulb = lambda x, a, b: [(X0 - .2, a), (x - (b - a) * .55, a), (x + .05, a, x + .12, a + (b - a) * .28, x, a + (b - a) * .52), (x - .25, b - .12, x - .9, b, x - 2.2, b), (X0 - .2, b)]
        poly(bulb(25.2, 1.0, 2.93), OR); poly(bulb(24.6, 1.35, 2.70), DK)
        poly([(X0 - .2, 1.35), (17.2, 1.35), (17.2, 2.9), (X0 - .2, 2.9)], DK)
        # the cab: its door's window and the three-cornered one
        poly([(XJ, 1.95), (29.35, 1.95), (29.05, 2.55, 28.2, 3.0, 27.0, 3.22), (26.6, 3.28), (XJ, 3.28)], BK); rr(26.3, 2.06, 26.78, 3.0, .07, GL); poly([(26.98, 2.06), (29.05, 2.06), (28.75, 2.5, 28.0, 2.86, 26.98, 3.04)], GL); poly([(27.1, 2.9), (27.6, 2.8), (27.35, 2.1), (27.05, 2.1)], (.24, .28, .31), .5)
        # the white line round the nose and its hook
        poly([(30.7, 1.18), (30.7, 1.36), (28, 1.40, 26, 1.47, 24.6, 1.5), (23.0, 1.52, 22.3, 1.42, 22.3, 1.2), (22.3, 1.02, 23.0, .93, 24.0, .9), (23.3, .98, 22.95, 1.08, 22.95, 1.2), (22.95, 1.32, 23.6, 1.36, 24.6, 1.34), (26, 1.31, 28, 1.23, 30.7, 1.18)], WH)
        D, sg = 16.45, 1; WIN = [(10.15, 11.5, 0), (12.1, 13.45, 0), (13.85, 15.2, 0), (18.25, 19.6, 0), (20.45, 21.8, 0), (22.55, 23.95, .33)]
    else:
        poly([(X0 - .2, 1.35), (9.5, 1.35), (9.5, 2.9), (X0 - .2, 2.9)], DK)
        D, sg = 1.5, -1; WIN = [(-8.5, -7.2, 0), (-6.5, -5.2, 0), (-4.8, -3.5, 0), (-3.0, -1.7, 0), (5.0, 6.4, 0), (7.1, 8.5, .2)]
    # what flows out of the door: two white legs down to the sill, a thin line over the top
    q = lambda P: [tuple(D + sg * v if i % 2 == 0 else v for i, v in enumerate(p)) for p in P]
    poly(q([(.6, 2.75), (.95, 1.9, 2.2, 1.0, 5.0, .4), (6.3, .4), (3.1, 1.0, 1.35, 1.9, .82, 2.75)]), WH); poly(q([(.6, 1.7), (.95, 1.15, 1.6, .75, 2.4, .4), (3.5, .4), (2.2, .85, 1.3, 1.4, .8, 2.0), (.6, 2.3)]), WH)
    line(q([(-.72, 2.7), (-.5, 3.15, .3, 3.5, 2.2, 3.42)]), .07, WH); line(q([(.7, 2.75), (1.0, 3.12, 1.6, 3.36, 3.2, 3.34)]), .06, WH)
    for a, b, up in WIN: window(a, b, 1.54 + up, 2.42 + up)
    rr(D - .72, .5, D + .72, 2.86, .06, (.80, .80, .79)); rr(D - .68, .54, D + .68, 2.82, .05, WH)
    for s in (-1, 1): rr(D + s * .34 - .2, .98, D + s * .34 + .2, 2.6, .07, GL)
    line([(D, .54), (D, 2.82)], .025, (.3, .3, .3)); rr(D - .035 + .1, 1.42, D + .035 + .1, 1.56, .03, (.2, .55, .3))
    poly([(X0 - .2, .4), (x1, .4), (x1, .52), (X0 - .2, .52)], (.16, .165, .17))                                                     # the sill's shadow
    rf = lambda: poly([(X0 - .2, 3.72), (x1, 3.72), (x1, 5), (X0 - .2, 5)], DK)
    rf()
    for x in np.arange(X0 + 1.5, x1, 3.05): line([(x, .5), (x, 3.7)], .012, (.55, .2, .06))                                        # panel seams
    if cab: line([(XJ, .5), (XJ, 3.7)], .025, (.45, .16, .05))
    # ---- the front ----
    FX = 1700
    if cab:
        frame(FX, 0, K, K, -1.78, Y1); c.rectangle(-1.8, Y0 - .1, 3.6, 4); c.clip(); poly([(-2, 0), (2, 0), (2, 5), (-2, 5)], OR)
        ys = np.linspace(1.36, 4.2, 40); poly([(-sur(y), y) for y in ys] + [(sur(y), y) for y in ys[::-1]], DK)
        poly([(-.67, 1.36), (.67, 1.36), (.70, 1.54), (-.70, 1.54)], RD); poly([(-2, 1.18), (2, 1.18), (2, 1.36), (-2, 1.36)], WH)
        for s in (-1, 1): line([(s * .6, 1.17), (s * .69, 1.37)], .02, (.2, .2, .2))
        poly([(-.76, 1.98), (.76, 1.98), (1.02, 3.02), (-1.02, 3.02)], (.03, .035, .04)); poly([(-.71, 2.03), (.71, 2.03), (.96, 2.97), (-.96, 2.97)], (.13, .175, .215)); poly([(-.6, 2.95), (-.15, 2.95), (-.38, 2.05), (-.66, 2.05)], (.34, .40, .45), .45)
        line([(-.12, 1.98), (.2, 2.45), (.24, 2.85)], .028, (.03, .03, .03)); poly([(-.36, 1.68), (.36, 1.68), (.36, 1.92), (-.36, 1.92)], (.19, .205, .225))
        poly([(-1.0, 3.09), (1.0, 3.09), (.93, 3.37), (-.93, 3.37)], (.03, .035, .04))                                               # the destination's window: its words are a board of the game's
        for s in (-1, 1): c.arc(s * .80, 3.23, .085, 0, 7); c.set_source_rgb(.86, .87, .84); c.fill()
        poly([(-.40, 3.46), (.40, 3.46), (.27, 3.72), (-.27, 3.72)], (.16, .17, .18)); [(c.arc(s * .13, 3.58, .09, 0, 7), c.set_source_rgb(1, .98, .88), c.fill()) for s in (-1, 1)]
        for s in (-1, 1):
            poly([(s * .66, 1.56), (s * 1.12, 1.56, s * 1.35, 1.64, s * 1.5, 1.80), (s * 1.3, 1.94, s * .95, 1.97, s * .74, 1.92)], (.07, .075, .085))
            for x, r, col in ((.90, .10, (1, .98, .90)), (1.17, .06, (.75, .72, .66))): c.arc(s * x, 1.75, r, 0, 7); c.set_source_rgb(*col); c.fill()
        poly([(-.62, .3), (.62, .3), (.62, 1.18), (-.62, 1.18)], (.045, .047, .052)); poly([(-2, .3), (2, .3), (2, .52), (-2, .52)], (.12, .122, .13))
    # ---- the roof: x along, z across, drawn at half the scale across ----
    frame(0, 300, K, 38, X0, 1.35); c.rectangle(X0 - .1, -1.4, 21.6, 2.8); c.clip(); poly([(X0 - 1, -2), (31, -2), (31, 2), (X0 - 1, 2)], DK)
    for x in np.arange(X0 + .7, x1 - (4 if cab else 0), 1.55): line([(x, -1.3), (x, 1.3)], .03, (.15, .16, .175))
    for z in (-.62, .62): line([(X0, z), (x1 - (4 if cab else 0), z)], .03, (.30, .315, .33))
    # ---- swatches ----
    c.identity_matrix(); c.reset_clip()
    for i, k in enumerate(SW): c.rectangle(8 + i * 40, 424, 40, 40); c.set_source_rgb(*SW[k]); c.fill()
    for i in range(12): c.rectangle(340, 424 + i * 6, 60, 6); c.set_source_rgb(*((.11, .113, .12) if i % 2 else (.27, .285, .3))); c.fill()       # louvres
    c.rectangle(420, 420, 150, 46); c.set_source_rgb(*OR); c.fill(); c.new_sub_path(); c.arc(443, 443, 17, math.pi / 2, 1.5 * math.pi); c.arc(547, 443, 17, 1.5 * math.pi, math.pi / 2); c.close_path(); c.set_source_rgb(*WH); c.fill()
    c.select_font_face('DejaVu Sans', C.FONT_SLANT_NORMAL, C.FONT_WEIGHT_BOLD); c.set_font_size(25); e = c.text_extents('elron'); c.move_to(495 - e[2] / 2 - e[0], 451); c.set_source_rgb(*OR); c.show_text('elron')
    A = np.ndarray((H_, W_, 4), 'u1', bytearray(S.get_data()))[:, :, 2::-1].copy()
    if cab:   # the surround of the windscreen as the side sees it round the nose's corner: the same 3D line in both charts
        px = np.arange(int((XJ - X0) * K), int(21.3 * K)); xx = X0 + (px + .5) / K
        for j in range(int((Y1 - Y0) * K)):
            y = Y1 - (j + .5) / K
            if y < 1.36: continue
            f, w = fy(y), wy(y); t = np.clip((xx - XJ) / max(f, 1e-3), 0, 1); z = w * (1 - t ** NE) ** (1 / NE); m = z < sur(y); A[j, px[m]] = (np.array(DK) * 255).astype('u1')
    return A, X0, FX

class M:
    def __init__(s, X0, FX): s.P, s.N, s.U, s.X0, s.FX = [], [], [], X0, FX
    side = lambda s, p: ((p[0] - s.X0) * K / W_, (Y1 - p[1]) * K / H_)
    front = lambda s, p: ((s.FX + (p[2] + 1.78) * K) / W_, (Y1 - p[1]) * K / H_)
    roof = lambda s, p: ((p[0] - s.X0) * K / W_, (300 + (1.35 - p[2]) * 38) / H_)
    def tri(s, a, b, c, na, nb, nc, uv): s.P += [a, b, c]; s.N += [na, nb, nc]; s.U += [uv(a), uv(b), uv(c)] if callable(uv) else uv
    def flat(s, a, b, c, d, uv):
        n = np.cross(np.subtract(b, a), np.subtract(c, a)); n = tuple(n / (np.linalg.norm(n) or 1)); s.tri(a, b, c, n, n, n, uv if callable(uv) else [uv[0], uv[1], uv[2]]); s.tri(a, c, d, n, n, n, uv if callable(uv) else [uv[0], uv[2], uv[3]])
    def sw(s, k):
        if k == 'louvre': return [(342 / W_, 490 / H_), (398 / W_, 490 / H_), (398 / W_, 426 / H_), (342 / W_, 426 / H_)]
        u = ((8 + list(SW).index(k) * 40 + 20) / W_, 444 / H_); return [u] * 4
    def box(s, x0, x1, y0, y1, z0, z1, k, faces='xXyYzZ', kf={}):
        F = {'x': [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], 'X': [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], 'y': [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], 'Y': [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], 'z': [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], 'Z': [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]}
        for f in faces: s.flat(*F[f], s.sw(kf.get(f, k)))
    def bar(s, a, b, w, k):   # a square bar between two points
        a, b = np.array(a, float), np.array(b, float); d = b - a; d /= np.linalg.norm(d); u = np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)); u *= w / np.linalg.norm(u); v = np.cross(d, u); v *= w / np.linalg.norm(v); Q = [u + v, v - u, -u - v, u - v]
        for i in range(4): s.flat(*[tuple(p) for p in (a + Q[i], a + Q[(i + 1) % 4], b + Q[(i + 1) % 4], b + Q[i])], s.sw(k))
    def wheel(s, x, z, r, n, sg):
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; p, q, o = (x + r * math.cos(a), r + r * math.sin(a), z), (x + r * math.cos(b), r + r * math.sin(b), z), (x, r, z); s.tri(*((o, p, q) if sg > 0 else (o, q, p)), *[(0, 0, sg)] * 3, [s.sw('grey')[0]] * 3)
            s.flat(*((p, (p[0], p[1], z - .13 * sg), (q[0], q[1], z - .13 * sg), q) if sg > 0 else (q, (q[0], q[1], z - .13 * sg), (p[0], p[1], z - .13 * sg), p)), s.sw('dark'))

def body(m, cab, hi):
    prof = PROF if hi else [PROF[i] for i in (0, 2, 5, 7, 9, 12)]
    nr = []
    for i, (y, w) in enumerate(prof): a, b = prof[max(0, i - 1)], prof[min(len(prof) - 1, i + 1)]; d = (b[0] - a[0], a[1] - b[1]); l = math.hypot(*d); nr.append((d[0] / l, d[1] / l))   # (outwards, up)
    nr[-1] = (0, 1)
    X = [(9.35, 10.75, 1), (10.75, 23.05, 0), (23.05, 26.75 if False else XJ, 1)] if cab else [(-9.2, -7.8, 1), (-7.8, 7.8, 0), (7.8, 9.2, 1)]
    for x0, x1, cut in X:       # (cut: open over a bogie)
        for (y0, w0), (y1, w1), n0, n1 in zip(prof, prof[1:], nr, nr[1:]):
            if cut and y1 <= .96: continue
            uv = m.roof if y0 > 3.7 else m.side
            for s in (1, -1):
                a, b, c, d = (x0, y0, s * w0), (x1, y0, s * w0), (x1, y1, s * w1), (x0, y1, s * w1); N0, N1 = (0, n0[1], s * n0[0]), (0, n1[1], s * n1[0])
                if s > 0: m.tri(a, b, c, N0, N0, N1, uv); m.tri(a, c, d, N0, N1, N1, uv)
                else: m.tri(a, c, b, N0, N1, N0, uv); m.tri(a, d, c, N0, N1, N1, uv)
        yb = .96 if cut else .5; m.flat((x0, yb, -1.7), (x1, yb, -1.7), (x1, yb, 1.7), (x0, yb, 1.7), m.sw('black'))
    ends = [9.35] if cab else [-9.2, 9.2]
    for x in ends:              # the open end: a dark plate; bellows between the cars
        g = -1 if cab or x < 0 else 1; k = m.sw('black')[0]; O = (x, 2, 0); R = [(x, y, w) for y, w in prof] + [(x, y, -w) for y, w in prof[-2::-1]]
        for p, q in zip(R, R[1:] + R[:1]): m.tri(*((O, p, q) if g < 0 else (O, q, p)), *[(g, 0, 0)] * 3, [k] * 3)
        if cab: m.box(x - .5, x, .75, 3.75, -1.42, 1.42, 'black', 'yYzZ')
    if not cab: return
    ys = [.45, .62, .8, 1.0, 1.18, 1.36, 1.6, 1.85, 2.1, 2.4, 2.7, 3.0, 3.2, 3.4, 3.58, 3.72, 3.84, 3.94, 4.02, 4.08, 4.12] if hi else [.45, 1.0, 1.45, 2.2, 3.0, 3.55, 3.9, 4.12]
    nt = 18 if hi else 8; TH = [math.pi / 2 * i / nt for i in range(-nt, nt + 1)]
    def pt(y, t): s, c = math.sin(t), math.cos(t); return np.array((XJ + fy(y) * max(c, 0) ** (2 / NE), y, wy(y) * math.copysign(abs(s) ** (2 / NE), s)))
    G = [[pt(y, t) for t in TH] for y in ys]; NN = [[np.zeros(3) for _ in TH] for _ in ys]; F = []
    for i in range(len(ys) - 1):
        for j in range(len(TH) - 1):
            for q in (((i, j), (i + 1, j + 1), (i, j + 1)), ((i, j), (i + 1, j), (i + 1, j + 1))):
                a, b, c = (G[k][l] for k, l in q); n = np.cross(b - a, c - a); L = np.linalg.norm(n)
                if L < 1e-7: continue
                if n @ ((a + b + c) / 3 - np.array((XJ - 1, 2.0, 0))) < 0: q = (q[0], q[2], q[1]); n = -n
                F.append((q, n / L)); [NN[k][l].__iadd__(n) for k, l in q]
    for i, y in enumerate(ys):   # at the seam with the straight body: the body's own normal
        for j in (0, len(TH) - 1):
            k = next((k for k in range(len(PROF) - 1) if PROF[k + 1][0] >= y), 0); a, b = PROF[k], PROF[k + 1]; d = (b[0] - a[0], a[1] - b[1]); l = math.hypot(*d); NN[i][j] = np.array((0, d[1] / l, (-1 if j == 0 else 1) * d[0] / l))
    for q, n in F:
        V = [tuple(G[k][l]) for k, l in q]; nv = [tuple(NN[k][l] / (np.linalg.norm(NN[k][l]) or 1)) for k, l in q]; cy = sum(v[1] for v in V) / 3
        m.tri(*V, *nv, m.roof if n[1] > .8 and cy > 3.75 else m.front if abs(n[0]) > abs(n[2]) * (.42 if cy < 2.05 else .8) else m.side)
    m.flat((XJ, .5, -1.6), (30.2, .5, -1.1), (30.2, .5, 1.1), (XJ, .5, 1.6), m.sw('black'))

def car(cab, hi):
    A, X0, FX = paint(cab); m = M(X0, FX); body(m, cab, hi)
    B = [(24.9, 1), (9.3, 0)] if cab else [(-9.3, 0), (9.3, 0)]
    for x, own in B:            # bogies; the ones under the joints belong to the middle car
        if cab and not own: continue
        m.box(x - 1.85, x + 1.85, .34, .95, -1.12, 1.12, 'dark', 'xXyzZ')
        for d in (-1.35, 1.35):
            for s in (1, -1):
                if hi: m.wheel(x + d, s * 1.2, .43, 12, s)
                else: m.box(x + d - .4, x + d + .4, .02, .8, s * 1.13, s * 1.2 if s > 0 else s * 1.13, 'grey', 'Z') if s > 0 else m.box(x + d - .4, x + d + .4, .02, .8, -1.2, -1.13, 'grey', 'z')
            if hi: m.box(x + d - .26, x + d + .26, .3, .62, 1.12, 1.42, 'grey', 'xXyYZ'); m.box(x + d - .26, x + d + .26, .3, .62, -1.42, -1.12, 'grey', 'xXyYz')
    # on the roof
    for x0, x1, h in ([(10.2, 13.6, 4.36), (14.6, 18.4, 4.4), (19.3, 23.6, 4.36)] if cab else [(-8.2, -4.4, 4.36), (-3.2, 1.8, 4.4)]): m.box(x0, x1, 3.95, h, -1.02, 1.02, 'roof', 'xXYzZ', {'z': 'louvre', 'Z': 'louvre'})
    if not cab:                 # the pantograph, up at the wire
        m.box(4.0, 6.6, 4.05, 4.24, -.75, .75, 'grey', 'xXYzZ')
        for s in ((-.45, .45) if hi else (0,)): m.bar((4.3, 4.25, s), (6.3, 4.95, s * .6), .035, 'grey'); m.bar((6.3, 4.95, s * .6), (4.9, 5.56, s * .6), .028, 'grey')
        m.box(4.75, 5.05, 5.56, 5.61, -.85, .85, 'dark')
    if cab:
        m.box(29.9, 30.62, .72, 1.02, -.14, .14, 'light'); m.box(30.55, 30.78, .66, 1.08, -.2, .2, 'steel')                              # coupler
        for s in (-1, 1): m.box(30.0, 30.42, .66, 1.08, *sorted((s * .82, s * 1.2)), 'louvre' if hi else 'dark')                         # the ribbed buffers
        if hi:
            for s in (-1, 1):   # mirrors on their orange arms; the snow plough
                m.box(28.35, 28.6, 2.82, 2.94, *sorted((s * 1.4, s * 1.78)), 'orange'); m.box(28.3, 28.42, 2.3, 2.72, *sorted((s * 1.68, s * 1.92)), 'black'); m.bar((28.45, 2.85, s * 1.78), (28.4, 2.68, s * 1.82), .02, 'light')
            m.flat((29.9, .2, -1.0), (29.9, .2, 1.0), (29.8, .5, 1.25), (29.8, .5, -1.25), m.sw('dark')); m.flat((29.9, .2, 1.0), (29.9, .2, -1.0), (29.8, .5, -1.25), (29.8, .5, 1.25), m.sw('dark'))
    # the maker of the journey: a small white pill on the sill, both sides, never mirrored
    if hi:
        L = [((420 + 3) / W_, 464 / H_), ((420 + 147) / W_, 464 / H_), ((420 + 147) / W_, 422 / H_), ((420 + 3) / W_, 422 / H_)]
        for x in ((13.1,) if cab else (-6.4, 6.2)): m.flat((x - .55, .74, 1.752), (x + .55, .74, 1.752), (x + .55, 1.06, 1.765), (x - .55, 1.06, 1.765), L); m.flat((x + .55, .74, -1.752), (x - .55, .74, -1.752), (x - .55, 1.06, -1.765), (x + .55, 1.06, -1.765), L)
    a = np.concatenate([np.array(m.P, 'f4'), np.array(m.N, 'f4'), np.array(m.U, 'f4')], 1); print('elron_' + ('cab' if cab else 'mid'), 'hi' if hi else 'lo', len(a) // 3, 'triangles'); return A, a

if __name__ == '__main__':
    for cab in (True, False):
        for hi in (True, False):
            A, a = car(cab, hi); n = 'elron_' + ('cab' if cab else 'mid'); a.tofile(f'{OUT}/{n}_{"hi" if hi else "lo"}.arr')
        Image.fromarray(A).save(f'{OUT}/{n}.png'); Image.fromarray(A).save(f'{OUT}/{n}.webp', quality=90, method=6)
