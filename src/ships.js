import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { SEA_LEVEL } from './roads.js';
import { SHIP as KSHIP, sh as kopliShip, QU, DOCK } from './kopli-course.js';
import DATA from './ships-data.json';
import { staggerAdds } from './reveal.js';

// Cargo ships at the quays of Kopli, Muuga and Paldiski (Martin, 22 Dec 2026: "find some cargo ships on Sketchfab and moor
// them at the quay, in the other ports too, Paldiski and Maardu, big container ships").
//   - three models in one file (public/models/cargo_ships.glb, scripts/models/build-ships.mjs): a coaster, a bulk carrier
//     (hull and deck gear apart) and a container ship, each one mesh with the colours in the vertices, flat-shaded.
//   - where they lie: src/ships-data.json (scripts/ships/berths.py lays each alongside a quay of the harbour raster).
//     The bulk carrier Kopli vigursõit jumps onto comes from kopli-course.js: no cranes or hatch covers on her, and her
//     decks are kopli.js' business (the floor, the rail, what a car hits).
//   - two levels of detail a ship: the model within HI_R of the car (one mesh a ship: her parts and, on a container ship, the
//     drawn deckhouse are merged when first needed; the boxes on her deck are one instanced mesh more), a drawn hull of about
//     150 triangles beyond it. Each ship is culled on its own. Measured in BLRT's yard on the phone tier, all of Kopli's seven
//     ships as full models whatever the distance cost 28 000 triangles a frame (22 Dec 2026).
//     A port is built when the car comes within NEAR and hidden beyond FAR. The map's detail is frozen until the weak
//     devices hold 60 FPS (22 Dec 2026), so there is nothing here but hulls: no ropes, no lamps, no people, no shadow pass.
//   - every ship is solid (a prism of her hull up to the deck, the bow run to a point) through world.closest.

const NEAR = 1500, FAR = 2100, HI_R = 330;
// nominal length of each model in the file, the beam, the height of the weather deck over the keel, how deep she lies
const TYPES = {
	general: { len: 95, beam: 20, deck: 17, draft: 7.2, parts: [ 'general' ] },
	bulk: { len: 170, beam: 30, deck: 15.4, draft: 9.4, parts: [ 'bulk' ], gear: 'bulk_gear' },
	container: { len: 190, beam: 28, deck: 19.1, draft: 9.2, parts: [ 'container' ] },
};
const BOX_COLOURS = [ 0x1f4e8c, 0x8c2f1f, 0x2e6e4e, 0xc8c9c4, 0xd9772b, 0x6b1f2a, 0x31557a, 0x9aa3a8, 0x1c3d5a, 0xb5892f ];
const ONE = new THREE.Vector3( 1, 1, 1 ), Y = new THREE.Vector3( 0, 1, 0 );

// every ship: the file's, and Kopli's bulk carrier
const [ kx, kz ] = kopliShip( 0, 0 );
export const SHIPS = [
	{ port: 'kopli', t: 'bulk', x: kx, z: kz, hx: QU[ 0 ], hz: QU[ 1 ], len: KSHIP.len, y: KSHIP.deck - KSHIP.modelDeck - 0.03, own: true }, // (no gear; kopli.js owns her decks)
	...DATA,
	{ port: 'kopli', t: 'general', x: DOCK.x, z: DOCK.z, hx: DOCK.ux, hz: DOCK.uz, len: 105, y: DOCK.floor + 1, own: true }, // in the floating dock, on the keel blocks
];
const PORTS = {};
for ( const s of SHIPS ) { const p = PORTS[ s.port ] || ( PORTS[ s.port ] = { id: s.port, ships: [], x: 0, z: 0, state: 0, group: null, solids: null, box: null } ); p.ships.push( s ); }
for ( const p of Object.values( PORTS ) ) { for ( const s of p.ships ) { p.x += s.x / p.ships.length; p.z += s.z / p.ships.length; } p.r = Math.max( ...p.ships.map( s => Math.hypot( s.x - p.x, s.z - p.z ) + s.len / 2 ) ); }

