# The horizon (24 Dec 2026): what stands how high on every 50 m cell of the whole country round the game, for the sky's own
# horizon (src/horizon.js). Tops of trees from the lidar's single trees, tops of houses from public/far/blocks.bin.
#   python3 scripts/far/build-horizon.py      -> public/far/horizon.bin   (after scripts/far/build-far.py; run it again with a new map)
# Needs public/city/{manifest.json,coarse.bin,pk_t_*.bin} and public/map2d/o.bin (lakes). CITY=<folder> reads the map from elsewhere.
# horizon.bin: deflate of: 'HRZ1', Int32 nx, ny, cell (m), e0, n0; then nx * ny bytes, row 0 = south:
#   255 sea, 254 lake or river, else bits 0..5 = height over the ground / 2 m, bit 6 = houses, bit 7 = 0
# The ground's own height is coarse.bin, which the game has loaded anyway; outside its frame the land lies at EDGE_H (src/horizon.js).
import glob, struct, json, os, zlib
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw
ROOT = os.path.join( os.path.dirname( __file__ ), '..', '..' ); CITY = os.environ.get( 'CITY', f'{ROOT}/public/city' )
man = json.load( open( f'{CITY}/manifest.json' ) ); T = man[ 'terrain' ]; GE, GN = man[ 'gridE' ], man[ 'gridN' ]; CH = man[ 'chunk' ]
S = 50
FE, FN = T[ 'e0' ] + T.get( 'tx0', 0 ) * 2000, T[ 'n0' ] + T.get( 'ty0', 0 ) * 2000 # the terrain frame's south-west corner
FW, FH = T[ 'coarseW' ] - 1, T[ 'coarseH' ] - 1
W_PAD, N_PAD = 200, 80 # cells added west (the Pakri islands) and north (Naissaar's and Aegna's northern ends)
E0, N0 = FE - W_PAD * S, FN; NX, NY = FW + W_PAD, FH + N_PAD
co = np.fromfile( f'{CITY}/coarse.bin', np.int16 ).reshape( FH + 1, FW + 1 ).astype( np.float32 ) / 10
g = ( co[ :-1, :-1 ] + co[ 1:, :-1 ] + co[ :-1, 1: ] + co[ 1:, 1: ] ) / 4
land = np.zeros( ( NY, NX ), bool ); land[ :FH, W_PAD: ] = g > - 0.2
yy, xx = np.mgrid[ 0:NY, 0:NX ]; Ec, Nc = E0 + ( xx + 0.5 ) * S, N0 + ( yy + 0.5 ) * S
# beyond the frame's northern edge the two islands taper to their tips. Lengths from the map of Estonia, the outline is NOT surveyed
row = ndimage.binary_closing( land[ FH - 1 ], iterations = 6 ); lab, n = ndimage.label( row )
for k in range( 1, n + 1 ):
	c = np.nonzero( lab == k )[ 0 ]; mid, w, e = c.mean(), len( c ) / 2, E0 + c.mean() * S
	L = 2900 if 526000 < e < 532000 else 500 if 540000 < e < 546000 else 0 # Naissaar, Aegna
	if not L or w < 6: continue
	for j in range( N_PAD ):
		u = ( j + 0.5 ) * S / L
		if u < 1: hw = w * np.sqrt( 1 - u * u ); m = mid - ( 8 * u if L > 1000 else 0 ); land[ FH + j, int( m - hw ): int( m + hw ) + 1 ] = True
# west of the frame: Väike-Pakri and Suur-Pakri as ellipses (area right, outline NOT surveyed), and the mainland's shore carried on
for e, n_, a, b in ( ( 499300, 6577800, 1500, 2600 ), ( 494700, 6577300, 1700, 2300 ) ): land |= ( ( Ec - e ) / a ) ** 2 + ( ( Nc - n_ ) / b ) ** 2 < 1
for j in range( FH ):
	if N0 + j * S < 6573000 and land[ j, W_PAD ]: land[ j, :W_PAD ] = True
