// raw/<id>.glb (scania.py, sprinter.py) -> public/models/<id>.glb: webp livery, meshopt.   node scripts/models/rescue/pack.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, dedup, prune, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder } );
for ( const id of [ 'scania', 'sprinter' ] ) {

	const d = await io.read( `scripts/models/raw/${id}.glb` );
	await d.transform( weld(), dedup(), prune(), textureCompress( { encoder: sharp, targetFormat: 'webp', quality: 88, resize: [ 1536, 1536 ] } ), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
	await io.write( `public/models/${id}.glb`, d );
	console.log( id, ( fs.statSync( `public/models/${id}.glb` ).size / 1024 ).toFixed( 0 ) + ' kB' );

}
