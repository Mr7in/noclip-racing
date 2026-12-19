# Õismäe kardirada (FK Keskus, Paldiski mnt 229a): the track as it lies, from the city's base map to src/oismae-kart-data.json.
#   python3 scripts/tracks/oismae-kart.py [overlay.jpg]        needs numpy, scipy, shapely, opencv; fetches the base map and (for the overlay) the photo
# The asphalt is one polygon of tar_maakate layer 47 (kerb accurate): its outer ring and the infield's ring. The centre line is the line
# as far from one ring as from the other, so the ribbon is as wide at every metre as the real asphalt is. East of the hairpin the
# asphalt runs on into the pits; there the real rows of tyres are the edge (read off the 2025 orthophoto).
# The racing line is the minimum curvature line inside the edges; kerbs lie where that line really touches an edge:
# turn-in and exit on the outside, the apex on the inside. Driving direction anticlockwise (Eesti spordiregister: 730 m, 8 m wide).
import json, os, subprocess, sys, time, urllib.parse
import numpy as np, cv2
from scipy.ndimage import gaussian_filter1d
from scipy.optimize import lsq_linear
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
OUT = os.path.join( ROOT, 'src', 'oismae-kart-data.json' )
OE, ON = 542000, 6589000
BOX = ( 535235, 6585560, 535495, 6585720 ) # (the whole polygon comes back; a wider box times the server out)
CACHE = os.path.join( ROOT, '.cache', 'oismae-kart' ); os.makedirs( CACHE, exist_ok = True )
SRV = 'https://gis.tallinn.ee/arcgis/rest/services/tar_maakate/MapServer/%d/query?'
def layer( i ):
	q = urllib.parse.urlencode( dict( geometry = '%d,%d,%d,%d' % BOX, geometryType = 'esriGeometryEnvelope', inSR = 3301, outSR = 3301, spatialRel = 'esriSpatialRelIntersects', outFields = '*', returnGeometry = 'true', f = 'json' ) )
	f = os.path.join( CACHE, 'tar%d.json' % i )
	for _ in range( 6 ):
		if not os.path.exists( f ): subprocess.run( [ 'curl', '-s', '-m', '60', '-o', f, SRV % i + q ] )
		try: d = json.load( open( f ) )
		except Exception: d = {}
		if 'features' not in d:
			if os.path.exists( f ): os.remove( f )
			time.sleep( 4 ); continue
		return [ [ np.array( r )[ : -1 ] for r in f[ 'geometry' ][ 'rings' ] ] for f in d[ 'features' ] ]
	raise SystemExit( 'base map layer %d did not answer' % i )
site = [ r for r in layer( 47 ) if len( r ) == 2 ][ 0 ]
outer, inner = site
others = unary_union( [ Polygon( r[ 0 ], r[ 1: ] ).buffer( 0 ) for i in ( 35, 36, 27 ) for r in layer( i ) ] ) # paths, streets, houses

# ---- the hairpin's outside: the tyres, not the pits (their inner faces, orthophoto) ----
TYRES = [ ( 535538.5, 6585604.2 ), ( 535542.6, 6585601 ), ( 535545.3, 6585597.6 ), ( 535545.6, 6585593.5 ), ( 535543.8, 6585589.8 ), ( 535541.0, 6585587.6 ), ( 535536, 6585585.6 ) ]
asph = Polygon( outer )
west = asph.intersection( box( 535200, 6585500, 535533, 6585800 ) )
lap = west.union( Polygon( TYRES + [ ( 535530, 6585585 ), ( 535530, 6585605 ) ] ) ).buffer( 0.4 ).buffer( -0.4 )
if lap.geom_type != 'Polygon': lap = max( lap.geoms, key = lambda g: g.area )
ring = Polygon( lap.exterior )
hole = Polygon( inner )

