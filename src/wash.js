import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import DATA from './wash-data.json';
import { bake, stagger } from './reveal.js';
import { paint, lettering, letterAspect } from './fuel-kit.js';

// Car washes (Martin, 18 Dec 2026; .claude/rules/carwash.md). src/wash-data.json comes from scripts/wash/wash.py: the car washes
// OpenStreetMap has inside the game's area, each checked over the 10 cm orthophoto, in three kinds:
//   t 0  drive-through (automaatpesula, pesutänav): a hall with a lane, the car is taken through and comes out clean. Where
//        the far end is shut (thru 0) it drives in, is washed and backs out.
//   t 1  self-service (selvepesula, mündipesula): bays side by side under a roof; stop in one and wash the car yourself
//        with the pressure gun (mouse, right stick or finger; the dirt goes where the jet points).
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
export const WASH_CUTS = WASHES.filter( w => w.cut ).map( w => [ ...rectOf( w, 0.35 ), 1 ] );
export const WASH_PHOTO_CUTS = WASHES.filter( w => w.cut ).map( w => rectOf( w, 1 ) );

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

let BRUSH = null, WATER = null, SPRAY = null;
function brushMat() {

	if ( BRUSH ) return BRUSH;
	const c = document.createElement( 'canvas' ); c.width = 64; c.height = 64; const g = c.getContext( '2d' );
	for ( let i = 0; i < 8; i ++ ) { g.fillStyle = i % 2 ? '#1f5fc4' : '#e8eef6'; g.beginPath(); g.moveTo( i * 8, 0 ); g.lineTo( i * 8 + 8, 0 ); g.lineTo( i * 8 + 24, 64 ); g.lineTo( i * 8 + 16, 64 ); g.fill(); g.beginPath(); g.moveTo( i * 8 - 64, 0 ); g.lineTo( i * 8 - 56, 0 ); g.lineTo( i * 8 - 40, 64 ); g.lineTo( i * 8 - 48, 64 ); g.fill(); }
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set( 2, 2 );
	return BRUSH = new THREE.MeshStandardMaterial( { map: t, roughness: 1 } );

}

function waterMat() {

	if ( WATER ) return WATER;
	const c = document.createElement( 'canvas' ); c.width = 64; c.height = 128; const g = c.getContext( '2d' );
	for ( let i = 0; i < 90; i ++ ) { g.fillStyle = `rgba(235,245,255,${0.15 + Math.random() * 0.4})`; g.fillRect( Math.random() * 64, Math.random() * 128, 1 + Math.random(), 8 + Math.random() * 22 ); }
	const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set( 3, 1 );
	return WATER = new THREE.MeshBasicMaterial( { map: t, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide } );

}

const NEAR = 420, FAR = 800, DETAIL = 110;

export class Wash {

	// o: { dirt, onDone( w, dirtBefore, full ), hint( text ), t } (main.js)
	constructor( world, scene, o ) {

		this.world = world; this.o = o; this.dirt = o.dirt;
		this.group = new THREE.Group(); scene.add( this.group );
		this.items = WASHES.map( w => ( { w, state: 0, mesh: null, live: null, bvh: null, box: null, brushes: [], water: null } ) );
		this.seq = null; // a drive-through or a hand wash in progress
		this.gun = null; // a self-service wash in progress
		this.dwell = 0; this.at = null; this.done = null; // standing in a bay
		this.aim = new THREE.Vector2( 0, - 0.1 ); this.orbit = 0;
		this.ray = new THREE.Raycaster(); this._m = new THREE.Matrix4(); this._p = new THREE.Vector3(); this._q = new THREE.Vector3();
		this.hud = null; this.jet = null; this.hiss = null;
		this.hook();
		addEventListener( 'pointermove', e => { if ( this.gun ) this.aim.set( e.clientX / innerWidth * 2 - 1, - ( e.clientY / innerHeight * 2 - 1 ) ); } );
		addEventListener( 'pointerdown', e => { if ( this.gun ) this.aim.set( e.clientX / innerWidth * 2 - 1, - ( e.clientY / innerHeight * 2 - 1 ) ); } );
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
				this.world.loadTerrain( tx, ty ).then( () => this.build( it ) ).catch( e => { console.warn( 'wash', e ); it.state = 0; } );

			}

