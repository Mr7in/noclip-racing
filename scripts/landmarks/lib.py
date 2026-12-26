# Landmarks: the measured photo model's shape (Maa-amet LOD2, the packs of facades/v1), re-skinned. See .claude/rules/places/landmarks.md
import numpy as np, json, math, os, struct, subprocess, io
from PIL import Image
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import polygonize, unary_union, triangulate
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../../'
C = ROOT + '.cache/facades/'; os.makedirs(C, exist_ok=True)
M = json.load(open(ROOT + 'public/city/manifest.json'))
Q = 0.02
def pack(kx, ky):
    f = C + f'{kx}_{ky}'
    if not os.path.exists(f):
        r = subprocess.run(['curl', '-s', '-f', '-m', '120', '-o', f, f'https://tallinn.racing/api/r2/facades/v1/{kx}_{ky}.bin'])
        if r.returncode: return None
    b = open(f, 'rb').read(); nP, V = struct.unpack('<II', b[4:12]); T = np.frombuffer(b, '<u4', nP * 4, 16).reshape(-1, 4)
    pad = lambda n: (n + 3) & ~3
    uo = 16 + nP * 16; ro = uo + V * 8; po = ro + V * 8; no = po + pad(V * 6); to = no + pad(V * 3)
    pos = np.frombuffer(b, '<i2', V * 3, po).reshape(-1, 3) * Q
    X0 = M['gridE'] + (kx + .5) * M['chunk'] - 542000; Z0 = -(M['gridN'] + (ky + .5) * M['chunk'] - 6589000)
    pos = pos + [X0, 0, Z0]
    uv = np.frombuffer(b, '<f4', V * 2, uo).reshape(-1, 2); reg = np.frombuffer(b, '<u2', V * 4, ro).reshape(-1, 4) / 65535.
    col = np.zeros((V // 3, 3))
    B = np.array([[1/3, 1/3, 1/3], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]])
    for by, v0, n, ph in T:
        im = np.asarray(Image.open(io.BytesIO(b[to:to + by])).convert('RGB')) if n else None; to += int(by)
        if not n: continue
        u = uv[v0:v0 + n].reshape(-1, 3, 2); r = reg[v0:v0 + n].reshape(-1, 3, 4)[:, 0]
        s = np.einsum('bk,tkc->tbc', B, u); s = r[:, None, :2] + (s % 1) * (r[:, None, 2:] - r[:, None, :2])
        px = np.clip((s[..., 0] * im.shape[1]).astype(int), 0, im.shape[1] - 1); py = np.clip((s[..., 1] * im.shape[0]).astype(int), 0, im.shape[0] - 1)
        col[v0 // 3:(v0 + n) // 3] = np.median(im[py, px], axis=1)
    return pos.reshape(-1, 3, 3), col
def osm_poly(o):
    if o.get('p'): return Polygon(o['p']).buffer(0)
    return unary_union(list(polygonize(unary_union([LineString(r['p']) for r in o['rings'] if r['role'] in ('outer', '') and len(r['p']) > 1]))))
def blocks(cx, cy):  # the map's own building model of a chunk (whole solids, 0.1 m), as the game reads it (packs.js, world.js makeBuildings)
    f = ROOT + f'public/city/pk_c_{cx // 4}_{cy // 4}.bin'
    if not os.path.exists(f): return None
    b = open(f, 'rb').read(); n = struct.unpack('<i', b[4:8])[0]
    for x, y, o, l in np.frombuffer(b, '<i4', n * 4, 8).reshape(-1, 4):
        if x == cx and y == cy: b = b[o:o + l]; break
    else: return None
    _, nv, ni, wide = struct.unpack('<4I', b[:16]); q = np.frombuffer(b, '<i2', nv * 3, 16).reshape(-1, 3) / 10.
    a = 16 + (nv * 3 + (nv * 3) % 2) * 2 + nv * 4; I = np.frombuffer(b, '<u4' if wide else '<u2', ni, a)
    at = np.frombuffer(b, '<i2', nv * 2, 16 + (nv * 3 + (nv * 3) % 2) * 2).reshape(-1, 2)[I].reshape(-1, 3, 2)[:, 0]
    return (np.c_[q[:, 0] + M['gridE'] + cx * M['chunk'] - 542000, q[:, 1], -(M['gridN'] + cy * M['chunk'] - 6589000) - q[:, 2]])[I].reshape(-1, 3, 3), at
def shape(P, frac=.6, near=25):  # whole buildings that stand mostly in the outline; colours off the photo model
    from scipy.spatial import cKDTree
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    x0, z0, x1, z1 = P.bounds; T = []; B = []; pT = []; pK = []
    for kx in range(int((x0 + 542000 - M['gridE']) // M['chunk']) - 1, int((x1 + 542000 - M['gridE']) // M['chunk']) + 2):
        for ky in range(int((6589000 - z1 - M['gridN']) // M['chunk']) - 1, int((6589000 - z0 - M['gridN']) // M['chunk']) + 2):
            box = lambda m, d: (m[:, 0] > x0 - d) & (m[:, 0] < x1 + d) & (m[:, 2] > z0 - d) & (m[:, 2] < z1 + d)
            t = blocks(kx, ky)
            if t is not None: g = box(t[0].mean(1), 30); T.append(t[0][g]); B.append(t[1][g])
            r = pack(kx, ky)
            if r: s = box(r[0].mean(1), 3); pT.append(r[0][s]); pK.append(r[1][s])
    T = np.concatenate(T); a = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); l = np.linalg.norm(a, axis=1); s = l > .004; T, a, l, B = T[s], a[s], l[s], np.concatenate(B)[s]
    _, v = np.unique(np.c_[np.round(T.reshape(-1, 3) * 10).astype(int), np.repeat(B, 3, axis=0)], axis=0, return_inverse=True); v = v.reshape(-1, 3); n = v.max() + 1
    _, c = connected_components(coo_matrix((np.ones(len(v) * 2), (np.r_[v[:, 0], v[:, 1]], np.r_[v[:, 1], v[:, 2]])), (n, n)), False); c = c[v[:, 0]]
    m = T.mean(1); ins = np.array([P.contains(Point(q[0], q[2])) for q in m]); keep = np.zeros(len(T), bool)
    for k in np.unique(c[ins]): g = c == k; keep |= g & ((l[g & ins].sum() / l[g].sum()) > frac)
    T, a, l = T[keep], a[keep], l[keep]; N = a / l[:, None]; m = T.mean(1)
    if sum(map(len, pT)):
        pT = np.concatenate(pT); pK = np.concatenate(pK); pa = np.cross(pT[:, 1] - pT[:, 0], pT[:, 2] - pT[:, 0]); pl = np.linalg.norm(pa, axis=1) + 1e-9; pn = pa / pl[:, None]
        # sample points on the photo triangles, the nearest with the same facing
        n = np.minimum(40, np.maximum(1, (pl / 2).astype(int))); idx = np.repeat(np.arange(len(pT)), n); r = np.random.RandomState(1).rand(len(idx), 2); r[r.sum(1) > 1] = 1 - r[r.sum(1) > 1]
        S = pT[idx, 0] + (pT[idx, 1] - pT[idx, 0]) * r[:, :1] + (pT[idx, 2] - pT[idx, 0]) * r[:, 1:]; _, w = cKDTree(np.c_[S, pn[idx] * 4]).query(np.c_[m, N * 4], k=3); K = np.median(pK[idx[w]], axis=1)
    else: K = np.full((len(T), 3), 150.)
    return T, K, N
def shape_photo(P):  # the photo model's own triangles in the outline (finer: merlons, spires; it has holes here and there)
    x0, z0, x1, z1 = P.bounds; T = []; K = []
    for kx in range(int((x0 + 542000 - M['gridE']) // M['chunk']) - 1, int((x1 + 542000 - M['gridE']) // M['chunk']) + 2):
        for ky in range(int((6589000 - z1 - M['gridN']) // M['chunk']) - 1, int((6589000 - z0 - M['gridN']) // M['chunk']) + 2):
            r = pack(kx, ky)
            if not r: continue
            t, c = r; m = t.mean(1); s = (m[:, 0] > x0) & (m[:, 0] < x1) & (m[:, 2] > z0) & (m[:, 2] < z1); s[s] = [P.contains(Point(a[0], a[2])) for a in m[s]]; T.append(t[s]); K.append(c[s])
    if not T: return np.zeros((0, 3, 3)), np.zeros((0, 3)), np.zeros((0, 3))
    T = np.concatenate(T); K = np.concatenate(K); a = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); l = np.linalg.norm(a, axis=1); s = l > .004
    return T[s], K[s], a[s] / l[s, None]
def hsplit(T, K, N, y):  # triangles cut at a height
    oT, oK, oN = [], [], []
    for t, k, n in zip(T, K, N):
        if t[:, 1].max() < y + .05 or t[:, 1].min() > y - .05: oT.append(t); oK.append(k); oN.append(n); continue
        for sg in (1, -1):
            P = []
            for i in range(3):
                a, b = t[i], t[(i + 1) % 3]; fa, fb = sg * (a[1] - y), sg * (b[1] - y)
                if fa >= 0: P.append(a)
                if fa * fb < 0: P.append(a + (b - a) * fa / (fa - fb))
            for i in range(1, len(P) - 1): oT.append(np.array([P[0], P[i], P[i + 1]])); oK.append(k); oN.append(n)
    return np.array(oT), np.array(oK), np.array(oN)
def footprint(P, T):  # the outline grown to what the chosen buildings really cover
    F = [Polygon(t[:, [0, 2]]) for t in T]; F = [f.buffer(.12) for f in F if f.area > .02]
    U = unary_union(F).buffer(.25, join_style=2).buffer(-.1, join_style=2).simplify(.15)
    return unary_union([Polygon(g.exterior) for g in (U.geoms if U.geom_type == 'MultiPolygon' else [U])])
def convex(P, most=12):  # convex pieces covering P: triangles merged while the union stays convex
    import shapely
    L = [t for g in (P.geoms if P.geom_type == 'MultiPolygon' else [P]) for t in shapely.constrained_delaunay_triangles(g).geoms]
    ch = True
    while ch:
        ch = False
        for i in range(len(L)):
            for j in range(i + 1, len(L)):
                if L[i].distance(L[j]) > 1e-6: continue
                u = L[i].union(L[j])
                if u.geom_type == 'Polygon' and u.convex_hull.area - u.area < .35: L[i] = u.convex_hull; L.pop(j); ch = True; break
            if ch: break
    return [[round(v, 2) for p in list(t.exterior.coords)[:-1] for v in p] for t in L]
