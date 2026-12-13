# Robert Virves' 2026 Škoda Fabia RS Rally2 (Toksport WRT, WRC2 champion) on the vecarz Fabia: white, emerald bars with a mint
# leading bar on the doors, roof and bonnet, paler bars over the rear arches. No sponsor marks or lettering, only the start
# number (Martin's rule of 7 Dec 2026).
#   python3 paint-fabia.py ../raw/tr-fabia_rs.glb ../raw/tr-fabia_rs-livery.glb
import sys, os, shutil, subprocess, numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from liverykit import *
src, dst = sys.argv[1:3]; T = os.environ.get('TMP', '/tmp') + '/fabia-livery'; os.makedirs(T, exist_ok=True)
subprocess.check_call([sys.executable, '-I', HERE + '/glb-images.py', src, T], stdout=subprocess.DEVNULL)
pos, nrm, tri = maps(src, '^Fabia_r5_2018_external$', T + '/maps.npz'); org = original(T + '/0_.jpg')
# forward frame: +z nose (2.0), tail -1.6, +x left; front axle z 1.245, rear -0.975 (the file itself has its nose at -z)
x, y, z = -pos[..., 0], pos[..., 1], -pos[..., 2]; nx, ny, nz = -nrm[..., 0], nrm[..., 1], -nrm[..., 2]
WHITE, EMERALD, MINT, PALE, BLACK = srgb(0xf4f5f3), srgb(0x0e3a2f), srgb(0x78faae), srgb(0xb9cdc5), srgb(0x0b0c0d)

# which texels are livery: every triangle that was mostly the white, green or red of the old factory livery (its lettering
# goes with it), and whole panels: doors, bonnet, roof, tailgate
lum = org @ np.array([0.299, 0.587, 0.114], np.float32); r, g, b = org[..., 0], org[..., 1], org[..., 2]
liv = (lum > 0.6) & (np.abs(r - b) < 0.12) | (g > 0.3) & (g > r * 1.3) & (g > b * 1.3) | (r > 0.5) & (g < 0.25) & (b < 0.25)
ok = tri >= 0; n = tri.max() + 1
side = np.abs(nx) > 0.6
# on the outside of the bumpers and flanks the white is shaded down to mid grey in places
liv = liv | (lum > 0.3) & (org.max(-1) - org.min(-1) < 0.1) & ((z > 1.4) | (z < -1.15) | side) & (y < 0.85) \
    & ~((z > 1.4) & (np.abs(x) < 0.47) & (y < 0.43)) & ~((z < -1.15) & (np.abs(x) < 0.52) & (y < 0.3))   # not the grille mesh, not the diffuser
frac = np.bincount(tri[ok], liv[ok], n) / np.maximum(np.bincount(tri[ok], minlength=n), 1)
side = np.abs(nx) > 0.6
panel = side & (y > 0.07) & (y < 0.74) & (z > -0.62) & (z < 1.0) | (ny > 0.55) & (y > 0.55) & (np.abs(x) < 0.62) & (z > 0.9) | (ny > 0.8) & (y > 1.0) \
    | (z < -1.2) & (y > 0.36) & (y < 0.8) & (np.abs(x) < 0.5)
own = ok & ((frac > 0.3)[np.maximum(tri, 0)] | panel)

img = np.broadcast_to(WHITE, org.shape).copy()
def stack(mask, y0, pitch, thick, n, za, zb, lean, cols, grow=0.0):
    """n bars under y0 between za (rear end) and zb (front end); the ends lean with height, each bar `grow` longer to the
    rear than the one above"""
    on, k = bars(y, y0, pitch, thick, n)
    zl = za - k * grow + (y - y0) * lean; zr = zb + (y - y0) * lean
    on = on * ss(0, 0.006, z - zl) * (1 - ss(-0.006, 0, z - zr)) * mask
    for i, c in enumerate(cols): put(img, on * (k == i), c)
