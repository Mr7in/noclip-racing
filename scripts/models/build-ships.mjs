// The cargo ships moored in the ports (src/ships.js) -> public/models/cargo_ships.glb
// Raw files (Sketchfab, all CC BY, fetched with the Sketchfab MCP to Martin's Downloads\laevad on 22 Dec 2026, copied to
// scripts/models/raw):
//   tr-cargo-general.glb   muyayaconcept, "Low-Poly General Cargo Vessel (Game Ready)", ce2f9b812db24421b0b2dcd5bb68536a
//   tr-bulk-carrier.glb    Gwenael_Herve, "Bulk Carrier - TFCC HERITAGE - IBEE Corp", e78b4f1fdc094a63bb7d6c24d8e7e7dd
//   tr-container-ship.glb  lavawave, "Container Ship", 4f7cf10593824061bfe2e36ffd823cde
// Martin, 22 Dec 2026: cargo ships at the quays of Kopli, Paldiski and Muuga. They are scenery seen from a quay or across a
// basin, and the map's detail is frozen until the weak devices hold 60 FPS, so like the depot's bus (build-bus.mjs): every
// ship is ONE mesh with the colours in the vertices, no textures, flat-shaded in the game, drawn instanced (one draw call a
// ship type). A triangle's colour is its texture read at the middle of the triangle (the general cargo ship is painted from
// a palette texture, the other two from painted sheets: their big colour fields survive, the lettering does not).
// Meshes in the file, each with the bow at +x, the keel on y = 0, centred, in metres at the ship's nominal length:
//   general    the coaster, 95 m
//   bulk       the bulk carrier's hull, deckhouse, funnel and mast, 170 m (no railings: 5 000 triangles nobody sees)
//   bulk_gear  its three deck cranes and four hatch covers (left off the ship Kopli vigursõit drives on; the small deck
//              fittings, 4 000 triangles, are left out of every ship)
//   container  the container ship with its cell guides, 190 m (the boxes on it are drawn by ships.js)
//   node scripts/models/build-ships.mjs   (needs @gltf-transform/core extensions functions, meshoptimizer, sharp: npm i --no-save ...)
import fs from 'fs';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );
const RAW = 'scripts/models/raw/', OUT = 'public/models/cargo_ships.glb';

// bow: the file's axis the bow points along; len: metres; keep / drop: node names; tris: the thinning target
const PARTS = [
	{ name: 'general', src: 'tr-cargo-general.glb', bow: process.env.GEN_BOW || '+x', len: 95, tris: 4000 },
	{ name: 'bulk', src: 'tr-bulk-carrier.glb', bow: '-z', len: 170, tris: 4200, keep: /^(Cargo_|SuperStructure|Cheminee|Mat B|Sol arriere|Encre)/ },
	{ name: 'bulk_gear', src: 'tr-bulk-carrier.glb', bow: '-z', len: 170, tris: 4200, keep: /^(Grue|Porte)/, frame: 'bulk' },
	{ name: 'container', src: 'tr-container-ship.glb', bow: process.env.CON_BOW || '+z', len: 190, tris: 11000 },
];
const lin = c => c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;