			if ( it.mesh ) {

				it.mesh.visible = d < FAR; it.live.visible = d < DETAIL;
				const near = d < DETAIL;
				if ( it.near !== near ) { it.near = near; it.mesh.traverse( o => { if ( o.userData.detail ) o.visible = near; } ); }

			}

		}

	}

	build( it ) {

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
		it.brushes = []; it.lamps = [];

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

			// in each lane: wheel guides, lamps overhead, brush stations (two upright brushes and a roller over the roof), a rinse arch
			const n = Math.max( 2, Math.min( 5, Math.round( w.l / 7 ) ) );
			for ( const lc of L ) {

				for ( const s of [ - 1, 1 ] ) box( w.l - 1.2, 0.1, 0.1, 0, lc + s * 1.25, y0 - 0.02, paint( C.yellow ), false, true );
				box( w.l - 2, 0.05, 0.3, 0, lc, y0 + ( host ? 3.5 : H - 0.06 ), paint( C.lamp ), false, true );
				for ( let i = 0; i < n; i ++ ) {

					const a = - HL + ( i + 0.5 ) * w.l / n, [ x, z ] = at( a, lc );
					for ( const s of [ - 1, 1 ] ) box( 0.16, 3.1, 0.16, a, lc + s * 1.75, y0, paint( C.blue ), false, true );
					box( 0.16, 0.16, 3.66, a, lc, y0 + 3.1, paint( C.blue ), false, true );
					if ( i % 2 === 0 ) {

						for ( const s of [ - 1, 1 ] ) { const b = new THREE.Mesh( new THREE.CylinderGeometry( 0.44, 0.44, 2.3, 14, 1, true ), brushMat() ); const [ bx, bz ] = at( a, lc + s * 1.32 ); b.position.set( bx, y0 + 1.3, bz ); live.add( b ); it.brushes.push( [ b, 'y', s ] ); }
						const r = new THREE.Mesh( new THREE.CylinderGeometry( 0.4, 0.4, 2.5, 14, 1, true ), brushMat() ); r.rotation.order = 'YXZ'; r.rotation.y = yaw; r.rotation.z = Math.PI / 2; r.position.set( x, y0 + 2.25, z ); live.add( r ); it.brushes.push( [ r, 'r', 1 ] );

					} else {

						const cur = new THREE.Mesh( new THREE.PlaneGeometry( 3.3, 2.9 ), waterMat() ); cur.position.set( x, y0 + 1.6, z ); cur.rotation.y = yaw; live.add( cur );

					}

				}

			}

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
				for ( const e of [ - 1, 1 ] ) box( 0.16, y0 + H - base, 0.16, e * ( HL - 0.1 ), c, base, mFrame, true );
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
			this.gun = { w: q.w, lane: q.lane, t: 0, lvl0: D.lvl, yaw: v.yaw, it: this.item( q.w ) };
			this.orbit = 0.9; this.aim.set( 0, - 0.1 );
			if ( this.gun.it && this.gun.it.parts ) this.gun.it.parts.visible = false; // the partitions would stand between the camera and the car
			this.hudShow( this.o.t( 'ISETEENINDUSPESU' ), this.o.t( 'Sihi joaga mustust. Rool keerab vaadet. Gaas: lõpeta' ) );

		} else if ( q.w.t === 2 && this.dwell > 1.2 ) {

			this.seq = { w: q.w, hand: true, t: 0, dur: 2.6, lvl0: D.lvl, x: v.pos.x, z: v.pos.z, yaw: v.yaw, y: v.pos.y - 0.62 };
			this.hudShow( this.o.t( 'KÄSIPESU' ), '' );

		}

	}

	start( q, v ) {

		const w = q.w, dir = q.dir, it = this.item( w );
		// in the frame of the way through: s along it from the hall's middle, e across from the lane's middle
		const a0 = q.a * dir, e0 = ( q.c - q.lane ) * dir, yaw = Math.atan2( w.ux * dir, w.uz * dir );
		let dy = v.yaw - yaw; while ( dy > Math.PI ) dy -= 2 * Math.PI; while ( dy < - Math.PI ) dy += 2 * Math.PI;
		const sp = Math.max( 1.5, Math.min( 3.2, ( w.l + 6 ) / 11 ) );
		this.seq = { w, it, dir, lane: q.lane, a: a0, a0, e0, dy0: dy, yaw, sp, v0: Math.max( 0.5, Math.abs( v.speed ) ), y: v.pos.y - 0.62, lvl0: this.dirt.lvl, t: 0, back: ! w.thru, phase: 0, hold: 0, end: w.thru ? w.l / 2 + 5.2 : w.l / 2 - 3.1 };
		if ( it && it.signal ) it.signal.material.color.setHex( 0xff3b30 );
		this.hudShow( this.o.t( w.thru ? 'AUTOPESU' : 'AUTOPESU' ), this.o.t( 'Käsipidur: jäta vahele' ) );

	}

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

		const skip = ctl && ctl.handbrake && S.t > 0.6;
		const HL = w.l / 2;
		let sp = S.sp;
		if ( S.phase === 0 ) {

			// in: ease from the speed the car came with to the wash's own
			sp = S.v0 + ( S.sp - S.v0 ) * Math.min( 1, S.t / 1.2 );
			S.a += sp * dt;
			if ( skip ) S.a = S.end;
			if ( S.a >= S.end ) { S.a = S.end; if ( S.back ) { S.phase = 1; S.hold = 0; } else return this.finish( v, S.sp ); }

		} else if ( S.phase === 1 ) {

			sp = 0; S.hold += dt; if ( S.hold > 5 || skip ) S.phase = 2;

		} else {

			sp = - Math.min( 2.2, S.sp ); S.a += sp * dt;
			if ( skip ) S.a = - HL - 5.5;
			if ( S.a <= - HL - 5.5 ) return this.finish( v, 0 );

		}

		// the dirt goes as the car passes under the brushes (through: by the way made; backing out: while it stands)
		D.wipe( S.back ? ( S.phase === 0 ? 0 : S.phase === 1 ? S.hold / 4.6 : 1 ) : ( S.a + HL - 1 ) / ( w.l - 1 ) );
		// onto the lane's middle and straight within the first metres
		const k = Math.max( 0, 1 - ( S.a - S.a0 ) / 3.5 ), e = S.e0 * k * k * ( 3 - 2 * k ), yaw = S.yaw + S.dy0 * k * k;
		const a = S.a * S.dir, c = S.lane + e * S.dir, x = w.x + w.ux * a - w.uz * c, z = w.z + w.uz * a + w.ux * c;
		const g = world.ground( x, z, S.y + 1.5 ); S.y += ( g - S.y ) * Math.min( 1, dt * 10 );
		v.pos.set( x, S.y + 0.62, z ); v.vpos.copy( v.pos );
		v.quat.setFromAxisAngle( this._q.set( 0, 1, 0 ), yaw );
		v.vel.set( Math.sin( yaw ) * sp, 0, Math.cos( yaw ) * sp ); v.angVel.set( 0, 0, 0 );
		for ( const wh of v.wheels ) { wh.omega = sp / ( v.radius || 0.32 ); wh.kappa = 0; wh.rho = 0; wh.slide = 0; wh.alpha = 0; }
		v.steer = 0; v.drift = 0; v.slide = 0; v.throttle = 0; v.boost = 0; v.impact = 0; v.gear = sp < 0 ? - 1 : 1; v.rpm = 900;
		this.spin( S.it, dt, 1 );

	}

	finish( v, sp ) {

		const S = this.seq; this.seq = null;
		const before = S.lvl0;
		this.dirt.clean();
		if ( ! S.hand ) { const yaw = S.yaw; v.vel.set( Math.sin( yaw ) * sp, 0, Math.cos( yaw ) * sp ); v.gear = 1; if ( S.it ) { this.spin( S.it, 0, 0 ); if ( S.it.signal ) S.it.signal.material.color.setHex( 0x3cff6a ); } }
		this.done = S.w; this.dwell = 0;
		this.hudHide();
		this.o.onDone( S.w, before, true );

	}

	// brushes turn and the rinse arches run while a car is in the hall
	spin( it, dt, on ) {

		if ( ! it ) return;
		for ( const [ b, ax, s ] of it.brushes ) { if ( ax === 'y' ) b.rotation.y += dt * 9 * s; else b.rotateY( dt * 9 ); }
		const m = waterMat(); m.opacity += ( ( on ? 0.85 : 0 ) - m.opacity ) * ( on ? Math.min( 1, dt * 4 ) : 1 ); m.map.offset.y += dt * 2.2;

	}

	// ---------- the pressure gun ----------
	gunTick( dt, v, ctl ) {

		const G = this.gun, D = this.dirt, cam = this.o.camera;
		G.t += dt;
		// the right stick moves the aim (a pad has no pointer), the steering turns the view round the car
		if ( ctl ) { this.orbit += ( ctl.steer || 0 ) * dt * 1.6; if ( ctl.lookX || ctl.lookY ) { this.aim.x = Math.max( - 1, Math.min( 1, this.aim.x + ( ctl.lookX || 0 ) * dt * 1.4 ) ); this.aim.y = Math.max( - 1, Math.min( 1, this.aim.y - ( ctl.lookY || 0 ) * dt * 1.4 ) ); } }
		// where the jet meets the car: the ray through the aim against the car's box, in the car's own frame
		const car = D.car;
		let hit = null;
		if ( car ) {

			this.ray.setFromCamera( this.aim, cam );
			this._m.copy( car.root.matrixWorld ).invert();
			const r = this.ray.ray.clone().applyMatrix4( this._m );
			hit = r.intersectBox( D.box, this._p );
			if ( hit ) { D.spray( hit, 0.62, dt * 2.6 ); this._q.copy( hit ).applyMatrix4( car.root.matrixWorld ); }

		}

		this.jetShow( hit ? this._q : null, cam, dt );
		const left = D.left(), pct = Math.round( ( 1 - left ) / 0.9 * 100 );
		this.hudSet( Math.min( 100, pct ) );
		if ( left <= 0.1 ) return this.gunEnd( true );
		if ( G.t > 1 && ctl && ( ctl.throttle || 0 ) > 0.3 ) return this.gunEnd( false );

	}

	gunEnd( full ) {

		const G = this.gun; this.gun = null;
		if ( G.it && G.it.parts ) G.it.parts.visible = true;
		const before = G.lvl0;
		if ( full ) this.dirt.clean(); else this.dirt.settle();
		this.done = G.w; this.dwell = 0;
		this.jetShow( null ); this.hudHide();
		this.o.onDone( G.w, before, full );

	}

	// the camera of the self-service wash: round the car at arm's length, turned with the steering (main.js updateCamera)
	camera( camera, v, dt ) {

		const d = 6.2, th = this.gun.yaw + this.orbit;
		camera.position.set( v.pos.x + Math.sin( th ) * d, v.pos.y + 1.9, v.pos.z + Math.cos( th ) * d );
		camera.lookAt( v.pos.x, v.pos.y + 0.25, v.pos.z );
		if ( camera.fov !== 55 ) { camera.fov = 55; camera.updateProjectionMatrix(); }

	}

	// the jet: a cone of spray from the lance (low on the right of the picture) to where it lands, a puff of mist there
	jetShow( p, cam, dt ) {

		if ( ! this.jet ) {

			if ( ! p ) return;
			SPRAY = SPRAY || new THREE.MeshBasicMaterial( { color: 0xeaf4ff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide } );
			const g = new THREE.CylinderGeometry( 0.02, 0.26, 1, 10, 1, true ); g.translate( 0, - 0.5, 0 ); g.rotateX( - Math.PI / 2 ); // along +z, the tip at the origin
			const cone = new THREE.Mesh( g, SPRAY ), puff = new THREE.Mesh( new THREE.SphereGeometry( 0.34, 10, 8 ), SPRAY );
			cone.renderOrder = puff.renderOrder = 5; cone.frustumCulled = puff.frustumCulled = false;
			this.jet = { cone, puff, t: 0 }; this.group.add( cone, puff );

		}

		const J = this.jet; J.cone.visible = J.puff.visible = !! p;
		this.hissSet( !! p );
		if ( ! p ) return;
		J.t += dt || 0;
		const from = this._p.set( 0.45, - 0.42, - 1.1 ).applyMatrix4( cam.matrixWorld );
		J.cone.position.copy( from ); J.cone.lookAt( p ); J.cone.scale.set( 1, 1, from.distanceTo( p ) );
		J.puff.position.copy( p ); J.puff.scale.setScalar( 0.8 + 0.3 * Math.sin( J.t * 31 ) );

	}

	// the hiss of the jet: filtered noise made in the browser (no sound file)
	hissSet( on ) {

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
				this.hiss = g;

			} catch { this.hiss = { gain: { setTargetAtTime() {} } }; }

		}

		this.hiss.gain.setTargetAtTime( on ? 0.16 : 0, ctx.currentTime, 0.08 );

	}

	// ---------- the bar on screen ----------
	hudShow( title, hint ) {

		if ( ! this.hud ) {

			const el = document.createElement( 'div' ); el.id = 'washhud';
			el.style.cssText = 'position:fixed;left:50%;top:86px;transform:translateX(-50%);min-width:300px;padding:8px 12px;background:rgba(13,16,22,.78);border:1px solid rgba(255,255,255,.18);border-radius:6px;font:600 14px "Barlow Condensed",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#e6e8ec;text-align:center;pointer-events:none;z-index:30';
			el.innerHTML = '<div id="wh-t"></div><div style="height:6px;margin:6px 0 4px;background:rgba(255,255,255,.14);border-radius:3px;overflow:hidden"><i id="wh-f" style="display:block;height:100%;width:0;background:#8ad8ff"></i></div><small id="wh-h" style="font:500 12px \'Barlow Condensed\',sans-serif;letter-spacing:.06em;text-transform:none;color:#c9cdd3"></small>';
			document.body.appendChild( el );
			const x = document.createElement( 'div' ); x.id = 'washaim';
			x.style.cssText = 'position:fixed;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid #8ad8ff;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.5);pointer-events:none;z-index:30;display:none';
			document.body.appendChild( x );
			this.hud = { el, x, t: el.querySelector( '#wh-t' ), f: el.querySelector( '#wh-f' ), h: el.querySelector( '#wh-h' ) };

		}

		this.hud.el.style.display = 'block'; this.hud.t.textContent = title; this.hud.h.textContent = hint; this.hud.f.style.width = '0%'; this.hud.pct = - 1;

	}

	hudSet( pct ) {

		const H = this.hud; if ( ! H ) return;
		if ( pct !== H.pct ) { H.pct = pct; H.f.style.width = pct + '%'; H.t.textContent = this.o.t( 'ISETEENINDUSPESU' ) + ' ' + pct + ' %'; }
		H.x.style.display = 'block'; H.x.style.left = ( this.aim.x + 1 ) / 2 * innerWidth + 'px'; H.x.style.top = ( 1 - this.aim.y ) / 2 * innerHeight + 'px';

	}

	// the bar of a drive-through or hand wash: how far through (main.js, once a frame is too often: called from frame())
	frame( dt ) {

		const S = this.seq, H = this.hud;
		if ( S && H ) { const k = S.hand ? S.t / S.dur : S.back ? ( S.phase === 0 ? 0.3 * ( S.a - S.a0 ) / ( S.end - S.a0 ) : S.phase === 1 ? 0.3 + 0.5 * S.hold / 5 : 0.8 + 0.2 * ( S.end - S.a ) / ( S.end + S.w.l / 2 + 5.5 ) ) : ( S.a - S.a0 ) / ( S.end - S.a0 ); const p = Math.round( Math.max( 0, Math.min( 1, k ) ) * 100 ); if ( p !== H.pct ) { H.pct = p; H.f.style.width = p + '%'; } }
		if ( ! S ) for ( const it of this.items ) if ( it.live && it.live.visible && it.brushes.length && waterMat().opacity > 0.01 ) { this.spin( it, dt, 0 ); break; }

	}

	hudHide() { if ( this.hud ) { this.hud.el.style.display = 'none'; this.hud.x.style.display = 'none'; } }

	// leaving the street (menu, map teleport, a race starting): whatever wash is running ends where it is
	cancel( v ) {

		if ( this.gun ) { const G = this.gun; this.gun = null; if ( G.it && G.it.parts ) G.it.parts.visible = true; this.dirt.settle(); this.jetShow( null ); this.hudHide(); }
		if ( this.seq ) { const S = this.seq; this.seq = null; this.dirt.settle(); if ( S.it ) { this.spin( S.it, 0, 0 ); if ( S.it.signal ) S.it.signal.material.color.setHex( 0x3cff6a ); } if ( v ) v.vel.set( 0, 0, 0 ); this.hudHide(); }

	}

}
