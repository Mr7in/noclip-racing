// The drone in the scene: its model, its camera, its buzz and its screen (#drone). The flight itself is src/drone-core.js.
// Notes: .claude/rules/drone.md
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as C from './drone-core.js';
import { staggerAdds } from './reveal.js';

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _l = new THREE.Vector3(), _a = [ 0, 0, 1 ];

// A small quadcopter, 0.62 m across so it reads in the sky over the car: two draws (the body, the four rotor discs)
function build() {

	const parts = [], paint = ( g, r, gr, b ) => { const n = g.attributes.position.count, c = new Float32Array( n * 3 ); for ( let i = 0; i < n; i ++ ) { c[ i * 3 ] = r; c[ i * 3 + 1 ] = gr; c[ i * 3 + 2 ] = b; } g.setAttribute( 'color', new THREE.BufferAttribute( c, 3 ) ); parts.push( g ); };
	paint( new THREE.BoxGeometry( 0.2, 0.075, 0.3 ), 0.16, 0.17, 0.19 ); // the body
	paint( new THREE.BoxGeometry( 0.13, 0.03, 0.2 ).translate( 0, 0.05, - 0.02 ), 0.1, 0.1, 0.11 ); // the battery on its back
	for ( const [ sx, sz ] of [ [ 1, 1 ], [ - 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ] ) {

		const arm = new THREE.BoxGeometry( 0.3, 0.022, 0.035 ); arm.rotateY( - Math.atan2( sz, sx ) ); arm.translate( sx * 0.16, 0.01, sz * 0.16 ); paint( arm, 0.13, 0.13, 0.15 );
		paint( new THREE.CylinderGeometry( 0.028, 0.028, 0.06, 10 ).translate( sx * 0.26, 0.03, sz * 0.26 ), 0.3, 0.3, 0.32 ); // the motor
		paint( new THREE.BoxGeometry( 0.014, 0.09, 0.014 ).translate( sx * 0.26, - 0.045, sz * 0.26 ), 0.12, 0.12, 0.13 ); // its leg

	}

	paint( new THREE.SphereGeometry( 0.045, 10, 8 ).translate( 0, - 0.055, 0.14 ), 0.05, 0.05, 0.06 ); // the camera in its gimbal
	paint( new THREE.BoxGeometry( 0.03, 0.02, 0.012 ).translate( 0.06, 0.0, 0.152 ), 0.2, 1.6, 0.4 ); // green lamps at the front
	paint( new THREE.BoxGeometry( 0.03, 0.02, 0.012 ).translate( - 0.06, 0.0, 0.152 ), 0.2, 1.6, 0.4 );
	paint( new THREE.BoxGeometry( 0.05, 0.02, 0.012 ).translate( 0, 0.0, - 0.152 ), 1.8, 0.15, 0.1 ); // red at the back
	const body = new THREE.Mesh( mergeGeometries( parts.map( g => g.index ? g.toNonIndexed() : g ) ), new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.55, metalness: 0.2, transparent: true } ) );
	const discs = mergeGeometries( [ [ 1, 1 ], [ - 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ].map( ( [ sx, sz ] ) => new THREE.CircleGeometry( 0.15, 20 ).rotateX( - Math.PI / 2 ).translate( sx * 0.26, 0.066, sz * 0.26 ) ) );
	const rot = new THREE.Mesh( discs, new THREE.MeshBasicMaterial( { color: 0x15171a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide } ) );
	const root = new THREE.Group(); root.add( body, rot ); root.visible = false; root.name = 'drone';
	return root;

}

// The rotors by ear (Martin, 23 Dec 2026: more of the propellers, and the motors must tear up when it is given power). Four motors, each a
// saw at its blades' rate and a square an octave up, none quite in tune with the next, so they beat against each other as a real
// quadcopter's do; under them the air the blades throw down (noise in a band that climbs with them). All of it follows `rpm`
// (drone-core.js: 1 holds it in the air, 1.6 at full climb). The static is a hiss of its own.
class Buzz {

