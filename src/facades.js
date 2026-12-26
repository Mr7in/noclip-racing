import { REFL } from './carenv.js';
import { fxPatch } from './streetfx.js';
import * as THREE from 'three';
import { uploadGradually, uploadPacked, freeTexture } from './upload.js';
import { nextIdle } from './idle.js';
import { stagger } from './reveal.js';
import { ORIGIN_E, ORIGIN_N } from './world.js';

// Photo facades: Maa- ja Ruumiamet's textured LOD2 buildings (oblique imagery), packed at build time into one file per
// 250 m chunk (scripts: the packs live in the R2 bucket under facades/v1). A pack holds a few 2048 px texture pages and
// the walls that use each page, so a chunk is one request and a handful of draw calls. The plain LOD2 buildings stay
// underneath for collisions and far away.
import { ROOF_CUTS as FUEL_ROOF_CUTS } from './fuel-stations.js';
import { WASH_PHOTO_CUTS } from './wash.js';
import { PHOTO_CUTS as MALL_PHOTO_CUTS } from './malls.js';
import { T1_PHOTO_CUTS } from './t1-plan.js';
import OWN from './photo-own.json'; // photo houses the game draws itself: left out whole (scripts/facades/doubles.mjs)
const ROOF_CUTS = FUEL_ROOF_CUTS.concat( WASH_PHOTO_CUTS, MALL_PHOTO_CUTS, T1_PHOTO_CUTS ); // (and the car washes the game builds itself, src/wash.js)

const PACK = './api/r2/facades/v1/';
const Q = 0.02; // metres per unit of the packed positions
const nextFrame = () => new Promise( r => requestAnimationFrame( r ) ), NOOP = () => {};
// how far the photo wall is drawn in front of the drawn wall behind it (shared by every facade material; open to tests:
// __game.facades.FAC). pull: metres; graze 1: measured off the wall, 0: along the line of sight as it was until 16 Dec 2026
export const FAC = { uPull: { value: new THREE.Vector2( 0.45, 1 ) }, fade: 700 };

