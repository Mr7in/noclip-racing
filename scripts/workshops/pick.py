#!/usr/bin/env python3
# Real car repair workshops spread evenly over the map: python3 scripts/workshops/pick.py shops-osm.json [count]
# (20 Dec 2026: forty over the whole playable area, scripts/area.json, the west too; the twenty of 19 Dec keep their places and
# ids, since visits are stored by id, and the rest are added farthest point first. Names are no longer shown: the door says
# AUTOREMONT; `n` is kept in the data only as a note.)
# -> src/workshops-data.json: [ { k, n (name), c: [ x, z ] the door's middle on the wall, u: [ ux, uz ] the way a car
# drives in (into the wall), osm, st (the street beside it, a note) } ].
# A workshop is taken when its building has a wall at least 5 m long with 10 m of clear ground before it and a drivable way
# within 35 m of that; the door stands on that wall, as near the mapped mark as the wall allows. Names: the real one, without
# the company form (OÜ, AS). Left out: names that are only a trade ("Autoremont", "Rehvitöökoda"), tyre, glass, inspection
# and detailing places, lorry workshops, and everything outside the city (Viimsi, Peetri, Saue, Laagri ...).
import sys, json, math, re, os
from shapely.geometry import Polygon, Point, LineString
from shapely.strtree import STRtree
D = json.load( open( sys.argv[ 1 ] ) ); N = int( sys.argv[ 2 ] ) if len( sys.argv ) > 2 else 40
GENERIC = re.compile( r'^(auto(remont|teenindus|servis|hooldus)?|kummi(remont|tööd|töökoda|mees)|rehvi(töökoda|tööd|vahetus|takso)|summuti(d| töökoda)?|õlivahetus|elektritööd|tehnoülevaatus.*|klaasikeskus)$', re.I )
SKIP = re.compile( r'rehv|kumm|glass|klaas|tehnoülevaatus|detailing|veoauto|rent|lukksepp|rubber|MAN |ülevaatus|pesu', re.I )
AREA = Polygon( [ ( e - 542000, 6589000 - n ) for e, n in json.load( open( os.path.join( os.path.dirname( __file__ ), '../area.json' ) ) ) ] ).buffer( - 150 )
OLD = json.load( open( 'src/workshops-data.json' ) )
B = [ Polygon( b[ 'o' ] ) for b in D[ 'build' ] ]; B = [ p if p.is_valid else p.buffer( 0 ) for p in B ]; B = [ p for p in B if p.area > 60 and p.geom_type == 'Polygon' ]
bt = STRtree( B )
W = [ ( LineString( w[ 'o' ] ), w ) for w in D[ 'ways' ] if w[ 'h' ] not in ( 'motorway', 'trunk', 'motorway_link', 'trunk_link', 'track', 'raceway' ) ]; wt = STRtree( [ l for l, _ in W ] )
def name( s ): return re.sub( r'\s+', ' ', re.sub( r'\b(OÜ|Oü|AS|Tallinn)\b', '', s ) ).strip( ' -,' )
# workshops whose way in is not free in the game itself (a building, a fence or a wall of the game's own map before the door,
# or no wall found where OSM has one): scripts/workshops/check.py writes them, by OSM id
import os
BAD = set( json.load( open( os.path.join( os.path.dirname( __file__ ), 'bad.json' ) ) ) ) if os.path.exists( os.path.join( os.path.dirname( __file__ ), 'bad.json' ) ) else set()
cand = []
for s in D[ 'shops' ]:
	t = s[ 'tags' ]; n = name( t.get( 'name' ) or '' ) or 'Autoremont'; x, z = s[ 'p' ]
	if s[ 'osm' ] in BAD: continue
	if SKIP.search( t.get( 'name', '' ) ) or SKIP.search( t.get( 'service', '' ) ) or not AREA.contains( Point( x, z ) ): continue
	hand = 'hand' in t.get( 'note', '' ); DEEP = 7.5 if hand else 10 # a hand place (Paldiski's garage rows): lanes 8 m wide
	p = Point( x, z ); near = [ B[ i ] for i in bt.query( p.buffer( 25 ) ) ]
	if not near: continue
	b = min( near, key = lambda q: q.distance( p ) )
	if b.distance( p ) > 20 or b.area > 9000: continue
	ring = list( b.exterior.coords ); ccw = b.exterior.is_ccw; best = None
	for i in range( len( ring ) - 1 ):
		( ax, az ), ( bx, bz ) = ring[ i ], ring[ i + 1 ]; L = math.hypot( bx - ax, bz - az )
		if L < 5: continue
		tx, tz = ( bx - ax ) / L, ( bz - az ) / L; nx, nz = ( tz, - tx ) if ccw else ( - tz, tx ) # outward
		# the door's place along the wall: under the mapped mark, 2.4 m in from either corner
		a = min( max( ( x - ax ) * tx + ( z - az ) * tz, 2.4 ), L - 2.4 ); mx, mz = ax + tx * a, az + tz * a
		if b.contains( Point( mx + nx * 0.5, mz + nz * 0.5 ) ): continue
		front = Polygon( [ ( mx + tx * q + nx * r, mz + tz * q + nz * r ) for q, r in ( ( - 2.2, 0.6 ), ( 2.2, 0.6 ), ( 2.2, DEEP ), ( - 2.2, DEEP ) ) ] )
		if any( B[ j ].intersects( front ) for j in bt.query( front ) ): continue
		fp = Point( mx + nx * 6, mz + nz * 6 ); k = wt.nearest( fp ); dw = W[ k ][ 0 ].distance( fp )
		if dw > ( 60 if hand else 35 ): continue
		score = dw + math.hypot( mx - x, mz - z ) * 1.5
		if best is None or score < best[ 0 ]: best = ( score, mx, mz, - nx, - nz, W[ k ][ 1 ] )
	if not best: continue
	st = t.get( 'addr:street' ) or best[ 5 ][ 'n' ]
	cand.append( { 'n': n, 'c': [ round( best[ 1 ], 2 ), round( best[ 2 ], 2 ) ], 'u': [ round( best[ 3 ], 4 ), round( best[ 4 ], 4 ) ], 'osm': s[ 'osm' ], 'st': st, 'q': best[ 0 ] } )
