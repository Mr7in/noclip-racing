# One approach as its drivers see it: the portal's plane from its lights (their size is known), everything else that hangs there cut out of the rays in that plane.
#   assemble( name ) -> [ { i, h, x, z, plane: [ { a, items: [ { id, k, c, y, w, h, n } ], rig } ] , shot: photo id, boxes: { id: box in it } } ]
import json, math, sys, os, numpy as np, cv2
sys.path.insert( 0, 'scripts/signals' ); import pose as P, solve as S, gather as Ga
HI = 2.7 # over the camera: on the beam
def planes( T ):
	L = sorted( [ t for t in T if t[ 'k' ] == 'light' ], key = lambda t: - t[ 'tot' ] ); O = []
	for t in L:
		for o in O:
			if abs( o[ 'a' ] - t[ 'a' ] ) < 2.6 and min( abs( t[ 'c' ] - q[ 'c' ] ) for q in o[ 'L' ] ) < 13: o[ 'L' ].append( t ); o[ 'a' ] = float( np.average( [ q[ 'a' ] for q in o[ 'L' ] ], weights = [ q[ 'tot' ] * ( 2 if q[ 'y' ] > HI else 1 ) for q in o[ 'L' ] ] ) ); break
		else: O.append( dict( a = t[ 'a' ], L = [ t ] ) )
	A = [ t for t in T if S.known( t[ 'k' ] ) == .75 and t[ 'y' ] > HI ] # arrow boards of a portal without lights on it
	for t in A:
		if not any( abs( o[ 'a' ] - t[ 'a' ] ) < 4 for o in O ): O.append( dict( a = t[ 'a' ], L = [ t ] ) )
	return O
def cut( C, pl, s, k, sh ):
	I = []; rig = []
	for i, ( c, D, ca, cc, cy, f ) in C.items():
		dist = pl[ 'a' ] - ca
		if not 6 < dist < 48: continue
		X, Y = sh.get( i, ( 0, 0 ) )
		def at( u, v ):
			q = c.ray( u, v ); fa = q[ 0 ] * s - q[ 2 ] * k
			return None if fa < .35 else ( X + cc + ( q[ 0 ] * k + q[ 2 ] * s ) / fa * dist, Y + cy + q[ 1 ] / fa * dist )
		for q in D:
			kd = S.kind( q[ 'v' ] ); x0, y0, x1, y1 = q[ 'b' ]
			if q[ 'v' ] == 'object--support--traffic-sign-frame':
				l, m = at( x0, y0 ), at( x1, y0 )
				if l and m and x0 > .01 and x1 < .99: rig.append( ( l[ 0 ], m[ 0 ], ( l[ 1 ] + m[ 1 ] ) / 2, dist ) )
				continue
			if not kd or kd in ( 'side', 'back', 'ped' ) or x0 < .003 or x1 > .997 or y0 < .003: continue
			l, m = at( ( x0 + x1 ) / 2, y0 ), at( ( x0 + x1 ) / 2, y1 ); e, g = at( x0, ( y0 + y1 ) / 2 ), at( x1, ( y0 + y1 ) / 2 )
			if not l or not m or not e or not g: continue
			h = l[ 1 ] - m[ 1 ]; w = g[ 0 ] - e[ 0 ]; y = ( l[ 1 ] + m[ 1 ] ) / 2; x = ( e[ 0 ] + g[ 0 ] ) / 2
			if kd == 'light' and not .74 < h < 1.35 or kd != 'light' and not .38 < h < 2.6 or y < -1.6 or y > 8.5: continue
			z0 = S.known( kd )
			if z0 and kd != 'light' and not .66 < h / z0 < 1.5: continue
			fm = 'light' if kd == 'light' else 'sign'; b = None
			for t in I:
				if t[ 'fm' ] != fm or i in t[ 'in' ] and not ( kd == 'sign' or t[ 'last' ] == 'sign' ): continue
				e = max( abs( t[ 'c' ] - x ) / ( .32 + .18 * t[ 'w' ] ), abs( t[ 'y' ] - y ) / .42 )
				if e < 1 and ( b is None or e < b[ 0 ] ): b = ( e, t )
			if b: t = b[ 1 ]
			else: t = dict( fm = fm, R = [], ks = {}, **{ 'in': {}, 'at': {} } ); I.append( t )
			t[ 'R' ].append( ( x, y, w, h, 1 / dist ) ); t[ 'ks' ][ kd ] = t[ 'ks' ].get( kd, 0 ) + 1; t[ 'last' ] = kd; t[ 'in' ][ i ] = q[ 'b' ]; t[ 'at' ][ i ] = ( x, y )
			W = [ q[ 4 ] for q in t[ 'R' ] ]; t[ 'c' ], t[ 'y' ], t[ 'w' ], t[ 'h' ] = ( float( np.average( [ q[ n ] for q in t[ 'R' ] ], weights = W ) ) for n in range( 4 ) )
	return I, rig
