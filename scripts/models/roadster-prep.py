# Splits "Tesla Roadster (2028)." by morolucky (Sketchfab, CC BY; one textured mesh, wheels and all, about a quarter of real
# size, nose at +z after its node's turn) into a body and four wheel nodes for build-cars.mjs (`roadster`), material 'tyre'
# on the wheels (a copy of the one textured material, so the rims keep their picture).
# The model's wheels are staggered (front tyre 0.078, rear 0.092 in its units); the game has one tyre radius per car, so
# both are scaled about their hubs to the same radius (FIT) and stand on the ground: the front a little bigger, the rear a
# little smaller, both still well clear of the arches.
# python3 roadster-prep.py raw/tr-roadster2028.glb raw/tr-roadster2028-prep.glb   (pip install trimesh)
import sys, copy, numpy as np, trimesh
s = trimesh.load(sys.argv[1])
assert len(s.geometry) == 1
node = s.graph.nodes_geometry[0]
T, gname = s.graph.get(node)
m = s.geometry[gname].copy()
m.apply_transform(T)  # y up, nose to +z
v = m.vertices
# hubs read off the model: where the tyres touch the ground (z) and the ring that fits the tread best (r); x = the tyre's middle
HUBS = [(0.199, 0.4296, 0.078), (-0.201, 0.4296, 0.078), (0.199, -0.2976, 0.092), (-0.201, -0.2976, 0.092)]  # FL FR RL RR
FIT = 0.0785
TOL = 1.1  # the tread's outer faces stand a little past the fitted ring: at 1.04 a jagged band of tyre stayed on the body
tri = v[m.faces]  # (n, 3, 3)
owner = np.full(len(m.faces), -1)
for k, (hx, hz, r) in enumerate(HUBS):
    sx = np.sign(hx)
    inx = (tri[:, :, 0] * sx > 0.145) & (tri[:, :, 0] * sx < 0.26)
    d = np.hypot(tri[:, :, 1] - r, tri[:, :, 2] - hz)
    ins = (inx & (d <= r * TOL)).all(axis=1) & (owner < 0)
    owner[ins] = k
print('wheel faces', [int((owner == k).sum()) for k in range(4)], 'body', int((owner < 0).sum()))
sc = trimesh.Scene()
body = m.submesh([np.where(owner < 0)[0]], append=True)
sc.add_geometry(body, node_name='body', geom_name='body')
tyre_mat = copy.deepcopy(m.visual.material); tyre_mat.name = 'tyre'
for k, (hx, hz, r) in enumerate(HUBS):
    w = m.submesh([np.where(owner == k)[0]], append=True)
    c = np.array([hx, r, hz]); f = FIT / r
    w.vertices = (w.vertices - c) * f + np.array([hx, FIT, hz])
    w.visual = trimesh.visual.TextureVisuals(uv=w.visual.uv, material=tyre_mat)
    sc.add_geometry(w, node_name=f'wheel_{k}', geom_name=f'wheel_{k}')
sc.export(sys.argv[2])
