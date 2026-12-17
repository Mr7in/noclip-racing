import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stagger } from './reveal.js';

// The Viru gate (Kaardipatrull mxmdvche, 17 Dec 2026: "Viru tänava algus on teistsugune, vaata pilte"): the two round towers
// with their red tiled cone roofs that stand either side of Viru tänav where it enters the Old Town were missing (the city's
// building model has no such shapes there; the square ran straight into the street). Measured on the 1 m lidar (sheet 588542):
// the square at 7.0 m, the north tower's eaves ~11 m over it and its apex 16 m, the south one's 10.5 / 15 m, both 2.9..3.0 m
// in radius; the street between them (8.8 m clear) and the 2.4 m path south of the south tower stay free. Solid for the car.
const TOWERS = [
	{ x: 576.0, z: 5.3, r: 2.9, eave: 11.0, apex: 16.0 },
	{ x: 573.4, z: 20.0, r: 3.0, eave: 10.5, apex: 15.0 },
];
// the flower stalls (Viru väravate lilleturg): one red-roofed row against the terrace wall south-east of the gate, x 581..643 (2023
// photo: the roof band; its front laid 0.15 m in front of the game's terrace wall face, measured by rays). Bays of 2.5 m, open
// fronts with flowers, the roof rising from 2.7 m at the front (0.6 m overhang) to 3.4 m at the back.
const STALLS = { a: [ 581, 21.73 ], b: [ 643, 17.67 ], off: - 0.15, depth: 3.6, eave: 2.7, back: 3.4, bay: 2.5 };
const CX = 575, CZ = 12, NEAR = 700, SHOW = 1600;

export const clearAt = ( x, z ) => TOWERS.some( T => Math.hypot( x - T.x, z - T.z ) < T.r + 0.6 ); // no lamps, benches or trees in a tower

// one stall bay: a green fascia with the name band, the open front with buckets of flowers, a counter
function bayTex() {

	const c = document.createElement( 'canvas' ); c.width = 256; c.height = 256;
	const g = c.getContext( '2d' );
	g.fillStyle = '#e9e4d8'; g.fillRect( 0, 0, 256, 256 );
	g.fillStyle = '#2f5d3a'; g.fillRect( 0, 0, 256, 34 ); g.fillStyle = '#f2efe6'; g.fillRect( 40, 12, 176, 8 );
	g.fillStyle = '#1f1d1b'; g.fillRect( 14, 40, 228, 140 );
	const F = [ '#e0384c', '#f4c430', '#f7f2f5', '#e86aa8', '#8b3fbf', '#ff7f2a', '#d9e85a' ];
	for ( let k = 0; k < 380; k ++ ) { g.fillStyle = F[ Math.random() * F.length | 0 ]; const x = 18 + Math.random() * 220, y = 70 + Math.random() * 145; g.beginPath(); g.arc( x, y, 3 + Math.random() * 4, 0, 6.3 ); g.fill(); }
	for ( let k = 0; k < 120; k ++ ) { g.fillStyle = '#3f7a32'; g.fillRect( 18 + Math.random() * 220, 90 + Math.random() * 120, 2, 8 ); }
	g.fillStyle = '#8a8378'; g.fillRect( 0, 214, 256, 42 ); g.fillStyle = '#6f685e'; g.fillRect( 0, 214, 256, 4 );
	g.fillStyle = '#d8d2c4'; g.fillRect( 0, 34, 14, 222 ); g.fillRect( 242, 34, 14, 222 );
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
	return t;

}

