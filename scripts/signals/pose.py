# Mapillary's detections as places in the picture, and pictures as rays in the world.
import base64, math, json, os, sys, urllib.request, numpy as np
from pyproj import Transformer
sys.path.insert( 0, 'scripts/signals' ); import fetch as F
T = Transformer.from_crs( 4326, 3301, always_xy = True ); KEY = open( '.cache/sig/city.key' ).read().strip(); os.makedirs( '.cache/sig/det', exist_ok = True ); os.makedirs( '.cache/sig/pic', exist_ok = True )
def game( lon, lat ): e, n = T.transform( lon, lat ); return e - 542000, 6589000 - n
def raw( q, tries = 3 ):
	for n in range( tries ):
		try: return urllib.request.urlopen( urllib.request.Request( F.B + 'id=%s&%s' % ( KEY, q ), headers = { 'User-Agent': 'tallinn-racing-signals' } ), timeout = 90 ).read()
		except Exception:
			if n == tries - 1: return None
			import time; time.sleep( 1 + 2 * n )
def det( i ):
	p = '.cache/sig/det/%s.json' % i
	if not os.path.exists( p ):
		b = raw( 'k=det&img=%s' % i )
		if b is None: return None
		d = json.loads( b ); d[ 'data' ] = [ { 'v': x[ 'value' ], 'b': bbox( x[ 'geometry' ] ), 'id': x[ 'id' ] } for x in d[ 'data' ] if keep( x[ 'value' ] ) ]; json.dump( d, open( p, 'w' ) )
	return json.load( open( p ) )
def pic( i ):
	import cv2; p = '.cache/sig/pic/%s.jpg' % i
	if not os.path.exists( p ):
		b = raw( 'k=pic&img=%s' % i )
		if b is None: return None
		open( p, 'wb' ).write( b )
	return cv2.imread( p )
KEEP = ( 'object--traffic-light', 'object--traffic-sign', 'regulatory--', 'information--', 'complementary--', 'warning--', 'object--support--traffic-sign-frame', 'marking--discrete--stop-line', 'marking--discrete--arrow', 'object--support--pole', 'object--sign' )
def keep( v ): return v.startswith( KEEP )
# a one-polygon vector tile -> [ x0, y0, x1, y1 ] in parts of the picture (0..1, y down)
def bbox( s ):
	b = base64.b64decode( s )
	def var( b, i ):
		r = k = 0
		while True:
			c = b[ i ]; i += 1; r |= ( c & 127 ) << k; k += 7
			if c < 128: return r, i
	def fields( b ):
		i = 0
		while i < len( b ):
			t, i = var( b, i )
			if t & 7 == 2: n, i = var( b, i ); yield t >> 3, b[ i:i + n ]; i += n
			elif t & 7 == 0: v, i = var( b, i ); yield t >> 3, v
			elif t & 7 == 5: yield t >> 3, b[ i:i + 4 ]; i += 4
			else: yield t >> 3, b[ i:i + 8 ]; i += 8
	ext = 4096; X = []; Y = []
	for t, layer in fields( b ):
		if t != 3: continue
		G = []
		for k, v in fields( layer ):
			if k == 5: ext = v
			if k == 2:
				for kk, vv in fields( v ):
					if kk == 4: G.append( vv )
		for g in G:
			i = 0; c = []
			while i < len( g ): v, i = var( g, i ); c.append( v )
			i = 0; x = y = 0
			while i < len( c ):
				op, n = c[ i ] & 7, c[ i ] >> 3; i += 1
				if op == 7: continue
				for _ in range( n ): x += ( c[ i ] >> 1 ) ^ - ( c[ i ] & 1 ); y += ( c[ i + 1 ] >> 1 ) ^ - ( c[ i + 1 ] & 1 ); i += 2; X.append( x / ext ); Y.append( y / ext )
	return [ round( v, 4 ) for v in ( min( X ), min( Y ), max( X ), max( Y ) ) ] if X else [ 0, 0, 0, 0 ]
class Cam:
	def __init__( s, p ):
		s.ok = bool( p and p.get( 'computed_geometry' ) and p.get( 'computed_rotation' ) and p.get( 'camera_parameters' ) ) and p.get( 'camera_type' ) in ( 'perspective', 'fisheye', 'brown' )
		if not s.ok: return
		s.x, s.z = game( *p[ 'computed_geometry' ][ 'coordinates' ] ); s.alt = p.get( 'computed_altitude' ) or 0; s.w, s.h = p[ 'width' ], p[ 'height' ]; s.type = p[ 'camera_type' ]; s.c = p[ 'camera_parameters' ]
		r = np.array( p[ 'computed_rotation' ] ); a = np.linalg.norm( r ); k = r / ( a or 1 ); K = np.array( [ [ 0, -k[ 2 ], k[ 1 ] ], [ k[ 2 ], 0, -k[ 0 ] ], [ -k[ 1 ], k[ 0 ], 0 ] ] ); s.R = np.eye( 3 ) + math.sin( a ) * K + ( 1 - math.cos( a ) ) * K @ K
		f = s.R.T @ np.array( [ 0, 0, 1. ] ); s.head = math.degrees( math.atan2( f[ 0 ], f[ 1 ] ) ) % 360
	# unit direction ( east, up, south ) of a point of the picture (0..1)
	def ray( s, u, v ):
		m = max( s.w, s.h ); x = ( u * s.w - s.w / 2 ) / m; y = ( v * s.h - s.h / 2 ) / m
		if s.type == 'brown': fx, fy, cx, cy = s.c[ :4 ]; k1, k2 = s.c[ 4 ], s.c[ 5 ]; x = ( x - cx ) / fx; y = ( y - cy ) / fy
		else: f, k1, k2 = s.c[ :3 ]; x /= f; y /= f
		r = math.hypot( x, y )
		if s.type == 'fisheye':
			t = r
			for _ in range( 12 ): t = r / ( 1 + t * t * ( k1 + t * t * k2 ) )
			q = math.tan( min( t, 1.45 ) ) / r if r > 1e-9 else 1
		else:
			t = r
			for _ in range( 12 ): t = r / ( 1 + t * t * ( k1 + t * t * k2 ) )
			q = t / r if r > 1e-9 else 1
		d = s.R.T @ np.array( [ x * q, y * q, 1. ] ); d /= np.linalg.norm( d ); return np.array( [ d[ 0 ], d[ 2 ], - d[ 1 ] ] )
