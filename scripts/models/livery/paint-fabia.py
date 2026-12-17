# Robert Virves' 2026 Škoda Fabia RS Rally2 (Toksport WRT, WRC2 champion) on the vecarz Fabia: white, a set of emerald speed
# bars led by a mint one running from the front wing over both doors, the same bars along the bonnet and the roof, emerald
# sills and lower bumpers. No sponsor marks or lettering, only the start number (Martin's rule of 7 Dec 2026).
#   python3 -I paint-fabia.py ../raw/tr-fabia_rs.glb ../raw/tr-fabia_rs-livery.glb      (DEBUG=1: the livery / trim split in flat colours)
#
# Second version (17 Dec 2026, Martin: "the colours are out of place, the livery is of very poor quality"). The first one
# picked the old livery's texels by colour inside each triangle and turned the old lettering black, so black blots and
# ragged half-triangles of old paint stayed on the bonnet, the wings and the rear corners. Now whole triangles are either
# livery (repainted from scratch, whatever the old picture had on them: sponsor boxes, black swooshes, lettering) or trim
# (kept as the file drew it: window frames, the grille and intakes, the diffuser, the vents, the sill's underside), so every
# edge between livery and trim is a modelled edge. The design is laid in the car's own frame and anti-aliased at 4096.
import sys, os, shutil, subprocess, numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import liverykit
liverykit.S = 4096
from liverykit import *
src, dst = sys.argv[1:3]; T = os.environ.get('TMP', '/tmp') + '/fabia-livery'; os.makedirs(T, exist_ok=True)
DEBUG = os.environ.get('DEBUG')
subprocess.check_call([sys.executable, '-I', HERE + '/glb-images.py', src, T], stdout=subprocess.DEVNULL)
pos, nrm, tri = maps(src, '^Fabia_r5_2018_external$', T + '/maps4k.npz'); org = original(T + '/0_.jpg')
S = pos.shape[0]
# forward frame: +z nose (2.0), tail -1.6, +x the car's left; front axle z 1.2465, rear -0.9755, hubs 0.1425 up (the file has its nose at -z)
x, y, z = -pos[..., 0], pos[..., 1], -pos[..., 2]; nx, ny, nz = -nrm[..., 0], nrm[..., 1], -nrm[..., 2]
ax = np.abs(x); ok = tri >= 0; n = tri.max() + 1
WHITE, EMERALD, MINT, BLACK = srgb(0xf3f4f2), srgb(0x0d3b2e), srgb(0x6ff0a6), srgb(0x0b0c0d)

# ---- livery or trim, a whole triangle at a time ----
lum = org @ np.array([0.299, 0.587, 0.114], np.float32)
cnt = np.maximum(np.bincount(tri[ok], minlength=n), 1)
def tmean(a): return np.bincount(tri[ok], a[ok], n) / cnt
dark = tmean((lum < 0.2).astype(np.float32)) > 0.6
tx, ty, tz = tmean(x), tmean(y), tmean(z); tnx, tny, tnz = tmean(nx), tmean(ny), tmean(nz)
tax = np.abs(tx)
trim = (
    # side windows' frames, pillars, the roof's edges over the glass
    # (the belt line rises from 0.69 over the doors to 0.82 at the tail: the old black swoosh on the rear quarter is livery)
    (ty > 0.69 + np.clip((-0.6 - tz) / 0.7, 0, 1) * 0.13) & (np.abs(tnx) > 0.45) & (tz > -1.45) & (tz < 1.0)
    # the splitter (the intake round the mesh is painted black by the design below: its old lettering left ragged blots)
    | (tz > 1.45) & (ty < 0.09)
    # the diffuser and the tailpipe's recess
    | (tz < -1.15) & (ty < 0.3) & (tax < 0.6)
    # the tailgate's glass surround (the spoiler is repainted: black, without the old maker's name on it)
    | (tz < -1.2) & (ty > 0.8) & (ty < 1.0)
    # the sill's underside and everything facing the road
    | (tny < -0.6) & (ty < 0.12)
    # the scoop on the roof, the bonnet vents (dark in the file)
    | (ty > 1.1) & (tax < 0.3) & (tz > -0.2)
) & dark
# small parts that were dark in the file keep their own picture wherever they are: bonnet pins and their straps, hooks, towing
# eyes are separate little islands in the atlas (painted with the design their straps showed white sides across the bars)
lab, nl = ndimage.label(ok)
isz = np.bincount(lab.ravel(), minlength=nl + 1); idk = np.bincount(lab.ravel(), (lum < 0.2).ravel(), nl + 1) / np.maximum(isz, 1)
small = (isz < 9000) & (idk > 0.5); small[0] = False
# (not the spoiler's end plates: they carried the maker's name, painted black below; not pieces of the doors' and sills' skin)
inam = lambda a: np.bincount(lab.ravel(), a.ravel(), nl + 1) / np.maximum(isz, 1)
spoil = small & (inam(y * ok) > 0.95) & (inam(z * ok) < -1.2)
skin = small & (inam(np.abs(nx) * ok) > 0.6) & (inam(y * ok) < 0.66)
own_small = (small & ~spoil & ~skin)[lab]
trim[np.unique(tri[own_small & ok])] = True
liv_t = ~trim
liv = ok & liv_t[np.maximum(tri, 0)]

