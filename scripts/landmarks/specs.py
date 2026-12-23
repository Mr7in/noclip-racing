import os
# The landmarks: outline (OSM, scripts/landmarks/outlines.json), skin (what each measured surface is made of), details read off the elevation sheets.
from build import *
O = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/outlines.json'))
def area(*ids, grow=.6, minus=()):
    P = unary_union([Polygon(O[i]) for i in ids]).buffer(grow, join_style=2)
    for m in minus: P = P.difference(Polygon(O[m]) if isinstance(m, str) else Polygon(m))
    P = P.simplify(.25); return P
rng = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]
lum = lambda k: k[0] * .3 + k[1] * .6 + k[2] * .1
STONE, WHITE, TILE, COPPER, DARK = 0xb9b1a2, 0xeae6dc, 0xb0623c, 0x5f8f82, 0x3a4240

def raekoda():
    B = 0xc3beb3
    def skin(m, n, k, t):
        if t[:, 1].max() > 52.75 or n[1] > .25 and m[1] < 27: return None
        if n[1] > .25: return 0xa65f3f, 'tiles'
        if m[1] > 40: return 0xd9d4c8, 'plaster'
        return B, 'stone'
    L = LM('raekoda', area('raekoda', grow=1.0), skin, foot=30, photo=True); f = 162
    c = (308.95, -25.95, 0); L.turn((c[0], 0, c[1]), [(2.35, 52.6), (2.35, 55), (1.7, 56.4), (1.7, 62), (1.42, 63.4), (1.4, 63.6), (.85, 65.2), (.85, 70), (0, 71.7)], 8, 0x4c4c42, 'metal', o=L.body, turn=.05); [L.turn((c[0], 0, c[1]), [(r + .2, y), (r + .2, y + .3)], 8, 0x3d3d35, 'metal', turn=.05) for r, y in ((2.35, 54.8), (1.7, 58.2), (1.7, 61.8), (.85, 66.6), (.85, 69.8))]
    for x in (-285.3, -281.9, -278, -274.4, -270.8, -267, -263.2, -259.9): L.hole(f, x, 13.9, 2.5, 5.2, 'point', sur=0xd2ccbf, surw=.22)
    L.hole(f, -253.6, 13.9, 1.9, 5.4, 'point', sur=0xd2ccbf); L.win(f, -256.7, 15, .9, 2.6, 'point', bars=(1, 1), sur=0xd2ccbf)
    big = dict(bars=(2, 4), sur=0xd6d0c4, surw=.2, bar=0x6d675c, frame=0x5d574e)
    L.win(f, [-284.6, -281.4], 21.2, .75, 2.2, **big); L.win(f, -276.3, 21.3, .6, 2, **big); L.win(f, [-273.8, -266.9, -264.8, -261.6, -259.5, -256.2], 21.1, 1.15, 3, **big); L.win(f, -271.2, 21.3, .8, 2, **big)
    L.band(f, -288.6, -251.3, 28.1, .22, .16, 0xcfc9bc, 'stone')
    # the clock over the square and the dragon-head spouts
    F = L.at(f, -271, 27); L.turn(F[0](0, -.0, .12), [(0, 0)], 3, 0) if 0 else None
    P = [(.75 * math.sin(i / 16 * 2 * math.pi), .75 * math.cos(i / 16 * 2 * math.pi)) for i in range(16, 0, -1)]
    L.flatpoly(F, [(x * 1.2, y * 1.2) for x, y in P], .1, 0x3c5a56); L.flatpoly(F, P, .14, 0xe8e2cf); L.flatpoly(F, [(-.04, -.1), (.04, -.1), (.03, .6), (-.03, .6)], .17, 0x22252a); L.flatpoly(F, [(-.1, -.04), (.42, .1), (.42, .16), (-.1, .04)], .17, 0x22252a)
    for x in (-277.9, -263.7): F = L.at(f, x, 28.6); L.bar(F[0](0, .3, 0), F[0](0, .55, 1.5), .2, 0x47685d); L.bar(F[0](0, .55, 1.4), F[0](0, .9, 1.75), .28, 0x47685d)
    # west gable, east end, the back
    L.win(252, [-124, -118], 20.8, .8, 3, **big); L.win(252, -120, 29.3, 1.1, 1.7, 'round', bars=(2, 2), sur=0xd6d0c4); L.hole(252, -120.3, 35.8, .4, .8); L.hole(252, -127.5 + 2.6, 13.9, 1.3, 2.2, 'flat', col=0x5b4a36)
    L.hole(72, 125.6, 14.3, 2, 4.6, 'point', sur=0xd2ccbf)
    L.win(342, [255.3, 260.6, 266, 272.6, 275.3], 23.9, .75, 2.1, **big)
    # the tower: eight sides, bell openings, the arcade under the battlements
    for a in range(0, 360, 45):
        c = (309.0, -26.0); q = math.radians(a + 27 - 5); S = c[0] * math.cos(q) - c[1] * math.sin(q)
        L.hole(a + 22, S, 47, .62, 2, 'round', skip=0); L.hole(a + 22, S, 51.2, .5, .9, 'flat')
    # the weather vane, Vana Toomas
    L.turn((309, 71.4, -26), [(.07, 0), (.05, 3.2)], 5, 0x3a3a34, 'flat'); L.turn((309, 72.2, -26), [(0, -.3), (.3, 0), (0, .3)], 8, 0xd8a93a, 'flat'); L.prism([(308.7, -26.05), (309.35, -26.05), (309.35, -25.95), (308.7, -25.95)], 74.4, 75.9, 0xc9992f, 'flat', o=L.det); L.bar((309.3, 75, -26), (310.4, 75.3, -26), .1, 0xd8a93a)
    return L

GREY = 0x6e6c74
def oleviste():
    W = 0xe9e2d2
    def skin(m, n, k, t):
        tower = m[0] < 416 and -525 < m[2] < -507.5
        if tower and m[1] > 72.9: return (0x5f9a8b if n[1] < .9 else 0x4d7f73), 'metal'
        if n[1] > .25: return GREY, 'metal'
        if m[1] > 48 and not tower and n[1] > -.2 and abs(n[1]) < .2 and m[0] > 441 and m[1] > 55: return 0x5b8479, 'metal'
        return (0xece7db if tower else W), 'plaster'
    L = LM('oleviste', area('oleviste'), skin, foot=40, split=(72.9,))
    g = dict(top='point', bars=(3, 5), sur=0xc9bfae, surw=.22, bar=0x8a8478, frame=0x7c766a, glass=0x2a3036)
    for x, z in ((402.4, -510), (413.9, -510), (402.4, -522.2), (413.9, -522.2)): L.turn((x, 0, z), [(.95, 73), (.95, 75), (.7, 75.4), (0, 83.2)], 8, 0x5f9a8b, 'metal', o=L.body)
    L.turn((443.2, 0, -516), [(1.05, 50), (1.05, 58.6), (1.25, 58.8), (.9, 60), (0, 65.2)], 8, [0xe9e2d2, 0xe9e2d2, 0x5b8479, 0x5b8479], ['plaster', 'plaster', 'metal', 'metal'], o=L.body); L.turn((444, 0, -495.8), [(1.5, 38), (1.5, 48.6), (1.7, 48.9), (1.1, 51), (0, 57)], 8, [0xe9e2d2, 0xe9e2d2, 0x7c6a58, 0x7c6a58], ['plaster', 'plaster', 'metal', 'metal'], o=L.body); L.ray()
    # tower: S 179: top labels -410..-400; each side five blind arches, three open; two small windows; the great west window
    for a, c in ((179, -400.3), (359, 399.4), (269, -522.7), (89, 522.3)):
        for i in (-2, -1, 0, 1, 2): L.panel(a, c + i * 2.72, 60.6, 1.85, 5.9, 0xd8d0c0, top='round', d=.04)
        for i in (-1, 0, 1): L.hole(a, c + i * 2.72, 61, 1.5, 5.1, 'round')
        L.panel(a, [c - 4, c + 4], 66.9, 2.4, .5, 0x9fb0b0)
        L.band(a, c - 7.6, c + 7.6, 72.5, .5, .3, 0xd9d2c4, step=2)
        L.hole(a, [c - 2.2, c + 2.2], 69.7, .5, 1.1, 'round')
        L.win(a, [c - 2.3, c + 2.3], 50.1, 1, 2.4, 'round', bars=(1, 1), sur=0xd5ccbb)
    L.win(269, -522.8, 26, 3, 19, 'point', bars=(4, 12), sur=0xcfc6b6, surw=.35, bar=0x8a8478, frame=0x7c766a); L.hole(269, -522.8, 15.4, 3, 7.6, 'point', col=0x4a3828, sur=0xcfc6b6, surw=.5)
    L.win(269, [-534.2, -511.3, -501.6], 20.8, 1.7, 7.2, **g)
    # nave: clerestory and aisles, the choir
    L.win(179, [-432.2, -424.8, -417.6, -410.6], 41.2, 1.6, 3.6, **g); L.win(359, [409.4, 416.6, 423.6, 431], 41.2, 1.6, 3.6, **g)
    L.win(179, [-432.6, -425, -417.8, -410.2, -402.6], 21.2, 1.75, 7.6, **g); L.win(179, [-440.2, -444.6], 25.6, 1.6, 3.6, **g); L.win(179, -453.6, 21.6, 1.6, 7.6, **g)
    L.win(359, [401, 409, 416, 423.6, 431], 21.2, 1.75, 7.6, **g); L.win(359, [437.6, 443, 451.4], 21.4, 1.7, 7.4, **g); L.win(359, 457.4, 21.4, 1.5, 7.4, **g); L.win(359, 416, 32, .8, 2.6, **{**g, 'bars': (1, 1)})
    L.win(89, [500.8, 504.8, 513.4, 520.2, 526.2, 531.8], 21.4, 1.5, 7.6, **g)
    L.pil(179, [-436.2, -428.8, -421.4, -414, -406.4, -399.4], 15.2, .9, 11.5, .75, 0xd9d0bf); L.pil(359, [405, 412.4, 427.4, 434.6], 15.2, .9, 11.5, .75, 0xd9d0bf); L.pil(89, [510, 517, 523.6, 529.3], 15.4, .8, 11.5, .7, 0xd9d0bf)
    L.turn((408.1, 135.6, -515.8), [(.06, 0), (.04, 3.6)], 5, 0x6d5a2a, 'flat'); L.turn((408.1, 136.4, -515.8), [(0, -.35), (.35, 0), (0, .35)], 8, 0xd8a93a, 'flat'); L.bar((407.4, 138.4, -515.8), (408.8, 138.4, -515.8), .1, 0xd8a93a)
    return L

