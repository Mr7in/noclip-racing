// Light on the street (12 Dec 2026): the asphalt's sheen and the shadows of the clouds. Both live inside the materials
// the street and the ground already have (no pass, no texture, no draw call), behind uniforms a tier sets:
//
//  - sheen (uFx.x): at a shallow angle asphalt mirrors a little of the sky, and towards the sun it glares. How polished the
//    surface is wanders over metres (noise in world space), so the road is not one even grey; the colour itself never
//    changes (every tone step on asphalt reads as a patch: 5 Dec 2026). Zero on Mini: the block is skipped.
//  - fine grain (uFx.z, Kõrge / Täis): the sheen's normal leans by the asphalt tile's own light and dark stones.
//  - cloud shadows (uFx.y, Kerge and up): the sun's light, not the sky's, dims by up to that share under a slow field of
//    clouds drifting the way the sky's clouds do. On the ground, the streets, the houses and their photo walls.
//
// A material joins with fxPatch( shader, { pos, k } ) from its onBeforeCompile (`pos`: a varying with the world position,
// or none and one is added; `k`: GLSL for the sheen's share on this surface, none = clouds only), or fxLit( material, k ).
import * as THREE from 'three';

export const FX = {
	t: { value: 0 },
	v: { value: new THREE.Vector4( 0, 0, 0, 0 ) }, // sheen, cloud shade, fine grain
	sky: { value: new THREE.Color( 0.47, 0.54, 0.64 ) }, // what the road mirrors at a shallow angle: the sky near the horizon
};

const PARS = `
	uniform float uFxT; uniform vec4 uFx; uniform vec3 uFxSky;
	float fxHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
	float fxNoise( vec2 p ) {
		vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
		return mix( mix( fxHash( i ), fxHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( fxHash( i + vec2( 0.0, 1.0 ) ), fxHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
	}
	// 0 in the sun .. 1 under a cloud; clouds some hundreds of metres across, about 7 m/s
	float fxCloud( vec2 p ) {
		vec2 q = p * 0.0016 + vec2( uFxT * 0.011, uFxT * 0.0045 );
		return smoothstep( 0.56, 0.72, fxNoise( q ) * 0.55 + fxNoise( q * 2.07 + 7.3 ) * 0.3 + fxNoise( q * 4.3 + 1.7 ) * 0.15 );
	}`;

const cloud = pos => `#include <lights_fragment_begin>
	if ( uFx.y > 0.0 ) { float fxC = 1.0 - uFx.y * fxCloud( ${ pos }.xz ); reflectedLight.directDiffuse *= fxC; reflectedLight.directSpecular *= fxC; }`;

const sheen = ( pos, k ) => `#include <lights_fragment_end>
	if ( uFx.x > 0.0 ) {
		float fxK = ( ${ k } ) * uFx.x;
		if ( fxK > 0.0 ) {
			vec3 fxV = normalize( vViewPosition ), fxN = normal;
			#if NUM_DIR_LIGHTS > 0
				vec3 fxL = directionalLights[ 0 ].direction, fxSun = directionalLights[ 0 ].color;
				// how much of the sun reaches here (shadows, clouds): what the lighting gave over what it would give in the open
				float fxLit = clamp( dot( reflectedLight.directDiffuse, vec3( 1.0 ) ) / max( 1e-4, dot( saturate( dot( fxN, fxL ) ) * fxSun * RECIPROCAL_PI * diffuseColor.rgb, vec3( 1.0 ) ) ), 0.0, 1.0 );
			#else
				vec3 fxL = vec3( 0.0, 1.0, 0.0 ), fxSun = vec3( 0.0 ); float fxLit = 0.0;
			#endif
			vec2 fxP = ${ pos }.xz;
			float fxG = smoothstep( 0.25, 0.8, fxNoise( fxP * 0.13 ) * 0.65 + fxNoise( fxP * 0.57 + 3.1 ) * 0.35 ); // open-textured .. polished, over metres (soft: a strong pattern reads as patches)
			if ( uFx.z > 0.0 ) {
				float fxH = dot( diffuseColor.rgb, vec3( 0.3333 ) );
				vec2 fxD = vec2( dFdx( fxH ), dFdy( fxH ) ) * uFx.z;
				vec3 fxSx = dFdx( - vViewPosition ), fxSy = dFdy( - vViewPosition ), fxR1 = cross( fxSy, fxN ), fxR2 = cross( fxN, fxSx );
				float fxDet = dot( fxSx, fxR1 );
				fxN = normalize( abs( fxDet ) * fxN - sign( fxDet ) * ( fxD.x * fxR1 + fxD.y * fxR2 ) );
			}
			float fxNV = saturate( dot( fxN, fxV ) ), fxF = pow( 1.0 - fxNV, 4.0 );
			float fxNH = saturate( dot( fxN, normalize( fxL + fxV ) ) );
			reflectedLight.indirectDiffuse += fxK * ( uFxSky * fxF * ( 0.25 + 0.09 * fxG ) + fxSun * fxLit * pow( fxNH, mix( 26.0, 44.0, fxG ) ) * ( 0.03 + 0.5 * fxF ) * ( 0.8 + 0.2 * fxG ) );
		}
	}`;

// inside an onBeforeCompile: `sh` is the shader, o.pos a varying that holds the world position (none: one is added)
export function fxPatch( sh, o = {} ) {

	sh.uniforms.uFxT = FX.t; sh.uniforms.uFx = FX.v; sh.uniforms.uFxSky = FX.sky;
	let pos = o.pos;
	if ( ! pos ) {

		pos = 'vFxP';
		sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>\nvarying vec3 vFxP;' ).replace( '#include <project_vertex>', '#include <project_vertex>\nvFxP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;' );
		sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>\nvarying vec3 vFxP;' );

	}

	sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>' + PARS ).replace( '#include <lights_fragment_begin>', cloud( pos ) );
	if ( o.k ) sh.fragmentShader = sh.fragmentShader.replace( '#include <lights_fragment_end>', sheen( pos, o.k ) );

}

// a plain lit material of the street (Lambert): clouds, and with k > 0 the sheen at that share
export function fxLit( mat, k = 0 ) {

	const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
	mat.userData.fxK = { value: k };
	mat.onBeforeCompile = ( sh, r ) => {

		if ( prev ) prev.call( mat, sh, r );
		if ( k ) { sh.uniforms.uFxK = mat.userData.fxK; sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>\nuniform float uFxK;' ); }
		fxPatch( sh, { k: k ? 'uFxK' : null } );

	};
	mat.customProgramCacheKey = () => key + '|fx' + ( k ? 1 : 0 );
	mat.needsUpdate = true;
	return mat;

}
