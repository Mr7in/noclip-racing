// The pay terminal of the car washes -> public/models/washterm.glb. Source: Sketchfab "ATM Car Wash" by ganic30 (CC BY 4.0),
// raw file in Martin's Downloads: tr-wash-atm.glb. The maker's name and the Russian programme labels on the photo texture are
// painted over with the steel beside them (no brand that is not in Tallinn); the lit-buttons texture is used for all of it, the
// 1 500 triangles of button rings are left out. 1.7 m tall, standing on y = 0, centred, the screen looks along +X.
//   node scripts/models/build-washterm.mjs scripts/models/raw/tr-wash-atm.glb   (needs @gltf-transform/*, meshoptimizer, sharp: npm i --no-save)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, flatten, join, weld, meshopt, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder } );
const doc = await io.read( process.argv[ 2 ] ), root = doc.getRoot();
const mats = root.listMaterials(), lit = mats.find( m => m.getName() === 'emsv' ), body = mats.find( m => m.getName() === 'Material' );
for ( const n of root.listNodes() ) { const m = n.getMesh(); if ( m && m.listPrimitives().some( p => p.getMaterial() && p.getMaterial().getName() === 'Material.001' ) ) n.setMesh( null ); }
const tex = lit.getBaseColorTexture();
// paint over: [ x0, y0, x1, y1 ] in 0..1 of the picture, with the colour sampled at [ sx, sy ]
const img = sharp( Buffer.from( tex.getImage() ) ), meta = await img.metadata(), W = meta.width, H = meta.height;
const raw = await img.raw().toBuffer(), ch = meta.channels;
const px = ( x, y ) => { const i = ( Math.round( y * H ) * W + Math.round( x * W ) ) * ch; return [ raw[ i ], raw[ i + 1 ], raw[ i + 2 ] ]; };
const over = [];
for ( const [ x0, y0, x1, y1, sx, sy ] of [ [ 0.33, 0.752, 0.68, 0.805, 0.29, 0.775 ], [ 0.185, 0.405, 0.79, 0.49, 0.14, 0.45 ], [ 0.44, 0.225, 0.54, 0.345, 0.2, 0.3 ] ] ) {

	const [ r, g, b ] = px( sx, sy ), w = Math.round( ( x1 - x0 ) * W ), h = Math.round( ( y1 - y0 ) * H );
	over.push( { input: { create: { width: w, height: h, channels: 3, background: { r, g, b } } }, left: Math.round( x0 * W ), top: Math.round( y0 * H ) } );

}

const done = await sharp( raw, { raw: { width: W, height: H, channels: ch } } ).composite( over ).png().toBuffer();
tex.setImage( await sharp( done ).resize( 256, 512 ).webp( { quality: 82 } ).toBuffer() ).setMimeType( 'image/webp' );
body.setBaseColorTexture( tex ).setRoughnessFactor( 0.5 ).setMetallicFactor( 0 ); lit.setRoughnessFactor( 0.5 );
for ( const m of root.listMeshes() ) for ( const p of m.listPrimitives() ) if ( p.getMaterial() === lit ) p.setMaterial( body );
const scene = root.listScenes()[ 0 ];
await doc.transform( prune(), flatten(), dedup() );
const b = getBounds( scene ), k = 1.7 / ( b.max[ 1 ] - b.min[ 1 ] ), cx = ( b.min[ 0 ] + b.max[ 0 ] ) / 2, cz = ( b.min[ 2 ] + b.max[ 2 ] ) / 2;
const top = doc.createNode( 'washterm' ).setScale( [ k, k, k ] ).setTranslation( [ - cx * k, - b.min[ 1 ] * k, - cz * k ] );
for ( const n of scene.listChildren() ) top.addChild( n );
scene.addChild( top );
await doc.transform( flatten(), join(), weld(), prune(), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
const b2 = getBounds( scene ); let tris = 0;
for ( const m of root.listMeshes() ) for ( const p of m.listPrimitives() ) tris += ( p.getIndices() ? p.getIndices().getCount() : p.getAttribute( 'POSITION' ).getCount() ) / 3;
console.log( 'bounds', b2.min.map( v => + v.toFixed( 2 ) ), b2.max.map( v => + v.toFixed( 2 ) ), 'tris', tris );
await io.write( 'public/models/washterm.glb', doc );
