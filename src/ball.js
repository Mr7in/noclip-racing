import * as THREE from 'three';

// The football a car can hit (Martin, 19 Dec 2026: "nagu Rocket League: autost natuke suurem pall, päris füüsika, pall põrkab").
// A sphere stepped at a fixed 120 Hz: gravity, air drag, the ground under it (any ground function: world.ground), rolling
// resistance, the place's own walls (`env.shape`), goal frames (capsules), buildings (`env.solid`, the world's closest point)
// and cars (boxes with their own velocity at the touched point). No DOM, no game objects: `node scripts/football-test.mjs`.
//
// Built for the live city's 64 players a room (Martin's condition for this engine): every car is one box test behind a
// distance test, the whole state is 13 numbers (`state` / `apply`: 52 bytes as float32), and `owner` / `seq` are there for the
// sync of stage 3 (the client that touched the ball last simulates it, the others show what it sends). Measured in
// scripts/football-test.mjs: 64 cars round the ball cost under 0.01 ms a frame.

export const BALL_R = 0.9; // 1.8 m across: taller than every car, and it still goes under a real 2.44 m crossbar
const G = 9.81, DRAG = 0.009, E_GROUND = 0.66, E_WALL = 0.7, E_CAR = 0.45, E_FRAME = 0.6, ROLL = 0.55, STEP = 1 / 120, MAX_V = 75;

const _l = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _vc = new THREE.Vector3(), _r = new THREE.Vector3(), _ax = new THREE.Vector3(), _dq = new THREE.Quaternion();

// the box of a car in its own frame (x right, y up, z forward; vehicle.js spec: axle = [ front, rear ] along z, track = half track)
export function carBox( spec ) {

	const f = spec.axle[ 0 ] + 0.82, b = spec.axle[ 1 ] - 0.86;
	return { hw: spec.track + 0.16, y0: - 0.42, y1: 0.86, z0: b, z1: f };

}

export class Ball {

	constructor( r = BALL_R ) {

		this.r = r;
		this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion();
		this.acc = 0; this.ground = false; this.touch = null; this.touchT = 1e9; this.hit = 0; this.out = false;
		this.owner = null; this.seq = 0; // stage 3: who simulates it, and the count of its hand-overs

	}

	reset( x, y, z ) {

		this.p.set( x, y, z ); this.v.set( 0, 0, 0 ); this.acc = 0; this.ground = false; this.touch = null; this.touchT = 1e9; this.out = false; this.seq ++;

	}

	// the whole of it, for the network and for tests
	state( o = [] ) { const p = this.p, v = this.v, q = this.q; o.length = 0; o.push( p.x, p.y, p.z, v.x, v.y, v.z, q.x, q.y, q.z, q.w, this.seq, this.ground ? 1 : 0, this.touchT ); return o; }
	apply( s ) { this.p.set( s[ 0 ], s[ 1 ], s[ 2 ] ); this.v.set( s[ 3 ], s[ 4 ], s[ 5 ] ); this.q.set( s[ 6 ], s[ 7 ], s[ 8 ], s[ 9 ] ); this.seq = s[ 10 ]; this.ground = !! s[ 11 ]; this.touchT = s[ 12 ]; }

	// env: { ground( x, z, yRef ) -> y, solid( p, r ) -> { point } | null, shape( ball, h ), goals: [ { posts: [ [ ax, ay, az, bx, by, bz, rad ] ] } ] }
	// cars: [ { id, pos, quat, vel, angVel, box } ]
	step( dt, env, cars ) {

		this.acc = Math.min( this.acc + dt, 0.1 );
		this.hit = 0;
		let k = 0;
		while ( this.acc >= STEP ) { this.acc -= STEP; this.sub( STEP, env, cars, k ++ ); }
		this.touchT += dt;

	}

	bounce( n, e, pen ) {

		const v = this.v, vn = v.dot( n );
		if ( pen > 0 ) this.p.addScaledVector( n, pen );
		if ( vn < 0 ) { const k = - vn > 1.4 ? e : 0; v.addScaledVector( n, - ( 1 + k ) * vn ); return - vn; }
		return 0;

	}

