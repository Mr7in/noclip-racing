# Ülemiste keskus car park: take the stalls out of the parking plan where the lot really has islands, trolley shelters and
# zebras (src/ulemiste-lot-data.json, measured off the 10 cm orthophoto, 16 Dec 2026). The plan (plan-parking.py) read the
# stalls off the photo's cars, and some rows ran on through the islands and shelters. A row is split round what is in the way,
# so every line stays straight and evenly spaced. Run it again after every plan-parking.py run:
#   python3 scripts/parking/ulemiste.py
import json, os
from shapely.geometry import Polygon, box

ROOT = os.path.join( os.path.dirname( __file__ ), '..', '..' )
D = json.load( open( os.path.join( ROOT, 'src', 'ulemiste-lot-data.json' ) ) )
LOT = Polygon( D[ 'lot' ] ).buffer( 4 )

def shape( I ):
	if 'p' in I: return Polygon( I[ 'p' ] )
	return box( *I[ 'r' ] )

# what no stall may stand on (a little smaller, so a stall line may touch an island's kerb)
OUT = [ shape( I ).buffer( - 0.15 ) for I in D[ 'islands' ] ]
OUT += [ box( *S[ 'r' ] ).buffer( - 0.1 ) for S in D[ 'shelters' ] ]
OUT += [ box( *Z ).buffer( - 0.1 ) for Z in D[ 'zebras' ] ]

def split( R ):
	x0, z0, px, pz, dx, dz = [ v / 100 for v in R[ :6 ] ]
	n, fl = R[ 6 ], R[ 7 ]
	mid = ( x0 + px * n / 2 + dx / 2, z0 + pz * n / 2 + dz / 2 )
	if not LOT.contains( Polygon( [ ( x0, z0 ), ( x0 + px * n, z0 + pz * n ), ( x0 + px * n + dx, z0 + pz * n + dz ), ( x0 + dx, z0 + dz ) ] ).centroid ): return [ R ], 0
	keep = []
	for k in range( n ):
		a = ( x0 + px * k, z0 + pz * k )
		s = Polygon( [ a, ( a[ 0 ] + px, a[ 1 ] + pz ), ( a[ 0 ] + px + dx, a[ 1 ] + pz + dz ), ( a[ 0 ] + dx, a[ 1 ] + dz ) ] )
		keep.append( not any( s.intersects( o ) for o in OUT ) )
	out, k = [], 0
	while k < n:
		if not keep[ k ]: k += 1; continue
		j = k
		while j < n and keep[ j ]: j += 1
		out.append( [ round( ( x0 + px * k ) * 100 ), round( ( z0 + pz * k ) * 100 ) ] + R[ 2:6 ] + [ j - k, fl ] )
		k = j
	return out, n - sum( keep )

total = 0
for name in os.listdir( os.path.join( ROOT, 'public', 'park' ) ):
	if not name.startswith( 'k_' ): continue
	f = os.path.join( ROOT, 'public', 'park', name )
	P = json.load( open( f ) )
	gone = 0
	for key, rows in P.items():
		e0, n0 = map( int, key.split( '_' ) )
		x0, z0 = e0 - 542000, 6589000 - n0 - 250
		if not LOT.intersects( box( x0, z0, x0 + 250, z0 + 250 ) ): continue
		new = []
		for R in rows:
			r, g = split( R ); new += r; gone += g
		P[ key ] = new
	if gone:
		json.dump( P, open( f, 'w' ), separators = ( ',', ':' ) )
		print( name, gone, 'stalls taken out' ); total += gone
print( 'total', total )
