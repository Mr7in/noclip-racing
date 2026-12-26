"""Small modelling kit for the emergency vehicles (scripts/models/rescue): solids in numpy, booleans with manifold3d, livery by projection.
Frame = car.js body frame: x left, y up (ground 0), z forward (0 = the physics' centre of mass). Metres."""
import json, struct, math
import numpy as np, trimesh, manifold3d as m3
from scipy.spatial import Delaunay
from shapely.geometry import Polygon, Point
from shapely.prepared import prep

def tm(v, f): return trimesh.Trimesh(np.asarray(v, float), np.asarray(f, int), process=False)

def rrect(hw, z0, z1, rf, rb, n=8, bulge=0.0):
    """plan outline, counter-clockwise seen from above: half width hw, z0 back .. z1 front, corner radii; bulge: how far the front bows out in the middle"""
    P = []
    def arc(cx, cz, r, a0, a1):
        for i in range(n + 1):
            a = math.radians(a0 + (a1 - a0) * i / n); P.append([cx + r * math.cos(a), cz + r * math.sin(a)])
    arc(-hw + rb, z0 + rb, rb, 180, 270); arc(hw - rb, z0 + rb, rb, 270, 360); arc(hw - rf, z1 - rf, rf, 0, 90)
    for i in range(1, 8): x = (hw - rf) * (1 - 2 * i / 8); P.append([x, z1])
    arc(-hw + rf, z1 - rf, rf, 90, 180)
    P = np.array(P)
    if bulge: k = np.clip((P[:, 1] - (z1 - 0.4)) / 0.4, 0, 1); P[:, 1] += bulge * k * (1 - (P[:, 0] / hw) ** 2)
    return P

def loft(rings, cap=True):
    """rings: list of (n,3) arrays, all with the same n, bottom to top; closed solid"""
    n = len(rings[0]); V = np.concatenate(rings); F = []
    for r in range(len(rings) - 1):
        for i in range(n):
            a, b = r * n + i, r * n + (i + 1) % n; F += [[a, b, b + n], [a, b + n, a + n]]
    V = list(V)
    if cap:
        for r, s in ((0, -1), (len(rings) - 1, 1)):
            c = len(V); V.append(np.mean(rings[r], 0))
            for i in range(n):
                a, b = r * n + i, r * n + (i + 1) % n; F.append([c, b, a] if s < 0 else [c, a, b])
    m = tm(V, F)
    if m.volume < 0: m.invert()
    return m

def tower(levels, **k):
    """levels: (y, hw, z0, z1, rf, rb, bulge)"""
    return loft([np.c_[p[:, 0], np.full(len(p), L[0]), p[:, 1]] for L in levels for p in [rrect(*L[1:6], bulge=L[6], **k)]])

def box(x0, x1, y0, y1, z0, z1, r=0.0, seg=3):
    """box with rounded edges"""
    if r <= 0: b = trimesh.creation.box(extents=[x1 - x0, y1 - y0, z1 - z0]); b.apply_translation([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]); return b
    r = min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01)
    s = trimesh.creation.icosphere(subdivisions=1 if r < 0.045 or seg < 3 else seg - 1, radius=1).vertices
    P = np.array([[cx + r * p[0], cy + r * p[1], cz + r * p[2]] for cx in (x0 + r, x1 - r) for cy in (y0 + r, y1 - r) for cz in (z0 + r, z1 - r) for p in s])
    return trimesh.convex.convex_hull(P)

def cyl(axis, c, r, h, seg=32, r2=None):
    m = trimesh.creation.cylinder(radius=r, height=h, sections=seg)
    if r2 is not None: k = m.vertices[:, 2] > 0; m.vertices[k, :2] *= r2 / r
    R = {'z': np.eye(4), 'x': trimesh.transformations.rotation_matrix(math.pi / 2, [0, 1, 0]), 'y': trimesh.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0])}[axis]
    m.apply_transform(R); m.apply_translation(c); return m

def tube(pts, r, seg=10):
    out = []
    for a, b in zip(pts[:-1], pts[1:]):
        m = trimesh.creation.cylinder(radius=r, segment=[a, b], sections=seg); out.append(m)
    for p in pts[1:-1]: s = trimesh.creation.icosphere(subdivisions=1, radius=r); s.apply_translation(p); out.append(s)
    return trimesh.util.concatenate(out)

def lathe(prof, seg=48):
    """profile (x along the axle, r), closed ring of points -> solid of revolution about x"""
    P = np.array(prof); n = len(P); V, F = [], []
    for s in range(seg):
        a = 2 * math.pi * s / seg
        for x, r in P: V.append([x, r * math.sin(a), r * math.cos(a)])
    for s in range(seg):
        t = (s + 1) % seg
        for i in range(n):
            j = (i + 1) % n; F += [[s * n + i, t * n + i, t * n + j], [s * n + i, t * n + j, s * n + j]]
    m = tm(V, F)
    if m.volume < 0: m.invert()
    return m

