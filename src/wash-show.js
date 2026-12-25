import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The show inside a drive-through car wash (Martin, 23 Dec 2026: "the automatic washes and wash streets need a cooler
// animation, more eye candy"; .claude/rules/carwash.md "The show"). Two kinds, as the real ones are:
//   portal  (a fuel station's wash, a hall under 20 m or one with its far end shut): the car stops in the middle and a gantry
//           with two side brushes, a roof roller, a spray bar and blowers runs over it four times: foam, brushes, rinse, dry.
//   tunnel  (pesutänav, 20 m and longer): the car is carried through nine stations in a row: pre-soak, foam (plain white: Martin, 25 Dec),
//           hanging cloth, side brushes, the roof roller, side brushes again, rinse, wax, blowers.
// This file builds a lane's equipment (`buildRig`, local frame: x across, y up from the floor, z the way the car goes; the
// group is turned round for a car that came in from the far end), moves it (`Rig.step`), puts the foam, the water and the
// shine on the car through src/dirt.js (`band`, `glow`), and owns the drops (one Points for the whole game), the sound (noise
// made in the browser, no files), the cameras and the bar of stages. src/wash.js decides where the car is and when it ends.
// Cost: a lane standing idle is 7 to 10 draws within wash.js DETAIL of the car; drops, curtains and the floor's light exist
// only while a wash runs. No lamps are added to the scene (a new lamp recompiles every lit material): the colours are
// unlit strips, a floor light drawn additive and `dirt.glow` on the car's own paint.

export const SOAK = 0, FOAM = 1, BRUSH = 2, RINSE = 3, WAX = 4, DRY = 5, SPONGE = 6, CLOTH_ST = 7; // (the last two: the hand wash, src/wash-hand.js)
const NAME = [ 'EELPESU', 'VAHT', 'HARJAD', 'LOPUTUS', 'VAHA', 'KUIVATUS', 'KÄSNAD', 'LAPP' ];
const HEX = [ 0x3aa8ff, 0xff4fc4, 0x8a6bff, 0x38e6ff, 0xffb02e, 0xf2f6ff, 0xffc928, 0xff7a1a ];
const RGB = HEX.map( h => new THREE.Color( h ) );
export const PORTAL_STAGES = [ FOAM, BRUSH, RINSE, DRY ], TUNNEL_STAGES = [ SOAK, FOAM, BRUSH, RINSE, WAX, DRY ], HAND_STAGES = [ SPONGE, CLOTH_ST ];
export const stageName = i => NAME[ i ];
export const PASS = 2.5; // seconds a pass of the gantry takes (four of them)
export const TUNNEL_MIN = 20; // metres: a hall this long with both ends open is a tunnel

const sm = ( a, b, x ) => { const t = Math.max( 0, Math.min( 1, ( x - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };
const ease = t => t * t * ( 3 - 2 * t );

// ---------- materials shared by every wash ----------
let METAL = null, WATERM = null, FOAMM = null, WAXM = null, CLOTH = null, DOORM = null, FLOORM = null;
const BRUSHM = new Map();
function metal() { return METAL || ( METAL = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.5, metalness: 0, emissive: 0x1b1d20 } ) ); }

function canvasTex( w, h, draw, rep ) {

	const c = document.createElement( 'canvas' ); c.width = w; c.height = h; draw( c.getContext( '2d' ), w, h );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if ( rep ) t.repeat.set( rep[ 0 ], rep[ 1 ] );
	return t;

}

// a brush: stripes of the chain's colour and white winding round it
function brushMat( hex ) {

	if ( BRUSHM.has( hex ) ) return BRUSHM.get( hex );
	const col = '#' + hex.toString( 16 ).padStart( 6, '0' );
	const t = canvasTex( 64, 64, ( g ) => {

		g.fillStyle = '#eef2f7'; g.fillRect( 0, 0, 64, 64 );
		g.fillStyle = col; for ( let i = - 2; i < 6; i ++ ) { g.beginPath(); g.moveTo( i * 16, 0 ); g.lineTo( i * 16 + 8, 0 ); g.lineTo( i * 16 + 40, 64 ); g.lineTo( i * 16 + 32, 64 ); g.fill(); }
		// bristles: fine dark and light lines along the brush's turn
		for ( let i = 0; i < 260; i ++ ) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.2)'; g.fillRect( Math.random() * 64, Math.random() * 64, 5 + Math.random() * 9, 1 ); }

	}, [ 2, 3 ] );
	const m = new THREE.MeshStandardMaterial( { map: t, roughness: 1, emissive: 0x202226 } );
	BRUSHM.set( hex, m ); return m;

}

// a curtain of water, of white foam, of wax: a picture that runs down the sheet
function sheet( kind ) {

	if ( kind === 0 && WATERM ) return WATERM; if ( kind === 1 && FOAMM ) return FOAMM; if ( kind === 2 && WAXM ) return WAXM;
	const t = canvasTex( 128, 128, ( g ) => {

		if ( kind === 1 ) { const C = [ '255,255,255', '238,246,252', '255,255,255', '226,238,247' ]; for ( let i = 0; i < 150; i ++ ) { g.fillStyle = `rgba(${ C[ i % 4 ] },${ 0.35 + Math.random() * 0.5 })`; const r = 3 + Math.random() * 7, x = ( i % 4 ) * 32 + Math.random() * 32, y = Math.random() * 128; g.beginPath(); g.ellipse( x, y, r, r * ( 1.4 + Math.random() * 1.6 ), 0, 0, 7 ); g.fill(); } }
		else for ( let i = 0; i < 170; i ++ ) { g.fillStyle = kind === 2 ? `rgba(255,${ 190 + Math.random() * 40 | 0 },90,${ 0.12 + Math.random() * 0.3 })` : `rgba(232,246,255,${ 0.14 + Math.random() * 0.42 })`; g.fillRect( Math.random() * 128, Math.random() * 128, 1 + Math.random() * 1.4, 10 + Math.random() * 30 ); }

	}, [ 2, 1 ] );
	const m = new THREE.MeshBasicMaterial( { map: t, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide } );
	if ( kind === 0 ) WATERM = m; else if ( kind === 1 ) FOAMM = m; else WAXM = m;
	return m;

}

function clothMat() {

	return CLOTH || ( CLOTH = new THREE.MeshStandardMaterial( { map: canvasTex( 128, 64, ( g ) => { for ( let i = 0; i < 16; i ++ ) { g.fillStyle = [ '#2a63c9', '#e9eef5', '#d8367a' ][ i % 3 ]; g.fillRect( i * 8 + 0.6, 0, 6.8, 64 - ( i * 7 ) % 9 ); } } ), alphaTest: 0.5, transparent: false, side: THREE.DoubleSide, roughness: 1, emissive: 0x1a1c20 } ) );

}

// a sectional door: ribs, a row of windows
function doorMat() {

	return DOORM || ( DOORM = new THREE.MeshStandardMaterial( { map: canvasTex( 64, 128, ( g ) => { g.fillStyle = '#d9dde1'; g.fillRect( 0, 0, 64, 128 ); for ( let i = 0; i < 8; i ++ ) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect( 0, i * 16, 64, 1.5 ); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect( 0, i * 16 + 1.5, 64, 1 ); } g.fillStyle = '#5d7388'; for ( let i = 0; i < 4; i ++ ) g.fillRect( 4 + i * 15, 36, 11, 8 ); } ), roughness: 0.6, side: THREE.DoubleSide, emissive: 0x16181a } ) );

}

