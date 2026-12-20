# "Saab 900 T16S Aero" by stefanvanderweele (3D Warehouse, SketchUp, 2015): the three-door 900 Turbo 16S with the Airflow kit
# and the whale tail, the car Martin linked (saab-heritage.fr, Saab 900 Turbo 16S RBM, 20 Dec 2026). It comes as Collada in inches,
# z up, nose towards -y, untextured. This turns it into the GLB build-cars.mjs reads:
#   - the back side of every face is in the file a second time in the "glass" material (SketchUp's back faces): the cabin's
#     ones become 'cabin_lining' (an exact reversed copy, see below), so the shell is not see-through from the cockpit; the rest go.
#   - materials get names and colours (all colours came as flat greys); the Airflow bumpers and skirts are painted like the body
#   - the gold BBS-style rims, tyres and plates go; the RBM car's 16 in three-spoke Saab Aero rims (outline read off the
#     seller's photo img-8234) and 205/50 R16 tyres are built here at the model's hubs; front brake calipers ('caliper') stay on the body
# Usage: python3 -I saab900-prep.py saab.dae out.glb
import sys, collections, numpy as np, collada, trimesh
from shapely.geometry import Point, LineString
from shapely.ops import unary_union

src, out = sys.argv[1], sys.argv[2]
c = collada.Collada( src, ignore=[ collada.common.DaeUnsupportedError, collada.common.DaeBrokenRefError ] )
G = collections.defaultdict( list )
for bg in c.scene.objects( 'geometry' ):
	for p in bg.primitives():
		if not isinstance( p, ( collada.triangleset.BoundTriangleSet, collada.polylist.BoundPolylist, collada.polygons.BoundPolygons ) ): continue
		if not isinstance( p, collada.triangleset.BoundTriangleSet ): p = p.triangleset()
		if p.vertex is None or len( p.vertex_index ) == 0: continue
		G[ p.material.name if p.material is not None else 'none' ].append( p.vertex[ p.vertex_index ].reshape( -1, 3, 3 ) * 0.0254 )
T = { k: np.concatenate( v ) for k, v in G.items() }

# name, base colour, metalness, roughness ( alpha < 1: blended )
MAT = {
	'carpaint': ( [ 0.06, 0.062, 0.066, 1 ], 0.3, 0.3 ), 'under': ( [ 0.03, 0.03, 0.032, 1 ], 0, 0.85 ), 'black': ( [ 0.02, 0.02, 0.022, 1 ], 0, 0.6 ),
	'grille_chrome': ( [ 0.72, 0.73, 0.75, 1 ], 1, 0.2 ), 'redpanel': ( [ 0.32, 0.012, 0.018, 1 ], 0, 0.25 ), 'headlight': ( [ 0.82, 0.85, 0.88, 1 ], 0.4, 0.15 ),
	'amber': ( [ 0.85, 0.36, 0.02, 1 ], 0, 0.2 ), 'redlamp': ( [ 0.42, 0.012, 0.015, 1 ], 0, 0.2 ), 'repeater': ( [ 0.12, 0.12, 0.13, 1 ], 0.2, 0.2 ),
	'badge': ( [ 0.02, 0.12, 0.3, 1 ], 0.3, 0.3 ), 'headliner': ( [ 0.1, 0.1, 0.105, 1 ], 0, 0.95 ), 'interior': ( [ 0.08, 0.08, 0.085, 1 ], 0, 0.8 ),
	'carpet': ( [ 0.03, 0.03, 0.032, 1 ], 0, 1 ), 'wood': ( [ 0.095, 0.03, 0.009, 1 ], 0, 0.25 ), 'windowglass': ( [ 0.04, 0.05, 0.05, 0.42 ], 0, 0.1 ), 'cabin_lining': ( [ 0.05, 0.05, 0.055, 1 ], 0, 0.9 ),
	'tire': ( [ 0.022, 0.022, 0.024, 1 ], 0, 0.9 ), 'rim': ( [ 0.62, 0.63, 0.65, 1 ], 0.85, 0.34 ), 'rimlip': ( [ 0.8, 0.81, 0.82, 1 ], 1, 0.14 ),
	'rimbarrel': ( [ 0.3, 0.31, 0.32, 1 ], 0.8, 0.5 ), 'brakedisc': ( [ 0.2, 0.2, 0.21, 1 ], 0.9, 0.45 ), 'caliper': ( [ 0.55, 0.56, 0.58, 1 ], 0.8, 0.35 ),
}
SRC = { 'Matte__FFFFFFFF': 'carpaint', 'Matte__FF114182': 'carpaint', 'Matte__FF1D1D1D': 'under', 'Matte__FF242424': 'black', 'Matte__FF626262': 'grille_chrome',
	'vehiclelights01': 'headlight', 'saab_tex__spec_': 'amber', 'vehiclelights02': 'redlamp', 'vehiclelights12': 'redlamp', 'saab_tex_2__s01': 'repeater',
	'material_1': 'black', 'material_39': 'badge', 'roof': 'headliner', 'saabinterior__s': 'interior', 'saabinterior__p': 'interior', 'carpetmunch__sp': 'carpet',
	'grey545454__spe': 'black', 'Matte__FF949494': 'under', 'Matte__FFCCCCCC': 'black', 'Matte__FF000000': 'black', 'Matte__FF3B3B3B': 'black', 'wire_mesh': 'black' }
