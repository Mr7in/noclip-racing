// Replay, step 1 (19 Dec 2026): the last 20 seconds of driving, played back with three cameras and slow motion, framed for a
// phone (9:16) or a wide screen (16:9) with the game's mark and a link drawn into the picture itself. Scope and the council's
// decision: project doc claude/replay-skoop.md. Nothing is encoded here: the framed view is what a phone's own screen
// recording takes. The recording is car transforms (the ghosts' way), never inputs: the physics is not the same on two devices.
import * as THREE from 'three';

export const REPLAY_SECS = 20, REPLAY_HZ = 30;
const N = REPLAY_SECS * REPLAY_HZ, F = 20; // fields a sample: t, pos 3, quat 4, steer, rpm, speed, throttle, slide, len 4, spin front / rear, smoke
export const REPLAY_CAMS = [ 'chase', 'low', 'side' ], REPLAY_RATES = [ 1, 0.5, 0.25 ], REPLAY_FRAMES = [ 'full', 'tall', 'wide' ];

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
		this.clock = 0; this.acc = 0; this.car = ''; this.spinF = 0; this.spinR = 0; this.smoke = 0;
		this.marks = []; // highlights: { t, kind }

	}

	clear() { this.n = 0; this.head = 0; this.acc = 0; this.marks.length = 0; this.smoke = 0; }

	// every driven frame; a sample 30 times a second. A car that moved 40 m in one step was put somewhere (a trip, a reset): the
	// film starts again there.
	record( dt, v, carId, throttle, smokeK ) {

		this.clock += dt; this.acc += dt;
		this.spinF += v.wheels[ 0 ].omega * dt; this.spinR += v.wheels[ 2 ].omega * dt;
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
		d[ o + 17 ] = this.spinF; d[ o + 18 ] = this.spinR; d[ o + 19 ] = this.smoke;
		this.smoke = 0;
		this.head = ( this.head + 1 ) % N; if ( this.n < N ) this.n ++;
		while ( this.n > 2 && d[ this.slot( 0 ) ] < this.clock - REPLAY_SECS ) this.n --; // (a slow device samples less often: still 20 s, not 600 samples)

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
		out.spinF = L( 17 ); out.spinR = L( 18 ); out.smoke = Math.max( d[ a + 19 ], d[ b + 19 ] );
		out.vel.set( d[ b + 1 ] - d[ a + 1 ], d[ b + 2 ] - d[ a + 2 ], d[ b + 3 ] - d[ a + 3 ] ).divideScalar( Math.max( 1e-3, tb - ta ) );
		return out;

	}

}

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
export const replayState = () => ( { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), vel: new THREE.Vector3(), len: [ 0, 0, 0, 0 ], steer: 0, rpm: 900, speed: 0, throttle: 0, slide: 0, spinF: 0, spinR: 0, smoke: 0 } );

// ---- the three cameras: all ride with the car, none further than 8 m from it (what the car drove past is loaded; the
// rest of the city may not be, and a free camera would film that) ----
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _s = new THREE.Vector3(), _want = new THREE.Vector3(), _look = new THREE.Vector3();
export function replayCamera( camera, mode, st, ground, R, dt, tall, ray ) {

	_f.set( 0, 0, 1 ).applyQuaternion( st.quat ); _f.y = 0; if ( _f.lengthSq() < 1e-4 ) _f.set( 0, 0, 1 ); _f.normalize();
	_s.set( _f.z, 0, - _f.x );
	const p = st.pos, k = tall ? 1.18 : 1; // a tall frame is narrow: a little further back
	if ( mode === 'low' ) { _want.copy( p ).addScaledVector( _f, - 4.6 * k ).addScaledVector( _s, 1.7 * R.side ); _want.y = p.y + 0.42; _look.copy( p ).addScaledVector( _f, 2.2 ); _look.y = p.y + 0.5; }
	else if ( mode === 'side' ) {

		// on a cut: the side that has room (a wall on the left: film from the right)
		if ( R.cut && ray ) { _o.copy( p ); _o.y += 1; const free = s => { _d.copy( _s ).multiplyScalar( s ); const h = ray( _o, _d, 9 ); return h ? h.distance : 9; }; R.side = free( R.side ) >= free( - R.side ) - 0.5 ? R.side : - R.side; }
		_want.copy( p ).addScaledVector( _s, 7.4 * k * R.side ).addScaledVector( _f, 1.2 ); _want.y = p.y + 1.15; _look.copy( p ); _look.y = p.y + 0.45;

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
	else { const a = mode === 'chase' ? Math.min( 1, dt * 9 ) : Math.min( 1, dt * 14 ); camera.position.lerp( _want, a ); R.look.lerp( _look, Math.min( 1, dt * 16 ) ); }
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