function facadeMaterial( tex, sharp ) {

	const m = new THREE.MeshLambertMaterial( { map: tex, side: THREE.DoubleSide } );
	m.defines = { SHARP: sharp ? 1 : 0 };
	m.userData.uIn = { value: 0 };
	m.onBeforeCompile = s => {

		s.uniforms.uPull = FAC.uPull; s.uniforms.uIn = m.userData.uIn;
		s.vertexShader = s.vertexShader
			.replace( '#include <common>', '#include <common>\nattribute vec4 uvRegion;\nvarying vec4 vRegion;\nuniform vec2 uPull;' )
			.replace( '#include <uv_vertex>', '#include <uv_vertex>\nvRegion = uvRegion;' )
			// The photo wall always wins over the drawn wall of the plain building behind it: every vertex is pulled towards
			// the eye along its own line of sight. It lands on the same pixel, only nearer in depth.
			// 16 Dec 2026 (Martin: the two walls flicker through each other while driving): the pull was a flat 0.45 m along the
			// line of sight, which is 0.45 m off the wall only when the wall is seen square on. Down a street the walls are
			// seen at 5..15 degrees and 0.45 m along the ray is 4..12 cm off the wall: wherever the two models differ by more,
			// the drawn wall came through, and which one won changed with every metre driven. The pull is now 0.45 m measured
			// off the wall at any angle (0.45 / the cosine between the wall's normal and the ray), at most 60 % of the way.
			.replace( '#include <project_vertex>', `#include <project_vertex>
				{
					float fl = max( 1.5, length( mvPosition.xyz ) ), fk = uPull.x;
					if ( uPull.y > 0.5 ) fk = uPull.x / max( abs( dot( normalize( transformedNormal ), mvPosition.xyz / fl ) ), 0.03 );
					mvPosition.xyz *= 1.0 - min( fk, 0.6 * fl ) / fl;
					gl_Position = projectionMatrix * mvPosition;
				}` );
		s.fragmentShader = s.fragmentShader
			.replace( '#include <common>', '#include <common>\nvarying vec4 vRegion;\nuniform float uIn;' )
			.replace( '#include <map_fragment>', `
				// a photo comes in over the drawn wall as a dissolve, not from one frame to the next
				if ( uIn < 1.0 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) > uIn ) discard;
				vec2 fuv = vRegion.xy + fract( vMapUv ) * ( vRegion.zw - vRegion.xy );
				vec2 gx = dFdx( vMapUv ) * ( vRegion.zw - vRegion.xy ), gy = dFdy( vMapUv ) * ( vRegion.zw - vRegion.xy );
				vec4 sampledDiffuseColor = textureGrad( map, fuv, gx, gy );
				// close up the photo is magnified: a light unsharp mask brings back signs and window edges
				#if SHARP == 1
				vec2 ts = 1.0 / vec2( textureSize( map, 0 ) );
				float mag = clamp( 1.0 - max( length( gx ), length( gy ) ) / ( ts.x * 1.5 ), 0.0, 1.0 );
				if ( mag > 0.01 ) {
					vec3 blur = ( textureGrad( map, fuv + vec2( ts.x, 0.0 ), gx, gy ).rgb + textureGrad( map, fuv - vec2( ts.x, 0.0 ), gx, gy ).rgb
						+ textureGrad( map, fuv + vec2( 0.0, ts.y ), gx, gy ).rgb + textureGrad( map, fuv - vec2( 0.0, ts.y ), gx, gy ).rgb ) * 0.25;
					sampledDiffuseColor.rgb = clamp( sampledDiffuseColor.rgb + ( sampledDiffuseColor.rgb - blur ) * 0.65 * mag, 0.0, 1.0 );
				}
				#endif
				// The photos were taken in daylight and already carry their own shading; lit again by the scene
				// (walls away from the sun get only the sky) they came out much darker than the rest of the city.
				// Lift the mid-tones a little and let part of the photo shine on its own, independent of the light.
				sampledDiffuseColor.rgb = pow( sampledDiffuseColor.rgb, vec3( 0.88 ) ) * 1.08;
				diffuseColor *= sampledDiffuseColor;
				totalEmissiveRadiance += diffuseColor.rgb * 0.3;` );
		fxPatch( s ); // cloud shadows on the photo walls as on the plain ones (streetfx.js)

	};

	return m;

}

export class Facades {

	constructor( world ) {

		this.world = world;
		this.group = new THREE.Group();
		world.group.add( this.group );
		this.chunks = new Map(); // chunk key -> { alive, meshes }
		this.queue = [];
		this.active = 0;
		this.radius = 230;
		this.maxTex = 1024;
		this.enabled = true;
		this.failures = 0;
		this.sharp = true;
		this.lite = false;
		this.FAC = FAC;
		// when each chunk's photos came: [ key, seconds from wanted to first drawn, metres from the car to the chunk's near edge
		// then, 1 = ahead of the car ] (the benchmark sends a summary: how late and how near the photos appear on a real device)
		this.shown = [];
		this.px = 0; this.pz = 0; this.hx = 0; this.hz = 0; // the car and its heading (from one update to the next)

	}

	// world position of a chunk's centre
	centre( cx, cy ) {

		const m = this.world.manifest;
		return [ m.gridE + cx * m.chunk + m.chunk / 2 - ORIGIN_E, - ( m.gridN + cy * m.chunk + m.chunk / 2 - ORIGIN_N ) ];

	}