# ---- trees: 25 % of the cell under crowns, their 80th percentile height ----
cnt = np.zeros( ( NY, NX ), np.float32 ); hist = np.zeros( ( NY * NX, 24 ), np.float32 ); known = np.zeros( ( NY, NX ), bool )
for f in sorted( glob.glob( f'{CITY}/pk_t_*.bin' ) ):
	b = open( f, 'rb' ).read(); n = struct.unpack_from( '<i', b, 4 )[ 0 ]
	for cx, cy, off, ln in np.frombuffer( b, np.int32, n * 4, 8 ).reshape( - 1, 4 ):
		k = struct.unpack_from( '<I', b, off )[ 0 ]
		r = np.frombuffer( b, np.dtype( [ ( 'e', '<u2' ), ( 'n', '<u2' ), ( 'h', 'u1' ), ( 'c', 'u1' ), ( 't', 'u1' ), ( 'x', 'u1' ) ] ), k, off + 4 )
		e, nn = GE + cx * CH, GN + cy * CH; i0, j0 = int( ( e - E0 ) // S ), int( ( nn - N0 ) // S )
		if i0 < 0 or j0 < 0 or i0 + 5 > NX or j0 + 5 > NY: continue
		known[ j0:j0 + 5, i0:i0 + 5 ] = True
		i = np.minimum( i0 + r[ 'e' ] // ( S * 100 ), NX - 1 ); j = np.minimum( j0 + r[ 'n' ] // ( S * 100 ), NY - 1 )
		q = j.astype( np.int64 ) * NX + i; cr = ( r[ 'c' ] / 8.0 ) ** 2 * 0.785
		np.add.at( cnt.reshape( - 1 ), q, cr ); np.add.at( hist, ( q, np.minimum( 23, r[ 'h' ] // 8 ) ), cr )
cs = hist.cumsum( 1 ); tree = ( ( cs < 0.8 * cs[ :, -1: ] ).sum( 1 ).reshape( NY, NX ) + 0.5 ) * 2; tree[ cnt < 0.25 * S * S ] = 0
# land the tree data does not reach (far south and east, the islands): woods and fields in patches, half and half as in Harju county
rng = np.random.default_rng( 7 ); f = ndimage.gaussian_filter( rng.standard_normal( ( NY, NX ) ), 9 ); f /= f.std()
isle = land & ( ( Nc > 6599000 ) & ( Ec < 535000 ) | ( Nc > 6604000 ) | ( ( Ec < FE + 1000 ) & ( Nc > 6574000 ) ) )
# the tree packs stop at the play area's edge (part of a chunk may be empty there): unknown = no trees within 750 m
near = ndimage.maximum_filter( known, 5 )
un = land & ~near; wood = un & ( ( f > 0 ) | isle ); tree[ wood ] = 15 + np.clip( 2 * f[ wood ], - 3, 4 )
# ---- houses ----
b = open( f'{ROOT}/public/far/blocks.bin', 'rb' ).read(); n, cell, be, bn = struct.unpack_from( '<4i', b, 4 )
a = np.frombuffer( b, np.int16, n * 4, 20 ).reshape( - 1, 4 ).astype( np.int64 ); i = ( be + a[ :, 0 ] * cell - E0 ) // S; j = ( bn + a[ :, 1 ] * cell - N0 ) // S
house = np.zeros( ( NY, NX ), np.float32 ); np.maximum.at( house, ( j, i ), ( a[ :, 2 ] - a[ :, 3 ] ) / 10 - 1 )
house[ np.hypot( Ec - 550307, Nc - 6592940 ) < 90 ] = 0 # the TV tower is in src/horizon.js TOWERS
# ---- water ----
m = np.frombuffer( open( f'{ROOT}/public/map2d/o.bin', 'rb' ).read(), np.int16 ); U = 2.0
lake = Image.new( 'L', ( NX, NY ), 0 )
d = ImageDraw.Draw( lake ); OX, OZ = json.load( open( f'{ROOT}/public/map2d/index.json' ) )[ 'o' ][ :2 ]
def ringat( i, n ):
	p = m[ i:i + 2 * n ].reshape( - 1, 2 ) * U
	return [ ( ( x + OX + 542000 - E0 ) / S, ( 6589000 - ( z + OZ ) - N0 ) / S ) for x, z in p ]
i = 2
while i < len( m ):
	t = m[ i ]; i += 1
	if t == 9: i += 2
	elif t == 1: i += 3 + 2 * int( m[ i + 2 ] )
	elif t == 2: i += 2 + 2 * int( m[ i + 1 ] )
	elif t == 5: i += 1 + 2 * int( m[ i ] )
	elif t in ( 3, 6, 8 ):
		if t == 3: i += 1
		nr = int( m[ i ] ); i += 1
		for r in range( nr ):
			n = int( m[ i ] ); i += 1
			if t == 6 and n > 2: d.polygon( ringat( i, n ), fill = 0 if r else 1 )
			i += 2 * n
	else: raise SystemExit( f'o.bin record {t}' )
lake = np.array( lake ) > 0
G = np.full( ( NY, NX ), 9.0, np.float32 ); G[ :FH, W_PAD: ] = g; land &= ~( lake & ( G < 0.8 ) ) # harbours and river mouths are the sea
# bare specks in the sea (shoals, noise lines of the terrain model): not land unless something stands on them
lab, n = ndimage.label( land ); size = ndimage.sum( land, lab, range( n + 1 ) ); some = ndimage.maximum( np.maximum( tree, house ), lab, range( n + 1 ) )
land &= ~( ( size[ lab ] < 24 ) & ( some[ lab ] < 4 ) )
out = np.minimum( 62, np.round( np.maximum( tree, house ) / 2 ) ).astype( np.uint8 )
out[ house > np.maximum( 3, tree * 0.7 ) ] |= 64
out[ lake & land ] = 254; out[ ~land ] = 255
raw = b'HRZ1' + struct.pack( '<5i', NX, NY, S, E0, N0 ) + out.tobytes()
z = zlib.compress( raw, 9 ); open( f'{ROOT}/public/far/horizon.bin', 'wb' ).write( z )
print( NX, NY, 'cells', len( z ) // 1024, 'KB; forest %.2f houses %.3f lake %.3f sea %.2f' % ( ( ( out < 64 ) & ( out > 2 ) ).mean(), ( ( out >= 64 ) & ( out < 128 ) ).mean(), ( out == 254 ).mean(), ( out == 255 ).mean() ) )
if os.environ.get( 'QA' ):
	c = np.zeros( ( NY, NX, 3 ), np.uint8 ); c[ : ] = ( 150, 165, 100 ); c[ ( out > 2 ) & ( out < 64 ) ] = ( 50, 90, 50 ); c[ ( out >= 64 ) & ( out < 128 ) ] = ( 200, 190, 180 ); c[ out == 254 ] = ( 40, 90, 200 ); c[ out == 255 ] = ( 20, 45, 70 )
	Image.fromarray( c[ ::-1 ] ).save( os.environ[ 'QA' ] )