function floorMat() { return FLOORM || ( FLOORM = new THREE.MeshBasicMaterial( { color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex( 32, 64, ( g ) => { const q = g.createLinearGradient( 0, 0, 32, 0 ); q.addColorStop( 0, 'rgba(255,255,255,0)' ); q.addColorStop( 0.5, 'rgba(255,255,255,1)' ); q.addColorStop( 1, 'rgba(255,255,255,0)' ); g.fillStyle = q; g.fillRect( 0, 0, 32, 64 ); } ) } ) ); }

// ---------- geometry ----------
const _c = new THREE.Color();
function bx( out, sx, sy, sz, x, y, z, hex, rx = 0, rz = 0 ) {

	const g = new THREE.BoxGeometry( sx, sy, sz ).toNonIndexed(); g.deleteAttribute( 'uv' );
	if ( rx ) g.rotateX( rx ); if ( rz ) g.rotateZ( rz );
	g.translate( x, y, z );
	_c.setHex( hex ); const n = g.attributes.position.count, C = new Float32Array( n * 3 );
	for ( let i = 0; i < n; i ++ ) { C[ i * 3 ] = _c.r; C[ i * 3 + 1 ] = _c.g; C[ i * 3 + 2 ] = _c.b; }
	g.setAttribute( 'color', new THREE.BufferAttribute( C, 3 ) );
	out.push( g );

}

const merged = ( list, mat ) => { const m = new THREE.Mesh( mergeGeometries( list ), mat ); for ( const g of list ) g.dispose(); return m; };

// a brush with flutes, so it has a soft edge against the light instead of a pipe's
function brushGeo( r, len ) {

	const g = new THREE.CylinderGeometry( r, r, len, 28, 5, true ), P = g.attributes.position;
	for ( let i = 0; i < P.count; i ++ ) { const j = i % 29, k = j % 2 ? 0.74 : 1; P.setX( i, P.getX( i ) * k ); P.setZ( i, P.getZ( i ) * k ); }
	g.computeVertexNormals();
	return g;

}

// ---------- drops: one Points for every wash of the game ----------
const N = 460;
class Drops {

	constructor() {

		const g = new THREE.BufferGeometry();
		this.p = new Float32Array( N * 3 ); this.c = new Float32Array( N * 4 ); this.s = new Float32Array( N );
		this.v = new Float32Array( N * 3 ); this.life = new Float32Array( N ); this.max = new Float32Array( N ); this.gr = new Float32Array( N ); this.a0 = new Float32Array( N ); this.s0 = new Float32Array( N ); this.grow = new Float32Array( N ); this.floor = new Float32Array( N );
		g.setAttribute( 'position', new THREE.BufferAttribute( this.p, 3 ).setUsage( THREE.DynamicDrawUsage ) );
		g.setAttribute( 'color', new THREE.BufferAttribute( this.c, 4 ).setUsage( THREE.DynamicDrawUsage ) );
		g.setAttribute( 'size', new THREE.BufferAttribute( this.s, 1 ).setUsage( THREE.DynamicDrawUsage ) );
		const U = { uScale: { value: 600 } };
		const m = new THREE.ShaderMaterial( { uniforms: U, transparent: true, depthWrite: false,
			vertexShader: 'attribute float size; attribute vec4 color; varying vec4 vC; uniform float uScale; void main() { vC = color; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); gl_PointSize = min( 220.0, size * uScale / max( 0.3, - mv.z ) ); gl_Position = projectionMatrix * mv; }',
			fragmentShader: 'varying vec4 vC; void main() { float d = length( gl_PointCoord - 0.5 ); float a = smoothstep( 0.5, 0.12, d ) * vC.a; if ( a < 0.01 ) discard; gl_FragColor = vec4( vC.rgb, a );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' } );
		this.mesh = new THREE.Points( g, m ); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
		this.mesh.onBeforeRender = ( r, s, cam ) => { U.uScale.value = r.getDrawingBufferSize( _v2 ).y * 0.5 / Math.tan( cam.fov * Math.PI / 360 ); };
		this.i = 0; this.live = 0; this.cap = N;

	}

