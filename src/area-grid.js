// The base map's carriageway polygons (area type 4) laid on a world grid (map health, 19 Dec 2026).
// Builder.polygon lays an area on triangles up to 6 m long. Beside a street that lies lower they ran straight from the higher ground over the street's outer
// lane, 0.15..0.3 m over its own ribbon: a lip across the lane (2747,1359; -4339,5368; 1927,1926). Splitting such triangles edge by edge made fans of
// slivers with steep normals: dark wedges in the asphalt. Here the area is cut by cells of 5 m, and by cells of 1.25 m where 5 m ones miss the surface by
// 4 cm+ (0.63 m beside a street's ribbon where those miss it by 5 cm+: the bank starts at its edge, not on its lane), each along its diagonal; every point takes its height from the plane of the half cell it lies in, so pieces of one half cell lie in one
// plane whatever their shape, and neighbours agree along their common edge.
const C = 5, F = 4, E = C / F, E2 = E / 2, EPS = 1e-4; // cells, fine cells, the finest (beside a street's ribbon)
// the points round a node AreaGrid asks for a ribbon ( x, z, ... : 8 at 0.5 m, 12 at 0.9 m )
const NEAR = new Float64Array( 40 ); { let q = 0; for ( const [ r, n ] of [ [ 0.5, 8 ], [ 0.9, 12 ] ] ) for ( let k = 0; k < n; k ++ ) { NEAR[ q ++ ] = r * Math.cos( k / n * 2 * Math.PI ); NEAR[ q ++ ] = r * Math.sin( k / n * 2 * Math.PI ); } }
// the part of convex polygon P ( [ [ x, z ], ... ] ) where a x + b z <= c
function clip( P, a, b, c ) {

	let all = true;
	for ( const p of P ) if ( a * p[ 0 ] + b * p[ 1 ] > c + 1e-9 ) { all = false; break; }
	if ( all ) return P;
	const out = [];
	for ( let i = 0, n = P.length; i < n; i ++ ) {

		const p = P[ i ], q = P[ ( i + 1 ) % n ], d = a * p[ 0 ] + b * p[ 1 ] - c, e = a * q[ 0 ] + b * q[ 1 ] - c;
		if ( d <= 0 ) out.push( p );
		if ( d < 0 && e > 0 || d > 0 && e < 0 ) { const t = d / ( d - e ); out.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ] ); }

	}
	return out;

}
const area = P => { let s = 0; for ( let i = 1; i + 1 < P.length; i ++ ) s += ( P[ i ][ 0 ] - P[ 0 ][ 0 ] ) * ( P[ i + 1 ][ 1 ] - P[ 0 ][ 1 ] ) - ( P[ i + 1 ][ 0 ] - P[ 0 ][ 0 ] ) * ( P[ i ][ 1 ] - P[ 0 ][ 1 ] ); return Math.abs( s ) / 2; };
const inCell = ( P, x, z, s ) => { P = clip( P, - 1, 0, - x ); if ( P.length > 2 ) P = clip( P, 1, 0, x + s ); if ( P.length > 2 ) P = clip( P, 0, - 1, - z ); if ( P.length > 2 ) P = clip( P, 0, 1, z + s ); return P; };

// What the cells of a chunk are, kept for all its polygons. h( x, z ): the surface; cut( ax, az, bx, bz ): a wall crosses that line (or null);
// under( x, z ): nothing is laid there (or null); ribbon( x, z ): inside a street's own ribbon, nothing is needed there (or null);
// reach: a cell whose nodes lie within 0.9 m of a ribbon is cut fine too (relay.js; its coarse edge kept a node beside the lane high);
// full( x, z, s ): the whole square from there is (asked of every cell left out: between two ribbons a crack a few tenths wide slips through any few points)
export class AreaGrid {

