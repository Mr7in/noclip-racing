// Two helpers for weak graphics chips (Dec 2026, measured on an Intel UHD 630):
//
// stagger( obj ): a freshly built chunk used to enter the scene whole, and three.js uploads every buffer and texture of a
// mesh on the frame it is first drawn: 43 geometries and 5 textures in one frame was a 36 ms stall on that chip (and 5 on a
// real graphics card, which is why nobody saw it before). Staggered meshes are kept out of every camera (layer mask 0) and let
// in a few a frame, by the bytes they will upload. tickReveal( bytes ) runs once a frame; a huge budget (loading screen, menu)
// lets everything in at once.
//
// bake( group ): merges the static meshes of a group that share a material into one mesh. A hand-built fuel station is
// about 60 meshes (columns, pumps, bins, trays, lamps); around the start at Kristiine four stations were 172 draw calls of
// the frame's 505, and on that laptop the frame was bound by the CPU side of the draw calls, not by triangles any more.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const queue = [], seen = new WeakSet();

// Shaders are compiled before a mesh is let in (Dec 2026): a material the renderer has not drawn yet would compile its
// program on the frame it first shows, tens to hundreds of ms on Windows. A mesh whose material is new is held back while
// `warm( mesh )` (renderer.compileAsync, set by main.js) compiles it in the background; meshes with known materials go on.
let warm = null;
const known = new Set(), compiling = new Map(), held = [], stats = { warms: 0, again: 0 };
let WARMS = 4;
// How many compiles may start in a frame, and how many may run at once (main.js sets it by the device). On a phone each compile
// is a driver thread beside the game's own: Martin's Adreno 722, 16 Dec 2026, benchmark: three seconds by a fuel station where
// frames with four compiles started (W4) had every stage of the loop four to fifteen times its usual length. One at a time there.
let ATONCE = Infinity;
export function setWarmLimit( perFrame, atOnce = Infinity ) { WARMS = perFrame; ATONCE = atOnce; }
export function setWarm( fn ) { warm = fn; }
// the graphics tier changed (main.js setTier): programs belong to the target and the lights they were made for, so every material is new again
export function forgetWarm() { known.clear(); }
// `prep( mesh )` (main.js tagOne) gives a mesh the shadow flags it will be drawn with before its key is taken and it is
// warmed: the once-a-second sweep used to set them only after the warm-up, so the program actually drawn was a different
// one and compiled on the frame the mesh came in (the `r` count of the dip event, 36 on Martin's laptop, 14 Dec 2026)
let prep = null;
export function setPrep( fn ) { prep = fn; }
const keyOf = o => { let k = ''; for ( const m of Array.isArray( o.material ) ? o.material : [ o.material ] ) k += ( m && m.uuid ) + ( m && m.version ) + ','; return k + ( o.isInstancedMesh ? 'i' : '' ) + ( o.castShadow ? 's' : '' ) + ( o.receiveShadow ? 'r' : '' ); };

function bytesOf( o ) {

	let n = 0;
	const g = o.geometry;
	if ( g && ! seen.has( g ) ) {

		seen.add( g );
		for ( const k in g.attributes ) { const a = g.attributes[ k ], arr = a.array || ( a.data && a.data.array ); if ( arr ) n += arr.byteLength; }
		if ( g.index ) n += g.index.array.byteLength;

	}

	if ( o.isInstancedMesh ) n += o.count * 64;
	for ( const m of Array.isArray( o.material ) ? o.material : [ o.material ] ) {

		const t = m && m.map;
		if ( t && ! seen.has( t ) && t.image ) { seen.add( t ); n += ( t.image.width || 256 ) * ( t.image.height || 256 ) * 4; }

	}

	return n;

}

// true once every staggered mesh under obj has been let in (a place opens the world's ground under itself only then: place constitution, article 8)
export function revealed( obj ) { let ok = true; obj.traverse( o => { if ( o.userData.rv !== undefined ) ok = false; } ); return ok; }

export function stagger( obj ) {

	obj.traverse( o => {

		if ( ! ( o.isMesh || o.isLine || o.isPoints ) || o.userData.rv !== undefined ) return;
		o.userData.rv = o.layers.mask;
		o.userData.rw = 0;
		o.layers.mask = 0;
		queue.push( o );

	} );

}

