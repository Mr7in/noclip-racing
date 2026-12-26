// T1's drums and bridges driven INTO their walls with the game's own physics (Martin, 26 Dec 2026: "the car hits the edge and goes on its side; it should
// be like driving into a wall"). From many places on both spirals, at 6..20 m/s and 10..80 degrees, throttle held: the car has to stay on its wheels.
//   node scripts/t1/ram.mjs [car ...]     V=1 lists every bad run
import { readFileSync } from 'fs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Vehicle, CAR_SPECS, DEFAULT_AID } from '../../src/vehicle.js';
import { loadJolt, JoltSim } from '../../src/jolt-vehicle.js';
import { groundUp } from '../../src/road-profile.js';
import * as T1 from '../../src/t1-plan.js';
import { t1Extras } from '../../src/t1.js';
const fake = () => new Proxy( {}, { get: ( t, k ) => k === 'measureText' ? () => ( { width: 10 } ) : k === 'createLinearGradient' ? () => ( { addColorStop() {} } ) : () => {} } );
globalThis.document = { createElement: () => ( { width: 1, height: 1, getContext: fake } ) };
const read = f => readFileSync( new URL( '../../src/' + f, import.meta.url ), 'utf8' ), strip = s => s.replace( /^import .*$/mg, '' ).replace( /^export \{.*\} from .*$/mg, '' ).replace( /^export /mg, '' );
const json = f => JSON.parse( read( f ) );
const KIT = new Function( 'THREE', 'buildCloth', strip( read( 'mall-kit.js' ) ) + '\nreturn { mallFacade, lift };' )( THREE, () => new THREE.Mesh() );
const Malls = new Function( 'THREE', 'DATA', 'DECK', 'KR', 'UL', 'RO', 'MU', 'kristiineExtras', 'mallFacade', 'lift', 'mergeGeometries', 'MeshBVH', 'stagger', 'nextIdle', 'T1_SITE', 'T1_CUTS', 'Helix', 't1Extras', 'STORES', 'LOTS', 'const staggerAdds = g => g;\n' + strip( read( 'malls-rules.js' ) ) + '\n' + strip( read( 'malls.js' ) ) + '\nreturn Malls;' )(
	THREE, json( 'malls-data.json' ), json( 'airport-deck.json' ), json( 'kristiine-data.json' ), json( 'ulemiste-data.json' ), json( 'rocca-data.json' ), json( 'mustika-data.json' ), null, KIT.mallFacade, KIT.lift, mergeGeometries, MeshBVH, () => {}, () => Promise.resolve(), T1.T1_SITE, T1.T1_CUTS, T1.Helix, t1Extras, [], [] );
const flat = x => x < 3050 ? T1.GW : T1.GE;
const world = { ground: flat, height: flat, smoothAt: flat, surface: () => 1, closest: () => null, raycast: () => null, treesNear: ( x, z, r, o ) => { o.length = 0; return o; }, inBush: () => 0, setMask() {},
	groundNormal( x, z, r, o ) { return o.set( ...groundUp( ( a, b ) => this.ground( a, b, r ), ( a, y, b ) => !! this.closest( new THREE.Vector3( a, y, b ), 1.1 ), x, z, [] ) ).normalize(); } }; // as world.js
const M = new Malls( world, { add() {} } ); M.sites = M.sites.filter( s => s.d.t1 ); await M.build( M.sites[ 0 ] );
await loadJolt();
const sim = new JoltSim( null ), DT = 1 / 60, { f, ring, DRUMS, Helix, LEVELS } = T1;
const only = process.env.TURN ? process.env.TURN.split( ',' ).map( Number ) : [ - 80, - 45, - 25, - 10, 0, 10, 25, 45, 80 ];
const cars = process.argv.slice( 2 ), list = cars.length ? cars : [ 'coupe', 'rally' ].filter( id => CAR_SPECS.some( c => c.id === id ) );
// the starts: [ name, x, z, y, yaw of the lane ]
const S = [];
for ( const D of DRUMS ) { const H = new Helix( D ), K = D.knots, a0 = K[ 0 ][ 0 ] + 380, a1 = K[ K.length - 1 ][ 0 ] - 40;
	for ( let a = a0; a < a1; a += ( process.env.STEP | 0 ) || 97 ) { const p = f( ...ring( D, 7.2, a ) ), q = f( ...ring( D, 7.2, a + 1 ) ); S.push( [ `${D.id} ${a.toFixed( 0 )}`, ...p, H.yAt( a ), Math.atan2( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), D ] ); } }
for ( const L of LEVELS ) { const p = f( 25, 3 ), q = f( 26, 3 ); S.push( [ 'bridge ' + L[ 0 ], ...p, L[ 2 ], Math.atan2( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), null ] ); }
let bad = 0;
for ( const id of list ) {

	const spec = CAR_SPECS.find( c => c.id === id ), v = new Vehicle( world ); v.model = 'arcade'; sim.v = v; sim.built = null; v.sim = sim; v.setSpec( spec ); v.setAssist( DEFAULT_AID );
	let n = 0, over = 0, side = 0, fell = 0, worst = 0, stuck = 0;
	for ( const [ name, x, z, y, lane, D ] of S ) for ( const back of [ 0, Math.PI ] ) for ( const turn of only ) for ( const sp of [ 6, 12, 20 ] ) {

		const yaw = lane + back + turn * Math.PI / 180, up = new THREE.Vector3(); v.place( x, z, yaw, y + 0.5 );
		for ( let i = 0; i < 40; i ++ ) v.update( DT, { throttle: 0, brake: 1, steer: 0, handbrake: true, analog: true } );
		v.vel.set( Math.sin( yaw ) * sp, 0, Math.cos( yaw ) * sp );
		let tilt = 0, at = '', lie = 0;
		for ( let i = 0; i < 180; i ++ ) {

			v.update( DT, { throttle: 0.7, brake: 0, steer: 0, handbrake: false, analog: true } ); up.set( 0, 1, 0 ).applyQuaternion( v.quat );
			const t = Math.acos( Math.min( 1, up.y ) ) * 57.3; if ( t > tilt ) { tilt = t; at = [ ( i * DT ).toFixed( 2 ), v.pos.x.toFixed( 1 ), v.pos.y.toFixed( 1 ), v.pos.z.toFixed( 1 ) ].join( ' ' ); } if ( t > 50 ) lie ++;

		}
		n ++; worst = Math.max( worst, tilt ); if ( tilt > 30 ) over ++; if ( lie ) side ++;
		const out = D && Math.hypot( v.pos.x - f( ...D.c )[ 0 ], v.pos.z - f( ...D.c )[ 1 ] ) > 10 && v.pos.y < 45 && y > 47; if ( out ) fell ++;
		if ( ( tilt > 30 || out ) && process.env.V ) console.log( `  ${id} ${name} ${back ? 'back' : 'fwd'} ${turn} deg ${sp} m/s: tilt ${tilt.toFixed( 0 )} at ${at}${out ? ' OUT' : ''}` );

	}
	bad += over + fell > n * 0.002;
	console.log( `${over + fell > n * 0.002 ? 'FAIL' : 'ok  '} ${id}: ${n} runs, ${over} over 30 deg, ${side} on the side, ${fell} through the wall, worst ${worst.toFixed( 0 )} deg` );

}
process.exit( bad ? 1 : 0 );