DROP = { 'plate', 'tire1', '__Color_003_1' }
BACK = 'Matte__9916272C'
# back faces worth keeping: of the shell and the cabin ( seen from inside )
KEEPBACK = { 'Matte__FFFFFFFF', 'Matte__FF114182', 'roof', 'Matte__FF242424', 'saabinterior__s', 'carpetmunch__sp', 'Matte__FF1D1D1D' }

# hubs ( from the tyres' bounds; the track made even about the middle )
tv = T[ 'tire1' ].reshape( -1, 3 ); mid = ( tv[ :, 0 ].min() + tv[ :, 0 ].max() ) / 2
HUBS = []
for fy in ( tv[ :, 1 ] < 2.3, tv[ :, 1 ] > 2.3 ):
	w = tv[ fy ]; hy = ( w[ :, 1 ].min() + w[ :, 1 ].max() ) / 2; hz = ( w[ :, 2 ].min() + w[ :, 2 ].max() ) / 2
	half = ( w[ :, 0 ].max() - w[ :, 0 ].min() ) / 2 - ( w[ w[ :, 0 ] < mid ][ :, 0 ].max() - w[ w[ :, 0 ] < mid ][ :, 0 ].min() ) / 2
	for s in ( - 1, 1 ): HUBS.append( ( mid + s * half, hy, hz, s ) )
print( 'hubs', np.round( HUBS, 3 ).tolist() )
def inWheel( t ): # triangles wholly inside a wheel's cylinder (old brakes and hubs)
	m = np.zeros( len( t ), bool )
	for hx, hy, hz, s in HUBS:
		d = np.hypot( t[ :, :, 1 ] - hy, t[ :, :, 2 ] - hz ); m |= ( ( d < 0.33 ) & ( np.abs( t[ :, :, 0 ] - hx ) < 0.125 ) ).all( 1 )
	return m

out_t = collections.defaultdict( list )
key = lambda t: tuple( sorted( map( tuple, np.round( t * 2000 ).astype( np.int64 ) ) ) )
backs = set( key( t ) for t in T[ BACK ] )
fronts = set()
for n, t in T.items():
	if n != BACK:
		for tri in t: fronts.add( key( tri ) )
glass = np.array( [ t for t in T[ BACK ] if key( t ) not in fronts ] )
# Which side of a face is outside: rays from its middle both ways along its normal (and two tilted ones); a side whose rays all
# hit the car (the windows count) is inside. SketchUp's front faces are not all turned out (the plate's mount, some panels): a
# face is turned round only where the outward side is clearly free and the other blocked. The back side of the shell and the
# cabin parts is 'cabin_lining', an exact reversed copy: the game draws front faces only, so it never shows from outside and
# needs no offset. Open on both sides (the wing, the mirrors): the face both ways.
allT = np.concatenate( [ t for n, t in T.items() if n != BACK and n not in DROP ] + [ glass ] )
mesh = trimesh.Trimesh( allT.reshape( - 1, 3 ), np.arange( len( allT ) * 3 ).reshape( - 1, 3 ), process = False )
from trimesh.ray.ray_pyembree import RayMeshIntersector
RI = RayMeshIntersector( mesh )
def escapes( org, d ): # any of three rays (the normal and two tilted 20 deg) gets away from 2 mm off the face
	p1 = np.cross( d, np.where( np.abs( d[ :, 1: 2 ] ) < 0.9, [ [ 0, 1, 0 ] ], [ [ 1, 0, 0 ] ] ) ); p1 /= np.linalg.norm( p1, axis = 1, keepdims = True ) + 1e-12
	any_ = np.zeros( len( org ), bool )
	for dd in ( d, d * 0.94 + p1 * 0.34, d * 0.94 - p1 * 0.34 ): any_ |= ~ RI.intersects_any( org + dd * 0.002, dd )
	return any_
