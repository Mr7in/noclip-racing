# Järve keskus, Pärnu mnt 238 (Martin, 26 Dec 2026: "ehita terve see keskus välja nii nagu ta on, suurelt Selver peale, maa-alune parkla ja tagumine pool") -> landmarks `jarve` (the house) and
# `jarvepark` (the car park on floor 0). Frame JF: heading 27, s along u (0.891, -0.454: towards the big car park), t along n (0.454, 0.891), heights over the sea.
# Measured: plan, heights, windows, lettering off the photo model square on (headings 27, 117, 207, 297; it shows the front of autumn 2023), the 1 m lidar, the 10 cm photo of 10 April 2023; which shop is where and the
# outline of the car park: jarvekeskus.ee's floor plan of 26 Dec 2026 (floors 0, 1, 2). Names: only what hangs there and is on that list. Lidl opened 26 Feb 2026, after the photo model: its board is a guess.
# Notes: .claude/rules/places/jarve.md
import math, json
import numpy as np, shapely
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
from matplotlib.textpath import TextPath
from matplotlib.font_manager import FontProperties
from build import *
from town3 import Frame
from town2 import UP, label
A = math.radians(27); JF = Frame(math.cos(A), -math.sin(A)); U, N = JF.u, JF.n
SIDE = {'n': (-U, -N), 's': (U, N), 'w': (N, -U), 'e': (-N, U)}  # r = -s, s, t, -t: the elevation sheets' own scales
rng = lambda a, b, n: [a + (b - a) * i / (n - 1) for i in range(n)]
def face(side, at): d, m = SIDE[side]; p = JF(0, at) if side in 'ns' else JF(at, 0); return (lambda r, h, e=0: p + d * r + UP * h + m * e), m, d
xz = lambda Q: [(p[0], p[2]) for p in (JF(*q) for q in Q)]
bx = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]
def rect(L, G, r0, r1, h0, h1, e, c, k='flat', o=None): (o or L.det).poly([G[0](r0, h0, e), G[0](r1, h0, e), G[0](r1, h1, e), G[0](r0, h1, e)], G[1], c, k)
def band(L, G, r0, r1, h0, h1, step=3, c=0x3a4750, bar=0x9aa2a6):  # a run of windows
    rect(L, G, r0, r1, h0, h1, .05, c, 'glass'); [rect(L, G, x - .05, x + .05, h0, h1, .08, bar, 'metal') for x in rng(r0, r1, max(1, round(abs(r1 - r0) / step)) + 1)]
def name(L, G, r, y, t, h, c, e=.12, w=0):  # w: the width on the wall (the real letters are narrower than ours)
    k = 1
    if w: X = np.concatenate([q[:, 0] for q in TextPath((0, 0), t, size=h * 1.37, prop=FontProperties(family='DejaVu Sans', weight='bold')).to_polygons(closed_only=True)]); k = w / (X.max() - X.min())
    label(L.det, lambda x, v: G[0](r + x * k, y + v, e), G[1], t, h, c)
YEL, ORA, RED, GREY, DGR, GRN, WHI, STL, SRED = 0xf0cf1e, 0xd96f38, 0xc94a42, 0x8b888e, 0x5f5e63, 0x222c2b, 0xe9ecec, 0x9ba1a5, 0xd8202a
def portal(L, G, r0, r1, y0, y1, D=2.2, up=0):  # the white frame round a way in, the glass in it, a second bar above (2023)
    w = .42
    for a in (r0, r1 - w): L.box(G, a + w / 2, y0, w, y1 - y0, D, WHI, 'metal', o=L.body)
    L.box(G, (r0 + r1) / 2, y1 - w, r1 - r0, w, D, WHI, 'metal', o=L.body); rect(L, G, r0 + w, r1 - w, y0, y1 - w, .06, 0x1d2a2d, 'glass')
    for x in rng(r0 + w, r1 - w, max(2, round((r1 - r0) / 1.6)) + 1)[1:-1]: rect(L, G, x - .05, x + .05, y0, y1 - w, .1, 0x6d7679, 'metal')
    rect(L, G, r0 + w, r1 - w, y0 + 2.5, y0 + 2.6, .1, 0x6d7679, 'metal')
    if up: L.box(G, (r0 + r1) / 2, up, r1 - r0 + .4, .4, D * .8, WHI, 'metal'); rect(L, G, r0 + .2, r1 - .2, y1, up, .06, 0x14191a, 'glass')

D = json.load(open(ROOT + 'src/jarve-data.json')); GAR, FL, CE = [tuple(p) for p in D['gar']], D['fl'], D['ce']  # shared with the game (src/jarve.js); floor: the ramp's foot is 40.6 (lidar), the deck over it 43.8

