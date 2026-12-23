# Road paint against the road class rules (.claude/rules/road-classes.md, Martin 23 Dec 2026): a marked main road out of town
# has a line along each edge and a centre line (two-way) or its lane lines (one-way) over its whole length. The packs are read as
# the game draws them, the map as the game loads it. No photo, no browser: seconds.
#   python3 scripts/health/road-paint.py [--json out.json] [--list N]     PAINT=<folder of packs> CITY=<folder>
# Per 5 m of way: is there a line within reach of where the class puts one?
#   edge    a line 0.9 m inside .. 1.6 m outside the way's half width, running along the way, on that side
#   centre  two-way: a line within 1.3 m of the axis. one-way with 2+ lanes: a line between the two edges
# What it counts (out of town, ground level, asphalt, mark > 0, kinds 1 and 2):
#   km of way, share with both edges, share with a centre, bare km (nothing at all)
#   breaks: places where a line of the road stops or starts away from a junction (a run of 15 m+ without it, both ends on the way)
# In a junction box (the map's `jb`, + 6 m) nothing is expected.
import json, os, sys, glob, math, collections
import numpy as np
from scipy.spatial import cKDTree
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ROOT = os.path.join( HERE, '..', '..' )
sys.path.insert( 0, os.path.join( HERE, '..', 'paint' ) )
import citydata as C
CITY = os.environ.get( 'CITY', os.path.join( ROOT, 'public', 'city' ) ); PAINT = os.environ.get( 'PAINT', os.path.join( ROOT, 'public', 'paint' ) )
STEP = 5.0

def town():
	from shapely.geometry import MultiPoint
	S = json.load( open( os.path.join( ROOT, 'src', 'signs-data.json' ) ) )
	return MultiPoint( [ ( s[ 'x' ], s[ 'z' ] ) for s in S if s[ 't' ] in ( 0, 1 ) ] ).convex_hull.buffer( 120 )

def paint_samples():
	"""every line of every pack as samples 1 m apart: points, unit tangents"""
	P, T = [], []
	for f in glob.glob( PAINT + '/q_*.json' ):
		for key, c in json.load( open( f ) ).items():
			for l in c.get( 'l', [] ):
				p = np.array( l[ 5: ], float ).reshape( -1, 2 ) / 100
				if len( p ) < 2: continue
				d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( p, axis = 0 ), axis = 1 ) ) ]
				if d[ -1 ] < 0.5: continue
				s = np.arange( 0, d[ -1 ] + 1e-9, 1.0 ); sp = np.stack( [ np.interp( s, d, p[ :, 0 ] ), np.interp( s, d, p[ :, 1 ] ) ], 1 )
				tg = np.gradient( sp, axis = 0 ) if len( sp ) > 1 else ( p[ -1 ] - p[ 0 ] )[ None ]
				tg = tg / ( np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12 ); P.append( sp ); T.append( tg )
	return np.vstack( P ), np.vstack( T )