# ---- the design ----
img = np.broadcast_to(srgb(0xff00ff) if DEBUG == '4' else WHITE, org.shape).copy()
e = 1.5 * 4.2 / S            # edge softness: about a texel and a half (metres)
def band(v, a, b): return ss(a - e, a + e, v) * (1 - ss(b - e, b + e, v))
side = (np.abs(nx) > 0.25) & (ny < 0.7) & (ny > -0.85) & (np.abs(nz) < 0.85)
top = np.abs(ny) > 0.35   # either way up: the bonnet and roof carry an underside skin at the same place (it z-fought white through the bars)
# side speed bars: five emerald bars under a mint one; each lower bar starts further forward and ends further back, the ends
# raked like the A-pillar; they run from the front wing over both doors and die out on the rear quarter
# a mint line along the top of both doors from behind the number to the rear door's end, then five emerald bars under it
put(img, band(y, 0.615, 0.645) * band(z, -0.58 - (y - 0.645) * 0.8, 0.36) * side, MINT)
Y0, PITCH, TH = 0.47, 0.064, 0.042
for i in range(5):
    yt = Y0 - i * PITCH; yb = yt - TH
    rake = 0.8                               # m of z per m of y: the ends lean back with height, like the A-pillar
    zf = 0.66 + i * 0.045 - (y - yt) * rake  # front ends step forward bar by bar, the lowest at the wing's edge
    zr = -0.1 - i * 0.09 - (y - yt) * rake   # rear ends step back, the lowest at the rear door's end
    put(img, band(y, yb, yt) * band(z, zr, zf) * (side | (ax > 0.6)), EMERALD)   # (any face out there: the shut lines' faces too)
# bumpers: emerald up to 0.2 in front and 0.4 at the back with a mint line over it, behind / ahead of the arches (the edge runs
# round each arch 0.4 m from the hub, so the arch lips keep one colour instead of a ragged step)
def outside(hz): return np.hypot(y - 0.1425, z - hz) > 0.34
front = (z > 1.2465) & outside(1.2465) & ((z > 1.38) | side)
put(img, front * (1 - ss(0.2 - e, 0.2 + e, y)), EMERALD)
put(img, front * band(y, 0.215, 0.24) * (ax > 0.48), MINT)
# the intake round the mesh: black
put(img, (z > 1.38) * band(ax, -1, 0.47) * band(y, 0.1, 0.43) * (nz > 0.2), BLACK)
rear = (z < -0.9755) & outside(-0.9755) & ((z < -1.2) | side)
put(img, rear * (1 - ss(0.4 - e, 0.4 + e, y)), EMERALD)
put(img, rear * band(y, 0.415, 0.44), MINT)
# sills and the doors' lower lip, from arch to arch (round the arches like the bumpers)
# (whatever way a face looks: the doors' edge faces in the shut lines showed white wedges)
put(img, ((ax > 0.6) | side) * (1 - ss(0.215 - e, 0.215 + e, y)) * (z > -0.9755) * (z < 1.2465) * outside(-0.9755) * outside(1.2465), EMERALD)
# bonnet and roof: four bars along the car on the driver's side (left, +x), the inner one mint, ends raked
def along(mask, x0, pitch, th, k, za, zb):
    for i in range(k):
        xa = x0 + i * pitch; on = band(x, xa, xa + th) * band(z, za - i * 0.05, zb - i * 0.05) * mask
        put(img, on, MINT if i == 0 else EMERALD)
