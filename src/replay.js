// Replay, step 1 (19 Dec 2026): the last 25 seconds of driving, played back with three cameras and slow motion, framed for a
// phone (9:16) or a wide screen (16:9) with the game's mark and a link drawn into the picture itself. Scope and the council's
// decision: project doc claude/replay-skoop.md. Nothing is encoded here: the framed view is what a phone's own screen
// recording takes. The recording is car transforms (the ghosts' way), never inputs: the physics is not the same on two devices.
import * as THREE from 'three';

// 25 s: the offer stays up to 18.5 s after a big moment, and the film opens 5 s before the moment
export const REPLAY_SECS = 25, REPLAY_HZ = 30;
const N = REPLAY_SECS * REPLAY_HZ, F = 20; // fields a sample: t, pos 3, quat 4, steer, rpm, speed, throttle, slide, len 4, front / rear wheel speed (rad/s, the sample's mean), smoke
export const REPLAY_CAMS = [ 'chase', 'low', 'side', 'tv', 'track', 'phone', 'free' ], REPLAY_RATES = [ 1, 0.5, 0.25 ], REPLAY_FRAMES = [ 'full', 'tall', 'wide' ];

// ---- the cut: the clip is the film from `a` to `b`, never shorter than half a second ----
export const CLIP_MIN = 0.5;
// one end of the cut goes to time t (edge 'a' or 'b'). `push`: the end was set where the film stands (a key, the pad) and not
// dragged, so a start set past the old end moves that end out to the film's end (and the other way round) instead of stopping at it
export function clipCut( c, edge, t, t0, t1, push = false ) {

	let { a, b } = c;
	if ( edge === 'a' ) { if ( push && t >= b ) b = t1; a = Math.max( t0, Math.min( b - CLIP_MIN, t ) ); }
	else { if ( push && t <= a ) a = t0; b = Math.min( t1, Math.max( a + CLIP_MIN, t ) ); }
	return { a, b };

}

// ---- the link in the picture: /c/<code> = the place, the heading and the car (36 bits in base 36) ----
export function clipCode( x, z, yaw, carIndex ) {

	const q = v => Math.max( 0, Math.min( 8191, Math.round( ( v + 16384 ) / 4 ) ) );
	const h = ( ( Math.round( yaw / ( Math.PI / 8 ) ) % 16 ) + 16 ) % 16;
	return ( ( ( q( x ) * 8192 + q( z ) ) * 16 + h ) * 64 + Math.max( 0, Math.min( 63, carIndex ) ) ).toString( 36 );

}

export function clipPlace( code ) {

	if ( ! /^[0-9a-z]{1,8}$/.test( code || '' ) ) return null;
	let n = parseInt( code, 36 );
	if ( ! Number.isFinite( n ) || n >= 2 ** 36 ) return null;
	const car = n % 64; n = Math.floor( n / 64 );
	const h = n % 16; n = Math.floor( n / 16 );
	const z = n % 8192, x = Math.floor( n / 8192 );
	return { x: x * 4 - 16384, z: z * 4 - 16384, yaw: h * Math.PI / 8, car };

}

export class ReplayBuffer {

	constructor() {

		this.d = new Float32Array( N * F ); this.n = 0; this.head = 0; // head: the slot the next sample goes to
		this.clock = 0; this.acc = 0; this.car = ''; this.spinF = 0; this.spinR = 0; this.spinT = 0; this.smoke = 0;
		this.marks = []; // highlights: { t, kind }

	}

	clear() { this.n = 0; this.head = 0; this.acc = 0; this.marks.length = 0; this.smoke = 0; }

	// every driven frame; a sample 30 times a second. A car that moved 40 m in one step was put somewhere (a trip, a reset): the
	// film starts again there.
	record( dt, v, carId, throttle, smokeK ) {

