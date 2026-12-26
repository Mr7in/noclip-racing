import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Every fence of the map, sixteen kinds in one draw call (Martin, 26 Dec 2026: "we have one kind of fence; add plank, wire, metal coloured and
// green ones"). A panel is a post and a slab (16 triangles; the picket model it replaces was 120, its far stand-in 24): the boards, the wires
// and the bars are drawn in the shader from the panel's own metres. Which kind a panel is comes from scripts/street/build-furniture.py
// (public/furniture.json); the kind rides in the instance matrix, as the slab's depth: scale z = 1 + look / 64 (at most 25 % of 3 cm).
// See "Fences, benches, bins, barriers" in .claude/rules/street-furniture.md.

export const FENCE = 40; // a panel's type in a chunk's `d.b` is FENCE + look (roads.js); 40..55 are free of props.js numbers
export const LOOK_STEP = 1 / 64;
// what: the achievements' counter, wood: what it sounds like. In the order of the letters a..p of build-furniture.py
export const STYLES = [
	{ name: 'brown planks', h: 1.6, col: 0x9c6246, post: 0x7d4d37, pat: 0, what: 'plank' },
	{ name: 'weathered planks', h: 1.55, col: 0x8b8478, post: 0x777063, pat: 0, what: 'plank' },
	{ name: 'dark lying slats', h: 1.5, col: 0x75655a, post: 0x565b60, pat: 1, what: 'plank' },
	{ name: 'green planks', h: 1.5, col: 0x5f8560, post: 0x4d6d4e, pat: 0, what: 'plank' },
	{ name: 'brown pickets', h: 1.2, col: 0x8a6240, post: 0x6b4a30, pat: 2, what: 'plank' },
	{ name: 'white pickets', h: 1.1, col: 0xdedcd3, post: 0xd2d0c8, pat: 2, what: 'plank' },
	{ name: 'green welded panels', h: 1.5, col: 0x2e7a4b, post: 0x2a6a42, pat: 3, what: 'wire' },
	{ name: 'grey welded panels', h: 1.5, col: 0x6d747b, post: 0x5b6168, pat: 3, what: 'wire' },
	{ name: 'galvanised chain link', h: 1.5, col: 0xa3a9ac, post: 0x8e9496, pat: 4, what: 'wire' },
	{ name: 'green chain link', h: 1.5, col: 0x3a8453, post: 0x35704a, pat: 4, what: 'wire' },
	{ name: 'black iron bars', h: 1.5, col: 0x34393d, post: 0x2f3437, pat: 5, what: 'ironfence' },
	{ name: 'security mesh', h: 2.2, col: 0x8b9194, post: 0x8e9496, pat: 3, what: 'wire' },
	{ name: 'ball court mesh', h: 3, col: 0x2e7a4b, post: 0x2a6a42, pat: 3, what: 'wire' },
	{ name: 'brown profiled sheet', h: 1.8, col: 0x7f5544, post: 0x6d483a, pat: 6, what: 'ironfence' },
	{ name: 'low tube rail', h: 1, col: 0x969ca0, post: 0x969ca0, pat: 7, what: 'ironfence' },
	{ name: 'concrete panels', h: 1.9, col: 0xa9a69d, post: 0x9b988f, pat: 8, what: 'concfence' },
];
const N = STYLES.length;

// "c12a3" -> a look per panel
export function unpack( s, n ) {

	const out = new Uint8Array( n ); let k = 0;
	for ( const m of s.matchAll( /([a-p])(\d*)/g ) ) { const q = + m[ 2 ] || 1; out.fill( m[ 1 ].charCodeAt( 0 ) - 97, k, k + q ); k += q; }
	return k === n ? out : null; // another map than the one it was made for

}

// a box without the faces nobody sees: `keep` of +x -x +y -y +z -z
function faces( w, h, d, x, y, z, keep, slab ) {

	const g = new THREE.BoxGeometry( w, h, d ), I = [], src = g.index.array;
	for ( const f of keep ) for ( let k = 0; k < 6; k ++ ) I.push( src[ f * 6 + k ] );
	g.setIndex( I ); const o = g.toNonIndexed(); o.translate( x, y, z ); o.deleteAttribute( 'uv' );
	o.setAttribute( 'slab', new THREE.BufferAttribute( new Float32Array( o.attributes.position.count ).fill( slab ), 1 ) );
	return o;

}

let GEO = null, MAT = null;
export const samples = { value: 0 }; // samples a pixel of the target it is drawn into (quality.js msaa): 0 = no alpha to coverage there

// one metre long, one metre high: the matrix gives the length, the height and the look
export function fenceGeo() { return GEO || ( GEO = mergeGeometries( [ faces( 0.07, 1.03, 0.07, - 0.485, 0.515, 0, [ 0, 1, 2, 4, 5 ], 0 ), faces( 1, 0.96, 0.03, 0, 0.52, 0, [ 2, 4, 5 ], 1 ) ] ) ); }

export function fenceMat() {

	if ( MAT ) return MAT;
	const lin = h => { const c = new THREE.Color( h ); return new THREE.Vector4( c.r, c.g, c.b, 0 ); };
	const slab = { value: STYLES.map( s => { const v = lin( s.col ); v.w = s.pat; return v; } ) }, post = { value: STYLES.map( s => { const v = lin( s.post ); v.w = s.h; return v; } ) };
	MAT = new THREE.MeshLambertMaterial( { alphaToCoverage: true } );
	MAT.name = 'fences';
	MAT.onBeforeCompile = sh => {

		sh.uniforms.fSlab = slab; sh.uniforms.fPost = post; sh.uniforms.fMs = samples;
		sh.vertexShader = sh.vertexShader
			.replace( '#include <common>', `#include <common>
attribute float slab; uniform vec4 fSlab[ ${ N } ]; uniform vec4 fPost[ ${ N } ];
varying vec4 vFence; varying vec3 vFenceCol; varying float vFenceH;` )
			.replace( '#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
	int look = clamp( int( ( length( instanceMatrix[ 2 ].xyz ) - 1.0 ) * 64.0 + 0.5 ), 0, ${ N - 1 } );
	float len = length( instanceMatrix[ 0 ].xyz );
	vFenceH = fPost[ look ].w; vFenceCol = slab > 0.5 ? fSlab[ look ].rgb : fPost[ look ].rgb;
	float pat = fSlab[ look ].w;
	if ( slab > 0.5 && pat > 1.5 && pat < 5.5 || pat > 6.5 && pat < 7.5 && slab > 0.5 ) transformed.z = 0.0; // wire has no depth: one side is seen at a time
	vFence = vec4( ( position.x + 0.5 ) * len, position.y * vFenceH, slab > 0.5 ? pat : - 1.0, fract( dot( instanceMatrix[ 3 ].xz, vec2( 0.137, 0.291 ) ) ) );
#endif` );
		sh.fragmentShader = sh.fragmentShader
			.replace( '#include <common>', `#include <common>
uniform float fMs; varying vec4 vFence; varying vec3 vFenceCol; varying float vFenceH;
// a line of half width w round 0 at distance d, never thinner than half a pixel: then it is fainter instead
float ln( float d, float w, float f ) { float q = max( w, f * 0.6 ); return ( 1.0 - smoothstep( q - f * 0.5, q + f * 0.5, abs( d ) ) ) * min( 1.0, w / q * 1.6 ); }
float rep( float x, float p ) { return ( fract( x / p + 0.5 ) - 0.5 ) * p; }
float h1( float x ) { return fract( sin( x * 91.17 ) * 4371.31 ); }` )
			.replace( '#include <color_fragment>', `#include <color_fragment>
	float fCov = 1.0, fShade = 1.0;
	{
		vec2 p = vFence.xy, f = fwidth( p ) + 1e-5; float pat = vFence.z, H = vFenceH;
		if ( pat < - 0.5 ) {}
		else if ( pat < 0.5 ) { float k = floor( p.x / 0.125 ); fShade = mix( 0.8 + 0.34 * h1( k + vFence.w * 57.0 ), 0.96, smoothstep( 0.03, 0.12, f.x ) ) * ( 1.0 - 0.6 * ln( rep( p.x, 0.125 ), 0.007, f.x ) ); }
		else if ( pat < 1.5 ) fShade = 1.0 - 0.7 * ln( rep( p.y - 0.05, 0.115 ), 0.012, f.y );
		else if ( pat < 2.5 ) { // pickets on two rails
			float b = 1.0 - ln( rep( p.x, 0.13 ), 0.026, f.x ), top = 1.0 - smoothstep( H - 0.05 - f.y, H - 0.05 + f.y, p.y + abs( rep( p.x + 0.065, 0.13 ) ) * 1.1 - 0.02 );
			float rail = max( ln( p.y - 0.3, 0.035, f.y ), ln( p.y - H * 0.75, 0.035, f.y ) );
			b = mix( b, 0.68, smoothstep( 0.05, 0.13, f.x ) ); fCov = max( b * top, rail ); fShade = mix( 0.72, 1.0, step( rail * 0.99, b * top ) );
		} else if ( pat < 3.5 ) { // welded panel: a rod every 5 cm, a cross rod every 20
			float a = max( ln( rep( p.x, 0.05 ), 0.0035, f.x ), ln( rep( p.y - 0.02, 0.2 ), 0.005, f.y ) ); fCov = mix( a, 0.34, smoothstep( 0.012, 0.03, max( f.x, f.y ) ) );
		} else if ( pat < 4.5 ) { // chain link and its top wire
			float u = p.x + p.y, v = p.x - p.y, g = max( f.x, f.y ) * 1.2, a = max( ln( rep( u, 0.085 ), 0.0036, g ), ln( rep( v, 0.085 ), 0.0036, g ) );
			fCov = max( mix( a, 0.26, smoothstep( 0.015, 0.04, g ) ), ln( p.y - H + 0.02, 0.014, f.y ) );
		} else if ( pat < 5.5 ) { // iron bars between two rails
			float a = ln( rep( p.x, 0.125 ), 0.01, f.x ); a = mix( a, 0.2, smoothstep( 0.05, 0.12, f.x ) );
			fCov = max( a, max( ln( p.y - 0.16, 0.02, f.y ), ln( p.y - H + 0.16, 0.02, f.y ) ) );
		} else if ( pat < 6.5 ) { float w = abs( rep( p.x, 0.2 ) ) / 0.1; fShade = mix( 0.72 + 0.4 * smoothstep( 0.42, 0.58, w ), 0.92, smoothstep( 0.05, 0.16, f.x ) ); }
		else if ( pat < 7.5 ) fCov = max( ln( p.y - H * 0.93, 0.03, f.y ), ln( p.y - H * 0.5, 0.022, f.y ) );
		else fShade = ( 1.0 - 0.45 * ln( rep( p.y, 0.48 ), 0.01, f.y ) ) * ( 0.92 + 0.12 * h1( floor( p.y / 0.48 + 0.5 ) + vFence.w * 31.0 ) );
	}
	if ( fCov < 0.999 ) { // see-through by dropped pixels: alpha to coverage where the target has samples, a fine grid of pixels where it has none
		float n = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
		if ( fMs > 1.5 ) { fCov = clamp( fCov + ( n - 0.5 ) / fMs, 0.0, 1.0 ); if ( fCov < 0.02 ) discard; } else { if ( fCov <= n * 0.98 ) discard; fCov = 1.0; }
	}
	diffuseColor.rgb = vFenceCol * fShade; diffuseColor.a = fCov;
	totalEmissiveRadiance += vFenceCol * fShade * 0.16; // (a fence's shaded side went black in the grade)` );

	};

	return MAT;

}