def niguliste():
    def skin(m, n, k, t):
        tower = m[0] < 135 and 80 < m[2] < 101.5
        if tower and m[1] > 75.2: return (0x4c5e57 if n[1] < .8 else 0x5c7168), 'metal'
        red = not (m[2] < 80.5 and m[0] < 158 or m[0] < 142 and m[2] < 84)
        if n[1] > .2: return (0xb46a45, 'tiles') if red and m[1] > 30 else (0x4a5a55, 'metal')
        if tower: return 0xe6e3da, 'plaster'
        if m[1] > 41: return 0xddd8ca, 'plaster'
        return (0xd8d3c4, 'plaster') if m[0] < 137 and m[2] > 98 else (0xc3bcaa, 'stone')
    L = LM('niguliste', area('niguliste'), skin, foot=40, split=(75.2,)); wh = 0xf3f0e8
    g = dict(top='point', bars=(3, 4), sur=0xd3ccbc, surw=.2, bar=0x8d8678, frame=0x6d675b, glass=0x2a3036)
    for a, c in ((173, -136.8), (263, 75.8), (353, 135.4), (83, -75.5)):
        for i in (-1, 0, 1):
            L.panel(a, c + i * 3.2, 66.6, 2.5, 7.6, 0xd2cec4, top='round'); L.hole(a, c + i * 3.2, 68.4, 1.6, 4.4, 'round')
            L.panel(a, c + i * 3.2, 55.6, 2.6, 8, 0xd6d2c8, top='round')
        L.hole(a, c, 56.8, 1.5, 4.6, 'round', d=.06); L.band(a, c - 7.6, c + 7.6, 65.9, .3, .18, wh, step=3); L.band(a, c - 7.8, c + 7.8, 75, .7, .4, 0xd9d5ca, step=3); L.band(a, c - 4.6, c + 4.6, 55.2, .25, .16, wh, step=3)
        for h, w in ((89.4, 1.7), (99.6, 1.2)): L.hole(a, c, h, w, 3.4 if h < 95 else 2.6, 'round', col=0xc9b489)
    L.win(263, 75.8, 30, 2.6, 7, **g); L.win(263, 75.6, 40.2, 1.7, 4, 'round', bars=(2, 2), sur=0xd3ccbc); L.win(263, [87.4, 95], 24.8, 1.8, 9.4, **g)
    # south: the porch gable, St Anthony's chapel, the aisle and clerestory
    L.panel(353, [136, 138.8, 141.6], 35.4, 1.5, 8, 0xcac3b2, top='point'); L.panel(353, 138.8, 35.4, 1.6, 11, 0xcac3b2, top='point', d=.06)
    L.win(353, 136.4, 30, 1.9, 4, **g); L.win(353, 142, 27.6, 1.9, 7, **g); L.hole(353, 136.4, 23, 3, 5.4, 'point', col=0x4a3828, sur=0xd3ccbc, surw=.4)
    L.win(353, [148.4, 155.4, 162.8, 170.8, 180, 187.8, 193.6], 26.8, 1.8, 7.2, **g); L.win(353, [147, 155.4, 163, 170.4, 178], 41.2, 1.2, 2.4, 'round', bars=(2, 2), sur=0xd3ccbc, bar=0x8d8678, frame=0x6d675b)
    L.pil(353, [151.8, 159, 166.8, 175.4, 184, 191], 22.4, .9, 11, .7, 0xb7b09f, 'stone')
    L.win(173, [-148, -155, -163.2, -170.8, -178.2], 41.2, 1.2, 2.4, 'round', bars=(2, 2), sur=0xd3ccbc, bar=0x8d8678, frame=0x6d675b); L.win(173, [-187, -193], 27, 1.8, 7, **g)
    L.win(83, [-94.8, -86.5, -81.4, -74.4, -67.8, -62.5], 26.8, 1.8, 7, **g)
    L.panel(173, -139.4, 24, 8, 6.2, 0xe4d9a2); L.hole(173, -140, 24, 1.4, 4, 'round', col=0x6a5a3a, sur=0xf1ece0, skip=0); L.win(173, [-142.6, -137.6], 25, .9, 3, 'round', sur=0xf1ece0)
    L.turn((125.6, 0, 91.3), [(1.9, 106), (1.35, 108.4), (.7, 114.5), (0, 122)], 8, 0x4c5e57, 'metal', o=L.body)
    L.turn((125.6, 121.6, 91.3), [(.06, 0), (.04, 3)], 5, 0x6d5a2a, 'flat'); L.turn((125.6, 122.4, 91.3), [(0, -.3), (.3, 0), (0, .3)], 8, 0xd8a93a, 'flat')
    return L

def toompea():
    PK, OR = 0xe6cfc4, 0xb56a41
    H = Polygon(O['hermann']).buffer(1)
    def skin(m, n, k, t):
        r = H.contains(Point(m[0], m[2]))
        warm = not (n[1] > .985 or m[2] < 58 and m[0] > -150 or m[0] > -141 and m[2] < 89 or m[0] < -136 and m[2] > 153 and n[2] < 0 or -137 < m[0] < -122 and 135 < m[2] < 156)
        if n[1] > .25: return (0xb8b0a0, 'stone') if r or m[2] < 51 and m[0] > -128 or m[2] < 52 and m[0] < -180 else (OR, 'tiles') if warm else (0x6f777a, 'metal')
        if r or m[0] < -178 or m[2] < 57: return 0xb5ad9c, 'stone'
        if m[1] < 45 and m[0] > -112 and m[2] < 74: return 0xe3c64a, 'plaster'
        if 58 < m[2] < 72 and m[0] > -112: return 0xe0c33f, 'plaster'
        if m[0] > -170 and m[2] > 84: return PK, 'plaster'
        return 0xd8d3c6, 'plaster'
    L = LM('toompea', area('toompea', 'hermann'), skin, foot=52); wh = 0xf4f1ea
    w = dict(bars=(2, 3), sur=wh, surw=.2, bar=0xf0ede4, frame=0xe9e5da, glass=0x3a464e)
    # the governor's palace, east front (Lossi plats): three storeys, risalits at both ends, the porch with its balcony and pediment
    f = 97; xs = [-152.6, -148.4, -144, -139.4, -134.6, -129.8, -124.9, -103.6, -98.8, -94, -88.4, -83.9, -79.4]
    L.win(f, xs, 54.6, 1.35, 2.2, **w); L.win(f, xs, 49.8, 1.35, 2.7, **w); L.win(f, xs, 45, 1.35, 2.2, **w)
    L.win(f, [-120.6, -115.7, -111.8, -107.2], 54.8, 1.2, 1.9, **w); L.win(f, [-120, -107.8], 49.6, 1.5, 3.4, 'round', **w); L.win(f, [-115.6, -112], 49.6, 1.7, 4, 'round', **w)
    L.hole(f, -113.8, 42.4, 3.8, 5, 'round', col=0x33302c, sur=wh, surw=.4); L.hole(f, [-119.8, -107.8], 43, 1.9, 3.8, 'round', col=0x33302c, sur=wh, surw=.3)
    L.pil(f, [-122.6, -117.4, -110.2, -105.2], 48.4, .7, 9, .25, wh, cap=.45); L.pil(f, [-155, -146.2, -141.7, -90.9, -86.2, -77], 44.4, .6, 13, .16, wh, cap=.4)
    L.band(f, -155.8, -76.2, 48.2, .35, .2, wh, step=2); L.band(f, -155.8, -76.2, 57.6, .6, .45, wh, step=2)
    # south front with its garden
    f = 7; xs = [181.6, 187, 191.2, 195.8, 201.4, 205.6, 210, 216, 220.8, 224.8, 229, 233.2]; xs = [-187.1 + 0 for _ in ()] or xs
    S0 = [185.2 - 0]  # (s on the sheet runs -210 .. -130: the labels lost their minus)
    q = [-187.2, -182.2, -177.8, -173.4, -167.2, -162.8, -158.4, -152.6, -148, -143.6, -138.6, -136]
    L.win(f, [-187.4, -182.4, -177.9, -173.4, -167, -162.6, -158.3, -152.6, -148, -143.4, -138.4, -135.6], 54.8, 1.3, 2.2, **w); L.win(f, [-187.4, -182.4, -177.9, -173.4, -167, -162.6, -158.3, -152.6, -148, -143.4, -138.4, -135.6], 50.2, 1.3, 2.6, **w)
    L.win(f, [-187.4, -182.4, -177.9, -173.4, -167, -162.6, -158.3, -152.6, -148, -143.4, -138.4, -135.6], 45.8, 1.3, 2.1, **w)
    L.band(f, -189.5, -133, 57.8, .5, .4, wh, step=2); L.band(f, -189.5, -133, 49.2, .3, .18, wh, step=2)
    # the west wall over the park: castle windows
    c = dict(bars=(2, 3), sur=0xcfc8b8, surw=.2, bar=0xd8d2c4, frame=0xcac3b4, glass=0x262b30)
    L.win(277, [59.6, 63, 67.4, 71.4, 82.6, 87.4, 91], 49.2, 1.2, 2, **c); L.win(277, [59.6, 67.4, 76.6, 82.6, 87.4], 45.4, 1.1, 1.8, **c); L.win(277, [68, 76.6, 82.6, 87.4, 91], 54, 1, 1.8, **c)
    L.win(277, 90.8, 50.8, 1.9, 5, **c); L.win(277, 90.8, 46.6, 2, 3.2, **c); L.win(277, 107.6, 49.2, 2.2, 5.4, **c); L.win(277, [117.6, 123.6], 49.4, 2.4, 5.2, **c); L.win(277, 123.4, 44.6, 1.6, 2.6, **c); L.hole(277, 131.8, 47.4, 1.6, 3.6, 'round'); L.hole(277, 47.6, 43.8, 1.6, 2.6, 'round')
    # north side
    L.win(187, [146.8 * -1, -152, -156], 51, 1.2, 2, **c) if 0 else None
    # Pikk Hermann: the corbelled gallery, loops, the flag
    hx, hz = np.array(Polygon(O['hermann']).centroid.coords[0]); top = 83.2
    for a in range(0, 360, 12):
        A = math.radians(a); S = hx * math.cos(A) - hz * math.sin(A); F = L.at(a, S, 78.4)
        if F: L.box(F, 0, -.1, .42, 1.1, .3, 0xa39b8a, 'stone'); L.box(F, 0, 1, 1.16, .35, .34, 0xb5ad9c, 'stone')
    for a in range(6, 360, 30):
        A = math.radians(a); S = hx * math.cos(A) - hz * math.sin(A); L.hole(a, S, 80.6, .6, 1.3, 'flat')
    for a in range(20, 360, 60):
        A = math.radians(a); S = hx * math.cos(A) - hz * math.sin(A); L.hole(a, S, 74, .5, 1.5, 'flat'); L.hole(a, S, 62, .4, 1.4, 'flat')
    L.turn((hx, top - 1.5, hz), [(.16, 0), (.09, 13)], 8, 0xe9e9e6, 'flat')
    for i, c3 in enumerate((0x2f7fd0, 0x16181b, 0xf4f4f2)):  # sinimustvalge
        y = top + 11.2 - i * 1.0; P = [np.array([hx + r * .95, y + d, hz + .35 * math.sin(r * 1.1) - r * .3]) for r, d in ((0, 0), (1.7, 0), (3.4, 0), (5, 0))]
        for u, v in zip(P, P[1:]): L.det.poly([u - [0, 1.0, 0], v - [0, 1.0, 0], v, u], np.array([.3, 0, .95]), c3, 'flat')
    return L

