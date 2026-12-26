// The fire engine's water and height (src/tank.js, drive.js): it goes over in a bend taken too fast, stands in one taken calmly, and
// comes back onto its wheels.   node scripts/tank-test.mjs [v]   (in npm test)
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
import { tankReset, tankStep, G } from '../src/tank.js';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null ), V = process.argv[ 2 ] === 'v';
const ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true } );
const tilt = v => Math.acos( Math.min( 1, new THREE.Vector3( 0, 1, 0 ).applyQuaternion( v.quat ).y ) ) * 57.3;
function mk( id ) { const v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...DEFAULT_AID } ); v.place( 0, 0, 0 ); for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl() ); return v; }
// a bend: up to `kmh`, then the stick at `st` for `s` seconds, holding speed; back: the most it leant, the most g, whether it went over
function bend( id, kmh, st, s = 4, swerve = 0 ) {

	const v = mk( id ), c = ctl(); let t = 0;
	c.throttle = 1; while ( v.speed * 3.6 < kmh && t < 60 ) { v.update( DT, c ); t += DT; }
	const t0 = t; let most = 0, g = 0, risk = 0, th = 0;
	for ( t = 0; t < s; t += DT ) {

		c.throttle = v.speed * 3.6 < kmh ? 0.5 : 0.1; c.steer = swerve && t < swerve ? - st : st;
		v.update( DT, c ); v.collide();
		const a = tilt( v ); most = Math.max( most, a ); if ( a < 25 ) g = Math.max( g, Math.abs( v.angVel.y * v.speed ) / G );
		risk = Math.max( risk, v.tank.risk ); th = Math.max( th, Math.abs( v.tank.th ) );

	}
	let back = - 1; if ( most > 60 ) { c.throttle = 0; c.steer = 0; c.brake = 0; for ( t = 0; t < 14; t += DT ) { v.update( DT, c ); v.collide(); if ( tilt( v ) < 12 && v.wheels.every( w => w.contact ) ) { back = t; break; } } }
	return { kmh, st, swerve, up: + t0.toFixed( 1 ), tilt: Math.round( most ), g: + g.toFixed( 2 ), risk: + risk.toFixed( 2 ), th: + th.toFixed( 2 ), over: most > 60, back: + back.toFixed( 1 ) };

}
// the water alone: a steady 0.4 g sends it past where it settles, then it settles
{ const s = tankReset(), T = CAR_SPECS.find( c => c.id === 'scania' ).tall; let p = 0; for ( let i = 0; i < 120 * 20; i ++ ) { tankStep( s, T, 1 / 120, 0.4 * G, G, 0 ); p = Math.max( p, s.th ); } assert( p > Math.atan( 0.4 ) * 1.4 && Math.abs( s.th - Math.atan( 0.4 ) ) < 0.03, `slosh ${p} ${s.th}` ); }
if ( V ) for ( const id of [ 'scania', 'sprinter' ] ) for ( const k of [ 30, 45, 60, 80, 95 ] ) for ( const [ st, sw ] of [ [ 0.3, 0 ], [ 0.6, 0 ], [ 1, 0 ], [ 1, 0.9 ] ] ) console.log( id, JSON.stringify( bend( id, k, st, 4, sw ) ) );
// calm driving never tips it, a bend at the city's limit is fine with half the stick, a fast one with a held stick puts it over and it comes back
const calm = [ [ 30, 0.6 ], [ 30, 1 ], [ 45, 0.3 ] ].map( ( [ k, s ] ) => bend( 'scania', k, s ) ), fast = [ [ 80, 0.6 ], [ 95, 0.6 ], [ 80, 0.3 ] ].map( ( [ k, s ] ) => bend( 'scania', k, s ) );
assert( calm.every( b => ! b.over && b.tilt < 12 ), 'calm ' + JSON.stringify( calm ) );
assert( fast.filter( b => b.over ).length >= 2 && fast.every( b => ! b.over || b.back > 0 ), 'fast ' + JSON.stringify( fast ) );
// let go of the stick when it starts to go (risk over 0.9) and it comes down again
{ const v = mk( 'scania' ), c = ctl(); let t = 0, most = 0; c.throttle = 1; while ( v.speed * 3.6 < 60 && t < 60 ) { v.update( DT, c ); t += DT; } let let0 = false; for ( t = 0; t < 6; t += DT ) { if ( v.tank.risk > 0.9 ) let0 = true; c.throttle = 0; c.steer = let0 ? 0 : 0.6; v.update( DT, c ); v.collide(); most = Math.max( most, tilt( v ) ); } assert( let0 && most < 40, 'saved ' + most ); }
// the van only leans
for ( const k of [ 45, 80 ] ) { const b = bend( 'sprinter', k, 0.6 ); assert( ! b.over && b.tilt < 15, 'van ' + JSON.stringify( b ) ); }
console.log( 'tank ok', JSON.stringify( calm.map( b => b.tilt ) ), JSON.stringify( fast.map( b => [ b.tilt, b.back ] ) ) );
