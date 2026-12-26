# From the things an approach shows (assemble.py) to portals, masts and lone poles, with what a person read off the photo (scripts/signals/labels.txt).
#   labels.txt, a line an approach:   j012/3  4=L 6=board text... ; x5 x7 ; p1 p9 ; arm9 ; skip ; rig      (see read())
#   layout( name, i ) -> [ { a, posts: [ c ], arm: c | None, beam: [ ( c, face, up ) ], on: [ ( post, aside, [ faces ] ) ] } ]
#   python3 scripts/signals/layout.py out.jpg [gantry | poles] from count     sheets: the photo and under it what was made of it
import json, math, os, sys, glob, re, numpy as np, cv2
sys.path.insert( 0, 'scripts/signals' ); import assemble as As
FACE = { 'turn-left': 'L', 'turn-right': 'R', 'go-straight': 'S', 'go-straight-or-turn-left': 'SL', 'go-straight-or-turn-right': 'SR', 'yield': 'yield', 'pedestrians-crossing': 'cross', 'keep-right': 'right', 'keep-left': 'left', 'pass-on-either-side': 'either', 'no-left-turn': 'noL', 'no-right-turn': 'noR', 'no-u-turn': 'noU',
	'turn-left-ahead': 'L', 'go-left': 'L', 'turn-right-ahead': 'R', 'one-way-straight': 'S', 'triple-lanes-go-straight-center-lane': 'SSS', 'no-entry': 'noentry', 'no-stopping': 'nostop', 'no-parking': 'nopark', 'priority-road': 'prio', 'stop': 'stop', 'truck-parking': 'busS', 'maximum-speed-limit-30': 'v30', 'maximum-speed-limit-40': 'v40', 'maximum-speed-limit-50': 'v50', 'maximum-speed-limit-70': 'v70', 'bicycles-crossing': 'bikex', 'turn-left-or-right': 'LR' }
BEAM = 3.7
def read( p = 'scripts/signals/labels.txt' ):
	o = {}
	for l in open( p, encoding = 'utf8' ) if os.path.exists( p ) else []:
		l = l.split( '#' )[ 0 ].strip()
		if not l: continue
		k, _, r = l.partition( ' ' ); d = o[ k ] = dict( only = 1 ) if k[ -1 ].isalpha() else {}; d.update( dict( set = {}, drop = set(), post = [], arm = [], flags = set(), add = [] ) )
		for t in [ t.strip() for t in r.split( ';' ) if t.strip() ]:
			m = re.match( r'^(\d+)=(.*)$', t )
			if m: d[ 'set' ][ int( m[ 1 ] ) ] = m[ 2 ].strip(); continue
			m = re.match( r'^\+(-?[\d.]+)(?:,(-?[\d.]+))?=(.*)$', t ) # a thing the detector missed: + where across, how high = what
			if m: d[ 'add' ].append( ( float( m[ 1 ] ), float( m[ 2 ] or 5 ), m[ 3 ].strip() ) ); continue
			for q in t.split():
				if re.match( r'^x\d+$', q ): d[ 'drop' ].add( int( q[ 1: ] ) )
				elif re.match( r'^p-?[\d.@]+$', q ): d[ 'post' ].append( float( q[ 2: ] ) if q[ 1 ] == '@' else int( q[ 1: ] ) )
				elif re.match( r'^arm', q ): d[ 'arm' ].append( q[ 3: ] )
				else: d[ 'flags' ].add( q )
	b = p.replace( '.txt', '-boards.txt' )
	for l in open( b, encoding = 'utf8' ) if os.path.exists( b ) else []:
		l = l.split( '#' )[ 0 ].strip(); k, _, r = l.partition( ' ' )
		if r.strip() in ( 'mastl', 'mastr' ): o.setdefault( k, dict( set = {}, drop = set(), post = [], arm = [], flags = set(), add = [] ) )[ 'flags' ].add( r.strip() ); continue
		for t in r.split( ';' ) if l else []:
			i, _, f = t.strip().partition( '=' )
			if f.strip() == '-': o[ k ][ 'drop' ].add( int( i ) ); o[ k ][ 'set' ].pop( int( i ), None )
			else: o[ k ][ 'set' ][ int( i ) ] = f.strip()
	return o
def face( t, lab ):
	if t[ 'id' ] in lab.get( 'set', {} ): return lab[ 'set' ][ t[ 'id' ] ]
	if t[ 'k' ] == 'light': return 'o'
	return FACE.get( t[ 'k' ].replace( 'c:', '' ) )
