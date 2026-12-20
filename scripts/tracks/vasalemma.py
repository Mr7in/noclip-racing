# Vasalemma rallikrossirada (Vasalemma alevik, Lääne-Harju vald; a flooded limestone quarry, in use since 1980) -> src/vasalemma-data.json, public/terrain-crisp.json
#   python3 scripts/tracks/vasalemma.py [overlay.jpg]        needs numpy, scipy, opencv, laspy[lazrs]; public/city
# Martin, 20 Dec 2026: enlarge the play area so one can drive there, build the rallycross track, put it among the races.
# - the layout is the official one of the Estonian championship round of 7 Aug 2021 (rally.ee/documents/rk20210807_vasalemma.pdf, Lisa 1): 1 380 m, 10..14 m
#   wide, anticlockwise, start / finish on the causeway between the lakes, asphalt and gravel as drawn there, two jumps ("trampliin"), a joker lap
#   at marshals' post 2, seven posts, the service park north of the road
# - the middle line is traced on the 2016 orthophoto (Maa-amet WMS `ajalooline`, of2016aero: a dry year, the causeway stands clear of the water) and pulled
#   to the middle of the pale road; today (2024, 2026) the causeway and two bends are flooded
# - heights: ground points of the lidar flights of 2009, 2016, 2020 and 2024, without each year's water. The lakes stand at 21.7 m in the game (scripts/city-add/build.py)
# - the two jumps are not in any flight (they were put up for the race): their places are the plan's, their shape (JUMP) is ours
# The rest is scripts/tracks/jaanimae.py's recipe.
import json, os, subprocess, sys, urllib.parse
import numpy as np, cv2, laspy
from scipy.ndimage import gaussian_filter1d, median_filter, gaussian_filter, binary_closing, distance_transform_edt
from scipy.interpolate import LinearNDInterpolator
from scipy.optimize import lsq_linear
from scipy.spatial import cKDTree
import scipy.sparse as sp
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
CACHE = os.path.join( ROOT, '.cache', 'vasalemma' ); os.makedirs( CACHE, exist_ok = True )
OE, ON = 542000, 6589000; LAKE = 21.7; DRY = LAKE + 0.45 # nothing of the track lies lower
def get( f, url ):
	f = os.path.join( CACHE, f )
	if not os.path.exists( f ): subprocess.run( [ 'curl', '-sS', '-f', '-m', '400', '-A', 'tallinn-racing-build/1.0', '-o', f, url ], check = True )
	return f
PB = ( 515680, 6565580, 516220, 6566180 ); S = 4
IMG = cv2.imread( get( 'of2016aero.png', 'https://kaart.maaamet.ee/wms/ajalooline?' + urllib.parse.urlencode( dict( service = 'WMS', version = '1.1.1', request = 'GetMap', layers = 'of2016aero', styles = '', srs = 'EPSG:3301', bbox = '%d,%d,%d,%d' % PB, width = ( PB[ 2 ] - PB[ 0 ] ) * S, height = ( PB[ 3 ] - PB[ 1 ] ) * S, format = 'image/png' ) ) ) )
HSV = cv2.cvtColor( cv2.GaussianBlur( IMG, ( 0, 0 ), 2 ), cv2.COLOR_BGR2HSV ).astype( np.float32 )
px = lambda Q: np.c_[ ( np.atleast_2d( Q )[ :, 0 ] - PB[ 0 ] ) * S, ( PB[ 3 ] - np.atleast_2d( Q )[ :, 1 ] ) * S ]
def at( Q ): p = np.round( px( Q ) ).astype( int ); return HSV[ np.clip( p[ :, 1 ], 0, HSV.shape[ 0 ] - 1 ), np.clip( p[ :, 0 ], 0, HSV.shape[ 1 ] - 1 ) ]
road = lambda c: ( c[ :, 1 ] < 32 ) & ( c[ :, 2 ] > 150 )
V = lambda l: np.array( [ [ PB[ 0 ] + x * 0.29677, PB[ 3 ] - y * 0.29677 ] for x, y in l ] ) # pixels of the picture the line was traced on (1 820 wide)

# ---- the lap as traced, in the driving direction (anticlockwise), from the start on the causeway ----
TRACE = V( [ ( 985, 762 ), ( 900, 855 ), ( 820, 948 ), ( 770, 1004 ), ( 735, 1038 ), ( 690, 1066 ), ( 645, 1077 ), ( 600, 1070 ), ( 555, 1048 ), ( 500, 1015 ), ( 450, 992 ), ( 405, 983 ), ( 350, 990 ), ( 290, 1010 ), ( 240, 1037 ), ( 210, 1073 ), ( 196, 1120 ),
	( 185, 1180 ), ( 187, 1220 ), ( 200, 1262 ), ( 230, 1305 ), ( 275, 1350 ), ( 330, 1402 ), ( 390, 1457 ), ( 440, 1502 ), ( 480, 1535 ), ( 530, 1560 ), ( 600, 1572 ), ( 670, 1563 ), ( 740, 1548 ), ( 830, 1520 ), ( 930, 1490 ), ( 1020, 1443 ), ( 1110, 1390 ),
	( 1200, 1340 ), ( 1275, 1305 ), ( 1330, 1265 ), ( 1380, 1205 ), ( 1410, 1140 ), ( 1422, 1060 ), ( 1428, 1000 ), ( 1450, 960 ), ( 1490, 938 ), ( 1535, 922 ), ( 1563, 885 ), ( 1580, 830 ), ( 1594, 750 ), ( 1592, 690 ), ( 1570, 640 ), ( 1545, 600 ),
	( 1500, 552 ), ( 1455, 530 ), ( 1400, 518 ), ( 1355, 524 ), ( 1310, 545 ), ( 1275, 560 ), ( 1240, 562 ), ( 1217, 548 ), ( 1214, 525 ), ( 1232, 502 ), ( 1270, 468 ), ( 1335, 415 ), ( 1400, 358 ), ( 1438, 308 ), ( 1452, 258 ), ( 1440, 212 ), ( 1408, 186 ), ( 1372, 190 ),
	( 1345, 220 ), ( 1318, 268 ), ( 1280, 335 ), ( 1238, 400 ), ( 1192, 465 ), ( 1155, 528 ), ( 1135, 585 ), ( 1100, 635 ), ( 1050, 690 ) ] )
