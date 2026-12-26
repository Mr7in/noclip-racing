import * as THREE from 'three';

// Dirt on the glass of the player's car and the wipers that take it off (Martin, 25 Dec 2026: "the windscreen gets dirty and the
// wipers start by themselves and wipe it clean"; .claude/rules/carwash.md). Cosmetic: nothing reads it.
//
//   - The glass: attach() takes the see-through triangles round the cabin out of the car's own model into one mesh (one draw call,
//     drawn only while there is dirt on it) and tells the windscreen by where it lies and how it leans. No car needs data of its own;
//     a car without a windscreen (the F1, the Roadster's and the Batmobile's solid glass) gets none.
//   - Three numbers: `out` the dirt the blades never reach, and all other windows; `a` the swept fans ahead of the blade, `b` behind it.
//     A stroke leaves a quarter of what it meets, in streaks along the blade's path; at RUN the wipers start, and stop once it is clean.
//   - The blades are drawn in the same shader, on the glass itself: they follow its curve and cost nothing. They show only while
//     they move (most models have parked ones of their own).

export const RUN = 0.5, STROKE = 0.62; // how dirty the fans get before the wipers start; seconds from one end to the other
// metres to a windscreen as dirty as it gets, by world.surface (dirt.js): asphalt is flies and spray, grass and earth come up fast
const FULL = { 0: 900, 1: 14000, 2: 14000, 3: 2200, 4: 14000, 5: 1700, 6: 900, 7: 6000 };
const HITS = { tree: 0.35, wood: 0.2, wall: 0.18, ground: 0.25 };
const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

// The two fans that wipe the most of a windscreen: points spread over the glass by area, a coarse search over where the blades turn and how
// long they are, each swinging as far as it still finds glass. Returns [ pivot across, length, end angle, rest angle ] for each and the share wiped.
const REST = 0.03;
export function fit( pos, kind, s, y0, slope, hw, H ) {

	const T = []; let sum = 0;
	for ( let i = 0; i < kind.length; i += 3 ) {

		if ( ! kind[ i ] ) continue;
		const q = [ 0, 1, 2 ].map( k => [ pos[ ( i + k ) * 3 ] * s, ( pos[ ( i + k ) * 3 + 1 ] - y0 ) * slope ] );
		sum += Math.abs( ( q[ 1 ][ 0 ] - q[ 0 ][ 0 ] ) * ( q[ 2 ][ 1 ] - q[ 0 ][ 1 ] ) - ( q[ 2 ][ 0 ] - q[ 0 ][ 0 ] ) * ( q[ 1 ][ 1 ] - q[ 0 ][ 1 ] ) ); T.push( [ sum, q ] );

	}
	const N = 400, P = [];
	for ( let k = 0, t = 0; k < N; k ++ ) {

		const at = ( k + 0.5 ) / N * sum; while ( t < T.length - 1 && T[ t ][ 0 ] < at ) t ++;
		let u = ( k * 0.754877666 ) % 1, v = ( k * 0.569840291 ) % 1; if ( u + v > 1 ) { u = 1 - u; v = 1 - v; }
		const [ a, b, c ] = T[ t ][ 1 ]; P.push( [ a[ 0 ] + u * ( b[ 0 ] - a[ 0 ] ) + v * ( c[ 0 ] - a[ 0 ] ), a[ 1 ] + u * ( b[ 1 ] - a[ 1 ] ) + v * ( c[ 1 ] - a[ 1 ] ) ] );

	}
	// one blade: which points it wipes
	const fan = ( px, L ) => {

		const near = P.map( ( [ x, y ] ) => { const dx = px - x; return Math.hypot( dx, y ) < L ? Math.atan2( y, dx ) : - 1; } ), an = near.filter( v => v > REST ).sort( ( p, q ) => p - q );
		const end = Math.min( 2.3, ( an[ Math.floor( an.length * 0.99 ) ] || 1.6 ) + 0.02 );
		return { f: [ px, L, end, REST ], on: near.map( v => v > REST && v < end ) };

	};
	const A = [], B = []; let best = null;
	for ( const L of [ 0.94, 1.02, 1.1 ] ) { for ( let k = 0; k < 7; k ++ ) A.push( fan( hw * ( 0.2 + k * 0.09 ), H * L ) ); for ( let k = 0; k < 8; k ++ ) B.push( fan( hw * ( - 0.5 + k * 0.09 ), H * L ) ); }
	for ( const a of A ) for ( const b of B ) { let n = 0; for ( let i = 0; i < N; i ++ ) if ( a.on[ i ] || b.on[ i ] ) n ++; const c = n / N - ( a.f[ 1 ] + b.f[ 1 ] ) / H * 0.02; if ( ! best || c > best.c ) best = { c, cover: n / N, A: a.f, B: b.f }; }
	return best;

}