		this.clock += dt; this.acc += dt;
		this.spinF += v.wheels[ 0 ].omega * dt; this.spinR += v.wheels[ 2 ].omega * dt; this.spinT += dt;
		if ( smokeK > this.smoke ) this.smoke = smokeK;
		if ( this.acc < 1 / REPLAY_HZ ) return;
		this.acc = Math.min( this.acc - 1 / REPLAY_HZ, 1 / REPLAY_HZ );
		const d = this.d, p = v.vpos, q = v.quat;
		if ( this.n ) { const o = ( ( this.head - 1 + N ) % N ) * F; if ( carId !== this.car || Math.hypot( p.x - d[ o + 1 ], p.y - d[ o + 2 ], p.z - d[ o + 3 ] ) > 40 ) this.clear(); }
		this.car = carId;
		const o = this.head * F;
		d[ o ] = this.clock; d[ o + 1 ] = p.x; d[ o + 2 ] = p.y; d[ o + 3 ] = p.z;
		d[ o + 4 ] = q.x; d[ o + 5 ] = q.y; d[ o + 6 ] = q.z; d[ o + 7 ] = q.w;
		d[ o + 8 ] = v.steer; d[ o + 9 ] = v.rpm; d[ o + 10 ] = v.speed; d[ o + 11 ] = throttle; d[ o + 12 ] = v.slide || 0;
		for ( let i = 0; i < 4; i ++ ) d[ o + 13 + i ] = v.wheels[ i ].len;
		// how fast the wheels turned over this sample (the angle itself would run into millions of radians in a long drive, past what a float keeps)
		d[ o + 17 ] = this.spinF / Math.max( 1e-3, this.spinT ); d[ o + 18 ] = this.spinR / Math.max( 1e-3, this.spinT ); d[ o + 19 ] = this.smoke;
		this.smoke = 0; this.spinF = this.spinR = this.spinT = 0;
		this.head = ( this.head + 1 ) % N; if ( this.n < N ) this.n ++;
		while ( this.n > 2 && d[ this.slot( 0 ) ] < this.clock - REPLAY_SECS ) this.n --; // (a slow device samples less often: still 25 s, not 750 samples)

	}

	mark( kind, back = 0 ) { this.marks.push( { t: this.clock - back, kind } ); if ( this.marks.length > 8 ) this.marks.shift(); }
	slot( i ) { return ( ( this.head - this.n + i + N ) % N ) * F; } // i: 0 = the oldest sample kept
	get t0() { return this.n ? this.d[ this.slot( 0 ) ] : 0; }
	get t1() { return this.n ? this.d[ this.slot( this.n - 1 ) ] : 0; }
	get secs() { return this.t1 - this.t0; }

	// the car at time t (between the two samples either side), into `out`
	at( t, out ) {

		const d = this.d, n = this.n;
		if ( ! n ) return null;
		let lo = 0, hi = n - 1;
		while ( hi - lo > 1 ) { const m = ( lo + hi ) >> 1; if ( d[ this.slot( m ) ] <= t ) lo = m; else hi = m; }
		const a = this.slot( lo ), b = this.slot( hi ), ta = d[ a ], tb = d[ b ];
		const k = tb > ta ? Math.max( 0, Math.min( 1, ( t - ta ) / ( tb - ta ) ) ) : 0, L = ( i ) => d[ a + i ] + ( d[ b + i ] - d[ a + i ] ) * k;
		out.pos.set( L( 1 ), L( 2 ), L( 3 ) );
		_qa.set( d[ a + 4 ], d[ a + 5 ], d[ a + 6 ], d[ a + 7 ] ); _qb.set( d[ b + 4 ], d[ b + 5 ], d[ b + 6 ], d[ b + 7 ] );
		out.quat.copy( _qa ).slerp( _qb, k );
		out.steer = L( 8 ); out.rpm = L( 9 ); out.speed = L( 10 ); out.throttle = L( 11 ); out.slide = L( 12 );
		for ( let i = 0; i < 4; i ++ ) out.len[ i ] = L( 13 + i );
		out.omF = L( 17 ); out.omR = L( 18 ); out.smoke = Math.max( d[ a + 19 ], d[ b + 19 ] );
		out.vel.set( d[ b + 1 ] - d[ a + 1 ], d[ b + 2 ] - d[ a + 2 ], d[ b + 3 ] - d[ a + 3 ] ).divideScalar( Math.max( 1e-3, tb - ta ) );
		return out;

	}

}

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
// what replayCamera keeps between frames (main.js adds the free camera's angles)
const stand = () => ( { pos: new THREE.Vector3(), set: false, side: 1, blind: 0, fov: 0, age: 0, far: 90 } );
export const replayRig = () => ( { side: 1, dir: new THREE.Vector3(), look: new THREE.Vector3(), cut: true, orb: { yaw: 0, pitch: 0.18, dist: 8 }, tv: stand(), track: stand(), phone: stand(),
	hand: { t: 0, k: 0, roll: 0, wide: false, fov: 40, pos: new THREE.Vector3(), aim: new THREE.Vector3(), q: new THREE.Quaternion(), quat: new THREE.Quaternion(), held: new THREE.Quaternion() } } );
