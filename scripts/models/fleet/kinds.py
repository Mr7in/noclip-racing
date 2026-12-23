# kinds.py: the three liveries (photos: bref sheets, 23 Dec 2026) and the build. python3 kinds.py [kind...]
from bake import *
def raw(f): D = np.load(f'{T}/{f}.npz', allow_pickle=True); return D['P'], D['M'], D['N'], D['C']
def simple(f, n): return np.fromfile(f'{T}/{f}.s{n}', 'f4').reshape(-1, 3, 3).astype(float)
SGN = dict(R=1, L=-1)
# ---- the trolley: a Solaris Trollino 12 in TLT's white and blue ----
BL, LB = 0x2f86d8, 0x6bb8ea
def tcls(n):
    if n.startswith('Translucent') or n == 'Color_M09_0': return 'glass'
    if n in ('Color_F19_1', 'Color_M05', 'Color_M02', 'Color_M04', 'Color_M03', 'Cladding_Stucco_White_1_0', 'Cladding_Stucco_White_1') or 'logo' in n: return 'body'
    if n == 'Color_I08': return 'trim'
    if n in ('Color_008_4', 'Asphalt_New_1'): return 'tyre'
    return n
def tpaint(A, v, m, z):
    b = m['body'] | m['trim']
    if v in 'RL':
        A.poly([(-7, 0), (7, 0), (7, 4), (-7, 4)], 0xf1f3f2, m['trim'])
        for a in ((-5.95, 1.5), (-2.75, 2.1), (.55, 1.25), (4.9, 1.6)): x, w = a; A.poly([(x, .2), (x + w, .2), (x + w + .62, 1.3), (x + .62, 1.3)], BL, b); A.poly([(x + w + .12, .2), (x + w + .3, .2), (x + w + .92, 1.3), (x + w + .74, 1.3)], LB, b)
        for i in range(21): x = -5.95 + i * .56; A.poly([(x, 2.62), (x + .32, 2.62), (x + .47, 2.86), (x + .15, 2.86)], LB, b)
        A.poly([(1.25, 2.6), (3.3, 2.6), (2.95, 2.9), (1.6, 2.9)], 0x16181a, b | m['glass']); A.text(2.27, 2.745, '3 Kaubamaja', .15, 0xffd27a)
        A.text(-1.35 if v == 'R' else 3.3, 1.12, 'tlt', .3, 0x2a3f7a, OBL)
    if v == 'F':
        A.poly([(-1.4, 0), (1.4, 0), (1.4, 1.12), (-1.4, 1.12)], BL, b); A.text(0, 2.62, 'Kaubamaja', .2, 0xf6f4ea)
        A.text(0, .93, 'Tallinna Linnatransport', .07, 0xf1f3f2)
    if v == 'B': A.poly([(-1.4, 0), (1.4, 0), (1.4, 1.25), (-1.4, 1.25)], BL, b); A.text(0, 2.62, '3', .3, 0xffd27a)