def man(m): m = m.copy(); m.merge_vertices(); return m3.Manifold(m3.Mesh(np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.uint32)))
def cut(a, *bs):
    A = man(a)
    for b in bs: A = A - man(b)
    q = A.to_mesh(); return tm(q.vert_properties[:, :3], q.tri_verts)
def join(*bs):
    A = man(bs[0])
    for b in bs[1:]: A = A + man(b)
    q = A.to_mesh(); return tm(q.vert_properties[:, :3], q.tri_verts)

def rpoly(pts, r=0.05, n=5):
    p = Polygon(pts); return p.buffer(-r, join_style=2).buffer(r, quad_segs=n)
def cr2(a, b): return a[0] * b[1] - a[1] * b[0]
def fill(poly, step):
    x0, y0, x1, y1 = poly.bounds; B = []
    L = poly.exterior.length; k = max(8, int(L / step)); B = [list(poly.exterior.interpolate(i / k, normalized=True).coords[0]) for i in range(k)]
    B += [list(c) for c in poly.exterior.coords[:-1]]
    inner = prep(poly.buffer(-step * 0.45)); G = [[x, y] for x in np.arange(x0, x1, step) for y in np.arange(y0, y1, step) if inner.contains(Point(x, y))]
    P = np.unique(np.round(np.array(B + G), 5), axis=0); T = Delaunay(P).simplices; pp = prep(poly.buffer(1e-4))
    T = [t for t in T if pp.contains(Point(*P[t].mean(0))) and abs(cr2(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]])) > 1e-8]
    return P, np.array(T), len(B)
def panel(skin, poly, side, off=0.006, step=0.06, thick=0.0):
    """a pane lying on the skin: poly in (z, y) for side 'l' / 'r', in (x, y) for 'f' / 'b', (x, z) for 't'; off: how far it stands out"""
    P, T, _ = fill(poly, step); D = {'l': (-1, 0, 0), 'r': (1, 0, 0), 'f': (0, 0, -1), 'b': (0, 0, 1), 't': (0, -1, 0)}[side]
    if side in 'lr': O = np.c_[np.full(len(P), 5.0 if side == 'l' else -5.0), P[:, 1], P[:, 0]]
    elif side in 'fb': O = np.c_[P[:, 0], P[:, 1], np.full(len(P), 9.0 if side == 'f' else -9.0)]
    else: O = np.c_[P[:, 0], np.full(len(P), 9.0), P[:, 1]]
    d = np.tile(np.array(D, float), (len(P), 1))
    loc, ri, ti = skin.ray.intersects_location(O, d, multiple_hits=False)
    H = np.full((len(P), 3), np.nan); H[ri] = loc
    ok = ~np.isnan(H[:, 0]); T = [t for t in T if ok[t].all()]
    # out along the skin's own normal there (along the view it would sink into a surface seen at a slant)
    N = np.tile(-np.array(D, float), (len(P), 1)); vn = skin.vertex_normals[skin.faces[ti]].mean(1); fn = skin.face_normals[ti]; k = (vn * fn).sum(1) > 0.9; N[ri] = np.where(k[:, None], vn, fn)
    V = H + N * off; V[~ok] = 0
    m = tm(V, T); n = m.face_normals.mean(0)
    if np.dot(n, D) > 0: m.invert()
    m.remove_unreferenced_vertices(); return m

def prism(poly, side, a0, a1):
    """a polygon pushed through space: (z, y) for 'l' / 'r' from x a0 to a1, (x, y) for 'f' / 'b' from z a0 to a1"""
    m = trimesh.creation.extrude_polygon(poly, a1 - a0); v = m.vertices.copy(); h = v[:, 2] + a0
    m = tm(np.c_[v[:, 0], v[:, 1], h] if side in 'fb' else np.c_[h, v[:, 1], v[:, 0]], m.faces)
    if m.volume < 0: m.invert()
    return m
def both(a, b): q = (man(a) ^ man(b)).to_mesh(); return tm(q.vert_properties[:, :3], q.tri_verts)
def onto(skin, side, pts, off):
    """points (as for panel) laid on the skin, off metres out along the view"""
    P = np.array(pts, float); D = np.array({'l': (-1, 0, 0), 'r': (1, 0, 0), 'f': (0, 0, -1), 'b': (0, 0, 1)}[side], float)
    O = np.c_[np.full(len(P), 5.0 if side == 'l' else -5.0), P[:, 1], P[:, 0]] if side in 'lr' else np.c_[P[:, 0], P[:, 1], np.full(len(P), 9.0 if side == 'f' else -9.0)]
    loc, ri, _ = skin.ray.intersects_location(O, np.tile(D, (len(P), 1)), multiple_hits=False); H = np.full((len(P), 3), np.nan); H[ri] = loc - D * off; return H[~np.isnan(H[:, 0])]
