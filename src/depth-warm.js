// depth-warm.js : the shadow pass's own shader programs, made before a caster needs them.
//
// A caster is drawn into the sun's shadow map with a depth material three.js picks for it, and each variant of it is a program of its own:
// renderer.compile() (the warm-up everything else goes through) never makes them, so each was linked inside a drawn frame, the first time such
// a caster came into the sun's box. On Martin's desktop (RTX 4060, Direct3D) that is 0.3..1.3 s a time: "SP1" in his runs' hitch lists, the
// 1.3 s stop six seconds into Läbi linna in every run, 25 Dec 2026.
//
// What the real card showed (the game run in the Claude app's browser pane on that desktop, 25 Dec 2026, every program made inside a frame
// written down with its parameters), and what the test browser could not:
//   - Casters that cut nothing out share ONE depth material. three.js sets its map and side from each caster, but chooses its program anew only
//     when the KIND of object changes (plain, instanced, instanced with colours, batched, skinned), with whatever map and side are set at that
//     moment. The key also holds whether the geometry has normals. A caster with a cut-out (alphaTest) gets a depth material of its own.
//   - A mesh's customDepthMaterial (the tree cards') is a program too, first linked on the frame its first card casts.
//   - The first two attempts (24 Dec) put specks in the scene and took them out after four shadow maps had been ASKED for. In the menu and
//     behind the loading screen a map that is asked for is not drawn, so on a real start the specks left before one map had seen them:
//     nothing was warmed. The test browser's order of things (the level set in the middle of a drive) hid that.
//
// Now, in two steps:
//   1. AHEAD, OFF THE FRAME. The same programs are asked for through renderer.compileAsync(): specks whose own material is a MeshDepthMaterial
//      set up exactly as three.js sets its shared one for that caster (map, cut-out, the side turned round), compiled while a render target is
//      bound (a program's key holds the output colour space and tone mapping, which follow the target) and with an empty scene as the target
//      scene (the shadow pass draws with no scene: no fog in the key), the real scene's lights handed in beside it. The driver links them on its own
//      thread (KHR_parallel_shader_compile); the shadow pass then finds each by its key and waits for nothing. Checked in the test browser:
//      after step 1 the shadow pass makes no program of its own (scripts/perf/depth-warm.py).
//   2. THE PROOF, IN THE MAP. Only when step 1 is through do specks with ordinary materials go into the scene and are cast into real shadow
//      maps: whatever step 1 did not match is linked there, at a moment the game chose (behind the loading screen at a start).
//   - A speck is one point three times (nothing is drawn) cast by a material that makes the wanted variant; before each stands a speck of
//     another kind, so every speck is a change of kind and three.js takes its program with the speck's own map and side.
//   - Which variants: a seed list (the ones seen on his desktop) plus every variant this device has ever linked, read off the program's key when
//     it is made and kept in localStorage: a variant nobody listed stops the picture once, on one device, and never again.
//   - The specks stay until THREE shadow maps have really been drawn with them (their own onBeforeShadow counts), not asked for. Three: the first
//     map after shadows come on is drawn with the light counts of the frame before, another program than every later map's.
//
//   const dw = new DepthWarm( renderer, scene, camera, store, () => [ [ material, [ kinds ] ] ... ] );   // extras: custom depth materials and the kinds (0..5) of mesh that carry them
//   dw.arm()            a level was set, a drive begins, the extras changed: stand the specks up again (cheap when nothing is new)
//   dw.tick()           every frame: true while the specks stand (ask for the shadow map to be redrawn)
import * as THREE from 'three';

// [ kind, normals, map, cut-out, side ]   kind: 0 mesh, 1 instanced, 2 instanced with colours, 3 batched, 4 batched with colours, 5 skinned
// side: 0 the caster shows its front (the depth pass draws backs), 1 both sides, 2 the caster shows its back
const SEED = [ '0 1 0 0 0', '0 1 0 0 1', '0 1 1 0 0', '0 1 1 0 1', '0 0 1 0 1', '0 0 0 0 1', '0 1 1 1 1', '0 1 1 1 0',
	'1 1 0 0 0', '1 1 0 0 1', '1 1 1 0 0', '1 1 1 0 1', '1 1 1 1 1', '1 1 1 1 0',
	'2 1 0 0 0', '2 1 0 0 1', '2 1 1 0 0', '2 1 1 0 1', '3 1 0 0 0', '3 1 0 0 1', '4 1 0 0 0', '5 1 1 0 0', '5 1 0 0 1' ];
