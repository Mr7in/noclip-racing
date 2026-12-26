# Lays the streets in town of a fresh plan into public/paint (Martin, 26 Dec 2026; road-classes.md, "Class S by the rule").
#   TOWN=1 OF=<sheets> OUT=<dir> python3 scripts/paint/plan-paint.py     (PART=k/2 PARTS=<dir> twice, then PARTS alone: 20 min on two cores)
#   python3 scripts/paint/merge-town.py <dir>                             (DRY=1 counts; in place on public/paint)
#   python3 scripts/paint/hand-hatch.py                                   (the bands and gores by hand cut the new lines too)
# In a street's corridor every old line that runs along it goes, except harbour paint (8), lines by hand (64) and the highways' (128); the
# plan's lines (flag 512) take their place. Zebras, stop lines and dashed crossings stay as the packs have them (weeks of hand work): the new
# lines are cut where they run through one. Arrows stay, moved to the middle of the lane they now stand in. A second run gives the same.
import json, os, sys, glob, math, collections
import numpy as np
from scipy.spatial import cKDTree
NEW = sys.argv[ 1 ]; DRY = os.environ.get( 'DRY' ); OUT = os.environ.get( 'PAINT', 'public/paint' )
X, T, H = [], [], []
for pts, hw in json.load( open( NEW + '/hwy-runs.json' ) ):
	q = np.array( pts, float )
	if len( q ) < 2: continue
	t = np.gradient( q, axis = 0 ); t /= np.linalg.norm( t, axis = 1 )[ :, None ] + 1e-12; X.append( q ); T.append( t ); H.append( np.full( len( q ), hw + 0.8 ) )
X = np.vstack( X ); T = np.vstack( T ); H = np.concatenate( H ); TR = cKDTree( X ); HM = float( H.max() )
def samples( l, step ):
	p = np.array( l[ 5: ], float ).reshape( -1, 2 ) / 100; d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( p, axis = 0 ), axis = 1 ) ) ]
	s = np.unique( np.r_[ np.arange( 0, d[ -1 ], step ), d[ -1 ] ] ); sp = np.stack( [ np.interp( s, d, p[ :, 0 ] ), np.interp( s, d, p[ :, 1 ] ) ], 1 )
	tg = np.gradient( sp, axis = 0 ) if len( sp ) > 1 else np.zeros_like( sp ); return p, d, s, sp, tg / ( np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12 )
def inside( sp, tg ):
	out = np.zeros( len( sp ), bool )
	for i, nb in enumerate( TR.query_ball_point( sp, HM + 1.5 ) ):
		if not nb: continue
		nb = np.array( nb ); r = sp[ i ] - X[ nb ]; lon = np.abs( ( r * T[ nb ] ).sum( 1 ) ); lat = np.abs( r[ :, 0 ] * T[ nb ][ :, 1 ] - r[ :, 1 ] * T[ nb ][ :, 0 ] )
		out[ i ] = bool( ( ( lon <= 1.6 ) & ( lat <= H[ nb ] ) & ( np.abs( T[ nb ] @ tg[ i ] ) > 0.8 ) ).any() )
	return out
def pieces( l, p, d, s, sp, keep, least ):
	out = []; a = 0
	while a < len( s ):
		if not keep[ a ]: a += 1; continue
		b = a
		while b < len( s ) and keep[ b ]: b += 1
		if s[ b - 1 ] - s[ a ] >= least:
			m = ( d > s[ a ] ) & ( d < s[ b - 1 ] ); pts = np.vstack( [ sp[ a ], p[ m ], sp[ b - 1 ] ] ); ph = int( round( ( l[ 3 ] + s[ a ] * 100 ) % l[ 2 ] ) ) % l[ 2 ] if l[ 2 ] else 0
			out.append( l[ :3 ] + [ ph, l[ 4 ] ] + [ int( round( v * 100 ) ) for v in pts.ravel() ] )
		a = b
	return out
def stuck( L ): # see junction-lay.py: a dashed line the old walk in roads.js never got to the end of
	on, per, ph = L[ 1 ] / 100, L[ 2 ] / 100, L[ 3 ] / 100; p = [ ( L[ i ] / 100, L[ i + 1 ] / 100 ) for i in range( 5, len( L ) - 1, 2 ) ]; s = 0.
	for a, b in zip( p, p[ 1: ] ):
		n = math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); t = 0.
		while n >= 1e-4 and t < n - 1e-6:
			m = ( ( s + t + ph ) % per + per ) % per; u = min( n, t + ( on - m if m < on - 1e-6 else per - m ) )
			if u <= t: return True
			t = u
		s += n
	return False
