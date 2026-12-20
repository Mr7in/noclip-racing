# Jaanimäe rallirada (Jaanimäe Ring, Rahula küla, Saku vald) as it lay in its competition years -> src/jaanimae-data.json, public/terrain-crisp.json
#   python3 scripts/tracks/jaanimae.py [overlay.jpg]        needs numpy, scipy, opencv, pyproj, laspy[lazrs]; public/city for the terrain
# Martin, 20 Dec 2026: the 2007 shape (full length, wide), clockwise (seen on the outer lap). Rahvasprint regulations 2006 / 2007: 1 900 m, 100 % gravel.
# - the middle line starts from OpenStreetMap way 320381503 and is pulled to the middle of the gravel on the Harju 2007 orthophoto (Maa-amet WMS
#   `of2007Harju`); the edges are where the gravel ends on that photo
# - the heights are the lidar of 2009 and 2013 (Maa-amet, ground points, 0.8 a m2 together): the earth banks between the legs are in it. Today's
#   model has 5 m heaps of soil where the paddock was and over the north-east hairpin, so it is not used inside the site
# - the racing line, corners and gates: the recipe of scripts/tracks/laitse.py. No kerbs: a gravel track.
import json, os, subprocess, sys, urllib.parse
import numpy as np, cv2, laspy
from scipy.ndimage import gaussian_filter1d, median_filter, gaussian_filter, binary_closing, binary_fill_holes, binary_dilation, distance_transform_edt
from scipy.interpolate import LinearNDInterpolator
from scipy.optimize import lsq_linear
from scipy.spatial import cKDTree
import scipy.sparse as sp
from pyproj import Transformer
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
CACHE = os.path.join( ROOT, '.cache', 'jaanimae' ); os.makedirs( CACHE, exist_ok = True )
OE, ON = 542000, 6589000
def get( f, url, *a ):
	f = os.path.join( CACHE, f )
	if not os.path.exists( f ): subprocess.run( [ 'curl', '-sS', '-f', '-m', '300', '-A', 'tallinn-racing-build/1.0', '-o', f, url, *a ], check = True )
	return f
# ---- sources ----
T3301 = Transformer.from_crs( 4326, 3301, always_xy = True )
osm = json.load( open( get( 'osm.json', 'https://overpass.openstreetmap.fr/api/interpreter', '--data-urlencode', 'data=[out:json];way(id:320381503);out geom;' ) ) )[ 'elements' ][ 0 ]
RING = np.array( [ T3301.transform( p[ 'lon' ], p[ 'lat' ] ) for p in osm[ 'geometry' ] ] )[ :-1 ]
PB = ( 532440, 6571980, 532860, 6572500 ); S = 5
IMG = cv2.imread( get( 'photo2007.png', 'https://kaart.maaamet.ee/wms/ajalooline?' + urllib.parse.urlencode( dict( service = 'WMS', version = '1.1.1', request = 'GetMap', layers = 'of2007Harju', styles = '', srs = 'EPSG:3301', bbox = '%d,%d,%d,%d' % PB, width = ( PB[ 2 ] - PB[ 0 ] ) * S, height = ( PB[ 3 ] - PB[ 1 ] ) * S, format = 'image/png' ) ) ) )
HSV = cv2.cvtColor( cv2.GaussianBlur( IMG, ( 0, 0 ), 2 ), cv2.COLOR_BGR2HSV ).astype( np.float32 )
px = lambda Q: np.c_[ ( np.atleast_2d( Q )[ :, 0 ] - PB[ 0 ] ) * S, ( PB[ 3 ] - np.atleast_2d( Q )[ :, 1 ] ) * S ]
def at( Q ): p = np.round( px( Q ) ).astype( int ); return HSV[ np.clip( p[ :, 1 ], 0, HSV.shape[ 0 ] - 1 ), np.clip( p[ :, 0 ], 0, HSV.shape[ 1 ] - 1 ) ]
gravel = lambda c: ( c[ :, 1 ] < 34 ) & ( c[ :, 2 ] > 140 ) # pale and colourless; the verges are green (saturation 60+)
def lidar( y ):
	l = laspy.read( get( 'l%d.laz' % y, 'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut=572532&andmetyyp=lidar_laz_tava&dl=1&f=572532_%d_tava.laz&page_id=614' % y ) )
	x, n, z, c = [ np.array( v ) for v in ( l.x, l.y, l.z, l.classification ) ]; m = ( ( c == 2 ) | ( c == 8 ) ) & ( x > 532360 ) & ( x < 532920 ) & ( n < 6572520 ); return np.c_[ x, n, z ][ m ]