export const replayState = () => ( { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), vel: new THREE.Vector3(), len: [ 0, 0, 0, 0 ], steer: 0, rpm: 900, speed: 0, throttle: 0, slide: 0, omF: 0, omR: 0, smoke: 0 } );

// ---- the three cameras: all ride with the car, none further than 8 m from it (what the car drove past is loaded; the
// rest of the city may not be, and a free camera would film that) ----
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _s = new THREE.Vector3(), _want = new THREE.Vector3(), _look = new THREE.Vector3();
// How far a wheel turns on screen in a second. At full speed it is the wheel's own speed. In slow motion it is that speed
// slowed with the film, and held under 30 rad/s: past that a five-spoke rim turns more than half a spoke gap a frame at
// 60 frames a second and reads as a blur or as turning backwards, and the point of slow motion is to see the rim go round.
export const wheelRate = ( omega, rate ) => rate >= 1 ? omega : Math.max( - 30, Math.min( 30, omega * rate ) );

const TV_HOLD = 1.2; // seconds a standing camera stays where it is, whatever happens
// The cameras that stand at the roadside. lead: seconds ahead of the car the place is taken; off, fwd: metres beside the car's
// line and along it, tried in this order; h: above the ground; pass: how far past it the car goes before the next place;
// keep: on a cut a place nearer than this is kept; blind: seconds a house may stand between; at: film times (of lead) the
// place should see the car at.
const STANDS = {
	// "Tele": as in a broadcast from a street
	tv: { lead: 1.8, off: [ 9, 6, 13 ], fwd: [ 6, 0, 14 ], h: 2.4, pass: 45, keep: 60, blind: 0.33, at: [ 0, 1 ] },
	// "Rajal" (Martin, 22 Dec 2026): the camera at a race track's edge, a long shot from far off, by, and away
	track: { lead: 3.2, off: [ 13, 9, 18, 6 ], fwd: [ 0, 12, - 10 ], h: 3, pass: 110, keep: 120, blind: 0.6, at: [ 0, 0.5, 1, 1.5 ] },
	// "Telefon" (Martin, 22 Dec 2026): a bystander films with a phone, seen through his eyes (the figure and the phone: filmer.js)
	phone: { lead: 1.8, off: [ 7, 5.5, 9 ], fwd: [ 4, 0, 10 ], h: 1.68, pass: 50, keep: 60, blind: 0.5, at: [ 0, 1 ] },
};
const _q = Array.from( { length: 4 }, () => new THREE.Vector3() );
// Is there a free line between the car (at `from`) and a place? The world's ray only looks at the houses round its start, so a
// long line is looked along from both ends.
function sees( ray, from, to ) {

	if ( ! ray ) return true;
	_o.copy( from ); _o.y += 1; _d.subVectors( to, _o ); const l = _d.length(); _d.divideScalar( l || 1 );
	let h = ray( _o, _d, l ); if ( h && h.distance < l - 0.5 ) return false;
	if ( l < 60 ) return true;
	h = ray( _o.copy( to ), _d.negate(), l ); return ! h || h.distance > l - 1.5;

}

