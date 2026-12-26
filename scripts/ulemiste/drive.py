# Ülemiste driven with the game's own physics, without drawing: from the street into the car park house and up to the top deck, down again and out by the low
# door, down the open ramp into the underground floor and up again, along the loading street under the restaurants; then straight at the outer walls all
# round (every 6 m): a car that ends up inside is a fault (Martin, 26 Dec 2026: "seintest saab läbi sõita").
#   URL=http://127.0.0.1:4191/ python3 scripts/ulemiste/drive.py [car id ...]     (a build served by scripts/perf/serve.mjs, or the live site)
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright
MID, Q, XF, XT, R0, R1 = 1551.3, 2, 3157.6, 3121.3, 1547.3, 1555.3
UP = [ [ 3178, 1530 ], [ 3178.6, 1542 ], [ 3176.6, 1548 ], [ 3170, 1550 ] ]; DOWN = []
for k in range( 4 ): UP += [ [ XF - 4, MID - Q ], [ XT + 1, MID - Q ] ] + ( [ [ XT - 3.4, MID - Q - 0.6 ], [ XT - 5, R0 - 2.4 ], [ XT + 1, R0 - 6 ], [ XT + 9, R0 - 5 ], [ XF, R0 - 4.6 ], [ XF + 5.4, R0 - 2.6 ], [ XF + 5.6, MID - Q - 1 ] ] if k < 3 else [ [ XT - 3.4, MID + 2 ], [ XT - 3.2, R1 + 6 ] ] )
for k in range( 4 ): DOWN += [ [ XT + 1, R1 + 8.2 ], [ XT - 4, R1 + 5.6 ], [ XT - 4.6, R1 ], [ XT + 4, MID + Q ], [ XF - 1, MID + Q ] ] + ( [ [ XF + 4.6, R1 + 1.6 ], [ XF + 1, R1 + 8.2 ] ] if k < 3 else [ [ XF + 4.6, R1 + 3 ], [ XF + 4.8, 1564 ], [ 3167, 1569.1 ], [ 3178, 1568.6 ] ] )
IN = [ [ 3211, 1574 ], [ 3213, 1582 ], [ 3213.4, 1594 ], [ 3213, 1600 ], [ 3211, 1602.4 ], [ 3207, 1602.8 ], [ 3190, 1602.9 ], [ 3170, 1603.5 ], [ 3157, 1604.5 ], [ 3154, 1609 ], [ 3154, 1650 ] ]
OUT = [ [ 3170.5, 1650 ], [ 3170.5, 1611 ], [ 3174, 1606.6 ], [ 3190, 1606.3 ], [ 3207, 1606.2 ], [ 3212.5, 1605.4 ], [ 3216, 1602 ], [ 3217, 1596 ], [ 3217, 1580 ] ]
STREET = [ [ 3213, 1702 ], [ 3213, 1690 ], [ 3213, 1670 ], [ 3214, 1652 ], [ 3221, 1643 ] ]
RUNS = [ [ 'up', UP, 40.6, 54.5 ], [ 'down', DOWN, 55, 39.9 ], [ 'in', IN, 40.2, 35.6 ], [ 'out', OUT, 36.2, 39.9 ], [ 'street', STREET, 41, 40.4 ] ]
JS = """async ([id, RUNS]) => {
 const G = window.__game, v = G.vehicle; if (id && v.spec.id !== id) await G.selectCar(id);
 const wait = ms => new Promise(r => setTimeout(r, ms)), out = [], DT = 1 / 60;
 for (let k = 0; k < 2; k++) { v.place(3178, 1536, 0); await wait(12000); }
 G.freeze = true; await wait(300);
 for (const [name, L, y0, y1] of RUNS) {
  const R = { name, hits: [], hop: 0 }, yaw = Math.atan2(L[1][0] - L[0][0], L[1][1] - L[0][1]), c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true };
  v.place(L[0][0], L[0][1], yaw, y0); let at = 1, still = 0, py = v.pos.y;
  for (let t = 0; t < 240 && at < L.length; t += DT) {
   if (Math.hypot(L[at][0] - v.pos.x, L[at][1] - v.pos.z) < 1.7) { at++; continue; }
   const e0 = Math.atan2(L[at][0] - v.pos.x, L[at][1] - v.pos.z), e = Math.atan2(Math.sin(e0 - v.yaw), Math.cos(e0 - v.yaw)), sp = Math.hypot(v.vel.x, v.vel.z);
   c.steer = Math.max(-1, Math.min(1, e * 2.6)); c.throttle = sp < 4 ? 0.6 : 0; c.brake = sp > 5 ? 0.5 : 0; v.update(DT, c); R.t = +t.toFixed(0);
   if (t > 1 && Math.abs(v.pos.y - py) > R.hop) { R.hop = Math.abs(v.pos.y - py); R.hopAt = [v.pos.x, v.pos.y, v.pos.z].map(q => +q.toFixed(1)); } py = v.pos.y;
   if (v.impact > 0.05 && R.hits.length < 6) R.hits.push([at, +v.impact.toFixed(2), v.pos.x.toFixed(1), v.pos.y.toFixed(1), v.pos.z.toFixed(1)].join(' '));
   if (sp < 0.4) { still += DT; if (still > 6) break; } else still = 0;
  }
  R.hop = +R.hop.toFixed(3); R.done = at >= L.length; v.impact = 0; R.end = [v.pos.x, v.pos.y, v.pos.z].map(q => +q.toFixed(1)); R.ok = R.done && !R.hits.length && R.hop < 0.12 && Math.abs(R.end[1] - y1) < 1.2; out.push(R);
 }
 return out; }"""
