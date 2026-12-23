# The working quarry on the Harku quarry's empty floor (src/quarry-works.js): where the machines, the crushing plant, the
# stockpiles and the site cabins stand. Martin, 23 Dec 2026: "too much empty ground in the quarry, bring life into it: quarry
# machines, little mining houses; could a machine move?"
#   python3 scripts/stuntpark/works.py [check.png]   ->  src/quarry-works-data.json
# Positions are the game's x / z, picked by eye on the park's own ground raster (public/stuntpark-ground.bin) in the three
# parts of the floor no jump uses. The script only checks them and fails on the first thing that
#   - is not wholly on the floor, or within 4 m of its edge (the tape runs 5 m in from the faces),
#   - stands in a jump's lane (120 m before its toe to 175 m past its lip, the lane's half width + 6 m),
#   - is nearer than 12 m to the vigursõit's line, a pillar, a container, the way in, the paddock or a grandstand.
# Everything is a plausible guess of a working limestone quarry, not a survey of Harku's real plant (map constitution, 4).
import json, math, sys, zlib
import numpy as np

D = json.load(open('src/stuntpark-data.json'))
G = D['gc']
A = np.frombuffer(zlib.decompress(open('public/stuntpark-ground.bin', 'rb').read()), np.uint8).reshape(G['h'], G['w'])

def unit(x, z):
    k = math.hypot(x, z); return (x / k, z / k)
def bez(V, C, P, u): return ((1 - u) ** 2 * V[0] + 2 * u * (1 - u) * C[0] + u * u * P[0], (1 - u) ** 2 * V[1] + 2 * u * (1 - u) * C[1] + u * u * P[1])

OUT = {'excavators': [], 'dumpers': [], 'loaders2': [], 'cones': [], 'cabins': [], 'toilets': [], 'tanks': [], 'blocks': [], 'conveyors': []}
FOOT = []  # ( name, x, z, radius )

# ---------- zone A, the north-west bay: the dig face, the crushing plant, the site cabins by the way in ----------
# the excavator digs behind itself (its clip swings 180 degrees to dig and back to tip): the rock pile behind, the dumper in front
def dig(x, z, hx, hz, phase):
    hx, hz = unit(hx, hz)
    OUT['excavators'].append({'x': x, 'z': z, 'hx': hx, 'hz': hz, 'phase': phase}); FOOT.append(('excavator', x, z, 5))
    px, pz = x - hx * 9.5, z - hz * 9.5
    OUT['cones'].append({'x': px, 'z': pz, 'r': 7.5, 'h': 3.2, 'kind': 'rock'}); FOOT.append(('rock pile', px, pz, 7.5))
    dx, dz = x + hx * 10.5, z + hz * 10.5
    OUT['dumpers'].append({'x': dx, 'z': dz, 'hx': -hz, 'hz': hx, 'load': 1}); FOOT.append(('dumper', dx, dz, 5.5))
dig(-10530, 4028, 0.6, 0.8, 0)

# the wheel loader's Y: from the turning point V forward to the feed pile P, back, forward to the crusher's hopper H, back
V, d0 = (-10530, 4160), (0, -1)
C = (V[0] + d0[0] * 18, V[1] + d0[1] * 18)
P, H = (-10548, 4122), (-10512, 4124)
tp, th = unit(P[0] - C[0], P[1] - C[1]), unit(H[0] - C[0], H[1] - C[1])
pile = (P[0] + tp[0] * 10.5, P[1] + tp[1] * 10.5)
OUT['cones'].append({'x': pile[0], 'z': pile[1], 'r': 9, 'h': 4.2, 'kind': 'rock'}); FOOT.append(('feed pile', pile[0], pile[1], 9))
hop = (H[0] + th[0] * 7.2, H[1] + th[1] * 7.2)  # the hopper's middle: the bucket's lip is 4.4 m ahead of the loader's middle
OUT['loader'] = {'V': V, 'C': C, 'P': P, 'H': H}
for u in np.linspace(0, 1, 9):
    for E in (P, H):
        q = bez(V, C, E, u); FOOT.append(('loader lane', q[0], q[1], 3.5))