const col = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; };
function tint( g, hex ) {

	const n = ( g.index ? g.toNonIndexed() : g ), k = n.attributes.position.count, c = col( hex ), a = new Float32Array( k * 3 );
	for ( let i = 0; i < k; i ++ ) a.set( c, i * 3 );
	n.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) );
	n.deleteAttribute( 'uv' ); n.deleteAttribute( 'normal' );
	return n;

}

// a ship's place: the model's frame (bow +x, keel y = 0, metres at the nominal length) into the world
function matrixOf( s ) {

	const T = TYPES[ s.t ], k = s.len / T.len, y = s.y !== undefined ? s.y : SEA_LEVEL - T.draft * k;
	return new THREE.Matrix4().compose( new THREE.Vector3( s.x, y, s.z ), new THREE.Quaternion().setFromAxisAngle( Y, Math.atan2( - s.hz, s.hx ) ), new THREE.Vector3( k, k, k ) );

}

// the deckhouse a container ship's model lacks: a white block right aft with bridge wings, a funnel
function houseGeo() {

	const G = [], box = ( x0, x1, hw, y0, y1, hex ) => G.push( tint( new THREE.BoxGeometry( x1 - x0, y1 - y0, hw * 2 ).translate( ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, 0 ), hex ) );
	box( - 90, - 76, 12.5, 19, 36, 0xe9ebe8 ); box( - 89, - 77, 14.5, 36, 39.2, 0xe9ebe8 ); box( - 88.6, - 77.4, 14.6, 37.2, 38.5, 0x1d2a33 ); // the house, the bridge, its windows
	box( - 86, - 81, 2.6, 39.2, 45, 0x1f4e8c ); box( - 86.2, - 80.8, 2.8, 43.4, 44.4, 0xe9ebe8 ); // the funnel
	box( - 84, - 83.4, 0.3, 39.2, 49, 0x9aa3a8 ); // the mast
	return mergeGeometries( G, false );

}

// the far model: the hull as two prisms (red below the waterline), the deckhouse, and what makes the type: deck cranes and
// hatches, or the red frames of the cell guides with a few blocks of boxes
function farGeo( t, gear, boxes ) {

	const T = TYPES[ t ], hl = T.len / 2, hb = T.beam / 2, G = [];
	const prism = ( y0, y1, hex, k = 1 ) => { const sh = new THREE.Shape( [ [ - hl, - hb * k ], [ hl * 0.62, - hb * k ], [ hl, 0 ], [ hl * 0.62, hb * k ], [ - hl, hb * k ] ].map( ( [ a, b ] ) => new THREE.Vector2( a, b ) ) ); G.push( tint( new THREE.ExtrudeGeometry( sh, { depth: y1 - y0, bevelEnabled: false } ).rotateX( Math.PI / 2 ).translate( 0, y1, 0 ), hex ) ); };
	const box = ( x0, x1, hw, y0, y1, hex ) => G.push( tint( new THREE.BoxGeometry( x1 - x0, y1 - y0, hw * 2 ).translate( ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, 0 ), hex ) );
	prism( T.draft - 3, T.draft + 0.4, 0x6b1a1a, 0.98 ); prism( T.draft + 0.4, T.deck, t === 'general' ? 0x8d9296 : 0x1c1d20 );
	if ( t === 'general' ) { box( - hl + 4, - hl + 20, hb * 0.8, T.deck, T.deck + 9, 0xcfd2cf ); box( - hl + 10, - hl + 12, 0.8, T.deck + 9, T.deck + 19, 0x1c1d20 ); box( hl - 18, hl - 16.5, 0.7, T.deck, T.deck + 15, 0x1c1d20 ); box( - 12, 24, hb * 0.5, T.deck, T.deck + 1.6, 0x5a5f64 ); }
	if ( t === 'bulk' ) { box( - hl + 20, - hl + 36, hb * 0.78, T.deck, T.deck + 15, 0xe2e3df ); box( - hl + 24, - hl + 30, 2.6, T.deck + 15, T.deck + 21, 0x8a2a2e ); if ( gear ) { for ( const x of [ - 27, - 3.5, 20.7 ] ) box( x - 1.4, x + 1.4, 1.4, T.deck, T.deck + 14, 0xcdb85a ); for ( const x of [ - 33.6, - 9.9, 13.6, 36.9 ] ) box( x - 8.5, x + 8.5, 8.4, T.deck, T.deck + 3.2, 0x8a2a2e ); } }
	if ( t === 'container' ) { box( - 90, - 76, 12.5, 19, 37.5, 0xe9ebe8 ); box( - 72, 76, 12.6, T.deck, 23.7, 0x8a2a2e ); if ( boxes ) [ 0x1f4e8c, 0x8c2f1f, 0xc8c9c4, 0x2e6e4e, 0xd9772b ].forEach( ( hex, i ) => { const x0 = - 70 + i * 28.5 + ( i > 2 ? 6 : 0 ); box( x0, x0 + 25, 12.4, 23.7, 26.5 + ( i % 3 ) * 1.6, hex ); } ); }
	const g = mergeGeometries( G, false ); g.computeVertexNormals(); g.computeBoundingSphere();
	return g;

}

