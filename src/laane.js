import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshBVH } from 'three-mesh-bvh';
import { HAZE, Mass, lift } from './pakri.js';
import { stagger } from './reveal.js';

// Landmarks of the west built by hand (Martin, 20 Dec 2026): Keila church, whose tower is seen from far along the highway; the An-12 that
// stands in the clearing by Keila, its ramp down and a part crate in its hold (src/crates.js); the wooden footbridge over the Vääna river at
// Vääna-Jõesuu beach (a car gets to it, not over it). Notes: .claude/rules/places/laane.md
const DIR = v => { const l = Math.hypot( ...v ); return [ v[ 0 ] / l, v[ 1 ] / l ]; };
const ring = ( O, u, a0, a1, v0, v1 ) => [ [ a0, v0 ], [ a1, v0 ], [ a1, v1 ], [ a0, v1 ] ].map( ( [ a, v ] ) => [ O[ 0 ] + u[ 0 ] * a - u[ 1 ] * v, O[ 1 ] + u[ 1 ] * a + u[ 0 ] * v ] );

// ---------- Keila church: origin the middle of the tower's west face, a along the church eastwards, v to the south ----------
const CH = { o: [ - 17551, 14519.1 ], u: DIR( [ 1, 0.03 ] ), y: 35.9 };
// ---------- the An-12: middle of the aircraft, its nose's direction, the ground ----------
export const AN = { x: - 18874.6, z: 12977.4, n: DIR( [ - 0.855, - 0.52 ] ), y: 26.03 };
const HOLD = { w: 1.5, floor: 1.28, top: 3.95, z0: - 3.6, z1: 9, foot: - 9.4 }; // the hold in the model's frame, the ramp's foot
const anAt = ( x, z ) => { const dx = x - AN.x, dz = z - AN.z; return [ dx * AN.n[ 1 ] - dz * AN.n[ 0 ], dx * AN.n[ 0 ] + dz * AN.n[ 1 ] ]; }; // -> [ lx, lz ]
const anTo = ( lx, lz ) => [ AN.x + lx * AN.n[ 1 ] + lz * AN.n[ 0 ], AN.z - lx * AN.n[ 0 ] + lz * AN.n[ 1 ] ];
// ---------- the footbridge: from the pine wood's side to the beach ----------
const BR = { a: [ - 22489.4, 1397.6 ], b: [ - 22508.4, 1360.6 ], ya: 2.2, yb: 1.75, top: 2.55 };
const bu = DIR( [ BR.b[ 0 ] - BR.a[ 0 ], BR.b[ 1 ] - BR.a[ 1 ] ] ), bl = Math.hypot( BR.b[ 0 ] - BR.a[ 0 ], BR.b[ 1 ] - BR.a[ 1 ] );

export const deckGone = P => P.every( ( v, i ) => i % 3 === 2 || ( i % 3 ? Math.abs( v - 1379 ) < 24 : Math.abs( v + 22499 ) < 16 ) ); // the map's concrete deck there (main.js: roads.js DROP_DECKS)
// the map's own church block goes (src/passages.js boxes)
export const CUTS = [ ring( CH.o, CH.u, - 1.2, 10, - 8, 8.4 ), ring( CH.o, CH.u, 7, 39.5, - 11, 10.6 ), ring( CH.o, CH.u, 37, 56, - 13.5, 10.6 ) ].map( h => [ 'P', 1000, ...h.flat().map( v => + v.toFixed( 2 ) ) ] );
// no trees, lamps or map fences in the church, round the aircraft (and on the way in from the yard), on the bridge and the way to it
const seg = ( x, z, ax, az, bx, bz ) => { const dx = bx - ax, dz = bz - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) ); return Math.hypot( ax + dx * t - x, az + dz * t - z ); };
export const clearAt = ( x, z ) => {

	if ( x > - 17000 || x < - 22560 ) return false;
	if ( x > - 17600 ) { const dx = x - CH.o[ 0 ], dz = z - CH.o[ 1 ], a = dx * CH.u[ 0 ] + dz * CH.u[ 1 ], v = - dx * CH.u[ 1 ] + dz * CH.u[ 0 ]; return a > - 3 && a < 55 && Math.abs( v ) < 13; }
	if ( x > - 18950 && x < - 18830 && z > 12940 && z < 13020 ) { const [ lx, lz ] = anAt( x, z ); return Math.abs( lz ) < 23 && Math.abs( lx ) < 22 || seg( x, z, - 18893, 13012, - 18862, 12997 ) < 5; }
	if ( x < - 22420 && z > 1340 && z < 1445 ) return seg( x, z, ...BR.a, ...BR.b ) < 4 || seg( x, z, - 22435, 1432, - 22474, 1414 ) < 4.5 || seg( x, z, - 22474, 1414, ...BR.a ) < 4.5;
	return false;

};

