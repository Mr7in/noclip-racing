# Footbridges that sag to the ground at their ends (map health steps, find 2283,12329, 18 Dec 2026). The map build eased a footbridge's
# ends onto the smoothed 5 m terrain, which has no 6 m wide bank: the deck came down 1.5..3.5 m early (onto the street beside the
# motorway) and the path up to it lay on the flat. Re-reads the deck and the paths that run up to it off the 1 m lidar:
#   python3 scripts/levels/foot-levels.py          PLACES -> src/foot-levels.json ([ { id, why, p: [ [ x, z, y, ... ], ... ] the deck, then each path, tails? } ])
#   python3 scripts/levels/foot-levels.py find     footbridges whose deck lies 1 m+ under the lidar (look at each on the photo)
# roads.js `footLevels` puts the heights on the deck pieces (d.d) and on the footway pieces (d.w, kinds 4..6) along the line; a footway
# with heights of its own shapes the ground like a street does, so the bank stands under it.
import json, glob, math, os, sys, numpy as np
exec( open( 'scripts/health/scan.py' ).read().split( 'def boxes()' )[ 0 ].replace( 'os.path.abspath( __file__ )', repr( os.path.abspath( 'scripts/health/scan.py' ) ) ) )
sys.path.insert( 0, 'scripts/terrain' ); from model import tile
def lid( x, z, h = 1, pc = 50 ):
	E, N = x + 542000, 6589000 - z; a = sheet( int( N // 1000 ), int( E // 1000 ) )
	if a is None: return None
	i, j = int( E % 1000 ), int( 999 - N % 1000 ); return float( np.percentile( a[ max( 0, j - h ):j + h + 1, max( 0, i - h ):i + h + 1 ], pc ) )
def ter( x, z ):
	u, v = ( x + 16000 ) / 5, ( 19000 - z ) / 5; i, j = int( u ), int( v ); u -= i; v -= j
	q = [ float( tile( 's', ( i + a ) // 400, ( j + b ) // 400 )[ ( j + b ) % 400, ( i + a ) % 400 ] ) for b in ( 0, 1 ) for a in ( 0, 1 ) ]
	return ( q[ 0 ] * ( 1 - u ) + q[ 1 ] * u ) * ( 1 - v ) + ( q[ 2 ] * ( 1 - u ) + q[ 3 ] * u ) * v
DECKS, WALKS, ROADS = [], [], [] # (ROADS: what a pier may not stand on: car ways and tracks, with the half width)
for f in glob.glob( 'public/city/pk_o_*.txt' ):
	for line in open( f, encoding = 'utf8' ):
		d = json.loads( line.partition( '\t' )[ 2 ] or '{}' )
		for p in d.get( 'd', [] ):
			if p[ 0 ] > 3: DECKS.append( [ ( p[ 4 ][ k ], p[ 4 ][ k + 1 ], p[ 4 ][ k + 2 ] ) for k in range( 0, len( p[ 4 ] ) - 2, 3 ) ] )
		for r in d.get( 'r' ) or []: ROADS.append( ( 1.6, [ ( r[ k ], r[ k + 1 ] ) for k in range( 2, len( r ) - 1, 2 ) ] ) )
		for w in d.get( 'w', [] ):
			if w[ 0 ] < 4: ROADS.append( ( w[ 1 ] / 2 + 1.2, [ ( w[ 7 ][ k ], w[ 7 ][ k + 1 ] ) for k in range( 0, len( w[ 7 ] ) - 1, 2 ) ] ) )
			if w[ 0 ] > 3 and not w[ 4 ]: WALKS.append( [ ( w[ 7 ][ k ], w[ 7 ][ k + 1 ] ) for k in range( 0, len( w[ 7 ] ) - 1, 2 ) ] )
seg = lambda p, a, b: ( lambda t: math.hypot( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t - p[ 0 ], a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t - p[ 1 ] ) )( max( 0, min( 1, ( ( p[ 0 ] - a[ 0 ] ) * ( b[ 0 ] - a[ 0 ] ) + ( p[ 1 ] - a[ 1 ] ) * ( b[ 1 ] - a[ 1 ] ) ) / ( ( b[ 0 ] - a[ 0 ] ) ** 2 + ( b[ 1 ] - a[ 1 ] ) ** 2 or 1 ) ) ) )
if sys.argv[ 1: ] == [ 'find' ]:
	W = [ [ ( r[ k ], r[ k + 1 ] ) for k in range( 0, len( r ), 2 ) ] for r in json.load( open( 'src/deckwalks-data.json' ) ) ] # footways on a road's own deck: not drawn as bridges
	for D in DECKS:
		L = [ lid( *p[ :2 ] ) for p in D ]
		if len( D ) < 4 or None in L: continue
		r = sorted( abs( L[ k - 1 ] - 2 * L[ k ] + L[ k + 1 ] ) for k in range( 1, len( L ) - 1 ) )[ int( ( len( L ) - 2 ) * 0.7 ) ]; e = [ l - p[ 2 ] for l, p in zip( L, D ) ]
		if r < 0.6 and max( e ) > 1 and sum( any( seg( p, a, b ) < 2.5 for w in W for a, b in zip( w, w[ 1: ] ) ) for p in D ) < len( D ) * 0.6: print( '%9.1f %9.1f .. %9.1f %9.1f  %3d pts, ends %+.1f %+.1f, most %+.1f, rough %.2f' % ( *D[ 0 ][ :2 ], *D[ -1 ][ :2 ], len( D ), e[ 0 ], e[ -1 ], max( e ), r ) )
	sys.exit()
PLACES = [ # id, a point on the deck, why, stairs at its ends that the map has on the ground: [ x, z, y, ... ] from the deck's end down
	( 'raudalu-footbridge', ( 2272, 12314 ), 'footbridge over the motorway: its south end lay across the street at 2283,12329', None ),
	( 'kangru-footbridge', ( 4532, 11206 ), 'footbridge over the motorway, both ends 2.4 m low', None ),
	( 'ulemiste-yard-bridge', ( 4470, 1380 ), 'footbridge over the rail yard and Suur-Sojamae: lay on the tracks, 4..8 m low', 'stairs' ),
]
NETS = [ # id, a point on it, why: every deck joined to that one goes up to the lidar, with piers
	( 'vanasadam-gallery', ( 1318.3, -1221.4 ), 'the passenger gallery of Vanasadam, 750 m: lay on the quay at 2.5 m across the service ways, 9.3..7.1 m on the lidar' ),
]
out = []
def pierrow( D, ROADS ): # about every 18 m, where no road or track runs (their real places do not show on the photo)
	o, last, L, best = [], 0, 0, None; R = [ r for r in ROADS if any( math.hypot( q[ 0 ] - D[ 0 ][ 0 ], q[ 1 ] - D[ 0 ][ 1 ] ) < 400 for q in r[ 1 ] ) ]
	for a, b in zip( D, D[ 1: ] ):
		L += math.dist( a[ :2 ], b[ :2 ] ); room = min( ( seg( b, u, v ) - h for h, r in R for u, v in zip( r, r[ 1: ] ) ), default = 9 ); v = min( room, 1 ) - abs( L - last - 18 ) * 0.1
		if L - last > 9 and room > 0 and ( best is None or v > best[ 0 ] ): best = ( v, L, b, math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) )
		if L - last > 24 and best: last = best[ 1 ]; o.append( [ round( v, 2 ) for v in ( *best[ 2 ], best[ 3 ] + math.pi / 2 ) ] ); best = None
	return o
for id, at, why in NETS:
	net, rest = [], [ [ p[ :2 ] for p in D ] for D in DECKS ]; todo = [ at ]
	while todo: # decks that share an end, or end on another's side
		a = todo.pop(); hit = [ D for D in rest if any( math.dist( p, a ) < 1 for p in D ) ]; rest = [ D for D in rest if D not in hit ]; net += hit
		for D in hit: todo += D
	node = lambda p: round( lid( *p, 2, 50 ), 2 )
	for i, D in enumerate( net ):
		n = len( D ); h = 8 if n > 30 else 3; Y = [ lid( *p, *( ( 3, 80 ) if n > 30 else ( 1, 50 ) ) ) for p in D ]; Y = [ float( np.median( Y[ max( 0, k - h ):k + h + 1 ] ) ) for k in range( n ) ]; # (a long one: the mapped line runs off the gallery's side here and there)
		Y = [ float( np.mean( Y[ max( 0, k - 2 ):k + 3 ] ) ) for k in range( n ) ]
		for e, st in ( ( 0, 1 ), ( n - 1, -1 ) ): # joints at one height (the lidar's there); a free end near the ground eases onto the game's
			joint = any( math.dist( D[ e ], p ) < 1 for E in net if E is not D for p in E ); g = ter( *D[ e ] ); dy = node( D[ e ] ) - Y[ e ] if joint else g - Y[ e ] if abs( Y[ e ] - g ) < 2.6 else 0; l = 0; k = e
			while 0 <= k < n and l < 15: Y[ k ] += dy * ( 1 - l / 15 ); l += math.dist( D[ k ], D[ k + st ] ) if 0 <= k + st < n else 99; k += st
		R = [ ( *p, y ) for p, y in zip( D, Y ) ]; high = [ r for r in R if r[ 2 ] - ter( *r[ :2 ] ) > 3 ]
		out.append( { 'id': '%s-%d' % ( id, i ), 'why': why, 'p': [ [ round( v, 2 ) for p in R for v in p ] ], 'piers': pierrow( high, ROADS ) if len( high ) > 6 else [] } )
		print( id, i, n, [ round( y, 1 ) for y in Y ][ ::max( 1, n // 8 ) ], len( out[ -1 ][ 'piers' ] ), 'piers' )
for id, at, why, mode in PLACES:
	D = min( DECKS, key = lambda D: min( math.hypot( p[ 0 ] - at[ 0 ], p[ 1 ] - at[ 1 ] ) for p in D ) ); line = [ p[ :2 ] for p in D ]; more = True
	near = lambda a, b, r = 1: math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) < r
	while more: # the deck's pieces in the next chunks
		more = False
		for E in DECKS:
			q = [ p[ :2 ] for p in E ]
			for r in ( q, q[ ::-1 ] ):
				if near( line[ -1 ], r[ 0 ] ) and not near( line[ -2 ], r[ 1 ], 2 ) and r[ -1 ] not in line: line += r[ 1: ]; more = True
				elif near( line[ 0 ], r[ -1 ] ) and not near( line[ 1 ], r[ -2 ], 2 ) and r[ 0 ] not in line: line = r[ :-1 ] + line; more = True
	n0 = len( line ); Y = [ lid( *p, 1, 30 ) for p in line ] # (a little under the middle: the railings stand in the same cells)
	Y = [ float( np.median( Y[ max( 0, k - 3 ):k + 4 ] ) ) for k in range( n0 ) ]; Y = [ float( np.mean( Y[ max( 0, k - 2 ):k + 3 ] ) ) for k in range( n0 ) ]
	tails, runs, bias = [], [], [ 0, 0 ]
	for end in ( 0, 1 ):
		Q = line if end else line[ ::-1 ]; top = Y[ -1 if end else 0 ]
		if mode == 'stairs': # down the mapped stairs, straight from the deck to the ground
			S = [ [ tuple( p ) for p in ( w if near( w[ 0 ], Q[ -1 ], 3 ) else w[ ::-1 ] ) ] for w in WALKS if near( w[ 0 ], Q[ -1 ], 3 ) or near( w[ -1 ], Q[ -1 ], 3 ) ]
			S = max( S, key = lambda s: sum( map( math.dist, s, s[ 1: ] ) ) ); L = [ 0 ]
			for a, b in zip( S, S[ 1: ] ): L.append( L[ -1 ] + math.dist( a, b ) )
			foot = ter( *S[ -1 ] ); m = 3 if near( Q[ -1 ], S[ 0 ], 0.3 ) else 0; L0 = math.dist( Q[ -1 ], S[ 1 ] ) if len( S ) > 2 else 0 # (a bend: the landing is level)
			tails.append( [ round( v, 2 ) for s_, l in zip( S[ 1: ], L[ 1: ] ) for v in ( *s_, top + ( foot - top ) * max( 0, l - L0 ) / ( L[ -1 ] - L0 ) ) ] ); continue
		# every path that runs on from there, until it lies on the game's ground: edges between the places where paths meet
		todo = [ ( Q[ -1 ], Q[ -2 ], 0, None ) ]; first = True
		while todo:
			a, prev, s0, ya = todo.pop(); C = []
			for w in WALKS:
				for k, q in enumerate( w ):
					if near( q, a, 1.2 ): C += [ r for r in ( w[ k: ], w[ k::-1 ] ) if len( r ) > 1 ]
			for r in C:
				r = [ a ] + r[ 1: ]; d = math.dist( prev, a ) * math.dist( a, r[ 1 ] ) or 1
				if ( ( a[ 0 ] - prev[ 0 ] ) * ( r[ 1 ][ 0 ] - a[ 0 ] ) + ( a[ 1 ] - prev[ 1 ] ) * ( r[ 1 ][ 1 ] - a[ 1 ] ) ) / d < -0.5: continue # back the way it came
				F = []
				for u, v in zip( r, r[ 1: ] ):
					m = max( 1, math.ceil( math.dist( u, v ) / 3 ) ); F += [ ( u[ 0 ] + ( v[ 0 ] - u[ 0 ] ) * k / m, u[ 1 ] + ( v[ 1 ] - u[ 1 ] ) * k / m ) for k in range( 1, m + 1 ) ]
				y = [ lid( *p, 1, 30 ) for p in F ]; n = len( y ); y = [ float( np.median( y[ max( 0, k - 2 ):k + 3 ] ) ) for k in range( n ) ]; g = [ ter( *p ) for p in F ]
				L = sum( map( math.dist, r, r[ 1: ] ) ); y0 = ya if ya is not None else y[ 0 ]
				if abs( y[ -1 ] - y0 ) / L > 0.2: print( '   left out (stairs)', [ round( v ) for v in ( *r[ 0 ], *r[ -1 ] ) ] ); continue
				if first: bias[ end ] = y[ 0 ] - top; y0 = y[ 0 ]; first = False
				elif ya is None: y0 = top + bias[ end ]
				stop = next( ( k for k in range( n ) if abs( y[ k ] - g[ k ] ) < 0.4 ), None ); e = n - 1 if stop is None else stop
				y = [ max( y0 - 0.45 * ( k + 1 ), min( y0 + 0.45 * ( k + 1 ), q ) ) for k, q in enumerate( y[ :e + 1 ] ) ]
				if stop is not None and e > 0: y[ -1 ] = g[ e ]
				runs.append( [ ( *a, y0 ) ] + [ ( *p, q ) for p, q in zip( F, y ) ] )
				if stop is None and s0 + L < 200: todo.append( ( r[ -1 ], r[ -2 ], s0 + L, y[ -1 ] ) )
				print( '  ', id, 'path', [ round( v ) for v in ( *r[ 0 ], *F[ e ] ) ], 'level %.1f -> %.1f, the ground there %.1f' % ( y0, y[ -1 ], g[ e ] ) )
	n = len( Y ); Y = [ y + bias[ 0 ] + ( bias[ 1 ] - bias[ 0 ] ) * k / ( n - 1 ) for k, y in enumerate( Y ) ] # the railings read into the deck: it meets the paths
	rows = [ [ ( *p, y ) for p, y in zip( line, Y ) ] ] + runs
	o = { 'id': id, 'why': why, 'p': [ [ round( v, 2 ) for p in R for v in p ] for R in rows ] }
	if tails: # up in the air end to end: piers about every 18 m, where no road or track runs (their real places do not show on the photo)
		o[ 'tails' ] = tails; o[ 'piers' ] = pierrow( rows[ 0 ], ROADS )
	print( id, 'deck %d points' % n, 'railings', [ round( b, 2 ) for b in bias ], 'levels', [ round( y, 1 ) for y in Y ][ ::4 ], tails ); out.append( o )
out += [ o for o in json.load( open( 'src/foot-levels.json' ) ) if o.get( 'hand' ) ] # entries written by hand stay
open( 'src/foot-levels.json', 'w' ).write( '[\n' + ',\n'.join( json.dumps( o ) for o in out ) + '\n]\n' )
