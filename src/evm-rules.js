// Eesti Vabaõhumuuseum (Martin, 26 Dec 2026): what the museum tells the street builder and the world, from data alone (src/place-rules.js).
// The buildings and the main gate are landmarks (scripts/landmarks/evm.py); here are its ground, its paths' real widths and surfaces, and the room round them.
import D from './evm-data.json';
export const FARMS = D.S; // [ name, x, z, r ]
const P = D.P;
let X0 = 1e9, X1 = - 1e9, Z0 = 1e9, Z1 = - 1e9;
for ( let i = 0; i < P.length; i += 2 ) { X0 = Math.min( X0, P[ i ] ); X1 = Math.max( X1, P[ i ] ); Z0 = Math.min( Z0, P[ i + 1 ] ); Z1 = Math.max( Z1, P[ i + 1 ] ); }
// inside the museum's fence
export function inMuseum( x, z ) {

	if ( x < X0 || x > X1 || z < Z0 || z > Z1 ) return false;
	let c = false;
	for ( let i = 0, j = P.length - 2; i < P.length; j = i, i += 2 ) if ( ( P[ i + 1 ] > z ) !== ( P[ j + 1 ] > z ) && x < ( P[ j ] - P[ i ] ) * ( z - P[ i + 1 ] ) / ( P[ j + 1 ] - P[ i + 1 ] ) + P[ i ] ) c = ! c;
	return c;

}
// the paths' segments in 32 m cells: [ ax, az, bx, bz, width, surface ]
const C = 32, G = new Map(), REACH = 5;
for ( const w of D.W ) for ( let k = 2; k + 3 < w.length; k += 2 ) {

	const s = [ w[ k ], w[ k + 1 ], w[ k + 2 ], w[ k + 3 ], w[ 0 ], w[ 1 ] ];
	for ( let i = Math.floor( ( Math.min( s[ 0 ], s[ 2 ] ) - REACH ) / C ); i <= Math.floor( ( Math.max( s[ 0 ], s[ 2 ] ) + REACH ) / C ); i ++ )
		for ( let j = Math.floor( ( Math.min( s[ 1 ], s[ 3 ] ) - REACH ) / C ); j <= Math.floor( ( Math.max( s[ 1 ], s[ 3 ] ) + REACH ) / C ); j ++ ) { const k2 = i * 4096 + j; if ( ! G.has( k2 ) ) G.set( k2, [] ); G.get( k2 ).push( s ); }

}
const off = ( s, x, z ) => { const dx = s[ 2 ] - s[ 0 ], dz = s[ 3 ] - s[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - s[ 0 ] ) * dx + ( z - s[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); return Math.hypot( s[ 0 ] + dx * t - x, s[ 1 ] + dz * t - z ); };
const at = ( x, z ) => x < X0 - 9 || x > X1 + 9 || z < Z0 - 9 || z > Z1 + 9 ? null : G.get( Math.floor( x / C ) * 4096 + Math.floor( z / C ) );

// The main gate's own axes: s along the ticket office's front from its west corner, t towards the car park (scripts/landmarks/evm.py has the same)
const GX = - 5786.5, GZ = 646.4, UX = 0.8304, UZ = 0.5572;
export const gateST = ( x, z ) => [ ( x - GX ) * UX + ( z - GZ ) * UZ, - ( x - GX ) * UZ + ( z - GZ ) * UX ];
// The second pass's ground (scripts/landmarks/evm2.py, src/kiik.js): x, z, radius. The swing and its audience, the fire, the shelter in three circles, the four mills with their sails
const FREE = [ [ - 5746.2, 22.7, 5.5 ], [ - 5747, 7.5, 10 ], [ - 5757.5, 9.2, 4 ], [ - 5737, 8.4, 4 ], [ - 5724.6, 8.2, 4.5 ], [ - 5732.5, 26.5, 3.5 ], [ - 5738.5, - 4.8, 2.2 ], [ - 5733.4, - 2.2, 2.2 ], [ - 5690, 51.5, 7.5 ], [ - 5685.3, 58.6, 7.5 ], [ - 5680.6, 65.6, 7.5 ], [ - 5767.4, 4.4, 5.5 ], [ - 6059.4, 21.4, 7 ], [ - 6054.4, 47.3, 6 ], [ - 6058.2, 75.4, 7 ] ];
// No tree, lamp, fence panel or parked car in the gate and the ticket office, nor a tree on a path
export function clearAt( x, z ) {

	if ( x > X0 && x < X1 && z > Z0 && z < Z1 ) for ( const f of FREE ) if ( Math.hypot( x - f[ 0 ], z - f[ 1 ] ) < f[ 2 ] ) return true;
	const L = at( x, z ); if ( ! L ) return false;
	const s = ( x - GX ) * UX + ( z - GZ ) * UZ, t = - ( x - GX ) * UZ + ( z - GZ ) * UX;
	if ( s > - 21.5 && s < 27 && t > - 12.5 && t < 2.2 ) return true;
	for ( const q of L ) if ( off( q, x, z ) < q[ 4 ] / 2 + 0.7 ) return true;
	return false;

}

// roads.js wayWidths: a chunk's footpaths in the museum get the width and the surface they have (the map: 2.4 m all, the untagged ones in paving slabs), and
// the walk along the ticket office is paved, not asphalt
export function museumWays( d, ox, oz ) { // (ox, oz: the chunk's south-west corner)

	const find = ( x, z ) => { let b = null, m = 1.2; for ( const s of at( x, z ) || [] ) { const o = off( s, x, z ); if ( o < m ) { m = o; b = s; } } return b; };
	for ( const w of d.w || [] ) {

		const f = w[ 7 ];
		if ( w[ 0 ] < 4 || w[ 0 ] > 5 || w[ 4 ] || ! f || f.length < 4 ) continue;
		const k = ( ( f.length >> 2 ) - 1 ) * 2, i = Math.max( 0, k ), s = find( ( f[ i ] + f[ i + 2 ] ) / 2, ( f[ i + 1 ] + f[ i + 3 ] ) / 2 );
		if ( s ) { w[ 1 ] = s[ 4 ]; w[ 6 ] = s[ 5 ]; }

	}
	if ( ox < X1 + 9 && ox + 250 > X0 - 9 && oz > Z0 - 9 && oz - 250 < Z1 + 9 ) {

		d.mw = [];
		for ( const L of new Set( G.values() ) ) for ( const s of L ) if ( Math.max( s[ 0 ], s[ 2 ] ) > ox - 3 && Math.min( s[ 0 ], s[ 2 ] ) < ox + 253 && Math.max( s[ 1 ], s[ 3 ] ) > oz - 253 && Math.min( s[ 1 ], s[ 3 ] ) < oz + 3 && ! d.mw.includes( s ) ) d.mw.push( s );

	}
	// the raised walk along the ticket office goes from the asphalt pavements to the paved ones
	const A = d.swa, walk = ( x, z ) => { if ( Math.abs( x - GX ) > 60 || Math.abs( z - GZ ) > 60 ) return false; const [ s, t ] = gateST( x, z ); return s > - 2 && s < 50 && t > - 1 && t < 8; };
	if ( A && A.e.some( r => walk( mean( r, 0 ), mean( r, 1 ) ) ) ) {

		const V = A.v, keep = [], B = d.sw ? { ...d.sw, v: d.sw.v.slice(), i: d.sw.i.slice(), e: d.sw.e.slice() } : { v: [], i: [], e: [] };
		for ( let k = 0; k < A.i.length; k += 3 ) {

			const I = [ A.i[ k ], A.i[ k + 1 ], A.i[ k + 2 ] ];
			if ( walk( ( V[ 2 * I[ 0 ] ] + V[ 2 * I[ 1 ] ] + V[ 2 * I[ 2 ] ] ) / 3, ( V[ 2 * I[ 0 ] + 1 ] + V[ 2 * I[ 1 ] + 1 ] + V[ 2 * I[ 2 ] + 1 ] ) / 3 ) ) for ( const i of I ) { B.i.push( B.v.length / 2 ); B.v.push( V[ 2 * i ], V[ 2 * i + 1 ] ); }
			else keep.push( ...I );

		}
		B.e.push( ...A.e.filter( r => walk( mean( r, 0 ), mean( r, 1 ) ) ) );
		d.sw = B; d.swa = { ...A, i: keep, e: A.e.filter( r => ! walk( mean( r, 0 ), mean( r, 1 ) ) ) };

	}
	if ( ! d.a ) return;
	const out = [];
	for ( const a of d.a ) {

		const f = a[ 1 ], n = f.length >> 1; let x = 0, z = 0, near = false;
		for ( let k = 0; k < f.length; k += 2 ) { x += f[ k ]; z += f[ k + 1 ]; if ( Math.abs( f[ k ] - GX ) < 60 && Math.abs( f[ k + 1 ] - GZ ) < 60 ) near = true; }
		if ( ! near ) { out.push( a ); continue; }
		const [ s, t ] = gateST( x / n, z / n );
		if ( a[ 0 ] === 5 && s > - 25 && s < 45 && t > - 6 && t < 8 ) { out.push( [ 6, f ] ); continue; }
		if ( a[ 0 ] !== 0 ) { if ( ! ( t < - 7 && s > - 40 && s < 30 ) ) out.push( a ); continue; } // (inside the gate: slabs where the gravel is)
		// the yard: asphalt outside the gate's line, paving inside it, up to where the gravel begins
		const O = halves( f, - 0.2 ); if ( O[ 0 ] ) out.push( [ 0, O[ 0 ] ] );
		if ( O[ 1 ] ) { const [ q ] = gateST( mean( O[ 1 ], 0 ), mean( O[ 1 ], 1 ) ); if ( ! ( q >= 8 && q < 26 ) ) out.push( [ q > - 14 && q < 8 ? 1 : 0, O[ 1 ] ] ); } // (behind the office: trees)

	}
	d.a = out;

}
const mean = ( f, o ) => { let v = 0; for ( let k = o; k < f.length; k += 2 ) v += f[ k ]; return v * 2 / f.length; };
// a polygon cut at the gate's line t = T: [ the part towards the car park, the part inside ] (null: nothing there)
function halves( f, T ) {

	const t = k => gateST( f[ k ], f[ k + 1 ] )[ 1 ] - T, cut = g => {

		const o = [];
		for ( let k = 0; k < f.length; k += 2 ) { const m = ( k + 2 ) % f.length, a = g * t( k ), b = g * t( m ); if ( a >= 0 ) o.push( f[ k ], f[ k + 1 ] ); if ( a * b < 0 ) { const u = a / ( a - b ); o.push( f[ k ] + ( f[ m ] - f[ k ] ) * u, f[ k + 1 ] + ( f[ m + 1 ] - f[ k + 1 ] ) * u ); } }
		return o.length >= 6 ? o : null;

	};
	return [ cut( 1 ), cut( - 1 ) ];

}
