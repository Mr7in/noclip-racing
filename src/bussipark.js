import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { coneGeometry } from './airport.js';
import { buildVigur, kickAt, kickH, corridor } from './vigur.js';
import DATA from './bussipark-data.json';
import { COURSE, coursePath, keepBus, WASH, w, bussiparkTracks } from './bussipark-course.js';
import { staggerAdds } from './reveal.js';
export { bussiparkClear } from './bussipark-rules.js';

// TLT's bus depot at Kadaka tee 62a (Martin, 18 Dec 2026; scope: project doc claude/bussipargi-vigursoit-skoop.md):
//   - the seven green-roofed canopies of the yard and the buses parked at them, read off the April 2023 orthophoto
//     (scripts/bussipark/trace.py -> bussipark-data.json). One bus model (public/models/bus_tlt.glb, scripts/models/build-bus.mjs:
//     karpworkz' MAN Lion's City in TLT's white and turquoise), drawn instanced at two levels of detail; every bus is solid.
//   - the wash hall on the railway side: the map's own block is cut away whole (CUTS) and built here with its two
//     drive-through lanes open, the aprons at both ends, gantries and brushes inside.
//   - "Bussipargi vigursõit" (bussipark-course.js): buses to jump over on trailers tipped up as ramps, a bus to circle, two to
//     drive an eight round, the wash to drive through. The photo's buses that stand in the course's lanes are left out.
// Physics hooks wrap world.ground / treesNear / closest like vanasadam.js.

export { bussiparkTracks };
const CENTRE = new THREE.Vector2( - 4570, 2990 ), BUILD_R = 650, SHOW_R = 1300;
const HI_R = 60, HI_N = 6; // buses drawn as the full model: the nearest few
const BUS = { len: 11.98, w: 2.55, h: 3.25 };
const TURQ = 0x18b2a3, GREEN = 0x3f9a6c, STEEL = 0x8c9196, DARK = 0x2c2e31, WALL = 0xb7babd, YELLOW = 0xf2c014;

// the map's wash building, all of it: two convex prisms (its low south-west end is narrower, and a shed beside it stays).
// Prisms, not boxes: world.js closes a box cut with a ceiling and side walls (they stood in the hall as two long slabs).
const WU = WASH.u;
const prism = ( a0, a1, c0, c1 ) => [ 'P', 1000, ...[ [ a0, c0 ], [ a1, c0 ], [ a1, c1 ], [ a0, c1 ] ].flatMap( ( [ a, c ] ) => w( a, c ) ).map( v => + v.toFixed( 2 ) ) ];
export const CUTS = [ prism( - 9, 66, - 4, 52 ), prism( - 18, - 9, - 4, 11 ) ];
// the map's own two covered lanes through that building (OSM: one through the hall at c 15, one through the wing at c 39):
// their passage boxes go, or world.js leaves each one's ceiling and side walls standing in the new hall
export const dropPassage = b => { if ( b[ 0 ] === 'P' ) return false; const dx = b[ 0 ] - WASH.o[ 0 ], dz = b[ 1 ] - WASH.o[ 1 ], a = dx * WU[ 0 ] + dz * WU[ 1 ], c = dx * WASH.n[ 0 ] + dz * WASH.n[ 1 ]; return a > - 20 && a < 70 && c > - 6 && c < 54; };

// no parked car of the map on the course, nor inside a bus
let outFn = null, outBuses = null;
export function bussiparkKeepOut( x, z ) {

	if ( Math.abs( x - CENTRE.x ) > 330 || Math.abs( z - CENTRE.y ) > 290 ) return false;
	if ( ( outFn || ( outFn = corridor( [ coursePath() ], 8.5 ) ) )( x, z ) ) return true;
	for ( const b of ( outBuses || ( outBuses = allBuses() ) ) ) if ( Math.hypot( b[ 0 ] - x, b[ 1 ] - z ) < 8 ) return true;
	return false;

}

// every bus of the yard: the course's own, then the photo's that are clear of the lanes, of the wash and of each other
function allBuses() {

	const out = COURSE.buses.map( b => b.slice() );
	for ( const b of DATA.buses ) {

		if ( ! keepBus( b[ 0 ], b[ 1 ], b[ 2 ], b[ 3 ] ) ) continue;
		const dx = b[ 0 ] - WASH.o[ 0 ], dz = b[ 1 ] - WASH.o[ 1 ], a = dx * WU[ 0 ] + dz * WU[ 1 ], c = dx * WASH.n[ 0 ] + dz * WASH.n[ 1 ];
		if ( a > WASH.ap0 - 8 && a < WASH.ap1 + 8 && c > - 4 && c < 24 ) continue;
		if ( out.some( o => Math.hypot( o[ 0 ] - b[ 0 ], o[ 1 ] - b[ 1 ] ) < 3.2 ) ) continue;
		out.push( b.slice() );

	}

	return out;

}

