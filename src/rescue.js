// The rescue mode in the scene (Martin, 26 Dec 2026): the fire engine out of Lilleküla and the ambulance out of Retke tee 1. The parked vehicles, the pillar in
// the open bay, the run itself (called by modes.js), fire, smoke and crew at the spot, blue lights, the siren and the panel. Rules and callouts: src/rescue-core.js.
// Notes: .claude/rules/rescue.md
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildCar, carModel } from './car.js';
import { nextIdle } from './idle.js';
import { stagger } from './reveal.js';
import { t } from './i18n.js';
import { SITES, JOBS, jobsOf, boardOf, randomJob, hospitalFor, STOP_R, STOP_KMH, STOP_S, WORK_S, KNOCK, KNOCK_MIN, KNOCK_GAP, ROLL, patientStep, patientKnock, lossS, RescueBook } from './rescue-core.js';
import { Siren, TONES, TONE_NAME } from './siren.js';
import { RESCUE_CARS } from './badges.js';
import './rescue.css';

const SHOW = 170, HIDE = 230, SEE = 1100; // metres: the parked vehicle, the smoke
const isRescue = id => !! RESCUE_CARS[ id ];
const _v = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3();

// ---- fire, smoke, steam and the water jets: one draw. Every quad flies its own path in the vertex shader; k: 0 smoke, 1 flame, 2 water
const N_SMOKE = 46, N_FLAME = 34, N_WATER = 40;
function plume() {

	const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry( 1, 1 ); g.index = q.index; g.setAttribute( 'position', q.attributes.position ); g.setAttribute( 'uv', q.attributes.uv );
	const n = N_SMOKE + N_FLAME + N_WATER, a = new Float32Array( n * 4 ); let r = 7; const rnd = () => ( r = ( r * 16807 ) % 2147483647 ) / 2147483647;
	for ( let i = 0; i < n; i ++ ) { a[ i * 4 ] = rnd(); a[ i * 4 + 1 ] = rnd() * 2 - 1; a[ i * 4 + 2 ] = rnd() * 2 - 1; a[ i * 4 + 3 ] = i < N_SMOKE ? 0 : i < N_SMOKE + N_FLAME ? 1 : 2; }
	g.setAttribute( 'sd', new THREE.InstancedBufferAttribute( a, 4 ) ); g.instanceCount = n;
	const m = new THREE.ShaderMaterial( { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
		uniforms: { T: { value: 0 }, fire: { value: 0 }, smoke: { value: 0 }, steam: { value: 0 }, jet: { value: 0 }, wide: { value: 1 }, A: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3() } },
		vertexShader: `attribute vec4 sd; uniform float T, fire, smoke, jet, wide; uniform vec3 A, B; varying vec2 vU; varying vec4 vS; varying float vL;
void main() { float k = sd.w, l; vec3 p; float s; vU = uv - 0.5; vS = sd;
	if ( k < 0.5 ) { l = fract( T * 0.085 + sd.x ); p = vec3( sd.y * wide + l * l * 9.0, 0.6 + l * 24.0, sd.z * wide + l * 3.0 ) + vec3( sd.z, 0.0, sd.y ) * l * 3.2; s = ( 1.4 + l * 8.5 ) * step( sd.x * 0.999, smoke ); }
	else if ( k < 1.5 ) { l = fract( T * ( 1.0 + 0.5 * sd.x ) + sd.x * 7.0 ); p = vec3( sd.y * wide * ( 1.0 - 0.5 * l ), l * ( 1.5 + 1.6 * fire ), sd.z * wide * 0.6 * ( 1.0 - 0.5 * l ) ); p.x += 0.2 * sin( T * 7.0 + sd.x * 40.0 ) * l; s = ( 1.5 - l ) * 1.15 * fire * step( 0.04, fire ); }
	else { l = fract( T * 1.1 + sd.x ); float side = sd.y > 0.0 ? 0.55 : -0.55; p = mix( A - B, vec3( sd.y * 0.7, 0.6 + sd.z * 0.6, sd.z * 0.5 ), l ); p.y += 4.0 * l * ( 1.0 - l ) * 1.8; p.x += side * ( 1.0 - l ); s = ( 0.22 + l * 0.9 ) * jet; }
	vL = l; vec4 mv = viewMatrix * vec4( B + p, 1.0 ); float a = sd.x * 6.28 + ( k < 0.5 ? T * 0.25 * sd.y : 0.0 ); mat2 R = mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ); if ( k > 0.5 && k < 1.5 ) R = mat2( 0.75, 0.0, 0.0, 1.35 );
	mv.xy += R * position.xy * s; gl_Position = projectionMatrix * mv; if ( s <= 0.001 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }`,
		fragmentShader: `uniform float T, steam; varying vec2 vU; varying vec4 vS; varying float vL;
float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
void main() { float r = length( vU ) * 2.0; if ( r > 1.0 ) discard; float w = n( vU * 4.0 + vS.xy * 17.0 ) * 0.6 + n( vU * 9.0 + vS.zx * 11.0 ) * 0.4;
	if ( vS.w < 0.5 ) { float a = ( 1.0 - r * r ) * smoothstep( 0.1, 0.6, w + 0.35 * ( 1.0 - r ) ) * smoothstep( 0.0, 0.06, vL ) * pow( 1.0 - vL, 0.9 ) * 0.9; vec3 c = mix( vec3( 0.035, 0.034, 0.036 ), vec3( 0.62, 0.64, 0.66 ), steam ) * ( 0.7 + 0.6 * w ) + 0.10 * vL; gl_FragColor = vec4( c * a, a ); }
	else if ( vS.w < 1.5 ) { float a = smoothstep( 1.0, 0.1, r + 0.45 * w - 0.1 ) * ( 1.0 - vL * vL ); vec3 c = mix( vec3( 3.2, 1.7, 0.42 ), vec3( 1.7, 0.28, 0.03 ), smoothstep( 0.0, 0.8, vL + r * 0.4 ) ); gl_FragColor = vec4( c * a, a * 0.25 ); }
	else { float a = ( 1.0 - r ) * ( 0.75 - 0.45 * vL ) * ( 0.5 + 0.6 * w ); gl_FragColor = vec4( vec3( 0.86, 0.93, 1.0 ) * a, a * 0.8 ); }
	#include <colorspace_fragment>
}` } );
	const o = new THREE.Mesh( g, m ); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; o.userData.sh = 1; return o;

}

