# python3 scripts/tracks/speedway.py heights.json   -> src/speedway-data.json   (Hipodroomi Speedway, Martin 23 Dec 2026)
# An oval on Tallinn's trotting track (Paldiski mnt 50): the south bend is the real one (its middle and radius off the 2023 orthophoto), the straights keep its direction and
# the lap its 1 000 m; the north half of the real track is a building site by now, the game's map has an empty field there. 14 m of asphalt, flat straights, bends banked by 8 deg.
# heights.json: the game's own terrain at the points ( `--points` prints them ), so the inner edge lies on the ground everywhere.
import math, json, sys
import numpy as np
R, W, BANK, EASE = 84., 7., math.tan(math.radians(8)), 42.
C = np.array([-1893., 626.]); u = np.array([-.612, -.791]); u /= np.linalg.norm(u); r = np.array([-u[1], u[0]])   # u: up the straights (north-west), r: to the east straight
S = (1000 - 2 * math.pi * R) / 2; C2 = C + u * S
L = 2 * S + 2 * math.pi * R; n = round(L); P = []; K = []
for i in range(n):                                                                      # anticlockwise from the middle of the west straight, south-east
    s = (i * L / n + S / 2) % L
    if s < S: p = C2 - r * R - u * s; b = -min(s, S - s)
    elif s < S + math.pi * R: t = (s - S) / R; p = C - r * R * math.cos(t) - u * R * math.sin(t); b = min(s - S, S + math.pi * R - s)
    elif s < 2 * S + math.pi * R: q = s - S - math.pi * R; p = C + r * R + u * q; b = -min(q, S - q)
    else: t = (s - 2 * S - math.pi * R) / R; p = C2 + r * R * math.cos(t) + u * R * math.sin(t); b = min(s - 2 * S - math.pi * R, L - s)
    P.append(p); K.append(b)
P = np.array(P); K = np.array(K); hd = np.arctan2(*(np.roll(P, -1, 0) - np.roll(P, 1, 0)).T); N = np.c_[np.cos(hd), -np.sin(hd)]   # the left normal: to the infield
f = np.clip((K + EASE * .5) / EASE, 0, 1); f = f * f * (3 - 2 * f); sl = -BANK * f                                                # 0 on the straights, eased in over 42 m
inner = P + N * W
if '--points' in sys.argv: print(json.dumps([[round(float(a), 1), round(float(b), 1)] for a, b in inner[::10]])); sys.exit()
H = np.array(json.load(open(sys.argv[1]))); g = np.interp(np.arange(n), np.arange(len(H) + 1) * 10, [*H, H[0]])
g = np.convolve(np.r_[g[-60:], g, g[:60]], np.ones(61) / 61, 'same')[60:-60]; y = g + .05 - sl * W                                 # the middle: half the bank over the inner edge
lo = 2.6 * f - 3.2 * (1 - f); line = P + N * np.convolve(np.r_[lo[-40:], lo, lo[:40]], np.ones(41) / 41, 'same')[40:-40, None]
cv = np.array([math.remainder(hd[(i + 6) % n] - hd[i - 6], 2 * math.pi) / 12 for i in range(n)])
a1, a2 = round(S / 2), round(1.5 * S + math.pi * R); m = round(math.pi * R)
w = lambda p: [round(float(p[0]), 2), round(float(p[1]), 2)]
json.dump(dict(len=round(L, 1), P=[w(p) for p in P], hl=[W] * n, hr=[W] * n, line=[w(p) + [round(float(abs(c) * R * .5), 2)] for p, c in zip(line, cv)], corners=[dict(a=a1, m=m, dir=1, turn=180, r=R), dict(a=a2, m=m, dir=1, turn=180, r=R)],
    kerbs=[], tyres=[], gates=[0, 100, 200, 300, 400, 500, 600, 700, 800, 900], y=[round(float(v), 3) for v in y], sl=[round(float(v), 4) for v in sl]), open('src/speedway-data.json', 'w'), separators=(',', ':'))
print('lap', round(L, 1), 'straight', round(S, 1), 'bank rise', round(BANK * 14, 2), 'height', y.min().round(2), y.max().round(2), 'north bend at', C2.round())