function canvasTex( wd, h, draw ) {

	const c = document.createElement( 'canvas' ); c.width = wd; c.height = h;
	draw( c.getContext( '2d' ), wd, h );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return t;

}

const col = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; };
function tint( g, hex ) {

	const n = ( g.index ? g.toNonIndexed() : g ), k = n.attributes.position.count, c = col( hex ), a = new Float32Array( k * 3 );
	for ( let i = 0; i < k; i ++ ) a.set( c, i * 3 );
	n.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) );
	n.deleteAttribute( 'uv' );
	return n;

}

const ONE = new THREE.Vector3( 1, 1, 1 );

export class Bussipark {

	// what is this yard's own (src/trollipark.js is built on this class with a course and a yard of its own)
	get D() { return COURSE; }
	get C() { return CENTRE; }
	path() { return coursePath(); }
	busList() { return allBuses(); }
	corners() { return [ [ - 4700, 3020 ], [ - 4560, 2940 ], [ - 4440, 2870 ], [ - 4520, 3150 ], [ - 4640, 2920 ] ]; }
	inWash( x, z ) { const dx = x - WASH.o[ 0 ], dz = z - WASH.o[ 1 ], a = dx * WU[ 0 ] + dz * WU[ 1 ]; return a > - 1 && a < WASH.len + 1 && Math.abs( dx * WASH.n[ 0 ] + dz * WASH.n[ 1 ] - 10 ) < 10; }
	buildYard() { this.buildCanopies(); this.buildWash(); this.buildRamps(); this.buildCourse(); this.busSolids(); this.loadBuses(); }
	words( D, K, word, toe ) { return [ word( 'SLAALOM', ...D.slalom[ 0 ], 24 ), word( 'HÜPE', ...toe( K[ 0 ] ), 14 ), word( '360°', ...D.posts.x1, 26 ), word( 'PESULA', ...w( - 34, WASH.lanes[ 1 ] ), 0 ),
		word( 'HÜPE', ...toe( K[ 1 ] ), 14 ), word( 'SÕÕRIK', - 4447, 2851, 4 ), word( 'FINAAL', ...toe( K[ 2 ] ), 16 ) ]; }

	constructor( world, scene ) {

		this.world = world;
		this.group = staggerAdds( new THREE.Group() );
		this.group.visible = false;
		scene.add( this.group );
		this.state = 0;
		this.cones = []; this.flying = []; this.coneBox = [ 0, 0, - 1, - 1 ];
		this.vehicle = null; this.onCone = null;
		this.posts = [];
		this.solids = []; // [ bounds tree, box ]: buses, canopy posts and roofs, the wash hall's walls
		this.buses = this.busList();
		this.lodT = 0; this.hiSet = '';
		this.hook();

	}