// ---- people and the stretcher: public/models/rescue-people.glb (scripts/models/rescue/people.py), a node for every pose, one picture and one material for all;
// a group at the spot is merged into one mesh, so one draw. Asked for when a callout starts, so it is there before the vehicle is
let folkAsk = null; const FOLK = {};
const folkReady = () => folkAsk ||= ( () => { const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder ); return L.loadAsync( './models/rescue-people.glb' ); } )().then( o => {

	o.scene.updateMatrixWorld( true ); let map = null;
	o.scene.traverse( m => {

		if ( ! m.isMesh ) return; map ||= m.material.map; const g = new THREE.BufferGeometry(), src = m.geometry;
		for ( const k of [ 'position', 'normal', 'uv' ] ) { const q = src.attributes[ k ], n = q.itemSize, f = new Float32Array( q.count * n ); for ( let i = 0; i < q.count; i ++ ) for ( let j = 0; j < n; j ++ ) f[ i * n + j ] = q.getComponent( i, j ); g.setAttribute( k, new THREE.BufferAttribute( f, n ) ); } // (packed whole numbers cannot be turned and moved)
		g.setIndex( new THREE.BufferAttribute( Uint32Array.from( src.index.array ), 1 ) ); g.applyMatrix4( m.matrixWorld );
		if ( m.material.map && ( m.material.map.repeat.x !== 1 || m.material.map.offset.x ) ) { const t = m.material.map; t.updateMatrix(); const u = g.attributes.uv, v = new THREE.Vector2(); for ( let i = 0; i < u.count; i ++ ) { v.fromBufferAttribute( u, i ).applyMatrix3( t.matrix ); u.setXY( i, v.x, v.y ); } }
		let q = m; while ( q.parent && q.parent !== o.scene ) q = q.parent; FOLK[ q.name ] = g; src.dispose();

	} );
	if ( map ) { map.repeat.set( 1, 1 ); map.offset.set( 0, 0 ); map.anisotropy = 4; } FOLK.mat = new THREE.MeshLambertMaterial( { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16 } ); // (a little light of their own: with the sun behind them faces and dark clothes were black)

} ).catch( e => { folkAsk = null; throw e; } );
const person = ( P, n, x, z, yaw ) => P.push( [ n, x, z, yaw ] );
function people( P ) {

	const g = mergeGeometries( P.map( ( [ n, x, z, yaw ] ) => { const q = FOLK[ n ].clone(); q.rotateY( yaw ); q.translate( x, 0, z ); return q; } ) ), m = new THREE.Mesh( g, FOLK.mat ); m.castShadow = true; m.receiveShadow = true; return m;

}

export class Rescue {

