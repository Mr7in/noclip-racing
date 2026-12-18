# Yard lanes and service ways whose own height is off the bare ground just where they meet a street or a neighbour (map health, check 2: steps of 0.15..0.5 m on
# the lane). The map build read way heights off the surface model: a parked car, a hedge or a crown at a yard's gate became the lane. Round every place of
# scripts/health/latest/steps.json the kind 3 ways take the 1 m bare ground (DTM), full within 8 m, gone at 22 m; streets (kinds 1, 2) and nodes on them hold.
#   DTM=<folder of scripts/walls/fetch-dtm.py> python3 scripts/levels/lane-ends.py OUT.json    lists the places it can help
#   WRITE=1 ...     also writes the rows into scripts/levels/lane-rows.json and src/way-levels.json (SKIP = "x,z x,z ..." leaves places out)
# Then steps.py on the squares: a place that did not go belongs into SKIP (OFF below keeps them for the next run).
import glob, json, math, os, sys
import numpy as np, rasterio
DTM = os.environ.get( 'DTM', '.cache/dtm' ); SHEETS = {}
OFF = json.load( open( 'scripts/levels/lane-off.json' ) ) if os.path.exists( 'scripts/levels/lane-off.json' ) else []
SKIP = OFF + [ list( map( float, s.split( ',' ) ) ) for s in os.environ.get( 'SKIP', '' ).split() ]
def ground( x, z ):
	E, N = x + 542000, 6589000 - z; e, n = int( E // 5000 ) * 5, int( N // 5000 ) * 5
	s = '%d%d%d%d%d' % ( ( n - 5900 ) // 100, ( e - 200 ) // 100, ( n - 5900 ) % 100 // 10, ( e - 200 ) % 100 // 10, 1 + ( e % 10 >= 5 ) + 2 * ( n % 10 >= 5 ) )
	if s not in SHEETS:
		try: d = rasterio.open( '%s/%s.tif' % ( DTM, s ) ); SHEETS[ s ] = ( d.read( 1 ), d.transform )
		except Exception: SHEETS[ s ] = None
	if SHEETS[ s ] is None: return None
	a, t = SHEETS[ s ]; c, r = int( ( E - t.c ) / t.a ), int( ( N - t.f ) / t.e ); q = a[ max( 0, r - 1 ):r + 2, max( 0, c - 1 ):c + 2 ]
	return float( np.median( q ) ) if q.size and abs( np.median( q ) ) < 500 else None
L = json.load( open( 'src/way-levels.json' ) ); WL = L[ 'ways' ]
OWN = [ o for f in ( 'src/garage-ramps.json', 'src/hand-tunnels.json' ) for r in json.load( open( f ) ) for o in [ r.get( 'p' ) or r.get( 'l' ) ] ] # sunk ramps and hand tunnels have their own floors
OWN = [ ( o[ k ], o[ k + 1 ] ) for o in OWN for k in range( 0, len( o ) - 1, 3 if len( o ) % 2 else 2 ) ]
# every way's vertices with the height the game has now (way-levels over the map)
def level( wid, x, z, y ):
	P = WL.get( str( wid ) )
	if not P: return y
	best = None
	for a, b in zip( P, P[ 1: ] ):
		dx, dz = b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ]; l = dx * dx + dz * dz or 1; t = min( 1, max( 0, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l ) ); e = math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z )
		if best is None or e < best[ 1 ]: best = ( a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, e )
	return best[ 0 ] if best[ 1 ] < 2 else y
WAYS = {}; HOLD = set(); key = lambda x, z: ( round( x, 1 ), round( z, 1 ) )
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		for w in json.loads( line.partition( '\t' )[ 2 ] or '{}' ).get( 'w', [] ):
			if len( w ) < 13 or w[ 0 ] > 3 or not isinstance( w[ 9 ], list ): continue
			q = w[ 7 ]
			for k in range( len( w[ 9 ] ) ):
				if w[ 0 ] < 3 or w[ 4 ]: HOLD.add( key( q[ 2 * k ], q[ 2 * k + 1 ] ) )
			if w[ 0 ] == 3: WAYS.setdefault( w[ 12 ], [] ).append( ( w[ 11 ][ 1 ] if len( w ) > 11 and w[ 11 ] else 0, w ) )
S = [ s for v in json.load( open( 'scripts/health/latest/steps.json' ) ).values() for s in v[ 'steps' ] ]
DY = {}; HELP = []
for s in S:
	x0, z0 = s[ 0 ], s[ 1 ]
	if any( math.hypot( a[ 0 ] - x0, a[ 1 ] - z0 ) < 12 for a in SKIP ) or any( math.hypot( a[ 0 ] - x0, a[ 1 ] - z0 ) < 45 for a in OWN ): continue
	got = {}; bad = False
	for wid, ps in WAYS.items():
		for _, w in ps:
			q = w[ 7 ]
			if w[ 4 ] or min( abs( q[ i ] - x0 ) + abs( q[ i + 1 ] - z0 ) for i in range( 0, len( q ) - 1, 2 ) ) > 60: continue
			for k in range( len( w[ 9 ] ) ):
				x, z = q[ 2 * k ], q[ 2 * k + 1 ]; d = math.hypot( x - x0, z - z0 )
				if d > 22: continue
				g = ground( x, z )
				if g is None: bad = True; continue
				y = level( wid, x, z, w[ 9 ][ k ] ); e = g - y
				if d < 14 and abs( e ) > 1.0: bad = True # a ramp, a garage, a passage: not this fault
				if key( x, z ) in HOLD: continue
				got[ ( wid, key( x, z ) ) ] = e * min( 1, max( 0, ( 22 - d ) / 14 ) )
	if bad or not any( abs( e ) > 0.1 for e in got.values() ): continue
	HELP.append( s )
	for k, e in got.items():
		if abs( e ) > abs( DY.get( k, 0 ) ): DY[ k ] = e
ROWS = {}
for wid in { k[ 0 ] for k in DY }:
	P = []; seen = set()
	for _, w in sorted( WAYS[ wid ], key = lambda p: p[ 0 ] ):
		for k in range( len( w[ 9 ] ) ):
			x, z = w[ 7 ][ 2 * k ], w[ 7 ][ 2 * k + 1 ]
			if key( x, z ) in seen: continue
			seen.add( key( x, z ) ); y = level( wid, x, z, w[ 9 ][ k ] ) + DY.get( ( wid, key( x, z ) ), 0 ); P.append( [ x, z, round( y, 2 ), round( w[ 9 ][ k ] - y, 2 ) + 0.0 ] )
	if len( P ) > 1 and max( math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) for a, b in zip( P, P[ 1: ] ) ) < 60: ROWS[ str( wid ) ] = P
for s in HELP: print( '%9.1f %9.1f  %+.2f  way %s' % tuple( s[ :4 ] ) )
print( len( S ), 'places,', len( HELP ), 'to try,', len( ROWS ), 'ways' )
json.dump( { 'help': HELP, 'rows': ROWS }, open( sys.argv[ 1 ], 'w' ) )
if os.environ.get( 'WRITE' ):
	json.dump( ROWS, open( 'scripts/levels/lane-rows.json', 'w' ), separators = ( ',', ':' ) ); WL.update( ROWS ); json.dump( L, open( 'src/way-levels.json', 'w' ), separators = ( ',', ':' ) )
