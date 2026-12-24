# Lays the highways of a fresh plan into public/paint (Martin, 23 Dec 2026: "kõik maanteed korda").
#
# plan-paint.py paints a marked road out of town by the rule first (`highway()`: edge lines and a centre over its whole length,
# .claude/rules/road-classes.md). The packs carry weeks of hand work in town (check-zebras, trim-crossings, hand crossings,
# hatched medians, added lane lines), so the packs are not planned again. Only the highways' own corridors are swapped:
#   HWY_ONLY=1 OF=<sheets> OUT=<dir> python3 scripts/paint/plan-paint.py      (the highway chains alone; writes <dir>/hwy-runs.json too)
#   python3 scripts/paint/merge-highways.py <dir>                              (DRY=1 counts; in place on public/paint)
#   python3 scripts/paint/hand-hatch.py                                        (the gores and bands by hand lie on highways: lay them again)
# In a corridor (a highway run's axis, its half width + 2 m) every old line that runs along the road goes (pieces of 3 m+ outside
# the corridor stay, with their dash phase), except harbour paint (8) and lines laid by hand (64). The fresh plan's lines of
# that corridor take their place. Zebras, stop lines, arrows and parked cars are not touched. A second run changes nothing
# (the fresh lines carry flag 128 and are taken out with the rest before they are laid again).
import json, os, sys, glob, math, collections
import numpy as np
from scipy.spatial import cKDTree
NEW = sys.argv[ 1 ]; DRY = os.environ.get( 'DRY' ); OUT = os.environ.get( 'PAINT', 'public/paint' )
CH = 250; GE, GN, OE, ON = 40500, 5993000, 542000, 6589000
RUNS = json.load( open( NEW + '/hwy-runs.json' ) )
X, T, H = [], [], []
for pts, hw in RUNS:
	q = np.array( pts, float )
	if len( q ) < 2: continue
	t = np.gradient( q, axis = 0 ); t /= np.linalg.norm( t, axis = 1 )[ :, None ] + 1e-12
	X.append( q ); T.append( t ); H.append( np.full( len( q ), hw ) )
X = np.vstack( X ); T = np.vstack( T ); H = np.concatenate( H ); TR = cKDTree( X ); HM = float( H.max() )

def samples( l, step = 1.0 ):
	p = np.array( l[ 5: ], float ).reshape( -1, 2 ) / 100
	d = np.r_[ 0, np.cumsum( np.linalg.norm( np.diff( p, axis = 0 ), axis = 1 ) ) ]
	s = np.unique( np.r_[ np.arange( 0, d[ -1 ], step ), d[ -1 ] ] )
	return p, d, s, np.stack( [ np.interp( s, d, p[ :, 0 ] ), np.interp( s, d, p[ :, 1 ] ) ], 1 )

def inside( sp ):
	"""per sample: in a highway corridor and running along it"""
	out = np.zeros( len( sp ), bool )
	if len( sp ) < 2: return out
	tg = np.gradient( sp, axis = 0 ); tg /= np.linalg.norm( tg, axis = 1 )[ :, None ] + 1e-12
	dd, ii = TR.query( sp, k = 4, distance_upper_bound = HM + 2.5 )
	for k in range( dd.shape[ 1 ] ):
		ok = np.isfinite( dd[ :, k ] ); i = np.where( ok, ii[ :, k ], 0 )
		rel = sp - X[ i ]; lat = np.abs( rel[ :, 0 ] * T[ i ][ :, 1 ] - rel[ :, 1 ] * T[ i ][ :, 0 ] ); lon = np.abs( ( rel * T[ i ] ).sum( 1 ) )
		out |= ok & ( lat <= H[ i ] ) & ( lon <= 3.0 ) & ( np.abs( ( tg * T[ i ] ).sum( 1 ) ) > 0.8 )
	return out

names = sorted( set( os.path.basename( f ) for f in glob.glob( NEW + '/q_*.json' ) ) )
idx = json.load( open( OUT + '/index.json' ) ); packs = set( idx[ 'packs' ] )
tot = collections.Counter()
# a pocket long enough for both of its arrows is a turn lane; one with room for the near arrow only (under 62 m) is mostly a bus bay
# beside a junction: its arrow is left out. Pairs are looked for over the whole plan (a pocket runs over a chunk's seam)
RA = []
for name in names:
	for c_ in json.load( open( NEW + '/' + name ) ).values():
		A_ = c_.get( 'a', [] ); RA += [ ( A_[ k ], A_[ k + 1 ] ) for k in range( 0, len( A_ ), 4 ) if A_[ k + 3 ] & 64 ]
