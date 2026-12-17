# Maarjamäe memorial (Pirita tee): the two stepped concrete stands, the wedge and the retaining walls round the sunken plaza,
# laid from the 1 m lidar surface model (Kaardipatrull mxn9ttet, 17 Dec 2026). The game's 5 m terrain, smoothed over ~15 m,
# had them as low round hills; the plaza (11.2 m) itself was right.
#
# python3 scripts/maarjamae/build.py <folder with 591545_dsm.tif, 591546_dsm.tif and the 10 cm orthophotos 591545.tif, 591546.tif>
#   DSM: geoportal `ndsm_abs_1m_geotiff` (see claude/kaardivead-dev.md), ortho: scripts/paint/fetch-ortho.sh OUT 545 6591 547 6592
# -> src/maarjamae-data.json: a 1 m grid over the box, per cell the lidar height (dm, 0 = not ours) and the class
#    (1 = ground: drawn with the world's ground material, 2 = concrete: the stands' steps and the walls' tops).
# A cell is ours where the lidar is 0.6 m+ off the game's raw terrain (public/city/h_*.bin) or the photo shows concrete,
# grown by 3 cells; the plaza (flood from its middle within 0.35 m of 11.2) and trees (isolated spikes) are not.
import sys, json, os
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
D = sys.argv[ 1 ]
ROOT = os.path.join( os.path.dirname( __file__ ), '..', '..' )
X0, Z0, X1, Z1 = 3974, - 2204, 4082, - 2108     # game box (x = E - 542000, z = 6589000 - N)
NX, NZ = X1 - X0, Z1 - Z0

def sheets( name ):
	A = np.array( Image.open( f'{D}/591545{name}' ), dtype = np.float32 ); B = np.array( Image.open( f'{D}/591546{name}' ), dtype = np.float32 )
	return np.concatenate( [ A, B ], axis = 1 )   # E 545000..547000, rows from N 6592000 down
dsm = sheets( '_dsm.tif' )
# cell ( i, j ): x = X0 + i + 0.5, z = Z0 + j + 0.5 -> E = x + 542000, N = 6589000 - z; row = 6592000 - N
H = np.zeros( ( NZ, NX ), np.float32 )
for j in range( NZ ):
	for i in range( NX ):
		E = X0 + i + 542000; N = 6589000 - ( Z0 + j ) - 1   # the cell's SW corner in E, N
		H[ j, i ] = dsm[ 6592000 - N - 1, E - 545000 ]

# the photo per cell: mean colour of the 10 x 10 pixels
o = [ Image.open( f'{D}/591545.tif' ), Image.open( f'{D}/591546.tif' ) ]
RGB = np.zeros( ( NZ, NX, 3 ), np.float32 )
for j in range( NZ ):
	for i in range( NX ):
		E = X0 + i + 542000; N = 6589000 - ( Z0 + j )
		img = o[ 0 ] if E < 546000 else o[ 1 ]; base = 545000 if E < 546000 else 546000
		c = img.crop( ( ( E - base ) * 10, ( 6592000 - N ) * 10, ( E - base ) * 10 + 10, ( 6592000 - N ) * 10 + 10 ) ).convert( 'RGB' )
		RGB[ j, i ] = np.array( c, np.float32 ).reshape( - 1, 3 ).mean( 0 )
r, g, b = RGB[ ..., 0 ], RGB[ ..., 1 ], RGB[ ..., 2 ]
sat = RGB.max( - 1 ) - RGB.min( - 1 )
concrete = ( sat < 16 ) & ( g - b < 12 )         # grey: concrete (light) and the stand's dark rows; grass is green / straw

# isolated spikes (trees, the obelisk, lamp posts): over the 5 x 5 median by 2.5 m -> the median
from scipy.ndimage import median_filter, binary_dilation, label, binary_fill_holes
med = median_filter( H, 5 )
spike = H - med > 2.5
H[ spike ] = med[ spike ]
# the obelisk at the plaza's south-west end stays as the game has it (a map block): the ground under it from the ring round it
yy, xx = np.mgrid[ 0:NZ, 0:NX ] + 0.5
ob = np.hypot( X0 + xx - 3994, Z0 + yy + 2123 ) < 3.5; ring = ( np.hypot( X0 + xx - 3994, Z0 + yy + 2123 ) < 6 ) & ~ ob
H[ ob ] = np.median( H[ ring ] )
# trees north and north-east of the stands: not ours (hand line from the photo)
HULL = [ ( 3974, - 2196 ), ( 4010, - 2196 ), ( 4040, - 2182 ), ( 4066, - 2170 ), ( 4082, - 2163 ), ( 4082, - 2108 ), ( 3974, - 2108 ) ]
def inHull( x, z ):
	c = False
	for k in range( len( HULL ) ):
		( ax, az ), ( bx, bz ) = HULL[ k ], HULL[ k - 1 ]
		if ( az > z ) != ( bz > z ) and x < ax + ( z - az ) * ( bx - ax ) / ( bz - az ): c = not c
	return c
