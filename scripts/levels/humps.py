# Streets with a vehicle in their height profile (find 669,1972, 18 Dec 2026): the map build read way heights off the lidar surface model, and
# where a bus, a lorry or a row of cars stood on the lane the way climbs 0.3..1.5 m over 10..40 m and comes down again. Lists every run of a car way
# (ground, no deck) that stands 0.25 m+ over the straight line between two of its points 12..45 m apart while the bare ground (5 m
# terrain model) has no such hump, and writes the line's heights as rows for src/way-levels.json.
#   python3 scripts/levels/humps.py OUT.json [x,z,R ...]        (WRITE=1 merges the rows into scripts/levels/hump-rows.json and src/way-levels.json)
# The 1 m lidar has to show bare road at the line's height (+- 0.15 m) within 6 m across at the hump's top, or it may be a real rise: left out.
# Left alone: ways already in way-levels.json, points within 12 m of a deck, tunnel or railway viaduct, runs that hold a junction whose other
# arms stand at the hump's height too (a raised crossing, a hilltop).
import sys, os, json, glob, math
from collections import defaultdict
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); os.chdir( ROOT ); sys.path.insert( 0, 'scripts/terrain' ); import model
_a = sys.argv; sys.argv = [ 'x' ]; exec( open( 'scripts/health/scan.py' ).read().split( 'def boxes()' )[ 0 ].replace( 'os.path.abspath( __file__ )', repr( os.path.abspath( 'scripts/health/scan.py' ) ) ) ); sys.argv = _a
def lid( x, z ):
	E, N = x + 542000, 6589000 - z; a = sheet( int( N // 1000 ), int( E // 1000 ) )
	return None if a is None else float( a[ int( 999 - N % 1000 ), int( E % 1000 ) ] )
OUT = sys.argv[ 1 ]; PL = [ tuple( map( float, a.split( ',' ) ) ) for a in sys.argv[ 2: ] ]; TT = {}
def dtm( x, z ):
	E, N = x + 16000, 19000 - z; k = ( int( E // 2000 ), int( N // 2000 ) )
	if k not in TT: TT[ k ] = model.tile( 'h', *k )
	a = TT[ k ]
	if a is None: return None
	u, v = ( E - k[ 0 ] * 2000 ) / 5, ( N - k[ 1 ] * 2000 ) / 5; i, j = int( u ), int( v ); u -= i; v -= j
	return float( a[ j, i ] * ( 1 - u ) * ( 1 - v ) + a[ j, i + 1 ] * u * ( 1 - v ) + a[ j + 1, i ] * ( 1 - u ) * v + a[ j + 1, i + 1 ] * u * v )
K = lambda x, z: ( round( x, 1 ), round( z, 1 ) )
LEV = json.load( open( 'src/way-levels.json' ) ); HR = 'scripts/levels/hump-rows.json'; OLD = json.load( open( HR ) ) if os.path.exists( HR ) else {}
DONE = set( LEV[ 'ways' ] ) - set( OLD ); SEG = defaultdict( list ); KIND = {}; stop = defaultdict( list ); Y = {}; OWN = defaultdict( set )
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f ):
		d = json.loads( line.partition( '\t' )[ 2 ] or '{}' )
		for p in d.get( 'd' ) or []: F = p[ 4 ]; [ stop[ ( int( F[ k ] // 20 ), int( F[ k + 1 ] // 20 ) ) ].append( ( F[ k ], F[ k + 1 ] ) ) for k in range( 0, len( F ) - 2, 3 ) ]
		for w in d.get( 'w', [] ):
			F = w[ 7 ]
			if w[ 0 ] > 3 or len( w ) < 13: continue
			if w[ 4 ]: [ stop[ ( int( F[ k ] // 20 ), int( F[ k + 1 ] // 20 ) ) ].append( ( F[ k ], F[ k + 1 ] ) ) for k in range( 0, len( F ), 2 ) ]; continue
			if not isinstance( w[ 9 ], list ): continue
			P = [ ( F[ 2 * k ], F[ 2 * k + 1 ], w[ 9 ][ k ] ) for k in range( len( w[ 9 ] ) ) ]; SEG[ w[ 12 ] ].append( P ); KIND[ w[ 12 ] ] = w[ 0 ]
			for p in P: Y[ K( *p[ :2 ] ) ] = p[ 2 ]; OWN[ K( *p[ :2 ] ) ].add( w[ 12 ] )
for b in json.load( open( 'src/structures-data.json' ) )[ 'b' ]: [ stop[ ( int( x // 20 ), int( z // 20 ) ) ].append( ( x, z ) ) for x, z in b[ 'o' ] ]
def near( p, r = 12 ): a, b = int( p[ 0 ] // 20 ), int( p[ 1 ] // 20 ); return any( math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) < r for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for q in stop.get( ( a + i, b + j ), () ) )
def chain( S ): # a way's pieces (one per chunk) joined end to end
	S = [ list( p ) for p in S ]; C = S.pop( 0 )
	while S:
		for k, p in enumerate( S ):
			for a in ( p, p[ ::-1 ] ):
				if K( *a[ 0 ][ :2 ] ) == K( *C[ -1 ][ :2 ] ): C = C + a[ 1: ]; break
				if K( *a[ -1 ][ :2 ] ) == K( *C[ 0 ][ :2 ] ): C = a[ :-1 ] + C; break
			else: continue
			S.pop( k ); break
		else: return [ C ] + chain( S )
	return [ C ]
found = []
for wid, S in SEG.items():
	if str( wid ) in DONE: continue
	for C in chain( S ):
		if PL and not any( math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < r for p in C for x, z, r in PL ): continue
		s = [ 0 ]
		for a, b in zip( C, C[ 1: ] ): s.append( s[ -1 ] + math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) )
		used = -1; T = [ None ] * len( C )
		best = []
		for i in range( len( C ) ):
			for j in range( i + 2, len( C ) ):
				L = s[ j ] - s[ i ]
				if L > 45: break
				if L < 12: continue
				lin = lambda k, a, b: a + ( b - a ) * ( s[ k ] - s[ i ] ) / L
				dv = [ C[ k ][ 2 ] - lin( k, C[ i ][ 2 ], C[ j ][ 2 ] ) for k in range( i + 1, j ) ]; m = max( dv )
				if m < 0.25 or min( dv ) < -0.12 or abs( C[ j ][ 2 ] - C[ i ][ 2 ] ) / L > 0.08: continue
				for k in range( i, j + 1 ):
					if T[ k ] is None: T[ k ] = dtm( *C[ k ][ :2 ] )
				if any( T[ k ] is None for k in range( i, j + 1 ) ): continue
				tv = max( T[ k ] - lin( k, T[ i ], T[ j ] ) for k in range( i + 1, j ) )
				# the ends on the bare ground, the hump over it
				if tv > 0.35 * m or abs( C[ i ][ 2 ] - T[ i ] ) > 0.3 or abs( C[ j ][ 2 ] - T[ j ] ) > 0.3: continue
				best.append( ( m - 0.004 * L, m, i, j ) )
		got = []
		for q, m, i, j in sorted( best, reverse = True ):
			if any( i < b and a < j for a, b in got ) or any( near( C[ k ] ) for k in range( i, j + 1 ) ): continue
			got.append( ( i, j ) ); L = s[ j ] - s[ i ]; new = { k: C[ i ][ 2 ] + ( C[ j ][ 2 ] - C[ i ][ 2 ] ) * ( s[ k ] - s[ i ] ) / L for k in range( i + 1, j ) }
			# a junction inside: every way there must come down with it, so it is left to junction-rows.py
			jn = [ o for k in range( i + 1, j ) if C[ k ][ 2 ] - new[ k ] > 0.08 for o in OWN[ K( *C[ k ][ :2 ] ) ] if o != wid ]
			found.append( ( m, wid, C, i, j, new, jn, L ) )
found.sort( key = lambda f: - f[ 0 ] ); rows = {}
def bare( C, i, j, new, k ):
	a, b = C[ max( i, k - 1 ) ], C[ min( j, k + 1 ) ]; d = math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) or 1; nx, nz = ( b[ 1 ] - a[ 1 ] ) / d, -( b[ 0 ] - a[ 0 ] ) / d
	V = [ lid( C[ k ][ 0 ] + nx * o, C[ k ][ 1 ] + nz * o ) for o in range( -6, 7 ) ]
	return any( v is not None and abs( v - new[ k ] ) <= 0.15 for v in V )
if not PL: # fetch the lidar sheets needed side by side
	from concurrent.futures import ThreadPoolExecutor
	need = { ( int( ( 6589000 - p[ 1 ] ) // 1000 ), int( ( p[ 0 ] + 542000 ) // 1000 ) ) for f in found if not f[ 6 ] for p in f[ 2 ][ f[ 3 ]:f[ 4 ] + 1 ] }
	list( ThreadPoolExecutor( 8 ).map( lambda k: sheet( *k ) is None, need ) )
for m, wid, C, i, j, new, jn, L in found:
	k = max( new, key = lambda k: C[ k ][ 2 ] - new[ k ] ); real = not jn and not bare( C, i, j, new, k ); print( '%-8s kind %d way %-6d %9.1f %9.1f  %.2f m over %2.0f m  %s' % ( 'junction' if jn else 'rise?' if real else 'ok', KIND[ wid ], wid, C[ k ][ 0 ], C[ k ][ 1 ], m, L, sorted( set( jn ) ) or '' ) )
	if jn or real: continue
	rows.setdefault( str( wid ), [] ).append( [ [ round( C[ q ][ 0 ], 2 ), round( C[ q ][ 1 ], 2 ), round( new.get( q, C[ q ][ 2 ] ), 2 ), round( C[ q ][ 2 ] - new.get( q, C[ q ][ 2 ] ), 2 ) ] for q in range( i, j + 1 ) ] )
# one profile per way: several humps on one way take the points between them too
R = {}
for w, runs in rows.items():
	if len( runs ) == 1: R[ w ] = runs[ 0 ]; continue
	ch = [ c for c in chain( SEG[ int( w ) ] ) ]; put = { ( r[ 0 ], r[ 1 ] ): r for run in runs for r in run }
	for C in ch:
		ks = [ q for q, p in enumerate( C ) if ( round( p[ 0 ], 2 ), round( p[ 1 ], 2 ) ) in put ]
		if ks: R[ w ] = [ put.get( ( round( C[ q ][ 0 ], 2 ), round( C[ q ][ 1 ], 2 ) ), [ round( C[ q ][ 0 ], 2 ), round( C[ q ][ 1 ], 2 ), round( C[ q ][ 2 ], 2 ), 0.0 ] ) for q in range( ks[ 0 ], ks[ -1 ] + 1 ) ]; break
json.dump( R, open( OUT, 'w' ), separators = ( ',', ':' ) ); print( len( found ), 'humps,', sum( 1 for f in found if f[ 6 ] ), 'on a junction,', len( R ), 'ways written' )
if os.environ.get( 'WRITE' ):
	OLD.update( R ); json.dump( OLD, open( HR, 'w' ), separators = ( ',', ':' ) ); LEV[ 'ways' ].update( R ); json.dump( LEV, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