// Everything that is ever added under `root` goes through stagger(), whoever adds it and when (24 Dec 2026). A place that fills its group over
// time (a model that arrives from the network, a part built when the car is near) had to remember stagger() at each add, and five did not: the
// concert, the harbours, Vanasadam, the workshops and the marinas linked 14 programs on drawn frames of Martin's desktop run, 0.4..1 s each.
// One call where the group is made: staggerAdds( this.group ).
const patched = new WeakSet();
export function staggerAdds( root ) {

	const patch = g => {

		if ( patched.has( g ) ) return;
		patched.add( g );
		const add = g.add;
		g.add = function ( ...objs ) { for ( const o of objs ) if ( o && o.isObject3D ) { stagger( o ); o.traverse( patch ); } return add.apply( this, objs ); };

	};
	stagger( root ); root.traverse( patch );
	return root;

}

// returns how many meshes came in (main.js draws the kept shadow map again when any did)
// `test( mesh )`, when given, picks which of the meshes let in count (main.js: shadow casters inside the shadow box);
// returns that count, else how many came in
// a watcher of every mesh let in (the benchmark's probe, while a run is on)
let onLet = null;
export function setOnLet( f ) { onLet = f; }

export function tickReveal( budget, most = Infinity, test = null ) {

	let spent = 0, n = 0, hit = 0, warms = 0;
	// meshes whose programs have finished compiling go back to the front of the queue; meshes unloaded while they waited
	// are dropped (they used to stay in `held` and be checked every frame)
	if ( held.length ) {

		const back = [];
		let j = 0;
		for ( const h of held ) {

			if ( h.o.userData.rv === undefined || ! h.o.parent ) { if ( h.o.userData.rv !== undefined ) { h.o.layers.mask = h.o.userData.rv; h.o.userData.rv = undefined; } continue; }
			if ( known.has( h.k ) ) back.push( h.o ); else held[ j ++ ] = h;

		}

		held.length = j;
		if ( back.length ) queue.unshift( ...back );

	}

	if ( budget === Infinity ) most = Infinity;
	while ( queue.length && spent < budget && n < most ) {

		const o = queue[ 0 ];
		if ( o.userData.rv === undefined ) { queue.shift(); continue; }
		// A mesh is warmed once (14 Dec 2026, Martin's dip on the R34: dipx 'rev15.0 ... q0 h307 w0'). When its key had
		// changed by the time it came back (a material's version or the shadow flags tagShadows sets), it was held and
		// compiled again, every frame, and each compileAsync walks the whole scene for its lights: 307 meshes going round
		// that loop were 15 ms a frame. Now the second time it is simply let in; three compiles what is left on first draw.
		if ( prep && o.parent ) prep( o );
		if ( warm && budget !== Infinity && o.parent && ! o.userData.rw ) {

			const k = keyOf( o );
			if ( ! known.has( k ) ) {

				if ( ! compiling.has( k ) ) {

					// at most WARMS new compiles a frame: each one is a walk over the scene
					if ( warms >= WARMS || compiling.size >= ATONCE ) break;
					warms ++; stats.warms ++; stats.allWarms = ( stats.allWarms || 0 ) + 1;
					let p; try { p = Promise.resolve( warm( o ) ); } catch { p = Promise.resolve(); }
					compiling.set( k, p.catch( () => {} ).then( () => { known.add( k ); compiling.delete( k ); } ) );

				}

				queue.shift();
				o.userData.rw = 1;
				held.push( { o, k } );
				continue;

			}

		} else if ( o.userData.rw && warm && ! known.has( keyOf( o ) ) ) stats.again ++;
		// (Behind the loading screen everything comes in at once, unwarmed, and used to be marked known here. What lay out of view was never drawn, so its
		// program did not exist: the next mesh of that material, at a fuel station or a charging place down the road, was let in as known and compiled on the
		// frame, 15..40 ms a program and 50..80 on Windows, 3..4 times in the benchmark's 90 s. Now its first mesh while driving is warmed like any other;
		// for a program that exists that costs next to nothing. 22 Dec 2026)
		queue.shift(); stats.lets = ( stats.lets || 0 ) + 1;
		if ( onLet ) { try { onLet( o ); } catch { /* a watcher never breaks a frame */ } }
		o.layers.mask = o.userData.rv;
		o.userData.rv = undefined;
		if ( ! o.parent ) continue; // unloaded before its turn
		let p = o, on = true; while ( p ) { if ( ! p.visible ) { on = false; break; } p = p.parent; }
		if ( on ) spent += bytesOf( o ) + 4096; // + a little per draw call that is new to the driver
		n ++;
		if ( test && on && test( o ) ) hit ++;

	}

	return test ? hit : n;

}

export const revealPending = () => queue.length + held.length;
// waiting, held for a shader, shaders compiling, compiles started and meshes let in after their key changed since the last call
// (main.js `dipx`)
export const revealPeek = () => [ queue.length, held.length, compiling.size, stats.allWarms || 0, stats.lets || 0 ]; // nothing reset (the benchmark)
export const revealStats = () => { const r = [ queue.length, held.length, compiling.size, stats.warms, stats.again ]; stats.warms = 0; stats.again = 0; return r; };