export class Screen {

	constructor( dirt ) {

		this.dirt = dirt; this.mesh = null; this.has = false;
		this.out = 0; this.a = 0; this.b = 0; this.k = 0; // k: how far the stroke is (0..1)
		this.dir = 0; // 1 up, -1 back, 0 parked
		this.wash = 0; // the washer's water still on the glass
		this.U = { uWsLay: { value: new THREE.Vector4() }, uWsAng: { value: new THREE.Vector4() }, uWsA: { value: new THREE.Vector4() }, uWsB: { value: new THREE.Vector4() }, uWsBox: { value: new THREE.Vector4( 0, 1, 1, 1 ) }, uWsTone: { value: new THREE.Vector3() } };

	}

	reset( lvl ) { this.out = Math.min( 0.7, lvl * 1.2 ); this.a = this.b = 0; this.k = 0; this.dir = 0; this.wash = 0; }
	scale( k ) { this.out *= k; this.a *= k; this.b = this.a; }

	// metres driven on a surface (dirt.js add)
	add( metres, surf ) {

		const d = metres / ( FULL[ surf ] || 14000 ), soft = surf !== 1 && surf !== 2 && surf !== 4 && surf !== 15;
		this.a = c01( this.a + d ); if ( this.dir ) this.b = c01( this.b + d ); else this.b = this.a;
		this.out = Math.min( 1, Math.max( this.out, Math.min( soft ? 0.7 : 0.3, this.out + d * 0.35 ) ) );

	}

	hit( kind, impact ) { const h = ( HITS[ kind ] || 0 ) * ( 0.5 + Math.min( 1, impact ) ); if ( h ) { this.a = c01( this.a + h ); this.b = this.dir ? c01( this.b + h ) : this.a; this.out = Math.min( 0.8, this.out + h * 0.3 ); } }

	// Returns 'start' when the wipers come on, 'stroke' at each turn of the blade, else ''
	tick( dt ) {

		if ( ! this.has ) return '';
		this.wash = Math.max( 0, this.wash - dt / 1.3 );
		if ( ! this.dir ) { if ( this.a < RUN ) return ''; this.dir = 1; this.k = 0; this.b = this.a * 0.25; this.wash = 1; return 'start'; }
		this.k += dt / STROKE;
		if ( this.k < 1 ) return '';
		// the end of a stroke: all of the fan is what the blade left
		this.k = 0; this.a = this.b; this.b = this.a * 0.25;
		if ( this.dir < 0 && this.a < 0.03 ) { this.dir = 0; this.a = this.b = 0; return ''; }
		this.dir = - this.dir;
		return 'stroke';

	}

