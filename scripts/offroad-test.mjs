// The 4x4s on the detailed wheel contact (src/wheel-contact.js): node scripts/offroad-test.mjs [-v] [carId]
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
await loadJolt();
Math.random = () => 0.5;
const VERB = process.argv.includes( '-v' ), sim = new JoltSim( null ), DT = 1 / 60, bad = [];
const ids = process.argv.slice( 2 ).filter( a => a[ 0 ] !== '-' );
const mkW = ( ground, surf = () => 1, pool ) => ( { ground, height: ground, surface: surf, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null, ...( pool ? { pool } : {} ),
	groundNormal: ( x, z, y, o ) => o.set( ground( x - 1, z ) - ground( x + 1, z ), 2, ground( x, z - 1 ) - ground( x, z + 1 ) ).normalize() } );
const mk = ( id, w, bar, z = 0, yaw = 0 ) => { const v = new Vehicle( w ); sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( DEFAULT_AID ); if ( bar ) v.bar = bar; v.place( 0, z, yaw ); return v; };
const run = ( v, t, f ) => { for ( let s = 0; s < t; s += DT ) { const c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }; if ( f && f( c, s ) === false ) return s; v.update( DT, c ); } return t; };
const deg = a => a * 180 / Math.PI, up = v => 1 - 2 * ( v.quat.x ** 2 + v.quat.z ** 2 );
const ok = ( id, name, good, text ) => { if ( VERB || ! good ) console.log( `${good ? '  ok ' : 'FAIL '} ${id} ${name}: ${text}` ); if ( ! good ) bad.push( name ); };
const flat = () => 0;
for ( const { id, tyre } of CAR_SPECS.filter( c => ! c.moto ) ) { // (motorcycles: scripts/moto-test.mjs)

	if ( ! tyre || ids.length && ! ids.includes( id ) ) continue;
	const [ lo, street ] = tyre.bar; let v, t;
	// stands still, level
	v = mk( id, mkW( flat ) ); run( v, 3 ); const y3 = v.pos.y; run( v, 2 ); const F = v.sim.fine.wh.reduce( ( s, w ) => s + w.Fz, 0 );
	ok( id, 'stands', Math.abs( v.pos.y - y3 ) < 0.002 && v.vel.length() < 0.01 && Math.abs( F / ( v.mass * 9.81 ) - 1 ) < 0.03, `y ${v.pos.y.toFixed( 3 )} v ${v.vel.length().toFixed( 4 )} load ${( F / v.mass / 9.81 ).toFixed( 2 )} pen ${v.wheels.map( w => ( w.pen * 1000 ).toFixed( 0 ) )} mm print ${v.sim.fine.wh.map( w => w.print.toFixed( 2 ) )} h ${v.sim.fine.wh.map( w => w.h.toFixed( 3 ) )}` );
	v = mk( id, mkW( flat ), 1 ); run( v, 3 ); ok( id, 'soft tyre', v.wheels[ 0 ].pen > 0.03 && v.wheels[ 0 ].pen < 0.09, `1.0 bar: pressed ${( v.wheels[ 0 ].pen * 1000 ).toFixed( 0 )} mm, print ${v.sim.fine.wh[ 0 ].print.toFixed( 2 )} m` );
	// the street: 0-80, top speed, a bend, a stop
	v = mk( id, mkW( flat ) ); t = run( v, 60, c => { c.throttle = 1; return v.speed * 3.6 < 80; } ); const t80 = t; run( v, 40, c => { c.throttle = 1; } ); const top = v.speed * 3.6;
	const z0 = v.pos.z; t = run( v, 20, c => { c.brake = 1; return v.speed > 0.5; } );
	ok( id, 'street', t80 < 22 && top > 100 && up( v ) > 0.98, `0-80 ${t80.toFixed( 1 )} s, top ${top.toFixed( 0 )} km/h, stop from it ${( v.pos.z - z0 ).toFixed( 0 )} m` );
	for ( const kmh of [ 50, 80 ] ) { v = mk( id, mkW( flat ) ); run( v, 40, c => { c.throttle = 1; return v.speed * 3.6 < kmh; } ); let g = 0, r = 1; run( v, 5, c => { c.throttle = 0.4; c.steer = 1; g = Math.max( g, Math.abs( v.angVel.y * v.vel.length() ) / 9.81 ); r = Math.min( r, up( v ) ); } ); ok( id, `full lock at ${kmh}`, r > 0.85, `${g.toFixed( 2 )} g, leans ${deg( Math.acos( r ) ).toFixed( 0 )} deg` ); }
	{ const w = mkW( ( x, z ) => z > 40 && z < 60 ? 0.12 : 0 ); v = mk( id, w ); let r = 1; run( v, 14, c => { c.throttle = v.speed * 3.6 < 50 ? 1 : 0; r = Math.min( r, up( v ) ); } ); ok( id, '12 cm kerb at 50', r > 0.93, `leans ${deg( Math.acos( r ) ).toFixed( 0 )} deg` ); }
	// a rock across the way: how high a step it climbs at a crawl, by pressure
	const rock = H => ( x, z ) => z > 6 && z < 6.7 ? H * Math.sqrt( Math.max( 0, 1 - ( ( z - 6.35 ) / 0.35 ) ** 2 ) ) : 0;
	const climbs = ( H, bar, th = 0.6 ) => { v = mk( id, mkW( rock( H ), () => 10 ), bar, 6 - 1.13 - 0.55 ); let r = 1; const s = run( v, 25, c => { c.throttle = v.speed < 1 ? th : 0.1; r = Math.min( r, up( v ) ); return v.pos.z < 11; } ); return [ v.pos.z >= 11, s, r ]; };
	const best = {}; for ( const b of [ 1, street ] ) { best[ b ] = 0; for ( let H = 0.1; H < 0.62; H += 0.05 ) if ( climbs( H, b )[ 0 ] ) best[ b ] = Math.round( H * 100 ) / 100; else break; }
	ok( id, 'rock', best[ 1 ] >= 0.3 && best[ 1 ] <= 0.6 && best[ 1 ] > best[ street ], `climbs ${best[ 1 ]} m at 1.0 bar, ${best[ street ]} m at ${street} bar` );
	// a slope of loose sand: the steepest it gets up from a standstill
	const sand = a => ( x, z ) => z > 6 ? ( z - 6 ) * Math.tan( a * Math.PI / 180 ) : 0;
	const best2 = {}; for ( const b of [ 1, street ] ) { best2[ b ] = 0; for ( let a = 6; a < 40; a += 2 ) { v = mk( id, mkW( sand( a ), () => 8 ), b, 7 ); run( v, 25, c => { c.throttle = 1; return v.pos.z < 30; } ); if ( v.pos.z >= 30 ) best2[ b ] = a; else break; } }
	ok( id, 'sand slope', best2[ 1 ] >= 20 && best2[ 1 ] >= best2[ street ] + 4, `${best2[ 1 ]} deg at 1.0 bar, ${best2[ street ]} deg at ${street} bar` );
	v = mk( id, mkW( flat, () => 8 ), street ); run( v, 6, c => { c.throttle = 1; } ); ok( id, 'flat sand, street pressure', v.pos.z > 4, `${v.pos.z.toFixed( 1 )} m in 6 s, sunk ${v.sim.fine.wh.map( w => ( w.sink * 100 ).toFixed( 0 ) )} cm` );
	// crossed axles: a lump under the left front and the right rear
	{ const lump = ( x, z ) => Math.max( 0, 0.35 - Math.hypot( ( x - 0.74 ) * 0.8, ( z - 8 ) * 0.35 ), 0.35 - Math.hypot( ( x + 0.74 ) * 0.8, ( z - 5.64 ) * 0.35 ) ); v = mk( id, mkW( lump, () => 13 ), 1.2 ); let ar = 0; const s = run( v, 25, c => { c.throttle = v.speed < 1 ? 0.6 : 0.1; const h = v.sim.fine.wh; ar = Math.max( ar, Math.abs( h[ 0 ].h - h[ 1 ].h - h[ 2 ].h + h[ 3 ].h ) ); return v.pos.z < 13; } ); ok( id, 'crossed axles', v.pos.z >= 13 && ar > 0.2, `over in ${s.toFixed( 0 )} s, axles crossed by ${ar.toFixed( 2 )} m` ); }
	// stands on a slope by itself, comes down it on the engine
	v = mk( id, mkW( sand( 24 ), () => 13 ), 1.4, 12 ); run( v, 2 ); const zs = v.pos.z; run( v, 6 ); ok( id, 'holds on 24 deg', Math.abs( v.pos.z - zs ) < 0.1, `moved ${( v.pos.z - zs ).toFixed( 3 )} m in 6 s` );
	// a stump taller than the differentials stops it, a low one does not
	{ const stump = H => ( x, z ) => Math.abs( z - 6 ) < 0.2 && Math.abs( x ) < 0.45 ? H : 0; for ( const [ H, over ] of [ [ 0.15, true ], [ 0.42, false ] ] ) { v = mk( id, mkW( stump( H ), () => 13 ), 1.4 ); run( v, 14, c => { c.throttle = v.speed < 1 ? 0.4 : 0; return v.pos.z < 10; } ); ok( id, `stump ${H} m`, over === v.pos.z > 8, `at ${v.pos.z.toFixed( 1 )} m` ); } }
	// a ford 0.85 m deep: through with a snorkel, a road car's engine drowns
	{ const bed = ( x, z ) => - 0.85 * Math.max( 0, Math.min( 1, ( z - 5 ) / 4, ( 22 - z ) / 4 ) ), pool = ( x, z ) => z > 5 && z < 22 ? 0 : null; for ( const [ car, over ] of [ [ id, true ], [ 'evo', false ] ] ) { v = mk( car, mkW( bed, () => 3, pool ), 1.6 ); run( v, 25, c => { c.throttle = v.speed < 2.2 ? 0.8 : 0.2; return v.pos.z < 28; } ); ok( id, `ford, ${car}`, over ? v.pos.z >= 28 && ! v.flooded : !! v.flooded, `at ${v.pos.z.toFixed( 1 )} m, ${v.flooded ? 'engine drowned' : 'dry'}` ); } }
	// cost
	{ v = mk( id, mkW( flat ) ); run( v, 5, c => { c.throttle = 0.5; } ); const a = performance.now(); run( v, 20, c => { c.throttle = 0.5; } ); console.log( `  ${id}: ${( ( performance.now() - a ) / 2400 * 1000 ).toFixed( 0 )} us a step on a plain ground` ); }

}
console.log( bad.length ? `OFF-ROAD: ${bad.length} failed` : 'off-road: all good' );
process.exit( bad.length ? 1 : 0 );
