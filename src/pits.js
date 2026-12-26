// Sunk ramps into underground garages (src/garage-ramps.json, map health find -3267,4583, 18 Dec 2026). The map had them level
// with the lawn: its 5 m terrain cannot hold a 9 m wide cut. `p` = the cut's outline, convex, the first two points its open mouth;
// `y` = the floor along its axis from the mouth (metres, height; 1 m lidar). Geometry only, used by roads.js, parked.js and
// garage-ramps.js (which lays the floor, the walls and the edge).
// A curved ramp: `l` and `r` = its two walls from the mouth down (as many points each) and `h` = the floor at each pair of points. It becomes one
// four-cornered piece between every two pairs (each convex), joined open end to open end (`next`, `cont`). `through`: its last end is open, the
// ramp goes on inside a house (malls.js). `own`: only cut out of the map's surfaces, ways and props; floor and walls are another module's (Ülemiste's car park house).
import LIST from './garage-ramps.json';

const pieces = r => {

	if ( ! r.l ) return [ r ];
	const n = r.l.length / 2, at = ( A, k ) => [ A[ k * 2 ], A[ k * 2 + 1 ] ], mid = k => [ ( r.l[ k * 2 ] + r.r[ k * 2 ] ) / 2, ( r.l[ k * 2 + 1 ] + r.r[ k * 2 + 1 ] ) / 2 ], R = [];
	for ( let k = 0, s = 0; k + 1 < n; k ++ ) {

		const a = mid( k ), b = mid( k + 1 ), s1 = s + Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), last = k + 2 === n;
		R.push( { id: r.id + k, p: [ ...at( r.l, k ), ...at( r.r, k ), ...at( r.r, k + 1 ), ...at( r.l, k + 1 ) ], y: [ s, r.h[ k ], s1, r.h[ k + 1 ] ], bare: r.bare, door: last ? r.door : 0, cont: k > 0, next: ! last || !! r.through, drop: k ? null : r.drop, curve: true } );
		s = s1;

	}
	return R;

};

export const PITS = LIST.flatMap( pieces ).map( r => {

	const q = []; for ( let k = 0; k < r.p.length; k += 2 ) q.push( [ r.p[ k ], r.p[ k + 1 ] ] );
	let a = 0; q.forEach( ( u, i ) => { const v = q[ ( i + 1 ) % q.length ]; a += u[ 0 ] * v[ 1 ] - v[ 0 ] * u[ 1 ]; } );
	const sg = Math.sign( a );
	// each edge: a point, its outward normal
	const e = q.map( ( u, i ) => { const v = q[ ( i + 1 ) % q.length ], dx = v[ 0 ] - u[ 0 ], dz = v[ 1 ] - u[ 1 ], l = Math.hypot( dx, dz ); return [ u[ 0 ], u[ 1 ], sg * dz / l, - sg * dx / l ]; } );
	const mx = ( q[ 0 ][ 0 ] + q[ 1 ][ 0 ] ) / 2, mz = ( q[ 0 ][ 1 ] + q[ 1 ][ 1 ] ) / 2, n = q.length;
	let ux = ( q[ 2 ][ 0 ] + q[ n - 1 ][ 0 ] ) / 2 - mx, uz = ( q[ 2 ][ 1 ] + q[ n - 1 ][ 1 ] ) / 2 - mz; const l = Math.hypot( ux, uz ); ux /= l; uz /= l;
	return { id: r.id, q, e, y: r.y, vents: r.vents, own: r.own, door: r.door, bare: r.bare, flat: r.flat, drop: r.drop, open: r.open, cont: r.cont, next: r.next, curve: r.curve, mx, mz, ux, uz, x0: Math.min( ...q.map( v => v[ 0 ] ) ), x1: Math.max( ...q.map( v => v[ 0 ] ) ), z0: Math.min( ...q.map( v => v[ 1 ] ) ), z1: Math.max( ...q.map( v => v[ 1 ] ) ) };

} );