	// sink( x, z ): the height a node must lie under there, or NaN (inside a street of setts or gravel: the base map's asphalt goes under it, flat.py, 21 Dec 2026);
	// a cell with such a node is cut finest, so the sunk part follows the street's edge
	constructor( h, cut = null, under = null, ribbon = null, full = null, reach = false, sink = null, nearer = null ) { // nearer( x, z ): false when no ribbon lies within 0.9 m of the point

		// a node within 0.9 m (a finest cell's diagonal) outside a ribbon lies no higher than 4 cm over the ribbon's nearest edge: a cell that reaches over the edge has
		// such nodes, and its slope up the bank began on the lane (971,445: 0.2 m, 0.65 m inside the edge)
		
		this.byRibbon = ribbon && reach ? ( x, z ) => { if ( nearer && ! nearer( x, z ) ) return false; if ( ribbon( x, z ) ) return true; for ( let k = 0; k < NEAR.length; k += 2 ) if ( ribbon( x + NEAR[ k ], z + NEAR[ k + 1 ] ) ) return true; return false; } : null;
		this.h = ribbon ? ( x, z ) => {

			let y = h( x, z );
			if ( nearer && ! nearer( x, z ) ) return y;
			if ( ! ribbon( x, z ) ) for ( let k = 0; k < NEAR.length; k += 2 ) { const a = NEAR[ k ], b = NEAR[ k + 1 ]; if ( ! ribbon( x + a, z + b ) ) continue; const v = h( x + a, z + b ) + 0.04; if ( v < y && y - v < 0.8 ) y = v; }
			return y;

		} : h;
		if ( sink ) { const h0 = this.h; this.h = ( x, z ) => { const y = h0( x, z ), s = sink( x, z ); return s < y ? s : y; }; }
		this.sink = sink;
		this.cut = cut; this.under = under; this.ribbon = ribbon; this.full = full; this.cells = new Map();

	}

	// { k: 0 coarse, 1 fine, 2 by the old way (a wall), 3 nothing to lay; f: cells a side; y: ( f + 1 )^2 node heights, row by row }
	at( ci, cj ) {

		const key = ci * 262144 + cj;
		let c = this.cells.get( key );
		if ( c ) return c;
		const x0 = ci * C, z0 = cj * C, n = F + 1, y = new Float64Array( n * n );
		let lo = Infinity, hi = - Infinity, un = 0, rb = 0, rn = 0, sk = 0; // (rn: nodes in a ribbon or within reach of one; sk: nodes sunk under a street of setts or gravel)
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const v = y[ j * n + i ] = this.h( x0 + i * E, z0 + j * E );
			lo = Math.min( lo, v ); hi = Math.max( hi, v );
			// (the corners a little inside, so a cell does not hear of its neighbour)
			const px = x0 + Math.min( C - 0.02, Math.max( 0.02, i * E ) ), pz = z0 + Math.min( C - 0.02, Math.max( 0.02, j * E ) );
			if ( this.under && this.under( px, pz ) ) un ++;
			if ( this.sink && this.sink( x0 + i * E, z0 + j * E ) === this.sink( x0 + i * E, z0 + j * E ) ) sk ++;
			if ( this.ribbon && this.ribbon( px, pz ) ) { rb ++; rn ++; } else if ( this.byRibbon && this.byRibbon( px, pz ) ) rn ++;

		}
		let k = 0;
		const X = x0 + C, Z = z0 + C, mx = x0 + C / 2, mz = z0 + C / 2, cut = this.cut;
		if ( hi - lo > 1.5 || cut && ( cut( x0, z0, X, z0 ) || cut( X, z0, X, Z ) || cut( X, Z, x0, Z ) || cut( x0, Z, x0, z0 ) || cut( x0, z0, X, Z ) || cut( X, z0, x0, Z ) || cut( mx, z0, mx, Z ) || cut( x0, mz, X, mz ) ) ) k = 2;
		else if ( un === n * n || rb === n * n && this.full && this.full( x0, z0, C ) ) k = 3;
		else if ( un || sk ) k = 1;
		else {

			const a = y[ 0 ], b = y[ F ], d = y[ F * n ], e = y[ n * n - 1 ], tol = this.byRibbon ? 0.08 : rn ? 0.04 : 0.06;
			for ( let j = 0; j < n && ! k; j ++ ) for ( let i = 0; i < n; i ++ ) { const u = i / F, v = j / F; if ( Math.abs( y[ j * n + i ] - ( u >= v ? a + ( b - a ) * u + ( e - b ) * v : a + ( e - d ) * u + ( d - a ) * v ) ) > tol ) { k = 1; break; } }

		}
		c = { k, y, f: F };
		if ( k === 1 && ( rn || sk ) ) {

			const m = 2 * F + 1, Y = new Float64Array( m * m );
			let off = 0;
			for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < m; i ++ ) {

				if ( ! ( i & 1 || j & 1 ) ) { Y[ j * m + i ] = y[ j / 2 * n + i / 2 ]; continue; }
				const v = Y[ j * m + i ] = this.h( x0 + i * E2, z0 + j * E2 ), p = ( j >> 1 ) * n + ( i >> 1 ), q = p + ( i & 1 ) + ( j & 1 ) * n; // (the middle of an edge or of the diagonal)
				off = Math.max( off, Math.abs( v - ( y[ p ] + y[ q ] ) / 2 ) );

			}
			if ( sk || off > ( this.byRibbon ? 0.09 : 0.05 ) ) { c.y = Y; c.f = 2 * F; }

		}
		this.cells.set( key, c );
		return c;

	}

	// does a wall, or ground that rises 1.5 m in 5 m (a sunk yard's edge), run through a cell these pieces lie in?
	walled( pieces ) {

		for ( const T of pieces ) {

			const X = T.map( p => p[ 0 ] ), Z = T.map( p => p[ 1 ] );
			for ( let j = Math.floor( Math.min( ...Z ) / C ); j * C < Math.max( ...Z ); j ++ ) for ( let i = Math.floor( Math.min( ...X ) / C ); i * C < Math.max( ...X ); i ++ ) if ( this.at( i, j ).k === 2 ) return true;

		}
		return false;

	}

	// heights of a fine cell's nodes: along an edge it shares with a coarser cell they lie on that cell's straight edges
	nodes( ci, cj ) {

		const c = this.at( ci, cj ), f = c.f, n = f + 1;
		if ( c.n ) return c.n;
		const y = c.n = c.y.slice();
		const line = ( o, p, q ) => {

			const b = this.at( ...o ), g = b.k === 0 ? f : b.k === 1 && b.f < f ? f / b.f : 1; // (nodes of this cell to one stretch of the other's)
			if ( g > 1 ) for ( let s = 1; s < f; s ++ ) if ( s % g ) { const a = s - s % g, t = ( s - a ) / g; y[ p + q * s ] = c.y[ p + q * a ] * ( 1 - t ) + c.y[ p + q * ( a + g ) ] * t; }

		};
		line( [ ci, cj - 1 ], 0, 1 ); line( [ ci, cj + 1 ], f * n, 1 ); line( [ ci - 1, cj ], 0, n ); line( [ ci + 1, cj ], f, n );
		return y;

	}

}