	// the yard's height: what the buses, the cones and the paint stand on (the ramps not counted)
	y0( x, z ) { return this.world.ground( x, z, 1e4 ) - ( kickAt( this.D.kickers, x, z ) || 0 ); }
	hY( x, z ) { return this.world.ground( x, z, 1e4 ); }

	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), treesNear = W.treesNear.bind( W ), closest = W.closest.bind( W );
		const near = ( x, z ) => Math.abs( x - me.C.x ) < 320 && Math.abs( z - me.C.y ) < 280;
		W.ground = ( x, z, yRef ) => {

			const g = ground( x, z, yRef );
			if ( ! near( x, z ) ) return g;
			const k = kickAt( me.D.kickers, x, z ); // the trailers stand on the yard
			return k === null ? g : g + k;

		};

		W.treesNear = ( x, z, r, out = [] ) => {

			treesNear( x, z, r, out );
			if ( me.courseDone && x > me.coneBox[ 0 ] - r && x < me.coneBox[ 2 ] + r && z > me.coneBox[ 1 ] - r && z < me.coneBox[ 3 ] + r ) {

				for ( const c of me.cones ) if ( ! c.down && Math.abs( c.x - x ) < r && Math.abs( c.z - z ) < r ) out.push( c );
				for ( const c of me.posts ) if ( Math.abs( c.x - x ) < r + c.r && Math.abs( c.z - z ) < r + c.r ) out.push( c );

			}

			return out;

		};

		const tmp = {}, tp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( ! near( p.x, p.z ) ) return best;
			for ( const [ bvh, box ] of me.solids ) {

				if ( box.distanceToPoint( p ) > ( best ? best.distance : maxD ) ) continue;
				const h = bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( h.point ).clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			return best;

		};

	}

	// something the car hits: geometries (positions only) -> a bounds tree
	addSolid( geos ) {

		if ( ! geos.length ) return;
		const sg = mergeGeometries( geos.map( g => { const n = g.index ? g.toNonIndexed() : g.clone(); for ( const k of Object.keys( n.attributes ) ) if ( k !== 'position' ) n.deleteAttribute( k ); return n; } ) );
		const bvh = new MeshBVH( sg ); sg.boundsTree = bvh;
		sg.computeBoundingBox();
		this.solids.push( [ bvh, sg.boundingBox.clone().expandByScalar( 1 ) ] );

	}

	pending( x, z ) { return this.state !== 2 && Math.hypot( x - this.C.x, z - this.C.y ) < 330; }

	update( dt, x, z ) {

		const d = Math.hypot( x - this.C.x, z - this.C.y );
		if ( d < BUILD_R && this.state === 0 ) {

			// the yard's streets carry its heights: wait for them at the corners of the yard and in the middle
			const R = this.world.roads, P = this.corners();
			const ready = R && P.every( ( [ px, pz ] ) => { const r = R.rasterAt( px, pz ); return r && r[ 0 ].shaped; } );
			if ( ready ) {

				this.state = 1;
				try { this.buildYard(); } catch ( e ) { console.warn( 'bussipark', e ); }
				this.courseDone = true;
				this.state = 2;

			}

		}

		this.group.visible = d < SHOW_R;
		if ( this.hi && d < SHOW_R && ( this.lodT -= dt ) <= 0 ) { this.lodT = 0.35; this.lod( x, z ); }
		this.animateCones( dt, x, z );

	}

	// ---------- the canopies: a row of steel posts under a shallow green roof ----------
	buildCanopies() {

		const G = [], S = [];
		for ( const c of DATA.canopies ) {

			const ux = c.ux, uz = c.uz, L = c.len, hw = c.w / 2, H = 5.3;
			const at = ( s, v, y ) => { const x = c.x + ux * s - uz * v, z = c.z + uz * s + ux * v; return [ x, this.y0( x, z ) + y, z ]; };
			const yaw = Math.atan2( - uz, ux );
			const box = ( s, v, y, ls, lv, ly, hex, solid ) => {

				const [ x, yy, z ] = at( s, v, 0 ), g = new THREE.BoxGeometry( ls, ly, lv ).rotateY( yaw ).translate( x, yy + y + ly / 2, z );
				G.push( tint( g, hex ) ); if ( solid ) S.push( g );

			};
			// the roof: two leaves sloping to the middle gutter, a white fascia, the steel under it
			for ( const sd of [ - 1, 1 ] ) {

				const P = [], q = col( GREEN ), K = [];
				const a = at( - L / 2, 0, H - 0.25 ), b = at( L / 2, 0, H - 0.25 ), e = at( L / 2, sd * hw, H + 0.2 ), d = at( - L / 2, sd * hw, H + 0.2 );
				for ( const p of [ a, b, e, a, e, d ] ) { P.push( ...p ); K.push( ...q ); }
				const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( K, 3 ) ); g.computeVertexNormals();
				G.push( g );
				box( 0, sd * hw, H + 0.02, L, 0.12, 0.3, 0xe9ecea );

			}

			box( 0, 0, H - 0.55, L, 0.3, 0.3, STEEL );
			S.push( new THREE.BoxGeometry( L, 0.5, c.w ).rotateY( yaw ).translate( c.x, this.y0( c.x, c.z ) + H, c.z ) ); // the roof stops a flying car
			const n = Math.max( 2, Math.round( L / 10 ) );
			for ( let i = 0; i <= n; i ++ ) {

				const s = - L / 2 + 0.6 + i * ( L - 1.2 ) / n;
				box( s, 0, 0, 0.32, 0.32, H - 0.3, STEEL, true );
				box( s, 0, 0, 0.7, 0.7, 0.5, 0xc9b23a ); // the post's yellow concrete foot
				box( s, 0, H - 0.75, 0.2, c.w - 0.4, 0.2, STEEL );

			}

		}

		const m = new THREE.Mesh( mergeGeometries( G, false ), new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } ) );
		m.castShadow = true; m.receiveShadow = true; m.userData.sh = 1;
		this.group.add( m );
		this.addSolid( S );

	}

	// ---------- the wash hall ----------
	buildWash() {

		const G = [], S = [], H = 7.4, HA = 4.6, DOOR = 4.9, T = 0.4, yaw = Math.atan2( - WU[ 1 ], WU[ 0 ] );
		const y00 = this.y0( ...w( WASH.len / 2, 10 ) ); // one level floor
		// a box in the hall's frame: a0..a1 along, c0..c1 across, y0..y1 over the floor
		const box = ( a0, a1, c0, c1, ya, yb, hex, solid ) => {

			const [ x, z ] = w( ( a0 + a1 ) / 2, ( c0 + c1 ) / 2 ), g = new THREE.BoxGeometry( a1 - a0, yb - ya, c1 - c0 ).rotateY( yaw ).translate( x, y00 + ( ya + yb ) / 2, z );
			G.push( tint( g, hex ) ); if ( solid ) S.push( g );

		};
		const Ln = WASH.len, Wd = WASH.w, [ l1, l2 ] = WASH.lanes, hw = WASH.lw / 2, PART = 19;
		// the long walls: the railway side, the partition between the lanes and the workshop, the yard side
		box( 0, Ln, - T, 0, 0, H, WALL, true ); box( 0, Ln, PART, PART + T, 0, H, WALL, true ); box( 0, WASH.annex[ 0 ], Wd, Wd + T, 0, H, WALL, true );
		// the end walls: piers beside the two doors, a lintel over each, the closed workshop end
		for ( const a of [ 0, Ln ] ) {

			const a0 = a ? Ln - T : 0, a1 = a ? Ln : T;
			box( a0, a1, 0, l1 - hw, 0, H, WALL, true ); box( a0, a1, l1 + hw, l2 - hw, 0, H, WALL, true ); box( a0, a1, l2 + hw, Wd, 0, H, WALL, true );
			for ( const l of [ l1, l2 ] ) { box( a0, a1, l - hw, l + hw, DOOR, H, WALL, true ); box( a ? Ln : - 0.06, a ? Ln + 0.06 : 0, l - hw, l + hw, DOOR, DOOR + 0.9, TURQ ); }

		}

		box( - 0.2, Ln + 0.2, - T - 0.2, Wd + T + 0.2, H, H + 0.35, 0x3a3c40 ); // the roof
		box( - 0.08, Ln + 0.08, - T - 0.08, Wd + T + 0.08, H - 0.9, H - 0.05, 0x55585c ); // a dark eaves band
		// the low wing on the yard side
		const [ xa0, xa1, xc0, xc1 ] = WASH.annex;
		box( xa0, xa1, xc1 - T, xc1, 0, HA, 0xc6c8c9, true ); box( xa0, xa0 + T, xc0, xc1, 0, HA, 0xc6c8c9, true ); box( xa1 - T, xa1, xc0, xc1, 0, HA, 0xc6c8c9, true );
		box( xa0 - 0.15, xa1 + 0.15, xc0, xc1 + 0.15, HA, HA + 0.3, 0xd3d4d2 );
		box( Ln - 0.0, Ln + T, Wd, xc1, 0, HA, 0xc6c8c9 );
		// inside the lanes: yellow gantries, brush rolls beside the car and one overhead, light strips, a low kerb between the lanes
		box( 1, Ln - 1, ( l1 + l2 ) / 2 - 0.12, ( l1 + l2 ) / 2 + 0.12, 0, 0.18, YELLOW, true );
		for ( const l of [ l1, l2 ] ) {

			for ( const a of [ 11, 25, 39 ] ) {

				for ( const sd of [ - 1, 1 ] ) box( a - 0.11, a + 0.11, l + sd * 3.75 - 0.11, l + sd * 3.75 + 0.11, 0, 4.7, YELLOW, true );
				box( a - 0.11, a + 0.11, l - 3.86, l + 3.86, 4.5, 4.75, YELLOW );
				for ( const sd of [ - 1, 1 ] ) { const [ x, z ] = w( a + 1.2, l + sd * 3.05 ); G.push( tint( new THREE.CylinderGeometry( 0.55, 0.55, 3.3, 12 ).translate( x, y00 + 1.85, z ), a === 25 ? 0x2b63c9 : TURQ ) ); }
				const [ x, z ] = w( a - 1.3, l ); G.push( tint( new THREE.CylinderGeometry( 0.5, 0.5, 6.0, 12 ).rotateX( Math.PI / 2 ).rotateY( Math.atan2( WASH.n[ 0 ], WASH.n[ 1 ] ) ).translate( x, y00 + 3.7, z ), a === 25 ? TURQ : 0x2b63c9 ) );

			}

			box( 3, Ln - 3, l - 0.12, l + 0.12, H - 0.2, H - 0.08, 0xfdfbe8 );

		}

		// the lanes' floor and the aprons at both ends: dark wet asphalt with white edge lines, a hair over the yard
		const P = [], K = [];
		const quad = ( a0, a1, c0, c1, hex, lift ) => { const q = col( hex ); const p = ( a, c ) => { const [ x, z ] = w( a, c ); return [ x, ( a > 0 && a < Ln ? y00 : this.y0( x, z ) ) + lift, z ]; }; for ( const v of [ p( a0, c0 ), p( a0, c1 ), p( a1, c1 ), p( a0, c0 ), p( a1, c1 ), p( a1, c0 ) ] ) { P.push( ...v ); K.push( ...q ); } };
		for ( let a = WASH.ap0; a < WASH.ap1; a += 5 ) {

			quad( a, a + 5, l1 - hw - 0.6, l2 + hw + 0.6, 0x26282a, 0.035 );
			for ( const c of [ l1 - hw, ( l1 + l2 ) / 2, l2 + hw ] ) if ( a < 0 || a >= Ln ) quad( a, a + 5, c - 0.07, c + 0.07, 0xe8e8e2, 0.05 );

		}

		const fg = new THREE.BufferGeometry(); fg.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); fg.setAttribute( 'color', new THREE.Float32BufferAttribute( K, 3 ) ); fg.computeVertexNormals();
		const fm = new THREE.Mesh( fg, new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 1.5, polygonOffsetUnits: - 8 } ) );
		fm.receiveShadow = true; fm.renderOrder = 2; this.group.add( fm );
		const m = new THREE.Mesh( mergeGeometries( G, false ), new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, emissive: 0x141516 } ) );
		m.castShadow = true; m.receiveShadow = true; m.userData.sh = 1;
		this.group.add( m );
		// the name over the doors at both ends
		const tex = canvasTex( 1024, 128, ( x, wd, h ) => { x.fillStyle = '#18b2a3'; x.fillRect( 0, 0, wd, h ); x.fillStyle = '#f4f6f5'; x.font = '900 92px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( 'TLT  PESULA', wd / 2, h / 2 + 6 ); } );
		for ( const [ a, turn ] of [ [ - 0.09, Math.PI ], [ Ln + 0.09, 0 ] ] ) for ( const l of [ l1, l2 ] ) {

			const [ x, z ] = w( a, l ), s = new THREE.Mesh( new THREE.PlaneGeometry( 7.2, 0.9 ).rotateY( yaw + Math.PI / 2 + turn ), new THREE.MeshLambertMaterial( { map: tex, emissive: 0x222222 } ) );
			s.position.set( x, y00 + DOOR + 0.45, z ); this.group.add( s );

		}

		this.addSolid( S );

	}

	// ---------- the ramps: a low-loader trailer tipped up, its deck the kicker's own curve ----------
	buildRamps() {

		const G = [];
		for ( const k of this.D.kickers ) {

			const N = 10, hw = k.w / 2, P = [], K = [];
			const at = ( u, v, h ) => { const x = k.x + k.dx * ( u - k.len ) - k.dz * v, z = k.z + k.dz * ( u - k.len ) + k.dx * v; return [ x, this.y0( x, z ) + h, z ]; };
			const quad = ( a, b, c, d, hex ) => { const q = col( hex ); for ( const p of [ a, b, c, a, c, d ] ) { P.push( ...p ); K.push( ...q ); } };
			const Hh = i => k.h * ( i / N ) ** 2 + 0.03;
			for ( let i = 0; i < N; i ++ ) {

				const u0 = k.len * i / N, u1 = k.len * ( i + 1 ) / N;
				// chequer plate with hazard edges, the last panel yellow
				quad( at( u0, - hw + 0.5, Hh( i ) ), at( u0, hw - 0.5, Hh( i ) ), at( u1, hw - 0.5, Hh( i + 1 ) ), at( u1, - hw + 0.5, Hh( i + 1 ) ), i === N - 1 ? YELLOW : i % 2 ? 0x6f7479 : 0x7b8085 );
				for ( const sd of [ - 1, 1 ] ) {

					quad( at( u0, sd * ( hw - 0.5 ), Hh( i ) ), at( u0, sd * hw, Hh( i ) ), at( u1, sd * hw, Hh( i + 1 ) ), at( u1, sd * ( hw - 0.5 ), Hh( i + 1 ) ), i % 2 ? YELLOW : 0x1c1d1f );
					// the frame's side beam under the deck's edge, turquoise, and a strut down to the yard
					quad( at( u0, sd * hw, Hh( i ) ), at( u1, sd * hw, Hh( i + 1 ) ), at( u1, sd * hw, Math.max( 0, Hh( i + 1 ) - 0.45 ) ), at( u0, sd * hw, Math.max( 0, Hh( i ) - 0.45 ) ), TURQ );
					if ( i >= 3 ) quad( at( u1 - 0.12, sd * hw, Hh( i + 1 ) - 0.4 ), at( u1 + 0.12, sd * hw, Hh( i + 1 ) - 0.4 ), at( u1 + 0.12, sd * hw, 0 ), at( u1 - 0.12, sd * hw, 0 ), 0x40444a );

				}

			}

			// the open back under the lip: a cross beam, a red and white underrun board
			quad( at( k.len, - hw, Hh( N ) ), at( k.len, hw, Hh( N ) ), at( k.len, hw, Hh( N ) - 0.5 ), at( k.len, - hw, Hh( N ) - 0.5 ), TURQ );
			for ( let j = 0; j < 8; j ++ ) quad( at( k.len + 0.02, - hw + j * k.w / 8, 1.0 ), at( k.len + 0.02, - hw + ( j + 1 ) * k.w / 8, 1.0 ), at( k.len + 0.02, - hw + ( j + 1 ) * k.w / 8, 0.7 ), at( k.len + 0.02, - hw + j * k.w / 8, 0.7 ), j % 2 ? 0xd3211c : 0xf3f2ee );
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( K, 3 ) ); g.computeVertexNormals();
			G.push( g );
			// the trailer's three axles under the high end
			const yaw = Math.atan2( - k.dz, k.dx );
			for ( const u of [ k.len - 1.4, k.len - 2.8, k.len - 4.2 ] ) for ( const sd of [ - 1, 1 ] ) { const [ x, y, z ] = at( u, sd * ( hw - 0.55 ), 0.52 ); G.push( tint( new THREE.CylinderGeometry( 0.52, 0.52, 0.7, 14 ).rotateX( Math.PI / 2 ).rotateY( yaw ).translate( x, y, z ), 0x1b1b1d ) ); }

		}

		for ( const g of G ) if ( ! g.attributes.normal ) g.computeVertexNormals();
		const m = new THREE.Mesh( mergeGeometries( G, false ), new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } ) );
		m.castShadow = true; m.receiveShadow = true; m.userData.sh = 1;
		this.group.add( m );

	}

	// ---------- the buses ----------
	busSolids() { this.addSolid( this.buses.map( ( [ x, z, hx, hz ] ) => new THREE.BoxGeometry( BUS.len, BUS.h, BUS.w ).translate( 0, BUS.h / 2 + 0.05, 0 ).rotateY( Math.atan2( - hz, hx ) ).translate( x, this.y0( x, z ), z ) ) ); }

	loadBuses() {

		const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder );
		L.load( './models/bus_tlt.glb', o => {

			o.scene.updateMatrixWorld( true );
			const q = new THREE.Quaternion(), Y = new THREE.Vector3( 0, 1, 0 ), n = this.buses.length;
			this.place = this.buses.map( ( [ x, z, hx, hz ] ) => new THREE.Matrix4().compose( new THREE.Vector3( x, this.y0( x, z ) - 0.02, z ), q.clone().setFromAxisAngle( Y, Math.atan2( - hz, hx ) ), ONE ) );
			const mat = new THREE.MeshLambertMaterial( { vertexColors: true, flatShading: true, side: THREE.DoubleSide } );
			const make = ( name, count ) => {

				const src = o.scene.getObjectByName( name ), im = new THREE.InstancedMesh( src.geometry, mat, count );
				im.userData.local = src.matrixWorld.clone(); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.userData.sh = 1;
				this.group.add( im );
				return im;

			};
			this.lo = make( 'lo', n ); this.hi = make( 'hi', HI_N );
			this.hiSet = '?'; this.lod( 1e9, 1e9 );

		}, undefined, e => console.warn( 'bus', e ) );

	}

	// the nearest few buses wear the full model, the rest the drawn box
	lod( x, z ) {

		const near = this.buses.map( ( b, i ) => [ ( b[ 0 ] - x ) ** 2 + ( b[ 1 ] - z ) ** 2, i ] ).filter( q => q[ 0 ] < HI_R * HI_R ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] ).slice( 0, HI_N ).map( q => q[ 1 ] );
		const key = near.slice().sort( ( a, b ) => a - b ).join();
		if ( key === this.hiSet ) return;
		this.hiSet = key;
		const m = new THREE.Matrix4(), isHi = new Set( near );
		let k = 0;
		this.place.forEach( ( P, i ) => { if ( ! isHi.has( i ) ) this.lo.setMatrixAt( k ++, m.multiplyMatrices( P, this.lo.userData.local ) ); } );
		this.lo.count = k; this.lo.instanceMatrix.needsUpdate = true;
		near.forEach( ( i, j ) => this.hi.setMatrixAt( j, m.multiplyMatrices( this.place[ i ], this.hi.userData.local ) ) );
		this.hi.count = near.length; this.hi.instanceMatrix.needsUpdate = true;

	}

	// ---------- the course ----------
	buildCourse() {

		const C = this.path(), n = C.length, D = this.D, hY = ( x, z ) => this.hY( x, z ), y0 = ( x, z ) => this.y0( x, z );
		const idx = ( x, z ) => { let k = 0, bd = Infinity; C.forEach( ( p, i ) => { const d = ( p[ 0 ] - x ) ** 2 + ( p[ 1 ] - z ) ** 2; if ( d < bd ) { bd = d; k = i; } } ); return k; };
		// a word on the line `back` metres before the path point nearest ( x, z ), read in the driving direction
		const word = ( text, x, z, back, h ) => { const k = Math.max( 0, idx( x, z ) - Math.round( back / 3 ) ), p = C[ k ], q = C[ Math.min( n - 1, k + 1 ) ]; return { text, x: p[ 0 ], z: p[ 1 ], dx: q[ 0 ] - p[ 0 ], dz: q[ 1 ] - p[ 1 ], h }; };
		const K = D.kickers, toe = k => [ k.x - k.dx * k.len, k.z - k.dz * k.len ];
		const inWash = ( x, z ) => this.inWash( x, z );
		const flat = D === COURSE ? this.y0( ...w( WASH.len / 2, 10 ) ) : 0;
		const V = buildVigur( { path: C, y0: ( x, z ) => inWash( x, z ) ? flat + 0.04 : y0( x, z ), yAt: ( x, z ) => inWash( x, z ) ? flat + 0.04 : hY( x, z ),
			open: true, stop: { x: C[ n - 1 ][ 0 ], z: C[ n - 1 ][ 1 ], yaw: Math.atan2( C[ n - 1 ][ 0 ] - C[ n - 2 ][ 0 ], C[ n - 1 ][ 1 ] - C[ n - 2 ][ 1 ] ) },
			kickers: K, ink: D.ink, pillars: D.pillars, // (26 Dec 2026: the trolley depot's post was never passed on, its circle went round nothing)
			labels: [ { text: 'START', x: C[ 2 ][ 0 ], z: C[ 2 ][ 1 ], dx: C[ 3 ][ 0 ] - C[ 2 ][ 0 ], dz: C[ 3 ][ 1 ] - C[ 2 ][ 1 ] }, ...this.words( D, K, word, toe ) ] } );
		this.group.add( V.group );
		this.posts.push( ...V.posts );
		// the start line (chequered) across the lane
		const a = C[ 0 ], b = C[ 1 ], yaw = Math.atan2( - ( b[ 1 ] - a[ 1 ] ), b[ 0 ] - a[ 0 ] );
		const chk = canvasTex( 256, 32, x => { for ( let i = 0; i < 16; i ++ ) for ( let j = 0; j < 2; j ++ ) { x.fillStyle = ( i + j ) % 2 ? '#111' : '#f4f4f0'; x.fillRect( i * 16, j * 16, 16, 16 ); } } );
		chk.rotation = Math.PI / 2; chk.center.set( 0.5, 0.5 );
		const line = new THREE.Mesh( new THREE.PlaneGeometry( 1.5, D.gw + 1.4 ).rotateX( - Math.PI / 2 ).rotateY( yaw ), new THREE.MeshLambertMaterial( { map: chk, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 12 } ) );
		line.position.set( a[ 0 ], hY( a[ 0 ], a[ 1 ] ) + 0.04, a[ 1 ] );
		this.group.add( line );
		// cones: the slalom's, a pair at each ramp's foot, and one either side of the lane every 30 m where nothing else marks it
		const spots = D.slalom.map( p => p.slice() ), hwG = D.gw / 2 + 0.9;
		for ( const k of K ) for ( const sd of [ - 1, 1 ] ) for ( const u of [ 0, 6 ] ) spots.push( [ k.x - k.dx * ( k.len + u ) - k.dz * sd * ( k.w / 2 + 0.5 ), k.z - k.dz * ( k.len + u ) + k.dx * sd * ( k.w / 2 + 0.5 ) ] );
		const busNear = ( x, z, r ) => this.buses.some( q => Math.hypot( q[ 0 ] - x, q[ 1 ] - z ) < r );
		const lineNear = ( x, z, r, skip ) => { for ( let i = 0; i < n; i ++ ) { if ( Math.abs( i - skip ) < 14 ) continue; const p = C[ i ]; if ( ( p[ 0 ] - x ) ** 2 + ( p[ 1 ] - z ) ** 2 < r * r ) return true; } return false; };
		for ( let i = 10; i < n - 6; i += 10 ) for ( const sd of [ - 1, 1 ] ) {

			const p = C[ i ], q = C[ Math.max( 0, i - 1 ) ], r = C[ Math.min( n - 1, i + 1 ) ], L = Math.hypot( r[ 0 ] - q[ 0 ], r[ 1 ] - q[ 1 ] ) || 1;
			const x = p[ 0 ] + ( r[ 1 ] - q[ 1 ] ) / L * hwG * sd, z = p[ 1 ] - ( r[ 0 ] - q[ 0 ] ) / L * hwG * sd;
			if ( D.noCone && D.noCone( x, z ) || inWash( x, z ) || busNear( x, z, 9 ) || lineNear( x, z, hwG - 0.5, i ) || kickAt( K, x, z ) !== null || K.some( k => Math.hypot( k.x - x, k.z - z ) < 30 ) ) continue;
			if ( spots.some( s => ( s[ 0 ] - x ) ** 2 + ( s[ 1 ] - z ) ** 2 < 36 ) ) continue;
			const hit = this.world.closest( new THREE.Vector3( x, hY( x, z ) + 0.5, z ), 1.2 ); // not inside a canopy post, a wall or the map's own things
			if ( hit ) continue;
			spots.push( [ x, z ] );

		}

		const mesh = new THREE.InstancedMesh( coneGeometry(), new THREE.MeshLambertMaterial( { vertexColors: true } ), spots.length );
		mesh.frustumCulled = false;
		this.coneMesh = mesh;
		this.cones = spots.map( ( [ x, z ], i ) => {

			const c = { x, z, y: hY( x, z ), h: 0.75, r: 0.22, i, x0: x, z0: z, down: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), t: 0 };
			c.what = 'cones'; c.fell = ( dx, dz ) => this.knock( c, dx, dz ); // what: the achievements' counter
			this.placeCone( c );
			return c;

		} );
		this.group.add( mesh );
		const xs = spots.map( p => p[ 0 ] ), zs = spots.map( p => p[ 1 ] );
		this.coneBox = [ Math.min( ...xs ), Math.min( ...zs ), Math.max( ...xs ), Math.max( ...zs ) ];

	}

	placeCone( c ) {

		c.pos.set( c.x0, c.y, c.z0 ); c.q.identity(); c.x = c.x0; c.z = c.z0; c.down = false;
		this.coneMesh.setMatrixAt( c.i, new THREE.Matrix4().compose( c.pos, c.q, ONE ) );
		this.coneMesh.instanceMatrix.needsUpdate = true;

	}

	knock( c, dx, dz ) {

		if ( c.down ) return;
		c.down = true; c.t = 0;
		const v = this.vehicle, sp = v ? Math.hypot( v.vel.x, v.vel.z ) : 8;
		c.vel.set( dx * sp * 0.9 + ( Math.random() - 0.5 ) * 2, 2 + sp * 0.12, dz * sp * 0.9 + ( Math.random() - 0.5 ) * 2 );
		c.w.set( Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5 ).normalize().multiplyScalar( 6 + sp * 0.4 );
		this.flying.push( c );
		if ( this.onCone ) this.onCone( c );

	}

	animateCones( dt, px, pz ) {

		if ( ! this.coneMesh || ! this.flying.length ) return;
		const m = new THREE.Matrix4(), dq = new THREE.Quaternion();
		for ( let k = this.flying.length - 1; k >= 0; k -- ) {

			const c = this.flying[ k ];
			c.t += dt; c.vel.y -= 9.81 * dt; c.pos.addScaledVector( c.vel, dt );
			const g = this.hY( c.pos.x, c.pos.z ) + 0.12;
			if ( c.pos.y < g ) { c.pos.y = g; c.vel.y = Math.abs( c.vel.y ) * 0.3; c.vel.x *= 0.7; c.vel.z *= 0.7; c.w.multiplyScalar( 0.6 ); }
			const wl = c.w.length();
			if ( wl > 1e-3 ) { dq.setFromAxisAngle( c.w.clone().divideScalar( wl ), wl * dt ); c.q.premultiply( dq ); }
			this.coneMesh.setMatrixAt( c.i, m.compose( c.pos, c.q, ONE ) );
			if ( c.t > 10 && Math.hypot( px - c.x0, pz - c.z0 ) > 30 ) { this.flying.splice( k, 1 ); this.placeCone( c ); }

		}

		this.coneMesh.instanceMatrix.needsUpdate = true;

	}

	resetCones() {

		for ( const c of this.flying ) this.placeCone( c );
		this.flying.length = 0;

	}

}

// the height of a ramp at a point, for tests (null off every ramp)
export function rampAt( x, z ) { for ( const k of COURSE.kickers ) { const h = kickH( k, x, z ); if ( h !== null ) return h; } return null; }