# ---- the middle: where the two distances are the same ----
S = 10; E0, N0, E1, N1 = 535235, 6585550, 535640, 6585720; W, H = ( E1 - E0 ) * S, ( N1 - N0 ) * S
def mask( p ): m = np.zeros( ( H, W ), np.uint8 ); cv2.fillPoly( m, [ np.round( ( np.array( p.exterior.coords ) - [ E0, N0 ] ) * S ).astype( np.int32 ) ], 1 ); return m
o, h = mask( ring ), mask( hole )
d = cv2.distanceTransform( o, cv2.DIST_L2, 5 ) - cv2.distanceTransform( 1 - h, cv2.DIST_L2, 5 ) # + nearer the infield
region = ( ( d > 0 ) | ( h > 0 ) ).astype( np.uint8 )
c = max( cv2.findContours( region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE )[ 0 ], key = cv2.contourArea )[ :, 0 ] / S + [ E0, N0 ]
def resample( P, step ):
	Q = np.vstack( [ P, P[ :1 ] ] ); s = np.r_[ 0, np.cumsum( np.hypot( *np.diff( Q, axis = 0 ).T ) ) ]; n = int( round( s[ -1 ] / step ) ); t = np.arange( n ) * s[ -1 ] / n
	return np.c_[ np.interp( t, s, Q[ :, 0 ] ), np.interp( t, s, Q[ :, 1 ] ) ], s[ -1 ]
P, _ = resample( c, 0.25 )
P = gaussian_filter1d( P, 14, axis = 0, mode = 'wrap' ) # 3.5 m: the raster's steps and the edge's small dents go, the corners stay
P, L = resample( P, 1 )
if Polygon( P ).exterior.is_ccw is False: P = P[ ::-1 ]
# the line painted across the track after the hairpin (orthophoto) is the start and finish
s0 = int( np.argmin( np.hypot( *( P - [ 535505.8, 6585618.6 ] ).T ) ) ); P = np.roll( P, -s0, axis = 0 )
n = len( P ); step = L / n
T = np.roll( P, -2, axis = 0 ) - np.roll( P, 2, axis = 0 ); T /= np.hypot( *T.T )[ :, None ]; Nl = np.c_[ -T[ :, 1 ], T[ :, 0 ] ] # left of travel, east / north
# the real edge either side, straight out along the normal (the two sides differ: the middle line is smoothed, the asphalt is not)
def reach( side, E ):
	o = []
	for p, q in zip( P, Nl * side ):
		g = LineString( [ p, p + q * 11 ] ).intersection( E ); o.append( 7.5 if g.is_empty else Point( p ).distance( g ) )
	return np.array( o )
def curv( Q, k = 3 ): a, b_, c_ = np.roll( Q, k, 0 ), Q, np.roll( Q, -k, 0 ); u, v = b_ - a, c_ - b_; return np.arctan2( u[ :, 0 ] * v[ :, 1 ] - u[ :, 1 ] * v[ :, 0 ], ( u * v ).sum( 1 ) ) / ( ( np.hypot( *u.T ) + np.hypot( *v.T ) ) / 2 )
kc = curv( P )
HL, HR = reach( 1, LineString( list( hole.exterior.coords ) ) ), reach( -1, LineString( list( ring.exterior.coords ) ) )
HL, HR = [ np.clip( gaussian_filter1d( np.minimum( np.median( [ np.roll( h_, k ) for k in range( -2, 3 ) ], axis = 0 ), 8 ), 1.5, mode = 'wrap' ), 2.5, 8 ) for h_ in ( HL, HR ) ]
HL = np.minimum( HL, 0.93 / np.maximum( gaussian_filter1d( kc, 1.5, mode = 'wrap' ), 1e-3 ) ); HR = np.minimum( HR, 0.93 / np.maximum( -gaussian_filter1d( kc, 1.5, mode = 'wrap' ), 1e-3 ) ) # no fold inside a bend
H_ = { 1: HL, -1: HR }

