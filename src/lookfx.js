// The look pass's own picture work (22 Dec 2026), all inside the one post pass of main.js (`postFrag`): no pass, target or
// draw call of its own, so the rule "no extra post passes on Mini..Täis" stands. Kõrge and Täis; Ultra shares the streaks.
// From reading how linnaring.com gets its smooth picture (project doc claude/linnaring-com-tehnikaanaluus.md); written here
// from scratch for our frame.
//
//   frame( uv )   the frame read for the screen. When the resolution scaler draws the scene smaller than the canvas (main.js
//                 `rs`), the canvas keeps its full size and the frame is stretched here: a Catmull-Rom curve through the 4 x 4
//                 frame pixels round the point (five filtered reads, the corners left out), a touch of sharpening, and the
//                 result kept inside the range of the four nearest pixels so no edge gets a bright or dark rim. Nine reads,
//                 only while stretched; one read otherwise, as before. Until now the browser stretched the canvas (bilinear),
//                 and every step of the scaler resized the canvas' own buffers.
//   smooth( h )   stair steps the frame's own MSAA leaves: Kõrge has two samples, a stretched frame has its steps stretched,
//                 and an edge between sky and roof is averaged before the tone curve, which eats the dark side. Where the
//                 brightness round a pixel jumps, two reads along the edge (across the brightness's slope), weighed so a
//                 bright read does not swamp a dark one. A straight level edge reads the same on both sides and is left as
//                 it is. Four reads everywhere it is on, two more on an edge.
//   streak( h )   the streaks of speed (Seaded > Kiiruseefektid). They ran towards the middle of the screen in four evenly
//                 spaced reads, which showed a white line as five copies of itself, and over the car. Now out of the point the
//                 car is moving towards, more at the left and right edges (what passes there is near), the reads set off
//                 differently in each pixel, and nothing of the car drawn out or smeared.
export const LOOK_GLSL = `
uniform vec4 uSrc;  // one pixel of the frame (xy), sharpening of a stretched frame (z; 0: not stretched), edges smoothed (w; 0: no)
uniform vec4 uFlow; // the point the picture streams out of (xy), the streak's length at the screen's edge (z; 0: none), side extra (w)
uniform vec4 uKeep; // the car in the picture: its middle (xy) and half sizes (zw; 0: not in the picture)
float lkLum( vec3 c ) { float l = dot( max( c, 0.0 ), vec3( 0.2126, 0.7152, 0.0722 ) ); return l / ( 1.0 + l ); }
float lkCar( vec2 uv ) { if ( uKeep.z <= 0.0 ) return 1.0; vec2 k = abs( uv - uKeep.xy ) / uKeep.zw; return smoothstep( 0.85, 1.25, max( k.x, k.y ) ); }
vec3 frame( vec2 uv ) {
	if ( uSrc.z <= 0.0 ) return texture2D( tSrc, uv ).rgb;
	vec2 px = uSrc.xy, tc = uv / px, p = floor( tc - 0.5 ) + 0.5, f = tc - p;
	vec2 w0 = f * ( - 0.5 + f * ( 1.0 - 0.5 * f ) ), w1 = 1.0 + f * f * ( - 2.5 + 1.5 * f );
	vec2 w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), w3 = f * f * ( - 0.5 + 0.5 * f );
	vec2 w12 = w1 + w2, t0 = ( p - 1.0 ) * px, t3 = ( p + 2.0 ) * px, t12 = ( p + w2 / w12 ) * px;
	float ka = w12.x * w0.y, kb = w0.x * w12.y, kc = w12.x * w12.y, kd = w3.x * w12.y, ke = w12.x * w3.y;
	vec3 r = ( texture2D( tSrc, vec2( t12.x, t0.y ) ).rgb * ka + texture2D( tSrc, vec2( t0.x, t12.y ) ).rgb * kb + texture2D( tSrc, t12 ).rgb * kc
		+ texture2D( tSrc, vec2( t3.x, t12.y ) ).rgb * kd + texture2D( tSrc, vec2( t12.x, t3.y ) ).rgb * ke ) / ( ka + kb + kc + kd + ke );
	vec3 a = texture2D( tSrc, p * px ).rgb, b = texture2D( tSrc, ( p + vec2( 1.0, 0.0 ) ) * px ).rgb;
	vec3 c = texture2D( tSrc, ( p + vec2( 0.0, 1.0 ) ) * px ).rgb, d = texture2D( tSrc, ( p + 1.0 ) * px ).rgb;
	r += ( r - ( a + b + c + d ) * 0.25 ) * uSrc.z;
	return clamp( r, min( min( a, b ), min( c, d ) ), max( max( a, b ), max( c, d ) ) );
}
vec3 smoothEdge( vec3 h, vec2 uv ) {
	if ( uSrc.w <= 0.0 ) return h;
	vec2 px = uSrc.xy;
	float lM = lkLum( h ), lN = lkLum( texture2D( tSrc, uv + vec2( 0.0, px.y ) ).rgb ), lS = lkLum( texture2D( tSrc, uv - vec2( 0.0, px.y ) ).rgb );
	float lE = lkLum( texture2D( tSrc, uv + vec2( px.x, 0.0 ) ).rgb ), lW = lkLum( texture2D( tSrc, uv - vec2( px.x, 0.0 ) ).rgb );
	float hi = max( lM, max( max( lN, lS ), max( lE, lW ) ) ), rng = hi - min( lM, min( min( lN, lS ), min( lE, lW ) ) );
	float th = max( 0.03, hi * 0.14 );
	if ( rng < th ) return h;
	vec2 g = vec2( lE - lW, lN - lS );
	vec2 along = normalize( vec2( - g.y, g.x ) + 1e-5 ) * px * 0.8;
	vec3 a = texture2D( tSrc, uv + along ).rgb, b = texture2D( tSrc, uv - along ).rgb;
	float wa = 1.0 - lkLum( a ), wb = 1.0 - lkLum( b ), wm = 1.0 - lM;
	vec3 s = ( a * wa + b * wb + h * wm ) / ( wa + wb + wm + 1e-4 );
	return mix( h, s, uSrc.w * smoothstep( th, th * 2.0, rng ) );
}
vec3 streak( vec3 h, vec2 uv ) {
	if ( uFlow.z <= 0.001 ) return h;
	vec2 d = uv - uFlow.xy;
	float e = uFlow.z * smoothstep( 0.1, 0.5, dot( d, d ) * 2.0 ) * ( 1.0 + uFlow.w * smoothstep( 0.24, 0.5, abs( uv.x - 0.5 ) ) ) * lkCar( uv );
	if ( e <= 0.0005 ) return h;
	d *= e;
	float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
	vec3 sum = h; float n = 1.0;
	for ( int i = 0; i < 5; i ++ ) {
		vec2 u = uv - d * ( ( float( i ) + j ) * 0.2 );
		float w = lkCar( u );
		sum += texture2D( tSrc, u ).rgb * w; n += w;
	}
	return sum / n;
}
`;

