# Photo walls left at a store that belong to the store itself (canopies, porches of the photo model), not to a house next door -> photocut.json
#   JSON=left.json node scripts/malls/photo-check.mjs; python3 scripts/stores/photocut.py left.json P.pkl plan.json; then build.py again
import sys, os, json, pickle
from shapely.geometry import Polygon, box
from shapely.strtree import STRtree
HERE = os.path.dirname( os.path.abspath( __file__ ) ); f = HERE + '/photocut.json'
L = json.load( open( sys.argv[ 1 ] ) ); P = pickle.load( open( sys.argv[ 2 ], 'rb' ) ); PL = json.load( open( sys.argv[ 3 ] ) ); S = { s[ 'id' ]: Polygon( s[ 'p' ] ).buffer( 0 ) for s in PL }
# the 7 m before the wall with the doors is the store's own whatever OSM draws there (porches)
def before( F ): a, b, n = F[ 'a' ], F[ 'b' ], F[ 'n' ]; return Polygon( [ a, b, ( b[ 0 ] + n[ 0 ] * 7, b[ 1 ] + n[ 1 ] * 7 ), ( a[ 0 ] + n[ 0 ] * 7, a[ 1 ] + n[ 1 ] * 7 ) ] ).buffer( 0.5 )
B4 = { s[ 'id' ]: before( s[ 'front' ] ) for s in PL }
H = [ Polygon( p ).buffer( 0 ) for p, t, r in P[ 'ways' ].values() if t.get( 'building' ) and len( p ) > 3 ]; T = STRtree( H ); old = json.load( open( f ) ) if os.path.exists( f ) else {}; n = k = 0
for i, E in L.items():
	if i not in S: continue
	for x0, z0, x1, z1 in E:
		b = box( x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4 ); m = box( x0, z0, x1, z1 ).centroid
		if not B4[ i ].contains( m ) and any( H[ j ].intersection( S[ i ] ).area < 0.5 * H[ j ].area and ( H[ j ].distance( m ) < 1.6 or H[ j ].intersection( b ).area > 6 ) for j in T.query( b.buffer( 3 ) ) ): k += 1; continue
		old.setdefault( i, [] ).append( [ round( v, 1 ) for q in list( b.exterior.coords )[ : - 1 ] for v in q ] ); n += 1
json.dump( old, open( f, 'w' ), separators = ( ',', ':' ) ); print( n, 'cut,', k, 'left to the houses next door' )