# ---- the racing line: least curvature, the car's middle at least 0.85 m inside the edge ----
# curvature of the line itself (second difference across the line over its own spacing squared), solved again as the spacing changes
off = np.zeros( n ); I = np.arange( n )
for it in range( 14 ):
	R = P + Nl * off[ :, None ]; u = np.roll( R, -1, 0 ) - np.roll( R, 1, 0 ); ds = np.hypot( *u.T ) / 2; t = u / ( 2 * ds )[ :, None ]; m = np.c_[ -t[ :, 1 ], t[ :, 0 ] ]
	J = np.zeros( ( n, n ) )
	for k, c_ in ( ( -1, 1 ), ( 0, -2 ), ( 1, 1 ) ): j = ( I + k ) % n; J[ I, j ] += c_ * ( Nl[ j ] * m ).sum( 1 ) / ds ** 1.5
	r0 = ( ( np.roll( P, 1, 0 ) - 2 * P + np.roll( P, -1, 0 ) ) * m ).sum( 1 ) / ds ** 1.5
	sol = lsq_linear( np.vstack( [ J, 0.004 * np.eye( n ) ] ), np.r_[ -r0, 0.004 * off ], bounds = ( -( HR - 0.85 ), HL - 0.85 ) ).x
	off += ( sol - off ) * 0.6
off = gaussian_filter1d( off, 1, mode = 'wrap' ); R = P + Nl * off[ :, None ]; kr = curv( R )

# ---- corners of the middle line ----
hot = np.abs( gaussian_filter1d( kc, 2, mode = 'wrap' ) ) > 1 / 45
sg = np.sign( kc ); runs = []
z = int( np.argmin( hot ) )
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

# ---- kerbs: where the racing line runs along an edge ----
K = []
near = np.array( [ np.abs( np.take( kr, range( i - 12, i + 13 ), mode = 'wrap' ) ).max() for i in range( n ) ] ) > 1 / 45
for side in ( 1, -1 ):
	t = ( H_[ side ] - side * off < 1.2 ) & near; t = np.array( [ t[ np.arange( i - 2, i + 3 ) % n ].any() for i in range( n ) ] ) # 2 m longer at each end, gaps under 4 m closed
	if t.all(): continue
	z = int( np.argmin( t ) ); cur = None
	for q in range( n + 1 ):
		i = ( z + q ) % n
		if q < n and t[ i ]: cur = cur or [ i, 0 ]; cur[ 1 ] += 1
		elif cur:
			if cur[ 1 ] >= 7:
				mid = ( np.arange( cur[ 0 ], cur[ 0 ] + cur[ 1 ] ) ) % n
				K.append( dict( a = cur[ 0 ], m = cur[ 1 ], side = side, apex = int( np.sign( kr[ mid ].sum() ) == side ) ) )
			cur = None

# ---- tyres: outside every corner, 2.2 m off the asphalt, never in another leg, on a path or in a house ----
lanes = unary_union( [ Polygon( [ P[ i ] + Nl[ i ] * ( HL[ i ] + 1.9 ), P[ j ] + Nl[ j ] * ( HL[ j ] + 1.9 ), P[ j ] - Nl[ j ] * ( HR[ j ] + 1.9 ), P[ i ] - Nl[ i ] * ( HR[ i ] + 1.9 ) ] ).buffer( 0 ) for i in range( n ) for j in [ ( i + 1 ) % n ] ] )
TY = []
for c in C:
	row = []
	for q in np.arange( c[ 'm' ] * 0.2, c[ 'm' ] + 4, 0.1 ):
		i = ( c[ 'a' ] + q ) % n; j = int( i ); f = i - j; k = ( j + 1 ) % n
		p = P[ j ] * ( 1 - f ) + P[ k ] * f; nn = Nl[ j ] * ( 1 - f ) + Nl[ k ] * f; h_ = H_[ -c[ 'dir' ] ]; w = h_[ j ] * ( 1 - f ) + h_[ k ] * f
		e = p - c[ 'dir' ] * nn * ( w + 2.2 ); g = Point( e )
		if lanes.contains( g ) or others.distance( g ) < 0.9 or ( e[ 0 ] > 535536 and e[ 1 ] < 6585592 ): continue # (the last: the way in from the pits stays open)
		if row and np.hypot( *( e - row[ -1 ] ) ) < 0.72: continue
		row.append( e )
	TY.append( row )