	// p, v: THREE.Vector3 in the world. gr: gravity's share (1 water, 0.15 foam flakes, -0.1 mist that rises)
	emit( p, vx, vy, vz, life, size, col, alpha, gr = 1, grow = 0, floor = - 1e9 ) {

		const i = this.i; this.i = ( i + 1 ) % this.cap;
		this.p[ i * 3 ] = p.x; this.p[ i * 3 + 1 ] = p.y; this.p[ i * 3 + 2 ] = p.z;
		this.v[ i * 3 ] = vx; this.v[ i * 3 + 1 ] = vy; this.v[ i * 3 + 2 ] = vz;
		this.life[ i ] = this.max[ i ] = life; this.gr[ i ] = gr; this.a0[ i ] = alpha; this.s0[ i ] = size; this.grow[ i ] = grow; this.floor[ i ] = floor;
		this.c[ i * 4 ] = col.r; this.c[ i * 4 + 1 ] = col.g; this.c[ i * 4 + 2 ] = col.b;

	}

	step( dt ) {

		let live = 0;
		for ( let i = 0; i < N; i ++ ) {

			if ( this.life[ i ] <= 0 ) { this.s[ i ] = 0; continue; }
			this.life[ i ] -= dt; live ++;
			const k = Math.max( 0, this.life[ i ] / this.max[ i ] );
			this.v[ i * 3 + 1 ] -= 9.8 * this.gr[ i ] * dt;
			this.p[ i * 3 ] += this.v[ i * 3 ] * dt; this.p[ i * 3 + 1 ] += this.v[ i * 3 + 1 ] * dt; this.p[ i * 3 + 2 ] += this.v[ i * 3 + 2 ] * dt;
			if ( this.p[ i * 3 + 1 ] < this.floor[ i ] ) { this.p[ i * 3 + 1 ] = this.floor[ i ]; this.v[ i * 3 + 1 ] *= - 0.18; this.v[ i * 3 ] *= 0.5; this.v[ i * 3 + 2 ] *= 0.5; this.life[ i ] = Math.min( this.life[ i ], 0.12 ); }
			this.s[ i ] = this.s0[ i ] * ( 1 + this.grow[ i ] * ( 1 - k ) );
			this.c[ i * 4 + 3 ] = this.a0[ i ] * Math.min( 1, k * 3 );

		}

		const A = this.mesh.geometry.attributes; A.position.needsUpdate = A.color.needsUpdate = A.size.needsUpdate = true;
		this.live = live;
		return live;

	}

	clear() { this.life.fill( 0 ); this.s.fill( 0 ); this.mesh.geometry.attributes.size.needsUpdate = true; }

}

const _v2 = new THREE.Vector2(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Vector3();
let DROPS = null;
const WHITE = new THREE.Color( 0xeef6ff ), FOAMC = [ 0xffffff, 0xf2f8fd, 0xffffff, 0xe6f0f8 ].map( h => new THREE.Color( h ) ), AMBER = new THREE.Color( 0xffc860 );

// ---------- the sound: three bands of one noise (water, brushes, blowers), made in the browser ----------
class Noise {

	constructor( audio ) {

		const ctx = audio && audio.ctx, out = audio && audio.master; this.ok = false;
		if ( ! ctx || ! out ) return;
		try {

			const buf = ctx.createBuffer( 1, ctx.sampleRate * 2, ctx.sampleRate ), d = buf.getChannelData( 0 ); for ( let i = 0; i < d.length; i ++ ) d[ i ] = Math.random() * 2 - 1;
			const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
			const band = ( type, f, q ) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; src.connect( b ); b.connect( g ); g.connect( out ); return g; };
			this.water = band( 'bandpass', 3600, 0.5 ); this.brush = band( 'lowpass', 420, 0.8 ); this.air = band( 'bandpass', 760, 0.7 );
			// the brushes beat: a slow flutter on their gain
			const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 11; lg.gain.value = 0; lfo.connect( lg ); lg.connect( this.brush.gain ); lfo.start(); this.flutter = lg;
			src.start(); this.ctx = ctx; this.ok = true;

		} catch { this.ok = false; }

	}

	set( water, brush, air ) {

		if ( ! this.ok ) return; const t = this.ctx.currentTime;
		this.water.gain.setTargetAtTime( water * 0.17, t, 0.12 ); this.brush.gain.setTargetAtTime( brush * 0.3, t, 0.15 ); this.flutter.gain.setTargetAtTime( brush * 0.12, t, 0.15 ); this.air.gain.setTargetAtTime( air * 0.3, t, 0.2 );

	}

}

// the same drops and noise for the hand wash's crew (src/wash-hand.js)
export function drops( scene ) { if ( ! DROPS ) DROPS = new Drops(); if ( DROPS.mesh.parent !== scene ) scene.add( DROPS.mesh ); DROPS.clear(); DROPS.mesh.visible = true; return DROPS; }
export function dropsAfter( dt ) { if ( DROPS && DROPS.mesh.visible && ! DROPS.step( dt ) ) DROPS.mesh.visible = false; }
let NOISE = null;
export function noise( audio ) { if ( ! NOISE || NOISE.audio !== audio || ! NOISE.ok ) { NOISE = new Noise( audio ); NOISE.audio = audio; } return NOISE; }

// ---------- a lane's equipment ----------
// o: { l (the hall's length), LW (clear width of the lane), H (clear height), chain (the band's colour), thru, host }
export function buildRig( o ) {

	const tunnel = o.l >= TUNNEL_MIN && o.thru;
	return new Rig( o, tunnel );

}

class Rig {

