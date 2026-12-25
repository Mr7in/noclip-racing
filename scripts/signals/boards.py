# Every board and sign the labels name (labels.txt, labels-boards.txt), drawn from its words: board( spec, measured [ ( w, h ) ] ) -> a plate in plates.S.
# The syntax is in the head of labels-boards.txt. Words, numbers and arrows come from the photos; the size from the photo's own box.
#   python3 scripts/signals/boards.py out.png      a sheet of all of them
import sys, math, re, numpy as np
sys.path.insert( 0, 'scripts/signals' ); from plates import *; import plates
ARROWS = { 'L', 'S', 'R', 'SL', 'SR', 'Lc', 'Rc', 'LL', 'LLL', 'RR', 'LU', 'RU', 'LR', 'LSR', 'SLL', 'D', 'M', 'Sj' }
def arr( t, x, y, z, k, col = K ):
	c = t.c
	if k in ( 'LL', 'LLL', 'RR' ):
		n = len( k )
		for i in range( n ): t.arrow( x + ( .22 if k[ 0 ] == 'L' else 0 ) * z * ( 1 - i / max( n - 1, 1 ) ) + ( .22 * z * i / ( n - 1 ) if k[ 0 ] == 'R' else 0 ), y + z * .28 * i - z * .08, z * .78, k[ 0 ], col )
	elif k in ( 'LR', 'LSR' ):
		c.save(); c.translate( x, y ); c.scale( z, z ); c.set_source_rgb( *col ); c.set_line_width( .12 )
		if k == 'LR': c.move_to( .5, .92 ); c.line_to( .5, .42 ); c.stroke()
		c.move_to( .24, .42 if k == 'LR' else .58 ); c.line_to( .76, .42 if k == 'LR' else .58 ); c.stroke(); e = .42 if k == 'LR' else .58
		for q, s in ( ( .22, -1 ), ( .78, 1 ) ): c.move_to( q + s * .2, e ); c.line_to( q, e - .17 ); c.line_to( q, e + .17 ); c.close_path(); c.fill()
		c.restore()
		if k == 'LSR': t.arrow( x, y, z, 'S', col, .12 )
	elif k == 'SLL': t.arrow( x, y, z, 'SL', col ); c.save(); c.translate( x, y ); c.scale( z, z ); c.set_source_rgb( *col ); c.set_line_width( .12 ); c.move_to( .6, .84 ); c.line_to( .3, .84 ); c.stroke(); c.move_to( .1, .84 ); c.line_to( .3, .7 ); c.line_to( .3, .98 ); c.close_path(); c.fill(); c.restore()
	elif k == 'D': c.save(); c.translate( x, y + z ); c.scale( 1, -1 ); t.arrow( 0, 0, z, 'S', col ); c.restore()
	else: t.arrow( x, y, z, 'Sj' if k == 'M' else k, col )
