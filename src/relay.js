// A surface laid beside or over a street (a yard, a footway, an island, a path's strip) whose triangles run from higher ground over the street's
// lane stood there as a lip of 0.15..0.35 m (map health, 19 Dec 2026). lips() finds it in what was just laid; relay() takes those triangles back
// and lays the same area on the grid of area-grid.js, whose nodes beside a street's ribbon start at the ribbon's edge.
import { layOnGrid } from './area-grid.js';
export const LIP = 0.1; // metres over the street's drawn top that count
const REACH = 4;

// where a builder stands now, for the two functions below
export const markOf = B => ( { p: B.p.length, uv: B.uv.length, i: B.i.length } );

// the triangles laid since mark m within REACH of a place where one stands over a lane (all of a chunk's pavements on the grid were a third more triangles), as a test of a triangle's place in the index (null: none does).
// in( x, z ): inside a street's drawn asphalt; street( x, z ): its height there (NaN: none); top: the street's lift
export function lips( B, m, inRib, street, top = 0.07 ) { const it = lipsSteps( B, m, inRib, street, top, null ); let r = it.next(); while ( ! r.done ) r = it.next(); return r.value; }

// the same in steps: hands the frame back when tick() says the slice is over (every laid triangle is searched at 0.5 m: up to 20 ms a call on a
// chunk of yards, 21 Dec 2026). Nothing may be laid on B while it runs.
export function* lipsSteps( B, m, inRib, street, top = 0.07, tick = null ) {

	const P = B.p.a, I = B.i.a, bad = [], end = B.i.length;
	for ( let t = m.i, n = 0; t + 2 < end; t += 3 ) { if ( tick && ( ++ n & 31 ) === 0 && tick() ) yield; const q = lip( P, I, t, inRib, street, top ); if ( q ) bad.push( q[ 0 ], q[ 1 ] ); }
	if ( ! bad.length ) return null;
	const on = new Uint8Array( ( end - m.i ) / 3 );
	for ( let t = m.i, n = 0; t + 2 < end; t += 3 ) {

		if ( tick && ( ++ n & 255 ) === 0 && tick() ) yield;
		const a = I[ t ] * 3, b = I[ t + 1 ] * 3, c = I[ t + 2 ] * 3, x0 = Math.min( P[ a ], P[ b ], P[ c ] ) - REACH, x1 = Math.max( P[ a ], P[ b ], P[ c ] ) + REACH, z0 = Math.min( P[ a + 2 ], P[ b + 2 ], P[ c + 2 ] ) - REACH, z1 = Math.max( P[ a + 2 ], P[ b + 2 ], P[ c + 2 ] ) + REACH;
		for ( let k = 0; k < bad.length; k += 2 ) if ( bad[ k ] > x0 && bad[ k ] < x1 && bad[ k + 1 ] > z0 && bad[ k + 1 ] < z1 ) { on[ ( t - m.i ) / 3 ] = 1; break; }

	}
	return t => on[ ( t - m.i ) / 3 ] === 1;

}

function lip( P, I, t, inRib, street, top ) {

	const a = I[ t ] * 3, b = I[ t + 1 ] * 3, c = I[ t + 2 ] * 3, ax = P[ a ], az = P[ a + 2 ], bx = P[ b ], bz = P[ b + 2 ], cx = P[ c ], cz = P[ c + 2 ];
	const det = ( bz - cz ) * ( ax - cx ) + ( cx - bx ) * ( az - cz );
	if ( Math.abs( det ) < 1e-4 ) return null;
	const x1 = Math.max( ax, bx, cx ), z1 = Math.max( az, bz, cz );
	for ( let z = Math.ceil( Math.min( az, bz, cz ) * 2 - 0.5 ) / 2 + 0.25; z <= z1; z += 0.5 ) for ( let x = Math.ceil( Math.min( ax, bx, cx ) * 2 - 0.5 ) / 2 + 0.25; x <= x1; x += 0.5 ) {

		const u = ( ( bz - cz ) * ( x - cx ) + ( cx - bx ) * ( z - cz ) ) / det, v = ( ( cz - az ) * ( x - cx ) + ( ax - cx ) * ( z - cz ) ) / det;
		if ( u < 0 || v < 0 || u + v > 1 || ! inRib( x, z ) ) continue;
		const e = u * P[ a + 1 ] + v * P[ b + 1 ] + ( 1 - u - v ) * P[ c + 1 ] - street( x, z ) - top;
		if ( e > LIP && e < 0.9 ) return [ x, z ]; // (more is another level)

	}
	return null;

}

