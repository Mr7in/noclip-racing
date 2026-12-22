// Ultra: the level above Täis (16 Dec 2026). Martin, 15 Dec 2026: "on Ultra everything is allowed", the rule of no extra
// post-processing passes holds for Mini..Täis only. Plan: project doc claude/mootor-2-ja-benchmark-skoop.md, stage 4.
//
// What the level adds to the picture (main.js `presentNow` hands the frame over when the tier has `ultra`):
//   - the scene is drawn without MSAA into the look target, which then has a depth texture (no multisampled depth to resolve:
//     that blit is what cost 40 ms on the RTX 4060, 9 Dec 2026). Edges are smoothed by drawing more pixels than the screen has
//     (the tier's `ss`) and an FXAA pass over the finished picture;
//   - ambient occlusion from the depth (half resolution, 12 taps, a depth-aware blur): corners, the ground under cars, where a
//     wall meets the pavement, the gaps between tree trunks and the street;
//   - bloom: what is brighter than the sunlit street (the sun's glint on paint and glass, the sun itself) glows a little;
//   - the same tone curve and summer grade as the other levels (main.js `postFrag`), so the colours do not change.
// Passes a frame: AO, two blurs (half size), bloom bright pass and four blurs (quarter and eighth size), the grade (full size),
// FXAA (full size). Nothing here runs on any other level.
import * as THREE from 'three';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const mat = ( uniforms, fragmentShader ) => new THREE.ShaderMaterial( { depthTest: false, depthWrite: false, uniforms, vertexShader: VS, fragmentShader } );

// strength and reach, open to the console while tuning: __game.ultra.set
// (16 Dec 2026, headless: with bloomT 1.0 nothing on a sunlit street is bright enough, the bloom target stays black;
// aoK 1.15 could hardly be seen. The values below were picked on software rendering, Martin's eye has the last word)
export const ULTRA = { aoR: 1.6, aoK: 2.4, aoFar: 90, bloomT: 0.72, bloomKnee: 0.5, bloomK: 0.2 };

// the distance through a lens: [ where it begins (m from the camera), over how many metres it grows, the soft copy's share at most ]
export const DOF = [ [ 0, 1, 0 ], [ 90, 520, 0.42 ], [ 55, 320, 0.7 ] ];

export class Ultra {

	constructor( renderer ) {

		this.r = renderer; this.set = ULTRA;
		this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );
		this.quad = new THREE.Mesh( new THREE.PlaneGeometry( 2, 2 ), null ); this.quad.frustumCulled = false; this.scene.add( this.quad );
		const rt = ( type, filter = THREE.LinearFilter ) => new THREE.WebGLRenderTarget( 1, 1, { type, depthBuffer: false, magFilter: filter, minFilter: filter } );
		this.ao = [ rt( THREE.HalfFloatType ), rt( THREE.HalfFloatType ) ]; // r: the occlusion, g: the depth (the blur's edge test needs it fine)
		this.b4 = [ rt( THREE.HalfFloatType ), rt( THREE.HalfFloatType ) ];
		this.b8 = [ rt( THREE.HalfFloatType ), rt( THREE.HalfFloatType ) ];
		this.s4 = [ rt( THREE.HalfFloatType ), rt( THREE.HalfFloatType ) ]; // the frame's soft copy, for the distance (22 Dec 2026)
		this.dof = 1; // Seaded > Kauguse hägu: 0 off, 1 light, 2 strong
		this.ldr = rt( THREE.UnsignedByteType );
		this.w = 0; this.h = 0;

		// the depth texture the look target gets on this level (depth + the stencil the car's projected shadow uses)
		this.depth = new THREE.DepthTexture( 1, 1 ); this.depth.format = THREE.DepthStencilFormat; this.depth.type = THREE.UnsignedInt248Type;
		this.depth.magFilter = this.depth.minFilter = THREE.NearestFilter;

