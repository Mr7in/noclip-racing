import { CARS } from '../scripts/models/parked/cars.mjs';
import { pitAt, clearAt as pitClear } from './pits.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { nextIdle } from './idle.js';
import { stagger } from './reveal.js';
import { ORIGIN_E, ORIGIN_N } from './world.js';

// The everyday parked cars: fifty designs of our own (scripts/models/parked/cars.mjs: kinds, sizes, ages, how common each is), no maker's
// car and no badge, built as clean low-poly skins (some 2 300 triangles near, 1 100 far) -> public/models/parked.glb.
// All cars share one BatchedMesh: one draw call, per-car frustum culling, near/far detail swapped by distance.
// COLOR_0.a says what a face is: 1 body paint (takes the per-car colour), 0.5 glass, 0.25 lamps and bright metal, 0 matt.
// A car stands in a marked stall and nowhere else (Martin, 26 Dec 2026: "autod pargivad alati õigesti"): in the middle between its lines,
// straight, and only where it fits. The stalls are c.park: the map's parking plan and the street-side bays (src/bay-rows.js).

// paint colours (linear RGB) and how common they are
const PAINTS = [
	[ [ 0.30, 0.31, 0.33 ], 20 ], // silver
	[ [ 0.012, 0.012, 0.014 ], 20 ], // black
	[ [ 0.13, 0.135, 0.14 ], 15 ], // dark grey
	[ [ 0.015, 0.03, 0.10 ], 12 ], // dark blue
	[ [ 0.62, 0.62, 0.61 ], 10 ], // white
	[ [ 0.38, 0.02, 0.02 ], 8 ], // red
	[ [ 0.01, 0.06, 0.03 ], 5 ], // dark green
	[ [ 0.35, 0.29, 0.20 ], 4 ], // champagne
	[ [ 0.10, 0.20, 0.36 ], 3 ], // light blue
	[ [ 0.13, 0.01, 0.025 ], 3 ], // bordeaux
];

// the soft patch at the foot of street furniture: [ across, along ] in metres by prop type (props.js): lamp, signal, shelter,
// speed camera, bench, bin, the signs on posts. Fences and hedges get none.
const PROP_FOOT = { 1: [ 0.75, 0.75 ], 2: [ 0.8, 0.8 ], 3: [ 4.6, 2.3 ], 4: [ 0.7, 0.7 ], 5: [ 2.1, 0.9 ], 6: [ 0.75, 0.75 ], 7: [ 0.55, 0.55 ], 8: [ 0.55, 0.55 ], 13: [ 0.55, 0.55 ] };
for ( let t = 23; t <= 31; t ++ ) PROP_FOOT[ t ] = [ 0.55, 0.55 ];
const PROP_SHADE = 1400; // room for that many patches beside the cars'
function pick( table, r ) {

	let sum = 0; for ( const [ , w ] of table ) sum += w;
	let x = r * sum;
	for ( const [ v, w ] of table ) { if ( ( x -= w ) < 0 ) return v; }
	return table[ table.length - 1 ][ 0 ];

}

function hash( x, z, s ) {

	const h = Math.sin( x * 12.9898 + z * 78.233 + s * 37.719 ) * 43758.5453;
	return h - Math.floor( h );

}

// every part through crease-worker.js; resolves with them all
async function creaseAll( parts ) {

	let w = null;
	try { w = new Worker( new URL( './crease-worker.js', import.meta.url ), { type: 'module' } ); } catch { /* no module workers */ }
	if ( w ) {

		const got = await new Promise( res => {

			const out = [], give = v => { clearTimeout( late ); w.terminate(); res( v ); }, late = setTimeout( () => give( null ), 20000 );
			w.onerror = () => give( null );
			w.onmessage = e => { if ( e.data.err ) return give( null ); out.push( e.data ); if ( out.length === parts.length ) give( out ); };
			for ( const p of parts ) w.postMessage( p );

		} );
		if ( got ) return got;

	}

	const { crease } = await import( './crease-worker.js' ), out = [];
	for ( const p of parts ) { await nextIdle(); out.push( crease( p ) ); }
	return out;

}

