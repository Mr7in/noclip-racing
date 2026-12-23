# The one picture Lil Pilla Palla wears (scripts/concert/build-artist.mjs runs this): body.png + skin.png + eye.png -> atlas.png
#   python3 scripts/concert/artist-atlas.py <work folder>
# Left 1024 x 1024: the scanned clothes, recoloured (the hoodie red, the jeans light blue, the shoes black) and with every maker's
# and team's mark taken off (the rule of 7 Dec 2026). Right: the head's skin, the eye, the woven headband, the brooch, the hair.
import sys
import cv2
import numpy as np
W = sys.argv[1] + '/'
b = cv2.imread(W + 'body.png').astype(np.float32)
lum = lambda a: a @ np.array([.114, .587, .299], np.float32)
def tone(box, bgr, gamma, blur=0, clip=(.35, 1.75)):   # the box painted in one colour, its own folds kept as light and dark
    x0, y0, x1, y1 = box; r = b[y0:y1, x0:x1]; l = lum(r)
    if blur: l = cv2.GaussianBlur(l, (0, 0), blur)
    k = np.clip((l / max(1, np.median(l))) ** gamma, *clip)[..., None]
    b[y0:y1, x0:x1] = np.clip(k * np.array(bgr, np.float32), 0, 255)
def patch(box):          # a mark: filled from the cloth round it
    x0, y0, x1, y1 = box; m = np.zeros(b.shape[:2], np.uint8); m[y0:y1, x0:x1] = 255
    f = cv2.inpaint(np.clip(b, 0, 255).astype(np.uint8), m, 7, cv2.INPAINT_TELEA).astype(np.float32)
    f[y0:y1, x0:x1] = cv2.GaussianBlur(f, (0, 0), 5)[y0:y1, x0:x1] + np.random.default_rng(3).normal(0, 1.2, (y1 - y0, x1 - x0, 1)); b[y0:y1, x0:x1] = f[y0:y1, x0:x1]
