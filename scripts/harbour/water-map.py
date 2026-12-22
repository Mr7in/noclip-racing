# The harbour raster of public/harbour.json as a picture: water blue, flat quay grey, other land green, quay edges red, a 100 m grid in game coordinates.
#   python3 scripts/harbour/water-map.py x0 z0 x1 z1 out.png [metres per pixel = 2]
import sys, json, zlib, base64, numpy as np, cv2, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
x0, z0, x1, z1 = [int(v) for v in sys.argv[1:5]]; OUT = sys.argv[5]; MPP = float(sys.argv[6]) if len(sys.argv) > 6 else 2
man = json.load(open(ROOT + '/public/city/manifest.json')); GE, GN, CH = man['gridE'], man['gridN'], man['chunk']
H = json.load(open(ROOT + '/public/harbour.json'))
W, Hh = x1 - x0, z1 - z0; water = np.zeros((Hh, W), np.uint8); zone = np.zeros((Hh, W), np.uint8); flat = np.zeros((Hh, W), np.uint8)
for k, v in H['chunks'].items():
    kx, ky = [int(a) for a in k.split('_')]; ce, cn = GE + kx * CH, GN + ky * CH
    gx0, gz1 = ce - 542000, 6589000 - cn  # the chunk's west edge, its south edge (row 0 = south)
    if gx0 > x1 or gx0 + CH < x0 or gz1 < z0 or gz1 - CH > z1: continue
    raw = zlib.decompress(base64.b64decode(v)); n = CH * CH; nb = (n + 7) // 8
    planes = [np.unpackbits(np.frombuffer(raw[i * nb:(i + 1) * nb], np.uint8))[:n].reshape(CH, CH)[::-1] for i in range(3)]  # row 0 = north now
    for arr, pl in ((water, planes[0]), (zone, planes[1]), (flat, planes[2])):
        tx0, tz0 = gx0 - x0, gz1 - CH - z0
        a0, b0 = max(0, tx0), max(0, tz0); a1, b1 = min(W, tx0 + CH), min(Hh, tz0 + CH)
        if a0 < a1 and b0 < b1: arr[b0:b1, a0:a1] = pl[b0 - tz0:b1 - tz0, a0 - tx0:a1 - tx0]
if OUT.endswith('.npy'): np.save(OUT, np.stack([water, zone, flat])); sys.exit(0)
img = np.zeros((Hh, W, 3), np.uint8); img[:] = (60, 60, 60); img[zone == 1] = (70, 120, 70); img[flat == 1] = (150, 150, 150); img[water == 1] = (160, 90, 30)
img = cv2.resize(img, (int(W / MPP), int(Hh / MPP)), interpolation=cv2.INTER_NEAREST)
P = lambda x, z: (int((x - x0) / MPP), int((z - z0) / MPP))
for e in H['edges']:
    pts = np.array([P(e[i], e[i + 1]) for i in range(0, len(e), 2)], np.int32); cv2.polylines(img, [pts], False, (0, 0, 255), 1)
for x in range((x0 // 100 + 1) * 100, x1, 100): cv2.line(img, P(x, z0), P(x, z1), (0, 220, 220) if x % 500 == 0 else (0, 110, 110), 1); x % 500 == 0 and cv2.putText(img, str(x), (P(x, z0)[0] + 2, 12), 0, 0.42, (0, 255, 255), 1)
for z in range((z0 // 100 + 1) * 100, z1, 100): cv2.line(img, P(x0, z), P(x1, z), (0, 220, 220) if z % 500 == 0 else (0, 110, 110), 1); z % 500 == 0 and cv2.putText(img, str(z), (2, P(x0, z)[1] - 2), 0, 0.42, (0, 255, 255), 1)
cv2.imwrite(OUT, img)
