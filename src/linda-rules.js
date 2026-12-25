// Ülemiste joint terminal "Linda" for the street builder and the world: where it stands, no scene and no mesh (src/place-rules.js); drawn by src/linda.js.
// .claude/rules/places/railway.md. Its frame: a metres east, b metres south of the middle of platform 3 (OpenStreetMap way 1493729837), turned 0.43 degrees with the
// tracks. The outline is the key plan of the architects' own sheet (Rail Baltic Estonia, 3196_EP_AR-5-087, 18.12.2020), scaled by platform 3 (230 x 9.3 m).
import { LINES } from './railway-rules.js';
const X0 = 3325, Z0 = 1432.3, K = - 0.0075;
export const at = ( a, b ) => [ X0 + a - K * b, Z0 + b + K * a ];
export const ab = ( x, z ) => { const u = x - X0, v = z - Z0; return [ u + K * v, v - K * u ]; };
export const PLATS = [ { n: '3', b: 0, a0: - 115.6, a1: 114.9 }, { n: '4', b: 17.8, a0: - 201, a1: 200 }, { n: '5', b: 35.2, a0: - 201, a1: 200 } ]; // (4 and 5 run on to 295 on the drawing: built to where the yard's switches begin)
export const PW = 4.65, FLAT = [ - 136, 126, - 10.6, 43.3 ]; // a platform's half width; the plateau the tracks stand on: a0, a1, b0, b1
export const NORTH = { a: - 29.6, b0: - 71.7, b1: - 17 }, SOUTH = { a: - 64.1, b0: 41, b1: 109 }, HW = 8.1; // the two wings and their half width
// the rail head's height along the station (the lines' own: src/railway-rules.js)
let Y = null;
export function railY( a ) {

	if ( ! Y ) { if ( ! LINES.length ) return 43.9; Y = []; const L = LINES.find( l => l.id === 'ei' ); for ( let i = 0; i < L.n; i ++ ) { const x = L.P[ i * 2 ]; if ( x > 3080 && x < 3650 ) Y.push( [ x - X0, L.y[ i ] ] ); } Y.sort( ( p, q ) => p[ 0 ] - q[ 0 ] ); }
	let i = 0; while ( i < Y.length - 2 && Y[ i + 1 ][ 0 ] < a ) i ++; const p = Y[ i ], q = Y[ i + 1 ]; return p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * Math.max( 0, Math.min( 1, ( a - p[ 0 ] ) / ( q[ 0 ] - p[ 0 ] ) ) );

}
export const PLAT = 0.55, DECK = - 0.34; // over the rail head: a platform's top, the plateau between the tracks
export const near = ( x, z ) => x > 3110 && x < 3540 && z > 1350 && z < 1552;
// what a car stands on there: the platforms with a ramp half a metre wide at their edges, the plateau
export function top( x, z ) {

	const [ a, b ] = ab( x, z ); let y = null;
	if ( a > FLAT[ 0 ] && a < FLAT[ 1 ] && b > FLAT[ 2 ] && b < FLAT[ 3 ] ) y = railY( a ) + DECK;
	for ( const P of PLATS ) { const d = Math.max( Math.abs( b - P.b ) - PW, P.a0 - a, a - P.a1 ); if ( d < 0.4 ) { const h = railY( a ) + PLAT - Math.max( 0, d ) / 0.4 * 0.7; if ( y === null || h > y ) y = h; } }
	return y;

}
const wing = ( a, b, m ) => Math.abs( a - NORTH.a ) < HW + m && b > NORTH.b0 - m && b < 0 || Math.abs( a - SOUTH.a ) < HW + m && b > 62 - m && b < SOUTH.b1 + m;
export const clearAt = ( x, z ) => { if ( ! near( x, z ) ) return false; const [ a, b ] = ab( x, z ); return a > FLAT[ 0 ] - 1 && a < FLAT[ 1 ] + 1 && b > FLAT[ 2 ] - 1.5 && b < FLAT[ 3 ] || PLATS.some( P => a > P.a0 - 1 && a < P.a1 + 1 && Math.abs( b - P.b ) < PW + 1 ) || wing( a, b, 2 ); };
// the map's own houses that are gone or in its place: the building time's shelters on the tracks, the houses pulled down south of Suur-Sõjamäe (OSM, December 2026)
const box = ( x0, z0, x1, z1 ) => [ 'P', 1000, x0, z0, x1, z0, x1, z1, x0, z1 ];
export const LINDA_CUTS = [ box( 3186, 1414, 3535, 1480 ), box( 3222, 1494, 3293, 1546 ) ];
// heaps of the building pit on the north square: the ground comes down to the square's own fall (world.js levels)
export const LINDA_LEVELS = [ [ 3240, 1335, 3355, 1375, 40.6 ], [ 3240, 1375, 3355, 1402, 39.4 ] ];