# ---- gates: the line, then the straightest place in every 60..110 m ----
turn = np.array( [ np.abs( np.take( kc, range( i - 8, i + 9 ), mode = 'wrap' ) ).max() for i in range( n ) ] )
G = [ 0 ]
while n - G[ -1 ] > 105:
	w = np.arange( G[ -1 ] + 45, min( G[ -1 ] + 105, n - 40 ) ); G.append( int( w[ np.argmin( turn[ w ] + 0.0002 * np.abs( w - G[ -1 ] - 75 ) ) ] ) )

pit = asph.intersection( box( 535534, 6585500, 535700, 6585800 ) ); pit = max( pit.geoms, key = lambda g: g.area ) if pit.geom_type != 'Polygon' else pit
w = lambda e: [ round( float( e[ 0 ] ) - OE, 2 ), round( ON - float( e[ 1 ] ), 2 ) ]
v = np.clip( gaussian_filter1d( np.abs( kr ), 4, mode = 'wrap' ) * 14, 0.25, 0.95 )
json.dump( dict( len = round( L, 1 ), P = [ w( p ) for p in P ], hl = [ round( float( x ), 2 ) for x in HL ], hr = [ round( float( x ), 2 ) for x in HR ], line = [ w( r ) + [ round( float( a ), 2 ) ] for r, a in zip( R, v ) ],
	corners = C, kerbs = K, tyres = [ [ w( e ) for e in r ] for r in TY ], gates = G, pit = [ w( p ) for p in pit.exterior.coords[ : -1 ] ] ), open( OUT, 'w' ), separators = ( ',', ':' ), default = int )
print( 'length %.1f m, step %.3f, width %.1f..%.1f (mean %.1f), racing line %.1f m' % ( L, step, ( HL + HR ).min(), ( HL + HR ).max(), ( HL + HR ).mean(), np.hypot( *( np.roll( R, -1, 0 ) - R ).T ).sum() ) )
print( 'corners', [ ( c[ 'a' ], c[ 'dir' ], c[ 'turn' ], c[ 'r' ] ) for c in C ] ); print( 'kerbs', K ); print( 'gates', G, [ round( 1 / turn[ g ] ) for g in G ] ); print( 'tyres', [ len( r ) for r in TY ], 'bytes', os.path.getsize( OUT ) )
if len( sys.argv ) > 1:
	s = 6; f = sys.argv[ 1 ]
	subprocess.run( [ 'curl', '-s', '-o', f, 'https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox=535250,6585560,535580,6585680&width=%d&height=%d&format=image/jpeg' % ( 330 * s, 120 * s ) ] )
	im = cv2.imread( f ); x = lambda Q: np.round( ( np.array( Q ) - [ 535250, 6585680 ] ) * [ s, -s ] ).astype( np.int32 )
	for sd in ( 1, -1 ): cv2.polylines( im, [ x( P + sd * Nl * H_[ sd ][ :, None ] ) ], True, ( 0, 255, 255 ), 1, cv2.LINE_AA )
	cv2.polylines( im, [ x( R ) ], True, ( 255, 160, 0 ), 2, cv2.LINE_AA )
	for k in K:
		ii = np.arange( k[ 'a' ], k[ 'a' ] + k[ 'm' ] ) % n; cv2.polylines( im, [ x( P[ ii ] + k[ 'side' ] * Nl[ ii ] * ( H_[ k[ 'side' ] ][ ii ] + 0.5 )[ :, None ] ) ], False, ( 0, 0, 255 ) if k[ 'apex' ] else ( 255, 0, 255 ), 5 )
	for r in TY:
		for e in r: cv2.circle( im, tuple( int( q ) for q in x( e ) ), 3, ( 255, 255, 255 ), -1 )
	for g in G: cv2.polylines( im, [ x( [ P[ g ] - Nl[ g ] * 5, P[ g ] + Nl[ g ] * 5 ] ) ], False, ( 0, 255, 0 ), 3 )
	for i, c in enumerate( C ): cv2.putText( im, 'T%d' % ( i + 1 ), tuple( int( q ) for q in x( P[ ( c[ 'a' ] + c[ 'm' ] // 2 ) % n ] ) ), 0, 0.7, ( 0, 0, 0 ), 2 )
	cv2.imwrite( f, im )
