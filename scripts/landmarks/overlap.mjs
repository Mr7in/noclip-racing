// node scripts/landmarks/overlap.mjs [-v]   surfaces drawn twice in the baked landmarks (public/landmarks/*.bin): they flicker on a real card.
// 1. the same wall in two landmarks (a map block that two outlines both took: hotel Viru's tower stood in viru AND virukeskus, 1 mm apart, 24 Dec 2026)
// 2. two layers of one landmark in one plane, facing the same way, in different colours
// Prints m2; exits 1 when a pair of landmarks shares more than MAX m2.
import fs from 'node:fs';
const DATA = JSON.parse( fs.readFileSync( 'src/landmarks-data.json' ) ), V = process.argv.includes( '-v' ), MAX = 6, GAP = + ( process.env.GAP || 0.03 ), CELL = 6;
const T = [];
for ( const d of DATA ) {

	const f = fs.readFileSync( 'public/landmarks/' + d.id + '.bin' ), b = f.buffer.slice( f.byteOffset, f.byteOffset + f.length ), H = new Uint32Array( b, 0, 6 ); let o = 24;
	for ( const [ nv, ni ] of [ [ H[ 1 ], H[ 2 ] ], [ H[ 3 ], H[ 4 ] ] ] ) {

		const p = new Int16Array( b, o, nv * 4 ); o += nv * 12; const c = new Uint8Array( b, o, nv * 4 ); o += nv * 4;
		const wide = nv > 65535, I = wide ? new Uint32Array( b, o, ni ) : new Uint16Array( b, o, ni ); o = ( o + ni * ( wide ? 4 : 2 ) + 3 ) & ~ 3;
		for ( let i = 0; i < ni; i += 3 ) {

			const v = [ 0, 1, 2 ].map( k => { const j = I[ i + k ] * 4; return [ p[ j ] / 100 + d.x, p[ j + 1 ] / 100, p[ j + 2 ] / 100 + d.z ]; } ), e = v[ 1 ].map( ( q, k ) => q - v[ 0 ][ k ] ), g = v[ 2 ].map( ( q, k ) => q - v[ 0 ][ k ] );
			const n = [ e[ 1 ] * g[ 2 ] - e[ 2 ] * g[ 1 ], e[ 2 ] * g[ 0 ] - e[ 0 ] * g[ 2 ], e[ 0 ] * g[ 1 ] - e[ 1 ] * g[ 0 ] ], l = Math.hypot( ...n ); if ( l < 0.1 ) continue;
			T.push( { id: d.id, v, n: n.map( q => q / l ), a: l / 2, col: c.subarray( I[ i ] * 4, I[ i ] * 4 + 4 ).join() } );

		}

	}

}
const G = new Map(), inside = ( p, t ) => t.v.every( ( a, k ) => { const b = t.v[ ( k + 1 ) % 3 ], e = b.map( ( q, j ) => q - a[ j ] ), q = p.map( ( w, j ) => w - a[ j ] ); return ( e[ 1 ] * q[ 2 ] - e[ 2 ] * q[ 1 ] ) * t.n[ 0 ] + ( e[ 2 ] * q[ 0 ] - e[ 0 ] * q[ 2 ] ) * t.n[ 1 ] + ( e[ 0 ] * q[ 1 ] - e[ 1 ] * q[ 0 ] ) * t.n[ 2 ] > 1e-4; } );
T.forEach( ( t, i ) => { const r = k => [ Math.floor( ( Math.min( ...t.v.map( q => q[ k ] ) ) - 0.05 ) / CELL ), Math.floor( ( Math.max( ...t.v.map( q => q[ k ] ) ) + 0.05 ) / CELL ) ], [ x0, x1 ] = r( 0 ), [ z0, z1 ] = r( 2 ); for ( let x = x0; x <= x1; x ++ ) for ( let z = z0; z <= z1; z ++ ) { const k = x + ',' + z; if ( ! G.has( k ) ) G.set( k, [] ); G.get( k ).push( i ); } } );
const pair = new Map(), own = new Map(), add = ( M, k, a, p ) => { const r = M.get( k ) || M.set( k, { a: 0, at: p } ).get( k ); r.a += a; };
T.forEach( ( t, i ) => {

	const N = Math.min( 80, Math.max( 1, Math.ceil( t.a ) ) );
	for ( let s = 0; s < N; s ++ ) {

		let r = ( s * 0.7549 + 0.3 ) % 1, q = ( s * 0.5698 + 0.4 ) % 1; if ( r + q > 1 ) { r = 1 - r; q = 1 - q; }
		const p = t.v[ 0 ].map( ( a, k ) => a + ( t.v[ 1 ][ k ] - a ) * r + ( t.v[ 2 ][ k ] - a ) * q ), seen = new Set();
		for ( const j of G.get( Math.floor( p[ 0 ] / CELL ) + ',' + Math.floor( p[ 2 ] / CELL ) ) || [] ) {

			const u = T[ j ]; if ( j === i || ( u.id === t.id && ( u.col === t.col || j < i ) ) || ( u.id !== t.id && u.id < t.id ) ) continue;
			const dn = u.n[ 0 ] * t.n[ 0 ] + u.n[ 1 ] * t.n[ 1 ] + u.n[ 2 ] * t.n[ 2 ]; if ( dn < 0.999 ) continue; // (back to back is a party wall: nobody stands inside it)
			if ( Math.abs( ( p[ 0 ] - u.v[ 0 ][ 0 ] ) * t.n[ 0 ] + ( p[ 1 ] - u.v[ 0 ][ 1 ] ) * t.n[ 1 ] + ( p[ 2 ] - u.v[ 0 ][ 2 ] ) * t.n[ 2 ] ) > GAP || seen.has( u.id ) || ! inside( p, u ) ) continue;
			seen.add( u.id ); if ( u.id === t.id ) add( own, t.id, t.a / N, p ); else add( pair, t.id + ' + ' + u.id, t.a / N, p );

		}

	}

} );
const show = M => [ ...M ].sort( ( a, b ) => b[ 1 ].a - a[ 1 ].a ).map( ( [ k, r ] ) => `  ${ k }: ${ r.a.toFixed( 0 ) } m2 (e.g. ${ r.at.map( q => q.toFixed( 1 ) ).join( ', ' ) })` ).join( '\n' );
console.log( 'the same wall in two landmarks:\n' + ( show( pair ) || '  none' ) ); if ( V ) console.log( 'two colours in one plane of one landmark:\n' + show( own ) );
if ( [ ...pair.values() ].some( r => r.a > MAX ) ) { console.log( 'overlap: FAILED' ); process.exit( 1 ); }