	// o: scene, world, game, vehicle, store, audio(), level() (0 = silent), setEnv, warm, loan( id ), giveBack(), carId(), addr() -> Promise, toast, isTouch, keyName( action ), track, onDone( site, n )
	constructor( o ) {

		Object.assign( this, o ); this.o = o; this.book = new RescueBook( o.store ); this.T = 0; this.armed = false; this.still = 0; this.ring = null; this.spot = null; this.S = null;
		this.siren = new Siren( o.audio ); this.siren.tone = TONES.includes( o.store.get( 'siren', 'wail' ) ) ? o.store.get( 'siren', 'wail' ) : 'wail';
		this.park = Object.values( SITES ).map( s => ( { s, car: null, state: 0 } ) );
		this.fx = plume(); o.scene.add( this.fx ); // unseen: its shader is compiled behind the loading screen with the rest
		this.lamps = null; this.hud();

	}

	job( id ) { return JOBS.find( j => j.id === id ); }
	// the callout the pillar gives: the first fixed one without a time, then random ones
	async next( site ) {

		const j = jobsOf( site ).find( q => ! this.game.best( boardOf( q ) ) ); if ( j ) return j;
		return this.random( site );

	}
	async random( site ) { const A = await this.addr(); return randomJob( site, A || [] ) || jobsOf( site )[ 0 ]; }

	// ---------- a callout ----------
	start( job ) {

		const G = this.game, S = SITES[ job.site ]; if ( ! job || G.run && G.run.type !== 'rescue' ) return;
		this.clear(); this.book.find( job.site ); folkReady().catch( () => {} );
		G.run = { type: 'rescue', job, id: job.id ? boardOf( job ) : null, name: t( job.name ) + ' | ' + job.street, t: 0, pen: 0, hits: 0, rolls: 0, leg: 0, cond: 100, best: job.id ? G.best( boardOf( job ) ) : null, state: 'spawn', count: 0, to: { x: job.x, z: job.z }, rec: [], recT: 0, ghost: null, rival: null, km: 0, cool: 1, lastImp: 0, in: 0, v0: 0 };
		G.onRun && G.onRun(); this.loan( S.car );
		G.goTo( S.bay.x, S.bay.z, S.bay.yaw, true, S.y + 0.4 );
		G.setRoute( null, [ [ job.x, job.z ] ] ); G.hold = true; G.panel(); this.site = S; this.siren.on = false;
		this.track( 'rescue', 'start', job.id || 'random', job.what );

	}

	// the way out of the bay is filmed from the forecourt: the chase camera had its back against the garage wall. true = the picture is ours (main.js updateCamera)
	show( cam ) {

		const r = this.game.run; if ( ! r || r.type !== 'rescue' || r.out || r.state === 'done' || r.state === 'spawn' ) return false;
		const S = SITES[ r.job.site ], p = this.vehicle.vpos || this.vehicle.pos; if ( Math.hypot( p.x - S.bay.x, p.z - S.bay.z ) > 11.5 || Math.abs( p.y - S.y ) > 4 ) { r.out = true; return false; }
		cam.position.set( S.cam[ 0 ], S.cam[ 2 ], S.cam[ 1 ] ); cam.lookAt( p.x, p.y + 0.6, p.z ); const f = cam.aspect < 1 ? 70 : 48; if ( cam.fov !== f ) { cam.fov = f; cam.updateProjectionMatrix(); }
		return true;

	}

	target() { const r = this.game.run; return r && r.type === 'rescue' && r.state !== 'done' ? { x: r.to.x, z: r.to.z, kind: r.leg ? 'med' : r.job.site } : null; }

