# Rocca al Mare keskus: its facades as elements of src/mall-kit.js, in the building's frame (build.py's u, v; heights absolute).
# build.py imports this. Read off photos (22 Dec 2026), placed on the 2023 photo (10 cm) and the 1 m lidar:
#   the whole car park front with the pink and the blue box, SELVER ... BURGER KING, the letters ROCCA AL MARE: err.ee, Ken Mürk, May 2025
#     (3072 px wide; signs are placed by their pixel, X() below)
#   the green box, the three rows of names west of it, CCC / Gym! / H&M, the coop pylon, the drum: coop.ee, Andras Kralla, 13 Oct 2026
#   the same east part from the west: tv3.ee, June 2026.  Pink box close: citycon.com; tv3.ee, Aug 2024
#   Douglas, MaryMaris, Macta, Pepco, Rademar, Hemtex, Haldja, Tervise Abi, UK, Gym!'s stairs and Euronics on the east side,
#     the round totem: jaadisain.ee (who made the signs), 2022..2025
# Shops open now: roccaalmare.ee/kauplused, 22 Dec 2026. On a photo but gone from the list, so left off: Guess, Lee, Mohito, Gerry Weber, Prisma.
# Names are plain type (mall-law.md), white on the dark mesh as in reality, not logos.
import math
S, N, E, W = [ 0, 1 ], [ 0, - 1 ], [ 1, 0 ], [ - 1, 0 ]
MESH, BLACK, WHITE = '#4b535f', '#202327', '#f3f4f5'
WALL, FRONT = - 973.4, - 970.9 # the wall, the mesh screen on its frame in front of it
# the three boxes over the doors: u0, u1, front v, bottom, top, side colour, front colour of the frame, the pale panel, the display's name
BOXES = [ ( - 5210.8, - 5192.2, - 969.1, 12.9, 21.1, '#f59cc6', '#fba9d0', '#fff4f7' ), ( - 5041.8, - 5023.1, - 968.5, 11.7, 19.8, '#4aa3e2', '#97d2f8', '#f2f9ff' ), ( - 4935.2, - 4916.5, - 970.5, 10.2, 18.4, '#36b843', '#3cc64a', '#e6f7f5' ) ]

def ground( u ): # the pavement along the front (lidar)
	P = [ ( - 5232, 9.6 ), ( - 5200, 9.2 ), ( - 5150, 8.5 ), ( - 5100, 8.0 ), ( - 5042, 7.2 ), ( - 4979, 6.3 ), ( - 4930, 5.8 ), ( - 4890, 5.7 ) ]
	for ( a, y ), ( b, z ) in zip( P, P[ 1 : ] ):
		if u <= b: return y + ( z - y ) * ( max( u, a ) - a ) / ( b - a )
	return P[ - 1 ][ 1 ]

def solve( pts ): # x = ( a u + b ) / ( c u + 1 ) through three points ( pixel, u ), given back as pixel -> u
	import numpy as np
	u0 = pts[ 0 ][ 1 ]
	a, b, c = np.linalg.solve( [ [ u - u0, 1, - x * ( u - u0 ) ] for x, u in pts ], [ x for x, u in pts ] )
	return lambda x: float( ( b - x ) / ( c * x - a ) ) + u0

