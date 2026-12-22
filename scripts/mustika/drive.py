# The way down into Mustika's car park driven with the game's own physics, without drawing: from the lane east of the house down the open ramp,
# in under the hall, across the floor to within sight of the hidden car, and the same way back up. Fails on a hit, a hop or a stop.
#   URL=http://127.0.0.1:4191/ python3 scripts/mustika/drive.py [car id ...]     (a build served by scripts/perf/serve.mjs, or the live site)
import asyncio, json, os, sys
from playwright.async_api import async_playwright
PATH = [ [ -3149, 2981 ], [ -3145.5, 2972 ], [ -3142.4, 2963 ], [ -3137, 2952 ], [ -3132.3, 2942 ], [ -3130.8, 2937 ], [ -3130.8, 2925 ], [ -3130.8, 2913 ], [ -3132.5, 2906 ], [ -3137, 2902 ], [ -3143, 2901.5 ], [ -3150, 2904 ], [ -3156, 2911 ], [ -3164, 2914 ], [ -3200, 2914 ], [ -3206, 2916.5 ], [ -3208.6, 2922.5 ], [ -3208.6, 2939 ], [ -3211, 2945 ], [ -3216, 2947 ], [ -3226, 2947.2 ] ]
JS = """async ([id, P]) => {
 const G = window.__game, v = G.vehicle; if (id && v.spec.id !== id) await G.selectCar(id);
 const wait = ms => new Promise(r => setTimeout(r, ms)), out = [];
 for (let k = 0; k < 2; k++) { v.place(P[0][0], P[0][1], 0); await wait(12000); }
 G.freeze = true; await wait(300);
 for (const [name, L] of [['down', P], ['up', P.slice().reverse()]]) {
  const R = { name, car: v.spec.id, hits: [], hop: 0 }, yaw = Math.atan2(L[1][0] - L[0][0], L[1][1] - L[0][1]), DT = 1 / 60, c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true };
  v.place(L[0][0], L[0][1], yaw, name === 'up' ? 7.5 : undefined); let at = 1, still = 0, py = v.pos.y;
  for (let t = 0; t < 120 && at < L.length; t += DT) {
   if (Math.hypot(L[at][0] - v.pos.x, L[at][1] - v.pos.z) < 3) { at++; continue; }
   const e0 = Math.atan2(L[at][0] - v.pos.x, L[at][1] - v.pos.z), e = Math.atan2(Math.sin(e0 - v.yaw), Math.cos(e0 - v.yaw)), sp = Math.hypot(v.vel.x, v.vel.z);
   c.steer = Math.max(-1, Math.min(1, e * 2.4)); c.throttle = sp < 5 ? 0.6 : 0; c.brake = sp > 6.5 ? 0.5 : 0; v.update(DT, c); R.t = +t.toFixed(0);
   if (t > 1) R.hop = Math.max(R.hop, Math.abs(v.pos.y - py)); py = v.pos.y;
   if (v.impact > 0.05 && R.hits.length < 6) R.hits.push([at, +v.impact.toFixed(2), v.pos.x.toFixed(1), v.pos.y.toFixed(1), v.pos.z.toFixed(1)].join(' '));
   if (sp < 0.4) { still += DT; if (still > 6) break; } else still = 0;
  }
  R.hop = +R.hop.toFixed(3); R.done = at >= L.length; R.end = [v.pos.x, v.pos.y, v.pos.z].map(q => +q.toFixed(1)); R.ok = R.done && !R.hits.length && R.hop < 0.12 && (name === 'down' ? R.end[1] < 7.8 : R.end[1] > 10.8); out.push(R);
 }
 G.freeze = false; return out; }"""
async def main():
	bad = 0
	async with async_playwright() as p:
		b = await p.chromium.launch( executable_path = '/usr/bin/google-chrome', args = [ '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader' ] )
		pg = await b.new_page( viewport = { 'width': 480, 'height': 270 } ); pg.on( 'pageerror', lambda e: print( 'PAGEERROR', e ) )
		await pg.goto( os.environ.get( 'URL', 'http://127.0.0.1:4191/' ) + '?notrack' )
		for i in range( 240 ):
			await pg.wait_for_timeout( 1000 )
			if await pg.evaluate( "() => !!(window.__game && window.__game.world && window.__game.world.ready && !window.__game.spawning)" ): break
		for i in range( 120 ):
			await pg.evaluate( "() => window.__game.startGame()" ); await pg.wait_for_timeout( 1000 )
			if not await pg.evaluate( "() => window.__game.inMenu || !!window.__game.spawning" ): break
		for car in sys.argv[ 1: ] or [ None ]:
			for r in await pg.evaluate( JS, [ car, PATH ] ): bad += not r[ 'ok' ]; print( 'ok  ' if r[ 'ok' ] else 'FAIL', json.dumps( r ), flush = True )
		await b.close()
	sys.exit( 1 if bad else 0 )
asyncio.run( main() )