// A standing camera's place (T.pos), a new one when it is time; gives how far the car is from it. A new place comes when the car
// has gone `pass` metres past, when a house has been between for `blind` seconds, or on a cut that leaves this one far off.
// A place is kept for TV_HOLD at least, and "too far" is measured from how far off it was when taken: it stands seconds ahead,
// which is past 90 m from about 170 km/h, and the camera changed sides every frame (a doubled car; Martin, 22 Dec 2026).
function standAt( T, O, st, ground, R, dt, ray, film ) {

	const p = st.pos, still = dt >= 1; // a film that stands is given dt 1 (the cameras snap): no time goes by for the camera's place
	const d = Math.hypot( T.pos.x - p.x, T.pos.z - p.z ), away = ( T.pos.x - p.x ) * st.vel.x + ( T.pos.z - p.z ) * st.vel.z < 0;
	const leafy = R.trees || ( () => false ); // (main.js: is there a crown between the two? the ray knows only houses)
	if ( ! still ) { T.age += dt; T.blind = T.set && ( ! sees( ray, p, T.pos ) || leafy( p, T.pos ) ) ? T.blind + dt : 0; }
	if ( T.set && ! ( R.cut ? d > O.keep || ! sees( ray, p, T.pos ) : ! still && T.age > TV_HOLD && ( d > O.pass && away || d > T.far || T.blind > O.blind ) ) ) return d;
	// where the car will be (film: the car that many seconds on in the film; one state is reused, so the places are copied out)
	O.at.forEach( ( k, i ) => { if ( k ) _q[ i ].copy( ( film ? film( k * O.lead ) : st ).pos ); else _q[ i ].copy( p ); } );
	const a = film ? film( O.lead ) : st, q = a.pos; let best = null, bestK = - 1, side0 = T.side;
	const g0 = ground( q.x, q.z, q.y + 3 ); // the ground under the car, not the car: in a high jump no place was within 5 m of it
	_f.copy( a.vel ); _f.y = 0; if ( _f.lengthSq() < 1 ) _f.set( 0, 0, 1 ).applyQuaternion( a.quat ), _f.y = 0; _f.normalize(); _s.set( _f.z, 0, - _f.x );
	for ( const side of [ side0, - side0 ] ) for ( const off of O.off ) for ( const fwd of O.fwd ) {

		if ( bestK >= 1 ) break;
		_want.copy( q ).addScaledVector( _s, off * side ).addScaledVector( _f, fwd );
		const gy = ground( _want.x, _want.z, q.y + 3 ); if ( Math.abs( gy - g0 ) > 5 ) continue;
		_want.y = gy + O.h;
		let k = 0; O.at.forEach( ( _, i ) => { if ( sees( ray, _q[ i ], _want ) ) k += leafy( _q[ i ], _want ) ? 0.3 : 1; } ); k /= O.at.length;
		if ( k > bestK ) { bestK = k; best = _look.copy( _want ); T.side = side; }

	}
	// nowhere level (a cliff, a quarry's edge): beside the car, at its height
	if ( ! best ) { best = _look.copy( p ).addScaledVector( _s, 9 * T.side ); best.y = Math.max( p.y + 1, ground( best.x, best.z, p.y + 3 ) + O.h ); }
	T.pos.copy( best ); T.set = true; T.blind = T.age = T.fov = 0; T.side = - T.side; R.cut = true; // (the next one from the other side of the road)
	const n = Math.hypot( T.pos.x - p.x, T.pos.z - p.z ); T.far = Math.max( 90, n + 20 );
	return n;

}