def assemble( name ):
	out = []
	for A in Ga.gather( name )[ 'A' ]:
		r = math.radians( A[ 'h' ] ); s, k = math.sin( r ), math.cos( r ); C = {}
		for i, f in A[ 'frames' ].items():
			d = P.det( i ); d0 = P.det( f[ 'first' ] )
			if not d or not d0: continue
			c = P.Cam( d[ 'pose' ] ); c0 = P.Cam( d0[ 'pose' ] )
			if not c.ok: continue
			dx, dz = c.x - A[ 'x' ], c.z - A[ 'z' ]; C[ i ] = ( c, d[ 'data' ], dx * s - dz * k + f[ 'off' ][ 0 ], dx * k + dz * s + f[ 'off' ][ 1 ], c.alt - ( c0.alt if c0.ok else c.alt ) + f[ 'off' ][ 2 ], f )
		G = []; nid = 1
		for pl in planes( A[ 'T' ] ):
			sh = {}
			for go in range( 3 ):
				I, rig = cut( C, pl, s, k, sh )
				if go == 2: break
				big = sorted( I, key = lambda t: - len( t[ 'in' ] ) ); keep = []
				for t in big:
					if not any( u[ 'fm' ] == t[ 'fm' ] and abs( u[ 'c' ] - t[ 'c' ] ) < .9 and abs( u[ 'y' ] - t[ 'y' ] ) < .45 for u in keep ): keep.append( t )
				for i in C:
					e = []
					for t in I:
						if i not in t[ 'in' ]: continue
						u = min( ( u for u in keep if u[ 'fm' ] == t[ 'fm' ] and abs( u[ 'y' ] - t[ 'y' ] ) < .6 ), key = lambda u: abs( u[ 'c' ] - t[ 'at' ][ i ][ 0 ] ), default = None )
						if u and abs( u[ 'c' ] - t[ 'at' ][ i ][ 0 ] ) < 1.2: e.append( ( u[ 'c' ] - t[ 'at' ][ i ][ 0 ], u[ 'y' ] - t[ 'at' ][ i ][ 1 ] ) )
					if len( e ) > 1: q = sh.get( i, ( 0, 0 ) ); sh[ i ] = ( q[ 0 ] + float( np.median( [ v[ 0 ] for v in e ] ) ), q[ 1 ] + float( np.median( [ v[ 1 ] for v in e ] ) ) )
			N = max( 1, len( C ) ); I = [ t for t in I if len( t[ 'in' ] ) >= ( 1 if N < 3 else 2 if N < 8 else 3 ) ]
			for t in I: q = [ x for x in t[ 'ks' ] if x not in ( 'sign', 'board' ) ]; t[ 'k' ] = max( q or t[ 'ks' ], key = lambda x: t[ 'ks' ][ x ] ); t[ 'n' ] = len( t[ 'in' ] )
			if not any( t[ 'k' ] == 'light' or t[ 'y' ] > HI for t in I ): continue
			I.sort( key = lambda t: t[ 'c' ] ); G.append( dict( a = pl[ 'a' ], I = I, rig = [ float( np.median( [ x[ n ] for x in rig ] ) ) for n in range( 3 ) ] + [ len( rig ) ] if rig else None ) )
		# keep one thing in one plane: that whose lights are seen best
		G.sort( key = lambda g: - sum( t[ 'n' ] for t in g[ 'I' ] if t[ 'k' ] == 'light' ) ); taken = []
		for g in G:
			g[ 'I' ] = [ t for t in g[ 'I' ] if not any( len( [ 1 for f, b in t[ 'in' ].items() if b in u.get( f, [] ) ] ) * 2 > t[ 'n' ] for u in taken ) ]; u = {}
			for t in g[ 'I' ]:
				for f, b in t[ 'in' ].items(): u.setdefault( f, [] ).append( b )
			taken.append( u )
		G = [ g for g in G if g[ 'I' ] ]
		for g in G:
			for t in g[ 'I' ]: t[ 'id' ] = nid; nid += 1
		if not G: out.append( dict( i = A[ 'i' ], h = A[ 'h' ], x = A[ 'x' ], z = A[ 'z' ], nd = A[ 'nd' ], planes = [], shot = None ) ); continue
		# the photo that shows most of it, biggest; newest among equals
		best = None
		for i, ( c, D, ca, cc, cy, f ) in C.items():
			B = [ ( t, t[ 'in' ][ i ] ) for g in G for t in g[ 'I' ] if i in t[ 'in' ] ]; sc = sum( 2 if t[ 'y' ] > HI else 1 for t, b in B ) + 2.2 * math.log( max( 1e-3, np.mean( [ ( b[ 3 ] - b[ 1 ] ) * c.h / max( c.w, c.h ) for t, b in B ] ) ) if B else 1e-3 ) + ( f[ 't' ] - 1.7e9 ) / 6e7
			if B and ( best is None or sc > best[ 0 ] ): best = ( sc, i, B )
		out.append( dict( i = A[ 'i' ], h = A[ 'h' ], x = A[ 'x' ], z = A[ 'z' ], nd = A[ 'nd' ], shot = best and best[ 1 ], at = best and A[ 'frames' ][ best[ 1 ] ][ 't' ], planes = [ dict( a = round( g[ 'a' ], 2 ), rig = g[ 'rig' ], items = [ dict( id = t[ 'id' ], k = t[ 'k' ], c = round( t[ 'c' ], 2 ), y = round( t[ 'y' ], 2 ), w = round( t[ 'w' ], 2 ), h = round( t[ 'h' ], 2 ), n = t[ 'n' ], det = t[ 'in' ] ) for t in g[ 'I' ] ] ) for g in G ] ) )
	os.makedirs( '.cache/sig/a', exist_ok = True ); json.dump( out, open( '.cache/sig/a/%s.json' % name, 'w' ) ); return out