def thide(v, P, K): c = P.mean(1); return (np.abs(c[:, 2]) > 1.31) if v in 'RL' else (c[:, 1] > 3.32) if v == 'T' else (c[:, 1] > 3.3) | (np.abs(c[:, 2]) > 1.29)
TROL = dict(own=dict(body=0xf1f3f2, trim=BL, glass=0x1f272e, tyre=0x1c1d1f), paint=tpaint, cls=tcls, tone=lambda P: (P[:, :, 1].min(1) > 3.24) & (P[:, :, 0].max(1) < 1.2) & (np.abs(P.mean(1)[:, 2]) < .75), toned=0xd8ac3c, hide=thide, k=66, size=(1024, 1024))
# ---- Lux Express: an Irizar i6, graphite, gold LUX, a red line and a red tail ----
GR, RED, GOLD = 0x4a4c52, 0xc4262b, 0xe2b34e
def lcls(n): return 'body' if n in ('bodi', 'PASS', 'BESI', 'besi', 'BESI_ALAS', 'kayu', 'KAYU__PUTIH') else 'glass' if n in ('KACA', 'HITAM_GLOSS', 'kain_kursi') else 'tyre' if n == 'material_18' else 'rim' if n == 'material' else 'lamp' if n in ('KACA_LAMPU', 'lampu') else 'chrome' if n == 'krum' else 'dark'
def lpaint(A, v, m, z):
    b = m['body']
    if v in 'RL':
        on = b | m.get('chrome', b)
        A.poly([(-6.2, 1.38), (4.0, 1.38), (4.0, 2.42), (-6.2, 2.42)], 0x33353a, b)
        A.line([(-6.7, .98), (6.6, .98)], .15, RED, b)
        A.poly([(-7, .9), (-5.85, .9), (-5.45, 4.3), (-7, 4.3)], RED, b); A.line([(-5.8, .9), (-5.42, 4.2)], .07, 0xdadcdd, b)
        c = -.6; W = 'LUX'; A.text(c - 1.25 * SGN[v], 1.9, W, .92, GOLD, OBL); A.text(c + 1.42 * SGN[v], 1.72, 'Express', .46, 0xc3c6c9, OBL)
    if v == 'F': A.text(.42, 3.37, 'LUX', .24, GOLD, OBL); A.text(-.36, 3.35, 'Express', .15, 0xd3d6d8, OBL); A.poly([(-.27, .47), (.27, .47), (.27, .59), (-.27, .59)], 0xf2f3f1); A.text(0, .53, '642 TJW', .1, 0x111111); A.text(0, 1.13, 'irizar', .12, 0xcfd2d4)
    if v == 'B': A.poly([(-1.4, 0), (1.4, 0), (1.4, 4.4), (-1.4, 4.4)], RED, b); A.text(-.35 + .7, 1.95, 'LUX', .42, GOLD, OBL); A.text(-.42, 1.88, 'Express', .24, 0xf0f0f0, OBL); A.poly([(-.27, .8), (.27, .8), (.27, .92), (-.27, .92)], 0xf2f3f1); A.text(0, .86, '642 TJW', .1, 0x111111)
    if v == 'T': A.poly([(-7, -2), (-5.6, -2), (-5.45, 2), (-7, 2)], RED, b)
