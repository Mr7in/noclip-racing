import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CARS } from '../scripts/models/parked/cars.mjs';
import { Concert, smooth } from './concert.js';

// The swing ground by the sea at the Open Air Museum (Martin, 26 Dec 2026: "a village swing, and Lil Pilla Palla singing the swing song on it; a low-key village party").
// A small concert built on the big one (src/concert.js): one song, "Kiik", round and round on the wall clock, the same second for everyone. He stands on the swing's
// boards, the swing goes one way and back in eight beats of the song and higher as it fills up. A few parked cars listen, their lamps on the beat; the horn is
// the applause; the bonfire burns. What stands still (the frame, the shelter, tables, flags, Ülendi mill) is the landmark `evmkiik` (scripts/landmarks/evm2.py).
// Layers: the swing itself on every tier; the singer from tier 2; the cars' lamps and the fire from tier 3.
export const KIIK = { x: - 5746.2, z: 22.7 };
const AX = 4.25, ARM = 3.62, G = 6.08; // the axle over the ground, the boards under the axle, the ground: evm2.py K, G, AX
const FIRE = [ - 5724.6, 6.3, 8.2 ], SEE = 420, NEAR = 170;
// the audience stands among the city's own parked cars (src/parked.js `extra`, ids from scripts/models/parked/cars.mjs: near and far models, no draw of its own): x, z, yaw, model, paint; every nose
// to the swing. On the lawn north of the path, off the path, the tables and the fire
export const AUDIENCE = [ [ - 5757.5, 9.2, 'lift_10', 5 ], [ - 5752.6, 6.6, 'saloon_10', 3 ], [ - 5747.4, 5.6, 'golfer_05', 8 ], [ - 5742.2, 6.4, 'touring_10', 0 ], [ - 5736.8, 8.4, 'estate_00', 6 ], [ - 5732.5, 26.5, 'city_90', 7 ] ]
	.map( ( [ x, z, m, p ] ) => [ x, z, Math.atan2( KIIK.x - x, KIIK.z - z ), m, p ] );

// What stops a car: [ x, z, half length, half width, the length's direction, height ]. Blocks, as at the big stage (concert.js `hook`), all higher than a bonnet:
// a low solid top pushes a car down through the ground. sh( s, t ): the shelter's own axes ( evm2.py S )
const SU = [ 0.5747, 0.8184 ], sh = ( s, t ) => [ - 5688.14 + SU[ 0 ] * s - SU[ 1 ] * t, 44.53 + SU[ 1 ] * s + SU[ 0 ] * t ];
const SOLID = [
	[ KIIK.x, KIIK.z, 2.1, 1.95, [ 1, 0 ], 5 ], // the swing and its frame
	[ ...sh( 10.85, 3.05 ), 8.6, 1.0, SU, 1.6 ], [ ...sh( 10.85, 8.55 ), 8.6, 1.0, SU, 1.6 ], [ ...sh( 23.3, 5.8 ), 2.1, 3.2, SU, 3 ], // the two rows of tables, the stage
	[ FIRE[ 0 ], FIRE[ 2 ], 1.45, 1.45, [ 1, 0 ], 1.6 ], [ - 5720.4, 9.3, 1.2, 0.2, [ 0, 1 ], 1.5 ], [ - 5728.5, 8.6, 1.2, 0.2, [ 0, 1 ], 1.5 ], // the bonfire, its benches
	[ - 5739, - 4.8, 1.1, 1.0, [ 0.423, - 0.906 ], 1.5 ], [ - 5733.4, - 2.2, 1.1, 1.0, [ 0.423, - 0.906 ], 1.5 ], [ - 5739.95, 21.85, 0.65, 0.35, [ 1, 0 ], 1.5 ], // the tables by the sea, the cake's
];

function paint( g, hex ) { const c = new THREE.Color( hex ), n = g.attributes.position.count, a = new Float32Array( n * 3 ); for ( let i = 0; i < n; i ++ ) c.toArray( a, i * 3 ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); g.deleteAttribute( 'uv' ); return g; }

export class Kiik extends Concert {

	constructor( world, scene, opt = {} ) {

		super( world, scene, { ...opt, name: 'kiik', at: [ KIIK.x, KIIK.z ], reach: { hear: 260, full: 20, k: 95, kw: 55, lp: 190, lw: 150, cheer: 70, loud: 0.75 } } );
		this.phase = 0; this.amp = 0; this.S0 = []; this.B0 = [];

	}

	// one song out of the album's show file, with a breath between two rounds
	clock() {

		const S = this.show;
		if ( S && ! this.one ) { this.one = true; const s = S.songs.find( q => q.f.endsWith( '-kiik.mp3' ) ); s.at = 0; S.songs = [ s ]; S.total = s.dur + 6; }
		return super.clock();

	}

