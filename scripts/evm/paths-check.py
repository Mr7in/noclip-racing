# Is every path of the museum open to a car? In the running game (vite on :5173), at five places: along each path 2.3 m wide or more, every metre, nothing solid within
# 0.95 m of the middle at bumper height (walls, trees, posts), the surface code and steps of the ground.   python3 scripts/evm/paths-check.py
import asyncio, json, os
from playwright.async_api import async_playwright
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' ); D = json.load( open( ROOT + '/src/evm-data.json' ) )
AT = [ ( -5790, 610 ), ( -5640, 420 ), ( -5540, 330 ), ( -5900, 60 ), ( -6180, 60 ), ( -6050, 330 ), ( -5760, 270 ) ]
JS = """( [ W, X, Z ] ) => { const g = __game, w = g.world, V = g.vehicle.pos.constructor, o = { n: 0, wall: [], tree: [], step: [], surf: {} }; const T = [];
 for ( const c of w.chunks.values() ) { const t = c.treeData; if ( t ) for ( let i = 0; i < t.n; i ++ ) if ( ! ( t.gone && t.gone[ i ] ) && t.h[ i ] > 0 ) T.push( [ t.x[ i ], t.z[ i ] ] ); }
 o.trees = T.length;
 for ( const p of W ) { if ( p[ 0 ] < 2.3 ) continue; let py = null; for ( let k = 2; k + 3 < p.length; k += 2 ) { const ax = p[ k ], az = p[ k + 1 ], dx = p[ k + 2 ] - ax, dz = p[ k + 3 ] - az, L = Math.hypot( dx, dz );
  for ( let s = 0; s < L; s ++ ) { const x = ax + dx * s / L, z = az + dz * s / L; if ( Math.hypot( x - X, z - Z ) > 210 ) { py = null; continue; } o.n ++; const y = w.ground( x, z, w.heightRaw( x, z ) + 1.5 ); const key = [ Math.round( x ), Math.round( z ) ];
   const h = w.closest( new V( x, y + 0.7, z ), 0.95 ); if ( h ) o.wall.push( key ); if ( T.some( t => Math.abs( t[ 0 ] - x ) < 1.1 && Math.hypot( t[ 0 ] - x, t[ 1 ] - z ) < 1.1 ) ) o.tree.push( key ); if ( py !== null && Math.abs( y - py ) > 0.22 ) o.step.push( [ ...key, +( y - py ).toFixed( 2 ) ] ); py = y; const sf = w.surface( x, z ); o.surf[ sf ] = ( o.surf[ sf ] || 0 ) + 1; if ( sf !== 3 && sf !== 5 ) ( o.odd = o.odd || [] ).push( [ ...key, sf ] ); } } } o.odd = ( o.odd || [] ).filter( ( _, i ) => i % 6 === 0 ).slice( 0, 24 );
 return o; }"""
async def main():
	async with async_playwright() as p:
		b = await p.chromium.launch( executable_path = '/usr/bin/google-chrome', args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
		pg = await b.new_page( viewport = { 'width': 320, 'height': 180 } ); pg.set_default_timeout( 0 ); pg.on( 'pageerror', lambda e: print( 'ERR', e ) )
		await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:5173/' ) + '?notrack' )
		while not await pg.evaluate( "() => !!( window.__game && __game.world && __game.world.ready && ! __game.spawning )" ): await pg.wait_for_timeout( 1000 )
		for i in range( 60 ):
			await pg.evaluate( "() => __game.startGame()" ); await pg.wait_for_timeout( 1000 )
			if not await pg.evaluate( "() => __game.inMenu || !! __game.spawning" ): break
		await pg.evaluate( "() => { __game.S.gfx = 0; __game.setTier( 0, 'hand' ); }" )
		for x, z in AT:
			await pg.evaluate( "( [ x, z ] ) => { __game.teleport( x + 542000, 6589000 - z ); }", [ x, z ] ); await pg.wait_for_timeout( 2000 )
			await pg.evaluate( "( [ x, z ] ) => { __game.vehicle.place( x, z, 0 ); }", [ x, z ] ); await pg.wait_for_timeout( int( os.environ.get( 'WAIT', '20000' ) ) )
			print( x, z, json.dumps( await pg.evaluate( JS, [ D[ 'W' ], x, z ] ) ), flush = True )
		await b.close()
asyncio.run( main() )
