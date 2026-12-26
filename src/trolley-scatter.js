import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stagger } from './reveal.js';

// Loose shopping trolleys and the pieces of a broken trolley shelter (Martin, 24 Dec 2026: "one must be able to drive through the shelters, so
// that the trolleys fly apart"). Like the tyres of tyrescatter.js: two shared InstancedMeshes for the whole game, only what still moves is
// stepped, nothing is sent to the card on a frame where nothing moved. A trolley that lands on its wheels rolls on; the car
// kicks the ones that lie about, too. Both meshes are drawn only near a shelter (`showLoose`, malls.js).

const G = 9.81, UP = new THREE.Vector3( 0, 1, 0 );
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color(), _one = new THREE.Vector3( 1, 1, 1 );
const ZERO = new THREE.Matrix4().makeScale( 0, 0, 0 );

// one trolley, its middle at 0, the handle at +z; attribute `aT` 1 = takes the chain's colour (the handle)
export const CART = { w: 0.29, h: 0.51, l: 0.47 };
function cartGeo() {

	const parts = [], box = ( w, h, d, x, y, z, c, t = 0 ) => {

		const g = new THREE.BoxGeometry( w, h, d ); g.translate( x, y - CART.h, z ); g.deleteAttribute( 'uv' );
		const n = g.attributes.position.count, C = new Float32Array( n * 3 ), T = new Float32Array( n ).fill( t ); _c.set( c ); for ( let i = 0; i < n; i ++ ) _c.toArray( C, i * 3 );
		g.setAttribute( 'color', new THREE.BufferAttribute( C, 3 ) ); g.setAttribute( 'aT', new THREE.BufferAttribute( T, 1 ) ); parts.push( g );

	};
	for ( const s of [ - 1, 1 ] ) { box( 0.02, 0.42, 0.84, s * 0.25, 0.72, - 0.03, '#a9afb4' ); box( 0.04, 0.05, 0.8, s * 0.24, 0.13, - 0.02, '#4b4f53' ); box( 0.035, 0.42, 0.035, s * 0.24, 0.33, 0.33, '#8d9398' ); }
	box( 0.5, 0.02, 0.84, 0, 0.51, - 0.03, '#7f858a' ); box( 0.5, 0.36, 0.02, 0, 0.7, - 0.44, '#b9bec2' ); box( 0.5, 0.42, 0.02, 0, 0.72, 0.38, '#b9bec2' );
	box( 0.58, 0.05, 0.05, 0, 0.99, 0.44, '#ffffff', 1 );
	for ( const s of [ - 1, 1 ] ) for ( const z of [ - 0.36, 0.34 ] ) box( 0.04, 0.11, 0.11, s * 0.24, 0.055, z, '#26282a' );
	return mergeGeometries( parts );

}

class Loose {

	// carts: true = a trolley (its own extents, rolls on its wheels); false = boxes of any size
	constructor( geo, mat, max, carts ) {

		this.max = max; this.carts = carts; this.T = []; this.live = []; this.next = 0;
		const m = this.mesh = new THREE.InstancedMesh( geo, mat, max );
		m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.sh = 1; // moves: never in the kept shadow map
		m.setMatrixAt( 0, ZERO ); m.setColorAt( 0, _c.set( '#ffffff' ) ); m.count = 1; m.onAfterRender = () => { this.seen = true; }; // one hidden instance: the program is compiled before it is needed

	}

	put( p, q, v, w, e, color, owner ) {

		const i = this.next; this.next = ( i + 1 ) % this.max;
		const old = this.T[ i ]; if ( old && old.moving ) this.live.splice( this.live.indexOf( i ), 1 );
		this.T[ i ] = { p, q, v, w, e, owner, t: 0, moving: true }; this.live.push( i );
		this.mesh.setColorAt( i, _c.set( color ) ); this.mesh.instanceColor.needsUpdate = true;
		this.mesh.count = Math.max( this.mesh.count, i + 1 ); this.mesh.visible = true;

	}

