#!/usr/bin/env python3
# Is every workshop's way in free in the game? python3 scripts/workshops/check.py [shots_prefix]   (dev server on :5199)
# Stands the car 13 m before each door of src/workshops-data.json and asks the game: was the wall found (workshops.js seat),
# is anything solid within 1.5 m of the way in (3, 6, 9, 12 m before the door, 1 m up), does the ground step more than 1.5 m.
# Failing ones are added to scripts/workshops/bad.json; run pick.py again and check again until none fails.
import asyncio, sys, json, os
from playwright.async_api import async_playwright
HERE = os.path.dirname( os.path.abspath( __file__ ) ); BADF = os.path.join( HERE, 'bad.json' )
D = json.load( open( os.path.join( HERE, '../../src/workshops-data.json' ) ) ); SHOTS = sys.argv[ 1 ] if len( sys.argv ) > 1 else None
JS = """i => { const g = window.__game, it = g.workshops.items[ i ], w = it.w, W = g.world, v = g.vehicle.pos.clone(); let hit = 0, step = 0;
	for ( const a of [ - 3, - 6, - 9, - 12 ] ) for ( const c of [ - 1.2, 0, 1.2 ] ) { const x = w.x + w.ux * ( a + it.a0 ) - w.uz * c, z = w.z + w.uz * ( a + it.a0 ) + w.ux * c, y = W.height( x, z ); step = Math.max( step, Math.abs( y - it.y0 ) );
		if ( W.closest( v.set( x, it.y0 + 1, z ), 1.5 ) ) hit ++; }
	return { n: w.n, state: it.state, wall: !! it.wall, a0: + it.a0.toFixed( 2 ), hit, step: + step.toFixed( 2 ) }; }"""
async def main():
	async with async_playwright() as p:
		b = await p.chromium.launch( executable_path = '/usr/bin/google-chrome', args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist' ] )
		pg = await b.new_page( locale = 'et-EE', viewport = { 'width': 960, 'height': 540 } )
		pg.on( 'pageerror', lambda e: print( 'PAGEERROR', e, flush = True ) )
		await pg.goto( 'http://localhost:5199/?notrack' )
		for i in range( 300 ):
			await pg.wait_for_timeout( 1000 )
			if await pg.evaluate( "() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }" ): break
		await pg.wait_for_timeout( 5000 ); await pg.keyboard.press( 'Enter' ); await pg.wait_for_timeout( 2500 ); await pg.keyboard.press( 'Enter' ); await pg.wait_for_timeout( 2500 )
		await pg.evaluate( "() => { const b = [...document.querySelectorAll('button')].find(b => /liitu linnaga/i.test(b.textContent)); if (b) b.click(); }" ); await pg.wait_for_timeout( 8000 )
		bad = set( json.load( open( BADF ) ) ) if os.path.exists( BADF ) else set(); fails = 0
		ONLY = set( int( v ) for v in os.environ.get( 'ONLY', '' ).split( ',' ) if v ) # ONLY=3,7: those workshops alone
		for i, w in enumerate( D ):
			if ONLY and i not in ONLY: continue
			x, z = w[ 'c' ][ 0 ] - w[ 'u' ][ 0 ] * 13, w[ 'c' ][ 1 ] - w[ 'u' ][ 1 ] * 13
			await pg.evaluate( f"() => {{ const g = window.__game; g.spawnAt( g.vehicle.pos.clone().set( {x}, 0, {z} ), true ); }}" )
			for k in range( 120 ):
				await pg.wait_for_timeout( 1000 )
				if await pg.evaluate( "() => ! window.__game.spawning" ): break
			await pg.wait_for_timeout( 3000 ) # the spawn's tile is in before the first read (a crash on 20 Dec: 'tile' of undefined)
			r = None
			for k in range( 14 ):
				await pg.wait_for_timeout( 1500 )
				try: r = await pg.evaluate( JS, i )
				except Exception as e: print( 'retry', w[ 'osm' ], str( e )[ :80 ], flush = True ); continue
				if r[ 'wall' ]: break
			if r is None: r = { 'wall': False, 'hit': 9, 'step': 99, 'a0': 0 }
			ok = r[ 'wall' ] and r[ 'hit' ] == 0 and r[ 'step' ] < 1.5 and abs( r[ 'a0' ] ) < 2.5
			print( 'ok  ' if ok else 'FAIL', w[ 'osm' ], r, flush = True )
			if not ok: bad.add( w[ 'osm' ] ); fails += 1
			if SHOTS:
				await pg.evaluate( f"() => {{ const g = window.__game, it = g.workshops.items[ {i} ], w = it.w; g.vehicle.place( w.x - w.ux * 13 - w.uz * 2.5, w.z - w.uz * 13 + w.ux * 2.5, Math.atan2( w.ux, w.uz ), it.y0 + 1 ); }}" ); await pg.wait_for_timeout( 3500 )
				await pg.screenshot( path = f'{SHOTS}{i}.jpg', type = 'jpeg', quality = 78 )
		json.dump( sorted( bad ), open( BADF, 'w' ) ); print( fails, 'failed' )
		await b.close()
asyncio.run( main() )