	// skip: subtrees that are not the shell (wheels, the steering wheel, a driver). outer( x, y, z ): does the point lie on the car's outside
	attach( car, skip, outer = () => true ) {

		if ( this.mesh ) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; }
		this.has = false;
		if ( ! car.steer ) return;
		const E = car.steer.eye, body = car.body, inv = new THREE.Matrix4().copy( body.matrixWorld ).invert(), M = new THREE.Matrix4(), pos = [], kind = [];
		const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
		let area = 0;
		body.traverseVisible( o => {

			const m = o.material;
			if ( ! o.isMesh || ! m || ! m.isMeshStandardMaterial || ! m.transparent || m.opacity < 0.05 || /badge|emblem|logo|plate|defrost|symbol|light|lamp|engine|interr?ior|grill/i.test( m.name || '' ) ) return;
			for ( let q = o; q && q !== body; q = q.parent ) if ( skip.has( q ) ) return;
			const P = o.geometry.attributes.position, ix = o.geometry.index; M.multiplyMatrices( inv, o.matrixWorld );
			for ( let i = 0, N = ix ? ix.count : P.count; i + 2 < N; i += 3 ) {

				a.fromBufferAttribute( P, ix ? ix.getX( i ) : i ).applyMatrix4( M ); b.fromBufferAttribute( P, ix ? ix.getX( i + 1 ) : i + 1 ).applyMatrix4( M ); c.fromBufferAttribute( P, ix ? ix.getX( i + 2 ) : i + 2 ).applyMatrix4( M );
				const y = ( a.y + b.y + c.y ) / 3, z = ( a.z + b.z + c.z ) / 3;
				if ( y < E.y - 0.34 || z > E.z + 1.7 ) continue;
				n.subVectors( c, b ).cross( e.subVectors( a, b ) ); const s = n.length(); if ( s < 1e-8 ) continue;
				n.divideScalar( s ); if ( n.z < 0 ) n.negate();
				if ( n.y > ( z > E.z + 0.25 && n.z > 0.2 ? 0.98 : 0.93 ) ) continue; // a sunroof, a clear panel on the roof (the i20's flag)
				// the windscreen: ahead of the eyes, leaning back, facing forward
				const w = z > E.z + 0.2 && n.z > 0.2 && n.y > 0.12 && Math.abs( n.x ) < 0.75;
				// the instruments' glass, a screen on the dash: the cabin stays clean. (A windscreen at the height of the eyes is one, whatever hangs over it: the F40's roof flap)
				if ( ! ( w && y > E.y - 0.12 ) && ! outer( ( a.x + b.x + c.x ) / 3, y, z ) ) continue;
				if ( w ) area += s / 2;
				else if ( Math.abs( n.x ) < 0.3 && z > E.z ) continue; // panes across the cabin, lamps
				for ( const v of [ a, b, c ] ) { pos.push( v.x, v.y, v.z ); kind.push( w ? 1 : 0 ); }

			}

		} );
		if ( area < 0.25 ) return;
		// the windscreen's own measure: half its width, its foot and head, how far it leans
		const W = []; for ( let i = 0; i < kind.length; i ++ ) if ( kind[ i ] ) W.push( [ pos[ i * 3 ], pos[ i * 3 + 1 ], pos[ i * 3 + 2 ] ] );
		const mid = W.filter( p => Math.abs( p[ 0 ] ) < 0.45 ), by = ( mid.length > 6 ? mid : W ).slice().sort( ( p, q ) => p[ 1 ] - q[ 1 ] ), lo = by[ Math.floor( by.length * 0.02 ) ], hi = by[ Math.floor( by.length * 0.98 ) ];
		const hw = Math.max( ...W.map( p => Math.abs( p[ 0 ] ) ) ), rise = Math.max( 0.15, hi[ 1 ] - lo[ 1 ] ), H = Math.hypot( rise, hi[ 2 ] - lo[ 2 ] );
		// two blades side by side, parked towards the passenger; the right-hand-drive cars the other way round. Their places are fitted to this glass
		const s = Math.sign( E.x ) || 1, y0 = lo[ 1 ] - 0.05, F = fit( pos, kind, s, y0, H / rise, hw, H + 0.05 );
		this.U.uWsBox.value.set( y0, H / rise, s, hw ); this.cover = F.cover;
		this.U.uWsA.value.set( ...F.A ); this.U.uWsB.value.set( ...F.B );
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'aWs', new THREE.Float32BufferAttribute( kind, 1 ) ); g.computeVertexNormals();
		const mat = new THREE.MeshLambertMaterial( { color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: - 1, polygonOffsetUnits: - 2 } );
		mat.name = 'windscreen_dirt';
		mat.onBeforeCompile = sh => {

			Object.assign( sh.uniforms, this.U, { uDirtMask: this.dirt.U.uDirtMask, uDirtBox: this.dirt.U.uDirtBox } );
			sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>\nattribute float aWs; varying vec3 vWs; varying float vWsK;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvWs = position; vWsK = aWs;' );
			sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>' + FRAG ).replace( '#include <color_fragment>', '#include <color_fragment>\n' + COL )
				.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.7;' ); // daylight comes through it

		};
		mat.customProgramCacheKey = () => 'windscreen';
		this.mesh = new THREE.Mesh( g, mat ); this.mesh.name = 'windscreen_dirt'; this.mesh.renderOrder = 3; this.mesh.castShadow = this.mesh.receiveShadow = false;
		// drawn once with the freshly built car, dirty or not, so its shader is linked then and not in the middle of a drive
		this.seen = false; this.mesh.onAfterRender = () => { this.seen = true; };
		body.add( this.mesh ); this.has = true;

	}

	// once a frame, from dirt.frame()
	frame() {

		if ( ! this.mesh ) return;
		const D = this.dirt, on = D.shown ? 1 : 0, s = D.dust + D.film * 0.5, m = D.mud, q = s + m > 0 ? m / ( s + m ) : 0, d = D.U.uDirt.value;
		this.mesh.visible = ! this.seen || ( on > 0 && ( this.out > 0.01 || this.a > 0.01 || this.dir !== 0 ) );
		this.U.uWsLay.value.set( this.out * on, this.a * on, this.b * on, q );
		// the blade eases into and out of each end
		const k = 0.5 - 0.5 * Math.cos( Math.PI * c01( this.k ) );
		this.U.uWsAng.value.set( this.dir > 0 ? k : 1 - k, this.dir * on, this.wash, 0 );
		this.U.uWsTone.value.set( d.x, d.y, d.z );

	}

}

