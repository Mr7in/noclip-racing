import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { coneGeometry } from './airport.js';
import { buildVigur, kickH, corridor } from './vigur.js';
import { SEA_LEVEL } from './roads.js';
import { COURSE, coursePath, kopliTracks, HALL, h, toH, SHIP, sh, toShip, deckY, inAir, q, QU, QN, K_ON, K_OFF, DOCK } from './kopli-course.js';

// The tip of the Kopli peninsula (Martin, 22 Dec 2026: "build the peninsula out: BLRT's yard, a shipyard with warehouses,
// production halls and tanks; cargo ships at the quay; a gymkhana between and inside the halls, a jump onto a ship's deck and
// off it"). What the map had: the yard's buildings as blocks, sloping banks for quays, grass in the south basin, an empty plain
// with round pads where the oil terminal's tanks stand. What is here now:
//   - the quays and the water themselves are the harbour raster's (public/harbour.json zone `kopli`, places/harbours.md)
//   - the oil terminal at the tip: 24 tanks read off the April 2023 photo (TANKS)
//   - portal cranes on the quays, a floating dock with a ship in it in the south basin
//   - the plate hall: the map's block of the blue-roofed hall is cut away (CUTS) and built here with a door in each gable,
//     crane girders, plate stacks along the walls and a lane through its length
//   - the bulk carrier's decks at the south quay (the hull is ships.js'): her main deck and forecastle as a floor, boxes stacked
//     along the far side, her deckhouse and her side as solids
//   - "Kopli vigursõit" (kopli-course.js): through the hall, a slalom over the scrap yard, a turn back, along the quay, a jump
//     onto the ship, round a post on her deck, a jump back to the quay.
// The map's detail is frozen until the weak devices hold 60 FPS (22 Dec 2026): everything here is merged or instanced, 14
// draw calls with the course, and nothing is drawn beyond SHOW_R.
// Physics hooks wrap world.ground / surface / treesNear / closest like bussipark.js.

export { kopliTracks };
const YARD = new THREE.Vector2( - 4930, - 2790 ), TIP = new THREE.Vector2( - 5200, - 3400 ), BUILD_R = 750, SHOW_R = 1700;
const STEEL = 0x8c9196, DARK = 0x2c2e31, YELLOW = 0xf2c014, WALL = 0xb4bec8, ROOF = 0x5a7ca6, CRANE = 0xe2b21c, RUST = 0x7d4a36, TANK = 0xeceeea, PLATE = 0x4f5459;

// the map's block of the plate hall, all of it: a prism (world.js closes a box cut with a ceiling and side walls)
export const CUTS = [ [ 'P', 1000, ...[ [ - 62.5, - 22 ], [ 62.5, - 22 ], [ 62.5, 22 ], [ - 62.5, 22 ] ].flatMap( ( [ a, c ] ) => h( a, c ) ).map( v => + v.toFixed( 2 ) ) ] ,
	[ 'P', 1000, - 4982, - 2842, - 4968, - 2842, - 4968, - 2828, - 4982, - 2828 ] ]; // (and a 6 m booth of the scrap yard that stood on the turn back's line)

// the oil terminal's tanks off the 2023 orthophoto: [ x, z, radius, height, kind ]; kind 0 white with a low cone roof, 1 the old
// rust-brown ones with a domed roof, 2 light blue, 3 an open concrete ring (the empty one)
export const TANKS = [
	[ - 5264.8, - 3515.2, 10, 18, 0 ], [ - 5236.8, - 3509.2, 10, 18, 0 ], [ - 5258, - 3488, 10.5, 18, 0 ], [ - 5215.6, - 3488, 9, 18, 0 ], [ - 5201.2, - 3473.2, 9, 18, 0 ],
	[ - 5187.2, - 3454, 9.6, 18, 0 ], [ - 5210, - 3443, 10.4, 18, 0 ], [ - 5171.6, - 3432, 10.4, 19, 0 ], [ - 5151.6, - 3416, 10.4, 19, 0 ], [ - 5132, - 3402.8, 10.4, 19, 0 ],
	[ - 5112.4, - 3389.2, 10.4, 19, 0 ], [ - 5092.4, - 3374, 10.4, 19, 0 ], [ - 5074, - 3360, 10.4, 19, 0 ],
	[ - 5298.8, - 3410, 9.6, 16, 0 ], [ - 5282.8, - 3394.8, 6.4, 12, 0 ], [ - 5296, - 3380, 5.6, 12, 0 ],
	[ - 5269.2, - 3364, 12.8, 9, 1 ], [ - 5238, - 3350.8, 13.6, 9, 1 ], [ - 5208, - 3328.8, 12.8, 9, 1 ], [ - 5290, - 3328, 13.6, 7, 3 ], [ - 5260, - 3314, 12.8, 9, 1 ],
	[ - 5226.8, - 3301.2, 8, 12, 2 ], [ - 5245.2, - 3284, 9.6, 12, 2 ], [ - 5224.8, - 3278.8, 4.8, 10, 2 ],
];

// portal cranes: [ x, z, the way to the water ]. Two beside the bulk carrier, two at the coaster further along the south quay,
// one on each quay of the west basin. None stands in the course's lane.
const CRANES = [ [ ...q( 146, 9.5 ), - QN[ 0 ], - QN[ 1 ] ], [ ...q( 180, 9.5 ), - QN[ 0 ], - QN[ 1 ] ], [ ...q( 352, 10 ), - QN[ 0 ], - QN[ 1 ] ], [ ...q( 425, 11 ), - QN[ 0 ], - QN[ 1 ] ],
	[ - 5081.8, - 2989.2, - 0.866, - 0.5 ], [ - 5146, - 3144.6, - 0.52, 0.854 ] ];

// the floating dock in the south basin (the western of BLRT's two in the photo): middle, the way its length runs, length, width
export { DOCK };

