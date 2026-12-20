# check-zebras.py [DRY=1] [OF=<sheet dir>] [SHEETS=541_6589,...]: zebra crossings read off the photo that are not paint.
# Bare winter trees throw their trunk and branch shadows across a street as even dark bars, and the sunlit asphalt between
# them read as zebra stripes (Telliskivi, Martin's mark mxnake0g, 15 Dec 2026: four "crossings" in 60 [ round( x, 2 ) for x in m ], none real). Real
# zebra paint is white: far brighter than the sunlit asphalt around it. For every photo zebra in public/paint (3+ parallel
# stripes; the map's own crossings, 4 x 0.5 [ round( x, 2 ) for x in m ], are left alone) this samples the 10 cm photo inside the stripes and in the
# gaps between them; a crossing whose stripes are not white paint goes. Where that leaves a map (OSM) crossing with no zebra
# within 9 [ round( x, 2 ) for x in m ], the map's crossing is laid as plan-paint.py does. Works on public/paint in place; run after plan-paint.py
# (before trim-crossings.py). Sheets come from scripts/paint/fetch-ortho.sh (OF, default .cache/ortho).
import json, glob, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
OE, ON = 542000, 6589000
PAINT, CITY = 'public/paint', 'public/city'
OF = os.environ.get( 'OF', '.cache/ortho' ); DRY = os.environ.get( 'DRY' )
ONLY = set( os.environ[ 'SHEETS' ].split( ',' ) ) if os.environ.get( 'SHEETS' ) else None
VERB = os.environ.get( 'VERB' )
# NOTIN=scripts/area-2026-12-05.json: leave the chunks whose centre is inside that area alone (as merge-paint.py does; for a newly added area)
NOTIN = json.load( open( os.environ[ 'NOTIN' ] ) ) if os.environ.get( 'NOTIN' ) else None
if isinstance( NOTIN, dict ): NOTIN = next( v for v in NOTIN.values() if isinstance( v, list ) )
# MAPPED=1: out of town a photo zebra also needs a map (OSM) crossing within 5 m, or it is a set of bars across the road (rumble
# bars: `across`); loose stripes go unless a map crossing is within 25 m or kept bars within 8 m (the west, 20 Dec 2026)
MAPPED = os.environ.get( 'MAPPED' )
# loose stripes looked at on the photo and real: stop lines, pieces of rumble bars (x, z)
REAL = [ ( -21846, 17062 ), ( -21959, 16945 ), ( -18254, 26765 ), ( -17383, 14131 ), ( -36138, 11437 ), ( -37191, 10842 ) ]

def across( c, u, lines ):
	"""do the stripes lie across the road? (its direction is the nearest painted line's)"""
	best = None
	for l in lines:
		for i in range( 5, len( l ) - 3, 2 ):
			a = np.array( l[ i:i + 2 ], float ) / 100; d = np.array( l[ i + 2:i + 4 ], float ) / 100 - a; n = np.hypot( *d )
			if n < 0.1: continue
			t = min( max( ( c - a ) @ d / n / n, 0 ), 1 ); r = np.hypot( *( c - a - t * d ) )
			if best is None or r < best[ 0 ]: best = ( r, abs( d @ u ) / n )
	return best is not None and best[ 0 ] < 40 and best[ 1 ] < 0.3

def within( P, x, y ):
	r = False
	for i in range( len( P ) ):
		( x0, y0 ), ( x1, y1 ) = P[ i - 1 ], P[ i ]
		if ( y0 > y ) != ( y1 > y ) and x < ( x1 - x0 ) * ( y - y0 ) / ( y1 - y0 ) + x0: r = not r
	return r
RMIN = float( os.environ.get( 'RMIN', 1.1 ) ) # paint: the stripes line up row after row; branch shadows do not (fakes 0.2 .. 1.0, paint 1.14 .. 4.4)