def grey( t ): t.c.set_source_rgb( .8, .8, .8 )
def small(): # signs on the posts the pilot had no need of
	disc, ring, slash = plates.disc, plates.ring, plates.slash; t = plates.disc( 'left' ); ring( t, BLUE, W, .03 ); c = t.c; c.set_source_rgb( *W ); c.translate( .5, .5 ); c.rotate( math.radians( 45 ) ); c.rectangle( -.055, -.3, .11, .36 ); c.move_to( 0, .3 ); c.line_to( .19, .04 ); c.line_to( -.19, .04 ); c.close_path(); c.fill()
	t = plates.disc( 'noentry' ); ring( t, RED, W, .02 ); t.c.set_source_rgb( *W ); t.c.rectangle( .17, .41, .66, .18 ); t.c.fill()
	for n in ( 'nostop', 'nopark' ): t = plates.disc( n ); ring( t, BLUE, RED, .1 ); slash( t ); ( t.c.move_to( .84, .16 ), t.c.line_to( .16, .84 ), t.c.stroke() ) if n == 'nostop' else None
	for n, w in ( ( 'v30', '30' ), ( 'v40', '40' ), ( 'v50', '50' ), ( 'v70', '70' ), ( 'h35', '3,5m' ), ( 'h44', '4,4m' ), ( 't30', '30t' ) ): t = plates.disc( n ); ring( t, W, RED, .11 ); t.text( .5, .5 + ( .17 if n[ 0 ] == 'v' else .09 ), .34 if n[ 0 ] == 'v' else .2, w, K, .5, .62 )
	t = plates.disc( 'noT' ); ring( t, W, RED, .11 ); c = t.c; c.set_source_rgb( *K ); c.rectangle( .22, .36, .36, .2 ); c.rectangle( .6, .42, .16, .14 ); c.fill(); [ ( c.arc( a, .6, .045, 0, 7 ), c.fill() ) for a in ( .3, .42, .68 ) ]
	t = T( 'prio', .7, .7 ); c = t.c; c.set_source_rgb( *W ); c.paint()
	for r, col in ( ( .345, K ), ( .335, W ), ( .24, YEL ) ): c.move_to( .35, .35 - r ); c.line_to( .35 + r, .35 ); c.line_to( .35, .35 + r ); c.line_to( .35 - r, .35 ); c.close_path(); c.set_source_rgb( *col ); c.fill()
	t = T( 'stop', .75, .75 ); c = t.c; c.set_source_rgb( *RED ); c.paint(); c.set_source_rgb( *W ); c.set_line_width( .025 )
	for i in range( 8 ): a = math.radians( 22.5 + 45 * i ); ( c.line_to if i else c.move_to )( .375 + .37 * math.cos( a ), .375 + .37 * math.sin( a ) )
	c.close_path(); c.stroke(); t.text( .375, .46, .2, 'STOP', W, .5, .58 )
	t = T( 'bikex', .7, .7 ); t.plate( BLUE, W, .015 ); t.tri( .09, .1, .52, W, W, .02 ); c = t.c; c.set_source_rgb( *K ); c.set_line_width( .02 )
	for a in ( .265, .435 ): c.new_sub_path(); c.arc( a, .47, .065, 0, 7 ); c.stroke()
	for p in ( ( .265, .47, .32, .38, .41, .38, .435, .47 ), ( .32, .38, .36, .47, .265, .47 ), ( .36, .47, .41, .38, .4, .34, .43, .34 ) ): c.move_to( *p[ :2 ] ); [ c.line_to( p[ k ], p[ k + 1 ] ) for k in range( 2, len( p ), 2 ) ]; c.stroke()
	t = T( 'led', 1.3, .5 ); t.plate( ( .03, .03, .035 ), ( .2, .21, .22 ), .03 )
	t = T( 'led50', .95, .95 ); t.plate( ( .03, .03, .035 ), ( .2, .21, .22 ), .03 ); c = t.c; c.set_source_rgb( .95, .1, .08 ); c.set_line_width( .06 ); c.arc( .475, .475, .36, 0, 7 ); c.stroke(); t.text( .475, .61, .28, '50', ( 1, .85, .6 ), .5 )
def dash( t ): return { 'r': RED, 'g': GREEN, 'w': W, 'y': YEL }[ t ]
def row( r ): # -> ( colour, [ token ] )
	q = r.split(); col = q.pop( 0 ) if len( q ) > 1 and q[ 0 ] in ( 'b', 'n' ) else 'w'; o = []
	for t in q:
		if t in ARROWS: o.append( ( 'a', t ) )
		elif re.match( r'^r\d+$', t ): o.append( ( 't', t[ 1: ], RED ) )
		elif re.match( r'^g\d+$', t ): o.append( ( 't', 'E ' + t[ 1: ], GREEN ) )
		elif re.match( r'^w\d+$', t ): o.append( ( 't', t[ 1: ], W ) )
		elif re.match( r'^y\d+$', t ): o.append( ( 't', t[ 1: ], YEL ) )
		elif t[ 0 ] == '@': o.append( ( 'i', t[ 1: ] ) )
		elif o and o[ -1 ][ 0 ] == 'w': o[ -1 ] = ( 'w', o[ -1 ][ 1 ] + ' ' + t )
		else: o.append( ( 'w', t ) )
	return col, o
CAP = .15; TAG = .2; ROW = .265; AR = .3; SIDE = .42
def width( t, k ):
	if k[ 0 ] == 'a': return AR
	if k[ 0 ] == 'i': return .3 if k[ 1 ] == 'ship' else .24
	if k[ 0 ] == 't': t.c.set_font_size( TAG ); return t.c.text_extents( k[ 1 ] )[ 4 ] * .92 + TAG * .5
	t.c.set_font_size( CAP / .72 ); return t.c.text_extents( k[ 1 ] )[ 4 ] + .05
def icon( t, k, x, y ):
	if k == 'ship': t.ship( x, y - .01, .28, .22 )
	elif k == 'plane': t.plane( x, y, .2 )
	else: t.rr( x, y, .2, .2, .02, BLUE ); t.bus( x + .03, y + .04, .14 ) if k in ( 'bus', 'truck' ) else t.text( x + .1, y + .165, .13, 'P', W, .5 )
