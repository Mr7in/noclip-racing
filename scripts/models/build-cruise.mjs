// The cruise ship at the cruise pier: "Cruise Ship" by farhad.Guli (Sketchfab, CC BY 4.0, bb782326932e4c179e34f3d6c8e36b86) -> public/models/ship_cruise.glb
// The raw file is in Martin's Downloads\laevad (tr-cruise_ship.glb); copy it to scripts/models/raw. One mesh with the colours in the vertices, flat-shaded
// by the game: `cruise` (near) and `cruise_far` (a coarse one for the distance). 330 m long, bow +x, y = 0 the waterline, a blue boot painted at it.
//   node scripts/models/build-cruise.mjs   (npm i --no-save as for build-ferries.mjs)
import fs from 'fs';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder } );
const LEN = 330, DRAFT = 5, BOOT = 1.6, NAVY = [ 0.02, 0.05, 0.16 ];
const doc = await io.read( 'scripts/models/raw/tr-cruise_ship.glb' ), root = doc.getRoot(), b = getBounds( root.listScenes()[ 0 ] ), k = LEN / ( b.max[ 2 ] - b.min[ 2 ] ), cx = ( b.min[ 0 ] + b.max[ 0 ] ) / 2, cz = ( b.min[ 2 ] + b.max[ 2 ] ) / 2;
const lin = c => c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4, col = new Map();
for ( const m of root.listMaterials() ) { const f = m.getBaseColorFactor(), t = m.getBaseColorTexture(); let c = [ 1, 1, 1 ]; if ( t ) c = ( await sharp( await sharp( Buffer.from( t.getImage() ) ).removeAlpha().toColourspace( 'srgb' ).png( { palette: false } ).toBuffer() ).stats() ).channels.slice( 0, 3 ).map( v => lin( v.mean / 255 ) ); while ( c.length < 3 ) c.push( c[ 0 ] ); /* (a grey picture has one channel) */ col.set( m, c.map( ( v, i ) => Math.min( 0.86, v * f[ i ] ) ) ); }
// triangles in ship's metres, cut at the boot's upper edge
const T = [], put = ( t, c ) => T.push( [ t, c ] );
function cut( t, c, y ) {

	const lo = t.filter( p => p[ 1 ] <= y ).length;
	if ( lo === 3 ) return put( t, NAVY ); if ( lo === 0 ) return put( t, c );
	const mid = ( p, q ) => { const f = ( y - p[ 1 ] ) / ( q[ 1 ] - p[ 1 ] ); return p.map( ( v, i ) => i === 1 ? y : v + ( q[ i ] - v ) * f ); };
	let r = 0; while ( ( t[ r ][ 1 ] <= y ) !== ( lo === 1 ) || ( ( t[ ( r + 1 ) % 3 ][ 1 ] <= y ) === ( lo === 1 ) ) || ( ( t[ ( r + 2 ) % 3 ][ 1 ] <= y ) === ( lo === 1 ) ) ) r ++; // the corner alone on its side
	const [ p, q, s ] = [ t[ r ], t[ ( r + 1 ) % 3 ], t[ ( r + 2 ) % 3 ] ], a = mid( p, q ), e = mid( p, s );
	put( [ p, a, e ], lo === 1 ? NAVY : c ); put( [ a, q, s ], lo === 1 ? c : NAVY ); put( [ a, s, e ], lo === 1 ? c : NAVY );

}
for ( const n of root.listNodes() ) { const mesh = n.getMesh(); if ( ! mesh ) continue; const w = n.getWorldMatrix(); for ( const pr of mesh.listPrimitives() ) {

	if ( pr.getMode() !== 4 ) continue;
	const P = pr.getAttribute( 'POSITION' ), I = pr.getIndices(), N = I ? I.getCount() : P.getCount(), c = col.get( pr.getMaterial() ) || [ 0.8, 0.8, 0.8 ]; let t = [];
	for ( let i = 0; i < N; i ++ ) { const v = P.getElement( I ? I.getScalar( i ) : i, [] ), q = [ 0, 1, 2 ].map( r => w[ r ] * v[ 0 ] + w[ 4 + r ] * v[ 1 ] + w[ 8 + r ] * v[ 2 ] + w[ 12 + r ] ); t.push( [ ( q[ 2 ] - cz ) * k, ( q[ 1 ] - b.min[ 1 ] ) * k - DRAFT, - ( q[ 0 ] - cx ) * k ] ); if ( t.length === 3 ) { cut( t, c, BOOT ); t = []; } }

} }
function weldAll() { const key = new Map(), P = [], C = [], I = []; for ( const [ t, c ] of T ) for ( const p of t ) { const id = p.map( v => v.toFixed( 2 ) ).join() + c.map( v => v.toFixed( 2 ) ).join(); let j = key.get( id ); if ( j === undefined ) { j = P.length / 3; key.set( id, j ); P.push( ...p ); C.push( ...c ); } I.push( j ); } return { P: new Float32Array( P ), C: new Float32Array( C ), I: new Uint32Array( I ) }; }
const W = weldAll(), out = new Document(), buf = out.createBuffer(), scene = out.createScene(), mat = out.createMaterial( 'cruise' ).setDoubleSided( true ).setRoughnessFactor( 0.8 ).setMetallicFactor( 0 );
function add( name, I ) { const map = new Map(), P = [], C = [], J = new Uint32Array( I.length ); I.forEach( ( v, i ) => { let j = map.get( v ); if ( j === undefined ) { j = P.length / 3; map.set( v, j ); P.push( ...W.P.subarray( v * 3, v * 3 + 3 ) ); C.push( ...W.C.subarray( v * 3, v * 3 + 3 ) ); } J[ i ] = j; } ); const acc = ( a, t ) => out.createAccessor().setType( t ).setArray( a ).setBuffer( buf ); scene.addChild( out.createNode( name ).setMesh( out.createMesh( name ).addPrimitive( out.createPrimitive().setAttribute( 'POSITION', acc( new Float32Array( P ), 'VEC3' ) ).setAttribute( 'COLOR_0', acc( new Float32Array( C ), 'VEC3' ) ).setIndices( acc( J, 'SCALAR' ) ).setMaterial( mat ) ) ) ); console.log( name, J.length / 3, 'triangles' ); }
console.log( 'raw', W.I.length / 3 );
const [ near ] = MeshoptSimplifier.simplify( W.I, W.P, 3, ( + process.env.NEAR || 11000 ) * 3, 0.004 ); add( 'cruise', near );
// the coarse one: every triangle in one colour (its corners come from different parts), blue where its middle is under the boot's edge
const [ far ] = MeshoptSimplifier.simplifySloppy( W.I, W.P, 3, null, 2400 * 3, 0.05 );
{ const P = [], C = [], J = []; for ( let i = 0; i < far.length; i += 3 ) { const v = [ 0, 1, 2 ].map( k => far[ i + k ] ), y = v.reduce( ( a, q ) => a + W.P[ q * 3 + 1 ], 0 ) / 3, L = v.map( q => W.C[ q * 3 ] ), c = y < BOOT - 1 ? NAVY : [ ...W.C.subarray( v[ L.indexOf( Math.max( ...L ) ) ] * 3 ) ].slice( 0, 3 ); for ( const q of v ) { J.push( P.length / 3 ); P.push( ...W.P.subarray( q * 3, q * 3 + 3 ) ); C.push( ...c ); } } W.P = new Float32Array( P ); W.C = new Float32Array( C ); add( 'cruise_far', new Uint32Array( J ) ); }
await out.transform( meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
await io.write( 'public/models/ship_cruise.glb', out ); console.log( ( fs.statSync( 'public/models/ship_cruise.glb' ).size / 1000 ).toFixed( 0 ), 'kB' );
