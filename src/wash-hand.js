import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { drops, dropsAfter, noise, SPONGE, CLOTH_ST } from './wash-show.js';

// The hand wash's show (Martin, 25 Dec 2026: "something cheap but satisfying"; he picked the invisible crew of two ideas;
// .claude/rules/carwash.md "The invisible crew"). Nobody is there: a bucket lands beside the car, three sponges hop out of it,
// scrub one flank each and the roof in three strokes on the beat (the dirt goes and white foam lies exactly where a sponge has
// been), a cloth pulls the foam off in one long stroke from nose to tail and leaves a shine, the sponges plop back into the bucket.
// One set for the whole game (`crew()`), out of the picture but while a hand wash runs: 5 draws. The group stands on the car's own
// body, so everything here is in the car's frame: x across, y up from the ground, z towards the nose. The drops and the noise are
// the drive-through's (src/wash-show.js), the foam and the dirt src/dirt.js.

const T_HOP = 0.75, T_RUB = 1.35, STROKE = 0.95, T_CLOTH = T_RUB + 3 * STROKE + 0.35, CLOTH = 1.7, T_BACK = T_CLOTH + CLOTH + 0.15, GAP = 0.28;
export const HAND_TIME = T_BACK + 2 * GAP + 1.25; // seconds, all of it
const cl = x => Math.max( 0, Math.min( 1, x ) ), ease = t => t * t * ( 3 - 2 * t ), mix = ( a, b, k ) => a + ( b - a ) * k;
const WHITE = new THREE.Color( 0xffffff ), WATER = new THREE.Color( 0xe4f3ff );
const ROWS = 5, COLS = 27; // the cloth: along the car, across it
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _o = new THREE.Vector3();

const tint = ( g, hex, fn ) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute( 'uv' ); const n = q.attributes.position.count, C = new Float32Array( n * 3 ), c = new THREE.Color(); for ( let i = 0; i < n; i ++ ) { c.setHex( fn ? fn( q.attributes.position, i ) : hex ); C[ i * 3 ] = c.r; C[ i * 3 + 1 ] = c.g; C[ i * 3 + 2 ] = c.b; } q.setAttribute( 'color', new THREE.BufferAttribute( C, 3 ) ); return q; };
// a heap of suds: a few white balls
const suds = ( list, n, r, y, s ) => { for ( let i = 0; i < n; i ++ ) { const a = i * 2.4, d = r * Math.sqrt( ( i + 0.5 ) / n ); list.push( tint( new THREE.IcosahedronGeometry( s * ( 0.8 + 0.4 * ( ( i * 7 ) % 5 ) / 5 ), 1 ).translate( Math.cos( a ) * d, y - d * 0.12, Math.sin( a ) * d ), 0xffffff ) ); } };

class Crew {

