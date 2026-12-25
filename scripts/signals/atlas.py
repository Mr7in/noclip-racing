# Every sign face of the junctions (src/signals-data.json), drawn once into one picture: public/signals/signs.webp + src/signals-atlas.json
# { name: [ x, y, w, h (px), width m, height m ] }. White boards with black arrows over the lanes, direction boards with their real words,
# the round and square signs on the posts, and the lamps' lens masks (white on black).     python3 scripts/signals/atlas.py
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
# ---- direction boards, word for word off the photos
def rows( t, x, y, h, L, x2 = None, xr = None ): # white words on the blue panel, with the road numbers in front
	for tags, word in L:
		q = x
		for n, col in tags: q = t.tag( q, y, h, n, { 'r': RED, 'g': GREEN, 'w': W }[ col ], tc = K if col == 'w' else W )
		a = max( x2 or 0, q + .04 ); t.text( a, y + h * .88, h * .74, word, W, 0, ( xr or t.w - .08 ) - a ); y += h * 1.12
t = T( 'E20E67', 1.62, .42 ); t.plate(); t.arrow( .02, .03, .36, 'S' ); t.rr( .38, .13, .2, .16, .02, BLUE ); q = t.tag( .62, .11, .2, 'E 20', GREEN ); t.tag( q, .11, .2, 'E 67', GREEN )
t = T( 'hStock', 2.7, .9 ); t.plate(); t.arrow( .02, .17, .52, 'LU' ); t.arrow( 2.17, .17, .52, 'LU' ); t.rr( .52, .1, 1.62, .48, .03, BLUE ); t.ship( .55, .17, .3, .32 ); rows( t, .9, .13, .2, [ ( [ ( 'E20', 'g' ) ], 'STOCKHOLM' ), ( [ ( 'E67', 'g' ) ], 'HELSINGI' ) ], None, 2.1 ); t.text( 2.1, .79, .15, 'KESKLINN, C', K, 1 )
def narva( t ): t.plate(); t.arrow( .02, .2, .56, 'O' ); t.rr( .5, .06, 2.12, .54, .03, BLUE ); rows( t, .55, .1, .22, [ ( [ ( '1', 'r' ), ( 'E 20', 'g' ) ], 'NARVA' ), ( [ ( '2', 'r' ), ( 'E 263', 'g' ) ], 'TARTU' ) ], 1.42, 2.56 ); t.text( 2.36, .81, .16, 'LENNUJAAM', K, 1 ); t.plane( 2.4, .65, .19 ); t.text( 2.36, 1.04, .16, 'MUSTAMÄE', K, 1 )
t = T( 'hNarva', 2.7, 1.12 ); narva( t )
t = T( 'hKeila', 2.7, 1.55 ); narva( t ); t.rr( 0, 1.12, 2.7, .43, .03, K ); t.rr( .02, 1.14, 2.66, .39, .04, BLUE ); t.arrow( .06, 1.15, .36, 'R', W ); t.tag( .56, 1.22, .22, '8', RED ); t.text( 1.35, 1.42, .17, 'KEILA', W )
t = T( 'hTabasalu', 2.7, .9 ); t.plate(); t.arrow( .02, .17, .52, 'LU' ); t.arrow( 2.17, .17, .52, 'LU' ); t.rr( .52, .1, 1.62, .33, .03, BLUE ); rows( t, .57, .15, .23, [ ( [ ( '390', 'w' ) ], 'TABASALU' ) ], None, 2.1 ); t.rr( .52, .47, 1.62, .34, .03, BROWN ); t.text( .62, .61, .1, 'Eesti Vabaõhumuuseum', W, 0, 1.45 ); t.text( .62, .77, .1, 'Estonian Open Air Museum', W, 0, 1.45 )
t = T( 'hRocca', 2.7, 1.12 ); t.plate(); t.arrow( .02, .2, .56, 'O' ); t.rr( .45, .06, 2.17, .54, .03, BLUE ); t.ship( .49, .14, .36, .38 ); rows( t, .92, .1, .22, [ ( [ ( 'E20', 'g' ) ], 'STOCKHOLM' ), ( [ ( 'E67', 'g' ) ], 'HELSINGI' ) ], None, 2.57 ); t.text( 2.36, .81, .16, 'ROCCA AL MARE', K, 1 ); t.text( 2.36, 1.04, .16, 'KESKLINN, C', K, 1 )
t = T( 'hKumu', 2.2, .9 ); t.plate(); t.arrow( .0, .25, .5, 'R' ); t.rr( .5, .06, 1.64, .34, .03, BROWN ); t.text( 1.25, .2, .11, 'KUMU', W, .5 ); t.text( 1.25, .36, .11, 'Eesti Kunstimuuseum', W, .5, 1.5 ); t.text( .52, .62, .15, 'LENNUJAAM', K, 0, 1.28 ); t.plane( 1.86, .47, .19 ); t.text( .52, .84, .15, 'MUSTAMÄE', K )
t = T( 'tKesk', 1.2, .5 ); t.plate(); t.arrow( .01, .05, .38, 'L' ); t.text( .4, .22, .13, 'KESKLINN', K, 0, .74 ); t.text( .4, .42, .13, 'CENTRE', K, 0, .74 )
t = T( 'tNarva', 2.1, 1.05 ); t.plate( BLUE, W ); [ t.arrow( .06, y, .3, 'S', W ) for y in ( .04, .37 ) ]; t.tag( .5, .08, .22, '1', RED ); t.text( .86, .28, .19, 'NARVA', W ); t.tag( .5, .41, .22, '4', RED ); t.text( .86, .61, .19, 'PÄRNU', W ); t.rr( .02, .7, 2.06, .33, .03, W ); t.arrow( .06, .71, .3, 'S' ); t.plane( .45, .75, .22 ); t.text( .86, .85, .11, 'LENNUJAAM', K, 0, 1.15 ); t.text( .86, 1, .11, 'AIRPORT', K )
t = T( 'tTartu', 1.9, 1.05 ); t.plate( BLUE, W ); [ t.arrow( .05, y, .3, 'L', W ) for y in ( .04, .37 ) ]; t.tag( .5, .08, .22, '2', RED ); t.text( .86, .28, .19, 'TARTU', W ); t.tag( .5, .41, .22, '4', RED ); t.text( .86, .61, .19, 'PÄRNU', W ); t.rr( .02, .7, 1.86, .33, .03, W ); t.arrow( .05, .71, .3, 'L' ); t.plane( .45, .75, .22 ); t.text( .82, .85, .11, 'LENNUJAAM', K, 0, 1 ); t.text( .82, 1, .11, 'AIRPORT', K )
t = T( 'tNomme', 1.45, .42 ); t.plate(); t.arrow( .02, .02, .37, 'L' ); t.text( .48, .3, .19, 'NÕMME', K, 0, .88 )
t = T( 'tPaldiski', 2.1, 1.2 ); t.plate( BLUE, W ); rows( t, .08, .07, .22, [ ( [ ( '8', 'r' ), ( 'E 265', 'g' ) ], 'PALDISKI' ), ( [ ( '390', 'w' ) ], 'KLOOGA' ), ( [ ( '8', 'r' ) ], 'KEILA' ) ], 1.02, 2.02 ); t.rr( .02, .82, 2.06, .36, .03, W ); t.text( 1.05, .97, .12, 'HAABERSTI', K, .5 ); t.text( 1.05, 1.14, .12, 'MUSTAMÄE', K, .5 )
exec( open( 'scripts/signals/boards-2.py' ).read() ) if __import__( 'os' ).path.exists( 'scripts/signals/boards-2.py' ) else None
# ---- the lamps: a lens is a white shape on black, tinted and lit by the shader
def lens( n, f ): t = T( n, .22, .22, 145 ); c = t.c; c.scale( .22, .22 ); c.set_source_rgb( 0, 0, 0 ); c.paint(); f( t, c )
def full( t, c ): c.set_source_rgb( .92, .92, .92 ); c.arc( .5, .5, .49, 0, 7 ); c.fill()
lens( 'o', full )
for n, k in ( ( 'oL', 'L' ), ( 'oS', 'S' ), ( 'oR', 'R' ), ( 'oSR', 'SR' ), ( 'oSL', 'SL' ) ): lens( n, lambda t, c, k = k: ( c.set_source_rgb( .1, .1, .1 ), c.arc( .5, .5, .49, 0, 7 ), c.fill(), t.arrow( .0, .0, 1, k, W, .19 ) ) )
t = T( 'white', .15, .15 ); t.c.set_source_rgb( 1, 1, 1 ); t.c.paint()