	start( ctx, out ) {

		if ( this.g || ! ctx ) return;
		this.ctx = ctx; const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
		this.g = G( 0 ); this.g.connect( out );
		const lp = this.lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 0.6;
		const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 130; lp.connect( hp ).connect( this.g );
		this.m = [ 1, 1.017, 0.985, 1.031 ].map( k => { const a = ctx.createOscillator(), b = ctx.createOscillator(), ga = G( 0.2 ), gb = G( 0.055 ); a.type = 'sawtooth'; b.type = 'square'; a.connect( ga ).connect( lp ); b.connect( gb ).connect( lp ); a.start(); b.start(); return { k, a, b }; } );
		const nb = ctx.createBuffer( 1, ctx.sampleRate, ctx.sampleRate ), d = nb.getChannelData( 0 ); for ( let i = 0; i < d.length; i ++ ) d[ i ] = Math.random() * 2 - 1;
		const loop = () => { const n = ctx.createBufferSource(); n.buffer = nb; n.loop = true; n.start( 0, Math.random() ); return n; };
		this.n = loop(); this.bp = ctx.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.Q.value = 0.8; this.ng = G( 0.2 ); this.n.connect( this.bp ).connect( this.ng ).connect( this.g );
		this.h = loop(); this.hg = G( 0 ); const hh = ctx.createBiquadFilter(); hh.type = 'highpass'; hh.frequency.value = 1200; this.h.connect( hh ).connect( this.hg ).connect( out );

	}

	// rpm: the motors; gain: how loud here; sink: 0..1, coming down through its own wash (the motors hunt); hiss: the static, 0..1
	set( rpm, gain, sink = 0, hiss = 0 ) {

		if ( ! this.g ) return;
		const t = this.ctx.currentTime, f = 176 * Math.max( 0.12, rpm );
		this.m.forEach( ( q, i ) => { const w = f * q.k * ( 1 + 0.004 * Math.sin( t * ( 5 + i * 1.7 ) ) + sink * 0.07 * Math.sin( t * ( 21 + i * 6.3 ) + i * 2 ) ); q.a.frequency.setTargetAtTime( w, t, 0.035 ); q.b.frequency.setTargetAtTime( w * 2.01, t, 0.035 ); } );
		this.lp.frequency.setTargetAtTime( 900 + 1900 * rpm * rpm, t, 0.05 ); this.bp.frequency.setTargetAtTime( 500 + 900 * rpm, t, 0.05 ); this.ng.gain.setTargetAtTime( 0.1 + 0.22 * rpm * rpm, t, 0.06 );
		this.g.gain.setTargetAtTime( gain * Math.min( 1.9, 0.15 + 0.85 * rpm * rpm ) * Math.min( 1, rpm * 3 ), t, 0.05 );
		this.hg.gain.setTargetAtTime( 0.16 * hiss * hiss, t, 0.06 );

	}

	stop() { if ( ! this.g ) return; const t = this.ctx.currentTime, all = [ ...this.m.flatMap( q => [ q.a, q.b ] ), this.n, this.h ], g = this.g, hg = this.hg; g.gain.setTargetAtTime( 0, t, 0.05 ); hg.gain.setTargetAtTime( 0, t, 0.05 ); setTimeout( () => { for ( const x of all ) try { x.stop(); } catch { /* stopped */ } g.disconnect(); hg.disconnect(); }, 400 ); this.g = null; }

	// the shutter: two short clicks
	click() {

		const ctx = this.ctx; if ( ! ctx || ! this.out ) return;
		for ( const at of [ 0, 0.07 ] ) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = at ? 1400 : 2100; g.gain.setValueAtTime( 0.12, ctx.currentTime + at ); g.gain.exponentialRampToValueAtTime( 0.001, ctx.currentTime + at + 0.035 ); o.connect( g ).connect( this.out ); o.start( ctx.currentTime + at ); o.stop( ctx.currentTime + at + 0.05 ); }

	}

	beep( hz = 880, n = 1 ) {

		const ctx = this.ctx; if ( ! ctx || ! this.out ) return;
		for ( let i = 0; i < n; i ++ ) { const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + i * 0.16; o.frequency.value = hz; g.gain.setValueAtTime( 0.07, at ); g.gain.exponentialRampToValueAtTime( 0.001, at + 0.1 ); o.connect( g ).connect( this.out ); o.start( at ); o.stop( at + 0.12 ); }

	}

}

