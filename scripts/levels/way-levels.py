# Ground street heights re-read off the 1 m lidar where the map's are wrong (Kaardipatrull mxnlg9fx, 16 Dec 2026).
# The map build gave Laagna tee's south carriageway (way 3972) heights up to 1.4 m over the road for 150 m (x 2810..2950);
# the north one beside it is right. src/roads.js `wayLevels` puts these heights on every piece of the way, in every chunk
# (so no seams), and moves the junction discs, caps and rock cutting floors beside them by the same amount.
# Usage: python3 scripts/levels/way-levels.py DSM_DIR      (DSM_DIR: <sheet>_dsm_1m.tif, sheet as fetch-ortho.sh; fetched if missing)
# Add a way to FIX as [id, x0, x1] (game x range), run, check the printed table against the photo / lidar.
import json, glob, os, sys, subprocess, numpy as np
from PIL import Image
FIX = [ [ 3972, 2780, 2970 ] ]
DSM = sys.argv[ 1 ]; os.makedirs( DSM, exist_ok = True )
C = 'public/city/'
def sheet( x, z ):
	E, N = x + 542000, 6589000 - z
	return int( N // 1000 ) - 6000, int( E // 1000 )
cache = {}
def dsm( n, e ):
	s = f'{n}{e}'
	if s not in cache:
		p = f'{DSM}/{s}_dsm_1m.tif'
		if not os.path.exists( p ):
			subprocess.run( [ 'curl', '-s', '-m', '120', '-A', 'Mozilla/5.0', '-o', p, f'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={s}&andmetyyp=ndsm_abs_1m_geotiff&dl=1&f={s}_dsm_1m.tif&page_id=614' ], check = True )
		cache[ s ] = np.array( Image.open( p ) ).astype( float )
	return cache[ s ]
def road( x, z ):
	# the road surface: 20th percentile of the 1 m lidar 7 x 7 m round the point (cars and kerbs above it)
	n, e = sheet( x, z ); a = dsm( n, e )
	E, N = x + 542000, 6589000 - z
	i, j = int( E - e * 1000 ), int( ( n + 6000 ) * 1000 + 1000 - N )
	w = a[ max( 0, j - 3 ): j + 4, max( 0, i - 3 ): i + 4 ]
	return float( np.percentile( w, 20 ) )
pts = {}
for f in glob.glob( C + 'pk_o_*.txt' ):
	for line in open( f ):
		d = json.loads( line.split( '\t', 1 )[ 1 ] )
		for w in d.get( 'w', [] ):
			for wid, x0, x1 in FIX:
				if len( w ) < 13 or w[ 12 ] != wid or not isinstance( w[ 9 ], list ): continue
				F = w[ 7 ]
				for k in range( len( w[ 9 ] ) ):
					if x0 <= F[ 2 * k ] <= x1: pts[ ( wid, round( F[ 2 * k ], 2 ), round( F[ 2 * k + 1 ], 2 ) ) ] = w[ 9 ][ k ]
out = {}
for wid, x0, x1 in FIX:
	P = sorted( [ ( x, z, y ) for ( i, x, z ), y in pts.items() if i == wid ] )
	# chain along the way from its westmost point
	ch = [ P.pop( 0 ) ]
	while P:
		q = min( P, key = lambda p: ( p[ 0 ] - ch[ -1 ][ 0 ] ) ** 2 + ( p[ 1 ] - ch[ -1 ][ 1 ] ) ** 2 ); P.remove( q ); ch.append( q )
	L = [ road( x, z ) for x, z, y in ch ]
	S = [ ( L[ max( 0, k - 1 ) ] + 2 * L[ k ] + L[ min( len( L ) - 1, k + 1 ) ] ) / 4 for k in range( len( L ) ) ]
	# the ends keep the map's height (they agree there), eased in over the first and last points
	S[ 0 ], S[ -1 ] = ch[ 0 ][ 2 ], ch[ -1 ][ 2 ]
	rows = []
	for ( x, z, y ), s in zip( ch, S ):
		print( f'{wid} {x:8.1f} {z:7.1f}  map {y:6.2f}  lidar {s:6.2f}  {y - s:+.2f}' )
		rows.append( [ round( x, 2 ), round( z, 2 ), round( s, 2 ), round( y - s, 2 ) ] )
	out[ str( wid ) ] = rows
json.dump( { 'ways': out }, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
