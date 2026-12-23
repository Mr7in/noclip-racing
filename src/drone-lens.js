// The drone camera's lens (Martin, 23 Dec 2026: "kaamera objektiivi depth of field"): what stands at the focus distance is sharp,
// nearer and further things go soft, the more the longer the lens (the narrower the field of view). Only while the drone's
// picture is on the screen, never on the light tiers (they have no post pass). Notes: .claude/rules/drone.md
//
// Four small passes at a quarter of the frame's size make the soft copy; one pass at full size mixes it in by the depth.
// The look target's depth comes as a texture for it (main.js `lensDepth`).
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const mat = ( uniforms, fragmentShader ) => new THREE.ShaderMaterial( { depthTest: false, depthWrite: false, uniforms, vertexShader: VS, fragmentShader } );

// how soft the far distance gets at the widest lens, by hand and after the car (a touch more there: the car is the subject)
export const LENS = { hand: 0.2, follow: 0.4, pow: 1.6 };
export const lensK = ( fov, follow ) => ( follow ? LENS.follow : LENS.hand ) * Math.pow( 60 / fov, LENS.pow );

export class DroneLens {

	constructor( renderer ) {

		this.r = renderer;
		this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );
		this.quad = new THREE.Mesh( new THREE.PlaneGeometry( 2, 2 ), null ); this.quad.frustumCulled = false; this.scene.add( this.quad );
		const rt = () => new THREE.WebGLRenderTarget( 1, 1, { type: THREE.HalfFloatType, depthBuffer: false } );
		this.s4 = [ rt(), rt() ]; this.out = rt(); this.w = 0; this.h = 0;
		this.depth = new THREE.DepthTexture( 1, 1 ); this.depth.format = THREE.DepthStencilFormat; this.depth.type = THREE.UnsignedInt248Type;
		this.depth.magFilter = this.depth.minFilter = THREE.NearestFilter;
		this.mBox = mat( { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }, `
			uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
			void main(){
				vec3 c = ( texture2D( tSrc, vUv + uTexel * vec2( - 1.0, - 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( 1.0, - 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( - 1.0, 1.0 ) ).rgb + texture2D( tSrc, vUv + uTexel * vec2( 1.0, 1.0 ) ).rgb ) * 0.25;
				gl_FragColor = vec4( min( c, vec3( 24.0 ) ), 1.0 );
			}` );
		this.mGauss = mat( { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, `
			uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
			void main(){
				vec3 c = texture2D( tSrc, vUv ).rgb * 0.227027;
				c += ( texture2D( tSrc, vUv + uDir * 1.384615 ).rgb + texture2D( tSrc, vUv - uDir * 1.384615 ).rgb ) * 0.316216;
				c += ( texture2D( tSrc, vUv + uDir * 3.230769 ).rgb + texture2D( tSrc, vUv - uDir * 3.230769 ).rgb ) * 0.070270;
				gl_FragColor = vec4( c, 1.0 );
			}` );
		// uLens: the focus distance (m), the strength, the camera's near and far
		this.mMix = mat( { tSrc: { value: null }, tSoft: { value: null }, tDepth: { value: null }, uLens: { value: new THREE.Vector4() } }, `
			uniform sampler2D tSrc, tSoft, tDepth; uniform vec4 uLens; varying vec2 vUv;
			void main(){
				float d = texture2D( tDepth, vUv ).x, z = uLens.z * uLens.w / ( uLens.w - d * ( uLens.w - uLens.z ) );
				// behind the focus it grows to the lens' strength and no further; in front of it as fast, to one and a half times that
				float coc = clamp( uLens.y * min( abs( 1.0 - uLens.x / z ), 1.5 ), 0.0, 1.0 );
				vec3 a = texture2D( tSrc, vUv ).rgb, b = texture2D( tSoft, vUv ).rgb;
				gl_FragColor = vec4( mix( a, b, coc * coc * ( 3.0 - 2.0 * coc ) ), 1.0 );
			}` );

	}

	get materials() { return [ this.mBox, this.mGauss, this.mMix ]; }

	pass( material, target ) { this.quad.material = material; this.r.setRenderTarget( target ); this.r.render( this.scene, this.cam ); }

	// src: the look target with the frame in it; depth: its depth texture. Returns the target that holds the picture through the lens.
	render( src, depth, camera, focus, k ) {

		const W = src.width, H = src.height;
		if ( W !== this.w || H !== this.h ) { this.w = W; this.h = H; for ( const t of this.s4 ) t.setSize( Math.max( 1, W >> 2 ), Math.max( 1, H >> 2 ) ); this.out.setSize( W, H ); }
		const G = this.mGauss.uniforms;
		this.mBox.uniforms.tSrc.value = src.texture; this.mBox.uniforms.uTexel.value.set( 1 / W, 1 / H ); this.pass( this.mBox, this.s4[ 0 ] );
		// twice: the second time wider, so a long lens throws the background well out
		for ( const step of [ 4, 9 ] ) {

			G.tSrc.value = this.s4[ 0 ].texture; G.uDir.value.set( step / W, 0 ); this.pass( this.mGauss, this.s4[ 1 ] );
			G.tSrc.value = this.s4[ 1 ].texture; G.uDir.value.set( 0, step / H ); this.pass( this.mGauss, this.s4[ 0 ] );

		}

		const U = this.mMix.uniforms;
		U.tSrc.value = src.texture; U.tSoft.value = this.s4[ 0 ].texture; U.tDepth.value = depth; U.uLens.value.set( Math.max( 0.5, focus ), k, camera.near, camera.far );
		this.pass( this.mMix, this.out );
		return this.out;

	}

}