	update( dt, x, z, o = {} ) {

		this.t += dt; this.d = Math.hypot( x - KIIK.x, z - KIIK.z );
		if ( this.d > SEE + 200 ) { this.k = 0; this.live = false; this.group.visible = false; if ( this.el && ! this.el.paused ) this.el.pause(); return; }
		this.load();
		const n = this.clock();
		this.sound( !! o.quiet );
		if ( this.d < 60 && n.on && ! o.away ) { if ( ! this.been ) { this.been = true; if ( this.on.arrive ) this.on.arrive( n.song ); } } else if ( this.d > 200 ) this.been = false;
		if ( this.state === 0 ) this.build();
		this.live = true; this.group.visible = this.d < SEE;
		if ( ! this.group.visible ) return;
		const tier = this.tier();
		if ( this.d < NEAR && tier >= 2 && ! this.artistAsked ) this.loadArtist();
		this.animate( dt, tier );

	}

	build() {

		this.state = 2;
		const W = 0x7f7464, B = 0x9b8d76, parts = [];
		const beam = ( a, b, r, c ) => { const v = new THREE.Vector3().subVectors( b, a ), g = new THREE.CylinderGeometry( r, r, v.length(), 6 ); g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( new THREE.Vector3( 0, 1, 0 ), v.clone().normalize() ) ); g.translate( ( a.x + b.x ) / 2, ( a.y + b.y ) / 2, ( a.z + b.z ) / 2 ); parts.push( paint( g, c ) ); };
		const box = ( w, h, d, x, y, z, c ) => { const g = new THREE.BoxGeometry( w, h, d ); g.translate( x, y, z ); parts.push( paint( g, c ) ); }, V = ( x, y, z ) => new THREE.Vector3( x, y, z );
		for ( const z of [ - 0.78, 0.78 ] ) {

			for ( const e of [ - 1, 1 ] ) beam( V( e * 0.1, 0.12, z ), V( e * 1.22, - ARM, z ), 0.055, W ); // two stiff poles a side, spread to the boards' ends
			beam( V( - 1.32, - ARM - 0.02, z ), V( 1.32, - ARM - 0.02, z ), 0.075, W ); // the runner the boards lie on
			beam( V( - 0.96, - ARM + 1.02, z ), V( 0.96, - ARM + 1.02, z ), 0.035, B ); // the hand rail
			const g = new THREE.TorusGeometry( 0.2, 0.05, 5, 10 ); g.translate( 0, 0, z ); parts.push( paint( g, 0x4d443a ) ); // the withe round the axle

		}

		for ( let i = 0; i < 5; i ++ ) box( 0.36, 0.05, 1.66, - 0.8 + 0.4 * i, - ARM + 0.06, 0, i % 2 ? B : 0xa69880 ); // the floor
		for ( const e of [ - 1, 1 ] ) box( 0.3, 0.05, 1.7, e * 1.14, - ARM + 0.42, 0, B ); // a seat at each end
		const m = new THREE.Mesh( mergeGeometries( parts ), new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.9 } ) ); m.castShadow = true; m.receiveShadow = true;
		const sw = this.swing = new THREE.Group(); sw.position.set( KIIK.x, G + AX, KIIK.z ); this.group.add( sw ); sw.add( m );
		this.artistIn = sw; this.artistAt = new THREE.Vector3( 0, - ARM + 0.09, 0 ); this.faceY = Math.PI; this.danceAt = 0; // he looks north, over the audience to the sea
		for ( const [ x, z, ha, hc, [ ax, az ], h ] of SOLID ) this.B0.push( { x, z, y0: G - 1.5, y1: G + h, ha, hc, r: Math.hypot( ha, hc ), ax, az, fx: - az, fz: ax } );
		const s = new THREE.BoxGeometry( 3.2, 2.2, 1.6 ); s.translate( KIIK.x, G + 1.3, KIIK.z ); this.S0.push( s ); this.setSolids();
		// the audience's lamps: white at the nose, red at the tail
		const L = [], own = []; let i = 0;
		for ( const [ x, z, yaw, id ] of AUDIENCE ) { i ++; const l = CARS.find( c => c[ 0 ] === id )[ 3 ] / 2 + 0.02, fx = Math.sin( yaw ), fz = Math.cos( yaw ), y = this.world.height( x, z ) + 0.78; for ( const e of [ 1, - 1 ] ) for ( const d of [ - 1, 1 ] ) { L.push( V( x + fx * e * l + fz * d * 0.62, y, z + fz * e * l - fx * d * 0.62 ), yaw ); own.push( ( i * 0.618 ) % 1, ( i * 0.382 + 0.1 ) % 1, e, d ); } }
		this.buildLamps( L, own );
		this.group.add( this.fire = flames() );

	}

	animate( dt, tier ) {

		const n = this.now, on = n.on && n.song, near = this.d < NEAR;
		// one swing there and back in eight beats (3.5 s, what a real swing with arms this long takes); between two rounds it nearly comes to rest
		const T = on ? 8 * 60 / n.song.bpm : 3.6;
		this.phase += dt / T;
		if ( on ) { const d = n.b / 8 - this.phase; this.phase += ( d - Math.round( d ) ) * Math.min( 1, dt * 2 ); }
		this.phase -= Math.floor( this.phase );
		this.amp += ( ( on ? 0.27 + 0.27 * n.lift : 0.05 ) - this.amp ) * Math.min( 1, dt * 0.45 );
		this.swing.rotation.z = this.amp * Math.sin( 2 * Math.PI * this.phase );
		if ( this.artist ) {

			this.artist.visible = near && tier >= 2;
			if ( this.artist.visible ) { this.perform( dt ); this.artist.rotation.z = - 0.35 * this.swing.rotation.z; this.artist.rotation.y = Math.PI + 0.35 * Math.sin( this.t * 0.23 ); if ( this.artistMat ) this.artistMat.emissiveIntensity = 0.3; } // (he stands in the trees' shade; he leans against the swing a little)

		}

		const party = near && tier >= 3;
		if ( this.lamps ) this.lamps.visible = party;
		if ( party && this.lampMat ) { const u = this.lampMat.uniforms, age = this.t - this.cheerT; u.uB.value = n.b; u.uE.value = on ? 0.35 + 0.5 * Math.max( n.bass, n.lift ) : 0; u.uF.value = age < 2.2 ? ( 1 - age / 2.2 ) * ( 0.5 + 0.5 * Math.sin( this.t * 22 ) ) : 0; }
		this.fire.visible = this.d < 260 && tier >= 3; if ( this.fire.visible ) this.fire.material.uniforms.T.value = this.t % 1000;

	}

}

