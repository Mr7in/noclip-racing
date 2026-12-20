# Nodes where two streets meet and only one of them was brought to its real height (map health, 20 Dec 2026, night): way-levels.json holds the corrected ways, and a way without
# rows, or one corrected by another script, kept the map's height at the node they share: 33 nodes on the map, up to 1.1 m apart, a step or a hump at the junction.
#   python3 scripts/levels/nodes.py            lists them with the 1 m bare ground (.cache/dtm of scripts/walls/fetch-dtm.py): way, its height; the one nearest the ground is the node's
#   python3 scripts/levels/nodes.py fix        the others climb to it over EASE metres: rows into src/way-levels.json and hand-rows.json (ways of the west: west-rows.json)
# nodes-off in OFF: places another mechanism lays (tunnels, sunk ramps).
import json, glob, math, os, sys
ROOT = os.path.normpath( os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ) ); p_ = lambda *a: os.path.join( ROOT, *a )
WEST = 1000000; LIM = 0.1; EASE = 18; OFF = [ ( 2928, 1348, 25 ), ( 2949, 1294, 15 ) ] # T1's road tunnel and its ramp: the ways over and in it share nodes on the map
LV = json.load( open( p_( 'src', 'way-levels.json' ) ) ); WW = LV[ 'ways' ]
def near( P, x, z ):
	b = None
	for a, c in zip( P, P[ 1: ] ):
		dx, dz = c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ]; t = max( 0, min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz or 1 ) ) ); e = math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z )
		if b is None or e < b[ 2 ]: b = ( a[ 2 ] + ( c[ 2 ] - a[ 2 ] ) * t, a[ 3 ] + ( c[ 3 ] - a[ 3 ] ) * t, e )
	return b
BOX = [ ( P, min( q[ 0 ] for q in P ) - 1, max( q[ 0 ] for q in P ) + 1, min( q[ 1 ] for q in P ) - 1, max( q[ 1 ] for q in P ) + 1 ) for P in LV[ 'west' ] ]
def level( i, x, z, y ): # as roads.js wayLevels
	P = WW.get( str( i ) )
	if P: n = near( P, x, z ); return n[ 0 ] if n and n[ 2 ] < 1 else y
	if i >= WEST:
		for P, a, b, c, e in BOX:
			if a < x < b and c < z < e:
				n = near( P, x, z )
				if n and n[ 2 ] < 0.5 and abs( n[ 0 ] + n[ 1 ] - y ) < 0.25: return n[ 0 ]
	return y
# the ids as the game has them (src/way-ids.js): the west's ways are id + 1e6
import subprocess
WAYS = json.loads( subprocess.check_output( [ 'node', '--input-type=module', '-e', """
import fs from 'node:fs'; import { wayIds } from './src/way-ids.js';
const O = []; for ( const f of fs.readdirSync( 'public/city' ).filter( f => /^pk_o_.*\\.txt$/.test( f ) ) ) for ( const l of fs.readFileSync( 'public/city/' + f, 'utf8' ).split( '\\n' ) ) { const t = l.indexOf( '\\t' ); if ( t < 0 ) continue; const d = JSON.parse( l.slice( t + 1 ) || '{}' ), [ a, b ] = l.slice( 0, t ).split( '_' ).map( Number ); wayIds( d, 40500 + a * 250, 5993000 + b * 250 ); for ( const w of d.w || [] ) if ( w[ 0 ] <= 3 && ! w[ 4 ] && ! w[ 10 ] && Array.isArray( w[ 9 ] ) ) O.push( [ w[ 12 ], w[ 0 ], w[ 1 ], ( w[ 11 ] || [] )[ 1 ] || 0, w[ 7 ], w[ 9 ] ] ); }
process.stdout.write( JSON.stringify( O ) );""" ], cwd = ROOT, text = True ) )
key = lambda x, z: ( round( x * 2 ), round( z * 2 ) )
def nodes():
	V = {}
	for i, kind, w, s, F, Y in WAYS:
		for k, y in enumerate( Y ): x, z = F[ 2 * k ], F[ 2 * k + 1 ]; V.setdefault( key( x, z ), [] ).append( ( x, z, y, level( i, x, z, y ), i, kind, w ) )
	out = []
	G = []
	for A in V.values(): # (at two heights on the map already: not one node)
		A.sort( key = lambda a: a[ 2 ] ); B = [ A[ 0 ] ]
		for a in A[ 1: ]:
			if a[ 2 ] - B[ -1 ][ 2 ] > 0.05: G.append( B ); B = []
			B.append( a )
		G.append( B )
	for A in G:
		if len( { a[ 4 ] for a in A } ) < 2: continue
		if max( a[ 3 ] for a in A ) - min( a[ 3 ] for a in A ) > LIM and not any( math.hypot( A[ 0 ][ 0 ] - o[ 0 ], A[ 0 ][ 1 ] - o[ 1 ] ) < o[ 2 ] for o in OFF ): out.append( A )
	return sorted( out, key = lambda A: min( a[ 3 ] for a in A ) - max( a[ 3 ] for a in A ) )
import rasterio
SH = json.load( open( p_( '.cache', 'dtm', 'sheets.json' ) ) ); C = {}
def dtm( x, z ):
	e, n = x + 542000, 6589000 - z; k = next( ( k for k, q in SH.items() if q[ 0 ] * 1000 <= e < q[ 0 ] * 1000 + 5000 and q[ 1 ] * 1000 <= n < q[ 1 ] * 1000 + 5000 ), None )
	if k is None: return None
	if k not in C: d = rasterio.open( p_( '.cache', 'dtm', k + '.tif' ) ); C[ k ] = ( d, ~d.transform )
	d, T = C[ k ]; c, r = T * ( e, n ); q = d.read( 1, window = ( ( int( r ) - 1, int( r ) + 2 ), ( int( c ) - 1, int( c ) + 2 ) ) ); return float( sorted( q.flatten() )[ 4 ] )