// limestone render: rough off-white with a little noise; tiles: red rows (v runs up the cone)
function stoneTex() {

	const c = document.createElement( 'canvas' ); c.width = c.height = 128;
	const g = c.getContext( '2d' );
	g.fillStyle = '#e6e1d6'; g.fillRect( 0, 0, 128, 128 );
	for ( let k = 0; k < 900; k ++ ) { const v = 200 + Math.random() * 45 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 18},0.5)`; g.fillRect( Math.random() * 128, Math.random() * 128, 2 + Math.random() * 5, 1 + Math.random() * 3 ); }
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
	return t;

}
function tileTex() {

	const c = document.createElement( 'canvas' ); c.width = 64; c.height = 128;
	const g = c.getContext( '2d' );
	g.fillStyle = '#b5532c'; g.fillRect( 0, 0, 64, 128 );
	for ( let r = 0; r < 16; r ++ ) {

		g.fillStyle = 'rgba(70,25,12,0.55)'; g.fillRect( 0, r * 8, 64, 2 );
		for ( let k = 0; k < 8; k ++ ) { const v = Math.random() * 30 - 15; g.fillStyle = `rgba(${200 + v | 0},${95 + v | 0},${55 + v | 0},0.35)`; g.fillRect( k * 8 + ( r % 2 ) * 4, r * 8 + 2, 7, 6 ); }

	}
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
	return t;

}

export class ViruGate {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group(); this.group.visible = false;
		scene.add( this.group );
		this.state = 0;
		this.hook();

	}

	pending( x, z ) { return this.state !== 2 && Math.hypot( x - CX, z - CZ ) < 200; }

	update( dt, x, z ) {

		const d = Math.hypot( x - CX, z - CZ );
		if ( this.state === 0 && d < NEAR ) { this.state = 1; this.build().catch( e => { console.warn( 'virugate', e ); this.state = 0; } ); }
		this.group.visible = this.state === 2 && d < SHOW;

	}

	hook() {

		const W = this.world, me = this;
		const closest = W.closest.bind( W ), raycast = W.raycast.bind( W );
		const tmp = {}, tp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( me.bvh && me.box.distanceToPoint( p ) <= ( best ? best.distance : maxD ) ) {

				const h = me.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( h.point ).clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			return best;

		};
		const ray = new THREE.Raycaster();
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			if ( me.solidMesh && me.box.distanceToPoint( origin ) <= far ) {

				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( me.solidMesh, false );
				if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];

			}

			return best;

		};

	}

	async build() {

		const W = this.world;
		const keys = new Set();
		for ( const T of TOWERS ) keys.add( W.tileKey( T.x + 542000, - T.z + 6589000 ).join( ',' ) );
		await Promise.all( [ ...keys ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) );
		for ( let t = 0; t < 240 && ! ( W.roads && TOWERS.every( T => W.roads.rasterAt( T.x, T.z ) ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		const stone = new THREE.MeshStandardMaterial( { map: stoneTex(), roughness: 0.95, metalness: 0, emissive: 0x4a4740 } ); // (pale limestone: lit like the light facades round it)
		const tiles = new THREE.MeshStandardMaterial( { map: tileTex(), roughness: 0.8, metalness: 0 } );
		const dark = new THREE.MeshStandardMaterial( { color: 0x2a2724, roughness: 0.9, metalness: 0 } );
		const solid = [];
		for ( const T of TOWERS ) {

			// the lowest ground round the tower (the square slopes a little): the wall goes 0.5 m into it
			let y0 = Infinity;
			for ( let k = 0; k < 12; k ++ ) { const a = k / 12 * Math.PI * 2; y0 = Math.min( y0, W.ground( T.x + Math.cos( a ) * T.r, T.z + Math.sin( a ) * T.r, W.height( T.x, T.z ) + 3 ) ); }
			if ( ! isFinite( y0 ) ) y0 = 7.0;
			const H = T.eave + 0.5, base = y0 - 0.5;
			// the round wall (texture: 1 m of stone per unit), a slightly wider plinth, a string course under the eaves
			const wall = new THREE.CylinderGeometry( T.r, T.r * 1.03, H, 32, 1, true ).translate( T.x, base + H / 2, T.z );
			const uv = wall.attributes.uv; for ( let k = 0; k < uv.count; k ++ ) uv.setXY( k, uv.getX( k ) * T.r * 2 * Math.PI / 3, uv.getY( k ) * H / 3 );
			const plinth = new THREE.CylinderGeometry( T.r * 1.06, T.r * 1.1, 1.3, 32, 1, true ).translate( T.x, base + 0.65, T.z );
			const ring = new THREE.CylinderGeometry( T.r * 1.05, T.r * 1.05, 0.35, 32, 1, true ).translate( T.x, base + H - 0.6, T.z );
			const stoneG = mergeGeometries( [ wall, plinth, ring ] );
			const mw = new THREE.Mesh( stoneG, stone ); mw.castShadow = mw.receiveShadow = true; this.group.add( mw );
			// the roof: a cone from the eaves (0.35 m overhang) to the apex, and its underside
			const rr = T.r + 0.35, ch = T.apex - T.eave;
			const cone = new THREE.ConeGeometry( rr, ch, 32, 1, true ).translate( T.x, y0 + T.eave + ch / 2, T.z );
			const cu = cone.attributes.uv; for ( let k = 0; k < cu.count; k ++ ) cu.setXY( k, cu.getX( k ) * 6, cu.getY( k ) * ch * 2.2 );
			const mc = new THREE.Mesh( cone, tiles ); mc.castShadow = true; this.group.add( mc );
			const under = new THREE.CircleGeometry( rr, 32 ).rotateX( Math.PI / 2 ).translate( T.x, y0 + T.eave, T.z );
			this.group.add( new THREE.Mesh( under, dark ) );
			// a finial and the loopholes: narrow dark slits on three levels, turned away from each other
			const fin = new THREE.CylinderGeometry( 0.05, 0.08, 1.2, 6 ).translate( T.x, y0 + T.apex + 0.5, T.z );
			const slits = [ fin ];
			for ( const [ h, a0 ] of [ [ 3.2, 0.4 ], [ 6.4, 1.3 ], [ 9.0, 0.9 ] ] ) for ( let k = 0; k < 3; k ++ ) {

				const a = a0 + k * Math.PI * 2 / 3;
				slits.push( new THREE.BoxGeometry( 0.22, 1.1, 0.12 ).rotateY( - a + Math.PI / 2 ).translate( T.x + Math.cos( a ) * ( T.r + 0.02 ), y0 + h, T.z + Math.sin( a ) * ( T.r + 0.02 ) ) );

			}
			this.group.add( new THREE.Mesh( mergeGeometries( slits ), dark ) );
			solid.push( new THREE.CylinderGeometry( T.r * 1.06, T.r * 1.06, H, 24 ).translate( T.x, base + H / 2, T.z ) );

		}
		// the flower stalls: bay by bay along the wall, each on the ground at its front
		{

			const S = STALLS, [ ax, az ] = S.a, [ bx, bz ] = S.b, L = Math.hypot( bx - ax, bz - az ), dx = ( bx - ax ) / L, dz = ( bz - az ) / L;
			const px = - dz, pz = dx; // towards the wall (+z side)
			const n = Math.round( L / S.bay ), fronts = [], roofs = [], ends = [];
			const q = ( P, A, B, C, D ) => P.push( ...A, ...B, ...C, ...A, ...C, ...D );
			const uvs = [], ruv = [];
			for ( let k = 0; k < n; k ++ ) {

				const t0 = k * L / n, t1 = ( k + 1 ) * L / n;
				const x0 = ax + dx * t0 + px * S.off, z0 = az + dz * t0 + pz * S.off, x1 = ax + dx * t1 + px * S.off, z1 = az + dz * t1 + pz * S.off;
				const yb = W.ground( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2, W.height( x0, z0 ) + 3 );
				const y0 = yb - 0.3, ye = yb + S.eave, yk = yb + S.back, o = 0.6, D = S.depth;
				q( fronts, [ x0, y0, z0 ], [ x1, y0, z1 ], [ x1, ye, z1 ], [ x0, ye, z0 ] );
				uvs.push( 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1 );
				q( roofs, [ x0 - px * o, ye - 0.15, z0 - pz * o ], [ x1 - px * o, ye - 0.15, z1 - pz * o ], [ x1 + px * D, yk, z1 + pz * D ], [ x0 + px * D, yk, z0 + pz * D ] );
				ruv.push( 0, 0, 1.2, 0, 1.2, 2.6, 0, 0, 1.2, 2.6, 0, 2.6 );
				if ( k === 0 || k === n - 1 ) { const [ ex, ez ] = k === 0 ? [ x0, z0 ] : [ x1, z1 ]; q( ends, [ ex, y0, ez ], [ ex + px * D, y0, ez + pz * D ], [ ex + px * D, yk, ez + pz * D ], [ ex, ye, ez ] ); }
				solid.push( new THREE.BoxGeometry( L / n, S.eave + 0.3, D ).translate( 0, ( S.eave + 0.3 ) / 2, D / 2 ).rotateY( Math.atan2( - dz, dx ) ).translate( x0 + ( x1 - x0 ) / 2, y0, z0 + ( z1 - z0 ) / 2 ) );

			}
			const geo = ( P, U ) => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); if ( U ) g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) ); g.computeVertexNormals(); return g; };
			const bay = new THREE.MeshStandardMaterial( { map: bayTex(), roughness: 0.9, metalness: 0, side: THREE.DoubleSide, emissive: 0x161514 } );
			const mf = new THREE.Mesh( geo( fronts, uvs ), bay ); mf.receiveShadow = true; this.group.add( mf );
			const roofM = new THREE.MeshStandardMaterial( { map: tileTex(), roughness: 0.8, metalness: 0, side: THREE.DoubleSide } );
			const mr = new THREE.Mesh( geo( roofs, ruv ), roofM ); mr.castShadow = mr.receiveShadow = true; this.group.add( mr );
			const me = new THREE.Mesh( geo( ends ), new THREE.MeshStandardMaterial( { color: 0xd8d2c4, roughness: 0.95, side: THREE.DoubleSide, emissive: 0x2a2925 } ) ); this.group.add( me );

		}
		const sg = mergeGeometries( solid.map( g => { const n = g.index ? g.toNonIndexed() : g; for ( const k of Object.keys( n.attributes ) ) if ( k !== 'position' ) n.deleteAttribute( k ); return n; } ) );
		this.bvh = new MeshBVH( sg ); sg.boundsTree = this.bvh; sg.computeBoundingBox();
		this.box = sg.boundingBox.clone().expandByScalar( 1 );
		this.solidMesh = new THREE.Mesh( sg ); this.solidMesh.updateMatrixWorld();
		stagger( this.group );
		this.state = 2;

	}

}