// metres outside the outline (below 0 inside)
const out = ( P, x, z ) => { let m = - Infinity; for ( const [ a, b, nx, nz ] of P.e ) m = Math.max( m, ( x - a ) * nx + ( z - b ) * nz ); return m; };
// the cut holding the point (grown by g metres), or null
export function pitAt( x, z, g = 0 ) {

	for ( const P of PITS ) if ( x >= P.x0 - g && x <= P.x1 + g && z >= P.z0 - g && z <= P.z1 + g && out( P, x, z ) <= g + 0.01 ) return P; // (a centimetre over: on the edge two pieces share neither had the point)
	return null;

}

// no street furniture, fences, trees or parked cars here: the cut with a metre round it, and 5 m before its mouth
export const clearAt = ( x, z ) => !! pitAt( x, z, 1 ) || PITS.some( P => { if ( P.cont ) return false; const s = along( P, x, z ); return s > - 5 && s <= 0 && Math.abs( ( x - P.mx ) * P.uz - ( z - P.mz ) * P.ux ) < 4.5; } );

// metres in from the mouth along the axis, and the floor there
export const along = ( P, x, z ) => {

	if ( ! P.curve ) return ( x - P.mx ) * P.ux + ( z - P.mz ) * P.uz;
	// a piece of a curved ramp: by the distances from its two open edges, so two pieces agree all along the edge they share
	const from = e => ( e[ 0 ] - x ) * e[ 2 ] + ( e[ 1 ] - z ) * e[ 3 ], a = from( P.e[ 0 ] ), b = from( P.e[ 2 ] ), s0 = P.y[ 0 ], s1 = P.y[ 2 ];
	return a <= 0 ? s0 + a : b <= 0 ? s1 - b : s0 + ( s1 - s0 ) * a / ( a + b );

};
export function floorAt( P, s ) {

	const y = P.y; if ( s <= y[ 0 ] ) return y[ 1 ];
	for ( let k = 2; k < y.length; k += 2 ) if ( s <= y[ k ] ) return y[ k - 1 ] + ( y[ k + 1 ] - y[ k - 1 ] ) * ( s - y[ k - 2 ] ) / ( y[ k ] - y[ k - 2 ] );
	return y[ y.length - 1 ];

}

// the half of a convex polygon outside ( o = 1 ) or inside ( o = -1 ) an edge's line
function half( T, e, o ) {

	const r = [], d = T.map( p => o * ( ( p[ 0 ] - e[ 0 ] ) * e[ 2 ] + ( p[ 1 ] - e[ 1 ] ) * e[ 3 ] ) );
	for ( let i = 0; i < T.length; i ++ ) {

		const j = ( i + 1 ) % T.length;
		if ( d[ i ] >= - 1e-6 ) r.push( T[ i ] ); // (a corner on the line within rounding belongs to both halves: left out of both it made small holes at the bends)
		if ( ( d[ i ] > 1e-6 && d[ j ] < - 1e-6 ) || ( d[ i ] < - 1e-6 && d[ j ] > 1e-6 ) ) { const t = d[ i ] / ( d[ i ] - d[ j ] ); r.push( [ T[ i ][ 0 ] + ( T[ j ][ 0 ] - T[ i ][ 0 ] ) * t, T[ i ][ 1 ] + ( T[ j ][ 1 ] - T[ i ][ 1 ] ) * t ] ); }

	}
	return r;

}
// a convex polygon ( [ [ x, z ], ... ] ) less the cuts: the convex pieces left, in the same winding
export function outside( poly ) {

	let L = [ poly ];
	const x0 = Math.min( ...poly.map( p => p[ 0 ] ) ), x1 = Math.max( ...poly.map( p => p[ 0 ] ) ), z0 = Math.min( ...poly.map( p => p[ 1 ] ) ), z1 = Math.max( ...poly.map( p => p[ 1 ] ) );
	for ( const P of PITS ) {

		if ( x0 > P.x1 || x1 < P.x0 || z0 > P.z1 || z1 < P.z0 ) continue;
		const R = [];
		for ( let T of L ) for ( let k = 0; k <= P.e.length; k ++ ) {

			if ( k === P.e.length || T.length < 3 ) break;
			const o = half( T, P.e[ k ], 1 ); if ( o.length > 2 ) R.push( o );
			T = half( T, P.e[ k ], - 1 );

		}
		L = R;

	}
	return L;

}
// is any cut near this bounding box (so a polygon that meets none is not touched)
export const near = ( x0, x1, z0, z1 ) => PITS.some( P => x0 <= P.x1 && x1 >= P.x0 && z0 <= P.z1 && z1 >= P.z0 );

