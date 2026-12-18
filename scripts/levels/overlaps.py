# Two ways drawn over each other at different heights (map health steps 2068,8931; 1696,8631; -7156,836, 18 Dec 2026): where a slip road, a turn lane or
# a second carriageway joins a road, the two ribbons overlap for 20..100 m before the shared node, and the map gave each its own height, up to 0.7 m
# apart: a step along the lane. This finds every such pair on the whole map (ground car ways, nearly parallel, 1 m+ of shared width, 0.15 m+ apart, no
# retaining wall between them) and evens them out together: one small least squares problem over the vertices near by, in which a shared node
# has one height, the lidar's bare road holds a way where it is, decks, tunnels and railway viaducts do not move, and the change fades out along the ways.
#   python3 scripts/levels/overlaps.py OUT.json [x,z,R ...]        (WRITE=1 merges the rows into scripts/levels/overlap-rows.json and src/way-levels.json)
import sys, os, json, glob, math
from collections import defaultdict
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import lsqr
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); os.chdir( ROOT )
_a = sys.argv; sys.argv = [ 'x' ]; exec( open( 'scripts/health/scan.py' ).read().split( 'def boxes()' )[ 0 ].replace( 'os.path.abspath( __file__ )', repr( os.path.abspath( 'scripts/health/scan.py' ) ) ) ); sys.argv = _a
def lid( x, z ):
	E, N = x + 542000, 6589000 - z; a = sheet( int( N // 1000 ), int( E // 1000 ) )
	return None if a is None else float( a[ int( 999 - N % 1000 ), int( E % 1000 ) ] )
OUT = sys.argv[ 1 ]; PL = [ tuple( map( float, a.split( ',' ) ) ) for a in sys.argv[ 2: ] ]
HR = 'scripts/levels/overlap-rows.json'; LEV = json.load( open( 'src/way-levels.json' ) ); OLD = json.load( open( HR ) ) if os.path.exists( HR ) else {}
SKIP = { 16212 } # Haabersti's ramp runs over the lanes beside it on purpose (way-moves.json, off the lidar)
HOLD = { 33501 } # keeps its height, the other way comes to it (a road newer than the lidar flight, the higher of the two fits it better)
MOV = { m[ 'id' ]: m for m in json.load( open( 'src/way-moves.json' ) ) }
K = lambda x, z: ( round( x, 1 ), round( z, 1 ) )
def ease( t ): t = max( 0, min( 1, t ) ); return t * t * ( 3 - 2 * t )
def width( w, s ):
	X = w[ 11 ]; W = w[ 1 ]
	if not isinstance( X, list ) or not ( X[ 3 ] or X[ 7 ] ): return W
	return W + ( ( X[ 4 ] - W ) * ( 1 - ease( s / X[ 3 ] ) ) if X[ 3 ] else 0 ) + ( ( X[ 8 ] - W ) * ( 1 - ease( ( X[ 2 ] - s ) / X[ 7 ] ) ) if X[ 7 ] else 0 )
def lev( rows, x, z ): # roads.js levelOn: the profile's height within 1 m of it
	b = None
	for a, c in zip( rows, rows[ 1: ] ):
		dx, dz = c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ]; l2 = dx * dx + dz * dz or 1; t = max( 0, min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l2 ) ); d = math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z )
		if d < 1 and ( b is None or d < b[ 0 ] ): b = ( d, a[ 2 ] + ( c[ 2 ] - a[ 2 ] ) * t )
	return b and b[ 1 ]
