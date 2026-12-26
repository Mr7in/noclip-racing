# Streets in town by the rule (Martin, 26 Dec 2026: "in town the edge line is still missing, and the dashed line in the middle or between
# the lanes"). road-classes.md, "Class S by the rule". plan-paint.py runs this with TOWN=1 instead of its own reading of the photo.
#
# The old reading (detect.py) took a line only where single windows passed fixed thresholds, so a street's paint came out as fragments: a lane
# line for 40 m, nothing for 80, an edge on one side. Here the photo's row profile (how much every row across the street stands out of the
# asphalt, over 30 m) is kept for the whole street, and a painted line is the best PATH through it along the street: weak and hidden
# stretches (cars, tree crowns, a deck above) cost little, so one painted line is one path. Then the class lays what a street of
# its kind has, and the paths say where: an edge line each side, a centre line on a two-way street, lane lines between lanes.
import math, collections
import numpy as np, cv2
import detect as D, strip as ST

PX = 0.1; STEP = 5; WIN = 30
def _nbmed( a, k ):
	"""running median over +-k rows (axis 0)"""
	p = np.pad( a, ( ( k, k ), ( 0, 0 ) ), 'edge' ); return np.median( np.lib.stride_tricks.sliding_window_view( p, 2 * k + 1, axis = 0 ), axis = -1 )

def profile( G, K, M, hL, hR, hid ):
	"""Z (rows x stations): how far the row stands out, in units of the street's own noise; seen: share of the window the photo shows; plus the thin
	response and its mask for reading a line's pattern"""
	H, W = G.shape; half = ( H - 1 ) / 2 * PX; v = half - np.arange( H ) * PX; g = G.astype( np.float32 )
	bg = cv2.blur( cv2.morphologyEx( G, cv2.MORPH_OPEN, np.ones( ( 9, 9 ), np.uint8 ) ), ( 41, 41 ) ).astype( np.float32 ) + 20
	op = cv2.morphologyEx( G, cv2.MORPH_OPEN, np.ones( ( 5, 1 ), np.uint8 ) )
	thin = np.minimum( ( g - op ) / bg, 0.5 )
	ok = ( K > 0 ) & ( v[ :, None ] <= ( hL + 0.9 )[ None, : ] ) & ( v[ :, None ] >= -( hR + 0.9 )[ None, : ] )
	if M is not None: # off the carriageway of the base map there is grass, kerb and pavement: nothing is read there
		has = M.any( 0 ); ok &= np.where( has[ None, : ], cv2.erode( M, np.ones( ( 3, 3 ), np.uint8 ) ) > 0, True )
	opc = cv2.morphologyEx( G, cv2.MORPH_OPEN, cv2.getStructuringElement( cv2.MORPH_ELLIPSE, ( 13, 13 ) ) ).astype( np.int16 ); cl = cv2.morphologyEx( G, cv2.MORPH_CLOSE, cv2.getStructuringElement( cv2.MORPH_ELLIPSE, ( 13, 13 ) ) ).astype( np.int16 ); asph = cv2.medianBlur( G, 61 ).astype( np.int16 )
	odd = ( ( ( opc - asph ) > 26 ) | ( ( asph - cl ) > 26 ) ) & ok; odd = cv2.morphologyEx( odd.astype( np.uint8 ), cv2.MORPH_OPEN, np.ones( ( 9, 9 ), np.uint8 ) )
	n, lab, st, _ = cv2.connectedComponentsWithStats( odd, 8 ); a = st[ :, 4 ] * PX * PX; good = ( a >= 2.5 ) & ( a <= 60 ) & ( st[ :, 3 ] * PX <= 3.6 ) & ( st[ :, 2 ] * PX <= 22 ); good[ 0 ] = False
	car = cv2.dilate( good[ lab ].astype( np.uint8 ), np.ones( ( 9, 13 ), np.uint8 ) ) > 0
	# zebras: stripes along the street, lines of their own to a row profile
	br = ( g - cv2.morphologyEx( G, cv2.MORPH_OPEN, np.ones( ( 9, 1 ), np.uint8 ) ) ) / bg; br[ ~ok ] = 0
	zb = D.zebras( br, thin, ok, v ); see = ok & ~car
	for z in zb: see[ :, max( 0, int( z[ 0 ] / PX ) - 10 ):int( z[ 1 ] / PX ) + 10 ] = False
	hc = np.repeat( hid, 10 )[ :W ]; hc = np.pad( hc, ( 0, W - len( hc ) ), 'edge' ); see &= ~hc[ None, : ]
	thin[ ~see ] = 0
	cs = np.cumsum( np.pad( thin, ( ( 0, 0 ), ( 1, 0 ) ) ), 1, dtype = np.float64 ); cn = np.cumsum( np.pad( see, ( ( 0, 0 ), ( 1, 0 ) ) ), 1 )
	c = np.arange( 0, ( W - 1 ) * PX + 1e-6, STEP ); a_ = np.clip( ( ( c - WIN / 2 ) / PX ).astype( int ), 0, W ); b_ = np.clip( ( ( c + WIN / 2 ) / PX ).astype( int ), 0, W )
	nn = ( cn[ :, b_ ] - cn[ :, a_ ] ).astype( float ); seen = nn / np.maximum( b_ - a_, 1 )[ None, : ]
	P = np.where( seen > 0.2, ( cs[ :, b_ ] - cs[ :, a_ ] ) / np.maximum( nn, 1 ), 0 )
	P = ( np.roll( P, 1, 0 ) + 2 * P + np.roll( P, -1, 0 ) ) / 4
	C = P - _nbmed( P, 9 ); C[ seen <= 0.2 ] = 0
	m = seen > 0.2; sg = max( 0.006, 1.48 * float( np.median( np.abs( C[ m ] ) ) ) ) if m.any() else 1.0
	return C / sg, seen, thin, see, v, c

