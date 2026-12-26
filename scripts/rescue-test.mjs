// The rescue mode's rules (src/rescue-core.js, src/siren.js): homes, callouts, the patient, the siren's figures. node scripts/rescue-test.mjs
import assert from 'node:assert/strict';
import { SITES, JOBS, HOSPITALS, hospitalFor, boardOf, randomJob, jobsOf, patientStep, patientKnock, lossS, RescueBook, STOP_R } from '../src/rescue-core.js';
import { PITCH, TONES, TONE_NAME } from '../src/siren.js';
import { RESCUE_CARS, isOpen, setRescueDone } from '../src/badges.js';
import { CAR_SPECS } from '../src/vehicle.js';
import { noPark } from '../src/nopark.js';

for ( const S of Object.values( SITES ) ) {

	assert.ok( CAR_SPECS.find( c => c.id === S.car ).tall && RESCUE_CARS[ S.car ].site === S.id, S.id + ': its vehicle' );
	const d = Math.hypot( S.gate.x - S.bay.x, S.gate.z - S.bay.z ); assert.ok( d > 3.5 && d < 8, 'the pillar stands in the next bay, not in the vehicle: ' + d );
	assert.ok( Math.hypot( S.cam[ 0 ] - S.bay.x, S.cam[ 1 ] - S.bay.z ) > 12, 'the camera is out of the way' );
	for ( const q of [ S.bay, S.gate ] ) assert.ok( noPark( [], q.x + Math.sin( q.yaw ) * 11, q.z + Math.cos( q.yaw ) * 11 ), 'no parked car before the door' );
	assert.equal( jobsOf( S.id ).length, 4 );

}
assert.equal( new Set( JOBS.map( boardOf ) ).size, JOBS.length );
for ( const j of JOBS ) { assert.match( boardOf( j ), /^resc\.[a-z0-9]{1,8}$/ ); const S = SITES[ j.site ]; const d = Math.hypot( j.x - S.bay.x, j.z - S.bay.z ); assert.ok( d > 500 && d < 7000, j.id + ' ' + d ); if ( j.site === 'med' ) assert.ok( Math.hypot( hospitalFor( j.x, j.z ).x - j.x, hospitalFor( j.x, j.z ).z - j.z ) > STOP_R * 5, 'a drive to hospital: ' + j.id ); }
assert.equal( hospitalFor( - 3000, 4000 ).id, 'perh' ); assert.equal( hospitalFor( 1000, 900 ).id, 'itk' ); assert.equal( HOSPITALS.length, 3 );
const A = [ { x: - 1415, z: 543, s: 'liiga lähedal' }, { x: 500, z: 543, s: 'paras' }, { x: 9000, z: 543, s: 'liiga kaugel' } ];
for ( let i = 0; i < 20; i ++ ) assert.equal( randomJob( 'fire', A ).street, 'paras' ); assert.equal( randomJob( 'fire', [] ), null );
// a patient: ten minutes of calm driving cost little, a minute of hard bends costs most of it, knocks hurt
let c = 100; for ( let i = 0; i < 300 * 60; i ++ ) c = patientStep( c, 1 / 60, 0.35, 0.3 ); assert.ok( c > 75, 'calm ' + c );
c = 100; for ( let i = 0; i < 10 * 60; i ++ ) c = patientStep( c, 1 / 60, 0.9, 0 ); assert.ok( c > 20 && c < 60, 'ten seconds at 0.9 g ' + c );
assert.ok( patientKnock( 100, 0.2 ) > 88 && patientKnock( 100, 1 ) === 80 && patientKnock( 3, 1 ) === 0 ); assert.equal( lossS( 100 ), 0 ); assert.equal( lossS( 0 ), 30 );
// the book and the garage
const M = new Map(), store = { get: ( k, d ) => M.has( k ) ? M.get( k ) : d, set: ( k, v ) => M.set( k, v ) }, B = new RescueBook( store ); setRescueDone( s => new RescueBook( store ).done( s ) );
assert.ok( B.find( 'fire' ) && ! B.find( 'fire' ) && ! B.found( 'med' ) ); assert.ok( ! isOpen( 'scania', 100, 100 ) ); for ( let i = 0; i < 6; i ++ ) B.add( 'fire' ); assert.ok( isOpen( 'scania', 0, 100, 1 ) && ! isOpen( 'sprinter', 100, 100 ) );
// the siren: inside the data sheet's 725..1800 Hz, the rates of the type
for ( const k of [ 'wail', 'yelp', 'prio' ] ) for ( let i = 0; i < 100; i ++ ) { const f = PITCH[ k ][ 1 ]( i / 100 ); assert.ok( f >= 724 && f <= 1800, k + ' ' + f ); }
assert.ok( PITCH.wail[ 0 ] * 60 >= 12 && PITCH.wail[ 0 ] * 60 <= 15 && PITCH.yelp[ 0 ] * 60 >= 180 && PITCH.yelp[ 0 ] * 60 <= 220 ); assert.ok( TONES.every( q => TONE_NAME[ q ] ) );
console.log( 'rescue ok' );
