# Map health, candidate detector (detector 3's rule "a building's footprint does not cut a lane", project doc claude/kaardiagent-skoop.md,
# "Raamistik 2"): car ways on the ground (kind 0..3, not a bridge or tunnel) that run into a house and come out on its other side.
# Plain Python on the packed map, no browser: roofs from public/city/pk_c_*.bin (as scripts/tracks/buildings.py reads them: a triangle
# whose three corners stand 2 m+ over the building's base), lanes from pk_o_*.txt (the carriageway less 0.6 m each side, every 0.5 m).
# A metre of way is "under a house" when more than half of its width is under a roof; a through cut is a run of 2 m+ under a house
# with 3 m+ of open way on both sides. Ways wholly under a roof (indoor car parks, malls' decks) are not counted.
#   python3 scripts/health/houses.py         writes scripts/health/latest/houses.json (about 4 min, 2 GB)
#   python3 scripts/health/houses.py list    what it found, longest first
# Streets the map already passes under a house (extra.json passages and src/house-passages.json, cut out by src/passages.js) are left out.
# NOT in store.mjs DETS or the gate yet: of the first finds looked at (21 Dec 2026) most are real passages (arches into yards,
# a drive-through car wash) that the map builds as a solid house over the street; no known fault to test its recall on.
import glob, os, struct, json, math, sys
import numpy as np
HERE = os.path.dirname( os.path.abspath( __file__ ) ); CITY = os.path.join( HERE, '..', '..', 'public', 'city' ); OUT = os.path.join( HERE, 'latest', 'houses.json' )
OE, ON, T = 542000, 6589000, 250
if sys.argv[ 1: ] == [ 'list' ]:
	R = json.load( open( OUT ) )
	for o in R: print( '%7d %7d  %3d m under a house  kind %d  way %s (%d m)' % ( o[ 'x' ], o[ 'z' ], o[ 'len' ], o[ 'kind' ], o[ 'id' ], o[ 'wlen' ] ) )
	print( len( R ), 'through cuts' ); sys.exit()
M = json.load( open( os.path.join( CITY, 'manifest.json' ) ) ); gE, gN, CH = M[ 'gridE' ], M[ 'gridN' ], M[ 'chunk' ]
def ways():
	for f in glob.glob( os.path.join( CITY, 'pk_o_*.txt' ) ):
		for line in open( f ):
			t = line.find( '\t' )
			if t < 0: continue
			for w in json.loads( line[ t + 1: ] or '{}' ).get( 'w' ) or []:
				if w[ 0 ] > 3 or w[ 4 ] or not w[ 7 ] or w[ 1 ] / 2 - 0.6 < 0.8: continue
				yield w