def layout( a, lab = {} ):
	out = []; drop = lab.get( 'drop', set() ); every = { t[ 'id' ]: t for p in a[ 'planes' ] for t in p[ 'items' ] }
	if 'skip' in lab.get( 'flags', () ): return out
	BEAM = 99 if 'pole' in lab.get( 'flags', () ) else 3.7
	for pi, p in enumerate( a[ 'planes' ] ):
		I = [ t for t in p[ 'items' ] if t[ 'id' ] not in drop and ( a[ 'shot' ] in t[ 'det' ] or t[ 'id' ] in lab.get( 'set', {} ) or 'all' in lab.get( 'flags', () ) ) ]
		if pi == 0: I = I + [ dict( id = -1 - q, k = 'add', c = c, y = y, w = .75, h = .75, n = 9, det = {}, f = f ) for q, ( c, y, f ) in enumerate( lab.get( 'add', [] ) ) ]
		f = { t[ 'id' ]: t.get( 'f' ) or face( t, lab ) for t in I }
		if 'only' in lab: # a second portal of the same approach: what its line names, and what is on its own post
			c = [ every[ q ][ 'c' ] if isinstance( q, int ) else float( q ) for q in lab[ 'post' ] ]; I = [ t for t in I if t[ 'id' ] in lab[ 'set' ] or t[ 'k' ] == 'add' or t[ 'y' ] <= BEAM + 1.5 and min( ( abs( t[ 'c' ] - q ) for q in c ), default = 9 ) < .9 ]
			if not any( t[ 'id' ] in lab[ 'set' ] or t[ 'id' ] in lab[ 'post' ] or t[ 'k' ] == 'add' for t in I ): continue
		near = [ t[ 'c' ] for t in I if t[ 'k' ] == 'light' and t[ 'y' ] <= BEAM ] + [ every[ q ][ 'c' ] if isinstance( q, int ) and q in every else float( q ) for q in lab.get( 'post', [] ) if not isinstance( q, int ) or q in every ]
		posty = lambda t: f[ t[ 'id' ] ] in ( 'yield', 'cross', 'prio', 'either', 'right', 'bikex', 'nostop' ) and any( abs( t[ 'c' ] - c ) < 1.3 for c in near ) and t[ 'id' ] not in lab.get( 'set', {} )
		L = [ t for t in I if t[ 'k' ] == 'light' or ( f[ t[ 'id' ] ] or '' )[ :1 ] == 'o' ]; B = [ t for t in I if t[ 'y' ] > BEAM and not posty( t ) ]
		core = [ t for t in B if t in L or t[ 'k' ] in ( 'board', 'c:go-straight', 'c:turn-left', 'c:turn-right', 'c:go-straight-or-turn-right', 'c:go-straight-or-turn-left' ) or f[ t[ 'id' ] ] and t[ 'id' ] in lab.get( 'set', {} ) or t[ 'k' ] == 'add' ]
		# poles: low lights within 0.9 m of each other
		P = []
		for t in sorted( [ t for t in L if t[ 'y' ] <= BEAM ], key = lambda t: t[ 'c' ] ):
			if P and t[ 'c' ] - P[ -1 ][ -1 ][ 'c' ] < .75: P[ -1 ].append( t )
			else: P.append( [ t ] )
		pc = [ sum( t[ 'c' ] for t in q ) / len( q ) for q in P ]; own = [ every[ q ][ 'c' ] if isinstance( q, int ) and q in every else float( q ) for q in lab.get( 'post', [] ) if not isinstance( q, int ) or q in { t[ 'id' ] for t in p[ 'items' ] } or q not in every ]
		g = dict( a = p[ 'a' ], posts = [], arm = None, beam = [], on = [] )
		if core:
			c0, c1 = min( t[ 'c' ] - t[ 'w' ] / 2 for t in core ), max( t[ 'c' ] + t[ 'w' ] / 2 for t in core ); arm = lab.get( 'arm', [] )
			if own: g[ 'posts' ] = sorted( own )
			else:
				l = [ c for c in pc if c0 - 7 < c < c0 + 1.3 ]; r = [ c for c in pc if c1 - 1.3 < c < c1 + 7 ]; mid = [ c for c in pc if c0 + 1.3 <= c <= c1 - 1.3 ]
				R = p[ 'rig' ] if p[ 'rig' ] and p[ 'rig' ][ 3 ] > 1 and abs( p[ 'rig' ][ 1 ] - p[ 'rig' ][ 0 ] ) > .75 * ( c1 - c0 ) and p[ 'rig' ][ 0 ] < c0 + 1.5 and p[ 'rig' ][ 1 ] > c1 - 1.5 else None
				if p[ 'rig' ] and p[ 'rig' ][ 3 ] > 2 and p[ 'rig' ][ 1 ] - p[ 'rig' ][ 0 ] > 3: # the beam as the photo frames it: a pole well past its end is another pole
					l = [ c for c in l if c > p[ 'rig' ][ 0 ] - 2.2 ] if [ c for c in r if c < p[ 'rig' ][ 1 ] + 2.2 ] else l; r = [ c for c in r if c < p[ 'rig' ][ 1 ] + 2.2 ] if l else r
				if l: g[ 'posts' ].append( max( l ) )
				elif R and not r or R and R[ 0 ] < c0 - .8: g[ 'posts' ].append( R[ 0 ] )
				if r: g[ 'posts' ].append( min( r ) )
				elif R and not l or R and R[ 1 ] > c1 + .8: g[ 'posts' ].append( R[ 1 ] )
				if len( g[ 'posts' ] ) == 2 and g[ 'posts' ][ 1 ] - g[ 'posts' ][ 0 ] < 2: g[ 'posts' ] = g[ 'posts' ][ :1 ]
				if not g[ 'posts' ]: g[ 'posts' ] = [ mid[ 0 ] if mid else c1 + .8 ]
				if len( g[ 'posts' ] ) == 2: g[ 'posts' ] = [ g[ 'posts' ][ 0 ] ] + [ m for m in mid if min( m - g[ 'posts' ][ 0 ], g[ 'posts' ][ 1 ] - m ) > 3 ] + [ g[ 'posts' ][ 1 ] ]
			if len( g[ 'posts' ] ) > 1 and lab.get( 'flags', set() ) & { 'mastl', 'mastr' }: g[ 'posts' ] = g[ 'posts' ][ :1 ] if 'mastl' in lab[ 'flags' ] else g[ 'posts' ][ -1: ]
			q = g[ 'posts' ]
			if len( q ) == 1 and c0 < q[ 0 ] - 1.2 and c1 > q[ 0 ] + 1.2: g[ 'over' ] = ( c0 - .3, c1 + .3 )
			elif len( q ) == 1: g[ 'arm' ] = c0 - .5 if q[ 0 ] > ( c0 + c1 ) / 2 else c1 + .5
			else:
				if c0 < q[ 0 ] - .9: g[ 'over' ] = ( c0 - .3, None )
				if c1 > q[ -1 ] + .9: g[ 'over' ] = ( ( g.get( 'over' ) or ( None, ) )[ 0 ], c1 + .3 )
			ym = float( np.median( [ t[ 'y' ] for t in core if t[ 'h' ] < 1.2 ] or [ t[ 'y' ] for t in core ] ) )
			for t in B:
				if f[ t[ 'id' ] ] and c0 - 1 < t[ 'c' ] < c1 + 1: g[ 'beam' ].append( ( t[ 'c' ], f[ t[ 'id' ] ], t[ 'y' ] - ym if abs( t[ 'y' ] - ym ) > .55 else 0, t[ 'w' ], t[ 'h' ], t[ 'id' ] ) )
			g[ 'beam' ].sort(); K = []
			for b in g[ 'beam' ]: # seen twice, a hand's breadth apart: one thing
				if K and K[ -1 ][ 1 ][ :1 ] == b[ 1 ][ :1 ] and b[ 0 ] - K[ -1 ][ 0 ] < ( .42 if b[ 1 ][ :1 ] == 'o' else .55 ) and abs( b[ 2 ] - K[ -1 ][ 2 ] ) < .5: continue
				K.append( b )
			g[ 'beam' ] = K
		lone = []
		for q, c in zip( P, pc ):
			i = min( range( len( g[ 'posts' ] ) ), key = lambda i: abs( g[ 'posts' ][ i ] - c ), default = None )
			S = sorted( [ t for t in I if t not in L and ( t[ 'y' ] <= BEAM + .4 or posty( t ) ) and f[ t[ 'id' ] ] and min( range( len( pc ) ), key = lambda k: abs( pc[ k ] - t[ 'c' ] ) ) == pc.index( c ) and min( abs( t[ 'c' ] - x[ 'c' ] ) for x in q ) < .95 ], key = lambda t: t[ 'y' ] ); D = []
			for t in S: # one of a kind on a post
				if not any( f[ t[ 'id' ] ] == f[ u[ 'id' ] ] and abs( t[ 'y' ] - u[ 'y' ] ) < .6 for u in D ): D.append( t )
			n = 2 if len( q ) > 1 and max( t[ 'c' ] for t in q ) - min( t[ 'c' ] for t in q ) > .22 else 1; h = q if n == 1 else [ q[ 0 ], q[ -1 ] ]; H = [ ( 0 if n == 1 else ( -.2, .2 )[ k ], [ ( 'sig', f[ t[ 'id' ] ] ) ] ) for k, t in enumerate( h ) ]
			ly = sum( t[ 'y' ] for t in q ) / len( q ); above = [ f[ t[ 'id' ] ] for t in D if t[ 'y' ] > ly and abs( t[ 'c' ] - c ) < .55 ]; low = [ f[ t[ 'id' ] ] for t in D if t[ 'y' ] <= ly ]; side = [ ( t[ 'c' ] - c, f[ t[ 'id' ] ], t[ 'y' ] - ly ) for t in D if t[ 'y' ] > ly and abs( t[ 'c' ] - c ) >= .55 ]
			node = dict( H = H, above = above, low = low, side = side, ids = [ ( t[ 'id' ], t[ 'c' ] - c ) for t in q ] )
			if i is not None and abs( g[ 'posts' ][ i ] - c ) < 1.0: g[ 'on' ].append( ( i, node ) )
			else: lone.append( dict( a = p[ 'a' ], posts = [ c ], arm = None, beam = [], on = [ ( 0, node ) ] ) )
		if core: out.append( g )
		out += lone
	return out
