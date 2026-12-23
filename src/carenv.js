// The city in the car's paint and glass (12 Dec 2026). Until now every car reflected one picture made when the page
// loaded: the sky over a grey plane. Now the reflection map follows the player's car:
//
//  - mode 1, "proxy" (every tier): the sky, the ground and a ring of what stands round the car: per direction how high the
//    houses and the trees reach, found with a few rays a frame (world.raycast) and the trees near (world.treesNear).
//    One side of the cube is drawn every 8th frame (three small draw calls and six filter quads), so a tower block on the
//    left of the street is a tall band on the left of the bonnet, an avenue is green on both sides.
//  - mode 2, "scene" (Kõrge, Täis): one side of the cube a step is drawn from the real scene: the sky, the ground, the
//    houses with their photo walls and the far trees' cards, to 280 m (layer REFL: nothing small, no cars, no street
//    furniture), and filtered on the next frame. The pass times itself: while its JS cost is over BUDGET_MS a drawn
//    frame it runs less often; when it does not fit at 20 sides a second, or one half of a side takes over PEAK_MS, it
//    falls back to mode 1 for the rest of the session (events `env` off / cost say what a machine measured).
//
// The result has the layout of a three.js PMREM (a cube map of 256 with six mip levels, `isPMREMTexture`): the same
// shader parameters as the map made at load, so no material compiles anything new. three's own PMREMGenerator is not
// used per frame: it takes 256 samples a pixel (tens of millions of texture reads for one map). Here the drawn side is
// mip-mapped by the graphics card and each level is a few taps from the level of its size: 6 small quads a side.
import * as THREE from 'three';

export const REFL = 3; // the layer of what the scene mode draws (world ground, houses, photo walls, tree cards) + the lights
const SIZE = 256, LODS = 6, BUDGET_MS = 0.5, PEAK_MS = 1.2;
const N = 32; // columns of the proxy ring; SECT directions are probed
const SECT = 16, ELEV = [ 0.05, 0.22, 0.45, 0.8 ]; // probe rays: radians above the horizon

// level by level: which mip of the source and how wide a disc (radians); a level's roughness r: lod = 5 r ( 2 - r )
const LEVELS = [ [ 0, 0 ], [ 1, 0.012 ], [ 2, 0.05 ], [ 3, 0.14 ], [ 4, 0.32 ], [ 5, 1 ] ];
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _out = [];

export class CarEnv {

	constructor( renderer, sky, sunDir ) {

		this.renderer = renderer; this.sun = sunDir.clone().normalize();
		this.mode = 1; this.want = 1; this.off = false; // off: the scene mode did not fit this machine
		const opt = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter };
		this.src = new THREE.WebGLCubeRenderTarget( SIZE, { ...opt, generateMipmaps: true, depthBuffer: true } );
		this.pm = new THREE.WebGLCubeRenderTarget( SIZE, { ...opt, generateMipmaps: false, depthBuffer: false } );
		for ( let l = 0; l < LODS; l ++ ) this.pm.texture.mipmaps.push( { width: SIZE >> l, height: SIZE >> l } );
		this.pm.texture.name = 'PMREM'; this.pm.texture.isPMREMTexture = true;
		this.texture = this.pm.texture;

		// the cameras of the six sides (three's own CubeCamera gives them the orientation its cube textures are read with)
		this.cube = new THREE.CubeCamera( 0.5, 280, this.src );
		this.cube.coordinateSystem = renderer.coordinateSystem; this.cube.updateCoordinateSystem();
		this.pcube = new THREE.CubeCamera( 0.1, 100, this.src );
		this.pcube.coordinateSystem = renderer.coordinateSystem; this.pcube.updateCoordinateSystem(); this.pcube.updateMatrixWorld( true );
		for ( const c of this.cube.children ) { c.layers.set( REFL ); c.layers.enable( 2 ); }

