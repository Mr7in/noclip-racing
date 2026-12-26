// A robot drives the Vanaka trail in Node: node scripts/vanaka/robot.mjs [carId] [bar] [-v]
// It steers to a point ahead on the line and keeps a crawl; stuck for 5 s = backs off 2 m and tries a little to the side; five tries at a place and it gives up.
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../../src/vehicle.js';
import { loadJolt, JoltSim } from '../../src/jolt-vehicle.js';
import * as V from '../../src/vanaka-core.js';
await loadJolt(); Math.random = () => 0.5;
const VERB = process.argv.includes( '-v' ), A = process.argv.slice( 2 ).filter( a => a[ 0 ] !== '-' );
const g0 = ( x, z ) => { const o = V.own( x, z ); return o ? o.y : 30; };
export const world = { ground: ( x, z ) => V.over( x, z, g0( x, z ), true ), height: g0, fine: ( x, z ) => V.over( x, z, g0( x, z ) ), surface: ( x, z ) => V.surfAt( x, z ) ?? 13, pool: V.pool, inBush: () => 0, closest: () => null,
	treesNear: ( x, z, r, o ) => { o.length = 0; for ( const s of V.SOLIDS ) if ( Math.abs( s.x - x ) < r && Math.abs( s.z - z ) < r ) o.push( s ); return o; },
	groundNormal: ( x, z, y, o ) => o.set( world.ground( x - 1, z ) - world.ground( x + 1, z ), 2, world.ground( x, z - 1 ) - world.ground( x, z + 1 ) ).normalize() };
const sim = new JoltSim( null );
export function drive( id, bar, want = 1.6, tMax = 700 ) {

	const v = new Vehicle( world ); sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( DEFAULT_AID ); v.bar = bar;
	const L = V.LINE, s0 = 4; v.place( L[ s0 ][ 0 ], L[ s0 ][ 1 ], Math.atan2( L[ s0 + 3 ][ 0 ] - L[ s0 ][ 0 ], L[ s0 + 3 ][ 1 ] - L[ s0 ][ 1 ] ) );
	let t = 0, best = 0, still = 0, back = 0, tries = 0, off = 0, log = [], flips = 0;
	for ( ; t < tMax; t += 1 / 60 ) {

		const [ s, d ] = V.along( v.pos.x, v.pos.z ); if ( s > best + 0.5 ) { best = s; still = 0; if ( tries && s > ( log.at( - 1 )?.[ 0 ] || 0 ) + 5 ) { tries = 0; off = 0; } } else still += 1 / 60;
		if ( s >= L.length - 8 || v.flooded ) break;
		const p = L[ Math.min( L.length - 1, s + 5 ) ], n = L[ Math.min( L.length - 1, s + 6 ) ], tx = n[ 0 ] - p[ 0 ], tz = n[ 1 ] - p[ 1 ], l = Math.hypot( tx, tz ) || 1, ax = p[ 0 ] + tz / l * off, az = p[ 1 ] - tx / l * off;
		let e = Math.atan2( ax - v.pos.x, az - v.pos.z ) - v.yaw; while ( e > Math.PI ) e -= 2 * Math.PI; while ( e < - Math.PI ) e += 2 * Math.PI;
		if ( still > 5 && back <= 0 ) { back = 2.2; still = 0; tries ++; off = [ 0, 0.7, - 0.7, 1.1, - 1.1 ][ tries % 5 ]; log.push( [ best, tries ] ); if ( tries > 5 ) break; }
		back -= 1 / 60; const slow = 1 - 2 * ( v.quat.x ** 2 + v.quat.z ** 2 ); if ( slow < 0.5 ) flips ++;
		const steep = want * ( s > 150 && s < 262 ? 2.2 : 1 );
		v.update( 1 / 60, back > 0 ? { throttle: 0, brake: 0.8, steer: 0, handbrake: false, analog: true } : { throttle: v.speed < steep ? 1 : 0.2, brake: v.speed > steep * 1.6 ? 0.4 : 0, steer: Math.max( - 1, Math.min( 1, e * 2.2 ) ), handbrake: false, analog: true } );

	}
	return { id, bar, m: best, of: L.length - 8, t: Math.round( t ), stuck: log, flooded: !! v.flooded, flips, done: best >= L.length - 8 };

}
if ( process.argv[ 1 ].endsWith( 'robot.mjs' ) ) {

	for ( const [ id, bar ] of A.length ? [ [ A[ 0 ], + A[ 1 ] || 1.2 ] ] : [ [ 'defender', 1 ], [ 'defender', 1.4 ], [ 'defender', 2.4 ], [ 'evo', 2.2 ], [ 'golf2', 2.2 ] ] ) { const r = drive( id, bar ); console.log( `${id} ${bar} bar: ${r.done ? 'through' : r.flooded ? 'drowned' : 'stopped'} at ${r.m} of ${r.of} m, ${r.t} s, backed off ${r.stuck.length} times${VERB || ! r.done ? ' ' + JSON.stringify( r.stuck ) : ''}${r.flips ? ', tipped' : ''}` ); }
	process.exit( 0 );

}