// vertex colours as they are; the per-car colour on paint (COLOR_0.a, see the top)
export function paintMaterial( env ) {

	const m = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.78, metalness: 0, envMap: env || null, envMapIntensity: 0.85 } );
	m.onBeforeCompile = s => {

		s.vertexShader = s.vertexShader.replace( '#include <common>', '#include <common>\nvarying vec3 vKind;' ).replace( '#include <color_vertex>', `
			vKind = vec3( step( 0.75, color.a ), step( 0.38, color.a ) * step( color.a, 0.75 ), step( 0.12, color.a ) * step( color.a, 0.38 ) );
			vColor = vec4( color.rgb, 1.0 );
			#ifdef USE_BATCHING_COLOR
				vColor.rgb = mix( color.rgb, getBatchingColor( getIndirectIndex( gl_DrawID ) ).rgb, vKind.x );
			#endif
			#ifdef USE_INSTANCING_COLOR
				vColor.rgb = mix( color.rgb, instanceColor.rgb, vKind.x );
			#endif
				` );
		// paint is glossy like lacquer, windows shine like glass, lamps a little; tyres and plastic stay matt
		s.fragmentShader = s.fragmentShader
			.replace( '#include <common>', '#include <common>\nvarying vec3 vKind;' )
			.replace( '#include <color_fragment>', `#include <color_fragment>
				diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.2, 0.25 ), vKind.y * 0.6 );` )
			.replace( '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
				roughnessFactor = mix( mix( mix( roughnessFactor, 0.24, vKind.x ), 0.06, vKind.y ), 0.2, vKind.z );` )
			.replace( '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
				metalnessFactor = mix( mix( metalnessFactor, 0.45, vKind.x ), 0.9, vKind.y );` );

	};
	m.customProgramCacheKey = () => 'parked-paint4';
	return m;

}

export class ParkedCars {

	constructor( roads ) {

		this.roads = roads;
		this.world = roads.world;
		this.mesh = null;
		this.phone = false;
		this.drawR = Infinity; // cars further than this are not drawn (main.js applyDetail, tier knob parkR)
		this.clear = null; // { x, z }: keep this spot free (the player's car)
		this.keepOut = null; // ( x, z ) => true where no parked car may stand (main.js: the bus depot's course and its buses)
		this.t = 0;

	}

