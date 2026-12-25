# The city's lit junctions: the map's own signal poles (prop 2 of the street chunks: x, z, yaw) gathered into junctions and lone crossings.
#   python3 scripts/signals/clusters.py     -> .cache/sig/junctions.json: [ { name, c, r, poles, ways: [ streets that carry the approaches ] , rank } ]
import json, math, sys, collections
sys.path.insert( 0, 'scripts/paint' ); import citydata as C
P = json.load( open( '.cache/sig/poles.json' ) ); LINK = 34; MAXR = 62
G = [ [ i ] for i in range( len( P ) ) ]; cen = lambda g: ( sum( P[ i ][ 0 ] for i in g ) / len( g ), sum( P[ i ][ 1 ] for i in g ) / len( g ) )
# agglomerative: the nearest two groups first, while the whole stays a junction's size
import heapq
A = { i: [ i ] for i in range( len( P ) ) }; H = []
for i in range( len( P ) ):
	for k in range( i ):
		if abs( P[ i ][ 0 ] - P[ k ][ 0 ] ) < LINK and abs( P[ i ][ 1 ] - P[ k ][ 1 ] ) < LINK:
			d = math.dist( P[ i ][ :2 ], P[ k ][ :2 ] )
			if d < LINK: H.append( ( d, i, k ) )
own = list( range( len( P ) ) )
for d, i, k in sorted( H ):
	a, b = own[ i ], own[ k ]
	if a == b: continue
	g = A[ a ] + A[ b ]; c = cen( g )
	if max( math.dist( c, P[ q ][ :2 ] ) for q in g ) > MAXR: continue
	A[ a ] = g
	for q in A.pop( b ): own[ q ] = a
out = []
for g in A.values():
	c = cen( g ); r = max( math.dist( c, P[ q ][ :2 ] ) for q in g ); out.append( dict( c = [ round( c[ 0 ] ), round( c[ 1 ] ) ], r = round( r + 6 ), poles = [ P[ q ] for q in g ] ) )
W = C.ways(); cell = collections.defaultdict( set )
for u, w in W.items():
	if w[ 'kind' ] > 3: continue
	for x, z, *_ in w[ 'pts' ]: cell[ int( x // 40 ), int( z // 40 ) ].add( u )
for j in out:
	x, z = j[ 'c' ]; S = set()
	for a in range( -3, 4 ):
		for b in range( -3, 4 ): S |= cell[ int( x // 40 ) + a, int( z // 40 ) + b ]
	near = [ W[ u ] for u in S if any( math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < j[ 'r' ] + 12 for p in W[ u ][ 'pts' ] ) ]
	j[ 'rank' ] = min( [ w[ 'kind' ] for w in near ] or [ 9 ] ); j[ 'lanes' ] = max( [ w[ 'lanes' ] for w in near ] or [ 0 ] ); j[ 'n' ] = len( near )
out.sort( key = lambda j: ( j[ 'c' ][ 0 ], j[ 'c' ][ 1 ] ) )
for i, j in enumerate( out ): j[ 'name' ] = 'j%03d' % i
json.dump( out, open( '.cache/sig/junctions.json', 'w' ) )
print( len( out ), collections.Counter( j[ 'rank' ] for j in out ), collections.Counter( min( len( j[ 'poles' ] ), 12 ) for j in out ) )
