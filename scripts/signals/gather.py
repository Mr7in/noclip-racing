# The drives of one approach laid on each other: one list of things. Coordinates of the approach: a = metres along the drivers' heading from the approach's
# own point, c = metres to their right, y = metres over the camera.   gather( name ) -> [ approach ]
import json, math, sys, numpy as np
sys.path.insert( 0, 'scripts/signals' )
def fam( k ): return 'light' if k == 'light' else 'ped' if k == 'ped' else 'sign'
def gather( name ):
	d = json.load( open( '.cache/sig/s/%s.json' % name ) ); out = []
	for i, a in enumerate( d[ 'approaches' ] ):
		r = math.radians( a[ 'h' ] ); s, k = math.sin( r ), math.cos( r ); V = []
		for q in a[ 'drives' ]:
			L = []
			for o in q[ 'objs' ]:
				dx, dz = o[ 'x' ] - a[ 'x' ], o[ 'z' ] - a[ 'z' ]; p = dict( o, a = dx * s - dz * k, c = dx * k + dz * s, m = 1 )
				if -16 < p[ 'a' ] < 22 and abs( p[ 'c' ] ) < 26 and p[ 'n' ] > 1: L.append( p )
			if L: V.append( dict( L = L, fr = q[ 'frames' ], frame = q[ 'frame' ] ) )
		V.sort( key = lambda v: - len( v[ 'L' ] ) * ( 1 if len( v[ 'fr' ] ) > 2 else .6 ) ); T = []; off = []
		for v in V:
			if not T: T = [ dict( p, S = [ ( p[ 'a' ], p[ 'c' ], p[ 'y' ], p[ 'n' ] ) ], ks = { p[ 'k' ]: p[ 'n' ] } ) for p in v[ 'L' ] ]; off.append( ( 0, 0, len( T ) ) ); v[ 'off' ] = ( 0, 0, 0 ); continue
			best = ( 0, 0, 0, 0 ); P = [ ( t[ 'a' ] - p[ 'a' ], t[ 'c' ] - p[ 'c' ], t[ 'y' ] - p[ 'y' ] ) for t in T for p in v[ 'L' ] if fam( t[ 'k' ] ) == fam( p[ 'k' ] ) and abs( t[ 'y' ] - p[ 'y' ] ) < 1.4 and math.hypot( t[ 'a' ] - p[ 'a' ], t[ 'c' ] - p[ 'c' ] ) < 12 ]
			for u in P:
				n = sum( 1 for w in P if abs( u[ 0 ] - w[ 0 ] ) < 1.3 and abs( u[ 1 ] - w[ 1 ] ) < .7 and abs( u[ 2 ] - w[ 2 ] ) < .5 )
				if n > best[ 0 ]: N = [ w for w in P if abs( u[ 0 ] - w[ 0 ] ) < 1.3 and abs( u[ 1 ] - w[ 1 ] ) < .7 and abs( u[ 2 ] - w[ 2 ] ) < .5 ]; best = ( n, *[ float( np.mean( [ w[ q ] for w in N ] ) ) for q in range( 3 ) ] )
			if best[ 0 ] < 2: continue
			off.append( ( best[ 1 ], best[ 2 ], len( v[ 'L' ] ) ) ); v[ 'off' ] = best[ 1: ]; used = set()
			for p in v[ 'L' ]:
				q = ( p[ 'a' ] + best[ 1 ], p[ 'c' ] + best[ 2 ], p[ 'y' ] + best[ 3 ] ); b = None
				for ti, t in enumerate( T ):
					if ti in used or fam( t[ 'k' ] ) != fam( p[ 'k' ] ): continue
					e = math.hypot( ( t[ 'a' ] - q[ 0 ] ) / 2.6, ( t[ 'c' ] - q[ 1 ] ) / .7, ( t[ 'y' ] - q[ 2 ] ) / .5 )
					if e < 1.3 and ( b is None or e < b[ 0 ] ): b = ( e, ti )
				if b: t = T[ b[ 1 ] ]; used.add( b[ 1 ] ); t[ 'S' ].append( ( *q, p[ 'n' ] ) ); t[ 'm' ] += 1; t[ 'det' ].update( p[ 'det' ] ); t[ 'ks' ][ p[ 'k' ] ] = t[ 'ks' ].get( p[ 'k' ], 0 ) + p[ 'n' ]; w = [ x[ 3 ] for x in t[ 'S' ] ]; t[ 'a' ], t[ 'c' ], t[ 'y' ] = ( float( np.average( [ x[ q ] for x in t[ 'S' ] ], weights = w ) ) for q in range( 3 ) )
				else: used.add( len( T ) ); T.append( dict( p, a = q[ 0 ], c = q[ 1 ], y = q[ 2 ], S = [ ( *q, p[ 'n' ] ) ], ks = { p[ 'k' ]: p[ 'n' ] } ) )
		ma = mc = 0
		if off: # the mean place of all drives: a GPS error of one is not that of the next
			ma, mc = float( np.median( [ o[ 0 ] for o in off ] ) ), float( np.median( [ o[ 1 ] for o in off ] ) )
			for t in T: t[ 'a' ] -= ma; t[ 'c' ] -= mc
		for t in T: c = [ x for x in t[ 'ks' ] if x.startswith( 'c:' ) ]; t[ 'k' ] = max( c or t[ 'ks' ], key = lambda x: t[ 'ks' ][ x ] ); t[ 'tot' ] = sum( x[ 3 ] for x in t[ 'S' ] )
		nd = len( off ); T = [ t for t in T if t[ 'm' ] >= 2 or t[ 'n' ] >= 3 or nd == 1 ]
		out.append( dict( i = i, h = a[ 'h' ], x = a[ 'x' ], z = a[ 'z' ], poles = a[ 'poles' ], nd = nd, frames = { f[ 'id' ]: dict( f, off = ( v[ 'off' ][ 0 ] - ma, v[ 'off' ][ 1 ] - mc, v[ 'off' ][ 2 ] ), first = v[ 'fr' ][ 0 ][ 'id' ] ) for v in V if 'off' in v for f in v[ 'fr' ] }, rig = { f[ 0 ]: f for v in V if 'off' in v for f in v[ 'frame' ] }, T = T ) )
	return dict( name = name, c = d[ 'c' ], r = d[ 'r' ], A = out )
if __name__ == '__main__':
	for n in sys.argv[ 1: ]:
		for A in gather( n )[ 'A' ]:
			print( '==', n, A[ 'i' ], A[ 'h' ], A[ 'nd' ], 'drives' )
			for t in sorted( A[ 'T' ], key = lambda t: ( t[ 'y' ] < 2.9, t[ 'c' ] ) ):
				if t[ 'y' ] > 2.9 or t[ 'k' ] in ( 'light', 'ped' ): print( '   %-28s a %5.1f c %5.1f y %4.1f  m%d n%d  s %.2f w %.2f' % ( t[ 'k' ], t[ 'a' ], t[ 'c' ], t[ 'y' ], t[ 'm' ], t[ 'tot' ], t[ 's' ], t[ 'w' ] ) )