	// modes.js, every frame of the run
	run( r, dt ) {

		const G = this.game, v = this.vehicle, p = v.pos, kmh = Math.abs( v.speed ) * 3.6; r.dist = Math.hypot( p.x - r.to.x, p.z - r.to.z );
		if ( r.state === 'count' && r.go && ! r.told ) { r.told = true; G.pop( t( 'VÄLJAKUTSE' ), 'bad', 4, r.name ); if ( ! this.siren.on ) this.setSiren( true ); }
		if ( r.state === 'work' ) { this.work( r, dt ); return; } // (held: modes.js does not count the seconds)
		if ( r.state !== 'run' || G.hold ) return;
		G.record( r, dt ); r.km += Math.abs( v.speed ) * dt / 1000; r.cool -= dt;
		// knocks and roll-overs cost seconds; on the way to hospital they hurt the patient as well
		const imp = v.impact || 0;
		if ( imp > KNOCK_MIN && imp > r.lastImp + 0.06 && r.cool <= 0 && v.hitKind !== 'ground' ) { r.cool = KNOCK_GAP; r.hits ++; r.t += KNOCK; r.pen += KNOCK; if ( r.leg ) r.cond = patientKnock( r.cond, imp ); G.pop( `+${KNOCK} s`, 'pen', 1.6, t( 'KOLKS' ) + ( r.leg ? ` | ${t( 'patsient' )} ${Math.round( r.cond )}%` : '' ) ); }
		r.lastImp = imp;
		_up.set( 0, 1, 0 ).applyQuaternion( v.quat );
		if ( _up.y < 0.35 && ! r.over ) { r.over = true; r.rolls ++; r.t += ROLL; r.pen += ROLL; if ( r.leg ) r.cond = patientKnock( r.cond, 1 ); G.pop( t( 'ÜMBER!' ), 'bad', 2.4, `+${ROLL} s | ${t( r.job.site === 'fire' ? 'vesi paagis viis üle' : 'liiga kiire kurv' )}` ); } else if ( _up.y > 0.9 ) r.over = false;
		if ( r.leg ) {

			const dec = dt > 0 ? ( r.v0 - Math.abs( v.speed ) ) / dt / 9.81 : 0; r.dec = ( r.dec || 0 ) + ( dec - ( r.dec || 0 ) ) * Math.min( 1, dt * 6 );
			r.cond = patientStep( r.cond, dt, v.angVel.y * v.speed / 9.81, r.dec );
			if ( r.cond <= 0 ) return this.lost( r );

		}
		r.v0 = Math.abs( v.speed );
		r.in = r.dist < STOP_R && kmh < STOP_KMH ? r.in + dt : 0;
		if ( r.dist < STOP_R && ! r.hint ) { r.hint = true; G.pop( t( 'PEATU SIIN' ), '', 1.6 ); }
		if ( r.in >= STOP_S ) { r.in = 0; if ( r.leg ) this.finish( r ); else { r.state = 'work'; r.w = 0; G.hold = true; this.siren.on = false; this.crew( r ); } }

	}

	// the crew at work: the fire goes out, or the patient comes aboard
	work( r, dt ) {

		const L = WORK_S[ r.job.what ], G = this.game; r.w += dt; const k = Math.min( 1, r.w / L ), u = this.fx.material.uniforms, sp = this.spot;
		if ( sp && r.job.site === 'fire' ) { u.jet.value = r.w > 0.6 && k < 0.95 ? 1 : 0; sp.fire = sp.fire0 * Math.max( 0, 1 - Math.max( 0, k - 0.15 ) * 1.35 ); sp.steam = Math.min( 1, k * 1.5 ); }
		if ( r.w < L ) return;
		u.jet.value = 0; G.hold = false;
		if ( r.job.site === 'fire' ) return this.finish( r );
		const h = hospitalFor( r.job.x, r.job.z ); r.leg = 1; r.state = 'run'; r.to = { x: h.x, z: h.z }; r.hosp = h; r.hint = false; r.cool = 1; r.v0 = 0; r.dec = 0;
		if ( sp ) { sp.folk = null; if ( sp.crew ) { this.scene.remove( sp.crew ); sp.crew.geometry.dispose(); sp.crew = null; } }
		G.setRoute( null, [ [ h.x, h.z ] ] ); this.siren.on = true; G.pop( t( 'PATSIENT PEAL' ), 'good', 4, `${t( h.name )} | ${t( 'sõida sujuvalt, iga järsk pööre loeb' )}` );

	}

	finish( r ) {

		const G = this.game, S = SITES[ r.job.site ]; r.state = 'done'; this.siren.on = false;
		if ( r.leg ) { r.loss = lossS( r.cond ); r.t += r.loss; }
		const tm = r.t, isBest = !! r.id && ( ! r.best || tm < r.best.t ), prev = r.best ? r.best.t : null, n = this.book.add( S.id );
		if ( this.xp ) { this.xp.award( 'rescue', Math.round( Math.max( 60, Math.min( 260, 60 + 30 * r.km ) ) * ( r.hits + r.rolls ? 1 : 1.25 ) ), t( r.job.site === 'fire' ? 'Päästetud' : 'Patsient kohal' ) ); if ( isBest && r.best ) this.xp.award( 'best' ); }
		if ( r.id ) { if ( isBest ) { r.best = { t: tm, car: S.car }; G.store.set( 'best.' + r.id, r.best ); } G.onTime && G.onTime( r.id, tm, S.car, G.recData( r.rec ) ); }
		G.pop( `${t( r.leg ? 'PATSIENT HAIGLAS' : 'TULI KUSTUTATUD' )}`, 'good', 4, this.fmt( tm ) ); G.audio.bov && G.audio.bov( 0.8 );
		this.track( 'rescue', 'done', r.job.id || 'random', Math.round( tm ), r.hits, r.leg ? Math.round( r.cond ) : '' );
		const need = RESCUE_CARS[ S.car ].n; this.onDone( S.id, n );
		G.onFinish && G.onFinish( { kind: 'rescue', id: r.id, job: r.job, name: r.name, t: tm, prev, isBest, hits: r.hits, rolls: r.rolls, penS: r.pen, cond: r.leg ? r.cond : null, loss: r.loss || 0, n, need, km: r.km } );
		if ( ! r.id ) setTimeout( () => { if ( G.run === r ) G.stop(); }, 4500 );

	}

