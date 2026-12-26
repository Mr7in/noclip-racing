// The parked cars -> public/models/parked.glb: `cd <folder with @gltf-transform/{core,extensions,functions} and meshoptimizer> && node <repo>/scripts/models/parked/build.mjs [out.glb]`
// One mesh a car and level: car_<id> (near) and car_<id>_lo. The shapes are ours (cars.mjs, shape.mjs), no download needed.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { CARS } from './cars.mjs';
import { build } from './shape.mjs';
const req = createRequire( process.cwd() + '/x.js' ), load = m => import( pathToFileURL( req.resolve( m ) ).href );
const { NodeIO, Document } = await load( '@gltf-transform/core' ), { ALL_EXTENSIONS } = await load( '@gltf-transform/extensions' ), { weld, meshopt } = await load( '@gltf-transform/functions' ), { MeshoptEncoder } = await load( 'meshoptimizer' );
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder } );
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene( 'parked' );
let hi = 0, low = 0;
for ( const c of CARS ) for ( const lo of [ false, true ] ) {

	const { pos, col } = build( c, lo ), n = pos.length / 9; if ( lo ) low += n; else hi += n;
	if ( pos.some( v => ! Number.isFinite( v ) ) ) throw new Error( c[ 0 ] + ': not a number' );
	const p = doc.createPrimitive().setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( new Float32Array( pos ) ).setBuffer( buf ) )
		.setAttribute( 'COLOR_0', doc.createAccessor().setType( 'VEC4' ).setNormalized( true ).setArray( Uint8Array.from( col, v => Math.round( v * 255 ) ) ).setBuffer( buf ) );
	const name = 'car_' + c[ 0 ] + ( lo ? '_lo' : '' );
	scene.addChild( doc.createNode( name ).setMesh( doc.createMesh( name ).addPrimitive( p ) ) );

}
await doc.transform( weld(), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
const out = process.argv[ 2 ] || new URL( '../../../public/models/parked.glb', import.meta.url ).pathname;
await io.write( out, doc );
console.log( CARS.length, 'cars,', Math.round( hi / CARS.length ), 'triangles near,', Math.round( low / CARS.length ), 'far ->', out );