WY = []; stop = defaultdict( list ); RWL = defaultdict( list ); C20 = lambda x, z: ( int( x // 20 ), int( z // 20 ) )
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		d = json.loads( line.partition( '\t' )[ 2 ] or '{}' )
		for p in d.get( 'd' ) or []: F = p[ 4 ]; [ stop[ C20( F[ k ], F[ k + 1 ] ) ].append( ( F[ k ], F[ k + 1 ] ) ) for k in range( 0, len( F ) - 2, 3 ) ]
		R = d.get( 'rw' ) or []
		for k in range( 0, len( R ), 8 ):
			for c in { C20( R[ k ], R[ k + 1 ] ), C20( R[ k + 3 ], R[ k + 4 ] ) }: RWL[ c ].append( ( R[ k ], R[ k + 1 ], R[ k + 3 ], R[ k + 4 ] ) )
		for w in d.get( 'w', [] ):
			F = w[ 7 ]
			if len( w ) < 13 or w[ 0 ] > 3: continue
			if w[ 4 ]: [ stop[ C20( F[ k ], F[ k + 1 ] ) ].append( ( F[ k ], F[ k + 1 ] ) ) for k in range( 0, len( F ), 2 ) ]; continue
			if not isinstance( w[ 9 ], list ): continue
			s = w[ 11 ][ 1 ] if isinstance( w[ 11 ], list ) else 0; P = []
			for k in range( len( w[ 9 ] ) ):
				x, z, y = F[ 2 * k ], F[ 2 * k + 1 ], w[ 9 ][ k ]
				if k: s += math.hypot( x - F[ 2 * k - 2 ], z - F[ 2 * k - 1 ] )
				h = width( w, s ) / 2
				if w[ 12 ] in MOV:
					for r in MOV[ w[ 12 ] ][ 'p' ]:
						if abs( r[ 0 ] - x ) < 0.12 and abs( r[ 1 ] - z ) < 0.12: x, z = r[ 2 ], r[ 3 ]; break
					h = min( h, MOV[ w[ 12 ] ].get( 'w', 99 ) / 2 )
				L = LEV[ 'ways' ].get( str( w[ 12 ] ) )
				if L and str( w[ 12 ] ) not in OLD: v = lev( L, x, z ); y = y if v is None else v
				P.append( ( x, z, y, h ) )
			WY.append( ( w[ 12 ], w[ 0 ], P ) )
for b in json.load( open( 'src/structures-data.json' ) )[ 'b' ]: [ stop[ C20( x, z ) ].append( ( x, z ) ) for x, z in b[ 'o' ] ]
def near( p, r ): a, b = C20( *p[ :2 ] ); return any( math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) < r for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for q in stop.get( ( a + i, b + j ), () ) )
def cross( p, q, a, b ): o = lambda u, v, w: ( v[ 0 ] - u[ 0 ] ) * ( w[ 1 ] - u[ 1 ] ) - ( v[ 1 ] - u[ 1 ] ) * ( w[ 0 ] - u[ 0 ] ); return o( p, q, a ) * o( p, q, b ) < 0 and o( a, b, p ) * o( a, b, q ) < 0
def wall( p, q ): a, b = C20( *p ); return any( cross( p, q, r[ :2 ], r[ 2: ] ) for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) for r in RWL.get( ( a + i, b + j ), () ) )
NODE = {}; NX = []; Y0 = []
def node( p ):
	k = K( *p[ :2 ] )
	if k not in NODE: NODE[ k ] = len( NX ); NX.append( p[ :2 ] ); Y0.append( p[ 2 ] )
	return NODE[ k ]
FIX = set(); SEG = defaultdict( list ); EDGE = []; IDS = defaultdict( set )
for wi, ( wid, kd, P ) in enumerate( WY ):
	for a, b in zip( P, P[ 1: ] ):
		na, nb = node( a ), node( b ); L = math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] )
		if L < 0.05: continue
		EDGE.append( ( na, nb, L ) ); IDS[ na ].add( wid ); IDS[ nb ].add( wid ); e = ( wid, a, b, na, nb, L )
		if wid in SKIP or wid in HOLD: FIX.update( ( na, nb ) )
		if kd > 2 or wid in SKIP: continue # (a service way only moves along at its shared nodes)
		for c in { C20( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t / 4, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t / 4 ) for t in range( 5 ) }: SEG[ c ].append( e )