# rear doors and arches: the paler set, drawn first, the emerald set runs over its front end
stack(side, 0.66, 0.072, 0.047, 6, -1.3, -0.1, -0.55, [PALE] * 6, grow=-0.11)
# front doors: six bars, the top one mint, each longer to the rear than the one above
stack(side, 0.66, 0.072, 0.047, 6, 0.3, 0.98, -0.55, [MINT] + [EMERALD] * 5, grow=0.12)
# two bars from the rear arch to the tail lamps
stack(side, 0.83, 0.06, 0.036, 3, -1.62, -1.05, -0.55, [EMERALD, MINT, EMERALD])
# roof: five bars along the car on the left half
top = (ny > 0.75) & (y > 1.0)
def along(mask, x0, pitch, thick, n, za, zb, cols):
    kx = np.floor((x - x0) / pitch); fx = (x - x0) - kx * pitch
    on = ss(0, 0.006, fx) * (1 - ss(thick - 0.006, thick, fx)) * ((kx >= 0) & (kx < n)) * mask * ss(0, 0.008, z - (za - (x - x0) * 0.6)) * (1 - ss(-0.008, 0, z - (zb - (x - x0) * 0.6)))
    for i, c in enumerate(cols): put(img, on * (kx == i), c)
along(top, 0.08, 0.105, 0.068, 5, -0.95, 0.1, [MINT, EMERALD, EMERALD, EMERALD, EMERALD])
# bonnet: four shorter bars on the same side
along((ny > 0.5) & (y > 0.55) & (y < 1.0) & (z > 0.9), 0.14, 0.1, 0.064, 4, 1.2, 1.72, [MINT, EMERALD, EMERALD, EMERALD])
# sills emerald; the bumper corners: emerald below, a mint block under each tail lamp
put(img, side * (1 - ss(0.13, 0.136, y)) * (z > -0.62) * (z < 1.0), EMERALD)
rear = (z < -1.2) & ((nz < -0.3) | side)
put(img, rear * (np.abs(x) > 0.5) * (y > 0.3) * (1 - ss(0.47, 0.476, y)), MINT)
put(img, rear * (np.abs(x) > 0.5) * (1 - ss(0.3, 0.306, y)), EMERALD)
put(img, (z > 1.5) * (1 - ss(0.2, 0.206, y)), EMERALD)
# start number 21 (his number on the Safari, the first win of the title year): black plate on the front doors, emerald on the roof
num = text('21', shear=-0.12); ar = num.shape[1] / num.shape[0]
for sgn in (1, -1):   # seen from outside the nose is to the left on the left side (+x), to the right on the right side
    hgt = 0.2; w = hgt * ar; zc = 0.6; u = (zc + w / 2 - z) / w if sgn > 0 else (z - (zc - w / 2)) / w; v = (0.71 - y) / hgt; m = side & (np.sign(nx) == sgn)
    box = ((u > -0.06) & (u < 1.06) & (v > -0.08) & (v < 1.08)) * m
    put(img, box, BLACK); put(img, decal(num, u, v) * m, WHITE)
hgt = 0.34; w = hgt * ar; u = (-0.1 - x) / w; v = (-0.28 - z) / hgt   # read from behind, on the right half of the roof
put(img, decal(num, u, v) * top, EMERALD)
# the rest of the old livery's white and green (parts of triangles that are mostly black trim) is livery too; what is
# left bright on the black after that is sponsor lettering (thin strokes) and goes black
big = ndimage.binary_propagation(ndimage.binary_opening(liv, iterations=7), mask=liv)
own = own | ok & big
mark = ok & ~own & ((z > 1.4) | (z < -1.15) | side) & (y < 0.8) & ~((z > 1.4) & (np.abs(x) < 0.47) & (y < 0.43) & (y > 0.2)) & ((lum > 0.22) | (org.max(-1) - org.min(-1) > 0.15))
mark = ndimage.binary_dilation(mark, iterations=4) & ok & ~own
img[mark] = BLACK; own = own | mark
finish(img, own, org, T + '/livery.jpg')
shutil.copy(src, dst); subprocess.check_call([sys.executable, '-I', HERE + '/swap-image.py', dst, '0', T + '/livery.jpg'])