	constructor( o, tunnel ) {

		this.o = o; this.tunnel = tunnel; this.stages = tunnel ? TUNNEL_STAGES : PORTAL_STAGES;
		const G = this.group = new THREE.Group(), HL = o.l / 2;
		const LEGX = this.LEGX = Math.min( 1.8, o.LW / 2 - 0.22 ), HG = this.HG = Math.min( 3.15, o.H - 0.4 ), R = this.R = LEGX < 1.7 ? 0.36 : 0.42;
		const fixed = [], led = [];
		this.spin = []; this.sheets = []; this.ledMats = [];
		const steel = 0x8e979f, dark = 0x2b3038, chain = o.chain, yel = 0xf2c200;
		// the floor of the lane: dark and wet, yellow wheel guides
		if ( ! o.host ) bx( fixed, o.LW - 0.3, 0.02, o.l - 0.6, 0, 0.0, 0, 0x34383d );
		for ( const s of [ - 1, 1 ] ) bx( fixed, 0.09, 0.09, o.l - 1.2, s * 1.22, 0.03, 0, yel );
		// strips of light along both walls: they take the colour of what is being done
		const wx = o.LW / 2 - 0.06;
		for ( const s of [ - 1, 1 ] ) for ( const y of [ 0.5, HG - 0.35 ] ) bx( led, 0.04, 0.07, o.l - 1.4, s * wx, y, 0, 0xffffff );
		const ledMat = () => { const m = new THREE.MeshBasicMaterial( { color: 0xbfd4e8 } ); this.ledMats.push( m ); return m; };
		const brush = ( r, len, upright ) => { const m = new THREE.Mesh( brushGeo( r, len ), brushMat( chain ) ); if ( ! upright ) m.rotation.z = Math.PI / 2; this.spin.push( m ); return m; };
		const plane = ( w, h, kind, y, z ) => { const m = new THREE.Mesh( new THREE.PlaneGeometry( w, h ), sheet( kind ) ); m.position.set( 0, y, z ); m.visible = false; m.renderOrder = 4; this.sheets.push( m ); return m; };

		if ( ! tunnel ) {

			// the gantry: two legs on rails, a beam, a cover in the chain's colour, the spray bar, the blowers
			const gm = [], gl = [], gan = this.gan = new THREE.Group();
			for ( const s of [ - 1, 1 ] ) {

				bx( fixed, 0.1, 0.06, o.l - 1.6, s * LEGX, 0.04, 0, dark ); // rail
				bx( gm, 0.3, HG, 0.95, s * LEGX, HG / 2, 0, steel ); bx( gm, 0.34, 1.5, 1.0, s * LEGX, 1.15, 0, chain ); bx( gm, 0.36, 0.14, 1.15, s * LEGX, 0.1, 0, dark );
				bx( gl, 0.05, HG - 0.5, 0.05, s * ( LEGX - 0.17 ), HG / 2, 0.44, 0xffffff ); bx( gl, 0.05, HG - 0.5, 0.05, s * ( LEGX - 0.17 ), HG / 2, - 0.44, 0xffffff );
				bx( gm, 0.3, 0.26, 0.34, s * ( LEGX - 0.34 ), 1.35, 0, dark, 0, s * 0.5 ); // side blower

			}

			bx( gm, LEGX * 2 + 0.3, 0.5, 1.0, 0, HG + 0.02, 0, chain ); bx( gm, LEGX * 2 - 0.2, 0.08, 0.08, 0, HG - 0.3, 0.3, steel ); // the beam, the spray bar
			for ( let i = - 3; i <= 3; i ++ ) bx( gm, 0.05, 0.09, 0.05, i * 0.42, HG - 0.38, 0.3, dark ); // nozzles
			for ( const x of [ - 0.75, 0.75 ] ) bx( gm, 0.6, 0.26, 0.4, x, HG - 0.36, - 0.28, dark ); // roof blowers
			bx( gl, LEGX * 2 - 0.3, 0.06, 0.05, 0, HG - 0.24, 0.51, 0xffffff ); bx( gl, LEGX * 2 - 0.3, 0.06, 0.05, 0, HG - 0.24, - 0.51, 0xffffff );
			gan.add( merged( gm, metal() ) ); this.ganLed = merged( gl, ledMat() ); gan.add( this.ganLed );
			this.side = [ - 1, 1 ].map( s => { const b = brush( R, Math.min( 2.2, HG - 0.75 ), true ); b.position.set( s * ( LEGX - 0.2 ), 0.2 + Math.min( 2.2, HG - 0.75 ) / 2, - 0.55 ); gan.add( b ); return b; } );
			this.top = brush( R, LEGX * 2 - 0.9, false ); this.top.position.set( 0, HG - R - 0.12, 0.55 ); gan.add( this.top );
			this.curt = plane( LEGX * 2 - 0.5, HG - 0.35, 0, ( HG - 0.35 ) / 2, 0.3 ); gan.add( this.curt );
			this.park = HL - 1.7; gan.position.z = this.park; G.add( gan );
			// a sectional door at each open end, rolled up; both go down for the wash (not in Kristiine's own building)
			this.doors = [];
			if ( ! o.host ) for ( const e of o.thru ? [ - 1, 1 ] : [ - 1 ] ) { const d = new THREE.Mesh( new THREE.PlaneGeometry( o.DW, o.DH ).translate( 0, - o.DH / 2, 0 ), doorMat() ); d.position.set( 0, o.DH, e * ( HL - 0.3 ) ); d.scale.y = 0.07; G.add( d ); this.doors.push( d ); }

		} else {

			// nine stations along the lane, each an arch; what hangs on it is in `st`
			const L = o.l - 3.4, at = f => - L / 2 + f * L;
			const F = [ 0.05, 0.18, 0.31, 0.42, 0.53, 0.64, 0.76, 0.87, 0.96 ], kind = [ 'soak', 'foam', 'cloth', 'side', 'top', 'side', 'rinse', 'wax', 'dry' ], stg = [ SOAK, FOAM, BRUSH, BRUSH, BRUSH, BRUSH, RINSE, WAX, DRY ];
			this.st = F.map( ( f, i ) => ( { z: at( f ), kind: kind[ i ], stage: stg[ i ], on: 0 } ) );
			const lc = [];
			for ( const S of this.st ) {

				const z = S.z, hx = HEX[ S.stage ];
				for ( const s of [ - 1, 1 ] ) { bx( fixed, 0.16, HG, 0.16, s * LEGX, HG / 2, z, steel ); bx( fixed, 0.3, 0.1, 0.3, s * LEGX, 0.05, z, dark ); }
				bx( fixed, LEGX * 2 + 0.16, 0.18, 0.2, 0, HG, z, S.kind === 'dry' || S.kind === 'top' ? chain : steel );
				// its own colour, on the side the car comes from
				_c.setHex( hx ); const before = lc.length;
				for ( const s of [ - 1, 1 ] ) bx( lc, 0.05, HG - 0.3, 0.04, s * ( LEGX - 0.1 ), HG / 2, z - 0.1, hx );
				bx( lc, LEGX * 2 - 0.2, 0.06, 0.04, 0, HG - 0.12, z - 0.1, hx );
				void before;
				if ( S.kind === 'soak' || S.kind === 'rinse' || S.kind === 'foam' || S.kind === 'wax' ) {

					bx( fixed, LEGX * 2 - 0.2, 0.07, 0.07, 0, HG - 0.24, z, dark ); for ( let i = - 3; i <= 3; i ++ ) bx( fixed, 0.05, 0.08, 0.05, i * 0.44, HG - 0.31, z, dark );
					S.sheet = plane( LEGX * 2 - 0.4, HG - 0.3, S.kind === 'foam' ? 1 : S.kind === 'wax' ? 2 : 0, ( HG - 0.3 ) / 2, z ); G.add( S.sheet );

				} else if ( S.kind === 'cloth' ) {

					const m = new THREE.Mesh( mergeGeometries( [ new THREE.PlaneGeometry( LEGX * 2 - 0.5, 1.7 ).translate( 0, - 0.85, - 0.22 ), new THREE.PlaneGeometry( LEGX * 2 - 0.9, 1.5 ).translate( 0.11, - 0.75, 0.22 ) ] ), clothMat() ); m.position.set( 0, HG - 0.1, z ); G.add( m ); S.cloth = m;

				} else if ( S.kind === 'side' ) {

					S.side = [ - 1, 1 ].map( s => { const b = brush( R, Math.min( 2.2, HG - 0.75 ), true ); b.position.set( s * ( LEGX - 0.2 ), 0.2 + Math.min( 2.2, HG - 0.75 ) / 2, z ); G.add( b ); return b; } );

				} else if ( S.kind === 'top' ) {

					S.top = brush( R, LEGX * 2 - 0.9, false ); S.top.position.set( 0, HG - R - 0.12, z ); G.add( S.top );

				} else if ( S.kind === 'dry' ) {

					for ( const x of [ - 0.8, 0, 0.8 ] ) { bx( fixed, 0.5, 0.5, 0.5, x, HG - 0.42, z, dark ); bx( fixed, 0.3, 0.3, 0.2, x, HG - 0.75, z - 0.08, 0x6b737c ); }
					for ( const s of [ - 1, 1 ] ) bx( fixed, 0.3, 0.5, 0.4, s * ( LEGX - 0.3 ), 1.1, z, dark, 0, s * 0.4 );

				}

			}

			this.stLed = merged( lc, new THREE.MeshBasicMaterial( { vertexColors: true } ) ); this.stLed.material.color.setScalar( 0.75 ); G.add( this.stLed );

		}

		G.add( merged( fixed, metal() ) );
		this.led = merged( led, ledMat() ); G.add( this.led );
		// the light on the floor, only while a wash runs
		this.glow = new THREE.Mesh( new THREE.PlaneGeometry( o.LW - 0.5, o.l - 1 ).rotateX( - Math.PI / 2 ), floorMat() ); this.glow.position.y = 0.035; this.glow.visible = false; this.glow.renderOrder = 3; G.add( this.glow );
		G.traverse( m => { if ( m.isMesh ) { m.receiveShadow = false; m.castShadow = false; } } );
		this.t = 0; this.stage = - 1; this.col = new THREE.Color( 0xbfd4e8 ); this.sideX = [ 0, 0 ]; this.topY = 0;

	}

