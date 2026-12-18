# Cutting walls with a slip road right behind them (walls/check.py steps of 1.6..2.3 m on 13157, 444 and 448, 18 Dec 2026).
# laagna.py reads a wall's top off the rock up to 20 m behind it. Where a slip road climbs out of the cutting between the wall and the rock
# (Smuuli interchange), the ground behind the wall is the slip road's verge: the top came out 1.5..3 m over the lane, roads.js raised
# everything behind the wall to it, the road ran in a slot and the base map's asphalt, laid over that ground, stood up to 2.3 m over the lane
# (the car drives on what is drawn: a jump). Here such an end's top comes down to the road behind it (the lowest car way on the ground
# 0.5..15 m behind the end, 3 m either way along), never under the floor + 0.3 m. Run after laagna.py, facades.py, tree-walls.py, recessed.py.
# Usage: python3 scripts/cuttings/ramp-walls.py [WRITE=1]
import json, math, os, glob
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); OUT = os.path.join( ROOT, 'src', 'cuttings-data.json' )
SKIP = { 18726, 7348 } # these leave the floor through a gap in the rock (a garage yard, a building): the rock beside them is as high as read
D = json.load( open( OUT ) ); LV = json.load( open( os.path.join( ROOT, 'src', 'way-levels.json' ) ) )[ 'ways' ]; G = {}
for f in glob.glob( os.path.join( ROOT, 'public', 'city', 'pk_o_*.txt' ) ):
	for line in open( f ):
		key, d = line.split( '\t', 1 )
		if key not in D: continue
		for w in json.loads( d ).get( 'w', [] ):
			if w[ 0 ] > 3 or w[ 4 ] or len( w ) < 13 or not isinstance( w[ 9 ], list ) or str( w[ 12 ] ) in LV or w[ 12 ] in SKIP: continue
			F = w[ 7 ]
			for k in range( len( w[ 9 ] ) - 1 ):
				ax, az, bx, bz = F[ 2 * k: 2 * k + 4 ]; n = max( 1, int( math.hypot( bx - ax, bz - az ) ) )
				for s in range( n + 1 ): x, z = ax + ( bx - ax ) * s / n, az + ( bz - az ) * s / n; G.setdefault( ( int( x // 20 ), int( z // 20 ) ), [] ).append( ( x, z, w[ 9 ][ k ] + ( w[ 9 ][ k + 1 ] - w[ 9 ][ k ] ) * s / n, w[ 12 ] ) )
new = {}
for key, arr in D.items():
	for i in range( 0, len( arr ), 12 ):
		s = arr[ i: i + 12 ]
		if tuple( s ) in new: continue
		ax, az, ay, bx, bz, by = s[ :6 ]; L = math.hypot( bx - ax, bz - az ) or 1; ux, uz = ( bx - ax ) / L, ( bz - az ) / L; lx, lz = uz, - ux; t = list( s ); why = []
		for x, z, y, q in ( ( ax, az, ay, 10 ), ( bx, bz, by, 11 ) ):
			c = [ ( g[ 2 ], g[ 3 ] ) for a in ( -1, 0, 1 ) for b in ( -1, 0, 1 ) for g in G.get( ( int( x // 20 ) + a, int( z // 20 ) + b ), () ) if abs( ( g[ 0 ] - x ) * ux + ( g[ 1 ] - z ) * uz ) < 3 and 0.5 < ( g[ 0 ] - x ) * lx + ( g[ 1 ] - z ) * lz < 15 ]
			if c and min( c )[ 0 ] < s[ q ] - 0.5: t[ q ] = round( max( min( c )[ 0 ], y + 0.3 ), 2 ); why.append( min( c )[ 1 ] )
		if t == s: continue
		t[ 6 ] = round( ( t[ 10 ] + t[ 11 ] ) / 2, 2 ); new[ tuple( s ) ] = t
		print( '%8.1f %8.1f -> %8.1f %8.1f  floor %.1f  top %.1f %.1f -> %.1f %.1f  ways %s' % ( ax, az, bx, bz, ay, s[ 10 ], s[ 11 ], t[ 10 ], t[ 11 ], why ) )
print( len( new ), 'segments' )
if os.environ.get( 'WRITE' ):
	for key, arr in D.items():
		for i in range( 0, len( arr ), 12 ):
			t = new.get( tuple( arr[ i: i + 12 ] ) )
			if t: arr[ i: i + 12 ] = t
	json.dump( D, open( OUT, 'w' ), separators = ( ',', ':' ) )