# ---- the middle line and the edges ----
def resample( P, step ):
	Q = np.vstack( [ P, P[ :1 ] ] ); s = np.r_[ 0, np.cumsum( np.hypot( *np.diff( Q, axis = 0 ).T ) ) ]; n = int( round( s[ -1 ] / step ) ); t = np.arange( n ) * s[ -1 ] / n
	return np.c_[ np.interp( t, s, Q[ :, 0 ] ), np.interp( t, s, Q[ :, 1 ] ) ], s[ -1 ]
def curv( Q, k = 3 ): a, b_, c_ = np.roll( Q, k, 0 ), Q, np.roll( Q, -k, 0 ); u, v = b_ - a, c_ - b_; return np.arctan2( u[ :, 0 ] * v[ :, 1 ] - u[ :, 1 ] * v[ :, 0 ], ( u * v ).sum( 1 ) ) / ( ( np.hypot( *u.T ) + np.hypot( *v.T ) ) / 2 )
def normals( P ): T = np.roll( P, -2, axis = 0 ) - np.roll( P, 2, axis = 0 ); T /= np.hypot( *T.T )[ :, None ]; return T, np.c_[ -T[ :, 1 ], T[ :, 0 ] ]
def wrapfill( h, bad ): i = np.arange( len( h ) ); g = ~bad; return np.interp( i, np.r_[ i[ g ] - len( h ), i[ g ], i[ g ] + len( h ) ], np.tile( h[ g ], 3 ) )
RMAX = 8.0
def reach( P, Nl, side ):
	R = np.arange( -2.0, 11.01, 0.2 ); o = np.zeros( len( P ) )
	for i in range( len( P ) ):
		g = gravel( at( P[ i ] + side * Nl[ i ] * R[ :, None ] ) ); k = int( np.argmax( g ) ) if g[ :20 ].any() else 10 # (the line may still lie beside the gravel)
		run = np.convolve( ( ~g[ k: ] ).astype( float ), np.ones( 4 ), 'valid' ) >= 4; o[ i ] = R[ k + int( np.argmax( run ) ) ] if run.any() else 99
	return o
P, _ = resample( RING, 1.0 )
for it in range( 10 ):
	P = gaussian_filter1d( P, 2.5, axis = 0, mode = 'wrap' ); P, L = resample( P, 1.0 ); T, Nl = normals( P ); a, b = reach( P, Nl, 1 ), reach( P, Nl, -1 )
	bad = ( a > RMAX ) | ( b > RMAX ) | ( a + b < 4 ) # the junctions: the gravel runs on
	bad = np.convolve( np.r_[ bad[ -3: ], bad, bad[ :3 ] ].astype( float ), np.ones( 7 ), 'valid' ) > 0
	sh = gaussian_filter1d( median_filter( wrapfill( ( a - b ) / 2, bad ), 9, mode = 'wrap' ), 4, mode = 'wrap' ); P = P + Nl * ( np.clip( sh, -2.5, 2.5 ) * 0.7 )[ :, None ]
