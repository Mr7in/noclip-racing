// node scripts/flags/bake-cloth.mjs   -> public/flag-cloth.bin
// The cloth of every flag in the game: a real cloth simulation (position based: threads that do not stretch, shear, a little
// stiffness against folding, gravity, wind pressure on every triangle by the air's speed against the cloth's own), run once here
// and played back in the vertex shader (src/flags.js), so it costs the frame no script time. Two clips that loop:
//   0 a flag flying from an upright pole in a fresh, gusty wind
//   1 a small flag hanging from a staff at 45 degrees (Tallinn's street lamps) in what is left of that wind down in the street
// Units: the flag's length along the fly = 1. Written: int16 x N, the vertex's place ( along the fly, up, across ) / 1.6 * 32767,
// from the hoist's middle; frame by frame, clip by clip. Normals are worked out by the game when it loads the file.
import { writeFileSync } from 'node:fs';

export const NU = 16, NV = 8, FRAMES = 128, FPS = 20, RATIO = 7 / 11;
const LEN = 1.65, HGT = LEN * RATIO, FADE = 28, SUB = 40, DT = 1 / FPS / SUB, IT = 14;
const id = ( a, b ) => b * ( NU + 1 ) + a, NP = ( NU + 1 ) * ( NV + 1 );

function clip( { hang, wind, mass, seed } ) {

	const P = new Float64Array( NP * 3 ), Q = new Float64Array( NP * 3 ), F = new Float64Array( NP * 3 ), pin = new Uint8Array( NP );
	const C = Math.SQRT1_2, dx = LEN / NU, dy = HGT / NV;
	for ( let b = 0; b <= NV; b ++ ) for ( let a = 0; a <= NU; a ++ ) {

		const u = a * dx, v = ( b / NV - 0.5 ) * HGT, i = id( a, b ) * 3; // b = 0: the bottom edge
		if ( hang ) { P[ i ] = v * C + u * C; P[ i + 1 ] = v * C - u * C; } else { P[ i ] = u; P[ i + 1 ] = v; }
		P[ i + 2 ] = Math.sin( a * 0.9 + b * 0.3 ) * 0.02 * a / NU;
		// sewn to the halyard at the two corners and held along the hoist
		if ( a === 0 ) pin[ id( a, b ) ] = 1;

	}

	Q.set( P );
	const E = [], link = ( i, j, k ) => { const l = Math.hypot( P[ i * 3 ] - P[ j * 3 ], P[ i * 3 + 1 ] - P[ j * 3 + 1 ] ); E.push( [ i, j, l, k ] ); };
	for ( let b = 0; b <= NV; b ++ ) for ( let a = 0; a <= NU; a ++ ) {

		if ( a < NU ) link( id( a, b ), id( a + 1, b ), 1 );
		if ( b < NV ) link( id( a, b ), id( a, b + 1 ), 1 );
		if ( a < NU && b < NV ) { link( id( a, b ), id( a + 1, b + 1 ), hang ? 0.012 : 0.05 ); link( id( a + 1, b ), id( a, b + 1 ), hang ? 0.012 : 0.05 ); }
		if ( a + 2 <= NU ) link( id( a, b ), id( a + 2, b ), 0.006 );
		if ( b + 2 <= NV ) link( id( a, b ), id( a, b + 2 ), 0.012 );

	}

	const T = []; for ( let b = 0; b < NV; b ++ ) for ( let a = 0; a < NU; a ++ ) { const k = id( a, b ); if ( ( a + b ) & 1 ) T.push( [ k, k + 1, k + NU + 2 ], [ k, k + NU + 2, k + NU + 1 ] ); else T.push( [ k, k + 1, k + NU + 1 ], [ k + 1, k + NU + 2, k + NU + 1 ] ); }
	const m = mass * LEN * HGT / NP, out = [], WARM = 8 * FPS;
	let t = seed;
	for ( let f = - WARM; f < FRAMES + FADE; f ++ ) {

		for ( let s = 0; s < SUB; s ++, t += DT ) {

			F.fill( 0 );
			const W = wind( t );
			for ( const [ i, j, k ] of T ) {

				const I = i * 3, J = j * 3, K = k * 3;
				const ax = P[ J ] - P[ I ], ay = P[ J + 1 ] - P[ I + 1 ], az = P[ J + 2 ] - P[ I + 2 ], bx = P[ K ] - P[ I ], by = P[ K + 1 ] - P[ I + 1 ], bz = P[ K + 2 ] - P[ I + 2 ];
				let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot( nx, ny, nz ) || 1e-9, A = l / 2; nx /= l; ny /= l; nz /= l;
				const cx = ( P[ I ] + P[ J ] + P[ K ] ) / 3, cy = ( P[ I + 1 ] + P[ J + 1 ] + P[ K + 1 ] ) / 3;
				const [ wx, wy, wz ] = W( cx, cy ), v = q => ( P[ I + q ] - Q[ I + q ] + P[ J + q ] - Q[ J + q ] + P[ K + q ] - Q[ K + q ] ) / 3 / DT;
				const rx = wx - v( 0 ), ry = wy - v( 1 ), rz = wz - v( 2 ), n = rx * nx + ry * ny + rz * nz, sp = Math.hypot( rx, ry, rz );
				const p = 0.6 * 1.9 * A * sp * n / 3, d = 0.6 * 0.045 * A * sp / 3; // pressure on the face, a little drag along it
				for ( const q of [ I, J, K ] ) { F[ q ] += p * nx + d * rx; F[ q + 1 ] += p * ny + d * ry; F[ q + 2 ] += p * nz + d * rz; }

			}

			for ( let i = 0; i < NP; i ++ ) {

				if ( pin[ i ] ) continue;
				for ( let q = 0; q < 3; q ++ ) { const k = i * 3 + q, x = P[ k ], a = F[ k ] / m - ( q === 1 ? 9.81 : 0 ); P[ k ] += ( x - Q[ k ] ) * 0.9994 + a * DT * DT; Q[ k ] = x; }

			}

			for ( let n = 0; n < IT; n ++ ) for ( let e0 = 0; e0 < E.length; e0 ++ ) {

				const [ i, j, l, k ] = E[ n & 1 ? E.length - 1 - e0 : e0 ], wi = pin[ i ] ? 0 : 1, wj = pin[ j ] ? 0 : 1; if ( ! ( wi + wj ) ) continue;
				const x = P[ j * 3 ] - P[ i * 3 ], y = P[ j * 3 + 1 ] - P[ i * 3 + 1 ], z = P[ j * 3 + 2 ] - P[ i * 3 + 2 ], d = Math.sqrt( x * x + y * y + z * z ) || 1e-9, g = ( d - l ) / d * k / ( wi + wj );
				P[ i * 3 ] += x * g * wi; P[ i * 3 + 1 ] += y * g * wi; P[ i * 3 + 2 ] += z * g * wi; P[ j * 3 ] -= x * g * wj; P[ j * 3 + 1 ] -= y * g * wj; P[ j * 3 + 2 ] -= z * g * wj;

			}

		}

		if ( f >= 0 ) out.push( Float64Array.from( P, v => v / LEN ) );

	}

	// the loop: the run on past the last frame melts into the first ones
	for ( let f = 0; f < FADE; f ++ ) { const k = ( f + 0.5 ) / FADE, w = k * k * ( 3 - 2 * k ), a = out[ f ], b = out[ FRAMES + f ]; for ( let i = 0; i < a.length; i ++ ) a[ i ] = b[ i ] * ( 1 - w ) + a[ i ] * w; }
	return out.slice( 0, FRAMES );

}

