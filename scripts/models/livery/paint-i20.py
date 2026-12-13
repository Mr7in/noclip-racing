# Ott Tänak's 2025 Hyundai i20 N Rally1 (#8) on the vecarz i20 (which came in the 2023 Croatia tribute livery of car 11):
# blue, a red sweep rising to the tail, navy sills, a white bonnet panel, the Estonian flag and the number on the roof.
# No sponsor marks or lettering, only the start number (Martin's rule of 7 Dec 2026).
#   python3 paint-i20.py ../raw/tr-i20_wrc.glb ../raw/tr-i20_wrc-livery.glb
# Frame of the file: nose +z (2.29), tail -1.8, +x left, ground y = 0, roof 1.26; front axle z 1.425, rear -1.11.
import sys, os, shutil, subprocess, numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from liverykit import *
src, dst = sys.argv[1:3]; T = os.environ.get('TMP', '/tmp') + '/i20-livery'; os.makedirs(T, exist_ok=True)
subprocess.check_call([sys.executable, '-I', HERE + '/glb-images.py', src, T], stdout=subprocess.DEVNULL)
pos, nrm, tri = maps(src, '^i20_rally1_external_car_paint', T + '/maps.npz'); org = original(T + '/2_.jpg')
x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; nx, ny, nz = nrm[..., 0], nrm[..., 1], nrm[..., 2]
BLUE, RED, NAVY, WHITE, BLACK = srgb(0x2562b8), srgb(0xe8412c), srgb(0x0d1b33), srgb(0xf4f5f3), srgb(0x0b0c0d)
ok = tri >= 0; row = np.arange(S)[:, None] / S + 0 * x
lum = org @ np.array([0.299, 0.587, 0.114], np.float32)
shell = ok & (row > 0.425)   # the body shell's islands; above them the atlas holds mirrors, liners and inner parts, which stay dark
side = np.abs(nx) > 0.55; ax = np.abs(x)

img = np.broadcast_to(BLUE, org.shape).copy()
# the red sweep: from the front arches low along the doors, rising over the rear arches to the tail, a white pinstripe above it
rise = ss(0.9, -1.5, z); yhi = 0.33 + 0.4 * rise
put(img, side * (z < 1.05) * (1 - ss(yhi + 0.03, yhi + 0.036, y)), WHITE)
put(img, side * (z < 1.05) * (1 - ss(yhi, yhi + 0.006, y)), RED)
# front corners and wing tops red, the bonnet's middle white
put(img, (z > 1.7) * (ax > 0.5) * (y < 0.66), RED)
hood = (ny > 0.4) & (z > 1.05) & (y > 0.6)
put(img, hood * ss(0.7, 0.706, ax), RED)
wpan = 0.33 + 0.07 * (z - 1.1)
put(img, hood * (1 - ss(wpan, wpan + 0.006, ax)) * (z < 2.02), WHITE)
# tail: red corners
put(img, (nz < -0.4) * (z < -1.5) * (ax > 0.5) * (y < 0.72), RED)
# navy: sills and the lower edge all round, the nose between the lamps, pillars and window frames
put(img, 1 - ss(0.235, 0.241, y), NAVY)
put(img, (z > 1.95) * (ax < 0.5) * (y < 0.6), NAVY)
put(img, side * ss(0.8, 0.806, y), NAVY)
# roof: a navy band down the middle with the Estonian flag and the number, read from the front as on the car
top = (ny > 0.7) & (y > 1.05)
put(img, top * (1 - ss(0.3, 0.306, ax)), NAVY)
fz0, fz1 = 0.0, 0.3; f = (z - fz0) / (fz1 - fz0); flag = top * (ax < 0.24) * (f > 0) * (f < 1)
put(img, flag * (f < 1 / 3), WHITE); put(img, flag * (f >= 1 / 3) * (f < 2 / 3), BLACK); put(img, flag * (f >= 2 / 3), srgb(0x0072ce))
num = text('8'); ar = num.shape[1] / num.shape[0]
hgt = 0.36; w = hgt * ar; v = (z - (-0.52)) / hgt; u = (x + w / 2) / w
put(img, top * (ax < 0.21) * (v > -0.06) * (v < 1.06), WHITE); put(img, decal(num, u, v) * top, BLACK)
# number on the front doors
for sgn in (1, -1):
    hgt = 0.22; w = hgt * ar; zc = 0.5; u = (zc + w / 2 - z) / w if sgn > 0 else (z - (zc - w / 2)) / w; v = (0.76 - y) / hgt; m = side & (np.sign(nx) == sgn)
    put(img, ((u > -0.25) & (u < 1.25) & (v > -0.08) & (v < 1.08)) * m, WHITE); put(img, decal(num, u, v) * m, BLACK)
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
