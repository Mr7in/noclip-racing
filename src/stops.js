import * as THREE from 'three';
import { staggerAdds } from './reveal.js';
import { idleStep } from './idle.js';
import { placeTex, bakeCheck } from './place-tex.js';
import { LINES, pointAt } from './railway-rules.js';
import { STOPS, TOP, RAMP, FALL, near, top } from './stops-rules.js';

// The railway's stops (Martin, 26 Dec 2026: "lisa kõik perroonid, mis on need uued perroonid ja katusealused"): the 550 mm platforms of 2009-2013 with their dark steel canopies and
// leaning lamps, the white name boards, a railing behind. Shapes after photographs of Saue, Palupera, Tondi and Balti jaam (Wikimedia Commons, ERR); where: src/stops-rules.js.
// A stop is one mesh of vertex colours and one of name boards, built when the car comes near. .claude/rules/places/railway.md, "The stops".

const NEAR = 620, KEEP = 900;
const SLAB = [ 0.53, 0.52, 0.49 ], LIP = [ 0.68, 0.67, 0.63 ], ROUGH = [ 0.25, 0.25, 0.25 ], YELLOW = [ 0.75, 0.56, 0.09 ], SIDE = [ 0.52, 0.51, 0.49 ], DARK = [ 0.075, 0.082, 0.092 ], SKIN = [ 0.42, 0.45, 0.46 ], LIGHT = [ 0.85, 0.86, 0.84 ], WOOD = [ 0.27, 0.13, 0.06 ], RED = [ 0.5, 0.03, 0.04 ], ZINC = [ 0.4, 0.42, 0.43 ], BLUE = [ 0.12, 0.3, 0.42 ];
const COLS = 4, ROWS = Math.ceil( STOPS.length / COLS );

// every stop's name on its white board, four across
export const BAKE = import.meta.env.DEV ? () => ( { 'stops/names': paintNames } ) : null;
function paintNames() {

	const c = document.createElement( 'canvas' ); c.width = 1024; c.height = ROWS * 64; const g = c.getContext( '2d' ); g.fillStyle = '#26292d'; g.fillRect( 0, 0, c.width, c.height ); g.textAlign = 'center'; g.textBaseline = 'middle';
	STOPS.forEach( ( S, i ) => { const x = i % COLS * 256, y = Math.floor( i / COLS ) * 64; g.fillStyle = '#26292d'; g.beginPath(); g.roundRect( x + 1, y + 1, 254, 62, 16 ); g.fill(); g.fillStyle = '#f3f3ef'; g.beginPath(); g.roundRect( x + 5, y + 5, 246, 54, 13 ); g.fill(); g.fillStyle = '#17191c'; let p = 36; do g.font = `600 ${ p }px Arial, Helvetica, sans-serif`; while ( g.measureText( S.n.toUpperCase() ).width > 222 && -- p ); g.fillText( S.n.toUpperCase(), x + 128, y + 34 ); } );
	return c;

}

export class Stops {

