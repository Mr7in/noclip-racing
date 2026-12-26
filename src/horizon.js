import * as THREE from 'three';
import { ORIGIN_E, ORIGIN_N } from './world.js';
import { R2, COL } from './horizon-core.js';
import PAKRI from './pakri-data.json';

// The horizon, drawn by the sky from the real map (24 Dec 2026, Martin: "in town the even far city profile works very well, but by the sea or from
// the drone it does not; make the horizon work in every view").
//
// Before, the sky shader painted roofs and treetops from random numbers, the same in every direction and place, at a fixed angle over the
// eye's level: skyscrapers stood on the open sea, and from 120 m up the strip hung in the air, because the drawn world ends 4 km out
// (camera.far) and the real edge of sight lies lower the higher one is. Now, in the same shader and still without a draw call:
//   - below the horizon each pixel's ray is followed to the round earth and the land there is read from one picture of the map (uHzMap):
//     sea, wood, fields, houses, with the ground's height, so it fits at any height of the camera by itself
//   - above it stands the real silhouette: for every direction and in three rings of distance the top (metres over the sea) and the
//     distance of what stands highest (horizon-core.js profile), so a climbing camera needs no new table. A worker makes the table
//     again when the camera has moved on; the old one is dissolved into the new one, and a shift inside the table's reach is
//     corrected in the shader (each ring at its own middle distance).
// Fields and woods beyond the map's data are made up (build-horizon.py); the islands' far ends too.
const MOVE = 140, FADE = 0.7; // metres before a new table, seconds of the dissolve

// [ E, N, top over the sea, half width, from ]: what is narrower than a 50 m cell. Nearer than `from` the game's own model stands there.
const g = ( x, z, top, w, from = 3800 ) => [ ORIGIN_E + x, ORIGIN_N - z, top, w, from ];
export const TOWERS = [
	g( 434, - 511, 134, 4 ), g( 434, - 511, 70, 9 ), // Oleviste: 124 m on ground at 10 m; the tower under the spire
	g( 151, 93, 125, 4 ), g( 151, 93, 75, 8 ), // Niguliste, 105 m
	g( 294, - 31, 78, 3 ), // Raekoda, 64 m
	g( - 72, 551.1, 87, 2.2 ), g( - 72, 551.1, 68, 4.3 ), g( - 78.4, 535.3, 87, 2.2 ), g( - 78.4, 535.3, 68, 4.3 ), // Kaarli kirik's two towers
	g( - 78.9, - 34.8, 110, 2 ), g( - 78.9, - 34.8, 86, 6 ), // Toomkirik
	g( - 44.2, 112.9, 91, 5 ), g( 305, - 146.4, 62, 1.8 ), g( 5650.6, - 1663.6, 84, 5.4 ), g( 10461.8, 8445.6, 78, 2.4 ), g( 15852.7, - 5589.3, 75, 2.6 ), // Nevski, Pühavaimu, Lasnamäe, Jüri, Maardu
	g( 8307, - 3940, 338, 2.5 ), g( 8307, - 3940, 214, 7 ), g( 8307, - 3940, 200, 17 ), g( 8307, - 3940, 190, 6 ), // the TV tower: mast, neck, bowl
	g( - 39856.7, 5726.3, 76, 5 ), // Pakri lighthouse
	...PAKRI.turb.map( t => g( t[ 0 ], t[ 1 ], t[ 2 ] + t[ 3 ], 2.2 ) ),
];

const NEAR = TOWERS.map( t => [ ...t.slice( 0, 4 ), 0 ] );

const f = v => { const s = String( v ); return /[.e]/.test( s ) ? s : s + '.0'; };
const lin = c => new THREE.Color().setRGB( ...c.map( v => v / 255 ), THREE.SRGBColorSpace );
const vec = c => { const k = lin( c ); return `vec3( ${ k.r.toFixed( 4 ) }, ${ k.g.toFixed( 4 ) }, ${ k.b.toFixed( 4 ) } )`; };