	update( x, z ) {

		if ( ! this.enabled || ! this.world.manifest || ! this.world.manifest.facadeChunks ) return;
		const has = this.hasSet || ( this.hasSet = new Set( this.world.manifest.facadeChunks.map( c => c[ 0 ] + '_' + c[ 1 ] ) ) );
		{ const dx = x - this.px, dz = z - this.pz, l = Math.hypot( dx, dz ); if ( l > 0.5 && l < 80 ) { this.hx += ( dx / l - this.hx ) * 0.3; this.hz += ( dz / l - this.hz ) * 0.3; } if ( l > 0.5 ) { this.px = x; this.pz = z; } }
		const [ cx, cy ] = this.world.chunkOf( x, z );
		const R = this.radius, half = this.world.manifest.chunk * 0.71, span = Math.ceil( ( R + half ) / this.world.manifest.chunk ), want = new Map();
		for ( let dy = - span; dy <= span; dy ++ ) for ( let dx = - span; dx <= span; dx ++ ) {

			const key = ( cx + dx ) + '_' + ( cy + dy );
			if ( ! has.has( key ) ) continue;
			const [ wx, wz ] = this.centre( cx + dx, cy + dy ), dist = Math.hypot( wx - x, wz - z ) - half;
			// the chunks ahead of the car first: a chunk straight ahead counts as 45 % nearer, one straight behind as 45 % further
			// (16 Dec 2026: the queue was by distance alone, so at speed the photos behind the car loaded before the ones it
			// was driving at). The radius itself is unchanged.
			if ( dist < R ) { const l = Math.hypot( wx - x, wz - z ) || 1; want.set( key, dist * ( 1 - 0.45 * ( ( wx - x ) * this.hx + ( wz - z ) * this.hz ) / l ) ); }

		}

		for ( const [ key, c ] of this.chunks ) if ( ! want.has( key ) ) {

			const [ kx, ky ] = key.split( '_' ).map( Number ), [ wx, wz ] = this.centre( kx, ky );
			if ( Math.hypot( wx - x, wz - z ) - half > R + 60 ) this.drop( key, c );

		}

		const q = [];
		for ( const [ key, dist ] of want ) if ( ! this.chunks.has( key ) ) q.push( [ dist, key ] );
		q.sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		this.queue = q;
		this.pump();

	}

	pump() {

		while ( this.active < ( this.lite ? 1 : 3 ) && this.queue.length ) { // phones: one pack at a time, so one texture upload a frame

			const [ , key ] = this.queue.shift();
			if ( this.chunks.has( key ) ) continue;
			const c = { alive: true, meshes: [], t0: performance.now(), key };
			this.chunks.set( key, c );
			this.active ++;
			this.load( key, c ).catch( () => {

				this.failures ++;
				if ( this.failures > 12 && this.chunks.size < 4 ) this.enabled = false;

			} ).finally( () => {

				this.active --;
				this.pump();

			} );

		}

	}