def draw( a, lab, W = 760, H = 74 ):
	o = np.full( ( H, W, 3 ), 40, np.uint8 ); B = [ t for p in a[ 'planes' ] for t in p[ 'items' ] if a[ 'shot' ] in t[ 'det' ] ]; G = layout( a, lab ); X = [ t[ 'c' ] for t in B ] + [ c for g in G for c in g[ 'posts' ] ]; m = min( X ) - 1; k = W / max( 6, max( X ) + 1 - m ); fx = lambda c: int( ( c - m ) * k )
	for g in G:
		beam = g[ 'arm' ] is not None or len( g[ 'posts' ] ) > 1 or bool( g.get( 'over' ) )
		for c in g[ 'posts' ]: cv2.line( o, ( fx( c ), H - 2 ), ( fx( c ), 14 if beam else 36 ), ( 200, 200, 200 ), 3 )
		if beam: e = g[ 'posts' ] + ( [ g[ 'arm' ] ] if g[ 'arm' ] is not None else [] ) + [ v for v in g.get( 'over', () ) if v is not None ]; cv2.line( o, ( fx( min( e ) ), 14 ), ( fx( max( e ) ), 14 ), ( 200, 200, 200 ), 2 )
		for q in g[ 'beam' ]: s = q[ 1 ][ :9 ]; cv2.putText( o, s, ( fx( q[ 0 ] ) - 4 * len( s ), 26 if q[ 1 ][ 0 ] != 'o' else 12 ), 0, .42, ( 0, 255, 255 ) if q[ 1 ][ 0 ] != 'o' else ( 90, 255, 90 ), 1, cv2.LINE_AA )
		for i, n in g[ 'on' ]:
			s = '+'.join( h[ 1 ][ 0 ][ 1 ] for h in n[ 'H' ] ); c = fx( g[ 'posts' ][ i ] ); cv2.putText( o, s, ( c + 4, 56 ), 0, .42, ( 90, 255, 90 ), 1, cv2.LINE_AA ); s = ' '.join( [ v[ 0 ] if v[ :5 ] == 'cross' else v[ :6 ] for v in n[ 'above' ] ] + [ '~' + v[ 1 ][ :3 ] for v in n[ 'side' ] ] ); cv2.putText( o, s, ( c + 4, 42 ), 0, .38, ( 255, 220, 120 ), 1, cv2.LINE_AA ); cv2.putText( o, ' '.join( n[ 'low' ] ), ( c + 4, 69 ), 0, .38, ( 255, 220, 120 ), 1, cv2.LINE_AA )
	return o