const M = new THREE.Matrix4(), I = new THREE.Matrix4();

// Colour-blind baking (8 Dec 2026): `bake( grp, { colors: true } )` also merges parts whose materials differ only in
// colour. The colour goes into the vertices and the parts share one material per kind (MAT_SHARED, across every group
// baked this way): a fuel station's pump model alone brought eleven materials that were the same but for the colour, so
// four stations round Kristiine were still 73 draw calls after the plain bake. Materials with their own shader code,
// vertex colours of their own or physical extras are left to the plain bake.
const MAT_SHARED = new Map();
const MAPS = [ 'map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap', 'bumpMap', 'envMap', 'specularMap' ];
const NUMS = [ 'side', 'transparent', 'opacity', 'alphaTest', 'depthWrite', 'depthTest', 'blending', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'fog', 'toneMapped', 'flatShading', 'wireframe', 'colorWrite', 'roughness', 'metalness', 'emissiveIntensity', 'envMapIntensity', 'reflectivity', 'shininess', 'aoMapIntensity', 'lightMapIntensity', 'bumpScale', 'alphaToCoverage', 'premultipliedAlpha', 'dithering' ];
function colorSig( m ) {

	if ( ! m || m.isShaderMaterial || m.isMeshPhysicalMaterial || m.vertexColors || ! m.color ) return null;
	if ( ! ( m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial || m.isMeshPhongMaterial ) ) return null;
	if ( Object.prototype.hasOwnProperty.call( m, 'onBeforeCompile' ) || Object.prototype.hasOwnProperty.call( m, 'customProgramCacheKey' ) ) return null;
	if ( m.defines && Object.keys( m.defines ).length ) return null;
	let k = m.type;
	for ( const n of NUMS ) if ( m[ n ] !== undefined ) k += '|' + m[ n ];
	for ( const n of MAPS ) k += '|' + ( m[ n ] ? m[ n ].uuid : '' );
	if ( m.emissive ) k += '|e' + m.emissive.getHexString();
	if ( m.specular ) k += '|s' + m.specular.getHexString();
	if ( m.normalScale ) k += '|n' + m.normalScale.x + ',' + m.normalScale.y;
	return k;

}

function sharedMat( sig, m ) {

	let s = MAT_SHARED.get( sig );
	if ( ! s ) {

		s = m.clone();
		s.color.setRGB( 1, 1, 1 );
		s.vertexColors = true;
		s.name = 'baked';
		MAT_SHARED.set( sig, s );

	}

	return s;

}

export function bake( grp, opt = {} ) { const S = bakeSteps( grp, opt ); for ( let r = S.next(); ; r = S.next() ) if ( r.done ) return r.value; }

// the same in short turns (22 Dec 2026): `turn()` is awaited (idle.js nextIdle) when `ms` have gone. The group must not be in the scene yet.
export async function bakeIdle( grp, opt, turn, ms = 2 ) {

	const S = bakeSteps( grp, opt );
	for ( let t = performance.now(); ; ) {

		if ( S.next().done ) return grp;
		if ( performance.now() - t > ms ) { await turn(); t = performance.now(); }

	}

}