def rect( q ):
	P = np.array( q[ :8 ], float ).reshape( 4, 2 ) / 100; c = P.mean( 0 )
	a, b = P[ 1 ] - P[ 0 ], P[ 2 ] - P[ 1 ]
	if np.hypot( *a ) < np.hypot( *b ): a, b = b, a
	L, W = np.hypot( *a ), np.hypot( *b )
	return c, a / max( L, 1e-6 ), L, W

def clusters( Q ):
	"""zebras: groups of 3+ parallel stripes side by side (pitch 0.5 .. 1.7 m across their long axis)"""
	R = [ rect( q ) for q in Q ]; n = len( R ); par = list( range( n ) )
	def f( i ):
		while par[ i ] != i: par[ i ] = par[ par[ i ] ]; i = par[ i ]
		return i
	for i in range( n ):
		ci, ui, Li, Wi = R[ i ]
		if Wi > 0.7 or Li < 1.5: continue
		for j in range( i + 1, n ):
			cj, uj, Lj, Wj = R[ j ]
			if Wj > 0.7 or Lj < 1.5 or abs( ui @ uj ) < 0.97: continue
			d = cj - ci; along = abs( d @ ui ); across = abs( d[ 0 ] * ui[ 1 ] - d[ 1 ] * ui[ 0 ] )
			if along < 1.0 and 0.4 < across < 1.8: par[ f( i ) ] = f( j )
	G = {}
	for i in range( n ): G.setdefault( f( i ), [] ).append( i )
	return [ g for g in G.values() if len( g ) >= 3 ], R

sheets = {}
def sheet( e, n ):
	k = ( e, n )
	if k not in sheets:
		p = f'{OF}/{n - 6000}{e}.tif'
		sheets.clear(); sheets[ k ] = np.asarray( Image.open( p ).convert( 'L' ) ) if os.path.exists( p ) else None
	return sheets[ k ]

