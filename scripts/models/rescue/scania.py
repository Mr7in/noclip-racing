"""The Rescue Board's fire engine, Scania P450 XT with the crew cab (2025 series), modelled for Tallinn Racing after Martin's photographs
(26 Dec 2026; the side view gives every length, scale from the 1.08 m tyre). No agency emblem (his decision): PÄÄSTE, 112, the flag and the stripes only.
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
    A.text(s, 3.02, 1.56, 'PÄÄSTE', 0.135, WHITE, FONT); A.text(s, 2.22, 2.6, '112', 0.14, WHITE, FONT); A.text(s, 1.62, 1.62, 'LILLEKÜLA', 0.065, WHITE, FONT)
    for i, c in enumerate([(0, 114, 206), (10, 10, 10), (250, 250, 250)]): A.poly(s, [(2.14, 2.48 - i * 0.037), (2.31, 2.48 - i * 0.037), (2.31, 2.443 - i * 0.037), (2.14, 2.443 - i * 0.037)], c)
A.text('f', 0, 1.63, 'SCANIA', 0.135, (226, 228, 230), FONT); A.text('f', -0.72, 1.17, 'P 450', 0.05, (226, 228, 230), FONT); A.text('f', -0.52, 1.17, 'XT', 0.05, ORANGE, FONT)
for sx in (-1, 1):
    A.poly('f', [(sx * 1.02, 0.58), (sx * 0.72, 0.58), (sx * 0.78, 0.86), (sx * 1.08, 0.86)], WHITE); A.poly('f', [(sx * 0.42, 0.58), (sx * 0.62, 0.58), (sx * 0.68, 0.72), (sx * 0.48, 0.72)], WHITE)
    for k in range(5): A.poly('b', [(sx * (0.2 + k * 0.24), 0.5), (sx * (0.32 + k * 0.24), 0.5), (sx * (0.52 + k * 0.24), 1.0), (sx * (0.4 + k * 0.24), 1.0)], WHITE if k != 2 else ORANGE)
for y in np.arange(1.05, 2.3, 0.035): A.line('b', [(-0.75, y), (0.75, y)], (186, 17, 20), 0.007)
A.line('b', [(-0.75, 1.05), (-0.75, 2.3), (0.75, 2.3), (0.75, 1.05), (-0.75, 1.05)], (30, 20, 20), 0.022); A.text('b', 0, 1.95, 'PÄÄSTE', 0.17, WHITE, FONT); A.text('b', 0, 1.68, '112', 0.15, WHITE, FONT)
os.makedirs('/tmp/resc', exist_ok=True); A.save('/tmp/resc/scania.png')

O = Out()
O.mat('livery', (255, 255, 255), 0.05, 0.3, tex='/tmp/resc/scania.png'); O.mat('glass', (14, 20, 26), 0.6, 0.06); O.mat('black', (20, 21, 23), 0.1, 0.7); O.mat('visor', (12, 13, 15), 0.3, 0.25)
O.mat('alu', (196, 199, 203), 0.75, 0.42); O.mat('steel', (120, 123, 127), 0.8, 0.4); O.mat('lampglass', (214, 224, 232), 0.5, 0.08); O.mat('lampred', (150, 8, 12), 0.1, 0.2, emissive=[0.12, 0, 0]); O.mat('amber', (240, 130, 10), 0.1, 0.25)
O.mat('blue', (20, 60, 210), 0.2, 0.12, emissive=[0.0, 0.02, 0.25]); O.mat('tyre', (20, 20, 21), 0, 0.95); O.mat('rim', (150, 152, 155), 0.7, 0.4); O.mat('hub', (46, 48, 52), 0.5, 0.5); O.mat('dark', (8, 8, 9), 0, 1)

# ---- cab
cab = tower([(1.0, 1.21, 0.69, 3.56, 0.24, 0.05, 0.09), (1.15, 1.25, 0.69, 3.63, 0.25, 0.05, 0.1), (1.5, 1.255, 0.69, 3.65, 0.26, 0.05, 0.1), (1.88, 1.25, 0.69, 3.6, 0.26, 0.05, 0.1), (2.2, 1.23, 0.69, 3.51, 0.25, 0.05, 0.1), (2.66, 1.19, 0.69, 3.36, 0.24, 0.05, 0.1), (2.8, 1.16, 0.7, 3.3, 0.24, 0.06, 0.1), (2.88, 1.11, 0.74, 3.2, 0.24, 0.1, 0.09), (2.925, 1.0, 0.85, 3.02, 0.24, 0.16, 0.07), (2.94, 0.8, 1.05, 2.8, 0.24, 0.2, 0.05)])
low = tower([(0.52, 1.18, 3.02, 3.64, 0.24, 0.02, 0.08), (0.56, 1.22, 3.02, 3.7, 0.26, 0.02, 0.09), (0.86, 1.25, 3.02, 3.74, 0.28, 0.02, 0.1), (0.93, 1.24, 3.02, 3.7, 0.27, 0.02, 0.1), (1.12, 1.23, 3.02, 3.62, 0.25, 0.02, 0.1)])
arch = lambda z, r: [cyl('x', [s * 1.05, R + 0.03, z], r, 0.72, 48) for s in (-1, 1)]
cab = cut(cab, *arch(ZF, 0.7), *[box(s * 0.98 - 0.4, s * 0.98 + 0.4, 0.8, 1.13, 0.5, 1.95) for s in (-1, 1)])
low = cut(low, *arch(ZF, 0.7))
O.add(cab, 'livery', uv=A); O.add(low, 'livery', uv=A)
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
# the winch in the bumper
O.add(box(-0.5, 0.5, 0.84, 1.0, 3.7, 3.92, 0.05), 'black'); O.add(cyl('x', [0, 0.88, 3.88], 0.05, 0.7, 20), 'steel')
for x in (-0.36, 0.36): O.add(cyl('x', [x, 0.86, 3.9], 0.085, 0.05, 24), 'black')
# windows
wind = rpoly([(-1.06, 1.93), (1.06, 1.93), (1.01, 2.68), (-1.01, 2.68)], 0.07)
O.add(panel(cab, rpoly([(-1.13, 1.87), (1.13, 1.87), (1.06, 2.76), (-1.06, 2.76)], 0.06), 'f', 0.004, 0.05), 'black'); O.add(panel(cab, wind, 'f', 0.009, 0.05), 'glass')
for s in 'lr':
    for poly in (rpoly([(1.06, 1.94), (1.9, 1.94), (1.9, 2.68), (1.06, 2.68)], 0.07), rpoly([(2.5, 1.98), (2.86, 1.96), (3.42, 1.86), (3.24, 2.68), (2.5, 2.68)], 0.06)):
        O.add(panel(cab, poly.buffer(0.03), s, 0.004, 0.06), 'black'); O.add(panel(cab, poly, s, 0.009, 0.06), 'glass')
    # door handles
    for z in (1.22, 2.55): O.add(panel(cab, rpoly([(z, 1.4 if z < 2 else 1.58), (z + 0.2, 1.4 if z < 2 else 1.58), (z + 0.17, 1.6 if z < 2 else 1.76), (z - 0.02, 1.6 if z < 2 else 1.76)], 0.02), s, 0.006, 0.05), 'black')
# grille: two dark mouths, side vents with the upper lamps, headlamps
for poly, m in ((rpoly([(-0.82, 1.2), (0.82, 1.2), (0.86, 1.4), (-0.86, 1.4)], 0.03), 'black'), (rpoly([(-0.8, 1.02), (0.8, 1.02), (0.82, 1.14), (-0.82, 1.14)], 0.03), 'black')): O.add(panel(join(cab, low), poly, 'f', 0.007, 0.05), m)
for k in range(5):
    for y in (1.235 + k * 0.035,): O.add(panel(join(cab, low), Polygon([(-0.8, y), (0.8, y), (0.8, y + 0.012), (-0.8, y + 0.012)]), 'f', 0.016, 0.1), 'visor')
for s in (-1, 1):
    O.add(panel(cab, rpoly([(s * 0.78, 1.46), (s * 1.08, 1.44), (s * 1.1, 1.66), (s * 0.72, 1.56)], 0.02), 'f', 0.007, 0.04), 'black')
    O.add(panel(cab, rpoly([(s * 0.7, 1.6), (s * 1.12, 1.69), (s * 1.12, 1.8), (s * 0.74, 1.67)], 0.015), 'f', 0.009, 0.04), 'lampglass')
    O.add(panel(low, rpoly([(s * 0.72, 0.76), (s * 1.16, 0.78), (s * 1.16, 1.04), (s * 0.76, 1.02)], 0.03), 'f', 0.006, 0.04), 'black')
    O.add(panel(low, rpoly([(s * 0.75, 0.79), (s * 1.06, 0.81), (s * 1.06, 1.01), (s * 0.79, 0.99)], 0.025), 'f', 0.014, 0.04), 'lampglass'); O.add(panel(low, rpoly([(s * 1.075, 0.81), (s * 1.15, 0.82), (s * 1.15, 1.02), (s * 1.075, 1.01)], 0.015), 'f', 0.014, 0.03), 'amber')
    # mirrors
    O.add(tube([[s * 1.17, 2.66, 3.18], [s * 1.38, 2.68, 3.3], [s * 1.42, 2.5, 3.32]], 0.022), 'black'); O.add(tube([[s * 1.2, 2.0, 3.3], [s * 1.4, 2.02, 3.32]], 0.022), 'black')
    O.add(box(min(s * 1.3, s * 1.52), max(s * 1.3, s * 1.52), 2.0, 2.4, 3.22, 3.38, 0.05), 'black'); O.add(box(min(s * 1.3, s * 1.5), max(s * 1.3, s * 1.5), 2.43, 2.62, 3.22, 3.37, 0.05), 'black')
    O.add(box(min(s * 1.32, s * 1.5), max(s * 1.32, s * 1.5), 2.03, 2.37, 3.212, 3.225), 'lampglass')
# the sun visor with the blue LEDs, horns and searchlight on the roof
vis = cut(tower([(2.68, 1.13, 3.0, 3.56, 0.22, 0.02, 0.1), (2.83, 1.11, 3.0, 3.6, 0.22, 0.02, 0.1), (2.9, 1.06, 3.0, 3.52, 0.2, 0.02, 0.1)]), box(-0.98, 0.98, 2.5, 2.8, 2.9, 3.44), box(-2, 2, 2.5, 3.2, 2.5, 3.1))
O.add(vis, 'visor')
LIGHTS = []
for x in (-0.9, -0.66, -0.42, 0.42, 0.66, 0.9):
    O.add(panel(vis, rpoly([(x - 0.075, 2.79), (x + 0.075, 2.79), (x + 0.075, 2.84), (x - 0.075, 2.84)], 0.012), 'f', 0.012, 0.03), 'blue')
for s in (-1, 1):
    O.add(panel(cab, rpoly([(s * 0.36, 1.27), (s * 0.5, 1.27), (s * 0.5, 1.33), (s * 0.36, 1.33)], 0.012), 'f', 0.02, 0.03), 'blue')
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
    O.add(box(min(s * 0.86, s * 1.22), max(s * 0.86, s * 1.22), 0.72, 0.86, -4.02, -3.98, 0.012), 'lampred'); O.add(box(min(s * 0.68, s * 0.84), max(s * 0.68, s * 0.84), 0.72, 0.86, -4.02, -3.98, 0.012), 'amber'); O.add(box(min(s * 0.98, s * 1.2), max(s * 0.98, s * 1.2), 2.34, 2.42, -4.02, -3.98, 0.012), 'blue')
O.add(box(-1.22, 1.22, 0.42, 0.58, -4.1, -3.95, 0.02), 'black'); O.add(tube([[0.95, 0.6, -4.05], [0.95, 2.7, -4.05]], 0.018), 'alu'); O.add(tube([[0.6, 0.6, -4.05], [0.6, 2.7, -4.05]], 0.018), 'alu')
for y in np.arange(0.75, 2.6, 0.28): O.add(tube([[0.6, y, -4.05], [0.95, y, -4.05]], 0.012, 8), 'alu')
# the roof: rail, two chequer-plate lockers, the ladder on its rack
O.add(cut(box(-1.2, 1.2, 2.5, 2.6, -3.9, 0.55, 0.01), box(-1.15, 1.15, 2.4, 2.7, -3.85, 0.5)), 'alu')
O.add(box(-1.1, -0.4, 2.72, 3.12, -3.6, -0.7, 0.015), 'alu'); O.add(box(0.62, 1.12, 2.6, 2.94, -3.4, -1.3, 0.015), 'alu')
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