function* bakeSteps( grp, opt ) {

	grp.updateMatrixWorld( true );
	I.copy( grp.matrixWorld ).invert();
	const buckets = new Map();
	grp.traverse( o => {

		if ( ! o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray( o.material ) || o.userData.live || ! o.visible ) return;
		const g = o.geometry;
		if ( ! g || ! g.attributes.position || Object.keys( g.morphAttributes ).length ) return;
		// only what the material reads decides whether two parts can share a mesh: a box brings texture coordinates the
		// plain paint never looks at, a hand-built panel does not
		const mt = o.material, want = [ 'position', 'normal' ];
		const csig = opt.colors ? colorSig( mt ) : null;
		if ( mt.map || mt.alphaMap || mt.emissiveMap || mt.normalMap || mt.roughnessMap || mt.metalnessMap || mt.isShaderMaterial ) want.push( 'uv' );
		if ( mt.vertexColors || mt.isShaderMaterial ) want.push( 'color' );
		o.userData.bc = csig ? mt.color : null; // the colour this part brings into the shared material's vertices
		if ( mt.isShaderMaterial ) for ( const k in g.attributes ) if ( ! want.includes( k ) ) want.push( k );
		let sig = '';
		for ( const k of want.sort() ) {

			const a = g.attributes[ k ];
			if ( ! a && k !== 'normal' ) return;
			sig += k + ( a ? a.itemSize : 3 ) + ',';

		}

		if ( csig && g.attributes.color ) { o.userData.bc = null; return; } // its own vertex colours: leave it be

		o.userData.bk = want;
		let p = o.parent; while ( p && p !== grp ) { if ( ! p.visible ) return; p = p.parent; }
		// `detail` (m): parts smaller than this (bounding sphere radius) are baked apart and marked userData.detail, so the
		// owner can leave them out when the whole thing is far away (fuel.js: pumps, bins, terminals, lamps beyond 130 m)
		let small = 0;
		if ( opt.detail ) {

			if ( ! g.boundingSphere ) g.computeBoundingSphere();
			const e = o.matrixWorld.elements, sc = Math.sqrt( Math.max( e[ 0 ] ** 2 + e[ 1 ] ** 2 + e[ 2 ] ** 2, e[ 4 ] ** 2 + e[ 5 ] ** 2 + e[ 6 ] ** 2, e[ 8 ] ** 2 + e[ 9 ] ** 2 + e[ 10 ] ** 2 ) );
			small = g.boundingSphere.radius * sc < opt.detail ? 1 : 0;

		}

		o.userData.dt = small;
		const key = ( csig ? 'C' + csig : o.material.uuid ) + '|' + small + '|' + sig + '|' + o.renderOrder + '|' + ( o.castShadow ? 1 : 0 ) + ( o.receiveShadow ? 1 : 0 ) + ( o.frustumCulled ? 1 : 0 ) + '|' + ( o.userData.sh || 0 ) + '|' + o.layers.mask;
		let b = buckets.get( key ); if ( ! b ) buckets.set( key, b = [] );
		b.push( o );

	} );
	for ( const list of buckets.values() ) {

		const colored = !! list[ 0 ].userData.bc;
		// one part alone keeps its own material, unless it can join a shared one (fewer materials, fewer state changes)
		if ( list.length < 2 && ! colored ) { if ( list[ 0 ].userData.dt ) list[ 0 ].userData.detail = true; continue; }
		const geos = [];
		for ( const o of list ) {

			// plain float copies of the attributes the material reads (models from gltfpack come interleaved and quantised:
			// a matrix cannot be applied to 16-bit positions)
			const src = o.geometry, q = new THREE.BufferGeometry(), ix = src.index, nv = ix ? ix.count : src.attributes.position.count;
			for ( const k of o.userData.bk ) {

				const a = src.attributes[ k ]; if ( ! a ) continue;
				const sz = a.itemSize, out = new Float32Array( nv * sz );
				for ( let i = 0; i < nv; i ++ ) { const v = ix ? ix.getX( i ) : i; for ( let j = 0; j < sz; j ++ ) out[ i * sz + j ] = a.getComponent( v, j ); }
				q.setAttribute( k, new THREE.BufferAttribute( out, sz ) );

			}

			if ( ! q.attributes.normal ) q.computeVertexNormals();
			if ( colored ) {

				const c = o.userData.bc, col = new Float32Array( nv * 3 );
				for ( let i = 0; i < nv; i ++ ) { col[ i * 3 ] = c.r; col[ i * 3 + 1 ] = c.g; col[ i * 3 + 2 ] = c.b; }
				q.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) );

			}

			M.multiplyMatrices( I, o.matrixWorld );
			q.applyMatrix4( M );
			if ( M.determinant() < 0 ) {

				// a mirrored part: turn its triangles round, or its outside is culled
				for ( const k in q.attributes ) { const a = q.attributes[ k ], s = a.itemSize, arr = a.array; for ( let i = 0; i + 3 * s <= arr.length; i += 3 * s ) for ( let j = 0; j < s; j ++ ) { const t = arr[ i + s + j ]; arr[ i + s + j ] = arr[ i + 2 * s + j ]; arr[ i + 2 * s + j ] = t; } }

			}

			q.clearGroups();
			geos.push( q );
			yield;

		}

		const merged = mergeGeometries( geos, false );
		for ( const q of geos ) q.dispose();
		if ( ! merged ) continue;
		const f = list[ 0 ], m = new THREE.Mesh( merged, colored ? sharedMat( colorSig( f.material ), f.material ) : f.material );
		m.renderOrder = f.renderOrder; m.castShadow = f.castShadow; m.receiveShadow = f.receiveShadow; m.frustumCulled = f.frustumCulled;
		m.layers.mask = f.layers.mask;
		if ( f.userData.sh ) m.userData.sh = f.userData.sh;
		if ( f.userData.dt ) m.userData.detail = true;
		for ( const o of list ) o.parent.remove( o );
		grp.add( m );
		yield;

	}

	return grp;

}
