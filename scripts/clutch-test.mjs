// The clutch is out: the throttle moves nothing (Martin, 25 Dec 2026: clutch held, throttle flat and full lock turned the car
// round on the spot with its wheels still). node scripts/clutch-test.mjs [carId]  (exits 1 on a miss)
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null ), DEG = 180 / Math.PI;
const ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true } );
function turned( id, held ) {

	const v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim;
	v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...DEFAULT_AID, box: 'auto' } ); v.place( 0, 0, 0 );
	for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl() );
	const c = { ...ctl(), throttle: 1, steer: 1, ...held };
	let y = 0; for ( let t = 0; t < 4; t += DT ) { v.update( DT, c ); y += v.angVel.y * DT; }
	return Math.abs( y * DEG );

}

let fail = 0;
for ( const s of CAR_SPECS ) {

	if ( process.argv[ 2 ] && s.id !== process.argv[ 2 ] ) continue;
	const out = [ [ 'clutch', { clutch: true } ], [ 'brake + throttle', { brake: 1 } ] ];
	if ( s.drive !== 'awd' ) out.push( [ 'handbrake', { handbrake: true } ] ); // (four-wheel drive: the front wheels keep driving)
	const r = out.map( ( [ n, h ] ) => [ n, turned( s.id, h ) ] ), go = turned( s.id, {} );
	const ok = r.every( x => x[ 1 ] < 2 ) && ( s.drive !== 'rwd' || s.wheelie || go > ( s.id === 'vandura' || s.tall ? 20 : 150 ) ); // and a donut is still one on the tyres alone
	console.log( `${ok ? '  ok  ' : '  FAIL'} ${s.id.padEnd( 10 )} full lock, throttle flat, 4 s: ${r.map( x => `${x[ 0 ]} ${x[ 1 ].toFixed( 0 )} deg` ).join( ', ' )}; driving ${go.toFixed( 0 )} deg` );
	if ( ! ok ) fail ++;

}

console.log( fail ? `\n${fail} FAILED` : '\nall ok' );
process.exit( fail ? 1 : 0 );
