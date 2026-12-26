import { Quaternion, Vector3 } from 'three';

// Live city, the netcode's core (26 Dec 2026; notes: .claude/rules/backend.md "Live city: in step"). No DOM and no drawing in here:
// scripts/live-net-test.mjs drives it in Node with a made-up network.
//
// Until now the others were drawn between states that had come, so 0.35 s in the past plus the way over the network: each
// player saw himself in front. Now every state carries the room's own time and the car's velocity, and the others are drawn
// where they are NOW: the newest state run on by its age (some 60..120 ms), the misses eased out so nothing jumps.

// ---------- one clock for the room ----------
// The room answers a ping with its time; the sample with the shortest round trip is the most exact one. The clock slides to a
// new estimate by at most 2 % of real time, so a better sample never makes the cars hop.
export class RoomClock {

	constructor() { this.reset(); }
	reset() { this.S = []; this.off = null; this.goal = 0; this.at = 0; this.rtt = 0; }

	// sent, got: performance.now() at both ends of the round trip, room: the room's clock (ms)
	pong( sent, got, room ) {

		const rtt = got - sent;
		if ( ! ( rtt >= 0 ) || rtt > 5000 ) return;
		this.S.push( { rtt, off: room - ( sent + rtt / 2 ) } ); if ( this.S.length > 10 ) this.S.shift();
		const b = this.S.reduce( ( a, s ) => s.rtt < a.rtt ? s : a );
		this.rtt = b.rtt; this.goal = b.off;
		if ( this.off === null || Math.abs( this.goal - this.off ) > 250 ) { this.off = this.goal; this.at = got; }

	}

	get ready() { return this.off !== null; }

	now( t ) {

		const dt = Math.max( 0, t - this.at ); this.at = Math.max( this.at, t );
		const lim = dt * 0.02;
		this.off += Math.max( - lim, Math.min( lim, this.goal - this.off ) );
		return t + this.off;

	}

}

// a 16-bit millisecond stamp back to the full time nearest to `near`
export const unwrap = ( raw, near ) => { let d = ( raw - near ) % 65536; if ( d > 32768 ) d -= 65536; else if ( d < - 32768 ) d += 65536; return near + d; };

// how often we send: 20 a second with someone close, less in a crowd (one room has one thread), a trickle alone.
// d: metres to the nearest other, crowd: how many are close, level: the limit guard, still: we stand
export const CLOSE = 300, NEARISH = 1000;
export function sendHz( d, crowd, level, still ) {

	if ( ! ( d < NEARISH ) ) return 0.2;
	const hz = d < CLOSE ? ( crowd > 40 ? 6 : crowd > 16 ? 10 : 20 ) : 5;
	return Math.min( hz, still ? 2 : 99, level >= 1 ? 8 : 99 );

}

// ---------- another car, run on to now ----------
const FULL = 0.3, TAIL = 0.2;      // s: run on in full this far, then easing out over another TAIL (a lost connection)
const SNAP = 12;                   // m: a miss over this is a jump, not something to glide over
const W = 9;                       // 1/s: the pull that takes a miss out (critically damped: about 0.3 s, no overshoot)
const AMAX = 14;                   // m/s2: no car brakes or corners harder for long
const _p = new Vector3(), _v = new Vector3(), _q = new Quaternion(), _y = new Quaternion(), UP = new Vector3( 0, 1, 0 ), ID = new Quaternion();

export class Remote {

	constructor() {

		this.p = new Vector3(); this.q = new Quaternion();            // what is drawn
		this.e = new Vector3(); this.ev = new Vector3(); this.qe = new Quaternion(); // the miss still to ease out
		this.a = new Vector3(); this.s = null; this.t = 0; this.drawn = false;

	}

	reset() { this.s = null; this.drawn = false; this.e.set( 0, 0, 0 ); this.ev.set( 0, 0, 0 ); this.qe.identity(); this.a.set( 0, 0, 0 ); }

	// where the newest state says the car is at room time T
	run( T, p, v, q ) {

		const s = this.s, age = Math.max( 0, ( T - s.t ) / 1000 );
		const k = age <= FULL ? age : FULL + TAIL * ( 1 - Math.exp( - ( age - FULL ) / TAIL ) );
		// braking takes a car to a stand, never backwards
		const va = s.v.dot( this.a ), stop = va < 0 ? s.v.lengthSq() / - va : Infinity, h = Math.min( k, stop );
		p.copy( s.p ).addScaledVector( s.v, h ).addScaledVector( this.a, h * h / 2 );
		if ( v ) { if ( age > FULL + 2 * TAIL || k > stop ) v.set( 0, 0, 0 ); else v.copy( s.v ).addScaledVector( this.a, h ).multiplyScalar( age <= FULL ? 1 : Math.exp( - ( age - FULL ) / TAIL ) ); }
		if ( q ) q.copy( s.q ).premultiply( _y.setFromAxisAngle( UP, s.w * Math.min( k, 0.25 ) ) );

	}

	// a new state { t (room ms), p, v, q, w (yaw rate, rad/s) }; T: the room's time now; jump: teleported
	push( s, T, jump ) {

		const o = this.s;
		if ( o && s.t <= o.t && ! jump ) return false;
		const was = this.drawn && o && ! jump;
		if ( was ) { this.run( T, _p, _v, _q ); this.e.add( _p ); this.ev.add( _v ); this.qe.multiply( _q ); }
		// acceleration from the last two velocities (cornering, braking and slides alike), lightly smoothed
		const dt = o ? ( s.t - o.t ) / 1000 : 0;
		if ( was && dt > 0.02 && dt < 0.4 ) this.a.multiplyScalar( 0.35 ).addScaledVector( _p.copy( s.v ).sub( o.v ), 0.65 / dt ).clampLength( 0, AMAX ); else this.a.set( 0, 0, 0 );
		this.s = s;
		if ( ! was ) { this.e.set( 0, 0, 0 ); this.ev.set( 0, 0, 0 ); this.qe.identity(); return true; }
		this.run( T, _p, _v, _q );
		this.e.sub( _p ); this.ev.sub( _v ); this.qe.multiply( _q.invert() );
		if ( this.e.length() > SNAP ) { this.e.set( 0, 0, 0 ); this.ev.set( 0, 0, 0 ); this.qe.identity(); }
		return true;

	}

	// the drawn pose at room time T, dt seconds after the last one
	pose( T, dt ) {

		if ( ! this.s ) return false;
		this.run( T, this.p, null, this.q );
		// the miss: a critically damped spring to nought, exact for any frame time
		const k = Math.exp( - W * dt );
		_v.copy( this.ev ).addScaledVector( this.e, W );
		this.e.addScaledVector( _v, dt ).multiplyScalar( k );
		this.ev.addScaledVector( _v, - W * dt ).multiplyScalar( k );
		this.qe.slerp( ID, 1 - Math.exp( - 10 * dt ) );
		this.p.add( this.e ); this.q.premultiply( this.qe );
		this.drawn = true;
		return true;

	}

}
