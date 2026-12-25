# Where every post stands in the game: how deep inside a drawn lane (roads.laneDepth, 0 or less = off it), and the kind of surface.
#   python3 scripts/signals/posts.py [name ...]     (the game: URL, default the vite preview on :4173)
import asyncio, json, os, sys
from playwright.async_api import async_playwright
D = json.load( open( 'src/signals-data.json' ) ); N = sys.argv[ 1: ] or list( D )
JS = """async ([c, P]) => { const g = window.__game, sleep = ms => new Promise(r => setTimeout(r, ms)); g.loadBudget = 400; g.teleport(c[0] + 542000, 6589000 - c[1]); for (let k = 0; k < 600 && g.spawning; k++) await sleep(250);
 for (let k = 0, n = 0; k < 200 && n < 4; k++) { await sleep(1000); const W = g.world, R = g.roads; n = !W.jobs.length && !W.making.size && !(R.queue && R.queue.length) && [...R.chunks.values()].every(c => c.group) ? n + 1 : 0; }
 const W = g.world; return P.map(([x, z]) => { const h = W.height(x, z), s = W.surface ? W.surface(x, z, W.ground(x, z, h + 3)) : null; return [+g.roads.laneDepth(x, z).toFixed(2), typeof s === 'object' && s ? (s.type ?? s.kind ?? JSON.stringify(s).slice(0, 40)) : s, +(W.ground(x, z, h + 3) - h).toFixed(2)]; }); }"""
async def main():
	async with async_playwright() as p:
		b = await p.chromium.launch( executable_path = '/usr/bin/google-chrome', args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] ); pg = await b.new_page( viewport = { 'width': 320, 'height': 200 } )
		await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:4173/' ) + '?notrack' ); bad = 0
		for i in range( 400 ):
			await pg.wait_for_timeout( 1000 )
			if await pg.evaluate( '() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }' ): break
		for i in range( 120 ):
			await pg.evaluate( '() => window.__game.startGame()' ); await pg.wait_for_timeout( 1000 )
			if not await pg.evaluate( '() => window.__game.inMenu || !!window.__game.spawning' ): break
		for n in N:
			P = [ ( i, q ) for i, G in enumerate( D[ n ][ 'gantries' ] ) if not G.get( 'bare' ) for q in G[ 'posts' ] if len( q ) < 3 ]
			for ( i, q ), r in zip( P, await pg.evaluate( JS, [ D[ n ][ 'c' ], [ q[ :2 ] for _, q in P ] ] ) ): bad += r[ 0 ] > 0; print( n, i, q, *r, 'IN A LANE' if r[ 0 ] > 0 else '', flush = True )
		await b.close(); print( bad, 'posts in a lane' )
asyncio.run( main() )