# at the walls: from 9 m outside straight in at 54 and at 160 km/h, clear of the corners a car would slide round; how far past the wall the car's middle gets (its nose is about 2.2 m ahead)
WALLS = [ [ 'garage north', 3116, 1513.3, 3168, 1513.3, 0, 1 ], [ 'garage east', 3171.6, 1518, 3171.6, 1544, -1, 0 ], [ 'garage east 2', 3171.6, 1575, 3171.6, 1580, -1, 0 ], [ 'yard', 3174, 1590.5, 3188, 1590.5, 0, 1 ], [ 'corner', 3202, 1594.4, 3203, 1594.4, 0, 1 ],
	[ 'east', 3208, 1625, 3208, 1684, -1, 0 ], [ 'south', 3098, 1708, 3190, 1708, 0, -1 ], [ 'south wing', 3079, 1716, 3079, 1782, -1, 0 ], [ 'wing end', 3036, 1788.5, 3060, 1788.5, 0, -1 ], [ 'west', 2972, 1720, 2972, 1745, 1, 0 ], [ 'north', 3050, 1511.2, 3098, 1513.5, 0, 1 ] ]
JW = """([W]) => { const G = window.__game, v = G.vehicle, out = [], DT = 1 / 60;
 for (const S of [15, 45]) for (const [name, x0, z0, x1, z1, dx, dz] of W) { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 6)); let worst = -99, at = null;
  for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; v.place(x - dx * 9, z - dz * 9, Math.atan2(dx, dz)); v.vel.set(dx * S, v.vel.y, dz * S);
   let far = -99; for (let t = 0; t < 2.5; t += DT) { v.update(DT, { throttle: 1, brake: 0, steer: 0, handbrake: false, analog: true }); far = Math.max(far, (v.pos.x - x) * dx + (v.pos.z - z) * dz); } if (far > worst) { worst = far; at = [x, z].map(q => +q.toFixed(1)); } }
  out.push({ name, speed: S, runs: n + 1, worst: +worst.toFixed(2), at, ok: worst < 0 }); }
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
		await pg.evaluate( "() => window.__game.teleport( 3178 + 542000, 6589000 - 1536 )" ); await pg.wait_for_timeout( 20000 )
		for car in sys.argv[ 1: ] or [ None ]:
			for r in await pg.evaluate( JS, [ car, RUNS ] ) + await pg.evaluate( JW, [ WALLS ] ): bad += not r[ 'ok' ]; print( 'ok  ' if r[ 'ok' ] else 'FAIL', json.dumps( r ), flush = True )
		await b.close()
	sys.exit( 1 if bad else 0 )
asyncio.run( main() )
