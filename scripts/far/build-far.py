# The far city (14 Dec 2026): what lies beyond the loaded chunks, so a long straight or a viewpoint does not end in a pale
# blue band. Reads the map's building packs (public/city/pk_c_*.bin) and the ground images (public/ground/g_*.webp).
#   python3 scripts/far/build-far.py      -> public/far/blocks.bin, public/far/ground.webp
# blocks.bin: Int32 magic 'FAR1', count, cell (m), e0, n0; then count rows of Int16 [ i, j, roof dm, base dm ] + Uint8 tone
# (cell i east, j north from e0 / n0; roof = the 80th percentile of the roof heights seen in the cell, base = the lowest
# ground under it; tone 0..255 picks the wall colour). A cell counts as built when roofs cover CELL_MIN of it.
import glob, struct, json, os, sys
import numpy as np
from PIL import Image
ROOT = os.path.join( os.path.dirname( __file__ ), '..', '..' )
man = json.load( open( f'{ROOT}/public/city/manifest.json' ) )
gridE, gridN, CH = man[ 'gridE' ], man[ 'gridN' ], man[ 'chunk' ]
T = man[ 'terrain' ]
# the frame is a rectangle since the west expansion (Dec 2026): tiles from ( tx0, ty0 ), nx x ny of them; E0, N0 its south-west corner
TX0, TY0, TNX, TNY = T.get( 'tx0', 0 ), T.get( 'ty0', 0 ), T.get( 'nx', T[ 'tiles' ] ), T.get( 'ny', T[ 'tiles' ] ); TS = T[ 'tile' ] * T[ 'cell' ]
E0, N0, SPAN, SPANY = T[ 'e0' ] + TX0 * TS, T[ 'n0' ] + TY0 * TS, TS * TNX, TS * TNY
CELL = int( os.environ.get( 'FAR_CELL', 25 ) ); SUB = 5; CELL_MIN = 0.3
nx = SPAN // SUB; ny = SPANY // SUB
roof = np.full( ( ny, nx ), -1e9, np.float32 ) # 5 m subcells: highest roof point
hits = 0
for f in sorted( glob.glob( f'{ROOT}/public/city/pk_c_*.bin' ) ):
	b = open( f, 'rb' ).read()
	magic, n = struct.unpack_from( '<ii', b, 0 )
	idx = np.frombuffer( b, np.int32, n * 4, 8 ).reshape( - 1, 4 )
	for cx, cy, off, ln in idx:
		c = b[ off: off + ln ]
		_, nv, ni, wide = struct.unpack_from( '<4I', c, 0 )
		q = np.frombuffer( c, np.int16, nv * 3, 16 ).reshape( - 1, 3 ).astype( np.float32 ) / 10
		aoff = 16 + ( nv * 3 + ( nv * 3 ) % 2 ) * 2
		ioff = aoff + nv * 4
		I = np.frombuffer( c, np.uint32 if wide else np.uint16, ni, ioff ).reshape( - 1, 3 ).astype( np.int64 )
		e0 = gridE + int( cx ) * CH; n0 = gridN + int( cy ) * CH
		P = np.stack( [ q[ :, 0 ] + e0, q[ :, 1 ], q[ :, 2 ] + n0 ], 1 ) # E, H, N
		A, B, C = P[ I[ :, 0 ] ], P[ I[ :, 1 ] ], P[ I[ :, 2 ] ]
		# roofs: triangles that face up (in E, N, H order the cross product's H part)
		u = B - A; v = C - A
		nz = u[ :, 0 ] * v[ :, 2 ] - u[ :, 2 ] * v[ :, 0 ]
		nl = np.linalg.norm( np.cross( u, v ), axis = 1 ) + 1e-9
		up = np.abs( nz ) / nl > 0.5
		A, B, C = A[ up ], B[ up ], C[ up ]
		# sample each roof triangle on a 2.5 m lattice of barycentric points
		for k in range( len( A ) ):
			a, bb, cc = A[ k ], B[ k ], C[ k ]
			ext = max( np.ptp( [ a[ 0 ], bb[ 0 ], cc[ 0 ] ] ), np.ptp( [ a[ 2 ], bb[ 2 ], cc[ 2 ] ] ) )
			m = max( 1, int( ext / 2.5 ) + 1 )
			s = np.linspace( 0, 1, m + 1 )
			uu, vv = np.meshgrid( s, s ); keep = uu + vv <= 1
			uu = uu[ keep ]; vv = vv[ keep ]
			pts = a[ None ] + uu[ :, None ] * ( bb - a )[ None ] + vv[ :, None ] * ( cc - a )[ None ]
			gi = ( ( pts[ :, 0 ] - E0 ) // SUB ).astype( int ); gj = ( ( pts[ :, 2 ] - N0 ) // SUB ).astype( int )
			ok = ( gi >= 0 ) & ( gj >= 0 ) & ( gi < nx ) & ( gj < ny )
			np.maximum.at( roof, ( gj[ ok ], gi[ ok ] ), pts[ ok, 1 ] )
			hits += 1
print( 'roof triangles', hits, file = sys.stderr )
# terrain (coarse 50 m, decimetres)
cw = T[ 'coarseW' ]; ch = T.get( 'coarseH', cw )
coarse = np.fromfile( f'{ROOT}/public/city/coarse.bin', np.int16 ).reshape( ch, cw ).astype( np.float32 ) / 10
def ground( E, N ):
	gx = ( E - E0 ) / T[ 'coarse' ]; gy = ( N - N0 ) / T[ 'coarse' ]
	x0 = np.clip( np.floor( gx ).astype( int ), 0, cw - 2 ); y0 = np.clip( np.floor( gy ).astype( int ), 0, ch - 2 )
	ax = np.clip( gx - x0, 0, 1 ); ay = np.clip( gy - y0, 0, 1 )
	return ( coarse[ y0, x0 ] * ( 1 - ax ) + coarse[ y0, x0 + 1 ] * ax ) * ( 1 - ay ) + ( coarse[ y0 + 1, x0 ] * ( 1 - ax ) + coarse[ y0 + 1, x0 + 1 ] * ax ) * ay
k = CELL // SUB
R = roof.reshape( ny // k, k, nx // k, k ).transpose( 0, 2, 1, 3 ).reshape( ny // k, nx // k, k * k )
have = R > - 1e8
cov = have.mean( 2 )
rows = []
J, I = np.nonzero( cov >= CELL_MIN )
for j, i in zip( J, I ):
	h = R[ j, i ][ have[ j, i ] ]
	top = float( np.percentile( h, 80 ) )
	E = E0 + i * CELL + np.array( [ 0, CELL, 0, CELL, CELL / 2 ] ); N = N0 + j * CELL + np.array( [ 0, 0, CELL, CELL, CELL / 2 ] )
	base = float( ground( E, N ).min() ) - 1.0
	if top - base < 2.5: continue
	tone = ( i * 7349 + j * 1979 ) % 256
	rows.append( ( i, j, int( round( top * 10 ) ), int( round( base * 10 ) ), tone ) )
os.makedirs( f'{ROOT}/public/far', exist_ok = True )
with open( f'{ROOT}/public/far/blocks.bin', 'wb' ) as o:
	o.write( struct.pack( '<4si3i', b'FAR1', len( rows ), CELL, E0, N0 ) )
	a = np.array( [ r[ :4 ] for r in rows ], np.int16 ); o.write( a.tobytes() )
	o.write( np.array( [ r[ 4 ] for r in rows ], np.uint8 ).tobytes() )
print( 'blocks', len( rows ), 'cells of', CELL, 'm', file = sys.stderr )
# the ground: one picture of the whole terrain frame from the 2 km ground images (north up)
G = int( os.environ.get( 'FAR_TILE_PX', 64 ) ); nt = TNY
img = Image.new( 'RGB', ( TNX * G, TNY * G ), ( 92, 104, 84 ) )
for tx in range( TNX ):
	for ty in range( TNY ):
		p = f'{ROOT}/public/ground/g_{tx + TX0}_{ty + TY0}.webp'
		if not os.path.exists( p ):
			# outside the ground images (beyond the play area): sea where the terrain is at sea level, else plain land
			xs = E0 + ( tx + ( np.arange( G ) + 0.5 ) / G ) * 2000; ys = N0 + ( ty + 1 - ( np.arange( G ) + 0.5 ) / G ) * 2000
			hh = ground( xs[ None, : ], ys[ :, None ] )
			px = np.where( ( hh <= 0.6 )[ :, :, None ], np.array( [ 34, 52, 66 ], np.uint8 ), np.array( [ 92, 104, 84 ], np.uint8 ) ).astype( np.uint8 )
			img.paste( Image.fromarray( px ), ( tx * G, ( nt - 1 - ty ) * G ) ); continue
		g = Image.open( p ).convert( 'RGB' ); w = g.width; pad = round( w * 125 / 2250 )
		g = g.crop( ( pad, pad, w - pad, w - pad ) ).resize( ( G, G ), Image.LANCZOS )
		img.paste( g, ( tx * G, ( nt - 1 - ty ) * G ) )
img.save( f'{ROOT}/public/far/ground.webp', quality = 82 )
print( 'ground', img.size, file = sys.stderr )