	kick( i, vx, vy, vz, s ) {

		const t = this.T[ i ];
		t.v.set( vx, vy, vz ); t.w.set( ( Math.random() - 0.5 ) * s, ( Math.random() - 0.5 ) * s, ( Math.random() - 0.5 ) * s ); t.t = 0;
		if ( ! t.moving ) { t.moving = true; this.live.push( i ); }

	}

	drop( owner ) {

		this.T.forEach( ( t, i ) => {

			if ( ! t || t.owner !== owner ) return;
			if ( t.moving ) this.live.splice( this.live.indexOf( i ), 1 );
			this.T[ i ] = null; this.mesh.setMatrixAt( i, ZERO ); this.mesh.instanceMatrix.needsUpdate = true;

		} );

	}

	tick( dt, ground ) {

		if ( ! this.live.length ) return;
		for ( let j = this.live.length - 1; j >= 0; j -- ) {

			const i = this.live[ j ], t = this.T[ i ], { p, v, w, q, e } = t;
			t.t += dt; v.y -= G * dt; p.addScaledVector( v, dt );
			const wl = w.length(); if ( wl > 1e-3 ) { _q.setFromAxisAngle( _a.copy( w ).divideScalar( wl ), wl * dt ); q.premultiply( _q ).normalize(); }
			// how far its lowest corner is under its middle: the world's up in its own frame
			_a.copy( UP ).applyQuaternion( _qi.copy( q ).invert() );
			const r = Math.abs( _a.x ) * e[ 0 ] + Math.abs( _a.y ) * e[ 1 ] + Math.abs( _a.z ) * e[ 2 ], g = ground( p.x, p.z, p.y + 0.5 );
			if ( p.y - r <= g + 0.01 ) {

				p.y = g + r;
				if ( v.y < - 1.2 ) { v.y *= - 0.3; v.x *= 0.8; v.z *= 0.8; w.multiplyScalar( 0.6 ); } else v.y = 0;
				// over onto the nearest of its six sides
				const ax = Math.abs( _a.x ), ay = Math.abs( _a.y ), az = Math.abs( _a.z );
				if ( ay >= ax && ay >= az ) _b.set( 0, Math.sign( _a.y ), 0 ); else if ( ax >= az ) _b.set( Math.sign( _a.x ), 0, 0 ); else _b.set( 0, 0, Math.sign( _a.z ) );
				const wheels = this.carts && _b.y > 0;
				_b.applyQuaternion( q ); _q.setFromUnitVectors( _b, UP );
				q.premultiply( _qi.identity().slerp( _q, Math.min( 1, dt * 9 ) ) );
				w.multiplyScalar( Math.max( 0, 1 - dt * 5 ) );
				const s = Math.hypot( v.x, v.z ), k = s > 1e-3 ? Math.max( 0, s - ( wheels ? 2.5 + 0.25 * s : 6 ) * dt ) / s : 0; v.x *= k; v.z *= k;
				if ( s < 0.15 && v.y === 0 && _b.y > 0.9995 || t.t > 14 ) { q.premultiply( _q ); const f = this.rest( t, _b ); p.y = g + f; t.moving = false; this.live.splice( j, 1 ); }

			}

			this.mesh.setMatrixAt( i, _m.compose( p, q, this.carts ? _one : _b.set( e[ 0 ] * 2, e[ 1 ] * 2, e[ 2 ] * 2 ) ) );

		}

		this.mesh.instanceMatrix.needsUpdate = true;

	}

	rest( t ) { _a.copy( UP ).applyQuaternion( _qi.copy( t.q ).invert() ); return Math.abs( _a.x ) * t.e[ 0 ] + Math.abs( _a.y ) * t.e[ 1 ] + Math.abs( _a.z ) * t.e[ 2 ]; }

}

