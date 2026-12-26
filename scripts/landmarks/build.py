# python3 scripts/landmarks/build.py [id ...]   -> public/landmarks/<id>.bin, src/landmarks-data.json
# Shapes: the photo model's packs (lib.py). Looks: specs.py. s, y in the specs are read off the elevation sheets (elev.py): s = x cos a - z sin a for a
# view from heading a (0 = from the south, 90 = from the east), y = metres over the sea.
import sys, json, math, struct, hashlib, os
import numpy as np
from lib import *
KIND = dict(plaster=0, stone=1, tiles=2, metal=3, glass=4, concrete=5, slab=6, flat=7, grass=8, curtain=9, log=10, thatch=11, shingle=12, boards=13, brick=14, inside=15)  # inside: a room no sun reaches (Järve's car park), drawn in its own colour, no light on it
hexc = lambda h: ((h >> 16) & 255, (h >> 8) & 255, h & 255)
class Out:
    def __init__(s): s.T = []; s.N = []; s.K = []
    def tri(s, a, b, c, n, col, kind):
        r = hexc(col)
        if kind in ('tiles', 'metal') and max(r) - min(r) > 25: g = sum(r) / 3; r = tuple(int(g + (v - g) * .72) for v in r)  # (the game's own light makes these two loud)
        if np.dot(np.cross(np.subtract(b, a), np.subtract(c, a)), n) < 0: b, c = c, b  # wound to face its normal: a two-sided material turns the light over otherwise
        s.T.append((a, b, c)); s.N.append(n); s.K.append((*r, KIND[kind]))
    def poly(s, P, n, col, kind='flat'):
        for i in range(1, len(P) - 1): s.tri(P[0], P[i], P[i + 1], n, col, kind)
