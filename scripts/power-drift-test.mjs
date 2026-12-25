// Power drift, rear drive (25 Dec 2026, Martin: on the throttle the tail was on ice and the car went round; it must hold a slide).
// node scripts/power-drift-test.mjs [carId,...]  (exits 1 on a miss). Flat asphalt, arcade model, throttle flat:
// pad and keys from 60 km/h, handbrake from 80 km/h: the car never goes round, and it does slide; let go it comes straight.
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null ), DEG = 180 / Math.PI;
const ctl = analog => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog } );
const mk = ( id, an ) => { const v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...DEFAULT_AID, box: 'auto' } ); v.place( 0, 0, 0 ); for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl( an ) ); return v; };
function drive( id, an, kmh, steer, hand, lift = 99 ) {

	const v = mk( id, an ), c = ctl( an ); c.throttle = 1;
	for ( let t = 0; v.speed * 3.6 < kmh && t < 40; t += DT ) v.update( DT, c );
	const f = new v.pos.constructor(); let max = 0, end = 0, n = 0, round = false, straight = - 1;
	for ( let t = 0; t < ( lift < 9 ? lift + 3 : 4 ); t += DT ) {

		const hb = hand && t < 0.5, off = t > lift;
		c.handbrake = hb; c.throttle = hb || off ? 0 : 1; c.steer = off ? 0 : steer; v.update( DT, c );
		const a = Math.abs( v.slide ) * DEG; max = Math.max( max, a );
		if ( t > 2 ) { end += a; n ++; }
		if ( v.vel.length() > 2 && f.set( 0, 0, 1 ).applyQuaternion( v.quat ).dot( v.vel ) < 0 ) round = true;
		if ( off ) { if ( a < 4 ) { if ( straight < 0 ) straight = t - lift; } else straight = - 1; }

	}

	return { max, mean: end / n, round, straight, kmh: v.speed * 3.6 };

}

function donut( id ) { const v = mk( id, true ), c = ctl( true ); c.throttle = c.steer = 1; let y = 0; for ( let t = 0; t < 4; t += DT ) { v.update( DT, c ); if ( t > 2 ) y += Math.abs( v.angVel.y ) * DT; } return y / 2 * DEG; }
let fail = 0; const only = process.argv[ 2 ] && process.argv[ 2 ].split( ',' );
for ( const s of CAR_SPECS.filter( c => c.drive === 'rwd' && ( ! only || only.includes( c.id ) ) ) ) {

	const pad = drive( s.id, true, 60, 0.4, false ), key = drive( s.id, false, 60, 1, false ), hb = drive( s.id, true, 80, 0.5, true ), out = drive( s.id, true, 60, 0.4, false, 2 ), d = donut( s.id );
	const ok = [ pad, key, hb, out ].every( r => ! r.round && r.max < 60 ) && key.max > 15 && hb.max > 20 && out.straight >= 0 && out.straight < 2.5;
	const w = r => `${r.round ? 'ROUND ' : ''}${r.max.toFixed( 0 )} (${r.mean.toFixed( 0 )}) deg ${r.kmh.toFixed( 0 )} km/h`;
	console.log( `${ok ? '  ok  ' : '  FAIL'} ${s.id.padEnd( 10 )} pad ${w( pad )} | keys ${w( key )} | handbrake ${w( hb )} | let go: straight after ${out.straight.toFixed( 1 )} s | donut ${d.toFixed( 0 )} deg/s` );
	if ( ! ok ) fail ++;

}

console.log( fail ? `\n${fail} FAILED` : '\nall ok' );
process.exit( fail ? 1 : 0 );
