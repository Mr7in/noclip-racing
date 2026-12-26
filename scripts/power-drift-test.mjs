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

// Martin, 26 Dec 2026: handbrake, let go, throttle flat, the wheel held into the bend: the nose must not be drawn back to where the
// car is going; the slide goes on until the driver ends it (lift, or steer against it). The least angle from 1 s to 4 s after the
// handbrake; `out`: seconds until it is straight once ended (lift: let go of everything; keys: a tap the other way, throttle flat).
function held( id, an, kmh, hb, steer, end ) {

	const v = mk( id, an ), c = ctl( an ); c.throttle = 1;
	for ( let t = 0; v.speed * 3.6 < kmh && t < 40; t += DT ) v.update( DT, c );
	let s = 0, least = 99, out = - 1;
	for ( let t = - hb; t < 4; t += DT ) {

		const over = end && t > 2, [ w, g ] = over ? end( t - 2 ) : [ steer, 1 ];
		s += Math.max( - DT * 4, Math.min( DT * 4, w - s ) );
		c.handbrake = t < 0; c.throttle = t < 0 ? 0 : g; c.steer = s; v.update( DT, c );
		const a = Math.abs( v.slide ) * DEG;
		if ( ! end && t > 1 ) least = Math.min( least, a );
		if ( over ) { if ( a < 5 ) { if ( out < 0 ) out = t - 2; } else out = - 1; }

	}

	return end ? out : least;

}

function donut( id ) { const v = mk( id, true ), c = ctl( true ); c.throttle = c.steer = 1; let y = 0; for ( let t = 0; t < 4; t += DT ) { v.update( DT, c ); if ( t > 2 ) y += Math.abs( v.angVel.y ) * DT; } return y / 2 * DEG; }
let fail = 0; const only = process.argv[ 2 ] && process.argv[ 2 ].split( ',' );
for ( const s of CAR_SPECS.filter( c => c.drive === 'rwd' && ! c.tall && ! c.moto && ( ! only || only.includes( c.id ) ) ) ) {

	const pad = drive( s.id, true, 60, 0.4, false ), key = drive( s.id, false, 60, 1, false ), hb = drive( s.id, true, 80, 0.5, true ), out = drive( s.id, true, 60, 0.4, false, 2 ), d = donut( s.id );
	const ok = [ pad, key, hb, out ].every( r => ! r.round && r.max < 60 ) && key.max > 15 && hb.max > 20 && out.straight >= 0 && out.straight < 2.5;
	const hs = [ [ 60, 0.3 ], [ 80, 0.5 ], [ 110, 0.4 ] ].flatMap( ( [ v, t ] ) => [ held( s.id, true, v, t, 0.6 ), held( s.id, false, v, t, 1 ) ] );
	const lift = held( s.id, true, 80, 0.5, 0.6, () => [ 0, 0 ] ), tap = held( s.id, false, 80, 0.5, 1, t => [ t < 0.5 ? - 1 : 0, 1 ] );
	const ok2 = Math.min( ...hs ) > 20 && lift >= 0 && lift < 1.6 && tap >= 0 && tap < 2;
	const w = r => `${r.round ? 'ROUND ' : ''}${r.max.toFixed( 0 )} (${r.mean.toFixed( 0 )}) deg ${r.kmh.toFixed( 0 )} km/h`;
	console.log( `${ok && ok2 ? '  ok  ' : '  FAIL'} ${s.id.padEnd( 10 )} pad ${w( pad )} | keys ${w( key )} | handbrake ${w( hb )} | let go: straight after ${out.straight.toFixed( 1 )} s | donut ${d.toFixed( 0 )} deg/s | handbrake then held: least ${hs.map( x => x.toFixed( 0 ) ).join( ' ' )} deg, lift ${lift.toFixed( 1 )} s, key tap ${tap.toFixed( 1 )} s` );
	if ( ! ok || ! ok2 ) fail ++;

}

console.log( fail ? `\n${fail} FAILED` : '\nall ok' );
process.exit( fail ? 1 : 0 );