		// the proxy scene: the game's sky, a ground plane, the ring
		const ps = this.proxy = new THREE.Scene();
		const sk = sky.clone(); sk.material = sky.material.clone(); sk.material.defines = { HZ_NONE: 1 }; /* the ring stands for the horizon here */ sk.material.uniforms.uTime = sky.material.uniforms.uTime; sk.layers.set( 0 ); sk.scale.setScalar( 0.01 ); ps.add( sk );
		this.groundMat = new THREE.MeshBasicMaterial( { color: 0x5c5a55 } );
		const gr = new THREE.Mesh( new THREE.PlaneGeometry( 200, 200 ), this.groundMat ); gr.rotation.x = - Math.PI / 2; gr.position.y = - 1; ps.add( gr );
		// the ring: two bands of N columns (houses at 20 m, trees at 17 m), four vertices a column: x, z fixed, y and colour rewritten
		const g = new THREE.BufferGeometry(), V = N * 2 * 4;
		this.rp = new Float32Array( V * 3 ); this.rc = new Float32Array( V * 3 ); const ru = new Float32Array( V * 3 ), idx = [];
		for ( let b = 0; b < 2; b ++ ) for ( let i = 0; i < N; i ++ ) {

			const R = b ? 17 : 20, a0 = i / N * Math.PI * 2, a1 = ( i + 1 ) / N * Math.PI * 2, k = ( b * N + i ) * 4;
			for ( let q = 0; q < 4; q ++ ) { const a = q & 1 ? a1 : a0; this.rp[ ( k + q ) * 3 ] = Math.sin( a ) * R; this.rp[ ( k + q ) * 3 + 1 ] = - 1; this.rp[ ( k + q ) * 3 + 2 ] = Math.cos( a ) * R; ru[ ( k + q ) * 3 ] = q & 1; ru[ ( k + q ) * 3 + 1 ] = q >> 1; ru[ ( k + q ) * 3 + 2 ] = b; }
			idx.push( k, k + 1, k + 2, k + 1, k + 3, k + 2 );

		}

		g.setAttribute( 'position', new THREE.BufferAttribute( this.rp, 3 ) ); g.setAttribute( 'color', new THREE.BufferAttribute( this.rc, 3 ) ); g.setAttribute( 'aU', new THREE.BufferAttribute( ru, 3 ) ); g.setIndex( idx );
		this.ring = new THREE.Mesh( g, new THREE.ShaderMaterial( {
			side: THREE.DoubleSide, vertexColors: true,
			vertexShader: 'attribute vec3 aU; varying vec3 vC; varying vec3 vU; varying float vH; void main(){ vC = color; vU = aU; vH = position.y + 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
			// houses: rows of windows (a floor is 0.55 m at 20 m: 3 m seen from 110 m is not the point, the rhythm is); trees: lit tops, dark feet
			fragmentShader: `varying vec3 vC; varying vec3 vU; varying float vH;
				void main(){
					vec3 c = vC;
					if ( vU.z < 0.5 ) { float f = fract( vH * 1.7 ), w = fract( vU.x * 3.0 ); c *= 1.0 - 0.38 * step( 0.3, f ) * step( f, 0.78 ) * step( 0.18, w ) * step( w, 0.82 ); }
					else c *= 0.55 + 0.6 * vU.y;
					gl_FragColor = vec4( c, 1.0 );
				}`,
		} ) );
		this.ring.frustumCulled = false; ps.add( this.ring );
		this.bE = new Float32Array( SECT ); this.bT = new Float32Array( SECT ); this.bL = new Float32Array( SECT ).fill( 0.7 ); this.bLT = new Float32Array( SECT ).fill( 0.7 ); // house height now / aimed at (radians), wall light
		this.tE = new Float32Array( SECT ); this.tT = new Float32Array( SECT );
		this.hits = new Float32Array( SECT ); this.ray = 0; this.treeT = 0;

