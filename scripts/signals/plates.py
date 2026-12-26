# How a sign's face is drawn: the plate, its arrows, words, road numbers and pictures (cairo). atlas.py draws the pilot's hand-made boards with it, boards.py the whole city's.
import cairocffi as cairo, math, json, io, numpy as np, cv2
PX = 104; BLUE = ( .0, .27, .66 ); RED = ( .78, .07, .1 ); GREEN = ( 0, .42, .27 ); W = ( 1, 1, 1 ); K = ( .05, .05, .06 ); BROWN = ( .42, .2, .1 ); YEL = ( 1, .8, 0 )
S = {}
class T:
	def __init__( s, name, w, h, px = PX ):
		s.w, s.h, s.W, s.H = w, h, round( w * px ), round( h * px ); s.im = cairo.ImageSurface( cairo.FORMAT_ARGB32, s.W, s.H ); s.c = c = cairo.Context( s.im ); c.scale( s.W / w, s.H / h ); S[ name ] = s
		c.select_font_face( 'Liberation Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD )
	def rr( s, x, y, w, h, r, col, line = None, lw = .02 ):
		c = s.c; c.new_sub_path()
		for a, b, t in ( ( x + w - r, y + r, -90 ), ( x + w - r, y + h - r, 0 ), ( x + r, y + h - r, 90 ), ( x + r, y + r, 180 ) ): c.arc( a, b, r, math.radians( t ), math.radians( t + 90 ) )
		c.close_path(); c.set_source_rgb( *col )
		if line: c.fill_preserve(); c.set_source_rgb( *line ); c.set_line_width( lw ); c.stroke()
		else: c.fill()
	def plate( s, col = W, line = K, lw = .022 ):
		s.c.set_source_rgb( *line ); s.c.paint(); s.rr( lw, lw, s.w - 2 * lw, s.h - 2 * lw, .05, col ) # (the corners stay the line's colour: the plate is a rectangle in the game)
	def text( s, x, y, size, t, col = K, al = 0, wmax = None ):
		c = s.c; c.set_font_size( size / .72 ); e = c.text_extents( t ); k = min( 1, wmax / e[ 4 ] ) if wmax else 1; c.save(); c.translate( x - al * e[ 4 ] * k, y ); c.scale( k, 1 ); c.set_source_rgb( *col ); c.move_to( 0, 0 ); c.show_text( t ); c.restore(); return e[ 4 ] * k
	def tag( s, x, y, h, t, col, dash = False, tc = W ): # a road number: its box from (x, y), h high; returns the x after it
		c = s.c; c.set_font_size( h * .72 / .72 ); w = c.text_extents( t )[ 4 ] * .92 + h * .36; s.rr( x, y, w, h, h * .16, col, W if tc == W else K, .012 ); s.text( x + w / 2, y + h * .83, h * .66, t, tc, .5, w - h * .2 ); return x + w + h * .14
	def arrow( s, x, y, z, kind, col = K, lw = .13 ): # in a z x z square
		c = s.c; c.save(); c.translate( x, y ); c.scale( z, z ); c.set_source_rgb( *col ); c.set_line_width( lw ); c.set_line_cap( cairo.LINE_CAP_BUTT ); c.set_line_join( cairo.LINE_JOIN_ROUND )
		def head( px, py, a, q = .2 ): q *= lw / .13 * .5 + .5; c.save(); c.translate( px, py ); c.rotate( math.radians( a ) ); c.move_to( 0, - q * 1.05 ); c.line_to( q * .95, q * .55 ); c.line_to( - q * .95, q * .55 ); c.close_path(); c.fill(); c.restore()
		m = kind[ 0 ] in 'R' ; 
		if m: c.translate( 1, 0 ); c.scale( -1, 1 ); kind = { 'R': 'L', 'Rc': 'Lc', 'RU': 'LU' }[ kind ]
		if kind == 'S': c.move_to( .5, .92 ); c.line_to( .5, .25 ); c.stroke(); head( .5, .24, 0 )
		elif kind == 'Sj': c.move_to( .34, .94 ); c.line_to( .34, .72 ); c.curve_to( .34, .5, .62, .56, .62, .36 ); c.line_to( .62, .26 ); c.stroke(); head( .62, .24, 0 ) # (straight on, a lane's shift to the right)
		elif kind == 'L': c.move_to( .7, .92 ); c.line_to( .7, .45 ); c.curve_to( .7, .3, .62, .3, .55, .3 ); c.line_to( .3, .3 ); c.stroke(); head( .28, .3, -90 )
		elif kind == 'Lc': c.move_to( .66, .92 ); c.line_to( .66, .62 ); c.curve_to( .66, .45, .55, .42, .42, .28 ); c.stroke(); head( .38, .24, -42 )
		elif kind == 'LU': c.move_to( .56, .97 ); c.line_to( .56, .7 ); c.stroke(); c.new_sub_path(); c.arc_negative( .56, .5, .26, math.radians( 90 ), math.radians( -165 ) ); c.stroke(); head( .24, .5, -100 )
		elif kind == 'O': c.move_to( .46, .97 ); c.line_to( .46, .86 ); c.curve_to( .46, .76, .74, .78, .74, .6 ); c.curve_to( .74, .42, .46, .5, .46, .34 ); c.line_to( .46, .22 ); c.stroke(); head( .46, .2, 0 ) # (round the junction and on)
		elif kind == 'SRj': c.move_to( .28, .94 ); c.line_to( .28, .74 ); c.curve_to( .28, .54, .5, .56, .5, .36 ); c.line_to( .5, .24 ); c.stroke(); head( .5, .22, 0, .17 ); c.move_to( .28, .78 ); c.curve_to( .32, .66, .5, .66, .66, .66 ); c.stroke(); head( .74, .66, 90, .17 )
		elif kind in ( 'SR', 'SL' ):
			if kind == 'SL': c.translate( 1, 0 ); c.scale( -1, 1 )
			c.move_to( .4, .92 ); c.line_to( .4, .25 ); c.stroke(); head( .4, .22, 0, .17 ); c.move_to( .4, .8 ); c.curve_to( .4, .6, .5, .56, .66, .56 ); c.stroke(); head( .72, .56, 90, .17 )
		c.restore()
	def tri( s, x, y, z, col, line, lw, up = True ):
		c = s.c; h = z * .88; p = [ ( x, y + h ), ( x + z, y + h ), ( x + z / 2, y ) ] if up else [ ( x, y ), ( x + z, y ), ( x + z / 2, y + h ) ]
		c.move_to( *p[ 0 ] ); c.line_to( *p[ 1 ] ); c.line_to( *p[ 2 ] ); c.close_path(); c.set_line_join( cairo.LINE_JOIN_ROUND ); c.set_source_rgb( *col ); c.fill_preserve(); c.set_source_rgb( *line ); c.set_line_width( lw ); c.stroke()
	def man( s, x, y, z, col = K ): # a walker, z high
		c = s.c; c.save(); c.translate( x, y ); c.scale( z, z ); c.set_source_rgb( *col ); c.arc( .3, .1, .09, 0, 7 ); c.fill(); c.set_line_width( .13 ); c.set_line_cap( cairo.LINE_CAP_ROUND )
		c.move_to( .3, .28 ); c.line_to( .28, .56 ); c.stroke(); c.set_line_width( .09 )
		for a in ( ( .28, .56, .42, .74, .5, .95 ), ( .28, .56, .2, .76, .04, .92 ), ( .3, .28, .45, .4, .52, .5 ), ( .3, .28, .14, .4, .08, .52 ) ): c.move_to( *a[ :2 ] ); c.line_to( *a[ 2:4 ] ); c.line_to( *a[ 4: ] ); c.stroke()
		c.restore()
	def plane( s, x, y, z, col = W ):
		c = s.c; s.rr( x, y, z, z, z * .1, BLUE ); c.save(); c.translate( x + z / 2, y + z / 2 ); c.rotate( math.radians( 90 ) ); c.scale( z, z ); c.set_source_rgb( *col )
		c.move_to( 0, -.4 ); 
		for q in ( ( .07, -.3 ), ( .07, -.1 ), ( .4, .1 ), ( .4, .18 ), ( .07, .08 ), ( .05, .28 ), ( .15, .36 ), ( .15, .42 ), ( 0, .38 ), ( -.15, .42 ), ( -.15, .36 ), ( -.05, .28 ), ( -.07, .08 ), ( -.4, .18 ), ( -.4, .1 ), ( -.07, -.1 ), ( -.07, -.3 ) ): c.line_to( *q )
		c.close_path(); c.fill(); c.restore()
	def ship( s, x, y, w, h ):
		c = s.c; s.rr( x, y, w, h, h * .08, BLUE, W, .012 ); c.save(); c.translate( x, y ); c.scale( w, h ); c.set_source_rgb( *W )
		c.move_to( .12, .55 ); c.line_to( .88, .55 ); c.line_to( .78, .8 ); c.line_to( .2, .8 ); c.close_path(); c.fill(); c.rectangle( .28, .36, .44, .14 ); c.fill(); c.rectangle( .45, .2, .12, .13 ); c.fill(); c.restore()
	def bus( s, x, y, z, col = W ):
		c = s.c; s.rr( x, y, z, z * .62, z * .1, col ); c.set_source_rgb( *BLUE ); c.rectangle( x + z * .1, y + z * .1, z * .8, z * .2 ); c.fill()
		for a in ( .24, .76 ): c.arc( x + z * a, y + z * .64, z * .1, 0, 7 ); c.set_source_rgb( *col ); c.fill()

def common(): # the small signs of every junction: arrows over the lanes, the signs on the posts, the lamps' lenses
	global disc, ring, slash
	# ---- lane arrows over the lanes
	for n in ( 'L', 'Lc', 'S', 'Sj', 'R', 'Rc', 'SR', 'SRj', 'SL' ): t = T( n, .75, .75 ); t.plate(); t.arrow( .075, .06, .6, n )
	t = T( 'LSS', 1.35, .75 ); t.plate(); t.arrow( .06, .08, .58, 'L' ); t.arrow( .42, .08, .58, 'S' ); t.arrow( .74, .08, .58, 'S' )
	t = T( 'busS', .75, .75 ); t.plate( BLUE, W ); t.arrow( .2, .05, .36, 'S', W ); t.bus( .2, .42, .35 )
	# ---- on the posts (the round and three-cornered ones are cut out by the mesh, scripts keep the shape: see SHAPES in src/signals.js)
	t = T( 'yield', .8, .7 ); t.c.set_source_rgb( *RED ); t.c.paint(); t.tri( .05, .05, .7, W, RED, .1, False )
	t = T( 'cross', .7, .7 ); t.plate( BLUE, W, .015 ); t.tri( .09, .1, .52, W, W, .02 ); t.man( .245, .24, .29 )
	def disc( n, z = .7 ): t = T( n, z, z ); t.c.scale( z, z ); t.w = t.h = z; return t
	def ring( t, col, line, lw ): c = t.c; c.set_source_rgb( *line ); c.paint(); c.arc( .5, .5, .5 - lw, 0, 7 ); c.set_source_rgb( *col ); c.fill()
	def slash( t ): c = t.c; c.set_source_rgb( *RED ); c.set_line_width( .1 ); c.move_to( .16, .16 ); c.line_to( .84, .84 ); c.stroke()
	t = disc( 'noU' ); ring( t, W, RED, .11 ); t.arrow( .2, .2, .6, 'LU' ); slash( t )
	t = disc( 'noR' ); ring( t, W, RED, .11 ); t.arrow( .2, .2, .6, 'R' ); slash( t )
	t = disc( 'noL' ); ring( t, W, RED, .11 ); t.arrow( .2, .2, .6, 'L' ); slash( t )
	t = disc( 'h40' ); ring( t, W, RED, .11 ); t.text( .5, .59, .2, '4,0m', K, .5 )
	t = disc( 'bike' ); ring( t, BLUE, W, .03 ); c = t.c; c.set_source_rgb( *W ); c.set_line_width( .05 )
	for a in ( .3, .7 ): c.new_sub_path(); c.arc( a, .58, .14, 0, 7 ); c.stroke()
	for p in ( ( .3, .58, .42, .4, .62, .4, .7, .58 ), ( .42, .4, .5, .58, .3, .58 ), ( .5, .58, .62, .4, .6, .3, .68, .3 ), ( .42, .4, .4, .33, .34, .33 ) ):
		c.move_to( *p[ :2 ] ); [ c.line_to( p[ k ], p[ k + 1 ] ) for k in range( 2, len( p ), 2 ) ]; c.stroke()
	t = disc( 'either' ); ring( t, BLUE, W, .03 ); c = t.c; c.set_source_rgb( *W )
	for sd in ( -1, 1 ): c.save(); c.translate( .5 + sd * .2, .56 ); c.rotate( sd * math.radians( -45 ) ); c.rectangle( -.045, -.24, .09, .28 ); c.move_to( 0, .2 ); c.line_to( .14, .02 ); c.line_to( -.14, .02 ); c.close_path(); c.fill(); c.restore()
	t = disc( 'right' ); ring( t, BLUE, W, .03 ); c = t.c; c.set_source_rgb( *W ); c.save(); c.translate( .5, .5 ); c.rotate( math.radians( -45 ) ); c.rectangle( -.055, -.3, .11, .36 ); c.move_to( 0, .3 ); c.line_to( .19, .04 ); c.line_to( -.19, .04 ); c.close_path(); c.fill(); c.restore()
	# ---- the lamps: a lens is a white shape on black, tinted and lit by the shader
	def lens( n, f ): t = T( n, .22, .22, 145 ); c = t.c; c.scale( .22, .22 ); c.set_source_rgb( 0, 0, 0 ); c.paint(); f( t, c )
	def full( t, c ): c.set_source_rgb( .92, .92, .92 ); c.arc( .5, .5, .49, 0, 7 ); c.fill()
	lens( 'o', full )
	for n, k in ( ( 'oL', 'L' ), ( 'oS', 'S' ), ( 'oR', 'R' ), ( 'oSR', 'SR' ), ( 'oSL', 'SL' ) ): lens( n, lambda t, c, k = k: ( c.set_source_rgb( .1, .1, .1 ), c.arc( .5, .5, .49, 0, 7 ), c.fill(), t.arrow( .0, .0, 1, k, W, .19 ) ) )
	def man( t, c, go ): # the pedestrians' lights: a standing and a walking figure
		c.set_source_rgb( .1, .1, .1 ); c.arc( .5, .5, .49, 0, 7 ); c.fill(); c.set_source_rgb( *W ); c.arc( .5, .17, .09, 0, 7 ); c.fill(); c.set_line_cap( cairo.LINE_CAP_ROUND ); c.set_line_width( .17 ); c.move_to( .5, .36 ); c.line_to( .5, .58 ); c.stroke(); c.set_line_width( .1 )
		for q in ( ( ( .5, .58, .36, .74, .3, .92 ), ( .5, .58, .62, .72, .7, .9 ), ( .5, .33, .34, .44, .27, .58 ), ( .5, .33, .64, .46, .74, .5 ) ) if go else ( ( .45, .58, .44, .75, .44, .92 ), ( .55, .58, .56, .75, .56, .92 ), ( .42, .33, .36, .46, .36, .6 ), ( .58, .33, .64, .46, .64, .6 ) ) ): c.move_to( *q[ :2 ] ); c.line_to( *q[ 2:4 ] ); c.line_to( *q[ 4: ] ); c.stroke()
	lens( 'pR', lambda t, c: man( t, c, False ) ); lens( 'pG', lambda t, c: man( t, c, True ) )
	t = T( 'white', .15, .15 ); t.c.set_source_rgb( 1, 1, 1 ); t.c.paint()

def pack( W0, pad = 4 ):
	x = y = pad; row = 0; P = {}
	for n in sorted( S, key = lambda n: ( - S[ n ].H, - S[ n ].W ) ):
		t = S[ n ]
		if x + t.W + pad > W0: x = pad; y += row + pad * 2; row = 0
		P[ n ] = ( x, y ); x += t.W + pad * 2; row = max( row, t.H )
	return P, y + row + pad
