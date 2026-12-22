import * as THREE from 'three';
import { scanFill } from './build-loops.js';

// The streets of a chunk before it is built (22 Dec 2026, Martin on his phone: "I saw the placeholder and then the street appeared like a slap, not on the
// horizon but quite near; it ruins the flow"). A light tier builds streets one chunk (250 m) round the car, its haze ends at 850 m: every street came up in
// plain sight, on ground without even its asphalt. Now roads.js asks a chunk's data one ring further ( `far` ), which gives the drawn ground its class map
// (asphalt, paving, lawn), and this lays plain ribbons on it: every car way of asphalt at its own width and height, the decks, the planned paint. A few ms a
// chunk where the real one is 200..1000. No junction hulls, kerbs, furniture or physics. roads.js takes it away once the built chunk is wholly let in.
// `lift`: over the built street's asphalt (7 cm) and paint (9.8 cm), the ground is not cut to the street here.
const LIFT = 0.13, PAINT = 0.17;

export function* farStreets( B, d, paint, skip, tick ) {

	// where the paint's height comes from: the ways' segments in 16 m cells
	const cells = new Map(), key = ( x, z ) => Math.floor( x / 16 ) * 65536 + Math.floor( z / 16 );
	const put = ( pts, ys, hw, deck ) => {

		for ( let k = 0; k + 1 < pts.length; k ++ ) {

			const a = pts[ k ], b = pts[ k + 1 ], s = [ a[ 0 ], a[ 1 ], b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], ys[ k ], ys[ k + 1 ] - ys[ k ], hw + 1, deck ];
			const n = Math.max( 1, Math.ceil( Math.hypot( s[ 2 ], s[ 3 ] ) / 12 ) );
			let was = NaN;
			for ( let q = 0; q <= n; q ++ ) { const c = key( a[ 0 ] + s[ 2 ] * q / n, a[ 1 ] + s[ 3 ] * q / n ); if ( c === was ) continue; was = c; const L = cells.get( c ); if ( L ) L.push( s ); else cells.set( c, [ s ] ); }

		}

	};
	const heights = pts => pts.map( p => B.asphalt.w.heightSmooth( p[ 0 ], p[ 1 ] ) );
	const ribbon = ( pts, ys, hw, deck ) => { B.asphalt.strip( pts, - hw, hw, LIFT, 60, ys ); put( pts, ys, hw, deck ); };
	for ( const w of d.w || [] ) {

		if ( tick() ) yield;
		if ( w[ 0 ] >= 4 || w[ 6 ] || w[ 4 ] === 2 || skip( w[ 7 ] ) ) continue; // footways and other surfaces: the ground's class map shows them; tunnels are under it
		const f = w[ 7 ], pts = [];
		for ( let k = 0; k < f.length; k += 2 ) pts.push( [ f[ k ], f[ k + 1 ] ] );
		if ( pts.length > 1 ) ribbon( pts, Array.isArray( w[ 9 ] ) ? w[ 9 ] : heights( pts ), w[ 1 ] / 2, w[ 4 ] === 1 );

	}
	for ( const [ kind, width, , , f ] of d.d || [] ) {

		if ( kind >= 4 ) continue;
		const pts = [], ys = [];
		for ( let k = 0; k < f.length; k += 3 ) { pts.push( [ f[ k ], f[ k + 1 ] ] ); ys.push( f[ k + 2 ] ); }
		ribbon( pts, ys, width / 2, true );

	}
	if ( ! paint ) return;
	let deck = false;
	const yAt = ( x, z ) => { // the nearest way within reach, decks first for a deck's line

		let best = NaN, bd = Infinity;
		const i = Math.floor( x / 16 ), j = Math.floor( z / 16 );
		for ( let a = - 1; a <= 1; a ++ ) for ( let b = - 1; b <= 1; b ++ ) for ( const s of cells.get( ( i + a ) * 65536 + j + b ) || [] ) {

			const l2 = s[ 2 ] * s[ 2 ] + s[ 3 ] * s[ 3 ] || 1, t = Math.max( 0, Math.min( 1, ( ( x - s[ 0 ] ) * s[ 2 ] + ( z - s[ 1 ] ) * s[ 3 ] ) / l2 ) );
			const e = Math.hypot( x - s[ 0 ] - s[ 2 ] * t, z - s[ 1 ] - s[ 3 ] * t ), r = e + ( s[ 7 ] === deck ? 0 : 20 );
			if ( e < s[ 6 ] && r < bd ) { bd = r; best = s[ 4 ] + s[ 5 ] * t; }

		}
		return best === best ? best : B.mark.w.heightSmooth( x, z );

	};
	for ( const L of paint.l ) {

		if ( tick() ) yield;
		if ( L[ 4 ] & 32 ) continue;
		deck = !! ( L[ 4 ] & 16 );
		const hw = L[ 0 ] / 200, on = L[ 1 ] / 100, per = L[ 2 ] / 100, ph = L[ 3 ] / 100, pts = [];
		for ( let k = 5; k + 1 < L.length; k += 2 ) pts.push( [ L[ k ] / 100, L[ k + 1 ] / 100 ] );
		const lay = P => { if ( P.length < 2 ) return; const ys = P.map( p => yAt( p[ 0 ], p[ 1 ] ) ); if ( L[ 4 ] & 1 ) B.mark.strip( P, - 0.11 - hw, 0.11 + hw, PAINT, 60, ys ); else B.mark.strip( P, - hw, hw, PAINT, 60, ys ); };
		if ( ! per ) { // the height every 8 m at most

			const P = [ pts[ 0 ] ];
			for ( let k = 1; k < pts.length; k ++ ) { const a = pts[ k - 1 ], b = pts[ k ], n = Math.max( 1, Math.ceil( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / 8 ) ); for ( let q = 1; q <= n; q ++ ) P.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * q / n, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * q / n ] ); }
			lay( P ); continue;

		}
		let s = 0;
		for ( let k = 0; k + 1 < pts.length; k ++ ) {

			const a = pts[ k ], b = pts[ k + 1 ], len = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
			if ( len < 1e-4 ) continue;
			for ( let t = 0; t < len - 1e-6; ) {

				const m = ( ( s + t + ph ) % per + per ) % per, isOn = m < on - 1e-6, next = Math.min( len, t + ( isOn ? on - m : per - m ) + 1e-7 );
				if ( isOn ) lay( [ [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t / len, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t / len ], [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * next / len, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * next / len ] ] );
				t = next;

			}
			s += len;

		}

	}
	deck = false;
	for ( const R of paint.q ) {

		if ( tick() ) yield;
		if ( R.length !== 8 ) continue;
		const v = [ 0, 2, 4, 6 ].map( k => B.mark.v( R[ k ] / 100, R[ k + 1 ] / 100, PAINT, yAt ) );
		B.mark.quad( v[ 0 ], v[ 1 ], v[ 2 ], v[ 3 ] );

	}

}

