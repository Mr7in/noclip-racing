// Lists what a raw wheel file holds: every mesh node with its material, triangle count and world bounds.
// node wheel-inspect.mjs <dir or file> ...
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.decoder': MeshoptDecoder } );
const files = [];
for ( const a of process.argv.slice( 2 ) ) { if ( statSync( a ).isDirectory() ) for ( const f of readdirSync( a ).sort() ) { if ( f.endsWith( '.glb' ) ) files.push( join( a, f ) ); } else files.push( a ); }
const f2 = v => v.map( x => x.toFixed( 3 ) ).join( ' ' );
for ( const f of files ) {

	const doc = await io.read( f ), root = doc.getRoot();
	const sb = getBounds( root.listScenes()[ 0 ] );
	console.log( '\n==', f.split( '/' ).pop(), 'size', f2( sb.max.map( ( v, i ) => v - sb.min[ i ] ) ), 'tex', root.listTextures().map( t => ( t.getSize() || [] ).join( 'x' ) + ':' + Math.round( t.getImage().byteLength / 1024 ) + 'k' ).join( ' ' ) );
	let tot = 0;
	for ( const n of root.listNodes() ) {

		const m = n.getMesh(); if ( ! m ) continue;
		const b = getBounds( n );
		for ( const p of m.listPrimitives() ) {

			const t = ( p.getIndices() ? p.getIndices().getCount() : p.getAttribute( 'POSITION' ).getCount() ) / 3; tot += t;
			const mat = p.getMaterial();
			console.log( ' ', ( n.getName() || '?' ).slice( 0, 28 ).padEnd( 28 ), ( mat ? mat.getName() : '-' ).slice( 0, 22 ).padEnd( 22 ), String( t ).padStart( 7 ), 'min', f2( b.min ), 'max', f2( b.max ), mat ? 'c ' + f2( mat.getBaseColorFactor().slice( 0, 3 ) ) + ' m' + mat.getMetallicFactor() + ' r' + mat.getRoughnessFactor().toFixed( 2 ) + ( mat.getBaseColorTexture() ? ' T' : '' ) : '' );

		}

	}

	console.log( '  total', tot );

}