	constructor( warm ) {

		const mat = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.85, metalness: 0 } );
		const G = this.group = new THREE.Group(); G.visible = false; G.name = 'washcrew';
		// the bucket: blue, a steel handle, suds over the rim
		const b = [ tint( new THREE.CylinderGeometry( 0.25, 0.19, 0.42, 22, 1, true ).translate( 0, 0.21, 0 ), 0x1f6fd6 ), tint( new THREE.CylinderGeometry( 0.265, 0.265, 0.035, 22 ).translate( 0, 0.405, 0 ), 0x3c8cf0 ), tint( new THREE.TorusGeometry( 0.26, 0.012, 6, 18, Math.PI ).rotateX( 0.95 ).translate( 0, 0.4, 0 ), 0xc9d0d8 ) ];
		suds( b, 13, 0.2, 0.44, 0.075 );
		this.bucket = new THREE.Mesh( mergeGeometries( b ), mat );
		// a sponge: yellow, a green scouring side, suds on the side that rubs (-y)
		const s = [ tint( new RoundedBoxGeometry( 0.27, 0.17, 0.42, 3, 0.05 ), 0, ( P, i ) => P.getY( i ) > 0.045 ? 0x2f9e4f : 0xffc928 ) ];
		for ( let i = 0; i < 9; i ++ ) { const a = i / 9 * 6.283; s.push( tint( new THREE.IcosahedronGeometry( 0.05 + 0.02 * ( i % 3 ), 1 ).translate( Math.cos( a ) * 0.14, - 0.075, Math.sin( a ) * 0.21 ), 0xffffff ) ); }
		const sg = mergeGeometries( s );
		this.sponge = [ 0, 1, 2 ].map( () => new THREE.Mesh( sg, mat ) );
		// the cloth: a sheet whose points are laid on the car every frame
		const cg = new THREE.PlaneGeometry( 1, 1, COLS - 1, ROWS - 1 ), C = new Float32Array( ROWS * COLS * 3 ), k = new THREE.Color();
		for ( let r = 0; r < ROWS; r ++ ) for ( let c = 0; c < COLS; c ++ ) { k.setHex( r === 0 || r === ROWS - 1 ? 0xffffff : 0xff7a1a ); k.toArray( C, ( r * COLS + c ) * 3 ); }
		cg.deleteAttribute( 'uv' ); cg.setAttribute( 'color', new THREE.BufferAttribute( C, 3 ) ); cg.attributes.position.setUsage( THREE.DynamicDrawUsage );
		this.cloth = new THREE.Mesh( cg, new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide } ) ); this.cloth.frustumCulled = false;
		for ( const m of [ this.bucket, ...this.sponge, this.cloth ] ) { m.castShadow = m.receiveShadow = true; G.add( m ); }
		this.on = false; this.t = 0;
		if ( warm ) Promise.resolve( warm( G ) ).catch( () => {} ); // its programs are linked before the first wash, not on a drawn frame

	}

	// o: { scene, audio, dirt, world, w (the wash) }: the car stands
	begin( o ) {

		const D = this.dirt = o.dirt, B = D.box, root = D.car.root;
		this.audio = o.audio; this.on = true; this.t = 0; this.beat = - 1; this.done = - 1; this.acc = 0; this.said = {};
		if ( this.group.parent !== o.scene ) o.scene.add( this.group );
		this.drops = drops( o.scene ); this.noise = noise( o.audio );
		root.updateMatrixWorld( true ); this.place();
		// which corner of the car the bucket and the eye take: the open yard's side (the building stands at +u), and nothing solid there
		const X = B.max.x, w = o.w, free = p => ! o.world.closest( p, 0.45 );
		let best = - 1e9;
		for ( const sx of [ - 1, 1 ] ) for ( const sz of [ - 1, 1 ] ) {

			_a.set( sx * ( X + 0.75 ), 0.6, sz * B.max.z * 0.5 ); this.group.localToWorld( _a );
			let s = free( _a ) ? 0 : - 2;
			_b.set( sx, 0, sz ).transformDirection( this.group.matrixWorld ); s -= _b.x * w.ux + _b.z * w.uz;
			for ( const d of [ 3.2, 4.4, 5.6 ] ) { this.eye( sx, sz, 0.8, d, 1.5, _a ); if ( ! free( _a ) ) s -= 1.2; }
			if ( s > best ) { best = s; this.sx = sx; this.sz = sz; }

		}

		// how far off the eye may stand at each part of its arc (a wall, a fence, a post in the way: nearer)
		this.far = 5.7; for ( const a of [ 0.45, 0.8, 1.15 ] ) for ( let d = 3; d <= 5.7; d += 0.45 ) { this.eye( this.sx, this.sz, a, d, 1.4, _a ); if ( ! free( _a ) ) { this.far = Math.min( this.far, Math.max( 3.2, d - 0.5 ) ); break; } }
		this.home = new THREE.Vector3( this.sx * ( X + 0.75 ), 0, this.sz * B.max.z * 0.5 );
		D.foamFree = true; D.band( 'foam', 0, 1, 0 ); D.flush();
		this.group.visible = true; this.last = [ null, null, null ];
		this.step( 0, 1 );

	}

	// on the car's body: its frame begins at the ground (the root's is at the axles' height, 0.6 m up), and the skin is measured in it
	place() { const r = this.dirt.car.body; r.getWorldPosition( this.group.position ); r.getWorldQuaternion( this.group.quaternion ); this.group.updateMatrixWorld( true ); }

	// a place round the car: `a` radians from the car's length towards its flank, on the corner ( sx, sz )
	eye( sx, sz, a, d, y, out ) { return this.group.localToWorld( out.set( sx * Math.sin( a ) * d, y, sz * Math.cos( a ) * d ) ); }

	// where sponge i lies on the car: row 0..2, f 0 nose .. 1 tail. Out: the point, and `n` the way out of the car there
	on3( i, row, f, out, n ) {

		const D = this.dirt, B = D.box, z = mix( B.max.z - 0.12, B.min.z + 0.12, f ), wob = Math.sin( f * 22 ) * 0.07;
		if ( i === 2 ) { const x = [ 0.52, 0, - 0.52 ][ row ] * B.max.x + wob; out.set( x, D.topAt( z, x ), z ); n.set( x * 0.25, 1, 0 ); }
		else { const s = i ? 1 : - 1, h = D.roofAt( z ), y = Math.min( [ 0.92, 0.62, 0.33 ][ row ] * Math.max( 0.75, h * 0.82 ), h - 0.1 ) + wob; out.set( s * D.flankAt( z, y ), y, z ); n.set( s, 0.12, 0 ); }
		n.normalize(); return out;

	}

	// every frame. few: 0..1 how many drops this device takes. Returns the stage for the bar
	step( dt, few = 1 ) {

		const D = this.dirt, t = this.t += dt, P = this.drops, H = this.home, floor = this.group.position.y - 0.03;
		this.place();
		const burst = ( p, n, up, spread, size, col = WHITE, gr = 0.6 ) => { _c.copy( p ); this.group.localToWorld( _c ); for ( let i = Math.ceil( n * few ); i > 0; i -- ) { const a = Math.random() * 6.283, r = Math.random() * spread; P.emit( _c, Math.cos( a ) * r, up * ( 0.5 + Math.random() * 0.7 ), Math.sin( a ) * r, 0.5 + Math.random() * 0.5, size * ( 0.6 + Math.random() * 0.8 ), col, 0.92, gr, 0.2, floor ); } };
		const once = ( k, at, fn ) => { if ( t >= at && ! this.said[ k ] ) { this.said[ k ] = 1; fn(); } };
		let rub = 0, air = 0;

		// the bucket: falls in, squashes, gives a little hop each time something lands in it
		{ const f = cl( t / 0.32 ); let y = ( 1 - f * f ) * 2.2, q = t > 0.32 ? Math.exp( - ( t - 0.32 ) * 9 ) * Math.cos( ( t - 0.32 ) * 26 ) * 0.22 : 0;
			for ( let i = 0; i < 3; i ++ ) { const s = t - ( T_BACK + i * GAP + 0.42 ); if ( s > 0 ) q += Math.exp( - s * 9 ) * Math.cos( s * 26 ) * 0.2; }
			this.bucket.position.set( H.x, y - 0.05, H.z ); this.bucket.scale.set( 1 + q * 0.6, 1 - q, 1 + q * 0.6 ); }
		once( 'land', 0.32, () => { burst( _a.set( H.x, 0.45, H.z ), 26, 2.6, 1.1, 0.13 ); this.note( 150, 70, 0.16, 0.3 ); } );

		// the sponges
		for ( let i = 0; i < 3; i ++ ) {

			const m = this.sponge[ i ], t0 = T_HOP + i * 0.1, tb = T_BACK + i * GAP, k = Math.floor( ( t - T_RUB ) / STROKE );
			let sq = 1; // squashed (under 1) or stretched along its height
			m.visible = t > t0 && t < tb + 0.42;
			if ( ! m.visible ) { once( 'plop' + i, tb + 0.42, () => { burst( _a.set( H.x, 0.5, H.z ), 20, 2.9, 0.9, 0.12 ); this.note( 620 + i * 130, 170 + i * 40, 0.13, 0.32 ); } ); this.last[ i ] = null; continue; }
			const rim = _o.set( H.x, 0.5, H.z );
			if ( t < T_RUB ) { // out of the bucket in an arc onto the car

				once( 'out' + i, t0, () => { burst( rim, 9, 2.2, 0.8, 0.1 ); this.note( 260 + i * 90, 620 + i * 120, 0.12, 0.2 ); } );
				const f = cl( ( t - t0 ) / ( T_RUB - t0 ) ), e = ease( f ); this.on3( i, 0, 0, _a, _b ); // (over the car, not through it)
				m.position.lerpVectors( rim, _a, e ); m.position.y += Math.sin( f * Math.PI ) * 1.25; this.lay( m, _b, e, f * 6.283 ); sq = 1 + 0.35 * Math.sin( f * Math.PI );

			} else if ( t < T_CLOTH - 0.35 && k < 3 ) { // three strokes on the beat, there and back and there

				const f = ease( cl( ( ( t - T_RUB ) / STROKE - k ) / 0.88 ) ), go = k % 2 ? 1 - f : f, v = Math.abs( f - ( this.last[ i ] && this.last[ i ].k === k ? this.last[ i ].f : f ) );
				// (a slow frame may not leave gaps: every step along the way between two pictures is rubbed)
				const from = this.last[ i ] && this.last[ i ].k === k ? this.last[ i ].f : 0, n = Math.max( 1, Math.ceil( Math.abs( f - from ) * 30 ) );
				for ( let q = 1; q <= n; q ++ ) { const g = mix( from, f, q / n ); this.on3( i, k, k % 2 ? 1 - g : g, _a, _b ); _a.y += D.car.body.position.y; D.scrub( _a, 0.3, 235 ); } // (the mask is in the root's frame)
				this.on3( i, k, go, _a, _b ); m.position.copy( _a ).addScaledVector( _b, 0.075 ); this.lay( m, _b, 1, Math.sin( go * 22 ) * 0.35 );
				rub = Math.max( rub, Math.min( 1, v / Math.max( 1e-3, dt ) * 0.7 ) ); sq = 0.72 + 0.1 * Math.sin( t * 34 + i );
				if ( v > 0 ) { this.acc += v * 55; while ( this.acc >= 1 ) { this.acc -= 1; burst( _a, 1, 0.9, 0.9, 0.12, WHITE, 0.4 ); } }
				this.last[ i ] = { k, f };
				if ( i === 0 && k !== this.beat ) { this.beat = k; [ 392, 494, 587 ].forEach( ( h, j ) => j <= k && this.note( h, h, 0.16, 0.1, j * 0.05 ) ); }

			} else { // done: off to the ground beside the bucket, there it bobs to the beat, then back in with a plop

				const f = cl( ( t - ( T_CLOTH - 0.35 ) ) / 0.55 ), sp = _c.set( H.x + this.sx * ( i === 1 ? 0.42 : 0.12 ), 0.1, H.z + ( i - 1 ) * 0.55 * ( i === 1 ? 0 : 1 ) );
				this.on3( i, 2, 1, _a, _b );
				if ( t < tb ) { m.position.lerpVectors( _a, sp, ease( f ) ); m.position.y += Math.sin( f * Math.PI ) * 1.5; const h = f >= 1 ? Math.abs( Math.sin( ( t - T_CLOTH ) * 6.6 + i ) ) : 0; m.position.y += h * 0.09; sq = f >= 1 ? 0.88 + h * 0.24 : 1; this.lay( m, _b, 1 - ease( f ), f * 6.283 ); }
				else { const g = cl( ( t - tb ) / 0.42 ); m.position.lerpVectors( sp, rim, g ); m.position.y += Math.sin( g * Math.PI ) * 0.95; sq = 1 + 0.35 * Math.sin( g * Math.PI ); this.lay( m, _b, 0, g * 6.283 ); }

			}

			m.scale.set( 2 - sq > 1.2 ? 1.2 : 2 - sq, sq, 2 - sq > 1.2 ? 1.2 : 2 - sq );

		}

		// the cloth: from the bucket's rim onto the nose, down the car, back over the rim
		{ const on = ease( cl( ( t - ( T_CLOTH - 0.3 ) ) / 0.3 ) ) * ( 1 - ease( cl( ( t - ( T_CLOTH + CLOTH ) ) / 0.4 ) ) ), f = ease( cl( ( t - T_CLOTH ) / CLOTH ) );
			this.drape( f, on, t ); this.cloth.visible = t > 0.32;
			if ( t > T_CLOTH && t < T_CLOTH + CLOTH + 0.1 ) {

				const z = mix( D.box.max.z, D.box.min.z, f );
				D.band( 'mask', 0, f, 0 ); D.band( 'foam', 0, f, 0 ); D.band( 'wax', 0, f, 255 );
				const v = 6 * f * ( 1 - f ); air = Math.min( 1, v ) * 0.5; rub = Math.max( rub, v * 0.35 );
				for ( let i = Math.random() < 60 * dt * few ? 2 : 0; i > 0; i -- ) { const x = ( Math.random() * 2 - 1 ) * D.box.max.x * 0.9; burst( _a.set( x, D.topAt( z, x ) + 0.05, z - 0.2 ), 1, 1.3, 1.1, 0.13, Math.random() < 0.7 ? WHITE : WATER ); }

			}
			once( 'cloth', T_CLOTH, () => this.note( 300, 1250, CLOTH * 0.8, 0.05 ) );
			once( 'shine', T_CLOTH + CLOTH, () => { D.band( 'mask', 0, 1, 0 ); D.band( 'foam', 0, 1, 0 ); D.band( 'wax', 0, 1, 255 ); [ 1175, 1568, 2349 ].forEach( ( h, j ) => this.note( h, h, 0.35, 0.09, j * 0.07 ) ); } ); }

		// a glint runs over the paint once it is clean
		{ const g = t - ( T_CLOTH + CLOTH ), k = g > 0 && g < 0.6 ? Math.sin( g / 0.6 * Math.PI ) : 0; D.glow( 1, 1, 1, k * 0.55 ); }
		D.U.uDirtFx.value.z += dt * 0.12; // the foam creeps down the car
		D.flush();
		if ( this.noise ) this.noise.set( rub * 0.55, rub * 0.35, air * 0.4 );
		P.step( dt );
		return t < T_CLOTH - 0.2 ? SPONGE : CLOTH_ST;

	}

	// a sponge laid on a face: its suds side (-y) to the car, `k` how much it lies (0: flat on the ground), turned by `spin` on its own axis
	lay( m, n, k, spin ) {

		_c.set( 0, 1, 0 ).lerp( n, k ).normalize(); m.quaternion.setFromUnitVectors( _o2.set( 0, 1, 0 ), _c ); m.rotateY( spin );

	}

	// the cloth's points: f how far down the car, on: 1 on the car, 0 folded over the bucket's rim
	drape( f, on, t ) {

		const D = this.dirt, B = D.box, A = this.cloth.geometry.attributes.position, H = this.home, z0 = mix( B.max.z + 0.1, B.min.z - 0.1, f );
		for ( let r = 0; r < ROWS; r ++ ) {

			const z = z0 + ( r / ( ROWS - 1 ) - 0.5 ) * 0.62, zc = Math.max( B.min.z + 0.15, Math.min( B.max.z - 0.15, z ) ), X = D.sideAt( zc ) + 0.07, Y = D.roofAt( zc ) + 0.07, edge = r / ( ROWS - 1 );
			for ( let c = 0; c < COLS; c ++ ) {

				const q = c / ( COLS - 1 ), a = q * Math.PI, ca = Math.cos( a ), sa = Math.sin( a ), wave = Math.sin( q * 19 + t * 17 + r ) * 0.03 * ( 0.4 + edge );
				const x = - Math.sign( ca ) * Math.pow( Math.abs( ca ), 0.5 ) * ( X + wave ), y = 0.3 + ( Y - 0.3 ) * Math.pow( sa, 0.5 ) + wave;
				// over the rim: a hand's breadth of cloth, half of it hanging down outside
				const u = ( q - 0.5 ) * 0.34, dn = edge * 0.42, rx = H.x + this.sx * ( 0.2 + Math.min( dn, 0.1 ) ), ry = 0.47 - Math.max( 0, dn - 0.1 ), wy = this.bucket.position.y;
				A.setXYZ( r * COLS + c, mix( rx + Math.sin( u * 40 ) * 0.012 * this.sx, x, on ), mix( ry + wy, y, on ) + Math.sin( on * Math.PI ) * 0.9, mix( H.z + u, z, on ) );

			}

		}

		A.needsUpdate = true; this.cloth.geometry.computeVertexNormals();

	}

	// a note that slides from f0 to f1 (no sound file)
	note( f0, f1, dur, vol, after = 0 ) {

		const ctx = this.audio && this.audio.ctx, out = this.audio && this.audio.master;
		if ( ! ctx || ! out ) return;
		try {

			const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + after;
			o.frequency.setValueAtTime( f0, s ); o.frequency.exponentialRampToValueAtTime( f1, s + dur ); g.gain.setValueAtTime( 0, s ); g.gain.linearRampToValueAtTime( vol, s + 0.01 ); g.gain.exponentialRampToValueAtTime( 0.0008, s + dur );
			o.connect( g ); g.connect( out ); o.start( s ); o.stop( s + dur + 0.02 );

		} catch { /* no sound */ }

	}

	// one eye that never cuts: by the bucket as it lands, back and round for the strokes, low by the bucket again for the end
	camera( cam ) {

		const t = this.t, back = ease( cl( ( t - 0.45 ) / 1.1 ) ), end = ease( cl( ( t - ( T_BACK - 0.7 ) ) / 0.9 ) ), k = back * ( 1 - end * 0.55 );
		const a = 0.5 + 0.6 * ease( cl( t / HAND_TIME ) );
		this.eye( this.sx, this.sz, a, mix( Math.min( 3.9, this.far ), this.far, k ), mix( 1.15, 2.25, k ), _a );
		this.group.localToWorld( _b.set( this.home.x * ( 1 - k ) * 0.55, mix( 0.2, 0.15, k ), this.home.z * ( 1 - k ) * 0.55 ) );
		cam.position.copy( _a ); cam.lookAt( _b );
		const fov = cam.aspect < 1 ? 78 : 52; if ( cam.fov !== fov ) { cam.fov = fov; cam.updateProjectionMatrix(); }

	}

	end() { this.on = false; this.group.visible = false; if ( this.dirt ) { this.dirt.glow( 0, 0, 0, 0 ); this.dirt.foamFree = false; } if ( this.noise ) this.noise.set( 0, 0, 0 ); }

	after( dt ) { dropsAfter( dt ); }

}

const _o2 = new THREE.Vector3();
let CREW = null;
export function crew( warm ) { return CREW || ( CREW = new Crew( warm ) ); }