def samples( w, step ): # (station x, z, [ cells across ], y)
	p, hw, Y = w[ 7 ], w[ 1 ] / 2 - 0.6, w[ 9 ] if isinstance( w[ 9 ], list ) else None
	for s in range( 0, len( p ) - 2, 2 ):
		ax, az, bx, bz = p[ s:s + 4 ]; L = math.hypot( bx - ax, bz - az )
		if L < 1e-3: continue
		ux, uz = ( bx - ax ) / L, ( bz - az ) / L
		for a in np.arange( 0, L, step ):
			y = Y[ s // 2 ] + ( Y[ s // 2 + 1 ] - Y[ s // 2 ] ) * a / L if Y else None
			yield ax + ux * a, az + uz * a, [ ( math.floor( ax + ux * a - uz * o ), math.floor( az + uz * a + ux * o ) ) for o in np.arange( -hw, hw + 0.01, 0.5 ) ], y
road = {}
for w in ways():
	for _, _, C, _ in samples( w, 0.5 ):
		for i, j in C:
			g = road.get( ( i // T, j // T ) )
			if g is None: g = road[ ( i // T, j // T ) ] = np.zeros( ( T, T ), bool )
			g[ j % T, i % T ] = True
hits = set()
for f in glob.glob( os.path.join( CITY, 'pk_c_*.bin' ) ):
	buf = open( f, 'rb' ).read(); magic, cnt = struct.unpack_from( '<ii', buf, 0 )
	for k in range( cnt ):
		cx, cy, off, ln = struct.unpack_from( '<iiii', buf, 8 + k * 16 ); ce, cn = gE + cx * CH, gN + cy * CH; b = buf[ off:off + ln ]
		mg, n, ni, wide = struct.unpack_from( '<IIII', b, 0 )
		if mg != 0x32544943: continue
		o = 16; npq = n * 3 + ( n * 3 ) % 2
		pq = np.frombuffer( b, '<i2', npq, o )[ : n * 3 ].reshape( n, 3 ).astype( float ) / 10; o += npq * 2
		aq = np.frombuffer( b, '<i2', n * 2, o ).reshape( n, 2 ).astype( float ) / 10; o += n * 4
		idx = np.frombuffer( b, '<u4' if wide else '<u2', ni, o ).reshape( -1, 3 )
		X = pq[ :, 0 ] + ce - OE; Z = ON - ( pq[ :, 2 ] + cn ); up = pq[ :, 1 ] - aq[ :, 0 ] >= 2.0
		tri = idx[ up[ idx ].all( 1 ) ]
		for xs, zs in zip( X[ tri ], Z[ tri ] ):
			( ax, bx, cx_ ), ( az, bz, cz ) = xs, zs; d = ( bz - cz ) * ( ax - cx_ ) + ( cx_ - bx ) * ( az - cz )
			if abs( d ) < 0.5: continue # a wall seen from above
			i0, i1, j0, j1 = math.floor( xs.min() ), math.ceil( xs.max() ), math.floor( zs.min() ), math.ceil( zs.max() )
			for ti in range( i0 // T, i1 // T + 1 ):
				for tj in range( j0 // T, j1 // T + 1 ):
					g = road.get( ( ti, tj ) )
					if g is None: continue
					a0, a1, b0, b1 = max( i0, ti * T ), min( i1, ti * T + T - 1 ), max( j0, tj * T ), min( j1, tj * T + T - 1 )
					if a1 < a0 or b1 < b0: continue
					jj, ii = np.nonzero( g[ b0 - tj * T:b1 - tj * T + 1, a0 - ti * T:a1 - ti * T + 1 ] )
					if not len( ii ): continue
					gx, gz = ii + a0 + 0.5, jj + b0 + 0.5
					l1 = ( ( bz - cz ) * ( gx - cx_ ) + ( cx_ - bx ) * ( gz - cz ) ) / d; l2 = ( ( cz - az ) * ( gx - cx_ ) + ( ax - cx_ ) * ( gz - cz ) ) / d
					for a, c in zip( gx[ ( l1 >= 0 ) & ( l2 >= 0 ) & ( 1 - l1 - l2 >= 0 ) ], gz[ ( l1 >= 0 ) & ( l2 >= 0 ) & ( 1 - l1 - l2 >= 0 ) ] ): hits.add( ( int( a ), int( c ) ) )
road = None
# the streets the map already passes under a house: the passage boxes the client cuts out of the buildings (src/passages.js, extra.json)
cut = set()
for b in ( json.load( open( os.path.join( CITY, 'extra.json' ) ) ).get( 'passages' ) or [] ) + json.load( open( os.path.join( HERE, '..', '..', 'src', 'house-passages.json' ) ) ):
	if not isinstance( b[ 0 ], ( int, float ) ) or len( b ) < 9: continue
	ox, oz, ux, uz, a0, a1, c0, c1 = b[ :8 ]
	for a in np.arange( a0, a1 + 0.01, 0.5 ):
		for c in np.arange( c0, c1 + 0.01, 0.5 ): cut.add( ( math.floor( ox + ux * a - uz * c ), math.floor( oz + uz * a + ux * c ) ) )
hits -= cut
R = []
for w in ways():
	st = [ ( sum( c in hits for c in C ) * 2 > len( C ), x, z, y ) for x, z, C, y in samples( w, 1.0 ) ]
	k = 0
	while k < len( st ):
		if not st[ k ][ 0 ]: k += 1; continue
		e = k
		while e < len( st ) and st[ e ][ 0 ]: e += 1
		if k >= 3 and len( st ) - e >= 3 and e - k >= 2: m = ( k + e ) // 2; R.append( dict( x = round( st[ m ][ 1 ] ), z = round( st[ m ][ 2 ] ), len = e - k, kind = w[ 0 ], id = w[ 12 ] if len( w ) > 12 else None, wlen = len( st ), before = k, after = len( st ) - e, width = w[ 1 ], run = [ [ round( q[ 1 ], 2 ), round( q[ 2 ], 2 ), q[ 3 ] and round( q[ 3 ], 2 ) ] for q in st[ max( 0, k - 1 ):e + 1 ] ] ) )
		k = e
R.sort( key = lambda o: - o[ 'len' ] )
os.makedirs( os.path.dirname( OUT ), exist_ok = True ); json.dump( R, open( OUT, 'w' ) )
print( len( R ), 'through cuts,', sum( o[ 'len' ] for o in R ), 'm of way under a house,', len( hits ), 'm2 of carriageway under a roof in all' )