def paths( Z, seen, v, n = 14, bias = 2.6, smin = 14.0 ):
	"""the best paths along the street, one after another: [ dict( k0, k1, r (row per station), z (mean strength), score ) ]"""
	H, Kn = Z.shape; g = np.where( seen > 0.2, np.minimum( Z, 7.0 ) - bias, -0.15 ); out = []; used = np.zeros( Z.shape, bool )
	MV = 3 # rows a step: 0.3 m in 5 m
	for _ in range( n ):
		gg = np.where( used, -50.0, g ); S = np.full( ( H, Kn ), -1e9 ); B = np.zeros( ( H, Kn ), np.int16 ); S[ :, 0 ] = gg[ :, 0 ]; B[ :, 0 ] = 99
		for k in range( 1, Kn ):
			p = np.pad( S[ :, k - 1 ], MV, constant_values = -1e9 ); W_ = np.stack( [ p[ MV + d:MV + d + H ] - 0.7 * abs( d ) for d in range( -MV, MV + 1 ) ] ); j = W_.argmax( 0 ); w = W_[ j, np.arange( H ) ]
			new = w <= 0; S[ :, k ] = gg[ :, k ] + np.where( new, 0, w ); B[ :, k ] = np.where( new, 99, j - MV )
		i, k = np.unravel_index( int( S.argmax() ), S.shape ); sc = float( S[ i, k ] )
		if sc < smin: break
		r = []; k1 = k
		while True:
			r.append( i ); b = B[ i, k ]
			if b == 99: break
			i += int( b ); k -= 1
		r = np.array( r[ ::-1 ] ); k0 = k; ks = np.arange( k0, k1 + 1 ); m = seen[ r, ks ] > 0.2
		for a, q in zip( ks, r ): used[ max( 0, q - 4 ):q + 5, a ] = True
		out.append( dict( k0 = int( k0 ), k1 = int( k1 ), v = v[ r ], z = float( np.mean( np.minimum( Z[ r[ m ], ks[ m ] ], 12 ) ) ) if m.any() else 0.0, score = sc, vis = float( m.mean() ) ) )
	return out

PAT = ( ( 1.0, 4.0 ), ( 1.0, 2.0 ), ( 3.0, 4.0 ), ( 2.0, 6.0 ), ( 3.0, 6.0 ), ( 2.0, 8.0 ), ( 3.0, 9.0 ), ( 3.0, 12.0 ), ( 9.0, 12.0 ), ( 4.0, 12.0 ) )
def pattern( thin, see, v, uu, vv ):
	"""per metre of the line: 1 solid, 0 dashed (-1 unseen); and the line's own dash ( on, period, phase in u ) or None"""
	H, W = thin.shape; cu = np.arange( int( uu[ 0 ] / PX ), min( W, int( uu[ -1 ] / PX ) + 1 ) ); r = np.clip( np.round( ( v[ 0 ] - np.interp( cu * PX, uu, vv ) ) / PX ).astype( int ), 3, H - 4 )
	val = np.max( [ thin[ r + d, cu ] for d in ( -2, -1, 0, 1, 2 ) ], 0 ); vs = see[ r, cu ]
	if vs.sum() < 60: return np.full( len( uu ), -1 ), None
	top = float( np.percentile( val[ vs ], 92 ) ); on = val > max( 0.05, 0.42 * top ); on = np.convolve( on, np.ones( 5 ), 'same' ) >= 3
	w = 201; k = np.ones( w ); nv = np.convolve( np.pad( vs.astype( float ), 100, 'edge' ), k, 'valid' ); du = np.convolve( np.pad( ( on & vs ).astype( float ), 100, 'edge' ), k, 'valid' ) / np.maximum( nv, 1 )
	st = np.where( nv < 40, -1, ( du > 0.72 ).astype( int ) ); st = st[ np.clip( ( ( uu - uu[ 0 ] ) / PX ).astype( int ), 0, len( st ) - 1 ) ]
	# the dash: each candidate slid over the seen, not solid part
	m = vs & ( np.repeat( st, 10 )[ :len( vs ) ] != 1 if len( st ) * 10 >= len( vs ) else np.pad( np.repeat( st, 10 ), ( 0, len( vs ) - len( st ) * 10 ), 'edge' ) != 1 ); best = None
	if m.sum() > 150:
		x = np.where( m, np.minimum( val, top ) / ( top + 1e-6 ), 0 ); mf = m.astype( float ); mu = x.sum() / mf.sum(); sd = math.sqrt( max( 1e-6, ( ( x - mu ) ** 2 * mf ).sum() / mf.sum() ) )
		# read in stretches of 80 m: a street's metres and the painter's drift apart by a dash over a few hundred
		nw = max( 1, int( round( len( cu ) / 800 ) ) ); ed = np.linspace( 0, len( cu ), nw + 1 ).astype( int )
		for o, p in PAT:
			pn = int( p / PX ); on_n = int( o / PX ); T_ = 0.0; ph = []
			for w0, w1 in zip( ed[ :-1 ], ed[ 1: ] ):
				idx = cu[ w0:w1 ] % pn; X = np.bincount( idx, ( x[ w0:w1 ] - mu ) * mf[ w0:w1 ], pn ); N = np.bincount( idx, mf[ w0:w1 ], pn )
				X2 = np.r_[ X, X ]; N2 = np.r_[ N, N ]; cx = np.r_[ 0, np.cumsum( X2 ) ]; cn = np.r_[ 0, np.cumsum( N2 ) ]; so = cx[ on_n:on_n + pn ] - cx[ :pn ]; no = cn[ on_n:on_n + pn ] - cn[ :pn ]; sf = X.sum() - so; nf = N.sum() - no
				d = so / np.maximum( no, 1 ) - sf / np.maximum( nf, 1 ); t = d * np.sqrt( np.maximum( no * nf, 0 ) ) / sd; j = int( t.argmax() ); T_ += float( t[ j ] ); ph.append( ( ( w0 + w1 ) / 2 * PX + uu[ 0 ], j * PX if N.sum() > 200 else None ) )
			T_ = T_ / mf.sum()
			if best is None or T_ > best[ 0 ]: best = ( T_, o, p, ph )
	return st, best

