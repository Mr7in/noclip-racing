# Harjumägi (the Ingeri bastion, 1690s): the hill's own ground and the bastion's limestone faces from the 1 m lidar terrain model
# (Martin, 23 Dec 2026: "Harjumägi"). The game's 5 m terrain, smoothed, had the bastion as a round grass hill: its 8..10 m faces along
# the car park at its foot (north-east face) were a bank, the top a dome.
#   python3 scripts/harjumagi/build.py <dtm sheet 63843, dem_1m_geotiff (scripts/walls/fetch-dtm.py)> [debug.png]
# -> src/harjumagi-data.json: a 1 m grid over the box; per cell the bare ground's height (dm, 0 = not ours), its class (1 grass, 2 a path
#    of OSM: scripts/harjumagi/ways.json) and `k` = 1 where the ground is 1.5 m+ off the game's terrain (no tree or prop of the map there).
# A cell is ours inside the hill's outline (HULL, by hand: south of Komandandi tee, west of the Victory Column's terrace, the car park
# and the tennis courts left out) where the lidar is 0.6 m+ off the game's raw terrain, grown by 3 m, holes filled.
import sys, json, os
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_fill_holes, label, median_filter
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
X0, Z0, X1, Z1 = - 14, 224, 170, 400
NX, NZ = X1 - X0, Z1 - Z0
T = np.array( Image.open( sys.argv[ 1 ] ), dtype = np.float32 )   # 5 x 5 km, row 0 = N 6590000, col 0 = E 540000
H = T[ 1000 + Z0:1000 + Z1, 2000 + X0:2000 + X1 ].copy()            # H[ j, i ]: the cell x0 + i .. + 1, z0 + j .. + 1
HULL = [ ( 6, 236 ), ( 46, 247 ), ( 124, 282 ), ( 147, 293.5 ), ( 160, 297.5 ), ( 147, 341 ), ( 143.5, 349.5 ), ( 150, 353 ), ( 81, 398 ), ( 14, 338 ), ( 4, 250 ) ]
def inHull( x, z ):
	c = False
	for k in range( len( HULL ) ):
		( ax, az ), ( bx, bz ) = HULL[ k ], HULL[ k - 1 ]
		if ( az > z ) != ( bz > z ) and x < ax + ( z - az ) * ( bx - ax ) / ( bz - az ): c = not c
	return c