def lhide(v, P, K): c = P.mean(1); return (np.abs(c[:, 2]) > 1.405) if v in 'RL' else (c[:, 0] > 6.0) & (np.abs(c[:, 2]) > 1.2) if v in 'F' else np.zeros(len(P), bool)
LUX = dict(own=dict(body=GR, glass=0x1c2228, tyre=0x1b1c1e, rim=0xb9bdc0, lamp=0xdfe4e6, chrome=0x9da1a5, dark=0x222427), paint=lpaint, cls=lcls, hide=lhide, k=66, size=(1024, 1088))
# ---- Elron: a Stadler FLIRT, orange, a black window band, white lines, a dark grey nose ----
OR, DG, BK, WH = 0xf0681f, 0x43464b, 0x17191c, 0xf4f4f2
def ecls(n): return dict(White='body', material='trim', gray='gray', material_0='gray', Black='dark', Yellow='band', Blue='band').get(n, 'glass')
def epaint(A, v, m, z):
    b = m['body'] | m['trim'] | m['band']; d = m['dark'] | m['gray']; g = m['glass']; al = b | d | g
    X0, X1 = (9.3, 31) if A.cab else (-9.3, 9.3)
    if v in 'RL':
        A.poly([(-40, .72), (40, .72), (40, 5), (-40, 5)], OR, b | d); A.poly([(-40, 3.36), (40, 3.36), (40, 5), (-40, 5)], DG, al)
        end = 25.1 if A.cab else 9.4; band = [(X0 - .5 if A.cab else -9.8, 1.12), (end, 1.12)] + ([(end + .95 * np.sin(t), 1.95 - .83 * np.cos(t)) for t in np.linspace(0, np.pi, 14)] if A.cab else [(9.8, 1.12), (9.8, 2.78)]) + [(end, 2.78), (X0 - .5 if A.cab else -9.8, 2.78)]
        A.poly(band, BK, b | d)
        for x in ((14.99, 20.64) if A.cab else (-2.32, 3.3)):
            A.poly([(x - .74, .72), (x + .74, .72), (x + .74, 2.86), (x - .74, 2.86)], OR, b | d); A.line([(x - .72, .74), (x - .72, 2.84), (x + .72, 2.84), (x + .72, .74)], .06, WH, b | d)
            for s in (-1, 1):
                for o in (0, .34): A.line([(x + s * (2.3 + o), .74), (x + s * (1.55 + o * .8), 1.2), (x + s * (1.14 + o * .7), 1.95), (x + s * (1.02 + o * .6), 3.3)], .1, WH, al)
        if A.cab:
            A.poly([(26.7, 1.72), (30.4, 1.72), (29.55, 2.75), (28.4, 3.2), (27.3, 3.2), (26.75, 2.7)], BK, b | d | g); A.poly([(28.0, 5), (28.0, 3.36), (28.7, 3.3), (29.4, 2.95), (30.05, 2.3), (30.5, 1.62), (32, 1.6), (32, 5)], DG, b | d)
            A.poly([(40, 1.2), (28.2, 1.14), (26.2, 1.22), (25.7, 1.52), (26.3, 1.66), (27.6, 1.44), (40, 1.42)], WH, b | d); A.poly([(27.6, 1.3), (26.4, 1.36), (26.1, 1.5), (26.5, 1.55), (27.6, 1.42)], OR, b | d)
            A.poly([(27.9, 2.0), (28.5, 2.0), (28.5, 2.75), (27.9, 2.75)], 0x3b444c, b | d | g)
        else: A.text(-6.5, .94, 'elron', .26, WH)
    if v in 'FB':
        A.poly([(-2, 0), (2, 0), (2, 5), (-2, 5)], OR, b); A.poly([(-1.02, 1.66), (1.02, 1.66), (1.12, 2.5), (.95, 4.4), (-.95, 4.4), (-1.12, 2.5)], DG, b | d); A.poly([(-1.5, 1.2), (1.5, 1.2), (1.5, 1.38), (-1.5, 1.38)], WH, al); A.poly([(-.95, 1.38), (.95, 1.38), (1, 1.64), (-1, 1.64)], 0xb0161c, al)
        A.poly([(-.95, 1.9), (.95, 1.9), (.86, 3.55), (-.86, 3.55)], 0x171c21, al); A.text(0, 3.36, 'TALLINN', .16, 0xffb52e)
        for s in (-1, 1): A.poly([(s * 1.05, 1.68), (s * 1.38, 1.76), (s * 1.36, 1.95), (s * 1.08, 1.86)], 0x1a1c1f, al); A.poly([(s * 1.1, 1.73), (s * 1.28, 1.78), (s * 1.27, 1.88), (s * 1.12, 1.83)], 0xf3f1df, al); A.poly([(s * .95, .75), (s * 1.35, .78), (s * 1.35, 1.12), (s * .95, 1.12)], 0x2b2d30, al)
    if v == 'T':
        A.poly([(-40, -3), (40, -3), (40, 3), (-40, 3)], 0x55585c, al)
        for x in ((12, 15.5, 19, 22.5) if A.cab else (-6, -2, 2, 6)): A.poly([(x, -.8), (x + 2.4, -.8), (x + 2.4, .8), (x, .8)], 0x7a7e82, al)