		// ---- ambient occlusion: view-space position from the depth, the normal from its neighbours, 12 taps on a spiral ----
		this.mAO = mat( { tDepth: { value: this.depth }, uPI: { value: new THREE.Matrix4() }, uP: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() }, uSet: { value: new THREE.Vector3() } }, `
			uniform sampler2D tDepth; uniform mat4 uPI; uniform vec2 uP, uTexel; uniform vec3 uSet; varying vec2 vUv;
			vec3 vp( vec2 uv ) { float d = texture2D( tDepth, uv ).x; vec4 p = uPI * vec4( uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0 ); return p.xyz / p.w; }
			void main(){
				float d = texture2D( tDepth, vUv ).x;
				if ( d >= 0.999999 ) { gl_FragColor = vec4( 1.0, 1.0, 1.0, 1.0 ); return; }
				vec3 P = vp( vUv );
				float z = - P.z;
				if ( z > uSet.z ) { gl_FragColor = vec4( 1.0, z / 4000.0, 0.0, 1.0 ); return; }
				// the normal: of the two differences each way, the one that stays on this surface (the smaller step in depth)
				vec3 r = vp( vUv + vec2( uTexel.x, 0.0 ) ) - P, l = P - vp( vUv - vec2( uTexel.x, 0.0 ) );
				vec3 u = vp( vUv + vec2( 0.0, uTexel.y ) ) - P, b = P - vp( vUv - vec2( 0.0, uTexel.y ) );
				vec3 N = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( u.z ) < abs( b.z ) ? u : b ) );
				float R = uSet.x;
				vec2 rs = min( R * uP / z * 0.5, vec2( 0.06 ) ); // the radius on screen, never more than 6 % of it (right at the camera)
				float a0 = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2832;
				float occ = 0.0;
				for ( int i = 0; i < 12; i ++ ) {
					float fi = ( float( i ) + 0.5 ) / 12.0, a = a0 + float( i ) * 2.39996;
					vec3 v = vp( vUv + vec2( cos( a ), sin( a ) ) * sqrt( fi ) * rs ) - P;
					float vv = dot( v, v );
					// what stands above this surface, nearer counts more; nothing further than twice the radius (a wall behind a lamp post)
					occ += max( 0.0, dot( v, N ) - 0.012 * z - 0.02 ) / ( vv + 0.02 ) * R * ( 1.0 - smoothstep( R * R, 4.0 * R * R, vv ) );
				}
				float ao = clamp( 1.0 - occ / 12.0 * uSet.y, 0.0, 1.0 );
				ao = mix( ao, 1.0, smoothstep( uSet.z * 0.6, uSet.z, z ) ); // fades out with distance
				gl_FragColor = vec4( ao, z / 4000.0, 0.0, 1.0 ); // g: the depth, for the blur
			}` );
		// the blur keeps to one surface: a tap much nearer or further than the middle does not count
		this.mBlur = mat( { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, `
			uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
			void main(){
				vec2 c = texture2D( tSrc, vUv ).rg;
				float sum = c.r * 0.30, w = 0.30;
				for ( int i = - 3; i <= 3; i ++ ) {
					if ( i == 0 ) continue;
					vec2 s = texture2D( tSrc, vUv + uDir * float( i ) ).rg;
					float k = ( i == 1 || i == - 1 ? 0.22 : i == 2 || i == - 2 ? 0.10 : 0.03 ) * step( abs( s.g - c.g ), 0.06 * c.g + 0.00005 );
					sum += s.r * k; w += k;
				}
				gl_FragColor = vec4( sum / w, c.g, 0.0, 1.0 );
			}` );

		// ---- bloom: the bright part at a quarter of the size, blurred there and again at an eighth ----
		this.mBright = mat( { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uSet: { value: new THREE.Vector2() } }, `
			uniform sampler2D tSrc; uniform vec2 uTexel, uSet; varying vec2 vUv;
			void main(){
				vec3 c = ( texture2D( tSrc, vUv + uTexel * vec2( - 1.0, - 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( 1.0, - 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( - 1.0, 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( 1.0, 1.0 ) ).rgb ) * 0.25;
				c = min( c, vec3( 24.0 ) ); // one white-hot pixel (the sun's own disc) must not flood the screen
				float l = max( c.r, max( c.g, c.b ) );
				gl_FragColor = vec4( c * smoothstep( uSet.x, uSet.x + uSet.y, l ), 1.0 );
			}` );
		this.mGauss = mat( { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, `
			uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
			void main(){
				vec3 c = texture2D( tSrc, vUv ).rgb * 0.227027;
				c += ( texture2D( tSrc, vUv + uDir * 1.384615 ).rgb + texture2D( tSrc, vUv - uDir * 1.384615 ).rgb ) * 0.316216;
				c += ( texture2D( tSrc, vUv + uDir * 3.230769 ).rgb + texture2D( tSrc, vUv - uDir * 3.230769 ).rgb ) * 0.070270;
				gl_FragColor = vec4( c, 1.0 );
			}` );
		// the whole frame at a quarter of the size (sixteen pixels into one: four filtered reads), for the soft copy
		this.mBox = mat( { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }, `
			uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
			void main(){
				vec3 c = ( texture2D( tSrc, vUv + uTexel * vec2( - 1.0, - 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( 1.0, - 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( - 1.0, 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( 1.0, 1.0 ) ).rgb ) * 0.25;
				gl_FragColor = vec4( min( c, vec3( 24.0 ) ), 1.0 );
			}` );
		this.mCopy = mat( { tSrc: { value: null } }, 'uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D( tSrc, vUv ); }' );

		this.mFXAA = new THREE.ShaderMaterial( { depthTest: false, depthWrite: false, uniforms: THREE.UniformsUtils.clone( FXAAShader.uniforms ), vertexShader: FXAAShader.vertexShader, fragmentShader: FXAAShader.fragmentShader } );
		this.mFXAA.uniforms.tDiffuse.value = this.ldr.texture;

	}

	// every material this level draws with (main.js compiles them when the level is chosen, not on the first frame)
	get materials() { return [ this.mAO, this.mBlur, this.mBright, this.mGauss, this.mBox, this.mCopy, this.mFXAA ]; }

	size( w, h ) {

		if ( w === this.w && h === this.h ) return;
		this.w = w; this.h = h;
		const h2w = Math.max( 1, w >> 1 ), h2h = Math.max( 1, h >> 1 ), q4w = Math.max( 1, w >> 2 ), q4h = Math.max( 1, h >> 2 ), q8w = Math.max( 1, w >> 3 ), q8h = Math.max( 1, h >> 3 );
		for ( const t of this.ao ) t.setSize( h2w, h2h );
		for ( const t of this.b4 ) t.setSize( q4w, q4h );
		for ( const t of this.b8 ) t.setSize( q8w, q8h );
		for ( const t of this.s4 ) t.setSize( q4w, q4h );
		this.ldr.setSize( w, h );
		this.mFXAA.uniforms.resolution.value.set( 1 / w, 1 / h );

	}

	pass( material, target ) { this.quad.material = material; this.r.setRenderTarget( target ); this.r.render( this.scene, this.cam ); }

	// src: the look target with the frame in it (colour + this.depth); grade: main.js' tone curve and grade as a material
	// with tSrc, tAO, tB4, tB8, uBloom; the finished picture goes to the screen
	render( src, camera, grade, vw, vh ) {

		const S = this.set, W = src.width, H = src.height;
		this.size( W, H );
		// ambient occlusion
		const A = this.mAO.uniforms;
		A.uPI.value.copy( camera.projectionMatrixInverse ); A.uP.value.set( camera.projectionMatrix.elements[ 0 ], camera.projectionMatrix.elements[ 5 ] );
		A.uTexel.value.set( 2 / W, 2 / H ); A.uSet.value.set( S.aoR, S.aoK, S.aoFar );
		this.pass( this.mAO, this.ao[ 0 ] );
		const B = this.mBlur.uniforms;
		B.tSrc.value = this.ao[ 0 ].texture; B.uDir.value.set( 2 / W, 0 ); this.pass( this.mBlur, this.ao[ 1 ] );
		B.tSrc.value = this.ao[ 1 ].texture; B.uDir.value.set( 0, 2 / H ); this.pass( this.mBlur, this.ao[ 0 ] );
		// bloom
		const Br = this.mBright.uniforms, G = this.mGauss.uniforms;
		Br.tSrc.value = src.texture; Br.uTexel.value.set( 1 / W, 1 / H ); Br.uSet.value.set( S.bloomT, S.bloomKnee );
		this.pass( this.mBright, this.b4[ 0 ] );
		G.tSrc.value = this.b4[ 0 ].texture; G.uDir.value.set( 4 / W, 0 ); this.pass( this.mGauss, this.b4[ 1 ] );
		G.tSrc.value = this.b4[ 1 ].texture; G.uDir.value.set( 0, 4 / H ); this.pass( this.mGauss, this.b4[ 0 ] );
		this.mCopy.uniforms.tSrc.value = this.b4[ 0 ].texture; this.pass( this.mCopy, this.b8[ 0 ] );
		G.tSrc.value = this.b8[ 0 ].texture; G.uDir.value.set( 8 / W, 0 ); this.pass( this.mGauss, this.b8[ 1 ] );
		G.tSrc.value = this.b8[ 1 ].texture; G.uDir.value.set( 0, 8 / H ); this.pass( this.mGauss, this.b8[ 0 ] );
		// the distance's soft copy (three passes at a quarter of the size; none with the setting off)
		const U = grade.uniforms, D = DOF[ this.dof ] || DOF[ 0 ];
		if ( D[ 2 ] > 0 ) {

			this.mBox.uniforms.tSrc.value = src.texture; this.mBox.uniforms.uTexel.value.set( 1 / W, 1 / H ); this.pass( this.mBox, this.s4[ 0 ] );
			G.tSrc.value = this.s4[ 0 ].texture; G.uDir.value.set( 4 / W, 0 ); this.pass( this.mGauss, this.s4[ 1 ] );
			G.tSrc.value = this.s4[ 1 ].texture; G.uDir.value.set( 0, 4 / H ); this.pass( this.mGauss, this.s4[ 0 ] );

		}

		U.tSoft.value = this.s4[ 0 ].texture; U.tDepth.value = this.depth; U.uDof.value.set( D[ 0 ], D[ 1 ], D[ 2 ], camera.near );
		// the grade, then FXAA onto the screen
		U.tSrc.value = src.texture; U.tAO.value = this.ao[ 0 ].texture; U.tB4.value = this.b4[ 0 ].texture; U.tB8.value = this.b8[ 0 ].texture; U.uBloom.value = S.bloomK;
		this.pass( grade, this.ldr );
		this.r.setRenderTarget( null ); this.r.setViewport( 0, 0, vw, vh );
		if ( this.dbg ) { this.mCopy.uniforms.tSrc.value = [ src.texture, this.ao[ 0 ].texture, this.b4[ 0 ].texture, this.b8[ 0 ].texture, this.ldr.texture ][ this.dbg - 1 ]; this.quad.material = this.mCopy; this.r.render( this.scene, this.cam ); return; } // __game.ultra.dbg = 1..5: one target on the screen (the frame, AO, bloom at 1/4, at 1/8, the graded picture)
		this.quad.material = this.mFXAA; this.r.render( this.scene, this.cam );

	}

}
