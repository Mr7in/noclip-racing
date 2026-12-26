# Car dealers, step 1: outlines (ETAK, Maa- ja Ruumiamet), roof heights (1 m surface model) cut into straight-edged masses -> scripts/landmarks/dealers.json
#   python3 scripts/landmarks/dealers-measure.py      (network; the sheets are kept in .cache/ortho)
# Which house: the address (`AT`, x z of the address point) and the outlines there that are the dealer's (`pick`, by distance). Houses newer than the surface model stand at their ETAK height or 9.5 m (a guess).
import json, math, os, subprocess, urllib.request, numpy as np
from PIL import Image
from shapely.geometry import Polygon, Point, shape, LineString
from shapely.ops import unary_union, split
from shapely import affinity
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..') + '/'
AT = dict(elke1=(-2635, 1995.7, [0]), elke2=(6943, -991, [0]), amserv=(4482, 4518.7, [0]), lexus=(2649.4, 1282.3, [0]), kia=(2731.4, 1412.4, [0]), inch1=(-5463.9, 1577.9, [0]), inch2=(4902.4, 4726.6, [0]), inch3=(-6864.6, 10765.2, [0]), audi=(-4657.3, 1178.6, [0, 1]), abc=(-3065.9, 893.9, [0]),
  rohe=(-1685.1, 2522, [0]), topauto=(-1376, 1335, [0]), rocca=(-4613, 1125.6, [0]), eurost=(-4781.1, 3453, [0, 1, 2]), spirit=(-4734.4, 2246.7, [0]), moller1=(-2186.6, 1088.5, [0]), moller2=(4364.1, 3775.2, [0]), info=(-853.2, 4549.2, [0]), merc=(4978.4, 4775.5, [0]), premium=(-2258.4, 939.9, [0]),
  porsche=(-2366.8, 1374.5, [0]), city=(-6925, 10826, [0]), sko=(-6959.6, 10886.9, [0]), bassa=(-6484.3, 10320.8, [0]), united=(5460.2, 5911.5, [0]))
