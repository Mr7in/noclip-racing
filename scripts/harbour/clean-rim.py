# The rims of Vanasadam's and Muuga's zones stood out of the sea (Martin, 26 Dec 2026: "a strip of lawn before the cruise ship's bow"): build-harbour.py took a zone's border
# for a shore and raised the row of 5 m terrain nodes on it (mended there on 22 Dec with `border_value`, but these two zones are never built again). A node of
# public/harbour.json within 8 m of a zone's border that is land with sea on both sides of it, across the border, becomes sea.
#   python3 scripts/harbour/clean-rim.py [write]
import json, sys, os, numpy as np
ROOT = os.path.dirname( os.path.dirname( os.path.dirname( os.path.abspath( __file__ ) ) ) ); F = ROOT + '/public/harbour.json'
d = json.load( open( F ) ); T = json.load( open( ROOT + '/public/city/manifest.json' ) )[ 'terrain' ]; S = T[ 'tile' ] + 1; C = T[ 'cell' ]; SEA = -6
ZONES = { 'vanasadam': ( 542150, 6589350, 544330, 6590720 ), 'muuga': ( 552950, 6594300, 556900, 6597300 ) }
M = {}; raw = {}
def tile( k ):
	if k not in raw:
		a = np.fromfile( ROOT + f'/public/city/h_{k}.bin', np.int16 ).reshape( S, S ).copy(); l = d[ 'nodes' ].get( k, [] ); M[ k ] = { l[ q ]: [ l[ q + 1 ], l[ q + 2 ] ] for q in range( 0, len( l ), 3 ) }
		for i, ( h, _ ) in M[ k ].items():
			if h != -9999: a[ i // S, i % S ] = h
		raw[ k ] = a
	return raw[ k ]
def spots( gx, gy ): # a node on a tile's edge is in both tiles
	for tx in { gx // T[ 'tile' ], ( gx - 1 ) // T[ 'tile' ] }:
		for ty in { gy // T[ 'tile' ], ( gy - 1 ) // T[ 'tile' ] }: yield f'{tx}_{ty}', gy - ty * T[ 'tile' ], gx - tx * T[ 'tile' ]
def h( gx, gy ): k, j, i = next( spots( gx, gy ) ); return tile( k )[ j, i ]
for name, ( E0, N0, E1, N1 ) in ZONES.items():
	g = lambda E, N: ( round( ( E - T[ 'e0' ] ) / C ), round( ( N - T[ 'n0' ] ) / C ) ); ( x0, y0 ), ( x1, y1 ) = g( E0, N0 ), g( E1, N1 ); hit = {}
	for side, line, dx, dy in ( ( 'north', [ ( x, y1 + o ) for o in ( -1, 0, 1 ) for x in range( x0 - 1, x1 + 2 ) ], 0, 1 ), ( 'south', [ ( x, y0 + o ) for o in ( -1, 0, 1 ) for x in range( x0 - 1, x1 + 2 ) ], 0, 1 ), ( 'west', [ ( x0 + o, y ) for o in ( -1, 0, 1 ) for y in range( y0 - 1, y1 + 2 ) ], 1, 0 ), ( 'east', [ ( x1 + o, y ) for o in ( -1, 0, 1 ) for y in range( y0 - 1, y1 + 2 ) ], 1, 0 ) ):
		q = [ p for p in line if h( *p ) > -2 and any( h( p[ 0 ] + a * dx, p[ 1 ] + a * dy ) <= -2 for a in ( 1, 2 ) ) and any( h( p[ 0 ] - a * dx, p[ 1 ] - a * dy ) <= -2 for a in ( 1, 2 ) ) ]
		if q: print( name, side, len( q ), 'nodes, x', ( q[ 0 ][ 0 ] * C + T[ 'e0' ] - 542000 ), '..', ( q[ -1 ][ 0 ] * C + T[ 'e0' ] - 542000 ), 'z', 6589000 - ( q[ 0 ][ 1 ] * C + T[ 'n0' ] ), '..', 6589000 - ( q[ -1 ][ 1 ] * C + T[ 'n0' ] ) )
		hit.update( dict.fromkeys( q ) )
	for p in hit:
		for k, j, i in spots( *p ):
			tile( k ); M[ k ][ j * S + i ] = [ SEA, SEA ]
if 'write' in sys.argv:
	for k, m in M.items():
		if m: d[ 'nodes' ][ k ] = [ v for i in sorted( m ) for v in ( i, *m[ i ] ) ]
	json.dump( d, open( F, 'w' ), separators = ( ',', ':' ) ); print( 'written' )
