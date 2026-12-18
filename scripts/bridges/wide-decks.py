#!/usr/bin/env python3
# Bridge decks whose slab really reaches more than 4 m past the carriageway (18 Dec 2026, map health find 1564,12793).
# roads.js `deckX` takes such a reading (w[13]) for a mistake (the twin bridge, trees, a ramp) and draws a 0.9 m edge instead, so
# every bridge with a footway and cycle path behind a guard rail, and motorway decks with a hard shoulder, lost 3..6 m of slab.
# This reads the 1 m lidar surface across each such side again and keeps the ones that are one flat slab:
#   clean  flat (-0.6 .. +1.5 m: rails, cars) from the lanes to an edge with a drop of 2.5 m or more within 2.5 m, on 60 % of the cuts
#   walk   OSM maps a footway bridge in the band (src/deckwalks-data.json) on more than half of the cuts: its line + 2.8 m
# Writes src/widedecks-data.json: "x_z" of the piece's first point (0.1 m, as packed) -> [ left, right ] in metres from the centre line
# (0 = leave it to deckX), and the walk's own line [ , , left, right ] (0 = none).
#   python3 scripts/bridges/wide-decks.py           (lidar sheets from .cache/dsm, fetched when missing; redo after a map build)
import json, glob, math, os, re
import numpy as np
os.chdir( os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ) )
SRC = open( 'scripts/health/scan.py' ).read().split( 'def boxes()' )[ 0 ].replace( 'os.path.abspath( __file__ )', repr( os.path.abspath( 'scripts/health/scan.py' ) ) ); exec( SRC )
def L( x, z ):
	E, N = x + 542000, 6589000 - z; a = sheet( int( N // 1000 ), int( E // 1000 ) )
	return np.nan if a is None else a[ int( 999 - N % 1000 ), int( E % 1000 ) ]
W = [ ( l[ k ], l[ k + 1 ], l[ k + 2 ], l[ k + 3 ] ) for l in json.load( open( 'src/deckwalks-data.json' ) ) for k in range( 0, len( l ) - 3, 2 ) ]
def walk( x, z ):
	b = 99.0
	for ax, az, bx, bz in W:
		dx, dz = bx - ax, bz - az; l2 = dx * dx + dz * dz or 1; t = max( 0, min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ); b = min( b, math.hypot( x - ax - dx * t, z - az - dz * t ) )
	return b
HAND = { '-5676.9_5905.1': 10.3 } # the slab as read (the map's 11.15 m hung past its end over the bank: the scan lock, box -12_11)
OUT = {}
for f in sorted( glob.glob( 'public/city/pk_o_*.txt' ) ):
	for line in open( f, encoding = 'utf8' ):
		for w in json.loads( line.split( '\t', 1 )[ 1 ] ).get( 'w', [] ):
			if w[ 4 ] != 1 or len( w ) < 14 or not w[ 13 ]: continue
			X, hw, P, ys = w[ 13 ], w[ 1 ] / 2, w[ 7 ], w[ 9 ]
			for s in ( 0, 1 ):
				if X[ 2 + s ] or X[ s ] - hw <= 4: continue
				sg = 1 if s == 0 else - 1; edge = []; wo = []; n = 0
				for k in range( 0, len( P ) - 3, 2 ):
					dx, dz = P[ k + 2 ] - P[ k ], P[ k + 3 ] - P[ k + 1 ]; l = math.hypot( dx, dz ) or 1; ux, uz = dx / l, dz / l
					for t in ( 0.25, 0.75 ):
						n += 1; x, z, y = P[ k ] + dx * t, P[ k + 1 ] + dz * t, ys[ k // 2 ] * ( 1 - t ) + ys[ k // 2 + 1 ] * t
						at = lambda o, q = 0: ( x + ux * q + sg * uz * o, z + uz * q - sg * ux * o )
						O = np.arange( 0, X[ s ] + 4, 0.5 ); D = np.array( [ np.median( [ L( *at( o, q ) ) for q in ( - 1.5, 0, 1.5 ) ] ) - y for o in O ] )
						e = next( ( i for i, d in enumerate( D ) if not - 0.6 < d < 1.5 ), None )
						if e and O[ e ] > hw + 1 and ( D[ e:e + 5 ] < - 2.5 ).any(): edge.append( O[ e - 1 ] + 0.3 )
						B = [ ( walk( *at( o ) ), o ) for o in np.arange( hw, X[ s ] + 0.1, 0.5 ) ]; b = min( B )
						if b[ 0 ] < 1.2: wo.append( b[ 1 ] )
				k = '%.1f_%.1f' % ( P[ 0 ], P[ 1 ] ); o = OUT.setdefault( k, [ 0, 0, 0, 0 ] ); c = len( edge ) >= 0.6 * n; q = len( wo ) > 0.5 * n
				if q: o[ 2 + s ] = round( float( np.median( wo ) ), 1 ); o[ s ] = min( X[ s ], round( o[ 2 + s ] + 2.8, 2 ) )
				if c: m = float( np.median( edge ) ); o[ s ] = X[ s ] if X[ s ] - m < 1.7 else round( max( m + 0.5, o[ 2 + s ] + 1.3 ), 2 ) # (the lidar smears the edge over a metre: the map's own reading when they agree)
				if o[ s ] and k in HAND: o[ s ] = HAND[ k ]
				if o[ s ] and o[ s ] - hw < 1.2: o[ s ] = o[ 2 + s ] = 0
				print( '%-18s side %d hw %.2f map %5.2f -> %5.2f  %s%s (%d cuts, %d edges, %d walk)' % ( k, s, hw, X[ s ], o[ s ], 'clean ' if c else '', 'walk' if q else '', n, len( edge ), len( wo ) ) )
OUT = { k: ( v if v[ 2 ] or v[ 3 ] else v[ :2 ] ) for k, v in sorted( OUT.items() ) if v[ 0 ] or v[ 1 ] }
open( '/tmp/widedecks.json' if os.environ.get( 'DRY' ) else 'src/widedecks-data.json', 'w' ).write( '{\n' + ',\n'.join( '\t"%s": %s' % ( k, json.dumps( v ) ) for k, v in OUT.items() ) + '\n}\n' )
print( len( OUT ), 'deck pieces' )
