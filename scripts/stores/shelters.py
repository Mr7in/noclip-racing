# Trolley shelters in the stores' car parks: OSM's, those read off the photo (hand.py BAYS), else by rule (`guess`).
#   python3 scripts/stores/shelters.py plan.json P.pkl      once, on parking packs no shelter has been cut out of -> scripts/stores/shelters.json
#   python3 scripts/stores/shelters.py cut                  takes the stalls under them out of public/park; after every plan-parking.py run; can be repeated
# A shelter stands in a stall of the parking plan (two stalls side by side for a double one), so it is square to the rows and open to the aisle.
import sys, json, os, math, pickle, glob
import numpy as np
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.join( HERE, '..', '..' ); sys.path.insert( 0, HERE )
OUT = os.path.join( HERE, 'shelters.json' )
def stalls():
	for f in sorted( glob.glob( f'{ROOT}/public/park/k_*.json' ) ):
		for key, rows in json.load( open( f ) ).items():
			for R in rows:
				o, p, d = [ np.array( R[ i:i + 2 ] ) / 100 for i in ( 0, 2, 4 ) ]
				for k in range( R[ 6 ] ): yield o + p * k, p, d
if sys.argv[ 1 ] == 'cut':
	S = [ Polygon( s[ 'p' ] ).buffer( - 0.3 ) for s in json.load( open( OUT ) ) ]; T = STRtree( S ); gone = 0
	for f in sorted( glob.glob( f'{ROOT}/public/park/k_*.json' ) ):
		P = json.load( open( f ) ); n0 = gone
		for key, rows in P.items():
			new = []
			for R in rows:
				o, p, d = [ np.array( R[ i:i + 2 ] ) / 100 for i in ( 0, 2, 4 ) ]; keep = []
				for k in range( R[ 6 ] ):
					a = o + p * k; q = Polygon( [ a, a + p, a + p + d, a + d ] ); keep.append( not any( S[ i ].intersection( q ).area > 0.5 for i in T.query( q ) ) )
				gone += keep.count( False ); k = 0
				if all( keep ): new.append( R ); continue
				while k < len( keep ):
					j = k
					while j < len( keep ) and keep[ j ]: j += 1
					if j > k: a = o + p * k; new.append( [ round( float( a[ 0 ] ) * 100 ), round( float( a[ 1 ] ) * 100 ) ] + R[ 2:6 ] + [ j - k ] + R[ 7: ] )
					k = max( j, k + 1 )
			P[ key ] = new
		if gone > n0: json.dump( P, open( f, 'w' ), separators = ( ',', ':' ) )
	print( gone, 'stalls taken out' ); sys.exit()
from hand import BAYS
PLAN = json.load( open( sys.argv[ 1 ] ) ); D = pickle.load( open( sys.argv[ 2 ], 'rb' ) )
LOTS = [ Polygon( p ).buffer( 0 ) for p, t, r in D[ 'ways' ].values() if t.get( 'amenity' ) == 'parking' and len( p ) > 3 ]; LT = STRtree( LOTS )
A = list( stalls() ); C = np.array( [ o + p / 2 + d / 2 for o, p, d in A ] ); print( len( A ), 'stalls' )
Q = [ Polygon( [ o, o + p, o + p + d, o + d ] ) for o, p, d in A ]; QT = STRtree( Q )
houses = [ Polygon( s[ 'p' ] ) for s in PLAN ]
free = lambda pt: not any( Q[ k ].contains( pt ) for k in QT.query( pt ) ) and any( LOTS[ k ].buffer( 1 ).contains( pt ) for k in LT.query( pt.buffer( 1 ) ) ) and not any( h.contains( pt ) for h in houses )
used, out, none = set(), [], []
def put( k, s, src, double ):
	o, p, d = A[ k ]; D0 = float( np.linalg.norm( d ) ); W = float( np.linalg.norm( p ) )
	if D0 < 3.8 or W > 4 or k in used: return False
	u = d / D0; a, b = o + p / 2 - u * 2.2, o + p / 2 + d + u * 2.2 # which end is the aisle?
	fa, fb = free( Point( a ) ), free( Point( b ) )
	if not fa and not fb: return False
	if fa and not fb: o, d, u = o + d, - d, - u # d runs from the back to the open end
	P = [ o, o + p, o + p + d, o + d ]; ks = [ k ]
	if double: # the stall beside it, in the same row
		for sg in ( 1, - 1 ):
			m = C[ k ] + p * sg; j = int( np.argmin( np.hypot( *( C - m ).T ) ) )
			if np.hypot( *( C[ j ] - m ) ) < 0.3 and j not in used: ks.append( j ); o2 = o + p * ( 0 if sg > 0 else - 1 ); P = [ o2, o2 + 2 * p, o2 + 2 * p + d, o2 + d ]; break
	used.update( ks )
	out.append( dict( s = s[ 'id' ], p = [ [ round( float( v ), 2 ) for v in q ] for q in P ], src = src ) ); return True
for s in PLAN:
	F = s[ 'front' ]; a, b, n = [ np.array( F[ k ] ) for k in 'abn' ]; m = ( a + b ) / 2; r = np.array( ( n[ 1 ], - n[ 0 ] ) ); L = np.linalg.norm( b - a )
	ch = set( s[ 'chains' ] ); got = 0
	want = [ ( np.mean( np.array( B ), axis = 0 ), 'osm' ) for B in s[ 'bays' ] if min( ( Polygon( t[ 'p' ] ).distance( Point( B[ 0 ] ) ), t[ 'id' ] ) for t in PLAN )[ 1 ] == s[ 'id' ] ] + [ ( m + r * u + n * v, 'photo' ) for u, v in BAYS.get( s[ 'id' ], [] ) ]
	for q, src in want:
		for k in np.argsort( np.hypot( *( C - q ).T ) )[ :6 ]:
			if np.hypot( *( C[ k ] - q ) ) < 6 and put( int( k ), s, src, 'lidl' in ch or s[ 'area' ] > 6000 ): got += 1; break
	if want and got: continue
	if not ch or not ch - { 'magaziin', 'eabc' }: continue
	# by rule: one for every 70 stalls before the front, three at most, in the second row or later, spread along the wall, not on the door's own path
	V = ( C - m ) @ n; U = ( C - m ) @ r; near = np.where( ( V > 4 ) & ( V < 62 ) & ( abs( U ) < L / 2 + 25 ) )[ 0 ]
	if len( near ) < 14: none.append( s[ 'id' ] ); continue
	N = min( 3, max( 1, round( len( near ) / 70 ) ) ); door = F[ 'door' ] - L / 2 if ( b - a ) @ r > 0 else L / 2 - F[ 'door' ]; lo, hi = np.percentile( U[ near ], [ 12, 88 ] )
	for i in range( N ):
		tu = lo + ( hi - lo ) * ( i + 0.5 ) / N
		if abs( tu - door ) < 6: tu = door + 7
		for k in sorted( near, key = lambda k: abs( U[ k ] - tu ) * 1.0 + abs( V[ k ] - min( 24, np.median( V[ near ] ) ) ) * 0.8 )[ :25 ]:
			if put( int( k ), s, 'guess', 'lidl' in ch or s[ 'area' ] > 6000 ): break
json.dump( out, open( OUT, 'w' ), separators = ( ',', ':' ) )
import collections
print( len( out ), collections.Counter( o[ 'src' ] for o in out ), len( { o[ 's' ] for o in out } ), 'stores; no room:', none )
