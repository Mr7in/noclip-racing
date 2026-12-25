# Photos towards a junction, sorted by where they stand and look: a sheet of the newest ones per heading sector.
#   python3 scripts/signals/look.py kristiine [near far] [year0]     -> .cache/sig/<name>-look.jpg + the list
import json, sys, math, os, time, collections, cv2, numpy as np
from pyproj import Transformer
sys.path.insert( 0, 'scripts/signals' ); import fetch as F
T = Transformer.from_crs( 4326, 3301, always_xy = True )
def game( lon, lat ): e, n = T.transform( lon, lat ); return e - 542000, 6589000 - n
def images( n ):
	o = []
	for f in json.load( open( '.cache/sig/%s-images.json' % n ) ):
		g = f.get( 'computed_geometry' )
		if not g or f.get( 'computed_compass_angle' ) is None: continue
		x, z = game( *g[ 'coordinates' ] ); o.append( dict( id = f[ 'id' ], x = x, z = z, h = f[ 'computed_compass_angle' ], t = f[ 'captured_at' ] / 1000, pano = f.get( 'is_pano' ), cam = f.get( 'camera_parameters' ), type = f.get( 'camera_type' ), rot = f.get( 'computed_rotation' ), w = f.get( 'width' ), hgt = f.get( 'height' ), seq = f.get( 'sequence' ) ) )
	return o
def photo( j, i ):
	p = '.cache/sig/pic/%s.jpg' % i
	if not os.path.exists( p ): os.makedirs( '.cache/sig/pic', exist_ok = True ); b = F.get( j, raw = True, k = 'pic', img = i ); open( p, 'wb' ).write( b )
	return cv2.imread( p )
if __name__ == '__main__':
	n = sys.argv[ 1 ]; J = json.load( open( '.cache/sig/jobs.json' ) )[ n ]
	near, far = ( float( v ) for v in sys.argv[ 2:4 ] ) if len( sys.argv ) > 3 else ( 30, 70 ); y0 = int( sys.argv[ 4 ] ) if len( sys.argv ) > 4 else 2024
	S = collections.defaultdict( list )
	for f in images( n ):
		dx = J[ 'x' ] - f[ 'x' ]; dz = J[ 'z' ] - f[ 'z' ]; d = math.hypot( dx, dz )
		if not near <= d <= far or f[ 'pano' ] or time.gmtime( f[ 't' ] ).tm_year < y0: continue
		b = math.degrees( math.atan2( dx, - dz ) ) % 360
		if abs( ( b - f[ 'h' ] + 180 ) % 360 - 180 ) > 45: continue
		S[ round( f[ 'h' ] / 30 ) % 12 ].append( f )
	tiles = []
	for s in sorted( S ):
		L = sorted( S[ s ], key = lambda f: - f[ 't' ] ); pick = []
		for f in L:
			if all( f[ 'seq' ] != g[ 'seq' ] for g in pick ): pick.append( f )
			if len( pick ) == 2: break
		for f in pick:
			im = photo( J, f[ 'id' ] ); im = cv2.resize( im, ( 960, int( im.shape[ 0 ] * 960 / im.shape[ 1 ] ) ) )[ :640 ]; im = cv2.copyMakeBorder( im, 0, 640 - im.shape[ 0 ], 0, 0, cv2.BORDER_CONSTANT )
			t = '%s h%d  %d,%d  %s' % ( f[ 'id' ], f[ 'h' ], f[ 'x' ], f[ 'z' ], time.strftime( '%Y-%m', time.gmtime( f[ 't' ] ) ) )
			cv2.rectangle( im, ( 0, 0 ), ( 620, 28 ), ( 0, 0, 0 ), -1 ); cv2.putText( im, t, ( 6, 20 ), 0, .6, ( 255, 255, 255 ), 1, cv2.LINE_AA ); tiles.append( im ); print( s * 30, len( S[ s ] ), t )
	while len( tiles ) % 2: tiles.append( np.zeros( ( 640, 960, 3 ), np.uint8 ) )
	R = [ np.hstack( tiles[ k:k + 2 ] ) for k in range( 0, len( tiles ), 2 ) ]
	for k in range( 0, len( R ), 3 ): cv2.imwrite( '.cache/sig/%s-look%d.jpg' % ( n, k // 3 ), np.vstack( R[ k:k + 3 ] ), [ 1, 85 ] )