def measure( R, g ):
	"""share of the crossing's box that is white paint: brighter by 40+ than the sunlit asphalt around it (the 70th
	percentile of a 3 m ring outside the box, so tree shadows in the ring do not lower it). Stripes drawn by the planner
	are even and may sit half a pitch off the real ones, so the whole box is read, not the drawn stripes."""
	c = np.mean( [ R[ i ][ 0 ] for i in g ], 0 ); E, N = c[ 0 ] + OE, ON - c[ 1 ]
	S = sheet( int( E // 1000 ), int( N // 1000 ) )
	if S is None: return None
	e0, n1 = int( E // 1000 ) * 1000, int( N // 1000 ) * 1000 + 1000
	u = R[ g[ 0 ] ][ 1 ]; vv = np.array( [ -u[ 1 ], u[ 0 ] ] )
	L = max( R[ i ][ 2 ] for i in g ) / 2
	t = [ ( R[ i ][ 0 ] - c ) @ vv for i in g ]; t0, t1 = min( t ) - 0.4, max( t ) + 0.4
	ss = np.arange( -L + 0.2, L - 0.2, 0.1 ); kk = np.arange( t0, t1, 0.1 )
	if len( ss ) < 10 or len( kk ) < 15: return None
	pts = c[ None, None, : ] + u[ None, None, : ] * ss[ :, None, None ] + vv[ None, None, : ] * kk[ None, :, None ]
	px = ( ( pts[ ..., 0 ] + OE - e0 ) * 10 ).astype( int ); py = ( ( n1 - ( ON - pts[ ..., 1 ] ) ) * 10 ).astype( int )
	if px.min() < 0 or py.min() < 0 or px.max() >= S.shape[ 1 ] or py.max() >= S.shape[ 0 ]: return None
	A = S[ py, px ].astype( float ) # rows along the stripes, columns across
	amp = float( A.mean( 0 ).std() ); res = float( A.std( 0 ).mean() )
	# white paint: brighter than even the bright asphalt of the lanes beyond the stripes' ends (a skew crossing, whose
	# stripes do not line up with the drawn ones, still shows this)
	ring = []
	for s0 in ( -1, 1 ):
		sr = np.arange( L + 0.5, L + 3, 0.1 ) * s0
		q = c[ None, None, : ] + u[ None, None, : ] * sr[ :, None, None ] + vv[ None, None, : ] * kk[ None, :, None ]
		qx = ( ( q[ ..., 0 ] + OE - e0 ) * 10 ).astype( int ); qy = ( ( n1 - ( ON - q[ ..., 1 ] ) ) * 10 ).astype( int )
		ok = ( qx >= 0 ) & ( qy >= 0 ) & ( qx < S.shape[ 1 ] ) & ( qy < S.shape[ 0 ] )
		ring += list( S[ qy[ ok ], qx[ ok ] ] )
	b90 = float( np.percentile( A, 90 ) ); r50, r90 = ( float( np.percentile( ring, 50 ) ), float( np.percentile( ring, 90 ) ) ) if len( ring ) > 50 else ( 255, 255 )
	return amp / max( res, 1.0 ), b90 - r50, b90 - r90, stripes( A )

def stripes( A ):
	"""white bands across the box: a pixel is paint where it is 12+ brighter than the median of the 1.5 m across it in its
	own row (so a shadow edge through the box does not matter), a column is paint where 40 % of its rows are, and the paint
	columns are counted as bands of 20 cm or more. A zebra shows one band per stripe; one lane line or a bus bay's edge running
	through the box with tree shadows beside it shows one or two (Kristiine mxnalspd, 15 Dec 2026: nine stripes drawn across a
	lane where the photo has one dashed line)"""
	from scipy.ndimage import median_filter
	D = A - median_filter( A, size = ( 1, 15 ), mode = 'nearest' )
	col = ( D > 12 ).mean( 0 )
	w = np.concatenate( ( [ 0 ], ( col > 0.4 ).astype( int ), [ 0 ] ) ); d = np.diff( w )
	return int( np.sum( ( np.where( d < 0 )[ 0 ] - np.where( d > 0 )[ 0 ] ) >= 2 ) )

def chunks():
	for f in sorted( glob.glob( CITY + '/pk_o_*.txt' ) ):
		for line in open( f, encoding = 'utf8' ):
			t = line.find( '\t' )
			if t > 0: yield json.loads( line[ t + 1: ] )

def main():
	X = []
	for d in chunks():
		x = d.get( 'x', [] ) if isinstance( d, dict ) else []
		X += [ tuple( x[ k:k + 4 ] ) for k in range( 0, len( x ), 4 ) ]
	files = sorted( glob.glob( PAINT + '/q_*.json' ), key = lambda f: ( int( f.split( '_' )[ 2 ][ :-5 ] ), int( f.split( '_' )[ 1 ] ) ) )
	tot = kept = gone = added = nos = loose = 0
	for fn in files:
		pk = os.path.basename( fn )[ 2:-5 ]
		if ONLY and pk not in ONLY: continue
		P = json.load( open( fn ) ); changed = False
		for key, ch in P.items():
			Q = ch.get( 'q', [] )
			if not Q: continue
			if NOTIN and within( NOTIN, *[ int( v ) + 125 for v in key.split( '_' ) ] ): continue
			gs, R = clusters( Q ); drop = set(); dc = []; bars = []
			for g in gs:
				if all( abs( R[ i ][ 2 ] - 4.0 ) < 0.02 and abs( R[ i ][ 3 ] - 0.5 ) < 0.02 for i in g ): continue # the map's own
				tot += 1; m = measure( R, g )
				if m is None and not MAPPED: nos += 1; continue
				if m is None: # on a sheet's edge: the map decides
					c = np.mean( [ R[ i ][ 0 ] for i in g ], 0 ); nos += 1
					if VERB: print( pk, key, 'edge', round( c[ 0 ], 1 ), round( c[ 1 ], 1 ), len( g ) )
					if any( math.hypot( x[ 0 ] - c[ 0 ], x[ 1 ] - c[ 1 ] ) < 5 for x in X ): continue
					gone += 1; drop |= set( g ); dc.append( c ); continue
				ok = ( m[ 0 ] >= RMIN or ( m[ 1 ] >= 40 and m[ 2 ] >= 28 ) ) and not ( m[ 3 ] <= 1 or ( m[ 3 ] <= 2 and len( g ) >= 5 ) )
				c = np.mean( [ R[ i ][ 0 ] for i in g ], 0 )
				if ok and MAPPED:
					if across( c, R[ g[ 0 ] ][ 1 ], ch.get( 'l', [] ) ): bars.append( c )
					else: ok = any( math.hypot( x[ 0 ] - c[ 0 ], x[ 1 ] - c[ 1 ] ) < 5 for x in X )
				if VERB: print( pk, key, 'zebra', round( c[ 0 ], 1 ), round( c[ 1 ], 1 ), len( g ), [ round( x, 2 ) for x in m ], 'KEEP' if ok else 'DROP' )
				if ok: kept += 1
				else: gone += 1; drop |= set( g ); dc.append( c )
			if MAPPED:
				used = set( i for g in gs for i in g )
				for i, ( c, u, L, W ) in enumerate( R ):
					if i in used or len( Q[ i ] ) > 8 or any( math.hypot( x[ 0 ] - c[ 0 ], x[ 1 ] - c[ 1 ] ) < 25 for x in X ) or any( np.hypot( *( b - c ) ) < 8 for b in bars ) or any( math.hypot( r[ 0 ] - c[ 0 ], r[ 1 ] - c[ 1 ] ) < 4 for r in REAL ): continue
					if VERB: print( pk, key, 'loose', round( c[ 0 ], 1 ), round( c[ 1 ], 1 ), 'DROP' )
					loose += 1; drop.add( i )
			if drop:
				changed = True; ch[ 'q' ] = Q = [ q for i, q in enumerate( Q ) if i not in drop ]
				# the map's crossings that the fake one had stood in for
				e0, n0 = map( int, key.split( '_' ) ); x0, z1 = e0 - OE, ON - n0
				cen = [ rect( q )[ 0 ] for q in Q ]
				for x, z, yaw, w in X:
					if not ( x0 <= x < x0 + 250 and z1 - 250 < z <= z1 ): continue
					if any( math.hypot( x - c[ 0 ], z - c[ 1 ] ) < 9 for c in cen ): continue
					# only a crossing the dropped zebra stood in for: a map crossing elsewhere in the cell with no paint near
					# it was left out on purpose by plan-paint.py / trim-crossings.py
					if not any( math.hypot( x - c[ 0 ], z - c[ 1 ] ) < 12 for c in dc ): continue
					ax_, az = math.sin( yaw ), math.cos( yaw ); n = max( 2, int( ( w - 0.6 ) // 1.0 ) ); added += 1
					if VERB: print( pk, key, 'lay', round( x, 1 ), round( z, 1 ) )
					for s_ in range( n ):
						o = ( s_ - ( n - 1 ) / 2 ) * 1.0; mx, mz = x + az * o, z - ax_ * o
						pts = [ [ mx + ax_ * 2 + az * 0.25, mz + az * 2 - ax_ * 0.25 ], [ mx + ax_ * 2 - az * 0.25, mz + az * 2 + ax_ * 0.25 ], [ mx - ax_ * 2 - az * 0.25, mz - az * 2 + ax_ * 0.25 ], [ mx - ax_ * 2 + az * 0.25, mz - az * 2 - ax_ * 0.25 ] ]
						Q.append( [ int( round( v * 100 ) ) for p in pts for v in p ] )
					cen.append( np.array( [ x, z ] ) )
		if changed and not DRY: open( fn, 'w' ).write( json.dumps( P, separators = ( ',', ':' ) ) )
	print( 'photo zebras', tot, 'kept', kept, 'dropped', gone, 'no photo', nos, 'map crossings laid', added, 'loose stripes dropped', loose )

if __name__ == '__main__': main()
