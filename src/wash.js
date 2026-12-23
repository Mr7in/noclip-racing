import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import DATA from './wash-data.json';
import { bake, stagger } from './reveal.js';
import { paint, lettering, letterAspect } from './fuel-kit.js';
import { CoinWash, PROGS, PANELS, TIME } from './coinwash.js';
import { GLOSS_M } from './dirt.js';
import { buildRig, barShow, barSet, barHide, PASS, PORTAL_STAGES, TUNNEL_STAGES } from './wash-show.js';
import { WASH_W } from './fuel-kristiine.js';

// Car washes (Martin, 18 Dec 2026; .claude/rules/carwash.md). src/wash-data.json comes from scripts/wash/wash.py: the car washes
// OpenStreetMap has inside the game's area, each checked over the 10 cm orthophoto, in three kinds:
//   t 0  drive-through (automaatpesula, pesutänav): a hall with a lane, the car is taken through and comes out clean. Where
//        the far end is shut (thru 0) it drives in, is washed and backs out.
//   t 1  self-service (selvepesula, mündipesula): bays side by side under a roof; stop in one and wash the car yourself
//        with the lance (mouse, right stick or finger). Since 23 Dec 2026 this is Mündipesu, a game against the clock with
//        three programs, panels, a streak and a medal: the rules are src/coinwash.js, this file aims, draws and sounds it.
//   t 2  hand wash (käsipesula): a marked place in front of the building; stop there and the car is washed for you.
// A wash's frame: origin c, `u` the way the car drives (into the hall or the bay, at the wall for a hand wash), v = ( -uz, ux )
// across it; l along u, w across (all lanes or bays together).
// This file: the list and its keys (the collection in modes.js), the buildings' cuts (world.js, facades.js), the structures
// (built when the car comes near, solid like the fuel stations' columns) and the three washes themselves (tick / drive / camera).

const CH = [ 'Jazz Pesulad', 'Circle K', 'Olerex', 'Neste', 'Smartwash', 'Aqua Pesulad', 'Linnapesulad', 'Nutipesu', 'NB Autopesula', 'Pese Ise', 'Mündipesula' ];
export const WASH_KIND = [ 'Automaatpesula', 'Iseteeninduspesula', 'Käsipesula' ];
export const WASHES = DATA.map( d => ( { k: d.k, n: d.n, ch: d.ch || WASH_KIND[ d.t ], t: d.t, x: d.c[ 0 ], z: d.c[ 1 ], ux: d.u[ 0 ], uz: d.u[ 1 ], l: d.l, w: d.w, bays: d.bays || 1, thru: !! d.thru, cut: d.cut || 0 } ) );
export const WASH_TOTAL = {};
for ( const w of WASHES ) WASH_TOTAL[ w.ch ] = ( WASH_TOTAL[ w.ch ] || 0 ) + 1;
void CH;

// The map's building under a wash the game builds itself is cut away, all of it inside the rectangle (an open cut, see
// passages.js passageCaps: a wall stays where the building goes on), and so are the photo model's walls there.
// The map's block is often a little bigger than the outline the plan was made from: in front of a door (both ends of a hall
// the car drives through, the open sides of a roof) the cut reaches 2.5 m further, so no slice of wall is left standing there.
const rectOf = ( w, m ) => { const e = w.t === 2 ? m : 2.5; return [ w.x, w.z, w.ux, w.uz, - w.l / 2 - e, w.l / 2 + ( w.thru ? e : m ), - w.w / 2 - m, w.w / 2 + m, 1000 ]; };
export const WASH_CUTS = WASHES.filter( w => w.cut ).map( w => [ ...rectOf( w, 0.35 ), 1, w.t === 2 ? 0 : w.thru ? 3 : 1 ] ); // (the last number: no wall is put across a door, passages.js passageCaps)
export const WASH_PHOTO_CUTS = WASHES.filter( w => w.cut ).map( w => rectOf( w, 1 ) );

// inside a hall the game builds, or in its doors' way (2.5 m out): world.js keeps other cuts' closing walls out of it
export function washLane( x, z ) { for ( const w of WASHES ) { if ( w.t !== 0 || ! w.cut || Math.abs( w.x - x ) > 40 || Math.abs( w.z - z ) > 40 ) continue; const dx = x - w.x, dz = z - w.z, a = dx * w.ux + dz * w.uz, c = - dx * w.uz + dz * w.ux; if ( a > - w.l / 2 - 2.6 && a < w.l / 2 + ( w.thru ? 2.6 : - 0.3 ) && Math.abs( c ) < w.w / 2 + 0.2 ) return true; } return false; }

const local = ( w, x, z ) => { const dx = x - w.x, dz = z - w.z; return [ dx * w.ux + dz * w.uz, - dx * w.uz + dz * w.ux ]; }; // [ along u, across ]
const lanes = w => { const n = w.bays, out = []; for ( let i = 0; i < n; i ++ ) out.push( - w.w / 2 + ( i + 0.5 ) * w.w / n ); return out; };

// the wash a point is at: { w, a, c, lane (its middle across), dir (+1: the way of u, -1 from the far end) } or null
export function washAt( x, z, fx, fz ) {

	for ( const w of WASHES ) {

		if ( Math.abs( w.x - x ) > 60 || Math.abs( w.z - z ) > 60 ) continue;
		const [ a, c ] = local( w, x, z ), L = lanes( w ), lane = L.reduce( ( b, q ) => Math.abs( q - c ) < Math.abs( b - c ) ? q : b ), f = fx * w.ux + fz * w.uz;
		if ( w.t === 0 ) {

			if ( Math.abs( c - lane ) > 1.5 ) continue;
			if ( a > - w.l / 2 - 7 && a < - w.l / 2 + 0.8 && f > 0.75 ) return { w, a, c, lane, dir: 1 };
			if ( w.thru && a < w.l / 2 + 7 && a > w.l / 2 - 0.8 && f < - 0.75 ) return { w, a, c, lane, dir: - 1 };

		} else if ( Math.abs( a ) < w.l / 2 + ( w.t === 2 ? 0.6 : - 0.4 ) && Math.abs( c ) < w.w / 2 + ( w.t === 2 ? 0.6 : 0 ) ) return { w, a, c, lane, dir: f >= 0 ? 1 : - 1 };

	}

	return null;

}

export function nearestWash( x, z, skip ) {

	let best = null, bd = 1e9;
	for ( const w of WASHES ) { if ( skip && skip( w ) ) continue; const d = Math.hypot( w.x - x, w.z - z ); if ( d < bd ) { bd = d; best = w; } }
	return { w: best, d: bd };

}

