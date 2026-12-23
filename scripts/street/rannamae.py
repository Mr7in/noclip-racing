# rannamae.py: Rannamäe tee's bollards (Martin, 23 Dec 2026: "need postid ... võrdsete vahedega ja jookseksid ühel joonel"). OSM's row lies in the drawn lane and raceway.js pushed its posts
# to the kerb one by one. Here the row is laid anew: 2.45 m from the lane's own middle line on the town side, one every 2 m, none across the mouth of the side street. A fourth value 1
# = placed by hand (raceway.js outOfLanes leaves it alone). Writes public/streetkit.json and the line for src/rannamae.js. Run again after build-streetkit.py.
import json, os, numpy as np, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); sys.path.insert(0, os.path.join(R, 'scripts/paint'))
import citydata as C
W = []
for cx, cy, d in C.chunks():
    for w in d.get('w', []):
        f = w[7]
        if w[0] == 1 and w[1] == 3.7 and len(f) >= 6 and all(195 < f[k] < 520 and -700 < f[k + 1] < -574 for k in range(0, len(f), 2)): W.append(np.array(f).reshape(-1, 2))
W.sort(key=lambda p: p[0][0]); P = np.concatenate([W[0]] + [w[1:] for w in W[1:]])
def even(P, step): s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; t = np.arange(0, s[-1], step); return np.c_[np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])]
Q = even(P, 1.0); k = np.hanning(17); k /= k.sum(); E = np.pad(Q, ((8, 8), (0, 0)), 'edge'); Q = np.c_[np.convolve(E[:, 0], k, 'valid'), np.convolve(E[:, 1], k, 'valid')]
t = np.gradient(Q, axis=0); t /= np.hypot(*t.T)[:, None]; N = np.c_[-t[:, 1], t[:, 0]]                    # to the right of the way east: the town side
row = even(Q + N * 2.45, 2.0); keep = [p for p in row if 224 < p[0] < 505 and not 307.5 < p[0] < 319.5]
F = os.path.join(R, 'public/streetkit.json'); D = json.load(open(F)); b = D['tanavad']['bol']
D['tanavad']['bol'] = [v for v in b if not (v[2] == 0 and 219 < v[0] < 506 and -689 < v[1] < -581)] + [[round(float(x), 2), round(float(z), 2), 0, 1] for x, z in keep]
json.dump(D, open(F, 'w'), separators=(',', ':')); json.dump(dict(L=[[round(float(v), 2) for v in p] for p in Q[::2] if 218 < p[0] < 508]), open(os.path.join(R, 'src/rannamae-data.json'), 'w'), separators=(',', ':'))
print(len(b), len(D['tanavad']['bol']), len(keep), np.hypot(*np.diff(np.array(keep), axis=0).T).round(2)[:5])
