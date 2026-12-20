# Kinks of a street's own (map health, 20 Dec 2026): places where a kind-1 or 2 street bends over 0.45 m in 15 m each way and the 1 m bare ground under it does not (0.3 m less): a crown, a hedge,
# a bus or an old bank read into its height. lanes.py and steps.py do not see them, the climb is spread over 10..20 m; a car at 100 km/h does.
#   DTM=.cache/dtm python3 scripts/levels/kinks.py OUT.json          lists them (with the rows of way-levels.json), worst first: [ bend, the ground's bend, x, z, kind, way ]
#   DTM=.cache/dtm python3 scripts/levels/kinks.py OUT.json fix      ... and lays them on the ground: bare-ways.py with NEAR, 100 m round each (kink-off.json leaves places out). Run it without `fix` after:
#                                                                    a place that came out worse, or new, goes into kink-off.json; then start again from the old way-levels.json
import math, os, subprocess, sys
import numpy as np
KOUT, FIX = sys.argv[ 1 ], 'fix' in sys.argv; SRC = open( os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), 'bare-ways.py' ) ).read()
sys.argv = [ 'bare-ways.py', os.devnull ]; exec( SRC[ :SRC.index( 'CELL = defaultdict( list )' ) ] ) # the road graph with its heights (Y) and the ground (T)
found = []
for wid, S in SEQ.items():
	if kind[ wid ] > 2: continue
	for _, P in S:
		s = [ 0 ]
		for a, b in zip( P, P[ 1: ] ): s.append( s[ -1 ] + math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) )
		if len( P ) < 4 or s[ -1 ] < 45 or any( T[ p ] is None for p in P ): continue
		u = np.arange( 0, s[ -1 ], 5 ); y = np.interp( u, s, [ Y[ p ] for p in P ] ); t = np.convolve( np.pad( np.interp( u, s, [ T[ p ] for p in P ] ), 1, mode = 'edge' ), [ .25, .5, .25 ], 'valid' )
		if len( u ) < 7: continue
		cy, ct = ( np.abs( q[ 6: ] - 2 * q[ 3:-3 ] + q[ :-6 ] ) for q in ( y, t ) )
		for i in range( len( cy ) ):
			if cy[ i ] > 0.45 and cy[ i ] - ct[ i ] > 0.3 and cy[ i ] == cy[ max( 0, i - 4 ):i + 5 ].max(): q = P[ int( np.searchsorted( s, u[ i + 3 ] ) ) ]; found.append( [ round( float( cy[ i ] ), 2 ), round( float( ct[ i ] ), 2 ), *q, kind[ wid ], wid ] )
found.sort( reverse = True ); json.dump( found, open( KOUT, 'w' ) )
for q in found[ :40 ]: print( *q )
print( len( found ), 'kinks' )
if FIX: subprocess.check_call( [ sys.executable, 'scripts/levels/bare-ways.py', KOUT + '.runs.json', *( '%.1f,%.1f,100' % ( q[ 2 ], q[ 3 ] ) for q in found ) ], env = dict( os.environ, NEAR = '1', WRITE = '1', KIND = '2', LIM = '0.2', MINL = '4' ) )
