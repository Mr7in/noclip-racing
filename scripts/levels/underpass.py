# The streets that pass under a road the map drew on the ground over them (src/way-tunnels.json): heights off the 1 m lidar for the street on both
# sides (the 20th percentile of 5 x 5 m), straight from portal to portal under the road, easing back to the map's own within 160 m.
#   python3 scripts/levels/underpass.py        -> scripts/levels/underpass-rows.json, merged into src/way-levels.json
# How such places are found: two ground car ways that cross without a shared node (on the whole map only these three, 18 Dec 2026).
import json, glob, math, os, sys
import numpy as np
from collections import defaultdict
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); os.chdir( ROOT )
_a = sys.argv; sys.argv = [ 'x' ]; exec( open( 'scripts/health/scan.py' ).read().split( 'def boxes()' )[ 0 ].replace( 'os.path.abspath( __file__ )', repr( os.path.abspath( 'scripts/health/scan.py' ) ) ) ); sys.argv = _a
def road( x, z, r = 2, p = 20 ):
	V = [ float( sheet( int( N // 1000 ), int( E // 1000 ) )[ int( 999 - N % 1000 ), int( E % 1000 ) ] ) for a in range( -r, r + 1 ) for b in range( -r, r + 1 ) for E, N in [ ( x + a + 542000, 6589000 - z - b ) ] ]
	return float( np.percentile( V, p ) )
T = { t[ 'id' ] for t in json.load( open( 'src/way-tunnels.json' ) ) if 'id' in t }; K = lambda x, z: ( round( x, 1 ), round( z, 1 ) )
W = defaultdict( list ); ADJ = defaultdict( dict ); Y = {}; XY = {}
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f ):
		for w in json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'w', [] ):
			if len( w ) < 13 or w[ 0 ] > 3 or w[ 4 ] or not isinstance( w[ 9 ], list ): continue
			P = [ ( w[ 7 ][ 2 * k ], w[ 7 ][ 2 * k + 1 ], w[ 9 ][ k ] ) for k in range( len( w[ 9 ] ) ) ]; W[ w[ 12 ] ].append( P )
			for p in P: Y[ K( *p[ :2 ] ) ] = p[ 2 ]; XY[ K( *p[ :2 ] ) ] = p[ :2 ]
			for a, b in zip( P, P[ 1: ] ): L = math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ); ka, kb = K( *a[ :2 ] ), K( *b[ :2 ] ); ADJ[ ka ][ kb ] = ADJ[ kb ][ ka ] = L
import heapq
NEW = {}
for t in T:
	N = { K( *p[ :2 ] ) for P in W[ t ] for p in P }; E = [ n for n in N if sum( m in N for m in ADJ[ n ] ) == 1 ]; D = { n: 0 for n in E }; H = [ ( 0, n ) for n in E ]
	while H: # along the streets from both portals
		d, n = heapq.heappop( H )
		if d > D[ n ]: continue
		for m, L in ADJ[ n ].items():
			if m not in N and d + L < 160 and d + L < D.get( m, 1e9 ): D[ m ] = d + L; heapq.heappush( H, ( d + L, m ) )
	R = { n: road( *XY[ n ] ) for n in D }
	def floor( e ): # the portal: the street's level 4..25 m outside it (at the portal itself the lidar has the deck)
		V = sorted( R[ n ] for n in D if 4 < D[ n ] < 25 and math.dist( n, e ) < 26 ); return V[ 0 ]
	F = { e: floor( e ) for e in E }; print( t, 'portals', { e: ( round( F[ e ], 2 ), 'was', Y[ e ] ) for e in E } )
	for n in D:
		w = min( 1, ( 160 - D[ n ] ) / 60 ); r = F[ n ] if n in F else min( R[ n ], Y[ n ] + 0.05 ); NEW[ n ] = Y[ n ] + ( r - Y[ n ] ) * max( 0, w )
	a, b = E; L = math.dist( a, b )
	for n in N: NEW[ n ] = F[ a ] + ( F[ b ] - F[ a ] ) * min( 1, math.dist( a, n ) / L )
rows = {}
for wid, S in W.items():
	if not any( K( *p[ :2 ] ) in NEW for P in S for p in P ): continue
	S = [ list( P ) for P in S ]; C = S.pop( 0 )
	while S:
		for k, p in enumerate( S ):
			for a in ( p, p[ ::-1 ] ):
				if K( *a[ 0 ][ :2 ] ) == K( *C[ -1 ][ :2 ] ): C = C + a[ 1: ]; break
				if K( *a[ -1 ][ :2 ] ) == K( *C[ 0 ][ :2 ] ): C = a[ :-1 ] + C; break
			else: continue
			S.pop( k ); break
		else: print( 'way', wid, 'in pieces' ); break
	ks = [ k for k, p in enumerate( C ) if abs( NEW.get( K( *p[ :2 ] ), p[ 2 ] ) - p[ 2 ] ) > 0.02 ]
	if not ks: continue
	rows[ str( wid ) ] = [ [ round( p[ 0 ], 2 ), round( p[ 1 ], 2 ), round( NEW.get( K( *p[ :2 ] ), p[ 2 ] ), 2 ), round( p[ 2 ] - NEW.get( K( *p[ :2 ] ), p[ 2 ] ), 2 ) ] for p in C[ max( 0, ks[ 0 ] - 1 ):ks[ -1 ] + 2 ] ]
for w, r in rows.items(): print( w, [ ( round( q[ 0 ] ), round( q[ 1 ] ), q[ 2 ], q[ 3 ] ) for q in r ] )
json.dump( rows, open( 'scripts/levels/underpass-rows.json', 'w' ), separators = ( ',', ':' ) )
L = json.load( open( 'src/way-levels.json' ) ); print( 'already there:', [ w for w in rows if w in L[ 'ways' ] ] ); L[ 'ways' ].update( rows ); json.dump( L, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