// lays the convex pieces (triangles of one polygon) on grid g into builder B; old( a, b, c ): lays a triangle beside a wall the old way.
// A generator: yields when tick() says the frame's share is spent
export function* layOnGrid( B, pieces, lift, g, old, tick = null ) {

	const halves = new Map(), edges = new Map();
	const put = ( key, x, z, s, up, ya, yb, yc, P ) => { // half cell (x, z, s): up 0 = the half at the x side ( a, a+x, a+x+z ), 1 = the half at the z side; its plane by the corner a, the corner between and the far one

		const A = area( P );
		if ( A < EPS ) return;
		// (24 Dec 2026) a half cell that stands up a wall (31 degrees and 0.35 m+ from corner to corner) is no surface: left out, as Builder.polygon does it
		if ( Math.max( ya, yb, yc ) - Math.min( ya, yb, yc ) >= 0.35 && ( yb - ya ) * ( yb - ya ) + ( yc - yb ) * ( yc - yb ) > 0.36 * s * s ) return;
		let q = halves.get( key );
		if ( ! q ) halves.set( key, q = { x, z, s, up, ya, yb, yc, A: 0, P: [] } );
		q.A += A; q.P.push( P );

	};
	const cellPut = ( key, P, x, z, s, a, b, d, e ) => { // a = (x,z), b = (x+s,z), d = (x,z+s), e = (x+s,z+s)

		const p = clip( P, - 1, 1, z - x ), q = clip( P, 1, - 1, x - z );
		if ( p.length > 2 ) put( key, x, z, s, 0, a, b, e, p );
		if ( q.length > 2 ) put( key + 1, x, z, s, 1, a, d, e, q );

	};
	let w = 0;
	for ( const T of pieces ) {

		let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
		for ( const p of T ) { x0 = Math.min( x0, p[ 0 ] ); x1 = Math.max( x1, p[ 0 ] ); z0 = Math.min( z0, p[ 1 ] ); z1 = Math.max( z1, p[ 1 ] ); }
		for ( let cj = Math.floor( z0 / C ); cj * C < z1; cj ++ ) {

			const row = clip( clip( T, 0, - 1, - cj * C ), 0, 1, cj * C + C );
			if ( row.length < 3 ) continue;
			let r0 = Infinity, r1 = - Infinity;
			for ( const p of row ) { r0 = Math.min( r0, p[ 0 ] ); r1 = Math.max( r1, p[ 0 ] ); }
			for ( let ci = Math.floor( r0 / C ); ci * C < r1; ci ++ ) {

				const P = inCell( row, ci * C, cj * C, C );
				if ( P.length < 3 || area( P ) < EPS ) continue;
				if ( tick && ( ++ w & 7 ) === 0 && tick() ) yield;
				const c = g.at( ci, cj ), y = c.y, K = ( ( ci + 131072 ) * 262144 + cj + 131072 ) * 200, n = c.f + 1, e = C / c.f; // ( up to 128 halves a cell )
				if ( c.k === 3 ) continue;
				if ( c.k === 2 ) { for ( let i = 1; i + 1 < P.length; i ++ ) old( P[ 0 ], P[ i ], P[ i + 1 ] ); continue; }
				if ( c.k === 0 ) { cellPut( K, P, ci * C, cj * C, C, y[ 0 ], y[ n - 1 ], y[ n * n - n ], y[ n * n - 1 ] ); continue; }
				const Y = g.nodes( ci, cj );
				for ( let j = 0; j < c.f; j ++ ) for ( let i = 0; i < c.f; i ++ ) {

					const x = ci * C + i * e, z = cj * C + j * e, Q = inCell( P, x, z, e ), o = j * n + i;
					if ( Q.length < 3 ) continue;
					const gone = f => f && f( x + 0.02, z + 0.02 ) && f( x + e - 0.02, z + 0.02 ) && f( x + 0.02, z + e - 0.02 ) && f( x + e - 0.02, z + e - 0.02 ) && f( x + e / 2, z + e / 2 );
					if ( gone( g.under ) || g.full && g.full( x, z, e ) ) continue;
					cellPut( K + 2 + ( j * c.f + i ) * 2, Q, x, z, e, Y[ o ], Y[ o + 1 ], Y[ o + n ], Y[ o + n + 1 ] );

				}

			}

		}

	}
	// the points other pieces have on a whole half cell's edges become points of it too (no T joints, whose single pixels flicker)
	const whole = q => q.A > q.s * q.s / 2 * 0.9995;
	const ek = ( x, z ) => Math.round( x * 100 + 6e6 ) * 2e7 + Math.round( z * 100 + 6e6 );
	const gk = ( i, j, d ) => ( ( i + 1e6 ) * 4e6 + j + 1e6 ) * 2 + d; // a fine stretch of a grid line ( d 0 along x, 1 along z ), as a number
	const note = ( p, s ) => { // a point on a grid line of either size, by the fine stretch it lies on

		const fx = p[ 0 ] / E2, fz = p[ 1 ] / E2, ox = Math.abs( fx - Math.round( fx ) ) < 1e-5, oz = Math.abs( fz - Math.round( fz ) ) < 1e-5;
		const add = k => { let a = edges.get( k ); if ( ! a ) edges.set( k, a = [] ); if ( ! a.some( r => Math.abs( r[ 0 ] - p[ 0 ] ) + Math.abs( r[ 1 ] - p[ 1 ] ) < 0.015 ) ) a.push( p ); };
		if ( oz ) add( gk( Math.floor( fx + ( ox ? 0.5 : 0 ) ), Math.round( fz ), 0 ) );
		if ( ox ) add( gk( Math.round( fx ), Math.floor( fz + ( oz ? 0.5 : 0 ) ), 1 ) );

	};
	for ( const q of halves.values() ) {

		if ( tick && ( ++ w & 63 ) === 0 && tick() ) yield;
		if ( ! whole( q ) ) for ( const P of q.P ) for ( const p of P ) note( p );
		else if ( q.s < C ) { note( [ q.x, q.z ] ); note( [ q.x + q.s, q.z + q.s ] ); note( q.up ? [ q.x, q.z + q.s ] : [ q.x + q.s, q.z ] ); }

	}
	const on = ( a, b, horiz ) => { // noted points strictly between a and b along a grid line

		const out = [], i0 = Math.round( Math.min( a[ horiz ? 0 : 1 ], b[ horiz ? 0 : 1 ] ) / E2 ), m = Math.round( Math.abs( a[ horiz ? 0 : 1 ] - b[ horiz ? 0 : 1 ] ) / E2 ), fix = Math.round( a[ horiz ? 1 : 0 ] / E2 );
		for ( let s = 0; s < m; s ++ ) for ( const p of edges.get( horiz ? gk( i0 + s, fix, 0 ) : gk( fix, i0 + s, 1 ) ) || [] ) out.push( p );
		const t = p => horiz ? ( p[ 0 ] - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) : ( p[ 1 ] - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ), L = Math.abs( horiz ? b[ 0 ] - a[ 0 ] : b[ 1 ] - a[ 1 ] );
		return out.filter( p => t( p ) * L > 0.015 && ( 1 - t( p ) ) * L > 0.015 ).sort( ( p, q ) => t( p ) - t( q ) ).filter( ( p, i, A ) => ! i || Math.abs( t( p ) - t( A[ i - 1 ] ) ) * L > 0.01 );

	};
	const V = new Map();
	for ( const q of halves.values() ) {

		if ( tick && ( ++ w & 63 ) === 0 && tick() ) yield;
		const yAt = ( x, z ) => { const u = ( x - q.x ) / q.s, v = ( z - q.z ) / q.s; return q.up ? q.ya + ( q.yb - q.ya ) * v + ( q.yc - q.yb ) * u : q.ya + ( q.yb - q.ya ) * u + ( q.yc - q.yb ) * v; };
		const vid = p => { const k = ek( p[ 0 ], p[ 1 ] ); let i = V.get( k ); if ( i === undefined ) V.set( k, i = B.v( p[ 0 ], p[ 1 ], lift, yAt( p[ 0 ], p[ 1 ] ) ) ); return i; };
		// (wound so the face looks up: x east, z south)
		const tri = ( a, b, c ) => { const s = ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( c[ 0 ] - a[ 0 ] ) * ( b[ 1 ] - a[ 1 ] ); if ( Math.abs( s ) < 2e-5 ) return; const i = vid( a ), j = vid( b ), k = vid( c ); if ( i === j || j === k || k === i ) return; if ( s > 0 ) B.i.push( i, k, j ); else B.i.push( i, j, k ); };
		if ( whole( q ) ) {

			const a = [ q.x, q.z ], e = [ q.x + q.s, q.z + q.s ], m = q.up ? [ q.x, q.z + q.s ] : [ q.x + q.s, q.z ];
			const A = on( a, m, ! q.up ), D = on( m, e, q.up );
			if ( ! A.length && ! D.length ) { tri( a, m, e ); continue; }
			const ring = [ a, ...A, m, ...D, e ];
			// from the corner opposite the side that has points of its own; from the middle where both have
			if ( ! D.length ) for ( let i = 0; i + 1 < ring.length - 1; i ++ ) tri( e, ring[ i ], ring[ i + 1 ] );
			else if ( ! A.length ) for ( let i = 1; i + 1 < ring.length; i ++ ) tri( a, ring[ i ], ring[ i + 1 ] );
			else { const o = [ ( a[ 0 ] + m[ 0 ] + e[ 0 ] ) / 3, ( a[ 1 ] + m[ 1 ] + e[ 1 ] ) / 3 ]; for ( let i = 0; i < ring.length; i ++ ) tri( o, ring[ i ], ring[ ( i + 1 ) % ring.length ] ); }

		} else for ( const P of q.P ) for ( let i = 1; i + 1 < P.length; i ++ ) tri( P[ 0 ], P[ i ], P[ i + 1 ] );

	}

}
