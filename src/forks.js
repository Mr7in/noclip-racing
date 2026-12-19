// Where two streets fork, merge or run side by side their ribbons lie over each other for 5..60 m, each at its own axis' height and level across.
// On a cross slope the higher ribbon's edge stood as a kerb of 0.15..0.35 m across the lanes of the lower one, and the raster changed
// from one to the other half way between the axes (map health, 19 Dec 2026: 80 of the 154 jumps left on the map were this one cause).
// Here the raster's cells under two or more nearly parallel streets take a mean of their heights, each weighing less towards its own edge
// and nothing MARGIN past it, so the surface runs over from one to the other without an edge. The ribbons are laid on it (stripLaid).
// rim (an object): gets the worked raster with its PAD cells round the chunk ( rim.V, side rim.N ), for what is drawn a few metres over the seam
//   ways: [ { p: [ i, j, ... ] cell coordinates, y: [ ... ], hw: half width or ( segment, t ) => half width, open: [ bool, bool ] (the end is cut at a seam, the way goes on next door),
//             ends: [ bool, bool ] (the end is shared with another way) } ]
//   V, A: the raster's height and the owner's direction per cell (NaN: none), N its side; cut( i, j, ai, aj ): a wall between the two
// Returns a mask of the cells it changed (null: none); V is changed in place.
import { widthFn } from './road-profile.js';
export const MARGIN = 0.6;
// a way that turns back along itself (a loop, a hairpin) is cut in parts, so its two legs count as two streets
const bends = ( w, out ) => {

	const P = w.p, n = P.length / 2;
	let s0 = 0, turn = 0;
	const cut = e => { if ( ! s0 && e === n - 1 ) return out.push( w ); const s = s0; out.push( { p: P.slice( s * 2, e * 2 + 2 ), y: w.y.slice( s, e + 1 ), hw: typeof w.hw === 'function' ? ( q, t ) => w.hw( q + s, t ) : w.hw, open: [ s ? false : w.open[ 0 ], e < n - 1 ? false : w.open[ 1 ] ], ends: [ s ? true : w.ends[ 0 ], e < n - 1 ? true : w.ends[ 1 ] ] } ); s0 = e; turn = 0; };
	for ( let k = 1; k + 1 < n; k ++ ) {

		const ax = P[ k * 2 ] - P[ k * 2 - 2 ], az = P[ k * 2 + 1 ] - P[ k * 2 - 1 ], bx = P[ k * 2 + 2 ] - P[ k * 2 ], bz = P[ k * 2 + 3 ] - P[ k * 2 + 1 ];
		turn += Math.atan2( ax * bz - az * bx, ax * bx + az * bz );
		if ( Math.abs( turn ) > 1.9 ) cut( k );

	}
	cut( n - 1 );

};
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const POOL = []; // work rasters (a builder that is dropped half way simply loses its own)
// The chunk is worked on with PAD cells of its neighbours round it, laid here off the same streets ( ways holds the neighbours' that reach in): without
// them the last cell before a seam knew nothing of the first one behind it, and the two chunks' surfaces met in a step of 0.15..0.35 m (30 seams in the
// city, map health 19 Dec 2026). A generator: it yields when tick() says the frame's share is spent.
export const PAD = 6;
const PADS = [];
export function* blendForks( ways, V, A, N, cut = null, tick = null, rim = null ) {

	const M = N + 2 * PAD, MM = M * M;
	let B = PADS.pop();
	if ( ! B || B.V.length !== MM ) B = { V: new Float32Array( MM ), A: new Float32Array( MM ), D: new Float32Array( MM ) };
	const { V: VE, A: AE, D } = B, inside = ( i, j ) => i >= PAD && i < N + PAD && j >= PAD && j < N + PAD;
	VE.fill( NaN ); AE.fill( NaN ); D.fill( 1e9 );
	for ( let j = 0; j < N; j ++ ) { VE.set( V.subarray( j * N, j * N + N ), ( j + PAD ) * M + PAD ); AE.set( A.subarray( j * N, j * N + N ), ( j + PAD ) * M + PAD ); }
	const list = ways.map( w => ( { ...w, p: w.p.map( v => v + PAD ) } ) );
	for ( const w of list ) for ( let s = 0; s * 2 + 3 < w.p.length; s ++ ) { // (the apron's cells as roads.js fills its own: the height of the nearest axis)

		const ai = w.p[ s * 2 ], aj = w.p[ s * 2 + 1 ], dx = w.p[ s * 2 + 2 ] - ai, dy = w.p[ s * 2 + 3 ] - aj, l2 = dx * dx + dy * dy || 1, fn = typeof w.hw === 'function', H = ( fn ? Math.max( w.hw( s, 0 ), w.hw( s, 1 ) ) : w.hw ) + 0.25;
		const i0 = Math.max( 0, Math.floor( Math.min( ai, ai + dx ) - H ) ), i1 = Math.min( M - 1, Math.ceil( Math.max( ai, ai + dx ) + H ) ), j0 = Math.max( 0, Math.floor( Math.min( aj, aj + dy ) - H ) ), j1 = Math.min( M - 1, Math.ceil( Math.max( aj, aj + dy ) + H ) );
		if ( i0 >= PAD && i1 < N + PAD && j0 >= PAD && j1 < N + PAD ) continue;
		const a = Math.atan2( dy, dx );
		for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

			if ( inside( i, j ) ) { i = N + PAD - 1; continue; }
			const t = clamp( ( ( i + 0.5 - ai ) * dx + ( j + 0.5 - aj ) * dy ) / l2 ), d = Math.hypot( ai + dx * t - i - 0.5, aj + dy * t - j - 0.5 ), k = j * M + i;
			if ( d > ( fn ? w.hw( s, t ) + 0.25 : H ) || d >= D[ k ] ) continue;
			D[ k ] = d; VE[ k ] = w.y[ s ] + ( w.y[ s + 1 ] - w.y[ s ] ) * t; AE[ k ] = a;

		}

	}
	const mask = yield* blend( list, VE, AE, M, cut && ( ( i, j, p, q ) => cut( i - PAD, j - PAD, p - PAD, q - PAD ) ), tick );
	let out = null;
	if ( mask ) { out = new Uint8Array( N * N ); for ( let j = 0; j < N; j ++ ) { const k = ( j + PAD ) * M + PAD; V.set( VE.subarray( k, k + N ), j * N ); out.set( mask.subarray( k, k + N ), j * N ); } }
	if ( rim ) { rim.V = VE.slice(); rim.N = M; }
	PADS.push( B );
	return out;

}
function* blend( ways, V, A, N, cut, tick ) {

	if ( ways.length < 2 ) return relax( V, null, N, cut );
	const NN = N * N;
	let W = POOL.pop();
	if ( ! W || W.D.length < NN ) W = { D: new Float32Array( NN ), Y: new Float32Array( NN ), T: new Float32Array( NN ), S: new Int32Array( NN ), SW: new Float32Array( NN ), SY: new Float64Array( NN ), CN: new Uint8Array( NN ), MX: new Float32Array( NN ), stamp: 0 };
	const { D, Y, T, S, SW, SY, CN, MX } = W;
	let stamp = W.stamp;
	SW.fill( 0 ); SY.fill( 0 ); CN.fill( 0 ); MX.fill( 0 );
	const L = [], todo = [];
	for ( const w of ways ) bends( w, todo );
	for ( const w of todo ) {

		if ( tick && tick() ) yield;

		const P = w.p, n = P.length / 2 - 1;
		if ( n < 1 ) continue;
		stamp ++; L.length = 0;
		const cum = [ 0 ];
		for ( let s = 0; s < n; s ++ ) cum.push( cum[ s ] + Math.hypot( P[ s * 2 + 2 ] - P[ s * 2 ], P[ s * 2 + 3 ] - P[ s * 2 + 1 ] ) );
		const len = cum[ n ];
		for ( let s = 0; s < n; s ++ ) {

			const ai = P[ s * 2 ], aj = P[ s * 2 + 1 ], dx = P[ s * 2 + 2 ] - ai, dy = P[ s * 2 + 3 ] - aj, l = cum[ s + 1 ] - cum[ s ];
			if ( l < 1e-6 ) continue;
			const fn = typeof w.hw === 'function', R = ( fn ? Math.max( w.hw( s, 0 ), w.hw( s, 1 ) ) : w.hw ) + MARGIN, dir = Math.atan2( dy, dx );
			const i0 = Math.max( 0, Math.floor( Math.min( ai, ai + dx ) - R ) ), i1 = Math.min( N - 1, Math.ceil( Math.max( ai, ai + dx ) + R ) );
			const j0 = Math.max( 0, Math.floor( Math.min( aj, aj + dy ) - R ) ), j1 = Math.min( N - 1, Math.ceil( Math.max( aj, aj + dy ) + R ) );
			for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

				const k = j * N + i, v = V[ k ], a = A[ k ];
				if ( v !== v || a !== a ) continue;
				const px = i + 0.5 - ai, py = j + 0.5 - aj, t0 = ( px * dx + py * dy ) / ( l * l ), t = clamp( t0 );
				const past = s === 0 && t0 < 0 ? - t0 * l : s === n - 1 && t0 > 1 ? ( t0 - 1 ) * l : 0, e = t0 < 0 ? 0 : 1;
				if ( past > 0 && ( w.open[ e ] || past > 1.5 ) ) continue;
				const d = Math.hypot( px - dx * t, py - dy * t ), h = ( fn ? w.hw( s, t ) : w.hw ) + MARGIN;
				if ( d >= h || S[ k ] === stamp && D[ k ] <= d ) continue;
				if ( cut && d > 0.45 && cut( i + 0.5, j + 0.5, ai + dx * t, aj + dy * t ) ) continue;
				let da = Math.abs( dir - a ) % Math.PI; if ( da > Math.PI / 2 ) da = Math.PI - da;
				const y = w.y[ s ] + ( w.y[ s + 1 ] - w.y[ s ] ) * t, at = cum[ s ] + l * t;
				let g = ( h - d ) * clamp( ( 0.8 - da ) / 0.35 ) * clamp( ( 1 - Math.abs( y - v ) ) / 0.4 );
				for ( const q of [ 0, 1 ] ) if ( ! w.open[ q ] ) { const far = ( q ? len - at : at ) - ( past && e === q ? past : 0 ); g *= w.ends[ q ] ? ( far < 0 ? 0.25 : 1 ) : clamp( ( far + 1.5 ) / 5 ); }
				if ( S[ k ] !== stamp ) { S[ k ] = stamp; L.push( k ); }
				D[ k ] = d; Y[ k ] = y; T[ k ] = g;

			}

		}
		for ( const k of L ) if ( T[ k ] > 1e-4 ) { SW[ k ] += T[ k ]; SY[ k ] += T[ k ] * Y[ k ]; CN[ k ] ++; MX[ k ] = Math.max( MX[ k ], Math.abs( Y[ k ] - V[ k ] ) ); }

	}
	let M = null;
	for ( let k = 0; k < NN; k ++ ) if ( CN[ k ] > 1 && MX[ k ] > 0.03 ) { ( M || ( M = new Uint8Array( NN ) ) )[ k ] = 1; V[ k ] = SY[ k ] / SW[ k ]; }
	W.stamp = stamp; POOL.push( W );
	M = relax( V, M, N, cut );
	return M;

}