# the crusher: hopper at the loader's end, the stone leaves at the far end onto two stacking conveyors
cr = {'x': hop[0] + th[0] * 4.2, 'z': hop[1] + th[1] * 4.2, 'hx': th[0], 'hz': th[1]}
OUT['crusher'] = cr; FOOT.append(('crusher', cr['x'], cr['z'], 6))
end = (hop[0] + th[0] * 10.5, hop[1] + th[1] * 10.5)
a0 = math.atan2(th[1], th[0])
for da, ln, r, h in ((-0.52, 21, 10, 6.0), (0.44, 18, 8.5, 5.0)):
    dx, dz = math.cos(a0 + da), math.sin(a0 + da)
    k = {'x': end[0] + dx * (ln + 1.5), 'z': end[1] + dz * (ln + 1.5), 'r': r, 'h': h, 'kind': 'gravel'}
    OUT['cones'].append(k); FOOT.append(('stockpile', k['x'], k['z'], r))
    OUT['conveyors'].append({'x0': end[0], 'z0': end[1], 'y0': 1.3, 'x1': end[0] + dx * ln, 'z1': end[1] + dz * ln, 'y1': h + 1.6, 'cone': len(OUT['cones']) - 1})

# the site cabins north of the way in: an office two cabins high, a canteen, a toilet, the diesel tank, a parked dumper and loader
def cabin(x, z, yaw, stack=1, col=0): OUT['cabins'].append({'x': x, 'z': z, 'yaw': yaw, 'stack': stack, 'col': col}); FOOT.append(('cabin', x, z, 3.5))
cabin(-10624, 4198, 0, 2, 0); cabin(-10624, 4206, 0, 1, 1); cabin(-10613, 4192, math.pi / 2, 1, 2)
OUT['toilets'].append({'x': -10632, 'z': 4190, 'yaw': 0}); FOOT.append(('toilet', -10632, 4190, 1.2))
OUT['tanks'].append({'x': -10606, 'z': 4212, 'yaw': 0.3}); FOOT.append(('tank', -10606, 4212, 3))
OUT['dumpers'].append({'x': -10596, 'z': 4188, 'hx': 0.26, 'hz': 0.97, 'load': 0}); FOOT.append(('dumper', -10596, 4188, 5.5))
OUT['loaders2'].append({'x': -10584, 'z': 4196, 'hx': -0.5, 'hz': 0.87}); FOOT.append(('loader2', -10584, 4196, 5))

# ---------- zone B, the middle's north side: a second dig, two stockpiles ----------
dig(-10070, 4228, 0.1, 1, 4.3)
for x, z, r, h in ((-10046, 4268, 9, 5.4), (-10092, 4262, 7.5, 4.5)):
    OUT['cones'].append({'x': x, 'z': z, 'r': r, 'h': h, 'kind': 'gravel'}); FOOT.append(('stockpile', x, z, r))

# ---------- zone C, the north-east: a stockpile being loaded out, a cabin ----------
OUT['cones'].append({'x': -9312, 'z': 4250, 'r': 9.5, 'h': 5.7, 'kind': 'gravel'}); FOOT.append(('stockpile', -9312, 4250, 9.5))
OUT['loaders2'].append({'x': -9297, 'z': 4262, 'hx': -0.78, 'hz': -0.62}); FOOT.append(('loader2', -9297, 4262, 5))
OUT['dumpers'].append({'x': -9300, 'z': 4280, 'hx': 0.9, 'hz': 0.44, 'load': 0}); FOOT.append(('dumper', -9300, 4280, 5.5))
cabin(-9326, 4276, 0.5, 1, 1)