export class CargoShips {

	constructor( world, scene ) {

		this.world = world; this.scene = scene;
		this.gltf = null; this.loading = false; this.geos = new Map(); this.lodT = 0;
		this.mat = new THREE.MeshLambertMaterial( { vertexColors: true, flatShading: true, side: THREE.DoubleSide } );
		this.boxMat = new THREE.MeshLambertMaterial();
		this.hook();

	}

	hook() {

		const W = this.world, closest = W.closest.bind( W ), tmp = {}, tp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			for ( const P of Object.values( PORTS ) ) {

				if ( ! P.solids || Math.abs( p.x - P.x ) > P.r + 40 || Math.abs( p.z - P.z ) > P.r + 40 ) continue;
				if ( P.box.distanceToPoint( p ) > ( best ? best.distance : maxD ) ) continue;
				const h = P.solids.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( h.point ).clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			return best;

		};

	}

	update( x, z ) {

		this.lodT --;
		for ( const P of Object.values( PORTS ) ) {

			const d = Math.hypot( x - P.x, z - P.z ) - P.r;
			if ( d < NEAR && P.state === 0 ) {

				if ( this.gltf ) { P.state = 2; try { this.build( P ); } catch ( e ) { console.warn( 'ships', e ); } }
				else if ( ! this.loading ) {

					this.loading = true;
					const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder );
					L.load( './models/cargo_ships.glb', o => { o.scene.updateMatrixWorld( true ); this.gltf = o; }, undefined, e => console.warn( 'ships', e ) );

				}

			}

			if ( ! P.group ) continue;
			P.group.visible = d < FAR;
			// which ships wear the full model: twice a second is plenty
			if ( P.group.visible && this.lodT <= 0 ) for ( const s of P.ships ) { const hi = Math.hypot( x - s.x, z - s.z ) - s.len / 2 < HI_R; if ( s.hi ) s.hi.visible = hi; if ( s.far ) s.far.visible = ! hi; if ( s.cargo ) s.cargo.visible = hi; }

		}

