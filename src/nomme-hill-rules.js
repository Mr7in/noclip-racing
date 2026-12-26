// nomme-hill.js's rules for the street builder and the world: whose ground it is beside Ehitajate tee on the hill, with no scene and no mesh (src/place-rules.js)
import D from './nomme-hill-data.json';
export const SHEETS = D.sheets, T = D.tunnel, EDGE = 5.6;
// where two sheets meet, the finer one's end row takes its neighbour's heights: they stood up to 28 cm apart and the sky showed through the crack
for ( const A of SHEETS ) for ( const B of SHEETS ) if ( A !== B && A.side === B.side && A.o.length >= B.o.length ) for ( const [ k, q ] of [ [ A.f.length - 1, 0 ], [ 0, B.f.length - 1 ] ] ) {

	if ( Math.hypot( A.f[ k ][ 0 ] - B.f[ q ][ 0 ], A.f[ k ][ 1 ] - B.f[ q ][ 1 ] ) > 0.6 ) continue;
	A.o.forEach( ( o, j ) => { if ( o > B.o[ B.o.length - 1 ] ) return; let i = 0; while ( i + 2 < B.o.length && B.o[ i + 1 ] < o ) i ++; const t = ( o - B.o[ i ] ) / ( B.o[ i + 1 ] - B.o[ i ] ); A.h[ k ][ j ] = B.h[ q ][ i ] * ( 1 - t ) + B.h[ q ][ i + 1 ] * t; } );

}
const CELL = 12, G = new Map(); // which stations a grid square is near
let x0 = 1e9, x1 = - 1e9, z0 = 1e9, z1 = - 1e9;
SHEETS.forEach( ( S, n ) => { for ( let k = 0; k + 1 < S.f.length; k ++ ) { const [ x, z ] = S.f[ k ], R = 26; x0 = Math.min( x0, x - R ); x1 = Math.max( x1, x + R ); z0 = Math.min( z0, z - R ); z1 = Math.max( z1, z + R ); for ( let i = Math.floor( ( x - R ) / CELL ); i <= Math.floor( ( x + R ) / CELL ); i ++ ) for ( let j = Math.floor( ( z - R ) / CELL ); j <= Math.floor( ( z + R ) / CELL ); j ++ ) { const q = i * 65536 + j; let L = G.get( q ); if ( ! L ) G.set( q, L = [] ); L.push( n * 1000 + k ); } } } );
const OUT = { S: null, k: 0, t: 0, o: 0 };
// the sheet a point lies on: its station k + t and metres from the axis o (shared object), null: not ours
export function at( x, z ) {

	if ( x < x0 || x > x1 || z < z0 || z > z1 ) return null;
	const L = G.get( Math.floor( x / CELL ) * 65536 + Math.floor( z / CELL ) ); if ( ! L ) return null;
	let best = 1e9; OUT.S = null;
	for ( const q of L ) {

		const S = SHEETS[ q / 1000 | 0 ], k = q % 1000, a = S.f[ k ], b = S.f[ k + 1 ];
		// between the two cross lines (they fan in a bend): how far past each, along its own heading
		const da = ( x - a[ 0 ] ) * a[ 2 ] + ( z - a[ 1 ] ) * a[ 3 ], db = ( x - b[ 0 ] ) * b[ 2 ] + ( z - b[ 1 ] ) * b[ 3 ]; if ( da < - 1e-6 || db > 1e-6 ) continue;
		const t = da / ( da - db || 1 ), ax = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, az = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, tx = a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, tz = a[ 3 ] + ( b[ 3 ] - a[ 3 ] ) * t, o = ( ( x - ax ) * tz - ( z - az ) * tx ) * S.side;
		if ( o < S.o[ 0 ] || o > S.o[ S.o.length - 1 ] || o >= best ) continue;
		best = o; OUT.S = S; OUT.k = k; OUT.t = t; OUT.o = o;

	}
	return OUT.S ? OUT : null;

}
// along the pedestrian tunnel: u metres from its south-west mouth, v across; L its length
const TA = [ T[ 0 ], T[ 1 ] ], TB = [ T[ T.length - 3 ], T[ T.length - 2 ] ];
export const TL = Math.hypot( TB[ 0 ] - TA[ 0 ], TB[ 1 ] - TA[ 1 ] ), TU = [ ( TB[ 0 ] - TA[ 0 ] ) / TL, ( TB[ 1 ] - TA[ 1 ] ) / TL ], BOX = 2.6, ROOF = 3.45; // half its width with the walls; the slab's top over the floor
export const tunU = ( x, z ) => ( x - TA[ 0 ] ) * TU[ 0 ] + ( z - TA[ 1 ] ) * TU[ 1 ], tunV = ( x, z ) => ( x - TA[ 0 ] ) * - TU[ 1 ] + ( z - TA[ 1 ] ) * TU[ 0 ];
export const inBox = ( x, z, m = 0 ) => { const u = tunU( x, z ); return u > - m && u < TL + m && Math.abs( tunV( x, z ) ) < BOX + m; };
export const floorAt = ( x, z ) => { const u = Math.max( 0, Math.min( TL, tunU( x, z ) ) ); let s = 0; for ( let k = 3; k < T.length; k += 3 ) { const l = Math.hypot( T[ k ] - T[ k - 3 ], T[ k + 1 ] - T[ k - 2 ] ); if ( u <= s + l || k + 3 >= T.length ) return T[ k - 1 ] + ( T[ k + 2 ] - T[ k - 1 ] ) * Math.min( 1, ( u - s ) / l ); s += l; } };

export const ownAt = ( x, z, m = 0.9 ) => { const q = at( x, z ); return !! q && q.o > EDGE + m; };
export const clearAt = ( x, z ) => { const q = at( x, z ); return !! q && ( q.o < q.S.o[ q.S.walk ] - 0.5 && q.o > 6.3 || inBox( x, z, 1 ) ); }; // no tree or bench on the footways and over the mouths
export const over = { near: f => { let a = 1e9, b = - 1e9, c = 1e9, d = - 1e9; for ( let k = 0; k < f.length; k += 2 ) { a = Math.min( a, f[ k ] ); b = Math.max( b, f[ k ] ); c = Math.min( c, f[ k + 1 ] ); d = Math.max( d, f[ k + 1 ] ); } return a < x1 && b > x0 && c < z1 && d > z0; }, at: ( x, z ) => at( x, z ) !== null };
