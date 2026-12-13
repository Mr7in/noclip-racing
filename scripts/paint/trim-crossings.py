# trim-crossings.py [DRY=1]: map crossings (plan-paint's "map crossings": stripes 4 x 0.5 m every metre across the piece's full
# width) laid on a piece much wider than its lanes (a one-lane slip road 12.5 m wide where it opens into a junction: the
# crossing ran on 7 m into the main road; Martin, 13 Dec 2026, mark at -2585, 2075). Where one end of such a crossing is at a
# kerb and the other in open asphalt, only the lanes' worth from the kerb stays (lanes x 3.5 + 1.5 m). Works on public/paint
# in place; needs public/city. Run after plan-paint.py and fix-crossings.py.
import json, glob, math, os, sys
CITY, PAINT = 'public/city', 'public/paint'
DRY = os.environ.get( 'DRY' )
def chunks():
	for f in sorted( glob.glob( CITY + '/pk_o_*.txt' ) ):
		for line in open( f, encoding = 'utf8' ):
			t = line.find( '\t' )
			if t > 0: yield line[ :t ], json.loads( line[ t + 1: ] )
def inring( P, x, z ):
	c = False; n = len( P ) // 2; j = n - 1
	for i in range( n ):
		xi, zi, xj, zj = P[ i * 2 ], P[ i * 2 + 1 ], P[ j * 2 ], P[ j * 2 + 1 ]
		if ( zi > z ) != ( zj > z ) and x < ( xj - xi ) * ( z - zi ) / ( zj - zi ) + xi: c = not c
		j = i
	return c
D = dict( chunks() )
def near( key ):
	kx, ky = map( int, key.split( '_' ) )
	return [ D[ k ] for k in ( f'{kx + i}_{ky + j}' for i in ( -1, 0, 1 ) for j in ( -1, 0, 1 ) ) if k in D ]
def road( cs, x, z ):
	"""on a carriageway: inside a car way's width and not on a raised pavement, an island or a footway"""
	on = False
	for c in cs:
		for w in c.get( 'w', [] ):
			if w[ 0 ] > 3 or on: continue
			f = w[ 7 ]; hw = w[ 1 ] / 2
			for j in range( 0, len( f ) - 3, 2 ):
				ax, az, bx, bz = f[ j:j + 4 ]; dx, dz = bx - ax, bz - az; l2 = dx * dx + dz * dz or 1
				t = max( 0, min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) )
				if math.hypot( x - ax - dx * t, z - az - dz * t ) < hw: on = True; break
	if not on: return False
	for c in cs:
		for nm in ( 'sw', 'swa' ):
			for P in ( c.get( nm ) or {} ).get( 'e', [] ):
				if inring( P, x, z ): return False
		for t, P in c.get( 'a', [] ):
			if t in ( 1, 2, 5, 6 ) and inring( P, x, z ): return False
	return True
packs = {}
def pack( x, z ):
	E, N = x + 542000, 6589000 - z; f = f'{PAINT}/q_{int( E // 1000 )}_{int( N // 1000 )}.json'
	if f not in packs: packs[ f ] = json.load( open( f ) ) if os.path.exists( f ) else None
	p = packs[ f ]
	return p.get( f'{int( E // 250 ) * 250}_{int( N // 250 ) * 250}' ) if p else None
seen = cut = gone = 0; dirty = set(); log = []
for key, c in D.items():
	X = c.get( 'x', [] )
	for k in range( 0, len( X ), 4 ):
		x, z, yaw, w = X[ k:k + 4 ]; best = None
		for wy in c[ 'w' ]:
			if wy[ 0 ] > 3 or abs( wy[ 1 ] - w ) > 0.06: continue
			f = wy[ 7 ]
			for j in range( 0, len( f ) - 3, 2 ):
				ax, az, bx, bz = f[ j:j + 4 ]; dx, dz = bx - ax, bz - az; l2 = dx * dx + dz * dz or 1
				t = max( 0, min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ); d = math.hypot( x - ax - dx * t, z - az - dz * t )
				if best is None or d < best[ 0 ]: best = ( d, wy[ 2 ] )
		if not best or best[ 1 ] <= 0: continue
		keep = best[ 1 ] * 3.5 + 1.5
		if w < keep + 2.5: continue
		ax_, az = math.sin( yaw ), math.cos( yaw ); n = max( 2, int( ( w - 0.6 ) // 1.0 ) )
		# the stripes as plan-paint laid them, found in the packs by their middles
		found = []
		for s in range( n ):
			o = ( s - ( n - 1 ) / 2 ) * 1.0; mx, mz = x + az * o, z - ax_ * o
			ch = pack( mx, mz )
			for q in ( ch or {} ).get( 'q', [] ):
				if abs( sum( q[ 0::2 ] ) / 400 - mx ) < 0.15 and abs( sum( q[ 1::2 ] ) / 400 - mz ) < 0.15: found.append( ( o, ch, q ) ); break
		if len( found ) < n - 1: continue
		seen += 1
		cs = near( key )
		ka = not road( cs, x + az * ( - w / 2 - 0.9 ), z - ax_ * ( - w / 2 - 0.9 ) ); kb = not road( cs, x + az * ( w / 2 + 0.9 ), z - ax_ * ( w / 2 + 0.9 ) )
		if ka == kb: continue
		cut += 1; log.append( ( round( x ), round( z ), w, best[ 1 ] ) )
		for o, ch, q in found:
			dist = o + w / 2 if ka else w / 2 - o
			if dist > keep + 0.3:
				gone += 1
				if not DRY: ch[ 'q' ].remove( q ); dirty.add( id( ch ) )
print( seen, 'wide map crossings in the packs,', cut, 'with one end in open asphalt,', gone, 'stripes taken out' )
if not DRY:
	for f, p in packs.items():
		if p is not None and any( id( c ) in dirty for c in p.values() ): json.dump( p, open( f, 'w' ), separators = ( ',', ':' ) )
print( log )
