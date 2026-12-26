# The crossings and stop lines of the lit junctions, read off the 10 cm photo again (Martin, 26 Dec 2026). plan-paint.py unrolls the photo along a way's axis, so at a
# junction it lost crossings on slip roads, laid others beside their place and took a dashed stop line for nothing. Here each approach's own heading (public/signals/city.json,
# src/signals-data.json) says which way stripes run; the photo is turned to it and read as it is.
#   python3 scripts/paint/junction-zebras.py find [names]     -> .cache/sig/paint.json  { junction: { z: [ zebra ], d: [ row of dashes ], s: [ stop line ] } }
#   python3 scripts/paint/junction-zebras.py show out.jpg names      the photo, what was read over it
#   python3 scripts/paint/junction-zebras.py lay                     into public/paint (DRY=1 counts)
import json, math, os, sys, collections, multiprocessing as mp, numpy as np, cv2
sys.path.insert( 0, 'scripts/signals' ); import shadow as Sh
H = 46; S = 20 * H; C0 = ( S - 1 ) / 2 # half the box (m), its pixels
def junctions():
	o = {}
	for c in json.load( open( 'public/signals/city.json' ) )[ 'cells' ]:
		for j in c[ 'j' ]: o[ j[ 'name' ] ] = j
	for n, j in json.load( open( 'src/signals-data.json' ) ).items(): o[ n ] = dict( j, name = n )
	return o
def axes( j ): # headings mod 180, 14 deg apart at least
	A = []
	for g in j[ 'gantries' ]:
		h = g[ 'h' ] % 180
		if not any( min( abs( h - a ), 180 - abs( h - a ) ) < 14 for a in A ): A.append( h )
	return A
def paintmap( x, z ): # how much lighter than the asphalt round it (share), 0 .. 1; shade and sun alike
	im = Sh.ortho( x, z, H ); g = im.astype( np.float32 ).min( 2 ) # (white: all three; red, grass and cars' colours are not)
	s = cv2.resize( g, None, fx = .5, fy = .5, interpolation = cv2.INTER_AREA ); m = cv2.medianBlur( np.clip( s, 0, 255 ).astype( np.uint8 ), 23 ).astype( np.float32 ); m = cv2.resize( m, ( S, S ) ); sat = im.max( 2 ).astype( np.float32 ) - g
	return np.clip( ( g - m ) / ( m + 25 ), -.35, .45 ) * ( sat < 45 ), im
def turned( p, h, flags = cv2.INTER_LINEAR ): # the box turned so that heading h is up
	M = cv2.getRotationMatrix2D( ( C0, C0 ), h, 1 ); return cv2.warpAffine( p, M, ( S, S ), flags = flags, borderValue = 0 )
def back( x, z, h, a, b ): # a turned pixel ( a right, b down ) -> game metres
	r = math.radians( h ); u, v = ( a - C0 ) / 10, ( b - C0 ) / 10; return x + u * math.cos( r ) - v * math.sin( r ), z + u * math.sin( r ) + v * math.cos( r )
K = 5 # the search runs at 20 cm: 5 px a metre
Q2 = S // 2; C2 = ( Q2 - 1 ) / 2
def turn2( p, h ): return cv2.warpAffine( p, cv2.getRotationMatrix2D( ( C2, C2 ), h, 1 ), ( Q2, Q2 ), borderValue = 0 )
def search( p ): # how strongly every place looks like stripes .5 m on, .5 m off: the best over 36 headings and four pitches -> ( strength, heading ) in game's own frame
	p2 = cv2.resize( p, ( Q2, Q2 ), interpolation = cv2.INTER_AREA ); w = 9; k = np.arange( - w, w + 1 ); win = .5 + .5 * np.cos( np.pi * k / ( w + 1 ) ); win /= win.sum(); one = np.ones( 1 ); best = np.zeros( ( Q2, Q2 ), np.float32 ); arg = np.zeros( ( Q2, Q2 ), np.float32 )
	for h in range( 0, 180, 5 ):
		V = cv2.blur( turn2( p2, h ), ( 1, 11 ) ); m = None
		for P in ( 4.5, 5.0, 5.5, 6.0 ):
			c = cv2.sepFilter2D( V, -1, win * np.cos( 2 * np.pi * k / P ) * 2, one ); s = cv2.sepFilter2D( V, -1, win * np.sin( 2 * np.pi * k / P ) * 2, one ); q = np.hypot( c, s ); m = q if m is None else np.maximum( m, q )
		m = cv2.warpAffine( m, cv2.getRotationMatrix2D( ( C2, C2 ), - h, 1 ), ( Q2, Q2 ) ); b = m > best; best[ b ] = m[ b ]; arg[ b ] = h
	return best, arg
def patch( p, u, v, h, lx, ly, k = 0 ): # the photo's paint round ( u, v px ) turned to h: 2 lx wide, 2 ly high, 10 px a metre; k: a crossing askew, its stripes step k down for each one across
	r = math.radians( h ); c, s = math.cos( r ), math.sin( r ); ax, ay = c - s * k, s + c * k; M = np.float32( [ [ ax, - s, u - ax * lx + s * ly ], [ ay, c, v - ay * lx - c * ly ] ] ); return cv2.warpAffine( p, M, ( 2 * lx + 1, 2 * ly + 1 ), flags = cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue = 0 )