Image.MAX_IMAGE_PIXELS = None; TT = {}
def gh(x, z):  # the game's ground
    E, N = x + 542000, 6589000 - z; tx, ty = int((E - 526000) // 2000), int((N - 6570000) // 2000); k = f'{tx}_{ty}'
    if k not in TT: TT[k] = np.fromfile(f'{ROOT}public/city/s_{k}.bin', np.int16).reshape(401, 401) / 20
    a, b = (E - 526000 - tx * 2000) / 5, (N - 6570000 - ty * 2000) / 5; i, j = int(a), int(b); a -= i; b -= j; d = TT[k]; i1, j1 = min(i + 1, 400), min(j + 1, 400)
    return float((d[j, i] * (1 - a) + d[j, i1] * a) * (1 - b) + (d[j1, i] * (1 - a) + d[j1, i1] * a) * b)
SH = {}; NEW = {'amserv', 'inch3', 'merc'}  # built after the surface model was flown
def dsm(x, z):
    e, n = x + 542000, 6589000 - z; s = f'{int(n // 1000) - 6000}{int(e // 1000)}'
    if s not in SH:
        f = f'{ROOT}.cache/ortho/{s}_dsm.tif'
        if not os.path.exists(f):
            os.makedirs(os.path.dirname(f), exist_ok=True); subprocess.run(['curl', '-s', '-m', '120', '-A', 'Mozilla/5.0', '-o', f, f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={s}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={s}_dsm_1m.tif&page_id=614'])  # as scripts/levels/way-levels.py
        try: SH[s] = np.array(Image.open(f), np.float32)
        except Exception as q: print(s, 'no sheet', q); SH[s] = None
    if SH[s] is None: return np.nan
    a = SH[s]; k = a.shape[0] / 1000; return float(a[min(a.shape[0] - 1, int((1000 - n % 1000) * k)), min(a.shape[1] - 1, int((e % 1000) * k))])
def polys(g): return [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > 1]
def med(P):
    I = P.buffer(-1.2); H = []; x0, z0, x1, z1 = P.bounds
    if I.area < 9: I = P
    for x in np.arange(x0 + .5, x1, 1.):
        for z in np.arange(z0 + .5, z1, 1.):
            if I.contains(Point(x, z)): h = dsm(x, z); H.append((x, z, h))
    return np.array(H, float)
def cut(P, H, dirs, deep=0):
    H = H[~np.isnan(H[:, 2])]
    if len(H) < 20: return [(P, float(np.median(H[:, 2])) if len(H) else None)]
    m = np.median(H[:, 2]); c0 = np.abs(H[:, 2] - m).clip(0, 6).sum(); best = None
    if deep < 4:
        for a in dirs:
            u = np.array([math.cos(a), math.sin(a)]); s = H[:, :2] @ u
            for o in np.arange(s.min() + 5, s.max() - 5, 1.):
                A, B = H[s < o, 2], H[s >= o, 2]
                if min(len(A), len(B)) < 60: continue
                ma, mb = np.median(A), np.median(B); c = np.abs(A - ma).clip(0, 6).sum() + np.abs(B - mb).clip(0, 6).sum()
                if abs(ma - mb) > 1.1 and c < c0 * .87 and c0 - c > 110 and (best is None or c < best[0]): best = (c, u, o)
    if not best: return [(P, float(m))]
    _, u, o = best; n = np.array([-u[1], u[0]]); L = LineString([u * o - n * 30000, u * o + n * 30000]); out = []
    for q in polys(split(P, L)):
        out += cut(q, H[[q.contains(Point(p[:2])) for p in H]], dirs, deep + 1)
    return out
if __name__ == '__main__':
    R = {}
    for k, (x, z, pick) in AT.items():
        e, n = x + 542000, 6589000 - z; r = 70
        fs = json.load(urllib.request.urlopen(f'https://gsavalik.envir.ee/geoserver/etak/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=etak:e_401_hoone_ka&outputFormat=application/json&srsName=EPSG:3301&bbox={e-r},{n-r},{e+r},{n+r},EPSG:3301', timeout=60))['features']; B = []
        for f in fs:
            g = f['geometry']; Q = shape(g); Q = affinity.affine_transform(Q, [1, 0, 0, -1, -542000, 6589000]); B.append((round(Q.distance(Point(x, z)), 1), -Q.area, Q, f['properties']))
        B.sort(key=lambda b: b[:2]); P = polys(unary_union([B[i][2].buffer(.05, join_style=2) for i in pick]))[0]; P = Polygon(P.exterior).simplify(.25); h = B[pick[0]][3]['korgus_m']
        E = list(P.exterior.coords); a = max(zip(E, E[1:]), key=lambda s: math.dist(*s)); a = math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0]); g = [gh(*p) for p in E[:-1]]; foot = min(g)
        M = [(P, 0)] if k in NEW else cut(P, med(P), (a, a + math.pi / 2)); T = float(np.median(g)); hh = h or 9.5
        M = [(q, y if y and y - T > 2.4 else T + hh) for q, y in M]
        M = [(q.simplify(.05), round(y, 2)) for q, y in M]; R[k] = dict(p=[[round(c, 2) for c in v] for v in E[:-1]], foot=round(foot, 2), g=round(T, 2), m=[dict(y=y, p=[[round(c, 2) for c in v] for v in q.exterior.coords[:-1]]) for q, y in M], a=B[pick[0]][3]['ads_lahiaadress'])
        print(k, R[k]['a'], 'ground', round(min(g), 1), round(max(g), 1), 'masses', [(round(q.area), round(y - T, 1)) for q, y in M], 'etak', h)
    json.dump(R, open(ROOT + 'scripts/landmarks/dealers.json', 'w'), separators=(',', ':'), ensure_ascii=False)