	async load( key, c ) {

		const r = await fetch( PACK + key + '.bin' );
		if ( ! r.ok ) throw new Error( 'pack ' + r.status );
		const buf = await r.arrayBuffer();
		if ( ! c.alive ) return;
		const H = new Uint32Array( buf, 0, 4 );
		if ( H[ 0 ] !== 0x31465254 ) throw new Error( 'pack format' ); // 'TRF1'
		const nPages = H[ 1 ], V = H[ 2 ], table = new Uint32Array( buf, 16, nPages * 4 ), pad = n => ( n + 3 ) & ~ 3;
		const uvOff = 16 + nPages * 16, regOff = uvOff + V * 8, posOff = regOff + V * 8, nrmOff = posOff + pad( V * 6 );
		let texOff = nrmOff + pad( V * 3 );
		// one house, one drawing: the photo of a house the game draws itself falls together to points ([ triangle, count, ... ] of this pack)
		const own = OWN.drop[ key ];
		if ( own ) { const P = new Int16Array( buf, posOff, V * 3 ); for ( let i = 0; i < own.length; i += 2 ) for ( let t = own[ i ] * 9, e = t + own[ i + 1 ] * 9; t < e; t += 9 ) for ( let k = 3; k < 9; k ++ ) P[ t + k ] = P[ t + k % 3 ]; }
		const [ kx, ky ] = key.split( '_' ).map( Number ), [ X0, Z0 ] = this.centre( kx, ky );
		for ( let i = 0; i < nPages; i ++ ) {

			const bytes = table[ i * 4 ], v0 = table[ i * 4 + 1 ], n = table[ i * 4 + 2 ], ph = table[ i * 4 + 3 ];
			const blob = new Blob( [ new Uint8Array( buf, texOff, bytes ) ], { type: 'image/webp' } );
			texOff += bytes;
			if ( ! n ) continue;
			// decoded off the main thread; phones take the pages at half size
			const k = Math.min( 1, this.maxTex / 2048 );
			// computers: packed in a worker, an eighth of the memory (upload.js uploadPacked); null where that cannot be had
			let tex = this.renderer && ! this.lite ? await uploadPacked( this.renderer, blob, { width: k < 1 ? Math.round( 2048 * k ) : 0, height: k < 1 ? Math.max( 4, Math.round( ph * k / 4 ) * 4 ) : 0, next: nextIdle, alive: () => c.alive } ) : null;
			if ( ! c.alive ) { if ( tex ) freeTexture( this.renderer, tex ); return; }
			const img = tex ? null : await createImageBitmap( blob, k < 1 ? { resizeWidth: Math.round( 2048 * k ), resizeHeight: Math.max( 1, Math.round( ph * k ) ), resizeQuality: 'high' } : undefined );
			await nextIdle(); // one page at a time, between the frames (idle.js)
			if ( ! c.alive ) { if ( tex ) freeTexture( this.renderer, tex ); else if ( img.close ) img.close(); return; }
			const pos = new Int16Array( buf, posOff + v0 * 6, n * 3 ), uv = new Float32Array( buf, uvOff + v0 * 8, n * 2 ), reg = new Uint16Array( buf, regOff + v0 * 8, n * 4 );
			const g = new THREE.BufferGeometry();
			let scale = Q;
			// streets under buildings: the photo walls across the passage are cut out like the plain buildings
			const wp = new Float32Array( n * 3 );
			for ( let j = 0; j < n; j ++ ) { wp[ j * 3 ] = pos[ j * 3 ] * Q + X0; wp[ j * 3 + 1 ] = pos[ j * 3 + 1 ] * Q; wp[ j * 3 + 2 ] = pos[ j * 3 + 2 ] * Q + Z0; }
			const cut = this.world.passageCut( { pos: wp, attrs: [ new Float32Array( uv ), Float32Array.from( reg ) ], index: null }, ROOF_CUTS ); // and the photo model's fuel station roofs (drawn there as solid blocks)
			if ( cut ) {

				const ix = cut.index, m = ix.length, P = new Float32Array( m * 3 ), UV = new Float32Array( m * 2 ), REG = new Uint16Array( m * 4 );
				for ( let j = 0; j < m; j ++ ) {

					const q = ix[ j ];
					P[ j * 3 ] = cut.pos[ q * 3 ] - X0; P[ j * 3 + 1 ] = cut.pos[ q * 3 + 1 ]; P[ j * 3 + 2 ] = cut.pos[ q * 3 + 2 ] - Z0;
					UV[ j * 2 ] = cut.attrs[ 0 ][ q * 2 ]; UV[ j * 2 + 1 ] = cut.attrs[ 0 ][ q * 2 + 1 ];
					for ( let e = 0; e < 4; e ++ ) REG[ j * 4 + e ] = Math.round( cut.attrs[ 1 ][ q * 4 + e ] );

				}

				g.setAttribute( 'position', new THREE.BufferAttribute( P, 3 ) );
				g.setAttribute( 'uv', new THREE.BufferAttribute( UV, 2 ) );
				g.setAttribute( 'uvRegion', new THREE.BufferAttribute( REG, 4, true ) );
				g.computeVertexNormals();
				scale = 1;

			} else {

				// straight from the pack: no copies, normals included
				g.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) );
				g.setAttribute( 'normal', new THREE.BufferAttribute( new Int8Array( buf, nrmOff + v0 * 3, n * 3 ), 3, true ) );
				g.setAttribute( 'uv', new THREE.BufferAttribute( uv, 2 ) );
				g.setAttribute( 'uvRegion', new THREE.BufferAttribute( reg, 4, true ) );

			}