def jarve():
    R = (0x6b6c6e, 'concrete'); RW = (0xc9cbc9, 'concrete'); P = []
    M = [  # s0, s1, t0, t1, foot, top, wall, roof
        (-3225, -3131.2, 3856.4, 3934, 42, 54.2, DGR, R), (-3166.4, -3131.2, 3934, 3974.4, 42.5, 54.4, DGR, R), (-3191, -3131.2, 3789.4, 3856.4, CE + .2, 54.2, GREY, RW), (-3220, -3191, 3788.2, 3831.2, CE + .2, 49.8, DGR, RW), (-3230, -3220.25, 3788.2, 3831.2, 41, 49.8, DGR, RW),
        (-3291.4, -3230, 3782.6, 3831.6, 42, 51.2, 0xb9babb, RW), (-3279.2, -3266.4, 3820.4, 3828.8, 51.2, 53.2, 0xc4c6c6, RW),
        (-3292, -3280, 3760.4, 3780, 42, 62.9, 0xc3c1bb, R), (-3289.7, -3284.4, 3778.2, 3782.6, 42, 65.4, 0xcac8c2, R), (-3280, -3262, 3760.4, 3783, 42, 54.5, 0xb5b4b6, R), (-3262, -3223.2, 3758.6, 3767.2, 41, 51.7, 0xa9a8ad, R), (-3262, -3231.2, 3767.2, 3783, 50, 54.8, 0x8f9091, R), (-3231.2, -3223.2, 3767.2, 3783, 41, 51.7, 0xa9a8ad, R),
        (-3122.7, -3083.7, 3717.2, 3789.4, 40, 50.3, 0x8f8a92, R), (-3119.6, -3084, 3711.2, 3717.2, 40, 46, 0x4b5052, R),
        (-3199.2, -3140, 3776.6, 3789.4, 40, 59.3, ORA, RW), (-3140, -3103.2, 3776.6, 3789.4, 40, 61.5, ORA, RW),
        (-3142, -3131.2, 3891.2, 3933.6, 54.2, 61.4, YEL, R), (-3149.8, -3131.2, 3933.6, 3974.4, 54.2, 61.4, 0x4b4b50, R), (-3142.2, -3133.4, 3950.4, 3959, 61.4, 64.4, DGR, R),
        (-3131.4, -3129.2, 3841.4, 3856.2, 43.5, 54.7, 0xa09da0, R), (-3291.4, -3257.2, 3863.6, 3900, 42.5, 51.4, DGR, R), (-3257.2, -3225, 3866, 3875, 42.5, 47.6, DGR, R)]
    for a, b, c, d, y0, y1, w, r in M: L0 = bx(a, b, c, d); P.append(Polygon(xz(L0)).buffer(.05))
    WH = [(-3122.7, 3705.2), (-3199, 3743.2), (-3199, 3776.6), (-3122.7, 3776.6)]; YD = bx(-3220, -3199.2, 3766.2, 3785.6); P += [Polygon(xz(WH)).buffer(.05), Polygon(xz(YD)).buffer(.05)]
    L = LM('jarve', unary_union(P).buffer(-.05), None); L.named = L.whole = 1; o, q = L.body, L.det
    for a, b, c, d, y0, y1, w, r in M: JF.box(o, a, b, c, d, y0, y1, w, 'metal' if w in (GREY, DGR, YEL, ORA, 0xb9babb, 0x8f8a92) else 'concrete', top=r, skip='' if y0 in (CE + .2, 50) else 'b')
    L.prism(xz(WH), 39.5, 51.3, 0xb4bdc7, 'metal', top=RW)
    # the roof of the furniture hall: two flat waves
    for k in range(4): a = -3122.7 + 9.75 * k; h0, h1 = (50.3, 51.1) if k % 2 == 0 else (51.1, 50.3); n = UP * 9.75 - U * (h1 - h0); o.poly([JF(a, 3717.2, h0 + .02), JF(a + 9.75, 3717.2, h1 + .02), JF(a + 9.75, 3776.6, h1 + .02), JF(a, 3776.6, h0 + .02)], n / np.linalg.norm(n), *R)
    for t, m in ((3717.2, -N),):
        for k in (0, 1): a = -3122.7 + 19.5 * k; o.tri(JF(a, t, 50.3), JF(a + 19.5, t, 50.3), JF(a + 9.75, t, 51.1), m, ORA, 'metal')

    # ================ the front to the big car park (east), r = -t ================
    G = face('e', -3131.2)
    rect(L, G, -3974.4, -3891.2, 43.8, 45.2, .1, 0xb4b5b4, 'concrete'); rect(L, G, -3891.2, -3789.6, 43.6, 44.6, .1, 0xa9aaaa, 'concrete')
    # tower: yellow, its stair windows; the glass corner to Pärnu mnt
    rect(L, G, -3960.5, -3950.2, 45.2, 61.4, .16, YEL, 'metal', o); [rect(L, G, -3952.6, -3950.6, y, y + .32, .2, 0x4b4416, 'flat') for y in (48.2, 49.8, 51.4, 53, 54.6, 56.2)]
    rect(L, G, -3974.4, -3960.5, 45.2, 61.4, .1, 0x34414c, 'glass'); [rect(L, G, x - .06, x + .06, 45.2, 61.4, .14, 0xa4acb0, 'metal') for x in rng(-3974.3, -3960.6, 7)]; [rect(L, G, -3974.4, -3960.5, y - .07, y + .07, .14, 0xa4acb0, 'metal') for y in (50.1, 52.4, 54.6, 56.9, 59.1)]
    rect(L, G, -3950.2, -3891.2, 56.5, 61.4, .16, YEL, 'metal', o); band(L, (lambda r, h, e=0: G[0](r, h, e + .13), G[1], G[2]), -3952.6, -3906.6, 58.8, 60.1, 3.2); band(L, (lambda r, h, e=0: G[0](r, h, e + .13), G[1], G[2]), -3896, -3891.4, 58.8, 60.1, 2.3)
    rect(L, G, -3950, -3891.4, 54.6, 56.4, .08, 0x3b4247, 'glass')
    # the wall with the name: light panels, ribs under them
    rect(L, G, -3945.2, -3891.6, 49.3, 56, .1, 0x9d989d, 'metal', o)
    for x in rng(-3944.4, -3892.4, 29): rect(L, G, x - .07, x + .07, 45.2, 49.2, .16, 0xa6a2a6, 'metal')
    for a, b, y0, y1 in ((-3925.3, -3922.4, 45.9, 49.2), (-3917.1, -3914, 46, 49.2), (-3908.7, -3907.2, 45.8, 48.2)): rect(L, G, a, b, y0, y1, .2, 0x2f3b42, 'glass')
    name(L, G, -3914.4, 49.5, 'JÄRVE KESKUS', 4.6, 0xf4f8f8, .45, 42.4); portal(L, G, -3949.8, -3945.3, 44.4, 49.1); name(L, G, -3947.5, 50.1, 'JÄRVE', .7, 0x2a7fa8, .3); rect(L, G, -3949.9, -3945.2, 49.4, 51.4, .2, WHI, 'metal')
    # the dark front with SELVER on it and the main way in
    rect(L, G, -3891.2, -3859.9, 44.6, 54.2, .14, GRN, 'metal', o); [rect(L, G, x - .03, x + .03, 44.6, 54.2, .17, 0x33403e, 'metal') for x in rng(-3891.2, -3859.9, 14)[1:-1]]
    portal(L, G, -3883.8, -3873.8, 43.9, 49.2, 3, 52.1); name(L, G, -3867.4, 50.6, 'SELVER', 3.1, SRED, .5, 11.6)
    for y, t, c in ((53.3, 'RIKETS LILLED', WHI), (52.3, 'EESTI JUVEEL', WHI), (51.3, 'EESTI OPTIK', 0x3f9fe0), (50.1, 'BIOTHEKA', WHI), (47.5, 'PETCITY', 0xf0a030)): name(L, G, -3887.5, y, t, .55, c, .2)
    rect(L, G, -3864.6, -3862.4, 44.6, 47, .2, 0x10171a, 'glass')
    G2 = face('e', -3129.2)
    for y, t, c in ((53.4, 'APOLLO', 0xf06a2a), (50.9, 'RADEMAR', 0x1f9a58), (49, 'KLICK', 0xd8302a), (47.9, 'WEEKEND', 0x2a5ec8)): name(L, G2, -3852.3, y, t, .7, c)
    for y, t, c in ((53.4, 'SINSAY', 0xd8302a), (52.4, 'SPORTLAND', 0x2f3438), (50.1, 'HEMTEX', 0x2f3438), (47.9, 'MARILYN', 0xf4f6f6), (48.9, 'TRIUMPH', 0xd8302a)): name(L, G2, -3845.4, y, t, .7, c)
    # the long panel wall
    for x in rng(-3840.6, -3806, 22): rect(L, G, x - .06, x + .06, 44.8, 48.1, .1, 0xa29ea2, 'metal')
    for x in rng(-3840.6, -3806, 13): rect(L, G, x - .02, x + .02, 48.2, 54.2, .06, 0x767379, 'metal')
    for a, b in ((-3820.6, -3817.6), (-3816.9, -3814.7), (-3814.2, -3811.2)): rect(L, G, a, b, 45.3, 47.9, .14, 0x40545a, 'glass')
    # the north way in
    rect(L, G, -3805.4, -3789.6, 44.6, 54.2, .14, GRN, 'metal', o); portal(L, G, -3795.4, -3790.8, 43.8, 48, 2.4, 50.2)
    for y, t, c in ((52.6, 'RADEMAR', 0xf06a2a), (51.4, 'LONAS', WHI), (50.4, 'HOME4YOU', WHI), (48.4, 'PARADIZO', WHI)): name(L, G, -3800.6, y, t, .62, c, .2)

    # ================ the south side (Pärnu mnt), r = s ================
    G = face('s', 3974.4)
    rect(L, G, -3139.6, -3131.2, 50.1, 61.4, .12, 0x2f3b46, 'glass', o); [rect(L, G, x - .06, x + .06, 50.1, 61.4, .16, 0xa4acb0, 'metal') for x in rng(-3139.5, -3131.3, 7)]; [rect(L, G, -3139.6, -3131.2, y - .07, y + .07, .16, 0xa4acb0, 'metal') for y in (50.2, 52.4, 54.6, 56.9, 59.1, 61.3)]
    rect(L, G, -3139.6, -3131.2, 45.2, 50.1, .1, 0xc3c1be, 'concrete', o); name(L, G, -3135.4, 47.6, 'SELVER', 1.7, SRED, .25, 6.6)
    rect(L, G, -3145.4, -3139.6, 45.2, 61.4, .14, YEL, 'metal', o); name(L, G, -3142.4, 58.3, 'JK', 2.4, 0xfcfcf4, .3)
    rect(L, G, -3166.4, -3145.4, 48, 54.4, .14, YEL, 'metal', o); band(L, (lambda r, h, e=0: G[0](r, h, e + .12), G[1], G[2]), -3161.4, -3145.6, 50.3, 51.1, 2.6); rect(L, G, -3166.4, -3145.4, 44.6, 48, .06, 0x3c4245, 'glass')
    portal(L, G, -3149, -3144.8, 44.4, 48.2); [L.box(G, x, 44.4, .5, 3.6, .5, 0x8c8f90, 'concrete', o=o) for x in (-3165.8, -3159, -3153.6)]
    # behind: the yellow office floor, its grey end, the plain back of the hall
    G = face('w', -3142); band(L, G, 3892, 3897.2, 58.8, 60.1, 2.5); band(L, G, 3903.2, 3933.4, 58.8, 60.1, 2.4); rect(L, G, 3891.4, 3933.6, 54.7, 56.4, .07, 0x4b5358, 'glass')
    G = face('w', -3149.8); [band(L, G, a, a + 5.2, 58, 60.3, 1.75) for a in (3935.4, 3943.8, 3952.2, 3960.6, 3967.6)]; band(L, G, 3934, 3974, 54.8, 56.2, 2.6)
    G = face('w', -3225); [rect(L, G, a, a + 2.2, 52, 53, .06, 0x59666c, 'glass') for a in (3886.2, 3894.6, 3911.4, 3919.9)]; [rect(L, G, a, a + 1.9, 49.3, 50.4, .06, 0x8a9295) for a in (3925.6, 3930.8)]
    for x in rng(3857, 3933.4, 16): rect(L, G, x - .03, x + .03, 43.2, 54.2, .03, 0x4c4b50, 'metal')
    for a in (3902, 3909, 3916): rect(L, G, a, a + 3.6, 43.3, 47.2, .1, 0x9aa0a2, 'metal'); L.box(G, a + 1.8, 47.2, 4.4, .3, 1.5, 0x4d5052, 'metal')  # loading doors in the yard behind the shop
    G = face('w', -3166.4)
    for a in (3936.2, 3937.6, 3939): L.turn(JF(-3167.1, a, 0) * np.array([1, 0, 1]), [(.45, 45), (.45, 54.6)], 8, 0xb4babd, 'metal')  # the air ducts up the wall

    # ================ the inner yard: down to the car park, the way into Lidl ================
    G = face('s', 3831.6)
    for x in rng(-3291, -3230.4, 14): rect(L, G, x - .03, x + .03, 43, 51.2, .03, 0x9a9c9e, 'metal')
    portal(L, G, -3278, -3270.6, 43.2, 47); rect(L, G, -3268.4, -3260.2, 46.6, 50, .3, 0x0a4ea2, 'metal'); name(L, G, -3264.3, 47.3, 'LIDL', 1.9, 0xffe000, .36); band(L, G, -3258, -3236, 44, 47, 2.8); L.box(G, -3247, 47.2, 24, .25, 1.8, 0x55595b, 'metal')
    G = face('s', 3831.2); rect(L, G, -3214, -3193, 44.6, 47.2, .06, 0x3a4348, 'glass'); [rect(L, G, x - .05, x + .05, 44.6, 47.2, .1, 0x8f979a, 'metal') for x in rng(-3214, -3193, 8)]
    # over the mouth: the slab's edge, the board
    G = face('w', -3191); L.box(G, 3841.5, 43.2, 20.4, 1.5, .5, 0xb9b8b2, 'concrete', o=o); rect(L, G, 3844.4, 3846.8, 43.4, 44.5, .56, 0x1d59a8); name(L, G, 3845.6, 43.62, 'P', .75, WHI, .6); name(L, G, 3840, 43.6, 'JÄRVE KESKUS', .7, 0x2b3338, .56); [rect(L, G, a, a + 2.4, 50.8, 51.8, .06, 0x59666c, 'glass') for a in (3834, 3843)]
    # Lidl's west side: the lean-to along it; the way in to the second-hand shop
    p = lambda s, t, h: JF(s, t, h); n = UP * 6 - U * 1.9; n = n / np.linalg.norm(n); o.poly([p(-3297.2, 3784, 46), p(-3291.4, 3784, 47.9), p(-3291.4, 3830, 47.9), p(-3297.2, 3830, 46)], n, 0x6b6c6e, 'metal'); o.poly([p(-3297.2, 3784, 45.9), p(-3291.4, 3784, 47.8), p(-3291.4, 3830, 47.8), p(-3297.2, 3830, 45.9)], -n, 0x4e5052, 'metal')
    for t in rng(3784.4, 3829.6, 9): a = JF(-3296.8, t); L.turn((a[0], 0, a[2]), [(.12, 42.5), (.12, 46.1)], 6, 0x70777a, 'metal', o=o)
    G = face('w', -3291.4); band(L, G, 3786, 3828, 43, 46, 3.5)

    # ================ the back (north, to the railway), r = -s ================
    G = face('n', 3717.2); rect(L, G, 3083.8, 3122.6, 46, 50.3, .1, ORA, 'metal', o); G = face('n', 3711.2); band(L, G, 3084.4, 3119.2, 42.6, 45.7, 5.6, 0x26343a); rect(L, G, 3084, 3119.6, 40, 42.4, .1, 0x7d8080, 'concrete'); [L.box(G, x, 41, .3, 5, .3, 0x9ba1a5, 'metal') for x in rng(3084.3, 3119.3, 7)]
    d = JF(-3199, 3743.2) - JF(-3122.7, 3705.2); l = np.linalg.norm(d); d = d / l; m = np.cross(d, UP); m = m if m @ N < 0 else -m; G = ((lambda r, h, e=0: JF(-3122.7, 3705.2) + d * r + UP * h + m * e), m, d)
    for x in rng(0, l, 8): rect(L, G, x - .3, x + .3, 41.6, 51.2, .1, 0xa7b0ba, 'metal')
    L.box(G, 60.4, 41.4, 5, 7.3, 3.2, 0x7a5a44, 'boards', o=o); L.box(G, 60.4, 48.7, 5.6, .3, 3.8, 0x5e6466, 'metal'); rect(L, G, 58.6, 62.2, 41.4, 45, 3.26, 0x1a2024, 'glass')
    # the orange slab with its windows and the big pipe
    G = face('n', 3776.6); rect(L, G, 3103.4, 3199, 51.3, 51.9, .1, 0xc8cccf, 'metal'); band(L, G, 3109.3, 3134.4, 58.4, 60.1, 2.8); band(L, G, 3109.3, 3134.4, 55, 56.7, 2.8); band(L, G, 3104, 3134.4, 52, 53.3, 2.8); rect(L, G, 3105.1, 3106, 55.1, 60.1, .08, 0x26343a, 'glass'); rect(L, G, 3180.9, 3187.6, 52, 53.2, .08, 0x3a4348, 'glass')
    a = JF(-3142.2, 3775.6); L.turn((a[0], 0, a[2]), [(.7, 51.3), (.7, 57.2), (.45, 58)], 10, 0xb9c6d2, 'metal')
    # the old factory's back: two storeys of windows, gates, the stair tower
    G = face('n', 3758.6); [band(L, G, a, a + 3.2, 49.4, 50.8, 1.1, 0x46545c, 0xe4e6e6) for a in (3232.9, 3239, 3245.1, 3251.2)]; rect(L, G, 3225.8, 3228.2, 44.8, 51.4, .06, 0x37443f, 'glass'); [rect(L, G, a, b, 43.2, 47.5, .06, c, k) for a, b, c, k in ((3229, 3231.2, 0xc9d4d9, 'glass'), (3232.2, 3233.6, 0x2b3032, 'flat'), (3238.8, 3241.4, 0x23292b, 'flat'), (3244, 3248.6, 0x7f8794, 'metal'), (3250, 3252.2, 0x2b373c, 'glass'), (3252.8, 3254.8, 0x2b373c, 'glass'), (3256.6, 3261, 0x3b4a49, 'glass'))]
    [L.box(G, x, 41.5, .5, 6, .45, 0xb6b5ba, 'concrete') for x in (3231.6, 3237.4, 3243.4, 3249.4, 3255.4, 3261.2)]
    G = face('n', 3760.4); [rect(L, G, a, a + 1.6, 49.4, 50.6, .06, 0x39474e, 'glass') for a in (3264.2, 3272.9, 3277.2)]; rect(L, G, 3274.9, 3278.8, 43, 47.3, .08, 0x23292c, 'metal'); rect(L, G, 3281.7, 3284.9, 43, 46.8, .08, 0x23292c, 'metal'); [rect(L, G, 3290.3, 3291.5, y, y + 2.2, .06, 0x39474e, 'glass') for y in (44, 48.2, 53, 57.8)]
    p0, p1 = G[0](3262.8, 48, .9), G[0](3269.6, 43.4, .9); L.bar(p0, p1, .12, 0x8b9296, 'metal'); [L.bar(G[0](3262.8 + 6.8 * i / 12, 48 - 4.6 * i / 12, .1), G[0](3262.8 + 6.8 * i / 12, 48 - 4.6 * i / 12, 1.1), .05, 0x8b9296, 'metal') for i in range(13)]  # the iron stair
    G = face('w', -3292); [rect(L, G, a, a + 3.4, y, y + 1, .06, 0x39474e, 'glass') for a in (3768.2, 3774.2) for y in (50, 54.8, 59.6)]; G = face('w', -3289.7); [rect(L, G, 3780.2, 3781.4, y, y + .7, .06, 0x39474e, 'glass') for y in (47, 49.4, 51.8, 54.2, 56.6, 59, 61.4)]
    # the raised yard between old and new: its slab on posts, the ramp up to it
    JF.box(o, -3220, -3199.2, 3766.2, 3785.6, 48.8, 49.4, 0x9b9a96, 'concrete', top=(0x7b7c7c, 'concrete'), skip=''); JF.box(o, -3220, -3199.2, 3783.4, 3785.6, 41, 51.4, 0x9b9a96, 'concrete', top=R)
    for s in (-3219.4, -3212.8, -3206.4, -3199.8): JF.box(o, s - .3, s + .3, 3766.3, 3766.9, 40.5, 48.8, 0xa5a49f, 'concrete', skip='bt')
    JF.box(o, -3220, -3199.2, 3766.2, 3766.6, 49.4, 50.5, 0x9b9a96, 'concrete', top=(0x9b9a96, 'concrete')); G = face('n', 3783.4); rect(L, G, 3199.6, 3219.6, 41, 48.8, .05, 0x3c3f41); [rect(L, G, a, a + 4, 41.6, 46, .1, 0x8f979b, 'metal') for a in (3201.4, 3207.6, 3213.8)]

    # ================ the furniture hall and the orange front over the upper car park ================
    G = face('e', -3083.7); rect(L, G, -3789.4, -3717.2, 50.1, 50.9, .14, 0xe6e8e8, 'metal'); rect(L, G, -3786, -3718, 46.2, 50, .1, 0x1e2b2a, 'metal', o); band(L, G, -3784, -3722, 46.6, 48.6, 4); name(L, G, -3752, 48.8, 'AATRIUM', 1.1, WHI, .2); rect(L, G, -3786, -3718, 40.6, 44.6, .06, 0x33444a, 'glass'); [rect(L, G, x - .08, x + .08, 40.4, 44.8, .1, 0xb9bfc1, 'metal') for x in rng(-3786, -3718, 15)]
    for a in (-3772, -3738): L.box(G, a, 44, 7, .35, 2.4, 0xc2247d, 'metal', o=o); rect(L, G, a - 3, a + 3, 40.6, 43.8, .12, 0x162024, 'glass')
    G = face('s', 3789.4)
    rect(L, G, -3103, -3083.8, 46.6, 50.3, .06, 0xa39ca6, 'metal'); rect(L, G, -3098.4, -3088, 48.3, 50.1, .2, 0xc2247d, 'metal'); name(L, G, -3093.2, 48.65, 'AATRIUM', 1.05, WHI, .26); rect(L, G, -3101.8, -3084.2, 44, 47.6, .1, 0x2f3b42, 'glass'); [rect(L, G, x - .05, x + .05, 44, 47.6, .14, 0x9aa2a6, 'metal') for x in rng(-3101.8, -3084.2, 8)]
    rect(L, G, -3131, -3103.2, 43.6, 51.2, .06, 0xa8a5a9, 'metal', o); [rect(L, G, a, b, 45, 48.2, .12, 0x50656a, 'glass') for a, b in ((-3120.2, -3115.2), (-3114.6, -3112), (-3108.4, -3107.2))]; [rect(L, G, a, b, 47.4, 48.2, .16, 0xd8413a) for a, b in ((-3120.2, -3115.2), (-3114.6, -3112), (-3108.6, -3107))]; portal(L, G, -3106.4, -3103.4, 44, 48.2, 1.2); name(L, G, -3107.6, 49, 'OLYMPIC', .9, SRED, .2)
    for y in (51.8, 55.2, 58.7):  # the three rows of louvres hung out from the front
        rect(L, G, -3128.8, -3103.4, y, y + 1.4, .1, 0xa23a34, 'metal')
        for e in (.2, 1.2, 2.2, 3.2): q.poly([G[0](-3128.8, y + 1.45 - e * .1, e), G[0](-3103.4, y + 1.45 - e * .1, e), G[0](-3103.4, y + 1.2 - e * .1, e + .62), G[0](-3128.8, y + 1.2 - e * .1, e + .62)], (UP + N * .4) / 1.077, RED, 'metal')
        for x in rng(-3128.7, -3103.5, 10): L.bar(G[0](x, y + 1.3, .1), G[0](x, y + 1.0, 4), .07, ORA, 'metal')
        L.bar(G[0](-3128.8, y + 1.0, 4), G[0](-3103.4, y + 1.0, 4), .1, ORA, 'metal')
    G = face('s', 3789.4); rect(L, G, -3199, -3140, 57.7, 59.3, .1, ORA, 'metal'); band(L, G, -3174, -3140.4, 54.8, 57.6, 3.4)
    G = face('e', -3103.2); rect(L, G, -3781.4, -3777.4, 51.4, 60.8, .08, 0x26343a, 'glass'); [rect(L, G, -3781.4, -3777.4, y, y + .16, .12, 0xb9bfc1, 'metal') for y in (54.4, 57.6)]
    # ================ e-Selver and its link ================
    G = face('w', -3291.4); rect(L, G, 3863.6, 3900, 46.7, 51.4, .08, 0x9a5a48, 'metal', o); [rect(L, G, x - .04, x + .04, 42.6, 46.7, .06, 0xa9b0b6, 'metal') for x in rng(3864, 3899.6, 10)]; name(L, G, 3881.8, 48, 'E-SELVER', 2.1, WHI, .3)
    G = face('n', 3863.6); name(L, G, 3274.4, 48, 'E-SELVER', 1.7, SRED, .2); [rect(L, G, a, a + 3.4, 43.2, 46.6, .1, 0xa9b0b4, 'metal') for a in (3260, 3266, 3272, 3278)]; G = face('n', 3866); band(L, G, 3226, 3256.4, 44.4, 46.6, 3); G = face('s', 3900); [rect(L, G, a, a + 1.4, 49.4, 50.2, .06, 0x59666c, 'glass') for a in (-3288, -3274, -3262)]
    return L

