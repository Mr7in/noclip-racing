import * as THREE from 'three';
import { ORIGIN_E, ORIGIN_N } from './world.js';
import { staggerAdds } from './reveal.js';
import { cap } from './skyline-data.js';

// The far city (14 Dec 2026, Martin: "in the distance there is always a light blue band, like sky, on a long straight
// road and above all from the viewpoints; it breaks the illusion. Find out how games fake looking far").
//
// What games do: the streamed, detailed world ends a few hundred metres out, and beyond it stands a cheap stand-in of
// everything else (a far LOD / HLOD: the terrain and the buildings as simple blocks with baked colours, one or a few draw
// calls), under a haze that matches the sky, so the eye finds land and roofs all the way to the horizon instead of sky.
// Before this the loaded chunks (about 0.6..0.9 km out on the top tiers) simply stopped and the sky dome showed through,
// pale blue, below the horizon.
//
// Here (scripts/far/build-far.py makes the data from the map itself):
//  - ground: the whole 36 km terrain frame from the 50 m terrain grid, drawn every 125 m, coloured from one 1152 px picture
//    of the aerial photos (public/far/ground.webp, ~31 m a pixel), sunk 1 m so it never shows through the real ground
//  - buildings: every 25 m cell the map's roofs cover by 30 % or more is a block up to the cell's 80th percentile roof
//    height (public/far/blocks.bin, ~94 000 cells); walls are only where the neighbour is lower; roofs grey, walls in a few
//    plaster tones; cut into 4 km tiles so the camera culls what is behind it
//  - it is drawn only where the detailed chunk is not fully in yet (a 32 x 32 mask of the chunks round the car, sampled in
//    the shader), so the two never overlap and there is no gap at the seam
//  - the scene's fog lies over it like over everything else; on the tiers that draw it the fog reaches much further
//    (main.js FAR_FOG), so the far city fades into the haze over kilometres instead of ending in it at 1.2 km.
// Only on the upper tiers (Kõrge, Täis); the light tiers keep their short fog, which hides the draw distance.

const TILE = 4000, MASK = 32;

export class FarCity {

	constructor( world, sun ) {

		this.world = world; this.sunDir = sun;
		this.group = staggerAdds( new THREE.Group() ); this.group.name = 'farcity';
		this.group.visible = false;
		this.ready = false; this.want = false; this.loading = null;
		this.maskData = new Uint8Array( MASK * MASK );
		this.maskTex = new THREE.DataTexture( this.maskData, MASK, MASK, THREE.RedFormat, THREE.UnsignedByteType );
		this.maskTex.magFilter = this.maskTex.minFilter = THREE.NearestFilter;
		this.maskTex.needsUpdate = true;
		this.maskKey = '';
		this.uniforms = THREE.UniformsUtils.merge( [ THREE.UniformsLib.fog, {
			uMask: { value: null }, uMask0: { value: new THREE.Vector2() }, uGrid: { value: new THREE.Vector2() },
			uSun: { value: new THREE.Vector3( 0, 1, 0 ) }, uGround: { value: null }, uFrame: { value: new THREE.Vector4() },
		} ] );
		this.uniforms.uMask.value = this.maskTex;
		this.uniforms.uSun.value = sun;

	}

	// on / off with the graphics tier; the data loads the first time it is wanted
	set( on ) {

		this.want = on;
		this.group.visible = on && this.ready;
		if ( on && ! this.loading ) this.loading = this.load().catch( e => { console.warn( 'farcity', e ); this.loading = null; } );

	}

	async load() {

		const W = this.world;
		while ( ! W.ready || ! W.manifest || ! W.coarse ) await new Promise( r => setTimeout( r, 250 ) );
		const [ buf, img ] = await Promise.all( [
			fetch( './far/blocks.bin' ).then( r => r.ok ? r.arrayBuffer() : Promise.reject( new Error( 'blocks.bin' ) ) ),
			new THREE.TextureLoader().loadAsync( './far/ground.webp' ),
		] );
		const M = W.manifest, T = M.terrain;
		this.uniforms.uGrid.value.set( ORIGIN_E - M.gridE, ORIGIN_N - M.gridN );
		this.chunk = M.chunk;
		img.colorSpace = THREE.SRGBColorSpace; img.anisotropy = 4;
		this.uniforms.uGround.value = img;
		const span = T.tile * T.cell * T.nx, spanN = T.tile * T.cell * T.ny; // the whole frame (a rectangle since the west expansion)
		// the ground picture: x = east from e0, y = north from n0 (north up in the picture)
		this.uniforms.uFrame.value.set( T.fe0 - ORIGIN_E, ORIGIN_N - T.fn0, span, spanN );
		this.buildGround( T, span, spanN );
		await new Promise( r => setTimeout( r, 0 ) );
		this.buildBlocks( buf, T );
		this.ready = true;
		this.group.visible = this.want;
		if ( this.onReady ) this.onReady();

	}

