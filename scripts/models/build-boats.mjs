// The moored boats of the small harbours (src/marinas.js) -> src/boats-geo.json
// Raw files (Sketchfab, all CC BY, fetched with the Sketchfab MCP to Martin's Downloads\laevad on 24 Dec 2026, copied to scripts/models/raw):
//   tr-boat-sail.glb     10660404, "Sailboat", d21d6e63411944dcb74fe326554b9a99 (one colour and under sail: `paint` takes the sails and the boom off and gives her a red bottom, a deck and an aluminium mast)
//   tr-boat-cruiser.glb  mehras1365, "Luxury Motor Yacht - Low Poly", 2b80fd50e49440049fb28eea0cf6b25e
//   tr-boat-fish.glb     muyayaconcept, "Low Poly Fishing Boat", 8554595b733c46ccabc6dc6a90adaa6f
// (An open day boat was looked for too: wallstreetgoat's speedboat is a generated mesh that falls apart when thinned, jeweljohn's file carries its backdrop.
// The day boat and the RIB stay the ones marinas.js draws itself.)
// Like the cargo ships (build-ships.mjs): one mesh a boat, a triangle's colour is its texture at the triangle's middle, thinned to `tris`.
// A harbour holds up to 200 of them in ONE merged mesh, so the budget is a few hundred triangles a boat.
// The frame marinas.js wants: bow +x, the waterline y = 0, centred, metres at the nominal length of scripts/marinas/defs.py `TYPES`.
// Written as plain numbers (positions in cm, colours 0..255, three vertices a triangle): the game needs no loader for them.
//   node scripts/models/build-boats.mjs [dump.json]   (needs @gltf-transform/core extensions, meshoptimizer, sharp: npm i --no-save ...)
import fs from 'fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptSimplifier.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.decoder': MeshoptDecoder } );
const RAW = 'scripts/models/raw/', OUT = 'src/boats-geo.json';
// bow: the file's axis the bow points along; len: metres; wl: the waterline's height over the model's lowest point, as a share of the hull's length; drop: node names left out
const PARTS = [
	{ name: 'sail', src: 'tr-boat-sail.glb', bow: process.env.SAIL_BOW || '+z', len: 10, wl: +( process.env.SAIL_WL || 0.2 ), tris: 420, paint: true },
	{ name: 'cruiser', src: 'tr-boat-cruiser.glb', bow: process.env.CRU_BOW || '+x', len: 9, wl: +( process.env.CRU_WL || 0.043 ), tris: 520, drop: /UnderwaterLED|Brass|MastLight|NavRed|NavGreen/ },
	{ name: 'fish', src: 'tr-boat-fish.glb', bow: process.env.FISH_BOW || '+x', len: 11, wl: +( process.env.FISH_WL || 0.13 ), tris: 480 },
];
const lin = c => c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;

async function read( P ) {

	const doc = await io.read( RAW + P.src ), root = doc.getRoot(), tex = new Map();
	for ( const m of root.listMaterials() ) {

		const t = m.getBaseColorTexture();
		if ( t && t.getImage() ) { const { data, info } = await sharp( Buffer.from( t.getImage() ) ).removeAlpha().raw().toBuffer( { resolveWithObject: true } ); tex.set( m, { data, w: info.width, h: info.height } ); }

	}

	const T = [], v = [ 0, 0, 0 ], uv = [ 0, 0 ], lo = [ 1e9, 1e9, 1e9 ], hi = [ - 1e9, - 1e9, - 1e9 ];
	for ( const node of root.listNodes() ) {

		const mesh = node.getMesh();
		if ( ! mesh || ( P.drop && P.drop.test( node.getName() ) ) ) continue;
		const w = node.getWorldMatrix();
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
					for ( let a = 0; a < 3; a ++ ) { lo[ a ] = Math.min( lo[ a ], q[ a ] ); hi[ a ] = Math.max( hi[ a ], q[ a ] ); }
					tri.push( q );
					if ( tc ) { tc.getElement( j, uv ); c[ 0 ] += uv[ 0 ] / 3; c[ 1 ] += uv[ 1 ] / 3; }

				}

				let col = [ f[ 0 ], f[ 1 ], f[ 2 ] ];
				if ( tx && tc ) {

					const px = ( ( c[ 0 ] % 1 ) + 1 ) % 1 * tx.w, py = ( ( c[ 1 ] % 1 ) + 1 ) % 1 * tx.h, s = [ 0, 0, 0 ]; let k = 0;
					for ( let dy = - 1; dy <= 1; dy ++ ) for ( let dx = - 1; dx <= 1; dx ++ ) { const X = Math.min( tx.w - 1, Math.max( 0, Math.round( px + dx ) ) ), Y = Math.min( tx.h - 1, Math.max( 0, Math.round( py + dy ) ) ), o = ( Y * tx.w + X ) * 3; s[ 0 ] += tx.data[ o ]; s[ 1 ] += tx.data[ o + 1 ]; s[ 2 ] += tx.data[ o + 2 ]; k ++; }
					col = s.map( ( q, a ) => lin( q / k / 255 ) * f[ a ] );

				}

				if ( flip ) tri.reverse();
				T.push( { p: tri, c: col.map( q => Math.round( q * 32 ) / 32 ) } );

			}

		}

	}

	return { T, lo, hi };

}