	lost( r ) { const G = this.game; r.state = 'done'; this.siren.on = false; G.pop( t( 'PATSIENT VAJAB TEIST BRIGAADI' ), 'bad', 5, t( 'liiga järsk sõit' ) ); this.track( 'rescue', 'lost', r.job.id || 'random' ); setTimeout( () => { if ( G.run === r ) G.stop(); }, 3500 ); }

	// modes.js stop(): the player's own car comes back
	end() { this.clear(); this.siren.on = false; this.giveBack(); }

	// ---------- the spot ----------
	clear() {

		const s = this.spot; this.spot = null; this.fx.visible = false; this.fx.material.uniforms.jet.value = 0;
		if ( ! s ) return; s.dead = true;
		if ( s.crew ) { this.scene.remove( s.crew ); s.crew.geometry.dispose(); }
		for ( const c of s.cars ) { this.scene.remove( c.root, c.shadow ); c.dispose(); }

	}

	// where it burns: the nearest house front round the stopping point, found once the houses there are in
	seek( r ) {

		const J = r.job, W = this.world, gy = W.ground( J.x, J.z, W.height( J.x, J.z ) + 3 ); let b = null;
		_o.set( J.x, gy + 2.6, J.z );
		for ( let i = 0; i < 24; i ++ ) { const a = i / 24 * Math.PI * 2; _d.set( Math.sin( a ), 0, Math.cos( a ) ); const h = W.raycast( _o, _d, 45 ); if ( h && h.distance > 5 && ( ! b || h.distance < b.d ) ) b = { d: h.distance, dx: _d.x, dz: _d.z }; }
		return b ? { ...b, gy } : { d: 14, dx: 0, dz: 1, gy, none: true };

	}

	place( r ) {

		const J = r.job, q = this.seek( r ), W = this.world, sp = this.spot = { cars: [], crew: null, fire: 0, fire0: 0, steam: 0, smoke: 1, wide: 1, q }, u = this.fx.material.uniforms;
		const off = J.what === 'house' ? q.d - 0.4 : Math.min( q.d - 2.5, 8.5 ), x = J.x + q.dx * off, z = J.z + q.dz * off, y = W.ground( x, z, q.gy + 2 );
		sp.x = x; sp.z = z; sp.y = y;
		if ( J.what === 'house' ) { sp.fire0 = 1.25; sp.wide = 1.5; u.B.value.set( x, y + 3.6, z ); }
		else if ( J.what === 'car' ) { sp.fire0 = 1; sp.wide = 0.9; u.B.value.set( x, y + 0.9, z ); }
		else if ( J.what === 'crash' ) { sp.fire0 = J.site === 'fire' ? 0.55 : 0; sp.smoke = 0.35; sp.wide = 0.6; u.B.value.set( x, y + 0.8, z ); }
		else { sp.smoke = 0; }
		sp.fire = sp.fire0;
		if ( J.what === 'car' ) this.wreck( sp, 'sierra', x, z, y, Math.atan2( q.dz, - q.dx ) + 0.3 );
		if ( J.what === 'crash' ) { const a = Math.atan2( q.dz, - q.dx ); this.wreck( sp, 'sierra', x, z, y, a ); this.wreck( sp, 'touring', x + q.dz * 3.4 - q.dx * 0.9, z - q.dx * 3.4 - q.dz * 0.9, y, a + 1.15 ); }
		// before the crew comes: somebody who waves them in, and the patient on the ground
		const P = [], back = Math.atan2( - q.dx, - q.dz ), wx = J.x + q.dx * Math.min( 6.5, q.d - 1.5 ), wz = J.z + q.dz * Math.min( 6.5, q.d - 1.5 ), side = [ q.dz, - q.dx ];
		person( P, 'civil', - side[ 0 ] * 3, - side[ 1 ] * 3, back ); if ( J.site === 'med' ) person( P, 'sick', 0, 0, back + 1.5 );
		sp.px = wx; sp.pz = wz; this.folk( sp, P );

	}
	folk( sp, P ) {

		if ( sp.crew ) { this.scene.remove( sp.crew ); sp.crew.geometry.dispose(); sp.crew = null; }
		const x = sp.px, z = sp.pz; sp.fy = this.world.ground( x, z, sp.y + 2 ); sp.folk = P;
		folkReady().then( () => { if ( sp.dead || sp.folk !== P ) return; const m = sp.crew = people( P ); m.position.set( x, sp.fy, z ); stagger( m ); this.scene.add( m ); } ).catch( () => {} );

	}