def margareeta():
    def skin(m, n, k, t):
        d = math.hypot(m[0] - 526.6, m[2] + 652.4)
        if n[1] > .25: return (0xb96d49, 'tiles') if n[1] < .96 and (d > 9.8 or m[1] < 28) else (0xb9bab4, 'concrete')
        if m[1] > 28.4 and d < 9: return 0x6f8794, 'glass'
        return 0xc6bfae, 'stone'
    L = LM('margareeta', unary_union([area('margareeta', grow=.7), area('gatetower', grow=.7), Polygon([(506, -652), (516, -652), (516, -646), (506, -646)])]), skin, photo=True); c = (526.6, -652.4)
    def P(a): A = math.radians(a); return c[0] * math.cos(A) - c[1] * math.sin(A)
    for a in range(75, 285, 22):
        L.win(a, P(a), 24.8, 1.1, .8, 'seg', bars=(2, 1), sur=0xd8d1c0, bar=0x4c4438, frame=0x4c4438)
    for a in range(64, 300, 27):
        L.win(a, P(a), 20.8, 1.1, .8, 'seg', bars=(2, 1), sur=0xd8d1c0, bar=0x4c4438, frame=0x4c4438)
    for a in range(80, 290, 40): L.win(a, P(a), 17.6, .6, .8, bars=(1, 1), sur=0xd8d1c0)
    for a in range(60, 302, 9): L.hole(a, P(a), 26.7, .22, .28, 'flat')
    return L

def kadriorg():
    OR, YE, WH, GR, DG = 0xc56b50, 0xd9c08a, 0xeeebe4, 0x5fa286, 0x3f6e5c
    Pc = area('kadriorg', grow=.5)
    def skin(m, n, k, t):
        if n[1] > .2: return (GR, 'metal') if m[1] > 20 else (0xcfccc2, 'slab')
        if m[1] > 23.6 and lum(k) > 0: return OR, 'plaster'
        return OR, 'plaster'
    L = LM('kadriorg', Pc, skin)
    w = dict(bars=(4, 5), sur=WH, surw=.24, bar=0xe8efe9, frame=0xdfe6df, glass=0x33443f)
    def bays(f, xs, low=True, mid=True, top=True, ye=True, wid=1.32):
        for x in xs:
            if ye: L.panel(f, x, 15.2, 2.5, 7.8, YE, d=.03)
        if top: L.win(f, xs, 20.1, wid, 2.35, **w); L.panel(f, xs, 19.55, 1.9, .28, WH, d=.1)
        if mid: L.win(f, xs, 15.5, wid, 3, 'seg', **w); [L.box(F, 0, 0, 2.1, .25, .3, DG) for x in xs if (F := L.at(f, x, 19.05))]; L.panel(f, xs, 18.5, .7, .42, 0xd4a93c, d=.2)
        if low: L.win(f, xs, 11, wid, 2.1, **w)
    # the west front to the lower garden, five + three + five bays
    f = 252; W = [-1129, -1124, -1121, -1117.6, -1114.7, -1110.6, -1104.8, -1100.6, -1097.8, -1094, -1091.2, -1086.7]
    bays(f, [-1124.2, -1121.2, -1117.8, -1114.8, -1100.6, -1097.7, -1094, -1091.3]); bays(f, [-1128.6, -1086.7], low=False); bays(f, [-1110.7, -1104.9], ye=False, low=False)
    L.win(f, -1107.8, 14.9, 1.9, 3.9, 'round', **{**w, 'bars': (4, 6)}); F = L.at(f, -1107.8, 21.1)
    P = [(math.cos(i / 16 * 2 * math.pi), 1.2 * math.sin(i / 16 * 2 * math.pi)) for i in range(16)]; L.flatpoly(F, [(x * 1.25, y * 1.2) for x, y in P], .1, WH); L.flatpoly(F, P, .14, 0x33443f, 'glass')
    L.pil(f, [-1126, -1119.6, -1112.7, -1102.8, -1095.8, -1089.2, -1131, -1084.4], 14.2, .85, 8.9, .35, WH, cap=.6); L.pil(f, [-1126, -1119.6, -1095.8, -1089.2], 9.9, .9, 4, .3, 0xd9c08a, cap=.4)
    L.band(f, -1125.6, -1089.6, 14.1, .4, .35, WH, step=2); L.band(f, -1131.4, -1084, 23.3, .55, .55, WH, step=2); L.band(f, -1125.6, -1089.6, 14.6, .25, .3, DG, step=2)
    G = L.at(f, -1107.8, 12); L.box(G, 0, 1.6, 9.8, .3, 2.6, WH); [L.box((lambda r, h, d=0, o=o: G[0](r + o, h, d + 2.3), *G[1:]), 0, -2, .4, 3.7, .3, WH) for o in (-4.5, -1.8, 1.8, 4.5)]
    [L.box((lambda r, h, d=0, o=o: G[0](r + o, h, d + 2.35), *G[1:]), 0, 1.9, .14, .75, .14, WH) for o in rng(-4.7, 4.7, 24)]; L.box((lambda r, h, d=0: G[0](r, h, d + 2.3), *G[1:]), 0, 2.65, 9.8, .14, .24, WH); L.hole(f, [-1110.6, -1107.8, -1105], 9.9, 1.6, 2.7, 'flat', col=0x4c3b2c, sur=WH)
    # the flower garden side
    f = 72; bays(f, [1087.4, 1128.6], low=False); L.win(f, [1091.8, 1094.3, 1097.8, 1101.4, 1105, 1111, 1114.8, 1118.2, 1121.8, 1124.2], 20.1, 1.25, 2.2, **w); L.win(f, [1097.6, 1101.3, 1105, 1110.8, 1114.6, 1118], 14.7, 1.4, 3.2, 'seg', **w); L.win(f, 1107.9, 14.4, 2, 3.8, 'round', **w)
    F = L.at(f, 1108, 21.1); L.flatpoly(F, [(x * 1.2, y * 1.15) for x, y in P], .1, WH); L.flatpoly(F, P, .14, 0x33443f, 'glass'); L.pil(f, [1096, 1099.5, 1103.2, 1106.2, 1109.6, 1112.7, 1116.4, 1119.8], 14.2, .5, 4.4, .22, WH, cap=.3)
    L.pil(f, [1084.6, 1090, 1126, 1131], 14.2, .8, 8.9, .32, WH, cap=.6); L.band(f, 1084, 1131.6, 23.3, .55, .5, WH, step=2)
    # the two ends
    for f, xs in ((162, [-2680, -2677.6, -2674, -2671.2, -2667, -2664.4]), (342, [2664.2, 2667, 2671.2, 2674, 2677.4, 2680])):
        bays(f, xs, low=False); e = 1 if f == 342 else -1; L.pil(f, [e * v for v in (2682 - .1, 2675.7, 2669.1, 2662.6)], 14.2, .8, 8.9, .32, WH, cap=.6); L.band(f, min(xs) - 2, max(xs) + 2, 23.3, .55, .5, WH, step=2); L.band(f, min(xs) - 2, max(xs) + 2, 14.1, .4, .3, WH, step=2)
    return L

def kumu():
    CU, GL, LI = 0x5d8574, 0x5f8a8c, 0xdcd8ca; f = 127; A = math.radians(f)
    def skin(m, n, k, t):
        if n[1] > .25: return (0x3f5f70, 'curtain') if k[2] > k[0] * 1.15 else (0xbdbab0, 'concrete')
        S = m[0] * math.cos(A) - m[2] * math.sin(A); d = n[0] * math.sin(A) + n[2] * math.cos(A)
        if d > .9: return GL, 'glass'
        if m[1] > 43.5 or S < -1964 or S > -1899: return CU, 'slab'
        return LI, 'slab'
    L = LM('kumu', area('kumu'), skin)
    # the front to Lasnamäe: a sheet of glass with dark fins between two ends of green copper boards
    for s0, s1 in ((-1983.4, -1964.6), (-1899.4, -1880.8)):
        L.panel(f, [(s0 + s1) / 2], 22, s1 - s0, 27.2, CU, 'slab', d=.12)
        for i, y in enumerate(rng(24, 48.6, 28)): L.band(f, s0, s1, y, .05, .18, 0x47685a if i % 3 else 0x7ba08e, 'flat', step=6)
    L.pil(f, [-1955.3, -1946, -1936.8, -1927.5, -1918.4, -1909.2], 24, .6, 25, .6, 0x20282a, 'flat')
    for y in (27.4, 31.4, 35.4, 39.4, 43.4, 47.4): L.band(f, -1964, -1900, y, .16, .12, 0x9fb3b2, 'flat', step=4)
    L.pil(f, rng(-1963, -1901, 42), 24, .07, 25, .1, 0xa9bcba, 'flat')
    for a in range(250, 356, 8):
        c = math.radians(a); xs = [p[0] * math.cos(c) - p[1] * math.sin(c) for p in O['kumu']]; L.face = .992
        for S in rng(min(xs) + 1, max(xs) - 1, 26): L.pil(a, S, 43.7, .1, 2.6, .12, 0x24323a, 'flat')
    L.face = 0
    return L

