// The trail up Vanaka as plain numbers (no scene, no mesh): its ground, what stands in the way, the ford. src/vanaka.js draws it and hooks it into the
// world, scripts/vanaka/robot.mjs drives it in Node. The data and what in it is a guess: scripts/vanaka/build.py.
import D from './vanaka-data.json' with { type: 'json' };
export const LINE = D.line, GATES = D.gates, POOL = D.pool, ROCKS = D.rocks, STUMPS = D.stumps, LOGS = D.logs, ROOTS = D.roots, GONE = D.gone;
export const { x0: X0, z0: Z0, nx: NX, nz: NZ } = D;
const bytes = s => Uint8Array.from( atob( s ), c => c.charCodeAt( 0 ) );
export const H = new Int16Array( bytes( D.h ).buffer ), B = bytes( D.b ), C = bytes( D.c ); // height (cm), blend into the map's ground (0..250), surface code
export const NONE = - 32768, CX = X0 + NX / 2, CZ = Z0 + NZ / 2, REACH = Math.hypot( NX, NZ ) / 2;
const LOW = 0.17; // what is lower than this is ground to every car; higher things stop a car on the road contact (vehicle.js collide, `rock`)

// the trail's own height and how much of it counts, or null outside it
const OUT = { y: 0, t: 0 };
export function own( x, z ) {

	const fx = x - X0, fz = z - Z0, i = Math.floor( fx ), j = Math.floor( fz );
	if ( i < 0 || j < 0 || i >= NX - 1 || j >= NZ - 1 ) return null;
	const k = j * NX + i, a = fx - i, b = fz - j, h0 = H[ k ], h1 = H[ k + 1 ], h2 = H[ k + NX ], h3 = H[ k + NX + 1 ];
	if ( h0 === NONE || h1 === NONE || h2 === NONE || h3 === NONE ) return null;
	OUT.y = ( ( h0 * ( 1 - a ) + h1 * a ) * ( 1 - b ) + ( h2 * ( 1 - a ) + h3 * a ) * b ) / 100;
	OUT.t = ( ( B[ k ] * ( 1 - a ) + B[ k + 1 ] * a ) * ( 1 - b ) + ( B[ k + NX ] * ( 1 - a ) + B[ k + NX + 1 ] * a ) * b ) / 250;
	return OUT;

}
export const ownAt = ( x, z ) => own( x, z ) !== null;

