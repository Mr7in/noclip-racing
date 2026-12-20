// The An-12 at Keila (src/an12.js) -> public/models/an12.glb
// Raw file: mgg8's "Antonov An-12BP 04 red" (Sketchfab 86ac4b63..., CC0), fetched with the Sketchfab MCP to Martin's Downloads ->
// scripts/models/raw/tr-an12.glb. Everything in one mesh with the colours in the vertices, no textures. Two levels: `hi`, `lo`.
// The real one is an An-12A, "82 red" (airhistory.net): the model's 04 and its stars go, a grid for the new number stays (`num`).
// The loading doors under the tail are cut open (OPEN): src/an12.js builds the ramp and the hold behind them.
//   node scripts/models/build-an12.mjs      (needs @gltf-transform/*, meshoptimizer, sharp: npm i --no-save ...)
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );
const doc = await io.read( 'scripts/models/raw/tr-an12.glb' );
export const OPEN = { x: 1.52, y: 3.7, z0: - 10.6, z1: - 3.6 }; // the doorway in the model's frame (nose +z, wheels on y 0)
const lin = c => ( c /= 255, c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4 );
let T = []; // triangles: three vertices of [ x, y, z, nx, ny, nz, r, g, b ]
for ( const n of doc.getRoot().listNodes() ) {

	const mesh = n.getMesh(); if ( ! mesh ) continue;
	const w = n.getWorldMatrix(), P = mesh.listPrimitives()[ 0 ], m = P.getMaterial(), name = m.getName(), I = P.getIndices();
	if ( /Material00[245]$/.test( name ) ) continue; // clear lamp covers
	const im = await sharp( m.getBaseColorTexture().getImage() ).ensureAlpha().raw().toBuffer( { resolveWithObject: true } ), W = im.info.width, H = im.info.height;
	const A = P.getAttribute( 'POSITION' ), N = P.getAttribute( 'NORMAL' ), U = P.getAttribute( 'TEXCOORD_0' ), v = [], q = [], u = [], pal = /^Palette/.test( name ), fus = /fus_paint/.test( name );
	for ( let i = 0; i < I.getCount(); i += 3 ) {

		const t = [];
		for ( let k = 0; k < 3; k ++ ) {

			const j = I.getScalar( i + k ); A.getElement( j, v ); N.getElement( j, q ); U.getElement( j, u );
			const M = ( a, b, c, d ) => [ 0, 1, 2 ].map( r => w[ r ] * a + w[ 4 + r ] * b + w[ 8 + r ] * c + w[ 12 + r ] * d ), p = M( ...v, 1 ), nn = M( ...q, 0 ), l = Math.hypot( ...nn ) || 1;
			const px = Math.min( W - 1, Math.max( 0, Math.floor( ( ( u[ 0 ] % 1 ) + 1 ) % 1 * W ) ) ), py = Math.min( H - 1, Math.max( 0, Math.floor( ( ( u[ 1 ] % 1 ) + 1 ) % 1 * H ) ) ), o = ( py * W + px ) * 4, c = im.data;
			const g = fus && c[ o ] < 60 ? 1 : 1.12; // thirty summers outdoors: paler
			t.push( [ ...p, ...nn.map( x => x / l ), lin( Math.min( 255, c[ o ] * g ) ), lin( Math.min( 255, c[ o + 1 ] * g ) ), lin( Math.min( 255, c[ o + 2 ] * g ) ) ] );

		}
		const [ r, g, b ] = t[ 0 ].slice( 6 );
		if ( pal && r > 0.15 && r > g * 2.2 && r > b * 2.2 ) continue; // the red number, small red lamps
		if ( pal && t.every( p => Math.abs( p[ 0 ] ) < 0.45 && p[ 1 ] > 6.9 && p[ 1 ] < 9.4 && p[ 2 ] < - 10 ) ) continue; // the star on the fin
		if ( pal && t.every( p => Math.abs( p[ 0 ] ) > 1.3 && Math.abs( p[ 0 ] ) < 2.4 && p[ 1 ] > 2.05 && p[ 1 ] < 4.1 && p[ 2 ] > - 5 && p[ 2 ] < - 2.7 ) ) continue; // the number's dark edge and the stencils under it
		T.push( t.concat( fus ? 1 : 0 ) );

	}

}
console.log( 'triangles', T.length );
// ---- the doorway: triangles cut at its edges, what is inside goes ----
const mix = ( a, b, s ) => a.map( ( x, i ) => x + ( b[ i ] - x ) * s );
function split( t, ax, at ) { // the polygon's pieces below and above the plane

	const lo = [], hi = [];
	for ( let i = 0; i < t.length; i ++ ) { const a = t[ i ], b = t[ ( i + 1 ) % t.length ], da = a[ ax ] - at, db = b[ ax ] - at; ( da < 0 ? lo : hi ).push( a ); if ( da < 0 !== db < 0 ) { const m = mix( a, b, da / ( da - db ) ); lo.push( m ); hi.push( m ); } }
	return [ lo, hi ];

}
{
	const out = [], fan = p => { for ( let i = 1; i + 1 < p.length; i ++ ) out.push( [ p[ 0 ], p[ i ], p[ i + 1 ], 1 ] ); };
	for ( const t of T ) {

		if ( ! t[ 3 ] ) { const c = [ 0, 1, 2 ].map( k => ( t[ 0 ][ k ] + t[ 1 ][ k ] + t[ 2 ][ k ] ) / 3 ); if ( Math.abs( c[ 0 ] ) < OPEN.x && c[ 1 ] < OPEN.y && c[ 2 ] > OPEN.z0 && c[ 2 ] < OPEN.z1 ) continue; if ( t.slice( 0, 3 ).every( p => Math.abs( p[ 0 ] ) < 1.95 && p[ 1 ] > 1.1 && p[ 1 ] < 4 && p[ 2 ] > - 3.7 && p[ 2 ] < 9.1 ) ) continue; /* what of the wheels' fairings reaches into the hold */ out.push( t ); continue; }
		let p = t.slice( 0, 3 );
		for ( const [ ax, at, keepLo ] of [ [ 2, OPEN.z0, 1 ], [ 2, OPEN.z1, 0 ], [ 0, - OPEN.x, 1 ], [ 0, OPEN.x, 0 ], [ 1, OPEN.y, 0 ] ] ) { if ( p.length < 3 ) break; const [ lo, hi ] = split( p, ax, at ); fan( keepLo ? lo : hi ); p = keepLo ? hi : lo; }

	}
	T = out.filter( t => t[ 0 ] !== undefined );
}
// ---- the number's grid on both sides, laid on the fuselage ----
const num = { p: [], uv: [], i: [] };
{
	const F = T.filter( t => t[ 3 ] === 1 ), Z = [ - 5.0, - 2.9 ], Y = [ 2.35, 3.95 ], nz = 10, ny = 8;
	const hit = ( s, y, z ) => { let best = 0; for ( const [ a, b, c ] of F ) { if ( Math.min( a[ 2 ], b[ 2 ], c[ 2 ] ) > z || Math.max( a[ 2 ], b[ 2 ], c[ 2 ] ) < z ) continue; const d = ( b[ 1 ] - a[ 1 ] ) * ( c[ 2 ] - a[ 2 ] ) - ( c[ 1 ] - a[ 1 ] ) * ( b[ 2 ] - a[ 2 ] ); if ( Math.abs( d ) < 1e-9 ) continue; const u = ( ( y - a[ 1 ] ) * ( c[ 2 ] - a[ 2 ] ) - ( c[ 1 ] - a[ 1 ] ) * ( z - a[ 2 ] ) ) / d, v = ( ( b[ 1 ] - a[ 1 ] ) * ( z - a[ 2 ] ) - ( y - a[ 1 ] ) * ( b[ 2 ] - a[ 2 ] ) ) / d; if ( u < - 1e-6 || v < - 1e-6 || u + v > 1 + 1e-6 ) continue; const x = a[ 0 ] + u * ( b[ 0 ] - a[ 0 ] ) + v * ( c[ 0 ] - a[ 0 ] ); if ( x * s > best ) best = x * s; } return best; };
	for ( const s of [ 1, - 1 ] ) { const o = num.p.length / 3;
		for ( let j = 0; j <= ny; j ++ ) for ( let i = 0; i <= nz; i ++ ) { const z = Z[ 0 ] + ( Z[ 1 ] - Z[ 0 ] ) * i / nz, y = Y[ 0 ] + ( Y[ 1 ] - Y[ 0 ] ) * j / ny; num.p.push( s * ( hit( s, y, z ) + 0.015 ), y, z ); num.uv.push( s > 0 ? 1 - i / nz : i / nz, 1 - j / ny ); }
		for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nz; i ++ ) { const a = o + j * ( nz + 1 ) + i, b = a + 1, c = a + nz + 1, d = c + 1; num.i.push( ...( s > 0 ? [ a, c, b, b, c, d ] : [ a, b, c, b, d, c ] ) ); } }
}
// ---- one indexed mesh, simplified ----
const key = new Map(), V = [], idx = [];
for ( const t of T ) for ( const p of t.slice( 0, 3 ) ) { const k = p.map( ( x, i ) => Math.round( x * ( i < 3 ? 1000 : i < 6 ? 12 : 40 ) ) ).join(); let i = key.get( k ); if ( i === undefined ) { i = V.length; V.push( p ); key.set( k, i ); } idx.push( i ); }
const pos = new Float32Array( V.flatMap( p => p.slice( 0, 3 ) ) ), att = new Float32Array( V.flatMap( p => p.slice( 3 ) ) );
const out = new Document(), buf = out.createBuffer(), scene = out.createScene(), mat = out.createMaterial( 'body' ).setRoughnessFactor( 0.6 ).setMetallicFactor( 0.05 );
const acc = ( a, t ) => out.createAccessor().setArray( a ).setType( t ).setBuffer( buf );
for ( const [ name, target, err ] of [ [ 'hi', 62000, 0.0006 ], [ 'lo', 9000, 0.01 ] ] ) {

	const [ I, e ] = MeshoptSimplifier.simplifyWithAttributes( new Uint32Array( idx ), pos, 3, att, 6, [ 0.25, 0.25, 0.25, 0.4, 0.4, 0.4 ], null, target * 3, err, [ 'Prune' ] );
	const map = new Map(), p = [], n = [], c = [], i2 = [];
	for ( const i of I ) { let j = map.get( i ); if ( j === undefined ) { j = map.size; map.set( i, j ); p.push( ...V[ i ].slice( 0, 3 ) ); n.push( ...V[ i ].slice( 3, 6 ) ); c.push( ...V[ i ].slice( 6 ) ); } i2.push( j ); }
	console.log( name, I.length / 3, 'triangles', p.length / 3, 'vertices, error', e );
	const prim = out.createPrimitive().setAttribute( 'POSITION', acc( new Float32Array( p ), 'VEC3' ) ).setAttribute( 'NORMAL', acc( new Float32Array( n ), 'VEC3' ) ).setAttribute( 'COLOR_0', acc( new Float32Array( c ), 'VEC3' ) ).setIndices( acc( new Uint32Array( i2 ), 'SCALAR' ) ).setMaterial( mat );
	scene.addChild( out.createNode( name ).setMesh( out.createMesh( name ).addPrimitive( prim ) ) );

}
scene.addChild( out.createNode( 'num' ).setMesh( out.createMesh( 'num' ).addPrimitive( out.createPrimitive().setAttribute( 'POSITION', acc( new Float32Array( num.p ), 'VEC3' ) ).setAttribute( 'TEXCOORD_0', acc( new Float32Array( num.uv ), 'VEC2' ) ).setIndices( acc( new Uint16Array( num.i ), 'SCALAR' ) ) ) ) );
await out.transform( meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
await io.write( 'public/models/an12.glb', out );
