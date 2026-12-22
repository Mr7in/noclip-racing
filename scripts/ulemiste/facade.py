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
	gz, gx = 1513.3, 3171.6
	# (the east side was not seen: the same mesh from the first floor up, cars come in under it)
	for a, b, n, y0, h in ( ( [ 3110.2, gz ], [ gx, gz ], N, 41.6, 3.35 ), ( [ gx, gz ], [ gx, 1590.6 ], E, 43.5, 3.83 ) ):
		add( 'panels', a = a, b = b, n = n, y0 = y0, y1 = 55.0, w = 5.6, h = h, c = '#c3c9cd', o = 0.12 )
		add( 'slab', a = a, b = b, n = n, y0 = 55.75, y1 = 55.87, o = 0.1, c = '#c9ced2' )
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
	# ---- east: the roof over the way down into the underground car park (a solid block stood in front of it until 22 Dec 2026) ----
	add( 'slab', a = [ 3221.0, 1607.7 ], b = [ 3221.0, 1619.3 ], n = E, y0 = 44.0, y1 = 48.5, o0 = - 12.6, o = 0, c = '#d5d8d8', hard = 1 )
	for z in ( 1607.7, 1618.9 ): add( 'slab', a = [ 3221.0, z ], b = [ 3221.0, z + 0.4 ], n = E, y0 = 38.6, y1 = 44.0, o0 = - 12.6, o = 0, c = '#c2c6c7', hard = 1 )
	name( 'P', ( 3221.0, 1613.5 ), E, 46.3, 2.0, 1.7, o = 0.2, bg = '#1565b8', bw = 3.2, bh = 3.2, fg = '#ffffff' )
	# ---- the glass pyramids over the malls, seen from the house across the street ----
	for x, z in ( ( 3054.2, 1597.2 ), ( 3054.2, 1702.0 ), ( 3065.6, 1548.4 ) ):
		R = [ ( x + 6.2 * math.cos( k * math.pi / 3 ), z + 6.2 * math.sin( k * math.pi / 3 ) ) for k in range( 6 ) ]
		for k in range( 6 ):
			p, q = R[ k ], R[ ( k + 1 ) % 6 ]
			add( 'tri', p = [ [ round( q[ 0 ], 2 ), round( q[ 1 ], 2 ), 50.6 ], [ round( p[ 0 ], 2 ), round( p[ 1 ], 2 ), 50.6 ], [ x, z, 54.4 ] ], c = '#7f9fb4' if k % 2 else '#94b1c3' )
	return A