nb = collections.Counter()
for n, t in T.items():
	if n in DROP or n == BACK: continue
	t = t[ ~ inWheel( t ) ]
	if not len( t ): continue
	nrm = np.cross( t[ :, 1 ] - t[ :, 0 ], t[ :, 2 ] - t[ :, 0 ] ); l = np.linalg.norm( nrm, axis = 1 ); ok = l > 1e-10; t, nrm, l = t[ ok ], nrm[ ok ], l[ ok ]
	nrm /= l[ :, None ]; c = t.mean( 1 )
	A = escapes( c, nrm ); B = escapes( c, - nrm ); hb = np.array( [ key( tri ) in backs for tri in t ] )
	if n == 'saabinterior__s': # the dash fascia facing the driver is burr walnut on the RBM car (img-8273, img-8275): the faces about
		# 1.72 .. 1.79 m behind the nose, between the knees and the top of the binnacle, that look back at the seats
		wood = ( nrm[ :, 1 ] > 0.6 ) & ( c[ :, 1 ] > 1.72 ) & ( c[ :, 1 ] < 1.79 ) & ( c[ :, 2 ] > 0.62 ) & ( c[ :, 2 ] < 1.0 )
		mats = np.where( wood, 'wood', 'interior' )
	elif n == 'saab_tex_2__spe': # the tail's reflective panel between the lamps is red (the RBM car's catalogue option); the rest is black
		mats = np.where( t[ :, :, 1 ].min( 1 ) > 4.2, 'redpanel', 'black' )
	else: mats = np.full( len( t ), SRC.get( n, 'black' ) )
	lin = n in KEEPBACK
	turn = B & ~ A; face = np.where( turn[ :, None, None ], t[ :, ::- 1 ], t ); rev = face[ :, ::- 1 ]
	for m in np.unique( mats ):
		k = mats == m
		out_t[ m ].append( face[ k ] ) # the face, turned round where it was modelled facing in
		out_t[ m ].append( rev[ k & hb & A & B ] ) # open on both sides (the wing, the mirrors): both ways
		out_t[ 'cabin_lining' if lin else m ].append( rev[ k & hb & ~ ( A & B ) ] if lin else rev[ : 0 ] ) # the shell's and the cabin's back sides
	nb[ 'out' ] += int( ( A & ~ B ).sum() ); nb[ 'turned' ] += int( ( B & ~ A ).sum() ); nb[ 'both' ] += int( ( A & B ).sum() ); nb[ 'inside' ] += int( ( ~ A & ~ B ).sum() )
out_t[ 'windowglass' ].append( glass )
print( 'faces', dict( nb ), 'glass', len( glass ) )

# ---- the wheels: local frame a (out of the car along the axle), u (forward), v (up) ----
R_T, R_RIM, W_T = 0.306, 0.203, 0.205 # 205/50 R16
def revolve( prof, seg = 72 ): # prof: list of ( a, r ), a ring of quads round the axle
	P = np.array( prof ); th = np.linspace( 0, 2 * np.pi, seg, endpoint = False ); V = []; F = []
	for a, r in P:
		for q in th: V.append( ( a, r * np.cos( q ), r * np.sin( q ) ) )
	n = len( th )
	for i in range( len( P ) - 1 ):
		for j in range( n ):
			p0, p1, p2, p3 = i * n + j, i * n + ( j + 1 ) % n, ( i + 1 ) * n + ( j + 1 ) % n, ( i + 1 ) * n + j
			F += [ ( p0, p2, p1 ), ( p0, p3, p2 ) ]
	V = np.array( V ); F = np.array( F ); return V[ F ]
def flip( t ): return t[ :, ::- 1 ]
def tyre():
	h = W_T / 2; prof = [ ( - h + 0.012, R_RIM + 0.004 ), ( - h - 0.002, 0.235 ), ( - h, 0.27 ), ( - h + 0.012, 0.296 ), ( - h + 0.03, R_T ),
		( h - 0.03, R_T ), ( h - 0.012, 0.296 ), ( h, 0.27 ), ( h + 0.002, 0.235 ), ( h - 0.012, R_RIM + 0.004 ) ]
	return flip( revolve( prof, 64 ) ) # wound so the faces look out of the rubber