print( len( WY ), 'pieces', len( NX ), 'vertices', flush = True )
PAIR = [] # ( edge of A, t, edge of B, u, shared width, diff )
seen = set(); FAR = []
for cell, E in SEG.items():
	for e in E:
		if e[ :1 ] + ( e[ 3 ], e[ 4 ] ) in seen: continue
		seen.add( e[ :1 ] + ( e[ 3 ], e[ 4 ] ) ); a, b = e[ 1 ], e[ 2 ]; ux, uz = ( b[ 0 ] - a[ 0 ] ) / e[ 5 ], ( b[ 1 ] - a[ 1 ] ) / e[ 5 ]
		if PL and not any( math.hypot( a[ 0 ] - x, a[ 1 ] - z ) < r for x, z, r in PL ): continue
		for t in ( 0, 0.5 ):
			px, pz, py, ph = ( a[ k ] + ( b[ k ] - a[ k ] ) * t for k in range( 4 ) ); best = {}
			c = C20( px, pz )
			for i in ( -1, 0, 1 ):
				for j in ( -1, 0, 1 ):
					for g in SEG.get( ( c[ 0 ] + i, c[ 1 ] + j ), () ):
						if g[ 0 ] == e[ 0 ]: continue
						p, q = g[ 1 ], g[ 2 ]; vx, vz = ( q[ 0 ] - p[ 0 ] ) / g[ 5 ], ( q[ 1 ] - p[ 1 ] ) / g[ 5 ]
						if abs( ux * vx + uz * vz ) < 0.85: continue
						u = ( ( px - p[ 0 ] ) * vx + ( pz - p[ 1 ] ) * vz ) / g[ 5 ]
						if u < 0 or u > 1: continue
						qx, qz, qy, qh = ( p[ k ] + ( q[ k ] - p[ k ] ) * u for k in range( 4 ) ); dd = math.hypot( qx - px, qz - pz )
						if g[ 0 ] not in best or dd < best[ g[ 0 ] ][ 0 ]: best[ g[ 0 ] ] = ( dd, g, u, qx, qz, qy, qh )
			for wid, ( dd, g, u, qx, qz, qy, qh ) in best.items():
				o = min( ph + qh - dd, 2 * min( ph, qh ) )
				if o < 1: continue
				if abs( py - qy ) > 0.9: FAR.append( ( py - qy, px, pz, e[ 0 ], wid ) ); continue # (two levels: one of them is drawn beside its place, way-moves.json)
				if dd > 0.3 and abs( py - qy ) > 0.1 and wall( ( px, pz ), ( qx, qz ) ): continue
				PAIR.append( ( e, t, g, u, o, py - qy, px, pz ) )
bad = [ p for p in PAIR if abs( p[ 5 ] ) >= 0.15 ]; print( len( PAIR ), 'overlaps,', len( bad ), 'of them 0.15 m+ apart', flush = True )
# the vertices within 60 m along the ways of a bad overlap
ADJ = defaultdict( list )
for a, b, L in EDGE: ADJ[ a ].append( ( b, L ) ); ADJ[ b ].append( ( a, L ) )
import heapq
D = {}; H = []
for p in bad:
	for n in ( p[ 0 ][ 3 ], p[ 0 ][ 4 ], p[ 2 ][ 3 ], p[ 2 ][ 4 ] ): D[ n ] = 0
H = [ ( 0, n ) for n in D ]; heapq.heapify( H )
while H:
	d, n = heapq.heappop( H )
	if d > D[ n ]: continue
	for m, L in ADJ[ n ]:
		if d + L < 60 and d + L < D.get( m, 1e9 ): D[ m ] = d + L; heapq.heappush( H, ( d + L, m ) )
