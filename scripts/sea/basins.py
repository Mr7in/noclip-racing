# basins.py: harbour basins and shore water the 5 m terrain model has as land (map health, 20 Dec 2026). The model is interpolated from quay to quay over
# a basin, 0.5..2.5 m over the sea: the game drew it as lawn (Kopli, Paljassaare, Noblessner, 16 places, 12 ha and more), and shallows.py only takes nodes up to 0.3 m.
# ETAK's sea (E_201_meri_a, kept up to date) says where the water is. Its nodes inside the first frame go into public/sea-shallows.json, which
# world.js reads into the terrain. The pixels of h_*.bin stand half a cell north-east of their true place (scripts/terrain/model.py): the mask is taken at the true one.
#   python3 scripts/sea/shallows.py ; python3 scripts/sea/basins.py <folder with E_201_meri_a.shp>       (LIST=1 only lists the patches)
# Left alone: the harbour zones of public/harbour.json (the orthophoto says it there), a node within 4 m of the sea's edge (the quay keeps its width),
# patches under 150 m2 and places a street on the ground runs over (OFF, or `near`).
import sys, json, os, zlib, base64, glob, numpy as np, shapefile
from PIL import Image, ImageDraw
from scipy import ndimage
C = 'public/city/'; man = json.load( open( C + 'manifest.json' ) )[ 'terrain' ]; T, N = man[ 'tile' ], man[ 'tiles' ]; W = T * N + 1; E0, N0 = man[ 'e0' ], man[ 'n0' ]; HALF = 0 if man.get( 'centred' ) else 2.5
SEA = - 6; M = 3 # (mask cells a node: 5 m / 3)
EDGE = float( os.environ.get( 'EDGE', 1.5 ) )
H = np.full( ( W, W ), - 9999, np.int16 )
for tx in range( N ):
	for ty in range( N ):
		f = f'{C}h_{tx}_{ty}.bin'
		if os.path.exists( f ): H[ ty * T : ty * T + T + 1, tx * T : tx * T + T + 1 ] = np.fromfile( f, np.int16 ).reshape( T + 1, T + 1 )
S0 = json.load( open( 'public/sea-shallows.json' ) ); sh = np.zeros( ( W, W ), bool )
for k, l in S0.items():
	tx, ty = map( int, k.split( '_' ) )
	if not ( 0 <= tx < N and 0 <= ty < N ): continue
	a = np.zeros( ( T + 1 ) ** 2, bool )
	for i in range( 0, len( l ), 2 ): a[ l[ i ]:l[ i ] + l[ i + 1 ] ] = True
	sh[ ty * T : ty * T + T + 1, tx * T : tx * T + T + 1 ] |= a.reshape( T + 1, T + 1 )
im = Image.new( 'L', ( W * M, W * M ), 0 ); d = ImageDraw.Draw( im )
def area( p ): return sum( p[ i ][ 0 ] * p[ i + 1 ][ 1 ] - p[ i + 1 ][ 0 ] * p[ i ][ 1 ] for i in range( len( p ) - 1 ) )
for s in shapefile.Reader( sys.argv[ 1 ] + '/E_201_meri_a', encoding = 'utf-8' ).iterShapes():
	b = s.bbox
	if b[ 2 ] < E0 or b[ 0 ] > E0 + W * 5 or b[ 3 ] < N0 or b[ 1 ] > N0 + W * 5: continue
	q = list( s.parts ) + [ len( s.points ) ]; rings = [ s.points[ q[ i ]:q[ i + 1 ] ] for i in range( len( q ) - 1 ) ]
	for hole in ( False, True ):
		for p in rings:
			if ( area( p ) > 0 ) == hole and len( p ) > 2: d.polygon( [ ( ( x - E0 + HALF ) / 5 * M + M / 2, ( y - N0 + HALF ) / 5 * M + M / 2 ) for x, y in p ], fill = 0 if hole else 1 )