// materials: landmark haze where asked, a little light on the shaded side, weathered plaster by place (no texture to load)
const NOISE = `
float lnH( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float lnN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( lnH( i ), lnH( i + vec2( 1, 0 ) ), f.x ), mix( lnH( i + vec2( 0, 1 ) ), lnH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
varying vec3 vLn;`;
const mat = ( o, { foot = 0, light = 0.24, worn = 0 } = {} ) => {

	const m = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, ...o } );
	m.onBeforeCompile = s => {

		lift( s, light );
		if ( foot && typeof THREE.ShaderChunk.fog_fragment === 'string' && THREE.ShaderChunk.fog_fragment.includes( 'aerTint' ) ) s.fragmentShader = s.fragmentShader.replace( '#include <fog_fragment>', HAZE( foot ) );
		if ( ! worn ) return;
		s.vertexShader = s.vertexShader.replace( '#include <common>', '#include <common>\nvarying vec3 vLn;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvLn = position;' );
		s.fragmentShader = s.fragmentShader.replace( '#include <common>', '#include <common>' + NOISE ).replace( '#include <color_fragment>', `#include <color_fragment>
		{
			vec2 q = vec2( vLn.x + vLn.z, vLn.y );
			float big = lnN( q * vec2( 0.45, 0.28 ) ), run = lnN( q * vec2( 1.7, 0.16 ) + 9.0 ), fine = lnN( q * 5.0 );
			float white = smoothstep( 0.42, 0.6, min( diffuseColor.r, diffuseColor.b ) );
			diffuseColor.rgb *= 1.0 - white * ( smoothstep( 0.45, 0.95, big ) * 0.20 + smoothstep( 0.6, 1.0, run ) * 0.22 + fine * 0.06 );
			diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.37, 0.30 ) * ( 0.8 + fine * 0.4 ), white * smoothstep( 0.80, 0.86, lnN( q * 0.62 + 31.0 ) * 0.75 + fine * 0.25 ) * smoothstep( 14.0, 2.0, vLn.y - ${ CH.y.toFixed( 1 ) } ) );
		}` );

	};
	m.customProgramCacheKey = () => 'laane' + foot + '|' + light + '|' + worn;
	return m;

};
const mesh = ( g, m, shade = true ) => { const o = new THREE.Mesh( g, m ); o.castShadow = o.receiveShadow = shade; if ( ! shade ) o.userData.sh = 1; return o; };

export class Laane {

	constructor( world, scene ) {

		this.world = world; this.scene = scene; this.solid = [];
		this.parts = [
			{ id: 'church', x: CH.o[ 0 ] + 25, z: CH.o[ 1 ], make: 4300, show: 4300, near: 500, build: g => this.buildChurch( g ) },
			{ id: 'an12', x: AN.x, z: AN.z, make: 1500, show: 1500, near: 400, build: g => this.buildPlane( g ) },
			{ id: 'bridge', x: - 22499, z: 1379, make: 900, show: 900, near: 400, build: g => this.buildBridge( g ) },
		];
		for ( const p of this.parts ) { p.state = 0; p.group = new THREE.Group(); p.group.visible = false; scene.add( p.group ); }
		this.setSolid(); this.hook();

	}

	pending( x, z ) { return this.parts.some( p => p.state !== 2 && Math.hypot( x - p.x, z - p.z ) < p.near ); }

	update( dt, x, z ) {

		for ( const p of this.parts ) {

			const d = Math.hypot( x - p.x, z - p.z );
			if ( p.state === 0 && d < p.make ) { p.state = 1; Promise.resolve( p.build( p.group ) ).then( () => { stagger( p.group ); p.state = 2; } ).catch( e => { console.warn( 'laane', p.id, e ); p.state = 3; } ); }
			p.group.visible = p.state === 2 && d < p.show;
			if ( p.lo && p.group.visible ) { const far = d > 130; p.hi.visible = ! far; p.lo.visible = far; }

		}

	}