	constructor( world, scene ) {

		this.world = world; this.t = 0; this.busy = false; this.items = STOPS.map( S => ( { S, state: 0, group: null, posts: this.posts( S ) } ) );
		this.group = staggerAdds( new THREE.Group() ); scene.add( this.group );
		this.mat = new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } ); this.sign = new THREE.MeshLambertMaterial( { color: 0xe8e8e4 } );
		if ( import.meta.env.DEV ) bakeCheck( 'stops/names', paintNames );
		this.hook();

	}

	quiet( x, z ) { return this.items.every( q => Math.hypot( x - q.S.x, z - q.S.z ) - q.S.r > 300 || q.state === 2 ); }

	// where the canopies, the lamps and the boards stand on a platform: metres along its line
	plan( p ) {

		const l = p.b - p.a, m = ( p.a + p.b ) / 2, n = l > 90 ? 3 : 1, C = [], P = [], B = [], q = p.isl ? ( p.i + p.o ) / 2 : p.o - 0.5; // (on a side platform by the railing: a car fits past)
		for ( let k = 0; k < n; k ++ ) C.push( m + ( k - ( n - 1 ) / 2 ) * 6.4 );
		for ( let s = p.a + 5; s < p.b - 3; s += 14 ) if ( Math.abs( s - m ) > n * 3.2 + 2.5 ) P.push( s );
		for ( const s of l > 90 ? [ p.a + l * 0.2, p.a + l * 0.8 ] : [ p.a + 3.5 ] ) B.push( s );
		return { C, P, B, q, info: m + n * 3.2 + 1.3 };

	}
	posts( S ) { return S.p.map( p => { const { C, P, B, q } = this.plan( p ); return { p, q, C, P, B, at: null }; } ); }

	hook() {

		const W = this.world, ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), tmp = new THREE.Vector3(), me = this;
		W.ground = ( x, z, yRef ) => { const y = ground( x, z, yRef ); if ( ! near( x, z ) ) return y; const a = top( x, z ); return a !== null && ! ( yRef < a - 1.5 ) && ( y === null || y < a ) ? a : y; };
		W.surface = ( x, z ) => near( x, z ) && top( x, z ) !== null ? 2 : surface( x, z );
		// the slope under a wheel is read a metre either side: within a metre of the platform's edge one of those lies on the ballast below, the wheel stood on a tilted
		// plate and the car crept to a stop on level paving (26 Dec 2026; the TV tower's ramp has the same). A side that drops off the edge counts as level.
		const normal = W.groundNormal.bind( W ), out0 = new THREE.Vector3();
		W.groundNormal = ( x, z, yRef, out = out0.clone() ) => {

			if ( ! near( x, z ) ) return normal( x, z, yRef, out ); const h = top( x, z ); if ( h === null || yRef < h - 1.5 || Math.abs( W.ground( x, z, yRef ) - h ) > 0.02 ) return normal( x, z, yRef, out );
			const d = ( dx, dz ) => { const v = W.ground( x + dx, z + dz, yRef ) - h; return Math.abs( v ) > 0.24 ? null : v; }, sl = ( a, b ) => a === null && b === null ? 0 : a === null ? - b : b === null ? a : ( a - b ) / 2;
			return out.set( - sl( d( 1, 0 ), d( - 1, 0 ) ), 1, - sl( d( 0, 1 ), d( 0, - 1 ) ) ).normalize();

		};
		W.closest = ( p, maxD, target ) => { // the canopies' legs, the lamps, the railing behind

			let best = closest( p, maxD, target ); if ( ! near( p.x, p.z ) ) return best;
			const take = ( x, z, r, y0, y1 ) => { const dx = p.x - x, dz = p.z - z, l = Math.hypot( dx, dz ), d = l - r; if ( d < 0 || l < 1e-4 || d >= ( best ? best.distance : maxD ) || p.y > y1 || p.y < y0 ) return; tmp.set( p.x - dx / l * d, p.y, p.z - dz / l * d ); best = { point: tmp.clone(), distance: d }; if ( target ) target.copy( tmp ); };
			for ( const I of me.items ) { if ( Math.abs( p.x - I.S.x ) > I.S.r || Math.abs( p.z - I.S.z ) > I.S.r ) continue; for ( const o of me.solids( I ) ) { if ( o.length === 5 ) take( ...o ); else { const [ x0, z0, x1, z1, y0, y1 ] = o, dx = x1 - x0, dz = z1 - z0, t = Math.max( 0, Math.min( 1, ( ( p.x - x0 ) * dx + ( p.z - z0 ) * dz ) / ( dx * dx + dz * dz ) ) ); take( x0 + dx * t, z0 + dz * t, 0.04, y0, y1 ); } } }
			return best;

		};

	}

	// a point of a platform's own frame: s along the line, q out from the track, h over the rail head
	frame( p ) {

		const L = LINES.find( l => l.id === p.line ), a = [], b = [];
		return ( s, q, h ) => { pointAt( L, s, a ); pointAt( L, s + 1, b ); const y = a[ 1 ], x = a[ 0 ], z = a[ 2 ], dx = b[ 0 ] - x, dz = b[ 2 ] - z, l = Math.hypot( dx, dz ); return [ x - dz / l * q * p.side, y + h, z + dx / l * q * p.side ]; };

	}
	solids( I ) {

		if ( I.sol ) return I.sol; if ( ! LINES.length ) return []; const out = I.sol = [];
		for ( const { p, q, C, P, B } of I.posts ) {

			const F = this.frame( p ), put = ( s, r, h ) => { const [ x, y, z ] = F( s, q, TOP ); out.push( [ x, z, r, y - 0.6, y + h ] ); };
			for ( const s of C ) for ( const d of [ - 1.2, - 0.4, 0.4, 1.2 ] ) put( s + d, 0.2, 1.2 ); for ( const s of P ) put( s, 0.12, 3 ); for ( const s of B ) for ( const d of [ - 0.8, 0.8 ] ) put( s + d, 0.05, 2.5 );
			if ( ! p.isl ) for ( let s = p.a; s < p.b - 0.1; s += 12 ) { const a = F( s, p.o - 0.08, TOP ), b = F( Math.min( p.b, s + 12 ), p.o - 0.08, TOP ); out.push( [ a[ 0 ], a[ 2 ], b[ 0 ], b[ 2 ], a[ 1 ] - 0.4, a[ 1 ] + 1.2 ] ); }

		}
		return out;

	}

	* draw( I, B, T ) {

		const W = this.world, v = ( p, c ) => { B.p.push( ...p ); B.c.push( ...c ); return B.p.length / 3 - 1; };
		const quad = ( a, b, c, d, k ) => { const i = v( a, k ), j = v( b, k ), m = v( c, k ), n = v( d, k ); B.i.push( i, j, m, i, m, n ); };
		for ( const { p, q, C, P, B: BO } of I.posts ) {

			const F = this.frame( p ), { info } = this.plan( p );
			// a box in the platform's frame
			const box = ( s0, s1, q0, q1, h0, h1, k, f = 63 ) => { const c = [ F( s0, q0, h0 ), F( s1, q0, h0 ), F( s1, q1, h0 ), F( s0, q1, h0 ), F( s0, q0, h1 ), F( s1, q0, h1 ), F( s1, q1, h1 ), F( s0, q1, h1 ) ]; if ( f & 1 ) quad( c[ 4 ], c[ 5 ], c[ 6 ], c[ 7 ], k ); if ( f & 2 ) quad( c[ 0 ], c[ 1 ], c[ 2 ], c[ 3 ], k ); if ( f & 4 ) quad( c[ 0 ], c[ 1 ], c[ 5 ], c[ 4 ], k ); if ( f & 8 ) quad( c[ 3 ], c[ 2 ], c[ 6 ], c[ 7 ], k ); if ( f & 16 ) quad( c[ 0 ], c[ 3 ], c[ 7 ], c[ 4 ], k ); if ( f & 32 ) quad( c[ 1 ], c[ 2 ], c[ 6 ], c[ 5 ], k ); };
			// the slab: its edge stone, the rough strip, the yellow line, the paving; the ramps at its ends; the faces down
			const i = p.i, o = p.o, col = [ [ i, i + 0.28, LIP ], [ i + 0.28, i + 0.72, ROUGH ], [ i + 0.72, i + 0.84, YELLOW ], ...( p.isl ? [ [ i + 0.84, o - 0.84, SLAB ], [ o - 0.84, o - 0.72, YELLOW ], [ o - 0.72, o - 0.28, ROUGH ], [ o - 0.28, o, LIP ] ] : [ [ i + 0.84, o, SLAB ] ] ) ];
			const S = [ p.a - RAMP ]; for ( let s = p.a; s < p.b - 1; s += Math.min( 7.5, p.b - s ) ) S.push( s ); S.push( p.b, p.b + RAMP );
			const h = s => TOP - ( Math.max( p.a - s, s - p.b, 0 ) / RAMP ) * FALL, foot = s => { const e = F( s, o, 0 ); return Math.min( - 0.35, W.heightSmooth( e[ 0 ], e[ 2 ] ) - e[ 1 ] - 0.3 ); };
			for ( let k = 0; k + 1 < S.length; k ++ ) {

				const s0 = S[ k ], s1 = S[ k + 1 ], h0 = h( s0 ), h1 = h( s1 ), flat = h0 === h1;
				for ( const [ a, b, c ] of flat ? col : [ [ i, o, SLAB ] ] ) quad( F( s0, a, h0 ), F( s1, a, h1 ), F( s1, b, h1 ), F( s0, b, h0 ), c );
				quad( F( s0, i, h0 ), F( s1, i, h1 ), F( s1, i, Math.min( h1 - 0.1, - 0.4 ) ), F( s0, i, Math.min( h0 - 0.1, - 0.4 ) ), SIDE ); quad( F( s0, o, h0 ), F( s1, o, h1 ), F( s1, o, p.isl ? - 0.4 : foot( s1 ) ), F( s0, o, p.isl ? - 0.4 : foot( s0 ) ), SIDE );

			}
			yield;
			// the railing behind
			if ( ! p.isl ) { const g = o - 0.08; for ( let s = p.a; s < p.b - 0.5; s += 7.5 ) { const e = Math.min( p.b, s + 7.5 ); for ( const [ a, b ] of [ [ 1.04, 1.1 ], [ 0.14, 0.18 ] ] ) quad( F( s, g, TOP + a ), F( e, g, TOP + a ), F( e, g, TOP + b ), F( s, g, TOP + b ), ZINC ); } for ( let s = p.a; s <= p.b; s += 0.94 ) quad( F( s, g, TOP ), F( s + 0.05, g, TOP ), F( s + 0.05, g, TOP + 1.08 ), F( s, g, TOP + 1.08 ), ZINC ); }
			yield;
			// a canopy: one bent plate stands on the platform's middle line (a long foot, a waist, the ridge), ribs rise from it to both sides like a gull's wings, a pale skin on them
			const reach = [ Math.min( q - i - 0.15, 2.4 ), p.isl ? Math.min( o - q - 0.15, 2.4 ) : 0.95 ], PL = [ [ 0, - 1.6, 1.6 ], [ 0.42, - 1.6, 1.6 ], [ 0.5, - 0.95, 1.1 ], [ 0.75, - 0.62, 0.55 ], [ 1.2, - 0.48, 0.22 ], [ 1.8, - 0.46, 0.12 ], [ 2.25, - 0.62, 0.3 ], [ 2.6, - 1.2, 0.95 ], [ 2.8, - 2.2, 1.9 ] ];
			for ( const m of C ) {

				const ry = a => 2.98 + 0.2 * Math.sin( ( a + 0.6 ) * 0.98 ), t = 0.15;
				for ( let k = 0; k + 1 < PL.length; k ++ ) { const [ h0, a0, b0 ] = PL[ k ], [ h1, a1, b1 ] = PL[ k + 1 ], w = k < 1 ? 0.24 : t; for ( const z of [ - w, w ] ) quad( F( m + a0, q + z, TOP + h0 ), F( m + b0, q + z, TOP + h0 ), F( m + b1, q + z, TOP + h1 ), F( m + a1, q + z, TOP + h1 ), DARK ); quad( F( m + a0, q - w, TOP + h0 ), F( m + a0, q + w, TOP + h0 ), F( m + a1, q + w, TOP + h1 ), F( m + a1, q - w, TOP + h1 ), DARK ); quad( F( m + b0, q - w, TOP + h0 ), F( m + b0, q + w, TOP + h0 ), F( m + b1, q + w, TOP + h1 ), F( m + b1, q - w, TOP + h1 ), DARK ); }
				quad( F( m - 1.6, q - 0.24, TOP + 0.43 ), F( m + 1.6, q - 0.24, TOP + 0.43 ), F( m + 1.6, q + 0.24, TOP + 0.43 ), F( m - 1.6, q + 0.24, TOP + 0.43 ), DARK );
				quad( F( m - 0.36, q + t + 0.01, TOP + 1.75 ), F( m + 0.02, q + t + 0.01, TOP + 1.75 ), F( m + 0.02, q + t + 0.01, TOP + 2.02 ), F( m - 0.36, q + t + 0.01, TOP + 2.02 ), RED ); quad( F( m - 0.36, q - t - 0.01, TOP + 1.75 ), F( m + 0.02, q - t - 0.01, TOP + 1.75 ), F( m + 0.02, q - t - 0.01, TOP + 2.02 ), F( m - 0.36, q - t - 0.01, TOP + 2.02 ), RED );
				const N = 8; for ( let k = 0; k < N; k ++ ) {

					const a = - 3.15 + 6.3 * k / N, b = - 3.15 + 6.3 * ( k + 1 ) / N, ya = TOP + ry( a ), yb = TOP + ry( b );
					box( m + a, m + b, q - t, q + t, Math.min( ya, yb ) - 0.24, Math.min( ya, yb ) + 0.02, DARK, 14 );
					for ( const z of [ - 1, 1 ] ) {

						const wide = reach[ z < 0 ? 0 : 1 ], k5 = wide / 2, e = k5 * ( 0.5 + 0.12 * Math.sin( a * 0.98 ) ), f = k5 * ( 0.5 + 0.12 * Math.sin( b * 0.98 ) );
						quad( F( m + a, q, ya + 0.03 ), F( m + b, q, yb + 0.03 ), F( m + b, q + z * wide, yb + f ), F( m + a, q + z * wide, ya + e ), SKIN );
						for ( const [ x, yy, r ] of k + 1 === N ? [ [ a, ya, e ], [ b - 0.06, yb, f ] ] : [ [ a, ya, e ] ] ) for ( const d of [ 0, 0.06 ] ) quad( F( m + x + d, q, yy + 0.02 ), F( m + x + d, q + z * wide, yy + r - 0.01 ), F( m + x + d, q + z * wide, yy + r - 0.1 ), F( m + x + d, q, yy - 0.26 ), DARK );
						quad( F( m + a, q + z * wide, ya + e + 0.02 ), F( m + b, q + z * wide, yb + f + 0.02 ), F( m + b, q + z * wide, yb + f - 0.12 ), F( m + a, q + z * wide, ya + e - 0.12 ), DARK );

					}

				}
				yield;

			}
			// benches between the feet, the timetable's stand
			for ( let k = 0; k + 1 < C.length; k ++ ) { const m = ( C[ k ] + C[ k + 1 ] ) / 2; box( m - 1.3, m + 1.3, q - 0.24, q + 0.24, TOP + 0.4, TOP + 0.46, WOOD ); box( m - 1.3, m + 1.3, q - 0.03, q + 0.03, TOP + 0.62, TOP + 0.95, WOOD, 13 ); }
			box( info - 0.05, info + 0.05, q - 0.16, q + 0.16, TOP, TOP + 1.1, DARK ); box( info - 0.5, info + 0.5, q - 0.05, q + 0.05, TOP + 1.1, TOP + 1.9, DARK ); for ( const z of [ - 0.06, 0.06 ] ) quad( F( info - 0.44, q + z, TOP + 1.16 ), F( info + 0.44, q + z, TOP + 1.16 ), F( info + 0.44, q + z, TOP + 1.84 ), F( info - 0.44, q + z, TOP + 1.84 ), z < 0 ? LIGHT : BLUE );
			// the leaning lamps: a foot, a bent blade, two arms across with their lights
			for ( const m of P ) {

				box( m - 0.5, m + 0.28, q - 0.2, q + 0.2, TOP, TOP + 0.42, DARK, 61 ); const BL = [ [ 0.42, - 0.28, 0.2 ], [ 1.0, - 0.38, 0.17 ], [ 1.9, - 0.36, 0.15 ], [ 2.8, - 0.14, 0.13 ], [ 3.45, 0.22, 0.11 ], [ 3.8, 0.62, 0.09 ] ];
				for ( let k = 0; k + 1 < BL.length; k ++ ) { const [ h0, a0, w0 ] = BL[ k ], [ h1, a1, w1 ] = BL[ k + 1 ]; for ( const z of [ - 0.13, 0.13 ] ) quad( F( m + a0 - w0, q + z, TOP + h0 ), F( m + a0 + w0, q + z, TOP + h0 ), F( m + a1 + w1, q + z, TOP + h1 ), F( m + a1 - w1, q + z, TOP + h1 ), DARK ); for ( const e of [ - 1, 1 ] ) quad( F( m + a0 + e * w0, q - 0.13, TOP + h0 ), F( m + a0 + e * w0, q + 0.13, TOP + h0 ), F( m + a1 + e * w1, q + 0.13, TOP + h1 ), F( m + a1 + e * w1, q - 0.13, TOP + h1 ), DARK ); }
				for ( const z of [ - 1, 1 ] ) { const y0 = TOP + 3.78, y1 = TOP + 3.98; for ( const [ a, b, d, k ] of [ [ 0.5, 0.74, 0.05, DARK ], [ 0.53, 0.71, - 0.02, LIGHT ] ] ) quad( F( m + a, q + z * 0.1, y0 + d ), F( m + b, q + z * 0.1, y0 + d ), F( m + b, q + z * 1.45, y1 + d ), F( m + a, q + z * 1.45, y1 + d ), k ); quad( F( m + 0.5, q + z * 0.1, y0 + 0.05 ), F( m + 0.5, q + z * 1.45, y1 + 0.05 ), F( m + 0.5, q + z * 1.45, y1 - 0.04 ), F( m + 0.5, q + z * 0.1, y0 - 0.04 ), DARK ); }

			}
			yield;
			// the name, on two posts and under the canopies; read from both sides
			const n = I.S.i, u0 = ( n % COLS ) / COLS, v0 = 1 - Math.floor( n / COLS ) / ROWS, board = ( m, hh ) => { for ( const z of [ - 1, 1 ] ) { const g = z * p.side > 0 ? 1 : - 1, k = T.p.length / 3, E = [ [ - g, 0 ], [ g, 0 ], [ g, 0.5 ], [ - g, 0.5 ] ]; for ( const [ a, b ] of E ) T.p.push( ...F( m + a, q + z * 0.04, hh + b ) ); const a = F( m, q, 0 ), b = F( m, q + z, 0 ); for ( let j = 0; j < 4; j ++ ) T.n.push( b[ 0 ] - a[ 0 ], 0, b[ 2 ] - a[ 2 ] ); T.u.push( u0, v0 - 1 / ROWS, u0 + 1 / COLS, v0 - 1 / ROWS, u0 + 1 / COLS, v0, u0, v0 ); T.i.push( k, k + 1, k + 2, k, k + 2, k + 3 ); } };
			for ( const m of BO ) { board( m, TOP + 2.0 ); for ( const d of [ - 0.8, 0.8 ] ) box( m + d - 0.03, m + d + 0.03, q - 0.03, q + 0.03, TOP, TOP + 2.45, ZINC, 60 ); }
			board( C[ 0 ] - 2.1, TOP + 2.12 );

		}

	}

	async build( I ) {

		I.state = 1; if ( ! this.sign.map && ! this.noTex ) { this.noTex = true; const t = await placeTex( 'stops/names', { tile: true } ); if ( t ) { this.sign.map = t; this.sign.color.set( 0xffffff ); this.sign.needsUpdate = true; } }
		const W = this.world, S = I.S, keys = new Map(); for ( const dx of [ - S.r, S.r ] ) for ( const dz of [ - S.r, S.r ] ) { const k = W.tileKey( S.x + dx + 542000, 6589000 - S.z - dz ); keys.set( k.join(), k ); }
		await Promise.all( [ ...keys.values() ].map( k => W.loadTerrain( ...k ) ) );
		const B = { p: [], c: [], i: [] }, T = { p: [], n: [], u: [], i: [] }, G = this.draw( I, B, T ); let go = true; while ( go ) go = await idleStep( 'stops', () => ! G.next().done );
		await idleStep( 'stops', () => {

			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( B.p, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( B.c, 3 ) ); g.setIndex( B.i ); g.computeVertexNormals();
			const t = new THREE.BufferGeometry(); t.setAttribute( 'position', new THREE.Float32BufferAttribute( T.p, 3 ) ); t.setAttribute( 'normal', new THREE.Float32BufferAttribute( T.n, 3 ) ); t.setAttribute( 'uv', new THREE.Float32BufferAttribute( T.u, 2 ) ); t.setIndex( T.i );
			const o = I.group = new THREE.Group(); for ( const [ a, b, sh ] of [ [ g, this.mat, true ], [ t, this.sign, false ] ] ) { const m = new THREE.Mesh( a, b ); m.receiveShadow = true; m.castShadow = sh; m.userData.sh = 1; m.matrixAutoUpdate = false; o.add( m ); }
			this.group.add( o ); I.state = 2;

		} );

	}

	update( x, z ) {

		if ( -- this.t > 0 || ! LINES.length ) return; this.t = 14; let best = null, bd = NEAR;
		for ( const I of this.items ) {

			const d = Math.hypot( x - I.S.x, z - I.S.z ) - I.S.r;
			if ( I.state === 0 && d < bd ) { bd = d; best = I; }
			if ( I.group ) { I.group.visible = d < NEAR; if ( d > KEEP ) { this.group.remove( I.group ); I.group.traverse( o => o.geometry && o.geometry.dispose() ); I.group = null; I.state = 0; } }

		}
		if ( best && ! this.busy ) { this.busy = true; this.build( best ).catch( e => { console.warn( 'stops', e ); best.state = 0; } ).finally( () => { this.busy = false; } ); }

	}

}
