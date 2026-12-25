// VR trial (26 Dec 2026, Martin's Quest 3): only with ?vr in the address, see .claude/rules/vr.md.
//
// The headset's session has its own frame clock: three.js calls `tick` with the eyes' cameras and target ready. The game's frame runs in it
// as ever; its driving camera is then put at the driver's head (`seat`) and the scene drawn into the headset (`draw`), a second time for the
// other eye. `rig` is the driver's seat in the world, `cam` the head in it.
import * as THREE from 'three';

const M = new THREE.Matrix4(), HEAD = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3( 1, 1, 1 );
const UP = new THREE.Vector3( 0, 1, 0 ), BACK = new THREE.Quaternion().setFromAxisAngle( UP, Math.PI );
const NAME = 'VR', pct = ( a, p ) => a.length ? a[ Math.min( a.length - 1, Math.floor( a.length * p ) ) ] : 0;

export class VR {

	// o: { renderer, scene, camera, frame( now ), drew(), state(), eye(), car(), onStart(), onEnd(), track( ... ), gpu(), calls(), tier(), quest, scale }
	constructor( o ) {

		this.o = o; this.on = false; this.session = null; this.posed = false; this.centre = true; this.drawnNow = false; this.sat = false;
		this.rig = new THREE.Group(); this.rig.matrixAutoUpdate = false;
		this.cam = new THREE.PerspectiveCamera( 90, 1, 0.06, 4000 ); this.cam.layers.mask = o.camera.layers.mask; this.rig.add( this.cam );
		this.rt = null; this.pad = null; this.hz = 72; this.s = null; this.last = 0;
		const xr = o.renderer.xr; xr.cameraAutoUpdate = false; xr.setReferenceSpaceType( 'local' ); xr.setFramebufferScaleFactor( o.scale ); xr.setFoveation( o.quest ? 1 : 0 );
		xr.setAnimationLoop( ( t, f ) => this.tick( t, f ) );
		xr.addEventListener( 'sessionend', () => this.ended() );
		this.panel();

	}

	// ---- the button on the page ----
	panel() {

		const box = this.box = document.createElement( 'div' ), b = this.btn = document.createElement( 'button' ), p = this.note = document.createElement( 'p' );
		box.id = 'vrbox'; box.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;align-items:center;gap:8px;max-width:min(92vw,520px);text-align:center';
		b.className = 'ui-btn'; b.style.cssText = 'font:600 18px/1.2 inherit;padding:14px 26px;pointer-events:auto;background:#fff;color:#111;border:0;border-radius:8px;cursor:pointer';
		p.style.cssText = 'margin:0;padding:6px 12px;background:rgba(10,14,20,.82);color:#fff;font-size:14px;line-height:1.35;border-radius:6px';
		b.textContent = 'Sisene VR-i'; b.onclick = () => this.enter(); box.append( b, p ); document.body.append( box );
		this.has = false; this.result = '';
		const look = () => { if ( ! navigator.xr ) { this.has = false; this.paint(); return; } navigator.xr.isSessionSupported( 'immersive-vr' ).then( v => { this.has = v; }, () => { this.has = false; } ).then( () => this.paint() ); };
		look(); if ( navigator.xr && navigator.xr.addEventListener ) navigator.xr.addEventListener( 'devicechange', look );
		setInterval( () => { if ( ! this.on ) this.paint(); }, 500 );

	}

	paint() {

		const st = this.o.state(), ok = this.has && st === 'drive';
		this.btn.style.display = ok ? '' : 'none';
		this.note.textContent = this.result || ( ! this.has ? 'VR-prille ei leitud. Ühenda Quest Linkiga ja lae leht uuesti või ava see Questi brauseris.' : ok ? 'Pult: RB või C seab vaate otse' : 'Alusta sõitu, siis ilmub siia VR-i nupp' );

	}