// GLSL for the sky dome: hzPaint( colour so far, view direction, the haze's colour )
export const HORIZON_GLSL = `
	uniform highp sampler2D uHzA, uHzB, uHzMap; uniform vec4 uHzPA, uHzPB, uHzF; uniform vec2 uHzOn; // PA, PB: a table's middle x, z, and its directions; F: the map's west, north, 1 / width, 1 / height; On: how much, how much of B
	float hzKeep( float d ) { return 0.15 + 0.33 * exp( - d / 2600.0 ); } // how much of a thing's own colour is left through d metres of air
	// one table over the picture c; dg: how far the ground is in this pixel (1e9: sky)
	vec3 hzTable( highp sampler2D tab, vec4 P, vec3 c, vec3 dir, float t, float px, float eye, float dg, vec3 haze ) {
		vec2 off = cameraPosition.xz - P.xy;
		for ( int r = 2; r >= 0; r -- ) {
			vec2 q = off + dir.xz * ( r == 2 ? 14000.0 : r == 1 ? 4500.0 : 1500.0 ); // where the look goes at this ring, seen from the table's middle
			int k = int( floor( ( atan( q.y, q.x ) / 6.2831853 + 0.5 ) * P.z ) );
			vec4 s = texelFetch( tab, ivec2( clamp( k, 0, int( P.z ) - 1 ), r ), 0 );
			if ( s.y < 1.0 ) continue;
			float d = max( 300.0, s.y - dot( off, dir.xz ) );
			if ( d > dg ) continue;
			float top = ( s.x - d * d / ${ f( R2 ) } - eye ) / d;
			float cov = 1.0 - smoothstep( top - px, top + px, t );
			vec3 col = s.z > 1.5 ? ${ vec( COL[ 2 ] ) } * ( 0.75 + 0.5 * s.w ) : s.z > 0.5 ? ${ vec( COL[ 1 ] ) } : ${ vec( COL[ 0 ] ) };
			c = mix( c, mix( haze, col, hzKeep( d ) ), cov );
		}
		return c;
	}
	#ifdef HZ_NONE
	vec3 hzPaint( vec3 sky, vec3 dir, vec3 haze ) { return sky; }
	#else
	vec3 hzPaint( vec3 sky, vec3 dir, vec3 haze ) {
		float l = max( length( dir.xz ), 1e-4 ), t = dir.y / l, px = clamp( fwidth( t ), 0.00001, 0.002 );
		if ( uHzOn.x <= 0.0 || t > 0.22 ) return sky;
		vec3 u = vec3( dir.x / l, 0.0, dir.z / l ), c = sky;
		float eye = max( cameraPosition.y, 1.5 ), dip = sqrt( 4.0 * eye / ${ f( R2 ) } ), dg = 1e9;
		if ( t < - dip + px ) {
			// the ray meets the sea's level on the round earth, then once more the height of the land found there
			float s = max( t * t - dip * dip, 0.0 );
			dg = ( - t - sqrt( s ) ) * ${ f( R2 / 2 ) };
			vec2 at = cameraPosition.xz + u.xz * dg, uv = vec2( at.x - uHzF.x, uHzF.y - at.y ) * uHzF.zw;
			float h = textureLod( uHzMap, vec2( uv.x, 1.0 + uv.y ), 1.0 ).a * 127.5;
			if ( h > 0.6 && h < eye - 4.0 ) { dg *= ( eye - h ) / eye; at = cameraPosition.xz + u.xz * dg; uv = vec2( at.x - uHzF.x, uHzF.y - at.y ) * uHzF.zw; }
			float lod = log2( max( 1.0, dg * px * sqrt( dg / eye ) / 50.0 ) ); // a pixel's print on the ground: long in the look's direction, narrow across
			vec3 land = textureLod( uHzMap, vec2( uv.x, 1.0 + uv.y ), lod ).rgb;
			land = mix( land, ${ vec( COL[ 4 ] ) }, step( 0.5, max( abs( uv.x - 0.5 ), abs( uv.y + 0.5 ) ) ) * step( - 0.5, uv.y ) ); // off the map to the north and west lies the sea
			// water looked down on is dark, water along the horizon mirrors the sky there
			if ( h < 0.3 ) land = mix( vec3( 0.03, 0.085, 0.13 ), land, exp( t / 0.045 ) );
			c = mix( sky, mix( haze, land, hzKeep( dg ) ), smoothstep( - dip + px, - dip - px, t ) );
		}
		vec3 a = uHzOn.y < 1.0 ? hzTable( uHzA, uHzPA, c, u, t, px, eye, dg, haze ) : c;
		if ( uHzOn.y > 0.0 ) a = mix( a, hzTable( uHzB, uHzPB, c, u, t, px, eye, dg, haze ), uHzOn.y );
		return mix( sky, a, uHzOn.x );
	}
	#endif`;

const blank = () => { const t = new THREE.DataTexture( new Float32Array( 4 ), 1, 1, THREE.RGBAFormat, THREE.FloatType ); t.needsUpdate = true; return t; };

export class Horizon {