	async load( url = './models/parked.glb' ) {

		const loader = new GLTFLoader();
		loader.setMeshoptDecoder( MeshoptDecoder );
		const gltf = await loader.loadAsync( url );
		const geo = {}, parts = [];
		gltf.scene.updateMatrixWorld( true );
		gltf.scene.traverse( o => {

			if ( ! o.isMesh ) return;
			const name = ( o.parent && o.parent.name.startsWith( 'car_' ) ? o.parent.name : o.name ).replace( /^car_/, '' );
			// (meshopt quantizes and interleaves: the worker reads the plain numbers out)
			const raw = ( k, n ) => { const a = o.geometry.getAttribute( k ), d = a.data; return { a: d ? d.array : a.array, s: d ? d.stride : a.itemSize, o: d ? a.offset : 0, n: a.normalized, c: a.count, k: n }; };
			parts.push( { name, pos: raw( 'position', 3 ), col: raw( 'color', 4 ), index: o.geometry.index.array, m: o.matrixWorld.toArray() } );

		} );
		// smooth normals with hard creases, in a worker (crease-worker.js); without one, a model at a time between the frames
		for ( const r of await creaseAll( parts ) ) {

			const g = new THREE.BufferGeometry();
			for ( const k in r.attrs ) g.setAttribute( k, new THREE.BufferAttribute( r.attrs[ k ].a, r.attrs[ k ].k ) );
			g.setIndex( new THREE.BufferAttribute( r.index, 1 ) );
			geo[ r.name ] = g;

		}

		this.models = CARS.filter( c => geo[ c[ 0 ] ] && geo[ c[ 0 ] + '_lo' ] ).map( c => ( { id: c[ 0 ], hi: geo[ c[ 0 ] ], lo: geo[ c[ 0 ] + '_lo' ], len: c[ 3 ], wid: c[ 4 ], high: c[ 5 ], share: c[ 7 ] } ) );
		this.tables = new Map(); // stall size -> the models that fit in it
		let nv = 0, ni = 0;
		for ( const g of Object.values( geo ) ) { nv += g.getAttribute( 'position' ).count; ni += g.index.count; }
		const max = this.phone ? 200 : 1100;
		const mesh = new THREE.BatchedMesh( max, nv, ni, paintMaterial( this.roads.env ) );
		mesh.perObjectFrustumCulled = true;
		mesh.frustumCulled = false; // cars come and go with the chunks: cull per car instead
		mesh.castShadow = ! this.phone;
		mesh.receiveShadow = true;
		for ( const m of this.models ) { await nextIdle(); m.hiId = mesh.addGeometry( m.hi ); m.loId = mesh.addGeometry( m.lo ); m.hi.dispose(); m.lo.dispose(); }
		this.mesh = mesh;
		stagger( mesh ); // (its program is made off the frame: it was linked on a drawn frame 15 s into the first drive, 120 ms on Martin's desktop)
		this.roads.group.add( mesh );
		// a soft dark patch under every car ties it to the ground
		const cv = document.createElement( 'canvas' ); cv.width = cv.height = 64;
		const cx = cv.getContext( '2d' ), gr = cx.createRadialGradient( 32, 32, 6, 32, 32, 31 );
		gr.addColorStop( 0, 'rgba(0,0,0,0.62)' ); gr.addColorStop( 0.6, 'rgba(0,0,0,0.4)' ); gr.addColorStop( 1, 'rgba(0,0,0,0)' );
		cx.fillStyle = gr; cx.fillRect( 0, 0, 64, 64 );
		const sh = new THREE.InstancedMesh( new THREE.PlaneGeometry( 2.5, 5.4 ).rotateX( - Math.PI / 2 ), new THREE.MeshBasicMaterial( { map: new THREE.CanvasTexture( cv ), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 4, polygonOffsetUnits: - 12 } ), max + PROP_SHADE );
		sh.count = 0; sh.frustumCulled = false; sh.renderOrder = 6; sh.userData.sh = 1;
		this.shadows = sh;
		stagger( sh );
		this.roads.group.add( sh );
		// the chunks already standing, between the frames (a chunk built meanwhile has filled its own: c.cars)
		for ( const c of [ ...this.roads.chunks.values() ] ) if ( c.group && c.alive ) {

			let t = 0;
			for ( const _ of this.fillSteps( c ) ) { if ( ! c.alive ) break; if ( performance.now() - t > 3 ) { await nextIdle(); t = performance.now(); } }

		}

	}

	// the models that fit a stall this long and this wide (metres, lines' middles), with their shares; [] when none does
	fits( long, wide ) {

		const key = Math.round( long * 10 ) + '_' + Math.round( wide * 20 );
		let t = this.tables.get( key );
		if ( ! t ) this.tables.set( key, t = this.models.filter( m => m.len <= long && m.wid <= wide ).map( m => [ m, m.share ] ) );
		return t;

	}

	// cars for one chunk's stalls, once the models are in
	fill( c ) { for ( const _ of this.fillSteps( c ) ) { /* all at once */ } }

