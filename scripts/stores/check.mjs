// The stores (src/stores-data.json, src/chain-kit.js) without a browser: every house has its name on the front, glass where the doors are and nothing
// solid before them, cut pieces that really take the map's block away, trolley shelters off the houses and off every painted stall. Part of npm test.
import { readFileSync, readdirSync } from 'node:fs';
const url = f => new URL( '../../' + f, import.meta.url ), DATA = JSON.parse( readFileSync( url( 'src/stores-data.json' ) ) );
const src = readFileSync( url( 'src/chain-kit.js' ), 'utf8' ).replace( /^import .*$/mg, '' ).replace( /^export /mg, '' );
const { STORES, CHAINS } = new Function( 'DATA', src + '\nreturn { STORES, CHAINS };' )( DATA );
const inP = ( P, x, z ) => { let c = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) if ( ( P[ i ][ 1 ] > z ) !== ( P[ j ][ 1 ] > z ) && x < ( P[ j ][ 0 ] - P[ i ][ 0 ] ) * ( z - P[ i ][ 1 ] ) / ( P[ j ][ 1 ] - P[ i ][ 1 ] ) + P[ i ][ 0 ] ) c = ! c; return c; };
const pairs = c => c.flatMap( ( v, i ) => i % 2 ? [] : [ [ v, c[ i + 1 ] ] ] ); let bad = 0, bays = 0; const say = ( ...a ) => { bad ++; console.log( ...a ); };
const mids = []; // the middle of every stall
for ( const f of readdirSync( url( 'public/park' ) ) ) if ( f.startsWith( 'k_' ) ) for ( const rows of Object.values( JSON.parse( readFileSync( url( 'public/park/' + f ) ) ) ) ) for ( const R of rows ) for ( let k = 0; k < R[ 6 ]; k ++ ) mids.push( [ ( R[ 0 ] + R[ 2 ] * ( k + 0.5 ) + R[ 4 ] / 2 ) / 100, ( R[ 1 ] + R[ 3 ] * ( k + 0.5 ) + R[ 5 ] / 2 ) / 100 ] );
for ( const s of STORES ) {

	const g = s.front.y - 6, F = s.facade( () => g ), f = s.front, L = Math.hypot( f.b[ 0 ] - f.a[ 0 ], f.b[ 1 ] - f.a[ 1 ] ), at = o => [ 0, 1 ].map( k => f.a[ k ] + ( f.b[ k ] - f.a[ k ] ) * f.door / L + f.n[ k ] * o );
	const name = s.chain === 'mall' ? s.title : CHAINS[ s.chain ].name;
	if ( ! F.some( e => e.t === 'sign' && e.s === name && e.w > 1 && e.h > 0.3 ) ) say( s.id, 'no name on the front', name );
	for ( const e of F ) for ( const v of [ e.y0, e.y1, e.y, e.w, e.h ] ) if ( v !== undefined && ! Number.isFinite( v ) ) say( s.id, 'not a number in', e.t );
	const near = ( e, x, z ) => { const dx = e.b[ 0 ] - e.a[ 0 ], dz = e.b[ 1 ] - e.a[ 1 ], t = ( ( x - e.a[ 0 ] ) * dx + ( z - e.a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ); return t > 0 && t < 1; };
	const [ dx, dz ] = at( 1 );
	if ( ! F.some( e => e.t === 'glass' && near( e, dx, dz ) ) ) say( s.id, 'no glass at the doors' );
	if ( F.some( e => e.t === 'slab' && e.hard && e.y0 < g + 2 && near( e, dx, dz ) ) ) say( s.id, 'something solid before the doors' );
	const C = s.cut.map( pairs ); let miss = 0, n = 0;
	for ( const b of s.blocks ) for ( const [ x, z ] of b.p ) { const m = [ x + ( s.c[ 0 ] - x ) * 0.01, z + ( s.c[ 1 ] - z ) * 0.01 ]; n ++; if ( ! C.some( c => inP( c, ...m ) ) ) miss ++; }
	if ( miss > n * 0.15 ) say( s.id, 'the map\'s block is not cut at', miss, 'of', n, 'corners' );
	for ( const b of s.bays || [] ) { bays ++; const P = pairs( b ); if ( mids.some( m => inP( P, ...m ) ) ) say( s.id, 'a stall under a trolley shelter: python3 scripts/stores/shelters.py cut' ); for ( const t of STORES ) if ( t.blocks.some( q => P.some( p => inP( q.p, ...p ) ) ) ) say( s.id, 'a trolley shelter in the house', t.id ); }

}
console.log( bad ? 'stores: ' + bad + ' faults' : 'stores: ok (' + STORES.length + ' houses, ' + bays + ' trolley shelters)' ); process.exitCode = bad ? 1 : 0;