sea = np.asarray( im, bool ); r = round( EDGE * M / 5 )
if r > 0: sea = ndimage.minimum_filter( sea, 2 * r + 1 )
sea = sea[ M // 2::M, M // 2::M ]
land = ( H > - 2 ) & ~ sh
mf = json.load( open( C + 'manifest.json' ) ); har = np.zeros( ( W, W ), bool )
for k, v in json.load( open( 'public/harbour.json' ) )[ 'chunks' ].items(): # the harbour zones: bit plane 2
	cx, cy = map( int, k.split( '_' ) ); z = np.unpackbits( np.frombuffer( zlib.decompress( base64.b64decode( v ) ), np.uint8 )[ 7813:2 * 7813 ] )[ :62500 ].reshape( 250, 250 )
	x, y = ( mf[ 'gridE' ] + cx * 250 - E0 ) // 5, ( mf[ 'gridN' ] + cy * 250 - N0 ) // 5
	if 0 <= x < W - 50 and 0 <= y < W - 50: har[ y:y + 50, x:x + 50 ] |= z[ ::5, ::5 ] > 0
har = ndimage.binary_dilation( har, iterations = 2 )
new = land & sea & ~ har
# streets on the ground over it (a causeway, a slip): listed, and the nodes round them stay land
way = np.zeros( ( W, W ), bool )
for f in glob.glob( C + 'pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		for w in json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'w', [] ):
			if len( w ) < 13 or w[ 4 ] or w[ 0 ] > 5: continue
			F = w[ 7 ]
			for k in range( 0, len( F ) - 3, 2 ):
				n = max( 1, int( np.hypot( F[ k + 2 ] - F[ k ], F[ k + 3 ] - F[ k + 1 ] ) // 2 ) )
				for q in range( n + 1 ):
					x, z = F[ k ] + ( F[ k + 2 ] - F[ k ] ) * q / n, F[ k + 1 ] + ( F[ k + 3 ] - F[ k + 1 ] ) * q / n
					i, j = round( ( 6589000 - z - N0 + HALF ) / 5 ), round( ( x + 542000 - E0 + HALF ) / 5 )
					if 0 <= i < W and 0 <= j < W: way[ i, j ] = True
wet = way & new; print( 'nodes under a way on the ground:', int( wet.sum() ) )
new &= ~ ndimage.binary_dilation( way, np.ones( ( 3, 3 ) ) )
lab, n = ndimage.label( new, np.ones( ( 3, 3 ) ) ); size = np.bincount( lab.ravel() )
# a patch that does not touch the game's sea is joined to it by ETAK's own water (a lock, a narrow mouth): kept, the sea sheet lies over the whole map
new &= ( size * 25 >= 150 )[ lab ]
for q in np.argsort( - size[ 1: ] )[ : int( os.environ.get( 'TOP', 60 ) ) ] + 1:
	if size[ q ] * 25 < 150: break
	i, j = np.nonzero( lab == q ); m = np.argmin( np.hypot( i - i.mean(), j - j.mean() ) )
	print( '%8.0f %8.0f  %7d m2  %.1f m over the datum, up to %.1f' % ( E0 + j[ m ] * 5 - HALF - 542000, 6589000 - N0 - i[ m ] * 5 + HALF, size[ q ] * 25, H[ i, j ].mean() / 10, H[ i, j ].max() / 10 ) )
print( 'new sea nodes', int( new.sum() ), round( new.sum() * 25 / 1e4, 1 ), 'ha' )
if not os.environ.get( 'LIST' ):
	sh |= new
	for tx in range( N ):
		for ty in range( N ):
			idx = np.flatnonzero( sh[ ty * T : ty * T + T + 1, tx * T : tx * T + T + 1 ].ravel() ); S0.pop( f'{tx}_{ty}', None )
			if not len( idx ): continue
			br = np.flatnonzero( np.diff( idx ) != 1 ); st = np.concatenate( [ [ idx[ 0 ] ], idx[ br + 1 ] ] ); en = np.concatenate( [ idx[ br ], [ idx[ - 1 ] ] ] )
			S0[ f'{tx}_{ty}' ] = [ int( v ) for p in zip( st, en - st + 1 ) for v in p ]
	json.dump( S0, open( 'public/sea-shallows.json', 'w' ), separators = ( ',', ':' ) )
if os.environ.get( 'NPY' ): np.save( os.environ[ 'NPY' ], new )
