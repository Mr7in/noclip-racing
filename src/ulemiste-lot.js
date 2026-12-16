import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import DATA from './ulemiste-lot-data.json';

// Ülemiste keskus, the open car park west of the centre (OSM way 48915225), dressed as it is on the 10 cm orthophoto
// (16 Dec 2026; replaces the Thursday car meet's 48 cars, which made the picture stutter and drop resolution there):
//   - the kerbed islands at the ends of every block of stalls (grass, shrubs on some, half-round ends where the photo has them),
//   - the trolley shelters (glass on three sides, a roof, nested trolleys, open to the aisle), solid,
//   - the zebra across the whole lot towards the entrance and the shorter ones across the blocks,
//   - the two rubber speed bumps (black and yellow) across the north half: the car feels them (hook on world.ground).
// The parked cars are the city's everyday ones (parked.js); the stalls under all of this are taken out of the plan by
// scripts/parking/ulemiste.py. Positions live in src/ulemiste-lot-data.json.

const BX0 = 2790, BX1 = 2965, BZ0 = 1500, BZ1 = 1775;
const inBox = ( x, z ) => x > BX0 && x < BX1 && z > BZ0 && z < BZ1;
const CX = ( BX0 + BX1 ) / 2, CZ = ( BZ0 + BZ1 ) / 2;
const KERB = 0.15, BUMP_H = 0.05, BUMP_W = 0.6;
// the car park's asphalt and its lines are drawn 5..8 cm over the ground the wheels use (roads.js): what is laid on it starts there
const LIFT = 0.075;