// lays the triangles on( t ) since mark m again on grid g (heights without the lift); beside a wall a piece stays in its old triangle's plane
// walls: false = what hangs together with a piece by a wall stays as it was (cut there it showed dark shards at 1228,-165)
export function* relay( B, m, on, lift, g, tick = null, walls = true ) {

	const P = B.p.a.slice( 0, B.p.length ), all = B.i.a.slice( m.i, B.i.length ), I = [];
	if ( ! walls ) { // each part by itself: a whole yard must not stay for a wall at another

		const at = t => [ 0, 1, 2 ].map( k => { const q = B.i.a[ t + k ] * 3; return [ P[ q ], P[ q + 2 ] ]; } ), up = new Map(), find = k => { while ( up.has( k ) ) k = up.get( k ); return k; }, bad = new Set(), all0 = on;
		for ( let t = m.i; t + 2 < B.i.length; t += 3 ) if ( all0( t ) ) { const a = find( B.i.a[ t ] ); for ( const e of [ 1, 2 ] ) { const b = find( B.i.a[ t + e ] ); if ( b !== a ) up.set( b, a ); } }
		for ( let t = m.i, n = 0; t + 2 < B.i.length; t += 3 ) { if ( tick && ( ++ n & 63 ) === 0 && tick() ) yield; if ( all0( t ) && ! bad.has( find( B.i.a[ t ] ) ) && g.walled( [ at( t ) ] ) ) bad.add( find( B.i.a[ t ] ) ); }
		const root = new Uint8Array( ( B.i.length - m.i ) / 3 );
		let n = 0;
		for ( let t = m.i; t + 2 < B.i.length; t += 3 ) if ( all0( t ) && ! bad.has( find( B.i.a[ t ] ) ) ) { root[ ( t - m.i ) / 3 ] = 1; n ++; }
		if ( ! n ) return;
		on = t => root[ ( t - m.i ) / 3 ] === 1;

	}
	let T = null;
	const pieces = ( function* () {

		for ( let t = 0; t < I.length; t += 3 ) { const q = [ 0, 1, 2 ].map( k => I[ t + k ] * 3 ); T = q; yield q.map( k => [ P[ k ], P[ k + 2 ] ] ); }

	} )();
	const yOf = ( x, z ) => {

		const [ a, b, c ] = T, det = ( P[ b + 2 ] - P[ c + 2 ] ) * ( P[ a ] - P[ c ] ) + ( P[ c ] - P[ b ] ) * ( P[ a + 2 ] - P[ c + 2 ] );
		const u = ( ( P[ b + 2 ] - P[ c + 2 ] ) * ( x - P[ c ] ) + ( P[ c ] - P[ b ] ) * ( z - P[ c + 2 ] ) ) / det, v = ( ( P[ c + 2 ] - P[ a + 2 ] ) * ( x - P[ c ] ) + ( P[ a ] - P[ c ] ) * ( z - P[ c + 2 ] ) ) / det;
		return u * P[ a + 1 ] + v * P[ b + 1 ] + ( 1 - u - v ) * P[ c + 1 ];

	};
	const old = ( a, b, c ) => {

		const s = ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( c[ 0 ] - a[ 0 ] ) * ( b[ 1 ] - a[ 1 ] );
		if ( Math.abs( s ) < 2e-5 ) return;
		const i = B.v( a[ 0 ], a[ 1 ], 0, yOf( ...a ) ), j = B.v( b[ 0 ], b[ 1 ], 0, yOf( ...b ) ), k = B.v( c[ 0 ], c[ 1 ], 0, yOf( ...c ) );
		if ( s > 0 ) B.i.push( i, k, j ); else B.i.push( i, j, k );

	};
	B.i.length = m.i;
	for ( let t = 0; t < all.length; t += 3 ) if ( on( t + m.i ) ) I.push( all[ t ], all[ t + 1 ], all[ t + 2 ] ); else B.i.push( all[ t ], all[ t + 1 ], all[ t + 2 ] );
	if ( I.length === all.length ) { B.p.length = m.p; B.uv.length = m.uv; }
	yield* layOnGrid( B, pieces, lift, g, old, tick );

}