# (on the bonnet they stop short of the pins at 0.32 .. 0.39 m out: their straps blurred the bars)
along(top & (y > 0.55) & (y < 1.02) & (z > 0.85), 0.04, 0.072, 0.046, 4, 0.95, 2.1)
along(top & (y > 1.02), 0.04, 0.072, 0.046, 4, -1.3, 0.25)
# start number 21 (his number on the Safari, the first win of the title year): white on a black plate at the front of each
# front door's top, and big on the roof's right half read from the car's left
num = text('21', 512, shear=-0.12); ar = num.shape[1] / num.shape[0]
for sgn in (1, -1):   # from outside the nose is on the left on the car's left side (+x), on the right on its right side
    hgt = 0.15; w = hgt * ar; zc = 0.52; v = (0.66 - y) / hgt
    u = (zc + w / 2 - z) / w if sgn > 0 else (z - (zc - w / 2)) / w
    m = side & (np.sign(nx) == sgn)
    box = band(u, -0.08, 1.08) * band(v, -0.06, 1.06) * m
    put(img, box, BLACK); put(img, decal(num, u, v) * m, WHITE)
hgt = 0.36; w = hgt * ar; u = (-0.1 - x) / w; v = (-0.15 - z) / hgt   # read from the car's left, nose up
put(img, decal(num, u, v) * top * (y > 1.02), EMERALD)

# the roof scoop and its foot: black (part of it was white in the file and took the roof bars)
put(img, band(ax, -1, 0.185) * band(z, -0.125, 0.43) * (y > 1.1), BLACK)
# the rear spoiler: black
put(img, (y > 0.95) * (z < -1.32) + spoil[lab] * ok, BLACK)

if DEBUG == '3':
    img[:] = WHITE; put(img, (np.floor(y / 0.02) % 2 == 0) * 1.0, srgb(0x999999))
    for yy, c in ((0.5, 0xff0000), (0.6, 0x00c000), (0.65, 0x0000ff), (0.7, 0xff00ff)): put(img, band(y, yy - 0.006, yy + 0.006), srgb(c))
    put(img, (side == 0) * 0.5, srgb(0xffff00))
elif DEBUG == '1':
    img[:] = srgb(0xff00ff); img[ok & trim[np.maximum(tri, 0)]] = srgb(0xff2020)
    liv = ok
# faces whose texels another face owns (the door shut faces are mapped onto the tailgate's texels, and so on) cannot show the
# design at their own place: fabia-prep.mjs gives them a plain material in the design's colour there (orphans.json)
import json
from uvmap import tris as uvtris
from scipy.spatial import cKDTree
TT = uvtris(src, '^Fabia_r5_2018_external$')
UVs = np.concatenate([g['UV'] for g in TT]); Ps = np.concatenate([g['P'] for g in TT])
a = UVs[:, 1] - UVs[:, 0]; b = UVs[:, 2] - UVs[:, 0]; uva = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2 * S * S
owned = np.bincount(tri[ok], minlength=n)[:len(uva)]
orph = (uva > 4) & (owned < 0.9 * uva) & liv_t[:len(uva)]
pick = liv & ok
tree = cKDTree(np.stack([x[pick], y[pick], z[pick]], 1)); cols = img[pick]
cc = Ps.mean(1); fwd = np.stack([-cc[:, 0], cc[:, 1], -cc[:, 2]], 1)
dist, near = tree.query(fwd[orph])
PAL = np.stack([WHITE, EMERALD, MINT, BLACK])   # a plain face takes the nearest of the livery's own colours (one material each)
snap = PAL[np.argmin(((cols[near][:, None, :] - PAL[None]) ** 2).sum(-1), 1)]
sel = (dist < 0.03) & (fwd[orph][:, 1] < 0.66)   # only where the design is right there, under the belt (not the mirrors, the scoop)
json.dump([{'c': [round(float(v), 4) for v in cc[i]], 'col': [round(float(v), 4) for v in c]} for i, c, k in zip(np.where(orph)[0], snap, sel) if k], open(T + '/orphans.json', 'w'))
orph[np.where(orph)[0][~sel]] = False
print('orphan faces', int(orph.sum()))
finish(img, liv, org, T + '/livery.jpg', size=2048)
shutil.copy(src, dst); os.chmod(dst, 0o644)
subprocess.check_call([sys.executable, '-I', HERE + '/swap-image.py', dst, '0', T + '/livery.jpg'])
