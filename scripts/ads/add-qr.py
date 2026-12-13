# Put a big QR code on every advert picture of a campaign (13 Dec 2026, Martin: every Pillerkaar poster carries a QR code
# that leads to the album's page).
#
#   python3 scripts/ads/add-qr.py <campaign id> <url>          (pip install segno)
#
# Reads the pictures without a code from scripts/ads/originals/<campaign id>/ (copy make-creatives.py's output there first, the
# code must never be stamped on a picture that already has one) and writes public/ads/<campaign id>/<format>.webp.
# Then raise 'version' in public/ads/campaign.json and push.
# Layout: the pictures are light posters with the art and the words on a plain ground, so nothing is covered:
#   wide formats (billboard, wide)      the words on the right are stacked closer and the code goes under them
#   upright formats (citylight, poster, tall)  the whole poster is made a little smaller and the code goes under it
#   sticker                              drawn at 512 px, the art above, the code below
# A module of the code is a whole number of pixels (5..9), so it stays sharp in the texture.
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import segno

ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
cid, url = sys.argv[ 1 ], sys.argv[ 2 ]
SRC = os.path.join( ROOT, 'scripts', 'ads', 'originals', cid ); OUT = os.path.join( ROOT, 'public', 'ads', cid )
PX = { 'billboard': 9, 'wide': 7, 'citylight': 5, 'poster': 5, 'tall': 7, 'sticker': 5 }  # pixels a module
QUIET = 2  # modules of white round the code (the poster's own ground is nearly white too)
INK = ( 11, 11, 20 )

def qr( px ):

	m = np.array( [ [ 1 if c else 0 for c in row ] for row in segno.make( url, error = 'm', micro = False ).matrix ], dtype = np.uint8 )
	n = m.shape[ 0 ] + 2 * QUIET; side = n * px
	im = Image.new( 'RGB', ( side, side ), ( 255, 255, 255 ) ); a = np.asarray( im ).copy()
	big = np.kron( m, np.ones( ( px, px ), dtype = np.uint8 ) ).astype( bool ); o = QUIET * px
	a[ o:o + big.shape[ 0 ], o:o + big.shape[ 1 ] ][ big ] = INK
	return Image.fromarray( a )

def stamp( im, code, cx, top ):

	# a white card with a soft edge, so the code does not look pasted on
	w = code.size[ 0 ]; x = round( cx - w / 2 ); pad = 3
	card = Image.new( 'L', ( w + 2 * pad, w + 2 * pad ), 0 ); ImageDraw.Draw( card ).rounded_rectangle( ( 0, 0, w + 2 * pad - 1, w + 2 * pad - 1 ), radius = 6, fill = 255 )
	im.paste( ( 255, 255, 255 ), ( x - pad, top - pad ), card ); im.paste( code, ( x, top ) )

def runs( v, gap ):

	idx = np.where( v )[ 0 ]; out = []; s = p = idx[ 0 ]
	for i in idx[ 1: ]:
		if i - p > gap: out.append( ( int( s ), int( p ) + 1 ) ); s = i
		p = i
	out.append( ( int( s ), int( p ) + 1 ) ); return [ r for r in out if r[ 1 ] - r[ 0 ] >= 3 ]

def inkmask( a ):

	edge = np.concatenate( [ a[ :4 ].reshape( - 1, 3 ), a[ - 4: ].reshape( - 1, 3 ), a[ :, - 4: ].reshape( - 1, 3 ) ] )
	bg = np.median( edge, axis = 0 ); return np.abs( a.astype( int ) - bg ).max( axis = 2 ) > 22, bg

