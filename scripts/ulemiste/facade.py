# Ülemiste keskus: its facades as elements of src/mall-kit.js. The house stands square to the map, so the frame is x, z (heights absolute).
# build.py imports this. Read off photos and placed on the lidar and the 10 cm photo of April 2023 (sheets 587544 / 587545):
#   west front, names, canopy, louvred box, posts: shutterstock 2787449113 (2025), lipseesti.ee object 2650 (Aug 2026; Apollo on the roof box),
#     header of ulemiste.ee (the curve seen from the north-west)
#   Suur-Sõjamäe side, June 2026: shutterstock 4254876031 (tower, glass hall, ÜLEMISTE 10-21, five names), 4254876087 (car park house: P, the
#     letters, APOLLO over the screen), 4254876055 (the plain perforated walls to the west)
#   the perforated white sheets: parmet.ee (2014); the car park house's mesh and its letters of 2015: fundehitus.ee
#   south side: the 2023 photo leans north, so its south walls can be read: RIMI at the back door, the red Rimi board
#   shops open now: shop-sitemap / kauplused of ulemiste.ee, 22 Dec 2026: every name below is in it. On the car park house the June 2026
#     photo is too small to read: a name stands there only if it was on that wall in 2015, is still open, and (Rademar, Takko,
#     Matkasport, Sports Direct) its colour is still seen at the place. The other places on the wall stay empty.
# Names are plain type in the chain's colour (mall-law.md), not logos; the centre's own crest is left out.
import math
N, S, W, E = [ 0, - 1 ], [ 0, 1 ], [ - 1, 0 ], [ 1, 0 ]
WHITE, GREY, LOUVRE, FRAME, INK = '#eceeed', '#8d949a', '#76899a', '#33393f', '#34373b'
RIM = 0.45
GLASS_X = 2962.05                     # the glass front under the canopy
CAN = ( ( 2959.4, 1616.0 ), ( 2946.6, 1683.2 ), ( 2987.0, 1677.3 ) ) # the canopy: north end, the tip, the south edge's end