def polyTris( poly, a ): # a flat face at axle position a, facing out (+a)
	m = trimesh.creation.triangulate_polygon( poly, engine = 'earcut' ); V2, F = m
	V = np.column_stack( [ np.full( len( V2 ), a ), V2[ :, 0 ], V2[ :, 1 ] ] ); t = V[ F ]
	nrm = np.cross( t[ :, 1 ] - t[ :, 0 ], t[ :, 2 ] - t[ :, 0 ] )[ :, 0 ]
	t[ nrm < 0 ] = t[ nrm < 0 ][ :, ::- 1 ]; return t
def ringWall( ring, a0, a1, outward ): # the side wall of an outline between two depths
	xy = np.array( ring.coords ); t = []
	for i in range( len( xy ) - 1 ):
		p, q = xy[ i ], xy[ i + 1 ]
		A, B, C, D = ( a0, *p ), ( a0, *q ), ( a1, *q ), ( a1, *p ); t += [ ( A, B, C ), ( A, C, D ) ]
	t = np.array( t ); return t if outward else flip( t )
F_FACE, F_TH, R_FACE = 0.058, 0.014, 0.178
def rimFace():
	disc = Point( 0, 0 ).buffer( R_FACE, 128 )
	wins = []
	for k in range( 3 ):
		# a window: circles along a swirled arc, narrow at its leading end, wide at its trailing end (img-8234)
		c0 = np.deg2rad( 90 + k * 120 ); pts = []
		for s in np.linspace( - 1, 1, 25 ):
			th = c0 + s * 0.62; r = 0.124 + 0.012 * s; w = 0.03 + 0.012 * ( s + 1 ) / 2
			pts.append( Point( r * np.cos( th ), r * np.sin( th ) ).buffer( w, 24 ) )
		wins.append( unary_union( pts ).simplify( 0.0008 ) )
	face = disc.difference( unary_union( wins ) ).difference( Point( 0, 0 ).buffer( 0.074, 64 ) )
	t = [ polyTris( face, F_FACE + F_TH ), flip( polyTris( face, F_FACE ) ) ]
	for wdw in wins: t.append( ringWall( wdw.exterior, F_FACE, F_FACE + F_TH, False ) )
	return np.concatenate( t )
def rim():
	parts = {}
	parts[ 'rim' ] = np.concatenate( [ rimFace(),
		flip( revolve( [ ( F_FACE + F_TH, R_FACE ), ( 0.088, 0.19 ) ], 96 ) ), # the dish from the face out to the lip
		revolve( [ ( F_FACE, 0.074 ), ( F_FACE + F_TH + 0.004, 0.074 ) ], 64 ) ] ) # the cap's well
	parts[ 'rimlip' ] = np.concatenate( [ flip( revolve( [ ( 0.088, 0.19 ), ( 0.094, 0.2 ), ( 0.09, 0.207 ) ], 96 ) ) ] )
	parts[ 'rimbarrel' ] = np.concatenate( [ revolve( [ ( - 0.09, R_RIM - 0.006 ), ( F_FACE, 0.185 ) ], 72 ), revolve( [ ( - 0.09, R_RIM ), ( 0.088, R_RIM ) ], 72 ) ] )
	cap = Point( 0, 0 ).buffer( 0.07, 64 )
	parts[ 'rim' ] = np.concatenate( [ parts[ 'rim' ], polyTris( cap, F_FACE + F_TH + 0.006 ), revolve( [ ( F_FACE + F_TH + 0.006, 0.07 ), ( F_FACE, 0.07 ) ], 64 ) ] )
	parts[ 'brakedisc' ] = np.concatenate( [ polyTris( Point( 0, 0 ).buffer( 0.15, 64 ).difference( Point( 0, 0 ).buffer( 0.06, 32 ) ), 0.0 ), revolve( [ ( - 0.028, 0.15 ), ( 0, 0.15 ) ], 64 ) ] )
	return parts
def caliper(): # a six-pot caliper behind the axle, a little above it
	b = trimesh.creation.box( ( 0.06, 0.13, 0.05 ) ); V = b.vertices.copy(); V[ :, 0 ] += - 0.012
	th = np.deg2rad( 160 ); r = 0.128; rot = np.array( [ [ 1, 0, 0 ], [ 0, np.cos( th ), - np.sin( th ) ], [ 0, np.sin( th ), np.cos( th ) ] ] )
	V2 = V.copy(); V2[ :, 1 ], V2[ :, 2 ] = V[ :, 2 ], V[ :, 1 ] # long side along v first, then turned round the axle
	V2[ :, 2 ] += r; V2 = V2 @ rot.T
	return V2[ b.faces ]