NB = {}
def neighbours( E, q, nrm, hw, ci, lv ):
	"""left and right: how far this carriageway reaches before the next one that runs beside it begins (inf where none does), and whether they touch"""
	from scipy.spatial import cKDTree
	if not NB:
		X, T, H, C_, V = [], [], [], [], []
		for cj in range( len( E[ 'CHAINS' ] ) ):
			ax = E[ 'chain_axis' ]( cj ); X.append( ax[ 'q' ] ); T.append( ax[ 't' ] ); H.append( ax[ 'hw' ] ); C_.append( np.full( len( ax[ 'q' ] ), cj ) ); ty = [ E[ 'P' ][ pi ][ 'type' ] for pi, r in E[ 'CHAINS' ][ cj ] ]; V.append( np.array( [ ty[ k ] for k in ax[ 'pk' ] ] ) )
		NB.update( X = np.vstack( X ), T = np.vstack( T ), H = np.concatenate( H ), C = np.concatenate( C_ ), V = np.concatenate( V ) ); NB[ 't' ] = cKDTree( NB[ 'X' ] )
	n = len( q ); lim = np.full( ( 2, n ), np.inf ); tg = np.stack( [ -nrm[ :, 1 ], nrm[ :, 0 ] ], 1 )
	for i in range( 0, n, 2 ):
		nb = np.array( NB[ 't' ].query_ball_point( q[ i ], 24.0 ), int ); nb = nb[ ( NB[ 'C' ][ nb ] != ci ) & ( NB[ 'V' ][ nb ] == lv[ i ] ) ]
		if not len( nb ): continue
		g = NB[ 'X' ][ nb ] - q[ i ]; d = g @ nrm[ i ]; m = ( np.abs( g @ tg[ i ] ) < 1.2 ) & ( np.abs( NB[ 'T' ][ nb ] @ tg[ i ] ) > 0.94 ) & ( np.abs( d ) > 2.5 )
		for s, sg in ( ( 0, 1 ), ( 1, -1 ) ):
			k = m & ( sg * d > 0 )
			if k.any(): j = np.argmin( np.where( k, np.abs( d ), 99 ) ); lim[ s, i ] = abs( d[ j ] ) * hw[ i ] / ( hw[ i ] + NB[ 'H' ][ nb[ j ] ] ) if hw[ i ] + NB[ 'H' ][ nb[ j ] ] > abs( d[ j ] ) - 0.6 else abs( d[ j ] ) - NB[ 'H' ][ nb[ j ] ]
	lim[ :, 1::2 ] = lim[ :, 0:n - n % 2:2 ][ :, :lim[ :, 1::2 ].shape[ 1 ] ]; return lim