def view( name, a, W = 760, H = 330 ):
	im = P.pic( a[ 'shot' ] ) if a[ 'shot' ] else None
	if im is None: return None
	h, w = im.shape[ :2 ]; B = [ ( t, t[ 'det' ][ a[ 'shot' ] ] ) for p in a[ 'planes' ] for t in p[ 'items' ] if a[ 'shot' ] in t[ 'det' ] ]
	x0, y0, x1, y1 = min( b[ 0 ] for _, b in B ) * w, min( b[ 1 ] for _, b in B ) * h, max( b[ 2 ] for _, b in B ) * w, max( b[ 3 ] for _, b in B ) * h; m = 45; x0 -= m; x1 += m; y0 -= m; y1 += m
	q = min( W / ( x1 - x0 ), H / ( y1 - y0 ), 1.6 ); cw, ch = W / q, H / q; cx, cy = ( x0 + x1 ) / 2, ( y0 + y1 ) / 2
	M = np.float32( [ [ q, 0, W / 2 - cx * q ], [ 0, q, H / 2 - cy * q ] ] ); o = cv2.warpAffine( im, M, ( W, H ), flags = cv2.INTER_AREA if q < 1 else cv2.INTER_CUBIC )
	for t, b in B:
		X, Y = int( ( b[ 0 ] * w - cx ) * q + W / 2 ), int( ( b[ 3 ] * h - cy ) * q + H / 2 ); cv2.putText( o, str( t[ 'id' ] ), ( X, Y + 13 ), 0, .48, ( 0, 0, 0 ), 3, cv2.LINE_AA ); cv2.putText( o, str( t[ 'id' ] ), ( X, Y + 13 ), 0, .48, ( 0, 255, 255 ), 1, cv2.LINE_AA )
	import time; s = '%s/%d h%d %s' % ( name, a[ 'i' ], a[ 'h' ], time.strftime( '%Y-%m', time.gmtime( a[ 'at' ] ) ) ); cv2.rectangle( o, ( 0, 0 ), ( 190, 17 ), ( 0, 0, 0 ), -1 ); cv2.putText( o, s, ( 3, 13 ), 0, .45, ( 255, 255, 255 ), 1, cv2.LINE_AA ); return o
def text( name, a ):
	L = []
	for p in a[ 'planes' ]: L.append( '%s/%d a%.1f %s | ' % ( name, a[ 'i' ], p[ 'a' ], 'rig %.1f..%.1f' % tuple( p[ 'rig' ][ :2 ] ) if p[ 'rig' ] else '' ) + ' '.join( '%d:%s(%.1f,%.1f)' % ( t[ 'id' ], t[ 'k' ].replace( 'c:', '' ).replace( 'pedestrians-crossing', 'cross' )[ :14 ], t[ 'c' ], t[ 'y' ] ) for t in p[ 'items' ] if a[ 'shot' ] in t[ 'det' ] ) )
	return L
if __name__ == '__main__':
	V = []
	for n in sys.argv[ 2: ]:
		for a in assemble( n ):
			o = view( n, a )
			if o is not None: V.append( o ); print( '\n'.join( text( n, a ) ) )
	while len( V ) % 2: V.append( np.zeros_like( V[ 0 ] ) )
	cv2.imwrite( sys.argv[ 1 ], np.vstack( [ np.hstack( V[ i:i + 2 ] ) for i in range( 0, len( V ), 2 ) ] ), [ 1, 88 ] )