	// which stage, how far through the whole show (0..1), the gantry's place: all from the wash's clock
	// portal: tw seconds since the car stopped (0 .. 4 PASS)
	begin( scene, audio, dirt ) {

		drops( scene ); this.noise = noise( audio ); this.door = 0;
		this.glow.visible = true; this.t = 0; this.stage = - 1; this.tw = 0; this.acc = 0;
		this.box = dirt.box; this.dirt = dirt;
		if ( this.tunnel ) for ( const S of this.st ) S.on = 0;

	}

	// local point -> world
	w( x, y, z, out = _a ) { return this.group.localToWorld( out.set( x, y, z ) ); }

	// dt; a: the car's middle along the lane (local z); tw: portal only, seconds of the show itself (< 0 before the car stands)
	// few: 0..1 how many drops this device takes. Returns the stage being done (-1 none yet)
	step( dt, a, tw, few = 1 ) {

		const D = this.dirt, B = this.box, HG = this.HG, R = this.R, len = B.max.z - B.min.z, nose = a + B.max.z, tail = a + B.min.z;
		this.t += dt;
		const rate = n => { this.acc += n * dt * few; let k = 0; while ( this.acc >= 1 ) { this.acc -= 1; k ++; } return k; };
		const local = z => z - a; // a lane z in the car's own frame
		const over = z => z > tail - 0.25 && z < nose + 0.25;
		let stage = - 1, water = 0, brushS = 0, air = 0, spin = 2;
		const side = D.sideAt ? z => D.sideAt( local( z ) ) : () => B.max.x, roof = D.roofAt ? z => D.roofAt( local( z ) ) : () => B.max.y;
		const sprayDown = ( z, n, col, foam ) => { for ( let i = rate( n ); i > 0; i -- ) { const x = ( Math.random() * 2 - 1 ) * ( this.LEGX - 0.35 ); this.w( x, HG - 0.4, z ); if ( foam ) DROPS.emit( _a, ( Math.random() - 0.5 ) * 0.8, - 1.5, ( Math.random() - 0.5 ) * 0.8, 1.1, 0.16 + Math.random() * 0.14, FOAMC[ Math.random() * 4 | 0 ], 0.85, 0.5, 0.3, this.y0 + 0.05 ); else DROPS.emit( _a, ( Math.random() - 0.5 ) * 1.2, - 5.5, ( Math.random() - 0.5 ) * 1.2, 0.7, 0.05 + Math.random() * 0.05, col, 0.7, 1, 0, this.y0 + 0.05 ); } };
		// where the water meets the car: a puff of mist off the roof and the flanks
		const mist = ( z, n, col ) => { if ( ! over( z ) ) return; for ( let i = rate( n ); i > 0; i -- ) { const s = Math.random() < 0.5 ? - 1 : 1, top = Math.random() < 0.6; this.w( top ? ( Math.random() * 2 - 1 ) * side( z ) * 0.8 : s * ( side( z ) + 0.05 ), top ? roof( z ) + 0.05 : 0.4 + Math.random() * 0.7, z + ( Math.random() - 0.5 ) * 0.3 ); DROPS.emit( _a, ( Math.random() - 0.5 ) * 1.6 + ( top ? 0 : s * 1.2 ), 0.6 + Math.random() * 1.2, ( Math.random() - 0.5 ) * 1.6, 0.55, 0.22, col, 0.3, 0.08, 1.6 ); } };
		const fling = ( b, n ) => { for ( let i = rate( n ); i > 0; i -- ) { b.getWorldPosition( _a ); const th = Math.random() * 6.28; _a.y += ( Math.random() - 0.5 ) * 1.4; DROPS.emit( _a, Math.cos( th ) * 2.6, 0.8 + Math.random(), Math.sin( th ) * 2.6, 0.5, 0.05, WHITE, 0.75, 1, 0, this.y0 + 0.05 ); } };
		const blow = ( z, n ) => { if ( ! over( z ) ) return; for ( let i = rate( n ); i > 0; i -- ) { const s = Math.random() < 0.5 ? - 1 : 1, top = Math.random() < 0.55; this.w( top ? ( Math.random() * 2 - 1 ) * side( z ) * 0.9 : s * ( side( z ) + 0.03 ), top ? roof( z ) + 0.03 : 0.35 + Math.random() * 0.8, z ); this.group.getWorldDirection( _b ); const k = - ( 3 + Math.random() * 4 ) * this.blowDir; DROPS.emit( _a, _b.x * k + ( Math.random() - 0.5 ), top ? 0.5 : - 0.4, _b.z * k + ( Math.random() - 0.5 ), 0.5, 0.05 + Math.random() * 0.05, WHITE, 0.85, 0.45, 0, this.y0 + 0.05 ); } };
		const engage = ( z, sides, top, dt ) => {

			const on = over( z ) ? 1 : 0;
			if ( sides ) sides.forEach( ( b, i ) => { const s = i ? 1 : - 1, want = on ? s * ( side( z ) + R * 0.72 ) : s * ( this.LEGX - 0.2 ); b.position.x += ( want - b.position.x ) * Math.min( 1, dt * 7 ); } );
			if ( top ) { const want = on ? Math.min( HG - R - 0.12, roof( z ) + R * 0.7 ) : HG - R - 0.12; top.position.y += ( want - top.position.y ) * Math.min( 1, dt * 7 ); }
			return on;

		};

		if ( ! this.tunnel ) {

			this.blowDir = 1;
			const gan = this.gan, far = tail - 0.7, near = nose + 0.7;
			let z = this.park, pass = - 1;
			if ( tw >= 0 ) { pass = Math.min( 3, Math.floor( tw / PASS ) ); const k = ease( Math.min( 1, ( tw - pass * PASS ) / PASS ) ); z = pass === 0 ? this.park + ( far - this.park ) * k : pass === 1 ? far + ( near - far ) * k : pass === 2 ? near + ( far - near ) * k : far + ( this.park - far ) * k; if ( tw >= 4 * PASS ) { z = this.park; pass = 4; } }
			gan.position.z = z; this.pass = pass;
			const f = Math.max( 0, Math.min( 1, ( nose - z ) / len ) ); // how far down the car the gantry stands (0 nose .. 1 tail)
			let cur = null;
			if ( pass === 0 ) { stage = FOAM; D.band( 'foam', 0, f, 215 ); cur = 1; water = 0.6; sprayDown( z + 0.3, 70, WHITE, true ); mist( z, 20, FOAMC[ 3 ] ); }
			else if ( pass === 1 ) { stage = BRUSH; spin = 13; brushS = 1; water = 0.25; engage( z - 0.55, this.side, null, dt ); engage( z + 0.55, null, this.top, dt ); if ( over( z ) ) { fling( this.side[ 0 ], 26 ); fling( this.side[ 1 ], 26 ); fling( this.top, 22 ); } }
			else if ( pass === 2 ) { stage = RINSE; D.band( 'mask', 0, f, 0 ); D.band( 'foam', 0, f, 0 ); D.band( 'wax', 0, f, 150 ); cur = 0; water = 1; sprayDown( z + 0.3, 130, WHITE, false ); mist( z, 46, WHITE ); }
			else if ( pass === 3 ) { stage = DRY; D.band( 'wax', f, 1, 255 ); air = 1; this.blowDir = - 1; blow( z, 120 ); }
			if ( pass !== 1 ) { engage( 1e9, this.side, this.top, dt ); }
			const shut = tw >= 0.1 && tw < 4 * PASS - 0.5 ? 1 : 0; this.door += ( shut - this.door ) * Math.min( 1, dt * 3.2 );
			for ( const d of this.doors ) d.scale.y = 0.07 + 0.93 * this.door;
			const want = cur === null ? null : sheet( cur );
			if ( want ) { if ( this.curt.material !== want ) this.curt.material = want; this.curt.visible = true; } else this.curt.visible = false;

		} else {

			this.blowDir = 1;
			const fr = z => Math.max( 0, Math.min( 1, ( nose - z ) / len ) );
			let zFoam = 0, zRinse = 0, zDry = 0, zWax = 0;
			for ( const S of this.st ) {

				const near = nose > S.z - 1.2 && tail < S.z + 1.2 ? 1 : 0, on = over( S.z ) ? 1 : 0;
				S.on += ( near - S.on ) * Math.min( 1, dt * 5 );
				if ( on ) stage = Math.max( stage, S.stage );
				if ( S.sheet ) S.sheet.visible = S.on > 0.03;
				if ( S.kind === 'soak' ) { if ( near ) { sprayDown( S.z, 60, WHITE, false ); mist( S.z, 14, WHITE ); water = Math.max( water, 0.6 ); } }
				else if ( S.kind === 'foam' ) { zFoam = S.z; if ( near ) { sprayDown( S.z, 80, WHITE, true ); water = Math.max( water, 0.5 ); } }
				else if ( S.kind === 'cloth' ) { S.cloth.rotation.x = Math.sin( this.t * ( 2.2 + 5 * S.on ) ) * ( 0.1 + 0.5 * S.on ) + ( on ? 0.35 : 0 ); if ( near ) brushS = Math.max( brushS, 0.5 ); }
				else if ( S.kind === 'side' ) { if ( engage( S.z, S.side, null, dt ) ) { fling( S.side[ 0 ], 22 ); fling( S.side[ 1 ], 22 ); } if ( near ) brushS = 1; }
				else if ( S.kind === 'top' ) { if ( engage( S.z, null, S.top, dt ) ) fling( S.top, 24 ); if ( near ) brushS = 1; }
				else if ( S.kind === 'rinse' ) { zRinse = S.z; if ( near ) { sprayDown( S.z, 130, WHITE, false ); mist( S.z, 44, WHITE ); water = 1; } }
				else if ( S.kind === 'wax' ) { zWax = S.z; if ( near ) { sprayDown( S.z, 50, AMBER, false ); mist( S.z, 14, AMBER ); water = Math.max( water, 0.5 ); } }
				else if ( S.kind === 'dry' ) { zDry = S.z; if ( near ) { blow( S.z, 130 ); air = 1; } }

			}

			if ( brushS ) spin = 13;
			D.band( 'foam', 0, fr( zFoam ), 215 ); const r = fr( zRinse );
			if ( r > 0 ) { D.band( 'mask', 0, r, 0 ); D.band( 'foam', 0, r, 0 ); D.band( 'wax', 0, r, 150 ); }
			const x = fr( zWax ); if ( x > 0 ) D.band( 'wax', 0, x, 255 );
			void zDry;
			// the sheets' strength follows the nearest car
			let wOn = 0, fOn = 0, xOn = 0; for ( const S of this.st ) { if ( S.kind === 'foam' ) fOn = S.on; else if ( S.kind === 'wax' ) xOn = S.on; else if ( S.sheet ) wOn = Math.max( wOn, S.on ); }
			sheet( 0 ).opacity = 0.85 * wOn; sheet( 1 ).opacity = 0.95 * fOn; sheet( 2 ).opacity = 0.8 * xOn;

		}

		if ( ! this.tunnel ) { const c = this.curt.visible ? 1 : 0; for ( const k of [ 0, 1, 2 ] ) { const m = sheet( k ); m.opacity += ( ( this.curt.material === m ? c * ( k === 1 ? 0.95 : 0.85 ) : 0 ) - m.opacity ) * Math.min( 1, dt * 6 ); } }
		for ( const k of [ 0, 1, 2 ] ) sheet( k ).map.offset.y += dt * ( k === 1 ? 0.9 : 2.4 );
		for ( let i = 0; i < this.spin.length; i ++ ) this.spin[ i ].rotateY( dt * spin * ( i % 2 ? - 1 : 1 ) );
		D.U.uDirtFx.value.z += dt * 0.3; // the foam creeps down the car
		D.flush();
		// the colours: the wall strips, the gantry's strips, the floor and the car's paint go to the stage's colour
		const tc = stage >= 0 ? RGB[ stage ] : RGB[ SOAK ];
		this.col.lerp( tc, Math.min( 1, dt * 4 ) );
		const pulse = 0.82 + 0.18 * Math.sin( this.t * 9 );
		for ( const m of this.ledMats ) m.color.copy( this.col ).multiplyScalar( 1.15 * pulse );
		if ( this.stLed ) this.stLed.material.color.setScalar( 0.9 + 0.3 * pulse );
		floorMat().color.copy( this.col ); floorMat().opacity = 0.34 * pulse;
		D.glow( this.col.r, this.col.g, this.col.b, 0.42 * pulse );
		if ( this.noise ) this.noise.set( water, brushS, air );
		DROPS.step( dt );
		this.stage = stage;
		return stage;

	}

