// The bystander with a phone (Martin, 22 Dec 2026): the replay's camera "Telefon" looks through the eyes of somebody at the
// roadside who films the car. Here: his arms (the driver figure of the cockpit view, standing), a phone of no make, and the
// film on its screen. Where he stands, how the head and the phone move: replay.js `phoneView`.
//
// The film is the scene drawn once more from the phone's lens, 30 times a second as a phone films (and so the second drawing
// costs every other frame at 60). It is always drawn in the phone's own upright frame, 9:16: on its side the phone, its lens and
// its screen turn together, and the picture on the screen stands level by itself.
//   full look:  into a small float target, linear; the screen shows it before the post pass, which grades it with the rest.
//   light look: into a corner of the canvas before the frame is drawn, and copied from there. A target of its own would need
//               every material's shader compiled again (three compiles for the output it draws to): a stall of seconds on a phone.
import * as THREE from 'three';
import { Driver, loadDriver } from './cockpit.js';

const W = 0.0745, H = 0.158, D = 0.0085; // the phone, metres
const SW = W - 0.004, SH = H - 0.004, FILM = 30;
// the film's part of the screen (v from the bottom): 9:16 over the screen's width, black above and below it
const FH = SW * 16 / 9 / SH, F0 = 0.155, F1 = F0 + FH;

function slab( w, h, r ) {

	const s = new THREE.Shape(), x = w / 2, y = h / 2;
	s.moveTo( - x + r, - y ); s.lineTo( x - r, - y ); s.absarc( x - r, - y + r, r, - Math.PI / 2, 0 ); s.lineTo( x, y - r ); s.absarc( x - r, y - r, r, 0, Math.PI / 2 );
	s.lineTo( - x + r, y ); s.absarc( - x + r, y - r, r, Math.PI / 2, Math.PI ); s.lineTo( - x, - y + r ); s.absarc( - x + r, - y + r, r, Math.PI, Math.PI * 1.5 );
	return s;

}

export class Filmer {

