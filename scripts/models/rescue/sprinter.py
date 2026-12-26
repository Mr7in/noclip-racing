"""Tallinn's ambulance: "Mercedes Benz Sprinter 2006" by Max (Sketchfab Max-7215, CC BY 4.0, picked by Martin on 26 Dec 2026), the year of the city's older
ambulances, dressed after his photograph of 603 BFM: red band and bonnet, windows in the side and the rear doors, the white roof hoods with their blue lamps.
The round emblem is left off (his decision). Before 26 Dec evening a Sprinter 907 of our own stood here (git log).
   the source: scripts/models/raw/src/sprinter-2006.glb (not in git; link in CREDITS.md)
   python3 -I scripts/models/rescue/sprinter.py  ->  scripts/models/raw/sprinter.glb"""
import sys, os, io; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from PIL import Image, ImageDraw
ZF, ZR, R, TX = 1.78, -1.885, 0.355, 0.86
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
WHITE, RED, LINE = (242, 243, 243), (214, 24, 30), (150, 153, 157)
S = 3.665 / 3.62; put = lambda v: np.c_[v[:, 0] * S, v[:, 1] * S + 1.281, (v[:, 2] - 1.93) * S + ZF]
os.makedirs('/tmp/resc', exist_ok=True)

# ---- the source: every part in our frame, by material
G = trimesh.load('scripts/models/raw/src/sprinter-2006.glb'); P = {}; PIC = {}
for nd in G.graph.nodes_geometry:
    T, g = G.graph[nd]; m = G.geometry[g]; v = put(trimesh.transform_points(m.vertices, T)); n = m.vertex_normals @ np.linalg.inv(T[:3, :3]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    k = m.visual.material.name; uv = getattr(m.visual, 'uv', None); f = np.asarray(m.faces)
    f = f[(v[f][:, :, 2].min(1) > -3.4)]  # (a stray sliver a metre behind the van)
    P.setdefault(k, []).append((v, n, f, uv)); PIC[k] = getattr(m.visual.material, 'baseColorTexture', None)
skin = trimesh.util.concatenate([tm(v, f) for k in ('Carrosserie', 'Carrosserie_5') for v, n, f, u in P[k]]); skin.merge_vertices()

# ---- the small parts' pictures in one 1024 x 1024 atlas; the French plate painted over
TILE = {'Autre': (0, 0, 512), 'Interrieur': (512, 0, 512), 'material': (0, 512, 512), 'Chassis': (512, 512, 256), 'Chassis_2': (768, 512, 256), 'Phare': (512, 768, 256)}
at = Image.new('RGB', (1024, 1024), (90, 92, 95))
for k, (x, y, s) in TILE.items():
    q = PIC[k].convert('RGB')
    if k == 'Autre': d = ImageDraw.Draw(q); w = q.width / 400; d.rectangle([28 * w, 28 * w, 84 * w, 46 * w], fill=(60, 62, 65))
    at.paste(q.resize((s, s), Image.LANCZOS), (x, y))
at.save('/tmp/resc/sprinter-parts.png')
def tile(k, uv): x, y, s = TILE[k]; u = np.clip(np.c_[uv[:, 0], 1 - uv[:, 1]], 0.002, 0.998); return (u * s + [x, y]) / 1024

# ---- the livery
A = Atlas(-3.25, 2.85, 0.2, 2.72, 1.05, 166, WHITE)
for s in 'lr':
    A.poly(s, [(-3.25, 0.97), (0.2, 0.97), (1.3, 0.93), (2.0, 0.98), (2.85, 0.98), (2.85, 1.7), (1.5, 1.7), (1.5, 1.36), (1.2, 1.29), (-3.25, 1.29)], RED)
    A.poly(s, [(-2.95, 2.27), (0.35, 2.27), (0.35, 2.4), (-2.95, 2.4)], RED)
    A.text(s, -1.2, 1.13, 'TALLINNA KIIRABI', 0.2, WHITE, FONT); A.text(s, -1.95, 1.8, '112', 0.27, RED, FONT); A.text(s, 1.02, 1.12, '10', 0.12, WHITE, FONT)
A.poly('b', [(-1.05, 0.97), (1.05, 0.97), (1.05, 1.29), (-1.05, 1.29)], RED); A.text('b', -0.36, 1.13, 'KIIRABI', 0.145, WHITE, FONT); A.text('b', 0.42, 1.13, '112', 0.145, WHITE, FONT)
A.poly('f', [(-1.05, 2.04), (1.05, 2.04), (1.05, 2.3), (-1.05, 2.3)], RED); A.poly('f', [(-0.86, 1.04), (0.86, 1.04), (1.0, 1.5), (-1.0, 1.5)], RED)
pr, pw = A.patch(0, RED), A.patch(1, WHITE); A.up = lambda c: pr if c[2] > 1.45 and c[1] > 1.0 and abs(c[0]) < 1.1 else pw
A.save('/tmp/resc/sprinter.png')

O = Out()
O.mat('livery', (255, 255, 255), 0.05, 0.28, tex='/tmp/resc/sprinter.png'); O.mat('trim', (255, 255, 255), 0.05, 0.6, tex='/tmp/resc/sprinter-parts.png'); O.mat('lamps', (255, 255, 255), 0.35, 0.12, tex='/tmp/resc/sprinter-parts.png')
O.mat('glass', (18, 26, 30), 0.4, 0.05, alpha=0.62); O.mat('lens', (225, 235, 240), 0.2, 0.03, alpha=0.22); O.mat('dglass', (14, 20, 26), 0.6, 0.06); O.mat('frost', (150, 178, 172), 0.1, 0.35); O.mat('white', WHITE, 0.05, 0.35); O.mat('black', (20, 21, 23), 0.1, 0.7)
O.mat('alu', (176, 179, 183), 0.75, 0.42); O.mat('blue', (16, 44, 168), 0.3, 0.1, emissive=[0.0, 0.02, 0.16]); O.mat('tyre', (255, 255, 255), 0, 0.9, tex='/tmp/resc/sprinter-parts.png')
raw = lambda node, mat, v, n, f, u: O.parts.setdefault(node, {}).setdefault(mat, []).append((v, n, f, u))
used = lambda v, n, f, u: (lambda q, i: (v[q], n[q], i.reshape(-1, 3), None if u is None else u[q]))(*np.unique(f, return_inverse=True))
for k, L in P.items():
    for v, n, f, u in L:
        if k in ('Carrosserie', 'Carrosserie_5'): raw('body', 'livery', *A.wrap(v, n, f))
        elif k == 'Vitre': [raw('body', mt, *used(v, n, q, u)[:3], None) for mt, q in (('lens', f[v[f][:, :, 2].min(1) > 2.05]), ('glass', f[v[f][:, :, 2].min(1) <= 2.05])) if len(q)]
        elif k in ('Autre', 'Interrieur', 'Chassis', 'Chassis_2'): v, n, f, u = used(v, n, f, u); raw('body', 'trim', v, n, f, tile(k, u))
        elif k == 'Phare': raw('body', 'lamps', v, n, f, tile(k, u))
# the wheels: one of the four of each axle pair by its side; 0.37 m in the source, the van's own 0.355 here
orig = {}
for v, n, f, u in P['material']:
    front = v[:, 2].mean() > 0; c = v[f].mean(1)
    for side in (1, -1):
        i = (0 if front else 2) + (side < 0); q = f[c[:, 0] * side > 0]; w, nn, ff, uu = used(v, n, q, u); lo, hi = w.min(0), w.max(0); hub = (lo + hi) / 2; r = (hi[1] - lo[1]) / 2
        o = np.array([side * TX, R, ZF if front else ZR]); w = (w - hub) * [1, R / r, R / r] + o; orig[f'wheel_{i}'] = o.tolist(); raw(f'wheel_{i}', 'tyre', w, nn, ff, tile('material', uu))

# ---- windows of the ambulance: the side ones and the rear doors, frosted with clear waves
from shapely.affinity import scale, affine_transform
for s in 'lr':
    big = rpoly([(-0.86, 1.4), (0.36, 1.4), (0.36, 2.12), (-0.86, 2.12)], 0.09); O.add(panel(skin, big.buffer(0.03), s, 0.006, 0.07), 'black', deg=60); O.add(panel(skin, big, s, 0.011, 0.07), 'dglass', deg=60)
    O.add(panel(skin, rpoly([(-0.8, 1.45), (0.3, 1.45), (0.3, 1.78), (-0.8, 1.72)], 0.05), s, 0.015, 0.07), 'frost', deg=60)
    for i, y in enumerate((1.8, 1.88, 1.96, 2.03)):
        z = np.linspace(-0.78, 0.28, 12); w = 0.022; q = np.r_[np.c_[z, y + 0.025 * np.sin(z * 6 + i)], np.c_[z, y + w + 0.025 * np.sin(z * 6 + i + 0.5)][::-1]]; O.add(panel(skin, Polygon(q), s, 0.015, 0.05), 'frost', deg=60)
    x0 = 0.99 if s == 'l' else -1.12; O.add(box(x0, x0 + 0.13, 0.26, 0.3, -0.85, 0.42, 0.012), 'alu')  # the step under the side door
for k in (1, -1):
    q = scale(rpoly([(0.09, 1.42), (0.74, 1.42), (0.69, 2.1), (0.09, 2.1)], 0.08), k, 1, origin=(0, 0)); O.add(panel(skin, q.buffer(0.03), 'b', 0.006, 0.06), 'black', deg=60); O.add(panel(skin, q, 'b', 0.011, 0.06), 'dglass', deg=60); O.add(panel(skin, scale(q, 0.84, 0.62), 'b', 0.015, 0.06), 'frost', deg=60)

# ---- KIIRABI on the bonnet, as panes
from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties
import shapely
def letters(txt, h, cx, cz, mat, off=0.01):
    tp = TextPath((0, 0), txt, size=1, prop=FontProperties(fname=FONT)); L = [Polygon(p).buffer(0) for p in tp.to_polygons() if len(p) > 3]; L.sort(key=lambda q: -q.area); outs = []
    for q in L:
        host = next((i for i, o in enumerate(outs) if o.contains(q.representative_point())), None)
        if host is None: outs.append(q)
        else: outs[host] = outs[host].difference(q)
    b = tp.get_extents(); k = h / b.height
    for q in outs:
        g = affine_transform(q, [k, 0, 0, -k, cx - k * (b.x0 + b.width / 2), cz + k * (b.y0 + b.height / 2)])
        for part in getattr(g, 'geoms', [g]):
            for t in shapely.constrained_delaunay_triangles(part).geoms:
                c = np.array(t.exterior.coords[:3]); loc, ri, _ = skin.ray.intersects_location(np.c_[c[:, 0], np.full(3, 9.0), c[:, 1]], np.tile([0, -1.0, 0], (3, 1)), multiple_hits=False)
                if len(ri) < 3: continue
                H = np.zeros((3, 3)); H[ri] = loc; H[:, 1] += off; m = tm(H, [[0, 1, 2]])
                if m.face_normals[0][1] < 0: m.invert()
                O.add(m, mat)
letters('KIIRABI', 0.15, 0, 2.37, 'white')

# ---- the roof hoods: white shells over the front and the rear of the roof, three blue lamps to a corner; two more in the bonnet's vents
roof = lambda z: float(skin.vertices[np.abs(skin.vertices[:, 2] - z) < 0.25][:, 1].max()) if (np.abs(skin.vertices[:, 2] - z) < 0.25).any() else 2.55
yt = max(roof(-0.5), 2.54)
fr = tower([(2.24, 0.80, -0.35, 0.72, 0.3, 0.06, 0.13), (2.34, 0.86, -0.4, 0.75, 0.32, 0.06, 0.14), (2.48, 0.86, -0.42, 0.68, 0.32, 0.08, 0.13), (2.6, 0.82, -0.42, 0.5, 0.32, 0.1, 0.1), (2.68, 0.7, -0.4, 0.28, 0.3, 0.14, 0.06), (2.71, 0.5, -0.3, 0.1, 0.24, 0.16, 0.03)])
O.add(fr, 'white', deg=60)
for s in (-1, 1):
    for x in (0.36, 0.52, 0.68):
        q = rpoly([(s * x - 0.062, 2.37), (s * x + 0.062, 2.37), (s * x + 0.062, 2.465), (s * x - 0.062, 2.465)], 0.015); O.add(panel(fr, q.buffer(0.018), 'f', 0.006, 0.03), 'black', deg=60); O.add(panel(fr, q, 'f', 0.016, 0.03), 'blue', deg=60)
    q = rpoly([(0.36, 2.37), (0.52, 2.37), (0.52, 2.465), (0.36, 2.465)], 0.015); O.add(panel(fr, q.buffer(0.018), 'l' if s > 0 else 'r', 0.006, 0.03), 'black', deg=60); O.add(panel(fr, q, 'l' if s > 0 else 'r', 0.016, 0.03), 'blue', deg=60)
rr = tower([(2.36, 0.80, -3.1, -2.5, 0.1, 0.16, 0), (2.5, 0.83, -3.12, -2.48, 0.1, 0.18, 0), (2.62, 0.78, -3.06, -2.5, 0.1, 0.18, 0), (2.66, 0.66, -2.98, -2.56, 0.1, 0.18, 0)]); O.add(rr, 'white', deg=60)
for s in (-1, 1):
    q = rpoly([(s * 0.42, 2.46), (s * 0.66, 2.46), (s * 0.66, 2.56), (s * 0.42, 2.56)], 0.015); O.add(panel(rr, q, 'b', 0.014, 0.04), 'blue', deg=60)
    q = rpoly([(-2.9, 2.46), (-2.66, 2.46), (-2.66, 2.56), (-2.9, 2.56)], 0.015); O.add(panel(rr, q, 'l' if s > 0 else 'r', 0.014, 0.04), 'blue', deg=60)
    y0 = float(skin.ray.intersects_location([[s * 0.43, 9, 2.0]], [[0, -1.0, 0]], multiple_hits=False)[0][0][1]); O.add(box(s * 0.43 - 0.075, s * 0.43 + 0.075, y0 - 0.02, y0 + 0.07, 1.8, 1.88, 0.02), 'blue')
O.add(box(-0.2, 0.2, 2.7, 2.76, -0.2, 0.05, 0.02), 'white')
for x, z in ((-0.35, 0.1), (0.42, -0.9)): O.add(tube([[x, 2.55, z], [x, 3.0, z - 0.12]], 0.005), 'black')
O.write('scripts/models/raw/sprinter.glb', orig); T = O.tris(); print({k: sum(v.values()) for k, v in T.items()}, T['body'])
b = skin.bounds; print('body', b.round(3).tolist(), {k: v for k, v in orig.items()})
