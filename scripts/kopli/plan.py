# The course drawn over the probe of the game (scripts/kopli/probe.py) and the 2023 photo:
#   python3 scripts/kopli/plan.py probe.json course.json <folder of 10 cm sheets> out.jpg
import sys, json, numpy as np, cv2
r = json.load(open(sys.argv[1])); K = json.load(open(sys.argv[2])); OC = sys.argv[3]; OUT = sys.argv[4]
nx, nz, st, x0, z0 = r['nx'], r['nz'], r['st'], r['x0'], r['z0']; x1 = x0 + (nx - 1) * st; z1 = z0 + (nz - 1) * st
S = np.array(r['s'], np.uint8).reshape(nz, nx); W = np.array(r['w'], np.uint8).reshape(nz, nx)
mpp = 0.5
def crop():
    E0, E1 = x0 + 542000, x1 + 542000 + 2; N1, N0 = 6589000 - z0, 6589000 - z1 - 2
    Wd = int((E1 - E0) / mpp); Hh = int((N1 - N0) / mpp); img = np.zeros((Hh, Wd, 3), np.uint8)
    for n in range(int(N0 // 1000), int(N1 // 1000) + 1):
        for e in range(int(E0 // 1000), int(E1 // 1000) + 1):
            se, sn = e * 1000, n * 1000
            ix0, ix1, iy0, iy1 = max(E0, se), min(E1, se + 1000), max(N0, sn), min(N1, sn + 1000)
            if ix0 >= ix1 or iy0 >= iy1: continue
            im = cv2.imread(f'{OC}/{n - 6000}{e}.tif')
            if im is None: continue
            sub = im[int((sn + 1000 - iy1) * 10):int((sn + 1000 - iy0) * 10), int((ix0 - se) * 10):int((ix1 - se) * 10)]
            sub = cv2.resize(sub, (int((ix1 - ix0) / mpp), int((iy1 - iy0) / mpp)), interpolation=cv2.INTER_AREA)
            img[int((N1 - iy1) / mpp):int((N1 - iy1) / mpp) + sub.shape[0], int((ix0 - E0) / mpp):int((ix0 - E0) / mpp) + sub.shape[1]] = sub
    return img
o = crop(); sc = int(st / mpp)
Sb = cv2.resize(S, (nx * sc, nz * sc), interpolation=cv2.INTER_NEAREST); Wb = cv2.resize(W, (nx * sc, nz * sc), interpolation=cv2.INTER_NEAREST)
hh, ww = min(o.shape[0], Sb.shape[0]), min(o.shape[1], Sb.shape[1]); o, Sb, Wb = o[:hh, :ww], Sb[:hh, :ww], Wb[:hh, :ww]
v = (o * 0.6).astype(np.uint8)
v[Sb == 1] = (v[Sb == 1] * 0.4 + np.array([0, 0, 255]) * 0.6).astype(np.uint8)
v[Wb == 1] = (v[Wb == 1] * 0.5 + np.array([200, 90, 0]) * 0.5).astype(np.uint8)
P = lambda p: (int(round((p[0] - x0) / mpp)), int(round((p[1] - z0) / mpp)))
for x in range(int(np.ceil(x0 / 50) * 50), int(x1) + 1, 50): cv2.line(v, P((x, z0)), P((x, z1)), (0, 200, 200), 1); cv2.putText(v, str(x), (P((x, z0))[0] + 2, 12), 0, 0.4, (0, 255, 255), 1)
for z in range(int(np.ceil(z0 / 50) * 50), int(z1) + 1, 50): cv2.line(v, P((x0, z)), P((x1, z)), (0, 200, 200), 1); cv2.putText(v, str(z), (2, P((x0, z))[1] - 2), 0, 0.4, (0, 255, 255), 1)
for name, col in (('hall', (255, 255, 0)), ('hull', (255, 0, 255)), ('deck', (255, 160, 255))): cv2.polylines(v, [np.array([P(p) for p in K[name]], np.int32)], True, col, 2)
cv2.polylines(v, [np.array([P(p) for p in K['path']], np.int32)], False, (120, 255, 60), 2)
for i, k in enumerate(K['gates']):
    p = K['gxz'][i] or K['path'][k]; cv2.circle(v, P(p), 5, (255, 255, 255), -1); cv2.putText(v, str(i), (P(p)[0] + 6, P(p)[1] - 4), 0, 0.45, (255, 255, 255), 1)
for p in K['pillars']: cv2.circle(v, P(p), int(p[2] / mpp) + 2, (0, 255, 255), -1)
for p in K['slalom']: cv2.circle(v, P(p), 3, (0, 140, 255), -1)
for k in K['kickers']:
    hw = k['w'] / 2; c = [(k['x'] - k['dx'] * k['len'] - k['dz'] * hw, k['z'] - k['dz'] * k['len'] + k['dx'] * hw), (k['x'] - k['dz'] * hw, k['z'] + k['dx'] * hw), (k['x'] + k['dz'] * hw, k['z'] - k['dx'] * hw), (k['x'] - k['dx'] * k['len'] + k['dz'] * hw, k['z'] - k['dz'] * k['len'] - k['dx'] * hw)]
    cv2.polylines(v, [np.array([P(p) for p in c], np.int32)], True, (0, 255, 255), 2)
xs = [p[0] for p in K['path']]; zs = [p[1] for p in K['path']]
a, b = P((min(xs) - 60, min(zs) - 60)), P((max(xs) + 60, max(zs) + 60))
cv2.imwrite(OUT, v[max(0, a[1]):b[1], max(0, a[0]):b[0]], [cv2.IMWRITE_JPEG_QUALITY, 88])