HM = np.array( [ [ inHull( X0 + i + 0.5, Z0 + j + 0.5 ) for i in range( NX ) ] for j in range( NZ ) ] )
def terrain( x, z ):
	E, N = x + 542000, 6589000 - z
	px, py = int( ( E - 526000 ) // 2000 ), int( ( N - 6570000 ) // 2000 )
	G = terrain.c.get( ( px, py ) )
	if G is None: G = terrain.c[ ( px, py ) ] = np.fromfile( f'{ROOT}/public/city/h_{px}_{py}.bin', np.int16 ).reshape( 401, 401 ) / 10
	fx, fy = ( E - 526000 - px * 2000 ) / 5, ( N - 6570000 - py * 2000 ) / 5
	i, k = int( fx ), int( fy ); a, c = fx - i, fy - k
	return ( G[ k, i ] * ( 1 - a ) + G[ k, i + 1 ] * a ) * ( 1 - c ) + ( G[ k + 1, i ] * ( 1 - a ) + G[ k + 1, i + 1 ] * a ) * c
terrain.c = {}
G = np.array( [ [ terrain( X0 + i + 0.5, Z0 + j + 0.5 ) for i in range( NX ) ] for j in range( NZ ) ] )
# The bastion's three faces (the lines of the steepest drop on the lidar: west, south-west, north-east; the north-east one is OSM's city_wall
# 48719924). The lidar has a face as a 2..3 m wide bank; on a 1 m grid a slanting bank is a staircase. So within 3.2 m of a face the cells take
# the level 4 m inside it (the rampart's top) or 4 m outside it (the foot): one clean step on the line, which src/harjumagi.js covers with a wall.
FACES = [ ( 11.4, 252.0 ), ( 21.2, 331.5 ), ( 77.5, 393.2 ), ( 144.7, 350.8 ) ]
CENTRE = ( 80, 320 )
H0 = H.copy(); near = np.zeros( ( NZ, NX ), bool ); foot = np.zeros( ( NZ, NX ), bool )   # foot: within 12 m outside a face, where the game's terrain is still the old bank
def dtm( x, z ): return float( T[ 1000 + int( np.floor( z ) ), 2000 + int( np.floor( x ) ) ] )
for ( ax, az ), ( bx, bz ) in zip( FACES, FACES[ 1: ] ):
	dx, dz = bx - ax, bz - az; L = np.hypot( dx, dz ); ux, uz = dx / L, dz / L; nx, nz = - uz, ux
	if ( CENTRE[ 0 ] - ax ) * nx + ( CENTRE[ 1 ] - az ) * nz < 0: nx, nz = - nx, - nz   # the normal points into the hill
	for j in range( NZ ):
		for i in range( NX ):
			x, z = X0 + i + 0.5, Z0 + j + 0.5; t = ( x - ax ) * ux + ( z - az ) * uz; d = ( x - ax ) * nx + ( z - az ) * nz
			if - 0.5 <= t <= L + 0.5 and - 12 < d < 0: foot[ j, i ] = True
			if t < - 0.5 or t > L + 0.5 or abs( d ) > 3.2: continue
			tt = min( max( t, 1.0 ), L - 1.0 ); s = 4.0 if d >= 0.7 else - 4.0   # (the step lies 0.7 m inside the line, under the wall: the car park's own paving, whose outline runs on the line, stays at the foot)
			v = [ dtm( ax + ux * ( tt + o ) + nx * s, az + uz * ( tt + o ) + nz * s ) for o in ( - 1.5, 0, 1.5 ) if 0 <= tt + o <= L ]
			H[ j, i ] = float( np.median( v ) ); near[ j, i ] = True
off = ( np.abs( H - G ) > 0.6 ) | near
own = binary_fill_holes( binary_dilation( off & ( HM | near | foot ), iterations = 3 ) ) & ( HM | binary_dilation( near | foot, iterations = 3 ) )
lab, n = label( own ); sizes = np.bincount( lab.ravel() ); keep = sizes >= 60; keep[ 0 ] = False; own = keep[ lab ]
# paths: OSM's lines, 1.3 m either side
W = json.load( open( os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), 'ways.json' ) ) )[ 'ways' ]
path = np.zeros( ( NZ, NX ), bool ); yy, xx = np.mgrid[ 0:NZ, 0:NX ]; cx = X0 + xx + 0.5; cz = Z0 + yy + 0.5
for kind, wid, P in W:
	for ( ax, az ), ( bx, bz ) in zip( P, P[ 1: ] ):
		dx, dz = bx - ax, bz - az; L = dx * dx + dz * dz or 1
		t = np.clip( ( ( cx - ax ) * dx + ( cz - az ) * dz ) / L, 0, 1 )
		path |= np.hypot( cx - ax - dx * t, cz - az - dz * t ) < 1.3
cls = np.where( own, 1, 0 )   # (the paths are ribbons along OSM's lines, `paths`: cells of them were a 1 m zigzag)
far = own & ( ( np.abs( H - G ) > 1.5 ) | near )
out = { 'why': 'Harjumägi from the 1 m lidar terrain model (sheet 63843), scripts/harjumagi/build.py', 'x0': X0, 'z0': Z0, 'r': 1, 'nx': NX, 'nz': NZ,
	'h': np.where( own, np.round( H * 10 ), 0 ).astype( int ).ravel().tolist(), 'c': ''.join( str( v ) for v in cls.ravel() ), 'faces': [ list( p ) for p in FACES ], 'centre': list( CENTRE ), 'paths': [ [ v for q in P for v in q ] for kind, wid, P in W if any( HM[ int( q[ 1 ] ) - Z0, int( q[ 0 ] ) - X0 ] for q in P if X0 <= q[ 0 ] < X1 and Z0 <= q[ 1 ] < Z1 ) ],
	'k': ''.join( '1' if v else '0' for v in binary_dilation( far, iterations = 2 ).ravel() ) }
json.dump( out, open( f'{ROOT}/src/harjumagi-data.json', 'w' ), separators = ( ',', ':' ) )
print( 'cells', int( own.sum() ), 'of hull', int( HM.sum() ), 'paths', int( ( cls == 2 ).sum() ), 'far', int( far.sum() ) )
if len( sys.argv ) > 2:
	im = np.zeros( ( NZ, NX, 3 ), np.uint8 ); v = np.clip( ( H - 17 ) / 21 * 255, 0, 255 )
	im[ ... ] = np.stack( [ v * 0.3, v * 0.3, v * 0.3 ], - 1 ); im[ cls == 1 ] = np.stack( [ v * 0.4, v, v * 0.4 ], - 1 )[ cls == 1 ]; im[ cls == 2 ] = np.stack( [ v, v, v * 0.6 ], - 1 )[ cls == 2 ]
	Image.fromarray( im ).resize( ( NX * 4, NZ * 4 ), Image.NEAREST ).save( sys.argv[ 2 ] )
