// Special paints, wraps and door stickers (26 Dec 2026, the daily streak's gifts; Martin: "a colour, gold for instance, a livery or a decal
// that can be used on every car"). All three are drawn in the shader of the car's body materials from the point's place in the body frame,
// so they need no texture layout and fit every car, the ones with their own livery too. Notes: .claude/rules/streak.md
//   a look = [ paint, wrap, sticker ], each an id or ''; as a word 'gold.topo.gull' (the Live city sends that)
import * as THREE from 'three';

// k: the shader's number; c, c2: colour (c2: what the edge turns to); m metal, r roughness, cc lacquer; flake: glitter
export const PAINTS = {
	matt: { name: 'Matt must', k: 1, c: 0x17181a, m: 0, r: 0.78, cc: 0 },
	candy: { name: 'Kommipunane', k: 1, c: 0xb00414, m: 0.75, r: 0.26, cc: 1, flake: 0.5 },
	pearl: { name: 'Pärlvalge', k: 2, c: 0xe9ecec, c2: 0x9fb4ff, m: 0.12, r: 0.3, cc: 1, flake: 0.25 },
	chrome: { name: 'Vedel kroom', k: 1, c: 0xd9dde2, m: 1, r: 0.1, cc: 0 },
	flip: { name: 'Kameeleon', k: 3, c: 0x5a14c8, c2: 0x00b48c, m: 0.8, r: 0.26, cc: 1, flake: 0.4 },
	gold: { name: 'Kuld', k: 1, c: 0xf0a51e, m: 1, r: 0.2, cc: 1 },
};
// base: the colour under the pattern on a car whose own paint is a picture (the others keep the paint they have)
export const WRAPS = {
	stripes: { name: 'Võidutriibud', k: 1, base: 0x1a3f9c },
	check: { name: 'Ruudulipp', k: 2, base: 0xc8141e },
	shards: { name: 'Killud', k: 3, base: 0x2b3038 },
	est: { name: 'Sinimustvalge', k: 4, base: 0xeceeee },
	topo: { name: 'Kõrgusjooned', k: 5, base: 0x101214 },
};
export const STICKERS = {
	gull: { name: 'Kajakas' }, sprat: { name: 'Kilu' }, bloom: { name: 'Rukkilill' }, crown: { name: 'Kroon' },
};
export const LOOK_KINDS = [ PAINTS, WRAPS, STICKERS ];
export const lookCode = L => L && L.some( Boolean ) ? L.map( v => v || '' ).join( '.' ) : '';
export function lookOf( code ) { const a = String( code || '' ).split( '.' ); return LOOK_KINDS.map( ( K, i ) => Object.hasOwn( K, a[ i ] || '' ) ? a[ i ] : '' ); }
export const paintHexOf = code => { const p = PAINTS[ lookOf( code )[ 0 ] ]; return p ? '#' + new THREE.Color( p.c ).getHexString() : null; };

// cars whose body colour is in a picture or a material of its own name (no `paint` in the model): what takes a look there
export const BODY_MATS = {
	delta: /^carpaint/, evo190: /^Material$/, f40: /^Paint$/, fabia: /^Fabia_r5_2018_external(_plain)?$/, gryaris: /external_car_paint/, gt40: /^Sketch-BODY$/, i20: /external_car_paint/,
	lmgt3: /^BODY$/, pikes: /^car_body_paint/, quattro: /^carpaint/, stratos: /^bodywork$/, vandura: /^carpaint/, f108: /^(side_left|side_right|front_nose)$/, roadster: /^Material\.001$/,
};
// what stays as it is in a picture, by how bright it is (from, to): grilles and glass drawn into it. None = the whole material takes the look
const KEEP = { roadster: [ 0.25, 0.4 ], gryaris: [ 0.012, 0.05 ], i20: [ 0.012, 0.05 ], f108: [ 0.012, 0.05 ] };
// the fire engine and the ambulance keep their service colours
export const NO_LOOK = new Set( [ 'scania', 'sprinter' ] );

