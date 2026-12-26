"""The Rescue Board's fire engine, Scania P450 XT with the crew cab (2025 series), modelled for Tallinn Racing after Martin's photographs
(26 Dec 2026; second pass the same evening: a cab one can see into, a face with real openings, the rear laid out like the Scania P124 of Delémont that Martin
pointed to (Firefighter Vision's scan, CC BY-NC: looked at only, nothing taken from the file). The side view gives every length, scale from the 1.08 m tyre). No agency emblem (his decision): PÄÄSTE, 112, the flag and the stripes only.
   python3 -I scripts/models/rescue/scania.py  ->  scripts/models/raw/scania.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
ZF, ZR, R, TX = 2.5, -1.83, 0.54, 1.02
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
RED, WHITE, ORANGE, BLACK = (206, 22, 24), (238, 238, 236), (246, 146, 22), (16, 17, 19)
A = Atlas(-4.1, 3.9, 0.35, 3.05, 1.3, 250, RED)
for s in 'lr':
    # the rear body: three shutters with their frames and slats, a white line round the panel, the stripes leaning forward at the top
    S = [(-3.9, -2.62, 0.92, 2.32), (-2.58, -1.18, 1.32, 2.32), (-1.14, 0.54, 0.92, 2.32)]
    for z0, z1, y0, y1 in S:
        for y in np.arange(y0, y1, 0.035): A.line(s, [(z0, y), (z1, y)], (186, 17, 20), 0.007)
        A.line(s, [(z0, y0), (z0, y1), (z1, y1), (z1, y0), (z0, y0)], (30, 20, 20), 0.022)
    A.poly(s, [(-3.99, 2.36), (0.64, 2.36), (0.64, 2.42), (-3.99, 2.42)], WHITE)
    A.poly(s, [(0.58, 0.44), (0.64, 0.44), (0.64, 2.42), (0.58, 2.42)], WHITE); A.poly(s, [(-3.99, 0.44), (0.64, 0.44), (0.64, 0.5), (-3.99, 0.5)], WHITE)
    def stripe(z, y0, y1, col, w=0.23, k=0.27): A.poly(s, [(z, y0), (z + w, y0), (z + w - (y1 - y0) * -k * -1, y1), (z - (y1 - y0) * k, y1)], col)
    # stripes: the foot stands behind the head seen from the side (they lean towards the rear at the top)
    for z, col in [(-3.45, WHITE), (-2.42, WHITE), (-1.2, WHITE), (-0.86, WHITE), (-0.36, WHITE), (0.13, WHITE)]: stripe(z, 0.5, 1.2, col)
    stripe(-2.9, 0.5, 1.2, ORANGE); stripe(-3.13, 1.2, 1.68, ORANGE, 0.24)
    A.text(s, -2.05, 2.16, 'PÄÄSTE', 0.17, WHITE, FONT); A.text(s, -2.02, 1.93, '112', 0.15, WHITE, FONT)
    # the crew cab: door shuts, stripes under the rear door, words
    for L in ([(0.92, 1.12), (0.92, 2.76), (1.98, 2.76), (1.98, 1.62), (1.62, 1.14)], [(2.42, 2.78), (2.42, 1.62)], [(2.42, 2.78), (3.32, 2.78), (3.52, 1.95), (3.52, 1.22), (3.2, 1.2)]): A.line(s, L, (96, 9, 12), 0.014)
    A.line(s, [(2.05, 1.78), (2.42, 1.93), (3.5, 1.72)], (150, 13, 16), 0.02)
    for z, y0, y1, col in [(0.94, 1.14, 1.5, WHITE), (1.42, 1.14, 1.5, ORANGE), (1.86, 1.24, 1.5, WHITE), (2.24, 1.4, 1.52, WHITE)]: stripe(z, y0, y1, col, 0.22)
    stripe(1.16, 1.5, 1.98, ORANGE, 0.22)
    A.text(s, 3.09, 1.55, 'PÄÄSTE', 0.115, WHITE, FONT); A.text(s, 2.22, 2.6, '112', 0.14, WHITE, FONT); A.text(s, 1.62, 1.62, 'LILLEKÜLA', 0.065, WHITE, FONT)
    for i, c in enumerate([(0, 114, 206), (10, 10, 10), (250, 250, 250)]): A.poly(s, [(2.14, 2.48 - i * 0.037), (2.31, 2.48 - i * 0.037), (2.31, 2.443 - i * 0.037), (2.14, 2.443 - i * 0.037)], c)
A.text('f', -0.58, 1.165, 'P 450', 0.05, (226, 228, 230), FONT); A.text('f', -0.4, 1.165, 'XT', 0.05, ORANGE, FONT)
for sx in (-1, 1):
    A.poly('f', [(sx * 1.02, 0.58), (sx * 0.72, 0.58), (sx * 0.78, 0.86), (sx * 1.08, 0.86)], WHITE); A.poly('f', [(sx * 0.42, 0.58), (sx * 0.62, 0.58), (sx * 0.68, 0.72), (sx * 0.48, 0.72)], WHITE)
for sx in (-1, 1):
    # the rear: chevrons down both sides, a shutter between them
    for k in range(-3, 9):
        y = 0.5 + k * 0.32; A.poly('b', [(sx * 0.7, y + 0.5), (sx * 1.25, y - 0.05), (sx * 1.25, y + 0.11), (sx * 0.7, y + 0.66)], WHITE if k % 3 else ORANGE)
A.poly('b', [(-1.3, 2.36), (1.3, 2.36), (1.3, 3.05), (-1.3, 3.05)], RED); A.poly('b', [(-1.3, 0.35), (1.3, 0.35), (1.3, 0.5), (-1.3, 0.5)], RED); A.poly('b', [(-0.7, 0.5), (0.7, 0.5), (0.7, 2.36), (-0.7, 2.36)], RED)
for y in np.arange(1.05, 2.28, 0.035): A.line('b', [(-0.66, y), (0.66, y)], (186, 17, 20), 0.007)
A.line('b', [(-0.66, 1.02), (-0.66, 2.3), (0.66, 2.3), (0.66, 1.02), (-0.66, 1.02)], (30, 20, 20), 0.022); A.text('b', 0, 1.95, 'PÄÄSTE', 0.17, WHITE, FONT); A.text('b', 0, 1.68, '112', 0.15, WHITE, FONT)
os.makedirs('/tmp/resc', exist_ok=True); A.save('/tmp/resc/scania.png')

O = Out()
O.mat('livery', (255, 255, 255), 0.05, 0.3, tex='/tmp/resc/scania.png'); O.mat('glass', (20, 28, 32), 0.4, 0.05, alpha=0.5); O.mat('lens', (228, 236, 240), 0.2, 0.03, alpha=0.25); O.mat('cabin', (42, 44, 48), 0, 0.9); O.mat('seat', (30, 32, 36), 0, 0.95); O.mat('yellow', (240, 190, 20), 0.05, 0.5); O.mat('black', (20, 21, 23), 0.1, 0.7); O.mat('visor', (12, 13, 15), 0.3, 0.25)
O.mat('alu', (188, 192, 196), 0.45, 0.45); O.mat('chrome', (222, 224, 227), 0.55, 0.2); O.mat('steel', (120, 123, 127), 0.8, 0.4); O.mat('lampglass', (214, 224, 232), 0.5, 0.08); O.mat('lampred', (150, 8, 12), 0.1, 0.2, emissive=[0.12, 0, 0]); O.mat('helmet', (20, 70, 190), 0.1, 0.25); O.mat('amber', (240, 130, 10), 0.1, 0.25)
O.mat('blue', (20, 60, 210), 0.2, 0.12, emissive=[0.0, 0.02, 0.25]); O.mat('tyre', (20, 20, 21), 0, 0.95); O.mat('rim', (150, 152, 155), 0.7, 0.4); O.mat('hub', (46, 48, 52), 0.5, 0.5); O.mat('dark', (8, 8, 9), 0, 1)

# ---- cab: a shell with window openings, lined dark inside
LV = [(1.0, 1.21, 0.69, 3.56, 0.24, 0.05, 0.09), (1.15, 1.25, 0.69, 3.63, 0.25, 0.05, 0.1), (1.5, 1.255, 0.69, 3.65, 0.26, 0.05, 0.1), (1.88, 1.25, 0.69, 3.6, 0.26, 0.05, 0.1), (2.2, 1.23, 0.69, 3.51, 0.25, 0.05, 0.1), (2.66, 1.19, 0.69, 3.36, 0.24, 0.05, 0.1), (2.8, 1.16, 0.7, 3.3, 0.24, 0.06, 0.1), (2.88, 1.11, 0.74, 3.2, 0.24, 0.1, 0.09), (2.925, 1.0, 0.85, 3.02, 0.24, 0.16, 0.07), (2.94, 0.8, 1.05, 2.8, 0.24, 0.2, 0.05)]
LW = [(0.52, 1.18, 3.02, 3.64, 0.24, 0.02, 0.08), (0.56, 1.22, 3.02, 3.7, 0.26, 0.02, 0.09), (0.86, 1.25, 3.02, 3.74, 0.28, 0.02, 0.1), (0.93, 1.24, 3.02, 3.7, 0.27, 0.02, 0.1), (1.12, 1.23, 3.02, 3.62, 0.25, 0.02, 0.1)]
less = lambda L, d: tower([(y, hw - d, z0 + d, z1 - d, rf, rb, bu) for y, hw, z0, z1, rf, rb, bu in L])
cab0, low0 = tower(LV), tower(LW); face0 = join(cab0, low0)
arch = lambda z, r: [cyl('x', [s * 1.05, R + 0.03, z], r, 0.72, 48) for s in (-1, 1)]
room = both(less(LV, 0.05), box(-3, 3, 1.3, 2.87, 0, 5)); deep, deeplow = less(LV, 0.07), less(LW, 0.08)
WIND = rpoly([(-1.09, 1.94), (1.09, 1.94), (1.03, 2.7), (-1.03, 2.7)], 0.07); REARW = rpoly([(1.06, 1.94), (1.9, 1.94), (1.9, 2.68), (1.06, 2.68)], 0.07); DOORW = rpoly([(2.5, 1.98), (2.86, 1.96), (3.3, 1.88), (3.18, 2.68), (2.5, 2.68)], 0.06)
hole = [prism(WIND, 'f', 2.9, 4.2)] + [prism(q, 'l', a, a + 1) for q in (REARW, DOORW) for a in (0.6, -1.6)]
rim = [prism(rpoly([(-1.17, 1.84), (-0.55, 1.8), (0.55, 1.8), (1.17, 1.84), (1.1, 2.78), (-1.1, 2.78)], 0.05), 'f', 3.0, 4.2)] + [prism(q.buffer(0.03), 'l', a, a + 1) for q in (REARW, DOORW) for a in (0.6, -1.6)]
# openings of the face, (x, y)
SIDEV = lambda s: rpoly([(s * 0.63, 1.47), (s * 1.1, 1.43), (s * 1.12, 1.66), (s * 0.74, 1.62)], 0.02)
MOUTH = rpoly([(-0.64, 1.2), (0.6, 1.2), (0.64, 1.38), (-0.68, 1.38)], 0.025); WINCH = rpoly([(-0.66, 0.84), (0.66, 0.84), (0.68, 1.09), (-0.68, 1.09)], 0.03)
HEAD = lambda s: rpoly([(s * 0.74, 0.79), (s * 1.17, 0.82), (s * 1.17, 1.06), (s * 0.78, 1.05)], 0.03)
bay = lambda q, back: cut(prism(q, 'f', 3.0, 4.2), back)
shell = cut(cab0, room, *hole, *arch(ZF, 0.7), *[box(s * 0.98 - 0.4, s * 0.98 + 0.4, 0.8, 1.13, 0.5, 1.95) for s in (-1, 1)], bay(MOUTH, deep), bay(WINCH, deep), *[bay(SIDEV(s), deep) for s in (-1, 1)], *[bay(HEAD(s), deep) for s in (-1, 1)])
low = cut(low0, *arch(ZF, 0.7), bay(WINCH, deeplow), *[bay(HEAD(s), deeplow) for s in (-1, 1)])
frame = shell
O.add(cut(shell, *rim), 'livery', uv=A); O.add(low, 'livery', uv=A)
for q in rim: O.add(both(shell, q), 'black')
lining = cut(both(less(LV, 0.068), box(-3, 3, 1.318, 2.852, 0, 5)), *hole); lining.invert(); O.add(lining, 'cabin')
glassy = less(LV, 0.018); O.add(panel(glassy, WIND.buffer(0.01), 'f', 0.0, 0.06), 'glass', deg=60)
for s in 'lr':
    for q in (REARW, DOORW): O.add(panel(glassy, q.buffer(0.01), s, 0.0, 0.08), 'glass', deg=60)
# what stands in the cab: dash, wheel, two seats in front, a bench of four behind, yellow grab rails, a blue helmet on the dash
O.add(box(-1.1, 1.1, 1.5, 1.93, 3.02, 3.4, 0.06), 'seat'); O.add(box(0.28, 0.98, 1.6, 1.98, 2.9, 3.1, 0.05), 'black')
wh = trimesh.creation.torus(0.23, 0.02, major_sections=40, minor_sections=10); wh.apply_transform(trimesh.transformations.rotation_matrix(math.radians(28), [1, 0, 0])); wh.apply_translation([0.62, 2.03, 2.74]); O.add(wh, 'black'); O.add(tube([[0.62, 2.03, 2.74], [0.62, 1.8, 2.95]], 0.03), 'black'); O.add(tube([[0.4, 2.03, 2.74], [0.84, 2.03, 2.74]], 0.018), 'black')
def seat(x, z): O.add(box(x - 0.24, x + 0.24, 1.42, 1.62, z - 0.05, z + 0.42, 0.05), 'seat'); O.add(box(x - 0.24, x + 0.24, 1.6, 2.2, z - 0.14, z, 0.05), 'seat'); O.add(box(x - 0.13, x + 0.13, 2.22, 2.42, z - 0.13, z - 0.03, 0.04), 'seat')
for x in (0.62, -0.62): seat(x, 2.1)
for x in (-0.84, -0.28, 0.28, 0.84): seat(x, 0.95)
for s in (-1, 1): O.add(tube([[s * 1.08, 1.98, 1.78], [s * 1.08, 2.5, 1.78], [s * 1.0, 2.6, 1.74]], 0.018), 'yellow')
hm = trimesh.creation.icosphere(subdivisions=3, radius=0.14); hm.apply_scale([0.9, 0.85, 1.1]); hm.apply_translation([-0.62, 2.0, 3.12]); O.add(hm, 'helmet', deg=60)
# red lip round the arch
for s in (-1, 1):
    ring = lathe([[s * 1.2, 0.68], [s * 1.2, 0.77], [s * 1.275, 0.76], [s * 1.285, 0.7], [s * 1.27, 0.68]], 72); ring.apply_translation([0, R + 0.03, ZF])
    O.add(cut(ring, box(-2, 2, -1, 0.78, 1, 4)), 'livery', uv=A)
    # behind the arch: the red locker and the steps; ahead of it the step in the bumper
    O.add(box(s * 1.22 - 0.42 if s > 0 else -1.22, 1.22 if s > 0 else -0.8, 0.5, 1.1, 0.7, 1.2, 0.03), 'livery', uv=A)
    O.add(box(min(s * 1.2, s * 0.8), max(s * 1.2, s * 0.8), 0.48, 1.1, 1.22, 1.78, 0.02), 'livery', uv=A)
    for y in (0.56, 0.86): O.add(box(min(s * 1.235, s * 0.9), max(s * 1.235, s * 0.9), y, y + 0.05, 1.26, 1.74, 0.012), 'alu')
    for y in (0.62, 0.98): O.add(box(min(s * 1.26, s * 1.0), max(s * 1.26, s * 1.0), y, y + 0.045, 3.2, 3.46, 0.012), 'alu')
O.add(box(-1.0, 1.0, 0.36, 0.54, 3.0, 3.66, 0.05), 'black') # the skid plate under the bumper
# the face: every opening has its dark back, slats or a mesh in front of it
for q, k in ((MOUTH, deep), (WINCH, join(deep, deeplow)), (SIDEV(1), deep), (SIDEV(-1), deep)): O.add(panel(k, q.buffer(0.01), 'f', 0.002, 0.08), 'dark')
def strip(skin, side, pts, off, r=0.007, mat='black', n=8): q = onto(skin, side, pts, off); O.add(tube(list(q), r, 6), mat) if len(q) > 1 else None
lin = lambda a, b, n=9: [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
for y in np.arange(1.225, 1.37, 0.028): strip(cab0, 'f', lin((-0.65, y), (0.62, y)), -0.018)
for x in np.arange(-0.6, 0.6, 0.075): strip(cab0, 'f', [(x, 1.205), (x + 0.03, 1.375)], -0.024, 0.005)
for s in (-1, 1):
    for y in (1.49, 1.525, 1.56, 1.595): strip(cab0, 'f', lin((s * 0.68, y), (s * 1.1, y - 0.01), 5), -0.02)
    # the upper lamps, the strobes of the face
    O.add(panel(cab0, rpoly([(s * 0.76, 1.63), (s * 1.12, 1.67), (s * 1.12, 1.79), (s * 0.82, 1.71)], 0.012), 'f', 0.007, 0.03), 'chrome'); O.add(panel(cab0, rpoly([(s * 0.8, 1.65), (s * 1.1, 1.685), (s * 1.1, 1.76), (s * 0.85, 1.7)], 0.01), 'f', 0.014, 0.03), 'lampglass')
    for y in (1.4, 1.17):
        O.add(panel(cab0, rpoly([(s * 0.76, y - 0.028), (s * 0.9, y - 0.028), (s * 0.9, y + 0.028), (s * 0.76, y + 0.028)], 0.012), 'f', 0.01, 0.03), 'black'); O.add(panel(cab0, rpoly([(s * 0.775, y - 0.017), (s * 0.885, y - 0.017), (s * 0.885, y + 0.017), (s * 0.775, y + 0.017)], 0.008), 'f', 0.018, 0.03), 'blue')
    # the headlamp: chrome bowl, two lenses, amber, a clear cover and the guard of bars
    O.add(panel(join(deep, deeplow), HEAD(s).buffer(0.01), 'f', 0.003, 0.05), 'chrome')
    for x, q in ((0.87, 0.07), (1.03, 0.06)):
        c = onto(join(deep, deeplow), 'f', [(s * x, 0.93)], 0.02)[0]; O.add(cyl('z', c + [0, 0, 0.012], q, 0.05, 28), 'steel'); O.add(cyl('z', c + [0, 0, 0.035], q * 0.78, 0.03, 28), 'lampglass')
    O.add(panel(join(deep, deeplow), rpoly([(s * 1.1, 0.84), (s * 1.165, 0.845), (s * 1.165, 1.05), (s * 1.1, 1.05)], 0.01), 'f', 0.03, 0.03), 'amber'); O.add(panel(face0, HEAD(s), 'f', 0.002, 0.05), 'lens', deg=60)
    for y in (0.82, 0.885, 0.95, 1.015): strip(face0, 'f', lin((s * 0.74, y), (s * 1.21, y + 0.01), 6), 0.05, 0.006)
    for x in (0.78, 0.88, 0.98, 1.08, 1.18): strip(face0, 'f', [(s * x, 0.8), (s * x, 0.93), (s * x, 1.05)], 0.05, 0.006)
    # round lamps on the winch, fog lamp in the bumper
    O.add(cyl('z', [s * 0.4, 0.86, 3.87], 0.095, 0.1, 28), 'black'); O.add(cyl('z', [s * 0.4, 0.86, 3.925], 0.075, 0.02, 28), 'lampglass'); c = onto(low0, 'f', [(s * 0.68, 0.71)], 0.0)[0]; O.add(cyl('z', c, 0.04, 0.05, 20), 'chrome')
    # wipers
    strip(cab0, 'f', lin((0.5 + s * 0.48 - 0.35, 1.925), (0.5 + s * 0.48 + 0.33, 1.965), 8) if s > 0 else lin((-0.75, 1.925), (-0.05, 1.965), 8), 0.02, 0.012); strip(cab0, 'f', [(-0.38 + 0.48 * (s + 1), 1.84), (-0.4 + 0.48 * (s + 1), 1.9), (-0.42 + 0.48 * (s + 1), 1.945)], 0.024, 0.014)
O.add(box(-0.52, 0.52, 0.86, 0.97, 3.62, 3.86, 0.03), 'black'); cv = trimesh.creation.icosphere(subdivisions=3, radius=1); cv.apply_scale([0.36, 0.1, 0.15]); cv.apply_translation([0, 1.01, 3.76]); O.add(cv, 'black', deg=60)
O.add(tube([[-0.5, 0.95, 3.88], [0.5, 0.95, 3.88]], 0.018), 'steel'); hk = trimesh.creation.torus(0.04, 0.012, major_sections=20, minor_sections=8); hk.apply_translation([-0.2, 0.9, 3.9]); O.add(hk, 'yellow')
# the letters in chrome, the black line under their panel
for q in glyphs('SCANIA', 0.125, FONT, 0, 1.66): O.add(both(prism(q, 'f', 3.0, 4.2), cut(tower([(y, hw + 0.018, z0, z1 + 0.018, rf, rb, bu) for y, hw, z0, z1, rf, rb, bu in LV]), cab0)), 'chrome', deg=30)
for s in (-1, 1): strip(cab0, 'f', [(s * 0.76, 1.79), (s * 0.7, 1.66), (s * 0.6, 1.5), (s * 0.54, 1.46), (0, 1.455)], 0.003, 0.011)
for s in 'lr':
    sg = 1 if s == 'l' else -1
    # door handles in dark cups, the black strip under the door window, the door's shuts as grooves
    for z, y in ((1.22, 1.4), (2.52, 1.56)):
        O.add(panel(cab0, rpoly([(z, y), (z + 0.21, y), (z + 0.17, y + 0.2), (z - 0.02, y + 0.2)], 0.025), s, 0.006, 0.05), 'black'); O.add(tube(list(onto(cab0, s, [(z + 0.06, y + 0.03), (z + 0.05, y + 0.17)], 0.02)), 0.016), 'visor')
    strip(cab0, s, lin((2.44, 1.955), (3.36, 1.84), 8), 0.004, 0.013); strip(cab0, s, lin((1.0, 1.915), (1.95, 1.915), 6), 0.004, 0.013); O.add(panel(cab0, rpoly([(3.42, 1.42), (3.45, 1.42), (3.45, 1.56), (3.42, 1.56)], 0.01), s, 0.012, 0.03), 'lampglass')
    # mirrors: two ribbed housings on an arm, the kerb mirror above the door
    x = lambda a, b: (min(sg * a, sg * b), max(sg * a, sg * b))
    O.add(tube([[sg * 1.2, 1.93, 3.2], [sg * 1.34, 1.98, 3.26], [sg * 1.38, 2.1, 3.27]], 0.035), 'black'); O.add(tube([[sg * 1.15, 2.72, 3.1], [sg * 1.32, 2.7, 3.22], [sg * 1.38, 2.58, 3.27]], 0.03), 'black')
    O.add(box(*x(1.27, 1.51), 2.02, 2.42, 3.19, 3.36, 0.05), 'black'); O.add(box(*x(1.28, 1.5), 2.45, 2.66, 3.19, 3.35, 0.05), 'black')
    for y in (2.1, 2.16, 2.22, 2.28, 2.34, 2.51, 2.57): O.add(box(*x(1.275, 1.505), y, y + 0.012, 3.2, 3.368, 0.004), 'visor')
    O.add(box(*x(1.3, 1.485), 2.06, 2.38, 3.182, 3.192), 'lampglass'); O.add(box(*x(1.305, 1.48), 2.48, 2.63, 3.182, 3.192), 'lampglass')
    O.add(box(*x(1.17, 1.4), 2.62, 2.7, 2.72, 3.0, 0.035), 'black')
O.add(tube([[-0.55, 2.74, 3.42], [-0.62, 2.66, 3.62]], 0.02), 'black'); O.add(box(-0.76, -0.48, 2.58, 2.68, 3.58, 3.7, 0.035), 'black')
for s in (-1, 1): # the folding steps under the bumper and behind the arch
    for z in (3.12, 1.3): O.add(tube([[s * 0.98, 0.52, z], [s * 1.0, 0.26, z], [s * 1.0, 0.26, z + 0.36], [s * 0.98, 0.52, z + 0.36]], 0.022), 'black'); O.add(box(s * 1.0 - 0.07, s * 1.0 + 0.07, 0.245, 0.27, z, z + 0.36), 'black')
# the sun visor with the blue LEDs, horns and searchlight on the roof
vis = cut(tower([(2.68, 1.13, 3.0, 3.56, 0.22, 0.02, 0.1), (2.83, 1.11, 3.0, 3.6, 0.22, 0.02, 0.1), (2.9, 1.06, 3.0, 3.52, 0.2, 0.02, 0.1)]), box(-0.98, 0.98, 2.5, 2.8, 2.9, 3.44), box(-2, 2, 2.5, 3.2, 2.5, 3.1))
O.add(vis, 'visor')
LIGHTS = []
for x in (-0.9, -0.66, -0.42, 0.42, 0.66, 0.9):
    O.add(panel(vis, rpoly([(x - 0.075, 2.79), (x + 0.075, 2.79), (x + 0.075, 2.84), (x - 0.075, 2.84)], 0.012), 'f', 0.012, 0.03), 'blue')
for s in (-1, 1):
    O.add(tube([[s * 0.35, 3.0, 2.3], [s * 0.35, 3.0, 2.9]], 0.022), 'black'); O.add(cyl('z', [s * 0.35, 3.0, 2.98], 0.03, 0.2, 20, 0.08), 'alu')
O.add(box(-0.45, 0.45, 2.92, 2.98, 2.2, 2.4, 0.02), 'black'); O.add(cyl('z', [-0.75, 3.02, 2.5], 0.09, 0.12, 24), 'alu'); O.add(cyl('z', [-0.75, 3.02, 2.565], 0.08, 0.02, 24), 'lampglass'); O.add(tube([[0.7, 2.92, 1.4], [0.7, 3.6, 1.25]], 0.006), 'black')
# ---- frame and what hangs under it
O.add(box(-0.5, 0.5, 0.5, 0.95, -3.9, 3.0, 0.02), 'dark'); O.add(box(-0.9, 0.9, 0.62, 1.0, 0.3, 2.9), 'dark')
for z in (ZF, ZR): O.add(cyl('x', [0, R, z], 0.11, 1.8, 20), 'dark'); O.add(trimesh.creation.icosphere(subdivisions=2, radius=0.2).apply_translation([0.1, R, z]), 'dark')
# ---- the rear body
body = box(-1.25, 1.25, 0.44, 2.5, -3.99, 0.64, 0.025)
body = cut(body, *arch(ZR, 0.68)); O.add(body, 'livery', uv=A)
for s in (-1, 1):
    for z0, z1, y in [(-3.86, -2.66, 0.95), (-2.54, -1.22, 1.35), (-1.1, 0.5, 0.95)]:
        O.add(tube([[s * 1.285, y, z0], [s * 1.285, y, z1]], 0.016, 8), 'alu')
        for z in (z0 + 0.05, (z0 + z1) / 2, z1 - 0.05): O.add(box(min(s * 1.24, s * 1.3), max(s * 1.24, s * 1.3), y - 0.03, y + 0.03, z - 0.025, z + 0.025), 'black')
    for z in (-3.25, -1.68, -0.1): O.add(box(min(s * 1.24, s * 1.275), max(s * 1.24, s * 1.275), 2.43, 2.485, z - 0.13, z + 0.13, 0.01), 'lampglass')
    for z in (-3.85, 0.5): O.add(box(min(s * 1.24, s * 1.275), max(s * 1.24, s * 1.275), 2.43, 2.485, z - 0.07, z + 0.07, 0.01), 'blue')
    for z in (-3.9, -2.6, -0.9, 0.55): O.add(box(min(s * 1.24, s * 1.262), max(s * 1.24, s * 1.262), 0.62, 0.68, z - 0.04, z + 0.04), 'amber')
    O.add(box(s * 1.02 - 0.17, s * 1.02 + 0.17, 0.2, 0.62, ZR - 0.76, ZR - 0.745), 'black') # mud flap
    # tail lamps, blue corner lamps
    O.add(box(min(s * 1.05, s * 1.23), max(s * 1.05, s * 1.23), 0.66, 1.24, -4.03, -3.97, 0.015), 'alu')
    for y0, y1, mt in ((0.69, 0.85, 'lampglass'), (0.87, 1.03, 'lampred'), (1.05, 1.21, 'amber')): O.add(box(min(s * 1.075, s * 1.205), max(s * 1.075, s * 1.205), y0, y1, -4.05, -4.0, 0.015), mt)
    O.add(box(min(s * 0.3, s * 0.52), max(s * 0.3, s * 0.52), 2.36, 2.44, -4.04, -3.98, 0.012), 'lampglass'); O.add(tube([[s * 0.6, 0.62, -4.0], [s * 0.6, 0.66, -4.08], [s * 0.6, 0.98, -4.08], [s * 0.6, 1.02, -4.0]], 0.016), 'yellow')
    O.add(box(min(s * 0.98, s * 1.2), max(s * 0.98, s * 1.2), 2.34, 2.42, -4.02, -3.98, 0.012), 'blue')
O.add(box(-1.22, 1.22, 0.42, 0.58, -4.1, -3.95, 0.02), 'black'); O.add(box(-0.62, 0.62, 0.985, 1.02, -4.03, -3.98, 0.01), 'alu')
for x in (-0.99, -0.73): O.add(tube([[x, 0.6, -4.07], [x, 2.62, -4.07], [x, 2.78, -3.96]], 0.02), 'alu')  # the ladder to the roof
for y in np.arange(0.72, 2.6, 0.27): O.add(tube([[-0.99, y, -4.07], [-0.73, y, -4.07]], 0.014, 8), 'alu')
for y in (0.8, 2.3):
    for x in (-0.99, -0.73): O.add(box(x - 0.02, x + 0.02, y - 0.03, y + 0.03, -4.07, -3.98), 'steel')
# the light mast on the other corner, its lamps folded on the roof
O.add(tube([[0.86, 1.3, -4.06], [0.86, 2.7, -4.06]], 0.035), 'steel'); O.add(tube([[0.86, 1.3, -4.06], [0.86, 1.95, -4.06]], 0.046), 'steel')
for y in (1.34, 1.95, 2.4): O.add(box(0.8, 0.92, y - 0.03, y + 0.03, -4.09, -3.98, 0.01), 'black')
for x in (0.62, 0.98): O.add(box(x - 0.13, x + 0.13, 2.7, 2.86, -4.0, -3.88, 0.02), 'black'); O.add(box(x - 0.11, x + 0.11, 2.72, 2.84, -4.012, -3.99), 'lampglass')
O.add(cyl('z', [0, 0.5, -4.14], 0.05, 0.1, 20), 'steel')
# the roof: rail, two chequer-plate lockers, the ladder on its rack
O.add(cut(box(-1.2, 1.2, 2.5, 2.6, -3.9, 0.55, 0.01), box(-1.15, 1.15, 2.4, 2.7, -3.85, 0.5)), 'alu')
for x0, x1, y0, y1, z0, z1 in ((-1.1, -0.4, 2.72, 3.06, -3.6, -0.7), (0.62, 1.12, 2.6, 2.9, -3.4, -1.3)):
    O.add(box(x0, x1, y0, y1, z0, z1, 0.015), 'alu'); O.add(box(x0 - 0.02, x1 + 0.02, y1 + 0.004, y1 + 0.06, z0 - 0.02, z1 + 0.02, 0.012), 'alu')  # box and lid
    for z in np.arange(z0 + 0.15, z1, 0.42):
        for x in (x0 - 0.008, x1 + 0.008): O.add(box(x - 0.012, x + 0.012, y0 + 0.03, y1 - 0.02, z - 0.02, z + 0.02), 'steel')
for y in (2.68, 2.74):
    for x in (-0.25, 0.2): O.add(box(x - 0.02, x + 0.02, y, y + 0.05, -3.8, 0.3), 'alu')
for z in np.arange(-3.7, 0.3, 0.32): O.add(tube([[-0.25, 2.73, z], [0.2, 2.73, z]], 0.014, 8), 'alu')
for z in (-3.3, -1.0): O.add(box(-1.1, 1.1, 2.6, 2.66, z - 0.03, z + 0.03), 'alu')
O.add(box(0.5, 1.0, 2.55, 2.95, 0.05, 0.5, 0.06), 'black')
# ---- wheels: single tyres in front, twins behind
def wheel(s, rear):
    g = []; w = 0.17; P = [[-w, 0.31], [-w - 0.012, 0.42], [-w, 0.5], [-w + 0.03, R - 0.012], [-w + 0.055, R], [w - 0.055, R], [w - 0.03, R - 0.012], [w, 0.5], [w + 0.012, 0.42], [w, 0.31]]
    tyres = [0.0] if not rear else [0.0, -0.34]
    for d in tyres:
        t = lathe([[s * (x + d), r] for x, r in P], 64)
        for a in np.arange(0, 360, 12):
            for sx in (-0.085, 0.085):
                b = box(s * (d + sx) - 0.035, s * (d + sx) + 0.035, R - 0.02, R + 0.009, -0.028, 0.028); b.apply_transform(trimesh.transformations.rotation_matrix(math.radians(a + (6 if sx > 0 else 0)), [1, 0, 0])); g.append((b, 'tyre'))
        g.append((t, 'tyre'))
        dish = [[0.15, 0.315], [0.165, 0.3], [0.13, 0.29], [0.1, 0.27], [0.055, 0.2], [0.05, 0.1], [0.02, 0.1], [0.02, 0.31]] if not rear else [[0.15, 0.315], [0.165, 0.3], [0.12, 0.285], [-0.02, 0.26], [-0.06, 0.2], [-0.06, 0.1], [-0.1, 0.1], [-0.1, 0.31]]
        g.append((lathe([[s * (x + d), r] for x, r in dish], 64), 'rim'))
    face = 0.055 if not rear else -0.06
    for k in range(10):
        a = 2 * math.pi * k / 10; y, z = 0.225 * math.cos(a), 0.225 * math.sin(a); xh = face + (0.03 if not rear else 0.02)
        g.append((cyl('x', [s * (xh + 0.005), y * 1.05, z * 1.05], 0.03, 0.05, 14), 'dark')); a += math.pi / 10
        g.append((cyl('x', [s * (face + 0.025), 0.165 * math.cos(a), 0.165 * math.sin(a)], 0.017, 0.045, 8), 'hub'))
    g.append((cyl('x', [s * (face + (0.045 if not rear else 0.07)), 0, 0], 0.125, 0.12 if not rear else 0.18, 32, None), 'hub'))
    return g
orig = {}
for i, (s, z) in enumerate([(1, ZF), (-1, ZF), (1, ZR), (-1, ZR)]):
    n = f'wheel_{i}'; orig[n] = [s * TX, R, z]
    by = {}
    for m, mat in wheel(s, i > 1): by.setdefault(mat, []).append(m)
    for mat, L in by.items(): m = trimesh.util.concatenate(L); m.apply_translation(orig[n]); O.add(m, mat, n)
O.write('scripts/models/raw/scania.glb', orig); T = O.tris(); print({k: sum(v.values()) for k, v in T.items()}, T['body'])