			g.computeBoundingSphere();
			if ( tex ) { /* packed */ } else if ( this.renderer ) {

				// the photo goes to the graphics card a strip a frame with its mip levels made off the main thread (upload.js):
				// a page in one go was 20..35 ms on the frame it first showed (8 Dec 2026)
				tex = await uploadGradually( this.renderer, img, { anisotropy: this.lite ? 4 : 8, next: nextIdle, alive: () => c.alive } );
				if ( img.close ) img.close();
				if ( ! tex ) { g.dispose(); return; }
				if ( ! c.alive ) { freeTexture( this.renderer, tex ); g.dispose(); return; }
				tex.userData.bytes = 2048 * k * ph * k * 16 / 3;

			} else {

				tex = new THREE.Texture( img );
				tex.colorSpace = THREE.SRGBColorSpace;
				tex.flipY = false;
				tex.anisotropy = this.lite ? 4 : 8;
				tex.needsUpdate = true;

			}

			const mesh = new THREE.Mesh( g, facadeMaterial( tex, this.sharp ) );
			mesh.position.set( X0, 0, Z0 );
			mesh.scale.setScalar( scale );
			mesh.layers.enable( REFL ); // in the car's reflections (carenv.js)
			c.meshes.push( mesh );
			// the first time a page is drawn its dissolve starts, and the chunk's first page is written down
			mesh.onBeforeRender = () => {

				const now = performance.now(), U = mesh.material.userData.uIn;
				if ( ! mesh.userData.in0 ) {

					mesh.userData.in0 = now;
					if ( ! c.seen ) { c.seen = true; this.note( c, now ); }

				}
				U.value = Math.min( 1, ( now - mesh.userData.in0 ) / FAC.fade );
				if ( U.value >= 1 ) mesh.onBeforeRender = NOOP;

			};
			stagger( mesh ); this.group.add( mesh );

		}

	}

	note( c, now ) {

		const [ kx, ky ] = c.key.split( '_' ).map( Number ), [ wx, wz ] = this.centre( kx, ky ), half = this.world.manifest.chunk * 0.71;
		const dx = wx - this.px, dz = wz - this.pz, l = Math.hypot( dx, dz );
		this.shown.push( [ c.key, Math.round( ( now - c.t0 ) / 100 ) / 10, Math.round( Math.max( 0, l - half ) ), ( dx * this.hx + dz * this.hz ) > 0 ? 1 : 0, now ] );
		if ( this.shown.length > 400 ) this.shown.splice( 0, 100 );

	}

	// the photos that came in since `t` (performance.now): how many, the median wait and distance, how many came nearer
	// than 150 m ahead of the car (those are the ones a driver sees change)
	summary( t = 0 ) {

		const A = this.shown.filter( r => r[ 4 ] >= t ), med = k => { const v = A.map( r => r[ k ] ).sort( ( a, b ) => a - b ); return v.length ? v[ v.length >> 1 ] : 0; };
		return { n: A.length, wait: med( 1 ), dist: med( 2 ), near: A.filter( r => r[ 3 ] && r[ 2 ] < 150 ).length, r: this.radius };

	}

	// the photo pages on the graphics card now: [ how many, MB ] (the `mem` event)
	held() { let n = 0, b = 0; for ( const c of this.chunks.values() ) for ( const m of c.meshes ) { n ++; b += ( m.material.map && m.material.map.userData.bytes ) || 0; } return [ n, Math.round( b / 1e6 ) ]; }

	drop( key, c ) {

		c.alive = false;
		this.chunks.delete( key );
		for ( const mesh of c.meshes ) {

			// out of the scene at once; textures and buffers are freed through the job queue, a mesh a frame
			this.group.remove( mesh );
			this.world.defer( () => {

				mesh.geometry.dispose();
				const map = mesh.material.map;
				if ( map.userData.gl ) freeTexture( this.renderer, map );
				else { if ( map.image && map.image.close ) map.image.close(); map.dispose(); }
				this.world.disposeLater( mesh.material ); // the program outlives a trip across the map (world.js disposeLater)

			} );

		}

	}

}

export { ORIGIN_E, ORIGIN_N };
