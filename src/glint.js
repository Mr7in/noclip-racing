// Two cheap tricks of the light (25 Dec 2026): windows that mirror the sky at a shallow angle, leaves the sun shines through.
// Both live inside the materials the walls and the trees already have: no pass, no texture, no draw call, no program more.
// Tier knob `glint` = [ windows, leaves ] (quality.js; 0 on Mini..Kerge: the blocks are skipped), `?noglint` at load for A/B,
// `__game.GLINT.v.value.set( 1, 1 )` live.
//
//  - glintGlass: Schlick's fresnel on glass. What it mirrors is worked out from the mirrored ray's height: the far side of the
//    street below, the sky at the horizon, the blue above (bluer than the sky is: a pane near its wall's own tone vanished in it).
//    A wall seen all but edge on gets none (a sliver of it drew a white line down a corner). A wall is upright, so the mirrored ray climbs as the eye's ray does.
//  - glintLeaf: looking towards the sun, a leaf lit from behind glows yellow-green (the sun's light through it, in the
//    sun's shadow map as everything else).
import * as THREE from 'three';

export const GLINT_OFF = typeof location !== 'undefined' && /[?&]noglint\b/.test( location.search );
export const GLINT = { v: { value: new THREE.Vector2( 0, 0 ) } };
export function setGlint( q ) { const g = ! GLINT_OFF && q.glint || [ 0, 0 ]; GLINT.v.value.set( g[ 0 ], g[ 1 ] ); }

export const GLASS_GLSL = `
	uniform vec2 uGlint;
	// c: the colour as lit, k: how much of the pixel is glass, n / v: normal and direction to the eye (view space)
	vec3 glintGlass( vec3 c, float k, vec3 n, vec3 v, float tilt ) {
		float nv = abs( dot( n, v ) ), up = - ( vec4( v, 0.0 ) * viewMatrix ).y + tilt;
		float f = 0.06 + 0.94 * pow( 1.0 - nv, 4.0 );
		vec3 sky = mix( vec3( 0.36, 0.56, 0.88 ), vec3( 0.07, 0.24, 0.66 ), smoothstep( 0.04, 0.5, up ) );
		sky = mix( vec3( 0.06, 0.07, 0.075 ), sky, smoothstep( 0.0, 0.16, up ) );
		return mix( c, sky, clamp( f * k * uGlint.x * smoothstep( 0.02, 0.12, nv ), 0.0, 0.7 ) );
	}`;

// how much sun comes through a leaf for the ray from the eye: 0 with the sun behind the camera .. 1 looking its way
export const THROUGH_GLSL = `
	float glintThrough( vec3 ray, vec3 sun ) { float a = smoothstep( 0.0, 0.65, dot( ray, sun ) ); return a * a; }`;
export const LEAF_TINT = 'vec3( 1.25, 1.3, 0.42 )';

// the near tree models' leaf materials (foliage.js)
export function patchLeaf( mat ) {

	const prev = mat.onBeforeCompile, key0 = mat.customProgramCacheKey;
	mat.onBeforeCompile = ( sh, r ) => {

		if ( prev ) prev.call( mat, sh, r );
		sh.uniforms.uGlint = GLINT.v;
		sh.fragmentShader = sh.fragmentShader
			.replace( '#include <common>', '#include <common>\nuniform vec2 uGlint;' + THROUGH_GLSL )
			.replace( '#include <opaque_fragment>', `
	#if NUM_DIR_LIGHTS > 0
	if ( uGlint.y > 0.0 ) {
		// directLight still holds the sun as the last light left it, its shadow included
		float gT = glintThrough( - normalize( vViewPosition ), directLight.direction );
		outgoingLight += diffuseColor.rgb * ${ LEAF_TINT } * directLight.color * ( RECIPROCAL_PI * gT * uGlint.y * ( 0.45 + 0.55 * saturate( - dot( normal, directLight.direction ) ) ) );
	}
	#endif
	#include <opaque_fragment>` );

	};
	const k0 = key0 ? key0.call( mat ) : '';
	mat.customProgramCacheKey = () => k0 + '|leaf';
	mat.needsUpdate = true;
	return mat;

}
