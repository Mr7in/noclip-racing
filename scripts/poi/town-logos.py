# The two towns' tokens (Martin, 20 Dec 2026: "a Keila token after the town's emblem, in the same style as Tallinn's"):
#   Keila: a blue cornflower on gold; Paldiski: two red harbour moles, a tower on one, over blue waves, on silver.
# python3 scripts/poi/town-logos.py keila-vapp.png   (a 500 px wide render of Commons "Keila vapp.svg")  -> src/logo-towns.json
# { keila | paldiski: { polys: [ [ [ x, y ] .. ] .. ], cols: [ hex .. ] } }, height 1, middle at 0,0, y up, like src/logo-data.json
import sys, json, math, cv2, numpy as np
out = {}
# the shield's rim: a band between two outlines, cut at the top and the foot so each half is a plain polygon
def shield( n = 14, a = 0.43 ):
	P = [ ( - a, 0.5 ), ( - a, - 0.05 ) ]
	P += [ ( - a * math.cos( t ), - 0.05 - 0.45 * math.sin( t ) ) for t in ( math.pi / 2 * i / n for i in range( 1, n + 1 ) ) ]
	return P
def rim( w = 0.026 ):
	L = shield(); I = [ ( x * ( 1 - w / 0.43 ), y * ( 1 - 2 * w ) if y > 0 else y * ( 1 - 2 * w ) ) for x, y in L ]
	I[ 0 ] = ( I[ 0 ][ 0 ], 0.5 - w )
	left = [ ( 0, 0.5 ) ] + L + I[ ::-1 ] + [ ( 0, 0.5 - w ) ]
	return [ left, [ ( - x, y ) for x, y in left ][ ::-1 ] ]
R4 = lambda P: [ [ round( float( x ), 4 ), round( float( y ), 4 ) ] for x, y in P ]
# ---- Keila: traced ----
im = cv2.imread( sys.argv[ 1 ] )[ 0:578, 0:498 ].astype( int )
blue = ( ( im[ :, :, 0 ] > 120 ) & ( im[ :, :, 2 ] < 90 ) ).astype( np.uint8 ) * 255
big = cv2.resize( blue, None, fx = 3, fy = 3, interpolation = cv2.INTER_CUBIC ); big = ( big > 128 ).astype( np.uint8 )
cs, _ = cv2.findContours( big, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE )
polys = [ R4( [ ( ( p[ 0 ][ 0 ] / 3 - 249 ) / 578, 0.5 - p[ 0 ][ 1 ] / 3 / 578 ) for p in cv2.approxPolyDP( c, 4.0, True ) ][ ::-1 ] ) for c in cs if cv2.contourArea( c ) > 260 ]
rims = [ R4( p ) for p in rim() ]
out[ 'keila' ] = dict( polys = polys + rims, cols = [ '#0a86d0' ] * len( polys ) + [ '#ffcc00' ] * 2 )
# ---- Paldiski: drawn from the blazon ----
wave = lambda x, y0: y0 + 0.017 * math.cos( x * 2 * math.pi / 0.172 )
half = lambda y: 0.40 if y > - 0.05 else 0.40 * math.sqrt( max( 0, 1 - ( ( - 0.05 - y ) / 0.45 ) ** 2 ) )
P, K = [], []
for i in range( 6 ): # the blue between the silver bars
	t, b = - 0.065 - i * 0.07, - 0.065 - i * 0.07 - 0.052
	h = min( half( t - 0.03 ), half( b - 0.03 ) )
	if h < 0.04: break
	xs = np.linspace( - h, h, max( 8, int( h * 60 ) ) )
	P.append( [ ( x, wave( x, t ) ) for x in xs ] + [ ( x, wave( x, b ) ) for x in xs[ ::-1 ] ] ); K.append( '#1668e8' )
def wall( x0, x1, y0, y1 ): # two courses of brick with a joint between, so the wall reads as laid stone
	n = 4; h = ( y1 - y0 ) / n
	for r in range( n ):
		xs = np.arange( x0 - ( 0.045 if r % 2 else 0 ), x1, 0.09 )
		for x in xs:
			a, b = max( x0, x + 0.004 ), min( x1, x + 0.086 )
			if b - a > 0.015: P.append( [ ( a, y0 + r * h + 0.004 ), ( b, y0 + r * h + 0.004 ), ( b, y0 + ( r + 1 ) * h - 0.004 ), ( a, y0 + ( r + 1 ) * h - 0.004 ) ] ); K.append( '#e8201c' )
wall( - 0.40, - 0.09, - 0.04, 0.13 ); wall( 0.24, 0.40, - 0.04, 0.13 )
box = lambda a, b, c, d: [ ( a, c ), ( b, c ), ( b, d ), ( a, d ) ]
for q in ( box( - 0.425 + 0.02, - 0.07, 0.138, 0.165 ), box( 0.22, 0.405, 0.138, 0.165 ), box( - 0.235, - 0.12, 0.173, 0.27 ), box( - 0.25, - 0.105, 0.278, 0.3 ), box( - 0.235, - 0.12, 0.308, 0.35 ), [ ( - 0.262, 0.358 ), ( - 0.093, 0.358 ), ( - 0.1775, 0.43 ) ] ): P.append( q ); K.append( '#e8201c' )
out[ 'paldiski' ] = dict( polys = [ R4( p ) for p in P ] + rims, cols = K + [ '#e8eef6' ] * 2 )
json.dump( out, open( 'src/logo-towns.json', 'w' ), separators = ( ',', ':' ) )
print( { k: ( len( v[ 'polys' ] ), sum( map( len, v[ 'polys' ] ) ) ) for k, v in out.items() } )
S = np.full( ( 620, 1240, 3 ), 40, np.uint8 )
for i, v in enumerate( out.values() ):
	for p, c in zip( v[ 'polys' ], v[ 'cols' ] ): cv2.fillPoly( S, [ np.array( [ ( 310 + i * 620 + x * 600, 310 - y * 600 ) for x, y in p ], np.int32 ) ], tuple( int( c[ j:j + 2 ], 16 ) for j in ( 5, 3, 1 ) ), cv2.LINE_AA )
cv2.imwrite( '/tmp/logos.png', S )