// uWsLay: outside the fans, ahead of the blade, behind it, how much of it is mud. uWsAng: the blade's place 0 parked .. 1 up, its way,
// the washer's water. uWsA, uWsB: a blade's pivot across, its length, how far it swings, its rest. uWsBox: the foot, the slope, the side, half the width
const FRAG = `
uniform vec4 uWsLay; uniform vec4 uWsAng; uniform vec4 uWsA; uniform vec4 uWsB; uniform vec4 uWsBox; uniform vec3 uWsTone; uniform sampler2D uDirtMask; uniform vec4 uDirtBox; varying vec3 vWs; varying float vWsK;
float wsHash( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
float wsNoise( vec2 x ) { vec2 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( wsHash( i ), wsHash( i + vec2( 1, 0 ) ), f.x ), mix( wsHash( i + vec2( 0, 1 ) ), wsHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
// x: in this blade's fan, y: ahead of it (1) or behind, z: the rubber, w: the distance from the pivot
vec4 wsFan( vec4 B, vec2 p ) {
	vec2 q = vec2( B.x - p.x, p.y ); float r = length( q ), an = atan( q.y, q.x ), at = B.w + ( B.z - B.w ) * uWsAng.x;
	float in1 = smoothstep( 0.07, 0.09, r ) * ( 1.0 - smoothstep( B.y - 0.012, B.y, r ) ) * smoothstep( B.w - 0.03, B.w, an ) * ( 1.0 - smoothstep( B.z, B.z + 0.03, an ) );
	float off = ( an - at ) * r, ahead = uWsAng.y > 0.0 ? step( 0.0, off ) : step( off, 0.0 );
	float bl = ( 1.0 - smoothstep( 0.007, 0.011, abs( off ) ) ) * step( B.y * 0.12, r ) * step( r, B.y ), arm = ( 1.0 - smoothstep( 0.004, 0.007, abs( off + 0.008 ) ) ) * step( r, B.y * 0.62 );
	return vec4( in1, ahead, abs( uWsAng.y ) * max( bl, arm ) * step( abs( an - at ), 1.0 ), r ); }`;
