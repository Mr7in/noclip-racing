# A ramp or lane that stands at another height than the big road right beside it, where the ground between the two is level (map health, 20 Dec 2026): the map build drew a ramp's height as one
# even grade from the fork to its foot and put concrete walls between it and the road. Two ways of kinds 1..3 (at least one of kinds 1 / 2) 2..13 m apart, the 1 m bare ground level between them,
# one of them on it (0.3 m) and the other 0.45 m+ off, the surface model agreeing with the ground.
#   DTM=.cache/dtm python3 scripts/levels/side-ways.py OUT.json          lists the places, worst first: [ off, x, z, way off, way beside it, metres, blocked, map walls within 12 m ]
#   DTM=.cache/dtm python3 scripts/levels/side-ways.py OUT.json fix "x,z" ...   lays the places named (within 15 m; none = all) on the ground: bare-ways.py with NEAR, 100 m round each (in this process's place: the two graphs do not fit in 8 GB)
# Look at each on the 2023 photo first: a garage ramp, a lane under a deck and a ramp between real walls come up here too.
import math, os, subprocess, sys
import numpy as np
SOUT, FIX = sys.argv[ 1 ], sys.argv[ 2:3 ] == [ 'fix' ]; ONLY = [ tuple( map( float, a.split( ',' ) ) ) for a in sys.argv[ 3: ] ]
SRC = open( os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), 'bare-ways.py' ) ).read()
sys.argv = [ 'bare-ways.py', os.devnull ]; exec( SRC[ :SRC.index( 'CELL = defaultdict( list )' ) ] ) # the road graph with its heights (Y) and the ground (T)
WALLS = defaultdict( int )
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		R = json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'rw' ) or []
		for r in range( 0, len( R ), 8 ):
			if not any( ( round( ( R[ r ] + R[ r + 3 ] ) / 2 + a ), round( ( R[ r + 1 ] + R[ r + 4 ] ) / 2 + b ) ) in NOWALL for a in ( -0.5, 0, 0.5 ) for b in ( -0.5, 0, 0.5 ) ): WALLS[ ( int( R[ r ] // 12 ), int( R[ r + 1 ] // 12 ) ) ] += 1
PT = defaultdict( list ) # every way as points 4 m apart: x, z, height, way
for w, S in SEQ.items():
	for _, P in S:
		for a, b in zip( P, P[ 1: ] ):
			l = math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); n = max( 1, round( l / 4 ) )
			for i in range( n ): t = i / n; x, z = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t; PT[ ( int( x // 13 ), int( z // 13 ) ) ].append( ( x, z, Y[ a ] + ( Y[ b ] - Y[ a ] ) * t, w ) )
HIT = []
for ( i, j ), A in PT.items():
	N = [ q for a in ( -1, 0, 1 ) for b in ( -1, 0, 1 ) for q in PT.get( ( i + a, j + b ), () ) ]
	for p in A:
		g = None
		for q in N:
			if q[ 3 ] == p[ 3 ] or min( kind[ p[ 3 ] ], kind[ q[ 3 ] ] ) > 2 or abs( p[ 2 ] - q[ 2 ] ) < 0.45: continue
			d = math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] )
			if not 2 < d < 13: continue
			if g is None: g = ground( p[ 0 ], p[ 1 ] )
			if g is None or abs( p[ 2 ] - g ) < 0.45: break
			h = ground( q[ 0 ], q[ 1 ] )
			if h is None or abs( q[ 2 ] - h ) > 0.3: continue
			m = [ ground( p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ) for t in np.linspace( 0, 1, 2 + int( d ) ) ]
			if None in m or max( m ) - min( m ) > 0.35 + 0.02 * d: continue
			s = surface( p[ 0 ], p[ 1 ] )
			if s is None or abs( s - g ) > 0.35: continue
			HIT.append( ( p[ 2 ] - g, p[ 0 ], p[ 1 ], p[ 3 ], q[ 3 ] ) ); break
HIT.sort( key = lambda h: -abs( h[ 0 ] ) ); G2 = []
for h in HIT: # one place: hits within 60 m of the worst one
	c = next( ( c for c in G2 if math.hypot( c[ 0 ][ 1 ] - h[ 1 ], c[ 0 ][ 2 ] - h[ 2 ] ) < 60 ), None )
	if c: c.append( h )
	else: G2.append( [ h ] )
out = []
for c in G2:
	h = c[ 0 ]; a, b = int( h[ 1 ] // 12 ), int( h[ 2 ] // 12 ); wall = sum( WALLS.get( ( a + i, b + j ), 0 ) for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) )
	out.append( [ round( h[ 0 ], 2 ), round( h[ 1 ], 1 ), round( h[ 2 ], 1 ), h[ 3 ], h[ 4 ], len( c ) * 4, int( blocked( ( h[ 1 ], h[ 2 ] ) ) or str( h[ 3 ] ) in HAND ), wall ] )
json.dump( out, open( SOUT, 'w' ) )
for q in out: print( '%+.2f  %9.1f %9.1f  way %d beside %d, %d m%s%s' % ( *q[ :6 ], ', blocked' if q[ 6 ] else '', ', %d map walls' % q[ 7 ] if q[ 7 ] else '' ) )
print( len( out ), 'places' )
if FIX:
	P = [ q for q in out if not ONLY or any( math.hypot( q[ 1 ] - x, q[ 2 ] - z ) < 15 for x, z in ONLY ) ]
	sys.stdout.flush(); os.execve( sys.executable, [ sys.executable, 'scripts/levels/bare-ways.py', SOUT + '.runs.json', *( '%.1f,%.1f,100' % ( q[ 1 ], q[ 2 ] ) for q in P ) ], dict( os.environ, NEAR = '1', WRITE = '1', KIND = '3', LIM = '0.2', MINL = '4' ) )
