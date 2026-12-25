# The game beside the photo at approaches of the city's junctions, from the photo's own place.   URL=... python3 scripts/signals/shots-city.py out_dir j300/5 j122/1 ...
import asyncio, base64, json, math, os, sys, cv2, numpy as np
src = open( 'scripts/signals/shots.py' ).read(); src = src[ src.index( 'LOAD =' ):src.index( 'async def main' ) ]; exec( src )
sys.path.insert( 0, 'scripts/signals' ); import pose as Po
from playwright.async_api import async_playwright
OUT = sys.argv[ 1 ]; KEYS = sys.argv[ 2: ]; BACK = float( os.environ.get( 'BACK', 24 ) ); PL = json.load( open( '.cache/sig/placed.json' ) ); TIER = int( os.environ.get( 'TIER', 3 ) )
def app( k ): n, i = k.split( '/' ); return [ a for a in json.load( open( '.cache/sig/a/%s.json' % n ) ) if a[ 'i' ] == int( i ) ][ 0 ]
async def main():
	os.makedirs( OUT, exist_ok = True )
	async with async_playwright() as p:
		b = await p.chromium.launch( executable_path = '/usr/bin/google-chrome', args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] ); pg = await b.new_page( viewport = { 'width': 1000, 'height': 560 } )
		pg.on( 'pageerror', lambda e: print( 'PAGEERROR', e, flush = True ) ); pg.on( 'console', lambda m: print( 'CONSOLE', m.text[ :300 ], flush = True ) if m.type in ( 'error', 'warning' ) and ( 'signals' in m.text or 'hader' in m.text ) else None )
		await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:4173/' ) + '?notrack' )
		for i in range( 400 ):
			await pg.wait_for_timeout( 1000 )
			if await pg.evaluate( '() => { if (window.__game) window.__game.loadBudget = 400; return !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning) }' ): break
		for i in range( 120 ):
			await pg.evaluate( '() => window.__game.startGame()' ); await pg.wait_for_timeout( 1000 )
			if not await pg.evaluate( '() => window.__game.inMenu || !!window.__game.spawning' ): break
		await pg.add_style_tag( content = 'body > *:not(canvas) { visibility: hidden !important }' ); last = None
		for k in KEYS:
			a = app( k ); r = [ v for q, v in PL.items() if q.split( '@' )[ 0 ] == k and v ]; t = math.radians( a[ 'h' ] ); m = [ sum( v[ 'line' ][ i ][ j ] for v in r for i in ( 0, 1 ) ) / 2 / len( r ) for j in ( 0, 1 ) ] if r else [ a[ 'x' ], a[ 'z' ] ]; a[ 'x' ], a[ 'z' ] = m[ 0 ] - BACK * math.sin( t ), m[ 1 ] + BACK * math.cos( t ) # (from 24 m before the portal's middle)
			if not last or np.hypot( a[ 'x' ] - last[ 0 ], a[ 'z' ] - last[ 1 ] ) > 120: last = ( a[ 'x' ], a[ 'z' ] ); await pg.evaluate( LOAD, [ *last, TIER, int( os.environ.get( 'WAIT', 60 ) ) ] )
			r = await pg.evaluate( SHOT, [ a[ 'x' ], a[ 'z' ], a[ 'h' ], 2.2, 48, 0 ] )
			if not r[ 'url' ]: print( k, 'no frame' ); continue
			im = cv2.imdecode( np.frombuffer( base64.b64decode( r[ 'url' ].split( ',' )[ 1 ] ), np.uint8 ), 1 ); im = cv2.resize( im, ( 1000, 560 ) ); ph = Po.pic( a[ 'shot' ] ); ph = cv2.resize( ph, ( 1000, int( ph.shape[ 0 ] * 1000 / ph.shape[ 1 ] ) ) ); t = max( 0, ( ph.shape[ 0 ] - 560 ) // 3 ); ph = ph[ t:t + 560 ]; ph = cv2.copyMakeBorder( ph, 0, 560 - ph.shape[ 0 ], 0, 0, cv2.BORDER_CONSTANT )
			cv2.imwrite( '%s/%s.jpg' % ( OUT, k.replace( '/', '-' ) ), np.hstack( [ ph, im ] ), [ 1, 86 ] ); print( k, r[ 'calls' ], r[ 'tris' ], flush = True )
		await b.close()
asyncio.run( main() )