	crew( r ) {

		const sp = this.spot; if ( ! sp ) return; const v = this.vehicle.pos, P = [], u = this.fx.material.uniforms, dx = sp.x - v.x, dz = sp.z - v.z, l = Math.hypot( dx, dz ) || 1, yaw = Math.atan2( dx, dz );
		if ( r.job.site === 'fire' ) {

			// two on the hose between the engine and the fire, one by the engine
			const k = Math.min( l - 3.2, Math.max( 2.6, l * 0.5 ) ), cx = v.x + dx / l * k, cz = v.z + dz / l * k; sp.px = cx; sp.pz = cz;
			person( P, 'ff_hose', dz / l * 0.6, - dx / l * 0.6, yaw ); person( P, 'ff_hose', - dz / l * 0.6, dx / l * 0.6, yaw ); person( P, 'ff_show', - dx / l * 1.5 + dz / l * 1.9, - dz / l * 1.5 - dx / l * 1.9, yaw + 0.3 );
			this.folk( sp, P ); u.A.value.set( cx + dx / l * 0.85, sp.fy + 1.3, cz + dz / l * 0.85 );

		} else {

			// the stretcher with the patient, a medic at each end, a third one showing the way
			const k = Math.min( 4.2, l ); sp.px = v.x + dx / l * k; sp.pz = v.z + dz / l * k; const nx = dx / l, nz = dz / l;
			person( P, 'bed', 0, 0, yaw ); person( P, 'medic', - nx * 1.38, - nz * 1.38, yaw ); person( P, 'medic', nx * 1.42, nz * 1.42, yaw + Math.PI ); person( P, 'medic_show', nz * 1.5 - nx * 0.4, - nx * 1.5 - nz * 0.4, yaw + 0.9 ); this.folk( sp, P );

		}

	}

	wreck( sp, id, x, z, y, yaw ) {

		carModel( id ).then( () => nextIdle() ).then( () => {

			if ( sp.dead ) return; const c = buildCar( id, 2, { still: true } ); if ( this.setEnv ) this.setEnv( c );
			c.root.position.set( x, y + 0.56, z ); c.root.rotation.y = yaw; c.shadow.position.set( x, y + 0.03, z ); c.shadow.rotation.z = yaw;
			const go = () => { if ( sp.dead ) return c.dispose(); stagger( c.root ); stagger( c.shadow ); this.scene.add( c.root, c.shadow ); sp.cars.push( c ); };
			this.warm ? this.warm( c ).then( go, go ) : go();

		} ).catch( () => {} );

	}

	// ---------- the vehicles in their bays ----------
	parked( x, z ) {

		for ( const q of this.park ) {

			const S = q.s, d = Math.hypot( S.bay.x - x, S.bay.z - z ), want = this.carId() !== S.car && d < ( q.state ? HIDE : SHOW );
			if ( ! want && q.state ) { if ( q.car ) { this.scene.remove( q.car.root, q.car.shadow ); q.car.dispose(); q.car = null; } q.state = 0; }
			else if ( want && ! q.state ) {

				q.state = 1;
				carModel( S.car ).then( () => nextIdle() ).then( () => {

					if ( q.state !== 1 ) return; const c = buildCar( S.car, 0, { still: true } ), y = this.world.ground( S.bay.x, S.bay.z, S.y + 1 ); if ( this.setEnv ) this.setEnv( c );
					c.root.position.set( S.bay.x, y + 0.56, S.bay.z ); c.root.rotation.y = S.bay.yaw; c.shadow.position.set( S.bay.x, y + 0.04, S.bay.z ); c.shadow.rotation.z = S.bay.yaw;
					const go = () => { if ( q.state !== 1 ) return c.dispose(); stagger( c.root ); stagger( c.shadow ); this.scene.add( c.root, c.shadow ); q.car = c; q.state = 2; };
					this.warm ? this.warm( c ).then( go, go ) : go();

				}, () => { q.state = 0; } );

			}

		}

	}

