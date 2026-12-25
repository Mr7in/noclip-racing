# Every sign face of the junctions (src/signals-data.json), drawn once into one picture: public/signals/signs.webp + src/signals-atlas.json
# { name: [ x, y, w, h (px), width m, height m ] }. White boards with black arrows over the lanes, direction boards with their real words,
# the round and square signs on the posts, and the lamps' lens masks (white on black).     python3 scripts/signals/atlas.py
import sys; sys.path.insert( 0, 'scripts/signals' ); from plates import *; import plates
common()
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
# ---- shelves
P, H = pack( 1024 ); H2 = 512
while H2 < H: H2 *= 2
im = np.zeros( ( H2, 1024, 3 ), np.uint8 )
for n, ( x, y ) in P.items():
	t = S[ n ]; a = np.frombuffer( t.im.get_data(), np.uint8 ).reshape( t.H, t.im.get_stride() // 4, 4 )[ :, :t.W, :3 ]; b = cv2.copyMakeBorder( a, 4, 4, 4, 4, cv2.BORDER_REPLICATE ); im[ y - 4:y + t.H + 4, x - 4:x + t.W + 4 ] = b
import os; os.makedirs( 'public/signals', exist_ok = True ); cv2.imwrite( 'public/signals/signs.webp', im, [ cv2.IMWRITE_WEBP_QUALITY, 90 ] ); cv2.imwrite( '.cache/sig/atlas.png', im )
json.dump( { 'w': 1024, 'h': H2, 't': { n: [ *P[ n ], S[ n ].W, S[ n ].H, S[ n ].w, S[ n ].h ] for n in S } }, open( 'src/signals-atlas.json', 'w' ), separators = ( ',', ':' ) )
print( len( S ), 'faces,', H, 'of', H2, os.path.getsize( 'public/signals/signs.webp' ) )
