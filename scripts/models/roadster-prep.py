# Readies "Tesla Roadster (2028)." by morolucky (Sketchfab, CC BY) for build-cars.mjs (`roadster`). The file is one textured
# mesh, wheels and all, about a quarter of real size, nose at +z after its node's turn.
#   - the wheels: the model's tyres were low-poly shells cut through by the body's arches (Martin, 16 Dec 2026: "the tyres are
#     broken"). Everything inside each wheel's cylinder goes; the rim's face (spokes and disc, inside RIM of the tyre's
#     radius, on the outer side) is kept with its picture, and a round tyre is made here (64 segments, rounded shoulders, a
#     sidewall that rolls into the bead) with a dark barrel and back plate inside it, material 'tyre' (build-cars wheelVol).
#   - the model's wheels are staggered (front 0.078, rear 0.092 in its units); the game has one tyre radius per car: both
#     are made FIT (the front arch is tight, a bigger front tyre stood through the wing)
#   - normals: the file's normals are smoothed over every edge, so the creased panels of this wedge-shaped body shaded in
#     blotches ("hairy"). They are made again with a crease: corners whose faces meet at more than CREASE degrees are split.
# python3 roadster-prep.py raw/tr-roadster2028.glb raw/tr-roadster2028-prep.glb   (pip install trimesh)
import sys, copy, numpy as np, trimesh
from trimesh.visual.material import PBRMaterial
s = trimesh.load(sys.argv[1])
assert len(s.geometry) == 1
node = s.graph.nodes_geometry[0]
T, gname = s.graph.get(node)
m = s.geometry[gname].copy()
m.apply_transform(T)  # y up, nose to +z
v = m.vertices
# hubs read off the model: where the tyres touch the ground (z) and the ring that fits the tread best (r); x = the tyre's middle
HUBS = [(0.199, 0.4296, 0.078), (-0.201, 0.4296, 0.078), (0.199, -0.2976, 0.092), (-0.201, -0.2976, 0.092)]  # FL FR RL RR
FIT, TOL, RIM, W, CREASE = 0.0785, 1.1, 0.74, 0.036, 38.0
tri = v[m.faces]
owner = np.full(len(m.faces), -1)   # wheel index for triangles inside a wheel's cylinder
rim = np.zeros(len(m.faces), bool)  # ... and of those the rim's face, which is kept
for k, (hx, hz, r) in enumerate(HUBS):
    sx = np.sign(hx)
    inx = (tri[:, :, 0] * sx > 0.145) & (tri[:, :, 0] * sx < 0.26)
    d = np.hypot(tri[:, :, 1] - r, tri[:, :, 2] - hz)
    ins = (inx & (d <= r * TOL)).all(axis=1) & (owner < 0)
    owner[ins] = k
    rim |= ins & (d <= r * RIM).all(axis=1) & (tri[:, :, 0] * sx > abs(hx) - 0.012).all(axis=1)
print('inside wheels', [int((owner == k).sum()) for k in range(4)], 'rim faces', [int((rim & (owner == k)).sum()) for k in range(4)])

def creased(mesh, mat):
    """Unwelded copy with per-corner normals: the faces round a corner that lie within CREASE degrees of this face."""
    fn = mesh.face_normals; fa = mesh.area_faces; vf = mesh.vertex_faces; ct = np.cos(np.radians(CREASE))
    F = mesh.faces; N = np.zeros((len(F), 3, 3))
    for f in range(len(F)):
        for j in range(3):
            adj = vf[F[f, j]]; adj = adj[adj >= 0]
            ok = adj[fn[adj] @ fn[f] > ct]
            n = (fn[ok] * fa[ok, None]).sum(0); N[f, j] = n / (np.linalg.norm(n) or 1)
    V = mesh.vertices[F].reshape(-1, 3); UV = mesh.visual.uv[F].reshape(-1, 2)
    out = trimesh.Trimesh(V, np.arange(len(V)).reshape(-1, 3), vertex_normals=N.reshape(-1, 3), process=False)
    out.visual = trimesh.visual.TextureVisuals(uv=UV, material=mat)
    return out