	sub( h, env, cars, k ) {

		const p = this.p, v = this.v, R = this.r;
		v.y -= G * h;
		const sp = v.length();
		if ( sp > 1e-4 ) v.multiplyScalar( Math.max( 0, 1 - DRAG * sp * h ) * ( sp > MAX_V ? MAX_V / sp : 1 ) );
		p.addScaledVector( v, h );

		// cars: the nearest point of the car's box to the ball, the car's velocity at that point
		if ( cars ) for ( const c of cars ) {

			const dx = p.x - c.pos.x, dz = p.z - c.pos.z, dy = p.y - c.pos.y;
			if ( dx * dx + dz * dz + dy * dy > ( R + 3.4 ) * ( R + 3.4 ) ) continue;
			const B = c.box;
			_q.copy( c.quat ).invert();
			_l.set( dx, dy, dz ).applyQuaternion( _q );
			_c.set( Math.max( - B.hw, Math.min( B.hw, _l.x ) ), Math.max( B.y0, Math.min( B.y1, _l.y ) ), Math.max( B.z0, Math.min( B.z1, _l.z ) ) );
			_n.subVectors( _l, _c );
			let d = _n.length();
			if ( d >= R ) continue;
			if ( d < 1e-4 ) { _n.set( _l.x, 0.2, _l.z - ( B.z0 + B.z1 ) / 2 ); d = 0; } // the centre inside the box: out the way it lies from the car's middle
			_n.normalize().applyQuaternion( c.quat );
			_r.copy( _c ).applyQuaternion( c.quat ); // the touched point from the car's centre
			_vc.copy( c.angVel ).cross( _r ).add( c.vel );
			// a car that drives into the ball lifts it a little, as a bumper under a ball's middle does (and as the game it is modelled on)
			const cs = _vc.length();
			if ( _n.y < 0.45 && cs > 4 ) { _n.y += 0.16; _n.normalize(); }
			v.sub( _vc );
			const hit = this.bounce( _n, E_CAR, R - d );
			v.add( _vc );
			if ( hit > 0 || R - d > 0.02 ) { this.touch = c.id; this.touchT = 0; if ( hit > this.hit ) this.hit = hit; }

		}

		// the ground: one height a step in the air, the slope only on contact
		const gy = env.ground( p.x, p.z, p.y + 1 );
		this.ground = false;
		if ( p.y - R < gy + 0.02 ) {

			const e = 0.7, gx = env.ground( p.x + e, p.z, p.y + 1 ) - env.ground( p.x - e, p.z, p.y + 1 ), gz = env.ground( p.x, p.z + e, p.y + 1 ) - env.ground( p.x, p.z - e, p.y + 1 );
			_n.set( - gx, 2 * e, - gz );
			if ( Math.abs( gx ) > 2.4 || Math.abs( gz ) > 2.4 ) _n.set( 0, 1, 0 ); // a kerb or a wall's foot is not a slope
			_n.normalize();
			if ( p.y - R < gy ) { const hit = this.bounce( _n, E_GROUND, ( gy + R - p.y ) * _n.y ); if ( hit > this.hit ) this.hit = hit * 0.6; }
			this.ground = true;
			const s = v.length();
			if ( s > 0 ) v.multiplyScalar( Math.max( 0, 1 - ROLL * h / s ) );

		}

		if ( env.shape ) env.shape( this, h );

		if ( env.goals ) for ( const g of env.goals ) {

			if ( Math.abs( p.x - g.x ) > 8 || Math.abs( p.z - g.z ) > 8 ) continue;
			for ( const s of g.posts ) this.capsule( s );

		}

		// buildings and the place's solid walls: every second step is enough at these speeds (a 0.9 m ball moves 0.6 m a step at 75 m/s)
		if ( env.solid && ( k & 1 ) === 0 ) {

			const c = env.solid( p, R );
			if ( c && c.point ) {

				_n.subVectors( p, c.point );
				const d = _n.length();
				if ( d > 1e-3 && d < R ) { _n.multiplyScalar( 1 / d ); const hit = this.bounce( _n, E_WALL, R - d ); if ( hit > this.hit ) this.hit = hit; }

			}

		}

		// the look: rolling without slip on the ground, the same spin kept in the air
		const hs = Math.hypot( v.x, v.z );
		if ( hs > 0.05 ) { _ax.set( v.z, 0, - v.x ).multiplyScalar( 1 / hs ); _dq.setFromAxisAngle( _ax, hs / R * h ); this.q.premultiply( _dq ); }
		if ( this.ground && v.lengthSq() < 0.0016 ) v.set( 0, 0, 0 );
		if ( ! isFinite( p.x + p.y + p.z + v.x + v.y + v.z ) ) this.out = true;

	}

	// a goal post or a crossbar: [ ax, ay, az, bx, by, bz, radius ]
	capsule( s ) {

		const p = this.p, R = this.r + s[ 6 ];
		const ex = s[ 3 ] - s[ 0 ], ey = s[ 4 ] - s[ 1 ], ez = s[ 5 ] - s[ 2 ];
		let t = ( ( p.x - s[ 0 ] ) * ex + ( p.y - s[ 1 ] ) * ey + ( p.z - s[ 2 ] ) * ez ) / ( ex * ex + ey * ey + ez * ez );
		t = t < 0 ? 0 : t > 1 ? 1 : t;
		_n.set( p.x - s[ 0 ] - ex * t, p.y - s[ 1 ] - ey * t, p.z - s[ 2 ] - ez * t );
		const d = _n.length();
		if ( d >= R || d < 1e-4 ) return;
		_n.multiplyScalar( 1 / d );
		const hit = this.bounce( _n, E_FRAME, R - d );
		if ( hit > this.hit ) this.hit = hit;

	}

}
