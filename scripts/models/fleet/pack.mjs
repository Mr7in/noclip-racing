// pack.mjs TMP OUT: the dressed arrays (kinds.py: position, normal, uv a vertex) and their atlases -> public/models/fleet.glb, one mesh a vehicle and level (trolley_hi, trolley_lo, lux_hi ...)
import fs from 'fs'; import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'; import { meshopt, weld } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [ , , T, OUT ] = process.argv, doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(); doc.createExtension( EXTTextureWebP ).setRequired( true );
for ( const n of [ 'trolley', 'lux', 'elron_cab', 'elron_mid' ] ) {

	const tex = s => doc.createTexture( n + s ).setMimeType( 'image/webp' ).setImage( new Uint8Array( fs.readFileSync( `${ T }/${ n }${ s }.webp` ) ) );
	const m = doc.createMaterial( n ).setBaseColorTexture( tex( '' ) ).setMetallicFactor( 0 ).setRoughnessFactor( 1 );
	for ( const l of [ 'hi', 'lo' ] ) {

		const a = new Float32Array( fs.readFileSync( `${ T }/${ n }_${ l }.arr` ).buffer.slice( 0 ) ), c = a.length / 8, A = ( k, o ) => { const r = new Float32Array( c * k ); for ( let i = 0; i < c; i ++ ) for ( let j = 0; j < k; j ++ ) r[ i * k + j ] = a[ i * 8 + o + j ]; return r; };
		const at = ( t, r ) => doc.createAccessor().setType( t ).setArray( r ).setBuffer( buf );
		const p = doc.createPrimitive().setMaterial( m ).setAttribute( 'POSITION', at( 'VEC3', A( 3, 0 ) ) ).setAttribute( 'NORMAL', at( 'VEC3', A( 3, 3 ) ) ).setAttribute( 'TEXCOORD_0', at( 'VEC2', A( 2, 6 ) ) );
		scene.addChild( doc.createNode( `${ n }_${ l }` ).setMesh( doc.createMesh( `${ n }_${ l }` ).addPrimitive( p ) ) ); console.log( n, l, c / 3 );

	}

}
await doc.transform( weld(), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
await new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder } ).write( OUT, doc ); console.log( fs.statSync( OUT ).size );
