// Launch control at a race start (14 Dec 2026, src/launch.js): for every car, the revs are held at a level through a 3 s
// countdown (clutch out, handbrake on, as main.js readInput does), then dropped at LÄKS. Prints the grade and the distance
// after 2.5 s. A start in the zone must beat both too low (bog) and too high (wheelspin).
// node scripts/launch-test.mjs [carId ...]   (exits 1 on a miss)
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
import { Launch, launchZone } from '../src/launch.js';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
globalThis.performance = globalThis.performance || { now: () => Date.now() };
const DT = 1 / 60, sim = new JoltSim( null );
const ctl = o => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true, ...o } );
const mk = id => { const v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...DEFAULT_AID } ); v.place( 0, 0, 0 ); for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl() ); return v; };
const ids = process.argv.slice( 2 ).length ? process.argv.slice( 2 ) : CAR_SPECS.filter( c => ! c.tyre ).map( c => c.id ); // (a 4x4 with the detailed wheel contact pulls away in its low range by itself: no launch game)
let fail = 0;

// hold `target` rpm (a throttle controller, like a player feathering the pedal; Infinity = flat out on the limiter)
function start( id, target ) {

	const v = mk( id ), L = new Launch( {} ), c = ctl( { handbrake: true, clutch: true } );
	for ( let t = 0; t < 3; t += DT ) {

		c.throttle = target === Infinity ? 1 : Math.max( 0, Math.min( 1, c.throttle + ( target - v.rpm ) * 0.00006 ) );
		L.hold( DT, v ); v.update( DT, c );

	}

	const g = L.go();
	c.handbrake = false; c.clutch = false; c.throttle = 1;
	const z0 = v.pos.clone();
	let spin = 0;
	for ( let t = 0; t < 2.5; t += DT ) {

		L.step( DT ); c.launchSpin = L.spin; c.launchBog = L.bog; c.launchBoost = L.boost;
		v.update( DT, c );
		spin = Math.max( spin, ...v.sim.wk.kap.map( Math.abs ) );

	}

	return { g, d: v.pos.distanceTo( z0 ), kmh: v.speed * 3.6, spin };

}

for ( const id of ids ) {

	const spec = CAR_SPECS.find( c => c.id === id );
	const [ a, b ] = launchZone( spec ), mid = ( a + b ) / 2;
	const idle = start( id, 0 ), lo = start( id, a - ( b - a ) * 1.2 ), ok = start( id, mid ), hi = start( id, Infinity );
	const row = ( n, r ) => `${n} ${r.g.kind.padEnd( 7 )} ${String( r.g.rpm ).padStart( 5 )} rpm  ${r.d.toFixed( 1 ).padStart( 5 )} m  ${r.kmh.toFixed( 0 ).padStart( 3 )} km/h  slip ${r.spin.toFixed( 2 )}`;
	console.log( `${id} (${spec.drive}) zone ${Math.round( a )}..${Math.round( b )}` );
	for ( const [ n, r ] of [ [ 'idle', idle ], [ 'low ', lo ], [ 'zone', ok ], [ 'max ', hi ] ] ) console.log( '   ' + row( n, r ) );
	// an electric car (spec.ev, the Roadster) has its full torque from a standstill: its zone runs from the bite point up
	// (launchZone), so a start on the brake at idle is as good as one in the zone; flat out still spins the tyres
	const good = spec.ev ? ok.g.kind === 'perfect' && ok.d > hi.d && Math.abs( ok.d - idle.d ) < 1 : ok.g.kind === 'perfect' && ok.d > lo.d && ok.d > hi.d && ok.d > idle.d;
	if ( ! good && ! spec.tall ) { console.log( '  FAIL the zone start is not the best' ); fail ++; } // (a rescue vehicle starts without a countdown: src/rescue.js)

}

process.exit( fail ? 1 : 0 );