def estonia():
    Y, WH, RO = 0xe9d3b0, 0xf4eee2, 0x8d948a
    def skin(m, n, k, t):
        if n[1] > .25 or m[1] > 40.5: return (RO, 'metal') if m[1] > 32.4 else (0xa9c4b8, 'metal')
        return Y, 'plaster'
    L = LM('estonia', area('estonia'), skin); w = dict(bars=(2, 3), sur=WH, surw=.18, bar=0xf0ebe0, frame=0xe9e4d8, glass=0x38434a)
    R = lambda f, xs: [L.win(f, xs, y, 1.25, h, **w) for y, h in ((13.4, 1.7), (17.3, 2.5), (21.7, 2.1), (25.6, 1.4))]
    # north-west long side: the wing between the two houses, both houses' giant orders
    f = 217; mid = rng(-370.6, -333.4, 13); R(f, mid); L.win(f, rng(-369, -336, 13), 28.2, 1, .8, **{**w, 'bars': (2, 1)})
    R(f, [-394.6, -375.8, -329.8, -311]); L.win(f, [-389.6, -385.4, -381.4, -324.8, -320.6, -316.4], 16.8, 1.5, 3.6, **w); L.win(f, [-389.6, -385.4, -381.4, -324.8, -320.6, -316.4], 21.6, 1.4, 2.4, **w)
    L.col(f, [-391.8, -387.5, -383.4, -379.2, -326.9, -322.7, -318.5, -314.3], 15.8, .62, 11.4, WH, out=.45)
    L.band(f, -403, -300.6, 27.6, .7, .5, WH, step=2); L.band(f, -403, -300.6, 15.2, .35, .22, WH, step=2); L.win(f, [-298, -295, -291.6], 25.4, 1.3, 1.3, **w); L.win(f, [-298, -295, -291.6], 21.7, 1.3, 1.3, **w); L.win(f, [-298, -295, -291.6], 13.6, 1.3, 1.3, **w)
    # the front to Estonia puiestee: two rounded porticos
    f = 37
    for c in (319.6, 383.0):
        L.col(f, [c - 9.6, c - 5.8, c - 1.9, c + 1.9, c + 5.8, c + 9.6], 15.8, .72, 11.8, WH, out=.55); X = [c - 7.7, c - 3.85, c, c + 3.85, c + 7.7]
        L.win(f, X, 21.4, 1.7, 5, **{**w, 'bars': (3, 5)}); L.win(f, X, 17, 1.6, 3.2, **{**w, 'bars': (3, 3)}); L.hole(f, X, 10.4, 1.9, 3.2, 'flat', col=0x4b3226, sur=WH); L.band(f, c - 14, c + 14, 27.6, .9, .6, WH, step=.8); L.band(f, c - 14, c + 14, 15.1, .7, .4, WH, step=.8)
    X = [338.4, 341.8, 345.4, 349, 352.6, 356.2, 359.6]; L.win(f, X, 21.4, 1.1, 1.8, **w); L.win(f, X, 17.2, 1.1, 2.4, **w)
    # ends
    f = 127; X = [-562.6, -559.6, -549.6, -546.4, -543.4, -533.4, -530.2, -527, -517.2]; X = [x for x in X]
    L.win(f, X, 25, 1.4, 1.3, **w); L.win(f, X, 21.6, 1.4, 2, **w); L.win(f, X, 16.4, 1.4, 3.9, **{**w, 'bars': (2, 5)}); L.win(f, X, 12.8, 1.4, 1.5, **w); L.band(f, -568.6, -510.6, 27.4, .7, .5, WH, step=2); L.band(f, -568.6, -510.6, 15.2, .35, .22, WH, step=2)
    f = 307; X = [514.6, 517.8, 547.6, 551, 554.4, 558]; L.win(f, X, 21.4, 1.3, 2.2, **w); L.win(f, X, 17.4, 1.3, 2.6, **w); L.win(f, X, 25.4, 1.2, 1.2, **w); L.band(f, 510.6, 568, 27.4, .7, .5, WH, step=2)
    return L
def lennusadam():
    def skin(m, n, k, t):
        if m[1] > 24.4 and n[1] < .4: return 0x4a6470, 'glass'
        if n[1] > .2: return 0x8f8c8e, 'concrete'
        if m[1] > 13.4 and (abs(m[2] + 1612) > 3): return 0xb9b6ae, 'concrete'
        return 0xcbc8be, 'concrete'
    L = LM('lennusadam', area('lennusadam'), skin, frac=.5); W = 0xdedbd1
    # the long sides: under each shell an arch of glass between concrete ribs, on the landward side; the sea side's doors dark
    for a, sg, cs in ((89, 1, (1630, 1666.3, 1702.6)), (269, -1, (-1702.6, -1666.3, -1630))):
        for c in cs:
            for i in range(-5, 6):
                r = 2.52 * i; h = 18.6 - (r / 15.6) ** 2 * 5.2
                if a == 89 and h > 14.4: L.win(a, c + r, 13.4, 2.25, h - 13.6 + .2, bars=(3, 4), glass=0x39444a, bar=0x8d9296, frame=0xcfccc2)
            L.pil(a, [c + v * 6.05 - 15.1 for v in range(6)], 3, .55, 10.2, .3, W, 'concrete')
            for i in range(24):  # the arch's rim
                x0, x1 = -17.6 + 35.2 * i / 24, -17.6 + 35.2 * (i + 1) / 24; F = L.at(a, c + (x0 + x1) / 2, 13)
                if F: Y = lambda x: 19.1 - (x / 17.6) ** 2 * 5.6 - 13; L.flatpoly((lambda r, h, d=0, F=F, m=(x0 + x1) / 2: F[0](r - m, h, d), *F[1:]), [(x0, Y(x0) - .55), (x1, Y(x1) - .55), (x1, Y(x1)), (x0, Y(x0))], .45, W, 'concrete')
        if a == 269: L.panel(a, list(cs), 3, 34, 10.2, 0x3f4a50, 'metal')
    # the front to the plaza and the sea (Martin, 23 Dec 2026: it was a blank wall): two light pylons, a beam between them, ten sliding doors with glass in their upper third, the shell's arch over it
    n = 180; c = 113
    for r in np.arange(-17.1, 17.2, 3.8):
        L.panel(n, c + r, 2.6, 3.6, 9.5, 0x7f8689, 'metal', d=.12); L.win(n, c + r, 8.3, 3.2, 3.2, bars=(3, 3), glass=0x33424a, bar=0xb9bec0, frame=0x5f666a, d=.12); L.panel(n, c + r + 1.9, 2.6, .22, 9.5, 0x4a5054, 'metal', d=.2)
    F = L.at(n, c, 12.7); L.box(F, 0, 0, 39.6, 1.1, .55, W, 'concrete'); L.text(n, c, 12.85, .8, 'LENNUSADAM', 0x2b3034, d=.62)
    for i in range(-5, 6):
        r = 2.75 * i; h = 18.9 - (r / 16) ** 2 * 5
        if h > 14.9: L.win(n, c + r, 14.2, 2.45, h - 14.2, bars=(3, 4), glass=0x39444a, bar=0x8d9296, frame=0xcfccc2)
    for g in (-1, 1): L.box(F, g * 20.6, -10.2, 3.2, 11.3, .5, W, 'concrete'); L.panel(n, c + g * 20.6, 9, 1.2, 1.8, 0x33424a, 'glass', d=.56); L.panel(n, c + g * 20.6, 5.2, 1.2, 1.8, 0x33424a, 'glass', d=.56)
    for i in range(24):
        x0, x1 = -19 + 38 * i / 24, -19 + 38 * (i + 1) / 24; Y = lambda x: 19.9 - (x / 19) ** 2 * 5.9 - 12.7; L.flatpoly(F, [(x0, Y(x0) - .5), (x1, Y(x1) - .5), (x1, Y(x1)), (x0, Y(x0))], .5, W, 'concrete')
    # the entrance to the south, the gable to the sea
    for i in range(-4, 5):
        r = 2.9 * i; h = 18.4 - (r / 15) ** 2 * 5
        L.win(359, -144.5 + 0 + r, 13.6, 2.6, max(.8, h - 13.6), bars=(3, 4), glass=0x39444a, bar=0x8d9296, frame=0xcfccc2) if 0 else None
    c = -114.6 * math.cos(math.radians(359)) + 1606 * math.sin(math.radians(359))
    for i in range(-5, 6):
        r = 2.75 * i; h = 18.6 - (r / 15.6) ** 2 * 5
        if h > 14.4: L.win(359, c + r, 13.7, 2.4, h - 13.7, bars=(3, 4), glass=0x39444a, bar=0x8d9296, frame=0xcfccc2)
    L.win(359, [c - 14.4, c - 8.6, c - 2.9, c + 2.9, c + 8.6, c + 14.4], 3.5, 5.2, 4, bars=(5, 3), glass=0x335058, bar=0x9fb0b0, frame=0xcfccc2); L.band(359, c - 17.6, c + 17.6, 8, .5, .3, 0x5d4a40, 'flat', step=4)
    L.win(359, [c - 21.6, c + 21.6], 10.4, 2.8, 1.5, bars=(6, 2), glass=0x39444a, bar=0x55595a); L.win(359, [c - 21.6, c + 21.6], 5.4, 2.8, 1.5, bars=(6, 2), glass=0x39444a, bar=0x55595a)
    return L

def baltijaam():
    def skin(m, n, k, t):
        if n[1] > .25: return 0x7d7c80, 'concrete'
        return 0xd9d5c9, 'plaster'
    L = LM('baltijaam', area('baltijaam'), skin, frac=.4); w = dict(bars=(1, 5), glass=0x2f3a42, bar=0x9a978e, frame=0x4c5052)
    L.win(213, rng(-77.6, -17.4, 26), 21.4, 1.4, 5.5, **w); L.band(213, -80, -14.8, 28.3, .5, .25, 0xe6e2d6, step=8)
    L.win(213, [v for v in rng(-78, -8, 15)], 16.4, 4, 3, bars=(3, 1), glass=0x2b3438, bar=0x777a7a, frame=0x55595a)
    # the street side: a wide glazed recess under a plain band with small square vents
    L.panel(33, 47, 16.8, 45.4, 8.3, 0x4a5d68, 'curtain', d=.08); L.panel(33, 75, 16.8, 9.6, 8.3, 0x4a5d68, 'curtain', d=.08); L.band(33, 24.2, 80, 25.1, .3, .5, 0xe6e2d6, step=8); L.band(33, 24.2, 69.8, 20.6, .35, .3, 0xb9b6ac, step=8); L.pil(33, [24.3, 69.9, 79.9], 15.8, .5, 9.4, .5, 0xd9d5c9)
    L.hole(33, rng(27.8, 75.4, 11), 26.3, .45, .8, 'flat', col=0x6e6d68)
    L.win(123, [382.6, 384.4, 387.7, 389.5, 392.7, 394.4, 397.4, 399.2], 21.6, .75, 5.4, **w); L.win(303, [-398.8, -397, -395.2, -391, -389.1, -387.2, -383, -381, -379.2], 21.6, .75, 5.2, **w)
    L.hole(123, [382.6, 384.4, 387.7, 389.5, 393], 16.9, .9, 2, 'flat', col=0x4b4238)
    F = L.at(123, 378.4, 26.2)
    for i in range(12): q = i / 6 * math.pi; x, y = 1.05 * math.sin(q), 1.05 * math.cos(q); L.flatpoly(F, [(x * .78 - y * .06, y * .78 + x * .06), (x * .78 + y * .06, y * .78 - x * .06), (x + y * .06, y - x * .06), (x - y * .06, y + x * .06)], .08, 0x3c4042)
    L.flatpoly(F, [(-.05, -.15), (.05, -.15), (.05, .8), (-.05, .8)], .1, 0x3c4042); L.flatpoly(F, [(-.15, -.05), (.6, -.05), (.6, .05), (-.15, .05)], .1, 0x3c4042)
    L.text(123, 387.5, 19.2, .8, 'BALTI JAAM', 0x2e4a3f, d=.16)
    return L