// the ground streets of a chunk as blendForks takes them: its own pieces ( d.w ) and the neighbours' that reach in ( d.g ); cell( x, z ) -> [ i, j ]
export function forkWays( d, cell ) {

	const out = [], E = new Map(), key = ( x, z ) => Math.round( x * 20 ) + '_' + Math.round( z * 20 ), seam = ( x, z ) => Math.abs( x / 250 - Math.round( x / 250 ) ) < 2e-4 || Math.abs( z / 250 - Math.round( z / 250 ) ) < 2e-4;
	for ( const w of d.w || [] ) {

		if ( w[ 0 ] > 3 || w[ 4 ] || w[ 10 ] || ! w[ 9 ] || w[ 7 ].length < 4 ) continue;
		const f = w[ 7 ], n = f.length, wAt = widthFn( w ), p = [];
		for ( let k = 0; k < n; k += 2 ) p.push( ...cell( f[ k ], f[ k + 1 ] ) );
		let hw = w[ 1 ] / 2;
		if ( wAt ) { const s0 = [ w[ 11 ][ 1 ] || 0 ]; for ( let k = 0; k + 3 < n; k += 2 ) s0.push( s0[ k / 2 ] + Math.hypot( f[ k + 2 ] - f[ k ], f[ k + 3 ] - f[ k + 1 ] ) ); hw = ( s, t ) => wAt( s0[ s ] + ( s0[ s + 1 ] - s0[ s ] ) * t ) / 2; }
		const a = key( f[ 0 ], f[ 1 ] ), b = key( f[ n - 2 ], f[ n - 1 ] );
		E.set( a, ( E.get( a ) || 0 ) + 1 ); E.set( b, ( E.get( b ) || 0 ) + 1 );
		out.push( { p, y: w[ 9 ], hw, id: w[ 12 ], open: [ seam( f[ 0 ], f[ 1 ] ), seam( f[ n - 2 ], f[ n - 1 ] ) ], ends: [ a, b ] } );

	}
	for ( const w of out ) w.ends = w.ends.map( e => E.get( e ) > 1 );
	const G = d.g || [];
	for ( let k = 0, w = null; k < G.length; k += 10 ) {

		if ( G[ k + 7 ] || G[ k + 8 ] > 3 ) { w = null; continue; }
		const a = cell( G[ k ], G[ k + 1 ] ), b = cell( G[ k + 3 ], G[ k + 4 ] ), n = w ? w.p.length : 0;
		if ( ! w || Math.hypot( w.p[ n - 2 ] - a[ 0 ], w.p[ n - 1 ] - a[ 1 ] ) > 0.02 || w.hw !== G[ k + 6 ] ) { w = { p: a.slice(), y: [ G[ k + 2 ] ], hw: G[ k + 6 ], open: [ true, true ], ends: [ true, true ] }; out.push( w ); }
		w.p.push( ...b ); w.y.push( G[ k + 5 ] );

	}
	return out;

}