// the course's lane and a metre either side: no street furniture or tree of the map stands in it (main.js placeClear)
let clearFn = null;
export function kopliClear( x, z ) { if ( Math.abs( x - YARD.x ) > 400 || Math.abs( z - YARD.y ) > 330 ) return false; return ( clearFn || ( clearFn = corridor( [ coursePath() ], 5.5 ) ) )( x, z ) || inHall( x, z, 2 ); }
// no parked car of the map on the course or in the hall
let outFn = null;
export function kopliKeepOut( x, z ) { if ( Math.abs( x - YARD.x ) > 400 || Math.abs( z - YARD.y ) > 330 ) return false; return ( outFn || ( outFn = corridor( [ coursePath() ], 8.5 ) ) )( x, z ) || inHall( x, z, 4 ); }
function inHall( x, z, m = 0 ) { const [ a, c ] = toH( x, z ); return Math.abs( a ) < HALL.half + m && Math.abs( c ) < HALL.hw + m; }

function canvasTex( wd, hh, draw ) {

	const c = document.createElement( 'canvas' ); c.width = wd; c.height = hh;
	draw( c.getContext( '2d' ), wd, hh );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return t;

}

const col = hx => { const c = new THREE.Color( hx ); return [ c.r, c.g, c.b ]; };
function tint( g, hex ) {

	const n = ( g.index ? g.toNonIndexed() : g ), k = n.attributes.position.count, c = col( hex ), a = new Float32Array( k * 3 );
	for ( let i = 0; i < k; i ++ ) a.set( c, i * 3 );
	n.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) );
	n.deleteAttribute( 'uv' );
	return n;

}
// loose quads with a colour each -> one geometry
function quads() {

	const P = [], K = [];
	return { quad( a, b, c, d, hex ) { const k = col( hex ); for ( const p of [ a, b, c, a, c, d ] ) { P.push( ...p ); K.push( ...k ); } },
		tri( a, b, c, hex ) { const k = col( hex ); for ( const p of [ a, b, c ] ) { P.push( ...p ); K.push( ...k ); } },
		geo() { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( K, 3 ) ); g.computeVertexNormals(); return g; } };

}

const ONE = new THREE.Vector3( 1, 1, 1 );
const PONTOON = [ 38, 86, 23 ]; // the fender pontoon in the ship's frame: from X, to X, out to W (the quay's wall stands at about 19.2)
const CARGO_FACE = - SHIP.hw + 2.54; // the deck-side face of the boxes along the ship's far side, in her W