JOKER = V( [ ( 262, 1330 ), ( 300, 1346 ), ( 345, 1350 ), ( 395, 1348 ), ( 432, 1362 ), ( 450, 1395 ), ( 458, 1440 ), ( 472, 1485 ), ( 505, 1528 ), ( 545, 1553 ) ] )
ASPHALT = [ ( ( 1120, 605 ), ( 218, 1062 ) ), ( ( 1545, 915 ), ( 1395, 186 ) ) ] # from, to along the lap (the plan's black stretches); the rest is gravel (red)
JUMPS = [ ( 1262, 362 ), ( 1478, 541 ) ]; JUMP = ( 11.0, 0.6, 12.0 ) # run up, height, run out (m)

def resample( P, step ):
	Q = np.vstack( [ P, P[ :1 ] ] ); s = np.r_[ 0, np.cumsum( np.hypot( *np.diff( Q, axis = 0 ).T ) ) ]; n = int( round( s[ -1 ] / step ) ); t = np.arange( n ) * s[ -1 ] / n
	return np.c_[ np.interp( t, s, Q[ :, 0 ] ), np.interp( t, s, Q[ :, 1 ] ) ], s[ -1 ]
def curv( Q, k = 3 ): a, b_, c_ = np.roll( Q, k, 0 ), Q, np.roll( Q, -k, 0 ); u, v = b_ - a, c_ - b_; return np.arctan2( u[ :, 0 ] * v[ :, 1 ] - u[ :, 1 ] * v[ :, 0 ], ( u * v ).sum( 1 ) ) / ( ( np.hypot( *u.T ) + np.hypot( *v.T ) ) / 2 )
def normals( P ): T = np.roll( P, -2, axis = 0 ) - np.roll( P, 2, axis = 0 ); T /= np.hypot( *T.T )[ :, None ]; return T, np.c_[ -T[ :, 1 ], T[ :, 0 ] ]
def wrapfill( h, bad ): i = np.arange( len( h ) ); g = ~bad; return np.interp( i, np.r_[ i[ g ] - len( h ), i[ g ], i[ g ] + len( h ) ], np.tile( h[ g ], 3 ) )
RMAX = 8.5
def reach( P, Nl, side ):
	R = np.arange( -1.0, 11.01, 0.25 ); o = np.zeros( len( P ) )
	for i in range( len( P ) ): g = road( at( P[ i ] + side * Nl[ i ] * R[ :, None ] ) ); run = np.convolve( ( ~g[ 4: ] ).astype( float ), np.ones( 3 ), 'valid' ) >= 3; o[ i ] = R[ 4 + int( np.argmax( run ) ) ] if run.any() else 99
	return o
spread = lambda b, k = 3: np.convolve( np.r_[ b[ -k: ], b, b[ :k ] ].astype( float ), np.ones( 2 * k + 1 ), 'valid' ) > 0
P, _ = resample( TRACE, 1.0 ); P = gaussian_filter1d( P, 4, axis = 0, mode = 'wrap' ); P, L = resample( P, 1.0 )
for it in range( 6 ):
	T, Nl = normals( P ); a, b = reach( P, Nl, 1 ), reach( P, Nl, -1 ); bad = spread( ( a > RMAX ) | ( b > RMAX ) | ( a + b < 7 ) ) # junctions, loose rock beside the road, shadows: the traced line counts
	sh = gaussian_filter1d( median_filter( np.where( bad, 0, ( a - b ) / 2 ), 15, mode = 'wrap' ), 8, mode = 'wrap' ); P = P + Nl * ( np.clip( sh, -1.5, 1.5 ) * 0.5 )[ :, None ]
	P = gaussian_filter1d( P, 3, axis = 0, mode = 'wrap' ); P, L = resample( P, 1.0 )
ix = lambda q: int( np.argmin( np.hypot( *( P - V( [ q ] )[ 0 ] ).T ) ) )
P = np.roll( P, -ix( ( 985, 762 ) ), axis = 0 ); T, Nl = normals( P ); n = len( P ); step = L / n; kc = curv( P )
assert ( P[ :, 0 ] * np.roll( P[ :, 1 ], -1 ) - np.roll( P[ :, 0 ], -1 ) * P[ :, 1 ] ).sum() > 0, 'anticlockwise'
H = {}
for side in ( 1, -1 ):
	h = reach( P, Nl, side ); bad = spread( ( h > RMAX ) | ( h < 3 ) ); h = gaussian_filter1d( median_filter( wrapfill( h, bad ), 15, mode = 'wrap' ), 4, mode = 'wrap' ); h = np.clip( h, 5.0, 6.8 ) # (the plan: 10..14 m)
	H[ side ] = h; print( 'side', side, 'width not readable off the photo: %d m' % bad.sum() )
