// The speed limit where the car is (Martin, 26 Dec 2026: as Waze shows it, and the insurance hears about it). No scene, no page in here.
// Data: public/limits.bin (scripts/limits/build-limits.py: the city's own register, OSM, else the law). main.js asks `update` every frame and draws `limit`.
// The street under the car is the nearest line that runs the car's way; a street crossed or a lane beside is not it, and a new number shows only after a few metres on it.
const CELL = 64;
export const TOL = 5; // km/h over the sign that cost nothing (a speedometer's and a camera's margin)
const HOLD = 7; // metres on a street with another number before it shows
const SLACK = 4; // seconds to brake after the number has dropped

export function parseLimits( buf ) {

	const dv = new DataView( buf ); if ( dv.getUint32( 0, false ) !== 0x4c494d31 ) throw new Error( 'not a limits file' );
	const n = dv.getUint32( 4, true ), np = dv.getUint32( 8, true ); let o = 12;
	const cnt = new Uint16Array( buf, o, n ); o += n * 2;
	const u8 = () => { const a = new Uint8Array( buf, o, n ); o += n; return a; }, vf = u8(), vb = u8(), hw = u8(), fl = u8(); o += ( 4 - o % 4 ) % 4;
	const first = new Int32Array( buf, o, n * 2 ); o += n * 8; const step = new Int16Array( buf, o, ( np - n ) * 2 );
	const ns = np - n, seg = new Float32Array( ns * 4 ), of = new Uint32Array( ns ); let s = 0, x0 = 1e9, z0 = 1e9, x1 = - 1e9, z1 = - 1e9;
	for ( let c = 0; c < n; c ++ ) {

		let x = first[ c * 2 ], z = first[ c * 2 + 1 ];
		for ( let k = 1; k < cnt[ c ]; k ++, s ++ ) {

			seg[ s * 4 ] = x / 10; seg[ s * 4 + 1 ] = z / 10; x += step[ s * 2 ]; z += step[ s * 2 + 1 ]; seg[ s * 4 + 2 ] = x / 10; seg[ s * 4 + 3 ] = z / 10; of[ s ] = c;
			x0 = Math.min( x0, seg[ s * 4 ], x / 10 ); x1 = Math.max( x1, seg[ s * 4 ], x / 10 ); z0 = Math.min( z0, seg[ s * 4 + 1 ], z / 10 ); z1 = Math.max( z1, seg[ s * 4 + 1 ], z / 10 );

		}

	}
	// which lines pass each cell: counted, then filled (two flat arrays: a Map of lists took five times as long)
	const I0 = Math.floor( x0 / CELL ), J0 = Math.floor( z0 / CELL ), W = Math.floor( x1 / CELL ) - I0 + 1, H = Math.floor( z1 / CELL ) - J0 + 1, start = new Uint32Array( W * H + 1 );
	const each = f => { for ( let q = 0; q < ns; q ++ ) { const a = seg[ q * 4 ], b = seg[ q * 4 + 1 ], e = seg[ q * 4 + 2 ], g = seg[ q * 4 + 3 ], i1 = Math.floor( Math.max( a, e ) / CELL ) - I0, j1 = Math.floor( Math.max( b, g ) / CELL ) - J0; for ( let j = Math.floor( Math.min( b, g ) / CELL ) - J0; j <= j1; j ++ ) for ( let i = Math.floor( Math.min( a, e ) / CELL ) - I0; i <= i1; i ++ ) f( j * W + i, q ); } };
	each( k => { start[ k + 1 ] ++; } ); for ( let k = 0; k < W * H; k ++ ) start[ k + 1 ] += start[ k ];
	const list = new Uint32Array( start[ W * H ] ), fill = start.slice(); each( ( k, q ) => { list[ fill[ k ] ++ ] = q; } );
	return { n, vf, vb, hw, fl, seg, of, I0, J0, W, H, start, list };

}

export class SpeedLimits {

