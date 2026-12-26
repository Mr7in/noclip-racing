# Both cruise piers of Vanasadam drawn anew (Martin, 26 Dec 2026: "the quays at the cruise harbour should be asphalt, not lawn"). They lay past the flat zone's polygon: lawn on top, edges in
# steps, the outer one sloping to its west side. Corners read off the 2023 10 cm orthophoto (589543, 590543); deck 2.6 m as the lidar has it. In public/harbour.json: the 1 m raster (water, zone,
# flat), the 5 m terrain nodes, the quay's edge line. The mole's outer end becomes flat zone (asphalt) too. A second run changes nothing.
#   python3 scripts/harbour/cruise-piers.py        then python3 scripts/ships/vanasadam.py (the cruise ship lies against the outer pier)
import json, zlib, base64, os, numpy as np, shapely
from shapely.geometry import Polygon, Point, box
ROOT = os.path.dirname( os.path.dirname( os.path.dirname( os.path.abspath( __file__ ) ) ) ); F = ROOT + '/public/harbour.json'
d = json.load( open( F ) ); man = json.load( open( ROOT + '/public/city/manifest.json' ) ); GE, GN, CH, T = man[ 'gridE' ], man[ 'gridN' ], man[ 'chunk' ], man[ 'terrain' ]; TOP = 26
# the edge as walked with the land on the left hand: up the east side, round the head, down the west side; then where the change ends towards the shore
OUTER = [ ( 1494.6, -1393 ), ( 1452, -1676.5 ), ( 1434, -1674 ), ( 1476.3, -1383.5 ) ]
INNER = [ ( 1321.5, -1279 ), ( 1318.5, -1298 ), ( 1301.5, -1409.5 ), ( 1307, -1410.5 ), ( 1281.5, -1576 ), ( 1263, -1573.5 ), ( 1287, -1408 ), ( 1293, -1409 ), ( 1310, -1298 ), ( 1313.5, -1273 ) ]
PIERS = [ ( Polygon( OUTER ), -1392 ), ( Polygon( INNER ), -1283 ) ] # north of this z the pier's surroundings are water
MOLE = box( 1895, -1480, 2010, -1380 )
planes = {}
nb = ( CH * CH + 7 ) // 8
for k, v in d[ 'chunks' ].items():
	cx, cy = map( int, k.split( '_' ) ); x0, zs = GE + cx * CH - 542000, 6589000 - ( GN + cy * CH ) # west edge, south edge
	if not box( x0, zs - CH, x0 + CH, zs ).intersects( box( 1230, -1720, 2010, -1240 ) ): continue
	raw = zlib.decompress( base64.b64decode( v ) ); B = np.unpackbits( np.frombuffer( raw, np.uint8 ).reshape( 3, nb ), axis = 1 )[ :, :CH * CH ].reshape( 3, CH, CH ).copy(); old = B.copy() # row 0 south
	xx, zz = np.meshgrid( x0 + np.arange( CH ) + .5, zs - np.arange( CH ) - .5 )
	for P, z0 in PIERS:
		i = shapely.contains_xy( P, xx, zz ); near = shapely.contains_xy( P.buffer( 18 ), xx, zz ) & ( zz < z0 ) & ~ i & ( B[ 1 ] == 1 )
		B[ 0 ][ near ] = 1; B[ 2 ][ near ] = 0; B[ 0 ][ i ] = 0; B[ 1 ][ i ] = 1; B[ 2 ][ i ] = 1
	m = shapely.contains_xy( MOLE, xx, zz ) & ( B[ 1 ] == 1 ) & ( B[ 0 ] == 0 ); B[ 2 ][ m ] = 1
	if ( B != old ).any(): d[ 'chunks' ][ k ] = base64.b64encode( zlib.compress( np.packbits( B.reshape( 3, -1 ), axis = 1 ).tobytes(), 9 ) ).decode(); print( k, ( B != old ).sum( axis = ( 1, 2 ) ) )
S = T[ 'tile' ] + 1; n = 0
for tx in ( 8, 9 ):
	key = f'{tx}_10'; l = d[ 'nodes' ][ key ]; M = { l[ q ]: [ l[ q + 1 ], l[ q + 2 ] ] for q in range( 0, len( l ), 3 ) }
	for P, z0 in PIERS:
		x0, z1, x1, _ = P.buffer( 25 ).bounds
		for gy in range( S ):
			z = 6589000 - ( T[ 'n0' ] + ( 10 * 400 + gy ) * 5 )
			if not z1 <= z < z0: continue
			for gx in range( S ):
				x = T[ 'e0' ] + ( tx * 400 + gx ) * 5 - 542000
				if not x0 <= x <= x1: continue
				r = P.distance( Point( x, z ) )
				if r > 22: continue
				M[ gy * S + gx ] = [ TOP, TOP ] if r == 0 else [ -6, TOP ] if r < 7.5 else [ -6, -6 ]; n += 1
	d[ 'nodes' ][ key ] = [ v for i in sorted( M ) for v in ( i, *M[ i ] ) ]
print( n, 'nodes' )
def splice( a, b, new ): # the stretch of an edge between its points nearest a and b becomes `new`
	for e in d[ 'edges' ]:
		p = np.array( e ).reshape( -1, 2 ); i, j = [ int( np.hypot( *( p - q ).T ).argmin() ) for q in ( a, b ) ]
		if np.hypot( *( p[ i ] - a ) ) < 6 and np.hypot( *( p[ j ] - b ) ) < 6 and i < j: e[ : ] = [ float( v ) for q in [ *p[ :i ].tolist(), *new, *p[ j + 1: ].tolist() ] for v in q ]; print( 'edge', i, j, '->', len( new ) ); return
	raise SystemExit( 'no edge' )
dense = lambda P: [ ( P[ i ][ 0 ] + ( P[ i + 1 ][ 0 ] - P[ i ][ 0 ] ) * t / k, P[ i ][ 1 ] + ( P[ i + 1 ][ 1 ] - P[ i ][ 1 ] ) * t / k ) for i in range( len( P ) - 1 ) for k in [ max( 1, round( np.hypot( P[ i + 1 ][ 0 ] - P[ i ][ 0 ], P[ i + 1 ][ 1 ] - P[ i ][ 1 ] ) / 40 ) ) ] for t in range( k ) ] + [ P[ -1 ] ]
R = lambda P: [ ( round( x, 1 ), round( z, 1 ) ) for x, z in dense( P ) ]
splice( ( 1494, -1393 ), ( 1477, -1384 ), R( OUTER ) ); splice( ( 1322, -1281 ), ( 1313, -1273 ), R( INNER ) )
json.dump( d, open( F, 'w' ), separators = ( ',', ':' ) )
