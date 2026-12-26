"""The people of the rescue mode, one glb, one picture, one material: firefighters, medics, the one who waves, the patient, and the ambulance stretcher.
The body is "Ambulance driver EHBO Netherlands" by ustoopia (CC BY 4.0; Martin's choice, 26 Dec 2026): its clothes repainted (star of life and AMBULANCE taken
off), helmet, mask, air bottle, gloves and stretcher are ours. The firefighter and the stretcher Martin picked are CC BY-NC and were not used.
   python3 scripts/models/rescue/people.py  ->  scripts/models/raw/people.glb, then pack.mjs"""
import sys, os, subprocess; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.makedirs('/tmp/resc', exist_ok=True)
if '--keep' not in sys.argv: subprocess.run([sys.executable, 'scripts/models/rescue/people_pose.py'], check=True, stdout=subprocess.DEVNULL)
from kit import *
import cv2
from PIL import Image, ImageDraw, ImageFont
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
# ---- the picture: four outfits of 512 x 512 in one of 1024
b = open('scripts/models/raw/src/medic-ehbo.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); v = g['bufferViews'][g['images'][0]['bufferView']]
SRC = cv2.imdecode(np.frombuffer(b[28 + n + v.get('byteOffset', 0):][:v['byteLength']], np.uint8), 1)[:, :, ::-1].copy(); K = 1.024
px = lambda *a: [int(round(q * K)) for q in a]
mask = np.zeros(SRC.shape[:2], np.uint8)
for x0, y0, x1, y1 in ((304, 256, 382, 336), (332, 73, 372, 114), (555, 66, 597, 106), (615, 430, 655, 470), (283, 365, 410, 418)): x0, y0, x1, y1 = px(x0, y0, x1, y1); mask[y0:y1, x0:x1] = 255
SRC = cv2.inpaint(SRC[:, :, ::-1].copy(), mask, 5, cv2.INPAINT_TELEA)[:, :, ::-1].copy()
rs = np.random.default_rng(3); SRC[mask > 0] = np.clip(SRC[mask > 0] + rs.normal(0, 4, (int((mask > 0).sum()), 1)), 0, 255)
S = SRC.astype(float); R_, G_, B_ = S[..., 0], S[..., 1], S[..., 2]; lum = S.mean(2); yy, xx = np.mgrid[0:1024, 0:1024] / K
jacket = (xx > 250) & (xx < 752) & (yy < 500); legs = (xx > 500) & (yy > 500); hands = (xx > 298) & (xx < 500) & (yy > 500); face = (xx < 298) & (yy > 500); shoes = (xx < 250) & (yy < 250)
teal = jacket & (np.minimum(G_, B_) - R_ > 18); tape = jacket & ~teal & (lum > 110) & (np.abs(R_ - B_) < 40); ltape = legs & (lum > 105)
def dress(coat, trousers, tcol, ltcol, gloves=None, word=None, wcol=(240, 240, 235), hair=None):
    P = S.copy(); sh = np.clip(np.minimum(G_, B_) / 170, 0.25, 1.25)[..., None]; P[jacket] = P[jacket] * 0.5 * np.array(coat) / max(coat); P[teal] = (sh * np.array(coat))[teal]
    if tcol is None: P[tape] = (np.clip(lum / 190, 0.3, 1.1)[..., None] * np.array(coat))[tape]
    else: P[tape] = (np.clip(lum / 205, 0.3, 1.15)[..., None] * np.array(tcol))[tape]
    P[legs] = (np.clip(lum / 62, 0.25, 1.5)[..., None] * np.array(trousers))[legs]
    P[ltape] = (np.clip(lum / 150, 0.4, 1.15)[..., None] * np.array(ltcol if ltcol else trousers))[ltape]
    P[shoes] = np.clip(P[shoes] * 1.6 + 8, 0, 255)
    if gloves: P[hands] = (np.clip(lum / 190, 0.3, 1.2)[..., None] * np.array(gloves))[hands]
    im = Image.fromarray(np.clip(P, 0, 255).astype(np.uint8))
    if word: # on the back; the picture has the jacket's back upside down
        x0, y0, x1, y1 = px(278, 362, 415, 420); t = Image.new('RGBA', (x1 - x0, y1 - y0)); f = ImageFont.truetype(FONT, 27 if len(word) > 6 else 31); ImageDraw.Draw(t).text(((x1 - x0) / 2, (y1 - y0) / 2), word, wcol, font=f, anchor='mm'); t = t.transpose(Image.FLIP_TOP_BOTTOM); im.paste(t, (x0, y0), t)
    return im
HI = (226, 238, 70); FITS = dict(fire=dress((50, 56, 76), (48, 54, 72), HI, HI, (48, 49, 53)), medic=dress((206, 26, 30), (54, 57, 64), (236, 240, 120), HI, None, 'KIIRABI'), civil=dress((92, 112, 84), (48, 60, 88), None, None), sick=dress((150, 164, 180), (70, 72, 80), None, None))
# plain colours for what is ours, in a corner the body does not use
SW = dict(helmet=(236, 200, 24), visor=(28, 34, 40), mask=(20, 21, 23), bottle=(232, 196, 30), strap=(26, 27, 30), steel=(168, 172, 178), frame=(236, 178, 22), pad=(34, 38, 48), sheet=(236, 238, 236), blanket=(214, 96, 28), wheel=(24, 24, 26), brass=(196, 60, 44), hose=(216, 210, 190), tape=HI, pillow=(244, 246, 246), red=(196, 22, 26))
AT = {'fire': (0, 0), 'medic': (512, 0), 'civil': (0, 512), 'sick': (512, 512)}; pic = Image.new('RGB', (1024, 1024)); D = ImageDraw.Draw(pic)
for k, q in AT.items(): pic.paste(FITS[k].resize((512, 512), Image.LANCZOS), q)
swuv = {}
for i, (k, c) in enumerate(SW.items()): x, y = 392 + i % 4 * 30, 8 + i // 4 * 30; D.rectangle([x, y, x + 28, y + 28], fill=c); swuv[k] = ((x + 14) / 1024, (y + 14) / 1024)
pic.save('/tmp/resc/people.png')
O = Out(); O.mat('people', (255, 255, 255), 0, 0.85, tex='/tmp/resc/people.png'); Z = np.load('/tmp/resc/pose.npz'); X = np.array([2.0, 0, 0])
def put(node, mesh, col, M=None, deg=45):
    V, N, F = creased(mesh, deg)
    if M is not None: V = V @ M[:3, :3].T + M[:3, 3]; N = N @ np.linalg.inv(M[:3, :3])
    O.parts.setdefault(node, {}).setdefault('people', []).append((V, N, F, np.tile(swuv[col], (len(V), 1))))
def body(node, pose, fit, M=None, keep=None):
    v, n, f, u = Z[pose + '.v'] + X, Z[pose + '.n'], Z[pose + '.f'], Z[pose + '.u']
    if M is not None: v = v @ M[:3, :3].T + M[:3, 3]; n = n @ M[:3, :3].T
    if keep: f = f[keep(v[f].mean(1))]
    O.parts.setdefault(node, {}).setdefault('people', []).append((v, n, f, np.clip(u, 0.001, 0.999) * 0.5 + np.array(AT[fit]) / 1024))
T = lambda t: np.block([[np.eye(3), np.array(t, float)[:, None]], [np.zeros((1, 3)), 1]]); at = lambda pose, q: T(X) @ Z[f'{pose}.{q}'] @ T(-X)
def ball(c, r): m = trimesh.creation.icosphere(subdivisions=2, radius=1); m.apply_scale(r); m.apply_translation(c); return m
HC = np.array([0, 1.735, 0.0])  # the head's middle in the T pose
def helmet(node, pose):
    M = at(pose, 'Head'); c = HC
    sh = cut(ball(c + [0, 0.055, -0.012], [0.132, 0.142, 0.165]), box(-1, 1, c[1] - 0.5, c[1] - 0.075, -1, 1), box(-0.105, 0.105, c[1] - 0.5, c[1] + 0.035, 0.0, 1)); put(node, sh, 'helmet', M)
    put(node, box(-0.02, 0.02, c[1] + 0.14, c[1] + 0.213, -0.15, 0.13, 0.014), 'helmet', M); put(node, cut(ball(c + [0, 0.03, 0.0], [0.122, 0.12, 0.158]), box(-1, 1, 0, c[1] - 0.045, -1, 1), box(-1, 1, 0, 3, -1, 0.03)), 'visor', M)
    for s in (-1, 1): put(node, box(s * 0.13 - 0.008, s * 0.13 + 0.008, c[1] - 0.03, c[1] + 0.0, -0.1, 0.03, 0.005), 'tape', M)
    put(node, cut(ball(c + [0, -0.085, 0.005], [0.115, 0.135, 0.142]), box(-1, 1, c[1] - 0.03, 3, -1, 1)), 'mask', M)  # hood and mask over the chin
    put(node, cyl('z', c + [0, -0.085, 0.15], 0.036, 0.06, 14), 'mask', M)
def bottle(node, pose):
    M = at(pose, 'Spine2'); put(node, ball([0, 1.52, -0.215], [0.075, 0.07, 0.075]), 'bottle', M); put(node, cyl('y', [0, 1.32, -0.215], 0.075, 0.4, 18), 'bottle', M); put(node, ball([0, 1.12, -0.215], [0.07, 0.05, 0.07]), 'bottle', M); put(node, box(-0.13, 0.13, 1.1, 1.55, -0.16, -0.12, 0.02), 'strap', M); put(node, cyl('y', [0, 1.06, -0.215], 0.02, 0.06, 10), 'steel', M)
    for y in (1.22, 1.44): put(node, cyl('y', [0, y, -0.215], 0.081, 0.035, 18), 'strap', M)
# ---- firefighters
body('ff_hose', 'hose', 'fire'); helmet('ff_hose', 'hose'); bottle('ff_hose', 'hose')
hl, hr = [(at('hose', q) @ np.r_[p, 1])[:3] for q, p in (('LeftHand', [0.85, 1.48, -0.066]), ('RightHand', [-0.85, 1.48, -0.066]))]; mid = (hl + hr) / 2; h = np.array([mid[0], mid[1] - 0.005, 0.0])
put('ff_hose', tube([h + [0, 0, mid[2] - 0.12], h + [0, 0.012, mid[2] + 0.2]], 0.03, 12), 'brass'); put('ff_hose', cyl('z', h + [0, 0.02, mid[2] + 0.27], 0.03, 0.16, 14, 0.042), 'strap'); put('ff_hose', tube([h + [0, 0, mid[2]], h + [0, -0.12, mid[2] - 0.02]], 0.017, 8), 'strap')
from scipy.interpolate import splprep, splev
w = np.array([h + [0, 0, mid[2] - 0.1], h + [-0.12, -0.04, mid[2] - 0.32], [-0.32, h[1] - 0.2, 0.0], [-0.36, 0.55, -0.4], [-0.3, 0.12, -0.85], [-0.2, 0.05, -1.3], [0.1, 0.045, -2.0], [-0.1, 0.045, -2.8]]); w = np.array(splev(np.linspace(0, 1, 26), splprep(w.T, s=0)[0])).T; w[:, 1] = np.maximum(w[:, 1], 0.04)
put('ff_hose', tube(list(w), 0.034, 9), 'hose', deg=70)
body('ff_show', 'show', 'fire'); helmet('ff_show', 'show'); bottle('ff_show', 'show')
body('medic', 'carry', 'medic'); body('medic_show', 'show', 'medic'); body('civil', 'wave', 'civil')
# ---- the patient: on the ground, and on the stretcher with the back raised. Rx: from standing to lying on the back, head towards -z
Rx = np.eye(4); Rx[:3, :3] = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
body('sick', 'lie', 'sick', T([0, 0.13, 0.9]) @ Rx)
Ls = 0.93; body('bed', 'recline', 'sick', T([0, Ls + 0.11, 0.9]) @ Rx, lambda c: c[:, 2] < 0.03)  # (nothing under the blanket)
# ---- the stretcher: two rails, folding legs on castors, the pad in two parts, side rails, a blanket over the legs
q = 'bed'
for s in (-1, 1):
    put(q, tube([[s * 0.28, Ls - 0.1, -0.98], [s * 0.28, Ls - 0.1, 0.98]], 0.02), 'frame'); put(q, tube([[s * 0.26, 0.2, -0.78], [s * 0.26, 0.2, 0.78]], 0.018), 'frame')
    for a, bb in ((-0.72, 0.55), (0.72, -0.55)): put(q, tube([[s * 0.27, 0.2, a], [s * 0.27, Ls - 0.1, bb]], 0.017), 'steel')
    for z in (-0.78, 0.78): put(q, cyl('x', [s * 0.26, 0.085, z], 0.085, 0.04, 18), 'wheel'); put(q, cyl('x', [s * 0.26, 0.085, z], 0.03, 0.05, 10), 'steel'); put(q, box(s * 0.26 - 0.012, s * 0.26 + 0.012, 0.08, 0.2, z - 0.02, z + 0.02), 'steel')
    put(q, tube([[s * 0.3, Ls - 0.08, -0.25], [s * 0.31, Ls + 0.18, -0.22], [s * 0.31, Ls + 0.18, 0.42], [s * 0.3, Ls - 0.08, 0.45]], 0.013), 'steel')
for z in (-0.98, 0.98): put(q, tube([[-0.28, Ls - 0.1, z], [0.28, Ls - 0.1, z]], 0.02), 'frame'); 
for z in (-0.6, 0, 0.6): put(q, tube([[-0.28, Ls - 0.1, z], [0.28, Ls - 0.1, z]], 0.014), 'steel')
put(q, box(-0.27, 0.27, Ls - 0.07, Ls + 0.0, -0.1, 0.96, 0.025), 'pad'); bk = box(-0.27, 0.27, Ls - 0.07, Ls + 0.0, -0.88, -0.02, 0.025); piv = [0, Ls - 0.03, -0.05]; bk.apply_transform(trimesh.transformations.rotation_matrix(math.radians(27), [1, 0, 0], piv)); put(q, bk, 'pad')
pl = box(-0.2, 0.2, Ls + 0.0, Ls + 0.08, -0.86, -0.56, 0.035); pl.apply_transform(trimesh.transformations.rotation_matrix(math.radians(27), [1, 0, 0], piv)); put(q, pl, 'pillow')
P = [np.array([[x, Ls + 0.02 + np.interp(z, [-0.02, 0.05, 0.3, 0.6, 0.85, 1.0], [0.27, 0.26, 0.2, 0.15, 0.27, 0.19]) * max(0, 1 - (abs(x) / 0.275) ** 4) * (0.88 + 0.12 * math.cos(x * 22)), z] for x in np.linspace(-0.275, 0.275, 15)]) for z in np.linspace(-0.02, 1.0, 9)]
BV = np.concatenate(P); BF = [t for r in range(8) for i in range(14) for t in ([r * 15 + i, r * 15 + i + 15, r * 15 + i + 1], [r * 15 + i + 1, r * 15 + i + 15, r * 15 + i + 16])]; bl = tm(BV, BF)
if bl.face_normals[:, 1].mean() < 0: bl.invert()
put(q, bl, 'blanket', deg=60); put(q, box(-0.28, 0.28, Ls + 0.0, Ls + 0.2, 0.985, 1.0, 0.01), 'blanket')
put(q, box(-0.15, 0.15, 0.24, 0.5, 0.05, 0.4, 0.03), 'red')
O.write('scripts/models/raw/people.glb'); print({k: v['people'] for k, v in O.tris().items()})