def wide( im, px ):

	a = np.asarray( im ).astype( np.float32 ); H, W, _ = a.shape; ink, bg = inkmask( a )
	x0, x1 = runs( ink.sum( 0 ) > 2, 25 )[ - 1 ]  # the words: the last block of columns
	xa = x0 - 24; rows = runs( ink[ :, xa: ].sum( 1 ) > 1, 6 )
	pad = 8; rows = [ ( max( 0, r0 - pad ), min( H, r1 + pad ) ) for r0, r1 in rows ]
	# lift every line of words off the ground (what is left is the plain ground between the strip's two ends) ...
	lifted = []
	for r0, r1 in rows:
		blk = a[ r0:r1, xa: ]; t = np.linspace( 0, 1, blk.shape[ 1 ], dtype = np.float32 )[ None, :, None ]
		ground = blk[ :, :1 ] * ( 1 - t ) + blk[ :, - 1: ] * t; lifted.append( blk - ground ); a[ r0:r1, xa: ] = ground
	# ... and lay them down again closer together, with the code under them, the whole stack in the middle of the height
	code = qr( px ); gaps = [ round( H * g ) for g in ( 0.04, 0.036, 0.034 ) ][ :len( rows ) ]
	total = sum( r1 - r0 for r0, r1 in rows ) + sum( gaps ) + code.size[ 1 ]; y = max( 10, ( H - total ) // 2 )
	for ( r0, r1 ), res, g in zip( rows, lifted, gaps ):
		a[ y:y + r1 - r0, xa: ] += res; y += r1 - r0 + g
	out = Image.fromarray( np.clip( a, 0, 255 ).astype( np.uint8 ) ); stamp( out, code, ( x0 + x1 ) / 2, y ); return out

def upright( im, px, W = None, H = None, whole = False ):

	W = W or im.size[ 0 ]; H = H or im.size[ 1 ]; a = np.asarray( im ); ink, bg = inkmask( a )
	if whole: y0, y1 = 0, im.size[ 1 ]
	else:
		r = runs( ink.sum( 1 ) > 2, 6 ); y0, y1 = max( 0, r[ 0 ][ 0 ] - 10 ), min( im.size[ 1 ], r[ - 1 ][ 1 ] + 10 )
	code = qr( px ); m = round( H * 0.02 ); room = H - 3 * m - code.size[ 1 ]
	s = min( W / im.size[ 0 ], room / ( y1 - y0 ) ); part = im.crop( ( 0, y0, im.size[ 0 ], y1 ) ).resize( ( round( im.size[ 0 ] * s ), round( ( y1 - y0 ) * s ) ), Image.LANCZOS )
	out = Image.new( 'RGB', ( W, H ), tuple( int( v ) for v in ( bg if not whole else ( 238, 238, 238 ) ) ) )
	# a soft edge, the poster's ground is a hair lighter in the middle than at its rim
	f = 10; mask = Image.new( 'L', part.size, 0 ); ImageDraw.Draw( mask ).rectangle( ( f, f, part.size[ 0 ] - f - 1, part.size[ 1 ] - f - 1 ), fill = 255 )
	mask = mask.filter( ImageFilter.GaussianBlur( f / 2 ) ) if not whole else Image.new( 'L', part.size, 255 )
	out.paste( part, ( ( W - part.size[ 0 ] ) // 2, m ), mask ); stamp( out, code, W / 2, m + part.size[ 1 ] + m ); return out

os.makedirs( OUT, exist_ok = True )
for fmt, px in PX.items():
	p = os.path.join( SRC, fmt + '.webp' )
	if not os.path.exists( p ): print( 'no picture for', fmt ); continue
	im = Image.open( p ).convert( 'RGB' )
	if fmt == 'sticker': out = upright( im, px, 512, 512, whole = True )
	elif im.size[ 0 ] > im.size[ 1 ]: out = wide( im, px )
	else: out = upright( im, px )
	q = os.path.join( OUT, fmt + '.webp' ); out.save( q, 'WEBP', quality = 90, method = 6 )
	side = ( 29 + 2 * QUIET ) * px; print( fmt.ljust( 10 ), out.size, 'code', side, 'px =', round( 100 * side / out.size[ 0 ] ), '% of the width,', os.path.getsize( q ) // 1024, 'kB' )
