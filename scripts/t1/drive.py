# T1 keerdrambid driven with the game's own physics and drift session, without drawing: from the street in at the west drum, up all turns, round
# the deck of P4A, down the east drum, out to the street. Then slides on every level: the session has to count them.
#   URL=http://127.0.0.1:4191/ python3 scripts/t1/drive.py [car id ...]     (a build served by scripts/perf/serve.mjs)
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
ROOT = os.path.join( os.path.dirname( os.path.abspath( __file__ ) ), '..', '..' )
PATH = json.loads( subprocess.check_output( [ 'node', '--input-type=module', '-e', """
import * as T from './src/t1-plan.js'; const { f, ring, DRUMS: [ w, e ], LEVELS } = T, o = [], H = [ new T.Helix( w ), new T.Helix( e ) ];
const p = ( u, v, y ) => o.push( [ ...f( u, v ), y ] ), Y = LEVELS[ 5 ][ 2 ];
p( - 3.4, 14.6, T.GW ); p( - 1, 12, T.GW ); p( 1.6, 8.8, T.GW ); p( 3.6, 6.6, T.GW );
for ( let a = - 50; a <= 2466 + 14; a += 5 ) o.push( [ ...f( ...ring( w, 7.4, a ) ), H[ 0 ].yAt( a ) ] );
for ( const [ u, v ] of [ [ 10, 4.6 ], [ 20, 4.6 ], [ 40, 4.8 ], [ 60, 6.2 ], [ 100, 6.2 ], [ 136, 6.2 ], [ 144, 9 ], [ 146.8, 15 ], [ 146.6, 24 ], [ 145.9, 32 ] ] ) p( u, v, Y );
for ( let a = 135; a <= 2700; a += 5 ) o.push( [ ...f( ...ring( e, 7.4, a ) ), H[ 1 ].yAt( a ) ] );
p( 143.8, 44, T.GE ); p( 143.2, 49, T.GE ); p( 142.4, 54, T.GE ); console.log( JSON.stringify( o ) );""" ], cwd = ROOT ) )
JS = """async ([id, L]) => {
 const G = window.__game, g = G.game, v = G.vehicle, wait = ms => new Promise(r => setTimeout(r, ms));
 if (id && v.spec.id !== id) await G.selectCar(id);
 G.freeze = false; g.startDrift(g.data.zones.findIndex(z => z.id === 't1'));
 for (let k = 0; k < 900 && (G.spawning || !g.run || g.run.state !== 'run'); k++) await wait(100);
 G.freeze = true; await wait(300);
 const R = { car: v.spec.id, state: g.run && g.run.state, zone: g.zone && g.zone.id, start: [v.pos.x, v.pos.y, v.pos.z].map(q => +q.toFixed(1)), hits: [], maxDy: 0, off: 0, top: 0 };
 const DT = 1 / 60, c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }; let at = 0, t = 0, still = 0;
 for (; t < 400 && at < L.length - 3; t += DT) {
  let b = at, d = 1e9; for (let j = 0; j < 12 && at + j < L.length; j++) { const p = L[at + j], e = (p[0] - v.pos.x) ** 2 + (p[1] - v.pos.z) ** 2; if (e < d) { d = e; b = at + j; } } at = b;
  const sp = Math.hypot(v.vel.x, v.vel.z), deck = L[at][2] === L[Math.min(at + 2, L.length - 1)][2] && Math.hypot(L[at][0] - L[Math.min(at + 1, L.length - 1)][0], L[at][1] - L[Math.min(at + 1, L.length - 1)][1]) > 5;
  let q = at, s = 0; const look = deck ? 6 : 3.4; while (q + 1 < L.length && s < look) { s += Math.hypot(L[q + 1][0] - L[q][0], L[q + 1][1] - L[q][1]); q++; }
  const e0 = Math.atan2(L[q][0] - v.pos.x, L[q][1] - v.pos.z), e = Math.atan2(Math.sin(e0 - v.yaw), Math.cos(e0 - v.yaw)), want = deck ? 6 : 5.2;
  c.steer = Math.max(-1, Math.min(1, e * 2.6)); c.throttle = sp < want ? 0.6 : 0; c.brake = sp > want + 1 ? 0.5 : 0;
  v.update(DT, c); g.update(DT, false);
  const dy = Math.abs(v.pos.y - L[at][2]); R.maxDy = Math.max(R.maxDy, dy); R.off = Math.max(R.off, Math.sqrt(d)); R.top = Math.max(R.top, sp * 3.6);
  if (v.impact > 0.05 && R.hits.length < 6) R.hits.push([at, +v.impact.toFixed(2), v.pos.x.toFixed(1), v.pos.y.toFixed(1), v.pos.z.toFixed(1)].join(' '));
  if (sp < 0.4) { still += DT; if (still > 6) { R.stuck = [at, L.length, v.pos.x.toFixed(1), v.pos.y.toFixed(1), v.pos.z.toFixed(1)].join(' '); break; } } else still = 0;
  if (Math.round(t / DT) % 600 === 0) await wait(0);
 }
 R.t = +t.toFixed(0); R.done = at >= L.length - 3; R.zoneEnd = g.zone && g.zone.id; R.route = R.done && R.maxDy < 1;
 // a slide on each level: put down in the lane at speed, handbrake and lock, throttle; the combo banks when it ends
 const Z = [48.2, 51.7, 55.2, 58.7, 62.2, 65.7], U = [Math.cos(-15.2 * Math.PI / 180), Math.sin(-15.2 * Math.PI / 180)], V = [-U[1], U[0]], f = (u, w) => [2979.2 + u * U[0] + w * V[0], 1410.8 + u * U[1] + w * V[1]];
 g.run.t = 0; g.run.out = 0; const lv = []; let slid = 0, imp = 0; R.pops = []; const pop = g.pop.bind(g); g.pop = (a, b2, c2, e2) => { R.pops.push(a + (e2 ? ' / ' + e2 : '')); pop(a, b2, c2, e2); };
 for (const y of Z) {
  const [x, z] = f(56, 4), yaw = Math.atan2(U[0], U[1]); v.place(x, z, yaw, y + 0.5); v.vel.set(U[0] * 12, 0, U[1] * 12);
  for (let k = 0; k < 330; k++) { c.brake = 0; c.steer = k < 25 ? 0 : k < 75 ? -0.8 : 0; c.handbrake = k > 25 && k < 60; c.throttle = k < 25 || k > 70 && k < 130 ? 0.7 : 0; if (k > 200) c.brake = 0.6; v.update(DT, c); g.update(DT, false); slid = Math.max(slid, Math.abs(v.slide) * 57); imp = Math.max(imp, v.impact || 0); }
  lv.push(+(v.pos.y).toFixed(1)); await wait(0);
 }
 g.pop = pop; R.levels = lv; R.impact = +imp.toFixed(2); R.slide = Math.round(slid); R.lv = [...(g.run.lv || [])]; R.score = Math.round(g.run.score); R.combos = g.run.combos;
 g.endDrift('time'); G.freeze = false; return R; }"""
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
        for car in sys.argv[ 1: ] or [ 'coupe' ]:
            r = await pg.evaluate( JS, [ car, PATH ] ); ok = r[ 'route' ] and ( len( r[ 'lv' ] ) == 6 or r[ 'car' ] != 'coupe' ) # the slides are timed for the coupe; bad += not ok
            print( 'ok  ' if ok else 'FAIL', json.dumps( r, ensure_ascii = False ), flush = True )
        await b.close()
    sys.exit( bad > 0 )
asyncio.run( main() )