# two legs side by side (the two ramps where they part): never one over the other, 1.2 m of ground between
TR = cKDTree( P ); dfar = np.full( n, 1e9 )
for i in range( n ):
	q = np.array( TR.query_ball_point( P[ i ], 16 ) ); q = q[ np.abs( ( q - i + n // 2 ) % n - n // 2 ) > 35 ]
	if len( q ): j = q[ np.argmin( np.hypot( *( P[ q ] - P[ i ] ).T ) ) ]; sd = 1 if ( P[ j ] - P[ i ] ) @ Nl[ i ] > 0 else -1; H[ sd ][ i ] = min( H[ sd ][ i ], max( 3.6, np.hypot( *( P[ j ] - P[ i ] ) ) / 2 - 0.6 ) )
for side in ( 1, -1 ): h = gaussian_filter1d( -median_filter( -H[ side ], 5, mode = 'wrap' ), 2, mode = 'wrap' ); k = gaussian_filter1d( kc, 1.5, mode = 'wrap' ) * side; H[ side ] = np.minimum( h, 0.93 / np.maximum( k, 1e-3 ) )
HL, HR = H[ 1 ], H[ -1 ]
sf = np.full( n, 3 )
for a, b in ASPHALT: i, j = ix( a ), ix( b ); sf[ [ ( i + k ) % n for k in range( ( j - i ) % n ) ] ] = 1

# ---- the ground: four flights, each without its own water ----
BX = ( 515500, 6565540, 516260, 6566300 ); WET = { 2009: 21.5, 2016: 22.0, 2020: 22.62, 2024: 23.05 }
def lidar( y ):
	o = []
	for q in ( 565515, 566515, 566516, 565516 ):
		l = laspy.read( get( '%d_%d_tava.laz' % ( q, y ), 'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut=%d&andmetyyp=lidar_laz_tava&dl=1&f=%d_%d_tava.laz&page_id=614' % ( q, q, y ) ) )
		x, m, z, c = [ np.array( v ) for v in ( l.x, l.y, l.z, l.classification ) ]; k = ( ( c == 2 ) | ( c == 8 ) ) & ( x > BX[ 0 ] ) & ( x < BX[ 2 ] ) & ( m > BX[ 1 ] ) & ( m < BX[ 3 ] ) & ( z > WET[ y ] ); o.append( np.c_[ x, m, z ][ k ] )
	return np.vstack( o )
CITY = os.path.join( ROOT, 'public', 'city' ); EDG = {}
def node( kind, gx, gy ):
	def raw( a, b ):
		k = '%s_%d_%d' % ( kind, a // 400, b // 400 )
		if k not in EDG: EDG[ k ] = np.fromfile( os.path.join( CITY, k + '.bin' ), np.int16 ).reshape( 401, 401 )
		return EDG[ k ][ b % 400, a % 400 ] * ( 0.5 if kind == 's' else 1 )
	return ( raw( gx, gy ) + raw( gx + 1, gy ) + raw( gx, gy + 1 ) + raw( gx + 1, gy + 1 ) ) / 4
def game( e, m ): gx, gy = ( e - 526000 ) / 5, ( m - 6570000 ) / 5; i, j = int( gx // 1 ), int( gy // 1 ); f, k = gx - i, gy - j; return ( ( node( 's', i, j ) * ( 1 - f ) + node( 's', i + 1, j ) * f ) * ( 1 - k ) + ( node( 's', i, j + 1 ) * ( 1 - f ) + node( 's', i + 1, j + 1 ) * f ) * k ) / 10
PTS = []
for y in WET:
	q = lidar( y ); m = np.where( ( q[ :, 0 ] < 515680 ) & ( q[ :, 1 ] > 6565900 ) )[ 0 ]; m = m[ :: max( 1, len( m ) // 1500 ) ]; dz = np.array( [ game( *q[ i, :2 ] ) - q[ i, 2 ] for i in m ] ); o = np.median( dz ); q[ :, 2 ] += o; PTS.append( q )
	print( y, 'lidar: %d points, %+.2f m to the game, spread %.2f' % ( len( q ), o, np.percentile( np.abs( dz - o ), 80 ) ) )
PT = np.vstack( PTS )
GX0, GN0, GX1, GN1 = BX; e2, n2 = np.meshgrid( np.arange( GX0, GX1 + 1, 2.0 ), np.arange( GN0, GN1 + 1, 2.0 ) )
# a mean per 1 m cell first: the new flights have 60 times the points of the old ones
c = ( ( PT[ :, 0 ] - GX0 ) // 1 ).astype( int ) * 4000 + ( ( PT[ :, 1 ] - GN0 ) // 1 ).astype( int ); _, inv, cnt = np.unique( c, return_inverse = True, return_counts = True ); CP = np.c_[ [ np.bincount( inv, PT[ :, k ] ) / cnt for k in range( 3 ) ] ].T
G = LinearNDInterpolator( CP[ :, :2 ] - [ GX0, GN0 ], CP[ :, 2 ] )( e2 - GX0, n2 - GN0 ); bad = np.isnan( G ); G = G[ tuple( distance_transform_edt( bad, return_distances = False, return_indices = True ) ) ]; G = gaussian_filter( G, 0.5 )
# the lakes: the map's own outlines (OSM)
lake = np.zeros( e2.shape, np.uint8 )
for px_ in ( 474, 475 ):
	for py_ in ( 572, 573 ):
		for line in open( '%s/pk_o_%d_%d.txt' % ( CITY, px_, py_ ), encoding = 'utf8' ):
			for w in json.loads( line.partition( '\t' )[ 2 ] ).get( 'wt', [] ):
				if w[ 0 ] == LAKE:
					m = np.zeros( lake.shape, np.uint8 ); cv2.fillPoly( m, [ np.round( np.c_[ ( np.array( r[ ::2 ] ) + OE - GX0 ) / 2, ( ON - np.array( r[ 1::2 ] ) - GN0 ) / 2 ] * 16 ).astype( np.int32 ) for r in w[ 1: ] ], 1, shift = 4 ); lake |= m
lake = lake > 0; print( 'lakes: %.1f ha' % ( lake.sum() * 4 / 1e4 ) )
D, I = TR.query( np.c_[ e2.ravel(), n2.ravel() ] ); d = D.reshape( e2.shape ); idx = I.reshape( e2.shape ); JR = np.vstack( [ np.linspace( JOKER[ k ], JOKER[ k + 1 ], 30 ) for k in range( len( JOKER ) - 1 ) ] ); dj = cKDTree( JR ).query( np.c_[ e2.ravel(), n2.ravel() ] )[ 0 ].reshape( e2.shape )
edge = np.where( ( np.c_[ e2.ravel(), n2.ravel() ] - P[ I ] ).__mul__( Nl[ I ] ).sum( 1 ) > 0, HL[ I ], HR[ I ] ).reshape( e2.shape )
hold = ( d < edge + 2.2 ) | ( dj < 6.5 ) # the road and its verge stand in the lake, whatever the outline says
depth = distance_transform_edt( lake & ~hold ) * 2; G = np.where( depth > 0, np.minimum( G, LAKE - np.clip( 0.1 + depth * 0.28, 0.1, 1.4 ) ), np.maximum( G, np.where( hold, DRY - 0.1, LAKE + 0.12 ) ) )

# ---- the track's own height and cross fall ----
Y = np.zeros( n ); SL = np.zeros( n ); have = np.zeros( n, int ); D0, I0 = TR.query( CP[ :, :2 ] ); off = ( ( CP[ :, :2 ] - P[ I0 ] ) * Nl[ I0 ] ).sum( 1 ); on = ( off < HL[ I0 ] - 0.8 ) & ( off > -HR[ I0 ] + 0.8 ) & ( D0 < 8 ); I1, O1, Z1 = I0[ on ], off[ on ], CP[ on, 2 ]
for i in range( n ):
	di = ( I1 - i + n // 2 ) % n - n // 2; m = np.abs( di ) <= 4; have[ i ] = m.sum()
	if have[ i ] < 6: continue
	w = 1 - np.abs( di[ m ] ) / 5; M = np.c_[ np.ones( m.sum() ), O1[ m ], di[ m ] ]; z = Z1[ m ]
	for _ in range( 5 ): c = np.linalg.lstsq( np.vstack( [ M * w[ :, None ], np.diag( [ 0, 6.0, 1.0 ] ) ] ), np.r_[ z * w, 0, 0, 0 ], rcond = None )[ 0 ]; w = np.maximum( 1 - np.abs( di[ m ] ) / 5, 0.05 ) / ( 1 + ( ( z - M @ c ) / 0.08 ) ** 2 )
	Y[ i ], SL[ i ] = c[ 0 ], c[ 1 ]
gap = have < 6; Y = wrapfill( Y, gap ); SL = wrapfill( np.where( gap, 0, SL ), gap ); raw = Y.copy(); Y = np.maximum( gaussian_filter1d( median_filter( Y, 9, mode = 'wrap' ), 4, mode = 'wrap' ), DRY ); Y = gaussian_filter1d( Y, 4, mode = 'wrap' ); SL = np.clip( gaussian_filter1d( SL, 5, mode = 'wrap' ), -0.06, 0.06 )
JU = []
for q in JUMPS: # a ramp up to a lip, then a longer way down
	i = ix( q ); JU.append( i )
	for k in range( -int( JUMP[ 0 ] ) - 1, int( JUMP[ 2 ] ) + 2 ): t = np.clip( 1 + k / JUMP[ 0 ], 0, 1 ) if k <= 0 else np.clip( 1 - k / JUMP[ 2 ], 0, 1 ); Y[ ( i + k ) % n ] += JUMP[ 1 ] * ( t ** 1.5 if k <= 0 else t * t * ( 3 - 2 * t ) ); SL[ ( i + k ) % n ] *= 0.3
gr = np.gradient( np.r_[ Y[ -5: ], Y, Y[ :5 ] ] )[ 5:-5 ] / step
print( 'height %.1f..%.1f m, steepest %.1f %%, no reading on %d m, lifted over the water %d m' % ( Y.min(), Y.max(), 100 * np.abs( gr ).max(), gap.sum(), ( raw < DRY - 0.05 ).sum() ) )
# the ground beside the track follows it (a shoulder of 1.5 m at its height, then the lidar's)
o_ = ( np.c_[ e2.ravel(), n2.ravel() ] - P[ I ] ).__mul__( Nl[ I ] ).sum( 1 ).reshape( e2.shape ); yt = Y[ idx ] + SL[ idx ] * np.clip( o_, -HR[ idx ], HL[ idx ] ); w = np.clip( ( edge + 3.6 - d ) / 2.6, 0, 1 ); G = G * ( 1 - w ) + ( yt - 0.06 ) * w
site = binary_closing( np.pad( ( d < 14 ) | ( dj < 10 ), 8 ), iterations = 4 )[ 8:-8, 8:-8 ]

# ---- racing line, corners, kerbs none (no kerbs on the 2021 pictures of the place) ----
offl = np.zeros( n ); I_ = np.arange( n )
for it in range( 12 ):
	R = P + Nl * offl[ :, None ]; u = np.roll( R, -1, 0 ) - np.roll( R, 1, 0 ); ds = np.hypot( *u.T ) / 2; t = u / ( 2 * ds )[ :, None ]; m = np.c_[ -t[ :, 1 ], t[ :, 0 ] ]; J = sp.lil_matrix( ( n, n ) )
	for k, c_ in ( ( -1, 1 ), ( 0, -2 ), ( 1, 1 ) ): j = ( I_ + k ) % n; J[ I_, j ] = c_ * ( Nl[ j ] * m ).sum( 1 ) / ds ** 1.5
	r0 = ( ( np.roll( P, 1, 0 ) - 2 * P + np.roll( P, -1, 0 ) ) * m ).sum( 1 ) / ds ** 1.5
	sol = lsq_linear( sp.vstack( [ J.tocsr(), 0.004 * sp.eye( n ) ] ).tocsr(), np.r_[ -r0, 0.004 * offl ], lsq_solver = 'lsmr', bounds = ( -np.maximum( HR - 2.0, 0.05 ), np.maximum( HL - 2.0, 0.05 ) ) ).x; offl += ( sol - offl ) * 0.6
R = P + Nl * gaussian_filter1d( offl, 1, mode = 'wrap' )[ :, None ]; kr = curv( R )
hot = np.abs( gaussian_filter1d( kc, 2, mode = 'wrap' ) ) > 1 / 70; sg = np.sign( kc ); runs = []; z = int( np.argmin( hot ) )
for q in range( n ):
	i = ( z + q ) % n
	if not hot[ i ]: continue
	if runs and ( i - runs[ -1 ][ 1 ] ) % n <= 4 and sg[ i ] == sg[ runs[ -1 ][ 0 ] ]: runs[ -1 ][ 1 ] = i
	else: runs.append( [ i, i ] )
C = []
for a, e in runs:
	ii = [ ( a + k ) % n for k in range( ( e - a ) % n + 1 ) ]; turn = np.degrees( kc[ ii ].sum() * step )
	if abs( turn ) >= 25: C.append( dict( a = a, m = len( ii ), dir = int( np.sign( turn ) ), turn = round( abs( turn ) ), r = round( 1 / np.abs( kc[ ii ] ).max(), 1 ) ) )
C.sort( key = lambda c: c[ 'a' ] )
# ---- tyres: where the real track has its tyre walls, as Martin marked them on the game's map (20 Dec 2026): red and white, some rows with black
# tyres among them. Each mark is snapped to the edge of the track on its side, over the stretch of the lap it covers ----
MARKS = [[[516080,6566121],[516082,6566122],[516084,6566123],[516086,6566125],[516088,6566125],[516090,6566126],[516092,6566126],[516094,6566125],[516096,6566125],[516098,6566124],[516100,6566123],[516101,6566121],[516103,6566120],[516105,6566119],[516105,6566117],[516107,6566116],[516108,6566114],[516108,6566112],[516110,6566111],[516110,6566109],[516110,6566107],[516110,6566105],[516110,6566103],[516110,6566101],[516110,6566099],[516110,6566097]],[[516028,6566013],[516029,6566016],[516029,6566011],[516030,6566018],[516030,6566009],[516032,6566020],[516032,6566008],[516034,6566007],[516036,6566006],[516038,6566005],[516040,6566005],[516042,6566005]],[[516039,6566017],[516039,6566015],[516039,6566013],[516041,6566018],[516041,6566012],[516042,6566020],[516043,6566012],[516044,6566020],[516045,6566012],[516047,6566012],[516049,6566012],[516051,6566012]],[[516146,6565915],[516146,6565913],[516147,6565922],[516147,6565920],[516147,6565918],[516148,6565926],[516148,6565924],[516149,6565932],[516149,6565930],[516149,6565928],[516150,6565935],[516151,6565938]],[[516118,6565905],[516120,6565905],[516122,6565905],[516124,6565905],[516126,6565905],[516128,6565905],[516130,6565905],[516132,6565906],[516134,6565908],[516135,6565912],[516135,6565910],[516136,6565916],[516136,6565914]],[[516098,6565890],[516099,6565892],[516100,6565894],[516102,6565896],[516104,6565898],[516106,6565900],[516108,6565901],[516110,6565901],[516112,6565902],[516114,6565903],[516116,6565904]],[[516106,6565881],[516106,6565879],[516107,6565883],[516108,6565885],[516109,6565888],[516111,6565890],[516113,6565892],[516115,6565893],[516117,6565894],[516119,6565894],[516121,6565895],[516123,6565895],[516125,6565896]],[[516094,6565826],[516094,6565824],[516096,6565829],[516096,6565827],[516098,6565832],[516098,6565830],[516099,6565834],[516100,6565836],[516101,6565839],[516102,6565852],[516102,6565850],[516102,6565848],[516102,6565846],[516102,6565844],[516102,6565842]],[[515866,6565709],[515868,6565709],[515869,6565707],[515870,6565710],[515871,6565708],[515872,6565711],[515873,6565709],[515874,6565711],[515875,6565709],[515876,6565711],[515877,6565709],[515878,6565712],[515879,6565710],[515880,6565712],[515881,6565710],[515882,6565713],[515883,6565711],[515883,6565709],[515883,6565707],[515884,6565713],[515884,6565705],[515885,6565710],[515885,6565708],[515886,6565714],[515886,6565706],[515887,6565711],[515887,6565709],[515888,6565714],[515888,6565707],[515889,6565712],[515889,6565710],[515890,6565715],[515890,6565707],[515891,6565713],[515891,6565710],[515892,6565715],[515892,6565708],[515893,6565713],[515893,6565710],[515894,6565716],[515895,6565714],[515895,6565710],[515896,6565717],[515897,6565715],[515897,6565711],[515897,6565709],[515898,6565718],[515899,6565716],[515899,6565712],[515899,6565710],[515900,6565719],[515901,6565717],[515901,6565713],[515901,6565711],[515901,6565709],[515902,6565720],[515903,6565718],[515903,6565713],[515903,6565711],[515903,6565709],[515904,6565720],[515905,6565718],[515905,6565714],[515905,6565711],[515905,6565709],[515906,6565720],[515907,6565718],[515907,6565715],[515907,6565711],[515907,6565709],[515908,6565720],[515909,6565717],[515909,6565712],[515909,6565710],[515910,6565721],[515910,6565719],[515911,6565717],[515911,6565712],[515911,6565710],[515912,6565721],[515912,6565719],[515913,6565712],[515913,6565710],[515914,6565722],[515914,6565720],[515915,6565712],[515916,6565722],[515916,6565720],[515917,6565713],[515918,6565722],[515918,6565720],[515919,6565714],[515919,6565712],[515920,6565722],[515920,6565720],[515921,6565716],[515921,6565714],[515922,6565721],[515922,6565719],[515923,6565717],[515923,6565715],[515924,6565721],[515925,6565719],[515925,6565717]]]
MARKS += [[[516089,6566116],[516090,6566114],[516091,6566117],[516092,6566115],[516092,6566113],[516094,6566114],[516094,6566112]],[[516075,6566027],[516077,6566028],[516077,6566026],[516079,6566029],[516079,6566027],[516081,6566029],[516081,6566027],[516083,6566030],[516083,6566028],[516085,6566030],[516085,6566028],[516087,6566030],[516087,6566028],[516089,6566030],[516089,6566028],[516091,6566030],[516091,6566028],[516093,6566030],[516093,6566028],[516095,6566030],[516095,6566028],[516097,6566030],[516097,6566028],[516099,6566030],[516099,6566028],[516101,6566029]],[[516003,6565997],[516004,6565995],[516005,6565998],[516006,6565996],[516007,6566000],[516007,6565998],[516008,6566004],[516008,6566002],[516008,6565996],[516009,6566000],[516009,6565998],[516010,6566005],[516010,6566003],[516011,6566001]],[[515858,6565867],[515858,6565865],[515860,6565867],[515860,6565865],[515862,6565867],[515862,6565865],[515862,6565863],[515864,6565866],[515864,6565864],[515866,6565866],[515866,6565864],[515868,6565866],[515868,6565864],[515870,6565866],[515870,6565864],[515872,6565866],[515872,6565864],[515874,6565867],[515874,6565865],[515874,6565863],[515876,6565866]],[[515836,6565864],[515837,6565862],[515838,6565865],[515839,6565863],[515839,6565861],[515841,6565863],[515841,6565861],[515841,6565859],[515843,6565862],[515843,6565860],[515845,6565862],[515845,6565860],[515845,6565858],[515847,6565861],[515847,6565859],[515848,6565857],[515849,6565861],[515849,6565859],[515850,6565857],[515851,6565860],[515852,6565858],[515852,6565856],[515854,6565859],[515854,6565857],[515854,6565855],[515856,6565858],[515856,6565856],[515856,6565854],[515858,6565857],[515858,6565855],[515860,6565856],[515860,6565854],[515862,6565856],[515862,6565854],[515864,6565856],[515864,6565854],[515866,6565855],[515866,6565853],[515868,6565855],[515868,6565853],[515870,6565855],[515870,6565853],[515872,6565854],[515872,6565852],[515874,6565854],[515874,6565852],[515876,6565854],[515876,6565852],[515878,6565855],[515878,6565853],[515880,6565856],[515880,6565854],[515882,6565857],[515882,6565855],[515884,6565858],[515884,6565856],[515884,6565854],[515886,6565859],[515886,6565857],[515886,6565855],[515888,6565860],[515888,6565858],[515888,6565856],[515890,6565861],[515890,6565859],[515890,6565857],[515892,6565861],[515892,6565859],[515894,6565862],[515894,6565860],[515896,6565862],[515896,6565860],[515898,6565864],[515898,6565862],[515900,6565866],[515900,6565864],[515900,6565862],[515902,6565868],[515902,6565866],[515902,6565864],[515904,6565868],[515904,6565866]],[[515727,6565819],[515727,6565817],[515727,6565815],[515727,6565813],[515727,6565811],[515728,6565809],[515729,6565819],[515729,6565817],[515729,6565815],[515729,6565813],[515729,6565811],[515729,6565807],[515729,6565805],[515730,6565809],[515730,6565803],[515731,6565811],[515731,6565807],[515731,6565805],[515731,6565801],[515732,6565809],[515732,6565803],[515732,6565799],[515732,6565797],[515733,6565801],[515734,6565799],[515734,6565797],[515735,6565795],[515736,6565798],[515736,6565793],[515737,6565796],[515738,6565794],[515738,6565792],[515738,6565790],[515740,6565794],[515740,6565792],[515740,6565790],[515740,6565788],[515742,6565789],[515742,6565787],[515743,6565785],[515744,6565788],[515745,6565786],[515745,6565784],[515746,6565782],[515747,6565786],[515747,6565784],[515747,6565780],[515748,6565782]]] # his second pass the same evening (yellow): the inside of the north hairpin, by the tight hairpin, the long left bend by the lake, the west bend
TY = []; TP = []
HINT = { 1: 1058 } # the mark between the tight hairpin and the leg beside it belongs to the hairpin (by the nearest middle line it would be the leg's)
def free( e, m = 1.0 ): # off every leg's own asphalt by m, and off the joker
	for j in TR.query_ball_point( e, 22 ):
		v = e - P[ j ]; al = v @ T[ j ]; o = v @ Nl[ j ]
		if abs( al ) < 0.8 and -HR[ j ] - m < o < HL[ j ] + m: return False
	return np.hypot( *( JR - e ).T ).min() > 5.5
for r, mk in enumerate( MARKS ):
	q = np.array( mk, float ); _, ii = TR.query( q )
	if r in HINT: w = np.arange( HINT[ r ] - 40, HINT[ r ] + 41 ) % n; ii = w[ np.argmin( np.hypot( *( P[ w ][ None ] - q[ :, None ] ).transpose( 2, 0, 1 ) ), axis = 1 ) ]
	o = ( ( q - P[ ii ] ) * Nl[ ii ] ).sum( 1 ); side = 1 if np.median( o ) > 0 else -1
	c = int( np.median( ii ) ); rel = ( ii - c + n // 2 ) % n - n // 2; rel = rel[ np.abs( rel ) < 70 ]; a, e = c + rel.min() - 2, c + rel.max() + 2
	row = []
	for t in np.arange( a, e + 0.01, 0.1 ):
		i = int( round( t ) ) % n; f = t - np.floor( t ); i0, i1 = int( np.floor( t ) ) % n, int( np.floor( t ) + 1 ) % n
		base = P[ i0 ] * ( 1 - f ) + P[ i1 ] * f; nl = Nl[ i0 ] * ( 1 - f ) + Nl[ i1 ] * f; nl /= np.hypot( *nl ); w = H[ side ][ i0 ] * ( 1 - f ) + H[ side ][ i1 ] * f
		p = base + side * nl * ( w + 1.7 )
		if ( row and np.hypot( *( p - row[ -1 ] ) ) < 0.72 ) or not free( p ): continue
		row.append( p )
	if len( row ) > 2: TY.append( row ); TP.append( r % 2 ) # every other mark: black tyres among the red and white
	print( 'tyre mark %d: lap %d..%d, %s side, %d tyres' % ( r + 1, a % n, e % n, 'left' if side > 0 else 'right', len( row ) ) )
# ---- gates: on the straightest places, none on a jump or beside the joker (its lap must count too) ----
turn = np.array( [ np.abs( np.take( kc, range( i - 8, i + 9 ), mode = 'wrap' ) ).max() for i in range( n ) ] ); no = np.zeros( n, bool ); ja, jb = int( TR.query( JOKER[ 0 ] )[ 1 ] ), int( TR.query( JOKER[ -1 ] )[ 1 ] )
for k in range( -4, ( jb - ja ) % n + 5 ): no[ ( ja + k ) % n ] = True
for j in JU: no[ [ ( j + k ) % n for k in range( -14, 22 ) ] ] = True
GT = [ 0 ]
while n - GT[ -1 ] > 120:
	w = np.arange( GT[ -1 ] + 45, min( GT[ -1 ] + 180, n - 40 ) ); w = w[ ~no[ w ] ]; GT.append( int( w[ np.argmin( turn[ w ] + 0.0004 * np.abs( w - GT[ -1 ] - 80 ) ) ] ) )

# ---- what stands round it ----
wv = lambda e: [ round( float( e[ 0 ] ) - OE, 2 ), round( ON - float( e[ 1 ] ), 2 ) ]; r2 = lambda a: [ round( float( x ), 2 ) for x in a ]
yawof = lambda d: round( float( np.arctan2( d[ 0 ], -d[ 1 ] ) ), 3 )
def beside( q, side, e ): # a place e metres beyond the edge, further out until it is clear of every leg
	i = ix( q )
	while True:
		p = P[ i ] + side * Nl[ i ] * ( H[ side ][ i ] + e )
		if free( p, 2.0 ): return p, i
		e += 0.5; assert e < 14, q
KP = []
for k, ( q, side ) in enumerate( ( ( ( 430, 985 ), -1 ), ( ( 190, 1235 ), -1 ), ( ( 800, 1530 ), -1 ), ( ( 1340, 1255 ), -1 ), ( ( 1500, 935 ), 1 ), ( ( 1300, 440 ), 1 ), ( ( 1430, 320 ), 1 ) ) ): p, i = beside( q, side, 3.2 ); KP.append( [ *wv( p ), yawof( ( P[ i ] - p ) ) ] )
A = np.array( [ 0.985, -0.17 ] ); B_ = np.array( [ 0.17, 0.985 ] ); O = np.array( [ 516018.0, 6566226.0 ] ) # the service park: the gravel lot north of Betooni tee, along the road and across it
# bare limestone: what is pale and colourless on the photo beside the track (rock, gravel, dust), as outlines; and the service park's gravel lot
pale = ( ( HSV[ :, :, 1 ] < 40 ) & ( HSV[ :, :, 2 ] > 138 ) ).astype( np.uint8 )[ ::4, ::4 ]; pale = cv2.morphologyEx( cv2.morphologyEx( pale, cv2.MORPH_CLOSE, np.ones( ( 7, 7 ), np.uint8 ) ), cv2.MORPH_OPEN, np.ones( ( 4, 4 ), np.uint8 ) ); e1, n1 = np.meshgrid( np.arange( pale.shape[ 1 ] ) + PB[ 0 ] + 0.5, PB[ 3 ] - 0.5 - np.arange( pale.shape[ 0 ] ) )
d1 = TR.query( np.c_[ e1.ravel(), n1.ravel() ] )[ 0 ].reshape( pale.shape ); lk = cv2.warpAffine( lake.astype( np.uint8 ), np.float32( [ [ 2, 0, GX0 - PB[ 0 ] ], [ 0, -2, PB[ 3 ] - GN0 ] ] ), ( pale.shape[ 1 ], pale.shape[ 0 ] ), flags = cv2.INTER_NEAREST ); pale[ ( ( d1 > 45 ) | ( lk > 0 ) ) & ( d1 > 10 ) ] = 0; pale[ d1 < 9 ] = 1
ROCK = [ [ wv( ( PB[ 0 ] + q[ 0 ][ 0 ] + 0.5, PB[ 3 ] - q[ 0 ][ 1 ] - 0.5 ) ) for q in cv2.approxPolyDP( c, 0.8, True ) ] for c in cv2.findContours( pale, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE )[ 0 ] if cv2.contourArea( c ) > 40 ] # (holes are rings too: even-odd)
LOT = [ wv( q ) for q in ( ( 515999, 6566211 ), ( 516003, 6566246 ), ( 516040, 6566250 ), ( 516092, 6566228 ), ( 516090, 6566205 ), ( 516060, 6566200 ) ) ]
si = 0; sp_, _i = beside( ( 985, 762 ), 1, 4.5 )
EX = dict( joker = [ wv( q ) for q in JOKER ], jw = 8.5, jumps = JU, kp = KP,
	tents = [ [ *wv( O + A * ( 8.5 * k ) + B_ * u ), yawof( B_ * f ), ( k * 2 + j ) % 10 ] for k in range( 7 ) for j, ( u, f ) in enumerate( ( ( 10, -1 ), ( -6, 1 ) ) ) ],
	lane = [ wv( O + A * q + B_ * 2 ) for q in ( -6, 20, 40, 60 ) ],
	visitors = [ [ *wv( np.array( [ 515938.0, 6566206.0 ] ) + A * 3.2 * k ), yawof( -B_ * ( 1 if k % 3 else -1 ) ) ] for k in range( 12 ) if k not in ( 4, 9 ) ],
	rock = [ [ round( float( c ), 1 ) for q in r for c in q ] for r in ROCK + [ LOT ] ],
	cabin = [ *wv( np.array( [ 516050.0, 6566124.0 ] ) ), yawof( np.array( [ 0.1, 1.0 ] ) ) ], tower = [ *wv( sp_ ), yawof( P[ _i ] - sp_ ) ], board = [ *wv( np.array( [ 516046.0, 6566160.0 ] ) ), yawof( B_ ) ] )
base = 18.0; rows = []
for j in range( site.shape[ 0 ] ):
	i = 0
	while i < site.shape[ 1 ]:
		if not site[ j, i ]: i += 1; continue
		k = i
		while k < site.shape[ 1 ] and site[ j, k ]: k += 1
		z = np.round( ( G[ j, i:k ] - base ) * 100 ).astype( int ); rows.append( [ j, i, int( z[ 0 ] ), *np.diff( z ).tolist() ] ); i = k
v = np.clip( gaussian_filter1d( np.abs( kr ), 4, mode = 'wrap' ) * 14, 0.25, 0.95 )
json.dump( dict( len = round( L, 1 ), P = [ wv( p ) for p in P ], hl = r2( HL ), hr = r2( HR ), line = [ wv( r ) + [ round( float( a ), 2 ) ] for r, a in zip( R, v ) ], corners = C, kerbs = [], tyres = [ [ wv( e ) for e in r ] for r in TY ], tp = TP, gates = GT, sf = sf.tolist(),
	y = r2( Y ), sl = [ round( float( x ), 4 ) for x in SL ], ex = EX, site = dict( x0 = GX0 - OE, z0 = ON - GN0, cell = 2, base = base, rows = rows ) ), open( os.path.join( ROOT, 'src', 'vasalemma-data.json' ), 'w' ), separators = ( ',', ':' ), default = int )

# ---- the game's 5 m terrain: the quarry's banks off the lidar, the lakes' beds, eased into the map's over 20 m ----
own = site | lake | ( distance_transform_edt( ~lake ) * 2 < 24 ); dist = distance_transform_edt( ~own ) * 2; cf = os.path.join( ROOT, 'public', 'terrain-crisp.json' ); cr = json.load( open( cf ) ); side = os.path.join( ROOT, 'scripts', 'tracks', 'vasalemma-crisp.json' )
for k, old in ( json.load( open( side ) ) if os.path.exists( side ) else {} ).items():
	have_ = cr.get( k, [] ); drop = set( old ); cr[ k ] = [ q for i in range( 0, len( have_ ), 3 ) if have_[ i ] not in drop for q in have_[ i : i + 3 ] ]
	if not cr[ k ]: del cr[ k ]
c = 0; mine = {}
for e in range( GX0 + 10, GX1 - 9, 5 ):
	for m in range( GN0 + 10, GN1 - 9, 5 ):
		w = np.clip( 1 - dist[ ( m - GN0 ) // 2, ( e - GX0 ) // 2 ] / 20, 0, 1 )
		if w <= 0: continue
		t = cv2.getRectSubPix( G.astype( np.float32 ), ( 1, 1 ), ( ( e - GX0 ) / 2, ( m - GN0 ) / 2 ) )[ 0, 0 ]; ax, ay = ( e - 526000 ) // 5, ( m - 6570000 ) // 5; h, s = node( 'h', ax, ay ), node( 's', ax, ay ); hh, ss = t * 10 * w + h * ( 1 - w ), t * 10 * w + s * ( 1 - w )
		if abs( ss - s ) < 0.5: continue
		c += 1
		for tx, a in [ ( ax // 400, ax % 400 ) ] + ( [ ( ax // 400 - 1, 400 ) ] if ax % 400 == 0 else [] ):
			for ty, b in [ ( ay // 400, ay % 400 ) ] + ( [ ( ay // 400 - 1, 400 ) ] if ay % 400 == 0 else [] ): k = '%d_%d' % ( tx, ty ); cr.setdefault( k, [] ).extend( [ int( b * 401 + a ), int( round( hh ) ), round( float( ss ), 1 ) ] ); mine.setdefault( k, [] ).append( int( b * 401 + a ) )
json.dump( cr, open( cf, 'w' ), separators = ( ',', ':' ) ); json.dump( mine, open( side, 'w' ), separators = ( ',', ':' ) )
print( 'vasalemma: %.1f m (the plan: 1380), asphalt %d m, width %.1f..%.1f (mean %.1f), corners %d (%s), tyres %d, gates %s, jumps %s, site nodes %d, terrain nodes %d' % ( L, ( sf == 1 ).sum(), ( HL + HR ).min(), ( HL + HR ).max(), ( HL + HR ).mean(), len( C ), ' '.join( '%s%d/%.0f' % ( 'L' if q[ 'dir' ] > 0 else 'R', q[ 'turn' ], q[ 'r' ] ) for q in C ), sum( map( len, TY ) ), GT, JU, site.sum(), c ) )
if len( sys.argv ) > 1:
	im = IMG.copy(); x = lambda Q: np.round( px( np.array( Q ) ) ).astype( np.int32 )
	for i in range( n ): cv2.line( im, *[ tuple( map( int, q ) ) for q in x( [ P[ i ], P[ ( i + 1 ) % n ] ] ) ], ( 40, 40, 40 ) if sf[ i ] == 1 else ( 0, 0, 255 ), 3 )
	for sd in ( 1, -1 ): cv2.polylines( im, [ x( P + sd * Nl * H[ sd ][ :, None ] ) ], True, ( 0, 255, 255 ), 2, cv2.LINE_AA )
	cv2.polylines( im, [ x( R ) ], True, ( 255, 120, 0 ), 2, cv2.LINE_AA ); cv2.polylines( im, [ x( JOKER ) ], False, ( 0, 200, 0 ), 4, cv2.LINE_AA )
	for r in TY:
		for e in r: cv2.circle( im, tuple( map( int, x( e )[ 0 ] ) ), 3, ( 255, 255, 255 ), -1 )
	for j, g in enumerate( GT ): cv2.polylines( im, [ x( [ P[ g ] - Nl[ g ] * 8, P[ g ] + Nl[ g ] * 8 ] ) ], False, ( 0, 255, 0 ) if j else ( 255, 0, 255 ), 5 )
	for j in JU: cv2.polylines( im, [ x( [ P[ j ] - Nl[ j ] * 7, P[ j ] + Nl[ j ] * 7 ] ) ], False, ( 0, 215, 255 ), 9 )
	for k, q in enumerate( KP ): cv2.putText( im, 'KP%d' % ( k + 1 ), tuple( map( int, x( [ q[ 0 ] + OE, ON - q[ 1 ] ] )[ 0 ] ) ), 0, 1, ( 255, 255, 0 ), 3 )
	cv2.imwrite( sys.argv[ 1 ], im, [ cv2.IMWRITE_JPEG_QUALITY, 85 ] )