# ---- shelves
def pack( W0, pad = 4 ):
	x = y = pad; row = 0; P = {}
	for n in sorted( S, key = lambda n: ( - S[ n ].H, - S[ n ].W ) ):
		t = S[ n ]
		if x + t.W + pad > W0: x = pad; y += row + pad * 2; row = 0
		P[ n ] = ( x, y ); x += t.W + pad * 2; row = max( row, t.H )
	return P, y + row + pad
P, H = pack( 1024 ); H2 = 512
while H2 < H: H2 *= 2
im = np.zeros( ( H2, 1024, 3 ), np.uint8 )
for n, ( x, y ) in P.items():
	t = S[ n ]; a = np.frombuffer( t.im.get_data(), np.uint8 ).reshape( t.H, t.im.get_stride() // 4, 4 )[ :, :t.W, :3 ]; b = cv2.copyMakeBorder( a, 4, 4, 4, 4, cv2.BORDER_REPLICATE ); im[ y - 4:y + t.H + 4, x - 4:x + t.W + 4 ] = b
import os; os.makedirs( 'public/signals', exist_ok = True ); cv2.imwrite( 'public/signals/signs.webp', im, [ cv2.IMWRITE_WEBP_QUALITY, 90 ] ); cv2.imwrite( '.cache/sig/atlas.png', im )
json.dump( { 'w': 1024, 'h': H2, 't': { n: [ *P[ n ], S[ n ].W, S[ n ].H, S[ n ].w, S[ n ].h ] for n in S } }, open( 'src/signals-atlas.json', 'w' ), separators = ( ',', ':' ) )
print( len( S ), 'faces,', H, 'of', H2, os.path.getsize( 'public/signals/signs.webp' ) )