def run( on, i, gap ): # the stretch of True round i, holes up to gap allowed
	a = b = i; k = i
	while k >= 0 and i - k >= 0 and a - k <= gap: a = k if on[ k ] else a; k -= 1
	k = i
	while k < len( on ) and k - b <= gap: b = k if on[ k ] else b; k += 1
	return a, b
def road( x, z, grow = 31 ): # the game's carriageway, 10 px a metre; a metre and a half more all round. The base map's asphalt; where that has only a part of the streets here, the ways with their widths too
	import place as P, citydata as C; M = P.asphalt( x, z ); m = int( P.HALF * 10 ); o = np.zeros( ( S, S ), np.uint8 ); w_ = o.copy(); k = min( m, S // 2 ); o[ S // 2 - k:S // 2 + k, S // 2 - k:S // 2 + k ] = M[ m - k:m + k, m - k:m + k ] > 0
	for _, _, d in C.chunks( box = ( 542000 + x - H - 60, 6589000 - z - H - 60, 542000 + x + H + 60, 6589000 - z + H + 60 ) ):
		for w in d.get( 'w', [] ):
			if w[ 1 ] >= 4: q = np.array( w[ 7 ] ).reshape( -1, 2 ); cv2.polylines( w_, [ np.int32( ( q - ( x - H, z - H ) ) * 10 ) ], False, 1, int( w[ 1 ] * 10 ) )
	c = slice( 40, S - 40 )
	if ( w_[ c, c ] & ( 1 - o[ c, c ] ) ).sum() > .3 * max( 1, w_[ c, c ].sum() ): o |= w_
	else: o[ :45 ] |= w_[ :45 ]; o[ -45: ] |= w_[ -45: ]; o[ :, :45 ] |= w_[ :, :45 ]; o[ :, -45: ] |= w_[ :, -45: ]
	return cv2.dilate( o, np.ones( ( grow, grow ), np.uint8 ) )
def zebras( p, x, z ):
	best, arg = search( p ); out = []; best = best * cv2.resize( road( x, z ), ( Q2, Q2 ), interpolation = 0 ); best[ :8 ] = best[ -8: ] = 0; best[ :, :8 ] = best[ :, -8: ] = 0
	for _ in range( 260 ):
		i = int( best.argmax() ); v2, u2 = divmod( i, Q2 ); top = float( best[ v2, u2 ] )
		if top < .042: break
		u, v, h = u2 * 2 + .5, v2 * 2 + .5, float( arg[ v2, u2 ] ); LX, LY = 170, 45; xs = np.arange( - LX, LX + 1 ); f = None
		for e in np.arange( -5, 5.1, 1 ): # heading and pitch exactly
			q = np.clip( patch( p, u, v, h + e, LX, LY ), -.12, .32 ); mid = q[ LY - 9:LY + 10, LX - 22:LX + 23 ].mean( 0 )
			for P in np.arange( 8.6, 12.05, .2 ):
				a = abs( ( mid * np.exp( -2j * np.pi * xs[ LX - 22:LX + 23 ] / P ) ).mean() ) * 2
				if f is None or a > f[ 0 ]: f = ( a, h + e, P, q )
		a, h, P, _ = f; w = np.exp( -2j * np.pi * xs / P ); win = np.hanning( 27 ); win /= win.sum(); g = None
		for k in ( 0, -.18, .18, -.36, .36, -.55, .55, -.75, .75 ): # square to the road or askew: the way the stripes go on the furthest
			q = np.clip( patch( p, u, v, h, LX, LY, k ), -.12, .32 ); col = q[ LY - 10:LY + 11 ].mean( 0 ); A = np.convolve( col * w, win, 'same' ) * 2; ref = A[ LX ]; re = ( A * np.conj( ref ) ).real / ( abs( ref ) + 1e-6 ); on = re > .42 * abs( ref ); x0, x1 = run( on, LX, 16 ); t = float( np.clip( re[ x0:x1 + 1 ], 0, 1.2 * abs( ref ) ).sum() ) * ( 1.25 if k == 0 else 1 )
			if g is None or t > g[ 0 ]: g = ( t, k, q, x0, x1 )
		_, sk, q, x0, x1 = g
		row = ( q[ :, x0:x1 + 1 ] * w[ x0:x1 + 1 ] ).mean( 1 ) * 2; row = np.convolve( row, np.ones( 5 ) / 5, 'same' ); rr = row[ LY - 5:LY + 6 ].mean(); on = ( row * np.conj( rr ) ).real / ( abs( rr ) + 1e-6 ) > .45 * abs( rr ); y0, y1 = run( on, LY, 3 )
		cv2.circle( best, ( u2, v2 ), 5, 0, -1 ) # (this place is done)
		n = ( x1 - x0 ) / P; L = ( y1 - y0 ) / 10
		if n < 2.3 or not 1.15 <= L <= 8.5: continue # (a crossing in two rows of short stripes is two of these)
		m = ( y0 + y1 ) // 2; t, b = row[ y0:m ].mean(), row[ m:y1 + 1 ].mean(); same = ( t * np.conj( b ) ).real / ( abs( t * b ) + 1e-9 ); prof = q[ y0:y1 + 1, x0:x1 + 1 ]; cp = prof.mean( 0 ); sharp = cp.std() / ( prof.std( 0 ).mean() + .02 )
		if same < .75 or sharp < .62 or abs( rr ) < .04 or L < 1.9 and ( sharp < .95 or abs( rr ) < .075 or n < 3.6 or same < .9 ) or sk and sharp < .85: continue
		ph0 = np.angle( ( cp * np.exp( -2j * np.pi * xs[ x0:x1 + 1 ] / P ) ).mean() ); cs = np.cos( 2 * np.pi * xs[ x0:x1 + 1 ] / P + ph0 ); low, high = prof[ :, cs < -.5 ], prof[ :, cs > .5 ]
		if low.mean() < -.07 or low.std() > ( .1 if sharp > .95 and high.mean() - low.mean() > .17 else .075 ) or high.mean() - low.mean() < .055 or np.mean( high > low.mean() + .03 ) < .62: continue # (bare asphalt between the stripes: not cars, not branches)
		# the stripes' own places: the phase over the whole length, its first and last whole stripe
		ph = - np.angle( ( cp * np.exp( -2j * np.pi * xs[ x0:x1 + 1 ] / P ) ).mean() ) / ( 2 * np.pi ) * P; k0, k1 = math.ceil( ( x0 - LX - ph + P * .1 ) / P ), math.floor( ( x1 - LX - ph - P * .1 ) / P ); r = math.radians( h ); ctr = lambda a, b_: ( lambda b: ( x + ( u + a * math.cos( r ) - b * math.sin( r ) - C0 ) / 10, z + ( v + a * math.sin( r ) + b * math.cos( r ) - C0 ) / 10 ) )( b_ + sk * a )
		cen = [ ph + P * k for k in range( k0, k1 + 1 ) ]
		if len( cen ) < 3: continue
		mu, mv = ctr( ( cen[ 0 ] + cen[ -1 ] ) / 2, m - LY )
		if any( math.dist( ( mu, mv ), o[ 'm' ] ) < 2.5 for o in out ): continue
		twin = None
		if L < 1.9: # its other row
			re = ( row * np.conj( rr ) ).real / abs( rr ); c2 = max( ( ( re[ max( 0, m + d - 4 ):m + d + 5 ].mean(), d ) for d in list( range( -30, -13 ) ) + list( range( 14, 31 ) ) if 5 < m + d < 2 * LY - 5 ), default = ( 0, 0 ) )
			if c2[ 0 ] > .45 * abs( rr ): twin = ctr( ( cen[ 0 ] + cen[ -1 ] ) / 2, m + c2[ 1 ] - LY )
		cv2.ellipse( best, ( ( ( mu - x + H ) * K, ( mv - z + H ) * K ), ( ( x1 - x0 ) / 2 + 6, ( y1 - y0 ) / 2 + 9 ), h ), 0, -1 )
		out.append( dict( m = [ round( mu, 2 ), round( mv, 2 ) ], h = round( h % 180, 1 ), P = round( P / 10, 2 ), n = len( cen ), L = round( L, 1 ), k = sk, s = round( float( abs( rr ) ), 3 ), sharp = round( float( sharp ), 2 ), top = round( top, 3 ) ) )
		if twin: out.append( dict( out[ -1 ], m = [ round( twin[ 0 ], 2 ), round( twin[ 1 ], 2 ) ] ) )
	return out
def context( j ): # where people cross: the map's crossings, the zebras the plan has, the lights' posts
	import citydata as C; x, z = j[ 'c' ]; X = []
	for _, _, d in C.chunks( box = ( 542000 + x - H, 6589000 - z - H, 542000 + x + H, 6589000 - z + H ) ):
		q = d.get( 'x', [] ) or []; X += [ ( q[ k ], q[ k + 1 ] ) for k in range( 0, len( q ) - 3, 4 ) if abs( q[ k ] - x ) < H and abs( q[ k + 1 ] - z ) < H ]
	return X, [ p[ :2 ] for g in j[ 'gantries' ] for p in g[ 'posts' ] if len( p ) < 3 ]
def frame( o ): r = math.radians( o[ 'h' ] ); return ( math.cos( r ), math.sin( r ) ), ( - math.sin( r ), math.cos( r ) ) # along the walk; along the stripes
def walk( o ): u, v = frame( o ); k = o.get( 'k', 0 ); return u[ 0 ] + k * v[ 0 ], u[ 1 ] + k * v[ 1 ] # one metre across the road, askew or not
def ends( o ): u = walk( o ); k = ( o[ 'n' ] - 1 ) / 2 * o[ 'P' ]; return [ ( o[ 'm' ][ 0 ] + s * k * u[ 0 ], o[ 'm' ][ 1 ] + s * k * u[ 1 ] ) for s in ( -1, 1 ) ]
def tidy( Z, j, M ): # pieces of one crossing become one; it runs to the kerbs; what lies where nobody crosses goes
	x, z = j[ 'c' ]; X, posts = context( j ); at = lambda p: 0 <= int( ( p[ 1 ] - z + H ) * 10 ) < S and 0 <= int( ( p[ 0 ] - x + H ) * 10 ) < S and M[ int( ( p[ 1 ] - z + H ) * 10 ), int( ( p[ 0 ] - x + H ) * 10 ) ] > 0; Z = sorted( Z, key = lambda o: - o[ 'n' ] * o[ 's' ] ); out = []
	for o in Z:
		for b in out:
			u, v = frame( b ); d = abs( ( o[ 'h' ] - b[ 'h' ] + 90 ) % 180 - 90 ); dx, dz = o[ 'm' ][ 0 ] - b[ 'm' ][ 0 ], o[ 'm' ][ 1 ] - b[ 'm' ][ 1 ]; al, ac = dx * u[ 0 ] + dz * u[ 1 ], dx * v[ 0 ] + dz * v[ 1 ]; ac -= b[ 'k' ] * al; hb, ho = ( b[ 'n' ] - 1 ) / 2 * b[ 'P' ], ( o[ 'n' ] - 1 ) / 2 * o[ 'P' ]
			if abs( ac ) > ( b[ 'L' ] + o[ 'L' ] ) / 2 - .4 or abs( al ) > hb + ho + 2.6: continue
			if d < 14 and abs( ac ) < 1.7: # its next piece: the longer one's step goes on to the end of the other
				a0, a1 = min( - hb, al - ho ), max( hb, al + ho ); k0, k1 = round( ( a0 + hb ) / b[ 'P' ] ), round( ( a1 + hb ) / b[ 'P' ] ); mid = - hb + ( k0 + k1 ) / 2 * b[ 'P' ]; b[ 'm' ] = [ round( b[ 'm' ][ 0 ] + mid * walk( b )[ 0 ] + ac * .3 * v[ 0 ], 2 ), round( b[ 'm' ][ 1 ] + mid * walk( b )[ 1 ] + ac * .3 * v[ 1 ], 2 ) ]; b[ 'n' ] = k1 - k0 + 1; o = None; break
			if abs( al ) < hb + ho + .3 and d > 0: o = None; break # (two lie over each other: the better one)
		if o: out.append( dict( o ) )
	res = []
	for o in out:
		E = ends( o ); near = lambda P, r: any( min( math.dist( p, o[ 'm' ] ), *( math.dist( p, e ) for e in E ) ) < r for p in P )
		if not near( X, 7 ) and not near( posts, 8 ) and not ( o[ 's' ] > .11 and o[ 'sharp' ] > 1.2 ): continue
		if o[ 'n' ] < 4 and o[ 's' ] < .09 or o[ 's' ] < .065: continue
		u = walk( o )
		for s in ( -1, 1 ): # on to the kerb when that is near: the last stripes are worn or under a car
			e = ends( o )[ ( s + 1 ) // 2 ]; k = 0
			while k < 5 and at( ( e[ 0 ] + s * u[ 0 ] * ( ( k + 1 ) * o[ 'P' ] + .3 ), e[ 1 ] + s * u[ 1 ] * ( ( k + 1 ) * o[ 'P' ] + .3 ) ) ): k += 1
			if 0 < k < 5: o[ 'n' ] += k; o[ 'm' ] = [ round( o[ 'm' ][ 0 ] + s * u[ 0 ] * k * o[ 'P' ] / 2, 2 ), round( o[ 'm' ][ 1 ] + s * u[ 1 ] * k * o[ 'P' ] / 2, 2 ) ]
		o[ 'off' ] = [ i for i in range( o[ 'n' ] ) if not at( ( o[ 'm' ][ 0 ] + ( i - ( o[ 'n' ] - 1 ) / 2 ) * o[ 'P' ] * u[ 0 ], o[ 'm' ][ 1 ] + ( i - ( o[ 'n' ] - 1 ) / 2 ) * o[ 'P' ] * u[ 1 ] ) ) ]; o[ 'L' ] = min( 6, o[ 'L' ] ); res.append( o )
	return [ o for o in res if len( o[ 'off' ] ) < .45 * o[ 'n' ] ]
def stripes( o ): # the quads of a crossing
	r = math.radians( o[ 'h' ] ); c, s = math.cos( r ), math.sin( r ); Q = []; W = o[ 'P' ] * .25; L = o[ 'L' ] / 2
	for i in range( o[ 'n' ] ):
		if i in o.get( 'off', () ): continue
		a = ( i - ( o[ 'n' ] - 1 ) / 2 ) * o[ 'P' ]; Q.append( [ ( o[ 'm' ][ 0 ] + ( a + da ) * c - b * s, o[ 'm' ][ 1 ] + ( a + da ) * s + b * c ) for da, b in ( ( - W, - L + a * o.get( 'k', 0 ) ), ( W, - L + a * o.get( 'k', 0 ) ), ( W, L + a * o.get( 'k', 0 ) ), ( - W, L + a * o.get( 'k', 0 ) ) ) ] )
	return Q
# ---- rows across the road: a stop line (whole or in dashes), the two dashed edges of a crossing at lights that has no zebra
def rows( p, h, M ): # every thin light row across heading h: [ { m, h, len, w, dash: pitch or 0, duty, s } ] in photo pixels
	out = []; full = []
	for e in ( -9, -6, -4, -2, 0, 2, 4, 6, 9 ):
		q = np.clip( turned( p, h + e ), -.1, .3 ) * ( turned( M.astype( np.float32 ), h + e ) > .5 ); T = cv2.blur( q, ( 3, 4 ) ); up = np.roll( T, 7, 0 ); dn = np.roll( T, -7, 0 ); full.append( ( e, np.clip( T - np.maximum( np.maximum( up, dn ), 0 ), 0, .3 ) ) )
	best = None
	for i, ( e, R ) in enumerate( full ): F = cv2.blur( R, ( 31, 1 ) ); best = F[ None ] if best is None else np.concatenate( [ best, F[ None ] ] )
	for _ in range( 130 ):
		k = int( best.argmax() ); i, v, u = np.unravel_index( k, best.shape )
		if best[ i, v, u ] < .045: break
		e, R = full[ i ]; line = R[ max( 0, v - 1 ):v + 2 ].max( 0 ); on = np.convolve( line, np.ones( 15 ) / 15, 'same' ) > .4 * best[ i, v, u ]; x0, x1 = run( on, u, 10 ); n = x1 - x0 + 1; best[ i, max( 0, v - 3 ):v + 4, max( 0, u - 12 ):u + 13 ] = 0
		if n < 24: continue
		l = line[ x0:x1 + 1 ]; hi = np.percentile( l, 85 ); f = l - l.mean(); xs = np.arange( n ); amp = max( ( ( abs( ( f * np.exp( -2j * np.pi * xs / P ) ).mean() ) * 2, P ) for P in np.arange( 7.5, 21, .25 ) if n > 2.4 * P ), default = ( 0, 0 ) ); solid = float( ( l > .45 * hi ).mean() ); r = math.radians( h + e ); a, b = ( x0 + x1 ) / 2 - C0, v - C0; mx, my = C0 + a * math.cos( r ) - b * math.sin( r ), C0 + a * math.sin( r ) + b * math.cos( r )
		for t, ( e2, _ ) in enumerate( full ): # the same row at the other tilts
			r2 = math.radians( h + e2 ); X, Y = mx - C0, my - C0; u2, v2 = C0 + X * math.cos( r2 ) + Y * math.sin( r2 ), C0 - X * math.sin( r2 ) + Y * math.cos( r2 ); best[ t, max( 0, int( v2 ) - 7 ):int( v2 ) + 8, max( 0, int( u2 - n / 2 ) ):int( u2 + n / 2 ) + 1 ] = 0
		prof = R[ max( 0, v - 5 ):v + 6, x0:x1 + 1 ].mean( 1 ); w = float( ( prof > .5 * prof.max() ).sum() ) / 10
		dash = amp[ 1 ] / 10 if amp[ 0 ] > .36 * hi and solid < .8 and n > 28 else 0
		if not dash and solid < .72: continue
		out.append( dict( px = ( mx, my ), h = h + e, len = n / 10, w = round( min( .5, max( .3, w ) ), 2 ), dash = round( dash, 2 ), duty = round( solid, 2 ), s = round( float( hi ), 3 ) ) )
	return out
def lines( p, j, Z, M ): # -> stop lines, pairs of dashed edges
	x, z = j[ 'c' ]; st, ed = [], []; g = lambda q: ( x + ( q[ 0 ] - C0 ) / 10, z + ( q[ 1 ] - C0 ) / 10 ); done = []
	for a in axes( j ):
		L = rows( p, a, M ); r = math.radians( a ); c, s = math.cos( r ), math.sin( r )
		for q in L: q[ 'm' ] = g( q[ 'px' ] ); q[ 'v' ] = - q[ 'm' ][ 0 ] * s + q[ 'm' ][ 1 ] * c; q[ 'u' ] = q[ 'm' ][ 0 ] * c + q[ 'm' ][ 1 ] * s
		inz = lambda q: any( abs( ( q[ 'm' ][ 0 ] - o[ 'm' ][ 0 ] ) * frame( o )[ 1 ][ 0 ] + ( q[ 'm' ][ 1 ] - o[ 'm' ][ 1 ] ) * frame( o )[ 1 ][ 1 ] ) < o[ 'L' ] / 2 + .3 and abs( ( q[ 'm' ][ 0 ] - o[ 'm' ][ 0 ] ) * frame( o )[ 0 ][ 0 ] + ( q[ 'm' ][ 1 ] - o[ 'm' ][ 1 ] ) * frame( o )[ 0 ][ 1 ] ) < o[ 'n' ] * o[ 'P' ] / 2 + .5 for o in Z )
		L = [ q for q in L if not inz( q ) ]; D = [ q for q in L if .8 < q[ 'dash' ] < 1.5 ]; used = set(); lights = [ ( gg[ 'h' ], pp[ :2 ] ) for gg in j[ 'gantries' ] for pp in gg[ 'posts' ] if min( abs( ( gg[ 'h' ] - a + 90 ) % 180 - 90 ), 90 ) < 14 ]
		for i, q in enumerate( D ):
			for k in range( i + 1, len( D ) ):
				o = D[ k ]
				if i in used or k in used or max( q[ 'len' ], o[ 'len' ] ) > 25 or max( q[ 'len' ], o[ 'len' ] ) < 3.8 or abs( q[ 'h' ] - o[ 'h' ] ) > 4 or not 2.2 < abs( q[ 'v' ] - o[ 'v' ] ) < 7 or abs( q[ 'u' ] - o[ 'u' ] ) > .5 * max( q[ 'len' ], o[ 'len' ] ): continue
				if not any( min( math.dist( l, q[ 'm' ] ), math.dist( l, o[ 'm' ] ) ) < max( q[ 'len' ], o[ 'len' ] ) / 2 + 7 for _, l in lights ): continue
				used |= { i, k }; hm = ( q[ 'h' ] * q[ 'len' ] + o[ 'h' ] * o[ 'len' ] ) / ( q[ 'len' ] + o[ 'len' ] ); t = math.radians( hm ); ax = ( math.cos( t ), math.sin( t ) ); pr = lambda e: e[ 'm' ][ 0 ] * ax[ 0 ] + e[ 'm' ][ 1 ] * ax[ 1 ]; lo = min( pr( e ) - e[ 'len' ] / 2 for e in ( q, o ) ); hi = max( pr( e ) + e[ 'len' ] / 2 for e in ( q, o ) ); mid = ( lo + hi ) / 2
				for e in ( q, o ): k_ = mid - pr( e ); e.update( m = ( e[ 'm' ][ 0 ] + ax[ 0 ] * k_, e[ 'm' ][ 1 ] + ax[ 1 ] * k_ ), h = hm, len = hi - lo )
				ed.append( [ q, o ] ) # both edges as long as the longer one
		ed = [ t for i, t in enumerate( ed ) if not any( math.dist( t[ a ][ 'm' ], v[ b ][ 'm' ] ) < 2.5 for v in ed[ :i ] for a in ( 0, 1 ) for b in ( 0, 1 ) ) ]; E = [ q for t in ed for q in t ]
		for hh in { l[ 0 ] for l in lights }: # each way of driving
			sg = 1 if math.cos( math.radians( hh - a ) ) > 0 else -1; al = lambda v: - v * sg # metres on along the way
			for q in L:
				if any( q is t for t in E ) or q[ 'len' ] < 2.4 or q[ 'len' ] > 22 or q[ 'dash' ]: continue
				P = [ l for lh, l in lights if lh == hh ]; ok = [ l for l in P if -13 < al( q[ 'v' ] ) - al( - l[ 0 ] * s + l[ 1 ] * c ) < 1.5 and -4.5 < ( l[ 0 ] * c + l[ 1 ] * s ) * sg - ( q[ 'u' ] * sg - q[ 'len' ] / 2 ) < q[ 'len' ] + 6 ]
				r_ = math.radians( q[ 'h' ] ); on = [ M[ int( np.clip( q[ 'px' ][ 1 ] + 10 * ( t * q[ 'len' ] * math.sin( r_ ) + b * math.cos( r_ ) ), 0, S - 1 ) ), int( np.clip( q[ 'px' ][ 0 ] + 10 * ( t * q[ 'len' ] * math.cos( r_ ) - b * math.sin( r_ ) ), 0, S - 1 ) ) ] > 0 for t in ( -.4, 0, .4 ) for b in ( -3.5, 0, 3.5 ) ]
				if sum( on ) < 7: continue # (an edge line along the kerb is none)
				# nothing to stop for within 9 m ahead = no stop line
				ahead = [ o[ 'm' ] for o in Z ] + [ t[ 'm' ] for t in E ]; near = [ m for m in ahead if .8 < al( - m[ 0 ] * s + m[ 1 ] * c ) - al( q[ 'v' ] ) < 11 and abs( m[ 0 ] * c + m[ 1 ] * s - q[ 'u' ] ) < 11 ]
				if q[ 'len' ] < 4.2 and not near: continue
				if ok and not any( math.dist( q[ 'm' ], t[ 'm' ] ) < 2 for t in st ): st.append( dict( q, way = hh, near = len( near ) ) )
	pick = lambda q: { k: ( [ round( v, 2 ) for v in q[ k ] ] if k == 'm' else round( q[ k ], 2 ) ) for k in ( 'm', 'h', 'len', 'w', 'dash', 'duty', 's', 'way' ) if k in q }
	keep = [] # of rows one behind the other for one lane the one nearest the light's crossing... the stronger
	for q in sorted( st, key = lambda q: - ( q[ 'len' ] * min( q[ 's' ], .2 ) * ( 1.6 if q[ 'near' ] else 1 ) ) ):
		if all( q[ 'way' ] != o[ 'way' ] or abs( q[ 'u' ] - o[ 'u' ] ) > ( q[ 'len' ] + o[ 'len' ] ) / 2 - .8 for o in keep ): keep.append( q )
	return [ pick( q ) for q in keep ], [ [ pick( q ) for q in t ] for t in ed ]
def bare( x, z ): return road( x, z, 1 )
def dashed( p, x, z, c, h, L ): # two dashed rows across the road near c (heading h is the walk's), or None
	U, V = ( c[ 0 ] - x + H ) * 10, ( c[ 1 ] - z + H ) * 10; lx, ly = int( max( 30, L * 5 + 5 ) ), 85; xs = np.arange( 2 * lx + 1 ); best = None
	if not ( 40 < U < S - 40 and 40 < V < S - 40 ): return None
	for e in range( -14, 15, 2 ):
		A = cv2.blur( np.clip( patch( p, U, V, h + e, lx, ly ), -.1, .3 ), ( 3, 4 ) ); W = np.array( [ abs( ( ( A - A.mean( 1, keepdims = True ) ) * np.exp( -2j * np.pi * xs / P ) ).mean( 1 ) ) * 2 for P in np.arange( 9.4, 13.6, .3 ) ] ); r = W.max( 0 ); r = r - .7 * np.maximum( np.roll( r, 9 ), np.roll( r, -9 ) ) # (a zebra's stripes go on for metres, a row of dashes does not)
		for a in range( 10, 2 * ly - 36 ):
			b = a + 24 + int( r[ a + 24:min( 2 * ly - 9, a + 65 ) ].argmax() ); v = min( r[ a ], r[ b ] )
			if best is None or v > best[ 0 ]: best = ( float( v ), e, a, b, float( np.arange( 9.4, 13.6, .3 )[ W[ :, a ].argmax() ] ) )
	if not best or best[ 0 ] < .042: return None
	A = cv2.blur( np.clip( patch( p, U, V, h + best[ 1 ], lx, ly ), -.1, .3 ), ( 3, 4 ) )[ best[ 2 ] + 8:best[ 3 ] - 7 ].mean( 0 )
	if max( abs( ( ( A - A.mean() ) * np.exp( -2j * np.pi * xs / P ) ).mean() ) * 2 for P in np.arange( 8.8, 12.4, .3 ) ) > .45 * best[ 0 ]: return None # (stripes all the way between them: a zebra)
	v, e, a, b, P = best; t = math.radians( h + e ); f = lambda y: [ round( c[ 0 ] - math.sin( t ) * ( y - ly ) / 10, 2 ), round( c[ 1 ] + math.cos( t ) * ( y - ly ) / 10, 2 ) ]; return [ dict( m = f( y ), h = round( h + e, 1 ), len = round( L, 1 ), w = .4, dash = round( P / 10, 2 ), s = round( v, 3 ) ) for y in ( a, b ) ]
def before( p, x, z, box, M ): # stop lines on either side of a crossing ( centre, along the walk, along the way, half sizes ): the one thin bar across the lanes that come towards it
	m, u, v, a, b = box; h = math.degrees( math.atan2( u[ 1 ], u[ 0 ] ) ); lx, ly = int( a * 10 + 15 ), int( b * 10 + 105 ); U, V = ( m[ 0 ] - x + H ) * 10, ( m[ 1 ] - z + H ) * 10; out = []; best = {}
	for e in ( -4, -2, 0, 2, 4 ):
		A = np.clip( patch( p, U, V, h + e, lx, ly ), -.1, .3 ); R = patch( M.astype( np.float32 ), U, V, h + e, lx, ly ) > .5; A = A * R; T = cv2.blur( A, ( 3, 4 ) ); F = np.clip( T - np.maximum( np.maximum( np.roll( T, 8, 0 ), np.roll( T, -8, 0 ) ), 0 ), 0, .3 ); G = cv2.blur( F, ( 27, 1 ) )
		for side in ( -1, 1 ):
			lo, hi = b * 10 + 21, b * 10 + 92; rows_ = range( int( ly + lo ), int( min( ly + hi, 2 * ly - 5 ) ) ) if side > 0 else range( int( max( 5, ly - hi ) ), int( ly - lo ) ); w = G[ rows_.start:rows_.stop, 13:-13 ]
			if not w.size: continue
			i, j = np.unravel_index( int( w.argmax() ), w.shape ); s_ = float( w[ i, j ] )
			if s_ > best.get( side, ( 0, ) )[ 0 ]: best[ side ] = ( s_, e, rows_.start + i, 13 + j, F, R )
	for side, ( s_, e, r_, c_, F, R ) in best.items():
		if s_ < .05: continue
		line = F[ max( 0, r_ - 2 ):r_ + 3 ].max( 0 ); on = line > .4 * np.percentile( line[ max( 0, c_ - 13 ):c_ + 14 ], 80 ); x0, x1 = run( on, c_, 9 ); n = x1 - x0 + 1; l = line[ x0:x1 + 1 ]
		if n < 26: continue
		f = l - l.mean(); xs = np.arange( n ); amp = max( abs( ( f * np.exp( -2j * np.pi * xs / P ) ).mean() ) * 2 for P in np.arange( 6.4, 13.6, .3 ) ); hi = np.percentile( l, 85 )
		if hi < .085 or ( l > .4 * hi ).mean() < .62 or amp > .3 * hi: continue # (short dashes: the edge of a crossing for bicycles)
		mid = ( x0 + x1 ) / 2 - lx; al = r_ - ly; t = math.radians( h + e ); q = ( m[ 0 ] + ( mid * math.cos( t ) - al * math.sin( t ) ) / 10, m[ 1 ] + ( mid * math.sin( t ) + al * math.cos( t ) ) / 10 )
		# he who comes from that side drives on the right: the bar lies right of the road's middle, or the road is one way (islands)
		row = R[ r_ ]; k0, k1 = run( row, c_, 3 ) if row[ c_ ] else ( x0, x1 ); mid_road = ( k0 + k1 ) / 2 - lx; right = mid * side # (side +1: below, he drives up, his right is +)
		if ( k1 - k0 ) > 105 and ( mid - mid_road ) * side < -8 and n < .7 * ( k1 - k0 ): continue
		out.append( dict( m = [ round( q[ 0 ], 2 ), round( q[ 1 ], 2 ) ], h = round( h + e, 1 ), len = round( n / 10, 1 ), w = .4, dash = 0, s = round( float( hi ), 3 ), by = 1 ) )
	return out
def white( im, x, z, o ): # the stripes themselves against what lies between them, in the photo's own light: ( how much lighter, share of them that is )
	g = im.min( 2 ).astype( np.float32 ); lx = int( o[ 'n' ] * o[ 'P' ] * 5 ); ly = max( 4, int( o[ 'L' ] * 5 ) - 3 ); A = patch( g, ( o[ 'm' ][ 0 ] - x + H ) * 10, ( o[ 'm' ][ 1 ] - z + H ) * 10, o[ 'h' ], lx, ly, o[ 'k' ] ); c = np.cos( 2 * np.pi * ( np.arange( 2 * lx + 1 ) - lx ) / ( o[ 'P' ] * 10 ) + ( 0 if o[ 'n' ] % 2 else np.pi ) )
	hi, lo = A[ :, c > .6 ], np.median( A[ :, c < -.6 ] ); return float( np.median( hi ) - lo ), float( np.mean( hi > lo + 11 ) ), float( lo )
def real( im, x, z, o, M ):
	c, share, lo = white( im, x, z, o ); u = walk( o ); near = 0
	if c < ( 14 if lo > 80 else 9 ) or share < ( .55 if o[ 'n' ] > 5 else .6 ): return False
	for s, e in zip( ( -1, 1 ), ends( o ) ): near += any( not M[ int( np.clip( ( e[ 1 ] + s * u[ 1 ] * d - z + H ) * 10, 0, S - 1 ) ), int( np.clip( ( e[ 0 ] + s * u[ 0 ] * d - x + H ) * 10, 0, S - 1 ) ) ] for d in ( .6, 1.2, 1.8, 2.4 ) )
	return near > 0 or o[ 'n' ] > 7 # (a short one in the middle of the asphalt: arrows, a car's roof)
def one( j ): x, z = j[ 'c' ]; p, im = paintmap( x, z ); M = bare( x, z ); Z = tidy( zebras( p, x, z ), j, M ); Z = [ o for o in Z if real( im, x, z, o, M ) ]; st, ed = lines( p, j, Z, M ); return j[ 'name' ], dict( z = Z, s = st, d = ed )
if __name__ == '__main__':
	J = junctions(); cmd = sys.argv[ 1 ]
	if cmd == 'show':
		T = []
		for n in sys.argv[ 3: ]:
			x, z = J[ n ][ 'c' ]; im = Sh.ortho( x, z, H ); r = ( json.load( open( '.cache/sig/paint.json' ) ) if os.environ.get( 'READ' ) else { n: one( J[ n ] )[ 1 ] } )[ n ]; b = im.copy()
			for o in r[ 'z' ]:
				for q in stripes( o ): cv2.fillPoly( b, [ np.int32( [ ( ( a - x + H ) * 10, ( c - z + H ) * 10 ) for a, c in q ] ) ], ( 255, 0, 255 ) )
				cv2.putText( b, '%.2f %.2f' % ( o[ 's' ], o[ 'sharp' ] ), ( int( ( o[ 'm' ][ 0 ] - x + H ) * 10 ), int( ( o[ 'm' ][ 1 ] - z + H ) * 10 ) ), 0, .5, ( 0, 255, 255 ), 1 )
			for q, col in [ ( q, ( 0, 220, 0 ) ) for q in r[ 's' ] ] + [ ( q, ( 0, 160, 255 ) ) for t in r[ 'd' ] for q in t ]: t = math.radians( q[ 'h' ] ); u = ( q[ 'm' ][ 0 ] - x + H ) * 10; v = ( q[ 'm' ][ 1 ] - z + H ) * 10; k = q[ 'len' ] * 5; cv2.line( b, ( int( u - k * math.cos( t ) ), int( v - k * math.sin( t ) ) ), ( int( u + k * math.cos( t ) ), int( v + k * math.sin( t ) ) ), col, 3 ); cv2.putText( b, '%.1f' % q[ 'dash' ], ( int( u ), int( v ) - 6 ), 0, .5, col, 1 )
			T.append( cv2.resize( np.hstack( [ im, b ] ), None, fx = .75, fy = .75, interpolation = 3 ) )
		cv2.imwrite( sys.argv[ 2 ], np.vstack( T ), [ 1, 80 ] )
	OUT = '.cache/sig/paint.json'
	if cmd == 'find':
		N = sys.argv[ 2: ] or list( J ); R = json.load( open( OUT ) ) if os.path.exists( OUT ) and sys.argv[ 2: ] else {}; cv2.setNumThreads( 1 )
		with mp.Pool( 2, maxtasksperchild = 8 ) as pool:
			for i, ( n, r ) in enumerate( pool.imap_unordered( one, sorted( ( J[ n ] for n in N ), key = lambda j: ( j[ 'c' ][ 0 ] // 1000, j[ 'c' ][ 1 ] // 1000 ) ) ) ):
				R[ n ] = json.loads( json.dumps( r, default = float ) )
				if i % 50 == 0: print( i, n, flush = True ); json.dump( R, open( OUT, 'w' ) )
		json.dump( R, open( OUT, 'w' ) ); print( len( R ), 'junctions', sum( len( r[ 'z' ] ) for r in R.values() ), 'zebras', sum( len( r[ 's' ] ) for r in R.values() ), 'stop lines', sum( len( r[ 'd' ] ) for r in R.values() ), 'dashed crossings' )
