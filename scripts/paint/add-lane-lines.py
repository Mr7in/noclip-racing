# Lane lines the packs lost beside a carriageway that is painted (Kaardipatrull mxnamom5, 15 Dec 2026).
#
# Martin's mark at Sõle tn (-1952, -500): a 2 + 2 street where the photo shows a dashed lane line in both halves, but the
# pack had the NE half's dashes only on its last 60 m. The packs were planned before later fixes to the detector (faint
# paint, `_measured_hw`, joins under bridges); today's plan-paint.py reads the line. Re-planning whole sheets would move
# about 1 km of other line per sheet and undo check-zebras.py / trim-crossings.py, so this script only ADDS lane lines:
#   OF=<sheets> OUT=<dir> python3 scripts/paint/plan-paint.py E0 N0 E1 N1     (a fresh plan, metres)
#   python3 scripts/paint/add-lane-lines.py <dir>                              (DRY=1 counts, LIST=f.json writes the added lines)
# From each line of the fresh plan (not deck / tunnel lines, flags 16 / 32) the stretches are added that lie 2.5 m (MINLAT) or
# more from every line the pack has (or got here) AND run beside a line the pack has, 2.4 .. 4.2 m across and in the same
# direction (10 deg): a missing lane line on a carriageway already painted. Gaps up to 3 m are bridged; a stretch needs 30 m
# and 90 % good samples. Dash phase carries on from the fresh line.
# Lines on unpainted streets, zebras, stop lines and arrows are left as they are.
# The candidates are NOT all right (a kerb, a parking lane edge, a tree-shaded street where the planner computed lanes):
# write LIST, draw each over the photo, keep the good ones and run again with ONLY. First run (15 Dec 2026, sheets
# 538..544 x 6586..6589): 35 candidates, 9 kept + the mark's own line (scripts/paint/lane-lines-2026-12-15.json).
import json, sys, os, glob, numpy as np
from scipy.spatial import cKDTree

NEW = sys.argv[ 1 ]; DRY = os.environ.get( 'DRY' ); LIST = os.environ.get( 'LIST' )
# ONLY=<list.json>: add only these lines (a LIST output checked by eye on the photo, cut down to the good ones)
ONLY = { tuple( l ) for l in json.load( open( os.environ[ 'ONLY' ] ) ) } if os.environ.get( 'ONLY' ) else None

def samples( l ):
	p = np.array( l[ 5: ], float ).reshape( -1, 2 ) / 100; out = [ p[ 0 ] ]; dirs = []
	for a, b in zip( p[ :-1 ], p[ 1: ] ):
		v = b - a; L = np.hypot( *v )
		if L < 1e-6: continue
		k = max( 1, int( L / 0.5 ) ); out += [ a + v * t for t in np.arange( 1, k + 1 ) / k ]; dirs += [ v / L ] * k
	dirs = [ dirs[ 0 ] if dirs else np.array( [ 1.0, 0 ] ) ] + dirs
	return np.array( out ), np.array( dirs )

tot = 0; totm = 0; listed = []
for f in sorted( glob.glob( NEW + '/q_*.json' ) ):
	pk = os.path.basename( f ); old_f = 'public/paint/' + pk
	if not os.path.exists( old_f ): print( pk, 'no pack, skipped' ); continue
	new = json.load( open( f ) ); old = json.load( open( old_f ) )
	hs = [ samples( l ) for c in old.values() for l in c[ 'l' ] if not ( l[ 4 ] & 48 ) ]
	HP = np.vstack( [ h[ 0 ] for h in hs ] ); HD = np.vstack( [ h[ 1 ] for h in hs ] ); added = []; n = 0; m = 0.0
	T = cKDTree( HP )
	for key, c in new.items():
		for l in c[ 'l' ]:
			if l[ 4 ] & 48: continue
			S, Dd = samples( l )
			if len( S ) < 61: continue
			ref = np.vstack( [ HP ] + added ) if added else HP
			free = cKDTree( ref ).query( S )[ 0 ] >= 2.5
			nb = T.query_ball_point( S, 4.2 ); beside = np.zeros( len( S ), bool )
			for i, ix in enumerate( nb ):
				if not ix: continue
				ix = np.array( ix ); d = np.linalg.norm( HP[ ix ] - S[ i ], axis = 1 ); par = np.abs( ( HD[ ix ] * Dd[ i ] ).sum( 1 ) ) > 0.985
				beside[ i ] = ( par & ( d >= 2.4 ) ).any()
			good = free & beside
			# close gaps of up to 3 m (a dash of the neighbour missing), then keep runs of 30 m+
			g = good.copy(); i = 0
			while i < len( g ):
				if not g[ i ]:
					j = i
					while j < len( g ) and not g[ j ]: j += 1
					if 0 < i and j < len( g ) and j - i <= 6: g[ i:j ] = True
					i = j
				else: i += 1
			i = 0
			while i < len( g ):
				if not g[ i ]: i += 1; continue
				j = i
				while j < len( g ) and g[ j ]: j += 1
				if j - i >= 61 and good[ i:j ].mean() >= 0.9:
					R = S[ i:j ]; keep = list( range( 0, len( R ), 4 ) )
					if keep[ -1 ] != len( R ) - 1: keep.append( len( R ) - 1 )
					ph = ( l[ 3 ] + round( i * 50 ) ) % l[ 2 ] if l[ 2 ] else l[ 3 ]
					nl = l[ :3 ] + [ ph, l[ 4 ] ] + [ int( round( v * 100 ) ) for q in R[ keep ] for v in q ]
					if ONLY is not None and tuple( nl ) not in ONLY: i = j; continue
					old.setdefault( key, { 'l': [], 'q': [] } )[ 'l' ].append( nl ); added.append( R ); n += 1; m += 0.5 * ( j - i - 1 ); listed.append( nl )
				i = j
	print( pk, n, 'lines added,', round( m ), 'm' ); tot += n; totm += m
	if n and not DRY: open( old_f, 'w' ).write( json.dumps( old, separators = ( ',', ':' ) ) )
print( 'total', tot, 'lines,', round( totm / 1000, 2 ), 'km' )
if LIST: open( LIST, 'w' ).write( json.dumps( listed ) )
