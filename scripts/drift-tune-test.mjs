// Drift tuning check (18 Dec 2026): node scripts/drift-tune-test.mjs [carId,...] ['{"hold":0.3,...}']
// Keys, arcade model: 80 km/h, key + handbrake for 0.5 s, handbrake off and flat on the throttle; then the key (a) let go,
// (b) held into the turn. Prints the slide angle every 0.5 s with the stock values and with the tune given.
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../src/vehicle.js';
import { loadJolt, JoltSim } from '../src/jolt-vehicle.js';
import { driftTune, DRIFT0 } from '../src/drive.js';
await loadJolt();
const world = { ground: () => 0, height: () => 0, groundNormal: ( x, z, y, o ) => o.set( 0, 1, 0 ), surface: () => 1, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, closest: () => null };
const DT = 1 / 60, sim = new JoltSim( null );
const ctl = () => ( { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: false } );
const mk = id => { const v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( CAR_SPECS.find( c => c.id === id ) ); v.setAssist( { ...DEFAULT_AID, box: 'auto' } ); v.place( 0, 0, 0 ); for ( let i = 0; i < 90; i ++ ) v.update( DT, ctl() ); return v; };
const kmh = v => v.speed * 3.6, ang = v => v.slide * 180 / Math.PI;
const ids = ( process.argv[ 2 ] || 'coupe,m3e36,supra,evo,golf2' ).split( ',' ), tune = process.argv[ 3 ] ? JSON.parse( process.argv[ 3 ] ) : null;
function run( id, held ) {

	const v = mk( id ), c = ctl(); let t = 0; c.throttle = 1; while ( kmh( v ) < 80 && t < 40 ) { v.update( DT, c ); t += DT; }
	const out = []; let n = 0;
	for ( t = 0; t < 4.001; t += DT ) {

		if ( t < 0.5 ) { c.handbrake = true; c.steer = 1; c.throttle = 0; } else { c.handbrake = false; c.throttle = 1; c.steer = held ? 1 : 0; }
		v.update( DT, c );
		if ( t >= n * 0.5 ) { out.push( Math.abs( ang( v ) ).toFixed( 0 ).padStart( 3 ) ); n ++; }

	}

	return out.join( ' ' ) + `  ${kmh( v ).toFixed( 0 )} km/h`;

}

for ( const [ name, T ] of [ [ 'stock', DRIFT0 ], ...( tune ? [ [ 'tune ', { ...DRIFT0, ...tune } ] ] : [] ) ] ) {

	driftTune( T );
	for ( const id of ids ) for ( const held of [ false, true ] ) console.log( `${name} ${id.padEnd( 7 )} ${held ? 'key held' : 'key off '} | ${run( id, held )}` );

}

process.exit( 0 );
