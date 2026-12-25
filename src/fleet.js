import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import DATA from './fleet-data.json';
import { staggerAdds } from './reveal.js';

// The town's parked public transport (Martin, 23 Dec 2026: "otsi nendele trollidele mingisugune mudel Sketchfabist, tee need trollid ikkagi ilusad"): the trolley park's
// trolleys, Elron's trains at Balti jaam with their own names, the Lux Express coaches of the bus station. One file, public/models/fleet.glb (scripts/models/fleet/build.sh:
// real models thinned to 7 000 triangles, the livery painted in one atlas a vehicle), a light level beyond HI m, both instanced; places: src/fleet-data.json (places.py).
// Numbers and names are one mesh of small boards a site. Every vehicle is solid (a box) through world.closest.

const HI = { trolley: 42, lux: 42, elron_cab: 120, elron_mid: 120 }, NEAR = 900, FAR = 1300, Y = new THREE.Vector3( 0, 1, 0 ), ONE = new THREE.Vector3( 1, 1, 1 );
const BOX = { trolley: [ [ - 5.93, 6.1, 0.3, 3.3, 1.28 ] ], lux: [ [ - 6.8, 6.7, 0.3, 3.95, 1.4 ] ], elron_cab: [ [ 9.3, 28.6, 0.3, 4.1, 1.75 ], [ 28.6, 30.6, 0.3, 2.4, 1.35 ] ], elron_mid: [ [ - 9.3, 9.3, 0.3, 4.1, 1.75 ] ] };
const MID = { elron_cab: 20 }; // where a model's own middle lies along it
const SITES = [ [ 'trolley' ], [ 'elron_cab', 'elron_mid' ], [ 'lux' ] ].map( K => { const V = DATA.filter( v => K.includes( v.k ) ), x = V.reduce( ( s, v ) => s + v.p[ 0 ], 0 ) / V.length, z = V.reduce( ( s, v ) => s + v.p[ 2 ], 0 ) / V.length;
	return { K, V, x, z, r: Math.max( ...V.map( v => Math.hypot( v.p[ 0 ] - x, v.p[ 2 ] - z ) ) ) + 34, group: null, solids: null }; } );
const matrixOf = p => new THREE.Matrix4().compose( new THREE.Vector3( p[ 0 ], p[ 1 ], p[ 2 ] ), new THREE.Quaternion().setFromAxisAngle( Y, Math.atan2( - p[ 4 ], p[ 3 ] ) ), ONE );

// boards of text on a vehicle: [ text, height, corner points of its middle line in the model's frame, 1 script letters / 2 the destination's amber ]. The side of a cab, both sides; its number high on the side and on the nose
function boards( v ) {

	if ( v.k === 'trolley' ) return [ [ v.n, 0.2, [ 6.135, 0.74, 0.62 + 0.2 ], [ 6.125, 0.74, 0.62 - 0.2 ] ] ];
	if ( v.k !== 'elron_cab' ) return [];
	return trainBoards( v.name, v.n, 'Tallinn' );

}

// what an Elron cab car wears besides its paint (scripts/models/fleet/flirt.py): its name on the white line, its number high behind the cab and under the windscreen, where it goes
export function trainBoards( name, n, to ) {

	const w = 0.1 * name.length, x0 = 27.0 - w / 2, x1 = 27.0 + w / 2, z = 1.735;
	return [ [ name, 0.2, [ x0, 1.36, z ], [ x1, 1.36, z ], 1 ], [ name, 0.2, [ x1, 1.36, - z ], [ x0, 1.36, - z ], 1 ],
		[ n, 0.17, [ 25.3, 3.12, 1.73 ], [ 25.8, 3.12, 1.73 ] ], [ n, 0.17, [ 25.8, 3.12, - 1.73 ], [ 25.3, 3.12, - 1.73 ] ], [ n, 0.17, [ 30.44, 1.6, 0.25 ], [ 30.44, 1.6, - 0.25 ] ], [ to, 0.2, [ 28.98, 3.23, 0.5 ], [ 28.98, 3.23, - 0.5 ], 2 ] ];

}