	// the same in steps: the road builder runs it a little per frame (a big car park is several milliseconds of work)
	*fillSteps( c ) {

		if ( ! this.mesh || c.cars || ! c.data ) return;
		c.cars = [];
		const W = this.world, mesh = this.mesh;
		const cap = this.phone ? 25 : 110;
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qt = new THREE.Quaternion(), pos = new THREE.Vector3(), col = new THREE.Color(), probe = new THREE.Vector3(), up = new THREE.Vector3();
		const Y = new THREE.Vector3( 0, 1, 0 ), ONE = new THREE.Vector3( 1, 1, 1 );
		let seen = 0;
		// cars a place asks for by hand, in no car park: the audience round the Open Air Museum's swing (src/kiik.js). [ x, z, yaw, model id (or its place in the list), paint, height if not on the ground (Järve's car park, src/jarve.js) ]
		for ( const [ x, z, yaw, id, paint, at ] of this.extra || [] ) if ( x + 542000 >= c.e0 && x + 542000 < c.e0 + 250 && 6589000 - z >= c.n0 && 6589000 - z < c.n0 + 250 && mesh.instanceCount < mesh.maxInstanceCount ) {

			const model = typeof id === 'number' ? this.models[ id % this.models.length ] : this.models.find( m => m.id === id ); if ( ! model ) { console.warn( 'parked: no such car', id ); continue; }
			const y = at ?? W.height( x, z ), fx = Math.sin( yaw ), fz = Math.cos( yaw ), k = mesh.addInstance( model.loId );
			for ( const s of [ - 1, - 0.34, 0.34, 1 ].map( v => v * ( model.len / 2 - 0.42 ) ) ) c.props.push( { type: - 1, solid: true, x: x + fx * s, z: z + fz * s, y, h: model.high, r: 0.42, fallen: false, fell() {} } );
			mesh.setMatrixAt( k, m4.compose( pos.set( x, y + 0.02, z ), q.setFromAxisAngle( Y, yaw ), ONE ) ); mesh.setColorAt( k, col.setRGB( ...PAINTS[ paint % PAINTS.length ][ 0 ] ) );
			c.cars.push( { id: k, model, x, z, y, yaw, hi: false } ); this.dirty = true;

		}
		const stalls = [];
		for ( const R of c.park || [] ) {

			const x0 = R[ 0 ] / 100, z0 = R[ 1 ] / 100, px = R[ 2 ] / 100, pz = R[ 3 ] / 100, dx = R[ 4 ] / 100, dz = R[ 5 ] / 100, along = R[ 7 ] & 2, lines = R[ 7 ] & 1;
			const fill = 0.22 + 0.5 * ( ( R[ 7 ] >> 4 ) & 15 ) / 15, pl = Math.hypot( px, pz ) || 1, dl = Math.hypot( dx, dz ) || 1, area = Math.abs( px * dz - pz * dx );
			// along a kerb the kerb is on the car's right (the row's depth runs from the kerb to the lane)
			const yaw = along ? Math.atan2( px, pz ) + ( pz * dx - px * dz < 0 ? Math.PI : 0 ) : Math.atan2( dx, dz );
			const table = lines ? along ? this.fits( pl - 0.5, area / pl + 0.1 ) : this.fits( dl + 0.2, area / dl - 0.4 ) : [];
			for ( let k = 0; k < R[ 6 ]; k ++ ) stalls.push( [ x0 + px * ( k + 0.5 ) + dx / 2, z0 + pz * ( k + 0.5 ) + dz / 2, yaw, fill, along, table ] );

		}

		c.stalls = stalls;
		// visited in a random order, so the cars are spread over the lot when the cap is reached
		const order = stalls.map( ( s, i ) => i ).sort( ( a, b ) => hash( stalls[ a ][ 0 ], stalls[ a ][ 1 ], 9 ) - hash( stalls[ b ][ 0 ], stalls[ b ][ 1 ], 9 ) );
		for ( const i of order ) {

			if ( ( ++ seen & 7 ) === 0 ) { yield; if ( ! c.alive || ! c.cars ) return; }
			if ( c.cars.length >= cap || mesh.instanceCount >= mesh.maxInstanceCount ) break;
			const [ x, z, yaw0, fill, along, table ] = stalls[ i ];
			const hero = this.heroAt && this.heroAt( x, z ); // a stall kept for one of the game's own cars
			if ( ! hero && ( ! table.length || hash( x, z, 2 ) > fill ) ) continue;
			if ( ! hero && this.offLane( c, x, z ) !== 0 ) continue; // a stall mapped on a street's lane
			if ( this.skip && this.skip( [ x, z, x + 1, z, x, z + 1 ] ) ) continue;
			if ( this.clear && Math.hypot( x - this.clear.x, z - this.clear.z ) < 10 ) continue;
			if ( this.keepOut && this.keepOut( x, z ) ) continue;
			const y = W.height( x, z );
			if ( ! hero && ( W.treesNear( x, z, 1.5 ).length || W.closest( probe.set( x, y + 1, z ), 1.7 ) ) ) continue; // trees, posts, walls
			// nose in, now and then backed in; along a kerb all one way. Straight, give or take half a degree
			const yaw = yaw0 + ( ! along && hash( x, z, 4 ) < 0.25 ? Math.PI : 0 ) + ( hash( x, z, 5 ) - 0.5 ) * 0.018;
			const fx = Math.sin( yaw ), fz = Math.cos( yaw ), model = pick( table.length ? table : [ [ this.models[ 0 ], 1 ] ], hash( x, z, 3 ) );
			const reach = model.len / 2 - 0.42;
			for ( const s of [ - 1, - 0.34, 0.34, 1 ] ) c.props.push( { type: - 1, solid: true, x: x + fx * s * reach, z: z + fz * s * reach, y, h: model.high, r: 0.42, fallen: false, fell() {} } );
			// one of the game's own cars instead of an everyday one (src/citycars.js builds it when the player is near)
			if ( this.special && this.special( c, x, z, y, yaw, hero ) ) continue;
			// on a slope the car leans with it: all four wheels on the ground
			const gf = ( W.height( x + fx * 1.3, z + fz * 1.3 ) - W.height( x - fx * 1.3, z - fz * 1.3 ) ) / 2.6, gs = ( W.height( x + fz * 0.8, z - fx * 0.8 ) - W.height( x - fz * 0.8, z + fx * 0.8 ) ) / 1.6;
			q.setFromAxisAngle( Y, yaw );
			if ( Math.abs( gf ) < 0.16 && Math.abs( gs ) < 0.16 ) q.premultiply( qt.setFromUnitVectors( Y, up.set( - gf * fx - gs * fz, 1, - gf * fz + gs * fx ).normalize() ) );
			const id = mesh.addInstance( model.loId );
			mesh.setMatrixAt( id, m4.compose( pos.set( x, y + 0.02, z ), q, ONE ) );
			mesh.setColorAt( id, col.setRGB( ...pick( PAINTS, hash( x, z, 6 ) ) ) );
			c.cars.push( { id, model, x, z, y, yaw, hi: false } );
			this.dirty = true;

		}

	}