def street( E, res, full, ch, ci, hid ):
	"""the lines of the town pieces of one chain. E: plan-paint.py's globals"""
	P = E[ 'P' ]; at = E[ 'at' ]; q = full[ 'q' ]; n = len( q ); pk = full[ 'pk' ]; pcs = [ P[ pi ] for pi, r in ch ]; rev = np.array( [ bool( ch[ k ][ 1 ] ) for k in pk ] )
	town = np.array( [ pcs[ k ].get( 'town', 0 ) for k in pk ] ); one = np.array( [ bool( pcs[ k ][ 'oneway' ] ) for k in pk ] ); lv = np.array( [ pcs[ k ][ 'type' ] if pcs[ k ][ 'type' ] in ( 1, 2 ) else 0 for k in pk ] )
	if not town.any(): return
	kind = min( p[ 'kind' ] for p in pcs ); hwp = full[ 'hw' ].astype( float ); bd = [ 0 ] + [ i for i in range( 1, n ) if ( town[ i ] > 0 ) != ( town[ i - 1 ] > 0 ) or one[ i ] != one[ i - 1 ] ] + [ n ]
	for a, b in zip( bd[ :-1 ], bd[ 1: ] ):
		if not town[ a ] or b - a < 10: continue
		for a0 in range( a, b, 2400 ): # a long street in parts: the strips stay small. Paths of two parts meet in join()
			b0 = min( b, a0 + 2400 )
			if b - b0 < 300: b0 = b
			_run( E, res, full, ch, ci, hid, a0, b0, pcs, pk, rev, town, bool( one[ a ] ), lv, kind, hwp )
			if b0 == b: break

def _inside( polys, pt, R = 5.0 ):
	x0 = pt.min( 0 ) - 1; x1 = pt.max( 0 ) + 1; w, h = ( ( x1 - x0 ) * R ).astype( int ) + 1
	if w * h > 1.6e8: R = R * math.sqrt( 1.6e8 / ( w * h ) ); w, h = ( ( x1 - x0 ) * R ).astype( int ) + 1
	m = np.zeros( ( h, w ), np.uint8 )
	for p in polys:
		if ( p.max( 0 ) < x0 ).any() or ( p.min( 0 ) > x1 ).any(): continue
		cv2.fillPoly( m, [ np.round( ( p - x0 ) * R ).astype( np.int32 ) ], 1 )
	i = ( ( pt - x0 ) * R ).astype( int ); return m[ i[ :, 1 ], i[ :, 0 ] ] > 0

