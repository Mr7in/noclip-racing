# Lines for the one-way carriageways that had none (Kaardipatrull mxnawsov, 15 Dec 2026).
#
# plan-paint.py used to leave out every marked piece under 4.6 m: one-way ways that OSM gives no width or lanes (3.3 .. 3.5 m,
# e.g. both 3-lane carriageways of Paldiski mnt at Haabersti) got no paint at all, about 70 km of them. plan-paint.py now
# widens them to the base map's carriageway (`_measured_hw`). Re-planning whole sheets would also bring in every other
# change of the planner since the packs were made (about 1 km of line per sheet moves), and undo check-zebras.py and
# trim-crossings.py, so this script only adds lines:
#   LISTW=wide.json python3 scripts/paint/plan-paint.py                      (the widened pieces)
#   OF=<sheets> OUT=<dir> python3 scripts/paint/plan-paint.py E0 N0 E1 N1    (a fresh plan of the sheet, km box)
#   python3 scripts/paint/add-wide-lines.py wide.json <dir>                   (DRY=1 counts)
# A line of the fresh plan is added to public/paint when 80 % of it lies on a widened carriageway (within its half width
# + 0.3 m of the piece's axis) and under 20 % of it lies within 2.5 m (MINLAT) of a line the pack already has (or one added before).
# Zebras, stop lines and arrows are left as they are.
import json, sys, os, glob, numpy as np
from scipy.spatial import cKDTree

W = json.load( open( sys.argv[ 1 ] ) ); NEW = sys.argv[ 2 ]; DRY = os.environ.get( 'DRY' )
# samples of the widened axes (0.5 m) with their half widths
X, H = [], []
for w in W:
	q = np.array( w[ 'pts' ], float ); d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( q, axis = 0 ), axis = 1 ) ) ]
	s = np.arange( 0, d[ -1 ] + 1e-6, 0.5 ); X.append( np.stack( [ np.interp( s, d, q[ :, 0 ] ), np.interp( s, d, q[ :, 1 ] ) ], 1 ) ); H.append( np.full( len( s ), w[ 'hw' ] ) )
X = np.vstack( X ); H = np.concatenate( H ); TW = cKDTree( X )

def samples( l ):
	p = np.array( l[ 5: ], float ).reshape( -1, 2 ) / 100; out = [ p[ 0 ] ]
	for a, b in zip( p[ :-1 ], p[ 1: ] ):
		k = max( 1, int( np.hypot( *( b - a ) ) / 0.5 ) ); out += [ a + ( b - a ) * t for t in np.arange( 1, k + 1 ) / k ]
	return np.array( out )

tot_add = 0; tot_m = 0
for f in sorted( glob.glob( NEW + '/q_*.json' ) ):
	pk = os.path.basename( f ); old_f = 'public/paint/' + pk
	if not os.path.exists( old_f ): print( pk, 'no pack, skipped' ); continue
	new = json.load( open( f ) ); old = json.load( open( old_f ) )
	have = [ samples( l ) for c in old.values() for l in c[ 'l' ] ]
	have = np.vstack( have ) if have else np.zeros( ( 0, 2 ) ); added = []; n = 0; m = 0.0
	for key, c in new.items():
		for l in c[ 'l' ]:
			S = samples( l )
			if len( S ) < 4: continue
			nb = TW.query_ball_point( S, 6.9 ); on = 0
			for i, ix in enumerate( nb ):
				if ix and ( np.linalg.norm( X[ ix ] - S[ i ], axis = 1 ) <= H[ ix ] + 0.3 ).any(): on += 1
			if on < 0.8 * len( S ): continue
			ref = np.vstack( [ have ] + added ) if added else have
			if len( ref ) and ( cKDTree( ref ).query( S )[ 0 ] < 2.5 ).mean() >= 0.2: continue
			old.setdefault( key, { 'l': [], 'q': [] } )[ 'l' ].append( l ); added.append( S ); n += 1; m += 0.5 * ( len( S ) - 1 )
	print( pk, n, 'lines added,', round( m ), 'm' ); tot_add += n; tot_m += m
	if n and not DRY: open( old_f, 'w' ).write( json.dumps( old, separators = ( ',', ':' ) ) )
print( 'total', tot_add, 'lines,', round( tot_m / 1000, 1 ), 'km' )