	// how far ( x, z ) must move to stand clear of the lanes of a street: 0 = clear, [ dx, dz ] = the way out, null = no room
	// (Martin, 13 Dec 2026: "cars park in the middle of the road": OSM's street-side parking strips lie on the carriageway the game
	// draws, so a parked car took a whole lane of a 7 m street. Nothing stands in a lane: kind 1 / 2 streets with 0.75 m to spare,
	// service ways only when the car's middle is on them.)
	offLane( c, x, z ) {

		if ( pitAt( x, z, 2 ) || pitClear( x, z ) ) return null; // nor on a sunk garage ramp, or half over its edge

		let worst = 0, ox = 0, oz = 0;
		for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) {

			const n = i || j ? this.roads.chunks.get( ( c.kx + i ) + '_' + ( c.ky + j ) ) : c;
			if ( ! n || ! n.data ) continue;
			if ( ( i || j ) && ( Math.abs( x + ORIGIN_E - n.e0 - 125 ) > 137 || Math.abs( ORIGIN_N - z - n.n0 - 125 ) > 137 ) ) continue; // (neighbours only near their edge)
			let L = n.laneSegs;
			if ( ! L ) {

				L = n.laneSegs = [];
				for ( const w of n.data.w || [] ) {

					if ( w[ 0 ] > 3 || w[ 4 ] || w[ 6 ] || ! w[ 7 ] ) continue;
					const f = w[ 7 ], need = w[ 0 ] === 3 ? w[ 1 ] / 2 - 0.4 : w[ 1 ] / 2 + 0.75;
					for ( let k = 0; k + 3 < f.length; k += 2 ) L.push( f[ k ], f[ k + 1 ], f[ k + 2 ] - f[ k ], f[ k + 3 ] - f[ k + 1 ], need );

				}

			}

			for ( let k = 0; k < L.length; k += 5 ) {

				const ax = L[ k ], az = L[ k + 1 ], dx = L[ k + 2 ], dz = L[ k + 3 ], l2 = dx * dx + dz * dz;
				const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
				const ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.hypot( ex, ez );
				if ( L[ k + 4 ] - d > worst ) { worst = L[ k + 4 ] - d; ox = d > 0.05 ? ex / d : 0; oz = d > 0.05 ? ez / d : 0; }

			}

		}