// What the pass is told each frame. cam: the camera the scene was drawn with; car: the car's middle in the world (or null when
// the camera sits in or on it); vel: its velocity; rush: the streak's length as the cameras set it (main.js `uRush`).
export class LookFx {

	constructor( THREE ) {

		this.uSrc = { value: new THREE.Vector4( 1, 1, 0, 0 ) };
		this.uFlow = { value: new THREE.Vector4( 0.5, 0.5, 0, 0.35 ) };
		this.uKeep = { value: new THREE.Vector4( 0.5, 0.5, 0, 0 ) };
		this._v = new THREE.Vector3(); this._fx = 0.5; this._fy = 0.5;
		const q = new URLSearchParams( globalThis.location ? location.search : '' );
		this.sharp = q.has( 'nosharp' ) ? 0 : 0.35; // the stretched frame's sharpening
		this.aa = q.has( 'noaa' ) ? 0 : 0.75;       // how much of an edge's smoothed read is taken
		this.stretch = ! q.has( 'nostretch' );      // ?nostretch: the canvas follows the scaler again, the browser stretches it (A/B)

	}

	// the frame's size, how much it is stretched (k: its share of the canvas, 1 = not), and whether edges are smoothed
	size( w, h, k, edges ) { this.uSrc.value.set( 1 / w, 1 / h, k < 0.995 ? this.sharp : 0, edges || k < 0.995 ? this.aa : 0 ); }

	flow( rush, cam, car, vel, dt ) {

		const F = this.uFlow.value, K = this.uKeep.value, v = this._v;
		F.z = rush;
		if ( rush <= 0.001 ) { K.z = K.w = 0; return; }
		// the point the car is moving towards, in the picture (eased: a slide moves it, it does not jump)
		let fx = 0.5, fy = 0.5;
		const sp = Math.hypot( vel.x, vel.y, vel.z );
		if ( sp > 3 ) {

			v.set( vel.x, vel.y, vel.z ).multiplyScalar( 300 / sp ).add( cam.position ).project( cam );
			if ( v.z < 1 && Number.isFinite( v.x ) ) { fx = Math.min( 0.75, Math.max( 0.25, v.x * 0.5 + 0.5 ) ); fy = Math.min( 0.7, Math.max( 0.3, v.y * 0.5 + 0.5 ) ); }

		}

		const a = Math.min( 1, dt * 5 );
		this._fx += ( fx - this._fx ) * a; this._fy += ( fy - this._fy ) * a;
		F.x = this._fx; F.y = this._fy;
		// the car: kept out of the streaks when it stands in the picture
		K.z = K.w = 0;
		if ( car ) {

			const dist = v.copy( car ).sub( cam.position ).length();
			if ( dist > 2.2 ) {

				v.copy( car ).project( cam );
				if ( v.z < 1 ) {

					const t = Math.tan( cam.fov * Math.PI / 360 ) * dist; // half the picture's height at the car, metres
					K.set( v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, Math.min( 0.45, 2.5 / ( t * cam.aspect ) * 0.5 ), Math.min( 0.4, 1.15 / t * 0.5 ) );

				}

			}

		}

	}

}
