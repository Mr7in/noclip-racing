# Takes the walls.js walls round the sunk ramps of src/garage-ramps.json (and the mouths of covered hand tunnels) out of the packs, and the terrain correction that went with
# them: the ramp has its own walls (src/garage-ramps.js). Run again after build-walls.py / patch-walls.py, then scripts/terrain/crisp.py build.
#   python3 scripts/walls/drop-walls.py
import json, glob, math, numpy as np
def pieces( r ): # (a curved ramp: one convex piece between every two pairs of wall points, as src/pits.js)
	if 'l' not in r: return [ r[ 'p' ] ]
	a, b = r[ 'l' ], r[ 'r' ]; return [ a[ k:k + 2 ] + b[ k:k + 4 ] + a[ k + 2:k + 4 ] for k in range( 0, len( a ) - 2, 2 ) ]
R = [ ( p[ ::2 ], p[ 1::2 ] ) for r in json.load( open( 'src/garage-ramps.json' ) ) for p in pieces( r ) ]
# the mouths of a hand tunnel under an embankment (src/hand-tunnels.json `cover`): walls.js had the real portal's wing wall, but across the way in
for t in json.load( open( 'src/hand-tunnels.json' ) ):
	p = t[ 'p' ]; n = len( p )
	for a, b in ( ( 0, 3 ), ( n - 3, n - 6 ) ) if t.get( 'cover' ) else ():
		l = math.hypot( p[ b ] - p[ a ], p[ b + 1 ] - p[ a + 1 ] ); ux, uz = ( p[ b ] - p[ a ] ) / l, ( p[ b + 1 ] - p[ a + 1 ] ) / l; h = t[ 'w' ] / 2 + 1
		Q = [ ( p[ a ] + ux * f + uz * g, p[ a + 1 ] + uz * f - ux * g ) for f, g in ( ( -6, -h ), ( -6, h ), ( 3, h ), ( 3, -h ) ) ]; R.append( ( [ q[ 0 ] for q in Q ], [ q[ 1 ] for q in Q ] ) )
def seg( px, pz, a, b, c, d ):
	l = ( c - a ) ** 2 + ( d - b ) ** 2 or 1; t = min( 1, max( 0, ( ( px - a ) * ( c - a ) + ( pz - b ) * ( d - b ) ) / l ) ); return math.hypot( a + t * ( c - a ) - px, b + t * ( d - b ) - pz )
def ramp( x, z ): # metres outside the nearest ramp, 0 inside
	best = 99
	for X, Z in R:
		if not ( min( X ) - 40 < x < max( X ) + 40 and min( Z ) - 40 < z < max( Z ) + 40 ): continue
		n = len( X ); s = [ ( X[ ( i + 1 ) % n ] - X[ i ] ) * ( z - Z[ i ] ) - ( Z[ ( i + 1 ) % n ] - Z[ i ] ) * ( x - X[ i ] ) for i in range( n ) ]
		best = min( best, 0 if min( s ) >= 0 or max( s ) <= 0 else min( seg( x, z, X[ i ], Z[ i ], X[ ( i + 1 ) % n ], Z[ ( i + 1 ) % n ] ) for i in range( n ) ) )
	return best
for f in sorted( glob.glob( 'public/walls/w_*.json' ) ):
	D = json.load( open( f ) ); hit = False
	for key, v in D.items():
		e, n = map( int, key.split( '_' ) ); x0, z1 = e - 542000, 6589000 - n
		if not any( min( X ) < x0 + 290 and max( X ) > x0 - 40 and min( Z ) < z1 + 40 and max( Z ) > z1 - 290 for X, Z in R ): continue
		S = [ v[ 's' ][ i:i + 5 ] for i in range( 0, len( v[ 's' ] ), 5 ) ]; keep = [ s for s in S if ramp( ( s[ 0 ] + s[ 2 ] ) / 2, ( s[ 1 ] + s[ 3 ] ) / 2 ) > 3 ]
		C = []; cut = 0
		for r in v[ 'c' ]:
			q = np.cumsum( r[ 2: ] ); z = z1 - r[ 0 ] - 0.5; run = None
			for i, h in enumerate( q ):
				x = x0 + r[ 1 ] + i + 0.5
				if h and ramp( x, z ) < 22 and min( ( seg( x, z, *s[ :4 ] ) for s in keep ), default = 99 ) > 22: h = 0; cut += 1
				if h == 0 and run is None: continue
				if run is None: run = [ r[ 0 ], r[ 1 ] + i, int( h ) ]; last = h; continue
				run.append( int( h - last ) ); last = h
			if run:
				w = np.cumsum( run[ 2: ] ); m = len( w )
				while m and w[ m - 1 ] == 0: m -= 1
				if m: C.append( run[ :2 + m ] )
		# the road points build-walls pushed off those walls (up to 11 m, out of the ramp and over its wall: 3141.66,482.81) go back to the map's place
		M = [ v[ 'm' ][ i:i + 4 ] for i in range( 0, len( v.get( 'm', [] ) ), 4 ) ]; stay = [ m for m in M if ramp( m[ 0 ], m[ 1 ] ) > 8 ]
		if len( stay ) < len( M ): hit = True; print( f, key, len( M ) - len( stay ), 'road points back' ); v[ 'm' ] = [ q for m in stay for q in m ]
		if len( keep ) < len( S ) or cut: hit = True; print( f, key, len( S ) - len( keep ), 'walls,', cut, 'cells' ); v[ 's' ] = [ q for s in keep for q in s ]; v[ 'c' ] = C
	if hit: json.dump( D, open( f, 'w' ), separators = ( ',', ':' ) )
