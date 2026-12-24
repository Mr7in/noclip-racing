# dsm-section.py DIR "x,z,dx,dz" ... : the lidar surface (DSM, 1 m, Maa- ja Ruumiamet) cut across a way at game x,z, at right angles to its
# heading dx,dz, one cell a metre from 10 m right of it to 10 m left. A ramp or a deck stands in the row as a run of cells metres over the
# ground beside it: its width and where its middle lies against the map's line (.claude/rules/viaducts.md, rule 1 and 2).
# The 1 m bare ground (the game's own heights) does not have a ramp that stands on a structure: there it is flat.
# DIR holds the sheets <NNN><EEE>.tif (N km - 6000, E km); a missing one is fetched (4 MB each).
#   python3 scripts/bridges/dsm-section.py ~/citycache/dsm "-5085.6,1422.5,-6.9,3.4"
import os, sys, urllib.request
import numpy as np
from PIL import Image
DIR = sys.argv[ 1 ]; os.makedirs( DIR, exist_ok = True )
T = {}
def sheet( E, N ):
	s = f'{int( N // 1000 ) - 6000}{int( E // 1000 )}'
	if s not in T:
		f = f'{DIR}/{s}.tif'
		if not os.path.exists( f ):
			u = f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={s}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={s}_dsm_1m.tif&page_id=614'
			b = urllib.request.urlopen( urllib.request.Request( u, headers = { 'User-Agent': 'tallinna-soit-build/1.0' } ), timeout = 300 ).read()
			if b[ : 2 ] not in ( b'II', b'MM' ): sys.exit( 'no sheet ' + s )
			open( f, 'wb' ).write( b )
		T[ s ] = np.array( Image.open( f ), dtype = np.float32 )
	return T[ s ]
def h( x, z ):
	E = x + 542000; N = 6589000 - z; a = sheet( E, N )
	return float( a[ min( 999, int( int( N // 1000 ) * 1000 + 1000 - N ) ), min( 999, int( E - int( E // 1000 ) * 1000 ) ) ] )
print( 'off  ' + ' '.join( '%5d' % o for o in range( - 10, 11 ) ) + '   (+ = left of the heading)' )
for spec in sys.argv[ 2 : ]:
	x, z, dx, dz = map( float, spec.split( ',' ) ); l = ( dx * dx + dz * dz ) ** 0.5
	nx, nz = dz / l, - dx / l # left of the heading (x east, z south)
	print( '     ' + ' '.join( '%5.1f' % h( x + nx * o, z + nz * o ) for o in range( - 10, 11 ) ) + '   ' + spec )