P = gaussian_filter1d( P, 4, axis = 0, mode = 'wrap' ); P, L = resample( P, 1.0 )
# the start: on the leg that leaves the junction by the way in, 25 m past it (between the hairpin's tyres and the first corner)
s0 = int( np.argmin( np.hypot( *( P - [ 532705, 6572281 ] ).T ) ) ); P = np.roll( P, -s0, axis = 0 )
T, Nl = normals( P ); n = len( P ); step = L / n; kc = curv( P )
assert ( P[ :, 0 ] * np.roll( P[ :, 1 ], -1 ) - np.roll( P[ :, 0 ], -1 ) * P[ :, 1 ] ).sum() < 0, 'clockwise'
H = {}
for side in ( 1, -1 ):
	h = reach( P, Nl, side ); bad = ( h > RMAX ) | ( h < 1.5 ); bad = np.convolve( np.r_[ bad[ -3: ], bad, bad[ :3 ] ].astype( float ), np.ones( 7 ), 'valid' ) > 0
	h = gaussian_filter1d( median_filter( wrapfill( h, bad ), 11, mode = 'wrap' ), 3, mode = 'wrap' ); h = np.clip( h, 3.0, 6.5 ); k = gaussian_filter1d( kc, 1.5, mode = 'wrap' ) * side; H[ side ] = np.minimum( h, 0.93 / np.maximum( k, 1e-3 ) )
	print( 'side', side, 'guessed at junctions: %d m' % bad.sum() )
HL, HR = H[ 1 ], H[ -1 ]

# ---- the ground of 2009 and 2013 ----
A, B = lidar( 2009 ), lidar( 2013 )
GX0, GN0, GX1, GN1 = 532400, 6572002, 532880, 6572500 # 2 m grid
def grid( p ):
	q = p - [ GX0, GN0, 0 ]; e, m = np.meshgrid( np.arange( 0, GX1 - GX0 + 1, 2.0 ), np.arange( 0, GN1 - GN0 + 1, 2.0 ) ); f = LinearNDInterpolator( q[ :, :2 ], q[ :, 2 ] ); return f( e, m )