TY = tyre(); RP = rim(); CAL = caliper()
def place( t, hub ): # local ( a, u, v ) -> raw ( x, y, z ): a out of the car, u forward ( raw - y ), v up
	hx, hy, hz, s = hub; a, u, v = t[ ..., 0 ], t[ ..., 1 ], t[ ..., 2 ]
	o = np.stack( [ hx + s * a, hy - u, hz + v ], - 1 )
	return o if s < 0 else o # x = hx + s a, y = hy - u: det = - s, so the right side's winding turns over
for i, hub in enumerate( HUBS ):
	fixw = ( lambda t: t[ :, ::- 1 ] ) if hub[ 3 ] > 0 else ( lambda t: t )
	out_t[ 'tire' ].append( fixw( place( TY, hub ) ) )
	for m, t in RP.items(): out_t[ m ].append( fixw( place( t, hub ) ) )
	if i < 2: out_t[ 'caliper' ].append( fixw( place( CAL, hub ) ) )

# the tail as on the RBM car (seller's photos img-8239, img-8242): every lamp cell red but the upper outer one, which is amber (its
# white reversing strip is left to the game's lamp glow); the band between the lamps, where the plate sits, is the red reflective panel.
# The model has the amber in the upper inner and lower outer cells (another market's lamps).
LX = ( 0.34, 1.43 ); LZ = 0.615
def tail( m ):
	t = np.concatenate( [ p for p in out_t[ m ] if len( p ) ] ); c = t.mean( 1 ); out_t[ m ] = [ t ]; return t, c
moved = collections.Counter()
for m in ( 'amber', 'redlamp' ):
	t, c = tail( m ); rear = c[ :, 1 ] > 4.3
	outer = ( c[ :, 0 ] < LX[ 0 ] ) | ( c[ :, 0 ] > LX[ 1 ] ); up = c[ :, 2 ] > LZ
	amb = rear & outer & up; red = rear & ~ amb
	rev = amb & False # a white reversing strip split along the cell's long triangles into a sawtooth: the cell stays amber, the game lights it (REV)
	keep = ~ rear; out_t[ m ] = [ t[ keep ] ]
	out_t[ 'amber' ].append( t[ amb & ~ rev ] ); out_t[ 'reverse' ].append( t[ rev ] ); out_t[ 'redlamp' ].append( t[ red ] )
	moved[ 'amber' ] += ( amb & ~ rev ).sum(); moved[ 'reverse' ] += rev.sum(); moved[ 'redlamp' ] += red.sum()
for m in ( 'black', 'under', 'grille_chrome', 'carpaint' ):
	t, c = tail( m ); nr = np.cross( t[ :, 1 ] - t[ :, 0 ], t[ :, 2 ] - t[ :, 0 ] ); nr /= np.linalg.norm( nr, axis = 1, keepdims = True ) + 1e-12
	band = ( c[ :, 1 ] > 4.44 ) & ( c[ :, 0 ] > 0.54 ) & ( c[ :, 0 ] < 1.235 ) & ( c[ :, 2 ] > 0.515 ) & ( c[ :, 2 ] < 0.712 ) & ( nr[ :, 1 ] > 0.5 )
	out_t[ m ] = [ t[ ~ band ] ]; out_t[ 'redpanel' ].append( t[ band ] ); moved[ 'redpanel<' + m ] += band.sum()
print( 'tail', dict( moved ) )
MAT[ 'reverse' ] = ( [ 0.86, 0.87, 0.88, 1 ], 0.1, 0.2 )
if not sum( len( p ) for p in out_t[ 'reverse' ] ): del out_t[ 'reverse' ]

sc = trimesh.Scene(); tot = 0
for m, parts in out_t.items():
	t = np.concatenate( [ p for p in parts if len( p ) ] ); tot += len( t )
	mesh = trimesh.Trimesh( t.reshape( - 1, 3 ), np.arange( len( t ) * 3 ).reshape( - 1, 3 ), process = False ); mesh.merge_vertices( digits_vertex = 5 )
	col, met, rough = MAT[ m ]
	mesh.visual = trimesh.visual.TextureVisuals( material = trimesh.visual.material.PBRMaterial( name = m, baseColorFactor = ( np.array( col ) * 255 ).astype( np.uint8 ), metallicFactor = met, roughnessFactor = rough, alphaMode = 'BLEND' if col[ 3 ] < 1 else 'OPAQUE' ) )
	sc.add_geometry( mesh, geom_name = m, node_name = m ); print( f'{m:14s} {len( t ):7d}' )
print( 'total', tot ); sc.export( out )