def _smooth( x, k ):
	k = min( k, ( len( x ) - 1 ) // 2 ); return np.convolve( np.pad( x, k, 'edge' ), np.ones( 2 * k + 1 ) / ( 2 * k + 1 ), 'valid' ) if k > 0 else np.asarray( x, float )

def _run( E, res, full, ch, ci, hid, a, b, pcs, pk, rev, town, one, lv, kind, hwp ):
	at = E[ 'at' ]; q = full[ 'q' ][ a:b ]; Lr = b - a; hw = hwp[ a:b ]; ax = dict( q = q, n = full[ 'n' ][ a:b ] ); u1 = np.arange( Lr, dtype = float )
	marked = town[ a:b ] == 1; T = []; kerb = None; hidr = hid[ a:b ]; lim = neighbours( E, q, ax[ 'n' ], hw, ci, np.array( [ pcs[ k ][ 'type' ] for k in pk[ a:b ] ] ) ); ar = E[ 'areas_near' ]( q )
	# The carriageway to each side of the axis: the map's half width, more where the base map's own carriageway is wider for 80 m and
	# more (Laagna tee's third lanes: OSM's lanes x 3.4 m), never past the middle between two carriageways that touch
	half = 15.0; HS = np.stack( [ hw, hw ] )
	if ar:
		vv_ = np.arange( 0, half, 0.25 ); uu_ = np.arange( 0, Lr, 2 ); kerb = np.zeros( ( 2, Lr ) )
		for s, sg in ( ( 0, 1.0 ), ( 1, -1.0 ) ):
			pt = q[ uu_ ][ :, None ] + ax[ 'n' ][ uu_ ][ :, None ] * ( sg * vv_ )[ None, :, None ]; ins = _inside( ar, pt.reshape( -1, 2 ) ).reshape( len( uu_ ), len( vv_ ) )
			kerb[ s ] = np.interp( u1, uu_, np.where( ( ~ins ).any( 1 ), ( ~ins ).argmax( 1 ), len( vv_ ) ) * 0.25 )
		for s in ( 0, 1 ):
			k_ = min( 40, ( Lr - 1 ) // 2 ); r = kerb[ s ]
			if k_ > 5:
				sw = np.lib.stride_tricks.sliding_window_view; r = sw( np.pad( r, k_, 'edge' ), 2 * k_ + 1 ).min( 1 ); r = sw( np.pad( r, k_, 'edge' ), 2 * k_ + 1 ).max( 1 ) # bays and mouths under 80 m are no lane
				HS[ s ] = np.where( r > hw + 0.9, np.minimum( r, half - 1.5 ), hw )
	tch = lim < HS + 0.3; HS = np.where( np.isfinite( lim ), np.minimum( HS, lim ), HS ); HS = np.maximum( HS, np.minimum( hw, 2.0 ) ); HS = np.stack( [ _smooth( h, 12 ) for h in HS ] ); half = min( 15.0, float( HS.max() ) + 2.2 )
	hs = lambda uu, vv: np.where( vv > 0, HS[ 0 ][ uu ], HS[ 1 ][ uu ] )
	if E[ 'have_photo' ]( q ):
		if E[ 'ORTHO' ] is None: E[ 'ORTHO' ] = ST.Ortho( E[ 'OF' ], keep = 3 )
		G, S_, K, M = ST.unroll( E[ 'ORTHO' ], q, half, ar if ar else None ); W = G.shape[ 1 ]
		hc_ = [ np.interp( np.arange( W ) * PX, u1, h + 0.9 * tc ) for h, tc in zip( HS, tch ) ]; Z, seen, thin, see, v, cc = profile( G, K, M, hc_[ 0 ], hc_[ 1 ], hidr )
		for t in paths( Z, seen, v ):
			uu = np.arange( cc[ t[ 'k0' ] ], min( Lr - 1, cc[ t[ 'k1' ] ] ) + 1e-6, 1.0 )
			if len( uu ) < 15: continue
			t[ 'u0' ] = int( uu[ 0 ] ); t[ 'u1' ] = int( uu[ -1 ] ); t[ 'uu' ] = uu.astype( int ); t[ 'vv' ] = _smooth( np.interp( uu, cc[ t[ 'k0' ]:t[ 'k1' ] + 1 ], t[ 'v' ] ), 10 ); t[ 'rel' ] = float( np.median( np.abs( t[ 'vv' ] ) - hs( t[ 'uu' ], t[ 'vv' ] ) ) )
			t[ 'st' ], t[ 'dash' ] = pattern( thin, see, v, uu, t[ 'vv' ] ); s_ = t[ 'st' ]; t[ 'solid' ] = float( ( s_ == 1 ).sum() / max( 1, ( s_ >= 0 ).sum() ) ); T.append( t )
	# how far out an edge line may lie: inside the carriageway the game draws
	reach = HS - 0.3
	if kerb is not None:
		kk = np.where( kerb < 1.0, HS, kerb )
		for s in ( 0, 1 ):
			r = kk[ s ]; w_ = min( 6, ( Lr - 1 ) // 2 ); r = np.min( np.lib.stride_tricks.sliding_window_view( np.pad( r, w_, 'edge' ), 2 * w_ + 1 ), 1 ) if w_ else r
			reach[ s ] = np.where( tch[ s ], HS[ s ] + 1.6, np.clip( r, HS[ s ] - 0.8, HS[ s ] + 1.2 ) - 0.25 )
		reach = np.stack( [ _smooth( np.minimum( r, _smooth( r, 15 ) + 0.1 ), 8 ) for r in reach ] )
	rule = [ E[ 'lane_lines' ]( dict( p, wide = 0, mark = 1 ) ) for p in pcs ]; sgn = np.where( rev[ a:b ], -1.0, 1.0 ); pkr = pk[ a:b ]
	# ---- edges ----
	edgeT = { 1: [], -1: [] }; inner = []
	for t in T: # one path can be an edge line here and a lane line there (the map's axis steps sideways where its ways change): told apart metre by metre
		uu, vv = t[ 'uu' ], t[ 'vv' ]; rel = np.abs( vv ) - hs( uu, vv ); tc = np.where( vv > 0, tch[ 0 ][ uu ], tch[ 1 ][ uu ] ); ro = np.where( rel > np.where( tc, 1.9, 0.9 ), 2, ( rel > np.where( tc, -1.7, -1.4 ) ).astype( int ) )
		ro = np.round( np.median( np.lib.stride_tricks.sliding_window_view( np.pad( ro, 12, 'edge' ), 25 ), 1 ) ).astype( int )
		for x0, x1 in zip( np.r_[ 0, np.flatnonzero( np.diff( ro ) ) + 1 ], np.r_[ np.flatnonzero( np.diff( ro ) ) + 1, len( ro ) ] ):
			if x1 - x0 < 15 or ro[ x0 ] == 2: continue
			p = dict( t, uu = uu[ x0:x1 ], vv = vv[ x0:x1 ], st = t[ 'st' ][ x0:x1 ], u0 = int( uu[ x0 ] ), u1 = int( uu[ x1 - 1 ] ), score = t[ 'score' ] * ( x1 - x0 ) / len( uu ) )
			if ro[ x0 ] == 0: inner.append( p )
			elif t[ 'z' ] >= 3.4: edgeT[ 1 if np.median( p[ 'vv' ] ) > 0 else -1 ].append( p )
	stat = res.setdefault( 'stat', [] ); vis = float( ( ~hidr ).mean() )
	SOL = ( 0, 0, 0.0 )
	# ---- is an unmarked street painted? only the photo can say so: a centre line seen along a good part of it ----
	slip = bool( ( town[ a:b ] == 3 ).mean() > 0.5 )
	if not marked.any() and not slip:
		cen = [ t for t in inner if abs( float( np.median( t[ 'vv' ] ) ) ) < 1.6 and t[ 'z' ] >= 4.5 and ( t[ 'solid' ] > 0.6 or t[ 'dash' ] and t[ 'dash' ][ 0 ] > 0.33 ) ]
		cv = sum( t[ 'u1' ] - t[ 'u0' ] for t in cen )
		stat.append( ( 'unmarked', Lr, cv ) )
		if one or cv < 50 or cv < 0.35 * Lr: return
	# ---- inner lines: the clear ones as they are, a weak one only where the class expects a line ----
	exp = np.full( ( Lr, 8 ), np.nan )
	for k in set( pkr.tolist() ):
		for j, ( off, tp ) in enumerate( rule[ k ][ :8 ] ): m = pkr == k; exp[ m, j ] = off * sgn[ m ]
	keep = []
	for t in sorted( inner, key = lambda t: -t[ 'score' ] ):
		d = np.nanmin( np.where( np.isnan( exp[ t[ 'uu' ] ] ), 99, np.abs( exp[ t[ 'uu' ] ] - t[ 'vv' ][ :, None ] ) ), 1 ); near = float( np.median( d ) ) < 0.9
		reg = t[ 'solid' ] > 0.6 or ( t[ 'dash' ] is not None and t[ 'dash' ][ 0 ] > 0.3 ); L_ = t[ 'u1' ] - t[ 'u0' ]
		if not ( near and ( t[ 'z' ] >= 3.3 or reg ) or t[ 'z' ] >= 4.5 and reg and L_ >= 20 ): continue
		# a street's lines are a lane apart; two solid lines 1 .. 2.3 m apart are a painted median
		m = np.ones( len( t[ 'uu' ] ), bool )
		for o in keep:
			ov = np.interp( t[ 'uu' ], o[ 'uu' ], o[ 'vv' ], left = 99, right = 99 ); dd = np.abs( ov - t[ 'vv' ] ); med = o[ 'solid' ] > 0.7 and t[ 'solid' ] > 0.7 and t[ 'z' ] > 5
			m &= dd >= ( 0.9 if med else 2.35 )
		for x0, x1 in D.runs( m ):
			if x1 - x0 >= 18: keep.append( dict( t, uu = t[ 'uu' ][ x0:x1 ], vv = t[ 'vv' ][ x0:x1 ], st = t[ 'st' ][ x0:x1 ], u0 = int( t[ 'uu' ][ x0 ] ), u1 = int( t[ 'uu' ][ x1 - 1 ] ) ) )
	# join what is one line: ends that face each other at the same place across the street
	keep.sort( key = lambda t: t[ 'u0' ] ); chg = True
	while chg:
		chg = False
		for i, t in enumerate( keep ):
			best = None
			for j, o in enumerate( keep ):
				gap = o[ 'u0' ] - t[ 'u1' ]
				if j == i or not 0 < gap <= 260: continue
				dv = abs( o[ 'vv' ][ 0 ] - t[ 'vv' ][ -1 ] )
				if dv > 0.45 + min( 0.8, gap * 0.012 ): continue
				if any( x is not t and x is not o and x[ 'u0' ] < o[ 'u0' ] - 3 and x[ 'u1' ] > t[ 'u1' ] + 3 and min( abs( x[ 'vv' ] - t[ 'vv' ][ -1 ] ) ) < 2.2 for x in keep ): continue
				if best is None or gap < best[ 0 ]: best = ( gap, j )
			if best:
				o = keep[ best[ 1 ] ]; g = np.arange( t[ 'u1' ] + 1, o[ 'u0' ] ); d_ = max( ( t, o ), key = lambda x: x[ 'dash' ][ 0 ] * len( x[ 'uu' ] ) if x[ 'dash' ] else 0 )[ 'dash' ]
				t.update( vv = np.r_[ t[ 'vv' ], np.interp( g, [ t[ 'u1' ], o[ 'u0' ] ], [ t[ 'vv' ][ -1 ], o[ 'vv' ][ 0 ] ] ), o[ 'vv' ] ], st = np.r_[ t[ 'st' ], np.full( len( g ), -1 ), o[ 'st' ] ], uu = np.r_[ t[ 'uu' ], g, o[ 'uu' ] ], u1 = o[ 'u1' ], dash = d_, z = max( t[ 'z' ], o[ 'z' ] ) )
				keep.pop( best[ 1 ] ); chg = True; break
	# a free end runs on to where the street's own end or a junction cuts it (60 m at most), past nothing nearer than a lane
	for t in keep:
		for e in ( 0, 1 ):
			u = t[ 'u1' ] if e else t[ 'u0' ]; vv0 = t[ 'vv' ][ -1 if e else 0 ]; ext = []
			for s in range( 1, 61 ):
				w = u + s if e else u - s
				if not 0 <= w < Lr or abs( vv0 ) > ( HS[ 0 ] if vv0 > 0 else HS[ 1 ] )[ w ] - 1.9: break
				if any( x is not t and x[ 'u0' ] <= w <= x[ 'u1' ] and abs( x[ 'vv' ][ w - x[ 'u0' ] ] - vv0 ) < 2.35 for x in keep ): break
				# only where the class has a line about there too, else the lane may just end
				if np.nanmin( np.r_[ np.abs( exp[ w ] - vv0 ), 99 ] ) > 1.3: break
				ext.append( w )
			if not ext: continue
			x = np.full( len( ext ), vv0 ); st = np.full( len( ext ), -1 )
			if e: t.update( uu = np.r_[ t[ 'uu' ], ext ], vv = np.r_[ t[ 'vv' ], x ], st = np.r_[ t[ 'st' ], st ], u1 = ext[ -1 ] )
			else: t.update( uu = np.r_[ ext[ ::-1 ], t[ 'uu' ] ], vv = np.r_[ x, t[ 'vv' ] ], st = np.r_[ st, t[ 'st' ] ], u0 = ext[ -1 ] )
	# ---- the edge lines ----
	edge = {}
	cvE = { s: sum( t[ 'u1' ] - t[ 'u0' ] for t in edgeT[ s ] ) for s in ( 1, -1 ) }
	k1 = np.array( [ pcs[ k ][ 'kind' ] == 1 for k in pkr ] ); lay_all = bool( k1.mean() > 0.5 and marked.any() and not slip ); stat.append( ( 'edge%d' % ( 1 if lay_all else 2 ), Lr * vis * 2, cvE[ 1 ] + cvE[ -1 ] ) )
	for s in ( 1, -1 ):
		if not lay_all and cvE[ s ] < max( 12 if slip else 30, ( 0.45 if slip else 0.3 ) * Lr * vis ): continue # a smaller street has an edge line only where the photo shows one along it
		r = reach[ 0 if s > 0 else 1 ]; es = np.full( Lr, np.nan )
		for t in sorted( edgeT[ s ], key = lambda t: t[ 'score' ] ): es[ t[ 'uu' ] ] = np.abs( t[ 'vv' ] ) - r[ t[ 'uu' ] ]
		g = ~np.isnan( es ); isph = g.copy(); rel = np.interp( u1, np.flatnonzero( g ), es[ g ] ) if g.any() else np.where( tch[ 0 if s > 0 else 1 ], -1.65, 0.0 )
		e = np.minimum( r + np.minimum( _smooth( rel, 12 ), 0 ), r )
		for i in range( 1, Lr ): e[ i ] = min( e[ i ], e[ i - 1 ] + 0.05 ) # it leaves and comes in no steeper than 1 : 20 (a step of the map's width was a jog in the line)
		for i in range( Lr - 2, -1, -1 ): e[ i ] = min( e[ i ], e[ i + 1 ] + 0.05 )
		edge[ s ] = ( _smooth( e, 12 ), isph )
	if slip and not marked.any() and kind == 2 and len( edge ) < 2: return # a narrow lane with one line along it is a lane with a kerb
	# nothing runs along right beside an edge line (a kerb's shadow, a gutter, the parked cars' row)
	k2 = []
	for t in keep:
		m = np.ones( len( t[ 'uu' ] ), bool )
		for s, ( e, _ ) in edge.items(): m &= s * t[ 'vv' ] < e[ t[ 'uu' ] ] - 2.0
		for x0, x1 in D.runs( m ):
			if x1 - x0 >= 12: k2.append( dict( t, uu = t[ 'uu' ][ x0:x1 ], vv = t[ 'vv' ][ x0:x1 ], st = t[ 'st' ][ x0:x1 ], u0 = int( t[ 'uu' ][ x0 ] ), u1 = int( t[ 'uu' ][ x1 - 1 ] ) ) )
	keep = k2
	if slip and not edge and not keep: return
	# ---- what the class has and the photo did not show ----
	act = [ [] for _ in range( Lr ) ]
	for t in keep:
		for w, x in zip( t[ 'uu' ], t[ 'vv' ] ): act[ w ].append( x )
	add = collections.defaultdict( lambda: np.full( Lr, np.nan ) ); mid = np.zeros( Lr )
	for k in set( pkr.tolist() ):
		if not one:
			c = [ off for off, tp in rule[ k ] if tp in ( 1, 2, 3 ) ]; m = pkr == k; mid[ m ] = ( c[ 0 ] if c else 0.0 ) * sgn[ m ]
	if not one: # the centre line, where none runs: carried on from its neighbours, else the class's place
		has = np.array( [ any( abs( x - mid[ w ] ) < 1.9 for x in act[ w ] ) for w in range( Lr ) ] ); cv_ = np.array( [ min( act[ w ], key = lambda x: abs( x - mid[ w ] ) ) if has[ w ] else np.nan for w in range( Lr ) ] )
		for x0, x1 in D.runs( ~has ):
			if x1 - x0 < 6: continue
			l_ = cv_[ x0 - 1 ] if x0 > 0 else None; r_ = cv_[ x1 ] if x1 < Lr else None
			if l_ is not None and r_ is not None: y = np.linspace( l_, r_, x1 - x0 )
			else:
				y = mid[ x0:x1 ].copy(); t_ = np.minimum( np.arange( x1 - x0 ) / 40.0, 1 ); 
				if l_ is not None: y = l_ + ( y - l_ ) * t_
				if r_ is not None: y = r_ + ( y - r_ ) * t_[ ::-1 ]
			add[ 'c' ][ x0:x1 ] = y
			for w in range( x0, x1 ): act[ w ].append( y[ w - x0 ] )
	# lanes the map knows and no line divides: the widest gap between two lines is divided evenly
	nl = np.array( [ len( rule[ k ] ) for k in pkr ] )
	for w in range( Lr ):
		if len( act[ w ] ) >= nl[ w ]: continue
		eL = edge[ 1 ][ 0 ][ w ] if 1 in edge else HS[ 0 ][ w ] - 0.3; eR = -( edge[ -1 ][ 0 ][ w ] if -1 in edge else HS[ 1 ][ w ] - 0.3 ); V = sorted( [ eR ] + [ x for x in act[ w ] if eR + 1.5 < x < eL - 1.5 ] + [ eL ] ); left = nl[ w ] - len( act[ w ] )
		for i in sorted( range( len( V ) - 1 ), key = lambda i: V[ i ] - V[ i + 1 ] ):
			g = V[ i + 1 ] - V[ i ]; m = min( left, int( round( g / 3.3 ) ) - 1 )
			if m < 1 or g / ( m + 1 ) < 2.75: break
			for j in range( m ):
				y = V[ i ] + g * ( j + 1 ) / ( m + 1 ); key = min( ( k_ for k_ in add if k_ != 'c' and w > 0 and not np.isnan( add[ k_ ][ w - 1 ] ) and abs( add[ k_ ][ w - 1 ] - y ) < 0.6 ), key = lambda k_: abs( add[ k_ ][ w - 1 ] - y ), default = None )
				add[ key if key is not None else ( w, i, j ) ][ w ] = y
			left -= m
			if left <= 0: break
	# ---- the street's own dash, for lines with none of their own ----
	cnt = collections.Counter()
	for t in keep:
		if t[ 'dash' ] and t[ 'dash' ][ 0 ] > 0.3 and t[ 'solid' ] < 0.7: cnt[ t[ 'dash' ][ 1:3 ] ] += len( t[ 'uu' ] ) * t[ 'dash' ][ 0 ]
	own = cnt.most_common( 1 )[ 0 ][ 0 ] if cnt else ( 1.0, 4.0 )
	out = res[ 'lines' ]
	def lay( uu, vv, pat, isph, role ):
		key = [ ( pat[ i ], int( lv[ a + int( uu[ i ] ) ] ) ) for i in range( len( uu ) ) ]; i0 = 0
		for i in range( 1, len( uu ) + 1 ):
			if i < len( uu ) and key[ i ] == key[ i0 ]: continue
			if i - i0 >= 4 or len( uu ) == i - i0 >= 3:
				( on, per, ref ), lvl = key[ i0 ]; i2 = min( len( uu ), i + 1 ); u_ = uu[ i0:i2 ].astype( float ); ph = isph[ i0:i ].mean() >= 0.5
				out.append( dict( pts = at( ax, u_, vv[ i0:i2 ] ), w = 0.12, on = on, per = per, ph = float( u_[ 0 ] - ref ) if on else 0, dbl = False, src = 0 if ph else 1, kind = kind, len = float( u_[ -1 ] - u_[ 0 ] ), ci = ci, str = 1.0, lvl = lvl, hwr = 2, guess = int( not ph ),
					t = 4 if role in ( 1, -1 ) else 6 if ph or not on else 1, sd = role if role in ( 1, -1 ) else 0 ) )
			i0 = i
	for t in keep:
		st = t[ 'st' ].copy(); g = st >= 0; dflt = 1 if t[ 'solid' ] > 0.6 else 0
		st = np.round( np.interp( np.arange( len( st ) ), np.flatnonzero( g ), st[ g ] ) ).astype( int ) if g.any() else np.full( len( st ), dflt )
		st = ( _smooth( st.astype( float ), 12 ) > 0.5 ).astype( int )
		ch_ = np.r_[ 0, np.flatnonzero( np.diff( st ) ) + 1, len( st ) ] # no stretch under 15 m
		for i in range( len( ch_ ) - 1 ):
			if ch_[ i + 1 ] - ch_[ i ] < 15 and len( ch_ ) > 2: st[ ch_[ i ]:ch_[ i + 1 ] ] = st[ ch_[ i ] - 1 ] if i else st[ ch_[ i + 1 ] ]
		d = t[ 'dash' ]; 
		if d and d[ 0 ] > 0.3:
			pc = np.array( [ x[ 0 ] for x in d[ 3 ] ] ); pv = [ x[ 1 ] for x in d[ 3 ] ]; ok_ = [ i for i, x in enumerate( pv ) if x is not None ] or [ 0 ]; nr_ = [ min( ok_, key = lambda i: abs( i - k ) ) for k in np.abs( t[ 'uu' ][ :, None ] - pc[ None ] ).argmin( 1 ) ]
			ds = [ ( d[ 1 ], d[ 2 ], float( pv[ i ] or 0.0 ) ) for i in nr_ ]
		else: ds = [ own + ( 0.0, ) ] * len( st )
		lay( t[ 'uu' ], _smooth( t[ 'vv' ], 10 ), [ SOL if s else ds[ i ] for i, s in enumerate( st ) ], t[ 'st' ] >= 0, 0 )
	for k_, y in add.items():
		for x0, x1 in D.runs( ~np.isnan( y ) ):
			if x1 - x0 >= 8: lay( np.arange( x0, x1 ), _smooth( y[ x0:x1 ], 10 ), [ own + ( 0.0, ) ] * ( x1 - x0 ), np.zeros( x1 - x0, bool ), 0 )
	for s, ( e, isph ) in edge.items(): lay( np.arange( Lr ), s * e, [ SOL ] * Lr, isph, s )
	res.setdefault( 'runs', [] ).append( ( q[ ::2 ].round( 2 ).tolist(), round( float( np.percentile( HS, 95 ) ) + 1.3, 2 ) ) )