export class Fleet {

	constructor( world, scene ) { this.world = world; this.scene = scene; this.gltf = null; this.loading = false; this.t = 0; this.hook(); }

	hook() {

		const W = this.world, closest = W.closest.bind( W ), tmp = {};
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			for ( const S of SITES ) {

				if ( ! S.solids || Math.abs( p.x - S.x ) > S.r || Math.abs( p.z - S.z ) > S.r ) continue;
				const h = S.solids.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: h.point.clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}
			return best;

		};

	}

	// the models are there (or will be): f() when they are; the running trains (src/railway.js) ask too
	ready( f ) {

		if ( this.gltf ) { f(); return; }
		( this.wait || ( this.wait = [] ) ).push( f ); if ( this.loading ) return;
		this.loading = true; const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder ); L.load( './models/fleet.glb', o => { o.scene.updateMatrixWorld( true ); this.gltf = o; this.t = 0; for ( const g of this.wait.splice( 0 ) ) g(); }, undefined, e => console.warn( 'fleet', e ) );

	}

	update( x, z ) {

		if ( -- this.t > 0 ) return; this.t = 15;
		for ( const S of SITES ) {

			const d = Math.hypot( x - S.x, z - S.z ) - S.r;
			if ( ! S.solids && d < 200 ) this.solid( S );
			if ( d < NEAR && ! S.group ) {

				if ( this.gltf ) this.build( S );
				else if ( ! this.loading ) this.ready( () => {} );

			}
			if ( ! S.group ) continue;
			S.group.visible = d < FAR; if ( S.group.visible ) this.split( S, x, z );

		}

	}

	solid( S ) {

		const G = []; for ( const v of S.V ) for ( const [ a, b, y0, y1, w ] of BOX[ v.k ] ) G.push( new THREE.BoxGeometry( b - a, y1 - y0, w * 2 ).translate( ( a + b ) / 2, ( y0 + y1 ) / 2, 0 ).applyMatrix4( matrixOf( v.p ) ) );
		const g = mergeGeometries( G, false ); S.solids = new MeshBVH( g ); g.boundsTree = S.solids;

	}

	geo( name ) { // the file's quantised attributes under the node's own matrix -> plain metres

		const o = this.gltf.scene.getObjectByName( name ), g = o.geometry.clone(), P = g.attributes.position, n = P.count, a = new Float32Array( n * 3 ), v = new THREE.Vector3();
		for ( let i = 0; i < n; i ++ ) { v.fromBufferAttribute( P, i ).applyMatrix4( o.matrixWorld ); a.set( [ v.x, v.y, v.z ], i * 3 ); }
		g.setAttribute( 'position', new THREE.BufferAttribute( a, 3 ) ); 
		const map = o.material.map; map.anisotropy = 4; o.userData.m = o.userData.m || new THREE.MeshLambertMaterial( { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.2 } ); // (the paint's own share of light: a dark coach in its own shade read as a black block)
		return [ g, o.userData.m ];

	}

	build( S ) {

		const g = S.group = new THREE.Group(), sphere = new THREE.Sphere( new THREE.Vector3( S.x, S.V[ 0 ].p[ 1 ], S.z ), S.r ); S.parts = [];
		for ( const k of S.K ) {

			const V = S.V.filter( v => v.k === k ), part = { V, M: V.map( v => matrixOf( v.p ) ), key: '' };
			for ( const l of [ 'hi', 'lo' ] ) {

				const [ geo, mat ] = this.geo( k + '_' + l ); 				const im = part[ l ] = new THREE.InstancedMesh( geo, mat, V.length ); im.boundingSphere = sphere; im.receiveShadow = true; im.castShadow = false; im.userData.sh = 1; im.count = 0; g.add( im );

			}
			S.parts.push( part );

		}
		const T = this.text( S ); if ( T ) g.add( T );
		S.group.matrixAutoUpdate = false; staggerAdds( g ); this.scene.add( g );

	}

	// who wears the full model: written only when that changes
	split( S, x, z ) {

		for ( const P of S.parts ) {

			const near = P.V.map( v => { const m = MID[ v.k ] || 0; return Math.hypot( x - v.p[ 0 ] - v.p[ 3 ] * m, z - v.p[ 2 ] - v.p[ 4 ] * m ) < HI[ v.k ]; } ), key = near.map( Number ).join( '' );
			if ( key === P.key ) continue; P.key = key;
			P.hi.count = P.lo.count = 0; near.forEach( ( n, i ) => { const im = n ? P.hi : P.lo; im.setMatrixAt( im.count ++, P.M[ i ] ); } );
			for ( const im of [ P.hi, P.lo ] ) { im.instanceMatrix.needsUpdate = true; im.visible = im.count > 0; }

		}

	}

	text( S ) { return this.boardMesh( S.V.flatMap( v => { const M = matrixOf( v.p ); return boards( v ).map( b => ( { M, b } ) ); } ) ); }

	boardMesh( B ) { // one mesh of small boards of text: [ { M: the vehicle's matrix, b: a board } ]

		if ( ! B.length ) return null;
		const words = [ ...new Set( B.map( q => q.b[ 0 ] + '|' + ( q.b[ 4 ] || 0 ) ) ) ], H = 44, cols = 4, rows = Math.ceil( words.length / cols ), c = document.createElement( 'canvas' ); c.width = 1024; c.height = THREE.MathUtils.ceilPowerOfTwo( rows * H );
		const x = c.getContext( '2d' ), at = {}; x.fillStyle = '#ffffff'; x.textBaseline = 'middle'; x.textAlign = 'center';
		words.forEach( ( w, i ) => { const [ t, s ] = w.split( '|' ), cx = ( i % cols + 0.5 ) * 256, cy = ( Math.floor( i / cols ) + 0.5 ) * H; x.font = s === '1' ? 'italic 600 34px "Brush Script MT", "Segoe Script", Georgia, serif' : '700 34px Arial, Helvetica, sans-serif'; x.fillStyle = s === '2' ? '#ffb340' : s === '1' ? '#4a4b4e' : '#ffffff'; x.fillText( t, cx, cy, 250 ); at[ w ] = [ cx, cy, Math.min( 250, x.measureText( t ).width + 4 ) ]; } );
		const map = new THREE.CanvasTexture( c ); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
		const pos = [], uv = [], nor = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), u = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3();
		for ( const { M, b: [ t, h, p0, p1, s ] } of B ) {

			const [ cx, cy, w ] = at[ t + '|' + ( s || 0 ) ], hw = h * 0.62, W = hw * 2 * w / H / 2; a.fromArray( p0 ).applyMatrix4( M ); b.fromArray( p1 ).applyMatrix4( M ); u.copy( b ).sub( a ).normalize(); n.crossVectors( u, Y ).normalize(); a.add( b ).multiplyScalar( 0.5 ).addScaledVector( n, 0.03 );
			const k = pos.length / 3; for ( const [ i, j ] of [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] ) { q.copy( a ).addScaledVector( u, i * W ).addScaledVector( Y, j * hw ); pos.push( q.x, q.y, q.z ); nor.push( n.x, n.y, n.z ); uv.push( ( cx + i * w / 2 ) / c.width, 1 - ( cy - j * H / 2 ) / c.height ); } idx.push( k, k + 1, k + 2, k, k + 2, k + 3 );

		}
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( nor, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) ); g.setIndex( idx );
		const m = new THREE.Mesh( g, new THREE.MeshLambertMaterial( { map, transparent: true, alphaTest: 0.2, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } ) ); m.userData.sh = 1; return m;

	}

}