	// the pillar in the open bay: the first time through the gate finds the place; standing in it gives a callout
	gate( dt, p, kmh ) {

		const G = this.game; let near = null;
		for ( const S of Object.values( SITES ) ) if ( Math.hypot( S.gate.x - p.x, S.gate.z - p.z ) < 30 && Math.abs( p.y - S.y ) < 4 ) near = S;
		if ( ! near ) { this.armed = true; this.still = 0; return; }
		const d = Math.hypot( near.gate.x - p.x, near.gate.z - p.z );
		if ( d > 9 ) this.armed = true;
		if ( d < 15 && this.book.find( near.id ) ) { G.pop( t( near.name ), 'good', 4.5, t( 'LEITUD | väljakutsed on nüüd avatud ka menüüs' ) ); this.track( 'rescue', 'found', near.id ); this.xp && this.xp.award( 'rescue', 75, t( near.id === 'fire' ? 'Päästekomando leitud' : 'Kiirabibaas leitud' ) ); }
		if ( this.armed && ! G.run && ! G.cine && d < 3.4 && kmh < 4 ) { this.still += dt; if ( this.still > 0.8 ) { this.still = 0; this.armed = false; this.next( near.id ).then( j => { if ( ! G.run ) this.start( j ); } ); } } else this.still = 0;

	}

	// ---------- lights and siren ----------
	setSiren( on ) { this.siren.on = on; }
	tone( id ) { this.siren.set( id ); this.store.set( 'siren', id ); this.siren.on = true; }
	// the keys, only in a rescue vehicle: H siren, J the next tone, L the air horn. true = taken
	key( a ) {

		if ( ! isRescue( this.carId() ) ) return false;
		if ( a === 'horn' ) this.setSiren( ! this.siren.on ); else if ( a === 'hop' ) this.tone( this.siren.on ? TONES[ ( TONES.indexOf( this.siren.tone ) + 1 ) % TONES.length ] : this.siren.tone ); else if ( a === 'airhorn' ) { this.siren.want = this.siren.want || this.level(); this.siren.horn( 0.9 ); } else return false;
		this.paint( true ); return true;

	}

	// the model's blue glass flashes: left and right take turns in double flashes; a glow over the roof seen from afar
	blue( car ) {

		if ( ! car || ! car.real ) return; let L = car.root.userData.blue;
		if ( ! L ) { L = car.root.userData.blue = []; car.root.traverse( o => { if ( o.isMesh ) for ( const m of [].concat( o.material ) ) if ( m.name === 'blue' && ! L.includes( m ) ) L.push( m ); } ); }
		const on = this.siren.on || this.game.run && this.game.run.type === 'rescue' && this.game.run.state !== 'done', u = this.T * 2.1 % 1, f = on && ( u < 0.12 || u > 0.2 && u < 0.32 || u > 0.5 && u < 0.62 || u > 0.7 && u < 0.82 ) ? 1 : 0;
		for ( const m of L ) { if ( m.emissive ) m.emissive.setRGB( 0.02 * f, 0.16 * f, on ? 0.3 + 2.4 * f : 0.18 ); }
		if ( ! this.glow ) { const c = document.createElement( 'canvas' ); c.width = c.height = 64; const x = c.getContext( '2d' ), g = x.createRadialGradient( 32, 32, 1, 32, 32, 32 ); g.addColorStop( 0, 'rgba(190,220,255,1)' ); g.addColorStop( 0.25, 'rgba(50,120,255,.65)' ); g.addColorStop( 1, 'rgba(20,60,255,0)' ); x.fillStyle = g; x.fillRect( 0, 0, 64, 64 );
			const m = new THREE.SpriteMaterial( { map: new THREE.CanvasTexture( c ), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true } ); this.glow = [ 0, 1 ].map( () => { const s = new THREE.Sprite( m ); s.scale.setScalar( 1.5 ); s.userData.sh = 1; s.visible = false; return s; } ); }
		const S = car.id === 'scania' ? [ 0.75, 2.86, 3.25 ] : [ 0.62, 2.45, 0.95 ];
		this.glow.forEach( ( s, i ) => { if ( s.parent !== car.body ) { car.body.add( s ); s.position.set( ( i ? - 1 : 1 ) * S[ 0 ], S[ 1 ] - 0.56, S[ 2 ] ); } s.visible = !! on && ( i ? u > 0.5 && f > 0 : u < 0.5 && f > 0 ); } );

	}

