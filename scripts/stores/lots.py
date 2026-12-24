# Stalls for the stores' car parks that the big parking plan left empty or nearly so (the west was added to the map after it; new houses).
#   python3 scripts/stores/lots.py plan.json P.pkl CACHE     adds rows to public/park; only lots with under one stall for 60 m2 and more stalls than before
# The rules and the reading of the photo are scripts/parking/plan-parking.py's own; only the photo comes through the Land Board's WMS in 250 m squares.
import sys, os, json, pickle, glob, subprocess, importlib.util, collections
import numpy as np, cv2
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.join( HERE, '..', '..' ); PARK = os.path.join( ROOT, 'public', 'park' )
sys.path.insert( 0, os.path.join( ROOT, 'scripts', 'paint' ) ); sys.path.insert( 0, HERE )
import strip
PLAN = json.load( open( sys.argv[ 1 ] ) ); D = pickle.load( open( sys.argv[ 2 ], 'rb' ) ); CA = sys.argv[ 3 ] + '/sq'; os.makedirs( CA, exist_ok = True )
class Wms:
	def __init__( s, *a, **k ): s.mem = collections.OrderedDict()
	def sq( s, i, j ):
		if ( i, j ) in s.mem: return s.mem[ ( i, j ) ]
		f = f'{CA}/{i}_{j}.jpg'
		for t in range( 4 ):
			if os.path.exists( f ) and os.path.getsize( f ) > 20000: break
			subprocess.run( [ 'curl', '-s', '-m', '90', '-o', f, f'https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox={i*250},{j*250},{i*250+250},{j*250+250}&width=2500&height=2500&format=image/jpeg' ] )
		im = cv2.imread( f ); v = ( cv2.cvtColor( im, cv2.COLOR_BGR2GRAY ), cv2.cvtColor( im, cv2.COLOR_BGR2HSV )[ ..., 1 ].copy() )
		s.mem[ ( i, j ) ] = v
		while len( s.mem ) > 12: s.mem.popitem( last = False )
		return v
	def crop( s, e0, n0, e1, n1 ):
		W, H = int( round( ( e1 - e0 ) * 10 ) ), int( round( ( n1 - n0 ) * 10 ) ); g, sat, ok = [ np.zeros( ( H, W ), np.uint8 ) for _ in range( 3 ) ]
		for i in range( int( e0 // 250 ), int( ( e1 - 1e-6 ) // 250 ) + 1 ):
			for j in range( int( n0 // 250 ), int( ( n1 - 1e-6 ) // 250 ) + 1 ):
				q = s.sq( i, j ); c0, r0 = int( round( ( e0 - i * 250 ) * 10 ) ), int( round( ( j * 250 + 250 - n1 ) * 10 ) )
				a0, a1, b0, b1 = max( 0, c0 ), min( 2500, c0 + W ), max( 0, r0 ), min( 2500, r0 + H )
				if a0 >= a1 or b0 >= b1: continue
				g[ b0 - r0:b1 - r0, a0 - c0:a1 - c0 ] = q[ 0 ][ b0:b1, a0:a1 ]; sat[ b0 - r0:b1 - r0, a0 - c0:a1 - c0 ] = q[ 1 ][ b0:b1, a0:a1 ]; ok[ b0 - r0:b1 - r0, a0 - c0:a1 - c0 ] = 255
		return g, sat, ok
strip.Ortho = Wms
packs = { f: json.load( open( f ) ) for f in glob.glob( PARK + '/k_*.json' ) }
mid = lambda R, k: ( ( R[ 0 ] + R[ 2 ] * ( k + .5 ) + R[ 4 ] / 2 ) / 100, ( R[ 1 ] + R[ 3 ] * ( k + .5 ) + R[ 5 ] / 2 ) / 100 )
C = [ Point( mid( R, k ) ) for P in packs.values() for rows in P.values() for R in rows for k in range( R[ 6 ] ) ]; T = STRtree( C )
near = STRtree( [ Polygon( s[ 'p' ] ).buffer( 60 ) for s in PLAN ] ); want = {}
for w, ( p, t, r ) in D[ 'ways' ].items():
	if t.get( 'amenity' ) != 'parking' or len( p ) < 4 or t.get( 'parking', 'surface' ) not in ( 'surface', 'yes' ): continue
	g = Polygon( p ).buffer( 0 )
	if g.area < 350 or not len( near.query( g, 'intersects' ) ): continue
	n = len( T.query( g.buffer( 1 ), 'contains' ) )
	if n < g.area / 60: want[ w ] = ( g, n )
print( len( want ), 'lots to read' )
d = dict( D ); d[ 'ways' ] = { w: v for w, v in D[ 'ways' ].items() if v[ 1 ].get( 'amenity' ) != 'parking' or w in want }; d[ 'rels' ] = [ r for r in D[ 'rels' ] if r[ 2 ].get( 'amenity' ) != 'parking' ]
A = [ g.buffer( 6 ) for g, n in want.values() ]; AT = STRtree( A )
d[ 'ways' ] = { w: v for w, v in d[ 'ways' ].items() if v[ 1 ].get( 'amenity' ) != 'parking_space' or len( AT.query( Point( v[ 0 ][ 0 ] ) ) ) }
tmp = sys.argv[ 3 ] + '/lots.pkl'; pickle.dump( d, open( tmp, 'wb' ) )
sys.argv = [ 'plan-parking.py', tmp ]
sp = importlib.util.spec_from_file_location( 'pp', ROOT + '/scripts/parking/plan-parking.py' ); pp = importlib.util.module_from_spec( sp ); sp.loader.exec_module( pp )
rows = pp.osm_rows(); print( 'mapped', len( rows ) ); rows += pp.lot_rows( rows ); rows = pp.tidy( rows ); new, n = pp.pack( rows ); print( 'stalls read', n )
cnt = collections.Counter(); flat = [ ( pk, key, R ) for pk, v in new.items() for key, rr in v.items() for R in rr ]
def lot( R ):
	q = Point( mid( R, R[ 6 ] // 2 ) ); L = [ w for w, ( g, _ ) in want.items() if g.buffer( 1.5 ).contains( q ) ]; return L[ 0 ] if L else None
flat = [ ( pk, key, R, lot( R ) ) for pk, key, R in flat ]
for pk, key, R, w in flat: cnt[ w ] += R[ 6 ]
good = { w for w in want if cnt[ w ] > want[ w ][ 1 ] * 1.15 + 3 }; add = 0
for P in packs.values():
	for key, rr in P.items(): P[ key ] = [ R for R in rr if lot( R ) not in good ]
for pk, key, R, w in flat:
	if w in good: packs.setdefault( f'{PARK}/{pk}.json', {} ).setdefault( key, [] ).append( R ); add += R[ 6 ]
for f, P in packs.items(): json.dump( P, open( f, 'w' ), separators = ( ',', ':' ) )
json.dump( { 'v': 1, 'packs': sorted( os.path.basename( f )[ :-5 ] for f in packs ) }, open( PARK + '/index.json', 'w' ), separators = ( ',', ':' ) )
print( len( good ), 'lots replanned:', add, 'stalls, before', sum( want[ w ][ 1 ] for w in good ) )
