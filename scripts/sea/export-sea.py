# The sea of ETAK (Maa- ja Ruumiamet, E_201_meri_a) drawn onto the terrain grid of prepare-city: $CITY_CACHE/sea-mask.bin, one byte a
# node (1 = sea), rows from the south, the whole frame. West of the first frame the 5 m terrain model holds the water surface at
# 0.2..0.4 m (waves up to 1 m), so the flood from 0.12 m down does not reach the bays there (Lahepere, Paldiski, off Vääna): prepare-city
# takes the sea from this mask west of E 526 km. The first frame keeps its own sea (the flood and public/sea-shallows.json).
#   python3 scripts/sea/export-sea.py <unpacked ETAK SHP folder> $CITY_CACHE/sea-mask.bin
import sys, shapefile, numpy as np
from PIL import Image, ImageDraw
E0, N0, CELL, W, H = 500000, 6556000, 5, 62000 // 5 + 1, 50000 // 5 + 1  # the frame of prepare-city
r = shapefile.Reader( sys.argv[ 1 ] + '/E_201_meri_a', encoding = 'utf-8' )
im = Image.new( 'L', ( W, H ), 0 ); d = ImageDraw.Draw( im ); n = 0
for s in r.iterShapes():
	b = s.bbox
	if b[ 2 ] < E0 or b[ 0 ] > E0 + W * CELL or b[ 3 ] < N0 or b[ 1 ] > N0 + H * CELL: continue
	parts = list( s.parts ) + [ len( s.points ) ]
	rings = [ s.points[ parts[ i ] : parts[ i + 1 ] ] for i in range( len( parts ) - 1 ) ]
	def area( p ): return sum( p[ i ][ 0 ] * p[ i + 1 ][ 1 ] - p[ i + 1 ][ 0 ] * p[ i ][ 1 ] for i in range( len( p ) - 1 ) )
	# shapefile: outer rings clockwise (negative area here), holes (islands) the other way; outers first, then the holes cut out
	for hole in ( False, True ):
		for p in rings:
			if ( area( p ) > 0 ) != hole or len( p ) < 3: continue
			d.polygon( [ ( ( x - E0 ) / CELL, ( y - N0 ) / CELL ) for x, y in p ], fill = 0 if hole else 1 ); n += 1
a = np.asarray( im, np.uint8 ); a.tofile( sys.argv[ 2 ] )
print( 'rings', n, 'sea', round( a.sum() * CELL * CELL / 1e6, 1 ), 'km2 of', round( W * H * CELL * CELL / 1e6 ), 'grid', W, H )