		if ( worst <= 0 ) return 0;
		if ( worst > 1.2 || ( ! ox && ! oz ) ) return null;
		const nx = x + ox * ( worst + 0.05 ), nz = z + oz * ( worst + 0.05 );
		if ( this.roads.raised( nx, nz ) || ! this.roads.surface( nx, nz ) ) return null; // not up onto a pavement or a lawn
		return [ ox * ( worst + 0.05 ), oz * ( worst + 0.05 ) ];

	}

	drop( c ) {

		if ( ! c.cars || ! this.mesh ) return;
		for ( const car of c.cars ) this.mesh.deleteInstance( car.id );
		c.cars = null; c.stalls = null;
		if ( this.dropped ) this.dropped( c );
		this.dirty = true;

	}

	// near cars get the detailed model
	update( dt, x, z ) {

		if ( ! this.mesh || ( this.t -= dt ) > 0 ) return;
		this.t = 0.4;
		// the furniture's shade follows the chunks that are built (and a post knocked down loses its patch: roads.fell)
		{ let sig = 0; for ( const c of this.roads.chunks.values() ) if ( c.props && c.group ) sig += c.props.length + 1; if ( sig !== this.propSig ) { this.propSig = sig; this.dirty = true; } this.at = { x, z }; }
		if ( this.dirty && this.shadows ) {

			this.dirty = false;
			const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), Y = new THREE.Vector3( 0, 1, 0 ), F = new THREE.Vector3( 1, 1, 1 );
			let n = 0;
			for ( const c of this.roads.chunks.values() ) for ( const car of c.cars || [] ) { if ( n >= this.shadows.instanceMatrix.count ) break; if ( car.vis === false ) continue; this.shadows.setMatrixAt( n ++, m4.compose( p.set( car.x, car.y + 0.09, car.z ), q.setFromAxisAngle( Y, car.yaw ), F.set( car.model.wid / 1.76, 1, car.model.len / 4.6 ) ) ); }
			// contact shade for the street furniture (12 Dec 2026): the same soft patch, small, at the foot of every lamp post,
			// signal, sign, bin and bench and under every bus shelter, nearest chunks first. No draw call of its own; on the
			// light tiers, where furniture casts no shadow, it is all that ties a post to the pavement.
			if ( this.at ) {

				const W = this.world, S = new THREE.Vector3(), cs = [ ...this.roads.chunks.values() ].filter( c => c.props && c.props.length && c.group );
				const d2 = c => ( c.e0 + 125 - ORIGIN_E - this.at.x ) ** 2 + ( ORIGIN_N - c.n0 - 125 - this.at.z ) ** 2;
				cs.sort( ( a, b ) => d2( a ) - d2( b ) );
				out: for ( const c of cs ) for ( const pr of c.props ) {

					const f = PROP_FOOT[ pr.type ];
					if ( ! f || pr.fallen ) continue;
					if ( n >= this.shadows.instanceMatrix.count ) break out;
					this.shadows.setMatrixAt( n ++, m4.compose( p.set( pr.x, W.ground( pr.x, pr.z, pr.y + 1 ) + 0.03, pr.z ), q.setFromAxisAngle( Y, pr.yaw || 0 ), S.set( f[ 0 ] / 2.5, 1, f[ 1 ] / 5.4 ) ) );

				}

			}

			this.shadows.count = n; this.shadows.instanceMatrix.needsUpdate = true;

		}

		const near = ( this.phone ? 18 : 60 ) ** 2, far = this.drawR * this.drawR;
		for ( const c of this.roads.chunks.values() ) for ( const car of c.cars || [] ) {

			const d2 = ( car.x - x ) ** 2 + ( car.z - z ) ** 2;
			// the light tiers draw the parked cars near the car only (Mini 14 Dec 2026: 143 k triangles of a 724 k frame)
			const vis = d2 < far;
			if ( vis !== car.vis ) { car.vis = vis; this.mesh.setVisibleAt( car.id, vis ); this.dirty = true; }
			const hi = d2 < near;
			if ( hi !== car.hi ) { car.hi = hi; this.mesh.setGeometryIdAt( car.id, hi ? car.model.hiId : car.model.loId ); }

		}

	}

}
