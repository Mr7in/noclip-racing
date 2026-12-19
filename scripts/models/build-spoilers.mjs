// Turns the Sketchfab spoilers and wings of the tuning shop into one game file, public/models/spoilers.glb, and
// src/spoilers-data.json. One node "s_<id>" per wing, in the frame car.js mounts it in: the span along X and 1 wide
// (-0.5 .. 0.5), up +Y with the feet at y = 0, the car's nose towards +Z, z = 0 at the middle of the feet.
// Raw files: Martin's Downloads\tallinn-racing-cars\spoiler-*.glb (Sketchfab MCP) -> scripts/models/raw/spoilers/.
// Usage: node build-spoilers.mjs   (ALL=1 also builds every wing of the pack, to pick from on the check sheet)
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, join, textureCompress, meshopt, transformMesh, copyToDocument } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );
const RAW = process.argv[ 2 ] || 'raw/spoilers';

// keep( node name, material name, bounds ): the parts that are this wing. ax: which way the file's axes point in the game's
// frame, as [ new x, new y, new z ] each '+x' | '-x' | '+y' ... of the file (span, up, nose). paint: materials that take the
// car's body colour (the rest stay as they came: carbon, black, chrome). mat: fixes by material name.
// The pack lays ten wings out along z, each a blade (Material1) and its feet or end plates (Material2): `row` picks one.
const row = ( z0, z1 ) => ( n, m, b ) => ( b.min[ 2 ] + b.max[ 2 ] ) / 2 > z0 && ( b.min[ 2 ] + b.max[ 2 ] ) / 2 < z1;
const PACK = { src: 'spoiler-pack.glb', by: 'DevPoly3D', model: 'Ultimate Car Spoiler Pack | Game-Ready', ax: [ '+x', '+y', '+z' ], paint: [ 'Material1' ],
	mat: { Material1: m => { m.setBaseColorFactor( [ 0.6, 0.6, 0.62, 1 ] ); m.setRoughnessFactor( 0.35 ); }, Material2: m => { m.setBaseColorFactor( [ 0.02, 0.02, 0.022, 1 ] ); m.setRoughnessFactor( 0.45 ); } } };
const P = ( id, name, z0, z1 ) => ( { id, name, ...PACK, keep: row( z0, z1 ) } );
export const SPOILERS = process.env.ALL ? [ [ 3.0, 3.55 ], [ 3.55, 4.1 ], [ 2.45, 3.0 ], [ 1.75, 2.4 ], [ 0.98, 1.72 ], [ 0.36, 0.97 ], [ - 0.4, 0.2 ], [ - 1.15, - 0.6 ], [ - 1.95, - 1.42 ], [ - 3.1, - 1.98 ] ].map( ( r, i ) => P( 'p' + i, 'pack ' + i, ...r ) ) : [
	// names are the game's own (Martin, 19 Dec 2026), never a maker's
	P( 'duck', 'Ducktail', 3.55, 4.1 ),
	P( 'club', 'Club Sport', 2.45, 3.0 ),
	P( 'touring', 'Touring GT', 0.98, 1.72 ),
	P( 'step', 'Step GT', - 0.4, 0.2 ),
	P( 'twin', 'Twin Deck', - 1.15, - 0.6 ),
	{ id: 'street', name: 'Street Wing', src: 'spoiler-universal.glb', by: 'JollyFox', model: 'Universal Custom Car Spoiler', ax: [ '+x', '+y', '+z' ], keep: () => true, paint: [ 'body' ],
		// the file's three materials are all the same white: the blade takes the car's colour, its skin is carbon, the legs metal
		mat: { CarbonFiber: m => { m.setBaseColorFactor( [ 0.03, 0.03, 0.034, 1 ] ); m.setRoughnessFactor( 0.4 ); }, MyChrome: m => { m.setBaseColorFactor( [ 0.55, 0.56, 0.58, 1 ] ); m.setMetallicFactor( 1 ); m.setRoughnessFactor( 0.3 ); }, body: m => m.setBaseColorFactor( [ 0.6, 0.6, 0.62, 1 ] ) } },
	{ id: 'attack', name: 'Time Attack', src: 'spoiler-bcl.glb', by: 'Socksthecat', model: 'Big Country Labs Style Spoiler Wing', ax: [ '+x', '+y', '+z' ], keep: n => /^Object_(4|6|8|10|16|20|22|24|26)$/.test( n ) },
	{ id: 'circuit', name: 'Circuit Type 1', src: 'spoiler-voltex.glb', by: 'samceir', model: 'Voltex Type 1', ax: [ '+z', '+y', '-x' ], keep: () => true, tris: 6000 },
];
const FIX = JSON.parse( process.env.FIX || '{}' );
const out = new Document(); out.createBuffer();
const scene = out.createScene( 'spoilers' ), data = {};
mkdirSync( 'out', { recursive: true } );
const V = s => { const v = [ 0, 0, 0 ]; v[ 'xyz'.indexOf( s[ 1 ] ) ] = s[ 0 ] === '-' ? - 1 : 1; return v; };

