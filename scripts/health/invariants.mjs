// Map health, generator invariants: classes of fault that were fixed once and must not come back. Plain Node on the packed map and the src data, run in `npm test`.
// Each block is one shipped cause (project doc claude/kaardiagent-skoop.md, "Raamistik 2"). What only a browser can tell is in golden.json.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import assert from 'node:assert/strict';
import { blendForks, forkWays, STEEP } from '../../src/forks.js';
const ROOT = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' ), N = 250;
const run = g => { let r; do r = g.next(); while ( ! r.done ); return r.value; };

// the street raster as roads.js fills it (pass 1): every cell takes the height of the nearest axis
function raster( ways ) {

	const V = new Float32Array( N * N ).fill( NaN ), A = new Float32Array( N * N ).fill( NaN ), D = new Float32Array( N * N ).fill( 1e9 );
	for ( const w of ways ) for ( let s = 0; s * 2 + 3 < w.p.length; s ++ ) {

		const ai = w.p[ s * 2 ], aj = w.p[ s * 2 + 1 ], dx = w.p[ s * 2 + 2 ] - ai, dy = w.p[ s * 2 + 3 ] - aj, l2 = dx * dx + dy * dy || 1, fn = typeof w.hw === 'function', H = ( fn ? Math.max( w.hw( s, 0 ), w.hw( s, 1 ) ) : w.hw ) + 0.25;
		for ( let j = Math.max( 0, Math.floor( Math.min( aj, aj + dy ) - H ) ); j <= Math.min( N - 1, Math.ceil( Math.max( aj, aj + dy ) + H ) ); j ++ ) for ( let i = Math.max( 0, Math.floor( Math.min( ai, ai + dx ) - H ) ); i <= Math.min( N - 1, Math.ceil( Math.max( ai, ai + dx ) + H ) ); i ++ ) {

			const t = Math.max( 0, Math.min( 1, ( ( i + 0.5 - ai ) * dx + ( j + 0.5 - aj ) * dy ) / l2 ) ), d = Math.hypot( ai + dx * t - i - 0.5, aj + dy * t - j - 0.5 ), k = j * N + i;
			if ( d > ( fn ? w.hw( s, t ) + 0.25 : H ) || d >= D[ k ] ) continue;
			D[ k ] = d; V[ k ] = w.y[ s ] + ( w.y[ s + 1 ] - w.y[ s ] ) * t; A[ k ] = Math.atan2( dy, dx );

		}

	}
	return { V, A };

}
const edges = V => { let n = 0; for ( let j = 0; j < N - 1; j ++ ) for ( let i = 0; i < N - 1; i ++ ) for ( const o of [ 1, N ] ) { const e = Math.abs( V[ j * N + i + o ] - V[ j * N + i ] ); if ( e > STEEP * 1.1 && e < 0.8 ) n ++; } return n; };

// 1. Two streets over each other run over from one to the other without an edge (19 Dec 2026: 80 of 154 jumps on the map)
{

	const two = [ { p: [ 20, 100, 200, 100 ], y: [ 5, 5 ], hw: 3, open: [ true, true ], ends: [ false, false ] }, { p: [ 20, 100, 200, 112 ], y: [ 5, 5.6 ], hw: 2, open: [ true, true ], ends: [ false, false ] } ];
	const { V, A } = raster( two ), axis = V[ 100 * N + 190 ];
	assert.ok( edges( V ) > 20, 'the made-up fork has an edge to begin with' );
	assert.ok( run( blendForks( two, V, A, N ) ), 'blendForks changes a fork' );
	assert.equal( edges( V ), 0, 'a blended fork has no edge' );
	assert.equal( V[ 100 * N + 190 ], axis, 'past the fork each street keeps its own height' );
	// a wall between them, and a street two metres higher, stay as they are
	const r = raster( two ), b = edges( r.V ); run( blendForks( two, r.V, r.A, N, () => true ) ); assert.equal( edges( r.V ), b );

}
{

	// the packed map, every chunk's streets (what stays: a few streets out of town that climb steeper than STEEP by themselves)
	let before = 0, after = 0, chunks = 0;
	const dir = path.join( ROOT, 'public', 'city' );
	for ( const f of fs.readdirSync( dir ).filter( f => /^pk_o_.*\.txt$/.test( f ) ) ) for ( const line of fs.readFileSync( path.join( dir, f ), 'utf8' ).split( '\n' ) ) {

		const t = line.indexOf( '\t' ); if ( t < 0 ) continue;
		const d = JSON.parse( line.slice( t + 1 ) || '{}' ), [ a, b ] = line.slice( 0, t ).split( '_' ).map( Number ), w0 = ( d.w || [] ).find( w => w[ 0 ] <= 3 && ! w[ 4 ] );
		if ( ! w0 ) continue;
		// the chunk's corner off its own streets (they are cut at its edges)
		let x0 = 1e9, z0 = 1e9; for ( const w of d.w ) for ( let k = 0; k < w[ 7 ].length; k += 2 ) { x0 = Math.min( x0, w[ 7 ][ k ] ); z0 = Math.min( z0, w[ 7 ][ k + 1 ] ); }
		const ox = Math.floor( ( x0 + 1 ) / 250 ) * 250, oz = Math.floor( ( z0 + 1 ) / 250 ) * 250 + 250;
		const ways = forkWays( d, ( x, z ) => [ x - ox, oz - z ] ), { V, A } = raster( ways );
		const n = edges( V ); if ( ! n ) continue;
		run( blendForks( ways, V, A, N ) ); before += n; after += edges( V ); chunks ++;

	}
	console.log( `forks: ${ chunks } chunks with an edge between two streets, ${ before } -> ${ after } cell edges` );
	assert.ok( before > 0 && after < before * 0.1, 'streets over each other leave edges again (src/forks.js)' );

}
console.log( 'map invariants: ok' );