class LM:
    face = 0; nocut = False; spin = None; named = 0; floor = 0; whole = 0; extra = ()  # extra: more outlines where the map's own blocks and photo walls go (a canopy the photo model has before the front); whole: no passage of the map is cut through it, it has its own; named: its fronts carry the names the real ones do, no shop board of OSM's hangs there (src/shopsigns.js); floor: driven on up to this height (src/landmarks.js walls)
    def __init__(s, id, P, skin, foot=0, frac=.6, photo=False, split=()):
        s.id = id; s.P = P; s.foot = foot; s.body = Out(); s.det = Out(); s.miss = 0; s.flags = []
        T, K, N = (np.zeros((0, 3, 3)), np.zeros((0, 3)), np.zeros((0, 3))) if skin is None else shape_photo(P) if photo else shape(P, frac); used = []
        for y in split: T, K, N = hsplit(T, K, N, y)
        # one plane, one colour: the photo's colour is the mean over every triangle lying in the same plane
        A = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); G = {}
        for i, (t, n) in enumerate(zip(T, N)): G.setdefault((*np.round(n * 8).astype(int), round(float(n @ t.mean(0)) / .7)), []).append(i)
        K = K.astype(float).copy()
        for I in G.values(): K[I] = (K[I] * A[I, None]).sum(0) / A[I].sum()
        for t, k, n in zip(T, K, N):
            m = t.mean(0); r = skin(m, n, k, t)
            if r is None: continue
            s.body.tri(*t, n, *r); used.append(t)
        if skin is None: s.P = P; return  # built from nothing; only what stands in P goes
        s.P = footprint(P, used + ([] if photo else list(shape_photo(P.buffer(.6, join_style=2))[0])))
        s.ray()
    def ray(s):
        T = np.array(s.body.T, float); s.A = T[:, 0]; s.E1 = T[:, 1] - T[:, 0]; s.E2 = T[:, 2] - T[:, 0]; s.NN = np.array(s.body.N, float)
    def less(s, id):  # what the baked landmark `id` already draws goes out of this one: one map block that two outlines both took is drawn twice and flickers (overlap.mjs)
        d = next(q for q in json.load(open(ROOT + 'src/landmarks-data.json')) if q['id'] == id); b = open(ROOT + f'public/landmarks/{id}.bin', 'rb').read(); _, nv, ni, *_ = struct.unpack('<6I', b[:24])
        T = (np.frombuffer(b, '<i2', nv * 4, 24).reshape(-1, 4)[:, :3] / 100. + [d['x'], 0, d['z']])[np.frombuffer(b, '<u4' if nv > 65535 else '<u2', ni, 24 + nv * 16)].reshape(-1, 3, 3)
        e, f = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; N = np.cross(e, f); l = np.linalg.norm(N, axis=1); g = l > .004; T, e, f, N = T[g], e[g], f[g], N[g] / l[g, None]
        ee, ff, ef = (e * e).sum(1), (f * f).sum(1), (e * f).sum(1); D = ee * ff - ef * ef; keep = []
        for i, (t, n) in enumerate(zip(s.body.T, s.body.N)):
            t = np.array(t, float); same = abs(N @ np.array(n)) > .998; inn = 0; P = [t.mean(0), *(t * .8 + t.mean(0) * .2)]
            for p in P:
                q = p - T[:, 0]; u = (q * e).sum(1); v = (q * f).sum(1); a = (ff * u - ef * v) / D; c = (ee * v - ef * u) / D; inn += bool((same & (abs((q * N).sum(1)) < .04) & (a > -.004) & (c > -.004) & (a + c < 1.004)).any())
            if inn < 4: keep.append(i)
        print(f'{s.id}: {len(s.body.T) - len(keep)} of {len(s.body.T)} triangles are {id} already'); s.body.T, s.body.N, s.body.K = ([q[i] for i in keep] for q in (s.body.T, s.body.N, s.body.K)); s.ray()
    def hit(s, a, S, y, skip=0):  # the wall seen at (S, y) from heading a: point, outward normal
        u = np.array([math.cos(a), 0, -math.sin(a)]); n = np.array([math.sin(a), 0, math.cos(a)]); o = u * S + n * 7000 + np.array([0, y, 0]); d = -n
        h = np.cross(d, s.E2); det = (s.E1 * h).sum(1); ok = abs(det) > 1e-7; f = np.where(ok, 1 / np.where(ok, det, 1), 0); q0 = o - s.A; U = f * (q0 * h).sum(1); q = np.cross(q0, s.E1); V = f * (q @ d); t = f * (s.E2 * q).sum(1)
        m = ok & (U > -1e-6) & (V > -1e-6) & (U + V < 1 + 1e-6)
        if not m.any(): return None
        i = np.where(m)[0]; i = i[np.argsort(t[i])]; i = i[min(skip, len(i) - 1)]; N = s.NN[i].copy()
        if N @ n < 0: N = -N
        return o + d * t[i], N
    # ---- a frame on the wall: put( r, h, d ) = r to the right, h up, d out
    def at(s, a, S, y, skip=0, w=0, h=0):  # w, h: how wide and high it will be: it lies over the wall's own unevenness there
        a = math.radians(a); g = s.hit(a, S, y, skip)
        if g is None or abs(g[1][1]) > .75: s.miss += 1; return None
        p, n = g; n = np.array([n[0], 0, n[2]]); n /= np.linalg.norm(n); t = np.array([n[2], 0, -n[0]]); up = np.array([0, 1., 0])
        if s.face and n @ np.array([math.sin(a), 0, math.cos(a)]) < s.face: return None
        if w:
            e = 0
            for x, k in ((-.5, 0), (.5, 0), (0, .45), (0, -.45), (-.25, 0), (.25, 0)):
                q = s.hit(a, S + x * w, y + k * h, skip)
                if q and q[1] @ n > .9 and 0 < (v := (q[0] - p) @ n) < .45: e = max(e, v)
            p = p + n * e
        return (lambda r, h, d=0: p + t * r + up * h + n * d), n, t
    def flatpoly(s, F, pts, d, col, kind='plaster'):
        put, n, _ = F; s.det.poly([put(x, h, d) for x, h in pts], n, col, kind)
    def outline(s, w, h, top, n=5):  # from the sill's middle; top: flat, round, point, seg
        P = [(-w / 2, 0), (w / 2, 0)]
        if top == 'flat': return P + [(w / 2, h), (-w / 2, h)]
        if top == 'round':
            r = w / 2; return P + [(r * math.cos(math.pi * i / (2 * n)), h - r + r * math.sin(math.pi * i / (2 * n))) for i in range(2 * n + 1)]
        if top == 'seg':
            f = w * .16; R = (w * w / 4 + f * f) / (2 * f); b = math.asin(w / 2 / R); return P + [(R * math.sin(b - 2 * b * i / n), h - R + R * math.cos(b - 2 * b * i / n)) for i in range(n + 1)]
        L = []; rise = min(w * .95, h * .6)
        for i in range(n + 1): v = i / n * math.pi / 2.6; L.append((w / 2 * (1 - (1 - math.cos(v)) / (1 - math.cos(math.pi / 2.6))), h - rise + rise * math.sin(v) / math.sin(math.pi / 2.6)))
        return P + L + [(-x, y) for x, y in L[-2::-1]]
    def win(s, a, S, y, w, h, top='flat', frame=0xe8e4da, glass=0x28323a, bars=(1, 2), sur=0, surw=.18, bar=0xe6e2d8, kind='glass', skip=0, sill=0, d=0):
        for x in (S if hasattr(S, '__iter__') else [S]):
            F = s.at(a, x, y + h * .5, skip, w, h)
            if not F: continue
            put, n, t = F; G = ((lambda r, k, e=0, put=put: put(r, k - h * .5, e + d)), n, t)
            if sur: s.flatpoly(G, [(X * (w + 2 * surw) / w, Y * (h + 2 * surw) / h - surw) for X, Y in s.outline(w, h, top)], .05, sur)
            s.flatpoly(G, s.outline(w, h, top), .09, frame)
            f = min(.09, w * .1); k = (w - 2 * f) / w; O = s.outline(w, h, top); s.flatpoly(G, [(X * k, f + Y * (h - 2 * f) / h) for X, Y in O], .12, glass, kind)
            nx, ny = bars; b = .035 if w < 2.2 else .05
            hh = h if top == 'flat' else h * .93 if top != 'point' else h * .8
            for i in range(1, nx): X = -w / 2 + w * i / nx; q = hh if abs(X) < w * .3 else hh * .84; s.flatpoly(G, [(X - b, f), (X + b, f), (X + b, q - f), (X - b, q - f)], .14, bar)
            for i in range(1, ny): Y = (h if top == 'flat' else h * .8) * i / ny; s.flatpoly(G, [(-w / 2 + f, Y - b), (w / 2 - f, Y - b), (w / 2 - f, Y + b), (-w / 2 + f, Y + b)], .14, bar)
            if sill: s.box(G, 0, -.12, w + .3, .12, .18, sill)
    def hole(s, a, S, y, w, h, top='round', col=0x2b2926, sur=0, surw=.2, skip=0, d=0):  # an opening one looks into: dark, darker up under the arch
        for x in (S if hasattr(S, '__iter__') else [S]):
            F = s.at(a, x, y + h * .5, skip, w, h)
            if not F: continue
            put, n, t = F; G = ((lambda r, k, e=0, put=put: put(r, k - h * .5, e + d)), n, t); O = s.outline(w, h, top)
            if sur: s.flatpoly(G, [(X * (w + 2 * surw) / w, Y * (h + surw) / h) for X, Y in O], .05, sur)
            s.flatpoly(G, O, .09, col, 'flat')
    def panel(s, a, S, y, w, h, col, kind='plaster', top='flat', d=.05, skip=0):
        for x in (S if hasattr(S, '__iter__') else [S]):
            F = s.at(a, x, y + h * .5, skip, w, h)
            if F: put = F[0]; s.flatpoly((lambda r, k, e=0, put=put: put(r, k - h * .5, e), *F[1:]), s.outline(w, h, top), d, col, kind)
    def box(s, F, r, h, w, H, D, col, kind='plaster', o=None):  # stands out of the wall by D: middle r, foot h
        put, n, t = F; o = o or s.det; a, b = r - w / 2, r + w / 2; up = np.array([0, 1., 0])
        o.poly([put(a, h, D), put(b, h, D), put(b, h + H, D), put(a, h + H, D)], n, col, kind)
        o.poly([put(b, h, D), put(b, h, 0), put(b, h + H, 0), put(b, h + H, D)], t, col, kind); o.poly([put(a, h, 0), put(a, h, D), put(a, h + H, D), put(a, h + H, 0)], -t, col, kind)
        o.poly([put(a, h + H, D), put(b, h + H, D), put(b, h + H, 0), put(a, h + H, 0)], up, col, kind); o.poly([put(a, h, 0), put(b, h, 0), put(b, h, D), put(a, h, D)], -up, col, kind)
    def pil(s, a, S, y, w, h, D, col, kind='plaster', cap=0, capc=None, skip=0):  # pilasters
        for x in (S if hasattr(S, '__iter__') else [S]):
            F = s.at(a, x, y + h * .5, skip)
            if not F: continue
            put = F[0]; G = (lambda r, k, e=0, put=put: put(r, k - h * .5, e), *F[1:]); s.box(G, 0, 0, w, h, D, col, kind)
            if cap: s.box(G, 0, h - cap, w * 1.35, cap, D * 1.5, capc or col); s.box(G, 0, 0, w * 1.25, cap * .8, D * 1.4, capc or col)
    def col(s, a, S, y, r, h, col, out=.6, skip=0, n=10):  # round columns in front of a wall
        for x in (S if hasattr(S, '__iter__') else [S]):
            F = s.at(a, x, y + h * .5, skip)
            if not F: continue
            put, nn, t = F; c = put(0, -h * .5, out); s.turn(c, [(r, 0), (r * .88, h)], n, col); G = (lambda R, k, e=0, put=put: put(R, k - h * .5, e), nn, t); s.box(G, 0, h - .35, r * 2.7, .35, out + r * 1.3, col); s.box(G, 0, 0, r * 2.7, .3, out + r * 1.3, col)
    def turn(s, c, P, n, col, kind='plaster', o=None, turn=0):  # round or many-sided body round c from ( radius, height ) pairs
        o = o or s.det; c = np.array(c, float)
        for k in range(len(P) - 1):
            (r0, h0), (r1, h1) = P[k], P[k + 1]
            for i in range(n):
                A, B = turn + 2 * math.pi * i / n, turn + 2 * math.pi * (i + 1) / n; p = lambda r, h, q: c + [math.sin(q) * r, h, math.cos(q) * r]
                Q4 = [p(r0, h0, A), p(r0, h0, B), p(r1, h1, B), p(r1, h1, A)]; m = (A + B) / 2; sl = r0 - r1; N = np.array([math.sin(m) * (h1 - h0), sl, math.cos(m) * (h1 - h0)]); L = np.linalg.norm(N)
                if L < 1e-9: continue
                N /= L; kk = col[k] if isinstance(col, (list, tuple)) else col; kd = kind[k] if isinstance(kind, (list, tuple)) else kind
                if r1 < .01: o.tri(Q4[0], Q4[1], Q4[2], N, kk, kd)
                elif r0 < .01: o.tri(Q4[0], Q4[2], Q4[3], N, kk, kd)
                else: o.poly(Q4, N, kk, kd)
    def band(s, a, s0, s1, y, h, D, col, kind='plaster', step=1.0, skip=0):  # a moulding along what is seen between s0 and s1: follows corners and curves
        A = math.radians(a); k = max(1, round((s1 - s0) / step)); pr = None; run = None
        def flush(run):
            if not run: return
            F, r0, r1 = run; s.box(F, (r0 + r1) / 2, -h / 2, r1 - r0, h, D, col, kind)
        for i in range(k):
            S = s0 + (s1 - s0) * (i + .5) / k; F = s.at(a, S, y + h * .5, skip)
            if not F: flush(run); run = None; continue
            c = max(.25, abs(F[1] @ np.array([math.sin(A), 0, math.cos(A)]))); w = (s1 - s0) / k / c / 2 + .01
            if run and run[0][1] @ F[1] > .9995:
                off = F[0](0, 0) - run[0][0](0, 0); r = off @ run[0][2]
                if abs(off @ run[0][1]) < .06: run = (run[0], run[1], r + w); continue
            flush(run); run = (F, -w, w)
        flush(run)
    def cren(s, a, s0, s1, y, w, gap, h, D, col, kind='stone', skip=0):  # merlons on top of a wall
        S = s0 + w / 2
        while S < s1:
            F = s.at(a, S, y - .4, skip)
            if F: s.box((lambda r, k, e=0, put=F[0]: put(r, k + .4, e - D), *F[1:]), 0, 0, w, h, D, col, kind)
            S += w + gap
    def text(s, a, S, y, h, txt, col, d=.12, skip=0, bold=True):  # a name in plain letters, S its middle, y its foot
        from matplotlib.textpath import TextPath
        from matplotlib.font_manager import FontProperties
        import shapely
        tp = TextPath((0, 0), txt, size=h * 1.37, prop=FontProperties(family='DejaVu Sans', weight='bold' if bold else 'normal')); U = None
        for q in tp.to_polygons(closed_only=True):
            if len(q) > 3: g = Polygon(q).buffer(0).simplify(h * .02); U = g if U is None else U.symmetric_difference(g)
        x0, _, x1, _ = U.bounds; F = s.at(a, S, y + h / 2, skip, x1 - x0, h)
        if not F: return
        put, n, t = F
        for t3 in shapely.constrained_delaunay_triangles(U).geoms:
            c = list(t3.exterior.coords)[:3]; s.det.tri(*[put(p[0] - (x0 + x1) / 2, p[1] - h / 2, d) for p in c], n, col, 'flat')
    # ---- free pieces
    def flag(s, x, z, top, w, code='ee', t=0, off=.06):  # the cloth moves, so it is not baked: src/flags.js flies it from the pole drawn here (top: its upper edge, w along the fly, t high)
        s.flags.append(dict(x=round(float(x), 2), z=round(float(z), 2), top=round(float(top), 2), w=w, code=code, off=off, **({'t': t} if t else {})))
    def prism(s, P, y0, y1, col, kind='plaster', top=None, o=None):
        o = o or s.body; pl = Polygon(P); P = list(pl.exterior.coords)[:-1]; ccw = pl.exterior.is_ccw
        for i in range(len(P)):
            p, q = P[i], P[(i + 1) % len(P)]; n = np.array([q[1] - p[1], 0, p[0] - q[0]], float) * (1 if ccw else -1); n /= np.linalg.norm(n) or 1
            o.poly([np.array([p[0], y0, p[1]]), np.array([q[0], y0, q[1]]), np.array([q[0], y1, q[1]]), np.array([p[0], y1, p[1]])], n, col, kind)
        import shapely
        for t in shapely.constrained_delaunay_triangles(pl).geoms: c = list(t.exterior.coords)[:3]; o.tri(*[np.array([p[0], y1, p[1]]) for p in c], np.array([0, 1., 0]), top[0] if top else col, top[1] if top else 'flat')
    def wall(s, a, b, th, outline, holes=(), col=0xb9b1a2, kind='stone', y0=0):  # a wall from a to b (its outer face, seen with b to the right), an outline in ( along, height ), openings cut through it
        import shapely
        a, b = np.array([a[0], 0, a[1]], float), np.array([b[0], 0, b[1]], float); t = (b - a) / np.linalg.norm(b - a); n = np.array([-t[2], 0, t[0]]); pl = Polygon(outline)
        for h in holes: pl = pl.difference(Polygon(h))
        pt = lambda p, d: a + t * p[0] + np.array([0, y0 + p[1], 0]) - n * d
        for g in (pl.geoms if pl.geom_type == 'MultiPolygon' else [pl]):
            for q in shapely.constrained_delaunay_triangles(g).geoms: c = list(q.exterior.coords)[:3]; s.body.tri(*[pt(p, 0) for p in c], n, col, kind); s.body.tri(*[pt(p, th) for p in c], -n, col, kind)
            for r in [g.exterior, *g.interiors]:
                c = list(r.coords)[:-1]; ccw = shapely.LinearRing(c).is_ccw; o = 1 if (r is g.exterior) == ccw else -1
                for i in range(len(c)):
                    p, q = c[i], c[(i + 1) % len(c)]; e = np.array([q[1] - p[1], p[0] - q[0]], float) * o; e /= np.linalg.norm(e) or 1; s.body.poly([pt(p, 0), pt(q, 0), pt(q, th), pt(p, th)], t * e[0] + np.array([0, e[1], 0]), col, kind)
    def arch(s, x, y, w, h, top='point'): return [(x + a, y + b) for a, b in s.outline(w, h, top)]
    def bar(s, a, b, w, col, kind='flat', o=None):
        a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [1, 0, 0] if abs(d[1]) > .9 else [0, 1, 0]); u /= np.linalg.norm(u); v = np.cross(d, u); w /= 2
        for n, m in ((u, v), (v, -u), (-u, -v), (-v, u)): (o or s.det).poly([a + (n - m) * w, a + (n + m) * w, b + (n + m) * w, b + (n - m) * w], n, col, kind)
    # ---- out
    def save(s):
        x0, z0, x1, z1 = s.P.bounds; cx, cz = round((x0 + x1) / 2), round((z0 + z1) / 2); H = []; B = b''; r = 0
        for o in (s.body, s.det):
            V = {}; I = []
            for t, n, k in zip(o.T, o.N, o.K):
                n8 = tuple(int(round(v * 127)) for v in n)
                for p in t:
                    q = (int(round((p[0] - cx) * 100)), int(round(p[1] * 100)), int(round((p[2] - cz) * 100)), 0) + n8 + (0,) + k; r = max(r, math.hypot(q[0], q[2]) / 100); I.append(V.setdefault(q, len(V)))
            A = np.array(list(V), int).reshape(-1, 12); assert not len(A) or abs(A[:, :3]).max() < 32767
            B += A[:, :4].astype('<i2').tobytes() + A[:, 4:8].astype('i1').tobytes() + A[:, 8:].astype('u1').tobytes() + np.array(I, '<u4' if len(A) > 65535 else '<u2').tobytes(); B += b'\0' * (-len(B) % 4); H += [len(A), len(I)]
        B = struct.pack('<6I', 0x314b4d4c, *H, 0) + B; os.makedirs(ROOT + 'public/landmarks', exist_ok=True); open(ROOT + f'public/landmarks/{s.id}.bin', 'wb').write(B)
        print(f'{s.id}: body {H[1] // 3} tris, details {H[3] // 3}, {len(B) // 1024} KB, missed {s.miss}', flush=True)
        d = dict(id=s.id, x=cx, z=cz, r=round(r + 1), v=hashlib.sha1(B).hexdigest()[:8], cut=[] if s.nocut else convex(s.P.buffer(.15, join_style=2)) + [c for q in s.extra for c in convex(q)])
        if s.foot: d['foot'] = s.foot
        if s.flags: d['flags'] = s.flags
        if s.floor: d['floor'] = s.floor
        if s.named: d['named'] = 1
        if s.whole: d['whole'] = 1
        if s.spin: d['spin'] = s.spin  # a sign that turns: its outline, drawn by src/landmarks.js
        return d
if __name__ == '__main__':
    import specs
    F = ROOT + 'src/landmarks-data.json'; D = {d['id']: d for d in (json.load(open(F)) if os.path.exists(F) else [])}
    for k, f in specs.ALL.items():
        if len(sys.argv) > 1 and k not in sys.argv[1:]: continue
        D[k] = f().save()
    json.dump([D[k] for k in specs.ALL if k in D], open(F, 'w'), separators=(',', ':'))