def pavil():
    def skin(m, n, k, t):
        if n[1] > .25: return (0xdfe1de, 'metal') if m[1] > 21.6 else (0x8f8e8d, 'concrete')
        return (0x4c626d, 'curtain') if m[1] > 21.2 and n[1] > -.2 else (0xcfcbc0, 'plaster')
    L = LM('pavil', area('pavil'), skin, frac=.4); w = dict(bars=(4, 1), glass=0x33434b, bar=0x8d9296, frame=0x6c7275)
    L.win(123, rng(398, 436, 9), 16.6, 4, 3, **w); L.win(33, rng(105.6, 122.6, 5) if 0 else [], 16.6, 4, 3, **w); L.win(213, [-137.2, -133, -128.8, -124.8], 16.6, 3.8, 3, **w)
    for a, s0, s1 in ((123, 395, 453), (213, -146, -103.5), (303, -453, -394), (33, 103.5, 146)): L.band(a, s0 + 1, s1 - 1, 20.2, .5, .3, 0xe6e4dc, step=.8)
    return L

def patarei():
    def skin(m, n, k, t):
        if n[1] > .25: return (0x9a7468, 'metal') if k[0] > k[2] * 1.12 else (0x8d8f8d, 'metal')
        return 0xd4cdbf, 'plaster'
    L = LM('patarei', area('patarei'), skin, frac=.5); w = dict(bars=(3, 3), glass=0x2b2f31, bar=0x565350, frame=0x6b665e, sur=0xb58d79, surw=.24)
    P = O['patarei']; L.face = .925
    for a in range(0, 360, 45):
        A = math.radians(a); xs = [p[0] * math.cos(A) - p[1] * math.sin(A) for p in P]
        for S in rng(min(xs) + 2.2, max(xs) - 2.2, int((max(xs) - min(xs)) / 4.5)):
            for y in (12.7, 8.4, 4): L.win(a, S, y, 1.45, 1.85, 'seg', **w)
    L.face = .9
    for a in range(0, 360, 45): A = math.radians(a); xs = [p[0] * math.cos(A) - p[1] * math.sin(A) for p in P]; L.band(a, min(xs), max(xs), 16.4, .35, .3, 0xe2dccf, step=6)
    L.face = 0
    return L

def glehn():
    def skin(m, n, k, t): return (0x8f918c, 'concrete') if n[1] > .6 else (0xb7b4aa, 'stone')
    L = LM('glehn', area('glehn', grow=1.2), skin, photo=True); w = dict(bars=(2, 3), sur=0xcdc9be, surw=.16, bar=0x6d6a62, frame=0x5b574f, glass=0x23282c)
    L.win(189, 5632.9, 55.5, 1.05, 2.1, **w); L.win(189, 5632.9, 52.1, 1.05, 2, **w); L.win(189, 5635.4, [0][0] + 59, .5, 1.2, **{**w, 'bars': (1, 2)})
    for y in (56.3, 53, 49): L.win(189, 5635.4, y, .5, 1.4, **{**w, 'bars': (1, 2)}); L.win(189, 5630, y, .5, 1.4, **{**w, 'bars': (1, 2)})
    for y in (57.4, 54.6, 51.1): L.win(189, 5641.8, y, .75, 1.6, **w); L.win(9, -4676 + 0, y, 1, 1.6, **w) if 0 else None
    L.hole(189, 5641.9, 47, 1.1, 2.1, 'round', col=0x7c1f22, sur=0xcdc9be); L.win(189, 5645.4, 55, .9, 2, **w); L.win(189, 5645.6, 52, .9, 1.6, **w)
    for S, wd in ((4668.4, .7), (4670.9, .7), (4675.3, .7)): L.win(279, S, 56, wd, 1.6, **w); L.win(279, S, 52.9, wd, 1.6, **w)
    for S, wd in ((-4677.5, .8), (-4676.1, .8), (-4673.2, .4), (-4670.1, .9), (-4668, .6)): L.win(99, S, 55.9, wd, 1.7, **w); L.win(99, S, 52.4, wd, 1.6, **w)
    for y in (59, 56.2, 53, 49): L.win(99, -4663.9, y, .7, 1.4, **w)
    L.hole(99, -4673.2, 43.6, 2.2, 5.4, 'round', col=0x2b2926, sur=0xcdc9be); L.win(9, [-5637.8, -5636], 61.8, .6, 1.2, **w); L.win(9, [-5637.8, -5636], 59.4, .6, 1.2, **w)
    return L

def bussijaam():
    def skin(m, n, k, t):
        if n[1] > .25: return 0xa3a4a4, 'concrete'
        if m[1] > 24.6 or m[0] > 1926 and m[2] < 1046: return 0xb4b8ba, 'metal'
        return 0x59646a, 'metal'
    L = LM('bussijaam', area('bussijaam'), skin, frac=.4); w = dict(bars=(2, 1), glass=0x27323a, bar=0xe9ebea, frame=0x3b4145, sur=0xf3f4f2, surw=.3); f = 211; OG = 0xe08a2a
    import town3; town3.bus_front(L); L.win(301, rng(1872, 1900.4, 12), 26.5, 1.4, .9, **w); L.win(301, rng(1872, 1900.4, 12), 23, 1.4, .9, **w); L.win(211, [-1142.4, -1139, -1135.6, -1132.8], 26, 1.4, 1, **w)
    L.panel(f, -1101, 20.2, 80, 2.9, 0x3a4d55, 'curtain', d=.05)
    for a, b in ((-1142, -1136), (-1127.6, -1123.4), (-1123, -1116.4), (-1094, -1085.6), (-1085.2, -1076.2)): L.panel(f, (a + b) / 2, 20.3, b - a, 2.7, OG, 'metal', d=.12)
    L.band(f, -1131, -1062, 24.1, 1.1, 1.9, 0xb4b6b4, 'metal', step=69); L.pil(f, rng(-1143, -1065, 14), 19.2, .35, 4.7, .3, 0x8d9396)
    L.panel(31, 1094, 23, 66, 1.5, 0x3a4d55, 'curtain', d=.06); L.panel(31, 1094, 20.3, 66, 1.5, 0x3a4d55, 'curtain', d=.06); L.text(f, -1105, 23.72, .75, 'TALLINNA BUSSIJAAM', 0xf4f4f1, d=2.0)
    return L

def tornimae():
    def skin(m, n, k, t):
        if n[1] > .25: return 0xb8b7b0, 'concrete'
        d = n[0] * math.sin(math.radians(329)) + n[2] * math.cos(math.radians(329))
        if m[1] > 117: return 0x9aa3a6, 'metal'
        if m[1] < 38 and t[:, 1].max() < 45: return 0x46545c, 'curtain'
        return (0x7d97a5 if d > .9 else 0x3b4a52), 'curtain'
    L = LM('tornimae', area('swiss'), skin, foot=60, frac=.5)
    L.text(329, 1239.5, 113.4, 2.4, 'swissôtel', 0xf4f6f6, bold=False); L.text(59, 229.5, 14, 1.3, 'swissôtel', 0xf4f6f6, bold=False)
    for a, s0, s1 in ((329, 1223, 1269), (149, -1267, -1225), (59, 226, 285), (239, -285, -226)): L.band(a, s0, s1, 117, .9, .25, 0x9aa3a6, 'metal', step=3)
    return L

