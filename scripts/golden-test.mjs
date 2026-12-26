// One driving model for every car (Martin, 26 Dec 2026): what is added for one kind of car must not move another by a hair.
//   node scripts/golden-test.mjs            every car drives a fixed script of inputs over made-up ground; its path must be the recorded one, bit for bit
//   node scripts/golden-test.mjs --write    record again. ONLY after a change to the handling that Martin asked for, in a commit of its own
// 40 s a car at 60 frames: full throttle, lifts, braking, steering, the handbrake, a pad for the first half and keys for the second, on
// asphalt, gravel, lawn and sand, over lumps and 4.5 cm kerbs. The hash is over position, velocity, attitude and revs of every frame.
import fs from 'fs';
import crypto from 'crypto';
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
const FILE = new URL( './golden.cars.json', import.meta.url ), WRITE = process.argv.includes( '--write' );
await loadJolt();
Math.random = () => 0.5; // (only the pops of an exhaust use it)
const ground = ( x, z ) => 0.12 * Math.sin( x * 0.31 ) * Math.cos( z * 0.23 ) + 0.05 * Math.sin( z * 1.9 + x ) + ( ( Math.floor( z / 17 ) % 3 ) === 0 ? 0.045 : 0 );
const SURF = [ 1, 1, 3, 0, 5, 1 ];
const world = { ground, height: ground, surface: ( x, z ) => SURF[ ( ( Math.floor( z / 40 ) % 6 ) + 6 ) % 6 ], treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null,
	groundNormal: ( x, z, y, o ) => o.set( ground( x - 1, z ) - ground( x + 1, z ), 2, ground( x, z - 1 ) - ground( x, z + 1 ) ).normalize() };
const sim = new JoltSim( null ), out = {};
for ( const spec of CAR_SPECS ) {

	if ( spec.tyre ) continue; // a car on the detailed wheel contact (src/wheel-contact.js) has its own test: scripts/offroad-test.mjs
	const v = new Vehicle( world ); sim.v = v; sim.built = null; v.sim = sim; v.setSpec( spec ); v.setAssist( DEFAULT_AID ); v.place( 0, 0, 0 );
	const h = crypto.createHash( 'sha1' ), f = new Float64Array( 14 );
	for ( let i = 0; i < 2400; i ++ ) {

		const s = i / 60;
		v.update( 1 / 60, { throttle: s % 7 < 5 ? 1 : 0.2, brake: s % 11 > 10 ? 1 : 0, steer: i < 1200 ? Math.sin( s * 0.9 ) * Math.sin( s * 0.37 ) : [ 0, 1, 0, - 1 ][ Math.floor( s * 1.3 ) % 4 ], handbrake: s % 13 > 12.4, analog: i < 1200 } );
		f.set( [ v.pos.x, v.pos.y, v.pos.z, v.vel.x, v.vel.y, v.vel.z, v.quat.x, v.quat.y, v.quat.z, v.quat.w, v.angVel.x, v.angVel.y, v.angVel.z, v.rpm ] ); h.update( Buffer.from( f.buffer ) );

	}
	out[ spec.id ] = [ h.digest( 'hex' ).slice( 0, 16 ), ...[ v.pos.x, v.pos.y, v.pos.z ].map( a => Math.round( a * 1000 ) / 1000 ) ];

}
if ( WRITE ) { fs.writeFileSync( FILE, '{\n' + Object.entries( out ).map( ( [ k, v ] ) => `\t${JSON.stringify( k )}: ${JSON.stringify( v )}` ).join( ',\n' ) + '\n}\n' ); console.log( `recorded ${Object.keys( out ).length} cars` ); process.exit( 0 ); }
const was = JSON.parse( fs.readFileSync( FILE ) ), bad = [];
for ( const id in was ) if ( ! out[ id ] ) bad.push( `${id}: gone` ); else if ( out[ id ][ 0 ] !== was[ id ][ 0 ] ) bad.push( `${id}: ended ${Math.hypot( out[ id ][ 1 ] - was[ id ][ 1 ], out[ id ][ 3 ] - was[ id ][ 3 ] ).toFixed( 3 )} m from the recorded place` );
for ( const id in out ) if ( ! was[ id ] ) bad.push( `${id}: new, not recorded (--write)` );
console.log( bad.length ? 'GOLDEN: the handling moved\n  ' + bad.join( '\n  ' ) : `golden: ${Object.keys( out ).length} cars drive bit for bit as recorded` );
process.exit( bad.length ? 1 : 0 );