TWIN = {}
def everything( kind ):
	L = []; own = [ ( j[ 'c' ], j[ 'r' ] ) for n, j in json.load( open( 'src/signals-data.json' ) ).items() if not re.match( r'^j\d', n ) ]; cen = { j[ 'name' ]: j[ 'c' ] for j in json.load( open( '.cache/sig/junctions.json' ) ) }; lab = read(); seen = []
	for p in sorted( glob.glob( '.cache/sig/a/j*.json' ) ):
		n = os.path.basename( p )[ :-5 ]
		if any( math.dist( cen[ n ], c ) < r - 8 for c, r in own ): continue # (built by hand already)
		for a in json.load( open( p ) ):
			if not a[ 'shot' ]: continue
			S = [ t for q in a[ 'planes' ] for t in q[ 'items' ] if a[ 'shot' ] in t[ 'det' ] ]; hi = [ t for t in S if t[ 'y' ] > 3.7 and t[ 'k' ] in ( 'light', 'board', 'sign', 'c:go-straight', 'c:turn-left', 'c:turn-right' ) ]
			if not any( t[ 'k' ] == 'light' for q in a[ 'planes' ] for t in q[ 'items' ] ) and not hi: continue
			hard = [ t for t in hi if t[ 'k' ] != 'sign' or t[ 'y' ] < 7.4 ]; big = bool( hard ) and max( t[ 'det' ][ a[ 'shot' ] ][ 3 ] - t[ 'det' ][ a[ 'shot' ] ][ 1 ] for t in hard ) > .02
			big = big and ( any( t[ 'k' ] != 'sign' for t in hard ) or len( hard ) > 1 or n < 'j217' )
			r = math.radians( a[ 'h' ] ); q = a[ 'planes' ][ 0 ]; I = hi or [ t for t in S if t[ 'k' ] == 'light' ] or S; c = sum( t[ 'c' ] for t in I ) / len( I ); w = ( a[ 'x' ] + q[ 'a' ] * math.sin( r ) + c * math.cos( r ), a[ 'z' ] - q[ 'a' ] * math.cos( r ) + c * math.sin( r ), a[ 'h' ], len( S ), big, n, a )
			L.append( w )
	out = []
	for w in L: # one portal seen from two approaches of the map: the one that shows more (or that has a label)
		key = lambda w: ( '%s/%d' % ( w[ 5 ], w[ 6 ][ 'i' ] ) in lab, w[ 3 ] ); t = next( ( v for v in out if math.hypot( v[ 0 ] - w[ 0 ], v[ 1 ] - w[ 1 ] ) < 7 and abs( ( v[ 2 ] - w[ 2 ] + 180 ) % 360 - 180 ) < 20 and v[ 4 ] == w[ 4 ] and w[ 5 ] >= 'j217' ), None )
		if t is None: out.append( w )
		elif key( w ) > key( t ): out[ out.index( t ) ] = w; TWIN[ '%s/%d' % ( t[ 5 ], t[ 6 ][ 'i' ] ) ] = '%s/%d' % ( w[ 5 ], w[ 6 ][ 'i' ] )
	out.sort( key = lambda w: ( w[ 5 ], w[ 6 ][ 'i' ] ) )
	return [ ( w[ 5 ], w[ 6 ] ) for w in out if w[ 4 ] == ( kind == 'gantry' ) ]