	// the wash is over or was left: everything back to rest
	end() {

		this.glow.visible = false;
		for ( const s of this.sheets ) s.visible = false;
		for ( const k of [ 0, 1, 2 ] ) sheet( k ).opacity = 0;
		for ( const m of this.ledMats ) m.color.setHex( 0xbfd4e8 );
		if ( this.stLed ) this.stLed.material.color.setScalar( 0.75 );
		if ( this.doors ) for ( const d of this.doors ) d.scale.y = 0.07;
		if ( this.gan ) { this.gan.position.z = this.park; this.side.forEach( ( b, i ) => { b.position.x = ( i ? 1 : - 1 ) * ( this.LEGX - 0.2 ); } ); this.top.position.y = this.HG - this.R - 0.12; }
		if ( this.st ) for ( const S of this.st ) { S.on = 0; if ( S.side ) S.side.forEach( ( b, i ) => { b.position.x = ( i ? 1 : - 1 ) * ( this.LEGX - 0.2 ); } ); if ( S.top ) S.top.position.y = this.HG - this.R - 0.12; if ( S.cloth ) S.cloth.rotation.x = 0; }
		if ( this.dirt ) this.dirt.glow( 0, 0, 0, 0 );
		if ( this.noise ) this.noise.set( 0, 0, 0 );
		this.stage = - 1;

	}

