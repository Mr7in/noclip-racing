# The TLT bus depot at Kadaka tee 62a (src/bussipark.js): canopies and parked buses read off the 10 cm orthophoto.
#   bash scripts/paint/fetch-ortho.sh <dir> 537 6585 538 6587     (sheets 585537, 586537, April 2023)
#   python3 scripts/bussipark/trace.py <dir> [check.jpg]   -> src/bussipark-data.json { canopies, buses }
# Canopies: the green roofs, found by colour (oriented rectangles). Buses: the automatic search for white roofs found a
# quarter of them (most are articulated: two white halves round a grey bellows, with dark roof gear), so every bus was marked
# by eye on a 0.29 m picture (HAND: picture pixel, heading as a unit vector in the picture) and each mark is then fitted to
# the photo: the place and heading within 4 m and 8 degrees where a 2.5 x 12 m rectangle holds the most white roof.
# The depot's buses are mostly 18 m; the game has one 12 m model, so a 12 m bus stands where each real bus stood.
import sys, json, math, os
import numpy as np, cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
D = sys.argv[1]
E0, E1, N0, N1 = 537150, 537800, 6585750, 6586300
a = np.asarray( Image.open( f'{D}/586537.tif' ).convert( 'RGB' ) ); b = np.asarray( Image.open( f'{D}/585537.tif' ).convert( 'RGB' ) )
top = a[ int( ( 6587000 - N1 ) * 10 ):, int( ( E0 - 537000 ) * 10 ):int( ( E1 - 537000 ) * 10 ) ]
bot = b[ :int( ( 6586000 - N0 ) * 10 ), int( ( E0 - 537000 ) * 10 ):int( ( E1 - 537000 ) * 10 ) ]
im = np.vstack( [ top, bot ] )
s = cv2.resize( im, ( im.shape[ 1 ] // 2, im.shape[ 0 ] // 2 ), interpolation = cv2.INTER_AREA ) # 20 cm
W = lambda X, Y: ( E0 - 542000 + X * 0.2, - ( N1 - 6589000 ) + Y * 0.2 ) # 20 cm pixel -> world x, z
r, g, bl = [ s[ :, :, i ].astype( int ) for i in range( 3 ) ]

# ---- canopies ----
gm = ( ( g > r + 22 ) & ( g > bl + 8 ) & ( g > 80 ) ).astype( np.uint8 ) * 255
gm = cv2.morphologyEx( gm, cv2.MORPH_OPEN, np.ones( ( 9, 9 ), np.uint8 ) ); gm = cv2.morphologyEx( gm, cv2.MORPH_CLOSE, np.ones( ( 15, 15 ), np.uint8 ) )
n, lab, st, cen = cv2.connectedComponentsWithStats( gm )
CAN = []
for i in range( 1, n ):
	if st[ i, 4 ] * 0.04 < 120: continue
	pts = np.argwhere( lab == i )[ :, ::-1 ].astype( np.float32 ); ( cx, cy ), ( w, h ), an = cv2.minAreaRect( pts )
	if w < h: w, h = h, w; an += 90
	if h * 0.2 < 3 or h * 0.2 > 12 or w * 0.2 < 15: continue
	x, z = W( cx, cy ); t = math.radians( an )
	CAN.append( dict( x = round( x, 2 ), z = round( z, 2 ), ux = round( math.cos( t ), 4 ), uz = round( math.sin( t ), 4 ), len = round( w * 0.2, 1 ), w = round( h * 0.2, 1 ) ) )
CAN.sort( key = lambda c: c[ 'x' ] )

# ---- buses ----
mn = np.minimum( np.minimum( r, g ), bl ); mx = np.maximum( np.maximum( r, g ), bl )
wm = ( ( mn > 180 ) & ( mx - mn < 40 ) ).astype( np.float32 )
ii = cv2.integral( wm )
S = ( 0.853, 0.522 ) # the yard's bays: square to the canopies
# [ px, py, ( hx, hy ) ] on the 0.2857 m picture (20 cm pixels 400.., 700.. scaled 0.7), or ( 'n', px, py, h ) on the north picture
# (0.1429 m, 20 cm pixels 1225.., 325..)
HAND = [ ( 120, 750 ), ( 135, 722 ), ( 225, 758 ), ( 285, 633 ), ( 295, 650 ), ( 282, 511, ( 0.99, - 0.12 ) ),
	( 375, 778 ), ( 482, 750 ), ( 420, 862 ), ( 477, 612 ),
	( 597, 775 ), ( 566, 827 ), ( 702, 768 ), ( 657, 828 ), ( 640, 858 ), ( 633, 870 ), ( 626, 882 ),
	( 890, 878 ), ( 857, 920 ), ( 707, 1017 ), ( 803, 1015 ), ( 755, 1100 ), ( 860, 1130 ),
	( 1015, 1222 ), ( 990, 1255 ), ( 1068, 1260, ( 0.3, 0.95 ) ),
	( 805, 152 ), ( 790, 185 ), ( 742, 267 ), ( 703, 305 ), ( 680, 335 ), ( 673, 345 ), ( 666, 355 ), ( 659, 365 ), ( 652, 375 ),
	( 630, 425 ), ( 595, 488 ), ( 552, 550 ), ( 527, 455 ), ( 495, 497 ),
	( 1082, 108, ( 0, 1 ) ), ( 1117, 125, ( 0, 1 ) ), ( 1310, 145, ( 0.8, 0.6 ) ), ( 1237, 255 ), ( 1246, 240 ), ( 1125, 226 ),
	( 'n', 80, 375, ( 0.62, 0.78 ) ), ( 'n', 160, 300, ( 0.62, 0.78 ) ), ( 'n', 185, 335, ( 0.62, 0.78 ) ), ( 'n', 212, 262, ( 0.62, 0.78 ) ), ( 'n', 385, 230, ( 0.62, 0.78 ) ),
	( 'n', 540, 145, ( 0.15, 0.99 ) ), ( 'n', 565, 145, ( 0.15, 0.99 ) ), ( 'n', 420, 408, ( 1, 0 ) ), ( 'n', 490, 497, ( 0.99, - 0.1 ) ), ( 'n', 890, 515, ( 0.75, - 0.65 ) ) ]
def score( cx, cy, t, L = 12.0, Wd = 2.5 ):
	# mean white in the rectangle: sampled on a grid (rotated rectangles have no integral image)
	ux, uy = math.cos( t ), math.sin( t )
	u = np.linspace( - L / 2, L / 2, 25 ) / 0.2; v = np.linspace( - Wd / 2, Wd / 2, 7 ) / 0.2
	U, V = np.meshgrid( u, v ); X = ( cx + U * ux - V * uy ).astype( int ); Y = ( cy + U * uy + V * ux ).astype( int )
	inside = wm[ np.clip( Y, 0, wm.shape[ 0 ] - 1 ), np.clip( X, 0, wm.shape[ 1 ] - 1 ) ].mean()
	v2 = np.array( [ - Wd / 2 - 0.9, Wd / 2 + 0.9 ] ) / 0.2; U, V = np.meshgrid( u, v2 ); X = ( cx + U * ux - V * uy ).astype( int ); Y = ( cy + U * uy + V * ux ).astype( int )
	out = wm[ np.clip( Y, 0, wm.shape[ 0 ] - 1 ), np.clip( X, 0, wm.shape[ 1 ] - 1 ) ].mean()
	return inside - 0.6 * out
BUS = []
for h in HAND:
	if h[ 0 ] == 'n': X, Y, d = 1225 + h[ 1 ] / 1.4, 325 + h[ 2 ] / 1.4, h[ 3 ]
	else: X, Y, d = 400 + h[ 0 ] / 0.7, 700 + h[ 1 ] / 0.7, ( h[ 2 ] if len( h ) > 2 else S )
	t0 = math.atan2( d[ 1 ], d[ 0 ] ); best = ( - 9, X, Y, t0 )
	for dt in np.radians( np.arange( - 8, 8.1, 2 ) ):
		for dx in np.arange( - 20, 21, 2 ):
			for dy in np.arange( - 20, 21, 2 ):
				sc = score( X + dx, Y + dy, t0 + dt ) - 0.002 * math.hypot( dx, dy )
				if sc > best[ 0 ]: best = ( sc, X + dx, Y + dy, t0 + dt )
	sc, X, Y, t = best
	x, z = W( X, Y )
	BUS.append( dict( x = round( x, 2 ), z = round( z, 2 ), hx = round( math.cos( t ), 4 ), hz = round( math.sin( t ), 4 ), s = round( float( sc ), 2 ) ) )
# two marks that settled on one bus: keep the better
keep = []
for q in sorted( BUS, key = lambda q: - q[ 's' ] ):
	if all( math.hypot( q[ 'x' ] - k[ 'x' ], q[ 'z' ] - k[ 'z' ] ) > 2.6 for k in keep ): keep.append( q )
keep = [ q for q in keep if q[ 's' ] >= 0.12 ]
# a bus stands nose-in beside a canopy, never across its middle row of posts: slid along its own length until its near end
# is 0.8 m short of the canopy's axis
for q in keep:
	for c in CAN:
		dx, dz = q[ 'x' ] - c[ 'x' ], q[ 'z' ] - c[ 'z' ]; al = dx * c[ 'ux' ] + dz * c[ 'uz' ]; ac = - dx * c[ 'uz' ] + dz * c[ 'ux' ]
		if abs( al ) > c[ 'len' ] / 2 + 2 or abs( ac ) > 12: continue
		k = q[ 'hx' ] * - c[ 'uz' ] + q[ 'hz' ] * c[ 'ux' ] # the bus' heading across the canopy
		if abs( k ) < 0.5: continue
		need = 6.8 / abs( k ) - abs( ac ) / abs( k )
		if need > 0: sg = 1 if ac * k > 0 else - 1; q[ 'x' ] = round( q[ 'x' ] + q[ 'hx' ] * need * sg, 2 ); q[ 'z' ] = round( q[ 'z' ] + q[ 'hz' ] * need * sg, 2 )
print( len( CAN ), 'canopies', len( HAND ), 'marks ->', len( keep ), 'buses; weak:', [ ( q[ 'x' ], q[ 'z' ], q[ 's' ] ) for q in keep if q[ 's' ] < 0.25 ] )
out = os.path.join( os.path.dirname( __file__ ), '../../src/bussipark-data.json' )
old = json.load( open( out ) ) if os.path.exists( out ) else {}
old.update( canopies = CAN, buses = [ [ q[ 'x' ], q[ 'z' ], q[ 'hx' ], q[ 'hz' ] ] for q in keep ] )
json.dump( old, open( out, 'w' ), separators = ( ',', ':' ) )
if len( sys.argv ) > 2:
	ov = cv2.cvtColor( s, cv2.COLOR_RGB2BGR )
	P = lambda x, z: ( ( x - ( E0 - 542000 ) ) / 0.2, ( z + ( N1 - 6589000 ) ) / 0.2 )
	def rect( x, z, ux, uz, L, Wd, col, th = 3 ):
		c = np.array( [ P( x + ux * L / 2 * a - uz * Wd / 2 * b, z + uz * L / 2 * a + ux * Wd / 2 * b ) for a, b in [ ( - 1, - 1 ), ( 1, - 1 ), ( 1, 1 ), ( - 1, 1 ) ] ] )
		cv2.polylines( ov, [ np.int32( c ) ], True, col, th )
	for c in CAN: rect( c[ 'x' ], c[ 'z' ], c[ 'ux' ], c[ 'uz' ], c[ 'len' ], c[ 'w' ], ( 0, 0, 255 ) )
	for q in keep: rect( q[ 'x' ], q[ 'z' ], q[ 'hx' ], q[ 'hz' ], 12, 2.55, ( 255, 0, 255 ) if q[ 's' ] >= 0.25 else ( 0, 220, 255 ) )
	cv2.imwrite( sys.argv[ 2 ], ov, [ cv2.IMWRITE_JPEG_QUALITY, 88 ] )