def todo(): lab = read(); return [ '%s/%d' % ( n, a[ 'i' ] ) for n, a in everything( 'gantry' ) if '%s/%d' % ( n, a[ 'i' ] ) not in lab and n >= 'j217' ]
if __name__ == '__main__':
	out, kind = sys.argv[ 1:3 ]; lab = read(); V = []; L = everything( kind )
	if sys.argv[ 3 ] == 'todo': q = todo()[ int( sys.argv[ 4 ] ):int( sys.argv[ 4 ] ) + int( sys.argv[ 5 ] ) ]; sys.argv = sys.argv[ :3 ] + q
	L = L[ int( sys.argv[ 3 ] ):int( sys.argv[ 3 ] ) + int( sys.argv[ 4 ] ) ] if len( sys.argv ) == 5 and sys.argv[ 3 ].isdigit() else [ ( n, a ) for n, a in L if '%s/%d' % ( n, a[ 'i' ] ) in sys.argv[ 3: ] ]
	for n, a in L:
		v = As.view( n, a, 500, 190 )
		if v is None: continue
		V.append( np.vstack( [ v, draw( a, lab.get( '%s/%d' % ( n, a[ 'i' ] ), {} ), 500 ) ] ) ); T = [ t for p in a[ 'planes' ] for t in p[ 'items' ] if a[ 'shot' ] in t[ 'det' ] ]
		print( '%s/%d' % ( n, a[ 'i' ] ), ' '.join( '%d:%s%s' % ( t[ 'id' ], '' if t[ 'k' ] == 'light' else FACE.get( t[ 'k' ][ 2: ], t[ 'k' ].replace( 'c:', '' )[ :9 ] ), '@%.0f,%.0f' % ( t[ 'c' ], t[ 'y' ] ) ) for t in T if t[ 'k' ] == 'light' or t[ 'y' ] > BEAM ) )
	while len( V ) % 3: V.append( np.zeros_like( V[ 0 ] ) )
	cv2.imwrite( out, np.vstack( [ np.hstack( V[ i:i + 3 ] ) for i in range( 0, len( V ), 3 ) ] ), [ 1, 86 ] )