		// the filter: one level of one side of `pm` from `src`
		this.fmat = new THREE.ShaderMaterial( {
			side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
			uniforms: { envMap: { value: this.src.texture }, uLod: { value: 0 }, uRad: { value: 0 } },
			vertexShader: THREE.ShaderChunk.cube_vert,
			fragmentShader: `precision highp float; uniform samplerCube envMap; uniform float uLod, uRad; varying vec3 vWorldDirection;
				void main(){
					vec3 d = normalize( vWorldDirection );
					if ( uRad <= 0.0 ) { gl_FragColor = vec4( textureLod( envMap, d, uLod ).rgb, 1.0 ); return; }
					vec3 t = normalize( cross( abs( d.y ) > 0.9 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 1.0, 0.0 ), d ) ), b = cross( d, t );
					vec3 c = vec3( 0.0 ); float w = 0.0;
					if ( uRad < 1.0 ) {
						// a disc of taps round the direction: centre, a ring of 6 at 0.55, a ring of 8 at 1
						c = textureLod( envMap, d, uLod ).rgb; w = 1.0;
						for ( int i = 0; i < 14; i ++ ) {
							float r = i < 6 ? 0.55 : 1.0, a = i < 6 ? float( i ) * 1.0472 : float( i ) * 0.7854 + 0.39, k = i < 6 ? 0.75 : 0.4;
							c += textureLod( envMap, normalize( d + ( t * cos( a ) + b * sin( a ) ) * uRad * r ), uLod ).rgb * k; w += k;
						}
					} else {
						// the roughest level is the diffuse light: the whole half sphere, weighted by the cosine
						for ( int j = 0; j < 4; j ++ ) for ( int i = 0; i < 8; i ++ ) {
							float th = ( float( j ) + 0.5 ) * 0.3927, a = ( float( i ) + 0.5 * float( j ) ) * 0.7854, k = cos( th ) * sin( th );
							c += textureLod( envMap, normalize( d * cos( th ) + ( t * cos( a ) + b * sin( a ) ) * sin( th ) ), uLod ).rgb * k; w += k;
						}
					}
					gl_FragColor = vec4( c / w, 1.0 );
				}`,
		} );
		this.fscene = new THREE.Mesh( new THREE.BoxGeometry( 2, 2, 2 ), this.fmat ); this.fscene.frustumCulled = false;
		this.fcube = new THREE.CubeCamera( 0.1, 10, this.pm );
		this.fcube.coordinateSystem = renderer.coordinateSystem; this.fcube.updateCoordinateSystem(); this.fcube.updateMatrixWorld( true );

