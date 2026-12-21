// The race teams' transporters in the paddocks (src/raceway.js `lorries`) -> public/models/truck_man.glb
// Martin, 20 Dec 2026: the box lorries are to be real European tractor units with semi-trailers. The tractor is DevPoly3D's
// "MAN TGX 2010 V8 - High-Detail Semi-Truck" (Sketchfab 34ce748d9a4b4de7b035cfe5cb97f5d1, CC BY), fetched with the Sketchfab
// MCP to Martin's "3D Objects\tr_man_tgx.glb" -> scripts/models/raw/tr_man_tgx.glb. The semi-trailer is drawn in the game
// (a 13.6 m box van in the team's livery) and runs on this model's own rear axle.
// Two nodes in the file: `tractor` (the whole unit: front +x, the wheels on y 0, the rear axle at x 0, real size) and `axle`
// (the rear axle with its twin wheels, its middle at the origin) for the trailer. The cab's paint is the material `paint`, the
// game gives it the team's colour. Thinned (the wheels' hubs and rims hardest), wheel textures 128 px WebP, meshopt.
//   node scripts/models/build-trucks.mjs   (needs @gltf-transform/core extensions functions, meshoptimizer, sharp:
//   npm i --no-save ...)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, simplifyPrimitive, textureCompress, meshopt, join, flatten, normals } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );

const SRC = 'scripts/models/raw/tr_man_tgx.glb', OUT = 'public/models/truck_man.glb';
// the file: front +z, y up; tyres 7.1 units across = 1.05 m (315/80 R22.5), so 0.148 m a unit (roof 3.86 m, as a TGX XLX)
const S = 0.148, Y0 = - 0.42, AX = - 11.95; // the rear axle's z in the file

const doc = await io.read( SRC ), root = doc.getRoot(), scene = root.listScenes()[ 0 ];
await doc.transform( flatten() );
const tractor = doc.createNode( 'tractor' ), axle = doc.createNode( 'axle' );
// file -> game: x = z, y = y, z = - x; the rear axle at the origin, the tyres on y 0
const q = [ 0, Math.SQRT1_2, 0, Math.SQRT1_2 ]; // +90 deg about y: +z goes to +x
tractor.setRotation( q ).setScale( [ S, S, S ] ).setTranslation( [ - AX * S, - Y0 * S, 0 ] );
axle.setRotation( q ).setScale( [ S, S, S ] ).setTranslation( [ - AX * S, - Y0 * S, 0 ] );
for ( const n of scene.listChildren() ) { scene.removeChild( n ); tractor.addChild( n ); }
// the trailer's axle: a copy of the tractor's rear axle (the nodes Object_3_*)
for ( const n of tractor.listChildren() ) if ( /^Object_3_/.test( n.getName() ) ) axle.addChild( doc.createNode( n.getName() + '_t' ).setMesh( n.getMesh().clone() ).setMatrix( n.getMatrix() ) );
scene.addChild( tractor ); scene.addChild( axle );

for ( const m of root.listMaterials() ) {

	const n = m.getName();
	if ( n === 'Grey' ) m.setName( 'paint' ).setBaseColorFactor( [ 0.01, 0.08, 0.48, 1 ] ).setMetallicFactor( 0.3 ).setRoughnessFactor( 0.35 ); // the cab: the team's colour in the game
	if ( n === 'Glass' ) m.setBaseColorFactor( [ 0.05, 0.07, 0.09, 0.82 ] ).setRoughnessFactor( 0.1 ).setMetallicFactor( 0 );
	if ( n === 'Material' ) m.setRoughnessFactor( 0.6 );
	m.setNormalTexture( null );
	// the hubs and rims are one grey and one white in their textures: plain colours, so they can be thinned (most of the triangles)
	if ( n === 'Hubs' ) m.setBaseColorTexture( null ).setBaseColorFactor( [ 0.13, 0.12, 0.11, 1 ] );
	if ( n === 'Rims' ) m.setBaseColorTexture( null ).setBaseColorFactor( [ 0.86, 0.85, 0.81, 1 ] );
	// the file's metal flags turn the chassis black under the game's light
	if ( n !== 'paint' && n !== 'Rims' ) m.setMetallicFactor( Math.min( m.getMetallicFactor(), 0.2 ) );

}

// untextured parts carry no uv, and their normals are made again after thinning: split normals and uvs kept the seams open,
// so the simplifier could not touch most of the model (37 k triangles stayed 34 k)
for ( const m of root.listMeshes() ) for ( const p of m.listPrimitives() ) { const t = p.getMaterial() && p.getMaterial().getBaseColorTexture(); if ( ! t ) { for ( const k of p.listSemantics() ) if ( k !== 'POSITION' ) p.setAttribute( k, null ); } }
await doc.transform( join( { keepNamed: false } ), dedup(), weld(), simplify( { simplifier: MeshoptSimplifier, ratio: 0.5, error: 0.003 } ) );
// the wheels' hubs and rims are most of the triangles (a trailer has three axles): thinned much harder, they are seen from afar
const HARD = { Hubs: [ 0.12, 0.02 ], Rims: [ 0.3, 0.02 ] };
for ( const m of root.listMeshes() ) for ( const p of m.listPrimitives() ) { const h = HARD[ p.getMaterial() && p.getMaterial().getName() ]; if ( h ) simplifyPrimitive( p, { simplifier: MeshoptSimplifier, ratio: h[ 0 ], error: h[ 1 ] } ); }
await doc.transform(
	normals( { overwrite: false } ), prune(), textureCompress( { encoder: sharp, targetFormat: 'webp', resize: [ 128, 128 ] } ), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ),
);
await io.write( OUT, doc );
let tris = 0; for ( const m of root.listMeshes() ) for ( const p of m.listPrimitives() ) tris += ( p.getIndices() ? p.getIndices().getCount() : p.getAttribute( 'POSITION' ).getCount() ) / 3;
console.log( OUT, ( ( await import( 'fs' ) ).statSync( OUT ).size / 1024 ).toFixed( 0 ) + ' KB', Math.round( tris ) + ' triangles' );
for ( const n of [ tractor, axle ] ) console.log( n.getName(), n.listChildren().length, 'parts' );