	constructor( scene ) {

		this.scene = scene; this.group = new THREE.Group(); this.group.visible = false; // the figure: at the eye, turned the way he faces
		this.phone = new THREE.Group(); this.phone.visible = false;
		this.fig = null; this.loading = false; this.acc = 1; this.secs = 0; this.rt = null; this.copy = null; this.size = '';
		this.cam = new THREE.PerspectiveCamera( 40, 9 / 16, 0.3, 4000 );
		// the body: +z is the screen's side, towards him; +y the long side
		const e = 0.0016, body = new THREE.ExtrudeGeometry( slab( W - 2 * e, H - 2 * e, 0.0095 ), { depth: D - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 2, curveSegments: 6 } );
		body.translate( 0, 0, - D + e );
		this.phone.add( new THREE.Mesh( body, new THREE.MeshStandardMaterial( { color: 0x23262b, metalness: 0.5, roughness: 0.4 } ) ) );
		// the camera app: what is drawn over the film (the timer, the zoom, the shutter)
		this.cv = document.createElement( 'canvas' ); this.cv.width = 288; this.cv.height = Math.round( 288 * SH / SW );
		this.ui = new THREE.CanvasTexture( this.cv ); this.ui.colorSpace = THREE.NoColorSpace; this.ui.premultiplyAlpha = true; this.uiKey = '';
		this.mat = new THREE.ShaderMaterial( {
			uniforms: { tFilm: { value: null }, tUi: { value: this.ui }, uLin: { value: 1 }, uSize: { value: new THREE.Vector2( SW, SH ) } },
			vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
			// uLin 1: the frame is linear light still (the post pass follows); 0: what is written is what is seen
			fragmentShader: `uniform sampler2D tFilm, tUi; uniform float uLin; uniform vec2 uSize; varying vec2 vUv;
			void main(){
				vec2 k = abs( vUv - 0.5 ) * uSize - uSize * 0.5 + 0.0085;
				if ( length( max( k, 0.0 ) ) > 0.0085 ) discard;
				float v = ( vUv.y - ${ F0.toFixed( 4 ) } ) / ${ FH.toFixed( 4 ) };
				vec3 c = v > 0.0 && v < 1.0 ? texture2D( tFilm, vec2( vUv.x, v ) ).rgb : vec3( 0.004 );
				vec4 u = texture2D( tUi, vUv );
				if ( uLin > 0.5 ) u.rgb = pow( u.rgb, vec3( 2.2 ) );
				gl_FragColor = vec4( c * ( 1.0 - u.a ) + u.rgb, 1.0 );
			}`,
		} );
		const scr = new THREE.Mesh( new THREE.PlaneGeometry( SW, SH ), this.mat ); scr.position.z = 0.0003; this.phone.add( scr );
		for ( const m of this.phone.children ) m.frustumCulled = false;
		scene.add( this.group, this.phone );
		const v = () => new THREE.Vector3(); this.hands = { l: { G: v(), d: v(), palm: v() }, r: { G: v(), d: v(), palm: v() } };
		this._f = v(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion();

	}

	hide() { this.group.visible = this.phone.visible = false; this.acc = 1; }

	// eye: the camera he sees through; A: replay.js R.hand; secs: the film's time on the timer
	pose( eye, A, secs ) {

		if ( ! this.fig && ! this.loading ) { this.loading = true; loadDriver().then( a => { if ( ! a ) return; this.fig = new Driver( a ); this.fig.showHead( false ); this.group.add( this.fig.group ); } ); }
		this.phone.visible = true; this.phone.position.copy( A.pos ); this.phone.quaternion.copy( A.quat ); this.phone.updateMatrixWorld( true );
		this.app( secs, A );
		if ( ! this.fig ) return;
		const f = this._f.set( 0, 0, - 1 ).applyQuaternion( eye.quaternion ), g = this.group;
		g.visible = true; g.position.copy( eye.position ); g.quaternion.setFromAxisAngle( UP, Math.atan2( f.x, f.z ) );
		// both hands on it: low on the long sides when it is upright, one at each end when it lies. Places in the phone's frame before
		// it is turned (`held`), then into his own.
		const k = A.roll, inv = this._q.copy( g.quaternion ).invert(), q = this._q2.copy( inv ).multiply( A.held );
		for ( const s of [ 'l', 'r' ] ) {

			const x = s === 'l' ? - 1 : 1, h = this.hands[ s ]; // (his left hand is on the picture's left)
			h.G.set( x * ( W / 2 + 0.034 + ( ( H - W ) / 2 - 0.004 ) * k ), - 0.088 + 0.042 * k, - 0.02 ).applyQuaternion( A.held ).add( A.pos ).sub( g.position ).applyQuaternion( inv );
			h.d.set( - x * ( 0.3 + 0.1 * k ), 0.8, - 0.5 ).normalize().applyQuaternion( q );
			h.palm.set( - x, 0, - 0.15 ).normalize().applyQuaternion( q );

		}
		this.fig.stand( this.hands );
		g.updateMatrixWorld( true );

	}

	app( secs, A ) {

		const zoom = Math.max( 1, Math.tan( 34 * Math.PI / 180 ) / Math.tan( A.fov * Math.PI / 360 ) ), wide = A.roll > 0.5;
		const s = Math.max( 0, Math.floor( secs ) ), txt = String( Math.floor( s / 60 ) ).padStart( 2, '0' ) + ':' + String( s % 60 ).padStart( 2, '0' ), z = zoom.toFixed( 1 ).replace( '.', ',' ) + '×', key = txt + z + wide;
		if ( key === this.uiKey ) return;
		this.uiKey = key;
		const c = this.cv.getContext( '2d' ), w = this.cv.width, h = this.cv.height;
		c.clearRect( 0, 0, w, h ); c.textAlign = 'center'; c.textBaseline = 'middle';
		// a label at (x, y), standing upright for him however the phone is held
		const label = ( t, x, y, font, fill, pill ) => { c.save(); c.translate( x, y ); if ( wide ) c.rotate( Math.PI / 2 ); c.font = font; if ( pill ) { const m = c.measureText( t ).width + 18; c.fillStyle = pill; c.beginPath(); c.roundRect( - m / 2, - 15, m, 30, 8 ); c.fill(); } c.fillStyle = fill; c.fillText( t, 0, 2 ); c.restore(); };
		const y1 = h * ( 1 - F1 ), y0 = h * ( 1 - F0 ), F = "600 22px 'Barlow Condensed', sans-serif";
		if ( wide ) label( txt, w - 28, h / 2, F, '#fff', '#d81f2a' ); else label( txt, w / 2, y1 + 26, F, '#fff', '#d81f2a' );
		label( z, w / 2, y0 - 26, F, '#ffd23c', 'rgba(0,0,0,.5)' );
		// recording: a red square in the shutter's ring
		const sy = ( y0 + h ) / 2; c.lineWidth = 4; c.strokeStyle = '#fff'; c.beginPath(); c.arc( w / 2, sy, 28, 0, Math.PI * 2 ); c.stroke();
		c.fillStyle = '#e5242f'; c.beginPath(); c.roundRect( w / 2 - 12, sy - 12, 24, 24, 5 ); c.fill();
		c.fillStyle = 'rgba(255,255,255,.35)'; for ( const x of [ 0.17, 0.83 ] ) { c.beginPath(); c.arc( w * x, sy, 17, 0, Math.PI * 2 ); c.fill(); }
		this.ui.needsUpdate = true;

	}

	// the film's next frame, before the picture itself is drawn. vw, vh: the view in CSS pixels (put back after)
	film( renderer, eye, A, dt, lite, cut, vw, vh ) {

		this.acc += dt;
		if ( ! cut && this.acc < 1 / FILM - 0.002 && this.mat.uniforms.tFilm.value ) return;
		this.acc = Math.min( Math.max( 0, this.acc - 1 / FILM ), 1 / FILM );
		const c = this.cam; c.position.copy( A.pos ); c.quaternion.copy( A.quat ); c.fov = A.fov; c.far = eye.far; c.layers.mask = eye.layers.mask; c.updateProjectionMatrix(); c.updateMatrixWorld();
		const vis = this.group.visible; this.group.visible = this.phone.visible = false;
		const U = this.mat.uniforms;
		if ( lite ) {

			const pr = renderer.getPixelRatio(), el = renderer.domElement, h = Math.min( 640, el.height, Math.floor( el.width * 16 / 9 ) ), w = Math.floor( h * 9 / 16 );
			if ( this.size !== w + 'x' + h ) { if ( this.copy ) this.copy.dispose(); this.copy = new THREE.FramebufferTexture( w, h ); this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter; this.size = w + 'x' + h; }
			renderer.setRenderTarget( null ); renderer.setViewport( 0, 0, w / pr, h / pr ); renderer.setScissor( 0, 0, w / pr, h / pr ); renderer.setScissorTest( true );
			renderer.clear(); renderer.render( this.scene, c );
			renderer.copyFramebufferToTexture( this.copy );
			renderer.setScissorTest( false ); renderer.setViewport( 0, 0, vw, vh );
			U.tFilm.value = this.copy; U.uLin.value = 0;

		} else {

			if ( ! this.rt ) this.rt = new THREE.WebGLRenderTarget( 540, 960, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false } );
			renderer.setRenderTarget( this.rt ); renderer.clear(); renderer.render( this.scene, c ); renderer.setRenderTarget( null );
			U.tFilm.value = this.rt.texture; U.uLin.value = 1;

		}
		this.group.visible = vis; this.phone.visible = true;

	}

}
const UP = new THREE.Vector3( 0, 1, 0 );