// The bystander's eyes and his phone. The head turns with the car and holds it above the middle of the view, over the phone's
// top edge; the phone comes a little behind the head, its back aimed at the car, never quite still. H (R.hand): where the
// phone is and how it is turned (a camera's frame: -z the way it films, +y its long side), roll 0 upright .. 1 on its side,
// fov the film's along the long side. dt 0: the film stands, and so do the hands.
const _p = new THREE.Vector3(), _e = new THREE.Euler(), _rq = new THREE.Quaternion(), _lm = new THREE.Matrix4(), _UP = new THREE.Vector3( 0, 1, 0 ), _Z = new THREE.Vector3( 0, 0, 1 );
const shake = ( t, a, b, c ) => ( Math.sin( t * a ) + Math.sin( t * b + 1.7 ) * 0.7 + Math.sin( t * c + 4.1 ) * 0.4 ) / 2.1;
export const PHONE_FOV = 68; // the phone's lens at 1x, along the long side
function phoneView( camera, st, R, dt, tall, d ) {

	const H = R.hand, cut = R.cut;
	H.t += dt; const t = H.t;
	const v = Math.hypot( st.vel.x, st.vel.z ), near = Math.min( 1, v / Math.max( 5, d ) / 3 ); // a car going by close and fast: he swings round, less steady
	camera.position.x += shake( t, 0.9, 1.7, 2.9 ) * 0.012; camera.position.y += shake( t, 1.3, 2.2, 3.7 ) * 0.008; camera.position.z += shake( t, 1.1, 1.9, 3.1 ) * 0.012;
	camera.lookAt( R.look ); camera.rotateX( - 0.12 );
	camera.rotateX( shake( t, 1.2, 2.7, 5.1 ) * 0.004 * ( 1 + near * 2 ) ); camera.rotateZ( shake( t, 0.7, 1.6, 3.3 ) * 0.008 );
	const fov = tall ? 62 : 50; if ( camera.fov !== fov ) { camera.fov = fov; camera.updateProjectionMatrix(); }
	// upright or on its side: turned in the hands in a third of a second
	const to = H.wide ? 1 : 0; H.k = cut || Math.abs( to - H.k ) < 0.01 ? to : H.k + Math.sign( to - H.k ) * Math.min( Math.abs( to - H.k ), ( dt || 1 / 60 ) * 3.2 );
	H.roll = H.k * H.k * ( 3 - 2 * H.k );
	// the arms follow the head, a little late
	if ( cut ) H.q.copy( camera.quaternion ); else if ( dt ) H.q.slerp( camera.quaternion, Math.min( 1, dt * 14 ) );
	{ const a = H.q.angleTo( camera.quaternion ); if ( a > 0.09 ) H.q.slerp( camera.quaternion, 1 - 0.09 / a ); }
	H.pos.set( shake( t, 1.5, 2.6, 4.3 ) * 0.003, - 0.045 + 0.012 * H.roll + shake( t, 1.8, 3.1, 4.9 ) * 0.003, ( tall ? - 0.34 : - 0.27 ) + 0.01 * H.roll ).applyQuaternion( H.q ).add( camera.position );
	// the phone's back to the car
	_p.set( st.pos.x, st.pos.y + 0.45, st.pos.z ); if ( cut ) H.aim.copy( _p ); else H.aim.lerp( _p, Math.min( 1, dt * 14 ) );
	_d.subVectors( H.aim, _p ); { const l = _d.length(), m = Math.min( 2, 0.4 + d * 0.06 ); if ( l > m ) H.aim.copy( _p ).addScaledVector( _d, m / l ); }
	_lm.lookAt( H.pos, H.aim, _UP ); H.quat.setFromRotationMatrix( _lm );
	const s = 0.006 * ( 1 + near * 2.5 ) * Math.min( 1, H.fov / 40 + 0.25 );
	H.quat.multiply( _rq.setFromEuler( _e.set( shake( t, 2.1, 4.7, 8.3 ) * s, shake( t, 1.7, 3.9, 7.1 ) * s, shake( t, 0.8, 1.9, 3.7 ) * 0.02 ) ) );
	H.held.copy( H.quat ); // the hands' frame: the phone's without the turn onto its side
	H.quat.multiply( _rq.setFromAxisAngle( _Z, H.roll * Math.PI / 2 ) );
	// he zooms in on a far car and out as it comes, as far as a phone goes
	const want = Math.max( 13, Math.min( PHONE_FOV, 2 * Math.atan( ( 6.4 - 1.6 * H.roll ) / Math.max( 3, d ) ) * 57.3 ) );
	H.fov += ( want - H.fov ) * ( cut ? 1 : Math.min( 1, dt * ( want > H.fov ? 6 : 2 ) ) );

}

