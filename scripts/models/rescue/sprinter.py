"""Tallinn's ambulance, a Mercedes-Benz Sprinter (907) high roof van, modelled for Tallinn Racing after Martin's photographs (26 Dec 2026) and the
van's published size (wheelbase 3 665, 5.93 m long, 2.02 m wide). The city ambulance's round emblem is left off (his decision).
   python3 -I scripts/models/rescue/sprinter.py  ->  scripts/models/raw/sprinter.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
ZF, ZR, R, TX = 1.78, -1.885, 0.355, 0.86
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
WHITE, RED, GREY, LINE = (242, 243, 243), (214, 24, 30), (62, 65, 70), (150, 153, 157)
# ---- the skin: a section from the sill up the side and over the roof, at stations along the van
# z, top height, sill, half width at the belt, half width at the top's shoulder, corner radius of the top, crown
ST = [(2.83, 0.86, 0.36, 0.60, 0.56, 0.06, 0.0), (2.80, 1.02, 0.30, 0.76, 0.71, 0.06, 0.01), (2.74, 1.115, 0.26, 0.86, 0.79, 0.08, 0.015), (2.62, 1.17, 0.24, 0.93, 0.84, 0.11, 0.025), (2.45, 1.215, 0.24, 0.965, 0.86, 0.16, 0.035), (2.2, 1.27, 0.25, 0.985, 0.88, 0.18, 0.04), (1.95, 1.34, 0.27, 0.995, 0.88, 0.19, 0.04),
      (1.86, 1.42, 0.28, 0.998, 0.875, 0.17, 0.04), (1.6, 1.68, 0.29, 1.0, 0.85, 0.15, 0.045), (1.3, 1.97, 0.3, 1.0, 0.82, 0.15, 0.05), (1.05, 2.2, 0.3, 1.0, 0.8, 0.16, 0.05), (0.88, 2.36, 0.3, 1.0, 0.79, 0.18, 0.05), (0.7, 2.49, 0.3, 1.0, 0.79, 0.2, 0.045), (0.45, 2.57, 0.3, 1.0, 0.8, 0.2, 0.04), (0.1, 2.6, 0.3, 1.0, 0.81, 0.18, 0.04), (-1.0, 2.61, 0.3, 1.0, 0.81, 0.18, 0.04), (-2.4, 2.6, 0.3, 1.0, 0.81, 0.18, 0.04), (-2.95, 2.57, 0.31, 0.995, 0.81, 0.18, 0.04), (-3.06, 2.53, 0.33, 0.98, 0.8, 0.17, 0.035), (-3.1, 2.46, 0.36, 0.955, 0.78, 0.15, 0.02)]
def section(st, n=9):
    z, top, sill, hw, ht, r, cr = st; P = []
    belt = min(1.0, top - r - 0.05); P += [[hw * 0.8, sill], [hw * 0.955, sill + 0.03], [hw * 0.985, sill + 0.12], [hw, min(0.62, belt * 0.7)], [hw, belt * 0.88], [hw * 0.998, belt]]
    ys = top - r - cr  # the side leans in from the belt to the shoulder, a little curved
    for i in range(1, 7): k = i / 6; P.append([hw + (ht - hw) * (0.75 * k + 0.25 * k * k) * 1.0, belt + (ys - belt) * k])
    x1 = P[-1][0]
    for i in range(1, n): a = math.pi / 2 * i / n; P.append([x1 - r * (1 - math.cos(a)), ys + r * math.sin(a)])
    x2 = x1 - r
    for i in range(0, 6): k = i / 5; P.append([x2 * (1 - k), ys + r + cr * (1 - (1 - k) ** 2)])
    P = np.array(P); L = P[:-1][::-1] * [-1, 1]; A = np.concatenate([P, L]); return np.c_[A[:, 0], A[:, 1], np.full(len(A), z)]
def interp(st, k=3):
    a = np.array(st); z = a[:, 0]; o = []
    from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator(-z, a[:, 1:]); q = np.unique(np.concatenate([np.linspace(-z[i], -z[i + 1], k + 1) for i in range(len(z) - 1)])); return [(-t, *f(t)) for t in q]
skin = loft([section(s) for s in interp(ST)])
arch = lambda z, r: [cyl('x', [s * 0.95, R + 0.03, z], r, 0.62, 48) for s in (-1, 1)]
shell = cut(skin, *arch(ZF, 0.455), *arch(ZR, 0.445))

A = Atlas(-3.2, 2.95, 0.2, 2.75, 1.05, 260, WHITE)
for s in 'lr':
    # grey bumpers and the rub band, the red band rising to the nose, the red line under the roof
    A.poly(s, [(-3.2, 0.2), (-3.2, 0.62), (-2.62, 0.62), (-2.5, 0.2)], GREY); A.poly(s, [(2.95, 0.2), (2.95, 1.0), (2.66, 0.95), (2.34, 0.86), (2.2, 0.58), (2.2, 0.2)], GREY)
    A.poly(s, [(-3.2, 0.62), (2.3, 0.62), (2.3, 0.8), (-3.2, 0.8)], GREY); A.poly(s, [(-3.2, 0.96), (1.1, 0.96), (2.05, 0.93), (2.4, 0.9), (2.68, 0.96), (2.68, 1.2), (1.96, 1.3), (1.2, 1.27), (-0.2, 1.3), (-3.2, 1.3)], RED)
    A.poly(s, [(-2.75, 2.26), (0.7, 2.26), (0.7, 2.39), (-2.95, 2.39)], RED)
    for L in ([(1.62, 0.4), (1.62, 1.25), (0.95, 2.3), (0.5, 2.36), (0.5, 0.42)], [(0.46, 0.42), (0.46, 2.36)], [(-0.95, 0.42), (-0.95, 2.36)], [(-2.98, 0.45), (-2.98, 2.4)]): A.line(s, L, LINE, 0.011)
    A.line(s, [(-0.95, 1.36), (-2.8, 1.36)], (40, 42, 46), 0.03)
    A.text(s, -1.12, 1.13, 'TALLINNA KIIRABI', 0.19, WHITE, FONT); A.text(s, 1.8, 1.09, '10', 0.12, WHITE, FONT)
    A.text(s, -1.9, 1.86, '112', 0.26, RED, FONT)
A.poly('b', [(-1.05, 0.2), (1.05, 0.2), (1.05, 0.62), (-1.05, 0.62)], GREY); A.poly('b', [(-1.05, 0.96), (1.05, 0.96), (1.05, 1.3), (-1.05, 1.3)], RED); A.text('b', 0, 1.13, 'KIIRABI', 0.2, WHITE, FONT); A.line('b', [(0, 0.62), (0, 2.5)], LINE, 0.012)
A.poly('f', [(-1.05, 0.2), (1.05, 0.2), (1.05, 1.0), (0.62, 1.02), (0.5, 1.0), (-0.5, 1.0), (-0.62, 1.02), (-1.05, 1.0)], GREY); A.poly('f', [(-1.05, 0.96), (1.05, 0.96), (1.05, 1.4), (-1.05, 1.4)], RED)
A.poly('f', [(-1.05, 2.26), (1.05, 2.26), (1.05, 2.4), (-1.05, 2.4)], RED); pr, pw = A.patch(0, RED), A.patch(1, WHITE); A.up = lambda c: pr if c[2] > 1.95 and c[1] > 0.95 else pw
os.makedirs('/tmp/resc', exist_ok=True); A.save('/tmp/resc/sprinter.png')
O = Out()
O.mat('livery', (255, 255, 255), 0.05, 0.3, tex='/tmp/resc/sprinter.png'); O.mat('red', RED, 0.05, 0.3); O.mat('white', WHITE, 0.05, 0.4); O.mat('glass', (14, 20, 26), 0.6, 0.06); O.mat('frost', (150, 178, 172), 0.1, 0.35); O.mat('black', (20, 21, 23), 0.1, 0.7); O.mat('grille', (13, 14, 16), 0.4, 0.35)
O.mat('chrome', (206, 209, 213), 0.95, 0.18); O.mat('alu', (176, 179, 183), 0.75, 0.42); O.mat('lampglass', (214, 224, 232), 0.5, 0.08); O.mat('lampred', (150, 8, 12), 0.1, 0.2, emissive=[0.12, 0, 0]); O.mat('amber', (240, 130, 10), 0.1, 0.25)
O.mat('blue', (16, 44, 168), 0.3, 0.1, emissive=[0.0, 0.02, 0.16]); O.mat('tyre', (20, 20, 21), 0, 0.95); O.mat('rim', (158, 160, 163), 0.7, 0.4); O.mat('hub', (52, 54, 58), 0.4, 0.5); O.mat('dark', (8, 8, 9), 0, 1); O.mat('greyplastic', GREY, 0.05, 0.65)
O.add(shell, 'livery', uv=A, deg=50)
# the bonnet is red all over (its top faces up, so it is laid on as a pane)
bon = rpoly([(-0.74, 2.6), (-0.45, 2.71), (0.45, 2.71), (0.74, 2.6), (0.85, 1.93), (-0.85, 1.93)], 0.05); O.add(panel(skin, bon, 't', 0.006, 0.07), 'red', deg=60)
# KIIRABI on the bonnet: letters as panes
from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties
def letters(txt, h, cx, cz, side, mat, flip=1, off=0.012):
    tp = TextPath((0, 0), txt, size=1, prop=FontProperties(fname=FONT)); P = [Polygon(p) for p in tp.to_polygons() if len(p) > 3]; P.sort(key=lambda q: -q.area); outs = []
    for q in P:
        q = q.buffer(0); host = next((i for i, o in enumerate(outs) if o.contains(q.representative_point())), None)
        if host is None: outs.append(q)
        else: outs[host] = outs[host].difference(q)
    b = tp.get_extents(); k = h / b.height
    from shapely.affinity import affine_transform
    for q in outs:
        g = affine_transform(q, [-k * flip, 0, 0, -k if side == 't' else k, cx + k * flip * (b.x0 + b.width / 2), cz + (k if side == 't' else -k) * (b.y0 + b.height / 2)])
        for part in getattr(g, 'geoms', [g]):
            import shapely
            tri = shapely.constrained_delaunay_triangles(part) if hasattr(shapely, 'constrained_delaunay_triangles') else None
            for t in (tri.geoms if tri else []):
                c = np.array(t.exterior.coords[:3]); O_ = np.c_[c[:, 0], np.full(3, 9.0), c[:, 1]] if side == 't' else np.c_[c[:, 0], c[:, 1], np.full(3, 9.0)]; d = np.tile([0, -1.0, 0] if side == 't' else [0, 0, -1.0], (3, 1))
                loc, ri, _ = skin.ray.intersects_location(O_, d, multiple_hits=False)
                if len(ri) < 3: continue
                H = np.zeros((3, 3)); H[ri] = loc; H -= d * off; m = tm(H, [[0, 1, 2]])
                if m.face_normals[0] @ d[0] > 0: m.invert()
                O.add(m, mat)
letters('KIIRABI', 0.17, 0, 2.32, 't', 'white', flip=-1)
# ---- glass
ws = rpoly([(-0.8, 1.44), (0.8, 1.44), (0.665, 2.27), (-0.665, 2.27)], 0.07)
O.add(panel(skin, ws.buffer(0.035), 'f', 0.004, 0.06), 'black', deg=60); O.add(panel(skin, ws, 'f', 0.009, 0.06), 'glass', deg=60)
for s in 'lr':
    door = rpoly([(0.56, 1.36), (1.4, 1.36), (0.92, 2.04), (0.8, 2.12), (0.56, 2.14)], 0.05); big = rpoly([(-0.88, 1.42), (0.4, 1.42), (0.4, 2.16), (-0.88, 2.16)], 0.08)
    for p in (door, big): O.add(panel(skin, p.buffer(0.03), s, 0.004, 0.07), 'black', deg=60); O.add(panel(skin, p, s, 0.009, 0.07), 'glass', deg=60)
    O.add(panel(skin, rpoly([(-0.76, 1.5), (0.3, 1.5), (0.3, 1.86), (-0.76, 1.86)], 0.1), s, 0.013, 0.07), 'frost', deg=60)
    for y in (1.92, 1.97, 2.02): O.add(panel(skin, Polygon([(-0.7, y), (0.24, y + 0.02), (0.24, y + 0.045), (-0.7, y + 0.025)]), s, 0.013, 0.08), 'frost', deg=60)
    for z in (0.62, 0.22): O.add(panel(skin, rpoly([(z, 1.2), (z + 0.2, 1.2), (z + 0.2, 1.245), (z, 1.245)], 0.02), s, 0.03, 0.05), 'chrome')
    for z in (-2.7, -1.35, 0.2, 1.05): O.add(panel(skin, rpoly([(z, 0.68), (z + 0.09, 0.68), (z + 0.09, 0.73), (z, 0.73)], 0.012), s, 0.012, 0.03), 'amber')
back = rpoly([(-0.8, 1.45), (-0.05, 1.45), (-0.05, 2.16), (-0.72, 2.16)], 0.08)
for k in (1, -1):
    from shapely.affinity import scale
    q = scale(back, k, 1, origin=(0, 0)); O.add(panel(skin, q.buffer(0.03), 'b', 0.004, 0.08), 'black'); O.add(panel(skin, q, 'b', 0.009, 0.08), 'glass'); O.add(panel(skin, scale(q, 0.82, 0.6), 'b', 0.013, 0.08), 'frost')
# ---- the face: headlamps, grille with the star, lower intake
for s in (-1, 1):
    # the headlamp goes round the corner: a front part and a side part that meet on the wing
    hl = rpoly([(s * 0.52, 0.9), (s * 0.76, 0.92), (s * 0.87, 0.96), (s * 0.87, 1.035), (s * 0.7, 1.03), (s * 0.54, 1.01)], 0.012); O.add(panel(skin, hl.buffer(0.014), 'f', 0.005, 0.02), 'black', deg=70); O.add(panel(skin, hl, 'f', 0.012, 0.02), 'lampglass', deg=70)
    sd = rpoly([(2.7, 0.95), (2.7, 1.04), (2.5, 1.1), (2.3, 1.13), (2.5, 1.0)], 0.01); q = 'l' if s > 0 else 'r'; O.add(panel(skin, sd, q, 0.013, 0.015), 'lampglass', deg=70)
    O.add(panel(skin, rpoly([(s * 0.52, 0.42), (s * 0.78, 0.44), (s * 0.78, 0.54), (s * 0.5, 0.52)], 0.03), 'f', 0.006, 0.04), 'grille')
    # mirrors
    x = s * 1.03; O.add(box(min(x, s * 1.24), max(x, s * 1.24), 1.42, 1.72, 1.4, 1.56, 0.05), 'black'); O.add(box(min(s * 0.96, s * 1.08), max(s * 0.96, s * 1.08), 1.38, 1.48, 1.42, 1.52, 0.03), 'black'); O.add(box(min(s * 1.05, s * 1.22), max(s * 1.05, s * 1.22), 1.45, 1.69, 1.392, 1.402), 'lampglass')
    # tail lamps on the rear corners, mud flaps, the side step
    t = box(min(s * 0.86, s * 1.0), max(s * 0.86, s * 1.0), 0.86, 1.42, -3.13, -2.98, 0.03); O.add(t, 'lampred'); O.add(box(min(s * 0.862, s * 1.002), max(s * 0.862, s * 1.002), 1.05, 1.14, -3.135, -2.978, 0.02), 'amber'); O.add(box(min(s * 0.862, s * 1.002), max(s * 0.862, s * 1.002), 0.93, 1.0, -3.135, -2.978, 0.02), 'lampglass')
    O.add(box(s * 0.84 - 0.13, s * 0.84 + 0.13, 0.14, 0.42, ZR - 0.49, ZR - 0.478), 'black'); O.add(box(min(s * 0.86, s * 1.04), max(s * 0.86, s * 1.04), 0.24, 0.28, -0.95, 0.9, 0.012), 'alu')
gr = rpoly([(-0.46, 0.72), (0.46, 0.72), (0.5, 1.0), (0.42, 1.04), (-0.42, 1.04), (-0.5, 1.0)], 0.04); O.add(panel(skin, gr, 'f', 0.008, 0.04), 'grille', deg=60)
for y in (0.79, 0.88, 0.97): O.add(panel(skin, rpoly([(-0.45, y), (0.45, y), (0.45, y + 0.03), (-0.45, y + 0.03)], 0.01), 'f', 0.018, 0.05), 'black', deg=60)
zg = 2.86; star = lathe([[-0.01, 0.1], [0.012, 0.1], [0.012, 0.115], [-0.01, 0.115]], 48); star.apply_transform(trimesh.transformations.rotation_matrix(-math.pi / 2, [0, 1, 0])); star.apply_translation([0, 0.885, zg]); O.add(star, 'chrome')
for k in range(3):
    a = math.pi / 2 + k * 2 * math.pi / 3; O.add(trimesh.convex.convex_hull(np.array([[0.105 * math.cos(a), 0.885 + 0.105 * math.sin(a), zg]] + [[0.022 * math.cos(a + q), 0.885 + 0.022 * math.sin(a + q), zg + dz] for q in (-1.05, 1.05) for dz in (-0.008, 0.012)])), 'chrome')
O.add(panel(skin, rpoly([(-0.42, 0.4), (0.42, 0.4), (0.46, 0.56), (-0.46, 0.56)], 0.04), 'f', 0.006, 0.05), 'grille')
for s in (-1, 1): O.add(panel(skin, rpoly([(s * 0.2, 0.9), (s * 0.34, 0.9), (s * 0.34, 0.945), (s * 0.2, 0.945)], 0.012), 'f', 0.026, 0.03), 'blue')
# ---- the blue roof hoods: a shell a few centimetres over the roof's front and rear corners
def hood(z0, z1, k, side_down):
    P = []
    for st in interp(ST):
        if not z1 <= st[0] <= z0: continue
        t = (z0 - st[0]) / (z0 - z1); e = 0.012 + k * math.sin(math.pi * min(1, max(0, t))) ** 0.7; S = section(st); ylow = st[1] - side_down * (0.55 + 0.45 * math.sin(math.pi * t)); T = S[S[:, 1] > ylow]
        x = T[:, 0] / max(1e-6, np.abs(T[:, 0]).max()); T = T + np.c_[x * e * 0.6, np.full(len(T), e), np.zeros(len(T))]; P.append(T)
    n = 40; Q = []
    for T in P:
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(T, axis=0), axis=1))]; u = np.linspace(0, d[-1], n); Q.append(np.c_[[np.interp(u, d, T[:, i]) for i in range(3)]].T)
    V = np.concatenate(Q); F = [[r * n + i, (r + 1) * n + i, (r + 1) * n + i + 1] for r in range(len(Q) - 1) for i in range(n - 1)] + [[r * n + i, (r + 1) * n + i + 1, r * n + i + 1] for r in range(len(Q) - 1) for i in range(n - 1)]
    m = tm(V, F)
    if m.face_normals[:, 1].mean() < 0: m.invert()
    return m
O.add(hood(0.98, 0.32, 0.075, 0.33), 'blue', deg=60); O.add(hood(-2.72, -3.07, 0.05, 0.3), 'blue', deg=60)
O.add(panel(skin, rpoly([(-0.4, 0.8), (0.4, 0.8), (0.34, 0.42), (-0.34, 0.42)], 0.05), 't', 0.115, 0.08), 'white', deg=60)
for x in (-0.3, 0.3): O.add(tube([[x, 2.66, 0.2], [x, 3.0, 0.05]], 0.005), 'black')
# ---- underneath, bumper step, plates' recess
O.add(box(-0.7, 0.7, 0.24, 0.5, -3.0, 2.5, 0.05), 'dark'); O.add(box(-0.62, 0.62, 0.36, 0.42, -3.24, -3.05, 0.015), 'alu'); O.add(box(-0.96, 0.96, 0.36, 0.6, -3.16, -3.0, 0.05), 'greyplastic')
for z in (ZF, ZR): O.add(cyl('x', [0, R, z], 0.06, 1.5, 16), 'dark')
def wheel(s):
    w = 0.115; g = [(lathe([[s * x, r] for x, r in [[-w, 0.215], [-w - 0.008, 0.28], [-w + 0.01, 0.335], [-w + 0.035, R], [w - 0.035, R], [w - 0.01, 0.335], [w + 0.008, 0.28], [w, 0.215]]], 64), 'tyre')]
    rim = lathe([[s * x, r] for x, r in [[0.1, 0.218], [0.112, 0.208], [0.085, 0.2], [0.06, 0.185], [0.07, 0.15], [0.05, 0.09], [0.02, 0.09], [0.02, 0.216]]], 64); g.append((rim, 'rim'))
    for k in range(12): a = 2 * math.pi * k / 12; g.append((cyl('x', [s * 0.066, 0.168 * math.cos(a), 0.168 * math.sin(a)], 0.017, 0.016, 12), 'dark'))
    g.append((cyl('x', [s * 0.07, 0, 0], 0.095, 0.03, 32), 'hub'))
    for k in range(6): a = 2 * math.pi * k / 6 + 0.3; g.append((cyl('x', [s * 0.085, 0.065 * math.cos(a), 0.065 * math.sin(a)], 0.011, 0.02, 6), 'dark'))
    g.append((cyl('x', [0, 0, 0], 0.16, 0.05, 32), 'dark')); return g
orig = {}
for i, (s, z) in enumerate([(1, ZF), (-1, ZF), (1, ZR), (-1, ZR)]):
    n = f'wheel_{i}'; orig[n] = [s * TX, R, z]; by = {}
    for m, mat in wheel(s): by.setdefault(mat, []).append(m)
    for mat, L in by.items(): m = trimesh.util.concatenate(L); m.apply_translation(orig[n]); O.add(m, mat, n)
O.write('scripts/models/raw/sprinter.glb', orig); T = O.tris(); print({k: sum(v.values()) for k, v in T.items()}, T['body'])