// ---------- the things in the way: by 1 m squares ----------
// kind 10 rock, 11 wood; y = the ground at its middle
const THINGS = [], CELLS = new Map(), key = ( i, j ) => i * 4096 + j;
const put = ( t, x, z, r ) => { THINGS.push( t ); for ( let i = Math.floor( x - r - X0 ); i <= Math.floor( x + r - X0 ); i ++ ) for ( let j = Math.floor( z - r - Z0 ); j <= Math.floor( z + r - Z0 ); j ++ ) { const k = key( i, j ); if ( ! CELLS.has( k ) ) CELLS.set( k, [] ); if ( ! CELLS.get( k ).includes( t ) ) CELLS.get( k ).push( t ); } };
const gy = ( x, z ) => { const o = own( x, z ); return o ? o.y : 0; };
for ( const [ x, z, a, b, h, yaw ] of ROCKS ) put( { k: 10, top: h, x, z, y: gy( x, z ), c: Math.cos( yaw ), s: Math.sin( yaw ), a, b, h }, x, z, Math.max( a, b ) );
for ( const [ x, z, r, h ] of STUMPS ) put( { k: 11, top: h, x, z, y: gy( x, z ), r, h }, x, z, r * 1.5 );
for ( const [ list, lift ] of [ [ LOGS, 0.85 ], [ ROOTS, 0.55 ] ] ) for ( const [ ax, az, bx, bz, r ] of list ) {

	// a round bar from a to b, half sunk (lift: how far its axis stands over the ground, in radii); it follows the ground under it
	const L = Math.hypot( bx - ax, bz - az ) || 1, t = { k: 11, top: r * ( 1 + lift ), x: ( ax + bx ) / 2, z: ( az + bz ) / 2, ax, az, ux: ( bx - ax ) / L, uz: ( bz - az ) / L, L, r, lift, stiff: list === LOGS, ya: gy( ax, az ), yb: gy( bx, bz ) };
	for ( let q = 0; q <= Math.ceil( L ); q ++ ) put( t, ax + t.ux * Math.min( L, q ), az + t.uz * Math.min( L, q ), r + 0.05 );

}
// the top of a thing at ( x, z ), or -1e9 beside it; g: the bare ground there
function topOf( t, x, z, g ) {

	const dx = x - t.x, dz = z - t.z;
	if ( t.a ) { const u = ( dx * t.c + dz * t.s ) / t.a, v = ( dz * t.c - dx * t.s ) / t.b, q = u * u + v * v; return q >= 1 ? - 1e9 : Math.max( g, t.y ) * 0.5 + Math.min( g, t.y ) * 0.5 + t.h * Math.sqrt( 1 - q ); }
	if ( t.h ) { const d = Math.hypot( dx, dz ); return d < t.r ? t.y + t.h : d < t.r * 1.5 ? g + t.h * 0.35 * ( 1 - ( d - t.r ) / ( t.r * 0.5 ) ) : - 1e9; } // (the root flare at its foot)
	const s = ( x - t.ax ) * t.ux + ( z - t.az ) * t.uz, o = ( x - t.ax ) * t.uz - ( z - t.az ) * t.ux; if ( s < 0 || s > t.L || Math.abs( o ) >= t.r ) return - 1e9;
	return ( t.stiff ? Math.max( g - t.r, t.ya + ( t.yb - t.ya ) * s / t.L ) : g ) + t.r * t.lift + Math.sqrt( t.r * t.r - o * o );

}
const at = ( x, z ) => CELLS.get( key( Math.floor( x - X0 ), Math.floor( z - Z0 ) ) );
// the ground with the things on it; low: only those a road car's wheel rolls over
export function over( x, z, g, low = false ) { const L = at( x, z ); if ( L ) for ( const t of L ) if ( ! low || t.top <= LOW ) { const y = topOf( t, x, z, g ); if ( y > g ) g = y; } return g; }
export function surfAt( x, z ) {

	const i = Math.round( x - X0 ), j = Math.round( z - Z0 ), c = i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : C[ j * NX + i ]; if ( ! c ) return null;
	const L = at( x, z ), g = L ? gy( x, z ) : 0; if ( L ) for ( const t of L ) if ( topOf( t, x, z, g ) > g + 0.02 ) return t.k;
	return c;

}
// the tall things as posts for the cars on the road contact: a log is a row of them
export const SOLIDS = THINGS.filter( t => t.top > LOW ).flatMap( t => t.L ? Array.from( { length: Math.ceil( t.L / 0.4 ) }, ( _, q ) => ( { x: t.ax + t.ux * ( q + 0.5 ) * 0.4, z: t.az + t.uz * ( q + 0.5 ) * 0.4, y: t.ya, h: t.top, r: t.r, solid: true, rock: true, kind: 'wood' } ) ) : [ { x: t.x, z: t.z, y: t.y, h: t.top, r: t.a ? ( t.a + t.b ) / 2 * 0.85 : t.r, solid: true, rock: true, kind: t.a ? 'wall' : 'wood' } ] );

// ---------- the ford ----------
const PL = LINE.slice( POOL.s[ 0 ], POOL.s[ 1 ] + 1 ), PX = PL.reduce( ( s, p ) => s + p[ 0 ], 0 ) / PL.length, PZ = PL.reduce( ( s, p ) => s + p[ 1 ], 0 ) / PL.length;
export const pool = ( x, z ) => { if ( Math.hypot( x - PX, z - PZ ) > 14 ) return null; const o = own( x, z ); return o && o.t > 0.5 && o.y < POOL.lv ? POOL.lv : null; };
export const POOL_AT = [ PX, PZ ];
// where along the way a point is: [ metres from the start, metres off the line ]
export function along( x, z ) { let b = 1e9, s = 0; for ( let k = 0; k < LINE.length; k ++ ) { const d = ( x - LINE[ k ][ 0 ] ) ** 2 + ( z - LINE[ k ][ 1 ] ) ** 2; if ( d < b ) { b = d; s = k; } } return [ s, Math.sqrt( b ) ]; }
