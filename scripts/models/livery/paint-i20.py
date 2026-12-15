# Ott Tänak's Hyundai i20 N Rally1 (#8) as it ran the 2025 Rallye Monte-Carlo, painted on the vecarz i20 (which came in the
# 2023 Croatia tribute livery of car 11). Martin, 15 Dec 2026: the first livery was broken (patches on the bonnet and the
# front corners), "use the one in the picture": the 1:43 model of the Monte-Carlo car he sent.
#   navy body; light blue bonnet and nose; neon red-orange front bumper corners, arch lips and rear bumper; on the doors the
#   big white "N" sweep with a light blue wedge in front of it and a red-orange edge line over it; a gold roof with the
#   Estonian flag at its front and the white number square at its back; the number in orange on a black panel on the doors.
# No sponsor marks or lettering, only the start number (Martin's rule of 7 Dec 2026).
#   python3 -I paint-i20.py ../raw/tr-i20_wrc.glb ../raw/tr-i20_wrc-livery.glb
# Frame of the file: nose +z (2.29), tail -1.8, +x left, ground y = 0, roof 1.26; front axle z 1.425, rear -1.11.
import sys, os, shutil, subprocess, numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from liverykit import *
src, dst = sys.argv[1:3]; T = os.environ.get('TMP', '/tmp') + '/i20-livery'; os.makedirs(T, exist_ok=True)
subprocess.check_call([sys.executable, '-I', HERE + '/glb-images.py', src, T], stdout=subprocess.DEVNULL)
pos, nrm, tri = maps(src, '^i20_rally1_external_car_paint', T + '/maps.npz'); org = original(T + '/2_.jpg')
x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; nx, ny, nz = nrm[..., 0], nrm[..., 1], nrm[..., 2]
NAVY, LBLUE, WHITE, ORANGE, GOLD, BLACK = srgb(0x1a2440), srgb(0x93b6e2), srgb(0xf3f4f2), srgb(0xff4a1e), srgb(0xc29a36), srgb(0x0b0c0d)
ok = tri >= 0; row = np.arange(S)[:, None] / S + 0 * x
lum = org @ np.array([0.299, 0.587, 0.114], np.float32)
shell = ok & (row > 0.425)   # the body shell's islands; above them the atlas holds mirrors, liners and inner parts, which stay dark
ax = np.abs(x)
side = (np.abs(nx) > 0.45) & (y < 1.02)                     # the flanks: doors, wings, quarters, bumper sides
top = (ny > 0.55) & (y > 1.0)                                # the roof
hood = (ny > 0.35) & (z > 0.95) & (y > 0.55) & ~side         # the bonnet and the scuttle in front of the screen
front = (nz > 0.35) & (z > 1.6)                              # the nose
tail = (nz < -0.35) & (z < -1.3)                             # the tail
E = 0.012                                                    # soft edge (m), so the lines do not stair-step in the atlas

img = np.broadcast_to(NAVY, org.shape).copy()

# ---- the flanks ----
# The white "N" sweep: its lower edge runs from the front door's foot up to the rear quarter, its upper edge from the middle of
# the front door up to the C pillar; ahead of it, on the front door, a light blue wedge; a red-orange line along its top.
lo = 0.30 + 0.20 * ss(0.9, -1.2, z)                          # the sweep's lower edge: low on the front door, rising to the tail
hi = 0.52 + 0.36 * ss(0.65, -0.75, z)                        # its upper edge: mid door in front, the window line at the back
span = (z < 0.78) * (1 - ss(-1.45, -1.25, -z) * 0)           # from the front door's front quarter backwards
sweep = side * span * ss(-1.62, -1.5, z) * ss(lo - E, lo + E, y) * (1 - ss(hi - E, hi + E, y))
wedge = side * (z < 1.0) * (z > 0.25) * ss(0.30 - E, 0.30 + E, y) * (1 - ss(lo + 0.22 - E, lo + 0.22 + E, y + (z - 0.25) * 0.55))
put(img, wedge, LBLUE)
put(img, sweep, WHITE)
# a navy diagonal through the white: the "N"'s middle stroke, from the rear door's foot forward and up
diag = side * ss(-E, E, (y - 0.30) - 0.62 * (0.35 - z)) * (1 - ss(-E, E, (y - 0.30) - 0.62 * (0.35 - z) - 0.10))
put(img, diag * sweep, NAVY)
line = side * span * ss(-1.62, -1.5, z) * ss(hi - 0.004, hi + 0.004, y) * (1 - ss(hi + 0.026, hi + 0.034, y))
put(img, line, ORANGE)
# the front wing: red-orange over the arch and along its top edge to the A pillar; light blue ahead of the arch
fw = side * (z > 0.95)
put(img, fw * ss(1.75, 1.85, z) * (y > 0.33), LBLUE)
put(img, fw * ss(0.60, 0.64, y), ORANGE)
# the arch lips: a red-orange band round each wheel (wide body), from the axle's height up to the lip
for az in (1.425, -1.11):
    d = np.hypot(z - az, y - 0.33)
    put(img, side * ss(0.37, 0.385, d) * (1 - ss(0.445, 0.46, d)) * (y > 0.24) * (1 - ss(0.66, 0.68, y)), ORANGE)
