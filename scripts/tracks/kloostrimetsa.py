# python3 scripts/tracks/kloostrimetsa.py      (needs public/city)      Kloostrimetsa ring as it was raced (Martin, 24 Dec 2026).
# The map's own lap (game.json `kloostrimetsa3`) was routed by today's traffic rules: over Pirita sild on the seaward carriageway,
# past Rummu tee and back round the median. The race (anticlockwise, 6.026 km from 1965 to 2006) turned left off Kloostrimetsa tee onto
# the LANDWARD carriageway, against today's traffic, and straight left into Rummu tee. That carriageway is where the map's reverse lap
# runs, so the forward lap takes its points from there, backwards. New id `kloostrimetsa4` (another lap: old times stay under ...3).
# Gates are set by hand (metres are found from the points below) and are as wide as their carriageway: gate-widths.py, run after this.
import json, math, os
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
T = [ t for t in json.load( open( ROOT + '/public/city/game.json' ) )[ 'tracks' ] if t[ 'id' ] == 'kloostrimetsa3' ][ 0 ]
P3 = lambda f: [ tuple( f[ i:i + 3 ] ) for i in range( 0, len( f ), 3 ) ]
F, R = P3( T[ 'pts' ] ), P3( T[ 'r' ][ 'pts' ] )
near = lambda P, x, z: min( range( len( P ) ), key = lambda i: math.hypot( P[ i ][ 0 ] - x, P[ i ][ 1 ] - z ) )
KL = ( 5355.7, -3578.0 ); RU = ( 4947.2, -2971.2 ) # both laps share these: Kloostrimetsa tee before its mouth, Rummu tee after its mouth
f0, f1, r0, r1 = near( F, *KL ), near( F, *RU ), near( R, *KL ), near( R, *RU )
for a, b in ( ( F[ f0 ], R[ r0 ] ), ( F[ f1 ], R[ r1 ] ) ): assert math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) < 0.5, 'the map moved: look at KL / RU again'

def smooth( S ): # the two mouths are cornered by the routing: resample at 2 m, average over 9 m, both ends kept
	D = [ 0 ]
	for a, b in zip( S, S[ 1: ] ): D.append( D[ -1 ] + math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) )
	n = round( D[ -1 ] / 2 ); Q = []; k = 0
	for i in range( n + 1 ):
		d = D[ -1 ] * i / n
		while k + 2 < len( D ) and D[ k + 1 ] < d: k += 1
		t = ( d - D[ k ] ) / ( D[ k + 1 ] - D[ k ] or 1 ); Q.append( tuple( S[ k ][ j ] + ( S[ k + 1 ][ j ] - S[ k ][ j ] ) * t for j in range( 3 ) ) )
	for _ in range( 3 ):
		O = []
		for i in range( len( Q ) ):
			w = min( 4, i, len( Q ) - 1 - i ); W = Q[ i - w:i + w + 1 ]; O.append( tuple( sum( q[ j ] for q in W ) / len( W ) for j in range( 3 ) ) )
		Q = O
	return Q[ ::2 ] + ( [ Q[ -1 ] ] if len( Q ) % 2 == 0 else [] )

mid = smooth( [ p for i, p in enumerate( R[ r1:r0 + 1 ][ ::-1 ] ) if math.hypot( p[ 0 ] - 5316.4, p[ 1 ] + 3573.2 ) > 1 ] )
fw = F[ :f0 ] + mid + F[ f1 + 1: ]
rv = R[ :r1 ] + mid[ ::-1 ] + R[ r0 + 1: ]
def lap( P, old, want ): # the map's gates off the changed stretch stay where they are (moved to straights already); `want`: gates on it
	n = len( P ); cum = [ 0 ]
	for i in range( n ): cum.append( cum[ -1 ] + math.dist( P[ i ][ :2 ], P[ ( i + 1 ) % n ][ :2 ] ) )
	g = sorted( set( [ near( P, x, z ) for x, z in old ] + [ near( P, x, z ) for x, z in want ] ) )
	return dict( len = round( cum[ -1 ] ), pts = [ round( v, 2 ) for p in P for v in p ], gates = g, gws = [ 0 ] * len( g ) )