def main():
	from shapely.geometry import Point
	from shapely.prepared import prep
	TOWN = prep( town() )
	raw = list( C.chunks( CITY ) )
	# the pieces as the chunks hold them (a way's id is not one number over the whole map: the west was built apart), each once
	W = {}; seen = set()
	for cx, cy, d in raw:
		for w in d.get( 'w', [] ):
			X = w[ 11 ] if len( w ) > 11 and w[ 11 ] else None; f = w[ 7 ]
			if not f or len( f ) < 4: continue
			key = ( f[ 0 ], f[ 1 ], f[ -2 ], f[ -1 ], len( f ) )
			if key in seen: continue
			seen.add( key )
			W[ len( W ) ] = dict( kind = w[ 0 ], width = w[ 1 ], lanes = w[ 2 ] or 1, oneway = w[ 3 ], type = w[ 4 ], surf = w[ 6 ], tram = w[ 10 ] if len( w ) > 10 else 0, mark = X[ 0 ] if X else 0,
				pts = [ ( f[ k ], f[ k + 1 ] ) for k in range( 0, len( f ), 2 ) ], id = w[ 12 ] if len( w ) > 12 else None )
	JB = {}
	for cx, cy, d in raw:
		for bx in d.get( 'jb', [] ):
			na = int( bx[ 0 ] ); fl = np.array( bx[ 1 + na * 3: ], float ).reshape( -1, 2 )
			if len( fl ) >= 3: JB[ ( round( fl[ 0, 0 ], 1 ), round( fl[ 0, 1 ], 1 ), len( fl ) ) ] = fl
	jc = np.array( [ f.mean( 0 ) for f in JB.values() ] ); jr = np.array( [ np.linalg.norm( f - f.mean( 0 ), axis = 1 ).max() for f in JB.values() ] ); jt = cKDTree( jc ); JR = float( jr.max() )
	PS, PT = paint_samples(); pt = cKDTree( PS )
	tot = collections.Counter(); breaks = []; bare = []
	for uid, w in W.items():
		if w[ 'kind' ] > 2 or not w[ 'mark' ] or w[ 'surf' ] or w[ 'type' ] or w[ 'tram' ]: continue
		q = np.array( [ p[ :2 ] for p in w[ 'pts' ] ], float )
		if len( q ) < 2: continue
		d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( q, axis = 0 ), axis = 1 ) ) ]
		if d[ -1 ] < 10: continue
		s = np.arange( STEP / 2, d[ -1 ], STEP ); c = np.stack( [ np.interp( s, d, q[ :, 0 ] ), np.interp( s, d, q[ :, 1 ] ) ], 1 )
		t = np.stack( [ np.interp( s + 1, d, q[ :, 0 ] ) - np.interp( s - 1, d, q[ :, 0 ] ), np.interp( s + 1, d, q[ :, 1 ] ) - np.interp( s - 1, d, q[ :, 1 ] ) ], 1 ); t /= np.linalg.norm( t, axis = 1 )[ :, None ] + 1e-12
		nr = np.stack( [ t[ :, 1 ], -t[ :, 0 ] ], 1 ); hw = w[ 'width' ] / 2; two = not w[ 'oneway' ]
		ok = np.ones( len( s ), bool ); L = np.zeros( len( s ), bool ); R = np.zeros( len( s ), bool ); M = np.zeros( len( s ), bool )
		for i in range( len( s ) ):
			if TOWN.contains( Point( c[ i ] ) ): ok[ i ] = False; continue
			nb = jt.query_ball_point( c[ i ], JR + 6 )
			if any( np.linalg.norm( c[ i ] - jc[ k ] ) < jr[ k ] + 6 for k in nb ): ok[ i ] = False; continue
			ix = pt.query_ball_point( c[ i ], hw + 2.5 )
			if not ix: continue
			ix = np.array( ix ); rel = PS[ ix ] - c[ i ]; along = np.abs( rel @ t[ i ] ); v = rel @ nr[ i ]; par = np.abs( PT[ ix ] @ t[ i ] ) > 0.94
			m = par & ( along < STEP / 2 + 0.6 )
			L[ i ] = bool( ( m & ( v > hw - 0.9 ) & ( v < hw + 1.6 ) ).any() ); R[ i ] = bool( ( m & ( v < -hw + 0.9 ) & ( v > -hw - 1.6 ) ).any() )
			M[ i ] = bool( ( m & ( np.abs( v ) < ( 1.3 if two else hw - 1.6 ) ) ).any() )
		n = int( ok.sum() )
		if not n: continue
		need_m = two or w[ 'lanes' ] >= 2
		tot[ 'km' ] += n * STEP / 1000; tot[ 'edges' ] += int( ( L & R & ok ).sum() ) * STEP / 1000; tot[ 'one_edge' ] += int( ( ( L ^ R ) & ok ).sum() ) * STEP / 1000
		if need_m: tot[ 'km_c' ] += n * STEP / 1000; tot[ 'centre' ] += int( ( M & ok ).sum() ) * STEP / 1000
		nothing = ~L & ~R & ~M & ok; tot[ 'bare' ] += int( nothing.sum() ) * STEP / 1000
		full = L & R & ( M | ( not need_m ) ) & ok; tot[ 'whole' ] += int( full.sum() ) * STEP / 1000
		for name, A in ( ( 'edge', L ), ( 'edge', R ), ( 'centre', M if need_m else None ) ):
			if A is None: continue
			a = 0
			while a < len( s ):
				if ok[ a ] and not A[ a ]:
					b = a
					while b < len( s ) and ok[ b ] and not A[ b ]: b += 1
					# a break: the line is there before and after (or the way's own end is not a junction), 15 m+ missing
					if ( b - a ) * STEP >= 15 and a > 0 and b < len( s ) and ok[ a - 1 ] and ok[ b ] and A[ a - 1 ] and A[ b ]:
						breaks.append( dict( x = round( float( c[ ( a + b ) // 2, 0 ] ), 1 ), z = round( float( c[ ( a + b ) // 2, 1 ] ), 1 ), m = round( ( b - a ) * STEP ), line = name, way = w[ 'id' ] ) )
					a = b
				else: a += 1
		k = int( nothing.sum() )
		if k * STEP >= 60: i = int( np.flatnonzero( nothing )[ k // 2 ] ); bare.append( dict( x = round( float( c[ i, 0 ] ), 1 ), z = round( float( c[ i, 1 ] ), 1 ), m = round( k * STEP ), way = w[ 'id' ], kind = w[ 'kind' ] ) )
	km = tot[ 'km' ] or 1
	out = dict( km = round( tot[ 'km' ], 1 ), whole_pct = round( 100 * tot[ 'whole' ] / km, 1 ), edges_pct = round( 100 * tot[ 'edges' ] / km, 1 ), one_edge_pct = round( 100 * tot[ 'one_edge' ] / km, 1 ),
		centre_pct = round( 100 * tot[ 'centre' ] / ( tot[ 'km_c' ] or 1 ), 1 ), bare_km = round( tot[ 'bare' ], 1 ), breaks = len( breaks ), breaks_per_100km = round( 100 * len( breaks ) / km, 1 ) )
	print( json.dumps( out ) )
	if '--list' in sys.argv:
		n = int( sys.argv[ sys.argv.index( '--list' ) + 1 ] )
		for b in sorted( bare, key = lambda b: -b[ 'm' ] )[ :n ]: print( 'bare', b )
		for b in sorted( breaks, key = lambda b: -b[ 'm' ] )[ :n ]: print( 'break', b )
	if '--json' in sys.argv: json.dump( dict( out, bare = bare, breaks_at = breaks ), open( sys.argv[ sys.argv.index( '--json' ) + 1 ], 'w' ) )

if __name__ == '__main__': main()