def facade( uv_of ):
	A = []
	r2 = lambda v: round( v, 2 )
	add = lambda t, **k: A.append( dict( t = t, **k ) )
	def name( s, u, y, w, h, v = FRONT, n = S, **k ): add( 'sign', s = s, at = [ r2( u ), r2( v ) ], n = n, y = r2( y ), w = r2( w ), h = r2( h ), **{ 'fg': WHITE, **k } )
	def slab( u0, u1, v, y0, y1, c, o0 = 0, o = 0.12, n = S, **k ): add( 'slab', a = [ r2( u0 ), v ], b = [ r2( u1 ), v ], n = n, y0 = r2( y0 ), y1 = r2( y1 ), c = c, o0 = o0, o = o, **k )

	# ---- the boxes over the doors: a coloured frame, a display, a pale panel with two bands bending across it, legs, the doors under it ----
	for i, ( u0, u1, v, y0, y1, side, face, pale ) in enumerate( BOXES ):
		L, H, back = u1 - u0, y1 - y0, WALL - 1.5
		q = lambda *p, c, **k: add( 'quad', p = [ [ r2( a ), r2( b ), r2( y ) ] for a, b, y in p ], c = c, **k )
		q( ( u0, back, y0 ), ( u0, v, y0 ), ( u0, v, y1 ), ( u0, back, y1 ), c = side ); q( ( u1, v, y0 ), ( u1, back, y0 ), ( u1, back, y1 ), ( u1, v, y1 ), c = side )
		q( ( u0, v, y1 ), ( u1, v, y1 ), ( u1, back, y1 ), ( u0, back, y1 ), c = '#55585d' ); q( ( u0, back, y1 ), ( u1, back, y1 ), ( u1, back, y0 + 3 ), ( u0, back, y0 + 3 ), c = '#55585d', both = 1 )
		q( ( u0, back, y0 ), ( u1, back, y0 ), ( u1, v, y0 ), ( u0, v, y0 ), c = '#7c7f84', glow = 1 )
		m = u0 + L * 0.47
		q( ( u0, v, y0 ), ( m, v, y0 ), ( m, v, y1 ), ( u0, v, y1 ), c = face )
		for a in range( 4 ): # the pale panel's sheets, joints between
			for b in range( 6 ):
				w, h = ( u1 - m ) / 4, H / 6
				q( ( m + a * w + 0.02, v + 0.03, y0 + b * h + 0.02 ), ( m + ( a + 1 ) * w - 0.02, v + 0.03, y0 + b * h + 0.02 ), ( m + ( a + 1 ) * w - 0.02, v + 0.03, y0 + ( b + 1 ) * h - 0.02 ), ( m + a * w + 0.02, v + 0.03, y0 + ( b + 1 ) * h - 0.02 ), c = pale )
		q( ( m, v + 0.01, y0 ), ( u1, v + 0.01, y0 ), ( u1, v + 0.01, y1 ), ( m, v + 0.01, y1 ), c = '#a9afb2' )
		B1 = [ ( 0.12, 0.27, 0.0 ), ( 0.24, 0.34, 0.25 ), ( 0.24, 0.35, 0.55 ), ( 0.19, 0.33, 0.8 ), ( 0.17, 0.36, 1.0 ) ]
		B2 = [ ( 0.56, 0.80, 0.09 ), ( 0.42, 0.56, 0.2 ), ( 0.38, 0.47, 0.42 ), ( 0.46, 0.55, 0.64 ), ( 0.44, 0.53, 0.8 ), ( 0.35, 0.38, 0.93 ) ]
		def smooth( P ): # through the points without corners
			Q = [ P[ 0 ], *P, P[ -1 ] ]; O = []
			for k in range( 1, len( Q ) - 2 ):
				for t in ( 0, 0.34, 0.67 ): O.append( tuple( 0.5 * ( 2 * b + ( c - a ) * t + ( 2 * a - 5 * b + 4 * c - d ) * t * t + ( 3 * b - a - 3 * c + d ) * t ** 3 ) for a, b, c, d in zip( Q[ k - 1 ], Q[ k ], Q[ k + 1 ], Q[ k + 2 ] ) ) )
			return O + [ P[ -1 ] ]
		for BB in ( smooth( B1 ), smooth( B2 ) ):
			for ( a0, a1, t0 ), ( b0, b1, t1 ) in zip( BB, BB[ 1 : ] ):
				X = lambda s: m + ( u1 - m ) * s
				q( ( X( a0 ), v + 0.06, y0 + H * t0 ), ( X( a1 ), v + 0.06, y0 + H * t0 ), ( X( b1 ), v + 0.06, y0 + H * t1 ), ( X( b0 ), v + 0.06, y0 + H * t1 ), c = face )
		slab( u0 + L * 0.03, u0 + L * 0.462, v, y0 + H * 0.15, y0 + H * 0.8, '#26282b', 0, 0.1 )
		coop = i == 2
		slab( u0 + L * 0.036, u0 + L * 0.456, v, y0 + H * 0.17, y0 + H * 0.78, '#1f3fb0' if coop else '#c9cbcd', 0.1, 0.14, glow = 1 )
		if coop: name( 'COOP PEREMARKET', u0 + L * 0.246, y0 + H * 0.48, L * 0.36, 0.8, v, o = 0.14 )
		else: name( 'ROCCA AL MARE', u0 + L * 0.246, y0 + H * 0.48, L * 0.34, 0.75, v, o = 0.14, fg = '#2b2e33' )
		for t in ( 0.1, 0.8, 0.95 ): add( 'bar', p = [ [ r2( u0 + L * t ), r2( v - 0.6 ), r2( ground( u0 ) - 0.5 ) ], [ r2( u0 + L * t ), r2( v - 0.6 ), y0 ] ], s = 0.9, c = side, hard = 1 )
		g = ground( ( u0 + u1 ) / 2 )
		add( 'glass', a = [ r2( u0 + L * 0.14 ), WALL ], b = [ r2( u0 + L * 0.86 ), WALL ], n = S, y0 = r2( g - 0.1 ), y1 = r2( g + 3.3 ), posts = [ 2.2, 4.4, 6.7, 9, 11.2 ], hard = 1 )
		name( 'ROCCA AL MARE', ( u0 + u1 ) / 2, g + 3.85, 6, 0.42, WALL, o = 0.15, fg = '#2b2e33' )

	# ---- the mesh screens along the front: dark panels on a frame, the car park side, seen from the roof too ----
	def screen( u0, u1, y0, y1 ):
		add( 'panels', a = [ u0, FRONT - 0.12 ], b = [ u1, FRONT - 0.12 ], n = S, y0 = y0, y1 = y1, w = 6.0, h = ( y1 - y0 ) / 2, c = MESH )
		add( 'quad', p = [ [ u1, FRONT - 0.14, y0 ], [ u0, FRONT - 0.14, y0 ], [ u0, FRONT - 0.14, y1 ], [ u1, FRONT - 0.14, y1 ] ], c = '#2a2e35' )
		add( 'quad', p = [ [ u0, WALL, y0 + 0.3 ], [ u1, WALL, y0 + 0.3 ], [ u1, FRONT, y0 ], [ u0, FRONT, y0 ] ], c = '#4a4d52', glow = 1 )
	screen( - 5192.2, - 5041.8, 12.6, 19.2 ); screen( - 5023.1, - 4979.0, 10.9, 17.9 ); screen( - 4979.0, - 4935.2, 10.9, 17.7 )

	# west half, by the pixel of ERR's photo (1600 px wide view): pink box's west edge, its east edge, the blue box's west edge
	X = solve( [ ( 95.5, - 5210.8 ), ( 246.8, - 5192.2 ), ( 1412.5, - 5041.8 ) ] )
	yy = lambda p, top, bot: 19.2 - ( p - top ) * 6.6 / ( bot - top )
	C1, C2, C3, C4 = ( 88, 118, 340 ), ( 440, 118, 330 ), ( 790, 115, 326 ), ( 1140, 113, 322 ) # the four close-ups: first pixel, the screen's top and bottom row
	def at( C, s, p0, p1, py, h, **k ):
		a, b = X( C[ 0 ] + p0 / 4 ), X( C[ 0 ] + p1 / 4 ); name( s, ( a + b ) / 2, yy( py, C[ 1 ], C[ 2 ] ), ( b - a ) * 1.02, h, **k )
	at( C1, 'SELVER', 625, 1010, 184, 2.9, fg = '#e3121f', big = 2, weight = 900 )
	at( C1, '8-23', 1032, 1090, 153, 0.5, bg = '#e3121f', bw = 2.4, bh = 0.85 )
	at( C1, 'BIOTHEKA', 603, 805, 311, 0.85 )
	at( C1, 'CROPP', 1237, 1387, 165, 0.95 ); at( C1, 'HOUSE', 1207, 1385, 228, 0.75 )
	at( C2, 'NEW YORKER', 18, 200, 161, 0.95 ); at( C2, 'LINDEX', 8, 190, 226, 1.0 )
	for s, C, p in ( ( 'R', C2, 540 ), ( 'O', C2, 720 ), ( 'C', C2, 920 ), ( 'C', C2, 1118 ), ( 'A', C2, 1311 ), ( 'A', C3, 190 ), ( 'L', C3, 350 ), ( 'M', C3, 610 ), ( 'A', C3, 815 ), ( 'R', C3, 970 ), ( 'E', C3, 1117 ) ):
		name( s, X( C[ 0 ] + p / 4 ), 16.05, 6, 4.4, big = 3, o = 0.35 )
	at( C4, 'HALDJA', 78, 233, 281, 0.7 ); at( C4, 'HAMBARAVI', 78, 233, 306, 0.55 )
	at( C4, 'GOLDTIME', 242, 392, 172, 0.7 ); at( C4, 'SINSAY', 432, 575, 155, 1.0 ); at( C4, 'RESERVED', 630, 975, 154, 1.3 )
	at( C4, 'SKECHERS', 262, 432, 219, 0.65 ); at( C4, 'DOUGLAS', 470, 660, 217, 1.0 ); at( C4, 'EESTI JUVEEL', 842, 987, 215, 0.65 ) # (between Douglas and Juveel hung Guess)
	at( C4, 'TOMMY HILFIGER', 285, 610, 275, 0.8 ); at( C4, 'MY DÖNER', 682, 805, 272, 0.7 ); at( C4, 'BURGER KING', 868, 1000, 278, 0.7 )

	# the middle: the order is known from the sign maker's photos, not the exact places
	for s, u, y, w, h in ( ( 'HEMTEX', - 5015.5, 14.9, 7.5, 1.0 ), ( 'RADEMAR', - 5004.5, 16.0, 10.5, 1.5 ), ( 'PEPCO', - 5004.0, 13.1, 7.5, 1.15 ), ( 'C&C', - 4993.3, 16.3, 5, 1.2 ), ( 'MACTA BEAUTY', - 4993.3, 12.6, 9, 0.9 ), ( 'VAPIANO', - 4984.2, 16.1, 8, 1.2 ), ( 'MARYMARIS', - 4984.2, 14.0, 8, 1.1 ) ): name( s, u, y, w, h )

	# west of the green box, by the pixel of Coop's photo: three rows
	Z = solve( [ ( 72.5, - 4979.0 ), ( 350, - 4935.2 ), ( 555, - 4916.5 ) ] )
	for s, p0, p1, y, h in ( ( 'HOME4YOU', 305, 420, 16.1, 0.9 ), ( 'LONAS', 445, 637, 16.1, 1.1 ), ( 'KIKA', 668, 722, 16.1, 0.8 ), ( 'POLARN O. PYRET', 750, 1068, 16.2, 0.9 ), ( 'EURONICS', 1135, 1395, 16.2, 1.15 ),
		( 'TELIA', 310, 430, 14.2, 0.95 ), ( 'ARVUTITARK', 458, 607, 14.2, 0.8 ), ( 'OMNIVA', 640, 815, 14.2, 0.85 ), ( 'APOLLO', 850, 1075, 14.3, 1.2 ), ( 'PHOTOPOINT', 1107, 1252, 14.3, 0.8 ), ( 'APOTHEKA', 1290, 1396, 14.3, 0.7 ),
		( 'PET CITY', 308, 423, 12.3, 0.85 ), ( 'EVELATUS', 548, 720, 12.3, 0.65 ), ( 'TELE2', 763, 827, 12.3, 0.8 ), ( 'WENDRE', 998, 1162, 12.35, 0.9 ), ( 'CONFIDO', 1200, 1396, 12.7, 0.8 ), ( 'KIIRKLIINIK', 1300, 1385, 11.9, 0.38 ) ):
		a, b = Z( p0 / 4 ), Z( p1 / 4 ); name( s, ( a + b ) / 2, y, b - a, h )

	# ---- Selver's end: dark ribbed sheets on the wall west of the pink box, round the corner to the back (the back's colour: my guess) ----
	for a, b, n, w in ( ( ( - 5232, - 983 ), ( - 5211, - 976 ), [ - 0.3162, 0.9487 ], 7.5 ), ( ( - 5218, - 1057.8 ), ( - 5232, - 983 ), [ - 0.9829, - 0.184 ], 12.5 ) ):
		add( 'panels', a = list( a ), b = list( b ), n = n, y0 = 10.6, y1 = 16.35, w = w, h = 1.92, c = '#7f7a82' )

	# ---- the ground floor under the screens: shops with their own doors, black fronts in the pale wall ----
	def shop( u0, u1, h = 3.4, c = BLACK, text = None, glass = 1, th = 0.42, **k ):
		g = ground( ( u0 + u1 ) / 2 )
		if glass: add( 'glass', a = [ r2( u0 ), WALL ], b = [ r2( u1 ), WALL ], n = S, y0 = r2( g - 0.2 ), y1 = r2( g + h - ( 0.8 if text else 0.2 ) ), posts = [ r2( ( u1 - u0 ) * t ) for t in ( ( 0.33, 0.66 ) if u1 - u0 > 5 else () ) ], hard = 1 )
		else: slab( u0, u1, WALL, g - 0.2, g + h, c, hard = 1 )
		if text: slab( u0, u1, WALL, g + h - 0.8, g + h, c, 0, 0.22 ); name( text, ( u0 + u1 ) / 2, g + h - 0.4, u1 - u0 - 0.6, th, WALL, o = 0.22, **k )
	shop( - 5191.8, X( 359 ), 3.7 )
	for a, b in ( ( 436, 456 ), ( 653, 690 ), ( 1259, 1270 ), ( 1304, 1330 ) ): shop( X( a ), X( b ), 2.9 )
	for a, b in ( ( 491, 502 ), ( 945, 958 ), ( 962, 978 ) ): shop( X( a ), X( b ), 4.6, glass = 0 )
	shop( X( 742 ), X( 804 ), 3.5, text = 'UK RINGLUSBUTIIK' )
	for p in ( 851, 874, 896, 918.5 ): shop( X( p - 3.4 ), X( p + 3.4 ), 2.4, glass = 0 )
	shop( X( 1100 ), X( 1180 ), 3.3, text = 'TERVISE ABI' ); shop( X( 1180 ), X( 1232 ), 3.3, text = 'HALDJA HAMBARAVI' )
	shop( X( 1339 ), X( 1376 ), 3.0, c = '#c8202c', glass = 1, text = 'BURGER KING' )
	shop( Z( 150 / 4 ), Z( 640 / 4 ), 3.5 ); shop( Z( 650 / 4 ), Z( 1012 / 4 ), 3.5, c = '#8c1420', text = 'FENIX CASINO' )

	# ---- the east corner: a dark ribbed front leaning back to its end, Telia and Reval Cafe under it, glass, the pylon ----
	c0, c1, c2 = ( - 4916.5, - 974.6 ), ( - 4905.0, - 976.2 ), ( - 4899.2, - 976.8 )
	for ( a, b, t0, t1 ) in ( ( c0, c1, 0, 0.66 ), ( c1, c2, 0.66, 1 ) ):
		for k in range( 7 ): # sheets lapping over each other
			y = lambda j: 9.9 + 7.5 * j / 7
			cut = lambda j: ( c2[ 0 ] - 1.7 * j / 7 ) if t1 == 1 else b[ 0 ] # the end leans
			sh = '#545b67' if k % 2 else '#4b525d'
			add( 'quad', p = [ [ a[ 0 ], a[ 1 ] + 0.9, r2( y( k ) ) ], [ r2( cut( k ) ), b[ 1 ] + 0.9, r2( y( k ) ) ], [ r2( cut( k + 1 ) ), b[ 1 ] + 0.75, r2( y( k + 1 ) ) ], [ a[ 0 ], a[ 1 ] + 0.75, r2( y( k + 1 ) ) ] ], c = sh )
	add( 'quad', p = [ [ c2[ 0 ], c2[ 1 ] + 0.9, 9.9 ], [ c2[ 0 ], c2[ 1 ] - 1.2, 9.9 ], [ c2[ 0 ] - 1.7, c2[ 1 ] - 1.2, 17.4 ], [ c2[ 0 ] - 1.7, c2[ 1 ] + 0.75, 17.4 ] ], c = '#2b2f36' )
	add( 'quad', p = [ [ c0[ 0 ], c0[ 1 ] - 1, 9.9 ], [ c2[ 0 ], c2[ 1 ] - 1, 9.9 ], [ c2[ 0 ], c2[ 1 ] + 0.9, 9.9 ], [ c0[ 0 ], c0[ 1 ] + 0.9, 9.9 ] ], c = '#55585d', glow = 1 )
	add( 'quad', p = [ [ c0[ 0 ], c0[ 1 ] + 0.75, 17.4 ], [ c2[ 0 ] - 1.7, c2[ 1 ] + 0.75, 17.4 ], [ c2[ 0 ] - 1.7, c2[ 1 ] - 1.2, 17.4 ], [ c0[ 0 ], c0[ 1 ] - 1.2, 17.4 ] ], c = '#3a3f47' )
	sv = - 977.5 # (the block's own wall stands at -977.9 here)
	add( 'glass', a = [ - 4910.5, sv + 0.7 ], b = [ - 4896.0, sv + 0.7 ], n = S, y0 = 5.6, y1 = 8.7, posts = [ 2.4, 4.8, 7.2, 9.6, 12 ], c = '#23483a', hard = 1 )
	slab( - 4910.5, - 4896.0, sv + 0.7, 8.7, 9.8, BLACK, - 0.6, 0.2 )
	name( 'TELIA', - 4907.0, 9.25, 2.6, 0.42, sv + 0.7, o = 0.22 ); name( 'REVAL CAFE', - 4900.5, 9.25, 4.6, 0.45, sv + 0.7, o = 0.22 )
	add( 'glass', a = [ - 4901.4, sv ], b = [ - 4895.9, sv ], n = S, y0 = 9.8, y1 = 17.6, posts = [ 1.8, 3.6 ], c = '#23483a' )
	# the white frame on the roof's edge with CCC, Gym! and H&M
	tv, t0, t1, tb, tt = - 977.2, - 4931.5, - 4895.6, 17.9, 21.0
	for y in ( tb, tt ): add( 'bar', p = [ [ t0 if y == tb else - 4923.5, tv, y ], [ t1, tv, y ] ], s = 0.22, c = '#dfe2e4' )
	for k in range( 8 ): u = - 4923.5 + ( t1 + 4923.5 ) * k / 7; add( 'bar', p = [ [ r2( u ), tv, tb ], [ r2( u ), tv, tt ] ], s = 0.18, c = '#dfe2e4' )
	name( 'CCC', - 4917.3, 19.5, 6.6, 1.75, tv, o = 0.3, big = 2 ); name( 'GYM!', - 4907.4, 19.5, 6.6, 1.7, tv, o = 0.3, big = 2 ); name( 'H&M', - 4899.4, 19.5, 5.2, 1.8, tv, o = 0.3, fg = '#d3202c', big = 2 )
	# the pylon: COOP upright on black
	slab( - 4895.6, - 4892.1, - 977.6, 8.9, 22.2, BLACK, - 0.9, 0.9 )
	add( 'sign', s = 'COOP', at = [ - 4893.85, - 977.6 ], n = S, y = 16.6, w = 9.4, h = 1.95, o = 0.9, fg = WHITE, big = 2, rot = 1, weight = 900 )
	# (its feet)
	for u in ( - 4895.2, - 4892.5 ): add( 'bar', p = [ [ u, - 977.0, 5.2 ], [ u, - 977.0, 8.9 ] ], s = 0.3, c = '#2b2e33', hard = 1 )

	# ---- the east side by Mõisa tee: Euronics on the upper wall, a glazed strip on the ground, Gym!'s stair cage at the corner ----
	EN = [ 0.9075, 0.4201 ]; P = lambda x, z: [ r2( v ) for v in uv_of( x, z ) ]
	add( 'glass', a = P( - 4849.9, 1136.5 ), b = P( - 4850.3, 1104 ), n = EN, y0 = 5.4, y1 = 9.0, posts = [ 5, 10, 15, 20, 25, 30 ], c = '#23483a', hard = 1 )
	add( 'sign', s = 'EURONICS', at = P( - 4849.9, 1127 ), n = EN, y = 14.4, w = 13, h = 1.7, fg = '#5a86f0', o = 0.15, big = 2 )
	cage = [ ( - 4863.0, 1138.6 ), ( - 4851.6, 1138.6 ), ( - 4851.6, 1144.2 ), ( - 4863.0, 1144.2 ) ]
	add( 'quad', p = [ [ *P( *c ), 14.3 ] for c in reversed( cage ) ], c = '#8f979c', both = 1 ); add( 'quad', p = [ [ *P( *c ), 9.6 ] for c in reversed( cage ) ], c = '#5b6065', both = 1 )
	for x, z in ( cage[ 1 ], cage[ 2 ], cage[ 3 ], ( - 4857.3, 1144.2 ) ): add( 'bar', p = [ [ *P( x, z ), 5.0 ], [ *P( x, z ), 14.3 ] ], s = 0.22, c = '#2b2e33', hard = 1 )
	add( 'bar', p = [ [ *P( - 4851.6, 1143.4 ), 5.6 ], [ *P( - 4851.6, 1139.6 ), 9.6 ] ], s = 0.5, c = '#54595e' ) # the stair's stringer
	add( 'sign', s = 'GYM!', at = P( - 4851.5, 1141.4 ), n = EN, y = 12.3, w = 4.6, h = 1.4, fg = WHITE, o = 0.15, big = 2 )
	for z in ( 1140.2, 1143.0 ): add( 'bar', p = [ [ *P( - 4851.3, z ), 5.4 ], [ *P( - 4851.3, z ), 8.4 ] ], s = 0.35, c = '#f0e616', glow = 1 )

	# ---- the flag poles in front ----
	for p, c in [ ( v, '#1f8c84' ) for v in ( 518, 566, 616, 668, 717, 767 ) ] + [ ( 1287, '#3b6fc4' ), ( 1332, '#e8c62a' ), ( 1380, '#7fb2e0' ) ]:
		u = r2( X( p ) ); g = ground( u ); add( 'bar', p = [ [ u, - 968.3, r2( g - 0.4 ) ], [ u, - 968.3, r2( g + 14 ) ] ], s = 0.13, c = '#e4e7e9', hard = 1 )
		add( 'quad', p = [ [ u, - 968.3, r2( g + 12.2 ) ], [ u + 1.5, - 968.1, r2( g + 11.9 ) ], [ u + 1.5, - 968.1, r2( g + 13.5 ) ], [ u, - 968.3, r2( g + 13.9 ) ] ], c = c, both = 1 )
	for p in ( 47, 240, 437, 645, 868 ):
		u = r2( Z( p / 4 ) ); g = ground( u ); add( 'bar', p = [ [ u, - 969.2, r2( g - 0.4 ) ], [ u, - 969.2, r2( g + 14 ) ] ], s = 0.13, c = '#e4e7e9', hard = 1 )
		add( 'quad', p = [ [ u, - 969.2, r2( g + 12.2 ) ], [ u + 1.5, - 969.0, r2( g + 11.9 ) ], [ u + 1.5, - 969.0, r2( g + 13.5 ) ], [ u, - 969.2, r2( g + 13.9 ) ] ], c = '#1c7a4c', both = 1 )

	# ---- the totem at the Haabersti junction: a dark shaft of four faces, a ring round its head (lidar: 11 m across, top 26.6) ----
	tu, tw = uv_of( - 4808.5, 1257.0 ); h = 2.1
	for n, ( a, b ) in ( ( S, ( ( - h, h ), ( h, h ) ) ), ( N, ( ( h, - h ), ( - h, - h ) ) ), ( E, ( ( h, h ), ( h, - h ) ) ), ( W, ( ( - h, - h ), ( - h, h ) ) ) ):
		add( 'slab', a = [ r2( tu + a[ 0 ] ), r2( tw + a[ 1 ] ) ], b = [ r2( tu + b[ 0 ] ), r2( tw + b[ 1 ] ) ], n = n, y0 = 6.4, y1 = 26.3, c = '#1b1e22', o = 0.02, hard = 1 )
		mid = [ r2( tu + n[ 0 ] * h ), r2( tw + n[ 1 ] * h ) ]
		if n in ( N, E, W ) or n == S:
			for s, y, c in ( ( 'EURONICS', 19.6, '#ffd83a' ), ( 'SPORTLAND', 18.5, '#ff6a3c' ), ( 'APOLLO', 17.4, '#f0642a' ), ( 'RADEMAR', 16.3, WHITE ), ( 'ROCCA AL MARE', 12.6, WHITE ), ( 'COOP', 10.0, '#6f9bff' ) ): add( 'sign', s = s, at = mid, n = n, y = y, w = 3.7, h = 0.6, o = 0.04, fg = c )
	R = 5.4; ring = [ [ r2( tu + R * math.cos( - 2 * math.pi * k / 14 ) ), r2( tw + R * math.sin( - 2 * math.pi * k / 14 ) ) ] for k in range( 15 ) ]
	add( 'slats', p = ring, y0 = 22.4, y1 = 26.6, count = 1, c = [ '#1d2024', '#1d2024' ], both = 1 )
	for n in ( S, N, E, W ): add( 'sign', s = 'ROCCA AL MARE', at = [ r2( tu + n[ 0 ] * R ), r2( tw + n[ 1 ] * R ) ], n = n, y = 24.5, w = 5.2, h = 1.2, o = 0.12, fg = WHITE )
	for n in ( S, E ): add( 'bar', p = [ [ r2( tu - n[ 0 ] * R ), r2( tw - n[ 1 ] * R ), 22.6 ], [ r2( tu + n[ 0 ] * R ), r2( tw + n[ 1 ] * R ), 22.6 ] ], s = 0.2, c = '#2f8f86' )

	# ---- doors on the roof car park: the glass house over the stairs, the stair house by the gym ----
	for x, z, n, w in ( ( - 4942, 1122.2, [ 0.4201, - 0.9075 ], 9 ), ( - 4899.6, 1114.3, [ - 0.9075, - 0.4201 ], 4 ) ):
		a = P( x, z ); r = [ n[ 1 ], - n[ 0 ] ]
		add( 'slab', a = [ r2( a[ 0 ] - r[ 0 ] * w / 2 ), r2( a[ 1 ] - r[ 1 ] * w / 2 ) ], b = [ r2( a[ 0 ] + r[ 0 ] * w / 2 ), r2( a[ 1 ] + r[ 1 ] * w / 2 ) ], n = n, y0 = 21.3, y1 = 21.6, c = '#2b2e33', o = 1.3 )
		add( 'sign', s = 'ROCCA AL MARE', at = a, n = n, y = 21.0, w = w - 0.4, h = 0.42, o = 0.2, bg = '#23262b', bw = w - 0.2, bh = 0.62, fg = WHITE, glow = 1 )
	return A