CITY = os.path.join( ROOT, 'public', 'city' ); EDG = {}
def node( kind, gx, gy ): # the live terrain node (dm), put back on its place as world.js `centre` does
	def raw( a, b ):
		k = '%s_%d_%d' % ( kind, a // 400, b // 400 )
		if k not in EDG: EDG[ k ] = np.fromfile( os.path.join( CITY, k + '.bin' ), np.int16 ).reshape( 401, 401 )
		return EDG[ k ][ b % 400, a % 400 ] * ( 0.5 if kind == 's' else 1 )
	return ( raw( gx, gy ) + raw( gx + 1, gy ) + raw( gx, gy + 1 ) + raw( gx + 1, gy + 1 ) ) / 4
def game( e, m ): gx, gy = ( e - 526000 ) / 5, ( m - 6570000 ) / 5; i, j = int( gx // 1 ), int( gy // 1 ); f, k = gx - i, gy - j; return ( ( node( 's', i, j ) * ( 1 - f ) + node( 's', i + 1, j ) * f ) * ( 1 - k ) + ( node( 's', i, j + 1 ) * ( 1 - f ) + node( 's', i + 1, j + 1 ) * f ) * k ) / 10
TR = cKDTree( P )
# the two flights on the game's level: over the open fields 40..70 m from the track (untouched since)
for nm, q in ( ( '2009', A ), ( '2013', B ) ):
	d, _ = TR.query( q[ :, :2 ] ); m = np.where( ( d > 45 ) & ( d < 75 ) & ( q[ :, 0 ] < 532640 ) )[ 0 ][ ::7 ]; dz = np.array( [ game( *q[ i, :2 ] ) - q[ i, 2 ] for i in m ] ); o = np.median( dz ); q[ :, 2 ] += o; print( nm, 'lidar: %+.2f m to the game, spread %.2f' % ( o, np.percentile( np.abs( dz - o ), 80 ) ) )
PT = np.vstack( [ A, B ] ); G = grid( PT ); nanidx = distance_transform_edt( np.isnan( G ), return_distances = False, return_indices = True ); G = gaussian_filter( G[ tuple( nanidx ) ], 0.55 )

# ---- the track's own height and cross fall, per metre: a plane through the points on the gravel within 4 m either way ----
D0, I0 = TR.query( PT[ :, :2 ] ); rel = PT[ :, :2 ] - P[ I0 ]; off = ( rel * Nl[ I0 ] ).sum( 1 ); on = ( off < HL[ I0 ] - 0.6 ) & ( off > -HR[ I0 ] + 0.6 ) & ( D0 < 8 )
I1, O1, Z1 = I0[ on ], off[ on ], PT[ on, 2 ]; Y = np.zeros( n ); SL = np.zeros( n ); cnt = np.zeros( n )
for i in range( n ):
	di = ( I1 - i + n // 2 ) % n - n // 2; m = np.abs( di ) <= 4; w = 1 - np.abs( di[ m ] ) / 5; M = np.c_[ np.ones( m.sum() ), O1[ m ], di[ m ] ]; z = Z1[ m ]; cnt[ i ] = m.sum()
	for _ in range( 4 ): c = np.linalg.lstsq( np.vstack( [ M * w[ :, None ], np.diag( [ 0, 6.0, 1.0 ] ) ] ), np.r_[ z * w, 0, 0, 0 ], rcond = None )[ 0 ]; w = np.maximum( 1 - np.abs( di[ m ] ) / 5, 0.05 ) / ( 1 + ( ( z - M @ c ) / 0.06 ) ** 2 )
	Y[ i ], SL[ i ] = c[ 0 ], c[ 1 ]
Y = gaussian_filter1d( Y, 2.2, mode = 'wrap' ); SL = np.clip( gaussian_filter1d( SL, 4, mode = 'wrap' ), -0.08, 0.08 )
gr = np.gradient( np.r_[ Y[ -5: ], Y, Y[ :5 ] ] )[ 5:-5 ] / step
print( 'points a metre %.1f (least in 9 m: %d), height %.1f..%.1f m, steepest %.1f %%, cross fall to %.1f %%' % ( on.sum() / n, cnt.min(), Y.min(), Y.max(), 100 * np.abs( gr ).max(), 100 * np.abs( SL ).max() ) )

# ---- the site: what the game lays itself (2 m grid): the track, 9 m round it, and everything inside ----
ee, nn = np.meshgrid( np.arange( GX0, GX1 + 1, 2 ), np.arange( GN0, GN1 + 1, 2 ) ); d, idx = TR.query( np.c_[ ee.ravel(), nn.ravel() ] ); d = d.reshape( ee.shape ); idx = idx.reshape( ee.shape )
site = binary_fill_holes( binary_closing( np.pad( d < 13, 12 ), iterations = 10 )[ 12:-12, 12:-12 ] )

# the old building in the middle: the lidar took the tops of its broken walls for ground here and there. The ground there is the low points' (6 m), smoothed
from scipy.ndimage import grey_opening
ax_, bx_ = np.array( [ 532668.0, 6572224.0 ] ), np.array( [ 532632.0, 6572201.0 ] ); t_ = np.clip( ( ( ee - ax_[ 0 ] ) * ( bx_ - ax_ )[ 0 ] + ( nn - ax_[ 1 ] ) * ( bx_ - ax_ )[ 1 ] ) / ( ( bx_ - ax_ ) ** 2 ).sum(), 0, 1 )
w_ = np.clip( ( 20 - np.hypot( ee - ax_[ 0 ] - t_ * ( bx_ - ax_ )[ 0 ], nn - ax_[ 1 ] - t_ * ( bx_ - ax_ )[ 1 ] ) ) / 7, 0, 1 ) * np.clip( ( d - 9 ) / 5, 0, 1 ); G = G * ( 1 - w_ ) + gaussian_filter( grey_opening( G, size = ( 7, 7 ) ), 1.6 ) * w_

# ---- racing line ----
def raceline():
	off = np.zeros( n ); I = np.arange( n )
	for it in range( 12 ):
		R = P + Nl * off[ :, None ]; u = np.roll( R, -1, 0 ) - np.roll( R, 1, 0 ); ds = np.hypot( *u.T ) / 2; t = u / ( 2 * ds )[ :, None ]; m = np.c_[ -t[ :, 1 ], t[ :, 0 ] ]; J = sp.lil_matrix( ( n, n ) )
		for k, c_ in ( ( -1, 1 ), ( 0, -2 ), ( 1, 1 ) ): j = ( I + k ) % n; J[ I, j ] = c_ * ( Nl[ j ] * m ).sum( 1 ) / ds ** 1.5
		r0 = ( ( np.roll( P, 1, 0 ) - 2 * P + np.roll( P, -1, 0 ) ) * m ).sum( 1 ) / ds ** 1.5
		sol = lsq_linear( sp.vstack( [ J.tocsr(), 0.004 * sp.eye( n ) ] ).tocsr(), np.r_[ -r0, 0.004 * off ], lsq_solver = 'lsmr', bounds = ( -np.maximum( HR - 1.5, 0.05 ), np.maximum( HL - 1.5, 0.05 ) ) ).x; off += ( sol - off ) * 0.6
	return gaussian_filter1d( off, 1, mode = 'wrap' )
roff = raceline(); R = P + Nl * roff[ :, None ]; kr = curv( R )
hot = np.abs( gaussian_filter1d( kc, 2, mode = 'wrap' ) ) > 1 / 60; sg = np.sign( kc ); runs = []; z = int( np.argmin( hot ) )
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
# ---- tyres. The rows the photos show (2007, 2009): along the way in beside the hairpin's exit, and round the inside of the inner hairpin. And three
# stacks on the inside of every corner of 60 degrees or more, the usual marker that keeps cars off the bank (dark dots on the 2007 photo there) ----
TY = []; idxat = lambda e, m: int( np.argmin( np.hypot( *( P - [ e, m ] ).T ) ) )
def row( i0, i1, side, o ):
	r = []
	for q in np.arange( 0, ( i1 - i0 ) % n, 0.1 ):
		i = int( i0 + q ) % n; e = P[ i ] + side * Nl[ i ] * ( H[ side ][ i ] + o )
		if r and np.hypot( *( e - r[ -1 ] ) ) < 0.72: continue
		r.append( e )
	return r
TY.append( row( idxat( 532739, 6572311 ), idxat( 532722, 6572291 ), 1, 1.2 ) )
h2 = max( ( c for c in C if c[ 'turn' ] > 120 and P[ ( c[ 'a' ] + c[ 'm' ] // 2 ) % n ][ 1 ] > 6572225 and P[ ( c[ 'a' ] + c[ 'm' ] // 2 ) % n ][ 0 ] > 532700 and P[ ( c[ 'a' ] + c[ 'm' ] // 2 ) % n ][ 1 ] < 6572280 ), key = lambda c: c[ 'turn' ] )
TY.append( row( ( h2[ 'a' ] + 4 ) % n, ( h2[ 'a' ] + h2[ 'm' ] - 4 ) % n, h2[ 'dir' ], 0.9 ) )
for c in C:
	if c[ 'turn' ] >= 60 and c is not h2: i = ( c[ 'a' ] + c[ 'm' ] // 2 ) % n; TY.append( [ P[ ( i + k ) % n ] + c[ 'dir' ] * Nl[ ( i + k ) % n ] * ( H[ c[ 'dir' ] ][ ( i + k ) % n ] + 0.7 ) for k in ( -1, 0, 1 ) ] )
# ---- gates ----
turn = np.array( [ np.abs( np.take( kc, range( i - 8, i + 9 ), mode = 'wrap' ) ).max() for i in range( n ) ] ); GT = [ 0 ]
while n - GT[ -1 ] > 105: w = np.arange( GT[ -1 ] + 45, min( GT[ -1 ] + 105, n - 40 ) ); GT.append( int( w[ np.argmin( turn[ w ] + 0.0002 * np.abs( w - GT[ -1 ] - 75 ) ) ] ) )

# ---- out ----
wv = lambda e: [ round( float( e[ 0 ] ) - OE, 2 ), round( ON - float( e[ 1 ] ), 2 ) ]; r2 = lambda a: [ round( float( x ), 2 ) for x in a ]
v = np.clip( gaussian_filter1d( np.abs( kr ), 4, mode = 'wrap' ) * 14, 0.25, 0.95 ); base = 33.0

# ---- what stands and lies round the track, read off the 2007 photo: pixels of the overlay this script saves (0.2 m each) ----
V = lambda x, y: ( PB[ 0 ] + ( x + 150 ) / S, PB[ 3 ] - ( y + 420 ) / S ); VW = lambda l: [ wv( V( *q ) ) for q in l ]
U_, P_ = np.array( [ 0.677, 0.736 ] ), np.array( [ 0.736, -0.677 ] ) # along the way in (to the north-east) and across it (to the south-east)
OP = np.array( [ 532750.0, 6572288.0 ] ); RP = np.array( [ 532766.0, 6572316.0 ] ) # the paddock's corner by the junction; a point of the way in
yawof = lambda d: round( float( np.arctan2( d[ 0 ], -d[ 1 ] ) ), 3 ) # ( the game's yaw: 0 looks along +z, which is south )
EX = dict(
	# gravel: the junction between the two legs, the way through to the middle, the strip at the inner hairpin, the yard behind the old building
	pads = [ VW( q ) for q in (
		[ ( 1150, 684 ), ( 1200, 655 ), ( 1285, 622 ), ( 1345, 640 ), ( 1335, 668 ), ( 1300, 694 ), ( 1230, 716 ), ( 1150, 730 ) ],
		[ ( 1120, 770 ), ( 1240, 750 ), ( 1205, 800 ), ( 1190, 860 ), ( 1205, 910 ), ( 1165, 905 ), ( 1150, 840 ) ],
		[ ( 1282, 715 ), ( 1312, 715 ), ( 1330, 800 ), ( 1262, 796 ) ],
		[ ( 780, 1010 ), ( 850, 1020 ), ( 845, 1110 ), ( 800, 1130 ), ( 770, 1080 ) ] ) ],
	# [ width, points ]: the way in from the Rahula - Saku road, the field track east, the paddock's lane, the worn paths in the middle and across between the legs
	paths = [ [ w, VW( q ) ] for w, q in (
		( 5.0, [ ( 1290, 655 ), ( 1340, 655 ), ( 1440, 548 ), ( 1545, 432 ), ( 1650, 290 ), ( 1755, 150 ), ( 1835, 46 ) ] ),
		( 4.0, [ ( 1405, 900 ), ( 1480, 845 ), ( 1600, 790 ), ( 1750, 712 ), ( 1835, 672 ) ] ),
		( 2.6, [ ( 1150, 880 ), ( 1040, 930 ), ( 900, 1000 ), ( 815, 1040 ) ] ),
		( 2.6, [ ( 600, 925 ), ( 650, 985 ), ( 730, 1022 ) ] ), ) ],
	# the old building in the middle: two walls and the concrete floor between, the shed with the pale roof
	walls = [ [ *wv( V( *a ) ), *wv( V( *b ) ), h, t ] for a, b, h, t in ( ( ( 1105, 936 ), ( 920, 1048 ), 3.0, 0.4 ), ( ( 1072, 896 ), ( 884, 1012 ), 0.7, 0.5 ), ( ( 1105, 936 ), ( 1092, 915 ), 2.2, 0.4 ) ) ],
	floor = VW( [ ( 1080, 905 ), ( 1098, 930 ), ( 915, 1042 ), ( 896, 1018 ) ] ), shed = [ *wv( V( 932, 968 ) ), yawof( np.array( V( 958, 950 ) ) - np.array( V( 908, 985 ) ) ), 11.5, 4.6, 3.0 ],
	trees = [ [ *wv( V( x, y ) ), r ] for x, y, r in ( ( 895, 893, 2.6 ), ( 912, 880, 3.0 ), ( 928, 862, 2.4 ), ( 961, 866, 2.2 ), ( 996, 846, 1.9 ), ( 829, 950, 1.7 ), ( 1072, 1042, 2.0 ), ( 1158, 985, 1.7 ), ( 715, 1318, 3.0 ), ( 738, 1300, 3.4 ), ( 758, 1288, 2.6 ), ( 797, 1250, 2.0 ) ) ],
	# the service area on the trodden field beside the way in: two rows of team tents across a 10 m aisle, the rally car in the tent, vans behind
	tents = [ [ *wv( OP + P_ * ( 10 + 8 * k ) + U_ * u ), yawof( U_ * f ), ( k * 2 + j ) % 10 ] for k in range( 5 ) for j, ( u, f ) in enumerate( ( ( 7, 1 ), ( 23, -1 ) ) ) ],
	vans = [ [ *wv( OP + P_ * q + U_ * u ), yawof( P_ * d ), k ] for k, ( q, u, d ) in enumerate( ( ( 12, 31, 1 ), ( 23, 31.4, 1 ), ( 35, 31, -1 ), ( 14, -0.5, 1 ), ( 27, -1, -1 ) ) ) ],
	mown = [ wv( RP + U_ * u + P_ * p ) for u, p in ( ( -32, -52 ), ( 116, -52 ), ( 104, 70 ), ( -72, 70 ), ( -62, 0 ) ) ],
	lane = [ wv( OP + P_ * q + U_ * 15 ) for q in ( -8, 4, 20, 36, 50 ) ],
	visitors = [ [ *wv( RP + U_ * ( 8 + 3.4 * k ) - P_ * 11 ), yawof( -P_ * ( 1 if k % 3 else -1 ) ) ] for k in range( 8 ) if k != 5 ],
	bus = [ *wv( V( 1385, 575 ) ), yawof( U_ ) ], cabin = [ *wv( P[ 6 ] - Nl[ 6 ] * ( H[ -1 ][ 6 ] + 4.2 ) ), yawof( Nl[ 6 ] ) ],
	toilets = [ *wv( OP + P_ * 52 + U_ * 27 ), yawof( -U_ ) ], sign30 = [ *wv( OP + P_ * -2 + U_ * 19.5 ), yawof( -P_ ) ], board = [ *wv( V( 1780, 160 ) ), yawof( U_ ) ] )
rows = [] # the site's grid: [ row, first column, cm over `base` ... ] per run of nodes
for j in range( site.shape[ 0 ] ):
	i = 0
	while i < site.shape[ 1 ]:
		if not site[ j, i ]: i += 1; continue
		k = i
		while k < site.shape[ 1 ] and site[ j, k ]: k += 1
		z = np.round( ( G[ j, i:k ] - base ) * 100 ).astype( int ); rows.append( [ j, i, int( z[ 0 ] ), *np.diff( z ).tolist() ] ); i = k
json.dump( dict( len = round( L, 1 ), P = [ wv( p ) for p in P ], hl = r2( HL ), hr = r2( HR ), line = [ wv( r ) + [ round( float( a ), 2 ) ] for r, a in zip( R, v ) ], corners = C, kerbs = [], tyres = [ [ wv( e ) for e in r ] for r in TY ], gates = GT, sf = [ 3 ] * n,
	y = r2( Y ), sl = [ round( float( x ), 4 ) for x in SL ], ex = EX, site = dict( x0 = GX0 - OE, z0 = ON - GN0, cell = 2, base = base, rows = rows ) ), open( os.path.join( ROOT, 'src', 'jaanimae-data.json' ), 'w' ), separators = ( ',', ':' ), default = int )

# ---- the 5 m terrain of the game: the old ground inside the site and on the paddock's field, eased into today's over 20 m ----
GRX = np.arange( 532400, 532880, 5 ); GRN = np.arange( 6572010, 6572480, 5 ); gx, gn = np.meshgrid( GRX, GRN ); own = site.copy()
own |= ( ( ee > 532700 ) & ( ee < 532835 ) & ( nn > 6572225 ) & ( nn < 6572375 ) ) # the paddock's field and the way in
dist = distance_transform_edt( ~own ) * 2; CR = {}; cf = os.path.join( ROOT, 'public', 'terrain-crisp.json' ); cr = json.load( open( cf ) ); side = os.path.join( ROOT, 'scripts', 'tracks', 'jaanimae-crisp.json' )
for k, old in ( json.load( open( side ) ) if os.path.exists( side ) else {} ).items(): # take out what an earlier run put in
	have = cr.get( k, [] ); drop = set( old ); cr[ k ] = [ q for i in range( 0, len( have ), 3 ) if have[ i ] not in drop for q in have[ i : i + 3 ] ]
	if not cr[ k ]: del cr[ k ]
c = 0; mine = {}; big = 0
for e, m in zip( gx.ravel(), gn.ravel() ):
	j, i = ( m - GN0 ) / 2, ( e - GX0 ) / 2; w = np.clip( 1 - dist[ int( j ), int( i ) ] / 20, 0, 1 )
	if w <= 0: continue
	t = cv2.getRectSubPix( G.astype( np.float32 ), ( 1, 1 ), ( float( i ), float( j ) ) )[ 0, 0 ]; ax, ay = ( e - 526000 ) // 5, ( m - 6570000 ) // 5; h, s = node( 'h', ax, ay ), node( 's', ax, ay ); hh, ss = t * 10 * w + h * ( 1 - w ), t * 10 * w + s * ( 1 - w ); big = max( big, s - ss )
	if abs( ss - s ) < 0.3: continue
	c += 1
	for tx, a in [ ( ax // 400, ax % 400 ) ] + ( [ ( ax // 400 - 1, 400 ) ] if ax % 400 == 0 else [] ):
		for ty, b in [ ( ay // 400, ay % 400 ) ] + ( [ ( ay // 400 - 1, 400 ) ] if ay % 400 == 0 else [] ): k = '%d_%d' % ( tx, ty ); cr.setdefault( k, [] ).extend( [ int( b * 401 + a ), int( round( hh ) ), round( float( ss ), 1 ) ] ); mine.setdefault( k, [] ).append( int( b * 401 + a ) )
json.dump( cr, open( cf, 'w' ), separators = ( ',', ':' ) ); json.dump( mine, open( side, 'w' ), separators = ( ',', ':' ) )
print( 'jaanimae: %.1f m, width %.1f..%.1f (mean %.1f), corners %d (%s), tyres %d, gates %d, site nodes %d; terrain nodes %d, the highest heap taken away %.1f m' % ( L, ( HL + HR ).min(), ( HL + HR ).max(), ( HL + HR ).mean(), len( C ), ' '.join( '%s%d' % ( 'L' if q[ 'dir' ] > 0 else 'R', q[ 'turn' ] ) for q in C ), sum( map( len, TY ) ), len( GT ), site.sum(), c, big / 10 ) )
if len( sys.argv ) > 1:
	im = IMG.copy(); x = lambda Q: np.round( px( np.array( Q ) ) ).astype( np.int32 )
	for sd in ( 1, -1 ): cv2.polylines( im, [ x( P + sd * Nl * H[ sd ][ :, None ] ) ], True, ( 0, 0, 255 ), 2, cv2.LINE_AA )
	cv2.polylines( im, [ x( R ) ], True, ( 255, 120, 0 ), 2, cv2.LINE_AA )
	for r in TY:
		for e in r: cv2.circle( im, tuple( map( int, x( e )[ 0 ] ) ), 3, ( 0, 255, 255 ), -1 )
	for j, g in enumerate( GT ): cv2.polylines( im, [ x( [ P[ g ] - Nl[ g ] * 7, P[ g ] + Nl[ g ] * 7 ] ) ], False, ( 0, 255, 0 ) if j else ( 255, 0, 255 ), 4 )
	for i, q in enumerate( C ): cv2.putText( im, 'T%d' % ( i + 1 ), tuple( map( int, x( P[ ( q[ 'a' ] + q[ 'm' ] // 2 ) % n ] + Nl[ ( q[ 'a' ] + q[ 'm' ] // 2 ) % n ] * 9 * q[ 'dir' ] )[ 0 ] ) ), 0, 0.9, ( 255, 255, 255 ), 3 )
	cv2.arrowedLine( im, tuple( map( int, x( P[ 4 ] )[ 0 ] ) ), tuple( map( int, x( P[ 24 ] )[ 0 ] ) ), ( 255, 0, 255 ), 5, tipLength = 0.4 ); cv2.imwrite( sys.argv[ 1 ], im[ 420:2260, 150:1900 ], [ cv2.IMWRITE_JPEG_QUALITY, 88 ] )
