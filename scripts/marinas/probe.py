# Where the game has water in each marina's box: scripts/marinas/water/<id>.png, 1 m cells, white = water (the harbour raster inside a harbour zone, else the
# terrain as the game shapes it: sea nodes, shallows, the half-cell shift). build.py lays boats and pontoons on it. Needs the dev server (npm run dev).
#   python3 scripts/marinas/probe.py [id ...]      URL=http://127.0.0.1:5173/
import asyncio, os, sys
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
sys.path.insert( 0, os.path.dirname( os.path.abspath( __file__ ) ) )
from defs import MARINAS
PAD = 30
OUT = os.path.dirname( os.path.abspath( __file__ ) ) + '/water'; os.makedirs( OUT, exist_ok = True )
JS = """async ( [ x0, z0, x1, z1 ] ) => {
	const W = window.__game.world, keys = new Map();
	for ( let z = z0; z <= z1 + 250; z += 250 ) for ( let x = x0; x <= x1 + 250; x += 250 ) { const [ tx, ty ] = W.tileKey( Math.min( x, x1 ) + 542000, 6589000 - Math.min( z, z1 ) ); keys.set( tx + '_' + ty, [ tx, ty ] ); }
	await Promise.all( [ ...keys.values() ].map( ( [ tx, ty ] ) => W.loadTerrain( tx, ty ) ) );
	const out = [];
	for ( let z = z0; z < z1; z ++ ) { let row = ''; for ( let x = x0; x < x1; x ++ ) { const h = W.harbourWater( x + 0.5, z + 0.5 ); row += ( h !== null ? h : W.heightRaw( x + 0.5, z + 0.5 ) < - 0.3 ) ? '1' : '0'; } out.push( row ); }
	return out;
}"""
async def main():
	async with async_playwright() as p:
		b = await p.chromium.launch( executable_path = '/usr/bin/google-chrome', args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
		pg = await b.new_page( viewport = { 'width': 640, 'height': 360 } )
		await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:5173/' ) + '?notrack' )
		for i in range( 240 ):
			await pg.wait_for_timeout( 1000 )
			if await pg.evaluate( "() => !!( window.__game && window.__game.world && window.__game.world.ready && window.__game.world.harbour !== undefined && window.__game.world.shallows !== undefined )" ): break
		for M in MARINAS:
			if 'box' not in M or ( len( sys.argv ) > 1 and M[ 'id' ] not in sys.argv[ 1: ] ): continue
			x0, z0, x1, z1 = M[ 'box' ]
			rows = await pg.evaluate( JS, [ x0 - PAD, z0 - PAD, x1 + PAD, z1 + PAD ] )
			a = np.array( [ [ c == '1' for c in r ] for r in rows ], np.uint8 ) * 255
			Image.fromarray( a ).convert( '1' ).save( f"{OUT}/{M[ 'id' ]}.png", optimize = True )
			print( M[ 'id' ], a.shape, 'water', round( float( ( a > 0 ).mean() ), 2 ), flush = True )
		await b.close()
asyncio.run( main() )