def glyphs(txt, h, font, cx=0, cy=0, flip=1):
    """the letters of a word as polygons with their holes, h high, centred on cx, cy"""
    from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties
    from shapely.affinity import affine_transform
    tp = TextPath((0, 0), txt, size=1, prop=FontProperties(fname=font)); L = sorted([Polygon(p).buffer(0) for p in tp.to_polygons() if len(p) > 3], key=lambda q: -q.area); outs = []
    for q in L:
        i = next((i for i, o in enumerate(outs) if o.contains(q.representative_point())), None)
        if i is None: outs.append(q)
        else: outs[i] = outs[i].difference(q)
    b = tp.get_extents(); k = h / b.height
    return [affine_transform(q, [k * flip, 0, 0, k, cx - k * flip * (b.x0 + b.width / 2), cy - k * (b.y0 + b.height / 2)]) for q in outs]

def creased(m, deg=38):
    """split vertices where faces meet sharper than deg; smooth normals inside each smooth patch"""
    m = m.copy(); m.merge_vertices(digits_vertex=5); F = m.faces; N = m.face_normals; A = m.area_faces
    c = math.cos(math.radians(deg)); vf = [[] for _ in range(len(m.vertices))]
    for i, f in enumerate(F):
        for v in f: vf[v].append(i)
    V, NN, idx, key = [], [], np.zeros_like(F), {}
    for i, f in enumerate(F):
        for k, v in enumerate(f):
            n = sum((N[j] * A[j] for j in vf[v] if N[i] @ N[j] > c), np.zeros(3)); l = np.linalg.norm(n); n = n / l if l > 1e-12 else N[i]
            q = (v, *np.round(n, 3))
            if q not in key: key[q] = len(V); V.append(m.vertices[v]); NN.append(n)
            idx[i, k] = key[q]
    return np.array(V), np.array(NN), idx

class Out:
    """the glb: nodes body, wheel_0..3; a material per name"""
    def __init__(s): s.mats, s.parts, s.tex = {}, {}, []
    def mat(s, name, rgb, metal=0.0, rough=0.6, alpha=1.0, tex=None, emissive=None, cc=False):
        lin = [((c / 255 + 0.055) / 1.055) ** 2.4 if c > 10.3 else c / 255 / 12.92 for c in rgb]
        m = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [*lin, alpha], 'metallicFactor': metal, 'roughnessFactor': rough}}
        if tex: s.tex.append(tex); m['pbrMetallicRoughness']['baseColorTexture'] = {'index': len(s.tex) - 1}
        if alpha < 1: m['alphaMode'] = 'BLEND'
        if emissive: m['emissiveFactor'] = emissive
        s.mats[name] = m
    def add(s, mesh, mat, node='body', deg=38, uv=None):
        V, N, F = creased(mesh, deg); U = None
        if uv is not None: V, N, F, U = uv.wrap(V, N, F)
        s.parts.setdefault(node, {}).setdefault(mat, []).append((V, N, F, U))
    def tris(s): return {n: {m: sum(len(p[2]) for p in L) for m, L in P.items()} for n, P in s.parts.items()}
    def write(s, path, origin={}):
        B = bytearray(); J = dict(asset={'version': '2.0', 'generator': 'Tallinn Racing, scripts/models/rescue'}, scene=0, scenes=[{'nodes': []}], nodes=[], meshes=[], materials=list(s.mats.values()), accessors=[], bufferViews=[], buffers=[], images=[], textures=[], samplers=[{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}])
        ids = {n: i for i, n in enumerate(s.mats)}
        def acc(a, ct, ty, tgt):
            while len(B) % 4: B.append(0)
            J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': a.nbytes, 'target': tgt}); B.extend(a.tobytes())
            q = {'bufferView': len(J['bufferViews']) - 1, 'componentType': ct, 'count': a.shape[0] if ty != 'SCALAR' else a.size, 'type': ty}
            if ty == 'VEC3': q['min'] = a.min(0).tolist(); q['max'] = a.max(0).tolist()
            J['accessors'].append(q); return len(J['accessors']) - 1
        for node, P in s.parts.items():
            o = np.array(origin.get(node, [0, 0, 0]), float); prims = []
            for mat, L in P.items():
                V, N, F, U, k = [], [], [], [], 0
                for v, n, f, u in L: V.append(v - o); N.append(n); F.append(f + k); k += len(v); U.append(u)
                at = {'POSITION': acc(np.concatenate(V).astype('f4'), 5126, 'VEC3', 34962), 'NORMAL': acc(np.concatenate(N).astype('f4'), 5126, 'VEC3', 34962)}
                if U[0] is not None: at['TEXCOORD_0'] = acc(np.concatenate(U).astype('f4'), 5126, 'VEC2', 34962)
                prims.append({'attributes': at, 'indices': acc(np.concatenate(F).astype('u4').ravel(), 5125, 'SCALAR', 34963), 'material': ids[mat]})
            J['meshes'].append({'name': node, 'primitives': prims}); J['nodes'].append({'name': node, 'mesh': len(J['meshes']) - 1, 'translation': o.tolist()}); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
        for t in s.tex:
            while len(B) % 4: B.append(0)
            d = open(t, 'rb').read(); J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(d)}); B.extend(d)
            J['images'].append({'bufferView': len(J['bufferViews']) - 1, 'mimeType': 'image/png'}); J['textures'].append({'source': len(J['images']) - 1, 'sampler': 0})
        for k in ('images', 'textures'):
            if not J[k]: del J[k]
        while len(B) % 4: B.append(0)
        J['buffers'] = [{'byteLength': len(B)}]; j = json.dumps(J).encode(); j += b' ' * (-len(j) % 4)
        open(path, 'wb').write(struct.pack('<4sIII4s', b'glTF', 2, 12 + 8 + len(j) + 8 + len(B), len(j), b'JSON') + j + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))