# the rear quarter's foot and the rear bumper's side: red-orange
put(img, side * (z < -1.45) * (1 - ss(0.50, 0.53, y)), ORANGE)

# ---- the nose ----
put(img, front * (y < 0.62), ORANGE)                                  # bumper face
put(img, front * (ax < 0.42) * (y > 0.30) * (y < 0.62), NAVY)         # round the grille
put(img, (z > 1.9) * (y < 0.33) * ~top, ORANGE)                       # the splitter's lip and the bumper's lower corners
put(img, (z > 1.8) * (ax > 0.62) * (y < 0.66) * ~top, ORANGE)         # the bumper's outer corners into the wings

# ---- the bonnet: light blue, red-orange along its outer edges, navy at the screen ----
put(img, hood, LBLUE)
put(img, hood * ss(0.66, 0.68, ax), ORANGE)
put(img, hood * (1 - ss(1.12, 1.16, z)), NAVY)

# ---- the tail ----
put(img, tail * (y < 0.55), ORANGE)
put(img, tail * (ax < 0.55) * (y > 0.30) * (y < 0.55), NAVY)

# ---- the roof: gold, the Estonian flag at its front, the number square at its back ----
put(img, top * (1 - ss(0.50, 0.53, ax)), GOLD)
fz0, fz1 = 0.05, 0.33; f = (z - fz0) / (fz1 - fz0); flag = top * (ax < 0.17) * (f > 0) * (f < 1)
put(img, flag * (f >= 2 / 3), srgb(0x0072ce)); put(img, flag * (f >= 1 / 3) * (f < 2 / 3), BLACK); put(img, flag * (f < 1 / 3), WHITE)
num = text('8'); ar = num.shape[1] / num.shape[0]
hgt = 0.30; w = hgt * ar; v = (z - (-0.62)) / hgt; u = (x + w / 2) / w
put(img, top * (ax < 0.22) * (z > -0.70) * (z < -0.24), WHITE)
put(img, top * ((ax > 0.19) & (ax < 0.22) | (z < -0.67) | (z > -0.27)) * (ax < 0.22) * (z > -0.70) * (z < -0.24), srgb(0xd8262c))
put(img, decal(num, u, v) * top, BLACK)

# ---- the number on the front doors: orange on a black panel under the window ----
numo = text('8', shear=0.18); aro = numo.shape[1] / numo.shape[0]
for sgn in (1, -1):
    m = side & (np.sign(nx) == sgn)
    hgt = 0.27; w = hgt * aro; zc = 0.55
    u = (zc + w / 2 - z) / w if sgn > 0 else (z - (zc - w / 2)) / w; v = (0.835 - y) / hgt
    put(img, m * (z > 0.28) * (z < 0.82) * (y > 0.59) * (y < 0.82), BLACK)
    put(img, decal(numo, u, v) * m, ORANGE)

# lettering on the parts that stay dark (mirror caps, flags) goes black
mark = ok & ~shell & ((lum > 0.2) | (org.max(-1) - org.min(-1) > 0.15))
mark = ndimage.binary_dilation(mark, iterations=5) & ok & ~shell
img[mark] = BLACK
finish(img, shell | mark, org, T + '/livery.jpg')
# the tyre maker's yellow lettering off the sidewalls (wheel atlas, image 3)
import cv2
w = cv2.imread(T + '/3_.jpg'); h = w.shape[0]; bgr = w.astype(np.float32) / 255
yel = (bgr[..., 2] > 0.35) & (bgr[..., 1] > 0.28) & (bgr[..., 0] < 0.6 * bgr[..., 2]) & (np.arange(h)[:, None] < 0.42 * h)
yel = cv2.dilate(yel.astype(np.uint8), np.ones((5, 5), np.uint8))
cv2.imwrite(T + '/wheels.jpg', cv2.inpaint(w, yel, 4, cv2.INPAINT_TELEA), [cv2.IMWRITE_JPEG_QUALITY, 93])
shutil.copy(src, dst); subprocess.check_call([sys.executable, '-I', HERE + '/swap-image.py', dst, '2', T + '/livery.jpg', '3', T + '/wheels.jpg'])
