# Crossings by hand: zebras the packs have where the photo has none (Kaardipatrull mxmdj7zh, mxnal6gz, 16 Dec 2026).
#
# The packs put the map's own (OSM) crossings in as zebras where the photo shows no zebra within 9 m (plan-paint.py), so a
# crossing OSM tags as painted, or one at traffic lights, became a zebra even where the road has none (a yard mouth in tree
# shadow) or where the crossing is a signal crossing marked only by two dashed edge lines (Kristiine, Sõpruse pst / Endla:
# 10 zebras, partly over each other). A map-wide rule was tried on 15 Dec (photo contrast in the box) and threw away real
# zebras 3..5 m off the OSM node and fields where the road is newer than the photo, so the fixes are a list checked on the photo:
#   scripts/paint/hand-crossings.json: [ { "at": [ x, z ], "r": m, "do": "drop" | "edges", "mark": id, "why": text }, ... ]
#   python3 scripts/paint/hand-crossings.py            (DRY=1 only prints)
# Each entry takes the zebra (its stripes: quads about 0.5 x 4 m, chained within 2.2 m) whose centre lies within r of `at`
# out of the pack. "edges" puts the signal crossing's two dashed edge lines in its place: along the walking direction at both
# ends of the stripes, 0.4 m squares every 1 m, 0.5 m past the outer stripes. Stop lines and other quads stay.
# A zebra already taken out is not found again, so a second run changes nothing. A rebuilt sheet needs the list run again.
import json, math, os, glob

DRY = os.environ.get( 'DRY' )
LIST = json.load( open( 'scripts/paint/hand-crossings.json' ) )

def quad( q ):
	c = [ v / 100 for v in q[ :8 ] ]
	cx = sum( c[ 0::2 ] ) / 4; cz = sum( c[ 1::2 ] ) / 4
	e1 = ( c[ 2 ] - c[ 0 ], c[ 3 ] - c[ 1 ] ); e2 = ( c[ 4 ] - c[ 2 ], c[ 5 ] - c[ 3 ] )
	a, b = math.hypot( *e1 ), math.hypot( *e2 )
	long = e1 if a > b else e2; L = max( a, b ); s = min( a, b )
	return dict( c = ( cx, cz ), u = ( long[ 0 ] / L, long[ 1 ] / L ), L = L, s = s )

def stripe( q ): return 0.3 <= q[ 's' ] <= 0.7 and 2.4 <= q[ 'L' ] <= 6.5

def groups( qs ):
	G = []
	for i, q in enumerate( qs ):
		if not stripe( q ): continue
		hit = [ g for g in G if any( math.hypot( q[ 'c' ][ 0 ] - qs[ j ][ 'c' ][ 0 ], q[ 'c' ][ 1 ] - qs[ j ][ 'c' ][ 1 ] ) < 2.2 for j in g ) ]
		for g in hit[ 1: ]: hit[ 0 ].extend( g ); G.remove( g )
		( hit[ 0 ].append( i ) if hit else G.append( [ i ] ) )
	return [ g for g in G if len( g ) >= 3 ]

def edges( qs, g ):
	u = qs[ g[ 0 ] ][ 'u' ]; v = ( -u[ 1 ], u[ 0 ] ); L = sum( qs[ i ][ 'L' ] for i in g ) / len( g )
	cx = sum( qs[ i ][ 'c' ][ 0 ] for i in g ) / len( g ); cz = sum( qs[ i ][ 'c' ][ 1 ] for i in g ) / len( g )
	t = [ ( qs[ i ][ 'c' ][ 0 ] - cx ) * v[ 0 ] + ( qs[ i ][ 'c' ][ 1 ] - cz ) * v[ 1 ] for i in g ]
	t0, t1 = min( t ) - 0.5, max( t ) + 0.5; out = []
	for side in ( -1, 1 ):
		ox = cx + u[ 0 ] * side * ( L / 2 - 0.2 ); oz = cz + u[ 1 ] * side * ( L / 2 - 0.2 )
		a = ( ox + v[ 0 ] * t0, oz + v[ 1 ] * t0 ); b = ( ox + v[ 0 ] * t1, oz + v[ 1 ] * t1 )
		out.append( [ 40, 40, 100, 0, 0, round( a[ 0 ] * 100 ), round( a[ 1 ] * 100 ), round( b[ 0 ] * 100 ), round( b[ 1 ] * 100 ) ] )
	return out

def pack_of( x, z ):
	E, N = x + 542000, 6589000 - z
	return f'public/paint/q_{math.floor( E / 1000 )}_{math.floor( N / 1000 )}.json', f'{math.floor( E / 250 ) * 250}_{math.floor( N / 250 ) * 250}'

packs = {}
for e in LIST:
	f, key = pack_of( *e[ 'at' ] )
	d = packs.setdefault( f, json.load( open( f ) ) ); ch = d.get( key )
	if not ch: print( 'no chunk', key, e[ 'at' ] ); continue
	qs = [ quad( q ) for q in ch.get( 'q', [] ) ]
	best = None
	for g in groups( qs ):
		cx = sum( qs[ i ][ 'c' ][ 0 ] for i in g ) / len( g ); cz = sum( qs[ i ][ 'c' ][ 1 ] for i in g ) / len( g )
		dd = math.hypot( cx - e[ 'at' ][ 0 ], cz - e[ 'at' ][ 1 ] )
		if dd <= e.get( 'r', 3 ) and ( not best or dd < best[ 0 ] ): best = ( dd, g )
	if not best: print( 'already done / none', e[ 'at' ] ); continue
	g = best[ 1 ]; add = edges( qs, g ) if e[ 'do' ] == 'edges' else []
	print( f"{e[ 'do' ]:5} {e[ 'at' ]} {len( g )} stripes{' + 2 edge lines' if add else ''}" )
	ch[ 'q' ] = [ q for i, q in enumerate( ch[ 'q' ] ) if i not in set( g ) ]
	ch[ 'l' ] = ch.get( 'l', [] ) + add

if not DRY:
	for f, d in packs.items():
		open( f, 'w' ).write( json.dumps( d, separators = ( ',', ':' ) ) )