def raamat():
    LI, WH = 0xcbc5b5, 0xe9e6dc
    ann = lambda m: m[0] < -115 and m[2] > 702 and m[0] + (m[2] - 702) * .1 < -112
    def skin(m, n, k, t):
        if m[1] > 51.6: return 0x5d6159, 'metal'
        if n[1] > .25: return (0x4d524b, 'metal') if ann(m) or lum(k) < 85 and n[1] < .97 else (0xb0aca0, 'concrete')
        if ann(m): return WH, 'plaster'
        return (0x3a4247, 'curtain') if lum(k) < 62 and m[1] > 36 else (LI, 'slab')
    L = LM('raamat', area('raamat'), skin); w = dict(bars=(2, 2), glass=0x262d31, bar=0x5b5a55, frame=0x5b5a55); R = dict(bars=(5, 2), glass=0x262d31, bar=0x5b5a55, frame=0x5b5a55)
    # the glass ring in the pyramid's roof
    V = np.array(L.body.T).reshape(-1, 3); ap = V[V[:, 1].argmax()]; R4 = [t for t in np.array(L.body.T) if np.abs(t - ap).sum(1).min() < .3]
    for t in R4:
        q = [v for v in t if np.abs(v - ap).sum() > .3]
        if len(q) != 2 or min(ap[1] - v[1] for v in q) < 4: continue
        n = np.cross(t[1] - t[0], t[2] - t[0]); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n; P = lambda v, y: ap + (v - ap) * ((ap[1] - y) / (ap[1] - v[1])) + n * .15
        L.body.poly([P(q[0], 55.2), P(q[1], 55.2), P(q[1], 57.4), P(q[0], 57.4)], n, 0x3f6580, 'curtain')
    # Tõnismägi: the plain wall with the rose window over the arched entrance
    f = 153; F = L.at(f, -279.3, 41)
    ring = lambda r, n=24: [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    L.flatpoly(F, ring(2.75), .06, 0xd9d4c6, 'slab'); L.flatpoly(F, ring(2.45), .1, 0x262d31, 'glass')
    for v in (-1.5, -.5, .5, 1.5): h = math.sqrt(2.4 ** 2 - v * v); L.flatpoly(F, [(v - .1, -h), (v + .1, -h), (v + .1, h), (v - .1, h)], .14, LI); L.flatpoly(F, [(-h, v - .1), (h, v - .1), (h, v + .1), (-h, v + .1)], .14, LI)
    L.win(f, rng(-311.5, -247.5, 42), 34.6, .85, 1.3, **{**w, 'bars': (1, 1)}); L.hole(f, -278.6, 25, 11, 6.6, 'seg', sur=0xd9d4c6, surw=.5, col=0x3a3632); L.panel(f, -279.5, 47.5, 53, 3.1, 0x2c3236, 'curtain', d=.1); L.pil(f, rng(-305.6, -253.4, 12), 47.3, .5, 3.5, .35, LI, 'slab'); L.band(f, -312.6, -245, 36.6, .3, .2, 0xd9d4c6, 'slab', step=6)
    f = 333; q = rng(252.4, 303.4, 36)
    for y in (43.9, 40.6): L.win(f, q, y, .7, .8, **{**w, 'bars': (1, 1)})
    L.win(f, q, 34.8, .8, 1, **{**w, 'bars': (1, 1)}); L.win(f, rng(254.2, 301.6, 9), 37.3, 4.4, 1.6, 'seg', **R); L.win(f, 277.6, 30.4, 4.6, 2, 'seg', **R); L.win(f, 277.6, 27, 4.6, 1.8, 'seg', **R); L.panel(f, 278, 47.5, 53, 3, 0x2c3236, 'curtain', d=.1); L.pil(f, rng(251.8, 304.2, 12), 47.3, .5, 3.4, .35, LI, 'slab')
    f = 243; q = rng(637.6, 686, 9); L.win(f, q, 33.8, 4.5, 1.5, 'seg', **R); L.win(f, q, 30.6, 4.4, 1.9, 'round', **R); [L.hole(f, [x - 1.5, x - .5, x + .5, x + 1.5], 26.8, .42, 2.4, 'flat', col=0x33383a) for x in q]
    f = 63; q = rng(-688, -640, 9); L.win(f, q, 33.6, 4.5, 1.9, 'seg', **R); L.win(f, q, 28.8, 4.6, 2.2, 'seg', **R)
    # the white house on Endla
    q = [-188.6, -186, -183.4, -180.8]; [L.win(153, q, y, 1.3, h, 'round' if y > 37 else 'flat', **w) for y, h in ((37.6, 2), (34, 1.8), (30.8, 1.8), (27.4, 1.8), (24, 1.8))]
    q = [700, 705.4, 710.8, 716.2]; L.win(243, q, 37.5, 3.6, 2, 'round', **R); [L.win(243, q, y, 3.4, 1.6, **R) for y in (34.1, 31, 27.8, 24.2)]
    L.win(333, [201.8, 205.4, 209.4, 213.4], 37, 2, 1.5, **w); [L.win(333, [201.8, 205.4, 209.4, 213.4], y, 2, 1.5, **w) for y in (33.6, 30.4, 27.2, 24)]; [L.win(63, [-721.6, -716, -711, -706], y, 2.4, 1.5, **w) for y in (37, 33.6, 30.4, 27.2, 24)]
    return L

def linnahall():
    LI = 0xc4beae; q4 = math.radians(4.5)
    def hall(m): a = (m[0] - 745) * math.cos(q4) + (m[2] + 1110) * -math.sin(q4) * -1; v = (m[2] + 1110) * math.cos(q4) - (m[0] - 745) * math.sin(q4) * 1; return abs(v) < 42 and (17 < abs(a) < 62 or abs(a) < 12)
    def skin(m, n, k, t):
        if n[1] > .25: return (0x77853f, 'grass') if k[1] > k[0] * 1.03 and lum(k) > 45 and n[1] < .97 else (0x77736b, 'concrete') if m[1] > 14 and hall(m) else (LI, 'slab')
        return (0x7d8a4c, 'grass') if k[1] > k[0] * 1.06 and k[1] > k[2] * 1.2 else (0xb9b3a4, 'stone')
    L = LM('linnahall', area('linnahall', grow=1.2), skin, frac=.4)
    q = rng(1174, 1229, 8); L.hole(94, q, 2.8, 5, 3.4, 'round', col=0x33383a, sur=0xd2ccbd); L.hole(274, [-v for v in q], 2.8, 5, 3.4, 'round', col=0x33383a, sur=0xd2ccbd)
    L.panel(94, 869, 5.2, 26, 5.4, 0x38464c, 'curtain', d=.08); L.panel(274, -867, 5.2, 26, 5.4, 0x38464c, 'curtain', d=.08)
    L.hole(94, [850.6, 885, 940.6, 943.8], 5, 2.6, 4.2, 'round', col=0x33383a, sur=0xd2ccbd); L.hole(274, [-885.4, -850], 5, 2.6, 4.2, 'round', col=0x33383a, sur=0xd2ccbd)
    return L

def purje():
    WH, GN = 0xe2e4da, 0x94ae88
    hot = Polygon([(4620, -3295), (4790, -3295), (4790, -3110), (4620, -3110)])
    def skin(m, n, k, t):
        if n[1] > .25: return 0x7d7a72, 'concrete'
        if k[1] > k[0] * 1.07 and k[1] > k[2] * 1.05: return GN, 'metal'
        return (0xcfcbc0 if hot.contains(Point(m[0], m[2])) else WH), 'concrete'
    L = LM('purje', area('purje', 'purje1'), skin, frac=.4); w = dict(bars=(3, 1), glass=0x2c373c, bar=0xd9dad4, frame=0x7a7f7c)
    # the hotel's three terraced wings: loggias in rows, parapets between
    for a, sg in ((50, 1), (230, -1)):
        for s0, s1 in ((5404.6, 5449.8), (5466.2, 5503.8), (5513, 5550)):
            q = [sg * v for v in rng(s0 + 1.6, s1 - 1.6, int((s1 - s0) / 3.2))]
            for y in (10.2, 7.1, 4): L.win(a, q, y, 2.7, 1.7, **w)
        L.panel(a, sg * 5506, 19.6, 58, 2.6, 0x35505a, 'curtain', d=.08)
    L.text(50, 5507.6, 25.6, 1.6, 'PIRITA', 0xf4f6f2)
    # the sailing centre: strip windows, the name
    for a, sg in ((50, 1), (230, -1)):
        for y in (11.8, 8.5): L.win(a, [sg * v for v in rng(5541, 5650, 26)], y, 3.4, .8, **w)
        L.win(a, [sg * v for v in rng(5682, 5716, 13)], 8.8, 2.3, .9, **w); L.win(a, [sg * v for v in rng(5736, 5763, 10)], 7.5, 2.3, 1, **w); L.win(a, [sg * v for v in rng(5699, 5713, 6)], 5, 2.2, 1.1, **w); L.text(a, sg * 5722.5, 13.4, 1.3, 'OLÜMPIAKESKUS', 0xf4f6f2)
    L.win(140, rng(-1526, -1444, 27), 8.4, 2.2, 1.2, **{**w, 'bars': (2, 1)}); L.win(140, [-1631.4, -1619.4, -1607.4, -1595.4, -1583.4, -1571.4, -1523.6, -1510.6, -1498.6, -1486.4, -1474.4, -1462.4, -1450.4], 8.6, 1.9, 4, **{**w, 'bars': (2, 3)}); L.win(140, rng(-1625, -1575, 8), 4, 3.4, 2, **w); L.win(140, rng(-1520, -1452, 10), 4, 4, 2.4, **{**w, 'bars': (4, 2)})
    return L
def klooster():
    # St Bridget's convent: the church's walls stand open to the sky; the west gable is 35 m high with a red tiled edge. Plan and heights: 1 m lidar, 2023 orthophoto; openings after photographs
    ST = 0xc0b7a4; RD = 0xa8433a; G = 5.2; X0, X1, ZN, ZS = 5361.2, 5421.6, -3393.4, -3364.4
    L = LM('klooster', Polygon([(X0 - .8, ZN - .6), (X1 + .6, ZN - .6), (X1 + .6, ZS + .4), (X0 - .8, ZS + .4)]), None, foot=24); W = ZS - ZN; c = W / 2; A = L.arch
    # west front, seen from the west: along runs north to south
    sq = lambda x, y, w, h: [(x - w / 2, y), (x + w / 2, y), (x + w / 2, y + h), (x - w / 2, y + h)]
    holes = [A(c, 0, 3.4, 5.4), A(c, 7, 2.8, 8.6), A(c - 8.6, 6.4, 1.8, 6), A(c + 8.6, 6.4, 1.8, 6), A(c, 17, 1.6, 2.4, 'round'), A(c, 22.6, .95, 2.1), sq(c - 4.4, 17.6, .8, 1), sq(c + 4.4, 22.8, .6, .6), sq(c - 4.4, 27, .5, .5), sq(c + 4.4, 27, .5, .5), A(c - 8.6, 20, .9, 1.4), A(c + 8.6, 20, .9, 1.4), A(c - .8, 30, .4, .9), A(c + .8, 30, .4, .9)]
    L.wall((X0, ZN), (X0, ZS), 1.7, [(0, 0), (W, 0), (W, 16.4), (c, 35.8), (0, 16.4)], holes, ST, y0=G)
    # side walls: six tall pointed windows to the south between buttresses, five high ones to the north, a door by the west end
    XS = [5375.6, 5382.5, 5389.4, 5396, 5403, 5410]; l = X1 - X0; f = lambda x: x - X0
    L.wall((X0, ZS), (X1, ZS), 1.6, [(0, 0), (l, 0), (l, 16), (0, 16)], [A(f(x), 2.8, 1.9, 11.2) for x in XS[:5]] + [A(f(XS[5]), 9, 1.9, 5)] + [A(6.4, 0, 3, 4.2)], ST, y0=G)
    L.wall((X1, ZN), (X0, ZN), 1.6, [(0, 0), (l, 0), (l, 16), (0, 16)], [A(l - f(x), 9.2, 1.9, 5) for x in (5375.6, 5382.5, 5395.8, 5402.7, 5409.7)] + [A(l - f(x), 0, 2.2, 3.4) for x in (5372, 5388.8)], ST, y0=G)
    L.wall((X1, ZS), (X1, ZN), 1.4, [(0, 0), (W, 0), (W, 16.6), (0, 16.6)], [], ST, y0=G)
    for x in (5372, 5379, 5386, 5392.6, 5399.6, 5406.6):  # buttresses with a sloped head
        for k, (h, d) in enumerate(((9, 2.6), (14, 1.5))):
            for sx in (-1, 1): L.body.poly([np.array(p, float) for p in ((x + sx * .6, G, ZS), (x + sx * .6, G, ZS + d), (x + sx * .6, G + h - 1.6, ZS + d), (x + sx * .6, G + h, ZS))], np.array([sx, 0, 0.]), ST, 'stone')
            L.body.poly([np.array(p, float) for p in ((x - .6, G, ZS + d), (x + .6, G, ZS + d), (x + .6, G + h - 1.6, ZS + d), (x - .6, G + h - 1.6, ZS + d))], np.array([0, 0, 1.]), ST, 'stone'); L.body.poly([np.array(p, float) for p in ((x - .6, G + h - 1.6, ZS + d), (x + .6, G + h - 1.6, ZS + d), (x + .6, G + h, ZS), (x - .6, G + h, ZS))], np.array([0, .7, .7]), ST, 'stone')
    L.turn((5420.6, G, -3375.4), [(1.9, 0), (1.9, 17.6), (0, 17.7)], 10, ST, 'stone', o=L.body)
    for x in (5378.6, 5385.6, 5392.4, 5399.1, 5406, 5412.8):  # stumps of the pillars
        for z in (-3383.6, -3374.4): L.prism([(x - .6, z - .6), (x + .6, z - .6), (x + .6, z + .6), (x - .6, z + .6)], G, G + 1.3, ST, 'stone', top=(ST, 'stone'))
    L.ray(); f = 270; S = lambda k: ZN + k  # (seen from the west s = z)
    for sg in (-1, 1):  # the red tiles on the gable's edges
        P = [np.array(p, float) for p in ((X0 - .25, G + 16.2, ZN + c + sg * (c + .3)), (X0 + 1.95, G + 16.2, ZN + c + sg * (c + .3)), (X0 + 1.95, G + 36.4, ZN + c), (X0 - .25, G + 36.4, ZN + c))]; n = np.array([0, .55, .83 * sg]); L.body.poly(P, n, RD, 'tiles'); q = [p - [0, .55, 0] for p in (P[0], P[3])]; L.body.poly([P[0], P[3], q[1], q[0]], np.array([-1., 0, 0]), RD, 'plaster'); q = [p - [0, .55, 0] for p in (P[1], P[2])]; L.body.poly([P[1], P[2], q[1], q[0]], np.array([1., 0, 0]), RD, 'plaster')
    D = 0xa89f8c
    for o, y, w, h in ((-4.4, 16.8, 3, 11.4), (4.4, 16.8, 3, 11.4), (-8.6, 16.8, 2.6, 6.2), (8.6, 16.8, 2.6, 6.2), (0, 16.6, 3, 17)): 
        F = L.at(f, ZN + c + o + w * .42, G + y + 1.2)
        if F:  # blind arches: only their edge is drawn, the holes stay open
            put = F[0]; I = L.outline(w, h, 'point'); J = L.outline(w - .44, h - .22, 'point')
            for i in range(1, len(I)): p, q, r, t = I[i], I[(i + 1) % len(I)], J[(i + 1) % len(J)], J[i]; L.flatpoly(F, [(x - w * .42, v - 1.2) for x, v in (p, q, r, t)], .06, D, 'stone')
    L.band(f, ZN + .2, ZS - .2, G + 16.3, .35, .2, 0xcdc5b2, 'stone', step=2)
    return L

def keilajoa():
    CR, WH, RF = 0xece0b4, 0xf5f3ec, 0xa9b4bc
    def skin(m, n, k, t):
        if n[1] > .2: return RF, 'metal'
        return (WH if t[:, 1].max() > 41 else CR), 'plaster'
    L = LM('keilajoa', Polygon([(-25228, 4598), (-25186, 4598), (-25186, 4646), (-25228, 4646)]), skin); P = L.P.convex_hull
    w = dict(top='point', bars=(2, 4), sur=WH, surw=.2, bar=0x6b4a2c, frame=0x7a5530, glass=0x37414a); q = dict(bars=(2, 2), sur=WH, surw=.18, bar=0x6b4a2c, frame=0x7a5530, glass=0x37414a); L.face = .93
    for a in (0, 90, 180, 270):
        A = math.radians(a); xs = [p[0] * math.cos(A) - p[1] * math.sin(A) for p in P.exterior.coords]
        for S in rng(min(xs) + 1.8, max(xs) - 1.8, int((max(xs) - min(xs)) / 3)): L.win(a, S, 25.2, 1.2, 2.9, **w); L.win(a, S, 30, 1.1, 1.6, 'seg', **q)
        L.band(a, min(xs), max(xs), 33.4, .4, .3, WH, step=1.5)
    L.face = 0
    # the tower: corbels, battlements, round and arched windows, the flag
    T = np.array([t for t in np.array(L.body.T, float) if t[:, 1].max() > 41.5]).reshape(-1, 3); T = T[T[:, 1] > 40]; cx, cz = (T[:, 0].min() + T[:, 0].max()) / 2, (T[:, 2].min() + T[:, 2].max()) / 2; R = (np.ptp(T[:, 0]) + np.ptp(T[:, 2])) / 4; top = T[:, 1].max()
    L.turn((cx, 0, cz), [(R + .05, top - 2.4), (R + .55, top - 1.6), (R + .55, top + .3)], 8, WH, turn=math.pi / 8)
    for i in range(24): a = 2 * math.pi * i / 24; x, z = cx + (R + .35) * math.sin(a), cz + (R + .35) * math.cos(a); L.prism([(x - .3, z - .3), (x + .3, z - .3), (x + .3, z + .3), (x - .3, z + .3)], top + .3, top + 1.1, WH, o=L.det)
    for a in range(0, 360, 45):
        A = math.radians(a); S = cx * math.cos(A) - cz * math.sin(A); L.win(a, S, top - 7.4, .95, 2, 'round', bars=(2, 2), sur=WH, bar=0x6b4a2c, frame=0x7a5530); L.win(a, S, top - 4.2, .8, .8, 'round', bars=(1, 1), sur=WH, frame=0x7a5530)
    L.turn((cx, top, cz), [(.08, 0), (.05, 8.5)], 6, 0xf0f0ee, 'flat')
    for i, c3 in enumerate((0x2f7fd0, 0x16181b, 0xf4f4f2)): y = top + 8.2 - i * .55; L.det.poly([np.array(p, float) for p in ((cx, y - .55, cz), (cx + 2.4, y - .7, cz + .5), (cx + 2.4, y - .15, cz + .5), (cx, y, cz))], np.array([-.2, 0, .98]), c3, 'flat')
    return L

def rippsild(id, a, b, ya, yb, arch):  # one of the two hanging footbridges of Keila-Joa's park: iron posts, chains, a plank deck
    L = LM(id, Polygon([(a[0] - 2, a[1] - 2), (a[0] + 2, a[1] - 2), (b[0] + 2, b[1] + 2), (b[0] - 2, b[1] + 2)]), None); L.nocut = True; IR = 0x33302e
    A, B = np.array([a[0], ya, a[1]], float), np.array([b[0], yb, b[1]], float); t = B - A; ln = np.linalg.norm(t); t /= ln; s = np.array([-t[2], 0, t[0]]); s /= np.linalg.norm(s); up = np.array([0, 1., 0]); n = 16
    deck = lambda q: A + (B - A) * q + up * (arch * 4 * q * (1 - q)); W = 1.15
    for i in range(n):
        p, q = deck(i / n), deck((i + 1) / n); L.body.poly([p - s * W, p + s * W, q + s * W, q - s * W], up, 0x9b9080, 'concrete'); L.body.poly([p - s * W - up * .22, p + s * W - up * .22, q + s * W - up * .22, q - s * W - up * .22], -up, 0x4a443c, 'flat')
        for g in (-1, 1): L.body.poly([p + s * W * g, q + s * W * g, q + s * W * g - up * .22, p + s * W * g - up * .22], s * g, IR, 'flat')
    for g in (-1, 1):
        ch = lambda q: deck(q) + s * (W + .12) * g + up * (.35 + 2.35 * (2 * q - 1) ** 2)
        for i in range(n): L.bar(ch(i / n), ch((i + 1) / n), .09, IR); L.bar(deck(i / n) + s * W * g + up * 1.05, deck((i + 1) / n) + s * W * g + up * 1.05, .06, IR); L.bar(deck(i / n) + s * W * g + up * .55, deck((i + 1) / n) + s * W * g + up * .55, .04, IR); L.bar(deck(i / n) + s * W * g, deck(i / n) + s * W * g + up * 1.05, .05, IR)
        for e, d in ((A, -1), (B, 1)): p = e + s * (W + .12) * g; L.turn(p - up * .6, [(.13, 0), (.13, 3.35), (0, 3.4)], 8, IR, 'flat', o=L.body); L.bar(p + up * 2.7, p + t * d * 3.2 - up * .5, .08, IR)
    for e in (A, B): L.bar(e - s * (W + .12) + up * 2.75, e + s * (W + .12) + up * 2.75, .12, IR); q = e - up * 1.3; L.prism([tuple((q + s * 1.6 * i + t * .9 * j)[[0, 2]]) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], q[1], e[1] - .02, 0xa9a08e, 'stone')
    return L

def loomaaed():
    # the zoo's north gate on Paldiski mnt: a folded concrete roof down to the ground on two yellow-green booths, the way in between them
    CO, YG = 0x8e8a80, 0xc9c48c; G = 11.0
    L = LM('loomaaed', Polygon([(-4568.4, 1246), (-4550.6, 1246), (-4550.6, 1262.6), (-4568.4, 1262.6)]), None)
    # plan off the orthophoto: a six-sided roof, the ridge north to south
    N, S_, W1, W2, E1, E2 = (-4559.6, 1248), (-4559.6, 1261.4), (-4567.2, 1251.6), (-4566.8, 1258.4), (-4552.2, 1252), (-4552.4, 1257.2); yr, ye = G + 7.6, G + 2.2; V = lambda p, y: np.array([p[0], y, p[1]], float)
    for sg, a, b in ((-1, W1, W2), (1, E1, E2)):
        for d, o, kd in ((0, 1, 'concrete'), (.75, -1, 'concrete')):
            q = [V(N, yr - d), V(S_, yr - d), V(b, ye - d), V(a, ye - d)]; n = np.cross(q[1] - q[0], q[3] - q[0]); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n; L.body.poly(q, n * o, CO if o > 0 else 0x6d6456, kd)
        for p, q, n in ((N, a, (sg * .43, 0, -.9)), (S_, b, (sg * .43, 0, .9)), (a, b, (sg, 0, 0.))): y0 = yr if p in (N, S_) else ye; L.body.poly([V(p, y0 - .75), V(q, ye - .75), V(q, ye), V(p, y0)], np.array(n, float), CO, 'concrete')
        x0, x1 = -4559.6 + (3.5 if sg > 0 else -1.9), -4559.6 + sg * 6.6; B = [(x0, 1251), (x1, 1252.6), (x1, 1257.4), (x0, 1259)]; top = lambda x: ye - .75 + (yr - ye) * (1 - abs(x + 4559.6) / 7.5) - .02
        for i in range(4):
            p, q = B[i], B[(i + 1) % 4]; m = np.array([q[1] - p[1], 0, p[0] - q[0]], float); m /= np.linalg.norm(m); mid = np.array([(p[0] + q[0]) / 2 - (x0 + x1) / 2, 0, (p[1] + q[1]) / 2 - 1255]); m = m if m @ mid > 0 else -m; L.body.poly([V(p, G - .4), V(q, G - .4), V(q, top(q[0])), V(p, top(p[0]))], m, YG, 'plaster')
    L.ray()
    for x in (-4565.4, -4564.1, -4562.8, -4555.5, -4554.45, -4553.4): L.win(180, -x, G + 1, .95, 1.15, bars=(1, 1), glass=0xe6e0bb, frame=0x3a332c, kind='flat')
    for x in (-4561.4, -4556.2):
        for i in range(5): z = 1255; L.bar((x + (.2 * i if x < -4559.6 else -.2 * i), G, z), (x + (.2 * i if x < -4559.6 else -.2 * i), G + 2.1, z), .04, 0x1d1f20)
    L.text(180, 4559.6, G + 9, .1, '.', 0) if 0 else None
    return L

def piritasild():
    # Pirita bridge: the brown railings on curved posts, the paved median with its planters and the Y masts, light concrete edges. Places: 2023 orthophoto; the deck is the game's own (src/roads.js LOW_RAIL)
    L = LM('piritasild', Polygon([(5160, -3300), (5166, -3300), (5166, -3294), (5160, -3294)]), None); L.nocut = True; RL, CO, PV, MA = 0xa4573a, 0xa19d93, 0xa89a90, 0xd9dcdd
    U = np.array([.711, 0, -.703]); V = np.array([.703, 0, .711]); up = np.array([0, 1., 0]); C = np.array([5163, 0, -3297.])
    H = lambda u: float(np.interp(u, range(-60, 61, 10), [5.45, 5.54, 5.64, 5.73, 5.785, 5.81, 5.83, 5.835, 5.82, 5.79, 5.73, 5.64, 5.55])); P = lambda u, v, y=0: C + U * u + V * v + up * (H(u) + y)
    us = np.linspace(-54.5, 54.5, 26)
    for g, e in ((1, 15.38), (-1, 15.24)):
        for a, b in zip(us, us[1:]):
            L.body.poly([P(a, g * (e + .04), -.98), P(b, g * (e + .04), -.98), P(b, g * (e + .04), .23), P(a, g * (e + .04), .23)], V * g, CO, 'concrete')
            for y, w, d in ((1.16, .13, .02), (.86, .05, .06), (.66, .05, .1), (.46, .05, .1)): L.bar(P(a, g * (e - .16 - d), y), P(b, g * (e - .16 - d), y), w, RL)
            q = [P(a, g * (e - .2), .23), P(b, g * (e - .2), .23), P(b, g * (e - .2), 1.2), P(a, g * (e - .2), 1.2)]; m = [(p + r) / 2 for p, r in ((q[3], q[0]), (q[2], q[1]))]
            L.body.poly([m[0] + up * .4, m[1] + up * .4, m[1] + up * .5, m[0] + up * .5], V * g, RL, 'flat'); L.body.poly([m[0] - up * .15, m[1] - up * .15, m[1] - up * .1, m[0] - up * .1], V * g, RL, 'flat')  # what a car meets
        for u in np.arange(-54, 54.1, 2):  # a post: a flat steel bent inwards at the foot
            c = [P(u, g * (e - o), y) for o, y in ((.02, .1), (.02, .5), (.08, .85), (.22, 1.14))]
            for p, q in zip(c, c[1:]): L.bar(p, q, .11, RL)
    for a, b in zip(us, us[1:]): L.det.poly([P(a, -2.6, .035), P(b, -2.6, .035), P(b, 2.6, .035), P(a, 2.6, .035)], up, PV, 'slab')
    at = lambda x, z: ((x - 5163) * .711 - (z + 3297) * .703, (x - 5163) * .703 + (z + 3297) * .711)
    for x, z in ((5137.6, -3272.2), (5139.7, -3274.3), (5141.8, -3276.4), (5148, -3282.6), (5150, -3284.7), (5152, -3286.8), (5154.2, -3289), (5156.3, -3291.2), (5162.3, -3297.4), (5164.5, -3299.5), (5166.5, -3301.6), (5168.6, -3303.7), (5170.7, -3305.8), (5177.7, -3313.1), (5179.8, -3315.2), (5181.9, -3317.3), (5184, -3319.5), (5186.1, -3321.7), (5193.5, -3329.1), (5195.6, -3331.2), (5197.7, -3333.3)):
        p = P(*at(x, z)); L.turn(p, [(.42, 0), (.6, .62), (.52, .62), (.5, .52)], 10, 0xb3aea4, 'concrete', o=L.body); L.turn(p, [(.52, .54), (.66, .8), (.5, 1.12), (0, 1.25)], 9, 0x4c6b34, 'grass')
    for x, z in ((5143.5, -3278.3), (5158.8, -3293.9), (5174.2, -3309.6), (5189.5, -3325.3)):
        u, v = at(x, z)
        for g in (1, -1):
            b = P(u, v + g * .28); L.turn(b, [(.11, 0), (.075, 9.2)], 6, MA, 'flat', o=L.body); L.bar(b + up * 9.15, b + V * g * 3.9 + up * 11.1, .09, MA); L.bar(b + V * g * 3.8 + up * 11.1, b + V * g * 4.8 + up * 11.25, .2, 0x4a4d50)
        L.bar(P(u, v - .28, 6), P(u, v + .28, 6), .06, MA); L.bar(P(u, v - 1.1, 7), P(u, v + 1.1, 7), .04, MA)
    # the abutments: the map leaves a 2..3 m gap between the deck's end and the bank on the north-east side (holes in the median and in both footways); a slab
    # a little under the streets with its side walls closes it (the ground there: src/landmarks.js abutment)
    for u0, u1 in ((53.5, 58), (58, 64)):
        A = lambda u, v, y=0: C + U * u + V * v + up * (5.585 - (u - 53.5) * .009 + y)
        for v0, v1, k, kd, dy in ((-15.3, -11.4, PV, 'slab', 0), (-11.4, -2.9, 0x4a4b4d, 'flat', -.05), (-2.9, 2.9, PV, 'slab', 0), (2.9, 11.4, 0x4a4b4d, 'flat', -.05), (11.4, 15.4, PV, 'slab', 0)):
            L.det.poly([A(u0, v0, dy), A(u1, v0, dy), A(u1, v1, dy), A(u0, v1, dy)], up, kd == 'slab' and 0xa19d93 or k, kd)
        for g, e in ((1, 15.4), (-1, 15.3)): L.body.poly([A(u0, g * e, -4.6), A(u1, g * e, -4.6), A(u1, g * e, .12), A(u0, g * e, .12)], V * g, CO, 'concrete'); L.body.poly([A(u0, g * e, .12), A(u1, g * e, .12), A(u1, g * (e - .3), .12), A(u0, g * (e - .3), .12)], up, CO, 'concrete')
    return L

def keilajogi():
    # the Keila river through the park, from under the dam to the bend below the lower hanging bridge: the map has only grass there. Water cells grown on the 1 m lidar (keila-river.json); the falls and the pool are src/keilajuga.js
    import json
    L = LM('keilajogi', Polygon([(-25415, 4745), (-25405, 4745), (-25405, 4755), (-25415, 4755)]), None); L.nocut = True
    for t in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/keila-river.json')): L.det.poly([np.array(t[k:k + 3]) + [0, .16, 0] for k in (0, 3, 6)], np.array([0, 1., 0]), 0x33423f, 'glass')
    return L

def obelisk():
    # Maarjamäe's obelisk, 35 m: a four-sided curved blade on four stubs. Foot and turn: 2023 orthophoto, 1 m lidar; the outline after a photograph
    C = np.array([3994.9, 0, -2121.3]); L = LM('obelisk', Polygon([(3991, -2125), (3999, -2125), (3999, -2117), (3991, -2117)]), None, foot=14); G = 14.3; a = math.atan2(1.3, 3.0) + math.pi / 4
    W = lambda t: 1.85 * math.sqrt(2) * max(0, 1 - t ** 1.8); K = [np.array([math.cos(a + k * math.pi / 2), 0, math.sin(a + k * math.pi / 2)]) for k in range(4)]; n = 14
    for i in range(n):
        t, u = i / n, (i + 1) / n
        for k in range(4):
            p, q = K[k], K[(k + 1) % 4]; m = (p + q) / np.linalg.norm(p + q); y = lambda v: np.array([0, G - 1 + 36 * v, 0]); L.body.poly([C + p * W(t) + y(t), C + q * W(t) + y(t), C + q * W(u) + y(u), C + p * W(u) + y(u)], m, 0xb7b5ad, 'slab')
    for k in K: c = C + k * 2.75; L.prism([tuple((c + np.array([dx, 0, dz]))[[0, 2]]) for dx, dz in ((-.45, -.45), (.45, -.45), (.45, .45), (-.45, .45))], G - .6, G + 1.5, 0xb7b5ad, 'slab', top=(0xb7b5ad, 'slab'))
    return L

def teekond():
    # Kommunismiohvrite memoriaal, "Teekond": two black walls either side of a passage, open where the path crosses. Lines: 2023 orthophoto, heights: 1 m lidar
    N = [(4027, -2277.5, 14.6), (4047, -2272.4, 15.6), (4111, -2269.7, 16.2)], [(4114.2, -2269.6, 16.2), (4150, -2268, 16.1), (4227, -2264.5, 15)]
    L = LM('teekond', Polygon([p[:2] for r in N for p in r] + [(x, z + 4.6) for r in N[::-1] for x, z, _ in r[::-1]]), None, foot=12); B = 0x44484c
    for r in N:
        for off, sg in ((0, -1), (4.2, 1)):
            for (x0, z0, y0), (x1, z1, y1) in zip(r, r[1:]):
                for w, s_ in ((0, -1), (.45, 1)):
                    m = np.array([z1 - z0, 0, x0 - x1], float); m /= np.linalg.norm(m); m = m if m[2] * s_ > 0 else -m; L.body.poly([np.array(p, float) for p in ((x0, 2 if x0 < 4040 else 8, z0 + off + w), (x1, 2 if x0 < 4040 else 8, z1 + off + w), (x1, y1, z1 + off + w), (x0, y0, z0 + off + w))], m, B, 'slab')
                L.body.poly([np.array(p, float) for p in ((x0, y0, z0 + off), (x1, y1, z1 + off), (x1, y1, z1 + off + .45), (x0, y0, z0 + off + .45))], np.array([0, 1., 0]), 0x585c60, 'slab')
            for x, z, y, s_ in ((*r[0], -1), (*r[-1], 1)): L.body.poly([np.array(p, float) for p in ((x, 2 if x < 4040 else 8, z + off), (x, 2 if x < 4040 else 8, z + off + .45), (x, y, z + off + .45), (x, y, z + off))], np.array([s_, 0, 0.]), B, 'slab')
    return L

ALL = dict(raekoda=raekoda, oleviste=oleviste, niguliste=niguliste, toompea=toompea, margareeta=margareeta, kadriorg=kadriorg, kumu=kumu, estonia=estonia, lennusadam=lennusadam, baltijaam=baltijaam, pavil=pavil, patarei=patarei, glehn=glehn, bussijaam=bussijaam, tornimae=tornimae, raamat=raamat, linnahall=linnahall, purje=purje, klooster=klooster, keilajoa=keilajoa, loomaaed=loomaaed)
ALL['piritasild'] = piritasild
ALL['keilajogi'] = keilajogi
ALL['obelisk'] = obelisk
ALL['teekond'] = teekond
import song, town2, town3
ALL['laululava'] = song.stage
ALL['tuletorn'] = song.firetower
ALL['raaditorn'] = song.radiotower
ALL['vaanasild'] = song.vaana
ALL['ripp1'] = lambda: rippsild('ripp1', (-25468, 4571), (-25460, 4602), 10.72, 10.24, .42)  # on the map's own decks
ALL['ripp2'] = lambda: rippsild('ripp2', (-25199, 4874), (-25205.5, 4897.5), 21.47, 21.33, 0)
ALL.update(town2.ALL); ALL.update(town3.ALL)
