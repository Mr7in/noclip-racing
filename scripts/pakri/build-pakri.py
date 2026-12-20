# The klint at Pakri cape and the wind turbines behind it, for src/pakri.js (20 Dec 2026).
#   python3 scripts/pakri/build-pakri.py <folder>     needs: numpy scipy rasterio pyproj fast-simplification opencv-python
# <folder> holds  dtm.tif, dtm2.tif  Maa-amet's 1 m lidar ground, sheets 63801 and 63802 (dem_1m_geotiff)
#                 hw.json            Overpass, out geom: way["highway"](59.370,24.030,59.392,24.056)
#                 wind.json          Overpass, out center: nwr["generator:source"="wind"](59.32,24.0,59.40,24.14)
# Writes src/pakri-data.json: own   rows [ z, x0, n, x0, n, ... ]: the 1 m cells whose ground is ours (the cliff, its foot, 11 m of its top: that far the smoothed 5 m terrain sinks towards the edge)
#                             turb  [ x, z, ground, hub, rotor ]
#        public/pakri/klint.bin: Int32 [ nv, nt, nb, w, h, x0, z0 ], Float32 xyz of nv, Uint32 nt * 3, Float32 boulders nb * 4 ( x, y, z, size ),
#                             Int16 height in cm of every `own` cell, in the order of the rows
import sys, json, numpy as np, rasterio, cv2, pyproj, fast_simplification
from rasterio.windows import from_bounds
from scipy import ndimage as nd
F = sys.argv[ 1 ] + '/'
T = pyproj.Transformer.from_crs( 4326, 3301, always_xy = True )
def g( lon, lat ): e, n = T.transform( lon, lat ); return e - 542000, 6589000 - n
X0, X1, Z0, Z1 = -40080, -39180, 5380, 6760          # the stretch: from the east side of the cape round the tip and 1 km down the west side
D = rasterio.open( F + 'dtm.tif' )
d = D.read( 1, window = from_bounds( X0 + 542000, 6589000 - Z1, X1 + 542000, 6589000 - Z0, D.transform ) ).astype( 'f4' )
H, W = d.shape
# the sea: low cells joined to the frame's north-west corner (waves stand up to 0.8 m in the model)
lab, _ = nd.label( d < 0.9 ); sea = lab == lab[ 0, 0 ]
sea = nd.binary_closing( sea, iterations = 3 ) | sea
dsea = nd.distance_transform_edt( ~ sea )                    # metres to the water, on land
low = ( d < nd.maximum_filter( d, 31 ) - 1.6 ) & ~ sea & ( dsea < 60 )
lab, _ = nd.label( low | sea ); low &= lab == lab[ 0, 0 ]
road = np.zeros( ( H, W ), 'u1' )
for w in json.load( open( F + 'hw.json' ) )[ 'elements' ]:
	if w[ 'tags' ][ 'highway' ] in ( 'path', 'footway', 'steps', 'track' ): continue
	p = np.array( [ g( q[ 'lon' ], q[ 'lat' ] ) for q in w[ 'geometry' ] ] ) - [ X0, Z0 ]
	cv2.polylines( road, [ np.round( p * 8 ).astype( 'i4' ).reshape( -1, 1, 2 ) ], False, 1, 1, shift = 3 )