HM = np.array( [ [ inHull( X0 + i + 0.5, Z0 + j + 0.5 ) for i in range( NX ) ] for j in range( NZ ) ] )

# the game's raw terrain (5 m, dm, row 0 = south), bilinear
def terrain( x, z ):
	E, N = x + 542000, 6589000 - z
	px, py = int( ( E - 526000 ) // 2000 ), int( ( N - 6570000 ) // 2000 )
	T = np.fromfile( f'{ROOT}/public/city/h_{px}_{py}.bin', np.int16 ).reshape( 401, 401 ) / 10
	fx, fy = ( E - 526000 - px * 2000 ) / 5, ( N - 6570000 - py * 2000 ) / 5
	i, k = int( fx ), int( fy ); a, c = fx - i, fy - k
	return ( T[ k, i ] * ( 1 - a ) + T[ k, i + 1 ] * a ) * ( 1 - c ) + ( T[ k + 1, i ] * ( 1 - a ) + T[ k + 1, i + 1 ] * a ) * c
G = np.array( [ [ terrain( X0 + i + 0.5, Z0 + j + 0.5 ) for i in range( NX ) ] for j in range( NZ ) ] )

# the plaza: flood from its middle over cells within 0.35 m of its level
pl = np.abs( H - 11.2 ) < 0.35
lab, _ = label( pl )
plaza = lab == lab[ - 2160 - Z0, 4012 - X0 ]
off = ( np.abs( H - G ) > 0.6 ) | ( concrete & ~ plaza & ( H > 11.6 ) )
own = binary_dilation( off, iterations = 3 ) & ~ plaza
own = binary_fill_holes( own ) & ~ plaza
own &= HM & ( H > 6.5 )                                      # not down on Pirita tee's verge west of the walls
lab, n = label( own ); sizes = np.bincount( lab.ravel() ); keep = sizes >= 40; keep[ 0 ] = False; own = keep[ lab ]
cls = np.where( own, np.where( concrete & ( H > 11.6 ) & ~ ob, 2, 1 ), 0 )
# out on a 0.5 m grid: heights bilinear between the 1 m cells' centres (a wall's face, one cell in the lidar, becomes a steep
# 1 m bank instead of a 1 m saw tooth), the class of the 1 m cell
from scipy.ndimage import map_coordinates
R = 0.5; NXR, NZR = int( NX / R ), int( NZ / R )
jj, ii = np.mgrid[ 0:NZR, 0:NXR ]
HU = map_coordinates( H, [ ( jj + 0.5 ) * R - 0.5, ( ii + 0.5 ) * R - 0.5 ], order = 1, mode = 'nearest' )
CU = cls[ ( jj * R ).astype( int ), ( ii * R ).astype( int ) ]
h = np.where( CU > 0, np.round( HU * 10 ), 0 ).astype( int )
out = { 'why': 'Maarjamäe memorial from the 1 m lidar (591545/591546), scripts/maarjamae/build.py', 'x0': X0, 'z0': Z0, 'r': R, 'nx': NXR, 'nz': NZR,
	'h': h.ravel().tolist(), 'c': ''.join( str( v ) for v in CU.ravel() ) }
json.dump( out, open( f'{ROOT}/src/maarjamae-data.json', 'w' ), separators = ( ',', ':' ) )
print( 'cells', int( own.sum() ), 'concrete', int( ( cls == 2 ).sum() ), 'spikes', int( spike.sum() ) )
if len( sys.argv ) > 2:   # a debug picture: ground green, concrete grey, height as brightness
	im = np.zeros( ( NZ, NX, 3 ), np.uint8 ); v = np.clip( ( H - 8 ) / 14 * 255, 0, 255 )
	im[ cls == 1 ] = np.stack( [ v * 0.4, v, v * 0.4 ], - 1 )[ cls == 1 ]; im[ cls == 2 ] = np.stack( [ v, v, v ], - 1 )[ cls == 2 ]
	im[ plaza ] = [ 90, 60, 160 ]
	Image.fromarray( im ).resize( ( NX * 5, NZ * 5 ), Image.NEAREST ).save( sys.argv[ 2 ] )