def target( A ):
	g = dtm( *A[ 0 ][ :2 ] ); return g, min( ( a[ 3 ] for a in A ), key = lambda y: abs( y - g ) )
if __name__ == '__main__':
	N = nodes()
	for A in N:
		g, t = target( A ); seen = {}
		for a in A: seen[ a[ 4 ] ] = a
		print( '%9.1f %9.1f  map %.2f  ground %.2f ->  %.2f |' % ( A[ 0 ][ 0 ], A[ 0 ][ 1 ], A[ 0 ][ 2 ], g, t ), '  '.join( '%d%s k%d %.2f' % ( i, '*' if str( i ) in WW else '', a[ 5 ], a[ 3 ] ) for i, a in seen.items() ) )
	print( len( N ), 'nodes' )

def chain( i ): # the way's points in order with the arc they lie at: [ arc, x, z, map's y ]
	L = sorted( ( s, F, Y ) for j, _, _, s, F, Y in WAYS if j == i ); out = []
	for _, F, Y in L:
		for k, y in enumerate( Y ):
			x, z = F[ 2 * k ], F[ 2 * k + 1 ]
			if out and math.hypot( x - out[ -1 ][ 1 ], z - out[ -1 ][ 2 ] ) < 0.05: continue
			out.append( [ out[ -1 ][ 0 ] + math.hypot( x - out[ -1 ][ 1 ], z - out[ -1 ][ 2 ] ) if out else 0.0, x, z, y ] )
	return out
def on( C, s ): # the point at arc s
	k = 1
	while k < len( C ) - 1 and C[ k ][ 0 ] < s: k += 1
	a, b = C[ k - 1 ], C[ k ]; t = max( 0, min( 1, ( s - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] or 1 ) ) ); return [ a[ q ] + ( b[ q ] - a[ q ] ) * t for q in range( 4 ) ]
def arc( C, x, z ):
	b = ( 9e9, 0 )
	for p, q in zip( C, C[ 1: ] ):
		dx, dz = q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ]; t = max( 0, min( 1, ( ( x - p[ 1 ] ) * dx + ( z - p[ 2 ] ) * dz ) / ( dx * dx + dz * dz or 1 ) ) ); b = min( b, ( math.hypot( p[ 1 ] + dx * t - x, p[ 2 ] + dz * t - z ), p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t ) )
	return b[ 1 ]
if sys.argv[ 1: ] == [ 'fix' ]:
	J = lambda f: json.load( open( p_( 'scripts', 'levels', f ) ) )
	HAND, WR, done = J( 'hand-rows.json' ), J( 'west-rows.json' ), set()
	for rnd in range( 8 ):
		N = nodes()
		if not N: break
		for A in N:
			x, z, y0 = A[ 0 ][ :3 ]; _, t = target( A )
			for i in { a[ 4 ] for a in A }:
				now = level( i, x, z, y0 ); off = t - now
				if abs( off ) < 0.005: continue
				C_ = chain( i ); s0 = arc( C_, x, z ); P = WW.get( str( i ) ) or WR.get( str( i ) ) or []; end = C_[ -1 ][ 0 ]
				# every metre past the first keeps the grade it adds under 1 : 12 or so
				E = max( EASE, abs( off ) * 18 ); lo, hi = max( 0, s0 - E ), min( end, s0 + E ); S = { lo, hi, s0 } | { s0 + d * k * E / 5 for k in range( 1, 5 ) for d in ( -1, 1 ) if lo < s0 + d * k * E / 5 < hi }
				own = [ arc( C_, q[ 0 ], q[ 1 ] ) for q in P ]; a0, a1 = min( [ lo ] + own ), max( [ hi ] + own )
				S = sorted( S | set( own ) | { c[ 0 ] for c in C_ if a0 <= c[ 0 ] <= a1 } ); R = []
				for s in S:
					if R and s - R[ -1 ][ 4 ] < 0.3 and s not in ( s0, a1 ): continue
					_, px, pz, py = on( C_, s ); d = min( 1, abs( s - s0 ) / E ); y = level( i, px, pz, py ) + off * ( 1 - d * d * ( 3 - 2 * d ) ); R.append( [ round( px, 2 ), round( pz, 2 ), round( y, 2 ), round( py - y, 2 ), s ] )
				R = [ r[ :4 ] for r in R ]
				print( 'round', rnd, i, '%.1f,%.1f' % ( x, z ), '%+.2f' % off, len( P ), '->', len( R ) ); done.add( i )
				if i >= WEST:
					WR[ str( i ) ] = R; LV[ 'west' ] = list( WR.values() )
					BOX[ : ] = [ ( P, min( q[ 0 ] for q in P ) - 1, max( q[ 0 ] for q in P ) + 1, min( q[ 1 ] for q in P ) - 1, max( q[ 1 ] for q in P ) + 1 ) for P in LV[ 'west' ] ]
				else: WW[ str( i ) ] = HAND[ str( i ) ] = R
	print( len( nodes() ), 'nodes left' )
	D = lambda o, f, **k: json.dump( o, open( f, 'w' ), **k )
	D( LV, p_( 'src', 'way-levels.json' ), separators = ( ',', ':' ) ); D( HAND, p_( 'scripts', 'levels', 'hand-rows.json' ), separators = ( ', ', ': ' ) ); D( WR, p_( 'scripts', 'levels', 'west-rows.json' ), separators = ( ',', ':' ) )