droad = nd.distance_transform_edt( road == 0 )
ok = droad > 5.2
dlow = nd.distance_transform_edt( ~ low )
off = nd.distance_transform_edt( sea )                        # metres out from the shore
land = ~ sea & ( ( dlow <= 11 ) & ok | low )
zz, xx = np.mgrid[ 0 : H, 0 : W ]; xx = xx + X0 + 0.5; zz = zz + Z0 + 0.5
own = land | sea & ( off < 16 )
h = np.where( sea, np.maximum( 0.1 - 0.35 * off, -4 ), np.maximum( d, 0.05 ) )
mesh = ( ~ sea & ( ( dlow <= 13 ) & ( droad > 2 ) | low ) ) | sea & ( off < 17 )
# grid -> triangles on the cell centres
idx = np.full( ( H, W ), -1 ); idx[ mesh ] = np.arange( mesh.sum() )
V = np.stack( [ xx[ mesh ], h[ mesh ], zz[ mesh ] ], 1 ).astype( 'f4' )
a, b, c, e = idx[ :-1, :-1 ], idx[ :-1, 1: ], idx[ 1:, :-1 ], idx[ 1:, 1: ]
q = ( a >= 0 ) & ( b >= 0 ) & ( c >= 0 ) & ( e >= 0 ); a, b, c, e = a[ q ], b[ q ], c[ q ], e[ q ]
I = np.concatenate( [ np.stack( [ a, c, b ], 1 ), np.stack( [ b, c, e ], 1 ) ] )
O = V[ 0 ].copy(); O[ 1 ] = 0
P, Q = fast_simplification.simplify( ( V - O ).astype( 'f4' ), I.astype( 'i4' ), target_count = 16000, agg = 8 )
P = P + O
n = np.cross( P[ Q[ :, 1 ] ] - P[ Q[ :, 0 ] ], P[ Q[ :, 2 ] ] - P[ Q[ :, 0 ] ] ); flip = n[ :, 1 ] < 0; Q[ flip ] = Q[ flip ][ :, [ 0, 2, 1 ] ]
# the simplified outline cuts corners: a cell whose every sixteenth is not under the mesh stays the world's, or the sea shows through the lawn
K = 4; cov = np.zeros( ( H * K, W * K ), 'u1' ); p2 = ( P[ :, [ 0, 2 ] ] - [ X0, Z0 ] ) * K
for t in Q: cv2.fillConvexPoly( cov, np.round( p2[ t ] * 16 - 8 ).astype( 'i4' ), 1, 8, 4 )
cov = nd.binary_erosion( cov, iterations = 1 ).reshape( H, K, W, K ).all( ( 1, 3 ) ); lost = own & ~ cov; own &= cov
print( 'cells given back', lost.sum() )
print( 'own', own.sum(), 'mesh', len( V ), '->', len( P ), 'vertices', len( Q ), 'triangles' )
# fallen slabs: at the foot, where the lidar has a slope of rubble (and a few in the first metres of water)
rng = np.random.default_rng( 7 ); B = []
foot = ( ( low & ( d < 8 ) ) | sea & ( off < 5 ) ); fz, fx = np.nonzero( foot )
for k in rng.permutation( len( fz ) )[ : 9000 ]:
	j, i = fz[ k ], fx[ k ]; s = float( np.clip( rng.gamma( 2.0, 0.6 ), 0.5, 4.5 ) )
	if sea[ j, i ] and rng.random() < 0.6: continue
	p = ( X0 + i + 0.5, float( h[ j, i ] ), Z0 + j + 0.5, s )
	if all( ( p[ 0 ] - r[ 0 ] ) ** 2 + ( p[ 2 ] - r[ 2 ] ) ** 2 > ( 0.62 * ( s + r[ 3 ] ) ) ** 2 for r in B ): B.append( p )
	if len( B ) >= 900: break
B = np.array( B, 'f4' )
hh = np.round( h[ own ] * 100 ).astype( '<i2' )
with open( 'public/pakri/klint.bin', 'wb' ) as f:
	f.write( np.array( [ len( P ), len( Q ), len( B ), W, H, X0, Z0 ], '<i4' ).tobytes() ); f.write( P.astype( '<f4' ).tobytes() ); f.write( Q.astype( '<u4' ).tobytes() ); f.write( B.astype( '<f4' ).tobytes() ); f.write( hh.tobytes() )
rows = []
for j in range( H ):
	r = np.flatnonzero( np.diff( np.concatenate( [ [ 0 ], own[ j ].astype( 'i1' ), [ 0 ] ] ) ) )
	if len( r ): rows.append( [ Z0 + j ] + [ int( v ) for s, t in zip( r[ ::2 ], r[ 1::2 ] ) for v in ( X0 + s, t - s ) ] )
A = [ ( D, D.read( 1 ) ) ]; D2 = rasterio.open( F + 'dtm2.tif' ); A.append( ( D2, D2.read( 1 ) ) )
tb = []
for w in json.load( open( F + 'wind.json' ) )[ 'elements' ]:
	if w[ 'tags' ].get( 'generator:source' ) != 'wind': continue
	x, z = g( w[ 'lon' ], w[ 'lat' ] ); ds, ar = A[ x + 542000 >= 505000 ]; r, c = ds.index( x + 542000, 6589000 - z )
	nordex = 'height:hub' in w[ 'tags' ]                         # Nordex N90: 80 m hub, 90 m rotor (OSM); GE 2.5-100: 100 m rotor, the hub is an assumption (85 m)
	tb.append( [ round( x, 1 ), round( z, 1 ), round( float( np.median( ar[ r - 2 : r + 3, c - 2 : c + 3 ] ) ), 2 ), 80 if nordex else 85, 90 if nordex else 100 ] )
json.dump( { 'own': rows, 'turb': tb }, open( 'src/pakri-data.json', 'w' ), separators = ( ',', ':' ) )
print( len( B ), 'boulders', len( tb ), 'turbines' )
