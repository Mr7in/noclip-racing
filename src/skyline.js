import * as THREE from 'three';
import { MARKS, FAR_AT, build } from './skyline-data.js';
import { R2 } from './horizon-core.js';
import { ORIGIN_E, ORIGIN_N } from './world.js';

// Tallinn's marks from kilometres away (26 Dec 2026): Oleviste, the TV tower, the power station's chimney, the other spires. A place's own model stops at
// 2.8 km (700 m on the light tiers); from there this one mesh draws them all, one draw and about 2100 triangles, on every tier. What lies past the camera's
// far plane is pulled in along the line of sight (the same size on the screen); the round earth and the hills between hide the foot; nothing gets
// thinner than a pixel, it fades instead. Before, the sky's table drew them as grey shapes: the TV tower came out paler than the sky at 6 km.
export class Skyline {

	constructor( scene ) {

		const m = build(), g = new THREE.BufferGeometry(), k = new THREE.Color(), col = new Float32Array( m.c.length * 3 );
		m.c.forEach( ( h, i ) => { k.setHex( h ); col.set( [ k.r, k.g, k.b ], i * 3 ); } );
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( m.p.flatMap( ( v, i ) => i & 1 ? [ v, 0 ] : [ v ] ), 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( m.n, 3 ) );
		g.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) ); g.setAttribute( 'skD', new THREE.Float32BufferAttribute( m.d, 4 ) ); g.setAttribute( 'skAt', new THREE.Float32BufferAttribute( m.at, 3 ) ); g.setIndex( m.idx );
		this.shown = () => false;
		this.u = { uSkL: { value: 3800 }, uSkPx: { value: 0.001 }, uSkFrom: { value: MARKS.map( () => 1e9 ) }, uSkBlock: { value: MARKS.map( () => - 9 ) }, uSkFoot: { value: MARKS.map( q => q.foot ) } };
		const mat = new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } ), n = MARKS.length;
		mat.onBeforeCompile = s => {

			Object.assign( s.uniforms, this.u );
			s.vertexShader = s.vertexShader.replace( '#include <common>', `#include <common>
				attribute vec4 skD; attribute vec3 skAt; uniform float uSkL, uSkPx, uSkFrom[ ${ n } ], uSkBlock[ ${ n } ], uSkFoot[ ${ n } ]; varying vec4 vSk; varying vec3 vSkRay;` )
				.replace( '#include <project_vertex>', `
				int skI = int( skAt.z + 0.5 ); float skD0 = distance( skAt.xy, cameraPosition.xz ), skMin = uSkPx * skD0, skR = max( position.x, skMin );
				vec3 skW = vec3( skAt.x + skD.x + skD.z * skR, position.y - skD0 * skD0 / ${ R2.toFixed( 1 ) }, skAt.y + skD.y + skD.w * skR ), skV = skW - cameraPosition;
				vSkRay = skV; vSk = vec4( skD0, clamp( position.x / skMin, 0.0, 1.0 ), uSkBlock[ skI ], position.y - uSkFoot[ skI ] );
				vec4 mvPosition = viewMatrix * vec4( cameraPosition + skV * min( 1.0, uSkL / skD0 ), 1.0 );
				gl_Position = skD0 < uSkFrom[ skI ] ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * mvPosition;` );
			s.fragmentShader = s.fragmentShader.replace( '#include <common>', '#include <common>\nvarying vec4 vSk; varying vec3 vSkRay;' )
				.replace( '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( vSkRay.y / max( length( vSkRay.xz ), 1.0 ) < vSk.z ) discard;' )
				.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.2;' )
				.replace( '#include <fog_fragment>', `
				#ifdef USE_FOG
				{
					// the models' own haze to 2.8 km (pakri.js HAZE), then thinner: on a clear summer noon Tallinn's towers stand dark on the horizon from Suurupi
					float k = exp( - min( vSk.x, ${ FAR_AT.toFixed( 1 ) } ) / 9000.0 - max( vSk.x - ${ FAR_AT.toFixed( 1 ) }, 0.0 ) / 14000.0 ) * mix( 0.5, 1.0, vSk.y );
					float skLow = smoothstep( fogNear, fogFar, vSk.x ) * ( 1.0 - smoothstep( - 8.0, 14.0, vSk.w ) );
					if ( skLow > 0.6 ) discard; // the light tiers' haze has eaten the houses round it
					k *= 1.0 - skLow;
					#ifdef HAS_AER
					vec3 skF = fogColor * aerTint( vSkRay );
					#else
					vec3 skF = fogColor;
					#endif
					gl_FragColor.rgb = mix( skF, gl_FragColor.rgb, k );
				}
				#endif` );
			if ( THREE.ShaderChunk.fog_pars_fragment.includes( 'aerTint' ) ) s.fragmentShader = '#define HAS_AER\n' + s.fragmentShader;

		};
		mat.customProgramCacheKey = () => 'skyline';
		this.mesh = new THREE.Mesh( g, mat ); this.mesh.frustumCulled = false; this.mesh.userData.sh = 1; this.mesh.renderOrder = - 5; this.mesh.name = 'skyline'; scene.add( this.mesh );

	}

	// for the horizon's worker: where the marks stand (skyline-data.js blocks)
	static ask() { return MARKS.map( m => [ ORIGIN_E + m.x, ORIGIN_N - m.z ] ); }

	// every frame with the camera that is drawn; h: pixels the picture is high; block: from the worker. A mark is drawn whenever its own model is not: too
	// far, or not loaded yet (a landmark is fetched from 1.5 km: until then there used to be nothing but sky between that and the horizon's table)
	update( cam, h, block, dt ) {

		const U = this.u, F = U.uSkFrom.value, B = U.uSkBlock.value;
		U.uSkL.value = cam.far * 0.96; U.uSkPx.value = Math.tan( cam.fov * Math.PI / 360 ) / Math.max( 200, h ) * 1.15; // half of 1.15 pixels
		for ( let i = 0; i < F.length; i ++ ) {

			const m = MARKS[ i ];
			F[ i ] = this.shown( m.id ) && Math.hypot( m.x - cam.position.x, cam.position.y - 40, m.z - cam.position.z ) < cam.far * 0.95 ? 1e9 : 0; // (a light tier's drone: the camera's far plane stands at some 600 m)
			if ( block ) { const b = ( block[ i * 2 ] - cam.position.y ) / block[ i * 2 + 1 ]; B[ i ] += ( b - B[ i ] ) * ( Math.abs( B[ i ] - b ) > 0.02 ? 1 : Math.min( 1, dt * 2 ) ); }

		}

	}

}