for ( const W of SPOILERS ) {

	Object.assign( W, FIX[ W.id ] || {} );
	const doc = await io.read( `${RAW}/${W.src}` ), root = doc.getRoot(), sc = root.listScenes()[ 0 ];
	const parts = [];
	for ( const n of root.listNodes() ) {

		const mesh = n.getMesh(); if ( ! mesh ) continue;
		const world = n.getWorldMatrix(), m = mesh.clone();
		for ( const p of m.listPrimitives() ) { for ( const s of p.listSemantics() ) p.setAttribute( s, p.getAttribute( s ).clone() ); if ( p.getIndices() ) p.setIndices( p.getIndices().clone() ); }
		transformMesh( m, world );
		if ( det( world ) < 0 ) turn( m );
		for ( const p of m.listPrimitives() ) {

			const P = p.getAttribute( 'POSITION' ), b = { min: [ Infinity, Infinity, Infinity ], max: [ - Infinity, - Infinity, - Infinity ] }, v = [ 0, 0, 0 ];
			for ( let i = 0; i < P.getCount(); i ++ ) { P.getElement( i, v ); for ( let k = 0; k < 3; k ++ ) { b.min[ k ] = Math.min( b.min[ k ], v[ k ] ); b.max[ k ] = Math.max( b.max[ k ], v[ k ] ); } }
			const mt = p.getMaterial();
			if ( p.getMode() !== 4 || ! W.keep( n.getName(), mt ? mt.getName() : '', b ) ) m.removePrimitive( p );

		}
		if ( m.listPrimitives().length ) parts.push( m );

	}
	for ( const n of root.listNodes() ) n.dispose();
	if ( ! parts.length ) throw new Error( W.id + ': nothing kept' );

	// into the game's axes, then: span 1, feet on y = 0, the feet's middle at z = 0
	const rows = W.ax.map( V ), R = new Array( 16 ).fill( 0 );
	for ( let r = 0; r < 3; r ++ ) for ( let k = 0; k < 3; k ++ ) R[ k * 4 + r ] = rows[ r ][ k ];
	R[ 15 ] = 1;
	if ( det( R ) < 0 ) throw new Error( W.id + ': left-handed axes ' + W.ax );
	for ( const m of parts ) transformMesh( m, R );
	const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
	const each = f => { for ( const m of parts ) for ( const p of m.listPrimitives() ) { const P = p.getAttribute( 'POSITION' ), v = [ 0, 0, 0 ]; for ( let i = 0; i < P.getCount(); i ++ ) f( P.getElement( i, v ) ); } };
	each( v => { for ( let k = 0; k < 3; k ++ ) { lo[ k ] = Math.min( lo[ k ], v[ k ] ); hi[ k ] = Math.max( hi[ k ], v[ k ] ); } } );
	const span = hi[ 0 ] - lo[ 0 ], s = 1 / span, H = hi[ 1 ] - lo[ 1 ];
	let z0 = Infinity, z1 = - Infinity, f0 = Infinity, f1 = - Infinity;
	each( v => { if ( v[ 1 ] < lo[ 1 ] + H * 0.12 ) { z0 = Math.min( z0, v[ 2 ] ); z1 = Math.max( z1, v[ 2 ] ); f0 = Math.min( f0, v[ 0 ] ); f1 = Math.max( f1, v[ 0 ] ); } } );
	const cz = ( z0 + z1 ) / 2, cx = ( lo[ 0 ] + hi[ 0 ] ) / 2;
	const M = [ s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, - cx * s, - lo[ 1 ] * s, - cz * s, 1 ];
	for ( const m of parts ) { transformMesh( m, M ); sc.addChild( doc.createNode( 'part' ).setMesh( m ) ); }
	for ( const m of root.listMaterials() ) {

		if ( m.getMetallicFactor() > 0.5 && ! m.getMetallicRoughnessTexture() ) m.setRoughnessFactor( Math.max( 0.24, m.getRoughnessFactor() ) );
		m.setRoughnessFactor( Math.max( 0.12, m.getRoughnessFactor() ) );
		if ( W.mat && W.mat[ m.getName() ] ) W.mat[ m.getName() ]( m );

	}
	const cnt = () => root.listMeshes().reduce( ( a, m ) => a + m.listPrimitives().reduce( ( b, p ) => b + ( p.getIndices() ? p.getIndices().getCount() : p.getAttribute( 'POSITION' ).getCount() ) / 3, 0 ), 0 );
	await doc.transform( prune(), dedup(), join( { keepNamed: false } ), weld() );
	if ( W.tris && cnt() > W.tris ) await doc.transform( simplify( { simplifier: MeshoptSimplifier, ratio: W.tris / cnt(), error: 0.01, lockBorder: true } ) );
	await doc.transform( prune(), textureCompress( { encoder: sharp, targetFormat: 'webp', resize: [ 512, 512 ], quality: 76 } ) );
	const tris = root.listMeshes().reduce( ( a, m ) => a + m.listPrimitives().reduce( ( b, p ) => b + ( p.getIndices() ? p.getIndices().getCount() : p.getAttribute( 'POSITION' ).getCount() ) / 3, 0 ), 0 );
	const map = copyToDocument( out, doc, [ ...root.listMeshes() ] ), g = out.createNode( 's_' + W.id );
	for ( const m of root.listMeshes() ) g.addChild( out.createNode( 'p' ).setMesh( map.get( m ) ) );
	for ( const m of root.listMaterials() ) { const o = map.get( m ); if ( o ) o.setName( W.id + ':' + m.getName() ); }
	scene.addChild( g );
	// h: height, d: depth (chord with the feet), feet: how far apart the feet stand, all in spans
	data[ W.id ] = { name: W.name, h: + ( H * s ).toFixed( 3 ), d: + ( ( hi[ 2 ] - lo[ 2 ] ) * s ).toFixed( 3 ), feet: + ( ( f1 - f0 ) * s ).toFixed( 3 ), ...( W.paint ? { paint: W.paint } : {} ) };
	console.log( W.id.padEnd( 7 ), 'span', span.toPrecision( 4 ), 'h', ( H * s ).toFixed( 2 ), 'd', ( ( hi[ 2 ] - lo[ 2 ] ) * s ).toFixed( 2 ), 'feet', ( ( f1 - f0 ) * s ).toFixed( 2 ), 'tris', tris, 'mats', root.listMaterials().map( m => m.getName() ).join( ', ' ) );

}