def jarvepark():  # floor 0: about 200 places; the outline is the centre's own plan, rows, columns and lamps are a guess
    P = Polygon(xz(GAR)); I = 'inside'; L = LM('jarvepark', P, None); L.named = L.whole = 1; L.nocut = True; o, q = L.body, L.det; FLO, LIN, WAL, CEI, LIT = 0x6d6f71, 0xd9dbd8, 0xb7b9b6, 0x8d8f8e, 0xfdfdf4
    inn = Polygon(GAR); tris = shapely.constrained_delaunay_triangles(inn).geoms
    for t in tris:
        c = list(t.exterior.coords)[:3]; q.poly([JF(*p, FL + .02) for p in c], UP, FLO, I); o.poly([JF(*p, CE) for p in c], -UP, CEI, I)
    # walls: every edge but the two mouths
    def wall(a, b, y0=FL - .2, y1=CE):
        A0, B0 = JF(*a), JF(*b); d = (B0 - A0) / np.linalg.norm(B0 - A0); m = np.cross(d, UP); mid = (np.array(a) + b) / 2; k = JF(*mid) + m * .5; s, t = k @ U, k @ N; m = m if inn.contains(Point(s, t)) else -m; l = np.linalg.norm(B0 - A0)
        o.poly([A0 + UP * y0, B0 + UP * y0, B0 + UP * y1, A0 + UP * y1], m, WAL, I)
        if y0 < FL: q.poly([A0 + UP * FL + m * .03, B0 + UP * FL + m * .03, B0 + UP * (FL + .55) + m * .03, A0 + UP * (FL + .55) + m * .03], m, 0xe0b52a, I)
        return A0, d, m, l
    for i, (a, b) in enumerate(zip(GAR, GAR[1:] + GAR[:1])):
        if a == (-3114, 3837.6): wall(a, (-3114, 3844.7)); continue  # the ramp to the big car park comes in here
        if a == (-3190, 3851.6): wall((-3190, 3842.9), b); JF.box(o, -3190.6, -3189.8, 3842.6, 3843.4, FL - .3, CE, 0xc9cac6, I, skip='bt'); continue  # the mouth to the inner yard
        wall(a, b)
    # bays 2.5 m wide in double rows along s, lanes between them; a through lane from mouth to mouth along the south wall
    n = 0
    for s0, s1, rows in ((-3178, -3123, ((3790, 3795), (3811, 3806), (3801, 3806), (3827, 3822), (3817, 3822), (3843, 3838), (3833, 3838))), (-3112, -3083, ((3811, 3806), (3801, 3806), (3827, 3822), (3817, 3822), (3832.4, 3837.4))), (-3209, -3192, ((3790, 3795), (3811, 3806), (3801, 3806), (3827, 3822), (3817, 3822)))):
        for a, b in rows:
            if a < b and a < 3791: a, b = b, a
            k = int((s1 - s0) / 2.5); n += k; ln = lambda x0, x1, y0, y1: q.poly([JF(x0, y0, FL + .035), JF(x1, y0, FL + .035), JF(x1, y1, FL + .035), JF(x0, y1, FL + .035)], UP, LIN, I)
            for i in range(k + 1): x = s0 + 2.5 * i; ln(x - .05, x + .05, min(a, b), max(a, b))
            ln(s0, s0 + 2.5 * k, b - .05, b + .05)
        for t in (3806, 3822, 3838):
            if s0 < -3200 and t > 3830 or s0 > -3113 and t > 3830: continue
            for i in range(int((s1 - s0) / 7.5) + 1): x = s0 + 7.5 * i; JF.box(o, x - .25, x + .25, t - .25, t + .25, FL, CE, 0xdadbd7, I, skip='bt'); JF.box(q, x - .27, x + .27, t - .27, t + .27, FL + .1, FL + 1, 0x2a5fb0, I, skip='b', top=(0x2a5fb0, I))
    # lamp strips over the lanes, a lighter floor under them; pipes under the slab
    for t, a, b in ((3798, -3216, -3118), (3814, -3216, -3080), (3830, -3188, -3080), (3847.6, -3186, -3118)):
        for s in np.arange(a, b, 6.5):
            for d in (-1.3, 1.3): q.poly([JF(s, t + d - .17, CE - .07), JF(s + 3, t + d - .17, CE - .07), JF(s + 3, t + d + .17, CE - .07), JF(s, t + d + .17, CE - .07)], -UP, LIT, I)
        q.poly([JF(a - 2, t - 2.6, CE - .02), JF(b + 4, t - 2.6, CE - .02), JF(b + 4, t + 2.6, CE - .02), JF(a - 2, t + 2.6, CE - .02)], -UP, 0xa3a5a4, I); q.poly([JF(a - 2, t - 2.7, FL + .024), JF(b + 4, t - 2.7, FL + .024), JF(b + 4, t + 2.7, FL + .024), JF(a - 2, t + 2.7, FL + .024)], UP, 0x757779, I)
    for t, r, c in ((3803.6, .16, 0xb9362e), (3819.6, .28, 0xa9adaf), (3835.4, .16, 0xb9362e)): L.bar(JF(-3186, t, CE - .35), JF(-3078 if t < 3830 else -3118, t, CE - .35), r, c, I)
    # arrows on the lanes, the ways out
    def arrow(s, t, d): q.poly([JF(s - 1.2 * d, t - .12, FL + .04), JF(s + .4 * d, t - .12, FL + .04), JF(s + .4 * d, t + .12, FL + .04), JF(s - 1.2 * d, t + .12, FL + .04)], UP, LIN, I); q.tri(JF(s + .4 * d, t - .45, FL + .04), JF(s + .4 * d, t + .45, FL + .04), JF(s + 1.3 * d, t, FL + .04), UP, LIN, I)
    for s in (-3170, -3150, -3130): arrow(s, 3846.2, 1); arrow(s + 8, 3849.4, -1)
    for t, d in ((3798, 1), (3814, -1), (3830, 1)): [arrow(s, t, d) for s in (-3172, -3148, -3126, -3096)]
    def board(G, r, y, w, h, t, c, tc, th): rect(L, G, r - w / 2, r + w / 2, y, y + h, .06, c, I); label(q, lambda x, v: G[0](r + x, y + (h - th) / 2 + v, .1), G[1], t, th, tc, I)
    G = face('w', -3114.06); board(G, 3841, 41.9, 5.4, .9, 'VÄLJA', 0x1d7a3c, 0xffffff, .55); G = face('e', -3189.94); board(G, -3837, 41.9, 4, .9, 'VÄLJA', 0x1d7a3c, 0xffffff, .55)
    # the way up into the centre: glass doors, the green wall behind them with the name (photo of the house, October 2023)
    G = face('s', 3789.7); rect(L, G, -3171, -3155, FL, 43, .05, 0x2f5a34, I)
    for i in range(46): a = -3170.6 + (i * 7.31) % 15.2; y = FL + .1 + (i * 1.37) % 2.1; q.tri(G[0](a, y, .07), G[0](a + .9, y + .25, .07), G[0](a + .35, y + .85, .07), G[1], (0x3f7a3f, 0x24482a, 0x4f8f47)[i % 3], I)
    label(q, lambda x, v: G[0](-3163 + x, 41.55 + v, .12), G[1], 'JÄRVE KESKUS', .85, 0xffffff, I)
    for x in rng(-3171, -3155, 7): rect(L, G, x - .07, x + .07, FL, 43, .18, 0x23282a, I)
    for y in (FL + .02, 42.92): rect(L, G, -3171, -3155, y, y + .12, .18, 0x23282a, I)
    G = face('s', 3789.7); board(G, -3146, 41.6, 6, 1, 'SELVER', 0xf4f5f5, SRED, .7); board(G, -3183, 41.6, 4.4, 1, 'LIDL', 0x0a4ea2, 0xffe000, .7)
    print('places', n); return L
ALL = dict(jarve=jarve, jarvepark=jarvepark)