sc = trimesh.Scene()
body = m.submesh([np.where(owner < 0)[0]], append=True)
sc.add_geometry(creased(body, m.visual.material), node_name='body', geom_name='body')

rim_mat = copy.deepcopy(m.visual.material); rim_mat.name = 'rim'
tyre_mat = PBRMaterial(name='tyre', baseColorFactor=[6, 6, 7, 255], metallicFactor=0.0, roughnessFactor=0.9)
inner_mat = PBRMaterial(name='tyre_inner', baseColorFactor=[10, 10, 11, 255], metallicFactor=0.0, roughnessFactor=0.85)

def tyre(hx, hy, hz, R, rb, w, n=64):
    """A tyre turned round the axle (x): the section from the inner bead over the tread to the outer bead."""
    sec = [(-0.86, rb), (-0.98, rb + 0.06 * R), (-1, rb + 0.14 * R), (-0.97, R - 0.09 * R), (-0.88, R - 0.03 * R), (-0.7, R),
           (0.7, R), (0.88, R - 0.03 * R), (0.97, R - 0.09 * R), (1, rb + 0.14 * R), (0.98, rb + 0.06 * R), (0.86, rb)]
    P, F = [], []
    for i in range(n):
        a = 2 * np.pi * i / n
        for (x, rr) in sec: P.append((hx + x * w, hy + np.cos(a) * rr, hz + np.sin(a) * rr))
    S = len(sec)
    for i in range(n):
        for j in range(S - 1):
            a0, a1, b0, b1 = i * S + j, i * S + j + 1, ((i + 1) % n) * S + j, ((i + 1) % n) * S + j + 1
            F += [(a0, b0, a1), (a1, b0, b1)]
    t = trimesh.Trimesh(np.array(P), np.array(F), process=False)
    # outward: the tread's faces must point away from the axle
    c = t.triangles_center; nrm = t.face_normals; rad = c - np.array([c[0, 0] * 0 + hx, hy, hz]); rad[:, 0] = 0
    if (np.einsum('ij,ij->i', nrm, rad) > 0).mean() < 0.5: t.faces = t.faces[:, ::-1]
    return t

def plug(hx, hy, hz, rb, w, sx, n=48):
    """The rim's barrel and its back: a dark cylinder at the bead and a disc on the inner side (no seeing through the wheel)."""
    P = [(hx - sx * w * 0.86, hy, hz)]; F = []
    for i in range(n):
        a = 2 * np.pi * i / n
        P += [(hx + sx * w * 0.5, hy + np.cos(a) * rb * 0.995, hz + np.sin(a) * rb * 0.995), (hx - sx * w * 0.86, hy + np.cos(a) * rb * 0.995, hz + np.sin(a) * rb * 0.995)]
    for i in range(n):
        a, b = 1 + 2 * i, 1 + 2 * ((i + 1) % n)
        F += [(a, b, a + 1), (a + 1, b, b + 1), (0, a + 1, b + 1)]
    F = np.array(F)
    return trimesh.Trimesh(np.array(P), np.vstack([F, F[:, ::-1]]), process=False)  # both sides

for k, (hx, hz, r) in enumerate(HUBS):
    sx = np.sign(hx); f = FIT / r
    c = np.array([hx, r, hz]); to = np.array([hx, FIT, hz])
    w = m.submesh([np.where(rim & (owner == k))[0]], append=True)
    w.vertices = (w.vertices - c) * f + to
    sc.add_geometry(creased(w, rim_mat), node_name=f'rim_{k}', geom_name=f'rim_{k}')
    rb = FIT * RIM * 0.98
    t = tyre(hx, FIT, hz, FIT, rb, W)
    t.visual = trimesh.visual.TextureVisuals(material=tyre_mat)
    sc.add_geometry(t, node_name=f'tyre_{k}', geom_name=f'tyre_{k}')
    p = plug(hx, FIT, hz, rb, W, sx)
    p.visual = trimesh.visual.TextureVisuals(material=inner_mat)
    sc.add_geometry(p, node_name=f'inner_{k}', geom_name=f'inner_{k}')
sc.export(sys.argv[2], include_normals=True)