for q in [(84, 752, 230, 836), (546, 804, 566, 824)]: patch(q)
cords = b[448:566, 208:260].copy(); lining = (74, 872, 178, 1010)
hands = b[0:515, 545:735].copy(); eyes = None
keep_l = b[872:1010, 74:178].copy()
RED, JEAN = (72, 66, 188), (214, 190, 164)
hood = np.zeros(b.shape[:2], bool)
# the jeans (top left and the seat), then the hoodie (all the rest of the lower left), each by its own light
jl = lum(b); b0 = b.copy()
tone((0, 0, 560, 448), JEAN, .75); tone((30, 455, 200, 590), JEAN, .75)
j = b.copy(); b[:] = b0
hsv = cv2.cvtColor(np.clip(b0, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV); pur = ((hsv[..., 0] > 116) & (hsv[..., 0] < 150) & (hsv[..., 1] > 70)).astype(np.float32)
pur = cv2.GaussianBlur(cv2.morphologyEx(pur, cv2.MORPH_CLOSE, np.ones((9, 9))), (0, 0), 1.5)[..., None]
L = lum(b0); k = np.clip((L / np.median(L[pur[..., 0] > .8])) ** .85, .35, 1.9)[..., None]; red = np.clip(k * np.array(RED, np.float32), 0, 255)
out = b0 * (1 - pur) + red * pur
yy, xx = np.mgrid[0:1024, 0:1024]
jean = ((yy < 440) & (xx < 560) & (pur[..., 0] < .5)) | ((yy > 462) & (yy < 585) & (xx > 36) & (xx < 196) & (pur[..., 0] < .5))
out[jean] = j[jean]
out[872:1010, 74:178] = np.clip((lum(keep_l) / 90)[..., None] * np.array(RED) * .55, 6, 200)   # the hood's inside
out[448:566, 208:260] = np.clip(cords * np.array([1.18, 1.1, 1.04]), 0, 255)
b = out
# the shoes: black, no marks, white laces
sh = b[0:478, 735:1024]; l = cv2.GaussianBlur(lum(sh), (0, 0), 11)[..., None]; dark = 18 + l * .1 * np.ones(3)
lac = np.zeros(sh.shape[:2], np.float32)
for x0, y0, x1, y1 in [(812 - 735, 106, 862 - 735, 184), (824 - 735, 360, 878 - 735, 420)]: lac[y0:y1, x0:x1] = (lum(sh)[y0:y1, x0:x1] > 205)
lac = cv2.GaussianBlur(lac, (0, 0), .7)[..., None]; b[0:478, 735:1024] = dark * (1 - lac) + sh * lac
b[480:1024, 690:1024] = (120, 140, 170)                                     # the cap and the scanned face are not used
at = np.full((1024, 2048, 3), 200, np.float32); at[:, :1024] = b
# the head: 768 px of its skin; the scalp's green goes, a blond moustache and brows, a paler skin that goes with the hands
s = cv2.resize(cv2.imread(W + 'skin.png'), (768, 768), interpolation=cv2.INTER_AREA).astype(np.float32)
hs = cv2.cvtColor(s.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); g = np.clip((hs[..., 0] - 12) / 14, 0, 1) * (hs[..., 1] > 40); g = cv2.GaussianBlur(g.astype(np.float32), (0, 0), 2)[..., None]
brow = np.zeros(s.shape[:2], np.float32); brow[190:235, 270:490] = 1; g = g * (1 - brow[..., None])
s = s * (1 - g) + np.array((188, 205, 218), np.float32) * g
s = np.clip((s - 128) * .96 + 128 + np.array((16, 14, 6)), 0, 255)
rng = np.random.default_rng(7); m = np.zeros((768, 768), np.float32); cx = 383
for _ in range(620):
    x = rng.normal(0, 27); 
    if abs(x) > 56 or abs(x) < 2: continue
    y0 = 344 + abs(x) * .16 + rng.uniform(-3, 5); cv2.line(m, (int((cx + x) * 16), int(y0 * 16)), (int((cx + x * 1.12) * 16), int((y0 + rng.uniform(5, 9)) * 16)), float(rng.uniform(.4, .95)), 1, cv2.LINE_AA, 4)
m = cv2.GaussianBlur(m, (0, 0), .8)[..., None]; s = s * (1 - .75 * m) + np.array((52, 84, 118), np.float32) * .75 * m
at[0:768, 1024:1792] = s
e = cv2.resize(cv2.imread(W + 'eye.png'), (128, 128), interpolation=cv2.INTER_CUBIC); at[0:128, 1800:1928] = e
# the headband: white edges, a red woven band with a green and yellow diamond chain; repeats four times round the head
bd = np.zeros((96, 1024, 3), np.uint8); bd[:] = (228, 238, 242); bd[20:76] = (36, 28, 150)
for x in range(0, 1024, 32):
    for sg, c in ((1, (70, 190, 226)), (-1, (76, 150, 60))):
        cv2.polylines(bd, [np.array([[x, 48], [x + 16, 48 - 17 * sg], [x + 32, 48]])], False, c, 4, cv2.LINE_AA)
    cv2.circle(bd, (x + 16, 48), 4, (225, 235, 240), -1, cv2.LINE_AA)
bd[24:27] = bd[69:72] = (220, 232, 238); n = np.random.default_rng(1).normal(0, 7, bd.shape[:2])[..., None]
at[784:880, 1024:2048] = np.clip(bd + n, 0, 255)
# the brooch: a round silver sõlg with bosses
B = np.zeros((128, 128, 3), np.float32) + 175; yy, xx = np.mgrid[0:128, 0:128] - 63.5; r = np.hypot(yy, xx); a = np.arctan2(yy, xx)
v = 175 + 45 * np.cos(a * 16) * (r > 30) - 90 * (np.abs(r - 30) < 3) - 70 * (np.abs(r - 57) < 2.5) + 40 * (r < 14) - 60 * (np.abs(r - 14) < 2)
at[896:1024, 1024:1152] = np.clip(v, 40, 250)[..., None] * np.array((1.0, .985, .96))
# hair: strands from root (dark, left) to tip
h = np.random.default_rng(5).normal(0, 1, (1, 128)); h = cv2.GaussianBlur(np.repeat(h, 512, 0), (0, 0), 1.2).T[:, :512]
root = np.linspace(.74, 1.06, 512)[None, :]; at[896:1024, 1160:1672] = np.clip((root * (1 + h * .1))[..., None] * np.array((206, 226, 236)), 0, 255)
at[896:1024, 1680:1808] = (34, 30, 28)      # the microphone's black
at[896:1024, 1816:1944] = (170, 168, 165)   # its grille
cv2.imwrite(W + 'atlas.png', np.clip(at, 0, 255).astype(np.uint8))