const buf = out.getRoot().listBuffers()[ 0 ];
for ( const a of out.getRoot().listAccessors() ) a.setBuffer( buf );
for ( const b of out.getRoot().listBuffers().slice( 1 ) ) b.dispose();
await out.transform( prune(), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
await io.write( 'out/spoilers.glb', out );
writeFileSync( 'out/spoilers-data.json', JSON.stringify( data, null, '\t' ) + '\n' );
console.log( 'out/spoilers.glb, out/spoilers-data.json' );

function det( m ) { return m[ 0 ] * ( m[ 5 ] * m[ 10 ] - m[ 6 ] * m[ 9 ] ) - m[ 4 ] * ( m[ 1 ] * m[ 10 ] - m[ 2 ] * m[ 9 ] ) + m[ 8 ] * ( m[ 1 ] * m[ 6 ] - m[ 2 ] * m[ 5 ] ); }
function turn( mesh ) {

	for ( const p of mesh.listPrimitives() ) {

		let I = p.getIndices();
		if ( ! I ) { const n = p.getAttribute( 'POSITION' ).getCount(), a = new Uint32Array( n ); for ( let i = 0; i < n; i ++ ) a[ i ] = i; I = p.getAttribute( 'POSITION' ).clone().setType( 'SCALAR' ).setArray( a ); p.setIndices( I ); }
		const a = I.getArray().slice();
		for ( let i = 0; i < a.length; i += 3 ) { const t = a[ i + 1 ]; a[ i + 1 ] = a[ i + 2 ]; a[ i + 2 ] = t; }
		I.setArray( a );

	}

}
