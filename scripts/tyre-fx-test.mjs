// Tyre marks, smoke and squeal only from a tyre that really slides (23 Dec 2026): node scripts/tyre-fx-test.mjs [carId,...] [-v]
// Drives the default model and aids on flat asphalt and reads src/tyre-fx.js for every wheel. Ordinary driving (town
// corners on full lock, a lane change, a normal start, braking short of the limit) must draw nothing, smoke nothing and
// stay silent; real slides (handbrake turn, a wheel spinning on the spot, a drift, full braking without ABS) must do all.
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
import { tyreFx } from '../src/tyre-fx.js';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null ), V = process.argv.includes( '-v' );
const ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: false } );
const mk = ( id, aid ) => { const v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...DEFAULT_AID, box: 'auto', ...aid } ); v.place( 0, 0, 0 ); for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl() ); return v; };
const kmh = v => v.speed * 3.6;
const upTo = ( v, c, k ) => { let t = 0; c.throttle = 1; while ( kmh( v ) < k && t < 40 ) { v.update( DT, c ); t += DT; } c.throttle = 0; };
const out = {}; let bad = 0;
// want: 'none' = nothing at all; 'all' = marks, squeal and smoke; 'marks' = marks and squeal (smoke free)
function run( id, name, want, pre, f, T = 3, aid, from = 0 ) {

	const v = mk( id, aid ), c = ctl(); if ( pre ) { upTo( v, c, pre ); for ( let i = 0; i < 40; i ++ ) v.update( DT, c ); } // (the run-up's own wheelspin has settled)
	let mark = 0, smoke = 0, sq = 0, rub = 0, markT = 0, sqT = 0, n = 0;
	for ( let t = 0; t < T; t += DT ) {

		if ( f( t, c, v ) === false ) break; v.update( DT, c ); if ( t < from ) continue;
		let fm = 0, fs = 0;
		for ( const w of v.wheels ) { if ( ! w.contact ) continue; tyreFx( w, out ); fm = Math.max( fm, out.mark ); fs = Math.max( fs, out.squeal ); smoke = Math.max( smoke, out.smoke ); rub = Math.max( rub, out.rub ); }
		mark = Math.max( mark, fm ); sq = Math.max( sq, fs ); n ++; if ( fm > 0 ) markT ++; if ( fs > 0.06 ) sqT ++;

	}

	const mp = markT / n, sp = sqT / n;
	const ok = want === 'none' ? mp < 0.03 && sp < 0.03 && smoke === 0 : mark > 0.5 && sq > 0.5 && ( want !== 'all' || smoke > 0.15 );
	if ( ! ok ) bad ++;
	if ( ! ok || V ) console.log( `  ${ok ? 'ok  ' : 'FAIL'} ${id.padEnd( 9 )} ${name.padEnd( 38 )} wants ${want.padEnd( 5 )} rub ${rub.toFixed( 1 ).padStart( 4 )} m/s, marks ${( 100 * mp ).toFixed( 0 ).padStart( 3 )} % of the time (max ${mark.toFixed( 2 )}), squeal ${( 100 * sp ).toFixed( 0 ).padStart( 3 )} % (max ${sq.toFixed( 2 )}), smoke max ${smoke.toFixed( 2 )}` );

}

const hold = ( k, s ) => ( t, c, v ) => { c.steer = Math.min( 1, t * 2.5 ) * s; c.throttle = kmh( v ) < k ? 0.5 : 0.1; };
const ids = ( process.argv[ 2 ] && process.argv[ 2 ] !== '-v' ? process.argv[ 2 ] : 'coupe,touring,rally,m5e39' ).split( ',' );
for ( const id of ids ) {

	const rwd = CAR_SPECS.find( c => c.id === id ).drive === 'rwd';
	run( id, 'full lock at 15 km/h', 'none', 15, hold( 15, 1 ) );
	run( id, 'full lock at 25 km/h', 'none', 25, hold( 25, 1 ) );
	run( id, 'half lock at 40 km/h', 'none', 40, hold( 40, 0.5 ) );
	run( id, 'a bend at 80 km/h, stick 0.2', 'none', 80, hold( 80, 0.2 ) );
	run( id, 'lane change at 100 km/h', 'none', 100, ( t, c ) => { c.steer = t < 0.5 ? 0.2 : t < 1 ? - 0.2 : 0; c.throttle = 0.3; } );
	run( id, 'a start on 40 % throttle', 'none', 0, ( t, c ) => { c.throttle = 0.4; }, 4 );
	run( id, 'braking 50 % from 100 km/h', 'none', 100, ( t, c, v ) => { c.brake = 0.5; return kmh( v ) > 8; }, 4 );
	run( id, 'cruising at 150 km/h', 'none', 150, ( t, c ) => { c.throttle = 0.4; } );
	run( id, 'handbrake turn from 70 km/h', 'all', 70, ( t, c ) => { c.handbrake = t < 0.6; c.steer = 1; c.throttle = t < 0.6 ? 0 : 0.8; } );
	const sp = CAR_SPECS.find( c => c.id === id ); // (four-wheel drive's coupled axles and cars pressed down by fans or wings do not lock from 100 km/h)
	if ( sp.drive !== 'awd' && ! sp.fans && id !== 'f108' ) run( id, 'full braking from 100 km/h, no ABS', 'all', 100, ( t, c, v ) => { c.brake = 1; return kmh( v ) > 30; }, 4, { abs: false } );
	if ( rwd ) run( id, 'full lock and full throttle from rest', 'marks', 0, ( t, c ) => { c.steer = 1; c.throttle = 1; }, 3 );

}

console.log( bad ? `tyre-fx: ${bad} FAILED` : 'tyre-fx: all ok' );
process.exit( bad ? 1 : 0 );