	async enter() {

		if ( this.on || this.session ) return;
		let s; this.result = '';
		try { s = this.session = await navigator.xr.requestSession( 'immersive-vr', { optionalFeatures: [ 'local-floor', 'layers' ] } ); } catch ( e ) { this.fail( e ); return; }
		try {

			this.o.onStart(); this.on = true; this.centre = true; this.sat = false; this.rt = null; this.last = 0;
			this.s = { t0: performance.now(), dt: [], js: [], gpu: [], late: 0, n: 0, sent: 0, calls: 0 };
			// the headset's own rate; 72 asked for where there is a choice (the lowest: the longest frame)
			const r = s.supportedFrameRates; if ( r && r.length && s.updateTargetFrameRate ) await s.updateTargetFrameRate( [ ...r ].includes( 72 ) ? 72 : Math.min( ...r ) ).catch( () => {} );
			this.hz = s.frameRate || 0;
			await this.o.renderer.xr.setSession( s );
			s.addEventListener( 'select', e => { if ( ! this.pad || ! e.inputSource.gamepad ) this.centre = true; } );
			const ref = this.o.renderer.xr.getReferenceSpace(); if ( ref ) ref.addEventListener( 'reset', () => { this.centre = true; } );

		} catch ( e ) { this.fail( e ); try { await s.end(); } catch { /* gone already */ } if ( this.on ) this.ended(); }

	}

	fail( e ) { this.session = null; this.result = 'VR ei käivitunud: ' + String( e && e.message || e ).slice( 0, 140 ); this.o.track( 'vr', 'fail', String( e && e.message || e ) ); this.paint(); }

	ended() {

		if ( ! this.on ) return;
		this.on = false; this.session = null; this.rt = null; this.pad = null;
		this.report( true ); this.o.onEnd(); this.paint();

	}

	// ---- a frame of the headset ----
	tick( t, frame ) {

		if ( ! this.on ) return;
		const xr = this.o.renderer.xr, now = performance.now();
		this.rt = this.o.renderer.getRenderTarget(); // the headset's own target, bound by three.js just now
		const pose = frame.getViewerPose( xr.getReferenceSpace() );
		this.posed = !! pose; this.drawnNow = false;
		if ( pose && this.centre ) this.recentre( pose.transform.matrix );
		this.readPad();
		this.count( now );
		const st = this.o.state();
		if ( st === 'menu' ) { this.session.end(); return; } // the menu is a web page: it is read on the screen
		this.o.frame( now );
		// a frame of the game that drew nothing (a pause, the map, a trip loading) still needs a picture, or the last one sticks to the face
		if ( ! this.drawnNow && this.on ) this.draw( st === 'load' );
		if ( this.s ) this.s.js.push( performance.now() - now );

	}

	// where the head is now becomes the driver's eyes, straight ahead (its tilt stays the player's own)
	recentre( m ) {

		this.centre = false;
		HEAD.compose( P.set( m[ 12 ], m[ 13 ], m[ 14 ] ), Q.setFromAxisAngle( UP, Math.atan2( m[ 8 ], m[ 10 ] ) ), ONE ).invert();

	}

	// after the game's own camera: the seat rides on the shell, the head is the player's alone (nothing turns or shakes it)
	seat() {

		const c = this.o.car();
		if ( c && c.steer ) {

			P.copy( this.o.eye() ).applyQuaternion( c.body.quaternion ).add( c.body.position ).applyQuaternion( c.root.quaternion ).add( c.root.position );
			M.compose( P, Q.copy( c.root.quaternion ).multiply( c.body.quaternion ).multiply( BACK ), ONE );
			this.rig.matrix.multiplyMatrices( M, HEAD ); this.rig.updateMatrixWorld( true ); this.sat = true;

		}

		this.head();

	}

	head() {

		const cam = this.o.camera;
		if ( ! this.posed ) return;
		this.cam.far = cam.far;
		this.o.renderer.xr.updateCamera( this.cam );
		this.cam.matrixWorld.decompose( cam.position, cam.quaternion, P ); // what follows the camera (sky, fades) follows the head

	}