const out = {}, dump = {};
for ( const P of PARTS ) {

	const { T, lo, hi } = await read( P );
	const ax = P.bow.endsWith( 'x' ) ? 0 : 2, sg = P.bow[ 0 ] === '+' ? 1 : - 1, s = P.len / ( hi[ ax ] - lo[ ax ] );
	const mid = [ 0, 1, 2 ].map( a => ( lo[ a ] + hi[ a ] ) / 2 );
	const fr = q => { const a = ( q[ ax ] - mid[ ax ] ) * sg, o = ax === 0 ? 2 : 0, b = ( q[ o ] - mid[ o ] ) * sg * ( ax === 0 ? 1 : - 1 ); return [ a * s, ( q[ 1 ] - lo[ 1 ] ) * s - P.wl * P.len, b * s ]; };
	const key = new Map(), V = [], C = [], I = [];
	let TT = T;
	if ( P.paint ) {

		// a yacht at her berth: no sails (what stands over the deck and is wider along the boat than a mast), bottom, deck and mast painted by where a triangle lies
		TT = [];
		for ( const t of T ) {

			const q = t.p.map( fr ), ys = q.map( v => v[ 1 ] ), xs = q.map( v => v[ 0 ] ), up = Math.min( ...ys ) > 0.13 * P.len;
			if ( up && Math.max( ...xs ) - Math.min( ...xs ) > 0.07 * P.len ) continue;
			const e1 = [ 0, 1, 2 ].map( a => q[ 1 ][ a ] - q[ 0 ][ a ] ), e2 = [ 0, 1, 2 ].map( a => q[ 2 ][ a ] - q[ 0 ][ a ] ), n = [ e1[ 1 ] * e2[ 2 ] - e1[ 2 ] * e2[ 1 ], e1[ 2 ] * e2[ 0 ] - e1[ 0 ] * e2[ 2 ], e1[ 0 ] * e2[ 1 ] - e1[ 1 ] * e2[ 0 ] ], nl = Math.hypot( ...n ) || 1;
			const cy = ( ys[ 0 ] + ys[ 1 ] + ys[ 2 ] ) / 3;
			const c = up ? [ 0.5, 0.53, 0.56 ] : cy < 0.01 * P.len ? [ 0.19, 0.03, 0.03 ] : Math.abs( n[ 1 ] / nl ) > 0.85 ? [ 0.8, 0.77, 0.66 ] : [ 0.9, 0.91, 0.89 ];
			TT.push( { p: t.p, c } );

		}

	}
	for ( const t of TT ) for ( const q of t.p ) {

		const p = fr( q ), k = p.map( x => x.toFixed( 2 ) ).join() + '|' + t.c.join();
		let j = key.get( k );
		if ( j === undefined ) { j = V.length / 3; key.set( k, j ); V.push( ...p ); C.push( ...t.c ); }
		I.push( j );

	}

	let ind = new Uint32Array( I ); const n0 = ind.length / 3;
	if ( n0 > P.tris ) {

		[ ind ] = MeshoptSimplifier.simplify( ind, new Float32Array( V ), 3, P.tris * 3, 0.01, [ 'LockBorder' ] );
		if ( ind.length / 3 > P.tris * 1.3 ) [ ind ] = MeshoptSimplifier.simplify( ind, new Float32Array( V ), 3, P.tris * 3, 0.03 );
		if ( ind.length / 3 > P.tris * 1.3 ) [ ind ] = MeshoptSimplifier.simplifySloppy( ind, new Float32Array( V ), 3, null, P.tris * 3, 0.05 );

	}

	const p = [], c = [];
	for ( let i = 0; i < ind.length; i ++ ) { const j = ind[ i ] * 3, k = ind[ i - i % 3 ] * 3; p.push( Math.round( V[ j ] * 100 ), Math.round( V[ j + 1 ] * 100 ), Math.round( V[ j + 2 ] * 100 ) ); c.push( Math.round( C[ k ] * 255 ), Math.round( C[ k + 1 ] * 255 ), Math.round( C[ k + 2 ] * 255 ) ); }
	out[ P.name ] = { p, c }; dump[ P.name ] = { p, c };
	const b = [ 0, 1, 2 ].map( a => [ Math.min( ...p.filter( ( _, i ) => i % 3 === a ) ) / 100, Math.max( ...p.filter( ( _, i ) => i % 3 === a ) ) / 100 ] );
	console.log( P.name.padEnd( 8 ), n0, '->', ind.length / 3, 'triangles, box x', b[ 0 ], 'y', b[ 1 ], 'z', b[ 2 ] );

}

fs.writeFileSync( OUT, JSON.stringify( out ) );
if ( process.argv[ 2 ] ) fs.writeFileSync( process.argv[ 2 ], JSON.stringify( dump ) );
console.log( OUT, ( fs.statSync( OUT ).size / 1e3 ).toFixed( 0 ), 'kB' );