const KEY = 'depthKinds2';

export class DepthWarm {

	constructor( renderer, scene, camera, store, extras ) {

		this.R = renderer; this.scene = scene; this.camera = camera; this.store = store; this.extras = extras || ( () => [] );
		this.rt = new THREE.WebGLRenderTarget( 1, 1 ); this.empty = new THREE.Scene(); this.busy = 0; this.pre = null;
		this.kinds = new Set( SEED ); try { for ( const k of store.get( KEY, [] ) ) if ( /^\d \d \d \d \d$/.test( k ) ) this.kinds.add( k ); } catch { /* private mode */ }
		this.group = null; this.sig = ''; this.drawn = 0; this.left = 0;
		// every depth program this device links is written down: the next start makes it ahead
		const arr = renderer.info.programs, self = this;
		if ( arr ) { const push = arr.push; arr.push = function ( p ) { try { self.seen( p ); } catch { /* never breaks a frame */ } return push.apply( this, arguments ); }; }

	}

	// a program was made: if it is a depth variant nobody listed, list it (three.js 0.187's key: field 7 the map's uv set, 54 and 55 its bits)
	seen( p ) {

		const k = String( p.cacheKey || '' ).split( ',' ); if ( k[ 0 ] !== 'depth' || k.length < 56 ) return;
		const A = + k[ 54 ], B = + k[ 55 ]; if ( ! Number.isFinite( A ) || ! Number.isFinite( B ) ) return;
		const kind = B >> 5 & 1 ? 5 : A >> 18 & 1 ? ( A >> 20 & 1 ? 4 : 3 ) : A & 1 ? ( A >> 1 & 1 ? 2 : 1 ) : 0;
		const d = [ kind, A >> 23 & 1, k[ 7 ] !== 'false' ? 1 : 0, A >> 9 & 1, B >> 11 & 1 ? 1 : B >> 12 & 1 ? 0 : 2 ].join( ' ' );
		if ( this.kinds.has( d ) ) return;
		this.kinds.add( d ); this.fresh = true;
		try { this.store.set( KEY, [ ...this.kinds ].filter( x => ! SEED.includes( x ) ).slice( - 80 ) ); } catch { /* */ }

	}