# on the changed stretch: Kloostrimetsa tee before the turn, the landward carriageway after it, before the bridge, ON the bridge, after it,
# before Rummu tee's mouth, Rummu tee after it. A car on the seaward deck passes none of them.
WANT = [ ( 5400, -3583.7 ), ( 5265, -3441 ), ( 5222.7, -3348.3 ), ( 5162.3, -3287 ), ( 5080.8, -3203.3 ), ( 4951, -3057 ), ( 4994.6, -2954.3 ) ]
# the rest of the lap: the map's gates of the forward lap, away from the changed stretch; both ways round use the same places
KEEP = [ ( F[ g ][ 0 ], F[ g ][ 1 ] ) for g in T[ 'gates' ] if not ( f0 - 12 < g < f1 + 12 ) ]
import subprocess
mv = lambda L: json.loads( subprocess.run( [ 'node', '--input-type=module', '-e', "import{straightGates as s}from'%s/src/gates.js';let d='';for await(const c of process.stdin)d+=c;const L=JSON.parse(d);console.log(JSON.stringify(s(L.pts,L.gates)))" % os.path.abspath( ROOT ) ], input = json.dumps( L ), capture_output = True, text = True, check = True ).stdout )
f = lap( fw, KEEP, WANT ); f[ 'gates' ] = mv( f )
# a corner between two gates that could be cut by 30 m or more gets a gate of its own: the straight point (chords 15 / 30 m within 7 deg)
# that leaves the least to win, 45 m or more from the gates beside it
def cutGates( L ):
	n = len( L[ 'pts' ] ) // 3; P = [ L[ 'pts' ][ i * 3:i * 3 + 2 ] for i in range( n ) ]; cum = [ 0 ]
	for i in range( n ): cum.append( cum[ -1 ] + math.dist( P[ i ], P[ ( i + 1 ) % n ] ) )
	def at( d ):
		d %= cum[ -1 ]; return min( range( n ), key = lambda i: abs( cum[ i ] - d ) )
	def turn( k ):
		w = 0
		for r in ( 15, 30 ):
			a, b = P[ at( cum[ k ] - r ) ], P[ at( cum[ k ] + r ) ]; d = math.atan2( b[ 1 ] - P[ k ][ 1 ], b[ 0 ] - P[ k ][ 0 ] ) - math.atan2( P[ k ][ 1 ] - a[ 1 ], P[ k ][ 0 ] - a[ 0 ] )
			w = max( w, abs( ( math.degrees( d ) + 180 ) % 360 - 180 ) )
		return w
	add = []; G = L[ 'gates' ]
	for a, b in zip( G, G[ 1: ] + [ n ] ):
		pb = P[ b % n ]
		if cum[ b ] - cum[ a ] - math.dist( P[ a ], pb ) < 30: continue
		C = [ k for k in range( a + 1, b ) if cum[ k ] - cum[ a ] > 45 and cum[ b ] - cum[ k ] > 45 and turn( k ) < 7 ]
		if C: add.append( max( C, key = lambda k: math.dist( P[ a ], P[ k ] ) + math.dist( P[ k ], pb ) ) )
	return add
f[ 'gates' ] = sorted( f[ 'gates' ] + cutGates( f ) ); f[ 'gws' ] = [ 0 ] * len( f[ 'gates' ] )
G = [ tuple( f[ 'pts' ][ g * 3:g * 3 + 2 ] ) for g in f[ 'gates' ] ]
r = lap( rv, G, [] )
s = near( rv, *G[ 0 ] ); r[ 'gates' ] = sorted( r[ 'gates' ], key = lambda g: ( g - s ) % len( rv ) ) # the start line first, as forward
if r[ 'gates' ][ 0 ] != 0: # the lap's points start at the line
	rv = rv[ s: ] + rv[ :s ]; r = lap( rv, G, [] )
r[ 'gates' ] = mv( r )
INTRO = 'Pirita-Kose-Kloostrimetsa ringrada, nagu siin 1965 kuni 2006 võistlusi sõideti\nPirita sillal sõidad maapoolsel sõiduteel\nVärav on sama lai kui sinu sõidutee: valelt sillapoolelt läbi ei saa\nVärav jäi vahele: R viib viimasesse väravasse'
new = { 'id': 'kloostrimetsa4', 'name': T[ 'name' ], 'by': 'kloostrimetsa.py', 'intro': INTRO, **f, 'r': r }
OUT = ROOT + '/src/tracks-data.json'; old = [ t for t in json.load( open( OUT ) ) if t[ 'id' ] != new[ 'id' ] ]
json.dump( [ new ] + old, open( OUT, 'w' ), separators = ( ',', ':' ), ensure_ascii = False )
print( T[ 'len' ], '->', f[ 'len' ], 'm (raced: 6026); reverse', T[ 'r' ][ 'len' ], '->', r[ 'len' ], '; gates', len( f[ 'gates' ] ), len( r[ 'gates' ] ) )
