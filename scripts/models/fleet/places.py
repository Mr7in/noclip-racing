# places.py: where the parked vehicles stand -> src/fleet-data.json. The trolleys: trollipark.json (written by scripts/trollipark/places.mjs); the trains: Balti jaam's tracks off the map; the coaches: the bus station's bays.
import json, os, numpy as np
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(D, '../../..')
def path(P):
    P = [np.array(p, float) for p in P]; S = [0]
    for a, b in zip(P, P[1:]): S.append(S[-1] + np.linalg.norm(b - a))
    def f(s): s = min(max(s, 0), S[-1]); i = max(i for i in range(len(P) - 1) if S[i] <= s + 1e-9); return P[i] + (P[i + 1] - P[i]) * (s - S[i]) / (S[i + 1] - S[i])
    return f
r = lambda *v: [round(float(x), 3) for x in v]; out = []
def put(k, a, b, y, c0, **m):  # a, b: two points of the ground line (metres along it from the vehicle's middle: c0 = the middle between them in the model's own frame)
    d = (b - a) / np.linalg.norm(b - a); o = (a + b) / 2 - d * c0; out.append(dict(k=k, p=r(o[0], y, o[1], d[0], d[1]), **m))
T = json.load(open(os.path.join(R, 'scripts/landmarks/trollipark.json')))
for i, (x, z, dx, dz, _) in enumerate(T): c, d = np.array((x, z)), np.array((dx, dz)); put('trolley', c - d, c + d, 6.0, 0, n=str(341 + i * 4 % 60 + i // 15))
TR = [[(-166.61, -407.53), (-240.33, -359.23), (-293.76, -323.45)], [(-171.71, -415.73), (-246.64, -366.55), (-298.26, -330.11)], [(-221.36, -322.97), (-233.76, -314.89), (-424.79, -189.88)], [(-155.57, -390.89), (-573.49, -118.22)]]
for t, s, (no, nm) in zip(TR, (12, 16, 18, 108), (('1311', 'Riesenberg'), ('1316', 'Koit'), ('1327', 'Elektra'), ('1324', 'Apelsin'))):  # Elron's own three-car trains by number and name
    f = path(t); c = s + 30.7
    put('elron_cab', f(c - 11.5), f(c - 27.5), 14.52, 19.5, n=no, name=nm); put('elron_mid', f(c - 7), f(c + 7), 14.52, 0); put('elron_cab', f(c + 11.5), f(c + 27.5), 14.52, 19.5, n=no, name=nm)
for c, d in (((1894, 1051.5), (.985, .17)), ((1893.4, 1055.4), (.985, .17)), ((1892.8, 1059.3), (.985, .17)), ((1892.2, 1063.2), (.985, .17)), ((1891.6, 1067.1), (.985, .17)), ((1889.4, 1074), (.985, .17)), ((1925.5, 1076.5), (.87, -.42)), ((1938.5, 1061.5), (.47, -.88))):
    c, d = np.array(c), np.array(d); put('lux', c - d, c + d, 20.4 if c[0] < 1910 else 21.1, 0)
json.dump(out, open(os.path.join(R, 'src/fleet-data.json'), 'w'), separators=(',', ':'), ensure_ascii=False); print(len(out))