		if ( this.lodT <= 0 ) this.lodT = 30;

	}

	// a part of the file as plain floats in the model's frame (the file's positions are quantised under the node's own matrix)
	part( name ) {

		const src = this.gltf.scene.getObjectByName( name ), g = src.geometry, n = g.attributes.position.count, P = new Float32Array( n * 3 ), C = new Float32Array( n * 3 ), v = new THREE.Vector3();
		for ( let i = 0; i < n; i ++ ) { v.fromBufferAttribute( g.attributes.position, i ).applyMatrix4( src.matrixWorld ); P.set( [ v.x, v.y, v.z ], i * 3 ); C.set( [ g.attributes.color.getX( i ), g.attributes.color.getY( i ), g.attributes.color.getZ( i ) ], i * 3 ); }
		const o = new THREE.BufferGeometry(); o.setAttribute( 'position', new THREE.BufferAttribute( P, 3 ) ); o.setAttribute( 'color', new THREE.BufferAttribute( C, 3 ) );
		return g.index ? o.setIndex( Array.from( g.index.array ) ).toNonIndexed() : o;

	}

	// the full model of a kind of ship, merged once
	geo( s ) {

		const T = TYPES[ s.t ], key = s.t + ( s.gear ? '+gear' : '' );
		let g = this.geos.get( key );
		if ( ! g ) { const G = T.parts.map( p => this.part( p ) ); if ( s.gear && T.gear ) G.push( this.part( T.gear ) ); if ( s.t === 'container' ) G.push( houseGeo() ); g = mergeGeometries( G, false ); g.computeBoundingSphere(); this.geos.set( key, g ); }
		const fk = 'far.' + key + ( s.boxes ? '+boxes' : '' );
		let f = this.geos.get( fk ); if ( ! f ) this.geos.set( fk, f = farGeo( s.t, s.gear, s.boxes ) );
		return [ g, f ];

	}

	build( P ) {

		const g = P.group = staggerAdds( new THREE.Group() ); this.scene.add( g );
		const S = [], c = new THREE.Color();
		for ( const s of P.ships ) {

			const T = TYPES[ s.t ], M = matrixOf( s ), [ hi, far ] = this.geo( s );
			for ( const [ k, geo ] of [ [ 'hi', hi ], [ 'far', far ] ] ) { const m = s[ k ] = new THREE.Mesh( geo, this.mat ); m.matrixAutoUpdate = false; m.matrix.copy( M ); m.matrixWorldNeedsUpdate = true; m.castShadow = false; m.receiveShadow = false; m.userData.sh = 1; m.visible = k === 'far'; g.add( m ); } // (no shadow pass: a hull's shadow falls on the water)
			if ( s.boxes ) {

				// 40 ft boxes in bays along the ship, ten across, two to four high; no bay at the mast house amidships
				const P40 = [], C40 = [], m = new THREE.Matrix4(), q = new THREE.Quaternion();
				let seed = 7 + Math.round( Math.abs( s.x ) ); const rnd = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
				for ( let bx = - 68; bx <= 70; bx += 12.9 ) {

					if ( Math.abs( bx - 20 ) < 8 ) continue;
					const tiers = 2 + Math.floor( rnd() * 3 );
					for ( let r = 0; r < 10; r ++ ) for ( let t = 0; t < tiers - ( rnd() < 0.2 ? 1 : 0 ); t ++ ) { P40.push( m.compose( new THREE.Vector3( bx, 20.4 + t * 2.62, - 11.6 + r * 2.58 ), q, ONE ).clone() ); C40.push( BOX_COLOURS[ Math.floor( rnd() * BOX_COLOURS.length ) ] ); }

				}

				const im = s.cargo = new THREE.InstancedMesh( new THREE.BoxGeometry( 12.2, 2.59, 2.44 ), this.boxMat, P40.length );
				P40.forEach( ( B, i ) => { im.setMatrixAt( i, B ); im.setColorAt( i, c.setHex( C40[ i ] ) ); } );
				im.matrixAutoUpdate = false; im.matrix.copy( M ); im.matrixWorldNeedsUpdate = true; im.computeBoundingSphere(); im.userData.sh = 1; im.visible = false; g.add( im );

			}

			if ( s.own ) continue;
			// what a car hits: the hull as a prism to the deck, the bow run to a point
			const hl = T.len / 2, hb = T.beam / 2, sh = new THREE.Shape( [ [ - hl, - hb ], [ hl * 0.62, - hb ], [ hl, 0 ], [ hl * 0.62, hb ], [ - hl, hb ] ].map( ( [ a, b ] ) => new THREE.Vector2( a, b ) ) );
			const pg = new THREE.ExtrudeGeometry( sh, { depth: T.deck, bevelEnabled: false } ).rotateX( Math.PI / 2 ).translate( 0, T.deck, 0 ).applyMatrix4( M ).toNonIndexed();
			for ( const a of Object.keys( pg.attributes ) ) if ( a !== 'position' ) pg.deleteAttribute( a );
			S.push( pg );

		}

		this.lodT = 0;
		if ( S.length ) {

			const sg = mergeGeometries( S, false );
			P.solids = new MeshBVH( sg ); sg.boundsTree = P.solids;
			sg.computeBoundingBox(); P.box = sg.boundingBox.clone().expandByScalar( 1 );

		}

	}

}
