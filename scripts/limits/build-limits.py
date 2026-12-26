# The speed limit of every street as the game reads it: public/limits.bin (src/speed-limits.js).
#   python3 scripts/limits/fetch.py            the sources (.cache/osm/roads.json, tallinn-restr.json, .cache/asu)
#   python3 scripts/limits/build-limits.py     -> .cache/osm/pieces.pkl, public/limits.bin
# File: 'LIM1', uint32 chains, uint32 points, then little-endian: points a chain uint16[], limit along it uint8[], back uint8[] (0 = none known), half width uint8[] (dm), flags uint8[]
# (1 a yard "õueala", 2 a 20 / 30 zone, 4 both numbers are only the law's: no source names the street), padded to 4; first point int32[ 2 ] dm a chain; then the steps int16[ 2 ] dm.
import sys, pickle, struct, collections, math, os
sys.path.insert( 0, 'scripts/limits' ); import base as B
import numpy as np
P = B.pieces(); by = collections.OrderedDict()
for q in P: by.setdefault( q[ 'w' ][ 'id' ], [] ).append( q )
gone = 0
# over 50 in Tallinn needs the register: where it knows no such stretch of the street OSM is out of date (A. H. Tammsaare tee's 70: every photo since 2021 shows 50 or 60)
R = { ( q[ 'name' ], q[ 'v' ][ d ] ) for q in P for d in ( 0, 1 ) if q[ 'src' ][ d ] == 1 }; low = collections.Counter()
for q in P:
	for d in ( 0, 1 ):
		if q[ 'place' ] == 2 and q[ 'src' ][ d ] == 2 and q[ 'v' ][ d ] > 50 and q[ 'name' ] and ( q[ 'name' ], q[ 'v' ][ d ] ) not in R: low[ q[ 'name' ], q[ 'v' ][ d ] ] += q[ 'len' ]; q[ 'v' ][ d ], q[ 'src' ][ d ] = 50, 3
print( 'over 50 without the register, now 50:', dict( low ) )
for L in by.values(): # the register's line ends a little before or after a corner: a short run between two equal ones is the same
	for d in ( 0, 1 ):
		for _ in range( 3 ):
			runs = []
			for i, q in enumerate( L ):
				if runs and runs[ -1 ][ 0 ] == q[ 'v' ][ d ]: runs[ -1 ][ 2 ] = i; runs[ -1 ][ 3 ] += q[ 'len' ]
				else: runs.append( [ q[ 'v' ][ d ], i, i, q[ 'len' ] ] )
			for k, r in enumerate( runs ):
				a, b = runs[ k - 1 ] if k else None, runs[ k + 1 ] if k + 1 < len( runs ) else None; to = None
				if a and b and a[ 0 ] == b[ 0 ] and r[ 3 ] < 60 and r[ 3 ] < a[ 3 ] + b[ 3 ]: to = L[ a[ 2 ] ]
				elif ( a is None ) != ( b is None ) and r[ 3 ] < 22: to = L[ ( a[ 2 ] if a else b[ 1 ] ) ]
				if to and to[ 'v' ][ d ]:
					for i in range( r[ 1 ], r[ 2 ] + 1 ): L[ i ][ 'v' ][ d ], L[ i ][ 'src' ][ d ] = to[ 'v' ][ d ], to[ 'src' ][ d ]
					gone += 1; break
			else: break
print( 'short runs smoothed', gone )
pickle.dump( P, open( '.cache/osm/pieces.pkl', 'wb' ) )
# service lanes nobody gave a number stay only close beside a street with one (they tell the game "you are not on that street")
G = B.grid()
for q in P:
	if q[ 'h' ] != 'service' and max( q[ 'v' ] ): B.put( G, q[ 'p' ], q[ 'q' ], q )
def flag( q ):
	t = q[ 'w' ][ 'tags' ]; ty = t.get( 'maxspeed:type', '' ) + t.get( 'source:maxspeed', '' ) + t.get( 'zone:maxspeed', '' ); v = max( q[ 'v' ] )
	return ( 1 if q[ 'h' ] == 'living_street' and v <= 20 else 2 if v in ( 20, 30 ) and ( 'zone' in ty or 'EE:' + str( v ) in ty ) else 0 ) | ( 4 if max( q[ 'src' ] ) == 3 else 0 )
C = []
for L in by.values():
	cur = None
	for q in L:
		if not max( q[ 'v' ] ) and not any( max( B.dist( q[ 'p' ], o[ 'p' ], o[ 'q' ] ), B.dist( q[ 'q' ], o[ 'p' ], o[ 'q' ] ) ) < o[ 'hw' ] + 7 for o in B.near( G, *q[ 'p' ] ) ): cur = None; continue
		k = ( *q[ 'v' ], flag( q ), round( q[ 'hw' ] * 10 ) )
		if cur and cur[ 0 ] == k and math.dist( cur[ 1 ][ -1 ], q[ 'p' ] ) < .01: cur[ 1 ].append( q[ 'q' ] )
		else: cur = [ k, [ q[ 'p' ], q[ 'q' ] ] ]; C.append( cur )
from shapely.geometry import LineString
out = []
for k, p in C:
	p = [ ( round( x * 10 ), round( z * 10 ) ) for x, z in LineString( p ).simplify( .35 ).coords ]; r = [ p[ 0 ] ]
	for a, b in zip( p, p[ 1: ] ):
		n = max( 1, math.ceil( max( abs( a[ 0 ] - b[ 0 ] ), abs( a[ 1 ] - b[ 1 ] ) ) / 30000 ) )
		for i in range( 1, n + 1 ): r.append( ( round( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * i / n ), round( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * i / n ) ) )
	out.append( ( k, r ) )
n = len( out ); pt = sum( len( r ) for _, r in out ); b = b'LIM1' + struct.pack( '<II', n, pt ) + np.array( [ len( r ) for _, r in out ], '<u2' ).tobytes()
for i in ( 0, 1, 3, 2 ): b += np.array( [ min( 255, k[ i ] ) for k, _ in out ], 'u1' ).tobytes()
b += b'\0' * ( -len( b ) % 4 ); b += np.array( [ r[ 0 ] for _, r in out ], '<i4' ).tobytes(); b += np.array( [ ( q[ 0 ] - a[ 0 ], q[ 1 ] - a[ 1 ] ) for _, r in out for a, q in zip( r, r[ 1: ] ) ], '<i2' ).tobytes()
open( 'public/limits.bin', 'wb' ).write( b ); import gzip; print( n, 'chains', pt, 'points', len( b ), 'bytes', len( gzip.compress( b ) ), 'gzipped' )
S = collections.Counter()
for q in P:
	for d in ( 0, 1 ):
		if q[ 'v' ][ d ]: S[ ( 'Tallinn', 'town', 'country' )[ 2 - q[ 'place' ] ], ( '', 'register', 'osm', 'law' )[ q[ 'src' ][ d ] ] ] += q[ 'len' ] / 1000
print( { ' '.join( k ): round( v ) for k, v in S.items() }, 'lane directions, km' )
