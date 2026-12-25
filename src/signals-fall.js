// A traffic light, a mast or a whole portal that a car knocks down (Martin, 26 Dec 2026: "the new posts must be ones you can drive down, with some speed; hit
// one leg of a portal and both go"). No scene and no page here, so scripts/signals/fall-test.mjs can drop every kind of them in node.
// The steel stays in one piece. Its foot breaks off, the car drags that foot along and gives the frame its first push; from there gravity turns it over the
// line through its feet. The struck end leads, the other foot lets go a moment later, so a portal goes down with a twist and lies askew. It stops where
// something first touches the ground (an arm's end, a board), bounces a little and lies still. Slower than `crash` the post is a wall.
const G = 9.81;
// what it takes: metres a second for a car of 1.4 t (a heavier one needs less, vehicle.js), and the share of its speed it costs
export const TOUGH = { pole: { crash: 4.2, loss: 0.05 }, mast: { crash: 8.5, loss: 0.16 }, portal: { crash: 11, loss: 0.24 } };

const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );

export class Fall {

	// pos: the mesh's corners (Float32Array); from, to: this structure's; feet: [ { x, y, z } ] 1.. of them; hit: which one; dx, dz: the car's way (unit), sp its speed;
	// still: true = it lay there already when the mesh was built again (no motion, straight to its last place)
	constructor( pos, from, to, feet, hit, dx, dz, sp ) {

		Object.assign( this, { pos, from, to, feet, hit, dx, dz, sp } ); this.base = pos.slice( from * 3, to * 3 ); this.t = 0; this.a = 0; this.done = false;
		const A = feet[ 0 ], B = feet[ feet.length - 1 ], far = Math.hypot( B.x - A.x, B.z - A.z ); this.two = far > 1.5;
		// the line it turns about: through the feet; one foot: straight across the car's way
		let ux = - dz, uz = dx, side = 1;
		if ( this.two ) { ux = ( B.x - A.x ) / far; uz = ( B.z - A.z ) / far; side = dx * - uz + dz * ux >= 0 ? 1 : - 1; }
		// `n` the way it falls, level
		this.nx = this.two ? - uz * side : dx; this.nz = this.two ? ux * side : dz; this.ux = ux; this.uz = uz; this.far = this.two ? far : 1; this.A = A; this.B = this.two ? B : A;
		this.F = this.two ? feet.map( f => ( { s: ( f.x - A.x ) * ux + ( f.z - A.z ) * uz, b: ( f.x - A.x ) * this.nx + ( f.z - A.z ) * this.nz, y: f.y } ) ).sort( ( a, b ) => a.s - b.s ) : [ { s: 0, b: 0, y: A.y } ];
		let H = 0, n = 0; for ( let i = 1; i < this.base.length; i += 3 ) { const h = this.base[ i ] - A.y; if ( h > 0.5 ) { H += h; n ++; } } this.H = Math.max( 1.2, n ? H / n : 2 ); // (the height of its middle)
		const push = Math.abs( dx * this.nx + dz * this.nz );
		this.w = Math.min( 2.6, 0.35 + ( 0.3 + 0.7 * push ) * sp * ( this.two ? 0.045 : 0.075 ) ); // the first turn (rad/s)
		this.slide = Math.min( 5, sp * sp * ( this.two ? 0.007 : 0.011 ) ); this.slideT = 0.25 + this.slide * 0.22; // how far the car drags the struck foot, and for how long
		this.lag = this.two ? 0.22 : 0; // the other foot holds on this much longer (s)
		this.lead = 0; this.max = this.stop();

	}

	// one corner turned by `a` about the feet's line, its foot moved by (ox, oz)
	at( k, a, ox, oz, out ) {

		const b = this.base, x = b[ k ], y = b[ k + 1 ], z = b[ k + 2 ], s = this.two ? ( x - this.A.x ) * this.ux + ( z - this.A.z ) * this.uz : 0, F = this.F;
		// the foot under it, on the line from foot to foot (a portal with three of them may bend at the middle one)
		let i = 0; while ( i + 2 < F.length && s > F[ i + 1 ].s ) i ++;
		const p = F[ i ], q2 = F[ Math.min( i + 1, F.length - 1 ) ], w = q2.s - p.s, t = w > 0.1 ? ( s - p.s ) / w : 0, bend = p.b + ( q2.b - p.b ) * Math.max( 0, Math.min( 1, t ) );
		const fx = this.A.x + this.ux * s + this.nx * bend, fz = this.A.z + this.uz * s + this.nz * bend, fy = p.y + ( q2.y - p.y ) * Math.max( 0, Math.min( 1, t ) ), h = y - fy, q = ( x - fx ) * this.nx + ( z - fz ) * this.nz, c = Math.cos( a ), S = Math.sin( a );
		// (one foot: what is not in the plane of the fall keeps its place across it)
		const cx = x - fx - q * this.nx, cz = z - fz - q * this.nz, r = q * c + h * S;
		out[ 0 ] = fx + cx + this.nx * r + ox; out[ 1 ] = fy + h * c - q * S; out[ 2 ] = fz + cz + this.nz * r + oz; out[ 3 ] = fy; return out;

	}