	build() {

		const g = new THREE.BufferGeometry(); // one point three times
		g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( 9 ), 3 ) ); g.setAttribute( 'normal', new THREE.BufferAttribute( new Float32Array( 9 ), 3 ) ); g.setAttribute( 'uv', new THREE.BufferAttribute( new Float32Array( 6 ), 2 ) );
		const gn = g.clone(); gn.deleteAttribute( 'normal' );
		const skin = q => { const s = q.clone(); s.setAttribute( 'skinIndex', new THREE.BufferAttribute( new Uint16Array( 12 ), 4 ) ); s.setAttribute( 'skinWeight', new THREE.BufferAttribute( new Float32Array( 12 ), 4 ) ); return s; };
		const tex = new THREE.DataTexture( new Uint8Array( [ 255, 255, 255, 255 ] ), 1, 1 ); tex.needsUpdate = true;
		const white = new THREE.Color( 1, 1, 1 ), SIDES = [ THREE.FrontSide, THREE.DoubleSide, THREE.BackSide ];
		const G = new THREE.Group(); G.name = 'depth-warm';
		const mk = ( kind, n, m, material ) => {

			const q = n ? g : gn; let o;
			if ( kind === 5 ) { o = new THREE.SkinnedMesh( skin( q ), material ); const bone = new THREE.Bone(); o.add( bone ); o.bind( new THREE.Skeleton( [ bone ] ) ); }
			else if ( kind >= 3 ) { o = new THREE.BatchedMesh( 1, 3, 0, material ); const id = o.addInstance( o.addGeometry( q ) ); if ( kind === 4 ) o.setColorAt( id, white ); o.perObjectFrustumCulled = false; }
			else if ( kind ) { o = new THREE.InstancedMesh( q, material, 1 ); if ( kind === 2 ) o.setColorAt( 0, white ); }
			else o = new THREE.Mesh( q, material );
			o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; o.userData.sh = 1; o.userData.now = 1; // (sh: main.js tagOne leaves the shadow flags alone)
			return o;

		};
		const P = new THREE.Group(), TURN = [ THREE.BackSide, THREE.DoubleSide, THREE.FrontSide ]; // step 1: the depth materials themselves
		const sepM = new THREE.MeshBasicMaterial(), sepI = new THREE.MeshBasicMaterial();
		const sep = kind => mk( kind ? 0 : 1, 1, 0, kind ? sepM : sepI ); // a speck of another kind before each: every speck is then a change of kind
		for ( const d of this.kinds ) {

			const [ kind, n, m, a, s ] = d.split( ' ' ).map( Number );
			const mat = new THREE.MeshBasicMaterial( { side: SIDES[ s ] || THREE.FrontSide } ); if ( m ) mat.map = tex; if ( a ) mat.alphaTest = 0.5;
			try { const o = mk( kind, n, m, mat ); G.add( sep( kind ), o ); } catch { /* a kind this three.js cannot make: leave it */ }
			try { const dm = new THREE.MeshDepthMaterial( { side: TURN[ s ] || THREE.BackSide } ); if ( m ) dm.map = tex; if ( a ) dm.alphaTest = 0.5; P.add( mk( kind, n, m, dm ) ); } catch { /* */ }

		}
		// custom depth materials (the tree cards'): each on a speck of the kind that carries it in the game
		// (three.js sets a custom depth material's side from its caster's too, and the key holds whether the geometry has normals: every
		// combination of the kinds named, normals or none, the three sides. A dozen small programs, compiled on the driver's thread.)
		for ( const [ depth, kinds ] of this.extras() ) if ( depth ) for ( const kind of kinds ) for ( const n of [ 1, 0 ] ) for ( let sd = 0; sd < 3; sd ++ ) {

			try {

				const o = mk( kind, n, 0, new THREE.MeshBasicMaterial( { side: SIDES[ sd ] } ) ); o.customDepthMaterial = depth; G.add( sep( kind ), o );
				const c = depth.clone(); c.side = TURN[ sd ]; P.add( mk( kind, n, 0, c ) );

			} catch { /* */ }

		}
		// step 1 is compiled as the shadow pass draws: with no scene (no fog, no environment), under the real scene's lights
		P.traverseVisible = fn => this.scene.traverseVisible( o => { if ( o.isLight ) fn( o ); } );
		this.pre = P;
		const last = sep( 1 ); last.onBeforeShadow = () => { this.drawnNow = true; }; G.add( last );
		return G;

	}

	// what the specks are made from: a change means they are built anew
	signature() { return this.kinds.size + ':' + this.extras().map( e => e[ 0 ] ? e[ 0 ].uuid : '' ).join( ',' ); }

	arm() {

		this.off = false;
		const sig = this.signature();
		if ( ! this.group || sig !== this.sig ) { if ( this.group && this.group.parent ) this.scene.remove( this.group ); this.group = this.build(); this.sig = sig; }
		this.left = 3; this.drawnNow = false; this.fresh = false;
		if ( this.group.parent ) return; // (standing already: three more maps)
		// step 1, then the specks go in. A newer arm() while this one waits takes over (busy counts them).
		const R = this.R, id = ++ this.busy, was = R.getRenderTarget();
		let a = null, b = null;
		try {

			R.setRenderTarget( this.rt ); a = R.compileAsync( this.pre, this.camera, this.empty ); // (the key is read here, with the target bound)
			R.setRenderTarget( was ); b = R.compileAsync( this.group, this.camera, this.scene );   // the specks' own materials, for the scene's pass

		} catch { R.setRenderTarget( was ); }
		const go = () => { if ( id === this.busy && this.left > 0 && ! this.group.parent && ! this.off ) this.scene.add( this.group ); };
		Promise.race( [ Promise.all( [ a, b ] ), new Promise( r => setTimeout( r, 4000 ) ) ] ).then( go, go );

	}

	rest() { this.off = true; this.busy ++; if ( this.group && this.group.parent ) this.scene.remove( this.group ); }

	// every frame, before the scene is drawn: counts the maps really drawn with the specks in, takes them out after three
	tick() {

		if ( this.off ) return false;
		const waiting = this.left > 0 && this.group && ! this.group.parent; // step 1 is still compiling
		if ( ! waiting && ( this.fresh || ( this.group && this.signature() !== this.sig ) ) && ! ( this.group && this.group.parent ) ) { this.arm(); return false; } // a variant was learnt, or the tree cards' material has come
		if ( ! this.group || ! this.group.parent ) return false;
		if ( this.drawnNow ) { this.drawnNow = false; if ( -- this.left <= 0 ) { this.scene.remove( this.group ); return false; } }
		return true;

	}

}