export class Kopli {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group(); this.group.visible = false; scene.add( this.group );
		this.yard = 0; this.tip = 0; // 0 not built, 2 built
		this.cones = []; this.flying = []; this.coneBox = [ 0, 0, - 1, - 1 ];
		this.vehicle = null; this.onCone = null;
		this.posts = []; this.solids = [];
		this.hook();

	}

	// the height the course's things stand on: the ground or the ship's deck, the ramps not counted
	hY( x, z ) { return this.world.ground( x, z, 1e4 ); }
	y0( x, z ) { const d = deckY( x, z ); return this.hY( x, z ) - ( ( d !== null ? kickH( K_OFF, x, z ) : kickH( K_ON, x, z ) ) || 0 ); }

	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), treesNear = W.treesNear.bind( W ), closest = W.closest.bind( W ), surface = W.surface.bind( W );
		const near = ( x, z ) => x > - 5360 && x < - 4540 && z > - 3580 && z < - 2280;
		W.ground = ( x, z, yRef ) => {

			if ( ! near( x, z ) ) return ground( x, z, yRef );
			const d = deckY( x, z ); // the ship's deck, with the ramp off her on it
			if ( d !== null && ( yRef === undefined || yRef > d - 2.5 ) ) return d + ( kickH( K_OFF, x, z ) || 0 );
			let g = ground( x, z, yRef ); const k = kickH( K_ON, x, z ); // the ramp onto her stands on the quay
			// the fender pontoon between her side and the quay, where the ramp off her points: a car that leaves the ramp too slowly
			// (one run in eight did, at 33 km/h) drops 1.7 m onto steel and drives on, where it used to sink in a 2 m slot of water
			if ( g < 3 ) { const [ X, Wd ] = toShip( x, z ); if ( X > PONTOON[ 0 ] && X < PONTOON[ 1 ] && Wd > SHIP.hw - 0.2 && Wd < PONTOON[ 2 ] ) { if ( me.pontoonY === undefined ) me.pontoonY = ground( ...sh( PONTOON[ 1 ] - 10, PONTOON[ 2 ] + 4 ), 1e4 ) - 0.04; g = Math.max( g, me.pontoonY ); } }
			return k === null ? g : g + k;

		};

		W.surface = ( x, z ) => near( x, z ) && deckY( x, z ) !== null ? 1 : surface( x, z );
		W.treesNear = ( x, z, r, out = [] ) => {

			treesNear( x, z, r, out );
			if ( ! near( x, z ) ) return out;
			if ( me.courseDone && x > me.coneBox[ 0 ] - r && x < me.coneBox[ 2 ] + r && z > me.coneBox[ 1 ] - r && z < me.coneBox[ 3 ] + r )
				for ( const c of me.cones ) if ( ! c.down && Math.abs( c.x - x ) < r && Math.abs( c.z - z ) < r ) out.push( c );
			for ( const c of me.posts ) if ( Math.abs( c.x - x ) < r + c.r && Math.abs( c.z - z ) < r + c.r ) out.push( c );
			return out;

		};

		const tmp = {}, tp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( ! near( p.x, p.z ) ) return best;
			// The boxes along the ship's far side are a wall with one face: whatever is past the face is pushed back towards the deck. As a closed
			// block (a bounds tree answers the nearest surface, so from inside it the way out pointed further in) a car sliding into it sideways
			// at 54 km/h lost a quarter of its speed, was inside after the next step and went on through 5.7 m of boxes into the sea.
			if ( p.y > SHIP.deck - 1.5 && p.y < SHIP.deck + 5.3 ) {

				const [ X, Wd ] = toShip( p.x, p.z ), d = Wd - CARGO_FACE;
				if ( X > SHIP.aft - 2 && X < SHIP.fore + 6 && d < Math.min( 0.62, maxD ) && d > - 9 ) {

					const dist = Math.max( 0.02, d );
					if ( ! best || dist < best.distance ) { best = { point: tp.set( p.x - QN[ 0 ] * dist, p.y, p.z - QN[ 1 ] * dist ).clone(), distance: dist }; if ( target ) target.copy( best.point ); }

				}

			}

			// her bulwark on the quay's side, where the model shows one: 1.5 m of it holds a car on the deck between where the slow flight comes
			// in (X -34) and the ramp off her (three runs in thirty slid off that side into the slot by the quay). A flight crosses it 4 m up.
			if ( p.y > SHIP.deck - 0.5 && p.y < SHIP.deck + 1.5 ) {

				const [ X, Wd ] = toShip( p.x, p.z ), d = SHIP.hw - 0.4 - Wd;
				if ( X > - 34 && X < 40 && d < Math.min( 0.62, maxD ) && d > - 1.5 ) {

					const dist = Math.max( 0.02, d );
					if ( ! best || dist < best.distance ) { best = { point: tp.set( p.x + QN[ 0 ] * dist, p.y, p.z + QN[ 1 ] * dist ).clone(), distance: dist }; if ( target ) target.copy( best.point ); }

				}

			}

			for ( const [ bvh, box ] of me.solids ) {

				if ( box.distanceToPoint( p ) > ( best ? best.distance : maxD ) ) continue;
				const hit = bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( hit && hit.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( hit.point ).clone(), distance: hit.distance }; if ( target ) target.copy( hit.point ); }

			}

			return best;

		};

	}

	addSolid( geos ) {

		if ( ! geos.length ) return;
		const sg = mergeGeometries( geos.map( g => { const n = g.index ? g.toNonIndexed() : g.clone(); for ( const k of Object.keys( n.attributes ) ) if ( k !== 'position' ) n.deleteAttribute( k ); return n; } ) );
		const bvh = new MeshBVH( sg ); sg.boundsTree = bvh;
		sg.computeBoundingBox();
		this.solids.push( [ bvh, sg.boundingBox.clone().expandByScalar( 1 ) ] );

	}

	mesh( G, o = {} ) {

		for ( const g of G ) if ( ! g.attributes.normal ) g.computeVertexNormals();
		const m = new THREE.Mesh( mergeGeometries( G, false ), new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, ...o } ) );
		m.castShadow = true; m.receiveShadow = true; m.userData.sh = 1;
		this.group.add( m );
		return m;

	}

	// (a spawn inside 300 m waits for the yard: every point `ready` asks for then lies within the two chunks the streets load round the car)
	pending( x, z ) { return this.yard !== 2 && Math.hypot( x - YARD.x, z - YARD.y ) < 300; }

	ready( P ) { const R = this.world.roads; return !! R && P.every( ( [ px, pz ] ) => { const r = R.rasterAt( px, pz ); return r && r[ 0 ].shaped; } ); }

	update( dt, x, z ) {

		const dy = Math.hypot( x - YARD.x, z - YARD.y ), dt2 = Math.hypot( x - TIP.x, z - TIP.y );
		// the yard's streets carry its heights: wait for them at the hall's ends, on the scrap quay and along the ship quay
		if ( dy < BUILD_R && this.yard === 0 && this.ready( [ h( - 88, 0 ), h( 60, 0 ), h( - 66, - 100 ), q( 0, 8 ), q( 104, 6 ), q( 280, 20 ) ] ) ) {

			this.yard = 1;
			for ( const f of [ 'buildHall', 'buildCranes', 'buildDock', 'buildRamp', 'buildDeck', 'buildCourse' ] ) try { this[ f ](); } catch ( e ) { console.warn( 'kopli', f, e ); }
			this.courseDone = true;
			this.yard = 2;

		}

		if ( dt2 < BUILD_R && this.tip === 0 && this.ready( [ [ - 5260, - 3500 ], [ - 5100, - 3380 ], [ - 5250, - 3300 ] ] ) ) { this.tip = 2; try { this.buildTanks(); } catch ( e ) { console.warn( 'kopli tanks', e ); } }
		this.group.visible = Math.min( dy, dt2 ) < SHOW_R;
		this.animateCones( dt, x, z );

	}

	// ---------- the oil terminal's tanks ----------
	buildTanks() {

		const G = [], S = [];
		for ( const [ x, z, r, ht, kind ] of TANKS ) {

			const y = Math.min( this.hY( x, z ), this.hY( x + r, z ), this.hY( x - r, z ), this.hY( x, z + r ), this.hY( x, z - r ) ) - 0.3, top = this.hY( x, z ) + ht;
			const shell = kind === 0 ? TANK : kind === 1 ? RUST : kind === 2 ? 0xb9d2e6 : 0x9a968c;
			G.push( tint( new THREE.CylinderGeometry( r, r, top - y, 28, 1, true ).translate( x, ( top + y ) / 2, z ), shell ) );
			G.push( tint( new THREE.CylinderGeometry( r + 0.06, r + 0.06, 1.1, 28, 1, true ).translate( x, y + 0.85, z ), kind === 0 ? 0xc9ccc6 : 0x6a655c ) ); // the stained foot
			if ( kind === 3 ) G.push( tint( new THREE.CircleGeometry( r - 0.4, 24 ).rotateX( - Math.PI / 2 ).translate( x, y + 1.2, z ), 0x2f3a36 ) ); // the open ring: dark water in its bottom
			else if ( kind === 1 ) G.push( tint( new THREE.SphereGeometry( r, 24, 4, 0, Math.PI * 2, 0, Math.PI / 2 ).scale( 1, 0.22, 1 ).translate( x, top, z ), 0x6c4335 ) ); // a low dome
			else G.push( tint( new THREE.ConeGeometry( r, r * 0.12, 28, 1, true ).translate( x, top + r * 0.06, z ), kind === 0 ? 0xdcdfda : 0xa9c3d8 ) ); // a cone roof (no rail round its edge: 24 of them were 5 000 triangles)
			S.push( new THREE.CylinderGeometry( r, r, top - y, 14, 1, true ).translate( x, ( top + y ) / 2, z ) );

		}

		this.mesh( G );
		this.addSolid( S );

	}

	// ---------- portal cranes: a gantry on four legs, a house, a tower, a jib out over the water ----------
	buildCranes() {

		const G = [], box = ( x, y, z, lx, ly, lz, hex ) => G.push( tint( new THREE.BoxGeometry( lx, ly, lz ).translate( x, y + ly / 2, z ), hex ) );
		for ( const sx of [ - 5, 5 ] ) for ( const sz of [ - 5.25, 5.25 ] ) { box( sx, 0, sz, 0.75, 9, 0.75, CRANE ); box( sx, 0, sz, 1.6, 0.7, 2.6, DARK ); } // legs on their bogies
		for ( const sz of [ - 5.25, 5.25 ] ) box( 0, 8.3, sz, 11, 0.9, 0.9, CRANE );
		for ( const sx of [ - 5, 5 ] ) box( sx, 8.3, 0, 0.9, 0.9, 11.4, CRANE );
		box( 0, 9.2, 0, 6.4, 0.5, 6.4, DARK ); box( 0, 9.7, - 0.8, 5.2, 3.6, 4.6, 0xe7e4d6 ); box( 0, 10.6, 1.7, 2.2, 1.8, 1.0, 0x1d2a33 ); // the slewing ring, the machine house, the cab's glass
		box( 0, 13.3, - 0.6, 1.3, 13, 1.3, CRANE ); // the tower
		const jib = tint( new THREE.BoxGeometry( 0.9, 0.9, 34 ).translate( 0, 0, 17 ).rotateX( - 0.62 ).translate( 0, 13.6, 1.4 ), CRANE ); G.push( jib ); // the jib, raised 35 degrees towards the water (+z)
		G.push( tint( new THREE.BoxGeometry( 0.25, 0.25, 30.4 ).translate( 0, 0, 15.2 ).rotateX( - 0.235 ).translate( 0, 26.2, - 0.6 ), DARK ) ); // its stay from the tower's head
		box( 0, 9.7, - 4.4, 3.6, 2.4, 2.2, 0x55585c ); // the counterweight
		for ( const g of G ) g.computeVertexNormals();
		const geo = mergeGeometries( G, false ), im = new THREE.InstancedMesh( geo, new THREE.MeshLambertMaterial( { vertexColors: true } ), CRANES.length ), q4 = new THREE.Quaternion(), Yv = new THREE.Vector3( 0, 1, 0 );
		CRANES.forEach( ( [ x, z, wx, wz ], i ) => {

			const yaw = Math.atan2( wx, wz ), y = this.hY( x, z );
			im.setMatrixAt( i, new THREE.Matrix4().compose( new THREE.Vector3( x, y, z ), q4.setFromAxisAngle( Yv, yaw ), ONE ) );
			// the four legs are what a car hits
			for ( const sx of [ - 5, 5 ] ) for ( const sz of [ - 5.25, 5.25 ] ) { const px = x + sx * Math.cos( yaw ) + sz * Math.sin( yaw ), pz = z - sx * Math.sin( yaw ) + sz * Math.cos( yaw ); this.posts.push( { x: px, z: pz, y: this.hY( px, pz ), r: 0.75, h: 9, solid: true } ); }

		} );
		im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.userData.sh = 1;
		this.group.add( im );

	}

	// ---------- the floating dock: a pontoon between two side walls ----------
	buildDock() {

		const D = DOCK, G = [], yaw = Math.atan2( - D.uz, D.ux );
		const box = ( a, v, y0, y1, la, lv, hex ) => G.push( tint( new THREE.BoxGeometry( la, y1 - y0, lv ).translate( a, ( y0 + y1 ) / 2, v ).rotateY( yaw ).translate( D.x, 0, D.z ), hex ) );
		box( 0, 0, SEA_LEVEL - 2.5, D.floor, D.len, D.w, 0x3d4650 ); // the pontoon deck
		for ( const sd of [ - 1, 1 ] ) {

			box( 0, sd * ( D.w / 2 - 2.4 ), D.floor, D.top, D.len, 4.8, 0x4a5866 ); box( 0, sd * ( D.w / 2 - 2.4 ), D.top, D.top + 0.25, D.len, 5.2, 0x2f3944 ); // a side wall, its top deck
			box( 0, sd * ( D.w / 2 - 0.02 ), SEA_LEVEL + 0.2, SEA_LEVEL + 1.4, D.len, 0.1, 0x8b2a22 ); // the boot topping along the waterline
			box( sd * 30, sd * ( D.w / 2 - 2.4 ), D.top + 0.25, D.top + 7, 3.2, 3.2, CRANE ); box( sd * 30, sd * ( D.w / 2 - 2.4 ) - sd * 7, D.top + 6.2, D.top + 7, 1, 17, CRANE ); // a dock crane on each wall
			for ( let a = - D.len / 2 + 10; a < D.len / 2; a += 20 ) box( a, sd * ( D.w / 2 - 4.86 ), D.floor + 1, D.top - 1, 0.5, 0.12, 0xd8d9d4 ); // draught marks' white bars inside

		}

		for ( let a = - 40; a <= 40; a += 10 ) box( a, 0, D.floor, D.floor + 1.0, 1.4, 6, 0x6b5a3a ); // keel blocks
		this.mesh( G );

	}

	// ---------- the plate hall ----------
	buildHall() {

		const H = HALL, G = [], S = [], yaw = Math.atan2( - H.u[ 1 ], H.u[ 0 ] ), T = 0.4;
		const gy = ( a, c ) => this.hY( ...h( a, c ) );
		// one level for everything that is not the floor: the ground at the hall's middle; the walls start a metre under the lowest ground
		let lo = 1e9, hi = - 1e9;
		for ( let a = - H.half; a <= H.half; a += 9.75 ) for ( const c of [ - H.hw, 0, H.hw ] ) { const y = gy( a, c ); lo = Math.min( lo, y ); hi = Math.max( hi, y ); }
		const y00 = gy( 0, 0 ), base = lo - 1, eaves = hi + H.eaves, ridge = hi + H.ridge, doorTop = y => y + H.doorH;
		// a box in the hall's frame, absolute heights
		const box = ( a0, a1, c0, c1, ya, yb, hex, solid ) => {

			const [ x, z ] = h( ( a0 + a1 ) / 2, ( c0 + c1 ) / 2 ), g = new THREE.BoxGeometry( Math.abs( a1 - a0 ), yb - ya, Math.abs( c1 - c0 ) ).rotateY( yaw ).translate( x, ( ya + yb ) / 2, z );
			G.push( tint( g, hex ) ); if ( solid ) S.push( g );

		};
		// the long walls: profiled sheet over a concrete plinth
		for ( const sd of [ - 1, 1 ] ) { box( - H.half, H.half, sd * H.hw - T / 2, sd * H.hw + T / 2, base, eaves, WALL, true ); box( - H.half - 0.02, H.half + 0.02, sd * H.hw - T / 2 - 0.03, sd * H.hw + T / 2 + 0.03, base, hi + 1.1, 0x8f9499 ); }
		// the gables: a pier either side of the door, the wall over it, the gable's triangle; a dark steel frame round the door
		const Q = quads(), hd = H.door / 2;
		for ( const sd of [ - 1, 1 ] ) {

			const a = sd * H.half, a0 = a - T / 2, a1 = a + T / 2, yd = doorTop( gy( a, 0 ) );
			box( a0, a1, - H.hw, - hd, base, eaves, WALL, true ); box( a0, a1, hd, H.hw, base, eaves, WALL, true ); box( a0, a1, - hd, hd, yd, eaves, WALL, true );
			const P = ( c, y ) => { const [ x, z ] = h( a + sd * 0.01, c ); return [ x, y, z ]; };
			Q.tri( P( - H.hw - T / 2, eaves ), P( H.hw + T / 2, eaves ), P( 0, ridge ), WALL );
			box( a - 0.3, a + 0.3, - hd - 0.45, - hd, base, yd + 0.45, DARK ); box( a - 0.3, a + 0.3, hd, hd + 0.45, base, yd + 0.45, DARK ); box( a - 0.3, a + 0.3, - hd - 0.45, hd + 0.45, yd, yd + 0.45, DARK );
			for ( const cs of [ - 1, 1 ] ) for ( let k = 0; k < 5; k ++ ) box( a - 0.33, a + 0.33, cs * ( hd + 0.48 ), cs * hd - cs * 0.03, y00 + 0.4 + k * 0.9, y00 + 0.85 + k * 0.9, YELLOW ); // hazard bands on the door posts

		}

		// the roof: two blue leaves to the ridge, a little past the walls
		for ( const sd of [ - 1, 1 ] ) {

			const P = ( a, c, y ) => { const [ x, z ] = h( a, c ); return [ x, y, z ]; }, e = H.hw + 0.7, eh = eaves - 0.7 * ( ridge - eaves ) / H.hw;
			Q.quad( P( - H.half - 0.6, sd * e, eh ), P( H.half + 0.6, sd * e, eh ), P( H.half + 0.6, 0, ridge + 0.05 ), P( - H.half - 0.6, 0, ridge + 0.05 ), ROOF );

		}

		// the floor: concrete on the ground itself (the yard climbs half a metre to the hall's middle), a yellow line either side of the lane
		const lane = hd + 0.6;
		for ( let a = - H.half; a < H.half - 0.01; a += 4.875 ) for ( let c = - H.hw; c < H.hw - 0.01; c += 6 ) {

			const P = ( aa, cc, l ) => { const [ x, z ] = h( aa, cc ); return [ x, this.hY( x, z ) + l, z ]; };
			Q.quad( P( a, c, 0.03 ), P( a, c + 6, 0.03 ), P( a + 4.875, c + 6, 0.03 ), P( a + 4.875, c, 0.03 ), ( Math.round( a / 4.875 ) + Math.round( c / 6 ) ) % 2 ? 0x84878a : 0x7d8083 );

		}

		for ( let a = - H.half; a < H.half - 0.01; a += 4.875 ) for ( const sd of [ - 1, 1 ] ) { const P = ( aa, cc ) => { const [ x, z ] = h( aa, cc ); return [ x, this.hY( x, z ) + 0.05, z ]; }; Q.quad( P( a, sd * lane - 0.09 ), P( a, sd * lane + 0.09 ), P( a + 4.875, sd * lane + 0.09 ), P( a + 4.875, sd * lane - 0.09 ), YELLOW ); }
		// inside: columns and the crane rail along both walls, two overhead cranes, light strips under the ridge
		for ( const sd of [ - 1, 1 ] ) {

			for ( let a = - H.half + 4.9; a < H.half; a += 9.75 ) box( a - 0.25, a + 0.25, sd * ( H.hw - 0.95 ) - 0.25, sd * ( H.hw - 0.95 ) + 0.25, base, eaves - 0.2, STEEL );
			box( - H.half + 1, H.half - 1, sd * ( H.hw - 1.5 ) - 0.2, sd * ( H.hw - 1.5 ) + 0.2, eaves - 2.6, eaves - 2.2, STEEL );
			box( - H.half + 3, H.half - 3, sd * 6 - 0.15, sd * 6 + 0.15, ridge - 2.1, ridge - 2.0, 0xfdfbe8 );

		}

		for ( const a of [ - 24, 21 ] ) { box( a - 0.5, a + 0.5, - H.hw + 1.2, H.hw - 1.2, eaves - 2.2, eaves - 1.2, CRANE ); box( a + 2.2, a + 3.2, - H.hw + 1.2, H.hw - 1.2, eaves - 2.2, eaves - 1.2, CRANE ); box( a - 0.2, a + 2.9, - 9, - 6.4, eaves - 2.5, eaves - 1.0, 0x3a3d42 ); box( a + 1.2, a + 1.5, - 7.85, - 7.55, eaves - 5.4, eaves - 2.5, DARK ); }
		// plate stacks and coils along the walls, clear of the lane: solid
		let seed = 11; const rnd = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
		for ( const sd of [ - 1, 1 ] ) for ( let a = - H.half + 8; a < H.half - 10; a += 13 ) {

			const c0 = sd * ( lane + 2.2 + rnd() * 1.5 ), y = gy( a + 4, c0 + sd * 3 ), n = 2 + Math.floor( rnd() * 4 );
			if ( rnd() < 0.72 ) { for ( let k = 0; k < n; k ++ ) box( a + k * 0.15, a + 8 - k * 0.1, c0, c0 + sd * 3.2, y + k * 0.34, y + k * 0.34 + 0.3, k % 2 ? PLATE : 0x5d6268 ); const [ sx, sz ] = h( a + 4, c0 + sd * 1.6 ); S.push( new THREE.BoxGeometry( 8, n * 0.34 + 0.3, 3.2 ).rotateY( yaw ).translate( sx, y + n * 0.17, sz ) ); }
			else for ( let k = 0; k < 3; k ++ ) { const [ x, z ] = h( a + 1.2 + k * 2.6, c0 + sd * 1.3 ), cg = new THREE.CylinderGeometry( 1.05, 1.05, 1.5, 14 ).rotateX( Math.PI / 2 ).rotateY( yaw ).translate( x, y + 1.05, z ); G.push( tint( cg, 0x6f7780 ) ); S.push( cg ); }

		}

		G.push( Q.geo() );
		this.mesh( G, { emissive: 0x262a2f } ); // (the roof keeps the sun out: lit a little from inside)
		// the hall's number over both doors
		const tex = canvasTex( 512, 128, ( x, wd, hh ) => { x.fillStyle = '#20364d'; x.fillRect( 0, 0, wd, hh ); x.fillStyle = '#f2f4f3'; x.font = '900 96px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( 'HALL 4', wd / 2, hh / 2 + 6 ); } );
		for ( const sd of [ - 1, 1 ] ) {

			const a = sd * ( H.half + T / 2 + 0.06 ), [ x, z ] = h( a, 0 ), s = new THREE.Mesh( new THREE.PlaneGeometry( 6.4, 1.6 ).rotateY( Math.atan2( sd * H.u[ 0 ], sd * H.u[ 1 ] ) ), new THREE.MeshLambertMaterial( { map: tex, emissive: 0x222222 } ) );
			s.position.set( x, doorTop( gy( sd * H.half, 0 ) ) + 1.7, z ); s.userData.sh = 1; this.group.add( s );

		}

		this.addSolid( S );

	}

	// ---------- the ramp onto the ship: a steel launch frame on the quay, its deck the kicker's own curve ----------
	buildRamp() {

		const k = K_ON, N = 10, hw = k.w / 2, Q = quads();
		const at = ( u, v, hh ) => { const x = k.x + k.dx * ( u - k.len ) - k.dz * v, z = k.z + k.dz * ( u - k.len ) + k.dx * v; return [ x, this.y0( x, z ) + hh, z ]; };
		const Hh = i => k.h * ( i / N ) ** 2 + 0.03;
		for ( let i = 0; i < N; i ++ ) {

			const u0 = k.len * i / N, u1 = k.len * ( i + 1 ) / N;
			Q.quad( at( u0, - hw + 0.5, Hh( i ) ), at( u0, hw - 0.5, Hh( i ) ), at( u1, hw - 0.5, Hh( i + 1 ) ), at( u1, - hw + 0.5, Hh( i + 1 ) ), i === N - 1 ? YELLOW : i % 2 ? 0x5b6066 : 0x666b71 );
			for ( const sd of [ - 1, 1 ] ) {

				Q.quad( at( u0, sd * ( hw - 0.5 ), Hh( i ) ), at( u0, sd * hw, Hh( i ) ), at( u1, sd * hw, Hh( i + 1 ) ), at( u1, sd * ( hw - 0.5 ), Hh( i + 1 ) ), i % 2 ? YELLOW : 0x1c1d1f );
				Q.quad( at( u0, sd * hw, Hh( i ) ), at( u1, sd * hw, Hh( i + 1 ) ), at( u1, sd * hw, Math.max( 0, Hh( i + 1 ) - 0.5 ) ), at( u0, sd * hw, Math.max( 0, Hh( i ) - 0.5 ) ), 0x20364d );
				if ( i >= 3 ) { Q.quad( at( u1 - 0.14, sd * hw, Hh( i + 1 ) - 0.45 ), at( u1 + 0.14, sd * hw, Hh( i + 1 ) - 0.45 ), at( u1 + 0.14, sd * hw, 0 ), at( u1 - 0.14, sd * hw, 0 ), 0x3a4048 ); Q.quad( at( u1, sd * hw, Hh( i + 1 ) - 0.45 ), at( u1 + 0.2, sd * hw, Hh( i + 1 ) - 0.45 ), at( u0 + 0.2, sd * hw, 0 ), at( u0, sd * hw, 0 ), 0x3a4048 ); } // posts and braces of the frame

			}

		}

		Q.quad( at( k.len, - hw, Hh( N ) ), at( k.len, hw, Hh( N ) ), at( k.len, hw, Hh( N ) - 0.55 ), at( k.len, - hw, Hh( N ) - 0.55 ), 0x20364d );
		for ( let j = 0; j < 8; j ++ ) Q.quad( at( k.len + 0.02, - hw + j * k.w / 8, Hh( N ) - 0.55 ), at( k.len + 0.02, - hw + ( j + 1 ) * k.w / 8, Hh( N ) - 0.55 ), at( k.len + 0.02, - hw + ( j + 1 ) * k.w / 8, Hh( N ) - 0.95 ), at( k.len + 0.02, - hw + j * k.w / 8, Hh( N ) - 0.95 ), j % 2 ? 0xd3211c : 0xf3f2ee );
		this.mesh( [ Q.geo() ] );

	}

	// ---------- the bulk carrier's decks: hatch covers flush in the deck, the plate up to the forecastle, the far side's rail ----------
	buildDeck() {

		const S = [], G = [], Q = quads(), D = SHIP.deck, yaw = Math.atan2( - QU[ 1 ], QU[ 0 ] );
		const P = ( X, W, y ) => { const [ x, z ] = sh( X, W ); return [ x, y, z ]; };
		const box = ( X0, X1, W0, W1, ya, yb, hex, solid, draw = true ) => { const [ x, z ] = sh( ( X0 + X1 ) / 2, ( W0 + W1 ) / 2 ), g = new THREE.BoxGeometry( X1 - X0, yb - ya, W1 - W0 ).rotateY( yaw ).translate( x, ( ya + yb ) / 2, z ); if ( draw ) G.push( tint( g, hex ) ); if ( solid ) S.push( g ); };
		// the deck's own plating (the model's deck lies 2 cm under it, grey; this one takes the paint and the shadows)
		Q.quad( P( SHIP.aft, - SHIP.hw, D ), P( SHIP.aft, SHIP.hw, D ), P( SHIP.fore - 4, SHIP.hw, D ), P( SHIP.fore - 4, - SHIP.hw, D ), 0x565b60 );
		Q.quad( P( SHIP.fore - 4, - SHIP.hw, D ), P( SHIP.fore - 4, SHIP.hw, D ), P( SHIP.fore, SHIP.hw, D + SHIP.fc ), P( SHIP.fore, - SHIP.hw, D + SHIP.fc ), 0x4a4f54 );
		// the fender pontoon (see the ground hook): black steel to the quay's height, a yellow edge on the ship's side
		{ const py = this.world.ground( ...sh( PONTOON[ 1 ] - 10, PONTOON[ 2 ] + 4 ), 1e4 ) - 0.04; box( PONTOON[ 0 ], PONTOON[ 1 ], SHIP.hw + 0.05, 19.6, 0.2, py, 0x24282c, false ); box( PONTOON[ 0 ], PONTOON[ 1 ], SHIP.hw + 0.05, SHIP.hw + 0.35, py, py + 0.02, 0xd8a81e, false ); }
		// four hatch covers where the model has its hatches, flush, in the ship's red, a dark seam round each and across its middle
		for ( const [ X0, X1 ] of [ [ - 50.5, - 30.1 ], [ - 22.1, - 1.7 ], [ 6.2, 26.3 ], [ 35.3, 53.3 ] ] ) {

			Q.quad( P( X0, - 10.1, D + 0.012 ), P( X0, 10.1, D + 0.012 ), P( X1, 10.1, D + 0.012 ), P( X1, - 10.1, D + 0.012 ), 0x3b1418 );
			Q.quad( P( X0 + 0.25, - 9.85, D + 0.02 ), P( X0 + 0.25, - 0.1, D + 0.02 ), P( X1 - 0.25, - 0.1, D + 0.02 ), P( X1 - 0.25, - 9.85, D + 0.02 ), 0x8a2a2e );
			Q.quad( P( X0 + 0.25, 0.1, D + 0.02 ), P( X0 + 0.25, 9.85, D + 0.02 ), P( X1 - 0.25, 9.85, D + 0.02 ), P( X1 - 0.25, 0.1, D + 0.02 ), 0x8a2a2e );

		}

		// deck cargo along the far (starboard) side: 40 ft boxes two high from the deckhouse to the forecastle. They are the wall that keeps a car
		// aboard (the physics of it is the one-faced wall in hook(): a rail's thin solid was gone through in one step, a closed block in two).
		const BOXC = [ 0x1f4e8c, 0x8c2f1f, 0x2e6e4e, 0xc8c9c4, 0xd9772b, 0x31557a ];
		for ( let X = SHIP.aft + 1, i = 0; X + 12.2 <= SHIP.fore - 4; X += 12.5, i ++ ) for ( let t = 0; t < 2; t ++ ) box( X, X + 12.2, - SHIP.hw + 0.1, CARGO_FACE, D + t * 2.62, D + t * 2.62 + 2.59, BOXC[ ( i * 2 + t * 3 ) % BOXC.length ] );
		// the deckhouse's front and the ship's side to the quay: solids only (the model draws them)
		box( - 79, SHIP.aft - 0.5, - 16, 16, D - 0.5, D + 20, 0, true, false );
		box( - 100, 74, SHIP.half - 0.25, SHIP.half + 0.05, SEA_LEVEL - 3, D - 0.6, 0, true, false );
		G.push( Q.geo() );
		const m = this.mesh( G, { polygonOffset: true, polygonOffsetFactor: - 1, polygonOffsetUnits: - 4 } ); m.castShadow = false;
		this.addSolid( S );

	}

	// ---------- the course ----------
	buildCourse() {

		const C = coursePath(), n = C.length, D = COURSE, hY = ( x, z ) => this.hY( x, z ), y0 = ( x, z ) => this.y0( x, z );
		const idx = ( x, z ) => { let k = 0, bd = Infinity; C.forEach( ( p, i ) => { const d = ( p[ 0 ] - x ) ** 2 + ( p[ 1 ] - z ) ** 2; if ( d < bd ) { bd = d; k = i; } } ); return k; };
		// a word on the line `back` metres before the path point nearest ( x, z ), read in the driving direction
		const word = ( text, x, z, back, hh ) => { const k = Math.max( 0, idx( x, z ) - Math.round( back / 3 ) ), p = C[ k ], qq = C[ Math.min( n - 1, k + 1 ) ]; return { text, x: p[ 0 ], z: p[ 1 ], dx: qq[ 0 ] - p[ 0 ], dz: qq[ 1 ] - p[ 1 ], h: hh }; };
		const toe = k => [ k.x - k.dx * k.len, k.z - k.dz * k.len ];
		const V = buildVigur( { path: C, y0, yAt: hY, open: true, noChev: ( x, z ) => inAir( x, z ),
			stop: { x: C[ n - 1 ][ 0 ], z: C[ n - 1 ][ 1 ], yaw: Math.atan2( C[ n - 1 ][ 0 ] - C[ n - 2 ][ 0 ], C[ n - 1 ][ 1 ] - C[ n - 2 ][ 1 ] ) },
			kickers: D.kickers, pillars: D.pillars,
			labels: [ { text: 'START', x: C[ 2 ][ 0 ], z: C[ 2 ][ 1 ], dx: C[ 3 ][ 0 ] - C[ 2 ][ 0 ], dz: C[ 3 ][ 1 ] - C[ 2 ][ 1 ] }, word( 'HALL', ...h( - HALL.half, 0 ), 16 ), word( '180°', ...D.turn.far, 30 ), word( 'SLAALOM', ...D.slalom[ 0 ], 20 ),
				word( 'LAEVALE', ...toe( K_ON ), 16 ), word( 'KAILE', ...toe( K_OFF ), 7, 3.6 ) ] } );
		this.group.add( V.group );
		this.posts.push( ...V.posts );
		// the start line (chequered) across the lane
		const a = C[ 0 ], b = C[ 1 ], yaw = Math.atan2( - ( b[ 1 ] - a[ 1 ] ), b[ 0 ] - a[ 0 ] );
		const chk = canvasTex( 256, 32, x => { for ( let i = 0; i < 16; i ++ ) for ( let j = 0; j < 2; j ++ ) { x.fillStyle = ( i + j ) % 2 ? '#111' : '#f4f4f0'; x.fillRect( i * 16, j * 16, 16, 16 ); } } );
		chk.rotation = Math.PI / 2; chk.center.set( 0.5, 0.5 );
		const line = new THREE.Mesh( new THREE.PlaneGeometry( 1.5, D.gw + 1.4 ).rotateX( - Math.PI / 2 ).rotateY( yaw ), new THREE.MeshLambertMaterial( { map: chk, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 12 } ) );
		line.position.set( a[ 0 ], hY( a[ 0 ], a[ 1 ] ) + 0.04, a[ 1 ] ); line.userData.sh = 1;
		this.group.add( line );
		// cones: the slalom's, a pair at the quay ramp's foot, and one either side of the lane every 30 m where nothing else marks it
		const spots = D.slalom.map( p => p.slice() ), hwG = D.gw / 2 + 0.9, K = D.kickers;
		for ( const sd of [ - 1, 1 ] ) for ( const u of [ 0, 6 ] ) spots.push( [ K_ON.x - K_ON.dx * ( K_ON.len + u ) - K_ON.dz * sd * ( K_ON.w / 2 + 0.5 ), K_ON.z - K_ON.dz * ( K_ON.len + u ) + K_ON.dx * sd * ( K_ON.w / 2 + 0.5 ) ] );
		const lineNear = ( x, z, r, skip ) => { for ( let i = 0; i < n; i ++ ) { if ( Math.abs( i - skip ) < 14 ) continue; const p = C[ i ]; if ( ( p[ 0 ] - x ) ** 2 + ( p[ 1 ] - z ) ** 2 < r * r ) return true; } return false; };
		const v3 = new THREE.Vector3();
		for ( let i = 10; i < n - 6; i += 10 ) for ( const sd of [ - 1, 1 ] ) {

			const p = C[ i ], pp = C[ Math.max( 0, i - 1 ) ], r = C[ Math.min( n - 1, i + 1 ) ], L = Math.hypot( r[ 0 ] - pp[ 0 ], r[ 1 ] - pp[ 1 ] ) || 1;
			const x = p[ 0 ] + ( r[ 1 ] - pp[ 1 ] ) / L * hwG * sd, z = p[ 1 ] - ( r[ 0 ] - pp[ 0 ] ) / L * hwG * sd;
			if ( inHall( x, z, 6 ) || inAir( x, z ) || inAir( ...p ) || deckY( x, z ) !== null || deckY( ...p ) !== null || lineNear( x, z, hwG - 0.5, i ) || K.some( k => Math.hypot( k.x - x, k.z - z ) < 30 ) ) continue;
			if ( this.world.harbourWater( x, z ) !== false || this.world.harbourWater( x + ( x - p[ 0 ] ) * 0.4, z + ( z - p[ 1 ] ) * 0.4 ) !== false ) continue; // not on the quay's edge
			if ( spots.some( s => ( s[ 0 ] - x ) ** 2 + ( s[ 1 ] - z ) ** 2 < 36 ) ) continue;
			if ( this.world.closest( v3.set( x, hY( x, z ) + 0.5, z ), 1.2 ) ) continue; // not inside a wall or the map's own things
			spots.push( [ x, z ] );

		}

		const mesh = new THREE.InstancedMesh( coneGeometry(), new THREE.MeshLambertMaterial( { vertexColors: true } ), spots.length );
		mesh.frustumCulled = false; mesh.userData.sh = 1;
		this.coneMesh = mesh;
		this.cones = spots.map( ( [ x, z ], i ) => {

			const c = { x, z, y: hY( x, z ), h: 0.75, r: 0.22, i, x0: x, z0: z, down: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), t: 0 };
			c.what = 'cones'; c.fell = ( dx, dz ) => this.knock( c, dx, dz );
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
