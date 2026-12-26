# Mapillary's speed limit signs (discs, zones, yards, the ends of all of them) round every place where the limit changes and along the bigger streets, through the worker's GET /api/mly/job.
#   python3 scripts/limits/fetch-signs.py     needs .cache/osm/pieces.pkl (build-limits.py writes it) and a job id for the whole area in .cache/sig/limits.key (a row of D1 `mly_jobs`, .claude/rules/signals.md)
#   -> .cache/sig/limits.jsonl, a line a box: a run that stops goes on where it was
import sys, json, os, collections, pickle, re, threading
from concurrent.futures import ThreadPoolExecutor
sys.path[ :0 ] = [ 'scripts/signals', 'scripts/limits' ]; import fetch as F
from pyproj import Transformer
J = { 'id': open( '.cache/sig/limits.key' ).read().strip() }; T = Transformer.from_crs( 3301, 4326, always_xy = True ); G = Transformer.from_crs( 4326, 3301, always_xy = True )
WANT = re.compile( r'speed-limit|living-street|pedestrian-priority|built-up|city-limit|residential-area|home-zone|speed-zone' )
VS = [ 'regulatory--maximum-speed-limit-%d--g1' % v for v in ( 30, 40, 50, 70, 90, 20, 60, 80, 100, 110, 10 ) ] + [ 'regulatory--speed-limit-zone--g1', 'regulatory--end-of-speed-limit-zone--g2', 'regulatory--end-of-maximum-speed-limit--g1', 'information--living-street--g1', 'information--end-of-living-street--g1' ]
VS = [ ','.join( VS[ i:i + 6 ] ) for i in range( 0, len( VS ), 6 ) ] # (the worker takes 300 letters; asking for the signs alone is 20 times faster than for everything)
DX, DY = .0128, .0066; X0, Y0 = 23.95, 59.12
def ask( b, v, depth = 0 ):
	try:
		r = F.get( J, tries = 1 if depth < 3 else 2, k = 'features', sub = ','.join( '%.7f' % q for q in b ), v = v )
		if len( r ) < 2000: return r
	except Exception as e:
		if depth > 4: print( 'gave up', b, e, flush = True ); return []
	x0, y0, x1, y1 = b; mx, my = ( x0 + x1 ) / 2, ( y0 + y1 ) / 2; o = []
	for s in ( ( x0, y0, mx, my ), ( mx, y0, x1, my ), ( x0, my, mx, y1 ), ( mx, my, x1, y1 ) ): o += ask( s, v, depth + 1 )
	return o
def slim( r ):
	o = []
	for f in r:
		if not WANT.search( f[ 'object_value' ] ): continue
		e, n = G.transform( *f[ 'geometry' ][ 'coordinates' ] ); im = ( f.get( 'images' ) or {} ).get( 'data', [] )
		o.append( [ round( e - 542000, 2 ), round( 6589000 - n, 2 ), f[ 'object_value' ], f.get( 'aligned_direction' ), len( im ), f[ 'first_seen_at' ][ :10 ], f[ 'last_seen_at' ][ :10 ], f[ 'id' ], im[ 0 ][ 'id' ] if im else '' ] )
	return o
P = pickle.load( open( '.cache/osm/pieces.pkl', 'rb' ) ); C = collections.Counter(); at = collections.defaultdict( set )
cell = lambda p: ( lambda q: ( int( ( q[ 0 ] - X0 ) / DX ), int( ( q[ 1 ] - Y0 ) / DY ) ) )( T.transform( p[ 0 ] + 542000, 6589000 - p[ 1 ] ) )
for q in P:
	if q[ 'h' ] == 'service' and 1 not in q[ 'src' ]: continue
	v = max( q[ 'v' ] )
	for n, p in ( ( q[ 'a' ], q[ 'p' ] ), ( q[ 'b' ], q[ 'q' ] ) ):
		if n: at[ n, p ].add( v )
	if q[ 'h' ] in ( 'motorway', 'trunk', 'primary', 'secondary', 'tertiary' ) and q[ 'a' ]: C[ cell( q[ 'p' ] ) ] += .02
for ( n, p ), s in at.items():
	if len( s ) > 1: C[ cell( p ) ] += 1
LOG = '.cache/sig/limits.jsonl'; done = { tuple( json.loads( l )[ 0 ] ) for l in open( LOG ) } if os.path.exists( LOG ) else set(); todo = [ c for c, _ in C.most_common() if c not in done ]; print( len( C ), 'boxes', len( todo ), 'to ask', flush = True )
if len( sys.argv ) > 1: todo = todo[ :int( sys.argv[ 1 ] ) ]
LOCK = threading.Lock()
def one( c ):
	b = ( X0 + c[ 0 ] * DX, Y0 + c[ 1 ] * DY, X0 + ( c[ 0 ] + 1 ) * DX, Y0 + ( c[ 1 ] + 1 ) * DY ); r = slim( [ f for v in VS for f in ask( b, v ) ] )
	with LOCK: open( LOG, 'a' ).write( json.dumps( [ c, r ] ) + '\n' )
with ThreadPoolExecutor( 16 ) as ex: list( ex.map( one, todo ) )
D = { o[ 7 ]: o for l in open( LOG ) for o in json.loads( l )[ 1 ] }; print( len( D ), collections.Counter( o[ 2 ] for o in D.values() ).most_common( 60 ) )