def facade( walls ):
	A = []
	add = lambda t, **k: A.append( dict( t = t, **k ) )
	name = lambda s, at, n, y, w, h, **k: add( 'sign', s = s, at = list( at ), n = n, y = y, w = w, h = h, **k )
	# ---- the white sheets with their holes, all along the west and north ----
	for run in walls:
		s = 0.0
		for a, b, n in run:
			l = math.dist( a, b ); add( 'dots', a = a, b = b, n = n, y0 = 42.6, y1 = 50.7, s0 = round( s, 2 ) ); s += l
	# ---- the west front: glass, the louvred box with the name, the doors ----
	g0 = 40.0
	add( 'glass', a = [ GLASS_X, 1616.1 ], b = [ GLASS_X, 1680.8 ], n = W, y0 = g0, y1 = 55.1, posts = [ round( 5.4 * k, 1 ) for k in range( 1, 12 ) ], c = FRAME, hard = 1 )
	add( 'slab', a = [ GLASS_X, 1616.1 ], b = [ GLASS_X, 1680.8 ], n = W, y0 = 44.3, y1 = 44.75, o = 0.3, c = '#c9ced2' )
	add( 'slab', a = [ GLASS_X, 1626.0 ], b = [ GLASS_X, 1664.0 ], n = W, y0 = 44.6, y1 = 50.4, o0 = 0, o = 2.6, c = LOUVRE, hard = 1 )
	for k in range( 7 ): add( 'slab', a = [ GLASS_X, 1625.9 ], b = [ GLASS_X, 1664.1 ], n = W, y0 = 45.0 + k * 0.78, y1 = 45.22 + k * 0.78, o0 = 2.6, o = 2.75, c = '#a9b7c3' )
	name( 'ÜLEMISTE', ( GLASS_X, 1647.5 ), W, 47.7, 26, 3.4, o = 3.0, fg = '#ffffff', weight = 600 )
	name( '10–21', ( GLASS_X, 1668.6 ), W, 46.3, 4.6, 1.0, o = 0.9, fg = '#ffffff' )
	# ---- the canopy: one white wing run out to a tip over the plaza, a lit underside, three posts from one foot ----
	n, t, e = CAN; yt, yb = 56.32 + RIM, 54.95
	add( 'quad', p = [ [ *n, yt ], [ *t, yt ], [ GLASS_X, 1680.9, yt ], [ GLASS_X, 1616, yt ] ], c = '#c9cccb', both = 1 )
	add( 'quad', p = [ [ *n, yb ], [ *t, yb ], [ GLASS_X, 1680.9, yb ], [ GLASS_X, 1616, yb ] ], c = [ '#c8c9c5', '#d9dad6', '#a5a7a5', '#a5a7a5' ], both = 1, glow = 1 )
	for p, q in ( ( n, t ), ( t, e ), ( ( GLASS_X, 1616.0 ), n ) ): add( 'quad', p = [ [ *p, yb ], [ *q, yb ], [ *q, yt ], [ *p, yt ] ], c = WHITE, both = 1 )
	foot = ( 2952.6, 1669.5 )
	for x, z in ( ( 2951.6, 1662.0 ), ( 2954.6, 1673.0 ), ( 2950.6, 1677.5 ) ): add( 'bar', p = [ [ *foot, 39.6 ], [ x, z, yb ] ], s = 0.42, c = WHITE, hard = 1 )
	# the wall of names north of the glass, Apollo on the box over it
	add( 'panels', a = [ 2962.2, 1601.0 ], b = [ 2962.2, 1616.0 ], n = W, y0 = 39.8, y1 = 51.2, w = 15, h = 0.95, c = WHITE, o = 0.35 )
	name( 'H&M', ( 2962.2, 1605.0 ), W, 49.6, 4.6, 1.6, o = 0.5, fg = '#d81e2c', weight = 800 )
	name( 'ZARA', ( 2962.2, 1611.4 ), W, 49.5, 5.6, 1.15, o = 0.5, fg = INK )
	name( 'RESERVED', ( 2962.2, 1608.4 ), W, 47.7, 9.0, 0.95, o = 0.5, fg = INK )
	name( 'LINDEX', ( 2962.2, 1608.4 ), W, 46.1, 7.0, 0.95, o = 0.5, fg = '#e0202b' )
	name( 'Massimo Dutti', ( 2962.2, 1608.4 ), W, 44.6, 9.4, 0.85, o = 0.5, fg = INK, weight = 500 )
	name( 'NEW YORKER', ( 2962.2, 1608.4 ), W, 43.0, 8.4, 0.95, o = 0.5, fg = '#e0202b', weight = 800 )
	name( 'APOLLO', ( 2962.9, 1611.8 ), W, 53.9, 7.6, 1.35, o = 0.3, fg = '#e63a1e', weight = 800 )
	# ---- Suur-Sõjamäe: the white tower with a window over the door, the glass hall with the name, five names on the wall beside it ----
	tz = 1511.4
	add( 'glass', a = [ 3098.0, tz ], b = [ 3105.6, tz ], n = N, y0 = 45.4, y1 = 51.2, posts = [ 3.8 ], c = '#c9ced2' )
	add( 'slab', a = [ 3097.4, tz ], b = [ 3106.2, tz ], n = N, y0 = 44.5, y1 = 45.1, o = 2.2, c = WHITE )
	add( 'glass', a = [ 3098.0, tz ], b = [ 3105.6, tz ], n = N, y0 = 40.6, y1 = 44.0, posts = [ 2.5, 5.0 ], c = FRAME )
	hz = 1513.0
	add( 'glass', a = [ 3074.0, hz ], b = [ 3095.4, hz ], n = N, y0 = 40.6, y1 = 50.6, posts = [ 2.7, 5.4, 8.1, 10.8, 13.5, 16.2, 18.9 ], c = '#5f676e', hard = 1 )
	name( 'ÜLEMISTE', ( 3084.9, hz ), N, 48.3, 19.4, 2.7, o = 0.5, fg = '#eef1f2', weight = 600 )
	name( '10–21', ( 3077.3, hz ), N, 45.9, 4.4, 1.1, o = 0.5, fg = '#eef1f2' )
	add( 'panels', a = [ 3064.6, 1513.6 ], b = [ 3073.9, 1513.6 ], n = N, y0 = 40.4, y1 = 51.0, w = 9.3, h = 1.06, c = WHITE, o = 0.3 )
	name( 'ecco', ( 3071.5, 1513.6 ), N, 49.6, 3.4, 0.75, o = 0.45, fg = INK, weight = 800 )
	name( 'CCC', ( 3067.0, 1513.6 ), N, 49.6, 3.2, 0.8, o = 0.45, fg = '#7f8589' )
	name( 'SALAMANDER', ( 3069.3, 1513.6 ), N, 48.1, 6.6, 0.72, o = 0.45, fg = INK, weight = 800 )
	name( 'adidas', ( 3069.3, 1513.6 ), N, 46.6, 3.6, 0.8, o = 0.45, fg = INK, weight = 800 )
	name( 'MOHITO', ( 3069.3, 1513.6 ), N, 45.1, 6.4, 0.7, o = 0.45, fg = INK )
	name( 'DOUGLAS', ( 3069.3, 1513.6 ), N, 43.6, 6.2, 0.75, o = 0.45, fg = '#73797d' )
	# ---- the car park house: a skin of light mesh on the street side and round the east corner, higher than the deck ----
	gz, gx, gs, gw = 1513.3, 3171.6, 1582.9, 3109.0
	# (east, 26 Dec 2026, off the photo model: sheet down to a grey foot, the way in and out side by side under a yellow board, a low way out further on, the stair tower)
	DOORS = ( ( gz, 1535.0, None ), ( 1535.0, 1547.4, None ), ( 1547.4, 1555.6, 44.9 ), ( 1555.6, 1556.0, None ), ( 1563.3, 1566.9, None ), ( 1566.9, 1571.3, 43.0 ), ( 1571.3, gs, None ) )
	add( 'slab', a = [ gw, gz ], b = [ gx, gz ], n = N, y0 = 38.6, y1 = 41.6, o0 = 0, o = 0.35, c = '#6d7378', hard = 1 )
	for a, b, n, y0, h in [ ( [ 3110.2, gz ], [ gx, gz ], N, 41.6, 3.35 ) ] + [ ( [ gx, p ], [ gx, q ], E, t or 41.0, 3.5 ) for p, q, t in DOORS ] + [ ( [ gw, gs ], [ gx, gs ], S, 50.3, 4.7 ), ( [ gw, 1526.2 ], [ gw, gs ], W, 51.0, 4.0 ) ]:
		add( 'panels', a = a, b = b, n = n, y0 = y0, y1 = 55.55, w = 5.6, h = h, c = '#c3c9cd', o = 0.12, hard = 1 )
		add( 'slab', a = a, b = b, n = n, y0 = 55.75, y1 = 55.87, o = 0.1, c = '#c9ced2' )
	for p, q, t in DOORS:
		if not t: add( 'slab', a = [ gx, p ], b = [ gx, q ], n = E, y0 = 38.4, y1 = 41.0, o0 = 0, o = 0.45 if q < 1540 else 0.2, c = '#5d6368', hard = 1 )
	add( 'slab', a = [ gx, 1547.4 ], b = [ gx, 1555.6 ], n = E, y0 = 43.3, y1 = 44.9, o0 = 0, o = 0.3, c = '#e0a92e' ) # the yellow board; its real lettering cannot be read
	name( 'SISSESÕIT', ( gx, 1549.4 ), E, 44.1, 3.6, 0.62, o = 0.36, fg = INK, weight = 800 ); name( 'VÄLJASÕIT', ( gx, 1553.6 ), E, 44.1, 3.6, 0.62, o = 0.36, fg = INK, weight = 800 )
	for y in ( 45.7, 49.3, 52.8, 55.9 ): add( 'slab', a = [ gx, 1560.8 ], b = [ gx, 1562.5 ], n = E, y0 = y - 0.5, y1 = y + 0.5, o = 0.25, c = '#2c3436' )
	add( 'slab', a = [ gx, 1560.9 ], b = [ gx, 1562.6 ], n = E, y0 = 40.1, y1 = 42.4, o = 0.25, c = '#e6e9ea' )
	name( 'P', ( gx, 1517.1 ), E, 51.6, 2.6, 2.3, o = 0.5, bg = '#1565b8', bw = 4.4, bh = 4.5, fg = '#ffffff' )
	# inside: the doors to the shops in the west wall of every level (level and place of the doors: OSM's corridors at the north-west corner; how they look is a guess)
	for y in ( 40.3, 43.8, 47.34, 50.87 ):
		add( 'glass', a = [ gw, 1521.6 ], b = [ gw, 1526.0 ], n = E, y0 = y + 0.05, y1 = y + 2.4, posts = [ 2.2 ], c = FRAME, o = 0.06, hard = 1 )
		name( 'ÜLEMISTE', ( gw, 1523.8 ), E, y + 2.72, 3.0, 0.3, o = 0.1, fg = '#ffffff' )
	at = lambda x: ( x, gz )
	name( 'P', at( 3166.4 ), N, 52.7, 2.6, 2.3, o = 0.5, bg = '#1565b8', bw = 4.2, bh = 4.6, fg = '#ffffff' )
	add( 'sign', s = 'APOLLO KINO', at = [ 3119.0, gz ], n = N, y = 49.6, w = 7.2, h = 0.8, o = 0.6, bg = '#0f4742', bw = 9.6, bh = 4.8, fg = '#e9b23c', glow = 1 )
	name( 'APOLLO', at( 3119.2 ), N, 53.3, 9.4, 1.5, o = 0.5, fg = '#e2401f', weight = 800 )
	col = ( 3158.6, 3150.3, 3142.3, 3134.8, 3127.3 ); row = ( 53.4, 51.5, 49.6, 47.7, 45.8 )
	for s, i, j, fg in ( ( 'CHOPSTICKS', 0, 1, '#c8202a' ), ( 'GERRY WEBER', 1, 0, INK ), ( 'DANIJA', 1, 2, '#b8322c' ), ( 'NS KING', 1, 3, '#f4f5f5' ), ( 'TAKKO', 2, 1, '#d9771c' ),
			( 'HEMTEX', 2, 3, INK ), ( 'I.L.U.', 2, 4, INK ), ( 'RADEMAR', 3, 1, '#12804a' ), ( 'SPORTS DIRECT', 4, 0, '#22418f' ), ( 'MATKASPORT', 4, 1, '#14603f' ) ):
		name( s, at( col[ i ] ), N, row[ j ], 6.4, 0.95, o = 0.45, fg = fg, weight = 800 )
	# ---- south: the back door by Rimi in the inner corner, the red board on the long white wall ----
	add( 'panels', a = [ 3079.3, 1709.4 ], b = [ 3093.6, 1709.4 ], n = S, y0 = 41.0, y1 = 50.6, w = 7.2, h = 4.8, c = '#6b7075', o = 0.12 )
	add( 'glass', a = [ 3082.4, 1709.4 ], b = [ 3093.0, 1709.4 ], n = S, y0 = 41.6, y1 = 44.6, posts = [ 3.5, 7.0 ], c = FRAME, o = 0.2 )
	name( 'RIMI', ( 3088.4, 1709.4 ), S, 47.7, 3.6, 0.95, o = 0.45, bg = '#d9252a', bw = 4.9, bh = 1.7, fg = '#ffffff', weight = 800 )
	add( 'sign', s = 'RIMI', at = [ 3150.4, 1708.2 ], n = S, y = 48.9, w = 5.0, h = 1.3, o = 0.3, bg = '#d9252a', bw = 9.3, bh = 5.4, fg = '#ffffff', weight = 800 )
	A[ -1 ][ 'at' ] = [ 3152.1, 1708.2 ]
	name( '8–22', ( 3152.1, 1708.2 ), S, 46.9, 4.0, 0.9, o = 0.32, fg = '#ffffff' )
	sheet = lambda a, b, n, y0, y1, c, o = 0.05: add( 'slab', a = a, b = b, n = n, y0 = y0, y1 = y1, o = o, c = c )
	for x, w in ( ( 3123.6, 2.2 ), ( 3126.6, 2.2 ), ( 3162.4, 2.0 ), ( 3176.0, 2.1 ), ( 3190.2, 1.2 ) ): sheet( [ x, 1708.0 ], [ x + w, 1708.0 ], S, 40.4, 42.7, '#d5d9da' ) # doors in the long wall
	# ---- the wing to the south (26 Dec 2026, photo model): grey sheets between white strips on a concrete foot, windows of the offices on top ----
	ex, sz = 3079.0, 1788.5
	sheet( [ ex, 1709.6 ], [ ex, 1785.0 ], E, 39.4, 43.0, '#c4c5c1', 0.12 )
	z = 1709.6
	for w in ( 1720.7, 1730.4, 1741.0, 1755.4, 1763.8, 1778.0 ): sheet( [ ex, z ], [ ex, w ], E, 43.0, 51.6, '#b3aaa2' ); z = w + 1.2
	for z in ( 1727.4, 1757.4 ): sheet( [ ex, z - 1.2 ], [ ex, z + 1.2 ], E, 40.2, 42.8, '#a4482f', 0.18 )
	sheet( [ 3033.0, sz ], [ 3063.0, sz ], S, 39.4, 43.0, '#b4b8b9', 0.12 ); sheet( [ 3033.0, sz ], [ 3063.0, sz ], S, 50.5, 54.2, '#8b8f92' )
	for a, b in ( ( 3036.6, 3048.4 ), ( 3049.7, 3059.2 ) ): sheet( [ a, sz ], [ b, sz ], S, 43.0, 50.4, '#8f979a' )
	for a, b in ( ( 3043.4, 3045.6 ), ( 3050.2, 3052.6 ), ( 3053.2, 3055.4 ), ( 3056.6, 3058.2 ), ( 3060.4, 3062.0 ) ): sheet( [ a, sz ], [ b, sz ], S, 50.9, 52.3, '#48525a', 0.09 )
	sheet( [ 3038.9, sz ], [ 3040.5, sz ], S, 40.5, 42.8, '#e4e7e7', 0.18 ); sheet( [ 3041.8, sz ], [ 3044.1, sz ], S, 40.5, 42.8, '#b77f78', 0.18 )
	# ---- the restaurants' end over the loading street: white sheet, glass at its south corner, posts; the names of the restaurants on the list today ----
	rx, rz, u = 3229.2, 1692.2, 44.9
	add( 'glass', a = [ 3220.7, rz ], b = [ rx, rz ], n = S, y0 = u, y1 = 51.8, posts = [ 1.7, 3.4, 5.1, 6.8 ], c = '#c9ced2' )
	add( 'glass', a = [ rx, 1684.0 ], b = [ rx, rz ], n = E, y0 = u, y1 = 51.8, posts = [ 2.0, 4.0, 6.0 ], c = '#c9ced2' )
	add( 'glass', a = [ rx, 1658.7 ], b = [ rx, 1666.5 ], n = E, y0 = 46.1, y1 = 51.0, posts = [ 2.6, 5.2 ], c = '#c9ced2' )
	for x, z, c in ( ( 3215.8, 1691.7, '#3fa98a' ), ( 3224.2, 1691.7, WHITE ), ( 3228.8, 1683.6, WHITE ), ( 3228.8, 1675.2, WHITE ), ( 3215.8, 1675.2, WHITE ), ( 3223.4, 1675.2, WHITE ), ( 3223.4, 1658.2, WHITE ) ): add( 'bar', p = [ [ x, z, 39.6 ], [ x, z, u ] ], s = 0.5, c = c, hard = 1 )
	name( "McDonald's", ( rx, 1680.4 ), E, 51.0, 3.6, 0.7, o = 0.3, bg = '#24483a', bw = 4.2, bh = 1.3, fg = '#ffc627', weight = 800 )
	name( 'KFC', ( rx, 1680.4 ), E, 48.9, 3.4, 1.15, o = 0.2, fg = '#c8202a', weight = 800 ); name( 'BURGER KING', ( rx, 1680.4 ), E, 46.4, 5.4, 0.85, o = 0.2, fg = '#c8401e', weight = 800 )
	name( 'VAPIANO', ( rx, 1673.1 ), E, 51.0, 5.6, 0.9, o = 0.2, fg = '#c8202a' )
	# ---- the long east wall: white from 45 m up, grey under it; the names at its top edge ----
	wx = 3208.0
	sheet( [ wx, 1619.6 ], [ wx, 1692.3 ], E, 40.9, 44.9, '#b2bac0' ); sheet( [ wx, 1619.6 ], [ wx, 1692.3 ], E, 39.0, 40.9, '#7d8388', 0.1 )
	name( 'Gym!', ( wx, 1650.9 ), E, 54.9, 5.0, 1.7, o = 0.2, fg = INK, weight = 800 ); name( 'APOLLO', ( wx, 1640.6 ), E, 55.1, 10.0, 1.6, o = 0.2, fg = '#e2401f', weight = 800 )
	name( 'KINO CINEMA', ( wx, 1640.6 ), E, 53.7, 7.2, 0.75, o = 0.2, fg = INK, weight = 800 ); name( 'LIDO', ( wx, 1630.9 ), E, 54.5, 3.4, 1.1, o = 0.3, bg = '#33414d', bw = 4.8, bh = 2.4, fg = '#e8ebec' )
	name( '← Gym!', ( wx, 1651.6 ), E, 42.1, 7.6, 1.2, o = 0.12, fg = INK, weight = 800 )
	sheet( [ wx, 1641.3 ], [ wx, 1644.2 ], E, 40.6, 42.4, '#dfe4e6', 0.12 ); sheet( [ wx, 1633.2 ], [ wx, 1641.0 ], E, 40.3, 42.8, '#8d8a86', 0.12 )
	name( 'RIMI', ( wx, 1599.0 ), E, 54.9, 4.2, 1.3, o = 0.3, bg = '#d9252a', bw = 6.4, bh = 2.3, fg = '#ffffff', weight = 800 )
	# ---- the corner over the way down: Rimi, and the tall blue sign that points to it ----
	cz = 1594.4
	name( 'RIMI', ( 3203.5, cz ), N, 54.9, 4.8, 1.35, o = 0.3, bg = '#d9252a', bw = 6.9, bh = 2.4, fg = '#ffffff', weight = 800 )
	name( 'P', ( 3205.0, cz ), N, 49.3, 2.2, 2.0, o = 0.2, bg = '#14539c', bw = 3.8, bh = 0.1, fg = '#ffffff' ); add( 'slab', a = [ 3203.1, cz ], b = [ 3206.9, cz ], n = N, y0 = 43.4, y1 = 51.6, o = 0.18, c = '#14539c' )
	name( '-1', ( 3205.0, cz ), N, 47.5, 1.6, 1.0, o = 0.2, fg = '#ffffff', weight = 800 )
	for p, q in ( ( ( 3203.9, 46.3 ), ( 3206.2, 44.1 ) ), ( ( 3206.2, 46.0 ), ( 3206.2, 43.9 ) ), ( ( 3204.2, 44.1 ), ( 3206.4, 44.1 ) ) ): add( 'bar', p = [ [ p[ 0 ], cz - 0.3, p[ 1 ] ], [ q[ 0 ], cz - 0.3, q[ 1 ] ] ], s = 0.42, c = '#ffffff' )
	# the end wall over the ramp's foot inside, between the hall's ceiling and the car park's
	add( 'slab', a = [ 3187.0, 1601.0 ], b = [ 3187.0, 1608.2 ], n = E, y0 = 39.0, y1 = 40.75, o0 = - 0.2, o = 0, c = '#b9b8b2' )
	add( 'slab', a = [ wx, 1601.0 ], b = [ wx, 1608.2 ], n = E, y0 = 40.75, y1 = 41.1, o = 0.12, c = '#f2c200' )
	# ---- the yard: offices with a row of windows over the loading bays, the bays' gates behind, a post ----
	yz = 1585.2
	for a, b in ( ( 3171.9, 3174.9 ), ( 3175.2, 3178.9 ), ( 3179.2, 3182.9 ), ( 3183.2, 3187.4 ), ( 3187.7, 3192.1 ) ): sheet( [ a, yz ], [ b, yz ], N, 46.1, 47.7, '#4a5358' )
	add( 'bar', p = [ [ 3183.2, yz + 0.4, 39.2 ], [ 3183.2, yz + 0.4, 44.0 ] ], s = 0.5, c = WHITE, hard = 1 )
	sheet( [ 3190.6, yz ], [ 3195.2, yz ], N, 39.0, 44.0, '#c9c0ba', 0.08 ); sheet( [ 3191.0, yz ], [ 3192.4, yz ], N, 40.4, 43.4, '#6d6a69', 0.14 )
	for a in ( 3172.6, 3176.4, 3180.0, 3184.8 ): sheet( [ a, 1590.5 ], [ a + 2.9, 1590.5 ], N, 40.6, 43.5, '#2f7d5c' if a > 3184 else '#949b9f', 0.1 )
	sheet( [ 3195.4, 1586.6 ], [ 3195.4, 1592.6 ], E, 46.2, 47.8, '#4a5358' ); sheet( [ 3195.4, 1585.4 ], [ 3195.4, 1594.0 ], E, 39.0, 44.0, '#a4aaae' )
	for z in ( 1587.6, 1590.4 ): sheet( [ 3195.4, z ], [ 3195.4, z + 2.4 ], E, 39.6, 43.0, '#4f5458', 0.1 )
	# the bottle return under the restaurants' end
	sheet( [ 3205.3, 1692.4 ], [ 3206.9, 1692.4 ], S, 40.5, 42.5, '#33393c', 0.1 ); name( 'TAARAAUTOMAAT', ( 3203.4, 1692.4 ), S, 43.3, 3.6, 0.42, o = 0.12, fg = '#1d5a45', weight = 800 )
	# ---- the glass pyramids over the malls, seen from the house across the street ----
	for x, z in ( ( 3054.2, 1597.2 ), ( 3054.2, 1702.0 ), ( 3065.6, 1548.4 ) ):
		R = [ ( x + 6.2 * math.cos( k * math.pi / 3 ), z + 6.2 * math.sin( k * math.pi / 3 ) ) for k in range( 6 ) ]
		for k in range( 6 ):
			p, q = R[ k ], R[ ( k + 1 ) % 6 ]
			add( 'tri', p = [ [ round( q[ 0 ], 2 ), round( q[ 1 ], 2 ), 50.6 ], [ round( p[ 0 ], 2 ), round( p[ 1 ], 2 ), 50.6 ], [ x, z, 54.4 ] ], c = '#7f9fb4' if k % 2 else '#94b1c3' )
	return A
