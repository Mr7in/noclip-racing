// The viewpoints as Martin set them on /map/dev/?kiht=views (24 Dec 2026): what he published there ("Ehita muudatused", GET /api/views)
// laid over src/poi-data.json, and the camera's flight along his curve. No three.js here: scripts/views-test.mjs runs it in node.
//
// published: { at, list: [ { i, name, x, z, off, a, m, b, aim } ] }: i = the index in `views` (it never changes: what players found goes by
// it), x / z = a moved pillar, off = taken out of the game, a / m / b = the camera's start, the middle of its curve and its end, aim = what it
// looks at, each [ x, z, height over the ground ].
export const VIEW_MAX = 64; // the server keeps indices below this; new points stand from 48 up, so poi-data.json can still grow under them

export function layViews( views, live ) {

	for ( const q of ( live && Array.isArray( live.list ) && live.list ) || [] ) {

		if ( ! q || ! Number.isInteger( q.i ) || q.i < 0 || q.i >= VIEW_MAX ) continue;
		let w = views[ q.i ];
		if ( ! w ) {

			if ( q.off || ! Number.isFinite( q.x ) || ! Number.isFinite( q.z ) ) continue;
			while ( views.length <= q.i ) { const e = [ '', 0, 0, 0, 0, 1 ]; e.off = true; views.push( e ); } // the holes under it are no places
			w = views[ q.i ]; w.off = false; w[ 5 ] = q.z - 100; w[ 4 ] = q.x;

		}
		w.own = w[ 0 ]; // the name its own camera goes by (game.shots)
		if ( q.name ) w[ 0 ] = q.name;
		if ( q.off ) w.off = true;
		if ( Number.isFinite( q.x ) && Number.isFinite( q.z ) ) { w[ 1 ] = q.x; w[ 2 ] = q.z; w.yFree = true; } // its height is read off the ground in the game
		if ( [ q.a, q.m, q.b, q.aim ].every( p => Array.isArray( p ) && p.length === 3 && p.every( Number.isFinite ) ) ) w.path = { a: q.a, m: q.m, b: q.b, aim: q.aim };

	}
	return views;

}

// how many places there are, and how many of them are in a set of found indices
export const viewsAll = d => { let n = 0; for ( const w of d.views ) if ( ! w.off ) n ++; return n; };
export const viewsIn = ( d, set ) => { let n = 0; d.views.forEach( ( w, i ) => { if ( ! w.off && set.has( i ) ) n ++; } ); return n; };

// the flight: a parabola through a, m (half way) and b, heights over the ground at those three; never inside a house or the ground.
// ground( x, z ): the land's height; roof( x, z, y ): the height of a roof over the point, or null
export function makeFlight( path, ground, roof ) {

	const land = ( x, z ) => Math.max( 0, ground( x, z ) ), up = p => [ p[ 0 ], land( p[ 0 ], p[ 1 ] ) + p[ 2 ], p[ 1 ] ];
	const A = up( path.a ), M = up( path.m ), B = up( path.b ), aim = up( path.aim );
	const C = M.map( ( v, i ) => 2 * v - ( A[ i ] + B[ i ] ) / 2 ), pt = ( i, e ) => ( 1 - e ) * ( 1 - e ) * A[ i ] + 2 * ( 1 - e ) * e * C[ i ] + e * e * B[ i ];
	const N = 40, need = [];
	for ( let k = 0; k <= N; k ++ ) {

		const e = k / N, x = pt( 0, e ), y = pt( 1, e ), z = pt( 2, e ), r = roof( x, z, y );
		need.push( Math.max( 0, land( x, z ) + 2.5 - y, r === null ? 0 : r + 3 - y ) );

	}
	// it climbs over a roof in good time and comes down after it, without a jump
	const wide = need.map( ( _, k ) => Math.max( ...need.slice( Math.max( 0, k - 6 ), k + 7 ) ) );
	const lift = wide.map( ( _, k ) => { const s = wide.slice( Math.max( 0, k - 4 ), k + 5 ); return s.reduce( ( a, b ) => a + b, 0 ) / s.length; } );
	return { aim, at( e ) { const k = Math.min( N - 1, Math.floor( e * N ) ), f = e * N - k; return [ pt( 0, e ), pt( 1, e ) + lift[ k ] + ( lift[ k + 1 ] - lift[ k ] ) * f, pt( 2, e ) ]; } };

}
