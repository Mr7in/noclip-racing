// What of the photo walls is still left at a shopping centre that has a facade of its own? The packs come from the live game (R2); without
// them (a local preview answers 404) no picture shows the fault: Ülemiste's entrance went live behind a photo (22 Dec 2026).
//   node scripts/malls/photo-check.mjs [site]        PACKS=dir also copies the packs there (e.g. dist/api/r2/facades/v1 before pictures)
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { cutMesh, boxBounds } from '../../src/passages.js';
const src = readFileSync( 'src/malls.js', 'utf8' ), json = f => JSON.parse( readFileSync( 'src/' + f ) );
const sites = [ ...src.replace( './chain-kit.js', './stores-data.json' ).matchAll( /from '\.\/([\w-]+-data\.json)'/g ) ].flatMap( m => json( m[ 1 ] ).sites || [] ).filter( s => ( s.facade || s.chain ) && ( ! process.argv[ 2 ] || s.id === process.argv[ 2 ] ) );
const i0 = src.indexOf( 'const wider' ), code = src.slice( i0, src.indexOf( '\n', src.indexOf( 'export const PHOTO_CUTS' ) ) ).replace( 'export const', 'const' );
const M = json( '../dist/city/manifest.json' ), Q = Number( readFileSync( 'src/facades.js', 'utf8' ).match( /const Q = ([\d. /]+)/ )[ 1 ].split( '/' ).reduce( ( a, b ) => a / b ) );
const C = '.cache/facades/'; mkdirSync( C, { recursive: true } ); if ( process.env.PACKS ) mkdirSync( process.env.PACKS, { recursive: true } );
let bad = 0; const all = {}; // JSON=file: the places by centre (scripts/stores/photocut.py)
for ( const s of sites ) {

	const cuts = new Function( 'DATA', code + '\nreturn PHOTO_CUTS;' )( { sites: [ { ...s, facade: 1 } ] } ).concat( s.cut.map( c => [ 'P', 1000, ...c ] ) );
	const E = s.c[ 0 ] + 542000, N = 6589000 - s.c[ 1 ], left = new Map(), R = s.r + 15;
	for ( let kx = Math.floor( ( E - R - M.gridE ) / M.chunk ); kx <= ( E + R - M.gridE ) / M.chunk; kx ++ ) for ( let ky = Math.floor( ( N - R - M.gridN ) / M.chunk ); ky <= ( N + R - M.gridN ) / M.chunk; ky ++ ) {

		const key = kx + '_' + ky;
		if ( ! existsSync( C + key ) ) { const r = await fetch( 'https://tallinn.racing/api/r2/facades/v1/' + key + '.bin' ); if ( r.status === 404 ) continue; // no photo walls there
			if ( ! r.ok ) throw new Error( 'pack ' + key + ' ' + r.status ); writeFileSync( C + key, Buffer.from( await r.arrayBuffer() ) ); }
		if ( process.env.PACKS ) copyFileSync( C + key, process.env.PACKS + '/' + key + '.bin' );
		const f = readFileSync( C + key ), buf = f.buffer.slice( f.byteOffset, f.byteOffset + f.length ), H = new Uint32Array( buf, 0, 4 ), V = H[ 2 ], pos = new Int16Array( buf, 16 + H[ 1 ] * 16 + V * 16, V * 3 );
		const X0 = M.gridE + ( kx + 0.5 ) * M.chunk - 542000, Z0 = 6589000 - M.gridN - ( ky + 0.5 ) * M.chunk, P = new Float32Array( V * 3 );
		for ( let j = 0; j < V; j ++ ) { P[ j * 3 ] = pos[ j * 3 ] * Q + X0; P[ j * 3 + 1 ] = pos[ j * 3 + 1 ] * Q; P[ j * 3 + 2 ] = pos[ j * 3 + 2 ] * Q + Z0; }
		const r = cutMesh( { pos: P, attrs: [ new Float32Array( V * 2 ) ], index: null }, cuts ), O = r ? r.pos : P, I = r ? r.index : Uint32Array.from( { length: V }, ( _, j ) => j );
		for ( let j = 0; j < I.length; j += 3 ) {

			const T = [ 0, 1, 2 ].map( k => I[ j + k ] * 3 ).map( q => [ O[ q ], O[ q + 1 ], O[ q + 2 ] ] ), c = [ 0, 1, 2 ].map( k => ( T[ 0 ][ k ] + T[ 1 ][ k ] + T[ 2 ][ k ] ) / 3 );
			const u = [ 0, 1, 2 ].map( k => T[ 1 ][ k ] - T[ 0 ][ k ] ), v = [ 0, 1, 2 ].map( k => T[ 2 ][ k ] - T[ 0 ][ k ] );
			const A = Math.hypot( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) / 2;
			if ( A < 0.3 || ! near( s, c[ 0 ], c[ 2 ], 6 ) || ( s.photoKeep || [] ).some( k => c[ 0 ] > k[ 0 ] && c[ 2 ] > k[ 1 ] && c[ 0 ] < k[ 2 ] && c[ 2 ] < k[ 3 ] ) ) continue;
			const g = Math.round( c[ 0 ] / 8 ) * 8 + ' ' + Math.round( c[ 2 ] / 8 ) * 8, e = left.get( g ) || { a: 0, x0: 1e9, x1: - 1e9, z0: 1e9, z1: - 1e9, y0: 1e9, y1: - 1e9 };
			e.a += A; for ( const t of T ) { e.x0 = Math.min( e.x0, t[ 0 ] ); e.x1 = Math.max( e.x1, t[ 0 ] ); e.y0 = Math.min( e.y0, t[ 1 ] ); e.y1 = Math.max( e.y1, t[ 1 ] ); e.z0 = Math.min( e.z0, t[ 2 ] ); e.z1 = Math.max( e.z1, t[ 2 ] ); }
			left.set( g, e );

		}

	}
	const L = [ ...left.values() ].filter( e => e.a > 3 ).sort( ( a, b ) => b.a - a.a ), f = v => v.toFixed( 1 );
	console.log( ( L.length ? 'left ' : 'ok   ' ) + s.id + ': ' + L.length + ' places with photo walls within 6 m of the house' );
	for ( const e of L.slice( 0, 25 ) ) console.log( `   ${ e.a.toFixed( 0 ) } m2  x ${ f( e.x0 ) }..${ f( e.x1 ) }  z ${ f( e.z0 ) }..${ f( e.z1 ) }  y ${ f( e.y0 ) }..${ f( e.y1 ) }` );
	bad += L.length; all[ s.id ] = L.map( e => [ e.x0, e.z0, e.x1, e.z1 ].map( v => + v.toFixed( 1 ) ) );

}
function near( s, x, z, m ) {

	return s.blocks.some( b => { let ins = false; for ( let i = 0, j = b.p.length - 1; i < b.p.length; j = i ++ ) { const a = b.p[ i ], c = b.p[ j ]; if ( ( a[ 1 ] > z ) !== ( c[ 1 ] > z ) && x < ( c[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( c[ 1 ] - a[ 1 ] ) + a[ 0 ] ) ins = ! ins;
		const dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); if ( Math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z ) < m ) return true; } return ins; } );

}
if ( process.env.JSON ) writeFileSync( process.env.JSON, globalThis.JSON.stringify( all ) );
process.exitCode = bad ? 1 : 0;
