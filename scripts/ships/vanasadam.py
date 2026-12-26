# Vanasadam's four ships of 26 Dec 2026 laid alongside: each against a stretch of quay, pushed off it until no part of her hull stands on land in the
# harbour raster (public/harbour.json), 1.5 m more for the fenders. Prints the rows of SHIPS in src/vanasadam-ships.json and checks that no two hulls meet.
#   python3 scripts/ships/vanasadam.py [check.png]
import sys, json, math, os, subprocess, tempfile, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
X0, Z0, X1, Z1 = 1050, -1900, 2150, -600
f = tempfile.mktemp(suffix='.npy'); subprocess.run([sys.executable, ROOT + '/scripts/harbour/water-map.py', str(X0), str(Z0), str(X1), str(Z1), f], check=True); W = np.load(f); os.remove(f)
wet = lambda x, z: not (W[1][int(z - Z0), int(x - X0)] and not W[0][int(z - Z0), int(x - X0)])  # outside the zone is open sea here
# id, quay from .. to (the water on its left hand or right: `side`), metres along it to midships, bow towards the second point, length, beam, where the bow begins to narrow
B = [('megastar', (1880, -955), (1763, -785), 1, 88, True, 212.2, 30.6, 36), ('balticqueen', (1285, -1010), (1710, -1355), 1, 128, True, 212.1, 29, 36),
     ('mystar', (1285, -1010), (1710, -1355), 1, 368, True, 212.2, 30.6, 36), ('cruise', (1475, -1392), (1434, -1674), -1, 172, True, 330, 42.2, 110)]
def hull(x, z, hx, hz, L, beam, nb, grow=0):
    P = []
    for i in range(41):
        s = -L / 2 + L * i / 40; h = beam / 2 * (1 if s < nb else max(0.04, 1 - ((s - nb) / (L / 2 - nb)) ** 1.8)) + grow; P.append((s, h))
    return [(x + hx * s - hz * w * h, z + hz * s + hx * w * h) for s, h in P for w in (-1, -.5, 0, .5, 1)]
out = []
for id, a, b, side, along, fwd, L, beam, nb in B:
    l = math.dist(a, b); ux, uz = (b[0] - a[0]) / l, (b[1] - a[1]) / l; nx, nz = -uz * side, ux * side; hx, hz = (ux, uz) if fwd else (-ux, -uz)
    for k in range(-10, 120):
        off = beam / 2 + k * .5; x, z = a[0] + ux * along + nx * off, a[1] + uz * along + nz * off
        if all(wet(*p) for p in hull(x, z, hx, hz, L, beam, nb)): break
    else: sys.exit('no berth for ' + id)
    x += nx * 1.5; z += nz * 1.5; out.append(dict(id=id, x=round(x, 1), z=round(z, 1), hd=round(math.degrees(math.atan2(-hz, hx)), 2), len=L, beam=beam, nb=nb)); print(out[-1], 'off the quay line', round(k * .5 + 1.5, 1))
from itertools import combinations
import shapely
S = lambda o: shapely.convex_hull(shapely.MultiPoint(hull(o['x'], o['z'], math.cos(math.radians(o['hd'])), -math.sin(math.radians(o['hd'])), o['len'], o['beam'], o['nb'])))
old = [dict(id='silja', x=1728.1, z=-927.2, hd=71, len=201.8, beam=31.8, nb=40), dict(id='isabella', x=1412, z=-888, hd=19.5, len=171.2, beam=28, nb=40)]
for p, q in combinations(out + old, 2):
    d = S(p).distance(S(q))
    if d < 60: print(p['id'], q['id'], 'apart', round(d, 1), 'm')
    if d < 8: sys.exit('too close')
json.dump(out, open(ROOT + '/src/vanasadam-ships.json', 'w'), separators=(',', ':'))
if len(sys.argv) > 1:
    import cv2
    img = np.zeros((*W[0].shape, 3), np.uint8); img[:] = (160, 90, 30); img[(W[1] == 1) & (W[0] == 0)] = (150, 150, 150)
    for o in out + old: cv2.fillPoly(img, [np.array([(x - X0, z - Z0) for x, z in S(o).exterior.coords], np.int32)], (240, 240, 240)); cv2.putText(img, o['id'], (int(o['x'] - X0) - 40, int(o['z'] - Z0)), 0, .5, (0, 0, 200), 1)
    cv2.imwrite(sys.argv[1], img)