// What is left between two streets that meet at an angle: the raster changes from the one's level to the other's from one metre to the next. Every such
// pair of cells steeper than STEEP (no street on the map climbs like that) and under a metre apart, no wall between, is drawn together until it is a ramp.
export const STEEP = 0.18;
export function relax( V, M, N, cut = null ) {

	let A = [];
	for ( let j = 0; j < N - 1; j ++ ) for ( let i = 0; i < N - 1; i ++ ) {

		const k = j * N + i, v = V[ k ];
		if ( v !== v ) continue;
		for ( const o of [ 1, N ] ) { const e = Math.abs( V[ k + o ] - v ); if ( e > STEEP && e < 1 && ! ( cut && cut( i + 0.5, j + 0.5, i + ( o === 1 ? 1.5 : 0.5 ), j + ( o === 1 ? 0.5 : 1.5 ) ) ) ) A.push( k, o ); }

	}
	if ( ! A.length ) return M;
	if ( ! M ) M = new Uint8Array( N * N );
	for ( let pass = 0; pass < 24 && A.length; pass ++ ) {

		const next = new Set();
		for ( let q = 0; q < A.length; q += 2 ) {

			const k = A[ q ], o = A[ q + 1 ], e = V[ k + o ] - V[ k ];
			if ( ! ( Math.abs( e ) > STEEP ) || Math.abs( e ) >= 1 ) continue;
			const d = ( e - Math.sign( e ) * STEEP * 0.9 ) / 2;
			V[ k ] += d; V[ k + o ] -= d; M[ k ] = M[ k + o ] = 1;
			for ( const c of [ k, k + o ] ) { const i = c % N, j = ( c - i ) / N; if ( i < N - 1 ) next.add( c * 2 ); if ( j < N - 1 ) next.add( c * 2 + 1 ); if ( i ) next.add( ( c - 1 ) * 2 ); if ( j ) next.add( ( c - N ) * 2 + 1 ); }

		}
		A = [];
		for ( const c of next ) { const o = c & 1 ? N : 1, k = c >> 1, e = Math.abs( V[ k + o ] - V[ k ] ); if ( e > STEEP && e < 1 ) { const i = k % N, j = ( k - i ) / N; if ( ! ( cut && cut( i + 0.5, j + 0.5, i + ( o === 1 ? 1.5 : 0.5 ), j + ( o === 1 ? 0.5 : 1.5 ) ) ) ) A.push( k, o ); } }

	}
	return M;

}