// `film( s )`: the car s seconds later in the film (a standing camera is put where the car is going)
export function replayCamera( camera, mode, st, ground, R, dt, tall, ray, film ) {

	_f.set( 0, 0, 1 ).applyQuaternion( st.quat ); _f.y = 0; if ( _f.lengthSq() < 1e-4 ) _f.set( 0, 0, 1 ); _f.normalize();
	_s.set( _f.z, 0, - _f.x );
	const p = st.pos, k = tall ? 1.18 : 1; // a tall frame is narrow: a little further back
	const near = mode === 'phone' ? 0.06 : 0.3; // (his own hands are a forearm from the eye)
	if ( camera.near !== near ) { camera.near = near; camera.updateProjectionMatrix(); }
	if ( mode === 'free' ) {

		// the photo mode's camera: round the car where the player turns it (mouse, finger, the right stick), never further than 30 m
		const O = R.orb, c = Math.cos( O.pitch );
		_want.set( p.x + Math.sin( O.yaw ) * c * O.dist, p.y + 0.5 + Math.sin( O.pitch ) * O.dist, p.z + Math.cos( O.yaw ) * c * O.dist );
		const gy = ground( _want.x, _want.z, p.y + 3 ) + 0.25; if ( _want.y < gy ) _want.y = gy;
		camera.position.copy( _want ); R.look.set( p.x, p.y + 0.35, p.z ); camera.lookAt( R.look ); R.cut = false;
		if ( camera.fov !== 44 ) { camera.fov = 44; camera.updateProjectionMatrix(); }
		return;

	}
	if ( STANDS[ mode ] ) {

		// somebody stands at the roadside: still, turning with the car
		const O = STANDS[ mode ], T = R[ mode ], still = dt >= 1, d = standAt( T, O, st, ground, R, dt, ray, film );
		camera.position.copy( T.pos );
		_look.set( p.x, p.y + 0.5, p.z ); if ( R.cut ) R.look.copy( _look ); else R.look.lerp( _look, Math.min( 1, dt * 12 ) ); // a hand on the pan handle: a little behind a fast car
		_d.subVectors( R.look, _look ); if ( _d.lengthSq() > 6.25 ) R.look.copy( _look ).addScaledVector( _d.normalize(), 2.5 ); // but never more than 2.5 m: a car at 300 km/h left the picture
		if ( mode === 'phone' ) phoneView( camera, st, R, still ? 0 : dt, tall, d );
		else {

			camera.lookAt( R.look );
			let fov;
			if ( mode === 'track' ) {

				// the lens keeps the car about the same size: long when it is far, opening as it comes, wide as it goes by, long again
				// behind it. The hand on the zoom opens quickly (the car must stay in) and closes slowly.
				const half = ( 2.9 + 2.3 * THREE.MathUtils.smoothstep( 40 - d, 0, 25 ) ) * ( tall ? 1.5 : 1 );
				fov = Math.max( 2.2, Math.min( tall ? 72 : 54, 2 * Math.atan( half / Math.max( 4, d ) ) * 57.3 ) );
				T.fov += ( fov - T.fov ) * ( T.fov ? Math.min( 1, dt * ( fov > T.fov ? 9 : 3 ) ) : 1 );

			} else {

				fov = Math.max( 9, Math.min( 46, 2 * Math.atan( ( tall ? 3.4 : 5.2 ) / Math.max( 4, d ) ) * 57.3 * ( tall ? 16 / 9 : 1 ) ) );
				T.fov += ( fov - T.fov ) * ( T.fov ? Math.min( 1, dt * 3 ) : 1 );

			}
			if ( Math.abs( camera.fov - T.fov ) > 0.01 ) { camera.fov = T.fov; camera.updateProjectionMatrix(); }

		}
		R.cut = false;
		return;

	}
	if ( mode === 'low' ) { _want.copy( p ).addScaledVector( _f, - 4.6 * k ).addScaledVector( _s, 1.7 * R.side ); _want.y = p.y + 0.42; _look.copy( p ).addScaledVector( _f, 2.2 ); _look.y = p.y + 0.5; }
	else if ( mode === 'side' ) {

		// on a cut: the side that has room (a wall on the left: film from the right)
		if ( R.cut && ray ) { _o.copy( p ); _o.y += 1; const free = s => { _d.copy( _s ).multiplyScalar( s ); const h = ray( _o, _d, 9 ); return h ? h.distance : 9; }; R.side = free( R.side ) >= free( - R.side ) - 0.5 ? R.side : - R.side; }
		_want.copy( p ).addScaledVector( _s, ( tall ? 12.5 : 7.4 ) * R.side ); _want.y = p.y + 1.15; _look.copy( p ); _look.y = p.y + 0.45; // (a tall frame shows 6 m across at this distance: the whole car, in the middle)

	}
	else {

		// chase: behind the way the car travels, not the way it points, so a slide shows as a slide
		const sp = Math.hypot( st.vel.x, st.vel.z );
		if ( sp > 3 ) { const a = Math.min( 1, dt * 5 ); R.dir.x += ( st.vel.x / sp - R.dir.x ) * a; R.dir.z += ( st.vel.z / sp - R.dir.z ) * a; }
		const l = Math.hypot( R.dir.x, R.dir.z ) || 1;
		_want.set( p.x - R.dir.x / l * 7 * k, p.y + 2.1, p.z - R.dir.z / l * 7 * k ); _look.copy( p ); _look.y = p.y + 0.7;

	}
	// a building between the car and the camera pulls the camera in front of it
	if ( ray ) {

		_o.copy( p ); _o.y += 0.9; _d.subVectors( _want, _o ); const full = _d.length(); _d.divideScalar( full || 1 );
		const h = ray( _o, _d, full + 0.6 );
		if ( h && h.distance < full + 0.5 ) _want.copy( _o ).addScaledVector( _d, Math.max( 1.6, h.distance - 0.6 ) );

	}
	const gy = ground( _want.x, _want.z, p.y + 3 ) + 0.3;
	if ( _want.y < gy ) _want.y = gy;
	if ( R.cut ) { camera.position.copy( _want ); R.look.copy( _look ); R.cut = false; }
	// only the chase camera trails; the two fixed to the car ride with it exactly, and every camera looks at the car itself
	// (a look that trailed was 2 m behind at 110 km/h: the side camera showed the tail and an empty road)
	else { if ( mode === 'chase' ) camera.position.lerp( _want, Math.min( 1, dt * 9 ) ); else camera.position.copy( _want ); R.look.copy( _look ); }
	camera.lookAt( R.look );
	const fov = tall ? 58 : mode === 'low' ? 52 : 46;
	if ( camera.fov !== fov ) { camera.fov = fov; camera.updateProjectionMatrix(); }

}