paired = lambda x, z: any( 1500 ** 2 < ( x - a ) ** 2 + ( z - b ) ** 2 < 3500 ** 2 for a, b in RA )
for name in names:
	new = json.load( open( NEW + '/' + name ) ); o = OUT + '/' + name; old = json.load( open( o ) ) if os.path.exists( o ) else {}
	out = {}
	for key in sorted( set( old ) | set( new ) ):
		c = dict( old.get( key, { 'l': [], 'q': [] } ) ); L = []
		for l in c.get( 'l', [] ):
			if l[ 4 ] & ( 8 | 64 ): L.append( l ); continue
			p, d, s, sp = samples( l ); ins = inside( sp )
			if l[ 4 ] & 128: ins[ : ] = True # an earlier run's highway line
			if not ins.any(): L.append( l ); continue
			tot[ 'old_m_out' ] += float( ins.sum() )
			a = 0
			while a < len( s ):
				if ins[ a ]: a += 1; continue
				b = a
				while b < len( s ) and not ins[ b ]: b += 1
				if s[ b - 1 ] - s[ a ] >= 3.0:
					m = ( d > s[ a ] ) & ( d < s[ b - 1 ] ); pts = np.vstack( [ sp[ a ], p[ m ], sp[ b - 1 ] ] )
					ph = int( round( ( l[ 3 ] + s[ a ] * 100 ) % l[ 2 ] ) ) if l[ 2 ] else 0
					L.append( l[ :3 ] + [ ph, l[ 4 ] ] + [ int( round( v * 100 ) ) for v in pts.ravel() ] )
				a = b
		add = 0
		for l in new.get( key, { 'l': [] } )[ 'l' ]:
			if l[ 4 ] & 128: L.append( l ); add += 1; continue
			p, d, s, sp = samples( l )
			if inside( sp ).mean() >= 0.8: L.append( l[ :4 ] + [ l[ 4 ] | 128 ] + l[ 5: ] ); add += 1
		tot[ 'new_lines' ] += add
		# give-way triangles and island stripes of the rule (a ninth number 66): the old ones go, the fresh plan's come
		c[ 'q' ] = [ q for q in c.get( 'q', [] ) if not ( len( q ) > 8 and q[ 8 ] == 66 ) ] + [ q for q in new.get( key, { 'q': [] } ).get( 'q', [] ) if len( q ) > 8 and q[ 8 ] == 66 ]
		tot[ 'rule_quads' ] += sum( 1 for q in c[ 'q' ] if len( q ) > 8 and q[ 8 ] == 66 )
		# the rule's arrows in turn pockets (m + 64): the old ones go, the fresh plan's come, none within 9 m of an arrow that stays
		A = c.get( 'a', [] ); keep = [ A[ k:k + 4 ] for k in range( 0, len( A ), 4 ) if not A[ k + 3 ] & 64 ]
		NA = new.get( key, {} ).get( 'a', [] )
		for k in range( 0, len( NA ), 4 ):
			if NA[ k + 3 ] & 64 and paired( NA[ k ], NA[ k + 1 ] ) and not any( ( a_[ 0 ] - NA[ k ] ) ** 2 + ( a_[ 1 ] - NA[ k + 1 ] ) ** 2 < 900 ** 2 for a_ in keep ): keep.append( NA[ k:k + 4 ] ); tot[ 'pocket_arrows' ] += 1
		if keep: c[ 'a' ] = [ v for a_ in keep for v in a_ ]
		elif 'a' in c: del c[ 'a' ]
		c[ 'l' ] = L
		if c[ 'l' ] or c[ 'q' ] or c.get( 'a' ) or c.get( 'c' ): out[ key ] = c
	if out and not DRY: open( o, 'w' ).write( json.dumps( out, separators = ( ',', ':' ) ) ); packs.add( name[ : -5 ] )
	tot[ 'packs' ] += 1
if not DRY: idx[ 'packs' ] = sorted( packs ); json.dump( idx, open( OUT + '/index.json', 'w' ), separators = ( ',', ':' ) )
print( 'packs', tot[ 'packs' ], '| old line taken out of the corridors', round( tot[ 'old_m_out' ] / 1000, 1 ), 'km | highway lines laid', tot[ 'new_lines' ], '| give-way triangles and island stripes', tot[ 'rule_quads' ], '| pocket arrows', tot[ 'pocket_arrows' ], '| packs now', len( packs ) )