	// the angle at which something first lies on the ground: at most flat
	stop() {

		const o = [ 0, 0, 0, 0 ]; let lo = Math.PI / 2;
		for ( let k = 0; k < this.base.length; k += 3 ) {

			this.at( k, lo, 0, 0, o ); if ( this.base[ k + 1 ] - o[ 3 ] < 0.8 ) continue; // (the foot itself, the pipe's end under the ground)
			if ( o[ 1 ] >= o[ 3 ] + 0.03 ) continue;
			let a = 0, b = lo; for ( let i = 0; i < 12; i ++ ) { const m = ( a + b ) / 2; this.at( k, m, 0, 0, o ); if ( o[ 1 ] < o[ 3 ] + 0.03 ) b = m; else a = m; } lo = b;

		}
		return Math.max( 0.15, lo );

	}

	// -> true while it moves; `landed` once, with how hard
	step( dt ) {

		if ( this.done ) return false;
		dt = Math.min( dt, 0.05 ); this.t += dt; this.landed = 0;
		this.w += 1.5 * G / ( 2 * this.H ) * Math.max( 0.06, Math.sin( this.a ) ) * dt; this.a += this.w * dt;
		if ( this.a >= this.max ) { this.a = this.max; if ( this.w > 0.9 ) { this.landed = Math.min( 1, this.w * this.H / 9 ); this.w *= - 0.16; } else { this.w = 0; if ( this.t > this.slideT ) this.done = true; } }
		this.write(); return ! this.done;

	}

	finish() { this.t = 99; this.a = this.max; this.done = true; this.write(); return this; }

	write() {

		const o = [ 0, 0, 0, 0 ], g = 1 - ( 1 - Math.min( 1, this.t / this.slideT ) ) ** 2, near = this.slide * g, other = this.slide * 0.3 * g; // (thrown, then rubbed to a stop)
		// the struck end goes further than the other: the whole frame moves and turns, the steel is as long as before
		const mid = this.two ? ( near + other ) / 2 : near, mx = ( this.A.x + this.B.x ) / 2, mz = ( this.A.z + this.B.z ) / 2, e = this.two ? ( this.hit === 0 ? 1 : this.hit === this.feet.length - 1 ? - 1 : 0 ) : 0;
		const psi = Math.atan2( e * ( near - other ) * ( this.dx * - this.uz + this.dz * this.ux ), this.far ) * ( this.two ? 1 : 0 ), yc = Math.cos( psi ), ys = Math.sin( psi );
		// the twist: the far end is behind until everything lies
		const back = this.two ? 0.3 * smooth( this.t / this.lag ) * ( 1 - smooth( this.a / this.max ) ) * Math.min( 1, this.a / 0.4 ) : 0, first = this.hit === 0;
		for ( let k = 0; k < this.base.length; k += 3 ) {

			let w = 1; // 1 at the struck end, 0 at the other
			if ( this.two ) { const s = Math.max( 0, Math.min( 1, ( ( this.base[ k ] - this.A.x ) * this.ux + ( this.base[ k + 2 ] - this.A.z ) * this.uz ) / this.far ) ); w = this.feet.length > 2 && this.hit > 0 && this.hit < this.feet.length - 1 ? 1 - Math.abs( s - 0.5 ) : first ? 1 - s : s; }
			this.at( k, Math.max( 0, this.a - back * ( 1 - w ) ), 0, 0, o );
			const x = o[ 0 ] - mx, z = o[ 2 ] - mz; o[ 0 ] = mx + x * yc + z * ys + this.dx * mid; o[ 2 ] = mz - x * ys + z * yc + this.dz * mid;
			const i = this.from * 3 + k; this.pos[ i ] = o[ 0 ]; this.pos[ i + 1 ] = o[ 1 ] + 0.01; this.pos[ i + 2 ] = o[ 2 ];

		}

	}

}