// ---- the mark in the picture: the game's name and the clip's link, a quad over the finished frame ----
export class ReplayMark {

	constructor() {

		this.cv = document.createElement( 'canvas' ); this.cv.width = 1024; this.cv.height = 160;
		this.tex = new THREE.CanvasTexture( this.cv ); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
		this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera( 0, 1, 1, 0, - 1, 1 );
		this.quad = new THREE.Mesh( new THREE.PlaneGeometry( 1, 1 ), new THREE.MeshBasicMaterial( { map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false } ) );
		this.quad.frustumCulled = false; this.scene.add( this.quad ); this.text = '';

	}

	set( link ) {

		if ( link === this.text ) return;
		this.text = link;
		const c = this.cv.getContext( '2d' ), W = this.cv.width, H = this.cv.height;
		c.clearRect( 0, 0, W, H );
		c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
		const draw = ( txt, font, x, y, fill, sp ) => { c.font = font; try { c.letterSpacing = sp; } catch { /* older Safari */ } c.lineWidth = 8; c.strokeStyle = 'rgba(8,10,14,.62)'; c.strokeText( txt, x, y ); c.fillStyle = fill; c.fillText( txt, x, y ); };
		draw( 'TALLINN RACING', "700 78px 'Barlow Condensed', 'Arial Narrow', sans-serif", 12, 78, '#fff', '6px' );
		draw( link, "600 50px 'Barlow Condensed', 'Arial Narrow', sans-serif", 14, 142, '#ffd23c', '3px' );
		this.tex.needsUpdate = true;

	}

	// w, h: the frame in CSS pixels. Bottom left, a third of a tall frame's width, a fifth of a wide one's.
	draw( renderer, w, h ) {

		const tall = h > w, mw = Math.min( w * ( tall ? 0.62 : 0.3 ), 460 ), mh = mw * this.cv.height / this.cv.width, pad = Math.max( 10, w * 0.03 );
		this.cam.right = w; this.cam.top = h; this.cam.updateProjectionMatrix();
		this.quad.scale.set( mw, mh, 1 ); this.quad.position.set( pad + mw / 2, pad + mh / 2 + ( tall ? h * 0.06 : 0 ), 0 ); // (a tall clip's bottom edge is under the app's own captions)
		const ac = renderer.autoClear; renderer.autoClear = false;
		renderer.setRenderTarget( null ); renderer.setViewport( 0, 0, w, h );
		renderer.render( this.scene, this.cam );
		renderer.autoClear = ac;

	}

}

// the frame inside the window: [ w, h ] for 'full' | 'tall' (9:16) | 'wide' (16:9)
export function frameSize( kind, W, H ) {

	if ( kind === 'tall' ) { const h = Math.min( H, W * 16 / 9 ); return [ Math.round( h * 9 / 16 ), Math.round( h ) ]; }
	if ( kind === 'wide' ) { const w = Math.min( W, H * 16 / 9 ); return [ Math.round( w ), Math.round( w * 9 / 16 ) ]; }
	return [ W, H ];

}