	// ---------- what a car meets: plain boxes, the hold's floor and its ramp ----------
	setSolid() {

		const P = [], box = ( [ x, z ], u, L, W, y0, h ) => P.push( ...new THREE.BoxGeometry( L, h, W ).rotateY( - Math.atan2( u[ 1 ], u[ 0 ] ) ).translate( x, y0 + h / 2, z ).toNonIndexed().attributes.position.array );
		const ch = ( a0, a1, v0, v1, h ) => box( ring( CH.o, CH.u, ( a0 + a1 ) / 2, 0, ( v0 + v1 ) / 2, 0 )[ 0 ], CH.u, a1 - a0, v1 - v0, CH.y - 2, h + 2 );
		ch( 0, 9, - 6.9, 6.9, 12 ); ch( 0, 9, - 4.4, 4.4, 30 ); ch( 9, 38.4, - 7.4, 7.4, 13 ); ch( 38.4, 50, - 6, 7, 12 ); ch( 50, 53, - 2.5, 3.5, 9 ); ch( 38.6, 47.6, - 11.4, - 6, 4 );
		// the aircraft in its own frame: lx0, lx1, lz0, lz1, height from and to
		const an = ( x0, x1, z0, z1, y0, y1 ) => box( anTo( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ), AN.n, z1 - z0, x1 - x0, AN.y + y0, y1 - y0 );
		for ( const s of [ - 1, 1 ] ) {

			const o = ( a, b, ...r ) => an( Math.min( s * a, s * b ), Math.max( s * a, s * b ), ...r );
			o( HOLD.w, 2.1, - 3.6, HOLD.z1, 0.5, 4.4 ); o( HOLD.w, 2.0, - 7, - 3.6, 1.9, 4.4 ); // the fuselage's sides, the doorway's
			o( 1.9, 3.1, 0.2, 3.8, 0, 2 ); // the main wheels under their fairings

		}
		an( - 1.6, 1.6, HOLD.z1, 14.6, 0.4, 4 ); an( - 2, 2, - 3.6, HOLD.z1, HOLD.top, 4.6 ); an( - 1.4, 1.4, 11, 13, 0, 1 ); // the cockpit, the hold's ceiling, the nose wheels
		// the bridge: its deck, rails and posts as one body, so nothing drives over it
		box( [ ( BR.a[ 0 ] + BR.b[ 0 ] ) / 2, ( BR.a[ 1 ] + BR.b[ 1 ] ) / 2 ], bu, bl, 2.3, BR.yb - 1.2, 2.9 );
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
		this.bvh = new MeshBVH( g ); g.boundsTree = this.bvh;
		this.solidMesh = new THREE.Mesh( g, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) ); this.solidMesh.updateMatrixWorld();
		const b = ( x, z, r, y ) => new THREE.Box3( new THREE.Vector3( x - r, y - 5, z - r ), new THREE.Vector3( x + r, y + 60, z + r ) );
		this.boxes = [ b( CH.o[ 0 ] + 25, CH.o[ 1 ], 34, CH.y ), b( AN.x, AN.z, 22, AN.y ), b( - 22499, 1379, 25, 2 ) ];

	}

	hook() {

		const W = this.world, ground = W.ground.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W );
		W.ground = ( x, z, yRef ) => {

			const y = ground( x, z, yRef );
			if ( x > - 18850 || x < - 18900 || z < 12950 || z > 13000 ) return y;
			const [ lx, lz ] = anAt( x, z );
			if ( Math.abs( lx ) > HOLD.w + 0.15 || lz < HOLD.foot || lz > HOLD.z1 ) return y;
			const f = AN.y + ( lz > HOLD.z0 ? HOLD.floor : HOLD.floor * ( lz - HOLD.foot ) / ( HOLD.z0 - HOLD.foot ) );
			return yRef !== undefined && yRef > f - 0.8 ? Math.max( y, f ) : y;

		};
		const tmp = {}, ray = new THREE.Raycaster(), near = ( p, r ) => p.x < - 17400 && p.x > - 22600 && this.boxes.some( b => b.distanceToPoint( p ) <= r );
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			const r = best ? best.distance : maxD;
			if ( near( p, r ) ) { const h = this.bvh.closestPointToPoint( p, tmp, 0, r ); if ( h && h.distance < r ) { best = { point: h.point.clone(), distance: h.distance }; if ( target ) target.copy( h.point ); } }
			return best;

		};
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			if ( near( origin, far ) ) { ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true; const h = ray.intersectObject( this.solidMesh, false ); if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ]; }
			return best;

		};

	}

	// ---------- Keila church ----------
	// Outlines OSM, places off the 2023 orthophoto, shapes and heights read off photographs against OSM's 49 m: the white limestone tower with a
	// gable on each side over the bell windows, the slim brown spire, the long slate roof, the lower choir with its three-sided end.
	buildChurch( group ) {

		const M = new Mass(), { o, u, y: Y } = CH, P = ( a, y, v ) => [ o[ 0 ] + u[ 0 ] * a - u[ 1 ] * v, Y + y, o[ 1 ] + u[ 1 ] * a + u[ 0 ] * v ];
		const white = 0xe9e4d8, stone = 0xb3aa9a, slate = 0x59616a, slate2 = 0x676461, brown = 0x4a3b36, red = 0x7a1f1f, dark = 0x2a2f36, gold = 0xe0b04a, B = - 1.5;
		// a box's four walls, a gable roof along a
		const walls = ( a0, a1, v0, v1, h, col = white ) => { const c = [ [ a0, v0 ], [ a1, v0 ], [ a1, v1 ], [ a0, v1 ] ]; for ( let i = 0; i < 4; i ++ ) { const p = c[ i ], q = c[ ( i + 1 ) % 4 ]; M.quad( P( p[ 0 ], B, p[ 1 ] ), P( q[ 0 ], B, q[ 1 ] ), P( q[ 0 ], h, q[ 1 ] ), P( p[ 0 ], h, p[ 1 ] ), col ); } };
		// a pointed window or door on a wall: at( s, y, d ) gives the point s along the wall, d out of it
		const lancet = ( at, w, sill, h, col, d = 0.06 ) => { const r = w * 0.9, n = 6, L = [ [ - w / 2, sill ], [ w / 2, sill ] ]; for ( let i = 0; i <= n; i ++ ) { const t = i / n; L.push( [ w / 2 * Math.cos( t * Math.PI / 2 ) ** 0.8, sill + h - r + r * Math.sin( t * Math.PI / 2 ) ] ); } for ( let i = n - 1; i >= 0; i -- ) L.push( [ - L[ 2 + i ][ 0 ], L[ 2 + i ][ 1 ] ] ); for ( let i = 1; i + 1 < L.length; i ++ ) M.tri( at( L[ 0 ][ 0 ], L[ 0 ][ 1 ], d ), at( L[ i ][ 0 ], L[ i ][ 1 ], d ), at( L[ i + 1 ][ 0 ], L[ i + 1 ][ 1 ], d ), col ); };
		const win = ( at, w, sill, h, col = dark ) => { lancet( at, w + 0.5, sill - 0.25, h + 0.5, stone, 0.05 ); lancet( at, w, sill, h, col, 0.1 ); };
		const south = ( a, v ) => ( s, y, d ) => P( a + s, y, v + d ), north = ( a, v ) => ( s, y, d ) => P( a - s, y, v - d ), west = ( a, v ) => ( s, y, d ) => P( a - d, y, v + s ), east = ( a, v ) => ( s, y, d ) => P( a + d, y, v - s );

		// ---- the tower ----
		const T = 4.4, A = 9, top = 27.6;
		walls( 0, A, - T, T, top );
		for ( const s of [ - 1, 1 ] ) { // the broad buttresses beside the west front, their tops falling outwards
			const a = [ 0.1, 2.9 ], e = 6.9, h0 = 12.6, h1 = 9.8;
			for ( const q of a ) M.quad( P( q, B, s * T ), P( q, B, s * e ), P( q, h1, s * e ), P( q, h0, s * T ), white );
			M.quad( P( a[ 0 ], B, s * e ), P( a[ 1 ], B, s * e ), P( a[ 1 ], h1, s * e ), P( a[ 0 ], h1, s * e ), white ); M.quad( P( a[ 0 ] - 0.15, h1, s * ( e + 0.2 ) ), P( a[ 1 ] + 0.15, h1, s * ( e + 0.2 ) ), P( a[ 1 ] + 0.15, h0 + 0.25, s * T ), P( a[ 0 ] - 0.15, h0 + 0.25, s * T ), slate );
		}
		for ( const [ at, c ] of [ [ west( 0, 0 ), 1 ], [ east( A, 0 ), 1 ], [ south( A / 2, T ), 0 ], [ north( A / 2, - T ), 0 ] ] ) {

			for ( const s of [ - 1, 1 ] ) { win( ( k, y, d ) => at( k + s * 1.45, y, d ), 0.95, 23.6, 2.7, red ); M.quad( at( s * 1.45 - 1, 23.1, 0.3 ), at( s * 1.45 + 1, 23.1, 0.3 ), at( s * 1.45 + 1, 23.4, 0.3 ), at( s * 1.45 - 1, 23.4, 0.3 ), stone ); }
			// the gable over them, its stone edge and finial, the blind arches towards the corners
			const g = 2.9, gy = 31.6, e = 0.18;
			M.tri( at( - g, top - 0.6, e ), at( g, top - 0.6, e ), at( 0, gy, e ), white ); M.quad( at( - g, 26.6, e ), at( g, 26.6, e ), at( g, top - 0.6, e ), at( - g, top - 0.6, e ), white );
			for ( const s of [ - 1, 1 ] ) { M.quad( at( s * g, top - 0.6, e ), at( 0, gy, e ), at( 0, gy - 0.1, - 3 ), at( s * g, top - 0.7, - 1.6 ), brown ); M.bar( at( s * ( g + 0.1 ), top - 0.55, e ), at( 0, gy + 0.1, e ), 0.3, stone ); M.bar( at( s * 0.1, 27.2, e + 0.05 ), at( s * 1.35, 29.1, e + 0.05 ), 0.14, stone ); lancet( ( k, y, d ) => at( k + s * 3.7, y, d ), 0.7, 25.9, 1.1, stone, 0.08 ); }
			M.bar( at( 0, gy, e ), at( 0, gy + 1.2, e ), 0.35, stone );
			if ( c && at( 0, 0, 1 )[ 0 ] < o[ 0 ] ) { // the west front: the wheel window and the portal

				const disc = ( r, d, col, y = 14.9 ) => { for ( let i = 0; i < 16; i ++ ) { const p = k => at( Math.sin( k / 16 * Math.PI * 2 ) * r, y + Math.cos( k / 16 * Math.PI * 2 ) * r, d ); M.tri( at( 0, y, d ), p( i ), p( i + 1 ), col ); } };
				disc( 1.12, 0.06, stone ); disc( 0.92, 0.1, dark ); for ( let i = 0; i < 3; i ++ ) { const q = i / 3 * Math.PI; M.bar( at( - Math.sin( q ) * 0.9, 14.9 - Math.cos( q ) * 0.9, 0.12 ), at( Math.sin( q ) * 0.9, 14.9 + Math.cos( q ) * 0.9, 0.12 ), 0.14, red ); }
				lancet( at, 3.9, 0, 5.9, stone, 0.35 ); lancet( at, 2.5, 0, 4.7, red, 0.42 ); M.bar( at( 0, 0, 0.45 ), at( 0, 4.5, 0.45 ), 0.06, 0x4c1212 );
				M.tri( at( - 2.7, 5, 0.3 ), at( 2.7, 5, 0.3 ), at( 0, 8.2, 0.3 ), 0xcfc7b8 ); for ( const s of [ - 1, 1 ] ) { M.bar( at( s * 2.9, 4.9, 0.35 ), at( 0, 8.4, 0.35 ), 0.34, stone ); M.bar( at( s * 2.45, 0, 0.35 ), at( s * 2.45, 5, 0.35 ), 0.5, stone ); } M.bar( at( 0, 8.3, 0.35 ), at( 0, 9.4, 0.35 ), 0.3, stone );

			}

		}
		for ( const a of [ 0.45, A - 0.45 ] ) for ( const v of [ - T + 0.45, T - 0.45 ] ) { const p = P( a, 0, v ); M.turn( p[ 0 ], p[ 2 ], Y, [ [ 0.85, top ], [ 0.85, top + 1.1 ], [ 0.95, top + 1.15 ], [ 0.95, top + 1.3 ], [ 0.35, top + 1.8 ], [ 0.3, top + 2.7 ], [ 0, top + 2.9 ] ], 4, [ white, stone, stone, stone, stone, stone ], Math.PI / 4 ); }
		{ // the spire: eight sides, flared at its foot, the gilt ball and cross

			const c = P( A / 2, 0, 0 ), R = [ [ 5.4, top + 0.1 ], [ 4.4, 29 ], [ 3.2, 31.6 ], [ 2.35, 34.4 ], [ 1.6, 38 ], [ 0.85, 42 ], [ 0.16, 46 ] ];
			M.turn( c[ 0 ], c[ 2 ], Y, R, 8, [ brown, 0x453631, brown, 0x453631, brown, 0x453631 ], Math.PI / 8 );
			M.turn( c[ 0 ], c[ 2 ], Y, [ [ 0, 45.8 ], [ 0.36, 46.05 ], [ 0.45, 46.4 ], [ 0.36, 46.75 ], [ 0, 47 ] ], 8, gold );
			M.bar( [ c[ 0 ], Y + 46.9, c[ 2 ] ], [ c[ 0 ], Y + 49, c[ 2 ] ], 0.14, gold ); M.bar( P( A / 2, 48.2, - 0.65 ), P( A / 2, 48.2, 0.65 ), 0.14, gold );

		}

		// ---- the nave, the choir, the sacristy ----
		const body = ( a0, a1, vc, hw, e, r, col, hip ) => {

			walls( a0, a1, vc - hw, vc + hw, e ); const ov = 0.45, k = ( r - e ) / hw * ov, e1 = hip ? a1 - hip : a1 + 0.2;
			for ( const s of [ - 1, 1 ] ) { M.quad( P( a0 - 0.1, e - k, vc + s * ( hw + ov ) ), P( a1 + ( hip ? 0 : 0.2 ), e - k, vc + s * ( hw + ov ) ), P( e1, r, vc ), P( a0 - 0.1, r, vc ), col ); M.bar( P( a0, e - k - 0.05, vc + s * ( hw + ov ) ), P( a1, e - k - 0.05, vc + s * ( hw + ov ) ), 0.16, 0x8d8a84 ); }
			M.tri( P( a0, e, vc - hw ), P( a0, e, vc + hw ), P( a0, r, vc ), white ); if ( ! hip ) M.tri( P( a1, e, vc - hw ), P( a1, e, vc + hw ), P( a1, r, vc ), white );
			M.bar( P( a0, r + 0.05, vc ), P( e1, r + 0.05, vc ), 0.28, slate2 );

		};
		body( A - 0.6, 38.4, 0, 7.35, 9, 17.6, slate );
		body( 38.4, 48, 0.6, 6.3, 7.8, 15.2, slate2 );
		{ // the choir's end: three sides, a hipped roof

			const e = 7.8, q = [ [ 48, - 5.7 ], [ 53, - 1.3 ], [ 53, 2.5 ], [ 48, 6.9 ] ];
			for ( let i = 0; i < 3; i ++ ) { const p = q[ i ], n = q[ i + 1 ]; M.quad( P( p[ 0 ], B, p[ 1 ] ), P( n[ 0 ], B, n[ 1 ] ), P( n[ 0 ], e, n[ 1 ] ), P( p[ 0 ], e, p[ 1 ] ), white ); const f = t => [ 48 + ( t[ 0 ] - 48 ) * 1.08, 0.6 + ( t[ 1 ] - 0.6 ) * 1.08 ], a = f( p ), b = f( n ); M.tri( P( a[ 0 ], e - 0.4, a[ 1 ] ), P( b[ 0 ], e - 0.4, b[ 1 ] ), P( 47.6, 15.2, 0.6 ), i === 1 ? 0x706d69 : slate2 );
				const mx = ( p[ 0 ] + n[ 0 ] ) / 2, mv = ( p[ 1 ] + n[ 1 ] ) / 2, l = Math.hypot( n[ 0 ] - p[ 0 ], n[ 1 ] - p[ 1 ] ), t = [ ( n[ 0 ] - p[ 0 ] ) / l, ( n[ 1 ] - p[ 1 ] ) / l ]; win( ( s, y, d ) => P( mx + t[ 0 ] * s + t[ 1 ] * d, y, mv + t[ 1 ] * s - t[ 0 ] * d ), 1.3, 2.6, 4.2 ); }

		}
		walls( 38.6, 47.6, - 11.4, - 5.6, 3.4 ); M.quad( P( 38.3, 3.3, - 11.8 ), P( 47.9, 3.3, - 11.8 ), P( 47.9, 6.6, - 5.5 ), P( 38.3, 6.6, - 5.5 ), 0x7e8a92 ); for ( const a of [ 38.6, 47.6 ] ) M.tri( P( a, 3.4, - 11.4 ), P( a, 3.4, - 5.6 ), P( a, 6.4, - 5.6 ), white );
		for ( const a of [ 15, 22.5, 30 ] ) { win( south( a, 7.35 ), 1.5, 2.8, 4.7 ); win( north( a, - 7.35 ), 1.5, 2.8, 4.7 ); }
		for ( const a of [ 41.5, 45.2 ] ) win( south( a, 6.9 ), 1.3, 2.6, 4.2 );
		for ( const [ a, v ] of [ [ 9.6, 1 ], [ 18.7, 1 ], [ 26.2, 1 ], [ 37.4, 1 ], [ 9.6, - 1 ], [ 18.7, - 1 ], [ 26.2, - 1 ] ] ) { // buttresses

			const v0 = v * 7.3, v1 = v * 9, w = 0.75; for ( const s of [ - w, w ] ) M.quad( P( a + s, B, v0 ), P( a + s, B, v1 ), P( a + s, 5.4, v1 ), P( a + s, 7.2, v0 ), white ); M.quad( P( a - w, B, v1 ), P( a + w, B, v1 ), P( a + w, 5.4, v1 ), P( a - w, 5.4, v1 ), white ); M.quad( P( a - w - 0.08, 5.4, v1 * 1.01 ), P( a + w + 0.08, 5.4, v1 * 1.01 ), P( a + w + 0.08, 7.3, v0 ), P( a - w - 0.08, 7.3, v0 ), slate );

		}
		group.add( mesh( M.geo(), mat( {}, { foot: Y + 10, light: 0.3, worn: 1 } ) ) );

	}

	// ---------- the An-12A "82 red", Keila ----------
	async buildPlane( group ) {

		const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder );
		const g = ( await L.loadAsync( './models/an12.glb' ) ).scene, p = this.parts.find( q => q.id === 'an12' ), top = new THREE.Group();
		const skin = mat( { roughness: 0.55, metalness: 0.05 }, { light: 0.16 } );
		for ( const k of [ 'hi', 'lo' ] ) { const o = g.getObjectByName( k ), m = o.isMesh ? o : o.children[ 0 ]; const q = mesh( m.geometry, skin ); q.applyMatrix4( m.matrixWorld ); o.updateWorldMatrix( true, true ); q.matrix.copy( m.matrixWorld ); q.matrix.decompose( q.position, q.quaternion, q.scale ); p[ k ] = q; top.add( q ); }
		{ // the number, stencilled on both sides

			const c = document.createElement( 'canvas' ); c.width = 256; c.height = 196; const x = c.getContext( '2d' ); x.font = '700 200px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 7; x.strokeStyle = 'rgba(60,60,62,.8)'; x.strokeText( '82', 128, 104 ); x.fillStyle = '#a8342c'; x.fillText( '82', 128, 104 );
			const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false;
			const o = g.getObjectByName( 'num' ), m = o.isMesh ? o : o.children[ 0 ]; o.updateWorldMatrix( true, true ); m.geometry.computeVertexNormals();
			const q = mesh( m.geometry, new THREE.MeshStandardMaterial( { map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } ), false ); q.matrix.copy( m.matrixWorld ); q.matrix.decompose( q.position, q.quaternion, q.scale ); top.add( q );

		}
		// the hold and its ramp: the ribbed walls, the plank floor, two lamps
		const M = new Mass(), G = new Mass(), { w, floor: F, top: C, z0, z1, foot } = HOLD, wall = 0x7f8a84, rib = 0x5e6863, deck = 0x5a5750, edge = 0xc9a227, bx = ( a, b, c, d, e, f, col ) => { const q = ( i, j, k ) => [ i ? b : a, j ? d : c, k ? f : e ]; M.quad( q( 0, 0, 0 ), q( 1, 0, 0 ), q( 1, 1, 0 ), q( 0, 1, 0 ), col ); M.quad( q( 0, 0, 1 ), q( 1, 0, 1 ), q( 1, 1, 1 ), q( 0, 1, 1 ), col ); M.quad( q( 0, 0, 0 ), q( 0, 1, 0 ), q( 0, 1, 1 ), q( 0, 0, 1 ), col ); M.quad( q( 1, 0, 0 ), q( 1, 1, 0 ), q( 1, 1, 1 ), q( 1, 0, 1 ), col ); M.quad( q( 0, 1, 0 ), q( 1, 1, 0 ), q( 1, 1, 1 ), q( 0, 1, 1 ), col ); };
		M.quad( [ - w, F, z0 ], [ w, F, z0 ], [ w, F, z1 ], [ - w, F, z1 ], deck ); M.quad( [ - w, C, z0 - 3 ], [ w, C, z0 - 3 ], [ w, C, z1 ], [ - w, C, z1 ], 0x6f7a75 ); M.quad( [ - w, F, z1 ], [ w, F, z1 ], [ w, C, z1 ], [ - w, C, z1 ], wall );
		for ( const s of [ - 1, 1 ] ) {

			M.quad( [ s * w, F, z0 ], [ s * w, F, z1 ], [ s * w, C, z1 ], [ s * w, C, z0 ], wall ); M.quad( [ s * w, 2.4, z0 - 3 ], [ s * w, F, z0 ], [ s * w, C, z0 ], [ s * w, C, z0 - 3 ], wall );
			for ( let z = z0 + 0.1; z < z1; z += 1.05 ) bx( s * w - ( s > 0 ? 0.1 : 0 ), s * w + ( s > 0 ? 0 : 0.1 ), F, C, z, z + 0.12, rib );
			for ( const x of [ 0.55, 1.1 ] ) bx( s * x - 0.05, s * x + 0.05, F, F + 0.012, z0, z1, 0x403e39 );
			bx( s * 0.85 - 0.12, s * 0.85 + 0.12, C - 0.06, C - 0.02, z0 + 1, z1 - 0.5, 0x555f5b );
			for ( let z = z0 + 2; z < z1; z += 3.2 ) G.quad( [ s * 0.85 - 0.1, C - 0.07, z ], [ s * 0.85 + 0.1, C - 0.07, z ], [ s * 0.85 + 0.1, C - 0.07, z + 0.7 ], [ s * 0.85 - 0.1, C - 0.07, z + 0.7 ], 0xffffff );
			// the ramp's edges
			M.quad( [ s * w, F, z0 ], [ s * w, 0.02, foot ], [ s * w, - 0.2, foot ], [ s * w, F - 0.25, z0 ], rib ); M.quad( [ s * w, F + 0.01, z0 ], [ s * w, 0.04, foot ], [ s * ( w - 0.12 ), 0.04, foot ], [ s * ( w - 0.12 ), F + 0.01, z0 ], edge );

		}
		M.quad( [ - w, F, z0 ], [ w, F, z0 ], [ w, 0.03, foot ], [ - w, 0.03, foot ], 0x66655f ); M.quad( [ - w, F - 0.2, z0 ], [ w, F - 0.2, z0 ], [ w, - 0.2, foot ], [ - w, - 0.2, foot ], rib );
		for ( let i = 1; i < 12; i ++ ) { const z = foot + ( z0 - foot ) * i / 12, y = F * i / 12 + 0.03; M.bar( [ - w + 0.15, y, z ], [ w - 0.15, y, z ], 0.05, 0x45443f ); }
		top.add( mesh( M.geo(), mat( {}, { light: 0.42 } ) ), mesh( G.geo(), new THREE.MeshBasicMaterial( { color: 0xfff3d2, side: THREE.DoubleSide } ), false ) );
		top.position.set( AN.x, AN.y, AN.z ); top.rotation.y = Math.atan2( AN.n[ 0 ], AN.n[ 1 ] );
		group.add( top );

	}

	// ---------- the footbridge at Vääna-Jõesuu ----------
	buildBridge( group ) {

		const M = new Mass(), v = [ - bu[ 1 ], bu[ 0 ] ], grey = 0x9a9184, pale = 0xaaa194, dark = 0x6f675b;
		const h = t => { const k = t / bl; return BR.ya + ( BR.yb - BR.ya ) * k + ( BR.top - ( BR.ya + BR.yb ) / 2 ) * 4 * k * ( 1 - k ); };
		const P = ( t, y, s ) => [ BR.a[ 0 ] + bu[ 0 ] * t + v[ 0 ] * s, y, BR.a[ 1 ] + bu[ 1 ] * t + v[ 1 ] * s ], W = 1.05, wide = t => t > 33.4 ? 1.75 : W;
		for ( let t = 0, i = 0; t < bl - 0.1; t += 0.5, i ++ ) { const w = wide( t ) + 0.1, t1 = Math.min( bl, t + 0.46 ), y = h( t + 0.25 ), c = [ grey, pale, 0x91887b, 0xa39a8c ][ i * 7 % 4 ]; M.quad( P( t, y, - w ), P( t1, y, - w ), P( t1, y, w ), P( t, y, w ), c ); for ( const s of [ - w, w ] ) M.quad( P( t, y - 0.07, s ), P( t1, y - 0.07, s ), P( t1, y, s ), P( t, y, s ), dark ); }
		for ( const s of [ - 1, 1 ] ) {

			for ( let t = 0.1, n = 0; t < bl + 0.05; t += 2.07, n ++ ) {

				const w = wide( t ) * s, y = h( Math.min( t, bl ) );
				M.bar( P( t, y - 0.35, w ), P( t, y + 1.12, w ), 0.12, dark );
				const t1 = Math.min( bl, t + 2.07 ), w1 = wide( t1 ) * s; if ( t1 - t < 0.4 ) break;
				for ( const [ q, b, c ] of [ [ 1.12, 0.13, pale ], [ 0.75, 0.09, grey ], [ 0.4, 0.09, grey ] ] ) M.bar( P( t, y + q, w ), P( t1, h( t1 ) + q, w1 ), b, c );
				M.bar( P( t, y - 0.2, W * s * 0.8 ), P( t1, h( t1 ) - 0.2, W * s * 0.8 ), 0.24, dark );
				if ( n % 2 === 0 && t > 6 && t < 32 ) M.bar( P( t, - 1.2, s * 0.85 ), P( t, y - 0.1, s * 0.85 ), 0.26, 0x5d564c ); // the piles

			}

		}
		// a post in the middle of each end: cars stay off
		for ( const t of [ - 0.5, bl + 0.6 ] ) { const y = h( Math.max( 0, Math.min( bl, t ) ) ); M.bar( P( t, y - 0.8, 0 ), P( t, y + 0.95, 0 ), 0.2, dark ); M.bar( P( t, y + 0.7, 0 ), P( t, y + 0.86, 0 ), 0.22, 0xd8d4c8 ); }
		group.add( mesh( M.geo(), mat() ) );

	}

}
