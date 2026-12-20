// The Tesla Roadster's thrusters and jump (drive.js jetStep): node scripts/jets-test.mjs  (exits 1 on a miss)
// On a flat asphalt plane: 0-97 km/h (60 mph) on the tyres and with the thrusters, top speed, and the jump: how high, the
// barrel roll goes once round, it lands upright on its wheels, softly, and drives on.
import * as THREE from 'three';
import { Vehicle, CAR_SPECS, ASSIST_PRESETS } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 120;
const sim = new JoltSim( null );
const ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true, jet: 0 } );
const mk = ( id, model = 'arcade' ) => { const v = new Vehicle( world ); v.model = model; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...ASSIST_PRESETS.medium, box: 'auto' } ); v.place( 0, 0, 0 ); for ( let i = 0; i < 180; i ++ ) v.update( DT, ctl() ); return v; };
const kmh = v => v.speed * 3.6;
let fail = 0;
const check = ( ok, msg ) => { console.log( ( ok ? '  ok   ' : '  FAIL ' ) + msg ); if ( ! ok ) fail ++; };
const upTo = ( v, c, k ) => { let t = 0; c.throttle = 1; while ( kmh( v ) < k && t < 40 ) { v.update( DT, c ); t += DT; } return t; };
const id = 'roadster';
for ( const model of [ 'arcade', 'drive' ] ) {

	console.log( `${id}, ${model} model` );
	let v = mk( id, model ), c = ctl();
	const t60 = upTo( v, c, 96.6 );
	check( t60 > 1.4 && t60 < 1.65, `0-60 mph on the tyres: ${t60.toFixed( 2 )} s (Tesla: under 1.6)` );
	v = mk( id, model ); c = ctl(); c.jet = 1;
	const tj = upTo( v, c, 96.6 );
	check( tj > 0.5 && tj < 0.62, `0-60 mph with the thrusters: ${tj.toFixed( 2 )} s (Tesla: under 0.59)` );
	v = mk( id, model ); c = ctl(); c.throttle = 1; for ( let t = 0; t < 40; t += DT ) v.update( DT, c );
	check( kmh( v ) > 333 && kmh( v ) < 343, `top speed on the motors: ${kmh( v ).toFixed( 0 )} km/h (Tesla: 338)` );
	c.jet = 1; for ( let t = 0; t < 10; t += DT ) v.update( DT, c );
	check( kmh( v ) > 365 && kmh( v ) < 380, `top speed with the thrusters: ${kmh( v ).toFixed( 0 )} km/h (Tesla: over 370)` );
	// standing on the brake and let go of everything: it does not creep
	v = mk( id, model ); c = ctl(); for ( let t = 0; t < 5; t += DT ) v.update( DT, c );
	check( Math.abs( kmh( v ) ) < 1, `stands still with the pedals let go: ${kmh( v ).toFixed( 1 )} km/h` );

}

// the jump, standing and at 100 km/h
for ( const sp of [ 0, 100 ] ) {

	const v = mk( id ), c = ctl();
	if ( sp ) { upTo( v, c, sp ); c.throttle = 0.3; }
	c.hopGo = true;
	let top = 0, rollSum = 0, lastRoll = null, t = 0, landed = - 1, vyLand = 0, minUp = 1, both = 0, nL = 0, nR = 0;
	const fwd = new THREE.Vector3(), left = new THREE.Vector3(), up = new THREE.Vector3();
	const y0 = v.pos.y;
	while ( t < 5 ) {

		v.update( DT, c ); t += DT;
		top = Math.max( top, v.pos.y - y0 );
		fwd.set( 0, 0, 1 ).applyQuaternion( v.quat ); left.set( 1, 0, 0 ).applyQuaternion( v.quat ); up.set( 0, 1, 0 ).applyQuaternion( v.quat );
		// roll about the length: the angle of the car's up in the plane across its nose
		const r = Math.atan2( left.y, up.y );
		if ( lastRoll !== null ) { let d = r - lastRoll; if ( d > Math.PI ) d -= 2 * Math.PI; if ( d < - Math.PI ) d += 2 * Math.PI; rollSum += d; }
		lastRoll = r;
		if ( v.hop ) { minUp = Math.min( minUp, up.y ); vyLand = v.vel.y; const C = v.jetC; if ( C[ 0 ] > 0.3 && C[ 1 ] > 0.3 ) both ++; else if ( C[ 0 ] > 0.1 ) nL ++; else if ( C[ 1 ] > 0.1 ) nR ++; }
		else if ( landed < 0 && t > 0.3 ) landed = t;

	}

	up.set( 0, 1, 0 ).applyQuaternion( v.quat );
	console.log( `jump at ${sp} km/h` );
	check( top > 4.2 && top < 6.2, `highest: ${top.toFixed( 2 )} m (5 m)` );
	check( Math.abs( Math.abs( rollSum ) - 2 * Math.PI ) < 0.5 && minUp < - 0.9, `barrel roll: ${( rollSum * 180 / Math.PI ).toFixed( 0 )} deg, upside down at the top (up.y ${minUp.toFixed( 2 )})` );
	check( landed > 1.2 && landed < 3.2, `on its wheels after ${landed.toFixed( 2 )} s` );
	check( both > 10 && nL > 10 && nR > 10, `corner thrusters: all four ${both} steps (take-off, landing), left pair ${nL}, right pair ${nR} (the roll and its stop)` );
	check( vyLand > - 3.5, `touch-down speed ${( - vyLand ).toFixed( 1 )} m/s down (thrusters aim for 1.6)` );
	check( up.y > 0.97 && v.wheels.every( w => w.contact ), `upright on four wheels after: up.y ${up.y.toFixed( 3 )}` );
	if ( sp ) check( kmh( v ) > 60, `drives on at ${kmh( v ).toFixed( 0 )} km/h` );

}

if ( fail ) { console.log( `\n${fail} failed` ); process.exit( 1 ); }
console.log( '\njets ok' );