// every triangle of the wanted nodes: world positions and one colour
async function read( P ) {

	const doc = await io.read( RAW + P.src ), root = doc.getRoot(), tex = new Map();
	for ( const m of root.listMaterials() ) {

		const t = m.getBaseColorTexture();
		if ( t && t.getImage() ) { const { data, info } = await sharp( Buffer.from( t.getImage() ) ).removeAlpha().raw().toBuffer( { resolveWithObject: true } ); tex.set( m, { data, w: info.width, h: info.height } ); }

	}

	const T = [], v = [ 0, 0, 0 ], uv = [ 0, 0 ], lo = [ 1e9, 1e9, 1e9 ], hi = [ - 1e9, - 1e9, - 1e9 ], all = { lo: [ 1e9, 1e9, 1e9 ], hi: [ - 1e9, - 1e9, - 1e9 ] };
	for ( const node of root.listNodes() ) {

		const mesh = node.getMesh();
		if ( ! mesh ) continue;
		const use = ! P.keep || P.keep.test( node.getName() ), w = node.getWorldMatrix();
		const flip = w[ 0 ] * ( w[ 5 ] * w[ 10 ] - w[ 6 ] * w[ 9 ] ) - w[ 4 ] * ( w[ 1 ] * w[ 10 ] - w[ 2 ] * w[ 9 ] ) + w[ 8 ] * ( w[ 1 ] * w[ 6 ] - w[ 2 ] * w[ 5 ] ) < 0;
		for ( const prim of mesh.listPrimitives() ) {

			if ( prim.getMode() !== 4 ) continue;
			const pos = prim.getAttribute( 'POSITION' ), tc = prim.getAttribute( 'TEXCOORD_0' ), idx = prim.getIndices(), m = prim.getMaterial(), f = m ? m.getBaseColorFactor() : [ 0.6, 0.6, 0.6, 1 ], tx = tex.get( m );
			const n = idx ? idx.getCount() : pos.getCount();
			for ( let i = 0; i + 2 < n; i += 3 ) {

				const tri = [], c = [ 0, 0 ];
				for ( let k = 0; k < 3; k ++ ) {

					const j = idx ? idx.getScalar( i + k ) : i + k;
					pos.getElement( j, v );
					const q = [ w[ 0 ] * v[ 0 ] + w[ 4 ] * v[ 1 ] + w[ 8 ] * v[ 2 ] + w[ 12 ], w[ 1 ] * v[ 0 ] + w[ 5 ] * v[ 1 ] + w[ 9 ] * v[ 2 ] + w[ 13 ], w[ 2 ] * v[ 0 ] + w[ 6 ] * v[ 1 ] + w[ 10 ] * v[ 2 ] + w[ 14 ] ];
					for ( let a = 0; a < 3; a ++ ) { all.lo[ a ] = Math.min( all.lo[ a ], q[ a ] ); all.hi[ a ] = Math.max( all.hi[ a ], q[ a ] ); if ( use ) { lo[ a ] = Math.min( lo[ a ], q[ a ] ); hi[ a ] = Math.max( hi[ a ], q[ a ] ); } }
					tri.push( q );
					if ( tc ) { tc.getElement( j, uv ); c[ 0 ] += uv[ 0 ] / 3; c[ 1 ] += uv[ 1 ] / 3; }

				}

				if ( ! use ) continue;
				let col = [ f[ 0 ], f[ 1 ], f[ 2 ] ];
				if ( tx && tc ) {

					// the mean of a 5 x 5 patch round the triangle's middle (a painted sheet has grime in it)
					const px = ( ( c[ 0 ] % 1 ) + 1 ) % 1 * tx.w, py = ( ( c[ 1 ] % 1 ) + 1 ) % 1 * tx.h, s = [ 0, 0, 0 ]; let k = 0;
					for ( let dy = - 2; dy <= 2; dy ++ ) for ( let dx = - 2; dx <= 2; dx ++ ) { const X = Math.min( tx.w - 1, Math.max( 0, Math.round( px + dx ) ) ), Y = Math.min( tx.h - 1, Math.max( 0, Math.round( py + dy ) ) ), o = ( Y * tx.w + X ) * 3; s[ 0 ] += tx.data[ o ]; s[ 1 ] += tx.data[ o + 1 ]; s[ 2 ] += tx.data[ o + 2 ]; k ++; }
					col = s.map( ( q, a ) => lin( q / k / 255 ) * f[ a ] );

				}

				if ( flip ) tri.reverse();
				T.push( { p: tri, c: col.map( q => Math.round( q * 40 ) / 40 ) } );

			}

		}

	}

	return { T, lo, hi, all };

}