	constructor() { this.D = null; this.px = this.pz = 0; this.reset(); }
	load( buf ) { this.D = parseLimits( buf ); }
	reset() { this.limit = 0; this.flags = 0; this.next = 0; this.run = 0; this.lost = 0; this.slack = 0; this.t = 0; this.at = - 1; this.over = 0; }

	// the street at ( x, z ) for a car going ( hx, hz ): [ km/h (0 none known), flags ] or null off every street
	find( x, z, hx, hz ) {

		const D = this.D; if ( ! D ) return null;
		const I = Math.floor( x / CELL ) - D.I0, J = Math.floor( z / CELL ) - D.J0, S = D.seg; let best = - 1, bs = 1e9, back = false;
		for ( let j = Math.max( 0, J - 1 ); j <= Math.min( D.H - 1, J + 1 ); j ++ ) for ( let i = Math.max( 0, I - 1 ); i <= Math.min( D.W - 1, I + 1 ); i ++ ) {

			for ( let n = D.start[ j * D.W + i ]; n < D.start[ j * D.W + i + 1 ]; n ++ ) {

				const s = D.list[ n ];
				const ax = S[ s * 4 ], az = S[ s * 4 + 1 ], dx = S[ s * 4 + 2 ] - ax, dz = S[ s * 4 + 3 ] - az, l2 = dx * dx + dz * dz; if ( l2 < 0.01 ) continue;
				const t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ), ex = x - ax - dx * t, ez = z - az - dz * t, c = D.of[ s ], w = D.hw[ c ] / 10, d = Math.sqrt( ex * ex + ez * ez ) - w;
				if ( d > 5 ) continue; // (OSM's line may lie a few metres beside the game's street)
				const al = ( dx * hx + dz * hz ) / Math.sqrt( l2 ), aa = Math.abs( al );
				if ( aa < 0.55 ) continue;
				// inside the width every street is as near as its middle is, outside it is behind; the street the car was on is kept when two are alike
				let q = Math.max( 0, d ) * 1.5 + ( d + w ) * 0.25 + ( 1 - aa ) * 8 - ( c === this.at ? 1 : 0 );
				if ( ! ( al > 0 ? D.vf[ c ] : D.vb[ c ] ) && ( D.vf[ c ] || D.vb[ c ] ) ) q += 3; // against a one-way street
				if ( q < bs ) { bs = q; best = c; back = al < 0; }

			}

		}
		if ( best < 0 ) return null;
		this.at = best;
		return [ ( back ? D.vb[ best ] || D.vf[ best ] : D.vf[ best ] || D.vb[ best ] ), D.fl[ best ] ];

	}

	// s: { dt, x, z, vx, vz, off (a race, a menu) }. After it: `limit` (km/h, 0 = show nothing), `over` (km/h past the limit and its margin, 0 = fine)
	update( s ) {

		const sp = Math.hypot( s.vx, s.vz ), kmh = sp * 3.6; this.over = 0;
		if ( Math.hypot( s.x - this.px, s.z - this.pz ) > 12 + sp * s.dt * 2 ) this.reset(); // put somewhere else
		this.px = s.x; this.pz = s.z;
		if ( s.off || ! this.D ) { if ( this.limit ) this.reset(); return; }
		this.slack = Math.max( 0, this.slack - s.dt ); this.t -= s.dt; this.run += sp * s.dt;
		if ( sp > 0.8 && this.t <= 0 ) {

			this.t = Math.min( 0.12, 3 / sp );
			const f = this.find( s.x, s.z, s.vx / sp, s.vz / sp ), v = f ? f[ 0 ] : 0;
			if ( v !== this.next ) { this.next = v; this.run = 0; }
			if ( v === this.limit ) { if ( v ) this.flags = f[ 1 ]; } else if ( this.run >= ( v ? HOLD : 25 ) || ! this.limit && v && this.run > 1 ) { if ( v && v < this.limit ) this.slack = SLACK; this.limit = v; this.flags = f ? f[ 1 ] : 0; }

		}
		if ( this.limit && this.next === this.limit && this.slack <= 0 && kmh > this.limit + TOL ) this.over = kmh - this.limit;

	}

}