# one per place (two marks within 40 m are one workshop); the old ones first, then farthest point first
old = { o[ 'osm' ] for o in OLD }
cand.sort( key = lambda c: ( c[ 'osm' ] not in old, c[ 'q' ] ) ); keep = []
for c in cand:
	if not any( math.hypot( c[ 'c' ][ 0 ] - k[ 'c' ][ 0 ], c[ 'c' ][ 1 ] - k[ 'c' ][ 1 ] ) < 40 for k in keep ): keep.append( c )
cand = keep
old = { o[ 'osm' ] for o in OLD }
pick = [ c for c in cand if c[ 'osm' ] in old ]
missing = old - { c[ 'osm' ] for c in pick }
if missing: print( 'old workshops no longer picked:', missing )
while len( pick ) < min( N, len( cand ) ):
	pick.append( max( ( c for c in cand if c not in pick ), key = lambda c: min( math.hypot( c[ 'c' ][ 0 ] - p[ 'c' ][ 0 ], c[ 'c' ][ 1 ] - p[ 'c' ][ 1 ] ) for p in pick ) - c[ 'q' ] * 8 ) )
N = len( pick ) if False else N
out = []
for c in pick:
	k = int( c[ 'osm' ][ 1: ] ) % 9000000 + 1000000
	out.append( { 'k': k, 'n': c[ 'n' ], 'c': c[ 'c' ], 'u': c[ 'u' ], 'osm': c[ 'osm' ], 'st': c[ 'st' ] } )
	print( '%-24s %-26s %8.0f %8.0f  q %.0f' % ( c[ 'n' ], c[ 'st' ], c[ 'c' ][ 0 ], c[ 'c' ][ 1 ], c[ 'q' ] ) )
json.dump( out, open( 'src/workshops-data.json', 'w' ), ensure_ascii = False, indent = 0 )
print( len( cand ), 'candidates,', len( out ), 'picked' )
