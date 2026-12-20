# Map health: the ground's own seams (20 Dec 2026). Every 250 m chunk shapes the terrain to its streets by itself; along each seam that has a street within 14 m the ground (world.height) is read 5 cm on both sides,
# every metre: a face over 0.25 m is counted. src/rim-seeds.js keeps the two sides together; where walls or a cutting stand they may differ (a level ends at its wall).
#   URL=http://127.0.0.1:5173/ python3 scripts/health/seams.py "x,z" ...     the 750 m squares holding these points: metres of seam looked at, metres with a face, the worst places
import asyncio, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname( os.path.abspath( __file__ ) ); ARGS = sys.argv[ 1: ]; SRC = open( HERE + '/lanes.py' ).read(); URL = os.environ.get( 'URL', 'http://127.0.0.1:5173/' ).rstrip( '/' )
sys.argv = [ 'lanes.py' ]; NS = { '__file__': HERE + '/lanes.py' }; exec( SRC.replace( 'http://127.0.0.1:5173', URL ).split( 'async def main' )[ 0 ], NS )
JS = """( [ x, z, r ] ) => { const R = window.__game.roads, W = window.__game.world, O = { seam: 0, face: 0, worst: [] };
 const mod = v => ( ( v % 250 ) + 250 ) % 250, up = ( v, o ) => v + ( 250 - mod( v - o ) ) % 250, near = ( a, b ) => { for ( const [ i, j ] of [ [ 0, 0 ], [ 10, 0 ], [ -10, 0 ], [ 0, 10 ], [ 0, -10 ] ] ) if ( R.surface( a + i, b + j ) ) return true; return false; };
 const look = ( a, b, dx, dz ) => { const p = R.at( a + dx, b + dz ), q = R.at( a - dx, b - dz ); if ( ! p?.shaped || ! q?.shaped || ! near( a, b ) || R.waterLevel( a, b ) !== null ) return; O.seam ++; const d = W.height( a + dx, b + dz ) - W.height( a - dx, b - dz ); if ( Math.abs( d ) > 0.25 ) { O.face ++; O.worst.push( [ a, b, +d.toFixed( 2 ) ] ); } };
 for ( let a = up( x - r, 0 ); a <= x + r; a += 250 ) for ( let b = z - r + 0.5; b < z + r; b ++ ) look( a, b, 0.05, 0 );
 for ( let b = up( z - r, 0 ); b <= z + r; b += 250 ) for ( let a = x - r + 0.5; a < x + r; a ++ ) look( a, b, 0, 0.05 );
 O.worst.sort( ( a, b ) => Math.abs( b[ 2 ] ) - Math.abs( a[ 2 ] ) ); const K = []; for ( const w of O.worst ) if ( ! K.some( k => Math.hypot( k[ 0 ] - w[ 0 ], k[ 1 ] - w[ 1 ] ) < 25 ) ) K.push( w ); O.places = K.length; O.worst = K.slice( 0, 6 ); return O; }"""
async def main():
	async with async_playwright() as p:
		b, pg = await NS[ 'page' ]( p ); S = [ 0, 0, 0 ]
		for a in ARGS:
			x, z = ( int( float( v ) // 750 ) * 750 + 375 for v in a.split( ',' ) )
			try: await pg.evaluate( NS[ 'JS' ], [ x, z, 375 ] ); r = await pg.evaluate( JS, [ x, z, 375 ] )
			except Exception as e: print( a, 'failed', str( e )[ :120 ], flush = True ); continue
			S = [ S[ 0 ] + r[ 'seam' ], S[ 1 ] + r[ 'face' ], S[ 2 ] + r[ 'places' ] ]; print( '%d,%d  %d m of seam, %d m with a face, %d places' % ( x, z, r[ 'seam' ], r[ 'face' ], r[ 'places' ] ), r[ 'worst' ], flush = True )
		print( 'together', *S ); await b.close()
asyncio.run( main() )
