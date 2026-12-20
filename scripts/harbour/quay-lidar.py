# Vanasadam's flat quays at the height the lidar gives them (map health, 20 Dec 2026). build-harbour.py laid the quays on a 45 m median of the old terrain model, which the water had pulled down near the edge:
# the quays sloped from 2.5 m to 1.5 m over their last 20 m and the cruise pier lay a metre low, with the streets that keep the map's own (right) heights standing over them in steps (1308,-1339).
#   python3 scripts/harbour/quay-lidar.py <folder with NNNEEE_dsm.tif, 1 m DSM sheets 589542..590544> [write]
# Every node of the flat zone (land) takes the level ground round it: the 30th percentile of the dry cells 4 m round, cranes, sheds, ships and cars out (a median over 25 m of what is left), only where the lidar
# reads 1.2..3.6 m. Water nodes touching such a quay take its height in the smoothed field (the water itself is cut out by the 1 m raster): a quay is flat to its edge. Run after build-harbour.py / clean-flat.py.
import json, base64, zlib, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); F = ROOT + '/public/harbour.json'; SRC = sys.argv[ 1 ]
d = json.load( open( F ) ); E0, N0, W, H = 542000, 6589000, 3000, 2000
D = np.full( ( H, W ), np.nan ) # row 0 south
for n in ( 589, 590 ):
	for e in ( 542, 543, 544 ):
		f = f'{SRC}/{n}{e}_dsm.tif'
		if os.path.exists( f ): D[ ( n - 589 ) * 1000:( n - 588 ) * 1000, ( e - 542 ) * 1000:( e - 541 ) * 1000 ] = np.array( Image.open( f ) )[ ::-1 ]
D[ ( D < - 5 ) | ( D > 200 ) ] = np.nan
wet = np.zeros( ( H, W ), bool ); flat = np.zeros( ( H, W ), bool )
for k, v in d[ 'chunks' ].items():
	a, b = map( int, k.split( '_' ) ); e, n = 40500 + a * 250 - E0, 5993000 + b * 250 - N0
	if not ( 0 <= e < W and 0 <= n < H ): continue
	P = np.frombuffer( zlib.decompress( base64.b64decode( v ) ), np.uint8 ); g = lambda i: np.unpackbits( P[ i * 7813:( i + 1 ) * 7813 ] )[ :62500 ].reshape( 250, 250 ).astype( bool )
	wet[ n:n + 250, e:e + 250 ] = g( 0 ); flat[ n:n + 250, e:e + 250 ] = g( 2 )
# piers past the flat zone's polygon: x0, x1, z0, z1
for x0, x1, z0, z1 in [ ( 1230, 1318, - 1640, - 1335 ) ]: flat[ - z1:- z0, x0:x1 ] |= ~ wet[ - z1:- z0, x0:x1 ]
land = flat & ~ wet & ( D > 1.2 ) & ( D < 3.6 )
gh, gw = H // 5, W // 5; L = np.full( ( gh, gw ), np.nan ); isF = np.zeros( ( gh, gw ), bool )
for j in range( gh ):
	for i in range( gw ):
		s = np.s_[ max( 0, j * 5 - 4 ):j * 5 + 4, max( 0, i * 5 - 4 ):i * 5 + 4 ]
		if not flat[ s ].any() or not ( flat[ s ] & ~ wet[ s ] ).any(): continue
		isF[ j, i ] = True; q = D[ s ][ land[ s ] ]
		if len( q ) >= 8: L[ j, i ] = np.percentile( q, 30 )
out = L.copy()
for j, i in zip( *np.nonzero( isF ) ): # a node under a shed or a ship, and the odd one out: the level of the 25 m round it
	q = L[ max( 0, j - 2 ):j + 3, max( 0, i - 2 ):i + 3 ]; q = q[ q == q ]
	if len( q ) >= 3 and ( L[ j, i ] != L[ j, i ] or abs( L[ j, i ] - np.median( q ) ) > 0.25 ): out[ j, i ] = np.median( q )
g = np.where( out == out, out, 0 ); m = ( out == out ).astype( float ); sm = nd.gaussian_filter( g, 0.7 ) / np.maximum( 1e-6, nd.gaussian_filter( m, 0.7 ) )
T = json.load( open( ROOT + '/public/city/manifest.json' ) )[ 'terrain' ]; changed = []; n0 = n1 = 0
# eased into the land beyond the zone over 25 m, not towards the water
inland = ~ isF & ~ nd.minimum_filter( wet.astype( np.uint8 ), 5 )[ ::5, ::5 ].astype( bool ); ease = np.clip( nd.distance_transform_edt( ~ inland ) / 5, 0, 1 ) if inland.any() else np.ones( ( gh, gw ) )
for tx in ( 8, 9 ):
	for ty in ( 9, 10 ):
		key = f'{tx}_{ty}'; S = 401; l = d[ 'nodes' ].get( key, [] ); M = { l[ k ]: [ l[ k + 1 ], l[ k + 2 ] ] for k in range( 0, len( l ), 3 ) }
		base = np.fromfile( ROOT + f'/public/city/s_{key}.bin', np.int16 ).reshape( S, S ) / 2
		for j, i in zip( *np.nonzero( isF & ( out == out ) ) ):
			E, N = E0 + i * 5, N0 + j * 5; gx, gy = ( E - T[ 'e0' ] - tx * 2000 ) / 5, ( N - T[ 'n0' ] - ty * 2000 ) / 5
			if not ( 0 <= gx < S and 0 <= gy < S ): continue
			k = int( gy ) * S + int( gx ); had = M.get( k ); old = had[ 1 ] if had else float( base[ int( gy ), int( gx ) ] ); new = round( float( sm[ j, i ] * ease[ j, i ] + max( old, 12 ) / 10 * ( 1 - ease[ j, i ] ) ) * 10, 1 )
			n0 += 1
			if abs( new - old ) < 0.8: continue
			n1 += 1; changed.append( new - old ); M[ k ] = [ had[ 0 ] if had else - 9999, new ]
			if not ( had and - 9999 < had[ 0 ] <= - 2 ) and not wet[ min( H - 1, j * 5 ), min( W - 1, i * 5 ) ]: M[ k ][ 0 ] = int( round( new ) ) # (the raw field keeps its water)
		d[ 'nodes' ][ key ] = [ v for k in sorted( M ) for v in ( k, M[ k ][ 0 ], M[ k ][ 1 ] ) ]
c = np.array( changed ); print( 'nodes of the flat quays', n0, 'changed', n1, 'dm: lower', ( c < 0 ).sum(), 'higher', ( c > 0 ).sum(), 'percentiles', np.percentile( c, [ 1, 10, 50, 90, 99 ] ).round( 1 ) if n1 else '' )
if 'write' in sys.argv: json.dump( d, open( F, 'w' ), separators = ( ',', ':' ) ); print( 'written' )