// ---------- looks ----------
// The fuel chains keep their fuel stations' colours (fuel-kit.js, read off the chains' own stations). Jazz is blue; every
// other wash is plain: a white steel roof and a dark band with the name in white. Names are plain lettering, never a logo.
const LOOK = { 'Circle K': [ 0xda291c, '#ffffff' ], Olerex: [ 0xffd200, '#111111' ], Neste: [ 0x0056a4, '#ffffff' ], 'Jazz Pesulad': [ 0x12408f, '#ffffff' ] };
const lookOf = w => LOOK[ w.ch ] || [ 0x2b3038, '#ffffff' ];
const C = { steel: 0xe9ecee, wall: 0xcfd4d8, dark: 0x23262b, frame: 0x3a4048, floor: 0x55595e, blue: 0x2f7fd0, yellow: 0xf2c200, lamp: 0xfff6e0 };

let SPRAY = null;
const NEAR = 420, FAR = 800, DETAIL = 110;

export class Wash {

	// o: { dirt, onDone( w, dirtBefore, full ), hint( text ), t } (main.js)
	constructor( world, scene, o ) {

		this.world = world; this.o = o; this.dirt = o.dirt;
		this.group = new THREE.Group(); scene.add( this.group );
		this.items = WASHES.map( w => ( { w, state: 0, mesh: null, live: null, bvh: null, box: null, rigs: null } ) );
		this.seq = null; // a drive-through or a hand wash in progress
		this.gun = null; // a self-service wash in progress
		this.dwell = 0; this.at = null; this.done = null; // standing in a bay
		this.aim = new THREE.Vector2( 0, - 0.1 ); this.orbit = 0;
		this.ray = new THREE.Raycaster(); this._m = new THREE.Matrix4(); this._p = new THREE.Vector3(); this._q = new THREE.Vector3();
		this.hud = null; this.jet = null; this.hiss = null;
		// the pay terminal by a drive-through's way in, one model for all of them (scripts/models/build-washterm.mjs)
		{ const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder ); this.term = L.loadAsync( './models/washterm.glb' ).then( g => { g.scene.traverse( o => { if ( o.isMesh ) { o.material.metalness = 0; o.material.roughness = 0.5; } } ); return g.scene; } ).catch( () => null ); }
		this.hook();
		addEventListener( 'pointermove', e => { if ( this.gun ) this.aim.set( e.clientX / innerWidth * 2 - 1, - ( e.clientY / innerHeight * 2 - 1 ) ); } );
		addEventListener( 'pointerdown', e => { if ( this.gun && ! ( e.target && e.target.closest && e.target.closest( '#coinhud' ) ) ) this.aim.set( e.clientX / innerWidth * 2 - 1, - ( e.clientY / innerHeight * 2 - 1 ) ); } );
		// 1, 2, 3 pick the lance's program while a coin wash runs (before the game's own keys see them)
		addEventListener( 'keydown', e => { if ( ! this.gun || e.repeat ) return; const i = [ 'Digit1', 'Digit2', 'Digit3' ].indexOf( e.code ); if ( i < 0 ) return; e.stopImmediatePropagation(); e.preventDefault(); this.prog( i ); }, true );
		window.__wash = this; // for the test tools

	}

	get busy() { return !! this.seq; } // the car is driven by the wash (main.js skips vehicle.update)

	// solid for the car, like the fuel stations' columns (fuel.js hook)
	hook() {

		const W = this.world, closest = W.closest.bind( W ), me = this, tmp = {};
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			for ( const it of me.items ) {

				if ( ! it.bvh || it.box.distanceToPoint( p ) > ( best ? best.distance : maxD ) ) continue;
				const h = it.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: h.point.clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			return best;

		};

	}

	// build what is near, hide what is far (every frame, with the car's place)
	update( x, z ) {

		for ( const it of this.items ) {

			const d = Math.hypot( x - it.w.x, z - it.w.z );
			if ( it.state === 0 && d < NEAR ) {

				it.state = 1;
				const [ tx, ty ] = this.world.tileKey( it.w.x + 542000, - it.w.z + 6589000 );
				Promise.all( [ this.term, this.world.loadTerrain( tx, ty ) ] ).then( ( [ term ] ) => this.build( it, term ) ).catch( e => { console.warn( 'wash', e ); it.state = 0; } );

			}

			if ( it.mesh ) {

				it.mesh.visible = d < FAR; it.live.visible = d < DETAIL;
				const near = d < DETAIL;
				if ( it.near !== near ) { it.near = near; it.mesh.traverse( o => { if ( o.userData.detail ) o.visible = near; } ); }

			}

		}

	}

	build( it, term ) {

		const W = this.world, w = it.w, grp = new THREE.Group(), live = new THREE.Group(), solid = [];
		const vx = - w.uz, vz = w.ux, yaw = Math.atan2( w.ux, w.uz ), HL = w.l / 2, HW = w.w / 2;
		const at = ( a, c ) => [ w.x + w.ux * a + vx * c, w.z + w.uz * a + vz * c ];
		const gy = ( a, c ) => W.height( ...at( a, c ) ) + 0.07;
		let y0 = - Infinity, yMin = Infinity;
		for ( const [ a, c ] of [ [ - HL, - HW ], [ HL, - HW ], [ HL, HW ], [ - HL, HW ], [ 0, 0 ] ] ) { const y = gy( a, c ); y0 = Math.max( y0, y ); yMin = Math.min( yMin, y ); }
		it.y0 = y0;
		// a box: `la` long along u, `lc` across, from y up by h; hard: the car cannot pass
		const box = ( la, h, lc, a, c, y, mat, hard, detail ) => {

			const g = new THREE.BoxGeometry( lc, h, la ); g.rotateY( yaw ); const [ x, z ] = at( a, c ); g.translate( x, y + h / 2, z );
			const m = new THREE.Mesh( g, mat ); m.castShadow = ! detail; m.receiveShadow = true; if ( detail ) m.userData.detail = 1; grp.add( m );
			if ( hard ) solid.push( g );
			return m;

		};
		// lettering on a face that looks along -u (side 1) or +u (side -1), at a (the face), c (middle), y (middle)
		const letters = ( str, ink, h, a, c, y, side ) => {

			const wd = Math.min( h / letterAspect( str ), w.w * 0.9 ), m = new THREE.Mesh( new THREE.PlaneGeometry( wd, h ), lettering( str, ink ) );
			const [ x, z ] = at( a, c ); m.position.set( x, y, z ); m.rotation.y = yaw + ( side > 0 ? Math.PI : 0 ); m.userData.detail = 1; grp.add( m );

		};
		const [ band, ink ] = lookOf( w ), mSteel = paint( C.steel ), mWall = paint( C.wall ), mDark = paint( C.dark ), mFrame = paint( C.frame ), mBand = paint( band );
		const name = w.n.length <= 22 ? w.n : w.ch;
		const L = lanes( w );
		const extras = [];

		if ( w.t === 0 ) {

			const H = 4.3, DW = Math.min( 3.6, w.w / w.bays - 0.9 ), DH = 3.0, base = yMin - 0.5, host = ! w.cut; // host: the lane runs through a building the game built elsewhere (Kristiine)
			if ( ! host ) {

				// (the walls run 5 cm up into the roof slab: their tops lay in its underside and fought there, flat.py 21 Dec 2026)

				// the hall: two long walls, a flat roof, an end wall with a door a lane (the far end shut where the car backs out)
				for ( const s of [ - 1, 1 ] ) box( w.l, y0 + H + 0.05 - base, 0.24, 0, s * ( HW - 0.12 ), base, mWall, true );
				box( w.l + 0.5, 0.26, w.w + 0.5, 0, 0, y0 + H, mSteel );
				for ( const e of [ - 1, 1 ] ) {

					const a = e * ( HL - 0.12 );
					if ( e > 0 && ! w.thru ) { box( 0.24, y0 + H + 0.05 - base, w.w, a, 0, base, mWall, true ); continue; }
					let c0 = - HW;
					for ( const lc of L ) { box( 0.24, y0 + H + 0.05 - base, lc - DW / 2 - c0, a, ( c0 + lc - DW / 2 ) / 2, base, mWall, true ); c0 = lc + DW / 2; box( 0.24, H - DH + 0.05, DW, a, lc, y0 + DH, mWall ); box( 0.3, 0.14, DW + 0.3, a, lc, y0 + DH - 0.14, mFrame, false, true ); for ( const s of [ - 1, 1 ] ) box( 0.3, DH, 0.14, a, lc + s * ( DW / 2 + 0.07 ), y0, mFrame, false, true ); }
					box( 0.24, y0 + H + 0.05 - base, HW - c0, a, ( c0 + HW ) / 2, base, mWall, true );
					// the band with the name over the doors
					box( 0.1, 0.9, w.w + 0.5, e * ( HL + 0.06 ), 0, y0 + H - 0.75, mBand );
					letters( name, ink, 0.64, e * ( HL + 0.12 ), 0, y0 + H - 0.3, e < 0 ? 1 : - 1 );

				}

			}

			// in each lane: the wash's own equipment and its show (src/wash-show.js): a gantry in a short hall, nine stations in a wash street
			it.rigs = [];
			for ( const lc of L ) {

				box( w.l - 2, 0.05, 0.3, 0, lc, y0 + ( host ? 3.5 : H - 0.06 ), paint( C.lamp ), false, true );
				const rig = buildRig( { l: w.l, LW: host ? WASH_W : Math.min( 5.4, w.w / w.bays - 0.3 ), H: host ? 3.2 : H, chain: LOOK[ w.ch ] ? band : 0x1f5fc4, thru: w.thru, host, DW, DH } );
				// on sloping ground the car rides the ground, not the hall's level floor: the equipment lies along the ground's line
				// through the two doors (Jazz at Ülemiste: 0.9 m from end to end, the brushes hung in the air over the car)
				const ya = gy( - HL + 0.6, lc ), yb = gy( HL - 0.6, lc ), lean = ! host && ( Math.abs( yb - ya ) > 0.12 || y0 - ( ya + yb ) / 2 > 0.1 );
				const [ x, z ] = at( 0, lc ); rig.group.rotation.order = 'YXZ'; rig.group.position.set( x, lean ? ( ya + yb ) / 2 : y0, z ); rig.group.rotation.y = yaw; rig.pitch = lean ? Math.atan2( yb - ya, w.l - 1.2 ) : 0; rig.group.rotation.x = - rig.pitch; rig.y0 = lean ? Math.min( ya, yb ) : y0; rig.yaw = yaw;
				live.add( rig.group ); it.rigs.push( { lane: lc, rig } );

			}

			// the pay terminal on the driver's side of the way in (public/models/washterm.glb), the screen towards the car; a small thing: only near, no shadow pass
			if ( term ) { const lc = L[ 0 ] - DW / 2 - 0.8, t = term.clone(), [ x, z ] = at( - HL - 2.3, lc ); t.position.set( x, gy( - HL - 2.3, lc ) - 0.05, z ); t.rotation.y = yaw + Math.PI / 2; t.traverse( o => { if ( o.isMesh ) { o.userData.detail = 1; o.castShadow = false; } } ); t.userData.detail = 1; extras.push( t ); box( 0.7, 1.7, 0.85, - HL - 2.3, lc, y0 - 0.3, mDark, true ).visible = false; }
			// a signal by the way in: green when the wash is free
			{ const lc = L[ 0 ] - DW / 2 - 0.5; box( 0.12, 2.4, 0.12, - HL - 0.6, lc, y0, mFrame, true, true ); box( 0.2, 0.5, 0.26, - HL - 0.6, lc, y0 + 2.4, mDark, false, true ); const lamp = box( 0.04, 0.16, 0.16, - HL - 0.72, lc, y0 + 2.58, new THREE.MeshBasicMaterial( { color: 0x3cff6a } ), false, true ); live.add( lamp ); it.signal = lamp; }

		} else if ( w.t === 1 ) {

			// bays under one roof: partitions between them, a column at each partition's ends, the band with the name on both open sides
			const H = 3.7, base = yMin - 0.4, bw = w.w / w.bays, parts = new THREE.Group(); it.parts = parts;
			box( w.l + 1.2, 0.2, w.w + 0.4, 0, 0, y0 + H, mSteel );
			for ( const e of [ - 1, 1 ] ) {

				box( 0.1, 0.9, w.w + 0.4, e * ( HL + 0.56 ), 0, y0 + H - 0.7, mBand );
				if ( e < 0 || w.thru ) letters( name, ink, 0.58, e * ( HL + 0.62 ), 0, y0 + H - 0.25, e < 0 ? 1 : - 1 );

			}

			for ( const s of [ - 1, 1 ] ) box( w.l + 1.2, 0.9, 0.1, 0, s * ( HW + 0.16 ), y0 + H - 0.7, mBand );
			const pb = ( la, h, lc, a, c, y, mat, hard ) => { const m = box( la, h, lc, a, c, y, mat, hard, true ); grp.remove( m ); parts.add( m ); return m; };
			for ( let i = 0; i <= w.bays; i ++ ) {

				const c = - HW + i * bw;
				pb( w.l * 0.84, 2.7 + y0 - base, 0.12, 0, c, base, mWall, true );
				for ( const e of [ - 1, 1 ] ) { const m = pb( 0.16, y0 + H - base, 0.16, e * ( HL - 0.1 ), c, base, mFrame, true ); m.castShadow = true; m.userData.detail = 0; } // (the columns go with the partitions while the lance is out: one stood between the eye and the car at every turn of the view)
				if ( i < w.bays ) {

					const m = c + bw / 2;
					pb( 0.5, 0.03, bw - 1.6, 0, m, y0 - 0.01, mDark ); // the drain
					pb( 0.5, 0.7, 0.14, - HL * 0.3, c + 0.14, y0 + 1.0, paint( C.blue ) ); pb( 0.06, 1.1, 0.06, - HL * 0.3 + 0.5, c + 0.16, y0 + 0.7, mFrame ); // the coin box and the lance in its holder
					box( w.l * 0.5, 0.05, 0.3, 0, m, y0 + H - 0.05, paint( C.lamp ), false, true );

				}

			}

			if ( ! w.thru ) pb( 0.12, 2.7 + y0 - base, w.w, HL - 0.2, 0, base, mWall, true );
			bake( parts, { colors: true, detail: 1.6 } ); stagger( parts ); grp.add( parts );

		} else {

			// a hand wash: the place marked on the yard, a board with the name by the wall
			const y = y0 - 0.03;
			for ( const s of [ - 1, 1 ] ) box( w.l, 0.02, 0.1, 0, s * HW, y, paint( C.blue ), false, true );
			box( 0.1, 0.02, w.w, - HL, 0, y, paint( C.blue ), false, true );
			box( 0.1, 2.3, 0.1, HL - 0.2, - HW - 0.5, y0, mFrame, true );
			box( 0.08, 0.8, 2.6, HL - 0.2, - HW - 0.5, y0 + 2.3, mBand );
			{ const s = name.length > 14 ? 'KÄSIPESULA' : name, h = Math.min( 0.46, 2.4 * letterAspect( s ) ), m = new THREE.Mesh( new THREE.PlaneGeometry( h / letterAspect( s ), h ), lettering( s, ink ) ), [ x, z ] = at( HL - 0.26, - HW - 0.5 ); m.position.set( x, y0 + 2.7, z ); m.rotation.y = yaw + Math.PI; m.userData.detail = 1; grp.add( m ); }

		}

		const keep = grp.children.filter( o => o === it.parts );
		for ( const o of keep ) grp.remove( o );
		bake( grp, { colors: true, detail: 1.6 } );
		for ( const o of keep ) grp.add( o );
		for ( const o of extras ) grp.add( o );
		stagger( grp ); stagger( live );
		this.group.add( grp, live );
		it.mesh = grp; it.live = live;
		if ( solid.length ) {

			const all = mergeGeometries( solid.map( g => { const q = g.index ? g.toNonIndexed() : g.clone(); q.deleteAttribute( 'uv' ); q.deleteAttribute( 'normal' ); return q; } ) );
			it.bvh = new MeshBVH( all ); all.computeBoundingBox(); it.box = all.boundingBox;

		}

		it.state = 2;

	}

	item( w ) { return this.items.find( it => it.w === w ); }

	// ---------- the washes ----------
	// every frame in the street. v: the vehicle; free: free roam (no race, no cutscene, not held); ctl: the raw controls
	tick( dt, v, free, ctl ) {

		const D = this.dirt;
		if ( this.seq ) return; // drive() moves it
		if ( this.gun ) return this.gunTick( dt, v, ctl );
		if ( ! free ) { this.dwell = 0; return; }
		const f = this._p.set( 0, 0, 1 ).applyQuaternion( v.quat ), kmh = Math.abs( v.speed ) * 3.6, q = washAt( v.pos.x, v.pos.z, f.x, f.z );
		if ( ! q ) { this.dwell = 0; this.done = null; this.lastW = null; return; }
		if ( q.w.t === 0 ) {

			// drive up to the door, slowly, nose in: the wash takes the car
			if ( kmh < 30 && this.done !== q.w && ( q.dir > 0 ? v.speed > - 0.5 : v.speed > - 0.5 ) ) this.start( q, v );
			return;

		}

		if ( this.done === q.w ) return;
		if ( kmh > 3 ) { this.dwell = 0; return; }
		this.dwell += dt;
		if ( q.w.t === 1 && this.dwell > 0.8 ) {

			if ( D.lvl < 0.03 ) { this.done = q.w; this.o.onDone( q.w, D.lvl, true ); return; } // nothing to wash: the wash is still found
			// Mündipesu: the coin drops, a moment later the clock runs (src/coinwash.js)
			this.gun = { w: q.w, lane: q.lane, t: 0, lvl0: D.lvl, yaw: v.yaw, it: this.item( q.w ), game: new CoinWash( D ), intro: 1.5, hb: true, sec: - 1 };
			this.orbit = 0.9; this.aim.set( 0, - 0.1 );
			if ( this.gun.it && this.gun.it.parts ) this.gun.it.parts.visible = false; // the partitions would stand between the camera and the car
			this.coinShow(); this.tone( 2400, 0.07, 0.16 ); this.tone( 3300, 0.12, 0.14, 0.09 );

		} else if ( q.w.t === 2 && this.dwell > 1.2 ) {

			this.seq = { w: q.w, hand: true, t: 0, dur: 2.6, lvl0: D.lvl, x: v.pos.x, z: v.pos.z, yaw: v.yaw, y: v.pos.y - 0.62 };
			this.hudShow( this.o.t( 'KÄSIPESU' ), '' );

		}

	}

	start( q, v ) {

		const w = q.w, dir = q.dir, it = this.item( w ), R = it && it.rigs && it.rigs.reduce( ( b, r ) => Math.abs( r.lane - q.lane ) < Math.abs( b.lane - q.lane ) ? r : b ), rig = R && R.rig;
		if ( ! rig ) return; // the hall is not built yet
		// in the frame of the way through: s along it from the hall's middle, e across from the lane's middle
		const a0 = q.a * dir, e0 = ( q.c - q.lane ) * dir, yaw = Math.atan2( w.ux * dir, w.uz * dir );
		let dy = v.yaw - yaw; while ( dy > Math.PI ) dy -= 2 * Math.PI; while ( dy < - Math.PI ) dy += 2 * Math.PI;
		const HL = w.l / 2, sp = rig.tunnel ? Math.max( 2.2, Math.min( 3.2, ( w.l + 6 ) / 13 ) ) : 2.6;
		this.seq = { w, it, rig, dir, lane: q.lane, a: a0, a0, e0, dy0: dy, yaw, sp, v0: Math.max( 0.5, Math.abs( v.speed ) ), y: v.pos.y - 0.62, lvl0: this.dirt.lvl, t: 0, back: ! w.thru, phase: 0, tw: - 1, out: 0,
			stop: Math.min( - 0.2, HL - 5.2 ), end: HL + 5.2 };
		rig.group.rotation.y = rig.yaw + ( dir < 0 ? Math.PI : 0 ); rig.group.rotation.x = - rig.pitch * dir; rig.group.updateMatrixWorld( true ); // (the stations stand in the order the car meets them)
		rig.begin( this.group.parent, this.o.audio, this.dirt );
		if ( it && it.signal ) it.signal.material.color.setHex( 0xff3b30 );
		this.tone( 660, 0.12, 0.12 ); this.tone( 990, 0.18, 0.12, 0.1 );
		barShow( ( w.n.length <= 26 ? w.n : w.ch ) + ( rig.tunnel ? ' | ' + this.o.t( 'PESUTÄNAV' ) : ' | ' + this.o.t( 'AUTOPESU' ) ), rig.tunnel ? TUNNEL_STAGES : PORTAL_STAGES, this.o.t, this.o.t( 'Käsipidur: jäta vahele' ) );

	}

	get show() { return ( this.seq && this.seq.rig ) || this.hold ? 1 : null; } // the show's own cameras are on (main.js updateCamera)

	showCamera( camera, dt ) { const S = this.seq || this.hold; S.rig.camera( camera, S.a, S.rig.tunnel ? 1 : S.phase, Math.max( 0, Math.min( 0.999, S.tw / ( 4 * PASS ) ) ), S.back, dt ); }

	// instead of vehicle.update while a wash has the car (main.js): the car is put on the lane by the clock
	drive( v, world, dt, ctl ) {

		const S = this.seq, D = this.dirt, w = S.w;
		S.t += dt;
		if ( S.hand ) {

			// a hand wash: the car stands, the dirt goes from nose to tail
			D.wipe( S.t / S.dur * 1.05 );
			v.pos.set( S.x, S.y + 0.62, S.z ); v.vpos.copy( v.pos ); v.vel.set( 0, 0, 0 ); v.angVel.set( 0, 0, 0 ); v.throttle = 0; v.rpm = 900;
			if ( S.t >= S.dur ) this.finish( v, 0 );
			return;

		}

		const skip = ctl && ctl.handbrake && S.t > 0.6, HL = w.l / 2, rig = S.rig;
		let sp = S.sp;
		if ( rig.tunnel ) {

			// a wash street: carried through at one speed, the stations do their work as the car passes
			sp = S.v0 + ( S.sp - S.v0 ) * Math.min( 1, S.t / 1.2 );
			S.a += sp * dt;
			if ( skip || S.a >= S.end ) return this.finish( v, S.sp );

		} else if ( S.phase === 0 ) {

			// in: from the speed the car came with, slower and slower to the place under the gantry
			sp = Math.min( S.v0 + ( S.sp - S.v0 ) * Math.min( 1, S.t / 1.0 ), 0.5 + ( S.stop - S.a ) * 1.5 );
			S.a += sp * dt;
			if ( skip ) S.a = S.stop;
			if ( S.a >= S.stop - 0.02 ) { S.a = S.stop; S.phase = 1; S.tw = 0; sp = 0; this.tone( 180, 0.25, 0.12, 0, 'square' ); }

		} else if ( S.phase === 1 ) {

			// the show: four passes of the gantry
			sp = 0; S.tw += dt;
			if ( skip || S.tw >= 4 * PASS + 0.35 ) { S.phase = 2; S.out = 0; S.tw = 4 * PASS; D.clean(); D.gloss = GLOSS_M * 0.6; D.push(); this.tone( 880, 0.2, 0.13 ); this.tone( 1320, 0.32, 0.12, 0.09 ); }

		} else {

			// out: on through the far door, or back the way it came where that end is shut
			S.out += dt; sp = Math.min( S.sp, 0.4 + S.out * 2.2 ) * ( S.back ? - 1 : 1 ); S.a += sp * dt;
			if ( skip ) S.a = S.back ? - HL - 5.5 : S.end;
			if ( S.back ? S.a <= - HL - 5.5 : S.a >= S.end ) return this.finish( v, S.back ? 0 : S.sp );

		}

		// onto the lane's middle and straight within the first metres
		const k = Math.max( 0, 1 - ( S.a - S.a0 ) / 3.5 ), e = S.phase ? 0 : S.e0 * k * k * ( 3 - 2 * k ), yaw = S.yaw + ( S.phase ? 0 : S.dy0 * k * k );
		const a = S.a * S.dir, c = S.lane + e * S.dir, x = w.x + w.ux * a - w.uz * c, z = w.z + w.uz * a + w.ux * c;
		const g = world.ground( x, z, S.y + 1.5 ); S.y += ( g - S.y ) * Math.min( 1, dt * 10 );
		v.pos.set( x, S.y + 0.62, z ); v.vpos.copy( v.pos );
		v.quat.setFromAxisAngle( this._q.set( 0, 1, 0 ), yaw );
		v.vel.set( Math.sin( yaw ) * sp, 0, Math.cos( yaw ) * sp ); v.angVel.set( 0, 0, 0 );
		for ( const wh of v.wheels ) { wh.omega = sp / ( v.radius || 0.32 ); wh.kappa = 0; wh.rho = 0; wh.slide = 0; wh.alpha = 0; }
		v.steer = 0; v.drift = 0; v.slide = 0; v.throttle = 0; v.boost = 0; v.impact = 0; v.gear = sp < 0 ? - 1 : 1; v.rpm = 900;
		// the equipment, the foam and the water on the car, the lights, the sound, the bar
		if ( S.phase < 2 || rig.tunnel ) barSet( rig.step( dt, S.a, rig.tunnel ? - 1 : S.phase === 1 ? S.tw : - 1, this.o.few ? this.o.few() : 1 ) );
		else { rig.step( dt, S.a, 4 * PASS, this.o.few ? this.o.few() : 1 ); barSet( - 1 ); }

	}

	finish( v, sp ) {

		const S = this.seq; this.seq = null;
		const before = S.lvl0;
		this.dirt.clean();
		if ( ! S.hand ) { const yaw = S.yaw; v.vel.set( Math.sin( yaw ) * sp, 0, Math.cos( yaw ) * sp ); v.gear = 1; if ( S.rig ) { S.rig.end(); this.lastRig = S.rig; this.dirt.gloss = GLOSS_M * 0.6; this.dirt.push(); } if ( S.rig && ! S.back && sp > 0 && S.a >= S.end - 0.1 ) { this.hold = S; S.holdT = 1.3; S.phase = 2; } if ( S.it && S.it.signal ) S.it.signal.material.color.setHex( 0x3cff6a ); barHide(); }
		this.done = S.w; this.dwell = 0;
		this.hudHide();
		this.o.onDone( S.w, before, true );

	}

	// ---------- Mündipesu: the coin wash ----------
	prog( i ) { const G = this.gun; if ( G && G.game.setProg( i ) ) { this.tone( 420 + i * 160, 0.05, 0.1, 0, 'square' ); this.coinProg(); } }

	gunTick( dt, v, ctl ) {

		const G = this.gun, D = this.dirt, cam = this.o.camera, K = G.game;
		G.t += dt;
		// the right stick moves the aim (a pad has no pointer); the steering turns the view round the car, and so does the aim
		// held at the picture's edge (a mouse or a finger alone can walk round the car)
		if ( ctl ) { this.orbit += ( ctl.steer || 0 ) * dt * 1.8; if ( ctl.lookX || ctl.lookY ) { this.aim.x = Math.max( - 1, Math.min( 1, this.aim.x + ( ctl.lookX || 0 ) * dt * 1.4 ) ); this.aim.y = Math.max( - 1, Math.min( 1, this.aim.y - ( ctl.lookY || 0 ) * dt * 1.4 ) ); } }
		if ( Math.abs( this.aim.x ) > 0.84 ) this.orbit += Math.sign( this.aim.x ) * Math.min( 1, ( Math.abs( this.aim.x ) - 0.84 ) / 0.14 ) * dt * 1.5;
		// the handbrake steps to the next program (a pad, a phone); 1 2 3 and the buttons pick one
		const hb = !! ( ctl && ctl.handbrake ); if ( hb && ! G.hb ) this.prog( ( K.prog + 1 ) % 3 ); G.hb = hb;
		if ( G.intro > 0 ) { G.intro -= dt; this.jetShow( null ); this.coinSet( G, false ); return; }
		// where the jet meets the car: the ray through the aim against the car's box, in the car's own frame
		const car = D.car;
		let hit = null;
		if ( car ) {

			this.ray.setFromCamera( this.aim, cam );
			this._m.copy( car.root.matrixWorld ).invert();
			const r = this.ray.ray.clone().applyMatrix4( this._m );
			hit = r.intersectBox( D.box, this._p );
			if ( hit ) this._q.copy( hit ).applyMatrix4( car.root.matrixWorld );

		}

		const got = K.step( dt, hit );
		D.U.uDirtFx.value.z += dt * 0.22; // the foam creeps down the car
		for ( const p of got ) { this.tone( 880, 0.22, 0.16 ); this.tone( 1320, 0.3, 0.13, 0.07 ); this.coinDing( p ); }
		const sec = Math.ceil( K.time ); if ( sec !== G.sec ) { G.sec = sec; if ( sec <= 10 && sec > 0 ) this.tone( 1000, 0.035, 0.1 ); }
		this.jetShow( hit ? this._q : null, cam, dt, K.prog );
		this.coinSet( G, !! hit );
		if ( K.over ) return this.gunEnd();
		if ( G.t > 2.5 && ctl && ( ctl.throttle || 0 ) > 0.3 ) return this.gunEnd();

	}

	gunEnd() {

		const G = this.gun; this.gun = null;
		if ( G.it && G.it.parts ) G.it.parts.visible = true;
		const before = G.lvl0, res = G.game.end();
		if ( res.full ) { this.dirt.clean(); if ( res.waxed > 0.3 ) { this.dirt.gloss = GLOSS_M * res.waxed; this.dirt.push(); } } else this.dirt.settle();
		this.done = G.w; this.dwell = 0;
		this.jetShow( null ); this.coinHide();
		for ( let i = 0; i < Math.max( 1, res.medal ); i ++ ) this.tone( res.medal ? [ 660, 880, 1320 ][ i ] : 300, 0.28, 0.15, i * 0.13 );
		this.o.onDone( G.w, before, res.full, res );

	}

	// a short note made in the browser (no sound file): a coin, a panel's chime, the last seconds, the medal
	tone( f, dur, vol, after = 0, type = 'sine' ) {

		const ctx = this.o.audio && this.o.audio.ctx, out = this.o.audio && this.o.audio.master;
		if ( ! ctx || ! out ) return;
		try {

			const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + after;
			o.type = type; o.frequency.value = f; g.gain.setValueAtTime( 0, t0 ); g.gain.linearRampToValueAtTime( vol, t0 + 0.008 ); g.gain.exponentialRampToValueAtTime( 0.0008, t0 + dur );
			o.connect( g ); g.connect( out ); o.start( t0 ); o.stop( t0 + dur + 0.02 );

		} catch { /* no sound */ }

	}

	// the coin wash's board: the clock, the score and the multiplier, the three programs, the seven panels
	coinShow() {

		const t = this.o.t;
		if ( ! this.coin ) {

			const st = document.createElement( 'style' );
			st.textContent = `body.coin-on #hud{display:none !important}
#coinhud{position:fixed;left:50%;top:14px;transform:translateX(-50%);width:min(560px,94vw);box-sizing:border-box;padding:8px 10px 7px;background:rgba(13,16,22,.8);border:1px solid rgba(255,255,255,.16);border-radius:8px;font:600 14px "Barlow Condensed",sans-serif;letter-spacing:.06em;color:#e6e8ec;z-index:30;pointer-events:none;user-select:none;-webkit-user-select:none}
#coinhud .top{display:flex;align-items:baseline;gap:14px}#coinhud .top b{font-size:30px;line-height:1;font-variant-numeric:tabular-nums;min-width:62px}#coinhud .top b.low{color:#ff6b5e}#coinhud .top span{flex:1;font-size:22px;font-variant-numeric:tabular-nums}#coinhud .top span small{font-size:12px;color:#aeb4bd;margin-left:5px;letter-spacing:.1em}
#coinhud .top i{font-style:normal;font-size:22px;color:#aeb4bd;transition:color .15s,transform .15s;transform-origin:right}#coinhud .top i.on{color:#ffd66b;transform:scale(1.18)}
#coinhud .prog{display:flex;gap:6px;margin:7px 0 6px}#coinhud .prog button{flex:1;pointer-events:auto;cursor:pointer;padding:7px 4px;border-radius:6px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#c9cdd3;font:600 15px "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase}
#coinhud .prog b{font-weight:600;font-size:11px;opacity:.55;margin-right:7px}#coinhud .prog button.on{color:#0d1016;background:var(--c);border-color:var(--c)}#coinhud .prog button.want{border-color:var(--c);color:var(--c);animation:coinwant .9s infinite}
@keyframes coinwant{50%{box-shadow:0 0 0 3px rgba(255,255,255,.28)}}
#coinhud .pan{display:flex;gap:4px}#coinhud .pan span{position:relative;flex:1;overflow:hidden;padding:3px 2px;border-radius:4px;background:rgba(255,255,255,.08);font-size:11px;text-align:center;white-space:nowrap;text-transform:uppercase;color:#c9cdd3}
#coinhud .pan em{position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(138,216,255,.3)}#coinhud .pan u{position:relative;text-decoration:none}#coinhud .pan span.ok{background:#2fbf6b;color:#07130c}#coinhud .pan span.ok em{display:none}#coinhud .pan span.ding{animation:coinding .5s}
@keyframes coinding{0%{transform:scale(1.25);background:#fff}}
#coinhud .hint{display:block;margin-top:6px;font:500 12px "Barlow Condensed",sans-serif;letter-spacing:.04em;color:#aeb4bd;text-align:center}
#coinaim{position:fixed;width:40px;height:40px;margin:-20px 0 0 -20px;border:2px solid #8ad8ff;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.5);pointer-events:none;z-index:30;opacity:.55;transition:opacity .1s,width .1s,height .1s,margin .1s}#coinaim.on{opacity:1;width:52px;height:52px;margin:-26px 0 0 -26px}
@media (max-width:640px){#coinhud{top:8px;padding:6px 7px}#coinhud .top b{font-size:24px}#coinhud .top span,#coinhud .top i{font-size:18px}#coinhud .pan span{font-size:9px;letter-spacing:0}#coinhud .hint{display:none}#coinhud .prog button{font-size:13px;padding:8px 2px}#coinhud .prog b{display:none}}
@media (max-height:520px){#coinhud{top:6px;width:min(480px,60vw)}#coinhud .pan,#coinhud .hint{display:none}}`;
			document.head.appendChild( st );
			const el = document.createElement( 'div' ); el.id = 'coinhud';
			const COL = [ '#f2f6fa', '#8ad8ff', '#ffd66b' ];
			el.innerHTML = `<div class="top"><b></b><span></span><i></i></div><div class="prog">${ PROGS.map( ( p, i ) => `<button data-p="${ i }" style="--c:${ COL[ i ] }"><b>${ i + 1 }</b><span></span></button>` ).join( '' ) }</div><div class="pan">${ PANELS.map( () => '<span><em></em><u></u></span>' ).join( '' ) }</div><small class="hint"></small>`;
			document.body.appendChild( el );
			const aim = document.createElement( 'div' ); aim.id = 'coinaim'; document.body.appendChild( aim );
			const btn = [ ...el.querySelectorAll( '.prog button' ) ];
			btn.forEach( ( b, i ) => { b.addEventListener( 'pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.prog( i ); } ); } );
			this.coin = { el, aim, COL, clock: el.querySelector( '.top b' ), score: el.querySelector( '.top span' ), mult: el.querySelector( '.top i' ), btn, pan: [ ...el.querySelectorAll( '.pan span' ) ], hint: el.querySelector( '.hint' ) };

		}

		const C = this.coin;
		C.btn.forEach( ( b, i ) => { b.lastChild.textContent = t( PROGS[ i ] ); } );
		C.pan.forEach( ( s, i ) => { s.className = ''; s.lastChild.textContent = t( PANELS[ i ] ); s.firstChild.style.width = '0'; } );
		C.hint.textContent = t( 'Programm: 1 2 3 või käsipidur | Rool keerab vaadet | Gaas: lõpeta' );
		C.el.style.display = 'block'; C.aim.style.display = 'block'; C.s = {}; document.body.classList.add( 'coin-on' ); // (the driving HUD is off for the wash: the board stands where the eye is)
		this.coinProg(); this.coinSet( this.gun, false );

	}

	coinProg() { const C = this.coin, G = this.gun; if ( ! C || ! G ) return; C.btn.forEach( ( b, i ) => b.classList.toggle( 'on', i === G.game.prog ) ); C.aim.style.borderColor = C.COL[ G.game.prog ]; }

	coinDing( p ) { const C = this.coin; if ( ! C ) return; const s = C.pan[ p ]; s.classList.add( 'ok' ); s.classList.remove( 'ding' ); void s.offsetWidth; s.classList.add( 'ding' ); }

	// every frame of a coin wash: only what changed goes to the page
	coinSet( G, hit ) {

		const C = this.coin; if ( ! C || ! G ) return;
		const K = G.game, S = C.s, t = this.o.t, set = ( k, v, fn ) => { if ( S[ k ] !== v ) { S[ k ] = v; fn( v ); } };
		const sec = G.intro > 0 ? TIME : Math.ceil( K.time );
		set( 'clock', sec, v => { C.clock.textContent = `${ Math.floor( v / 60 ) }:${ String( v % 60 ).padStart( 2, '0' ) }`; C.clock.classList.toggle( 'low', v <= 10 ); } );
		set( 'score', G.intro > 0 ? - 1 : Math.round( K.score ), v => { if ( v < 0 ) C.score.textContent = t( 'MÜNT SEES' ); else C.score.innerHTML = `${ v.toLocaleString( 'et-EE' ) }<small>${ t( 'punkti' ) }</small>`; } );
		set( 'mult', K.mult, v => { C.mult.textContent = 'x' + String( v ).replace( '.', ',' ); C.mult.classList.toggle( 'on', v > 1 ); } );
		set( 'want', K.next === K.prog ? - 1 : K.next, v => C.btn.forEach( ( b, i ) => b.classList.toggle( 'want', i === v ) ) );
		for ( let p = 0; p < PANELS.length; p ++ ) set( 'p' + p, Math.round( ( 1 - K.left[ p ] ) * 20 ), v => { C.pan[ p ].firstChild.style.width = v * 5 + '%'; } );
		set( 'work', !! ( hit && K.working ), v => C.aim.classList.toggle( 'on', v ) );
		C.aim.style.left = ( this.aim.x + 1 ) / 2 * innerWidth + 'px'; C.aim.style.top = ( 1 - this.aim.y ) / 2 * innerHeight + 'px';

	}

	coinHide() { if ( this.coin ) { this.coin.el.style.display = 'none'; this.coin.aim.style.display = 'none'; document.body.classList.remove( 'coin-on' ); } }

	// the camera of the self-service wash: round the car at arm's length, turned with the steering (main.js updateCamera)
	camera( camera, v, dt ) {

		const d = 6.2, th = this.gun.yaw + this.orbit;
		camera.position.set( v.pos.x + Math.sin( th ) * d, v.pos.y + 1.9, v.pos.z + Math.cos( th ) * d );
		camera.lookAt( v.pos.x, v.pos.y + 0.25, v.pos.z );
		if ( camera.fov !== 55 ) { camera.fov = 55; camera.updateProjectionMatrix(); }

	}

	// the jet: a cone of spray from the lance (low on the right of the picture) to where it lands, a puff of mist there
	jetShow( p, cam, dt, prog = 1 ) {

		if ( ! this.jet ) {

			if ( ! p ) return;
			SPRAY = SPRAY || new THREE.MeshBasicMaterial( { color: 0xeaf4ff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide } );
			const g = new THREE.CylinderGeometry( 0.02, 0.26, 1, 10, 1, true ); g.translate( 0, - 0.5, 0 ); g.rotateX( - Math.PI / 2 ); // along +z, the tip at the origin
			const cone = new THREE.Mesh( g, SPRAY ), puff = new THREE.Mesh( new THREE.SphereGeometry( 0.34, 10, 8 ), SPRAY );
			cone.renderOrder = puff.renderOrder = 5; cone.frustumCulled = puff.frustumCulled = false;
			this.jet = { cone, puff, t: 0 }; this.group.add( cone, puff );

		}

		const J = this.jet; J.cone.visible = J.puff.visible = !! p;
		this.hissSet( !! p, prog );
		if ( ! p ) return;
		J.t += dt || 0;
		// foam is a thick white rope, the pressure wash a thin hard mist, wax a faint warm haze (one jet at a time: one material)
		if ( J.prog !== prog ) { J.prog = prog; SPRAY.color.setHex( [ 0xffffff, 0xeaf4ff, 0xffe9b0 ][ prog ] ); SPRAY.opacity = [ 0.62, 0.32, 0.2 ][ prog ]; }
		const from = this._p.set( 0.45, - 0.42, - 1.1 ).applyMatrix4( cam.matrixWorld );
		const wd = [ 1.25, 1, 1.5 ][ prog ]; J.cone.position.copy( from ); J.cone.lookAt( p ); J.cone.scale.set( wd, wd, from.distanceTo( p ) );
		J.puff.position.copy( p ); J.puff.scale.setScalar( ( 0.8 + 0.3 * Math.sin( J.t * 31 ) ) * wd );

	}

	// the hiss of the jet: filtered noise made in the browser (no sound file)
	hissSet( on, prog = 1 ) {

		const ctx = this.o.audio && this.o.audio.ctx, out = this.o.audio && this.o.audio.master;
		if ( ! ctx || ! out ) return;
		if ( ! this.hiss ) {

			if ( ! on ) return;
			try {

				const buf = ctx.createBuffer( 1, ctx.sampleRate, ctx.sampleRate ), d = buf.getChannelData( 0 ); for ( let i = 0; i < d.length; i ++ ) d[ i ] = Math.random() * 2 - 1;
				const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
				const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3400; bp.Q.value = 0.6;
				const g = ctx.createGain(); g.gain.value = 0;
				src.connect( bp ); bp.connect( g ); g.connect( out ); src.start();
				this.hiss = g; this.hissBp = bp;

			} catch { this.hiss = { gain: { setTargetAtTime() {} } }; }

		}

		if ( on && this.hissBp ) this.hissBp.frequency.setTargetAtTime( [ 1100, 3400, 5600 ][ prog ], ctx.currentTime, 0.05 ); // foam gurgles low, wax whispers
		this.hiss.gain.setTargetAtTime( on ? [ 0.2, 0.16, 0.1 ][ prog ] : 0, ctx.currentTime, 0.08 );

	}

	// ---------- the bar on screen ----------
	hudShow( title, hint ) {

		if ( ! this.hud ) {

			const el = document.createElement( 'div' ); el.id = 'washhud';
			el.style.cssText = 'position:fixed;left:50%;top:86px;transform:translateX(-50%);min-width:300px;padding:8px 12px;background:rgba(13,16,22,.78);border:1px solid rgba(255,255,255,.18);border-radius:6px;font:600 14px "Barlow Condensed",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#e6e8ec;text-align:center;pointer-events:none;z-index:30';
			el.innerHTML = '<div id="wh-t"></div><div style="height:6px;margin:6px 0 4px;background:rgba(255,255,255,.14);border-radius:3px;overflow:hidden"><i id="wh-f" style="display:block;height:100%;width:0;background:#8ad8ff"></i></div><small id="wh-h" style="font:500 12px \'Barlow Condensed\',sans-serif;letter-spacing:.06em;text-transform:none;color:#c9cdd3"></small>';
			document.body.appendChild( el );
			this.hud = { el, t: el.querySelector( '#wh-t' ), f: el.querySelector( '#wh-f' ), h: el.querySelector( '#wh-h' ) };

		}

		this.hud.el.style.display = 'block'; this.hud.t.textContent = title; this.hud.h.textContent = hint; this.hud.f.style.width = '0%'; this.hud.pct = - 1;

	}

	// the bar of a hand wash: how far through; the last drops of a drive-through fall after the car is out
	frame( dt ) {

		const S = this.seq, H = this.hud;
		if ( S && S.hand && H ) { const p = Math.round( Math.max( 0, Math.min( 1, S.t / S.dur ) ) * 100 ); if ( p !== H.pct ) { H.pct = p; H.f.style.width = p + '%'; } }
		if ( ! S && this.lastRig ) this.lastRig.after( dt );
		if ( this.hold ) { const H2 = this.hold, v = this.o.vehicle; H2.holdT -= dt; if ( v ) { const w = H2.w, a = ( ( v.pos.x - w.x ) * w.ux + ( v.pos.z - w.z ) * w.uz ) * H2.dir; H2.a = a; } if ( H2.holdT <= 0 || this.seq || this.gun ) this.hold = null; }

	}

	hudHide() { if ( this.hud ) this.hud.el.style.display = 'none'; }

	// leaving the street (menu, map teleport, a race starting): whatever wash is running ends where it is
	cancel( v ) {

		this.hold = null;
		if ( this.gun ) { const G = this.gun; this.gun = null; if ( G.it && G.it.parts ) G.it.parts.visible = true; this.dirt.settle(); this.jetShow( null ); this.coinHide(); }
		if ( this.seq ) { const S = this.seq; this.seq = null; this.dirt.settle(); if ( S.rig ) { S.rig.end(); this.lastRig = S.rig; barHide(); } if ( S.it && S.it.signal ) S.it.signal.material.color.setHex( 0x3cff6a ); if ( v ) v.vel.set( 0, 0, 0 ); this.hudHide(); }

	}

}
