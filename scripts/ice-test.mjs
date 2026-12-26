// The ice of the two slippery tracks (src/ice.js) under every car: on ordinary tyres it is all but undrivable, on studs it drives.
// node scripts/ice-test.mjs [carId ...] (in npm test)
import { Vehicle, CAR_SPECS, ASSIST_PRESETS, DEFAULT_AID, ICE } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
await loadJolt();
const world = { s: 1, ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => world.s, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null ), only = process.argv.slice( 2 );
const ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true } );
const mk = ( spec, studs ) => { const v = new Vehicle( world ); v.model = 'drive'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( studs ? { ...spec, studs: true } : spec ); v.setAssist( { ...DEFAULT_AID } ); v.place( 0, 0, 0 ); world.s = 1; for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl() ); return v; };
function run( spec, studs ) {

	const o = {}; let v = mk( spec, studs ), c = ctl(), t = 0;
	// 0..40 km/h with the throttle a driver would use on ice
	world.s = ICE; c.throttle = 0.5; while ( v.speed * 3.6 < 40 && t < 40 ) { v.update( DT, c ); t += DT; } o.t40 = t;
	// 50..0 km/h, on asphalt up to speed
	v = mk( spec, studs ); c = ctl(); c.throttle = 1; t = 0; while ( v.speed * 3.6 < 50 && t < 20 ) { v.update( DT, c ); t += DT; }
	world.s = ICE; const p = v.pos.clone(); c.throttle = 0; c.brake = 1; c.handbrake = !! spec.moto; t = 0; while ( Math.hypot( v.vel.x, v.vel.z ) > 0.4 && t < 40 ) { v.update( DT, c ); t += DT; } o.stop = v.pos.distanceTo( p );
	// a held turn at 36 km/h: how far the way of the car has turned after 2.5 s
	v = mk( spec, studs ); c = ctl(); c.throttle = 1; t = 0; while ( v.speed * 3.6 < 36 && t < 20 ) { v.update( DT, c ); t += DT; }
	world.s = ICE; c.throttle = 0.12; c.steer = spec.moto ? 1 : 0.5; // (a motorcycle's stick asks for a share of the grip, half a stick is half the bend: moto.js motoSteer)
	for ( t = 0; t < 2.5; t += DT ) v.update( DT, c );
	o.turn = Math.abs( Math.atan2( v.vel.x, v.vel.z ) ) * 180 / Math.PI; o.slide = Math.abs( v.slide ) * 180 / Math.PI;
	return o;

}

let fail = 0;
for ( const spec of CAR_SPECS ) {

	if ( only.length && ! only.includes( spec.id ) || spec.tall ) continue;
	const a = run( spec, false ), b = run( spec, true ), f = o => `0-40 ${o.t40.toFixed( 1 )} s, 50-0 ${o.stop.toFixed( 0 )} m, turned ${o.turn.toFixed( 0 )} deg (slide ${o.slide.toFixed( 0 )})`;
	// (the Roadster's fans press it onto the ice: half the distances)
	const k = spec.fans ? 0.5 : 1, ok = a.stop > 48 * k && a.t40 > b.t40 * 1.5 && a.turn < 28 / k && b.stop < 30 && b.t40 < 10 && b.turn > 38;
	if ( ! ok ) fail ++;
	console.log( `${ok ? 'ok  ' : 'FAIL'} ${spec.id} (${spec.drive}): tyres ${f( a )} | studs ${f( b )}` );

}

process.exit( fail ? 1 : 0 );
