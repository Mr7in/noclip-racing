import * as THREE from 'three';

// ---------- aerial perspective: one haze for every material (14 Dec 2026) ----------
// Martin, after STRADA (strada-passo-sera) and Live for Speed 0.8D: their pictures hold together because every surface
// fades into the same air with distance. three's linear fog was only an edge that hid the end of the draw distance
// (nothing until 240..300 m, then a ramp). This swaps three's fog chunks once, before anything compiles, so every
// material that has fog (the built-in ones, the onBeforeCompile ones and our ShaderMaterials with fog: true) gets:
//   1. the old edge, unchanged (smoothstep fogNear..fogFar: the tiers still hide their draw distance with it),
//   2. an exponential haze from the first metre, k = 1.3 / fogFar (0.0009..0.0018 a metre), thinner higher up
//      (density exp( -y / AER_H ), integrated along the ray), so a far street is softer and paler than a near one,
//   3. its colour: near, a paler, greyer air than the horizon; far, the fog colour (= the sky's horizon); a little
//      lighter and warmer looking towards the sun's side, a little bluer away from it. The sky shader (main.js) uses the
//      same `aerTint`, so where the streets end the haze and the sky meet without a seam.
// No uniforms of its own (three only feeds fogColor / fogNear / fogFar to a material), no pass, no draw call, no texture:
// a few instructions a pixel. The strength follows the tier through fogFar; `?noaer` in the URL turns parts 2 and 3 off
// at load (A/B), and the noon sun is fixed, so its direction is a constant here.
export const AER_OFF = typeof location !== 'undefined' && /[?&]noaer\b/.test( location.search );
const SUN_H = new THREE.Vector2( - 0.3, 0.32 ).normalize(); // main.js SUN_DIR seen from above
const f = v => v.toFixed( 5 );

// GLSL: the haze's tint for a view direction (shared with the sky dome)
export const AER_TINT = `
vec3 aerTint( vec3 dir ) {
	vec2 h = dir.xz / max( length( dir.xz ), 1e-4 );
	float s = dot( h, vec2( ${ f( SUN_H.x ) }, ${ f( SUN_H.y ) } ) );
	float to = max( s, 0.0 ); to *= to;
	float away = max( - s, 0.0 );
	return vec3( 1.0 ) + vec3( 0.07, 0.045, 0.0 ) * to - vec3( 0.03, 0.01, - 0.02 ) * away;
}`;

export const AER_H = 160.0; // metres: the haze halves about every 110 m up

if ( ! AER_OFF ) {

	const C = THREE.ShaderChunk;
	C.fog_pars_vertex = `
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vAerRay;
#endif
`;
	// the eye-to-point ray in world space: the view matrix is a rotation and a shift, so R^T * view-space position
	C.fog_vertex = `
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vAerRay = mvPosition.xyz * mat3( viewMatrix );
#endif
`;
	C.fog_pars_fragment = `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vAerRay;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
	${ AER_TINT }
#endif
`;
	C.fog_fragment = `
#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	#else
	{
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
		float aerD = length( vAerRay );
		// height: the mean of exp( -y / H ) between the eye and the point
		float aerY0 = max( cameraPosition.y, 0.0 ), aerY1 = max( cameraPosition.y + vAerRay.y, 0.0 );
		float aerDy = aerY1 - aerY0;
		float aerHk = abs( aerDy ) > 1.0
			? ${ f( AER_H ) } * ( exp( - aerY0 / ${ f( AER_H ) } ) - exp( - aerY1 / ${ f( AER_H ) } ) ) / aerDy
			: exp( - aerY0 / ${ f( AER_H ) } );
		float aerK = clamp( 1.3 / fogFar, 0.0009, 0.0018 );
		float aer = ( 1.0 - exp( - aerD * aerK * aerHk ) ) * 0.88;
		// near: a paler, greyer air; far: the horizon's colour, so the far edge still meets the sky
		vec3 aerGrey = vec3( dot( fogColor, vec3( 0.3333 ) ) );
		vec3 aerC = mix( mix( fogColor, aerGrey, 0.45 ) * 1.06, fogColor, smoothstep( fogNear * 0.4, fogFar, aerD ) );
		aerC *= aerTint( vAerRay );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( aerC, fogColor * aerTint( vAerRay ), fogFactor ), max( fogFactor, aer ) );
	}
	#endif
#endif
`;

}

// No material writes a colour below zero into the float frame (23 Dec 2026; Martin: black specks that flicker along the horizon in
// the drone's picture). Under MSAA a pixel is shaded once, at its centre, also when the centre lies outside a thin triangle seen
// edge-on: the varyings (vertex colours, paint, glow) are then extrapolated past their range and the lit colour came out at -1 .. -60.
// One such sample makes the resolved pixel black, and a blur (the drone's lens, Ultra's bloom) smears it. Clamped, the sample is at
// worst dark and the pixel keeps the other samples' colour. With or without `?noaer`.
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace( 'vec4( outgoingLight, diffuseColor.a )', 'vec4( max( outgoingLight, vec3( 0.0 ) ), diffuseColor.a )' );
if ( ! THREE.ShaderChunk.opaque_fragment.includes( 'max( outgoingLight' ) ) console.warn( 'aerial.js: three\'s opaque_fragment changed, the clamp is not in' );