// the map's own way down a ramp goes out of the chunk data, with its pieces in the neighbours' lists: it lay level. A way that
// runs on to the mouth ends there; a scrap under 15 m past the closed end goes too
export function dropWays( d ) {

	if ( d.pits ) return; d.pits = true;
	const len = f => { let l = 0; for ( let k = 2; k < f.length; k += 2 ) l += Math.hypot( f[ k ] - f[ k - 2 ], f[ k + 1 ] - f[ k - 1 ] ); return l; };
	const inn = f => { let n = 0; for ( let k = 0; k < f.length; k += 2 ) if ( pitAt( f[ k ], f[ k + 1 ], 1.5 ) ) n ++; return n >= f.length / 2 * 0.8; };
	const bb = f => { let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity; for ( let k = 0; k < f.length; k += 2 ) { x0 = Math.min( x0, f[ k ] ); x1 = Math.max( x1, f[ k ] ); z0 = Math.min( z0, f[ k + 1 ] ); z1 = Math.max( z1, f[ k + 1 ] ); } return near( x0, x1, z0, z1 ); };
	const cut = w => { // the part of a ground way outside the cut, to its edge; null = nothing left

		const f = w[ 7 ], n = f.length / 2, ys = Array.isArray( w[ 9 ] ) ? w[ 9 ] : null, pit = k => pitAt( f[ k * 2 ], f[ k * 2 + 1 ] );
		let a = 0; while ( a < n && ! pit( a ) ) a ++;
		if ( a === n ) return w;
		let b = n - 1; while ( ! pit( b ) ) b --;
		const part = ( from, to, step ) => { // points from .. to (outside), then the point on the edge towards the next one

			const g = [], y = [];
			for ( let k = from; k !== to + step; k += step ) { g.push( [ f[ k * 2 ], f[ k * 2 + 1 ] ] ); y.push( ys ? ys[ k ] : 0 ); }
			const p = g[ g.length - 1 ], q = [ f[ ( to + step ) * 2 ], f[ ( to + step ) * 2 + 1 ] ];
			let t0 = 0, t1 = 1; for ( let i = 0; i < 12; i ++ ) { const t = ( t0 + t1 ) / 2; if ( pitAt( p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ) ) t1 = t; else t0 = t; }
			if ( t0 > 0.02 ) { g.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t0, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t0 ] ); y.push( ys ? ys[ to ] + ( ys[ to + step ] - ys[ to ] ) * t0 : 0 ); }
			return { f: g.flat(), y };

		};
		const H = a > 0 ? part( 0, a - 1, 1 ) : null, T = b < n - 1 ? part( n - 1, b + 1, - 1 ) : null;
		if ( T ) { const r = []; for ( let k = T.f.length - 2; k >= 0; k -= 2 ) r.push( T.f[ k ], T.f[ k + 1 ] ); T.f = r; T.y.reverse(); }
		const lh = H ? len( H.f ) : 0, lt = T ? len( T.f ) : 0, K = lh >= lt ? H : T;
		if ( ! K || K.f.length < 4 || Math.max( lh, lt ) < 3 ) return null;
		const v = w.slice(); v[ 7 ] = K.f; if ( ys ) v[ 9 ] = K.y.map( ( y, k ) => lift( K.f[ k * 2 ], K.f[ k * 2 + 1 ], y ) );
		if ( K === T && v[ 11 ] ) { v[ 11 ] = v[ 11 ].slice(); v[ 11 ][ 1 ] += len( f ) - lt; }
		return v;

	};
	// `flat`: the map let the way sink towards the ramp: up to the mouth it keeps the mouth's level
	const lift = ( x, z, y ) => { for ( const P of PITS ) if ( P.flat ) { const s = along( P, x, z ); if ( s > - 45 && s <= 0.5 && Math.abs( ( x - P.mx ) * P.uz - ( z - P.mz ) * P.ux ) < 2 - s * 0.05 ) return Math.max( y, P.y[ 1 ] ); } return y; };
	// `drop`: ways that run on from the closed end inside the house or under the yard (the map had them on the ground), with their walls
	const L = PITS.flatMap( P => P.drop || [] ), gone = ( d.w || [] ).filter( w => L.includes( w[ 12 ] ) );
	if ( gone.length ) {

		const on = ( x, z, r ) => gone.some( w => { const f = w[ 7 ]; for ( let k = 0; k + 3 < f.length; k += 2 ) { const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], t = Math.max( 0, Math.min( 1, ( ( x - f[ k ] ) * dx + ( z - f[ k + 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); if ( Math.hypot( f[ k ] + dx * t - x, f[ k + 1 ] + dz * t - z ) < w[ 1 ] / 2 + r ) return true; } return false; } );
		d.w = d.w.filter( w => ! gone.includes( w ) );
		if ( d.rw ) { const r = []; for ( let k = 0; k < d.rw.length; k += 8 ) if ( ! on( ( d.rw[ k ] + d.rw[ k + 3 ] ) / 2, ( d.rw[ k + 1 ] + d.rw[ k + 4 ] ) / 2, 1 ) ) for ( let e = 0; e < 8; e ++ ) r.push( d.rw[ k + e ] ); d.rw = r; }

	}
	if ( d.w ) d.w = d.w.map( w => w[ 4 ] || ! bb( w[ 7 ] ) ? w : inn( w[ 7 ] ) ? null : cut( w ) ).filter( w => w );
	if ( d.rw ) { const r = []; for ( let k = 0; k < d.rw.length; k += 8 ) if ( ! pitAt( ( d.rw[ k ] + d.rw[ k + 3 ] ) / 2, ( d.rw[ k + 1 ] + d.rw[ k + 4 ] ) / 2, 2.5 ) ) for ( let e = 0; e < 8; e ++ ) r.push( d.rw[ k + e ] ); d.rw = r; } // (the cut has its own walls)
	for ( const K of [ 'j', 'jc' ] ) if ( d[ K ] ) { const A = d[ K ], r = []; for ( let k = 0; k < A.length; k += 5 ) if ( ! pitAt( A[ k ], A[ k + 1 ], 1.5 ) ) for ( let e = 0; e < 5; e ++ ) r.push( A[ k + e ] ); d[ K ] = r; } // the round ends of those ways
	if ( d.jp ) d.jp = d.jp.filter( h => { let x = 0, z = 0; const n = ( h.length - 1 ) / 2; for ( let k = 1; k < h.length; k += 2 ) { x += h[ k ] / n; z += h[ k + 1 ] / n; } return ! pitAt( x, z ); } ); // junction patches of ways inside a house (Ülemiste's car park house, 26 Dec 2026)
	if ( d.g ) {

		const g = [], gi = d.gi ? [] : null, gn = d.gn ? [] : null; // (the ways' numbers run beside the list)
		for ( let k = 0, q = 0; k < d.g.length; k += 10, q ++ ) {

			if ( inn( [ d.g[ k ], d.g[ k + 1 ], d.g[ k + 3 ], d.g[ k + 4 ] ] ) ) continue;
			for ( let e = 0; e < 10; e ++ ) g.push( d.g[ k + e ] );
			const m = g.length - 10; g[ m + 2 ] = lift( g[ m ], g[ m + 1 ], g[ m + 2 ] ); g[ m + 5 ] = lift( g[ m + 3 ], g[ m + 4 ], g[ m + 5 ] );
			if ( gi ) gi.push( d.gi[ q ] ); if ( gn ) gn.push( d.gn[ q ] );

		}
		d.g = g; if ( gi ) d.gi = gi; if ( gn ) d.gn = gn;

	}

}