const S = Math.sin;
// how hard it blows: gusts and lulls; the direction swings a little; eddies off the pole run down the cloth and set it fluttering
const fly = t => { const g = 5.0 + 1.3 * S( t * 0.98 ) + 0.8 * S( t * 2.3 + 1 ) + 0.4 * S( t * 4.1 + 2 ), a = 0.2 * S( t * 0.8 + 0.6 ) + 0.12 * S( t * 1.9 ), up = 0.1 + 0.3 * S( t * 1.3 + 2 ); const c = Math.cos( a ) * g, s = S( a ) * g; return ( x, y ) => [ c, up + 0.35 * S( y * 4 + t * 3 ), s + g * ( 0.42 * S( 6.6 * t - x * 4.4 + y * 1.6 ) + 0.16 * S( 11.7 * t - x * 7.5 - y * 2.6 + 1 ) ) ]; };
const street = t => { const g = 0.75 + 0.45 * S( t * 0.98 ) + 0.3 * S( t * 2.2 + 1 ); return ( x, y ) => [ 0.5 + 0.3 * S( t * 0.7 ), 0.1 * S( t * 1.4 ), g * ( 0.75 * S( t * 0.98 + 1 ) + 0.8 * S( 3.1 * t - y * 3.5 + x * 2.5 ) ) ]; };
const CLIPS = [ clip( { hang: false, wind: fly, mass: 0.16, seed: 3 } ), clip( { hang: true, wind: street, mass: 0.16, seed: 11 } ) ];
const D = new Int16Array( CLIPS.length * FRAMES * NP * 3 );
let o = 0, top = 0; for ( const c of CLIPS ) for ( const f of c ) for ( const v of f ) { top = Math.max( top, Math.abs( v ) ); D[ o ++ ] = Math.round( Math.max( - 1, Math.min( 1, v / 1.6 ) ) * 32767 ); }
if ( ! ( top < 1.6 ) ) throw new Error( 'the cloth blew up: ' + top );
writeFileSync( process.env.OUT || 'public/flag-cloth.bin', Buffer.from( D.buffer ) );
const step = c => { let m = 0; for ( let f = 0; f < FRAMES; f ++ ) for ( let i = 0; i < NP * 3; i ++ ) m = Math.max( m, Math.abs( c[ f ][ i ] - c[ ( f + 1 ) % FRAMES ][ i ] ) ); return m; };
console.log( 'flag-cloth.bin', D.byteLength, 'bytes; reach', top.toFixed( 2 ), 'largest step between frames', CLIPS.map( c => step( c ).toFixed( 3 ) ).join( ' ' ), 'over the seam', CLIPS.map( c => { let m = 0; for ( let i = 0; i < NP * 3; i ++ ) m = Math.max( m, Math.abs( c[ FRAMES - 1 ][ i ] - c[ 0 ][ i ] ) ); return m.toFixed( 3 ); } ).join( ' ' ) );