		this.face = 0; this.frame = 0; this.acc = 0; this.step = 1 / 60; // scene mode: seconds between sides
		this.ms = 0; this.win = 0; this.n = 0; this.over = 0; this.cost = 0; this.peak = 0; this.peakMs = 0; this.sides = 0; this.pend = - 1; // the pass's own clock
		this.calls = 0; this.force = false; // test tools: keep the scene mode whatever it costs
		this.writeRing();
		this.all( null, null, null ); // a whole map before the first frame (and the shaders of the pass compiled behind the loading screen)

	}

	setTier( id ) { this.want = id >= 3 ? 2 : 1; }

	// a few rays a frame: how high do the houses stand in each direction; twice a second the trees
	probe( world, x, y, z, dt ) {

		_o.set( x, y + 1.2, z );
		for ( let n = 0; n < 4; n ++ ) {

			const s = ( this.ray / ELEV.length ) | 0, e = this.ray % ELEV.length, a = ( s + 0.5 ) / SECT * Math.PI * 2, el = ELEV[ e ];
			if ( e === 0 ) this.hits[ s ] = 0;
			_d.set( Math.sin( a ) * Math.cos( el ), Math.sin( el ), Math.cos( a ) * Math.cos( el ) );
			let h = null; try { h = world.raycast( _o, _d, 140 ); } catch { h = null; }
			if ( h ) {

				this.hits[ s ] = el + ( e + 1 < ELEV.length ? ( ELEV[ e + 1 ] - el ) * 0.5 : 0.2 );
				// how the sun lies on that wall (the normal is the mesh's own: the map's houses are not turned)
				if ( e === 0 && h.face ) this.bLT[ s ] = 0.34 + 0.75 * Math.max( 0, h.face.normal.dot( this.sun ) * ( h.face.normal.dot( _d ) > 0 ? - 1 : 1 ) );

			}

			if ( e === ELEV.length - 1 ) this.bT[ s ] = this.hits[ s ];
			this.ray = ( this.ray + 1 ) % ( SECT * ELEV.length );

		}

		this.treeT -= dt;
		if ( this.treeT <= 0 ) {

			this.treeT = 0.5; this.tT.fill( 0 );
			let T = _out; try { world.treesNear( x, z, 60, T ); } catch { T.length = 0; }
			for ( const t of T ) {

				if ( ! t.c || ! t.h || t.h < 4 ) continue;
				const dx = t.x - x, dz = t.z - z, dist = Math.max( 3, Math.hypot( dx, dz ) ), el = Math.atan2( t.y + t.h - y - 1.2, dist );
				const fa = ( Math.atan2( dx, dz ) / ( Math.PI * 2 ) + 1 ) % 1 * SECT - 0.5, wide = Math.min( 2, t.h * 0.3 / dist * SECT / ( Math.PI * 2 ) + 0.6 );
				for ( let s = Math.floor( fa - wide ); s <= Math.ceil( fa + wide ); s ++ ) { const k = ( s + SECT ) % SECT, f = Math.max( 0, 1 - Math.abs( s - fa ) / ( wide + 0.5 ) ); this.tT[ k ] = Math.max( this.tT[ k ], el * ( 0.6 + 0.4 * f ) ); }

			}

		}

	}

	writeRing() {

		const P = this.rp, C = this.rc;
		for ( let i = 0; i < N; i ++ ) {

			const f = ( i + 0.5 ) / N * SECT - 0.5, s0 = ( Math.floor( f ) + SECT ) % SECT, s1 = ( s0 + 1 ) % SECT, u = f - Math.floor( f );
			// houses keep their corners (the nearer direction wins), trees roll from one direction to the next
			const sb = u < 0.5 ? s0 : s1, hb = Math.tan( Math.min( 1.2, this.bE[ sb ] ) ) * 20, lb = this.bL[ sb ];
			const jit = 0.82 + 0.3 * Math.abs( Math.sin( i * 12.9898 ) * 43758.5453 % 1 );
			const ht = Math.tan( Math.min( 1.2, this.tE[ s0 ] * ( 1 - u ) + this.tE[ s1 ] * u ) ) * 17 * jit;
			const tone = 0.9 + 0.2 * Math.abs( Math.sin( sb * 78.233 ) * 43758.5453 % 1 );
			for ( let b = 0; b < 2; b ++ ) {

				const k = ( b * N + i ) * 4, h = b ? ht : hb;
				P[ ( k + 2 ) * 3 + 1 ] = P[ ( k + 3 ) * 3 + 1 ] = - 1 + h;
				// radiance as the lit scene has it: a light grey wall in the sun about 0.3, leaves about 0.1
				const r = b ? 0.05 : 0.33 * lb * tone, g2 = b ? 0.115 : 0.32 * lb * tone, bl = b ? 0.03 : 0.30 * lb * tone;
				for ( let q = 0; q < 4; q ++ ) { C[ ( k + q ) * 3 ] = r; C[ ( k + q ) * 3 + 1 ] = g2; C[ ( k + q ) * 3 + 2 ] = bl; }

			}

		}

		this.ring.geometry.attributes.position.needsUpdate = true; this.ring.geometry.attributes.color.needsUpdate = true;

	}

	// one side: draw it into the source, then the six levels of that side
	side( f, scene, pos, pre, post, later = false ) {

		const R = this.renderer, src = this.src;
		if ( scene ) {

			this.cube.position.copy( pos ); this.cube.updateMatrixWorld( true );
			if ( pre ) pre();
			R.setRenderTarget( src, f, 0 ); R.clear();
			R.render( scene, this.cube.children[ f ] );
			this.calls = Math.max( this.calls * 0.98, R.info.render.calls ); // the dearest side lately (test tools)
			if ( post ) post();

		} else {

			R.setRenderTarget( src, f, 0 ); R.clear();
			R.render( this.proxy, this.pcube.children[ f ] );

		}

		if ( ! later ) this.filter( f );

	}

	// the six levels of one side, from the source's mips
	filter( f ) {

		const R = this.renderer, pm = this.pm;
		const U = this.fmat.uniforms, cam = this.fcube.children[ f ], L = LEVELS;
		for ( let l = 0; l < LODS; l ++ ) {

			U.uLod.value = L[ l ][ 0 ]; U.uRad.value = L[ l ][ 1 ];
			const s = SIZE >> l;
			pm.viewport.set( 0, 0, s, s ); // (the renderer does not scale a target's viewport to the mip level)
			R.setRenderTarget( pm, f, l );
			R.render( this.fscene, cam );

		}

		pm.viewport.set( 0, 0, SIZE, SIZE );

	}

	save() { const R = this.renderer; this._rt = R.getRenderTarget(); this._cf = R.getActiveCubeFace(); this._ml = R.getActiveMipmapLevel(); this._ac = R.autoClear; R.autoClear = false; }

	restore() { const R = this.renderer; R.setRenderTarget( this._rt, this._cf, this._ml ); R.autoClear = this._ac; }

	all( scene, pos, hooks ) {

		this.save();
		for ( let f = 0; f < 6; f ++ ) this.side( f, scene, pos, hooks && hooks.pre, hooks && hooks.post );
		this.restore();

	}

	// once a frame, before the picture is drawn. o: { scene, world, pos, dt, busy (the shadow map is about to be drawn, or a
	// trip is on: no scene side this frame), pre / post (called round a scene side: the trees' dissolve bands) }
	update( o ) {

		this.frame ++;
		const mode = this.off ? 1 : this.want;
		if ( mode !== this.mode ) { this.mode = mode; this.acc = this.step; this.clean = false; this.ms = 0; this.win = 0; this.n = 0; this.peakMs = 0; this.sides = 0; this.pend = - 1; }
		if ( this.mode === 2 ) {

			this.acc += o.dt; this.win += o.dt; this.n ++;
			const t0 = performance.now();
			if ( this.pend >= 0 ) {

				// the side drawn last frame is filtered on this one: the two halves never share a frame
				this.save(); this.filter( this.pend ); this.restore(); this.pend = - 1;
				this.ms += performance.now() - t0;
				return;

			}

			const step = this.step * ( this.slow || 1 ); // (slow: main.js' load ladder halves the rate in a heavy place)
			if ( this.acc < step || o.busy ) return;
			this.acc = Math.min( this.acc - step, step );
			this.save(); this.side( this.face, o.scene, o.pos, o.pre, o.post, true ); this.restore();
			this.pend = this.face; this.face = ( this.face + 1 ) % 6;
			// The pass's own budget, judged over 3 s of driving: JS milliseconds a drawn frame on average (BUDGET_MS), and
			// the dearest half of one side (PEAK_MS: that lands on one frame whatever the average). Over the average: fewer
			// sides a second. Still over at 20 a second, or over the peak: the proxy for the rest of the session.
			const dt = performance.now() - t0; this.ms += dt; this.peakMs += dt; this.sides ++;
			if ( this.win >= 3 ) {

				const per = this.ms / this.n, peak = this.peakMs / Math.max( 1, this.sides );
				this.cost = per; this.peak = peak;
				if ( o.onCost && ! this.told ) { this.told = true; o.onCost( per, peak, 1 / this.step ); }
				if ( ! this.force ) {

					if ( peak > PEAK_MS ) { if ( ++ this.over >= 2 ) { this.off = true; if ( o.onOff ) o.onOff( per, peak ); } }
					else if ( per > BUDGET_MS ) { if ( this.step < 1 / 21 ) this.step *= 1.5; else if ( ++ this.over >= 2 ) { this.off = true; if ( o.onOff ) o.onOff( per, peak ); } }
					else { this.over = 0; if ( per < BUDGET_MS * 0.45 && this.step > 1 / 59 ) this.step = Math.max( 1 / 60, this.step / 1.5 ); }

				}

				this.ms = 0; this.win = 0; this.n = 0; this.peakMs = 0; this.sides = 0;

			}

			return;

		}

		this.probe( o.world, o.pos.x, o.pos.y, o.pos.z, o.dt );
		if ( this.frame % 8 ) return;
		if ( this.face === 0 ) {

			// the ring eases to what the rays found (about a second), then one whole turn of the cube shows it
			let ch = 0;
			for ( let s = 0; s < SECT; s ++ ) {

				const a = this.bE[ s ] + ( this.bT[ s ] - this.bE[ s ] ) * 0.5, b = this.tE[ s ] + ( this.tT[ s ] - this.tE[ s ] ) * 0.5, c = this.bL[ s ] + ( this.bLT[ s ] - this.bL[ s ] ) * 0.5;
				ch += Math.abs( a - this.bE[ s ] ) + Math.abs( b - this.tE[ s ] );
				this.bE[ s ] = a; this.tE[ s ] = b; this.bL[ s ] = c;

			}

			if ( ch < 0.004 && this.clean ) return; // nothing moved (standing still, open road): no turn of the cube
			this.clean = ch < 0.004;
			this.writeRing();

		}

		this.save(); this.side( this.face, null ); this.restore();
		this.face = ( this.face + 1 ) % 6;

	}

}
