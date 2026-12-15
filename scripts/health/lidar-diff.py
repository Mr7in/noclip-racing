# Map health, check 1: the game's drawn surface against the 1 m lidar surface model (Maa- ja Ruumiamet DSM).
#   python3 scripts/health/lidar-diff.py "x,z" [half=250]      (vite on :5173, as scripts/walls/probe.py)
# Prints and writes .cache/health/<x>_<z>.json: places where a paved surface of the game (asphalt, parking, paving, footway,
# kerb) floats over everything the lidar saw there ("above": slopes and wedges over a street, a yard laid on a bank where a
# wall stands) or lies well under a smooth lidar surface ("below": a missing deck, a sunk street, a hollow).
# One sided on purpose: trees, cars and roofs make the lidar higher than the street, so "below" counts only where the
# lidar is smooth (3 x 3 m within 0.25 m). share03 / share05 = paved cells within 0.3 / 0.5 m of the lidar.
import json, os, subprocess, sys, urllib.request
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.join( HERE, '..', '..' )
x, z = map( float, sys.argv[ 1 ].split( ',' ) ); HALF = int( sys.argv[ 2 ] ) if len( sys.argv ) > 2 else 250
CACHE = os.path.join( ROOT, '.cache', 'dsm' ); OUT = os.path.join( ROOT, '.cache', 'health' ); os.makedirs( CACHE, exist_ok = True ); os.makedirs( OUT, exist_ok = True )
def sheet( nk, ek ): # 1 km sheet whose south west corner is E = ek km, N = nk km; row 0 is the north edge
	s = '%d%d' % ( nk - 6000, ek ); p = os.path.join( CACHE, s + '.tif' )
	if not os.path.exists( p ):
		u = f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={s}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={s}_dsm_1m.tif&page_id=614'
		b = urllib.request.urlopen( urllib.request.Request( u, headers = { 'User-Agent': 'tallinna-soit-build/1.0' } ), timeout = 300 ).read()
		if b[ :2 ] not in ( b'II', b'MM' ): return None
		open( p, 'wb' ).write( b )
	return np.array( Image.open( p ), np.float32 )
body = 'const HALF=%d; ' % HALF + open( os.path.join( HERE, 'topo.js' ) ).read()
r = subprocess.run( [ sys.executable, os.path.join( ROOT, 'scripts', 'walls', 'probe.py' ), '%g,%g' % ( x, z ), body ], capture_output = True, text = True, env = dict( os.environ, WAIT = os.environ.get( 'WAIT', '15000' ) ) )
d = json.loads( [ l for l in r.stdout.splitlines() if l.startswith( '{' ) ][ - 1 ] )
N, X0, Z0, names = d[ 'N' ], d[ 'X0' ], d[ 'Z0' ], d[ 'names' ]
top = np.array( d[ 'top' ], np.float32 ).reshape( N, N ); cls = np.array( d[ 'cls' ] ).reshape( N, N )
# lidar on the same grid: game point (x, z) = E x + 542000, N 6589000 - z
L = np.full( ( N, N ), np.nan, np.float32 ); E0 = X0 + 542000; Nn = 6589000 - Z0 # north edge of grid row 0
for ek in range( int( E0 // 1000 ), int( ( E0 + N - 1 ) // 1000 ) + 1 ):
	for nk in range( int( ( Nn - N ) // 1000 ), int( ( Nn - 1 ) // 1000 ) + 1 ):
		S = sheet( nk, ek )
		if S is None: continue
		for zi in range( N ):
			row = int( ( nk + 1 ) * 1000 - ( Nn - zi ) )
			if row < 0 or row > 999: continue
			c0 = max( 0, int( ek * 1000 - E0 ) ); c1 = min( N, int( ( ek + 1 ) * 1000 - E0 ) )
			L[ zi, c0 : c1 ] = S[ row, int( E0 + c0 - ek * 1000 ) : int( E0 + c1 - ek * 1000 ) ]
paved = np.isin( cls, [ names.index( k ) for k in ( 'asphalt', 'parking', 'paving', 'cobble', 'walk', 'kerb', 'wear', 'mark' ) ] ) & np.isfinite( L )
Lf = np.where( np.isfinite( L ), L, 0 ); mn = nd.minimum_filter( Lf, 3 ); mx = nd.maximum_filter( Lf, 3 )
above = paved & ( top - mx > 0.7 ); below = paved & ( mx - mn < 0.25 ) & ( mn - top > 1.0 )
dd = np.abs( top - L )[ paved ]
res = { 'x': x, 'z': z, 'half': HALF, 'paved': int( paved.sum() ), 'share03': round( float( ( dd < 0.3 ).mean() ), 4 ), 'share05': round( float( ( dd < 0.5 ).mean() ), 4 ), 'finds': [] }
for kind, m in ( ( 'above', above ), ( 'below', below ) ):
	lab, n = nd.label( nd.binary_opening( m, np.ones( ( 2, 2 ) ) ), np.ones( ( 3, 3 ) ) )
	for i in range( 1, n + 1 ):
		zz, xx = np.where( lab == i )
		if len( zz ) < 12: continue
		res[ 'finds' ].append( { 'kind': kind, 'm2': int( len( zz ) ), 'x': round( float( X0 + xx.mean() ), 1 ), 'z': round( float( Z0 + zz.mean() ), 1 ), 'diff': round( float( np.median( ( top - L )[ zz, xx ] ) ), 2 ), 'mat': names[ int( np.bincount( cls[ zz, xx ] ).argmax() ) ] } )
res[ 'finds' ].sort( key = lambda f: - f[ 'm2' ] * abs( f[ 'diff' ] ) )
res[ 'bad_m2' ] = sum( f[ 'm2' ] for f in res[ 'finds' ] )
json.dump( res, open( os.path.join( OUT, '%d_%d.json' % ( x, z ) ), 'w' ), indent = 1 )
print( 'paved %d m2, within 0.3 m of the lidar %.1f %%, within 0.5 m %.1f %%, finds %d (%d m2)' % ( res[ 'paved' ], 100 * res[ 'share03' ], 100 * res[ 'share05' ], len( res[ 'finds' ] ), res[ 'bad_m2' ] ) )
for f in res[ 'finds' ][ :25 ]: print( '  %-5s %4d m2  %8.1f, %8.1f  %+5.1f m  %s' % ( f[ 'kind' ], f[ 'm2' ], f[ 'x' ], f[ 'z' ], f[ 'diff' ], f[ 'mat' ] ) )
