# Mustika keskus: its facades as elements of src/mall-kit.js (frame = the map's x, z; heights absolute). build.py imports this.
# Photos (looked at 22 Dec 2026):
#   the whole front from the car park, mustikas ... Coop: coop.ee, Andras Kralla, 27 Oct 2026, two pictures (3500 px; signs are placed by pixel)
#   Bauhof's wing, the west violet screen, the grey front: mustikas.ee, drone pictures by Kaupo Kalda, 16 Sept 2024 (two)
#   the violet sheets, the dark wall under the canopy: parmet.ee (who made them), 2013
# Shops open now: mustikas.ee's own list (wp-json `pood`) and front page, 22 Dec 2026. On a photo but not in the list, so left off: OlyBet,
#   Pro Kosmeetika's board (gone from the wall by Oct 2026), Prisma (its shadow on the east screen), Grimm. JYSK and Euronics (guesses of 5 Dec) are not here.
# Heights: lidar roofs (18.4, 21.5, 21.4) set the photos' scale; thin screens read too low in the lidar.
# Known by: the violet punched screens with the big pink M and `mustikas`; the slatted screen with the blue coop; the orange BAUHOF on Bauhof's roof.
# The M is plain type: the real one is a ribbon, a logo (mall-law.md, article 6).
import math
S, N, E, W = [ 0, 1 ], [ 0, -1 ], [ 1, 0 ], [ -1, 0 ]
VIOLET, GREY, LIGHT, BLACK, WHITE, ORANGE, POST = '#b77da3', '#a3a29e', '#d3d4d3', '#26282b', '#f5f5f5', '#f2611c', '#6f7175'
FRONT = lambda x: 2981.63 - 0.0143 * ( x + 3200 )  # the long front (2023 photo)
B0 = 15.1                                          # underside of every canopy and band
# corners of the front from the south-west round to the east: Bauhof's wing, the west screen, the grey front with its bend, the east screen
P0, P1, P2, P3, P4, P5, P6 = ( -3316, 3034.2 ), ( -3316, 3021 ), ( -3312.3, 3004.8 ), ( -3308.7, 2986.3 ), ( -3296, 2983.0 ), ( -3268.3, 2982.7 ), ( -3251.6, 2982.5 )
r2 = lambda v: round( v, 2 )

class Line: # a wall a -> b read left to right from outside
	def __init__( s, a, b ): s.a, s.b, s.l = a, b, math.dist( a, b ); s.e = [ ( b[ 0 ] - a[ 0 ] ) / s.l, ( b[ 1 ] - a[ 1 ] ) / s.l ]; s.n = [ round( -s.e[ 1 ], 5 ), round( s.e[ 0 ], 5 ) ]
	def at( s, t, o = 0 ): return [ r2( s.a[ 0 ] + s.e[ 0 ] * t + s.n[ 0 ] * o ), r2( s.a[ 1 ] + s.e[ 1 ] * t + s.n[ 1 ] * o ) ]

def solve( pts ): # pixel -> metres along a wall, least squares over known points
	import numpy as np
	u0 = pts[ 0 ][ 1 ]
	a, b, c = np.linalg.lstsq( np.array( [ [ u - u0, 1, -x * ( u - u0 ) ] for x, u in pts ], float ), np.array( [ x for x, u in pts ], float ), rcond = None )[ 0 ]
	return lambda x: float( ( b - x ) / ( c * x - a ) ) + u0