	material( kind ) {

		return new THREE.ShaderMaterial( {
			uniforms: this.uniforms, fog: true, defines: kind ? { BLOCKS: 1 } : {}, side: kind ? THREE.DoubleSide : THREE.FrontSide,
			vertexShader: `
				attribute vec3 aCol;
				varying vec3 vCol, vN, vW;
				#include <fog_pars_vertex>
				void main() {
					vCol = aCol; vN = normal;
					vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz;
					vec4 mvPosition = viewMatrix * w;
					gl_Position = projectionMatrix * mvPosition;
					#include <fog_vertex>
				}`,
			fragmentShader: `
				uniform sampler2D uMask, uGround; uniform vec2 uMask0, uGrid; uniform vec3 uSun; uniform vec4 uFrame;
				varying vec3 vCol, vN, vW;
				#include <fog_pars_fragment>
				void main() {
					// the detailed chunk is in here: leave it to that
					vec2 ch = floor( vec2( vW.x + uGrid.x, uGrid.y - vW.z ) / ${ this.chunk.toFixed( 1 ) } ) - uMask0;
					if ( all( greaterThanEqual( ch, vec2( 0.0 ) ) ) && all( lessThan( ch, vec2( ${ MASK }.0 ) ) ) && texture2D( uMask, ( ch + 0.5 ) / ${ MASK }.0 ).r > 0.5 ) discard;
					vec3 n = normalize( vN );
					#ifdef BLOCKS
						vec3 base = vCol;
					#else
						vec2 uv = vec2( ( vW.x - uFrame.x ) / uFrame.z, ( uFrame.y - vW.z ) / uFrame.w );
						vec3 base = texture2D( uGround, uv ).rgb * 0.95;
					#endif
					float l = 0.5 + 0.7 * max( dot( n, uSun ), 0.0 ) + 0.1 * n.y;
					gl_FragColor = vec4( base * l, 1.0 );
					#include <fog_fragment>
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}`,
		} );

	}

