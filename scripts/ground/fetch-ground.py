# Ground images public/ground/g_<tx>_<ty>.webp (750 px, 3 m a pixel: the 2 km terrain tile plus 125 m on every side, north up) for the
# tiles of the play area that have none yet. Only the roofs take their colour from them (world.js `texture`). The first frame's were cut
# from the orthophoto archive in R2; these come from Maa- ja Ruumiamet's orthophoto tiles (TMS foto@LEST, level 11: 500 m a tile,
# origin E 40500 N 5993000, y from the south), 25 to 36 tiles an image.
#   python3 scripts/ground/fetch-ground.py [tx_ty ...]        TEST=1 writes /tmp/g_<key>.webp and leaves public/ground alone
import os, sys, json, io, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
T = json.load( open( ROOT + '/public/city/manifest.json' ) )[ 'terrain' ]; AREA = json.load( open( ROOT + '/scripts/area.json' ) )
SPAN, PAD, PX, TM = T[ 'tile' ] * T[ 'cell' ], 125, 750, 500
def near( e, n, keep = 700 ):
	c = False; d2 = 1e18
	for i in range( len( AREA ) ):
		ax, ay = AREA[ i ]; bx, by = AREA[ i - 1 ]
		if ( ay > n ) != ( by > n ) and e < ( bx - ax ) * ( n - ay ) / ( by - ay ) + ax: c = not c
		dx, dy = bx - ax, by - ay; t = max( 0, min( 1, ( ( e - ax ) * dx + ( n - ay ) * dy ) / ( dx * dx + dy * dy ) ) ); d2 = min( d2, ( e - ax - dx * t ) ** 2 + ( n - ay - dy * t ) ** 2 )
	return c or d2 < keep * keep
def tile( x, y ):
	for k in range( 3 ):
		try:
			r = urllib.request.urlopen( urllib.request.Request( 'https://tiles.maaamet.ee/tm/tms/1.0.0/foto@LEST/11/%d/%d.jpg' % ( x, y ), headers = { 'User-Agent': 'tallinn-racing-build/1.0' } ), timeout = 40 )
			return Image.open( io.BytesIO( r.read() ) ).convert( 'RGB' )
		except Exception as e: err = e
	return None
def build( key ):
	tx, ty = [ int( v ) for v in key.split( '_' ) ]; e0 = T[ 'e0' ] + tx * SPAN - PAD; n0 = T[ 'n0' ] + ty * SPAN - PAD; e1 = e0 + SPAN + 2 * PAD; n1 = n0 + SPAN + 2 * PAD
	x0, x1, y0, y1 = ( e0 - 40500 ) // TM, ( e1 - 40500 - 1 ) // TM, ( n0 - 5993000 ) // TM, ( n1 - 5993000 - 1 ) // TM
	mo = Image.new( 'RGB', ( ( x1 - x0 + 1 ) * 256, ( y1 - y0 + 1 ) * 256 ), ( 60, 90, 120 ) ); got = 0
	for y in range( y0, y1 + 1 ):
		for x in range( x0, x1 + 1 ):
			im = tile( x, y )
			if im: mo.paste( im, ( ( x - x0 ) * 256, ( y1 - y ) * 256 ) ); got += 1
	s = 256 / TM  # mosaic pixels a metre
	le, to = ( e0 - 40500 - x0 * TM ) * s, ( 5993000 + ( y1 + 1 ) * TM - n1 ) * s
	out = mo.crop( ( round( le ), round( to ), round( le + ( e1 - e0 ) * s ), round( to + ( n1 - n0 ) * s ) ) ).resize( ( PX, PX ), Image.LANCZOS )
	out.save( ( '/tmp' if os.environ.get( 'TEST' ) else ROOT + '/public/ground' ) + '/g_%s.webp' % key, quality = 78, method = 4 )
	return key, got
keys = sys.argv[ 1 : ]
if not keys:
	for ty in range( T.get( 'ty0', 0 ), T.get( 'ty0', 0 ) + T.get( 'ny', T[ 'tiles' ] ) ):
		for tx in range( T.get( 'tx0', 0 ), T.get( 'tx0', 0 ) + T.get( 'nx', T[ 'tiles' ] ) ):
			k = '%d_%d' % ( tx, ty )
			if os.path.exists( ROOT + '/public/ground/g_%s.webp' % k ): continue
			e, n = T[ 'e0' ] + tx * SPAN, T[ 'n0' ] + ty * SPAN
			if any( near( e + i * 500, n + j * 500 ) for i in range( 5 ) for j in range( 5 ) ): keys.append( k )
print( 'tiles to make', len( keys ), flush = True )
with ThreadPoolExecutor( 6 ) as ex:
	for i, ( k, got ) in enumerate( ex.map( build, keys ) ):
		if got == 0 or i % 40 == 0: print( i, k, 'photo tiles', got, flush = True )
