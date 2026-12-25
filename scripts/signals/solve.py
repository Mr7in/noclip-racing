# What stands where at a junction, from Mapillary's detections alone: every light and sign head is found again over the frames of one drive (its size gives the
# first guess of how far it is, the rays of the other frames settle it), the drives are laid on each other.
#   python3 scripts/signals/solve.py name ...   -> .cache/sig/s/<name>.json: { approaches: [ { h, x, z, frames, objs: [ { k, x, y, z, n, w, h, det: { img: box } } ] } ] }
import json, math, os, sys, time, collections, numpy as np
from concurrent.futures import ThreadPoolExecutor
sys.path.insert( 0, 'scripts/signals' ); import pose as P
os.makedirs( '.cache/sig/s', exist_ok = True )
SIZE = { 'light': ( 'h', 0.98 ) }
def kind( v ):
	if v.startswith( 'object--traffic-light--general' ): return 'back' if v.endswith( 'back' ) else 'side' if v.endswith( 'side' ) else 'light'
	if v.startswith( 'object--traffic-light--ped' ): return 'ped' if v.endswith( 'front' ) else None
	if v.startswith( 'object--traffic-light' ): return 'light' if v.endswith( 'front' ) else None
	if 'direction-front' in v: return 'board'
	if v == 'object--traffic-sign--front': return 'sign'
	if v.split( '--' )[ 0 ] in ( 'regulatory', 'information', 'complementary', 'warning' ): return 'c:' + v.split( '--' )[ 1 ]
	return None
def adiff( a, b ): return ( a - b + 180 ) % 360 - 180
def approaches( j ):
	A = []
	for x, z, yaw in j[ 'poles' ]:
		h = - math.degrees( yaw ) % 360; r = math.radians( h )
		for a in A:
			dx, dz = x - a[ 'x' ], z - a[ 'z' ]
			if abs( adiff( h, a[ 'h' ] ) ) < 28 and abs( dx * math.sin( r ) - dz * math.cos( r ) ) < 14 and abs( dx * math.cos( r ) + dz * math.sin( r ) ) < 24: a[ 'P' ].append( ( x, z, h ) ); break
		else: A.append( dict( P = [ ( x, z, h ) ], h = h, x = x, z = z ) ); continue
		n = len( a[ 'P' ] ); a[ 'x' ] = sum( p[ 0 ] for p in a[ 'P' ] ) / n; a[ 'z' ] = sum( p[ 1 ] for p in a[ 'P' ] ) / n; a[ 'h' ] = math.degrees( math.atan2( sum( math.sin( math.radians( p[ 2 ] ) ) for p in a[ 'P' ] ), sum( math.cos( math.radians( p[ 2 ] ) ) for p in a[ 'P' ] ) ) ) % 360
	return A