// ---------- the stickers' pictures: drawn here, 512 px, one texture each ----------
const TEX = new Map();
const poly = ( x, P ) => { x.beginPath(); P.forEach( ( p, i ) => i ? x.lineTo( ...p ) : x.moveTo( ...p ) ); x.closePath(); };
const DRAW = {
	// a herring gull that has seen your chips
	gull( x ) {

		x.lineJoin = x.lineCap = 'round';
		const body = () => { x.beginPath(); x.moveTo( 86, 330 ); x.bezierCurveTo( 150, 400, 300, 410, 352, 320 ); x.bezierCurveTo( 384, 262, 378, 220, 392, 176 ); x.bezierCurveTo( 400, 116, 318, 84, 280, 132 ); x.bezierCurveTo( 250, 172, 268, 216, 236, 238 ); x.bezierCurveTo( 190, 268, 120, 278, 40, 300 ); x.closePath(); };
		x.strokeStyle = '#fff'; x.lineWidth = 44; body(); x.stroke(); x.beginPath(); x.moveTo( 246, 390 ); x.lineTo( 246, 452 ); x.moveTo( 290, 380 ); x.lineTo( 290, 452 ); x.stroke();
		x.strokeStyle = '#e8943a'; x.lineWidth = 15; for ( const q of [ 246, 290 ] ) { x.beginPath(); x.moveTo( q, 370 ); x.lineTo( q, 446 ); x.lineTo( q + 34, 452 ); x.stroke(); }
		poly( x, [ [ 384, 142 ], [ 474, 170 ], [ 462, 196 ], [ 384, 192 ] ] ); x.strokeStyle = '#fff'; x.lineWidth = 36; x.stroke(); x.fillStyle = '#f5b52a'; x.fill(); x.fillStyle = '#d8322a'; x.beginPath(); x.arc( 440, 180, 9, 0, 7 ); x.fill();
		body(); x.fillStyle = '#f7f8f8'; x.fill(); x.strokeStyle = '#17191d'; x.lineWidth = 11; x.stroke();
		x.beginPath(); x.moveTo( 262, 250 ); x.bezierCurveTo( 220, 340, 130, 330, 34, 318 ); x.bezierCurveTo( 90, 262, 180, 252, 262, 250 ); x.fillStyle = '#8f9aa6'; x.fill(); x.stroke();
		poly( x, [ [ 34, 318 ], [ 96, 284 ], [ 120, 326 ] ] ); x.fillStyle = '#17191d'; x.fill();
		x.beginPath(); x.arc( 344, 146, 17, 0, 7 ); x.fillStyle = '#f5d23c'; x.fill(); x.beginPath(); x.arc( 347, 148, 8, 0, 7 ); x.fillStyle = '#17191d'; x.fill(); x.beginPath(); x.moveTo( 318, 116 ); x.lineTo( 368, 132 ); x.stroke();

	},
	sprat( x ) {

		x.lineJoin = 'round';
		const fish = () => { x.beginPath(); x.moveTo( 478, 262 ); x.bezierCurveTo( 420, 176, 250, 160, 128, 236 ); x.lineTo( 34, 166 ); x.lineTo( 66, 258 ); x.lineTo( 34, 350 ); x.lineTo( 128, 284 ); x.bezierCurveTo( 250, 362, 420, 348, 478, 262 ); x.closePath(); };
		fish(); x.strokeStyle = '#fff'; x.lineWidth = 42; x.stroke();
		const g = x.createLinearGradient( 0, 170, 0, 350 ); g.addColorStop( 0, '#1d4f7a' ); g.addColorStop( 0.42, '#5d9cc4' ); g.addColorStop( 0.5, '#e9f1f4' ); g.addColorStop( 1, '#b9c8d0' ); x.fillStyle = g; x.fill(); x.strokeStyle = '#10202d'; x.lineWidth = 11; x.stroke();
		poly( x, [ [ 250, 184 ], [ 204, 132 ], [ 316, 176 ] ] ); x.fillStyle = '#1d4f7a'; x.fill(); x.stroke();
		x.lineWidth = 8; x.beginPath(); x.arc( 340, 262, 66, - 0.85, 0.85 ); x.stroke();
		x.lineWidth = 6; for ( let i = 0; i < 4; i ++ ) for ( let j = 0; j < 2; j ++ ) { x.beginPath(); x.arc( 190 + i * 44, 252 + j * 34, 17, - 1, 1 ); x.stroke(); }
		x.beginPath(); x.arc( 432, 246, 15, 0, 7 ); x.fillStyle = '#fff'; x.fill(); x.stroke(); x.beginPath(); x.arc( 435, 247, 6, 0, 7 ); x.fillStyle = '#10202d'; x.fill();

	},
	bloom( x ) {

		const petal = ( a, g ) => { x.save(); x.translate( 256, 256 ); x.rotate( a ); poly( x, [ [ - 14, - 40 ], [ - 62, - 176 ], [ - 36, - 168 ], [ - 26, - 214 ], [ 0, - 180 ], [ 26, - 214 ], [ 36, - 168 ], [ 62, - 176 ], [ 14, - 40 ] ] ); g(); x.restore(); };
		x.lineJoin = 'round'; const N = 9, each = g => { for ( let i = 0; i < N; i ++ ) petal( i / N * Math.PI * 2, g ); };
		x.strokeStyle = '#fff'; x.lineWidth = 40; each( () => x.stroke() ); x.strokeStyle = '#0a1f6e'; x.lineWidth = 9; each( () => { x.fillStyle = '#2f62e6'; x.fill(); x.stroke(); } );
		for ( let i = 0; i < 14; i ++ ) { const a = i / 14 * Math.PI * 2 + 0.2, r = 34 + ( i % 2 ) * 20; x.beginPath(); x.arc( 256 + Math.cos( a ) * r, 256 + Math.sin( a ) * r, 17, 0, 7 ); x.fillStyle = i % 2 ? '#7a2fd0' : '#4a16a0'; x.fill(); }
		x.beginPath(); x.arc( 256, 256, 24, 0, 7 ); x.fillStyle = '#24104f'; x.fill();

	},
	crown( x ) {

		x.lineJoin = 'round';
		const c = () => poly( x, [ [ 84, 372 ], [ 52, 176 ], [ 160, 262 ], [ 256, 112 ], [ 352, 262 ], [ 460, 176 ], [ 428, 372 ] ] );
		c(); x.strokeStyle = '#121316'; x.lineWidth = 50; x.stroke(); x.beginPath(); x.roundRect( 74, 356, 364, 62, 12 ); x.stroke();
		const g = x.createLinearGradient( 0, 110, 0, 420 ); g.addColorStop( 0, '#ffe78a' ); g.addColorStop( 0.55, '#f2ae24' ); g.addColorStop( 1, '#b87309' ); x.fillStyle = g; c(); x.fill(); x.beginPath(); x.roundRect( 82, 364, 348, 46, 8 ); x.fill();
		for ( const [ a, b, col ] of [ [ 52, 168, '#ffe78a' ], [ 256, 104, '#ffe78a' ], [ 460, 168, '#ffe78a' ], [ 160, 387, '#d8262c' ], [ 256, 387, '#1c6fe0' ], [ 352, 387, '#d8262c' ] ] ) { x.beginPath(); x.arc( a, b, b > 300 ? 15 : 25, 0, 7 ); x.fillStyle = '#121316'; if ( b < 300 ) { x.lineWidth = 26; x.stroke(); } x.fillStyle = col; x.fill(); }

	},
};
export function stickerCanvas( id, px = 512 ) { const c = document.createElement( 'canvas' ); c.width = c.height = px; const x = c.getContext( '2d' ); x.scale( px / 512, px / 512 ); DRAW[ id ]( x ); return c; }
let blank = null;
function stickerTex( id ) {

	if ( ! id ) return blank || ( blank = new THREE.DataTexture( new Uint8Array( 4 ), 1, 1 ), blank.needsUpdate = true, blank );
	if ( ! TEX.has( id ) ) { const t = new THREE.CanvasTexture( stickerCanvas( id ) ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; TEX.set( id, t ); }
	return TEX.get( id );

}

// ---------- the shader ----------
const V = '\nuniform mat4 uKM; varying vec3 vKP; varying vec3 vKN;';
const F = `
uniform vec4 uKA; uniform vec4 uKB; uniform vec3 uKC; uniform vec3 uKD; uniform vec3 uKE; uniform float uKF; uniform vec4 uKS; uniform sampler2D uKT; varying vec3 vKP; varying vec3 vKN; float kMask = 0.0; float kSt = 0.0;
float kHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float kNoise( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); vec2 a = i.xy + i.z * 17.3, b = a + 17.3;
	return mix( mix( mix( kHash( a ), kHash( a + vec2( 1, 0 ) ), f.x ), mix( kHash( a + vec2( 0, 1 ) ), kHash( a + vec2( 1, 1 ) ), f.x ), f.y ), mix( mix( kHash( b ), kHash( b + vec2( 1, 0 ) ), f.x ), mix( kHash( b + vec2( 0, 1 ) ), kHash( b + vec2( 1, 1 ) ), f.x ), f.y ), f.z ); }
float kLine( float d ) { return clamp( 0.5 - d / max( fwidth( d ), 1e-5 ), 0.0, 1.0 ); } // 1 where d < 0, its edge one pixel wide
vec3 kWrap( vec3 c, vec3 p, vec3 n, float id ) {
	float len = uKS.w, z = ( p.z - uKS.z ) / len; // 0 the tail .. 1 the nose
	bool side = abs( n.x ) > 0.62;
	if ( id < 1.5 ) { // two stripes from nose to tail, a thin one along the sill
		float a = abs( p.x );
		float s = max( kLine( abs( a - 0.17 ) - 0.105 ), kLine( abs( a - 0.32 ) - 0.012 ) ) * ( side ? 0.0 : 1.0 );
		if ( side ) s = kLine( abs( p.y - 0.36 ) - 0.03 );
		return mix( c, vec3( 0.9 ), s );
	}
	if ( id < 2.5 ) { // the chequered flag, breaking up towards the nose
		vec2 q = ( side ? vec2( p.z, p.y ) : vec2( p.z, p.x + 10.0 ) ) / 0.125, g = floor( q );
		float on = step( z + 0.32 * ( kHash( g ) - 0.5 ), 0.52 ), ch = mod( g.x + g.y, 2.0 );
		return mix( c, ch > 0.5 ? vec3( 0.86 ) : vec3( 0.012 ), on );
	}
	if ( id < 3.5 ) { // splinters
		vec2 q = ( side ? vec2( p.z, p.y ) : vec2( p.z, abs( p.x ) + 0.9 ) ) * vec2( 1.9, 3.1 );
		vec2 s = vec2( q.x + q.y * 0.57735, q.y * 1.1547 ), f = fract( s ), g = floor( s ) * 2.0 + step( 1.0, f.x + f.y );
		float h = kHash( g + 3.0 );
		return h < 0.34 ? c : h < 0.56 ? c * 0.42 : h < 0.74 ? vec3( 0.55, 0.58, 0.6 ) : h < 0.9 ? vec3( 0.012 ) : vec3( 0.86, 0.19, 0.01 );
	}
	if ( id < 4.5 ) { // blue, black and white across the back half, leaning forward
		float d = ( p.z - uKS.z ) - 0.18 - 0.7 * ( side ? p.y : 0.85 ), w = len * 0.13;
		vec3 o = mix( c, vec3( 0.9 ), kLine( abs( d - w * 2.5 ) - w * 0.5 ) );
		o = mix( o, vec3( 0.008 ), kLine( abs( d - w * 1.5 ) - w * 0.5 ) );
		return mix( o, vec3( 0.0, 0.1, 0.46 ), kLine( d - w ) );
	}
	// contour lines
	float h = ( kNoise( p * vec3( 1.5, 1.7, 1.15 ) + 4.0 ) + 0.35 * kNoise( p * 3.1 + 9.0 ) ) * 11.0, e = abs( fract( h ) - 0.5 ), fw = fwidth( h );
	float l = 1.0 - smoothstep( 0.0, max( fw * 1.1, 0.02 ), 0.5 - e - ( mod( floor( h + 0.5 ), 4.0 ) < 0.5 ? 0.07 : 0.02 ) );
	return mix( c, vec3( 0.86, 0.5, 0.09 ), l * ( 1.0 - smoothstep( 0.45, 0.9, fw ) ) );
}`;
// uKA: paint's number, wrap's number, sticker on, the paint is a picture; uKB: metal, roughness, glitter, KEEP's start; uKS: the sticker's z and y, the tail's z, the car's length
const COL = `
if ( uKA.x + uKA.y + uKA.z > 0.5 ) {
#ifdef FLAT_SHADED
	vec3 kn = normalize( cross( dFdx( vKP ), dFdy( vKP ) ) ); // a model without normals (the Saab)
#else
	vec3 kn = normalize( vKN );
#endif
	// a picture's black parts (grilles, seals, glass) stay as they are
	kMask = uKB.w > 0.0 ? smoothstep( uKB.w, uKF, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) ) : 1.0;
	vec3 kc = diffuseColor.rgb;
	if ( uKA.x > 0.5 ) {
		kc = uKC;
		
#ifdef FLAT_SHADED
		vec3 kq = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) );
#else
		vec3 kq = normalize( vNormal );
#endif
		float kv = abs( dot( kq, normalize( vViewPosition ) ) );
		if ( uKA.x > 2.5 ) kc = mix( mix( vec3( 0.75, 0.12, 0.02 ), uKD, smoothstep( 0.1, 0.45, kv ) ), uKC, smoothstep( 0.5, 0.92, kv ) );
		else if ( uKA.x > 1.5 ) kc = mix( mix( uKC, uKD, 0.55 ), uKC, smoothstep( 0.25, 0.8, kv ) );
		if ( uKB.z > 0.0 ) { float kf = kHash( floor( vKP.xy * 420.0 ) + floor( vKP.z * 420.0 ) * 1.7 ); kc *= 1.0 + uKB.z * ( smoothstep( 0.9, 1.0, kf ) - 0.1 ) * ( 1.0 - smoothstep( 2.0, 7.0, length( vViewPosition ) ) ); }
	} else if ( uKA.w > 0.5 && uKA.y > 0.5 ) kc = uKE;
	if ( uKA.y > 0.5 ) kc = kWrap( kc, vKP, kn, uKA.y );
	if ( uKA.x + uKA.y > 0.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, kc, kMask );
	// the sticker on both doors, reading the right way on each; never on the inside of a panel
	if ( uKA.z > 0.5 && kn.x * vKP.x > 0.0 && abs( kn.x ) > 0.5 && abs( vKP.x ) > 0.45 ) {
		vec2 u = vec2( ( uKS.x - vKP.z ) * sign( vKP.x ), vKP.y - uKS.y ) / 0.5 + 0.5;
		if ( u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0 ) { vec4 s = texture2D( uKT, u ); diffuseColor.rgb = mix( diffuseColor.rgb, s.rgb, s.a ); kSt = s.a; }
	}
}`;

// gives a body material the look's shader once; its uniforms are set by setMatLook
function patch( mat, toBody, atlas, box, id ) {

	const U = { uKA: { value: new THREE.Vector4( 0, 0, 0, atlas ? 1 : 0 ) }, uKB: { value: new THREE.Vector4( 0, 0, 0, atlas && KEEP[ id ] ? KEEP[ id ][ 0 ] : 0 ) }, uKF: { value: KEEP[ id ] ? KEEP[ id ][ 1 ] : 1 }, uKC: { value: new THREE.Color() }, uKD: { value: new THREE.Color() }, uKE: { value: new THREE.Color() },
		uKS: { value: new THREE.Vector4( box.z, box.y, box.tail, box.len ) }, uKT: { value: stickerTex( '' ) }, uKM: { value: toBody } };
	const before = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
	mat.userData.look = { U, cc: mat.clearcoat };
	mat.onBeforeCompile = ( sh, r ) => {

		if ( before ) before.call( mat, sh, r );
		Object.assign( sh.uniforms, U );
		sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>' + V ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvKP = ( uKM * vec4( position, 1.0 ) ).xyz; vKN = mat3( uKM ) * objectNormal;' );
		sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>' + F )
			.replace( '#include <alphamap_fragment>', COL + '\n#include <alphamap_fragment>' ) // before the dirt, which goes to the same place later
			.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif ( uKA.x > 0.5 ) roughnessFactor = mix( roughnessFactor, uKB.y, kMask ); roughnessFactor = mix( roughnessFactor, 0.4, kSt );' )
			.replace( '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif ( uKA.x > 0.5 ) metalnessFactor = mix( metalnessFactor, uKB.x, kMask ); if ( uKA.y > 0.5 && uKA.x < 0.5 ) metalnessFactor *= 1.0 - 0.7 * kMask; metalnessFactor *= 1.0 - kSt;' );

	};
	mat.customProgramCacheKey = () => key + '|look';
	mat.needsUpdate = true;

}

// mats: [ { m, toBody, atlas } ], box: { z, y (the sticker's middle), tail, len }. A car that never had a look keeps its plain shader.
export function setMatLook( id, mats, code, box ) {

	const [ p, w, s ] = lookOf( code ), P = PAINTS[ p ], W = WRAPS[ w ];
	for ( const { m, toBody, atlas } of mats ) {

		if ( ! m.userData.look ) { if ( ! p && ! w && ! s ) continue; patch( m, toBody, atlas, box, id ); }
		const { U, cc } = m.userData.look;
		U.uKA.value.set( P ? P.k : 0, W ? W.k : 0, s ? 1 : 0, atlas ? 1 : 0 );
		if ( P ) { U.uKC.value.setHex( P.c ); U.uKD.value.setHex( P.c2 ?? P.c ); U.uKB.value.set( P.m, P.r, P.flake || 0, U.uKB.value.w ); }
		if ( W ) U.uKE.value.setHex( W.base );
		U.uKT.value = stickerTex( s );
		const c = P && cc !== undefined ? P.cc : cc;
		if ( c !== undefined && m.clearcoat !== c ) { m.clearcoat = c; m.needsUpdate = true; }

	}

}