U = { n: i for i, n in enumerate( D ) }
from concurrent.futures import ThreadPoolExecutor
list( ThreadPoolExecutor( 8 ).map( lambda k: sheet( *k ) is None, { ( int( ( 6589000 - NX[ n ][ 1 ] ) // 1000 ), int( ( NX[ n ][ 0 ] + 542000 ) // 1000 ) ) for n in U } ) )
r, c, v, rhs = [], [], [], []
def term( q, b ): i = len( rhs ); [ ( r.append( i ), c.append( n ), v.append( a ) ) for n, a in q ]; rhs.append( b )
for n, i in U.items():
	x, z = NX[ n ]; V = [ lid( x + a, z + b ) for a in ( -1, 0, 1 ) for b in ( -1, 0, 1 ) ]; V = [ q for q in V if q is not None ]
	ok = V and max( V ) - min( V ) < 0.25 and abs( sorted( V )[ len( V ) // 2 ] - Y0[ n ] ) < 0.15
	edge = any( m not in U for m, L in ADJ[ n ] ) or n in FIX or near( NX[ n ], 4 )
	term( [ ( i, 30 if edge else 0.8 if ok else 0.12 ) ], 0 )
for a, b, L in EDGE:
	if a in U and b in U: term( [ ( U[ a ], 8 / max( L, 2 ) ), ( U[ b ], - 8 / max( L, 2 ) ) ], 0 ) if L > 0.5 else term( [ ( U[ a ], 10 ), ( U[ b ], -10 ) ], 0 )
for e, t, g, u, o, d, px, pz in PAIR:
	N = ( e[ 3 ], e[ 4 ], g[ 3 ], g[ 4 ] )
	if all( n in U for n in N ): k = 4 * min( 1, o / 2 ); term( [ ( U[ N[ 0 ] ], k * ( 1 - t ) ), ( U[ N[ 1 ] ], k * t ), ( U[ N[ 2 ] ], - k * ( 1 - u ) ), ( U[ N[ 3 ] ], - k * u ) ], - k * d )
X = lsqr( coo_matrix( ( v, ( r, c ) ), shape = ( len( rhs ), len( U ) ) ).tocsr(), np.array( rhs ), iter_lim = 4000 )[ 0 ]
sh = lambda n: float( X[ U[ n ] ] ) if n in U else 0.0
after = [ p[ 5 ] + sh( p[ 0 ][ 3 ] ) * ( 1 - p[ 1 ] ) + sh( p[ 0 ][ 4 ] ) * p[ 1 ] - sh( p[ 2 ][ 3 ] ) * ( 1 - p[ 3 ] ) - sh( p[ 2 ][ 4 ] ) * p[ 3 ] for p in PAIR ]
print( 'after:', sum( abs( a ) >= 0.15 for a in after ), '0.15 m+ apart; biggest move %.2f' % ( max( abs( X ) ) if len( X ) else 0 ) )
done = []
for p, a in sorted( zip( PAIR, after ), key = lambda q: - abs( q[ 0 ][ 5 ] ) ):
	if abs( p[ 5 ] ) < 0.15 or any( math.hypot( p[ 6 ] - q[ 0 ], p[ 7 ] - q[ 1 ] ) < 60 for q in done ): continue
	done.append( ( p[ 6 ], p[ 7 ] ) ); print( '%9.1f %9.1f  %+.2f -> %+.2f  shared %.1f m  ways %d %d' % ( p[ 6 ], p[ 7 ], p[ 5 ], a, p[ 4 ], p[ 0 ][ 0 ], p[ 2 ][ 0 ] ) )
print( len( done ), 'places' ); [ print( 'two levels: %+.2f at %.1f %.1f  ways %d %d' % f ) for f in FAR ]
R = {}
by = defaultdict( list )
for wid, kd, P in WY: by[ wid ].append( [ ( p[ 0 ], p[ 1 ], p[ 2 ], sh( NODE[ K( *p[ :2 ] ) ] ) ) for p in P ] )
def chain( S ):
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
BASE = {} # the heights of the map's own pack, for the shift column
for wid, S in by.items():
	if not any( abs( q[ 3 ] ) >= 0.05 for P in S for q in P ): continue
	old = LEV[ 'ways' ].get( str( wid ) ) if str( wid ) not in OLD else None; L = []
	for C in chain( S ):
		ks = [ k for k, q in enumerate( C ) if abs( q[ 3 ] ) >= 0.01 ]
		if not ks: continue
		if old: ks = [ 0, len( C ) - 1 ]
		L.append( ( C[ max( 0, ks[ 0 ] - 1 ):ks[ -1 ] + 2 ] ) )
	if len( L ) != 1: print( 'way', wid, len( L ), 'runs: left out' ) if L else None; continue
	R[ str( wid ) ] = [ [ round( x, 2 ), round( z, 2 ), round( y + s, 2 ), round( - s + ( ( next( ( q[ 3 ] for q in old if math.hypot( q[ 0 ] - x, q[ 1 ] - z ) < 0.5 ), 0 ) ) if old else 0 ), 2 ) ] for x, z, y, s in L[ 0 ] ]
json.dump( R, open( OUT, 'w' ), separators = ( ',', ':' ) ); print( len( R ), 'ways written' )
if os.environ.get( 'WRITE' ):
	OLD.update( R ); json.dump( OLD, open( HR, 'w' ), separators = ( ',', ':' ) ); LEV[ 'ways' ].update( R ); json.dump( LEV, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