// the bonfire: 32 quads that fly their own way in the vertex shader, 18 flames and 14 puffs of thin smoke
function flames() {

	const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry( 1, 1 ); g.index = q.index; g.setAttribute( 'position', q.attributes.position ); g.setAttribute( 'uv', q.attributes.uv );
	const n = 32, a = new Float32Array( n * 4 ); let r = 11; const rnd = () => ( r = ( r * 16807 ) % 2147483647 ) / 2147483647;
	for ( let i = 0; i < n; i ++ ) a.set( [ rnd(), rnd() * 2 - 1, rnd() * 2 - 1, i < 14 ? 0 : 1 ], i * 4 );
	g.setAttribute( 'sd', new THREE.InstancedBufferAttribute( a, 4 ) ); g.instanceCount = n;
	const m = new THREE.ShaderMaterial( { transparent: true, depthWrite: false, uniforms: { T: { value: 0 }, A: { value: new THREE.Vector3( ...FIRE ) } },
		vertexShader: `attribute vec4 sd; uniform float T; uniform vec3 A; varying vec2 vU; varying float vK, vL;
void main() { float l; vec3 p; vec2 s; vU = uv * 2.0 - 1.0; vK = sd.w;
	if ( sd.w > 0.5 ) { l = fract( T * ( 0.9 + 0.5 * sd.x ) + sd.x * 7.0 ); p = vec3( sd.y * 0.5 * ( 1.0 - 0.7 * l ) + 0.12 * sin( T * 7.0 + sd.x * 40.0 ) * l, 0.3 + l * 1.75, sd.z * 0.5 * ( 1.0 - 0.7 * l ) ); s = vec2( 0.62, 1.05 ) * ( 1.15 - l ); }
	else { l = fract( T * 0.11 + sd.x ); p = vec3( sd.y * 0.3 + l * l * 4.0, 1.7 + l * 8.0, sd.z * 0.3 + l * 1.4 ); s = vec2( 0.7 + l * 2.6 ); }
	vL = l; vec4 mv = viewMatrix * vec4( A + p, 1.0 ); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`,
		fragmentShader: `varying vec2 vU; varying float vK, vL;
void main() { float r = length( vU ); if ( r > 1.0 ) discard;
	if ( vK > 0.5 ) { float a = smoothstep( 1.0, 0.15, r ) * ( 1.0 - vL * vL ); vec3 c = mix( vec3( 2.6, 1.35, 0.32 ), vec3( 1.5, 0.26, 0.03 ), smoothstep( 0.0, 0.85, vL + r * 0.4 ) ); gl_FragColor = vec4( c, a * 0.75 ); }
	else { float q = 1.0 - r * r, a = q * q * smoothstep( 0.0, 0.12, vL ) * ( 1.0 - vL ) * 0.3; gl_FragColor = vec4( vec3( 0.42, 0.43, 0.45 ), a ); }
	#include <colorspace_fragment>
}` } );
	const o = new THREE.Mesh( g, m ); o.frustumCulled = false; o.renderOrder = 6; o.userData.sh = 1; return o;

}