	// the drops live on a little after the car is out (and are put away then)
	after( dt ) { dropsAfter( dt ); }

	// ---------- the cameras ----------
	// a: the car's middle along the lane; phase 0 in, 1 the show, 2 out; k: the show's share done. Cuts, never a move through a wall.
	camera( cam, a, phase, k, back, dt ) {

		const o = this.o, HL = o.l / 2, sideX = o.LW / 2 - 0.38, top = Math.min( o.H - 0.35, 2.75 ), w = Math.sin( this.t * 0.5 ) * 0.25;
		let p, look, fov = 58;
		const Z = z => Math.max( - HL + 0.5, Math.min( HL - 0.5, z ) );
		if ( ! this.tunnel ) {

			if ( phase === 0 ) { p = [ - sideX * 0.55, 0.95, this.park - 1.5 ]; look = [ 0, 0.7, a ]; fov = 56; } // from the far end: the car comes in under the gantry
			else if ( phase === 2 ) { const out = back ? Math.min( - HL - 9.5, a - 6 ) : Math.max( HL + 10, a + 6 ); p = [ 1.9, 0.85, out ]; look = [ 0, 0.6, a ]; fov = 42; } // (never nearer than 6 m: the car drives on while the picture is held) // outside, the clean car comes out
			else {

				const pass = Math.min( 3, Math.floor( k * 4 ) );
				if ( pass === 0 ) { p = [ sideX, 0.8, Z( a + 3.3 ) + w * 0.4 ]; look = [ 0, 0.75, a + 0.2 ]; }
				else if ( pass === 1 ) { p = [ - sideX, top, Z( a - 3.6 ) ]; look = [ 0.1, 0.55, a + 0.5 ]; fov = 62; }
				else if ( pass === 2 ) { p = [ w * 0.5, 0.62, Z( a + 4.3 ) ]; look = [ 0, 0.8, a ]; fov = 54; }
				else { p = [ - sideX * 0.75, 0.7, Z( a - 4.4 ) ]; look = [ 0, 0.75, a ]; }

			}

		} else {

			if ( a > HL - 5.6 ) { p = [ 2.0, 0.8, Math.max( HL + 10, a + 6 ) ]; look = [ 0, 0.6, a ]; fov = 42; }
			else if ( a < - HL + 2.5 ) { p = [ sideX * 0.4, 1.0, Z( - HL + 9 ) ]; look = [ 0, 0.7, a ]; fov = 50; }
			else {

				const shot = Math.floor( ( a + HL ) / 6.5 ) % 4;
				if ( shot === 0 ) { p = [ 0.25, 0.62, Z( a + 4.7 ) ]; look = [ 0, 0.8, a ]; fov = 54; }
				else if ( shot === 1 ) { p = [ - sideX, top, Z( a - 4.4 ) ]; look = [ 0.1, 0.5, a + 0.8 ]; fov = 62; }
				else if ( shot === 2 ) { p = [ sideX, 0.85, Z( a + 3.4 ) ]; look = [ 0, 0.75, a + 0.2 ]; }
				else { p = [ - sideX * 0.7, 0.7, Z( a - 4.6 ) ]; look = [ 0, 0.8, a ]; }

			}

		}

		this.w( p[ 0 ], p[ 1 ], p[ 2 ], _a ); this.w( look[ 0 ], look[ 1 ], look[ 2 ], _q );
		cam.position.copy( _a ); cam.lookAt( _q );
		if ( cam.fov !== fov ) { cam.fov = fov; cam.updateProjectionMatrix(); }
		void dt;

	}

}