def facade( way ):
	A = []; add = lambda t, **k: A.append( dict( t = t, **k ) )
	def sign( L, s, t, y, w, h, o = 0.15, **k ): add( 'sign', s = s, at = L.at( t ), n = L.n, y = r2( y ), w = r2( w ), h = r2( h ), o = o, **{ 'fg': WHITE, **k } )
	def slab( L, t0, t1, y0, y1, c, o0 = 0, o = 0.12, **k ): add( 'slab', a = L.at( t0 ), b = L.at( t1 ), n = L.n, y0 = r2( y0 ), y1 = r2( y1 ), c = c, o0 = o0, o = o, **k )
	def ribs( L, y0, y1, c, t0 = 0, t1 = None, h = 0.6, o = 0.12, w = 30 ): # a band of level corrugated sheet, its back and its underside
		t1 = L.l if t1 is None else t1
		add( 'panels', a = L.at( t0 ), b = L.at( t1 ), n = L.n, y0 = y0, y1 = y1, w = w, h = h, c = c, o = o )
	def back( L, y0, y1, d = 0.3, c = '#55585c' ): add( 'quad', p = [ [ *L.at( L.l, -d ), y0 ], [ *L.at( 0, -d ), y0 ], [ *L.at( 0, -d ), y1 ], [ *L.at( L.l, -d ), y1 ] ], c = c ); add( 'quad', p = [ [ *L.at( 0, 0.1 ), y1 ], [ *L.at( L.l, 0.1 ), y1 ], [ *L.at( L.l, -d ), y1 ], [ *L.at( 0, -d ), y1 ] ], c = c )
	def canopy( *p, y = 16.2 ): # its roof and its underside; p clockwise seen from above
		add( 'quad', p = [ [ *q, y ] for q in reversed( p ) ], c = '#4c4e51' ); add( 'quad', p = [ [ *q, B0 ] for q in p ], c = '#6a6c70', glow = 1 )
	def post( x, z, y0 = 11.2 ): add( 'bar', p = [ [ r2( x ), r2( z ), y0 ], [ r2( x ), r2( z ), B0 ] ], s = 0.34, c = POST, hard = 1 )

	WA, WB, WM, G1, G2, EM = Line( P0, P1 ), Line( P1, P2 ), Line( P2, P3 ), Line( P3, P4 ), Line( P4, P5 ), Line( P5, P6 )

	# ---- Bauhof's wing: a light corrugated band on posts, the orange name on the roof edge ----
	for L in ( WA, WB ): ribs( L, B0, 18.6, LIGHT ); back( L, B0, 18.6 )
	canopy( ( -3320.6, 3004.8 ), P2, P1, ( -3320.5, 3021 ) ); canopy( ( -3320.5, 3021 ), P1, P0, ( -3320.3, 3035 ) )
	sign( WB, 'bauhof', WB.l / 2, 20.1, 16.6, 3.1, o = 0.1, fg = ORANGE, weight = 900, big = 3 ); sign( WB, 'EHITUS JA AED', WB.l * 0.68, 18.95, 7.5, 0.55, o = 0.1, fg = '#c9501a' )
	for t in ( 0.08, 0.3, 0.52, 0.74, 0.95 ): add( 'bar', p = [ [ *WB.at( WB.l * t, -0.1 ), 18.5 ], [ *WB.at( WB.l * t, -0.1 ), 20.6 ] ], s = 0.12, c = '#c4c7c9' )
	sign( WA, 'OLYMPIC CASINO', WA.l * 0.62, 15.75, 4.6, 0.5, fg = '#c62a2a' )
	for L, T in ( ( WA, ( 0.3, 4.6, 9 ) ), ( WB, ( 0.3, 5.5, 11 ) ) ):
		for t in T: post( *L.at( t, -0.35 ) )
	back0 = Line( ( -3320.3, 3035 ), ( -3320.6, 2996.5 ) ) # the shops under the canopy
	slab( back0, 0, 10.5, 11.0, B0, '#1d3f9a', 0, 0.06 ); slab( back0, 10.5, 25.5, 11.0, B0, '#7a2f1d', 0, 0.06 )
	add( 'glass', a = back0.at( 12 ), b = back0.at( 24.5 ), n = back0.n, y0 = 11.2, y1 = 14.0, posts = [ 3, 6, 9 ] )
	slab( back0, 17.2, 24.5, 14.05, 14.75, '#c8242c', 0.06, 0.25 ); sign( back0, 'KAUKAASIA AHJULEIB', 20.85, 14.4, 6.8, 0.42, o = 0.28 )
	slab( back0, 25.5, back0.l, 11.0, B0, BLACK, 0, 0.06 )

	# ---- the west screen: violet sheets, Bauhof's orange board, the M, the name and the hours ----
	def violet( L, y1 ):
		ribs( L, B0, y1, VIOLET, h = 1.36, w = 2.0 ); back( L, B0, y1, 0.5, '#6d4a61' )
		for t in ( 0, L.l ): add( 'quad', p = [ [ *L.at( t, 0.12 ), B0 ], [ *L.at( t, -0.5 ), B0 ], [ *L.at( t, -0.5 ), y1 ], [ *L.at( t, 0.12 ), y1 ] ], c = '#8d5f7d', both = 1 )
	TOP = 21.9
	violet( WM, TOP )
	f = lambda p: WM.l * ( p - 860 ) / 398 # by the drone picture's pixel
	slab( WM, f( 886 ), f( 1040 ), 16.6, 20.2, ORANGE, 0.12, 0.3 ); sign( WM, 'bauhof', f( 963 ), 18.7, 6.0, 1.25, o = 0.36, weight = 900, big = 2 ); sign( WM, 'EHITUS JA AED', f( 985 ), 17.55, 4.2, 0.36, o = 0.36 )
	sign( WM, 'M', f( 1146 ), 21.0, 8.4, 3.9, o = 0.6, fg = '#e5187c', weight = 900, big = 3 ); add( 'sign', s = 'M', at = WM.at( f( 1146 ) + 0.12 ), n = WM.n, y = 20.92, w = 8.4, h = 3.9, o = 0.35, fg = '#9c1257', weight = 900, big = 3 )
	sign( WM, 'mustikas', f( 1142 ), 17.6, 7.3, 1.35, big = 2, weight = 800 ); sign( WM, 'E-L 10-20', f( 1142 ), 16.4, 4.2, 0.62 ); sign( WM, 'P 10-18', f( 1142 ), 15.55, 3.2, 0.62 )
	canopy( ( -3313.2, 2986 ), P3, P2, ( -3313.2, 3004.8 ) ); canopy( ( -3320.6, 2996.5 ), ( -3313.2, 2996.5 ), ( -3313.2, 3004.8 ), ( -3320.6, 3004.8 ) )
	for t in ( 0.4, 6.2, 12.2, 18.3 ): post( *WM.at( t, -0.35 ) )
	gl = Line( WM.at( 0.3, -1.6 ), WM.at( WM.l - 1.2, -1.6 ) )
	add( 'glass', a = gl.at( 0 ), b = gl.at( gl.l ), n = gl.n, y0 = 11.1, y1 = 14.9, posts = [ 2.2, 4.4, 6.6, 8.8, 11, 13.2, 15.4 ], hard = 1 )
	slab( gl, 5.0, 6.8, 11.2, 14.0, ORANGE, 0.12, 0.16 ); sign( gl, 'MUSTIKA KESKUS', 12.5, 14.45, 5.4, 0.45, o = 0.2 )

	# ---- the grey front: level ribs, a dark wall behind posts, the names in three heights by the pixel of Coop's picture ----
	for L in ( G1, G2 ): ribs( L, B0, 18.65, GREY ); back( L, B0, 18.65 )
	canopy( ( -3309.6, 2984.6 ), ( -3296, 2980.7 ), P4, P3 ); canopy( ( -3296, 2980.7 ), ( -3268.3, 2980.4 ), P5, P4 )
	for a, b in ( ( ( -3309.6, 2984.6 ), ( -3296, 2980.7 ) ), ( ( -3296, 2980.7 ), ( -3268.3, 2980.4 ) ) ): D = Line( a, b ); slab( D, 0, D.l, 11.0, B0, BLACK, 0, 0.05 )
	for t in ( 0.4, 4.6, 8.9, 13.0 ): post( *G1.at( t, -0.35 ) )
	for k in range( 1, 6 ): post( *G2.at( G2.l * k / 6, -0.35 ), 11.6 )
	X = solve( [ ( 750, -3296 ), ( 1467, -3268.3 ), ( 1870, -3251.4 ), ( 1918, -3247.6 ), ( 2275, -3239.2 ), ( 2390, -3236.8 ) ] ) # the straight front, x by pixel (3500 px)
	lo = lambda p: 410 - ( p - 450 ) * 22 / 1017; hi = lambda p: 318 - ( p - 450 ) * 46 / 1017
	Y = lambda p, q: B0 + ( lo( p ) - q ) * 3.55 / ( lo( p ) - hi( p ) ); K = lambda p: 3.55 / ( lo( p ) - hi( p ) )
	def XG( p ): # the grey front seen aslant: a pixel's width in metres goes with the band's height there
		k = lambda q: sum( K( 750 + ( q - 750 ) * ( i + 0.5 ) / 20 ) for i in range( 20 ) ) * ( q - 750 )
		return P4[ 0 ] + ( P5[ 0 ] - P4[ 0 ] ) * k( p ) / k( 1467 )
	def nm( s, p0, p1, q, h, board = None, bh = 0, wide = 1.0, **k ):
		m = ( p0 + p1 ) / 2
		if m < 750: L, t0, t1 = G1, G1.l * ( p0 - 446 ) / 304, G1.l * ( p1 - 446 ) / 304
		else: L, t0, t1 = G2, XG( p0 ) - P4[ 0 ], XG( p1 ) - P4[ 0 ]
		if board: k.update( bg = board, bw = r2( t1 - t0 ), bh = r2( bh * K( m ) ), o = 0.34 )
		sign( L, s, ( t0 + t1 ) / 2, Y( m, q ), ( t1 - t0 ) * wide, h * K( m ), **k )
	nm( 'D PÄIKE', 474, 548, 332, 24 ); nm( 'KIKA', 570, 614, 338, 20, fg = '#1f8a43' ); nm( 'TERESA', 474, 548, 388, 17, fg = '#2b2f8f' ); nm( 'OMNIVA', 648, 739, 373, 18, ORANGE, 44, 0.75 )
	nm( 'ONOFF', 500, 705, 262, 42, '#f3f3f1', 58, 0.94, fg = '#1d1e20', weight = 900, big = 2 )
	nm( 'VP INTELLIGENT', 768, 824, 348, 14 ); nm( 'ROSALIND', 828, 900, 325, 14 ); nm( 'SPORTFIT', 948, 992, 332, 15, '#2c2d30', 40, 0.86 ); nm( 'KOHVIEKSPRESS', 872, 990, 376, 16 )
	nm( 'NORMAN OPTIKA', 1034, 1120, 322, 20 ); nm( 'TIMES SQUARE', 1145, 1237, 333, 14 ); nm( 'MYSUSHI', 1262, 1342, 310, 18 ); nm( 'HUPPA', 1363, 1452, 303, 24, weight = 900 ); nm( 'SÜDAMEAPTEEK', 1366, 1452, 370, 14, fg = '#c8202c' )
	nm( 'ABAKHAN FABRICS', 752, 850, 256, 15, '#f3dc1f', 62, 0.88, fg = '#1c5b34' ); nm( 'RAHVA RAAMAT', 870, 1035, 262, 24, fg = '#8a2433', o = 0.1 )
	nm( 'KAUP24.EE', 1078, 1201, 238, 22, '#1583d6', 52, 0.8 ); nm( 'PEPCO', 1235, 1324, 235, 24, '#2a8fd8', 56, 0.7, fg = '#f7e13a', weight = 900 )

	# ---- the east screen: the display, no name on it any more ----
	violet( EM, TOP )
	d0, d1 = X( 1553 ) - P5[ 0 ], X( 1745 ) - P5[ 0 ]
	slab( EM, d0, d1, 17.9, 22.5, '#1b1c1f', 0.12, 0.45 ); slab( EM, d0 + 0.2, d1 - 0.2, 18.1, 22.3, '#3b5fc0', 0.45, 0.48, glow = 1 ); sign( EM, 'MUSTIKA KESKUS', ( d0 + d1 ) / 2, 20.2, d1 - d0 - 1, 0.7, o = 0.52 )
	for t in ( 0.4, 5.8, 11.2, EM.l - 0.4 ): post( *EM.at( t, -0.35 ), 11.8 )
	canopy( ( -3268.3, 2980.4 ), ( -3251.6, 2979.9 ), P6, P5 )
	D = Line( ( -3268.3, 2980.4 ), ( -3253.2, 2979.95 ) )
	add( 'glass', a = D.at( 0.2 ), b = D.at( D.l ), n = D.n, y0 = 11.9, y1 = 14.9, posts = [ 2.4, 4.8, 7.2, 9.6, 12 ], hard = 1 ); sign( D, 'MUSTIKA KESKUS', 7.6, 14.5, 5.4, 0.42, o = 0.2 )

	# ---- Gym! and Coop: a light band the whole way, shops under it, dark ribs over it, the slatted screen ----
	F = Line( ( -3252.5, FRONT( -3252.5 ) ), ( -3151.2, FRONT( -3151.2 ) ) ); T = lambda x: x + 3252.5
	ribs( F, 15.2, 16.85, '#dfe0df', h = 0.55, w = 12 )
	C = Line( ( -3237, FRONT( -3237 ) - 0.5 ), ( -3171.2, FRONT( -3171.2 ) - 0.5 ) )
	ribs( C, 16.85, 19.2, '#7d8287', h = 0.6, w = 30, o = 0.05 )
	for k in range( 6 ): slab( C, 0.9 + k * 11, 10.9 + k * 11 if k < 5 else C.l - 0.5, 18.55, 19.1, '#4d6a70', 0.05, 0.12 ) # the strip of windows
	step = ( X( 1700 + 1603 ) - X( 2390 ) ) / 5; posts = [ min( C.l, k * step ) for k in range( int( C.l / step ) + 1 ) ]
	for k in range( 18 ): # single blades with the sky between them
		y = 19.35 + k * 0.345; add( 'quad', p = [ [ *C.at( -1.2, 0.75 ), r2( y ) ], [ *C.at( C.l, 0.75 ), r2( y ) ], [ *C.at( C.l, 0.75 ), r2( y + 0.13 ) ], [ *C.at( -1.2, 0.75 ), r2( y + 0.13 ) ] ], c = '#8b9094', both = 1 )
	for t in posts: add( 'bar', p = [ [ *C.at( t, 0.55 ), 16.8 ], [ *C.at( t, 0.55 ), 25.4 ] ], s = 0.26, c = '#a9adb0' )
	add( 'bar', p = [ [ *C.at( 0, 0.6 ), 25.4 ], [ *C.at( C.l, 0.6 ), 25.4 ] ], s = 0.18, c = '#a9adb0' )
	q = lambda p: step * p # by the screen's posts
	sign( C, 'coop', X( 1700 + 1000 ) + 3237, 22.6, X( 1700 + 1258 ) - X( 1700 + 743 ), 4.0, o = 1.0, fg = '#4a97dc', weight = 900, big = 3 )
	slab( C, q( 3.6 ), q( 3.6 ) + 0.18, 21.0, 24.0, '#3c3f43', 0.95, 1.05 ); sign( C, 'Peremarket', q( 5.12 ), 22.5, q( 2.57 ), 2.0, o = 1.0, fg = '#35383c', weight = 400, big = 2 )
	g0, g1 = T( -3247.6 ), T( -3239.2 )
	sign( F, 'Gym', g0 + 3.45, 18.75, 7.1, 2.9, o = -0.4, big = 3, weight = 800 ); slab( F, g1 - 0.75, g1, 18.3, 20.6, '#ffd21e', -0.6, -0.2 ); slab( F, g1 - 0.75, g1, 17.35, 18.0, '#ffd21e', -0.6, -0.2 )
	for t in ( g0 + 0.8, g0 + 3.2, g0 + 5.6 ): add( 'bar', p = [ [ *F.at( t, -0.7 ), 16.6 ], [ *F.at( t, -0.7 ), 19.6 ] ], s = 0.12, c = '#c4c7c9' )
	px = lambda p: T( X( 1700 + p ) )
	def shop( p0, p1, c, s = None, h = 0.6, y = 13.9, **k ):
		slab( F, px( p0 ), px( p1 ), 11.9, 15.15, c, 0, 0.1 )
		if s: sign( F, s, ( px( p0 ) + px( p1 ) ) / 2, y, ( px( p1 ) - px( p0 ) ) * 0.86, h, o = 0.14, **k )
	shop( 230, 415, '#c4622c', 'CHOW KING', 0.5, 14.8 ); shop( 418, 685, '#f0d21c', 'LUUTAR', 0.7, 13.4, fg = '#1d1e20', weight = 900 )
	add( 'glass', a = F.at( px( 710 ) ), b = F.at( px( 1018 ) ), n = F.n, y0 = 11.9, y1 = 15.0, posts = [ 2.2, 4.4 ], c = '#5d6064' ); slab( F, px( 716 ), px( 1012 ), 13.2, 13.9, '#a8323a', 0.13, 0.16 ); sign( F, 'KEEMILINE PUHASTUS', px( 864 ), 13.55, 5.6, 0.4, o = 0.2 )
	shop( 1070, 1372, ORANGE, 'OMNIVA', 0.6, 13.6 ); shop( 1418, 1608, '#d8242f', 'PIZZAKIOSK', 0.7, 13.7, weight = 900 ); shop( 1608, 1705, '#58a83a' ); shop( 1705, 1830, '#1f58a8', 'COOP', 0.5, 12.8 )

	# ---- Bauhof's name to Tammsaare tee: the photo from above shows its orange letters on that roof edge, not their look ----
	SW = Line( ( -3378.6, 3021.8 ), ( -3320.3, 3035 ) ); sign( SW, 'bauhof', 40, 21.3, 17, 2.9, o = 0.05, fg = ORANGE, weight = 900, big = 3 )

	# ---- the way down: its blue board by the mouth, the beam where the ramp's hall meets the low ceiling ----
	x0, x1, foot, ceil, top = way
	add( 'quad', p = [ [ x0, foot, ceil ], [ x1, foot, ceil ], [ x1, foot, top ], [ x0, foot, top ] ], c = '#8d8b84', both = 1 )
	p = Line( ( x0, 2937.95 ), ( x1, 2938.0 ) ); sign( p, 'MUSTIKA KESKUS  P', p.l / 2, 12.3, 6.6, 0.55, o = 0.2, bg = '#1b5fae', bw = 7.4, bh = 0.95 )
	return A