let carts = null, bits = null, group = null;
export function initLoose( scene ) {

	if ( carts ) return;
	const mat = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.5, metalness: 0.2 } );
	// the instance's colour is the handle's alone
	mat.onBeforeCompile = s => { s.vertexShader = 'attribute float aT;\n' + s.vertexShader.replace( '#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n\tif ( aT < 0.5 ) vColor.rgb = color.rgb;\n#endif' ); };
	mat.customProgramCacheKey = () => 'cart';
	carts = new Loose( cartGeo(), mat, 160, true );
	bits = new Loose( new THREE.BoxGeometry( 1, 1, 1 ), new THREE.MeshStandardMaterial( { roughness: 0.5, metalness: 0.15 } ), 220, false );
	group = new THREE.Group(); group.add( carts.mesh, bits.mesh ); stagger( group ); scene.add( group );

}

// drawn once near a shelter so that the programs are ready, then only when something has broken
const WANT = new Set(); // who has something breakable near (the stores, Nõmme turg)
export function showLoose( on, who = 'malls' ) {

	if ( on ) WANT.add( who ); else WANT.delete( who );
	on = WANT.size > 0;
	if ( ! group ) return;
	group.visible = on; if ( ! on ) return;
	for ( const S of [ carts, bits ] ) S.mesh.visible = ! S.seen || S.T.some( Boolean );

}

export const dropLoose = owner => { if ( carts ) { carts.drop( owner ); bits.drop( owner ); } };
const rnd = s => ( Math.random() - 0.5 ) * s;
const speed = ( dx, dz, sp, f, side, up ) => { const s = Math.min( sp, 40 ); return new THREE.Vector3( dx * s * f - dz * side * s, up + 0.05 * s * Math.random(), dz * s * f + dx * side * s ); };

// L: [ x, y (ground), z, yaw ] of each trolley, nearest to its handle's end first
export function throwCarts( L, color, dx, dz, sp, owner ) {

	if ( carts ) for ( const [ x, y, z, yaw ] of L ) carts.put( new THREE.Vector3( x, y + CART.h, z ), new THREE.Quaternion().setFromAxisAngle( UP, yaw ), speed( dx, dz, sp, 0.4 + 0.65 * Math.random(), rnd( 0.55 ), 0.8 + 2 * Math.random() ), new THREE.Vector3( rnd( 12 ), rnd( 9 ), rnd( 12 ) ), [ CART.w, CART.h, CART.l ], color, owner );

}

// L: [ x, y, z, yaw, half sizes, colour ]
export function throwBits( L, dx, dz, sp, owner ) {

	if ( bits ) for ( const [ x, y, z, yaw, e, color ] of L ) bits.put( new THREE.Vector3( x, y, z ), new THREE.Quaternion().setFromAxisAngle( UP, yaw ), speed( dx, dz, sp, 0.25 + 0.6 * Math.random(), rnd( 0.4 ), 0.5 + 2 * Math.random() ), new THREE.Vector3( rnd( 9 ), rnd( 6 ), rnd( 9 ) ), e, color, owner );

}

// once a frame; the car pushes on what lies in its way (it loses no speed by it)
export function tickLoose( dt, car, world ) {

	if ( ! carts || ! group.visible ) return;
	dt = Math.min( dt, 0.05 );
	const sp = Math.hypot( car.vel.x, car.vel.z );
	if ( sp > 1 ) for ( const S of [ carts, bits ] ) S.T.forEach( ( t, i ) => {

		if ( ! t || t.t < 0.35 ) return;
		const x = t.p.x - car.pos.x, y = t.p.y - car.pos.y, z = t.p.z - car.pos.z; if ( x * x + z * z > 9 || Math.abs( y ) > 1.5 ) return;
		_a.set( x, y, z ).applyQuaternion( _qi.copy( car.quat ).invert() ); if ( Math.abs( _a.x ) > 1.25 || Math.abs( _a.z ) > 2.6 ) return;
		const l = Math.hypot( x, z ) || 1, f = 0.7 + 0.4 * Math.random(); S.kick( i, car.vel.x * f + x / l * 2, 0.8 + sp * 0.06 * Math.random(), car.vel.z * f + z / l * 2, 10 );

	} );
	const ground = ( x, z, y ) => world.ground( x, z, y );
	carts.tick( dt, ground ); bits.tick( dt, ground );

}