	draw( black = false ) {

		const R = this.o.renderer; this.drawnNow = true;
		if ( ! this.posed || ! this.rt ) return;
		R.setRenderTarget( this.rt ); R.clear();
		if ( black || ! this.sat ) return;
		this.head();
		R.xr.enabled = true; // only here: every other pass (reflections, tree cards, shadows of the warm-up) has a camera of its own
		try { R.render( this.o.scene, this.cam ); } finally { R.xr.enabled = false; }
		if ( this.s ) this.s.calls = R.info.render.calls;

	}

	// ---- the headset's own controllers as a pad, when no other is connected ----
	readPad() {

		const by = {}; for ( const i of this.session.inputSources ) if ( i.gamepad && i.gamepad.mapping === 'xr-standard' ) by[ i.handedness ] = i.gamepad;
		if ( ! by.left && ! by.right ) { this.pad = null; return; }
		const N = { value: 0, pressed: false }, g = ( h, i ) => by[ h ] && by[ h ].buttons[ i ] || N, a = ( h, i ) => by[ h ] && by[ h ].axes[ i ] || 0, B = Array( 17 ).fill( N );
		B[ 7 ] = g( 'right', 0 ); B[ 6 ] = g( 'left', 0 ); B[ 0 ] = g( 'right', 4 ); B[ 1 ] = g( 'right', 5 ); B[ 2 ] = g( 'left', 4 ); B[ 3 ] = g( 'left', 5 ); B[ 4 ] = g( 'left', 1 ); B[ 5 ] = g( 'right', 1 );
		this.pad = { id: 'VR (xr-standard)', index: 0, connected: true, mapping: 'standard', buttons: B, axes: [ a( 'left', 2 ), a( 'left', 3 ), a( 'right', 2 ), a( 'right', 3 ) ], timestamp: performance.now() };

	}

	pads( all ) { return this.on && this.pad && ! [ ...all ].some( g => g && g.connected ) ? [ this.pad ] : all; }

	// ---- the numbers: event 'vr' every 20 s and at the end, and on the page after the drive ----
	count( now ) {

		const s = this.s, d = this.last ? now - this.last : 0; this.last = now;
		if ( ! s || now - s.t0 < 3000 ) return; // the first seconds link shaders
		if ( d > 0 && d < 1000 ) { s.dt.push( d ); s.n ++; }
		const g = this.o.gpu(); if ( g ) s.gpu.push( g );
		if ( ! s.sent ) s.sent = now; else if ( now - s.sent > 20000 ) { s.sent = now; this.report( false ); }

	}

	report( end ) {

		const s = this.s; if ( ! s || s.dt.length < 30 ) return;
		const sort = a => a.slice( - 6000 ).sort( ( x, y ) => x - y ), dt = sort( s.dt ), js = sort( s.js ), gpu = sort( s.gpu );
		const slot = 1000 / ( this.hz || Math.round( 1000 / pct( dt, 0.5 ) ) ), fps = 1000 * dt.length / dt.reduce( ( a, b ) => a + b, 0 ), late = 100 * dt.filter( d => d > slot * 1.5 ).length / dt.length;
		const px = this.rt ? this.rt.width + 'x' + this.rt.height : s.px || ''; s.px = px;
		const line = `t${ this.o.tier() } hz${ Math.round( 1000 / slot ) } js${ pct( js, 0.5 ).toFixed( 1 ) }/${ pct( js, 0.95 ).toFixed( 1 ) } g${ pct( gpu, 0.5 ).toFixed( 1 ) } p99 ${ Math.round( pct( dt, 0.99 ) ) } max ${ Math.round( pct( dt, 1 ) ) } c${ s.calls }`;
		this.o.track( 'vr', ( end ? 'end ' : 'run ' ) + ( this.o.quest ? 'quest' : 'pc' ), line, Math.round( fps * 10 ) / 10, Math.round( late * 10 ) / 10, px + ' s' + this.o.scale );
		if ( end ) { this.result = `${ NAME }: ${ fps.toFixed( 0 ) } FPS, hiljaks jäi ${ late.toFixed( 1 ) } % kaadritest. Mängu JS ${ pct( js, 0.5 ).toFixed( 1 ) } ms, pikim kaader ${ Math.round( pct( dt, 1 ) ) } ms, level ${ this.o.tier() }.`; this.s = null; }

	}

}