def frames( I, a, nseq = 5, per = 4 ):
	r = math.radians( a[ 'h' ] ); S = collections.defaultdict( list )
	for f in I:
		dx, dz = a[ 'x' ] - f[ 'x' ], a[ 'z' ] - f[ 'z' ]; al = dx * math.sin( r ) - dz * math.cos( r ); ac = dx * math.cos( r ) + dz * math.sin( r )
		if 7 <= al <= 42 and abs( ac ) < 13 and abs( adiff( f[ 'h' ], a[ 'h' ] ) ) < 22: S[ f[ 'seq' ] ].append( ( al, f ) )
	# the newest drives that have several frames there
	o = sorted( S.values(), key = lambda L: ( - min( len( L ), 3 ) // 2, - L[ 0 ][ 1 ][ 't' ] ) ); out = []
	for L in o[ :nseq ]:
		L.sort( key = lambda q: q[ 0 ] ); pick = []; want = [ 12, 18, 25, 34 ][ :per ]
		for w in want:
			c = min( L, key = lambda q: abs( q[ 0 ] - w ) )
			if c[ 1 ] not in pick and all( math.hypot( c[ 1 ][ 'x' ] - p[ 'x' ], c[ 1 ][ 'z' ] - p[ 'z' ] ) > 1.5 for p in pick ): pick.append( c[ 1 ] )
		out.append( pick )
	return out
def images( name, D = '.cache/sig/c' ):
	o = []
	for f in json.load( open( '%s/%s-images.json' % ( D, name ) ) ):
		g = f.get( 'computed_geometry' )
		if not g or f.get( 'computed_compass_angle' ) is None or f.get( 'is_pano' ): continue
		x, z = P.game( *g[ 'coordinates' ] ); o.append( dict( id = f[ 'id' ], x = x, z = z, h = f[ 'computed_compass_angle' ], t = f[ 'captured_at' ] / 1000, seq = f[ 'sequence' ] ) )
	return o
KNOWN = { 'light': 0.98, 'ped': 0.72 }
def known( k ): return KNOWN.get( k ) or ( 0.75 if k in ( 'c:go-straight', 'c:turn-left', 'c:turn-right', 'c:go-straight-or-turn-left', 'c:go-straight-or-turn-right' ) else 0.7 if k.startswith( 'c:' ) and k.split( ':' )[ 1 ] in ( 'pedestrians-crossing', 'yield', 'no-entry', 'keep-right', 'keep-left', 'no-stopping', 'no-parking', 'no-left-turn', 'no-right-turn', 'no-u-turn', 'pass-on-either-side', 'priority-road', 'maximum-speed-limit-40', 'maximum-speed-limit-50' ) else None )
def meet( R ): # the best place for all rays ( o, d, distance by size or None ): across the ray the camera is trusted, along it the size
	A = np.zeros( ( 3, 3 ) ); b = np.zeros( 3 ); s = []
	for o, d, l in R:
		L = l or 20; D = np.outer( d, d ); w = 1 / ( 0.25 + 0.012 * L ) ** 2; v = 1 / ( 0.15 + 0.055 * L ) ** 2 if l else 1 / 36; M = ( np.eye( 3 ) - D ) * w + D * v; A += M; b += M @ ( o + d * L )
	return np.linalg.solve( A, b )
def objects( fr, a ):
	C = []
	for f in fr:
		d = P.det( f[ 'id' ] )
		if not d: continue
		c = P.Cam( d.get( 'pose' ) )
		if not c.ok: continue
		C.append( ( f, c, d[ 'data' ] ) )
	if not C: return [], []
	r = math.radians( a[ 'h' ] ); fw = np.array( [ math.sin( r ), 0, - math.cos( r ) ] ); base = C[ 0 ][ 1 ].alt; O = []; frame = []
	for f, c, D in C:
		o = np.array( [ c.x, c.alt - base, c.z ] ); used = set()
		L = []
		for q in D:
			k = kind( q[ 'v' ] ); x0, y0, x1, y1 = q[ 'b' ]
			if q[ 'v' ] == 'object--support--traffic-sign-frame': m = ( y0 + y1 ) / 2; frame.append( ( f[ 'id' ], [ c.ray( x0, y0 ).tolist(), c.ray( x1, y0 ).tolist() ], [ c.x, c.z ], x1 - x0 ) )
			if not k or k in ( 'side', 'back' ) or x0 < .004 or x1 > .996 or y0 < .004: continue
			u, v = ( x0 + x1 ) / 2, ( y0 + y1 ) / 2; ray = c.ray( u, v ); ah = math.acos( np.clip( c.ray( u, y0 ) @ c.ray( u, y1 ), -1, 1 ) ); aw = math.acos( np.clip( c.ray( x0, v ) @ c.ray( x1, v ), -1, 1 ) )
			if ah < 0.006: continue
			cls = 'light' if k == 'light' else 'ped' if k == 'ped' else 'sign'; dist = ( 0.98 if cls == 'light' else 0.72 ) / ah if cls != 'sign' or k != 'board' else None
			if ray @ fw < .5: continue
			L.append( dict( k = k, cls = cls, ray = ray, ah = ah, aw = aw, d = dist, b = q[ 'b' ], v = q[ 'v' ], f = f[ 'id' ] ) )
		# the classified sign lies over its plain one: one thing
		M = []
		for q in sorted( L, key = lambda q: q[ 'k' ] in ( 'sign', ) ):
			for m in M:
				if m[ 'cls' ] == q[ 'cls' ] and abs( ( m[ 'b' ][ 0 ] + m[ 'b' ][ 2 ] - q[ 'b' ][ 0 ] - q[ 'b' ][ 2 ] ) / 2 ) < .4 * ( q[ 'b' ][ 2 ] - q[ 'b' ][ 0 ] ) and abs( ( m[ 'b' ][ 1 ] + m[ 'b' ][ 3 ] - q[ 'b' ][ 1 ] - q[ 'b' ][ 3 ] ) / 2 ) < .4 * ( q[ 'b' ][ 3 ] - q[ 'b' ][ 1 ] ): break
			else: M.append( q )
		for q in M:
			best = None
			for i, ob in enumerate( O ):
				if i in used or ob[ 'cls' ] != q[ 'cls' ]: continue
				v = ob[ 'p' ] - o; l = np.linalg.norm( v ); e = math.acos( np.clip( v / l @ q[ 'ray' ], -1, 1 ) ); s = ob[ 'size' ] / ( l * q[ 'ah' ] )
				lim = ( 0.03 if len( ob[ 'R' ] ) > 1 else 0.05 ) + 0.4 / l
				if e < lim and .62 < s < 1.6 and ( best is None or e < best[ 0 ] ): best = ( e, i )
			if best:
				ob = O[ best[ 1 ] ]; used.add( best[ 1 ] ); ob[ 'R' ].append( ( o, q[ 'ray' ], known( q[ 'k' ] ) and known( q[ 'k' ] ) / q[ 'ah' ] ) ); ob[ 'D' ].append( q ); ob[ 'p' ] = meet( ob[ 'R' ] )
				l = np.linalg.norm( ob[ 'p' ] - o ); ob[ 'size' ] = ( ob[ 'size' ] * ( len( ob[ 'R' ] ) - 1 ) + l * q[ 'ah' ] ) / len( ob[ 'R' ] )
			else:
				d0 = q[ 'd' ] or 0.9 / q[ 'ah' ]; O.append( dict( cls = q[ 'cls' ], p = o + q[ 'ray' ] * d0, R = [ ( o, q[ 'ray' ], known( q[ 'k' ] ) and known( q[ 'k' ] ) / q[ 'ah' ] ) ], D = [ q ], d0 = d0, size = d0 * q[ 'ah' ] ) )
	return O, frame
def solve( j, D = '.cache/sig/c' ):
	I = images( j[ 'name' ], D ); A = approaches( j ); out = []
	F = [ frames( I, a ) for a in A ]
	with ThreadPoolExecutor( 12 ) as ex: list( ex.map( P.det, { f[ 'id' ] for s in F for q in s for f in q } ) )
	for a, S in zip( A, F ):
		drives = []
		for fr in S:
			O, frame = objects( fr, a )
			drives.append( dict( frames = [ dict( id = f[ 'id' ], x = f[ 'x' ], z = f[ 'z' ], h = f[ 'h' ], t = f[ 't' ] ) for f in fr ], frame = frame, objs = [ dict( k = collections.Counter( q[ 'k' ] for q in o[ 'D' ] ).most_common()[ 0 ][ 0 ], kinds = sorted( { q[ 'v' ] for q in o[ 'D' ] } ), x = round( o[ 'p' ][ 0 ], 2 ), y = round( o[ 'p' ][ 1 ], 2 ), z = round( o[ 'p' ][ 2 ], 2 ), n = len( o[ 'R' ] ), s = round( o[ 'size' ], 2 ),
				w = round( float( np.median( [ q[ 'aw' ] / q[ 'ah' ] for q in o[ 'D' ] ] ) ) * o[ 'size' ], 2 ), det = { q[ 'f' ]: q[ 'b' ] for q in o[ 'D' ] } ) for o in O ] ) )
		out.append( dict( h = round( a[ 'h' ], 1 ), x = round( a[ 'x' ], 1 ), z = round( a[ 'z' ], 1 ), poles = a[ 'P' ], drives = drives ) )
	json.dump( dict( name = j[ 'name' ], c = j[ 'c' ], r = j[ 'r' ], approaches = out ), open( '.cache/sig/s/%s.json' % j[ 'name' ], 'w' ) ); return out
if __name__ == '__main__':
	J = { j[ 'name' ]: j for j in json.load( open( '.cache/sig/junctions.json' ) ) }
	import multiprocessing as mp
	def run( n ):
		try: solve( J[ n ] ); return n
		except Exception as e: return n + ' ' + repr( e )
	while True: # follows city-fetch.py until nothing new comes
		todo = [ n for n in sys.argv[ 1: ] or J if os.path.exists( '.cache/sig/c/%s-images.json' % n ) and not os.path.exists( '.cache/sig/s/%s.json' % n ) ]
		if not todo: break
		with mp.Pool( 3 ) as p:
			for r in p.imap_unordered( run, todo ): print( r, flush = True )
