# bake.py KIND: the simplified shell (prep.py + simplify.mjs) gets a texture atlas: straight views of the real model from each side, repainted by material into the Tallinn livery.
import sys, os, json, numpy as np, cv2
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
from common import *
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree
T = os.environ.get('FLEET_TMP', '/tmp/f'); F = '/usr/share/fonts/truetype/'
hx = lambda h: np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.
def font(n, px): return ImageFont.truetype(n, max(4, int(px)))
SANS = next(f for f in ('dejavu/DejaVuSans-Bold.ttf', 'liberation/LiberationSans-Bold.ttf') if os.path.exists(F + f)); OBL = next((f for f in ('dejavu/DejaVuSans-BoldOblique.ttf', 'liberation/LiberationSans-BoldItalic.ttf') if os.path.exists(F + f)), SANS)
VIEWS = dict(R=((1, 0, 0), (0, 1, 0)), L=((-1, 0, 0), (0, 1, 0)), T=((1, 0, 0), (0, 0, -1)), F=((0, 0, -1), (0, 1, 0)), B=((0, 0, 1), (0, 1, 0)))   # right and up of each view; R: the vehicle's right side, front to the right
class Art:  # draws on one view in the vehicle's metres
    def __init__(s, img, v, lo, k): s.v, s.lo, s.k = v, lo, k; s.I = Image.fromarray((np.clip(img, 0, 1) * 255).astype('u1')); s.D = ImageDraw.Draw(s.I); s.r, s.u = (np.array(a, float) for a in VIEWS[v]); s.W, s.H = s.I.size
    def px(s, a, b):  # side views: (X, y); front and back: (Z, y); top: (X, Z)
        p = np.array((a, b, 0.) if s.v in 'RL' else (0., b, a) if s.v in 'FB' else (a, 0., b)); return ((p @ s.r - s.lo[0]) * s.k, (s.lo[1] - p @ s.u) * s.k)
    def mask(s, pts): m = Image.new('L', s.I.size, 0); ImageDraw.Draw(m).polygon([s.px(*p) for p in pts], fill=255); return np.asarray(m) > 127
    def poly(s, pts, c, on=None):
        m = s.mask(pts); m = m if on is None else m & on; a = np.array(s.I); a[m] = (hx(c) * 255).astype('u1'); s.I = Image.fromarray(a); s.D = ImageDraw.Draw(s.I)
    def line(s, pts, w, c, on=None):
        for (a, b), (e, f) in zip(pts, pts[1:]):
            d = np.array((e - a, f - b), float); d /= np.linalg.norm(d); n = np.array((-d[1], d[0])) * w / 2; q = d * w * .3; s.poly([(a + n[0] - q[0], b + n[1] - q[1]), (e + n[0] + q[0], f + n[1] + q[1]), (e - n[0] + q[0], f - n[1] + q[1]), (a - n[0] - q[0], b - n[1] - q[1])], c, on)
    def text(s, a, b, t, h, c, f=None, anchor='mm'): s.D.text(s.px(a, b), t, font=font(F + (f or SANS), h * s.k * 1.38), fill=tuple(int(v * 255) for v in hx(c)), anchor=anchor)
