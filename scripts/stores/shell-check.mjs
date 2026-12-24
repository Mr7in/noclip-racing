// Is anything of the map's own block still standing round a store? (Tabasalu keskus sat unseen inside a block 10 m wider than its outline, 24 Dec 2026)
//   node scripts/stores/shell-check.mjs [id]      needs public/city; JSON=scripts/stores/shellcut.json writes the porches to cut (then build.py again)
// Fails for what stands before the front wall; ALL=1 also lists the rest: houses built against the store, joined to it in the map's mesh.
// A block = the triangles of one house in the chunk's mesh (joined by equal corners). It is the store's own when over 40 % of its roof lies on the outline.
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { cutMesh } from '../../src/passages.js';
const D = 'public/city/', M = JSON.parse( readFileSync( D + 'manifest.json' ) ), S = JSON.parse( readFileSync( 'src/stores-data.json' ) ).sites.filter( s => ! process.argv[ 2 ] || s.id === process.argv[ 2 ] );
const packs = new Map();
function chunk( cx, cy ) {

	const f = `${ D }pk_c_${ Math.floor( cx / 4 ) }_${ Math.floor( cy / 4 ) }.bin`;
	if ( ! packs.has( f ) ) packs.set( f, existsSync( f ) ? readFileSync( f ) : null );
	const b = packs.get( f ); if ( ! b ) return null;
	const buf = b.buffer.slice( b.byteOffset, b.byteOffset + b.length ), n = new Int32Array( buf, 0, 2 )[ 1 ], I = new Int32Array( buf, 8, n * 4 );
	for ( let i = 0; i < n; i ++ ) if ( I[ i * 4 ] === cx && I[ i * 4 + 1 ] === cy ) return buf.slice( I[ i * 4 + 2 ], I[ i * 4 + 2 ] + I[ i * 4 + 3 ] );
	return null;

}
const inside = ( P, x, z ) => { let c = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) { const a = P[ i ], b = P[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c; } return c; };
let bad = 0; const out = {};
for ( const s of S ) {

	const E = s.c[ 0 ] + 542000, N = 6589000 - s.c[ 1 ], R = s.r + 10, cuts = s.cut.map( c => [ 'P', 1000, ...c ] ); const F = s.front, FL = Math.hypot( F.b[ 0 ] - F.a[ 0 ], F.b[ 1 ] - F.a[ 1 ] ), fu = [ ( F.b[ 0 ] - F.a[ 0 ] ) / FL, ( F.b[ 1 ] - F.a[ 1 ] ) / FL ]; const box = [ 1e9, - 1e9, 1e9, - 1e9 ]; let ahead = 0, area = 0, x0 = 1e9, x1 = - 1e9, z0 = 1e9, z1 = - 1e9;
	for ( let cx = Math.floor( ( E - R - M.gridE ) / M.chunk ) - 1; cx <= ( E + R - M.gridE ) / M.chunk + 1; cx ++ ) for ( let cy = Math.floor( ( N - R - M.gridN ) / M.chunk ) - 1; cy <= ( N + R - M.gridN ) / M.chunk + 1; cy ++ ) {

		const buf = chunk( cx, cy ); if ( ! buf ) continue;
		const h = new Uint32Array( buf, 0, 4 ), nv = h[ 1 ], q = new Int16Array( buf, 16, nv * 3 ), io = 16 + ( nv * 3 + ( nv * 3 ) % 2 ) * 2 + nv * 4, I = Uint32Array.from( h[ 3 ] ? new Uint32Array( buf.slice( io ) ) : new Uint16Array( buf.slice( io ) ) ).subarray( 0, h[ 2 ] );
		const ox = M.gridE + cx * M.chunk - 542000, oz = 6589000 - M.gridN - cy * M.chunk, P = new Float32Array( nv * 3 );
		for ( let i = 0; i < nv; i ++ ) { P[ i * 3 ] = ox + q[ i * 3 ] / 10; P[ i * 3 + 1 ] = q[ i * 3 + 1 ] / 10; P[ i * 3 + 2 ] = oz - q[ i * 3 + 2 ] / 10; }
		const up = Int32Array.from( { length: nv }, ( _, i ) => i ), f = i => { while ( up[ i ] !== i ) i = up[ i ] = up[ up[ i ] ]; return i; }, at = new Map();
		for ( let i = 0; i < nv; i ++ ) { const k = q[ i * 3 ] + ',' + q[ i * 3 + 1 ] + ',' + q[ i * 3 + 2 ]; if ( at.has( k ) ) up[ f( i ) ] = f( at.get( k ) ); else at.set( k, i ); }
		for ( let i = 0; i < I.length; i += 3 ) { up[ f( I[ i ] ) ] = f( I[ i + 1 ] ); up[ f( I[ i + 1 ] ) ] = f( I[ i + 2 ] ); }
		const A = new Map(), flat = ( p, a, b, c ) => ( ( p[ b * 3 ] - p[ a * 3 ] ) * ( p[ c * 3 + 2 ] - p[ a * 3 + 2 ] ) - ( p[ b * 3 + 2 ] - p[ a * 3 + 2 ] ) * ( p[ c * 3 ] - p[ a * 3 ] ) ) / 2;
		for ( let i = 0; i < I.length; i += 3 ) {

			const [ a, b, c ] = [ I[ i ], I[ i + 1 ], I[ i + 2 ] ], w = Math.abs( flat( P, a, b, c ) ); if ( w < 0.05 ) continue;
			const e = A.get( f( a ) ) || [ 0, 0 ]; A.set( f( a ), e ); e[ 0 ] += w;
			for ( const [ u, v ] of [ [ 0.33, 0.33 ], [ 0.6, 0.2 ], [ 0.2, 0.6 ], [ 0.2, 0.2 ] ] ) { const t = 1 - u - v; if ( s.blocks.some( B => inside( B.p, P[ a * 3 ] * t + P[ b * 3 ] * u + P[ c * 3 ] * v, P[ a * 3 + 2 ] * t + P[ b * 3 + 2 ] * u + P[ c * 3 + 2 ] * v ) ) ) e[ 1 ] += w / 4; }

		}
		const own = new Set( [ ...A ].filter( ( [ , e ] ) => e[ 1 ] > 0.4 * e[ 0 ] && e[ 1 ] > 15 ).map( e => e[ 0 ] ) ); if ( ! own.size ) continue;
		const J = []; for ( let i = 0; i < I.length; i += 3 ) if ( own.has( f( I[ i ] ) ) ) J.push( I[ i ], I[ i + 1 ], I[ i + 2 ] );
		const r = cutMesh( { pos: P, attrs: [ new Float32Array( nv * 2 ) ], index: Uint32Array.from( J ) }, cuts ) || { pos: P, index: J };
		for ( let i = 0; i < r.index.length; i += 3 ) { const w = Math.abs( flat( r.pos, r.index[ i ], r.index[ i + 1 ], r.index[ i + 2 ] ) ); if ( w < 0.02 ) continue; area += w; { const j = [ 0, 1, 2 ].map( k => r.index[ i + k ] * 3 ), cx = ( r.pos[ j[ 0 ] ] + r.pos[ j[ 1 ] ] + r.pos[ j[ 2 ] ] ) / 3 - F.a[ 0 ], cz = ( r.pos[ j[ 0 ] + 2 ] + r.pos[ j[ 1 ] + 2 ] + r.pos[ j[ 2 ] + 2 ] ) / 3 - F.a[ 1 ], t = cx * fu[ 0 ] + cz * fu[ 1 ], o = cx * F.n[ 0 ] + cz * F.n[ 1 ]; if ( t > 0 && t < FL && o > 0 && o < 25 ) { ahead += w; for ( const q of j ) { const X = r.pos[ q ] - F.a[ 0 ], Z = r.pos[ q + 2 ] - F.a[ 1 ], T = X * fu[ 0 ] + Z * fu[ 1 ], O = X * F.n[ 0 ] + Z * F.n[ 1 ]; box[ 0 ] = Math.min( box[ 0 ], T ); box[ 1 ] = Math.max( box[ 1 ], T ); box[ 2 ] = Math.min( box[ 2 ], O ); box[ 3 ] = Math.max( box[ 3 ], O ); } } } for ( let k = 0; k < 3; k ++ ) { const x = r.pos[ r.index[ i + k ] * 3 ], z = r.pos[ r.index[ i + k ] * 3 + 2 ]; x0 = Math.min( x0, x ); x1 = Math.max( x1, x ); z0 = Math.min( z0, z ); z1 = Math.max( z1, z ); } }

	}
	if ( ahead > 2 || ( area > 4 && process.env.ALL ) ) { if ( ahead > 2 ) { bad ++; const [ a, b, c, d ] = [ box[ 0 ] - 0.3, box[ 1 ] + 0.3, box[ 2 ] - 0.3, box[ 3 ] + 0.3 ]; out[ s.id ] = [ [ a, c ], [ b, c ], [ b, d ], [ a, d ] ].flatMap( ( [ t, o ] ) => [ 0, 1 ].map( k => + ( F.a[ k ] + fu[ k ] * t + F.n[ k ] * o ).toFixed( 2 ) ) ); } console.log( `left ${ s.id } ${ s.name }: ${ area.toFixed( 0 ) } m2 of its own block (${ ahead.toFixed( 0 ) } before the front: ${ ahead ? box.map( v => v.toFixed( 1 ) ).join( ' ' ) + ' of ' + FL.toFixed( 0 ) : '-' }), x ${ x0.toFixed( 1 ) }..${ x1.toFixed( 1 ) } z ${ z0.toFixed( 1 ) }..${ z1.toFixed( 1 ) }` ); }

}
if ( process.env.JSON ) writeFileSync( process.env.JSON, globalThis.JSON.stringify( out ) );
console.log( bad ? bad + ' stores with a rest of the map\'s block before the front' : 'shells: ok (' + S.length + ' stores)' );
process.exitCode = bad ? 1 : 0;