EL = dict(own=dict(body=OR, trim=OR, glass=0x2b353e, dark=0x202225, gray=0x3d4044, band=BK), cls=ecls)
def cap(x, g): Q = [np.array(p, float) for p in ((x, .45, -1.38), (x, .45, 1.38), (x, 3.3, 1.38), (x, 3.75, .8), (x, 3.75, -.8), (x, 3.3, -1.38))]; return np.array([[Q[0], Q[i], Q[i + 1]][::-g] for i in range(1, 5)])  # a car's end is open in the model
def part(shell, ok): P, M, N, C = shell; return P[ok], M[ok], N, C[ok]
def go(name, shell, S, spec, **more):
    q = {**spec, **more}; B = bake(name, shell, q['cls'], q['own'], q['paint'], q['k'], size=q['size'], hide=q.get('hide'), tone=q.get('tone'), toned=q.get('toned', 0)); out = {}
    Image.fromarray((np.clip(B['atlas'], 0, 1) * 255).astype('u1')).save(f'{T}/{name}.png'); Image.fromarray((np.dstack([B['rough'] * 0, B['rough'], B['metal']]) * 255).astype('u1')).resize((B['size'][0] // 2, B['size'][1] // 2)).save(f'{T}/{name}_mr.png')
    for lod, s in S.items():
        P, nn, uv = dress(B, s); np.concatenate([P.reshape(-1, 3), nn.reshape(-1, 3), uv.reshape(-1, 2)], 1).astype('f4').tofile(f'{T}/{name}_{lod}.arr'); out[lod] = (P, uv)
    return B, out
def render(f, B, P, uv, az=35, el=14, k=80):  # a look at the result, textured
    a, e = np.radians(az), np.radians(el); d = np.array([np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)]); r = np.cross((0, 1., 0), d); r /= np.linalg.norm(r); u = np.cross(d, r); lo = ((P @ r).min(), (P @ u).max()); im, z, idb, t = view(P.astype('f4'), np.zeros((len(P), 3, 3), 'f4'), np.zeros(len(P), 'i4'), r, u, k); H, W = t.shape; yy, xx = np.mgrid[:H, :W]; ok = t >= 0; T_ = t[ok]; X = np.stack([(P @ r - lo[0]) * k, (lo[1] - P @ u) * k], -1)[T_]; p = np.stack([xx[ok] + .5, yy[ok] + .5], -1)
    v0, v1, v2 = X[:, 1] - X[:, 0], X[:, 2] - X[:, 0], p - X[:, 0]; D = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]; D[np.abs(D) < 1e-9] = 1e-9; b1 = (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / D; b2 = (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / D; w = uv[T_, 0] * (1 - b1 - b2)[:, None] + uv[T_, 1] * b1[:, None] + uv[T_, 2] * b2[:, None]
    A = B['atlas']; c = A[np.clip((w[:, 1] * A.shape[0]).astype(int), 0, A.shape[0] - 1), np.clip((w[:, 0] * A.shape[1]).astype(int), 0, A.shape[1] - 1)]; n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None]; I = np.full((H, W, 3), .82); I[ok] = c * (.6 + .4 * np.clip(n[T_] @ np.array([.3, .85, .43]), 0, 1))[:, None]; save(I, f)
if __name__ == '__main__':
    want = sys.argv[1:] or ['trolley', 'lux', 'elron']
    for n, f, sp in (('trolley', 'trollino12', TROL), ('lux', 'irizar-i6', LUX)):
        if n in want: B, o = go(n, raw(f), dict(hi=simple(f, 7000), lo=simple(f, 2400 if n == 'trolley' else 1200)), sp); render(f'{T}/{n}1.jpg', B, *o['hi']); render(f'{T}/{n}2.jpg', B, *o['hi'], az=215, el=20); render(f'{T}/{n}3.jpg', B, *o['lo'], k=50)
    if 'elron' in want:
        s = raw('rabe523'); c = s[0].mean(1)
        for n, cab, t in (('elron_cab', True, lambda c: c[:, 0] > 9.29), ('elron_mid', False, lambda c: np.abs(c[:, 0]) < 9.29)):
            def pa(A, v, m, z, cab=cab): A.cab = cab; A.mid = 1; epaint(A, v, m, z)
            S = {}
            for lod, k in (('hi', 7000), ('lo', 1200)): q = simple('rabe523', k); S[lod] = np.concatenate([q[t(q.mean(1))]] + [cap(x, g) for x, g in (((9.33, -1),) if cab else ((-9.2, -1), (9.2, 1)))])
            B, o = go(n, part(s, t(c)), S, EL, paint=pa, k=47, size=(1024, 1152)); render(f'{T}/{n}1.jpg', B, *o['hi'], k=55); render(f'{T}/{n}3.jpg', B, *o['lo'], az=70, k=40)