export class Drone {

	// o: { scene, world, el (#drone), store, t (i18n), say( text, ms ) }
	constructor( o ) {

		this.o = o; this.s = C.makeState();
		this.view = false; // the screen shows the drone's picture (false while following: the car's own camera, the drone in the sky)
		this.found = new Set( ( o.store.get( 'drone1', [] ) || [] ).filter( id => C.TARGET_BY.has( id ) ) );
		this.shots = o.store.get( 'drone.n', 0 ) || 0;
		this.root = null; this.buzz = new Buzz(); this.hudT = 0; this.flash = 0; this.spin = 0;
		this.car = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, roof: 0 };
		this.env = { car: this.car, ground: ( x, z, y ) => o.world.ground( x, z, y ), ray: ( ox, oy, oz, dx, dy, dz, far ) => { const h = o.world.raycast( _o.set( ox, oy, oz ), _d.set( dx, dy, dz ), far ); return h ? h.distance : null; } };
		this.inp = { fwd: 0, right: 0, up: 0, yaw: 0, pitch: 0, boost: false, zoom: 0 };

	}

	get on() { return C.flying( this.s ); }
	get mode() { return this.s.mode; }
	get piloting() { return this.s.mode === 'pilot'; }
	get following() { return this.s.mode === 'follow'; }

	setCar( v ) { const c = this.car; c.x = v.vpos.x; c.y = v.vpos.y; c.z = v.vpos.z; c.yaw = v.yaw; c.vx = v.vel.x; c.vy = v.vel.y; c.vz = v.vel.z; }

	launch( vehicle, moving, audio ) {

		this.setCar( vehicle ); this.car.roof = this.o.roof ? this.o.roof() : 0;
		if ( ! C.launch( this.s, this.car, moving ) ) return false;
		if ( ! this.root ) { this.root = staggerAdds( build() ); this.o.scene.add( this.root ); }
		this.root.visible = true; this.view = true;
		if ( audio && audio.ctx ) { this.buzz.out = audio.master; this.buzz.start( audio.ctx, audio.master ); }
		this.hud( true );
		return true;

	}

	follow() { return C.follow( this.s, this.car ); }
	pilot() { const ok = C.pilot( this.s ); if ( ok ) this.view = true; return ok; }
	recall( why ) { this.roofFor = null; return C.recall( this.s, why ); }
	dock() { return C.dock( this.s ); }
	orbit( da, de, k ) { C.orbit( this.s, da, de, k ); }

	// one frame. Returns the events of the step (main.js says them and counts them).
	update( dt, vehicle, cam ) {

		const s = this.s;
		this.setCar( vehicle );
		C.step( s, dt, this.inp, this.env );
		this.inp.yaw = this.inp.pitch = 0; this.inp.zoom = 0;
		const ev = s.ev.splice( 0 );
		if ( ! this.on ) { if ( this.root && this.root.visible ) this.land(); return ev; }
		if ( s.mode === 'home' ) { this.view = false; if ( ! this.roofFor ) { this.roofFor = true; if ( this.o.roof ) this.car.roof = this.o.roof(); } } else this.roofFor = null;
		const R = this.root;
		R.position.set( s.x, s.y, s.z );
		// it leans into the way it flies
		const hd = s.mode === 'follow' ? s.head : s.yaw, rest = s.land === 'rest';
		const fx = Math.sin( hd ), fz = Math.cos( hd );
		// (coming home over a moving car it leans by what it does against the air, and stands level on the roof)
		const lean = rest ? 0 : 1, vf = ( s.vx * fx + s.vz * fz ) * lean, vr = ( - s.vx * fz + s.vz * fx ) * lean;
		R.rotation.set( Math.max( - 0.5, Math.min( 0.5, vf * 0.018 ) ), hd, Math.max( - 0.5, Math.min( 0.5, vr * 0.018 ) ), 'YXZ' );
		R.visible = ! this.view; // its own camera does not see it
		// on the roof the rotors run down, then it is gone within a second, without a sound
		const gone = rest ? Math.max( 0, Math.min( 1, ( s.restT - ( C.REST_SECS - 0.9 ) ) / 0.9 ) ) : 0;
		R.children[ 0 ].material.opacity = 1 - gone; R.children[ 1 ].material.opacity = ( 0.1 + 0.24 * Math.min( 1, s.rpm ) ) * Math.min( 1, s.rpm * 2.5 ) * ( 1 - gone );
		const far = this.view ? 0 : Math.hypot( cam.position.x - s.x, cam.position.y - s.y, cam.position.z - s.z ), stat = this.view ? C.noise( s ) : 0;
		this.buzz.set( s.rpm, this.view ? 0.17 * ( 1 - 0.75 * stat ) : 0.42 / ( 1 + far / 6 ), Math.min( 1, Math.max( 0, - s.vy ) / C.V_UP ), stat );
		this.static( stat );
		for ( const e of ev ) { if ( e === 'low' ) this.buzz.beep( 660, 3 ); else if ( e === 'weak' ) this.buzz.beep( 440, 2 ); else if ( e === 'bump' ) this.buzz.beep( 180, 1 ); }
		if ( ( this.hudT -= dt ) <= 0 ) { this.hudT = 0.1; this.paint(); }
		if ( this.flash > 0 ) { this.flash -= dt; if ( this.flash <= 0 ) this.o.el.classList.remove( 'snap' ); }
		return ev;

	}

	// The static over the drone's picture: grains, torn lines and rolling bars on a small canvas drawn up to the whole screen. It
	// thickens from WEAK on; at the range itself it covers everything (Martin, 23 Dec 2026: "so that one sees nothing at all").
	static( k ) {

		const cv = this.q && this.q.noise; if ( ! cv ) return;
		if ( k <= 0.004 ) { if ( this.nOn ) { cv.style.display = 'none'; this.nOn = false; } return; }
		if ( ! this.nOn ) { cv.style.display = 'block'; this.nOn = true; }
		const now = performance.now(); if ( now - ( this.nT || 0 ) < 40 ) return; this.nT = now; // 25 pictures a second, whatever the game's rate
		const W = cv.width, H = cv.height, c = this.nC || ( this.nC = cv.getContext( '2d' ) ), I = this.nI || ( this.nI = c.createImageData( W, H ) ), D = new Uint32Array( I.data.buffer );
		const bar = ( now * 0.05 ) % ( H * 1.6 ), burst = Math.random() < 0.15 + 0.4 * k ? 0.25 * k : 0; let r = ( Math.random() * 0x7fffffff ) | 1;
		for ( let y = 0, i = 0; y < H; y ++ ) {

			// a line's own share of the static: more in the rolling bar, now and then a whole line torn out
			r ^= r << 13; r ^= r >>> 17; r ^= r << 5;
			const torn = ( r >>> 24 ) / 255 < k * k * 0.5 ? 0.35 : 0, inBar = Math.max( 0, 1 - Math.abs( y - bar ) / 14 ) * 0.4 * Math.min( 1, k * 2 ), p = k >= 0.995 ? 1 : Math.min( 1, k + burst + torn * k + inBar ), lift = inBar * 60;
			for ( let x = 0; x < W; x ++, i ++ ) {

				r ^= r << 13; r ^= r >>> 17; r ^= r << 5;
				const g = Math.min( 255, 14 + ( ( r >>> 8 ) & 255 ) * 0.78 + lift ) | 0, a = p >= 1 ? 255 : ( ( ( r >>> 16 ) & 255 ) / 255 < p ? 255 : 255 * p * 0.55 ) | 0;
				D[ i ] = ( a << 24 ) | ( g << 16 ) | ( g << 8 ) | g;

			}

		}
		c.putImageData( I, 0, 0 );

	}

	land() { this.static( 0 ); this.root.visible = false; this.view = false; this.buzz.stop(); this.hud( false ); }

	// the screen's camera, when the drone's picture is on it
	camera( cam ) {

		const s = this.s;
		C.aim( s, _a );
		cam.position.set( s.x, s.y - 0.06, s.z );
		// a knock shakes the picture for half a second
		if ( s.bump > 0 ) { cam.position.x += ( Math.random() - 0.5 ) * s.bump * 0.3; cam.position.y += ( Math.random() - 0.5 ) * s.bump * 0.3; }
		cam.lookAt( _l.set( s.x + _a[ 0 ], s.y - 0.06 + _a[ 1 ], s.z + _a[ 2 ] ) );
		const fov = s.mode === 'follow' ? Math.min( s.fov, C.FOV0 ) : s.fov;
		if ( cam.fov !== fov ) { cam.fov = fov; cam.updateProjectionMatrix(); }

	}

	// The picture just taken: which landmarks are in it. `clear( T, ty )`: nothing stands between (main.js, a ray through the world).
	// Returns the ones that are new.
	shoot( cam, clear ) {

		const s = this.s, o = this.o;
		this.shots ++; o.store.set( 'drone.n', this.shots );
		this.buzz.click(); o.el.classList.add( 'snap' ); this.flash = 0.22;
		C.aim( s, _a );
		const view = { x: s.x, y: s.y, z: s.z, dir: _a, fov: cam.fov, aspect: cam.aspect }, fresh = [];
		for ( const T of C.TARGETS ) {

			if ( Math.abs( T.x - s.x ) > ( T.far || 480 ) || Math.abs( T.z - s.z ) > ( T.far || 480 ) ) continue;
			const ty = o.world.ground( T.x, T.z, 400 ) + T.h * 0.6;
			if ( ! C.inFrame( view, T, ty ) || ( clear && ! clear( T, ty ) ) ) continue;
			if ( ! this.found.has( T.id ) ) { this.found.add( T.id ); fresh.push( T ); }

		}

		if ( fresh.length ) o.store.set( 'drone1', [ ...this.found ] );
		return fresh;

	}

	merge( ids ) { let n = 0; for ( const id of ids || [] ) if ( C.TARGET_BY.has( id ) && ! this.found.has( id ) ) { this.found.add( id ); n ++; } if ( n ) this.o.store.set( 'drone1', [ ...this.found ] ); return n; }

	// ---------- the screen ----------
	hud( on ) {

		const el = this.o.el;
		if ( on && ! el.firstChild ) {

			const t = this.o.t;
			el.innerHTML = `<i class="dr-c tl"></i><i class="dr-c tr"></i><i class="dr-c bl"></i><i class="dr-c br"></i><i class="dr-x"></i><canvas class="dr-noise" width="320" height="180"></canvas><i class="dr-fl"></i>
<div class="dr-top"><b class="dr-mode"></b><span class="dr-mini"></span><span class="dr-msg"></span></div>
<div class="dr-l"><span class="ui-label">${t( 'Aku' )}</span><b class="dr-batt"></b><i class="dr-bar"><i></i></i></div>
<div class="dr-r"><span class="ui-label">${t( 'Levi' )}</span><b class="dr-dist"></b><i class="dr-sig"><i></i><i></i><i></i><i></i><i></i></i></div>
<div class="dr-b"><span><small>${t( 'Lennukõrgus' )}</small><b class="dr-alt"></b></span><span><small>${t( 'Kiirus' )}</small><b class="dr-v"></b></span><span><small>${t( 'Suum' )}</small><b class="dr-zoom"></b></span><span><small>${t( 'Fotod' )}</small><b class="dr-n"></b></span></div>
<div class="dr-keys"></div>
<div class="dr-pads"><button data-a="follow"></button><button data-a="shot">${t( 'Pilt' )}</button><button data-a="view"></button><button data-a="back">${t( 'Tagasi' )}</button></div>
<div class="dr-stick dr-sl"><i></i></div><div class="dr-ud"><button data-h="up">▲</button><button data-h="down">▼</button></div>`;
			this.q = Object.fromEntries( [ 'mode', 'mini', 'msg', 'batt', 'bar', 'dist', 'sig', 'alt', 'v', 'zoom', 'n', 'keys' ].map( k => [ k, el.querySelector( '.dr-' + k ) ] ) );
			this.q.noise = el.querySelector( '.dr-noise' ); this.q.bF = el.querySelector( '[data-a=follow]' ); this.q.bV = el.querySelector( '[data-a=view]' );

		}

		el.classList.toggle( 'on', on );
		if ( on ) { this.keysFor = ''; this.paint(); }

	}

	say( text, ms = 2600 ) { if ( ! this.q ) return; this.q.msg.textContent = text; this.msgT = performance.now() + ms; }

	paint() {

		const s = this.s, q = this.q, el = this.o.el, t = this.o.t;
		if ( ! q ) return;
		el.dataset.m = s.mode; el.classList.toggle( 'pic', this.view );
		q.mode.textContent = s.mode === 'follow' ? t( 'Järgne mulle' ) : s.mode === 'home' ? t( 'Droon tuleb tagasi' ) : t( 'Droon' );
		const b = Math.round( s.batt * 100 );
		q.batt.textContent = b + ' %'; q.bar.firstChild.style.width = b + '%';
		q.mini.textContent = `${t( 'Aku' )} ${b} % | ${Math.round( s.dist )} m`;
		el.classList.toggle( 'low', s.batt < C.BATT_LOW );
		q.dist.textContent = Math.round( Math.min( s.dist, 999 ) ) + ' / ' + C.RANGE + ' m';
		const bars = Math.ceil( s.sig * 5 - 0.001 );
		[ ...q.sig.children ].forEach( ( i, k ) => i.classList.toggle( 'on', k < bars ) );
		el.classList.toggle( 'weak', s.weak );
		el.classList.toggle( 'lost', this.view && s.dist >= C.RANGE );
		if ( this.view && s.dist >= C.RANGE ) this.say( t( 'Levi kadus. Pööra tagasi!' ), 400 );
		q.alt.textContent = Math.round( s.alt ) + ' m';
		q.v.textContent = Math.round( s.speed * 3.6 ) + ' km/h';
		{ const z = Math.tan( C.FOV0 * Math.PI / 360 ) / Math.tan( s.fov * Math.PI / 360 ); q.zoom.textContent = ( z < 9.95 ? z.toFixed( 1 ) : z.toFixed( 0 ) ).replace( '.', ',' ) + 'x'; }
		q.n.textContent = this.found.size + ' / ' + C.TARGETS.length;
		if ( this.msgT && performance.now() > this.msgT ) { q.msg.textContent = ''; this.msgT = 0; }
		const k = s.mode + ( this.view ? 1 : 0 ) + ( this.padOn ? 'p' : 'k' );
		if ( k !== this.keysFor ) {

			this.keysFor = k;
			const K = this.padOn
				? ( s.mode === 'pilot' ? [ [ 'L', 'lenda' ], [ 'R', 'vaata' ], [ 'RT LT', 'üles alla' ], [ 'LB RB', 'suum' ], [ 'A', 'pilt' ], [ 'X', 'järgne mulle' ], [ 'B', 'tagasi autosse' ] ] : [ [ 'R', 'tiiruta' ], [ 'D-pad ↓', 'pilt' ], [ 'RB', 'vaade' ], [ 'X', 'seistes: juhi ise' ] ] )
				: ( s.mode === 'pilot' ? [ [ 'WASD', 'lenda' ], [ 'Hiir', 'vaata' ], [ 'E Q', 'üles alla' ], [ 'Shift', 'kiiremini' ], [ 'Rullik', 'suum' ], [ 'Enter', 'pilt' ], [ 'F', 'järgne mulle' ], [ 'I', 'pööra üles-alla' ], [ 'T', 'tagasi autosse' ] ] : [ [ 'Parem hiireklahv', 'tiiruta' ], [ 'Rullik', 'kaugus' ], [ 'Enter', 'pilt' ], [ 'F', 'juhi ise' ], [ 'C', 'vaade' ], [ 'T', 'tagasi autosse' ] ] );
			q.keys.innerHTML = s.mode === 'home' ? '' : K.filter( r => this.view || r[ 1 ] !== 'pilt' ).map( ( [ a, b ] ) => `<span><kbd>${a}</kbd>${t( b )}</span>` ).join( '' );
			q.bF.textContent = t( s.mode === 'follow' ? 'Juhi ise' : 'Järgne mulle' );
			el.querySelector( '[data-a=shot]' ).style.display = this.view ? '' : 'none';
			q.bV.textContent = t( this.view ? 'Auto vaade' : 'Drooni vaade' ); q.bV.style.display = s.mode === 'follow' ? '' : 'none';

		}

	}

}