	constructor( world ) {

		this.world = world; this.on = 0; this.mix = 0; this.to = 0; this.id = 0; this.wait = 0; this.ready = false; 
		this.tab = [ null, null ]; // { x, z, eye, lite }
		this.uniforms = { uHzA: { value: blank() }, uHzB: { value: blank() }, uHzMap: { value: null }, uHzPA: { value: new THREE.Vector4( 0, 0, 1, 0 ) }, uHzPB: { value: new THREE.Vector4( 0, 0, 1, 0 ) }, uHzF: { value: new THREE.Vector4() }, uHzOn: { value: new THREE.Vector2() } };
		this.load().catch( e => console.warn( 'horizon', e ) );

	}

	async load() {

		const W = this.world;
		while ( ! W.ready || ! W.manifest || ! W.coarse ) await new Promise( r => setTimeout( r, 300 ) );
		this.start( 0 );

	}

	// (a page opened while a deploy spreads may not get the worker's file or the data at once: seen live, 24 Dec 2026. Five tries.)
	start( n ) {

		const W = this.world, T = W.manifest.terrain;
		this.again = why => { console.warn( 'horizon', why ); this.worker.terminate(); this.ready = false; this.wait = 0; this.again = () => {}; if ( n < 4 ) setTimeout( () => this.start( n + 1 ), 4000 * ( n + 1 ) ); };
		this.worker = new Worker( new URL( './horizon-worker.js', import.meta.url ), { type: 'module' } );
		this.worker.onerror = e => this.again( e.message || 'worker' );
		this.worker.onmessage = e => this.got( e.data );
		this.worker.postMessage( { url: new URL( './far/horizon.bin', document.baseURI ).href, coarse: W.coarse, F: { fe0: T.fe0, fn0: T.fn0, cw: T.coarseW, ch: T.coarseH, step: T.coarse } } );

	}

	got( m ) {

		if ( m.fail ) { this.again( m.fail ); return; }
		const U = this.uniforms;
		if ( m.map ) {

			const t = new THREE.DataTexture( m.map, m.nx, m.ny, THREE.RGBAFormat, THREE.UnsignedByteType );
			t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
			U.uHzMap.value = t;
			U.uHzF.value.set( m.e0 - ORIGIN_E, ORIGIN_N - ( m.n0 + m.ny * m.cell ), 1 / ( m.nx * m.cell ), 1 / ( m.ny * m.cell ) );
			this.ready = true;
			return;

		}

		if ( m.id !== this.id ) return;
		// the new table goes into the slot that is not seen, then the picture dissolves over to it
		const b = this.to ? 0 : 1, ask = this.ask, key = b ? 'uHzB' : 'uHzA', az = ask.o.az;
		let t = U[ key ].value;
		if ( t.image.width !== az ) { t.dispose(); t = U[ key ].value = new THREE.DataTexture( m.tab, az, 3, THREE.RGBAFormat, THREE.FloatType ); } else t.image.data = m.tab;
		t.needsUpdate = true;
		U[ b ? 'uHzPB' : 'uHzPA' ].value.set( ask.x, ask.z, az, 0 );
		const old = this.tab[ this.to ]; this.tab[ b ] = ask; this.to = b; this.wait = 0;
		if ( ! old || Math.hypot( old.x - ask.x, old.z - ask.z ) > 1500 ) this.mix = b; // first, or a trip across the map: no dissolve from another place

	}

	// every frame with the camera that is drawn; lite: the light tiers (no far city under it, fewer directions);
	// high: a light tier's drone, where the drawn world is cut short (main.js skyTo): the spires and masts are all the table's
	update( cam, lite, dt, high = false ) {

		const U = this.uniforms, p = cam.position;
		this.mix += Math.max( - dt / FADE, Math.min( dt / FADE, this.to - this.mix ) );
		const have = this.tab[ this.to ];
		this.on += Math.max( - dt / FADE, Math.min( dt / FADE, ( have ? 1 : 0 ) - this.on ) );
		U.uHzOn.value.set( this.on, this.mix );
		if ( ! this.ready || this.wait || this.mix !== this.to ) return;
		const eye = Math.max( 1.5, p.y );
		if ( have && have.lite === lite && have.high === high && Math.hypot( p.x - have.x, p.z - have.z ) < MOVE && Math.abs( eye - have.eye ) < Math.max( 4, have.eye * 0.3 ) ) return;
		this.ask = { x: p.x, z: p.z, eye, lite, high, o: { az: lite ? 2048 : 4096, grow: lite ? 0.009 : 0.006, near: lite ? high ? 540 : 650 : 900, houses: lite ? 0 : 3700, towers: high ? NEAR : TOWERS } };
		this.wait = 1;
		this.worker.postMessage( { id: ++ this.id, E: ORIGIN_E + p.x, N: ORIGIN_N - p.z, eye, o: this.ask.o } );

	}

}
