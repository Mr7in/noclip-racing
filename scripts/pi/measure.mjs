// What every car can really do in the game's own physics (the arcade model every player starts with), for the performance
// index: node scripts/pi/measure.mjs [carId,...] prints one JSON object { id: { acc, lat, brk } }. Used by build.mjs.
//   acc: speeds (m/s) reached at 0, 10, 20 ... metres flat out from a standstill, traction control on, no nitro, no thrusters
//   lat: [ speed m/s, the most side grip held, m/s2 ] at four speeds; brk: mean braking m/s2 from 150 km/h (ABS)
import { Vehicle, CAR_SPECS, ASSIST_PRESETS } from '../../src/vehicle.js';
import { loadJolt, JoltSim } from '../../src/jolt-vehicle.js';
import { pathToFileURL } from 'node:url';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null );
const ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true } );
const mk = ( spec, aid ) => {

	const v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( spec ); v.setAssist( { ...aid, box: 'auto' } ); v.place( 0, 0, 0 );
	for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl() );
	return v;

};
const M = ASSIST_PRESETS.medium, STEP = 10, LEN = 1500;
const upTo = ( v, c, s ) => { c.throttle = 1; for ( let t = 0; t < 45 && v.speed < s; t += DT ) v.update( DT, c ); c.throttle = 0; return v.speed >= s * 0.99; };

export function measure( spec ) {

	let v = mk( spec, M ), c = ctl();
	const acc = [ 0 ]; let d = 0, t = 0, t100 = 0; c.throttle = 1;
	while ( acc.length <= LEN / STEP && t < 60 ) {

		v.update( DT, c ); d += v.speed * DT; t += DT;
		if ( ! t100 && v.speed >= 100 / 3.6 ) t100 = t;
		while ( d >= acc.length * STEP && acc.length <= LEN / STEP ) acc.push( + v.speed.toFixed( 2 ) );

	}

	const lat = [];
	for ( const k of [ 45, 75, 110, 150 ] ) {

		const s = k / 3.6; v = mk( spec, M ); c = ctl();
		if ( ! upTo( v, c, s ) ) continue;
		// the path's own turning (the velocity's heading over a second), not the body's yaw: a car swinging its tail round yaws fast
		// and goes nowhere
		let best = 0, h0 = Math.atan2( v.vel.x, v.vel.z ); const W = [];
		for ( let q = 0; q < 6; q += DT ) {

			c.steer = Math.min( 1, q / 5 ); c.throttle = Math.max( 0, Math.min( 1, 0.3 + ( s - v.speed ) * 0.5 ) );
			v.update( DT, c );
			const h = Math.atan2( v.vel.x, v.vel.z ), dh = Math.atan2( Math.sin( h - h0 ), Math.cos( h - h0 ) ); h0 = h;
			W.push( Math.abs( dh ) / DT * Math.hypot( v.vel.x, v.vel.z ) ); if ( W.length > 60 ) W.shift();
			if ( Math.abs( v.slide ) > 0.3 || v.speed < s * 0.85 ) break;
			if ( W.length === 60 ) best = Math.max( best, W.reduce( ( a, b ) => a + b ) / 60 );

		}

		lat.push( [ + s.toFixed( 1 ), + best.toFixed( 2 ) ] );

	}

	v = mk( spec, M ); c = ctl(); upTo( v, c, 150 / 3.6 );
	const v0 = v.speed; let b = 0; c.brake = 1; while ( v.speed > 5 && b < 15 ) { v.update( DT, c ); b += DT; }
	return { acc, lat, brk: + ( ( v0 - v.speed ) / b ).toFixed( 2 ), t100: + t100.toFixed( 2 ) };

}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ).href ) {

	const only = process.argv[ 2 ] && process.argv[ 2 ].split( ',' ), out = {};
	for ( const s of CAR_SPECS ) if ( ! only || only.includes( s.id ) ) { const m = out[ s.id ] = measure( s ); console.error( s.id.padEnd( 10 ), '0-100', m.t100, 'v@1500 m', Math.round( m.acc.at( - 1 ) * 3.6 ), 'lat', JSON.stringify( m.lat.map( a => a[ 1 ] ) ), 'brk', m.brk ); }
	console.log( JSON.stringify( out ) );
	process.exit( 0 );

}
