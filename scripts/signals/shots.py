# The game from a street photo's own place and heading, beside the photo.   python3 scripts/signals/shots.py out_dir name photoId [photoId ...]
# (the game: URL, default the vite preview on :4173; software WebGL: some minutes for the first one)   TIER=0..4, EXTRA="x,z,heading,height,fov;..." for free views
import asyncio, base64, json, math, os, sys, cv2, numpy as np
sys.path.insert( 0, 'scripts/signals' ); import look as L
from playwright.async_api import async_playwright
OUT, NAME = sys.argv[ 1:3 ]; IDS = sys.argv[ 3: ]; J = json.load( open( '.cache/sig/jobs.json' ) )[ NAME ]; I = { f[ 'id' ]: f for f in L.images( NAME ) }
LOAD = """async ([x, z, tier, wait]) => { const g = window.__game, sleep = ms => new Promise(r => setTimeout(r, ms)); g.loadBudget = 400; if (g.setTier) { g.S.gfx = tier; g.setTier(tier, 'hand'); }
 g.teleport(x + 542000, 6589000 - z); for (let k = 0; k < 600 && g.spawning; k++) await sleep(250);
 for (let k = 0, n = 0; k < wait && n < 4; k++) { await sleep(1000); const W = g.world, R = g.roads; n = !W.jobs.length && !W.making.size && !(R.queue && R.queue.length) && [...R.chunks.values()].every(c => c.group) ? n + 1 : 0; }
 return true; }"""
SHOT = """async ([x, z, h, up, fov, clock]) => { const g = window.__game, R = g.renderer, W = g.world, ren = R.render; let url = null;
 const cam = g.camera, y = W.ground(x, z, W.height(x, z) + 3) + up, a = h * Math.PI / 180; let calls = 0, tris = 0;
 R.render = function (sc, c) { if (sc === g.scene && c === cam) { const s = [cam.position.clone(), cam.quaternion.clone(), cam.fov]; cam.position.set(x, y, z); cam.lookAt(x + Math.sin(a) * 10, y + 10 * %f, z - Math.cos(a) * 10); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); const r = ren.call(this, sc, c); calls = R.info.render.calls; tris = R.info.render.triangles; return r; } return ren.call(this, sc, c); };
 for (let k = 0; k < 60 && !url; k++) { calls = 0; await new Promise(r => requestAnimationFrame(() => { if (calls && k > 3) url = R.domElement.toDataURL('image/jpeg', 0.92); r(); })); }
 R.render = ren; return { url, calls, tris }; }""" % float( os.environ.get( 'TILT', '0.12' ) )
async def main():
	os.makedirs( OUT, exist_ok = True )
	async with async_playwright() as p:
		b = await p.chromium.launch( executable_path = '/usr/bin/google-chrome', args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
		pg = await b.new_page( viewport = { 'width': 1000, 'height': 560 } )
		pg.on( 'pageerror', lambda e: print( 'PAGEERROR', e, flush = True ) ); pg.on( 'console', lambda m: print( 'CONSOLE', m.text[ :300 ], flush = True ) if m.type in ( 'error', 'warning' ) and ( 'signals' in m.text or 'hader' in m.text ) else None )
		await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:4173/' ) + '?notrack' )
		for i in range( 400 ):
			await pg.wait_for_timeout( 1000 )
			if await pg.evaluate( '() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }' ): break
		for i in range( 120 ):
			await pg.evaluate( '() => window.__game.startGame()' ); await pg.wait_for_timeout( 1000 )
			if not await pg.evaluate( '() => window.__game.inMenu || !!window.__game.spawning' ): break
		await pg.add_style_tag( content = 'body > *:not(canvas) { visibility: hidden !important }' )
		await pg.evaluate( LOAD, [ J[ 'x' ] + float( os.environ.get( 'DX', 0 ) ), J[ 'z' ] + float( os.environ.get( 'DZ', 0 ) ), int( os.environ.get( 'TIER', '3' ) ), int( os.environ.get( 'WAIT', '150' ) ) ] ); print( 'loaded', flush = True )
		V = [ ( i, I[ i ][ 'x' ], I[ i ][ 'z' ], I[ i ][ 'h' ], 1.5, 48 ) for i in IDS ] + [ ( 'v%d' % k, *map( float, e.split( ',' ) ) ) for k, e in enumerate( filter( None, os.environ.get( 'EXTRA', '' ).split( ';' ) ) ) ]
		for n, x, z, h, up, fov in V:
			r = await pg.evaluate( SHOT, [ x, z, h, up, fov, 0 ] )
			if not r[ 'url' ]: print( n, 'no frame' ); continue
			im = cv2.imdecode( np.frombuffer( base64.b64decode( r[ 'url' ].split( ',' )[ 1 ] ), np.uint8 ), 1 ); im = cv2.resize( im, ( 1000, int( im.shape[ 0 ] * 1000 / im.shape[ 1 ] ) ) )
			if n in I: ph = L.photo( J, n ); ph = cv2.resize( ph, ( 1000, int( ph.shape[ 0 ] * 1000 / ph.shape[ 1 ] ) ) )[ :im.shape[ 0 ] ]; ph = cv2.copyMakeBorder( ph, 0, im.shape[ 0 ] - ph.shape[ 0 ], 0, 0, cv2.BORDER_CONSTANT ); im = np.hstack( [ ph, im ] )
			cv2.imwrite( '%s/%s-%s.jpg' % ( OUT, NAME, n ), im, [ 1, 88 ] ); print( n, r[ 'calls' ], r[ 'tris' ], flush = True )
		await b.close()
asyncio.run( main() )
