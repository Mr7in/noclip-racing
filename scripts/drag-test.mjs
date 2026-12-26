// The drag race (src/drag-core.js): the strip, the lights, and that the shifting decides: every car that may race runs the 201 m in
// the game's own physics with perfect, early and late changes.   node scripts/drag-test.mjs [v]   (in npm test)
import assert from 'node:assert/strict';
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
import * as D from '../src/drag-core.js';

{ const [ x, z ] = D.at( 123, 4 ), [ s, c ] = D.sc( x, z ); assert( Math.abs( s - 123 ) < 1e-6 && Math.abs( c - 4 ) < 1e-6 ); }
assert( D.dragKeepOut( ...D.at( 150, D.LANES[ 0 ] ) ) && D.dragKeepOut( ...D.at( 150, D.LANES[ 1 ] ) ) && ! D.dragKeepOut( ...D.at( 150, - 3 ) ) && ! D.dragKeepOut( ...D.at( 150, 14 ) ) );
assert.deepEqual( [ - 1, 0, 0.6, 1.2, 1.5 ].map( t => { const l = D.lights( t ); return l.amber + ( l.green ? 'g' : '' ); } ), [ '0', '1', '2', '3', '3g' ] );

await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null ), ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true } );
// how: 'perfect' in the middle of the zone, 'early' at 78 % of the redline, 'late' 0.35 s past the zone's end
function run( spec, how ) {

	const v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( spec ); v.setAssist( { ...DEFAULT_AID, box: 'manual' } ); v.place( 0, 0, 0 );
	const c = ctl(); for ( let i = 0; i < 90; i ++ ) v.update( DT, c );
	c.throttle = 1; let d = 0, t = 0, over = 0, sag = 0, sagT = 0, sagD = 1, since = 0; const G = [];
	v.onShift = () => { const g = D.grade( spec, v.gear, v.rpm ), S = D.SAG[ g ]; G.push( g ); if ( S ) { sag = S[ 0 ]; sagD = sagT = S[ 1 ]; } else sagT = 0; return D.shiftTime( spec, g ); };
	while ( d < D.DIST && t < 60 ) {

		const [ a, b ] = D.zone( spec, v.gear ), last = v.gear >= spec.gears.length;
		sagT = Math.max( 0, sagT - DT ); c.launchBog = Math.max( sagT > 0 ? sag * sagT / sagD : 0, ! last && v.shiftT <= 0 && v.rpm > b ? D.LIMIT_CUT : 0 );
		v.update( DT, c ); d += v.speed * DT; t += DT; since += DT;
		over = v.rpm > b ? over + DT : 0;
		// (the revs flare while the clutch is out: a driver changes on the road speed, not twice in a row)
		const road = Math.abs( v.speed ) / spec.r * spec.gears[ v.gear - 1 ] * spec.final * 9.549;
		if ( last || v.shiftT > 0 || since < 0.35 ) continue;
		if ( how === 'early' ? v.rpm > spec.redline * 0.78 && road > spec.redline * 0.6 : how === 'late' ? over > 0.35 : v.rpm > ( a + b ) / 2 && road > spec.redline * 0.5 ) { v.shift( 1 ); since = 0; }

	}
	return { t: t - ( d - D.DIST ) / Math.max( 1, v.speed ), G, kmh: v.speed * 3.6 };

}
const brake = kmh => ( kmh / 3.6 ) ** 2 / 2 / 9; // metres at an easy 9 m/s2
for ( const s of CAR_SPECS ) {

	if ( ! D.canDrag( s ) ) { assert( s.ev || s.tall || s.gears.length < 2 ); continue; }
	const p = run( s, 'perfect' ), e = run( s, 'early' ), l = run( s, 'late' );
	if ( process.argv[ 2 ] ) console.log( s.id.padEnd( 10 ), p.t.toFixed( 3 ), Math.round( p.kmh ), 'early +' + ( e.t - p.t ).toFixed( 3 ), 'late +' + ( l.t - p.t ).toFixed( 3 ), p.G.join( ' ' ), '|', e.G.join( ' ' ), '|', l.G.join( ' ' ) );
	assert( p.G.length && p.G.every( g => g === 'perfect' ), s.id + ': the middle of the zone is not perfect: ' + p.G );
	assert( e.t > p.t + 0.03 && l.t > p.t + 0.03, `${s.id}: sloppy shifts cost nothing (early ${( e.t - p.t ).toFixed( 3 )}, late ${( l.t - p.t ).toFixed( 3 )})` );
	assert( p.t > 5.2 && brake( p.kmh ) < D.END - D.START - D.DIST + 70, s.id + ': no room to stop' ); // (past END the lane bends out to the street)

}
console.log( 'drag ok' );
process.exit( 0 );
