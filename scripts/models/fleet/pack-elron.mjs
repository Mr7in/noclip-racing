// pack-elron.mjs TMP GLB : puts flirt.py's train (elron_cab, elron_mid: hi, lo, one atlas each) into public/models/fleet.glb in place of what stood there; the trolley and the coach stay as they are.
import fs from 'fs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { meshopt, weld, prune, dedup } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const [ , , T, OUT ] = process.argv, io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } ), doc = await io.read( OUT ), R = doc.getRoot(), buf = R.listBuffers()[ 0 ], scene = R.listScenes()[ 0 ];
for ( const n of [ 'elron_cab', 'elron_mid' ] ) {

	for ( const o of R.listNodes() ) if ( o.getName().startsWith( n ) ) { const m = o.getMesh(); o.dispose(); if ( m ) m.dispose(); }
	for ( const m of R.listMaterials() ) if ( m.getName() === n ) { const t = m.getBaseColorTexture(); m.dispose(); if ( t ) t.dispose(); }
	const tex = doc.createTexture( n ).setMimeType( 'image/webp' ).setImage( new Uint8Array( fs.readFileSync( `${ T }/${ n }.webp` ) ) ), mat = doc.createMaterial( n ).setBaseColorTexture( tex ).setMetallicFactor( 0 ).setRoughnessFactor( 1 );
	for ( const l of [ 'hi', 'lo' ] ) {

		const b = fs.readFileSync( `${ T }/${ n }_${ l }.arr` ), a = new Float32Array( b.buffer.slice( b.byteOffset, b.byteOffset + b.length ) ), c = a.length / 8, A = ( k, o ) => { const r = new Float32Array( c * k ); for ( let i = 0; i < c; i ++ ) for ( let j = 0; j < k; j ++ ) r[ i * k + j ] = a[ i * 8 + o + j ]; return r; };
		const at = ( t, r ) => doc.createAccessor().setType( t ).setArray( r ).setBuffer( buf ), p = doc.createPrimitive().setMaterial( mat ).setAttribute( 'POSITION', at( 'VEC3', A( 3, 0 ) ) ).setAttribute( 'NORMAL', at( 'VEC3', A( 3, 3 ) ) ).setAttribute( 'TEXCOORD_0', at( 'VEC2', A( 2, 6 ) ) );
		scene.addChild( doc.createNode( `${ n }_${ l }` ).setMesh( doc.createMesh( `${ n }_${ l }` ).addPrimitive( p ) ) );

	}

}
await doc.transform( prune(), weld(), meshopt( { encoder: MeshoptEncoder, level: 'medium', quantizeTexcoord: 14, quantizePosition: 15 } ) );
await io.write( OUT, doc ); console.log( R.listNodes().map( n => n.getName() ).join( ' ' ), fs.statSync( OUT ).size );