	// ---------- the panel ----------
	hud() {

		const e = this.el = document.createElement( 'div' ); e.id = 'resc';
		e.innerHTML = `<div class="rg"><span class="tank"><i></i></span><em></em></div><div class="rb"><button data-a="horn"></button><button data-a="hop"></button><button data-a="airhorn"></button></div>`;
		( document.getElementById( 'hud' ) || document.body ).append( e );
		for ( const b of e.querySelectorAll( 'button' ) ) b.addEventListener( 'pointerdown', x => { x.preventDefault(); x.stopPropagation(); this.key( b.dataset.a ); } );
		this.hudT = 0;

	}
	paint( now ) {

		const e = this.el, id = this.carId(), on = isRescue( id ) && this.playing; if ( e.classList.contains( 'on' ) !== on ) e.classList.toggle( 'on', on ); if ( ! on ) return;
		const r = this.game.run && this.game.run.type === 'rescue' ? this.game.run : null, tk = this.vehicle.tank, risk = tk ? tk.risk : 0, med = r && r.leg;
		const w = e.querySelector( '.tank' ), i = w.firstChild; if ( id === 'scania' ) i.style.transform = `rotate(${( ( tk ? tk.th : 0 ) * 57.3 ).toFixed( 1 )}deg)`;
		if ( ( this.hudT -= now ? 9 : 0.016 ) > 0 ) return; this.hudT = 0.1;
		e.dataset.m = med ? 'med' : id === 'scania' ? 'water' : 'none'; e.classList.toggle( 'hot', risk > 0.62 || !! med && r.cond < 45 );
		if ( med ) i.style.width = r.cond + '%'; else i.style.width = '';
		e.querySelector( 'em' ).textContent = med ? `${t( 'Patsient' )} ${Math.round( r.cond )}%` : risk > 0.62 ? t( 'LÄHEB ÜMBER' ) : t( 'Vesi 2800 l' );
		const [ a, b, c ] = e.querySelectorAll( 'button' ), key = k => this.isTouch ? '' : `<kbd>${this.keyName( k )}</kbd>`;
		const h = [ `${key( 'horn' )}${t( this.siren.on ? 'Sireen sees' : 'Sireen' )}`, `${key( 'hop' )}${t( TONE_NAME[ this.siren.tone ] )}`, `${key( 'airhorn' )}${t( 'Pasun' )}` ];
		[ a, b, c ].forEach( ( q, k ) => { if ( q._h !== h[ k ] ) { q._h = h[ k ]; q.innerHTML = h[ k ]; } } ); a.classList.toggle( 'on', this.siren.on ); b.classList.toggle( 'mad', this.siren.tone === 'mad' );

	}

	// every frame while driving. playing: in the city, no menu, no pause
	update( dt, playing, car ) {

		const G = this.game, p = this.vehicle.pos, r = G.run && G.run.type === 'rescue' ? G.run : null; this.playing = playing; this.T += dt;
		this.siren.update( dt, playing && isRescue( this.carId() ) ? this.level() : 0 );
		if ( ! isRescue( this.carId() ) ) this.siren.on = false; else this.blue( car );
		this.paint();
		if ( ! playing ) return;
		if ( ( this.pT = ( this.pT || 0 ) - dt ) <= 0 ) { this.pT = 0.4; this.parked( p.x, p.z ); }
		this.gate( dt, p, Math.abs( this.vehicle.speed ) * 3.6 );
		// the ring where to stop
		if ( G.beacons ) { const T = this.target(); if ( T && ! this.ring ) this.ring = G.beacons.pillar( 'fire', false, 0, - 999, 0, 0.85 ); const R = this.ring; if ( R ) { if ( T ) { const y = this.world.ground( T.x, T.z, this.world.height( T.x, T.z ) + 3 ); R.g.position.set( T.x, y, T.z ); G.beacons.paint( R, T.kind, false ); } G.beacons.show( R, !! T && r.state !== 'work', true, dt ); } }
		// the spot: smoke from afar, the fire's own place once the houses there are in
		if ( r ) {

			const d = Math.hypot( r.job.x - p.x, r.job.z - p.z ), u = this.fx.material.uniforms;
			if ( ! this.spot && d < 260 && r.state !== 'done' ) { this.sk = ( this.sk || 0 ) - dt; if ( this.sk <= 0 ) { this.sk = 1; const q = this.seek( r ); if ( ! q.none || d < 90 ) this.place( r ); } }
			const s = this.spot, far = ! s && r.job.what !== 'ill' && r.job.site === 'fire' && d < SEE;
			if ( far ) { u.B.value.set( r.job.x, this.world.height( r.job.x, r.job.z ) + 3, r.job.z ); u.fire.value = 0; u.smoke.value = r.job.what === 'crash' ? 0.35 : 1; u.steam.value = 0; u.wide.value = 1.5; }
			if ( s ) { u.fire.value = s.fire; u.smoke.value = s.smoke; u.steam.value = s.steam; u.wide.value = s.wide; }
			this.fx.visible = far || !! s && ( s.smoke > 0 || s.fire > 0 ) && d < SEE; u.T.value = this.T;

		}

	}

}