const COL = `
{
	vec2 wp = vec2( vWs.x * uWsBox.z, ( vWs.y - uWsBox.x ) * uWsBox.y );
	vec2 np = vWsK > 0.5 ? wp : vec2( vWs.z + vWs.x * 0.7, vWs.y ); // on the pane, or the drops are drawn out into lines
	float fine = wsNoise( np * 115.0 ), big = wsNoise( np * 24.0 );
	float lv = uWsLay.x * ( vWsK > 0.5 ? 1.0 : 0.55 ), blade = 0.0, water = 0.0;
	if ( vWsK > 0.5 ) {
		vec4 A = wsFan( uWsA, wp ), B = wsFan( uWsB, wp );
		// where the fans cross, a point is clean once either blade has been over it
		float ia = A.x * step( 0.5, A.x ), ib = B.x * step( 0.5, B.x ), sa = A.y > 0.5 ? uWsLay.y : uWsLay.z * ( 0.3 + 1.6 * wsNoise( vec2( A.w * 95.0, 1.0 ) ) ), sb = B.y > 0.5 ? uWsLay.y : uWsLay.z * ( 0.3 + 1.6 * wsNoise( vec2( B.w * 95.0, 7.0 ) ) );
		if ( uWsAng.y == 0.0 ) { sa = uWsLay.y; sb = uWsLay.y; }
		float inl = ia > 0.0 && ib > 0.0 ? min( sa, sb ) : ia > 0.0 ? sa : sb;
		lv = mix( min( 1.0, lv + 0.15 * uWsLay.y ), inl, max( A.x, B.x ) );
		blade = max( A.z, B.z ); water = uWsAng.z * smoothstep( 0.55, 0.75, wsNoise( vec2( vWs.x * 55.0, vWs.y * 7.0 + uWsAng.z * 3.0 ) ) ) * 0.35;
	}
	lv *= texture2D( uDirtMask, vec2( clamp( ( vWs.z - uDirtBox.x ) * uDirtBox.y, 0.0, 1.0 ), 0.5 + 0.5 * sign( vWs.x ) * clamp( 0.5 * abs( vWs.x ) * uDirtBox.z + 0.5 * ( 1.0 - vWs.y * uDirtBox.w ), 0.0, 1.0 ) ) ).r;
	float veil = lv * ( 0.2 + 0.2 * big + 0.12 * fine ), spots = smoothstep( - 0.02, 0.12, lv * ( 0.45 + 0.3 * uWsLay.w ) - ( 0.65 * fine + 0.35 * big ) ) * step( 0.004, lv );
	float mudA = spots * ( 0.35 + 0.6 * uWsLay.w ), al = 1.0 - ( 1.0 - veil * ( 1.0 - 0.45 * uWsLay.w ) ) * ( 1.0 - mudA );
	diffuseColor.rgb = mix( uWsTone, vec3( 0.2, 0.14, 0.08 ), clamp( mudA * uWsLay.w * 1.3, 0.0, 1.0 ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.85, 0.9, 0.95 ), water * ( 1.0 - mudA ) ); al = max( al, water );
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.012 ), blade ); diffuseColor.a = max( al * 0.92, blade );
	if ( diffuseColor.a < 0.004 ) discard;
}`;