const frames = {};
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene();
const mat = doc.createMaterial( 'ship' ).setBaseColorFactor( [ 1, 1, 1, 1 ] ).setRoughnessFactor( 0.8 ).setMetallicFactor( 0 ).setDoubleSided( true );
for ( const P of PARTS ) {

	const { T, all } = await read( P );
	// the frame: bow to +x, y up, the whole ship's box centred, its keel on y = 0, scaled to its length (a part keeps its ship's frame)
	const ax = P.bow.endsWith( 'x' ) ? 0 : 2, sg = P.bow[ 0 ] === '+' ? 1 : - 1, s = P.len / ( all.hi[ ax ] - all.lo[ ax ] );
	const mid = [ 0, 1, 2 ].map( a => ( all.lo[ a ] + all.hi[ a ] ) / 2 );
	const fr = q => { const a = ( q[ ax ] - mid[ ax ] ) * sg, o = ax === 0 ? 2 : 0, b = ( q[ o ] - mid[ o ] ) * sg * ( ax === 0 ? 1 : - 1 ); return [ a * s, ( q[ 1 ] - all.lo[ 1 ] ) * s, b * s ]; };
	const key = new Map(), V = [], C = [], I = [];
	for ( const t of T ) for ( const q of t.p ) {

		const p = fr( q ), k = p.map( x => x.toFixed( 2 ) ).join() + '|' + t.c.join();
		let j = key.get( k );
		if ( j === undefined ) { j = V.length / 3; key.set( k, j ); V.push( ...p ); C.push( ...t.c ); }
		I.push( j );

	}

	let ind = new Uint32Array( I );
	const n0 = ind.length / 3;
	if ( n0 > P.tris ) {

		// vertices are split where the colour changes, so the colour fields' edges are borders and stay; what is left over the target goes with the sloppy pass
		[ ind ] = MeshoptSimplifier.simplify( ind, new Float32Array( V ), 3, P.tris * 3, 0.004 * P.len / 10, [ 'LockBorder' ] );
		if ( ind.length / 3 > P.tris * 1.35 ) [ ind ] = MeshoptSimplifier.simplify( ind, new Float32Array( V ), 3, P.tris * 3, 0.012 * P.len / 10 );

	}

	const map = new Map(), V2 = [], C2 = [], I2 = new Uint32Array( ind.length );
	for ( let i = 0; i < ind.length; i ++ ) { let j = map.get( ind[ i ] ); if ( j === undefined ) { j = V2.length / 3; map.set( ind[ i ], j ); V2.push( V[ ind[ i ] * 3 ], V[ ind[ i ] * 3 + 1 ], V[ ind[ i ] * 3 + 2 ] ); C2.push( C[ ind[ i ] * 3 ], C[ ind[ i ] * 3 + 1 ], C[ ind[ i ] * 3 + 2 ] ); } I2[ i ] = j; }
	const prim = doc.createPrimitive()
		.setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( V2 ) ).setBuffer( buf ) )
		.setAttribute( 'COLOR_0', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( C2 ) ).setBuffer( buf ) )
		.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( I2 ).setBuffer( buf ) ).setMaterial( mat );
	scene.addChild( doc.createNode( P.name ).setMesh( doc.createMesh( P.name ).addPrimitive( prim ) ) );
	const lo = [ 1e9, 1e9, 1e9 ], hi = [ - 1e9, - 1e9, - 1e9 ];
	for ( let i = 0; i < V2.length; i += 3 ) for ( let a = 0; a < 3; a ++ ) { lo[ a ] = Math.min( lo[ a ], V2[ i + a ] ); hi[ a ] = Math.max( hi[ a ], V2[ i + a ] ); }
	console.log( P.name.padEnd( 10 ), n0, '->', I2.length / 3, 'triangles', V2.length / 3, 'vertices, box', lo.map( v => v.toFixed( 1 ) ).join( ' ' ), '|', hi.map( v => v.toFixed( 1 ) ).join( ' ' ) );

}

await doc.transform( meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
await io.write( OUT, doc );
console.log( OUT, ( fs.statSync( OUT ).size / 1e3 ).toFixed( 0 ), 'kB' );