const inPoly = ( P, x, z ) => { let c = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) if ( ( P[ i ][ 1 ] > z ) !== ( P[ j ][ 1 ] > z ) && x < ( P[ j ][ 0 ] - P[ i ][ 0 ] ) * ( z - P[ i ][ 1 ] ) / ( P[ j ][ 1 ] - P[ i ][ 1 ] ) + P[ i ][ 0 ] ) c = ! c; return c; };
// a trolley basket's mesh: a grid of thin bars, see-through between them
const wireTex = () => { const c = document.createElement( 'canvas' ); c.width = 64; c.height = 32; const g = c.getContext( '2d' ); g.fillStyle = '#fff'; for ( let i = 0; i < 64; i += 4 ) g.fillRect( i, 0, 1.5, 32 ); for ( let j = 0; j < 32; j += 8 ) g.fillRect( 0, j, 64, 1.5 ); g.fillRect( 0, 30, 64, 2 ); const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const hash = ( a, b ) => { const h = Math.sin( a * 12.9898 + b * 78.233 ) * 43758.5453; return h - Math.floor( h ); };

// an island's outline: a polygon as given, or a rectangle whose north or south end is a half-round (the photo's arches)
function outline( I ) {

	if ( I.p ) return I.p;
	const [ x0, z0, x1, z1 ] = I.r;
	if ( ! I.round ) return [ [ x0, z0 ], [ x1, z0 ], [ x1, z1 ], [ x0, z1 ] ];
	const cx = ( x0 + x1 ) / 2, hw = ( x1 - x0 ) / 2, d = z1 - z0, rz = Math.min( d * 0.85, 2.6 ), out = [];
	const N = 14;
	if ( I.round === 'n' ) {

		out.push( [ x0, z1 ] );
		for ( let k = 0; k <= N; k ++ ) { const a = Math.PI * k / N; out.push( [ cx - Math.cos( a ) * hw, z0 + rz - Math.sin( a ) * rz ] ); }
		out.push( [ x1, z1 ] );
		return out.map( ( [ x, z ] ) => [ x, Math.min( z, z1 ) ] ).filter( ( p, i, a ) => i === 0 || p[ 0 ] !== a[ i - 1 ][ 0 ] || p[ 1 ] !== a[ i - 1 ][ 1 ] );

	}

	out.push( [ x1, z0 ] );
	for ( let k = 0; k <= N; k ++ ) { const a = Math.PI * k / N; out.push( [ cx + Math.cos( a ) * hw, z1 - rz + Math.sin( a ) * rz ] ); }
	out.push( [ x0, z0 ] );
	return out;

}

const ISLANDS = DATA.islands.map( I => {

	const P = outline( I );
	let x0 = 1e9, z0 = 1e9, x1 = - 1e9, z1 = - 1e9;
	for ( const [ x, z ] of P ) { x0 = Math.min( x0, x ); z0 = Math.min( z0, z ); x1 = Math.max( x1, x ); z1 = Math.max( z1, z ); }
	return { P, bush: !! I.bush, b: [ x0, z0, x1, z1 ] };

} );
const onIsland = ( x, z ) => ISLANDS.find( I => x >= I.b[ 0 ] && x <= I.b[ 2 ] && z >= I.b[ 1 ] && z <= I.b[ 3 ] && inPoly( I.P, x, z ) );
const inShelter = ( x, z, m = 0 ) => DATA.shelters.some( S => x > S.r[ 0 ] - m && x < S.r[ 2 ] + m && z > S.r[ 1 ] - m && z < S.r[ 3 ] + m );
// the bumps run between the islands and shelters, not over them
const bumpAt = ( x, z ) => {

	for ( const [ b0, b1, bz ] of DATA.bumps ) {

		const u = z - bz;
		if ( Math.abs( u ) >= BUMP_W / 2 || x < b0 || x > b1 ) continue;
		if ( onIsland( x, z ) || inShelter( x, z, 0.2 ) ) return 0;
		const c = Math.cos( Math.PI * u / BUMP_W );
		return BUMP_H * c * c;

	}

	return 0;

};

export class UlemisteLot {

	constructor( world, scene ) {

		this.world = world; this.scene = scene;
		this.group = new THREE.Group();
		this.group.visible = false;
		scene.add( this.group );
		this.state = 0;
		this.posts = [];
		const W = world, me = this, ground = W.ground.bind( W ), treesNear = W.treesNear.bind( W );
		this.base = ( x, z ) => ground( x, z, W.height( x, z ) + 3 );
		// islands stand a kerb high, the bumps 5 cm: the wheels feel both
		W.ground = ( x, z, yRef ) => {

			const g = ground( x, z, yRef );
			if ( me.state !== 2 || ! inBox( x, z ) ) return g;
			const I = onIsland( x, z );
			if ( I ) return Math.max( g, I.y + KERB );
			const b = bumpAt( x, z );
			return b > 0 ? g + b : g;

		};
		// the shelters are solid (glass and posts all round but the open side)
		W.treesNear = ( x, z, r, out = [] ) => {

			treesNear( x, z, r, out );
			if ( me.state === 2 && inBox( x, z ) ) for ( const p of me.posts ) if ( Math.abs( p.x - x ) < r + p.r && Math.abs( p.z - z ) < r + p.r ) out.push( p );
			return out;

		};

	}

	update( x, z ) {

		const d = Math.hypot( x - CX, z - CZ );
		if ( this.state === 0 && d < 700 ) { this.state = 1; try { this.build(); } catch ( e ) { console.warn( 'Ülemiste lot', e ); } this.state = 2; }
		this.group.visible = d < 900;

	}

	build() {

		const parts = new Map(), add = ( key, g ) => { if ( ! parts.has( key ) ) parts.set( key, [] ); parts.get( key ).push( g.index ? g.toNonIndexed() : g ); };
		const box = ( key, w, h, d, x, y, z, ry = 0 ) => { const g = new THREE.BoxGeometry( w, h, d ); if ( ry ) g.rotateY( ry ); g.translate( x, y, z ); add( key, g ); };

		// ---- islands: a concrete kerb, grass inside it, shrubs on some ----
		for ( const I of ISLANDS ) {

			let cx = 0, cz = 0;
			for ( const [ x, z ] of I.P ) { cx += x; cz += z; }
			cx /= I.P.length; cz /= I.P.length;
			I.y = this.base( cx, cz );
			const y = I.y + LIFT;
			const shape = new THREE.Shape( I.P.map( ( [ x, z ] ) => new THREE.Vector2( x - cx, - ( z - cz ) ) ) );
			const kerb = new THREE.ExtrudeGeometry( shape, { depth: KERB + 0.04, bevelEnabled: false } );
			kerb.rotateX( - Math.PI / 2 ); kerb.translate( cx, y - 0.06, cz );
			add( 'kerb', kerb );
			const w = I.b[ 2 ] - I.b[ 0 ], d = I.b[ 3 ] - I.b[ 1 ], sx = Math.max( 0.2, ( w - 0.36 ) / w ), sz = Math.max( 0.2, ( d - 0.36 ) / d );
			const top = new THREE.Shape( I.P.map( ( [ x, z ] ) => new THREE.Vector2( ( x - cx ) * sx, - ( z - cz ) * sz ) ) );
			const grass = new THREE.ShapeGeometry( top );
			grass.rotateX( - Math.PI / 2 ); grass.translate( cx, y + KERB - 0.015, cz );
			add( 'grass', grass );
			if ( ! I.bush ) continue;
			const n = Math.max( 2, Math.round( w * d / 1.6 ) );
			for ( let k = 0, tries = 0; k < n && tries < n * 8; tries ++ ) {

				const x = I.b[ 0 ] + hash( tries, cx ) * w, z = I.b[ 1 ] + hash( cz, tries + 7 ) * d;
				if ( ! inPoly( I.P, x, z ) || Math.abs( x - cx ) > w / 2 - 0.35 && w > 1.5 ) continue;
				const r = 0.38 + hash( x, z ) * 0.4, g = new THREE.IcosahedronGeometry( r, 1 );
				g.scale( 1, 0.72, 1 ); g.translate( x, y + KERB + r * 0.45, z );
				add( hash( z, x ) < 0.5 ? 'bush' : 'bush2', g ); k ++;

			}

		}

		// ---- zebras: 0.5 m bars a metre apart, running with the traffic ----
		for ( const [ x0, z0, x1, z1 ] of DATA.zebras ) {

			const y = this.base( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ) + LIFT + 0.012;
			for ( let x = x0 + 0.25; x + 0.5 <= x1; x += 1.0 ) {

				if ( onIsland( x + 0.25, z0 + 0.2 ) || onIsland( x + 0.25, z1 - 0.2 ) ) continue;
				const g = new THREE.PlaneGeometry( 0.5, z1 - z0 - 0.2 ); g.rotateX( - Math.PI / 2 ); g.translate( x + 0.25, y, ( z0 + z1 ) / 2 );
				add( 'zebra', g );

			}

		}

		// ---- speed bumps: rubber modules, black and yellow ----
		for ( const [ b0, b1, bz ] of DATA.bumps ) {

			let k = 0;
			for ( let x = b0; x + 0.5 <= b1; x += 0.5, k ++ ) {

				const mx = x + 0.25;
				if ( onIsland( mx, bz - 0.25 ) || onIsland( mx, bz + 0.25 ) || inShelter( mx, bz, 0.2 ) ) continue;
				const y = this.base( mx, bz ) + LIFT - 0.01;
				const g = new THREE.CylinderGeometry( 1, 1, 0.49, 12, 1, false, 0, Math.PI );
				g.rotateZ( Math.PI / 2 ); g.scale( 1, BUMP_H, BUMP_W / 2 ); g.translate( mx, y + 0.005, bz );
				add( k & 1 ? 'yellow' : 'black', g );

			}

		}

		// ---- trolley shelters: one unit is a stall deep (along x), open on its aisle side ----
		for ( const S of DATA.shelters ) {

			const [ x0, z0, x1, z1 ] = S.r, units = [];
			if ( S.open === 'we' ) { const xm = ( x0 + x1 ) / 2; units.push( [ x0, xm, - 1 ], [ xm, x1, 1 ] ); }
			else units.push( [ x0, x1, S.open === 'w' ? - 1 : 1 ] );
			const y = this.base( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ) + LIFT, H = 2.3, frame = 'frame';
			for ( const [ u0, u1, side ] of units ) {

				const xo = side < 0 ? u0 : u1, xb = side < 0 ? u1 : u0; // open end, back end
				// posts at the corners and every 1.6 m along the long sides
				const len = Math.abs( u1 - u0 ), np = Math.max( 1, Math.round( len / 1.6 ) );
				for ( let k = 0; k <= np; k ++ ) for ( const zz of [ z0 + 0.06, z1 - 0.06 ] ) box( frame, 0.07, H, 0.07, u0 + 0.06 + ( len - 0.12 ) * k / np, y + H / 2, zz );
				if ( S.open !== 'we' || side < 0 ) for ( let k = 1; k < 3; k ++ ) box( frame, 0.07, H, 0.07, xb, y + H / 2, z0 + ( z1 - z0 ) * k / 3 );
				// roof: a thin slab with a rim, glass on the glass box
				box( S.glass ? 'glassroof' : 'roof', len + 0.3, 0.06, z1 - z0 + 0.3, ( u0 + u1 ) / 2, y + H + 0.03, ( z0 + z1 ) / 2 );
				box( frame, len + 0.32, 0.12, 0.05, ( u0 + u1 ) / 2, y + H - 0.03, z0 - 0.14 );
				box( frame, len + 0.32, 0.12, 0.05, ( u0 + u1 ) / 2, y + H - 0.03, z1 + 0.14 );
				// glass on the long sides and the back, from a hand high to the roof; a kick rail along the bottom
				for ( const zz of [ z0 + 0.06, z1 - 0.06 ] ) { box( 'glass', len - 0.1, H - 0.25, 0.02, ( u0 + u1 ) / 2, y + 0.2 + ( H - 0.25 ) / 2, zz ); box( frame, len - 0.1, 0.12, 0.05, ( u0 + u1 ) / 2, y + 0.3, zz ); }
				if ( S.open !== 'we' || side < 0 ) box( 'glass', 0.02, H - 0.25, z1 - z0 - 0.12, xb, y + 0.2 + ( H - 0.25 ) / 2, ( z0 + z1 ) / 2 );
				// the trolleys: two or three lines pushed in from the open end, nested, a red handle at the open end
				const lines = Math.max( 2, Math.floor( ( z1 - z0 ) / 1.25 ) ), lw = ( z1 - z0 ) / lines;
				for ( let l = 0; l < lines; l ++ ) {

					const zc = z0 + lw * ( l + 0.5 ), n = Math.min( Math.floor( ( len - 1.6 ) / 0.3 ) + 1, 3 + Math.floor( hash( zc, x0 ) * ( len - 1.4 ) / 0.3 ) ), dir = Math.sign( xo - xb );
					// nested: each trolley 0.95 m long, pushed 0.3 m into the one in front of it
					const L = 0.95 + ( n - 1 ) * 0.3, xs = xb + dir * ( 0.15 + L / 2 );
					box( 'wire', L, 0.5, 0.56, xs, y + 0.68, zc );
					box( 'trolleylow', L, 0.03, 0.5, xs, y + 0.22, zc );
					for ( let t = 0; t < n; t ++ ) {

						const xh = xb + dir * ( 0.15 + 0.95 + t * 0.3 );
						box( 'handle', 0.05, 0.05, 0.56, xh + dir * 0.06, y + 1.0, zc );
						for ( const zz of [ zc - 0.25, zc + 0.25 ] ) box( 'trolleylow', 0.025, 0.85, 0.025, xh, y + 0.5, zz );

					}

					for ( const zz of [ zc - 0.22, zc + 0.22 ] ) box( 'black', L, 0.1, 0.06, xs, y + 0.06, zz );

				}

				// solid: posts round three sides (the trolleys and the glass)
				const P = this.posts, step = 0.7, r = 0.32;
				for ( let x = u0 + 0.2; x <= u1 - 0.2; x += step ) for ( const zz of [ z0 + 0.15, z1 - 0.15 ] ) P.push( { type: - 1, solid: true, x, z: zz, y, h: H, r, fallen: false, fell() {} } );
				for ( let z = z0 + 0.15; z <= z1 - 0.15; z += step ) P.push( { type: - 1, solid: true, x: xb, z, y, h: H, r, fallen: false, fell() {} } );

			}

		}

		const MAT = {
			kerb: new THREE.MeshStandardMaterial( { color: 0xb9b6ae, roughness: 0.9 } ),
			grass: new THREE.MeshStandardMaterial( { color: 0x6f8a3c, roughness: 1 } ),
			bush: new THREE.MeshStandardMaterial( { color: 0x3f5a2a, roughness: 1, flatShading: true } ),
			bush2: new THREE.MeshStandardMaterial( { color: 0x55682f, roughness: 1, flatShading: true } ),
			zebra: new THREE.MeshStandardMaterial( { color: 0xeeeeea, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: - 4, polygonOffsetUnits: - 4 } ),
			yellow: new THREE.MeshStandardMaterial( { color: 0xf0c419, roughness: 0.7 } ),
			black: new THREE.MeshStandardMaterial( { color: 0x1c1c1e, roughness: 0.85 } ),
			frame: new THREE.MeshStandardMaterial( { color: 0xa9aeb3, roughness: 0.45, metalness: 0.3 } ),
			roof: new THREE.MeshStandardMaterial( { color: 0x50555b, roughness: 0.6 } ),
			glassroof: new THREE.MeshStandardMaterial( { color: 0xc9d9df, roughness: 0.15, transparent: true, opacity: 0.45, depthWrite: false } ),
			glass: new THREE.MeshStandardMaterial( { color: 0xd6e6ec, roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide } ),
			wire: new THREE.MeshStandardMaterial( { color: 0xc3c8cc, roughness: 0.4, metalness: 0.35, map: wireTex(), alphaTest: 0.5, side: THREE.DoubleSide } ),
			trolleylow: new THREE.MeshStandardMaterial( { color: 0x8d9298, roughness: 0.5, metalness: 0.3 } ),
			handle: new THREE.MeshStandardMaterial( { color: 0xc4161c, roughness: 0.5 } ),
		};
		for ( const [ key, G ] of parts ) {

			const m = new THREE.Mesh( mergeGeometries( G ), MAT[ key ] );
			m.receiveShadow = true;
			m.castShadow = ! [ 'zebra', 'grass', 'glass', 'glassroof' ].includes( key );
			if ( key === 'glass' || key === 'glassroof' ) m.renderOrder = 6;
			m.matrixAutoUpdate = false; m.updateMatrix();
			this.group.add( m );

		}

	}

}
