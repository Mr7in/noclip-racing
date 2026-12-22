# The cargo ships moored in the ports -> src/ships-data.json. A berth is a stretch of quay read off the harbour raster
# (python3 scripts/harbour/water-map.py draws it): the ship lies alongside, pushed off the quay until no part of her
# hull stands on land (1 m cells of public/harbour.json), 1.5 m further for the fenders.
#   python3 scripts/ships/berths.py [check.png]
import sys, json, os, subprocess, tempfile, numpy as np, math
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BEAM = {'general': 20.0, 'bulk': 30.0, 'container': 28.0}; NOM = {'general': 95, 'bulk': 170, 'container': 190}
# port, type, quay from (x, z) to (x, z), where along it (0..1), length m, bow towards the second point?, extras
B = [
    # Kopli: the bulk carrier of Kopli vigursõit is laid by src/kopli-course.js (SHIP), not here
    ('kopli', 'general', (-4704, -2551), (-4560, -2468), 0.42, 125, True, {}),         # BLRT's south quay, past the stop box
    ('kopli', 'general', (-5229, -3184), (-5073, -3089), 0.52, 95, True, {}),          # the west basin's north quay
    ('kopli', 'general', (-5083, -3006), (-5176, -2848), 0.55, 85, True, {}),          # the west basin's east quay
    ('kopli', 'bulk', (-5080, -2470), (-4950, -2340), 0.5, 150, True, {'gear': 1, 'side': (1, -1)}),  # the outer pier, basin side
    ('muuga', 'container', (12625, -6431), (13002, -6105), 0.30, 190, False, {'boxes': 1}),
    ('muuga', 'bulk', (12625, -6431), (13002, -6105), 0.74, 170, True, {'gear': 1}),
    ('muuga', 'container', (11749, -6891), (11522, -6628), 0.5, 200, True, {'boxes': 1}),
    ('muuga', 'general', (11815, -6885), (12195, -6545), 0.27, 125, True, {}),
    ('muuga', 'bulk', (11815, -6885), (12195, -6545), 0.70, 185, False, {'gear': 1}),
    ('muuga', 'bulk', (14190, -7800), (14700, -7260), 0.5, 200, True, {'gear': 1}),
    ('paldiski', 'general', (-37440, 11565), (-37300, 11790), 0.5, 125, False, {}),     # Lõunasadam, the basin's east quay
    ('paldiski', 'bulk', (-37592, 11585), (-37592, 11790), 0.5, 170, False, {'gear': 1}),  # the pier's east face
    ('paldiski', 'container', (-37280, 11818), (-37030, 11880), 0.5, 165, True, {'boxes': 1}),  # the south quay
]
# Põhjasadam is not a zone of the harbour raster (build-harbour.py says why): its two ships lie where a dry run of that zone put them,
# on the long quay and off the pier's south side, both in the terrain model's sea
FIXED = [
    {'port': 'paldiski', 't': 'general', 'x': -39513.4, 'z': 9490.5, 'hx': 0.4961, 'hz': 0.8682, 'len': 110},
    {'port': 'paldiski', 't': 'bulk', 'x': -39739.8, 'z': 9443.6, 'hx': -0.919, 'hz': 0.3944, 'len': 150, 'gear': 1},
]
def raster(x0, z0, x1, z1):
    f = tempfile.mktemp(suffix='.npy'); subprocess.run([sys.executable, ROOT + '/scripts/harbour/water-map.py', str(x0), str(z0), str(x1), str(z1), f], check=True)
    a = np.load(f); os.remove(f); return a
out, pics = [], []
for port, typ, a, b, t, L, fwd, ex in B:
    pad = 260; x0, z0 = int(min(a[0], b[0]) - pad), int(min(a[1], b[1]) - pad); x1, z1 = int(max(a[0], b[0]) + pad), int(max(a[1], b[1]) + pad)
    Wt, Zn, _ = raster(x0, z0, x1, z1)
    wet = lambda x, z: 0 <= int(z - z0) < Wt.shape[0] and 0 <= int(x - x0) < Wt.shape[1] and Wt[int(z - z0), int(x - x0)] == 1 and Zn[int(z - z0), int(x - x0)] == 1
    l = math.hypot(b[0] - a[0], b[1] - a[1]); ux, uz = (b[0] - a[0]) / l, (b[1] - a[1]) / l
    beam = BEAM[typ] * L / NOM[typ]; cx0, cz0 = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
    def clear(cx, cz):
        for i in range(-10, 11):
            s = i / 10 * L / 2; hb = beam / 2 * (1 if i < 6 else max(0.15, 1 - (i - 6) / 4.4)) if fwd else beam / 2 * (1 if i > -6 else max(0.15, 1 - (-i - 6) / 4.4))
            for w in (-hb, -hb / 2, 0, hb / 2, hb):
                if not wet(cx + ux * s - uz * w, cz + uz * s + ux * w): return False
        return True
    best = None
    sides = [ex['side']] if 'side' in ex else [(-uz, ux), (uz, -ux)]
    for nx, nz in sides:
        nl = math.hypot(nx, nz); nx, nz = nx / nl, nz / nl
        if 'side' in ex: # the wanted side, square to the quay
            d = nx * -uz + nz * ux; nx, nz = (-uz, ux) if d > 0 else (uz, -ux)
        for k in range(0, 160):
            off = beam / 2 + k * 0.5
            if clear(cx0 + nx * off, cz0 + nz * off): 
                if best is None or off < best[0]: best = (off, nx, nz)
                break
    if best is None: print('NO BERTH', port, typ, a, b); continue
    off, nx, nz = best; off += 1.5
    hx, hz = (ux, uz) if fwd else (-ux, -uz)
    o = {'port': port, 't': typ, 'x': round(cx0 + nx * off, 1), 'z': round(cz0 + nz * off, 1), 'hx': round(hx, 4), 'hz': round(hz, 4), 'len': L}
    for k in ('gear', 'boxes'):
        if k in ex: o[k] = ex[k]
    out.append(o); print(port, typ, L, 'm, off the quay line', round(off - beam / 2, 1), 'm ->', o['x'], o['z'])
out += FIXED
json.dump(out, open(ROOT + '/src/ships-data.json', 'w'), separators=(',', ':'))
print(len(out), 'ships ->', 'src/ships-data.json')