	buildGround( T, span, spanN ) {

		const W = this.world, step = 125, n = Math.round( span / step ) + 1, nN = Math.round( spanN / step ) + 1, cw = T.coarseW, ch = T.coarseH;
		const pos = new Float32Array( n * nN * 3 ), col = new Float32Array( n * nN * 3 );
		const hAt = ( E, N ) => {

			const gx = Math.min( cw - 1.001, Math.max( 0, ( E - T.fe0 ) / T.coarse ) ), gy = Math.min( ch - 1.001, Math.max( 0, ( N - T.fn0 ) / T.coarse ) );
			const x0 = Math.floor( gx ), y0 = Math.floor( gy ), ax = gx - x0, ay = gy - y0, d = W.coarse;
			return ( ( d[ y0 * cw + x0 ] * ( 1 - ax ) + d[ y0 * cw + x0 + 1 ] * ax ) * ( 1 - ay ) + ( d[ ( y0 + 1 ) * cw + x0 ] * ( 1 - ax ) + d[ ( y0 + 1 ) * cw + x0 + 1 ] * ax ) * ay ) / 10;

		};
		for ( let j = 0; j < nN; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const E = T.fe0 + i * step, N = T.fn0 + j * step, k = ( j * n + i ) * 3;
			pos[ k ] = E - ORIGIN_E; pos[ k + 1 ] = Math.max( - 0.5, hAt( E, N ) ) - 1.0; pos[ k + 2 ] = ORIGIN_N - N;

		}

		const idx = new Uint32Array( ( n - 1 ) * ( nN - 1 ) * 6 );
		let m = 0;
		for ( let j = 0; j < nN - 1; j ++ ) for ( let i = 0; i < n - 1; i ++ ) {

			const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
			idx[ m ++ ] = a; idx[ m ++ ] = b; idx[ m ++ ] = c; idx[ m ++ ] = b; idx[ m ++ ] = d; idx[ m ++ ] = c;

		}

		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) );
		g.setAttribute( 'aCol', new THREE.BufferAttribute( col, 3 ) );
		g.setIndex( new THREE.BufferAttribute( idx, 1 ) );
		g.computeVertexNormals();
		const mesh = new THREE.Mesh( g, this.material( 0 ) );
		mesh.renderOrder = - 5; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
		this.group.add( mesh );

	}

	buildBlocks( buf, T ) {

		const hd = new Int32Array( buf, 0, 5 ), n = hd[ 1 ], cell = hd[ 2 ], e0 = hd[ 3 ], n0 = hd[ 4 ];
		const R = new Int16Array( buf, 20, n * 4 ), tone = new Uint8Array( buf, 20 + n * 8, n );
		// the TV tower is its own model, seen from 4 km (src/teletorn-tower.js): its cells lie flat here
		for ( let r = 0; r < n; r ++ ) if ( R[ r * 4 + 2 ] > 400 && Math.hypot( e0 + ( R[ r * 4 ] + 0.5 ) * cell - 550307, n0 + ( R[ r * 4 + 1 ] + 0.5 ) * cell - 6592940 ) < 60 ) R[ r * 4 + 2 ] = R[ r * 4 + 3 ];
		for ( let r = 0; r < n; r ++ ) { const c = cap( e0 + ( R[ r * 4 ] + 0.5 ) * cell - ORIGIN_E, ORIGIN_N - n0 - ( R[ r * 4 + 1 ] + 0.5 ) * cell, cell ); if ( c !== null && R[ r * 4 + 2 ] > c * 10 ) R[ r * 4 + 2 ] = c * 10; } // the spires and the chimney: src/skyline.js
		const top = new Map();
		for ( let r = 0; r < n; r ++ ) top.set( R[ r * 4 ] * 65536 + R[ r * 4 + 1 ], R[ r * 4 + 2 ] / 10 );
		// wall plaster tones (linear): light grey, warm white, beige, a pale yellow, panel grey
		const WALL = [ [ 0.4, 0.4, 0.39 ], [ 0.46, 0.44, 0.4 ], [ 0.42, 0.37, 0.3 ], [ 0.44, 0.4, 0.28 ], [ 0.33, 0.34, 0.35 ] ];
		// two passes: count the quads per 4 km tile, then fill typed arrays (four corners and two triangles a quad)
		const nb = ( a, b ) => top.get( a * 65536 + b ) ?? - 1e9;
		const tiles = new Map(), tileKey = ( i, j ) => Math.floor( i * cell / TILE ) * 1000 + Math.floor( j * cell / TILE );
		const walls = ( i, j, y1 ) => ( nb( i + 1, j ) < y1 ) + ( nb( i - 1, j ) < y1 ) + ( nb( i, j + 1 ) < y1 ) + ( nb( i, j - 1 ) < y1 );
		for ( let r = 0; r < n; r ++ ) {

			const i = R[ r * 4 ], j = R[ r * 4 + 1 ], k = tileKey( i, j );
			let t = tiles.get( k ); if ( ! t ) tiles.set( k, t = { q: 0, at: 0 } );
			t.q += 1 + walls( i, j, R[ r * 4 + 2 ] / 10 );

		}

		for ( const t of tiles.values() ) { t.p = new Float32Array( t.q * 12 ); t.nrm = new Int8Array( t.q * 12 ); t.c = new Uint8Array( t.q * 12 ); }
		const quad = ( t, a, b, c, d, nx, ny, nz, col ) => {

			let o = t.at * 12;
			for ( const v of [ a, b, c, d ] ) { t.p[ o ] = v[ 0 ]; t.p[ o + 1 ] = v[ 1 ]; t.p[ o + 2 ] = v[ 2 ]; t.nrm[ o ] = nx * 127; t.nrm[ o + 1 ] = ny * 127; t.nrm[ o + 2 ] = nz * 127; t.c[ o ] = col[ 0 ]; t.c[ o + 1 ] = col[ 1 ]; t.c[ o + 2 ] = col[ 2 ]; o += 3; }
			t.at ++;

		};
		const lin2b = c => Math.round( Math.min( 1, c ) * 255 );
		for ( let r = 0; r < n; r ++ ) {

			const i = R[ r * 4 ], j = R[ r * 4 + 1 ], y1 = R[ r * 4 + 2 ] / 10, y0 = R[ r * 4 + 3 ] / 10, tn = tone[ r ];
			const x0 = e0 + i * cell - ORIGIN_E, x1 = x0 + cell, z0 = ORIGIN_N - ( n0 + j * cell ), z1 = z0 - cell; // z1 is the north edge
			const t = tiles.get( tileKey( i, j ) );
			const v = 0.88 + 0.24 * ( ( tn * 37 ) % 256 ) / 255;
			const rc = [ 0.33, 0.33, 0.34 ].map( c => lin2b( c * v ) ), wc = WALL[ tn % WALL.length ].map( c => lin2b( c * v ) );
			quad( t, [ x0, y1, z0 ], [ x1, y1, z0 ], [ x1, y1, z1 ], [ x0, y1, z1 ], 0, 1, 0, rc );
			// walls where the neighbour is lower (east, west, north, south)
			let h = nb( i + 1, j ); if ( h < y1 ) quad( t, [ x1, Math.max( y0, h ), z0 ], [ x1, Math.max( y0, h ), z1 ], [ x1, y1, z1 ], [ x1, y1, z0 ], 1, 0, 0, wc );
			h = nb( i - 1, j ); if ( h < y1 ) quad( t, [ x0, Math.max( y0, h ), z1 ], [ x0, Math.max( y0, h ), z0 ], [ x0, y1, z0 ], [ x0, y1, z1 ], - 1, 0, 0, wc );
			h = nb( i, j + 1 ); if ( h < y1 ) quad( t, [ x1, Math.max( y0, h ), z1 ], [ x0, Math.max( y0, h ), z1 ], [ x0, y1, z1 ], [ x1, y1, z1 ], 0, 0, - 1, wc );
			h = nb( i, j - 1 ); if ( h < y1 ) quad( t, [ x0, Math.max( y0, h ), z0 ], [ x1, Math.max( y0, h ), z0 ], [ x1, y1, z0 ], [ x0, y1, z0 ], 0, 0, 1, wc );

		}

		const mat = this.material( 1 );
		let tris = 0;
		for ( const t of tiles.values() ) {

			const g = new THREE.BufferGeometry();
			g.setAttribute( 'position', new THREE.BufferAttribute( t.p, 3 ) );
			g.setAttribute( 'normal', new THREE.BufferAttribute( t.nrm, 3, true ) );
			g.setAttribute( 'aCol', new THREE.BufferAttribute( t.c, 3, true ) );
			const idx = new Uint32Array( t.q * 6 );
			for ( let q = 0; q < t.q; q ++ ) { const v = q * 4, o = q * 6; idx[ o ] = v; idx[ o + 1 ] = v + 2; idx[ o + 2 ] = v + 1; idx[ o + 3 ] = v; idx[ o + 4 ] = v + 3; idx[ o + 5 ] = v + 2; }
			g.setIndex( new THREE.BufferAttribute( idx, 1 ) );
			g.computeBoundingSphere();
			const mesh = new THREE.Mesh( g, mat );
			mesh.matrixAutoUpdate = false;
			this.group.add( mesh );
			tris += t.q * 2;

		}

		this.tris = tris;

	}

	// every frame: which chunks round the car are fully in (the far city is cut out there)
	update() {

		if ( ! this.ready || ! this.group.visible ) return;
		const W = this.world;
		if ( W.ccx === undefined ) return;
		const mx = W.ccx - MASK / 2, my = W.ccy - MASK / 2;
		let key = mx + ',' + my + ':', any = false;
		const d = this.maskData;
		d.fill( 0 );
		for ( const c of W.chunks.values() ) {

			if ( ! c.loaded ) continue;
			const i = c.cx - mx, j = c.cy - my;
			if ( i < 0 || j < 0 || i >= MASK || j >= MASK ) continue;
			d[ j * MASK + i ] = 255; key += i * MASK + j + ','; any = true;

		}

		if ( key !== this.maskKey ) { this.maskKey = key; this.uniforms.uMask0.value.set( mx, my ); this.maskTex.needsUpdate = true; }
		return any;

	}

}
