# Which buildings are the food and builders' stores (Martin, 24 Dec 2026: "the places people drive to must be recognisable")?
#   python3 scripts/stores/sites.py N.pkl P.pkl out.json      N: scripts/street/osm-load.py, P: scripts/parking/osm.py on a fresh extract
# Every shop of a chain that OSM knows is put into the building it stands in. A house of its own or a shopping centre becomes a site;
# shops on the ground floor of flats and offices stay as they are (the map's photo walls and the shop board of shopsigns.js).
import sys, re, json, pickle, os
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union, polygonize
from shapely.strtree import STRtree
ROOT = os.path.join( os.path.dirname( __file__ ), '..', '..' )
CHAINS = [ ( 'selver', r'selver' ), ( 'coop', r'\bcoop\b|konsum' ), ( 'maxima', r'maxima' ), ( 'lidl', r'\blidl' ), ( 'rimi', r'\brimi\b(?!rand)' ), ( 'grossi', r'^grossi' ), ( 'bauhof', r'bauhof' ),
	( 'krauta', r'k-?rauta' ), ( 'bauhaus', r'bauhaus' ), ( 'depo', r'^depo$' ), ( 'espak', r'^espak(?! saem)' ), ( 'decora', r'^decora' ), ( 'eabc', r'^ehituse abc' ), ( 'magaziin', r'^magaziin' ) ]
def chain( n ):
	for k, r in CHAINS:
		if re.search( r, n, re.I ): return k
if __name__ == '__main__':
	N = pickle.load( open( sys.argv[ 1 ], 'rb' ) ); P = pickle.load( open( sys.argv[ 2 ], 'rb' ) )
	xy = N[ 'xy' ]
	AREA = Polygon( json.load( open( f'{ROOT}/scripts/area.json' ) ) )
	inside = lambda x, z: AREA.contains( Point( x + 542000, 6589000 - z ) )
	poi = []
	for i, t in N[ 'ntags' ].items():
		if t.get( 'shop' ) and t[ 'shop' ] not in ( 'vacant', 'no' ) and chain( t.get( 'name', '' ) or t.get( 'brand', '' ) ): poi.append( ( *xy[ i ], t, 'n%d' % i ) )
	for w, refs, t in N[ 'ways' ]:
		if t.get( 'shop' ) and chain( t.get( 'name', '' ) or t.get( 'brand', '' ) ) and len( refs ) > 3 and all( r in xy for r in refs ): c = Polygon( [ xy[ r ] for r in refs ] ).buffer( 0 ).representative_point(); poi.append( ( c.x, c.y, t, 'w%d' % w ) )
	poi = [ p for p in poi if inside( p[ 0 ], p[ 1 ] ) ]
	B = []
	for w, ( pts, t, r ) in P[ 'ways' ].items():
		if t.get( 'building' ) and t[ 'building' ] not in ( 'roof', 'canopy' ) and len( pts ) > 3: B.append( ( Polygon( pts ).buffer( 0 ), t, 'w%d' % w ) )
	for r, mem, t in P[ 'rels' ]:
		if not t.get( 'building' ): continue
		L = [ LineString( P[ 'ways' ][ w ][ 0 ] ) for w, role in mem if role != 'inner' and w in P[ 'ways' ] and len( P[ 'ways' ][ w ][ 0 ] ) > 1 ]
		if L: B.append( ( unary_union( list( polygonize( unary_union( L ) ) ) ), t, 'r%d' % r ) )
	B = [ b for b in B if b[ 0 ].area > 100 ]
	T = STRtree( [ b[ 0 ] for b in B ] ); by = {}
	for x, z, t, i in poi:
		p = Point( x, z ); best = None
		for k in T.query( p.buffer( 20 ) ):
			d = B[ k ][ 0 ].distance( p )
			if best is None or ( round( d, 1 ), B[ k ][ 0 ].area ) < best[ 0 ]: best = ( ( round( d, 1 ), B[ k ][ 0 ].area ), k )
		if best and best[ 0 ][ 0 ] < 15: by.setdefault( best[ 1 ], [] ).append( ( x, z, t, i ) )
		else: print( 'no house', t.get( 'name' ), round( x ), round( z ), i )
	for k, ( p, t, i ) in enumerate( B ):
		if t.get( 'shop' ) == 'mall' and k not in by and inside( p.centroid.x, p.centroid.y ): by[ k ] = []
	out = []
	for k, L in by.items():
		p, t, i = B[ k ]
		ch = {}
		for x, z, q, j in L: ch.setdefault( chain( q.get( 'name', '' ) or q.get( 'brand', '' ) ), ( round( x, 1 ), round( z, 1 ), q.get( 'name' ) or q.get( 'brand' ) ) )
		out.append( dict( id = i, b = t.get( 'building' ), lv = t.get( 'building:levels' ), name = t.get( 'name' ), shop = t.get( 'shop' ), area = round( p.area ), c = [ round( p.centroid.x ), round( p.centroid.y ) ], chains = ch ) )
	out.sort( key = lambda s: - s[ 'area' ] )
	json.dump( out, open( sys.argv[ 3 ], 'w' ), ensure_ascii = False, indent = 0 )
	for s in out: print( s[ 'id' ], s[ 'b' ], s[ 'lv' ], s[ 'name' ], s[ 'shop' ], s[ 'area' ], s[ 'c' ], { c: v[ 2 ] for c, v in s[ 'chains' ].items() } )
