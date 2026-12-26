# Mapillary's no entry, no vehicles and one-way signs over the whole city, through the worker (GET /api/mly/job; the job's id in .cache/sig/city.key, see .claude/rules/signals.md).
#   python3 scripts/street/fetch-bans.py     -> .cache/sig/bans.json: [ [ x, z, kind, the way its face looks (compass degrees), photos, first seen, last seen, id ], ... ]
import sys, json, os, collections
from concurrent.futures import ThreadPoolExecutor
sys.path.insert( 0, 'scripts/signals' ); import fetch as F, pose as P
V = 'regulatory--no-entry--g1,regulatory--one-way-straight--g1,regulatory--one-way-left--g1,regulatory--one-way-left--g2,regulatory--one-way-right--g1,regulatory--one-way-right--g2,regulatory--road-closed-to-vehicles--g1,regulatory--road-closed-to-vehicles--g3,regulatory--no-motor-vehicles--g1,regulatory--no-motor-vehicles--g4,regulatory--no-motor-vehicles-except-motorcycles--g1'
J = { 'id': P.KEY }; X0, Y0, X1, Y1 = 24.4125, 59.3055, 25.0289, 59.5181
def ask( b, depth = 0 ):
	try:
		r = F.get( J, tries = 2, k = 'features', sub = ','.join( '%.7f' % v for v in b ), v = V )
		if len( r ) < 2000: return r
	except Exception as e:
		if depth > 4: print( 'gave up', b, e, flush = True ); return []
	x0, y0, x1, y1 = b; mx, my = ( x0 + x1 ) / 2, ( y0 + y1 ) / 2; o = []
	for s in ( ( x0, y0, mx, my ), ( mx, y0, x1, my ), ( x0, my, mx, y1 ), ( mx, my, x1, y1 ) ): o += ask( s, depth + 1 )
	return o
def slim( r ): # (a sign names hundreds of photos: only the first is kept, 2.5 GB otherwise)
	o = []
	for f in r:
		x, z = P.game( *f[ 'geometry' ][ 'coordinates' ] ); im = ( f.get( 'images' ) or {} ).get( 'data', [] )
		o.append( [ round( x, 2 ), round( z, 2 ), f[ 'object_value' ].split( '--', 1 )[ 1 ], f.get( 'aligned_direction' ), len( im ), f[ 'first_seen_at' ][ :10 ], f[ 'last_seen_at' ][ :10 ], f[ 'id' ], im[ 0 ][ 'id' ] if im else '' ] )
	return o
# only boxes with a one-way street in them (.cache/osm/roads.json, see build-bans.py), each written down as it comes: a run that stops goes on where it was
d = json.load( open( '.cache/osm/roads.json' ) )[ 'elements' ]; N = { e[ 'id' ]: ( e[ 'lon' ], e[ 'lat' ] ) for e in d if e[ 'type' ] == 'node' }; DX, DY = .0064, .0033; C = collections.Counter()
for e in d:
	if e[ 'type' ] == 'way' and e[ 'tags' ].get( 'oneway' ) in ( 'yes', '-1' ) and e[ 'tags' ].get( 'junction' ) != 'roundabout' and e[ 'tags' ][ 'highway' ] in ( 'residential', 'unclassified', 'tertiary', 'secondary', 'living_street', 'service', 'primary' ):
		for i in ( e[ 'nodes' ][ 0 ], e[ 'nodes' ][ -1 ] ):
			lo, la = N[ i ]
			if X0 < lo < X1 and Y0 < la < Y1: C[ int( ( lo - X0 ) / DX ), int( ( la - Y0 ) / DY ) ] += 1
LOG = '.cache/sig/bans.jsonl'; done = { tuple( json.loads( l )[ 0 ] ) for l in open( LOG ) } if os.path.exists( LOG ) else set(); todo = [ c for c, _ in C.most_common() if c not in done ]; print( len( C ), 'boxes', len( todo ), 'to ask', flush = True )
def one( c ):
	i, k = c; r = slim( ask( ( X0 + i * DX, Y0 + k * DY, min( X1, X0 + ( i + 1 ) * DX ), min( Y1, Y0 + ( k + 1 ) * DY ) ) ) )
	with LOCK: open( LOG, 'a' ).write( json.dumps( [ c, r ] ) + '\n' )
import threading; LOCK = threading.Lock()
with ThreadPoolExecutor( 16 ) as ex: list( ex.map( one, todo ) )
D = { o[ 7 ]: o for l in open( LOG ) for o in json.loads( l )[ 1 ] }; out = list( D.values() ); json.dump( out, open( '.cache/sig/bans.json', 'w' ) )
print( len( out ), collections.Counter( ( o[ 2 ], o[ 6 ] >= '2021' ) for o in out ).most_common() )