class Atlas:
    """one picture for the painted skin: left and right side (z, y), front and back (x, y); PX pixels a metre; drawn twice as big and scaled down"""
    def __init__(s, z0, z1, y0, y1, hw, px, base):
        from PIL import Image, ImageDraw
        s.z0, s.z1, s.y0, s.y1, s.hw, s.px = z0, z1, y0, y1, hw, px; s.w, s.h, s.fw = int((z1 - z0) * px), int((y1 - y0) * px), int(2 * hw * px)
        s.W, s.H = max(s.w, 2 * s.fw + 40), 3 * s.h; s.S = 2; s.im = Image.new('RGB', (s.W * 2, s.H * 2), base); s.d = ImageDraw.Draw(s.im)
        s.at = {'l': (0, 0), 'r': (0, s.h), 'f': (0, 2 * s.h), 'b': (s.fw + 20, 2 * s.h)}; s.flat = (2 * s.fw + 30 if s.W >= 2 * s.fw + 40 else s.W - 6, 3 * s.h - 8)
    def xy(s, side, a, y):
        ox, oy = s.at[side]; u = {'l': s.z1 - a, 'r': a - s.z0, 'f': s.hw + a, 'b': s.hw - a}[side]  # (seen from outside, left to right: the left side's front is on the left; the front's own left, +x, is on the right)
        return (ox + u * s.px, oy + (s.y1 - y) * s.px)
    def poly(s, side, pts, col): s.d.polygon([tuple(c * 2 for c in s.xy(side, *p)) for p in pts], fill=col)
    def line(s, side, pts, col, w=0.008): s.d.line([tuple(c * 2 for c in s.xy(side, *p)) for p in pts], fill=col, width=max(1, round(w * s.px * 2)))
    def text(s, side, a, y, txt, h, col, font, anchor='mm', spacing=0, img=None):
        from PIL import ImageFont
        size = int(h * s.px * 2 / 0.72); f = ImageFont.truetype(font, size); X, Y = [c * 2 for c in s.xy(side, a, y)]
        s.d.text((X, Y), txt, fill=col, font=f, anchor=anchor)
    def wrap(s, V, N, F):
        """every triangle takes its side of the picture from its own normal (a flat patch of the base colour for what faces up or down)"""
        key, V2, N2, U, G = {}, [], [], [], np.zeros_like(F)
        for i, f in enumerate(F):
            n = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]); a = np.abs(n) * [1, 0.7, 1.15]
            side = 't' if a[1] > max(a[0], a[2]) else ('l' if n[0] > 0 else 'r') if a[0] >= a[2] else ('f' if n[2] > 0 else 'b')
            for k, v in enumerate(f):
                q = (v, side)
                if q not in key:
                    key[q] = len(V2); V2.append(V[v]); N2.append(N[v]); U.append((s.up(V[f].mean(0)) if s.up else s.flat) if side == 't' else s.xy(side, V[v][2] if side in 'lr' else V[v][0], V[v][1]))
                G[i, k] = key[q]
        return np.array(V2), np.array(N2), G, np.array(U, float) / [s.W, s.H]
    up = None  # which patch of plain colour an upward face takes, by its place
    def patch(s, i, col):
        """a plain patch beside the front and back views"""
        x = 2 * s.fw + 40 + i * 30; s.d.rectangle([x * 2, 2 * (2 * s.h + 10), (x + 24) * 2, 2 * (2 * s.h + 34)], fill=col); return (x + 12, 2 * s.h + 22)
    def save(s, path):
        from PIL import Image
        s.im.resize((s.W, s.H), Image.LANCZOS).save(path)