# cut limestone blocks stacked here and there (1.6 x 1.0 x 1.0 m, some two high)
import random
rnd = random.Random(7)
for cx, cz, n in ((-10575, 4118, 7), (-10100, 4232, 5), (-9340, 4252, 6), (-10480, 4052, 5)):
    for k in range(n):
        x, z = cx + (k % 3) * 2.1 + rnd.uniform(-0.2, 0.2), cz + (k // 3) * 1.5 + rnd.uniform(-0.15, 0.15)
        OUT['blocks'].append([round(x, 2), round(z, 2), round(rnd.uniform(-0.08, 0.08), 3), 2 if rnd.random() < 0.35 else 1])
    FOOT.append(('blocks', cx + 2, cz + 1, 4.5))

# ---------- checks ----------
bad = 0
def cell(x, z):
    i, j = int(math.floor(x - G['x'])), int(math.floor(z - G['z']))
    return 255 if i < 0 or j < 0 or i >= G['w'] or j >= G['h'] else int(A[j, i])
def seg_d(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az; L = dx * dx + dz * dz
    t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / L))
    return math.hypot(px - ax - dx * t, pz - az - dz * t)
def poly_d(px, pz, p): return min(seg_d(px, pz, p[i], p[i + 1], p[i + 2], p[i + 3]) for i in range(0, len(p) - 2, 2))
for name, x, z, r in FOOT:
    why = []
    R = r + 4
    for a in range(24):
        for k in (0.5, 1):
            if cell(x + math.cos(a / 24 * 6.2832) * R * k, z + math.sin(a / 24 * 6.2832) * R * k) == 255: why.append('off the floor'); break
    for f in D['feats']:
        u = (x - f['o'][0]) * f['d'][0] + (z - f['o'][1]) * f['d'][1]; v = -(x - f['o'][0]) * f['d'][1] + (z - f['o'][1]) * f['d'][0]
        if -120 - r < u < f['L'] + 175 + r and abs(v) < f.get('w', 8) / 2 + 6 + r: why.append('in the lane of ' + f['id'])
    if poly_d(x, z, D['course']['p']) < 12 + r: why.append('on the course')
    if poly_d(x, z, D['path']['p']) < 12 + r: why.append('on the way in')
    for q in D['pillars']:
        if math.hypot(x - q[0], z - q[1]) < 12 + r: why.append('at a pillar')
    for q in D['containers']:
        if math.hypot(x - q[0], z - q[1]) < 12 + r: why.append('at a container')
    for q in D['site']['tents'] + D['site']['lorries'] + D['site'].get('stands', []):
        if math.hypot(x - q[0], z - q[1]) < 25 + r: why.append('at the paddock or a stand')
    if why: bad += 1; print('BAD', name, round(x, 1), round(z, 1), sorted(set(why)))
def rnd_all(o):
    if isinstance(o, float): return round(o, 3)
    if isinstance(o, dict): return {k: rnd_all(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)): return [rnd_all(v) for v in o]
    return o
print('things', len(FOOT), 'bad', bad)
if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    pal = {5: (200, 196, 186), 10: (150, 125, 95), 11: (110, 140, 80), 1: (120, 170, 90), 13: (165, 163, 155), 14: (230, 226, 214), 255: (40, 40, 40)}
    im = np.zeros(A.shape + (3,), np.uint8)
    for k, c in pal.items(): im[A == k] = c
    img = Image.fromarray(im).resize((G['w'] * 2, G['h'] * 2), Image.NEAREST); dr = ImageDraw.Draw(img)
    for name, x, z, r in FOOT:
        X, Z = (x - G['x']) * 2, (z - G['z']) * 2
        dr.ellipse([X - r * 2, Z - r * 2, X + r * 2, Z + r * 2], outline=(255, 0, 0) if 'pile' in name else (0, 0, 255))
    img.save(sys.argv[1])
if bad: sys.exit(1)
json.dump(rnd_all(OUT), open('src/quarry-works-data.json', 'w'), separators=(',', ':'))
print('src/quarry-works-data.json')