def bake(name, shell, cls, own, paint, k, cut=None, size=(1024, 1024), hide=None, tone=None, toned=0):
    """shell: raw triangles P, material M, names N, colours C; cls: material -> class; own: class -> colour; -> atlas and per-view frames"""
    P, M, N, C = shell; K = np.array([cls(str(n)) for n in N])[M]; col = C.mean(1).copy()
    for c, v in own.items(): col[K == c] = hx(v)
    if tone is not None: col[tone(P)] = hx(toned)
    cn = {c: i for i, c in enumerate(sorted(set(K)))}; ID = np.array([cn[c] for c in K], 'i4'); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    atlas = np.zeros((size[1], size[0], 3)); rough = np.full(size[::-1], .55); metal = np.zeros(size[::-1]); fr = {}; x = y = 0; row = 0
    for v in 'RLTFB':
        r, u = (np.array(a, float) for a in VIEWS[v]); d = np.cross(r, u); ok = np.ones(len(P), bool) if hide is None else ~hide(v, P, K); q = P[ok]
        sh = .72 + .28 * np.abs(n[ok] @ d); S = np.repeat((col[ok] * np.where((K[ok] == 'glass')[:, None], 1, sh[:, None]))[:, None], 3, 1); im, z, idb, _ = view(q, S, ID[ok], r, u, k * 2); lo = ((q @ r).min(), (q @ u).max())
        A = Art(im, v, lo, k * 2); m = {c: idb == i for c, i in cn.items()}; m['bg'] = idb < 0; paint(A, v, m, z); im = np.asarray(A.I) / 255.
        # no background may bleed in at the edges
        bg = (idb < 0).astype('u1'); _, lab = cv2.distanceTransformWithLabels(bg, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); L0 = np.zeros(lab.max() + 1, int); L0[lab[bg == 0]] = np.flatnonzero(bg == 0); im = im.reshape(-1, 3)[L0[lab]].reshape(im.shape)
        g = cv2.resize(m.get('glass', m['bg']).astype('f4'), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); im = cv2.resize(im.astype('f4'), (g.shape[1], g.shape[0]), interpolation=cv2.INTER_AREA); h, w = g.shape
        if x + w > size[0]: x, y, row = 0, y + row + 3, 0
        assert y + h <= size[1] - 12 and w <= size[0], (name, v, x, y, w, h); atlas[y:y + h, x:x + w] = im; rough[y:y + h, x:x + w] = .42 - .32 * g; fr[v] = dict(x=x, y=y, w=w, h=h, lo=[float(a) for a in lo], z=z[::2, ::2]); x += w + 3; row = max(row, h)
    sw = {}
    for i, c in enumerate(sorted(set(tuple((np.clip(q, 0, 1) * 255).astype(int) // 12 * 12) for q in col))):
        if i * 6 + 6 > size[0]: break
        atlas[-7:, i * 6:i * 6 + 6] = np.array(c) / 255; sw[c] = i * 6 + 3
    return dict(atlas=atlas, rough=rough, metal=metal, fr=fr, sw=sw, k=k, size=size, tree=cKDTree(P.mean(1)), col=col, K=K)
def crease(P, deg=38):
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); a = np.linalg.norm(n, axis=1); u = n / (a[:, None] + 1e-12); key = np.round(P.reshape(-1, 3) * 500).astype(int); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); o = np.zeros((len(P) * 3, 3)); cs = np.cos(np.radians(deg))
    order = np.argsort(inv); st = np.searchsorted(inv[order], np.arange(inv.max() + 2))
    for i in range(inv.max() + 1):
        c = order[st[i]:st[i + 1]]; t = c // 3; w = (u[t] @ u[t].T > cs) * a[t]; o[c] = w @ u[t]
    o /= np.linalg.norm(o, axis=1)[:, None] + 1e-12; bad = np.linalg.norm(o, axis=1) < .5; o[bad] = np.repeat(u, 3, 0)[bad]; return o.reshape(-1, 3, 3)
def dress(B, P):  # -> positions, normals, uv of the simplified triangles
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ok = np.linalg.norm(n, axis=1) > 1e-7; P, n = P[ok], n[ok]; n = n / np.linalg.norm(n, axis=1)[:, None]; uv = np.zeros((len(P), 3, 2)); W, H = B['size']; k = B['k']; c = P.mean(1); near = B['tree'].query(c)[1]
    P = P.copy()
    def hit(v, i):  # is this triangle the one the view shows there
        f = B['fr'][v]; r, u = (np.array(q, float) for q in VIEWS[v]); d = np.cross(r, u); Z = f['z']; e = []
        for p in (c[i], c[i] * .5 + P[i, 0] * .5, c[i] * .5 + P[i, 1] * .5, c[i] * .5 + P[i, 2] * .5): px, py = (p @ r - f['lo'][0]) * k, (f['lo'][1] - p @ u) * k; e.append(abs(Z[min(max(int(py), 0), Z.shape[0] - 1), min(max(int(px), 0), Z.shape[1] - 1)] - p @ d))
        return sorted(e)[1] < .13
    for i in range(len(P)):  # (the raw models have faces turned inside out: whichever side of it is seen is its front)
        a = np.abs(n[i]); two = 'TT' if a[1] > .62 else 'FB' if a[0] > a[2] * 1.15 else 'RL'; front = n[i] @ {'T': (0, 1, 0), 'F': (1, 0, 0), 'R': (0, 0, 1)}[two[0]] > 0; v = None
        for w, up in ((two[0], True), (two[1], False)):
            if hit(w, i) and (two != 'TT' or up): v = w; good = front == up; break
        if v:
            f = B['fr'][v]; r, u = (np.array(q, float) for q in VIEWS[v])
            if not good: P[i] = P[i][::-1].copy()
            uv[i, :, 0] = ((P[i] @ r - f['lo'][0]) * k + f['x']) / W; uv[i, :, 1] = ((f['lo'][1] - P[i] @ u) * k + f['y']) / H; continue
        q = tuple((np.clip(B['col'][near[i]] * (.55 if n[i][1] < -.62 else 1), 0, 1) * 255).astype(int) // 12 * 12); s = B['sw'].get(q) or B['sw'][min(B['sw'], key=lambda e: sum((x - y) ** 2 for x, y in zip(e, q)))]; uv[i] = ((s) / W, (H - 3.5) / H)
    return P, crease(P), uv
