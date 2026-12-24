# Car parks still being built on the photo (Keila keskus and others): stalls by the standard, 2.5 x 5 m square to both sides of the mapped aisles.
#   python3 scripts/stores/lots-rule.py plan.json P.pkl      a guess (map-constitution.md, 4): replace them when a newer photo shows the paint
import sys, os, json, pickle, glob
import numpy as np
from shapely.geometry import Polygon, LineString
from shapely.strtree import STRtree
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); PARK = ROOT + '/public/park'
LOTS = [ 1499561399, 132948486, 38959447, 1264838947, 312738575 ]
D = pickle.load( open( sys.argv[ 2 ], 'rb' ) ); W = D[ 'ways' ]; H = [ Polygon( s[ 'p' ] ).buffer( 2.5 ) for s in json.load( open( sys.argv[ 1 ] ) ) ]
packs = { f: json.load( open( f ) ) for f in glob.glob( PARK + '/k_*.json' ) }
S = [ ( LineString( p ), t ) for p, t, r in W.values() if t.get( 'highway' ) and t[ 'highway' ] not in ( 'footway', 'path', 'cycleway', 'steps', 'proposed' ) and len( p ) > 1 and t.get( 'layer', '0' ) == '0' ]; ST = STRtree( [ s[ 0 ] for s in S ] )
add = 0
for w in LOTS:
	g = Polygon( W[ w ][ 0 ] ).buffer( 0 ); near = [ S[ k ][ 0 ] for k in ST.query( g ) ]; lane = [ l.buffer( 2.9, cap_style = 2 ) for l in near ]; have = []; inner = g.buffer( 0.4 )
	for P in packs.values():
		for key, rr in P.items(): P[ key ] = [ R for R in rr if not inner.contains( Polygon( [ ( R[ 0 ] / 100, R[ 1 ] / 100 ), ( ( R[ 0 ] + R[ 4 ] ) / 100, ( R[ 1 ] + R[ 5 ] ) / 100 ), ( ( R[ 0 ] + R[ 2 ] * R[ 6 ] ) / 100, ( R[ 1 ] + R[ 3 ] * R[ 6 ] ) / 100 ) ] ).centroid ) ]
	for l in sorted( near, key = lambda l: - l.intersection( g ).length ):
		c = np.array( l.coords )
		for a, b in zip( c[ :-1 ], c[ 1: ] ):
			L = np.linalg.norm( b - a )
			if L < 7: continue
			u = ( b - a ) / L; m = np.array( ( - u[ 1 ], u[ 0 ] ) )
			for sg in ( 1, - 1 ):
				run = []
				for k in range( int( L // 2.5 ) + 1 ):
					o = a + u * ( L % 2.5 / 2 + k * 2.5 ) + m * sg * 3.1; q = Polygon( [ o, o + u * 2.5, o + u * 2.5 + m * sg * 5, o + m * sg * 5 ] ); s = q.buffer( - 0.25 )
					ok = k < int( L // 2.5 ) and inner.contains( s ) and not any( s.intersects( x ) for x in lane ) and not any( s.intersects( x ) for x in have ) and not any( s.intersects( h ) for h in H )
					if ok: run.append( ( o, q ) ); continue
					if len( run ) >= 2:
						i = 0
						while i < len( run ): # cut at the 250 m chunks
							key = lambda o: ( int( ( o[ 0 ] + 542000 ) // 250 ) * 250, int( ( 6589000 - o[ 1 ] ) // 250 ) * 250 ); mid = lambda j: run[ j ][ 0 ] + u * 1.25 + m * sg * 2.5
							e = key( mid( i ) ); j = i
							while j < len( run ) and key( mid( j ) ) == e: j += 1
							f = f'{PARK}/k_{e[ 0 ] // 1000}_{e[ 1 ] // 1000}.json'; o = run[ i ][ 0 ]
							packs.setdefault( f, {} ).setdefault( f'{e[ 0 ]}_{e[ 1 ]}', [] ).append( [ round( float( v ) * 100 ) for v in ( *o, *( u * 2.5 ), *( m * sg * 5 ) ) ] + [ j - i, 1 | 6 << 4 ] ); add += j - i; i = j
						have += [ r[ 1 ] for r in run ]
					run = []
	print( w, 'stalls so far', add )
for f, P in packs.items(): json.dump( P, open( f, 'w' ), separators = ( ',', ':' ) )
json.dump( { 'v': 1, 'packs': sorted( os.path.basename( f )[ :-5 ] for f in packs ) }, open( PARK + '/index.json', 'w' ), separators = ( ',', ':' ) )