def free( l ):
	if not l[ 2 ]: return l
	ph = l[ 3 ]
	for e in range( 40 ):
		l[ 3 ] = ( ph + ( e + 1 ) // 2 * ( 1 if e % 2 else -1 ) ) % l[ 2 ]
		if not stuck( l ): return l
	raise SystemExit( 'a dashed line that never ends: ' + str( l[ :7 ] ) )
old = { os.path.basename( f ): json.load( open( f ) ) for f in glob.glob( OUT + '/q_*.json' ) }; new = { os.path.basename( f ): json.load( open( f ) ) for f in glob.glob( NEW + '/q_*.json' ) }
# crossings, stop lines: every quad but the hatching, as points along its long middle line
Q, QT = [], []; ROW = set()
for P in old.values():
	for c in P.values():
		for q in c.get( 'q', [] ):
			if len( q ) > 8: continue
			z = np.array( q, float ).reshape( 4, 2 ) / 100; a, b = ( z[ 0 ] + z[ 3 ] ) / 2, ( z[ 1 ] + z[ 2 ] ) / 2; c1, d1 = ( z[ 0 ] + z[ 1 ] ) / 2, ( z[ 2 ] + z[ 3 ] ) / 2
			if np.linalg.norm( d1 - c1 ) > np.linalg.norm( b - a ): a, b = c1, d1
			Q.append( a + ( b - a ) * np.linspace( 0, 1, max( 2, int( np.linalg.norm( b - a ) / 0.4 ) + 1 ) )[ :, None ] )
		for l in c.get( 'l', [] ): # the rows of short dashes across a street that are a signal crossing's or a cycle crossing's edges
			if 0 < l[ 2 ] <= 150 and not l[ 4 ] & 512:
				_, d, _, sp, tg = samples( l, 0.4 ); 
				if d[ -1 ] < 40 and not inside( sp, tg ).any(): Q.append( sp ); ROW.add( id( l ) )
QT = cKDTree( np.vstack( Q ) )
# lines that stay: by hand, harbour, highways
FP, FT, FR = [], [], []
for P in old.values():
	for c in P.values():
		for l in c.get( 'l', [] ):
			if l[ 4 ] & ( 8 | 64 | 128 ): _, _, _, sp, tg = samples( l, 1.0 ); FP.append( sp ); FT.append( tg ); FR.append( np.full( len( sp ), 2.2 if l[ 4 ] & 72 else 1.3 ) )
FP = np.vstack( FP ); FT = np.vstack( FT ); FR = np.concatenate( FR ); FK = cKDTree( FP )
tot = collections.Counter(); packs = set( json.load( open( OUT + '/index.json' ) )[ 'packs' ] ); res = {}
for name in sorted( set( old ) | set( new ) ):
	O = old.get( name, {} ); N = new.get( name, {} ); out = {}
	for key in sorted( set( O ) | set( N ) ):
		c = dict( O.get( key, { 'l': [], 'q': [] } ) ); L = []
		was = set( id( l ) for l in c.get( 'l', [] ) )
		for l in c.get( 'l', [] ):
			if l[ 4 ] & 512: continue
			if l[ 4 ] & ( 8 | 64 | 128 ) or id( l ) in ROW: L.append( l ); continue
			p, d, s, sp, tg = samples( l, 1.0 ); ins = inside( sp, tg )
			if not ins.any(): L.append( l ); continue
			tot[ 'old m out' ] += float( ins.sum() ); L += pieces( l, p, d, s, sp, ~ins, 6.0 )
		for l in N.get( key, {} ).get( 'l', [] ):
			if not l[ 4 ] & 512: continue
			if l[ 4 ] & 6: l = l[ :4 ] + [ l[ 4 ] | 6 ] + l[ 5: ] # an edge line has no worn film beside it: the lane line's own film lies there, and the strips were the dearest part of the paint (perf gate)
			p, d, s, sp, tg = samples( l, 0.5 ); cut = QT.query( sp )[ 0 ] < 0.75
			for i, nb in enumerate( FK.query_ball_point( sp, 2.3 ) ):
				if nb: nb = np.array( nb ); r = FP[ nb ] - sp[ i ]; cut[ i ] |= bool( ( ( np.linalg.norm( r, axis = 1 ) < FR[ nb ] ) & ( np.abs( FT[ nb ] @ tg[ i ] ) > 0.9 ) ).any() )
			i = 0; idx = np.flatnonzero( cut )
			for a, b in zip( idx[ :-1 ], idx[ 1: ] ): # the scrap between a stop line and its crossing
				if 1 < b - a <= 14: cut[ a:b ] = True
			if len( idx ):
				if idx[ 0 ] <= 12: cut[ :idx[ 0 ] ] = True
				if len( s ) - idx[ -1 ] <= 12: cut[ idx[ -1 ]: ] = True
			add = pieces( l, p, d, s, sp, ~cut, 1.0 ); L += add; tot[ 'new lines' ] += len( add ); tot[ 'new m' ] += sum( np.linalg.norm( np.diff( np.array( a[ 5: ] ).reshape( -1, 2 ), axis = 0 ), axis = 1 ).sum() / 100 for a in add )
		L = [ free( l ) if l[ 4 ] & 512 or id( l ) not in was and l[ 2 ] else l for l in L ]
		c[ 'q' ] = [ q for q in c.get( 'q', [] ) if not ( len( q ) > 8 and q[ 8 ] == 67 ) ] + [ q for q in N.get( key, {} ).get( 'q', [] ) if len( q ) > 8 and q[ 8 ] == 67 and QT.query( np.array( q[ :8 ], float ).reshape( -1, 2 ) / 100 )[ 0 ].min() > 1.0 ]
		tot[ 'stripes' ] += sum( 1 for q in c[ 'q' ] if len( q ) > 8 and q[ 8 ] == 67 ); c[ 'l' ] = L
		if L or c[ 'q' ] or c.get( 'a' ) or c.get( 'c' ): out[ key ] = c
	res[ name ] = out
# arrows: in the middle of their lane between the new lines
LP, LT = [], []
for P in res.values():
	for c in P.values():
		for l in c[ 'l' ]: _, _, _, sp, tg = samples( l, 0.5 ); LP.append( sp ); LT.append( tg )
LP = np.vstack( LP ); LT = np.vstack( LT ); LK = cKDTree( LP )
for P in res.values():
	for c in P.values():
		A = c.get( 'a' )
		if not A: continue
		B = []
		for k in range( 0, len( A ), 4 ):
			q = np.array( A[ k:k + 2 ], float ) / 100; yaw = A[ k + 2 ] / 1000; t = np.array( [ math.sin( yaw ), math.cos( yaw ) ] ); n = np.array( [ t[ 1 ], -t[ 0 ] ] )
			if TR.query( q )[ 0 ] > HM: B += A[ k:k + 4 ]; continue
			nb = LK.query_ball_point( q, 6.0 ); r = LP[ nb ] - q; m = ( np.abs( r @ t ) < 2.5 ) & ( np.abs( LT[ nb ] @ t ) > 0.95 ); v = ( r @ n )[ m ]; l_ = v[ v > 0 ]; r_ = v[ v <= 0 ]
			if len( l_ ) and len( r_ ):
				a, b = float( r_.max() ), float( l_.min() ) # the lane it stands in; on a line: the wider side that is a lane
				if b - a < 2.2:
					w = sorted( set( np.round( v, 1 ) ) ); g = [ ( x, y ) for x, y in zip( w, w[ 1: ] ) if 2.3 <= y - x <= 5.2 and abs( x + y ) / 2 < 2.4 ]
					if not g: tot[ 'arrows gone' ] += 1; continue
					a, b = min( g, key = lambda z: abs( z[ 0 ] + z[ 1 ] ) )
				if 2.2 <= b - a <= 5.4 and abs( a + b ) / 2 > 0.15: q = q + n * ( a + b ) / 2; tot[ 'arrows moved' ] += 1
			B += [ int( round( q[ 0 ] * 100 ) ), int( round( q[ 1 ] * 100 ) ) ] + A[ k + 2:k + 4 ]
		if B: c[ 'a' ] = B
		else: del c[ 'a' ]
if not DRY:
	for name, out in res.items():
		if out: open( OUT + '/' + name, 'w' ).write( json.dumps( out, separators = ( ',', ':' ) ) ); packs.add( name[ :-5 ] )
	json.dump( { **json.load( open( OUT + '/index.json' ) ), 'packs': sorted( packs ) }, open( OUT + '/index.json', 'w' ), separators = ( ',', ':' ) )
print( { k: round( v ) for k, v in tot.items() }, len( packs ), 'packs' )