// ---------- the bar of stages on the screen ----------
let BAR = null;
export function barShow( title, stages, t, hint ) {

	if ( ! BAR ) {

		const st = document.createElement( 'style' );
		st.textContent = `body.wash-on #hud{display:none !important}
#washshow{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);width:min(620px,94vw);box-sizing:border-box;padding:9px 12px 8px;background:rgba(13,16,22,.78);border:1px solid rgba(255,255,255,.16);border-radius:8px;font:600 13px "Barlow Condensed",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#e6e8ec;z-index:30;pointer-events:none;text-align:center}
#washshow b{display:block;font-size:17px;letter-spacing:.14em;margin-bottom:7px}
#washshow .st{display:flex;gap:5px}#washshow .st span{flex:1;padding:5px 2px 4px;border-radius:5px;background:rgba(255,255,255,.07);color:#8b929c;border-bottom:3px solid rgba(255,255,255,.12);transition:background .25s,color .25s,border-color .25s;white-space:nowrap;overflow:hidden}
#washshow .st span.on{background:var(--c);color:#0d1016;border-color:var(--c);box-shadow:0 0 18px var(--c)}#washshow .st span.done{color:#e6e8ec;border-color:var(--c)}
#washshow small{display:block;margin-top:6px;font:500 12px "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:none;color:#aeb4bd}
@media (max-width:640px){#washshow{bottom:10px;padding:6px 7px}#washshow b{font-size:14px;margin-bottom:5px}#washshow .st span{font-size:10px;letter-spacing:.02em}}
@media (max-height:520px){#washshow{bottom:6px;width:min(520px,70vw)}#washshow small{display:none}}`;
		document.head.appendChild( st );
		const el = document.createElement( 'div' ); el.id = 'washshow'; el.innerHTML = '<b></b><div class="st"></div><small></small>'; document.body.appendChild( el );
		BAR = { el, b: el.querySelector( 'b' ), st: el.querySelector( '.st' ), h: el.querySelector( 'small' ), cur: - 2 };

	}

	BAR.b.textContent = title; BAR.h.textContent = hint;
	BAR.st.innerHTML = stages.map( s => `<span style="--c:#${ HEX[ s ].toString( 16 ).padStart( 6, '0' ) }">${ t( NAME[ s ] ) }</span>` ).join( '' );
	BAR.stages = stages; BAR.cur = - 2; BAR.el.style.display = 'block'; document.body.classList.add( 'wash-on' );

}

export function barSet( stage ) {

	if ( ! BAR || BAR.cur === stage ) return; BAR.cur = stage;
	const i = BAR.stages.indexOf( stage );
	[ ...BAR.st.children ].forEach( ( s, j ) => { s.classList.toggle( 'on', j === i ); s.classList.toggle( 'done', i >= 0 ? j < i : false ); } );

}

export function barHide() { if ( BAR ) { BAR.el.style.display = 'none'; } document.body.classList.remove( 'wash-on' ); }