// the built chunk's meshes that are still kept out of the picture (reveal.js)
export const wholly = group => { let out = true; group.traverse( o => { if ( o.userData.rv !== undefined ) out = false; } ); return out; };

// The drawn ground's class map has light paving slabs under most streets of the city (the built street covers them): until the street is there it was a light
// road that turned dark at once. A copy of the map with asphalt (6) where the base map's carriageways and yards and the car ways lie, for as long as the plain
// streets stand; null for a map of another cell size. The grip still comes from the map's own array.
export function farClass( arr, d, ox, oz ) {

	const N = 250;
	if ( arr.size !== N ) return null;
	const M = new Uint8Array( N * N ), out = arr.rgba.slice();
	for ( const [ type, flat ] of d.a || [] ) if ( type === 4 || type === 0 || type === 3 ) scanFill( flat, ox, oz, N, M, 1, false );
	for ( const w of d.w || [] ) if ( w[ 0 ] < 4 && ! w[ 6 ] && ! w[ 4 ] ) {

		const f = w[ 7 ], h = w[ 1 ] / 2;
		for ( let k = 0; k + 3 < f.length; k += 2 ) {

			const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], l = Math.hypot( dx, dz ) || 1, nx = dz / l * h, nz = - dx / l * h;
			scanFill( [ f[ k ] + nx, f[ k + 1 ] + nz, f[ k + 2 ] + nx, f[ k + 3 ] + nz, f[ k + 2 ] - nx, f[ k + 3 ] - nz, f[ k ] - nx, f[ k + 1 ] - nz ], ox, oz, N, M, 1, false );

		}

	}
	for ( const [ type, flat ] of d.a || [] ) if ( type === 1 || type === 2 || type === 5 || type === 6 ) scanFill( flat, ox, oz, N, M, 0, false );
	for ( let k = 0; k < N * N; k ++ ) if ( M[ k ] ) { out[ 4 * k ] = out[ 4 * k + 1 ] = 6; out[ 4 * k + 2 ] = 255; }
	const tex = new THREE.DataTexture( out, N, N, THREE.RGBAFormat );
	tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
	return tex;

}