def board( spec, seen = () ):
	if spec in S: return S[ spec ]
	blue = spec[ :2 ] == 'b ' and '|' in spec; q = ( spec[ 2: ] if blue else spec ).split( '|' )
	if all( p in ARROWS or p == 'busS' for p in q ): # arrows side by side
		n = len( q ); w, h = ( .8, .8 ) if n == 1 else ( .4 * n + .12, .75 ); t = T( spec, w, h ); fg = W if blue else K; t.plate( BLUE if blue else W, W if blue else K )
		if n == 1: arr( t, .1, .09, .6, q[ 0 ], fg )
		for i, p in enumerate( q if n > 1 else [] ):
			x = .06 + .4 * i
			if p == 'busS': t.rr( x + .02, .04, .36, .67, .03, BLUE ); t.arrow( x + .05, .06, .3, 'S', W ); t.bus( x + .09, .44, .22 )
			else: t.c.save(); t.c.translate( x - .03, .1 ); t.c.scale( .82, 1 ); arr( t, 0, 0, .56, p, fg ); t.c.restore()
			if i: t.c.set_source_rgb( *fg ); t.c.rectangle( x - .005, .1, .012, .55 ); t.c.fill()
		return t
	l, _, r = spec.partition( ' > ' ) if ' > ' in spec else ( '', '', spec ); r, _, e = r.partition( ' < ' ); l, e = l.strip(), e.strip(); assert l in ARROWS | { '' } and e in ARROWS | { '' }, spec
	R = [ row( v.strip() ) for v in r.split( ' / ' ) ]; probe = S.pop( 'probe', None ) or T( 'probe', 1, 1 ); S.pop( 'probe' ); ws = [ [ width( probe, k ) for k in o ] for _, o in R ]; one = len( R ) == 1
	x0 = SIDE if l else .07; inner = max( sum( v ) + .035 * len( v ) for v in ws ) + .04; w = x0 + inner + ( SIDE if e else .07 ); h = ROW * len( R ) + ( .13 if one else .09 ); 
	m = [ v for v in seen if v[ 0 ] > 1.05 ]; k = float( np.clip( np.median( [ v[ 0 ] for v in m ] ) / w, .85, 1.25 ) ) if m else 1.0
	allb = all( c == 'b' for c, _ in R ); t = T( spec, w * k, h * k ); t.c.scale( k, k ); t.w, t.h = w, h; t.plate( BLUE if allb else W, W if allb else K ); y = ( h - ROW * len( R ) ) / 2; fg = W if allb else K
	i = 0
	while i < len( R ): # panels of another colour behind their rows
		n = i
		while n < len( R ) and R[ n ][ 0 ] == R[ i ][ 0 ]: n += 1
		if R[ i ][ 0 ] != 'w' and not allb: t.rr( x0 - .03, y + ROW * i + .012, inner + .05, ROW * ( n - i ) - .024, .03, BLUE if R[ i ][ 0 ] == 'b' else BROWN )
		i = n
	if l: arr( t, .03, h / 2 - .19, .38, l, fg )
	if e: arr( t, w - .41, h / 2 - .19, .38, e, fg )
	lead = max( [ sum( a + .035 for a, k2 in zip( v, o ) if k2[ 0 ] in 'ti' ) for ( _, o ), v in zip( R, ws ) if o and o[ 0 ][ 0 ] in 'ti' ] + [ 0 ] )
	for i, ( ( c, o ), v ) in enumerate( zip( R, ws ) ):
		yy = y + ROW * i; x = x0; col = K if c == 'w' else W; right = x0 + inner - .02
		tail = o[ -1 ][ 0 ] == 'a' and len( o ) > 1
		if tail: arr( t, right - AR + .02, yy - .02, AR, o[ -1 ][ 1 ], col ); right -= AR
		for j, ( k2, a ) in enumerate( zip( o[ :-1 ] if tail else o, v ) ):
			if k2[ 0 ] == 'a': arr( t, x, yy - .02, AR, k2[ 1 ], col )
			elif k2[ 0 ] == 't': t.tag( x, yy + .032, TAG, k2[ 1 ], k2[ 2 ], tc = K if k2[ 2 ] in ( W, YEL ) else W )
			elif k2[ 0 ] == 'i': icon( t, k2[ 1 ], x, yy + .032 )
			else:
				if e and not j and not tail and len( o ) == 1 and not l: x = right - a + .03 # (words lean to the arrow)
				t.text( x + .01, yy + .21, CAP, k2[ 1 ], col, 0, right - x )
			x += a + .035
	t.w, t.h = w * k, h * k; return t
if __name__ == '__main__':
	import place as P, collections, cv2; common(); small(); seen = collections.defaultdict( list )
	for k, a, g in P.structures():
		for b in g[ 'beam' ]: seen[ b[ 1 ] ].append( ( b[ 3 ], b[ 4 ] ) )
		for i, n in g[ 'on' ]:
			for f in n[ 'above' ] + n[ 'low' ] + [ s[ 1 ] for s in n[ 'side' ] ]: seen[ f ]
	for f in seen: board( f, seen[ f ] )
	P2, H = pack( 2048 ); im = np.full( ( H, 2048, 3 ), 90, np.uint8 )
	for n, ( x, y ) in P2.items(): t = S[ n ]; im[ y:y + t.H, x:x + t.W ] = np.frombuffer( t.im.get_data(), np.uint8 ).reshape( t.H, t.im.get_stride() // 4, 4 )[ :, :t.W, :3 ]
	cv2.imwrite( sys.argv[ 1 ], im ); print( len( S ), H )
