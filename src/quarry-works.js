import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import DATA from './quarry-works-data.json';
import { staggerAdds } from './reveal.js';

// The working quarry on the Harku stuntpark's empty floor (Martin, 23 Dec 2026: "too much empty ground in the quarry, bring
// life into it: quarry machines from Sketchfab, little mining houses; could a machine move?").
//   - where things stand: src/quarry-works-data.json (scripts/stuntpark/works.py checks every thing against the floor, the
//     jumps' lanes, the vigursõit, the paddock). Three places no jump uses: the north-west bay (a dig at the face, the
//     crushing plant with its two stacking conveyors, the site cabins by the way in), the middle's north side (a second dig,
//     stockpiles) and the north-east (a stockpile being loaded out).
//   - the machines: public/models/quarry.glb (scripts/models/build-quarry.mjs; five Sketchfab models, CC BY, CREDITS.md),
//     colours in the vertices, flat-shaded, as the cargo ships.
//   - what moves: the excavators play their author's clip (swing round, dig, swing back over the dumper), the wheel loader
//     drives a Y between the feed pile and the crusher's hopper (the game moves it and turns its wheels and its joint; the
//     author's clip, scrubbed by hand, lifts and tips the bucket), stones ride the conveyors and fall on the stockpiles.
//   - the stockpiles and rock piles are ground (world.ground / surface / plane hooks, as the park's own earth): a car drives
//     up them. Cabins, the crusher, the standing machines and the stone blocks are solid (one BVH); the loader is a box that
//     moves with it. Conveyors are not solid.
//   - the map's detail is frozen until the weak devices hold 60 FPS (map constitution, 22 Dec 2026), so this is a layer of
//     its own that the low tiers never load (`MIN_TIER`): nothing is fetched, drawn or hooked there.
// Everything is a plausible working quarry, not a survey of Harku's real plant.

const MIN_TIER = 3; // (tiers 0 and 2 are the contract devices of the frame-rate floor)
const NEAR = 1500, HI_R = 520, LIVE_R = 420;
const Y = new THREE.Vector3( 0, 1, 0 ), Z = new THREE.Vector3( 0, 0, 1 ), X = new THREE.Vector3( 1, 0, 0 );
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );
const col = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; };
function tint( g, hex ) {

	const n = ( g.index ? g.toNonIndexed() : g ), k = n.attributes.position.count, c = col( hex ), a = new Float32Array( k * 3 );
	for ( let i = 0; i < k; i ++ ) a.set( c, i * 3 );
	n.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) );
	n.deleteAttribute( 'uv' ); n.deleteAttribute( 'normal' );
	return n;

}

// a pile's shape: a cone at the angle of repose with a rounded top
const prof = t => t >= 1 ? 0 : t > 0.2 ? 1 - t : 0.9 - t * t / 0.4;
const CONES = DATA.cones.map( c => ( { ...c, y0: 0 } ) );
const BOX = [ Infinity, Infinity, - Infinity, - Infinity ];
for ( const c of CONES ) { BOX[ 0 ] = Math.min( BOX[ 0 ], c.x - c.r ); BOX[ 1 ] = Math.min( BOX[ 1 ], c.z - c.r ); BOX[ 2 ] = Math.max( BOX[ 2 ], c.x + c.r ); BOX[ 3 ] = Math.max( BOX[ 3 ], c.z + c.r ); }
function coneY( x, z ) {

	if ( x < BOX[ 0 ] || x > BOX[ 2 ] || z < BOX[ 1 ] || z > BOX[ 3 ] ) return - Infinity;
	let best = - Infinity;
	for ( const c of CONES ) { const dx = x - c.x, dz = z - c.z; if ( dx > c.r || dx < - c.r || dz > c.r || dz < - c.r ) continue; const d = Math.hypot( dx, dz ); if ( d >= c.r ) continue; const y = c.y0 + c.h * prof( d / c.r ); if ( y > best ) best = y; }
	return best;

}

// the three places, by where a thing stands along the quarry
const ZONES = [ { x: - 10540, z: 4120 }, { x: - 10070, z: 4245 }, { x: - 9310, z: 4262 } ];
const zoneOf = x => x < - 10300 ? 0 : x < - 9700 ? 1 : 2;

// the loader's Y: two curves from the turning point V, one to the pile, one to the hopper (heading = the tangent away from V)
const LD = DATA.loader;
function bez( E, u, out ) {

	const V = LD.V, C = LD.C, a = ( 1 - u ) * ( 1 - u ), b = 2 * u * ( 1 - u ), c = u * u;
	out.x = a * V[ 0 ] + b * C[ 0 ] + c * E[ 0 ]; out.z = a * V[ 1 ] + b * C[ 1 ] + c * E[ 1 ];
	out.tx = 2 * ( 1 - u ) * ( C[ 0 ] - V[ 0 ] ) + 2 * u * ( E[ 0 ] - C[ 0 ] ); out.tz = 2 * ( 1 - u ) * ( C[ 1 ] - V[ 1 ] ) + 2 * u * ( E[ 1 ] - C[ 1 ] );
	return out;

}
function bezLen( E ) { let L = 0; const a = {}, b = {}; bez( E, 0, a ); for ( let k = 1; k <= 24; k ++ ) { bez( E, k / 24, b ); L += Math.hypot( b.x - a.x, b.z - a.z ); a.x = b.x; a.z = b.z; } return L; }
// one round of the loader, seconds a step: scoop at the pile, back to V, forward to the hopper (the arms rise on the way), tip,
// back to V (the arms come down), forward to the pile
const STEPS = [ 2.4, 10, 10, 2.6, 10, 10 ], ROUND = STEPS.reduce( ( a, b ) => a + b, 0 ), LSIZE = [ 4.1, 1.7, 3.5 ];

export class QuarryWorks {

	constructor( world, scene, park, opt = {} ) {

		this.world = world; this.scene = scene; this.park = park; this.tier = opt.tier || ( () => 4 );
		this.state = 0; this.live = false; this.gltf = null; this.t = 0;
		this.group = staggerAdds( new THREE.Group() ); this.group.visible = false; scene.add( this.group );
		this.mat = new THREE.MeshLambertMaterial( { vertexColors: true, flatShading: true, side: THREE.DoubleSide } );
		this.zones = ZONES.map( z => ( { ...z, hi: null, far: null, near: false, mixers: [] } ) );
		this.loader = null; this.lb = { x: 0, z: 0, hx: 1, hz: 0, y: 0, on: false }; // the loader's moving box
		this.hook();

	}

	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W ), plane = W.plane;
		W.ground = ( x, z, yRef ) => {

			const g = ground( x, z, yRef );
			if ( ! me.live ) return g;
			const y = coneY( x, z );
			return y > g ? y : g;

		};
		W.surface = ( x, z ) => ( me.live && coneY( x, z ) > - Infinity ) ? 7 : surface( x, z );
		const P = [ 0, 0 ];
		W.plane = ( x, z ) => {

			if ( me.live ) {

				const y0 = coneY( x, z );
				if ( y0 > - Infinity && y0 > ground( x, z ) + 0.03 ) {

					const e = 0.3, a = coneY( x + e, z ), b = coneY( x - e, z ), c = coneY( x, z + e ), d = coneY( x, z - e );
					if ( ! ( a > - Infinity && b > - Infinity && c > - Infinity && d > - Infinity ) ) return null;
					if ( Math.abs( a - 2 * y0 + b ) > 0.12 || Math.abs( c - 2 * y0 + d ) > 0.12 ) return null; // two piles meet under the wheel
					P[ 0 ] = ( a - b ) / ( 2 * e ); P[ 1 ] = ( c - d ) / ( 2 * e );
					const k = Math.hypot( P[ 0 ], P[ 1 ] );
					return k > 0.1 && k < 1.6 ? P : null;

				}

			}

			return plane ? plane( x, z ) : null;

		};
		const tmp = {}, tp = new THREE.Vector3(), lp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( ! me.live ) return best;
			if ( me.bvh && me.box.distanceToPoint( p ) <= ( best ? best.distance : maxD ) ) {

				const h = me.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( h.point ).clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			// the loader: a box that drives with it
			const b = me.lb;
			if ( b.on && Math.abs( p.x - b.x ) < 12 && Math.abs( p.z - b.z ) < 12 ) {

				const dx = p.x - b.x, dz = p.z - b.z, u = dx * b.hx + dz * b.hz, v = - dx * b.hz + dz * b.hx, w = p.y - b.y;
				let cu = Math.max( - LSIZE[ 0 ], Math.min( LSIZE[ 0 ], u ) ), cv = Math.max( - LSIZE[ 1 ], Math.min( LSIZE[ 1 ], v ) ), cw = Math.max( 0, Math.min( LSIZE[ 2 ], w ) );
				if ( cu === u && cv === v && cw === w ) {

					// inside: out through the nearest side
					const eu = LSIZE[ 0 ] - Math.abs( u ), ev = LSIZE[ 1 ] - Math.abs( v ), ew = LSIZE[ 2 ] - w;
					if ( eu <= ev && eu <= ew ) cu = Math.sign( u || 1 ) * LSIZE[ 0 ]; else if ( ev <= ew ) cv = Math.sign( v || 1 ) * LSIZE[ 1 ]; else cw = LSIZE[ 2 ];

				}

				lp.set( b.x + cu * b.hx - cv * b.hz, b.y + cw, b.z + cu * b.hz + cv * b.hx );
				const d = lp.distanceTo( p );
				if ( d < ( best ? best.distance : maxD ) ) { best = { point: lp.clone(), distance: d }; if ( target ) target.copy( lp ); }

			}

			return best;

		};
		const ray = new THREE.Raycaster();
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			if ( me.live && me.solidMesh && me.box.distanceToPoint( origin ) <= far ) {

				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( me.solidMesh, false );
				if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];

			}

			return best;

		};

	}

	update( dt, x, z ) {

		const P = this.park, on = this.tier() >= MIN_TIER && P.state === 2;
		if ( ! on ) { this.live = false; this.group.visible = false; this.lb.on = false; return; }
		if ( this.state === 0 && P.dist( x, z ) < NEAR ) {

			this.state = 1;
			const L = new GLTFLoader(); L.setMeshoptDecoder( MeshoptDecoder );
			L.load( './models/quarry.glb', o => { o.scene.updateMatrixWorld( true ); this.gltf = o; try { this.build(); this.state = 2; } catch ( e ) { console.warn( 'quarry works', e ); } }, undefined, e => { console.warn( 'quarry works', e ); this.state = 0; } );

		}

		if ( this.state !== 2 ) return;
		this.live = true; this.group.visible = P.group.visible;
		if ( ! this.group.visible ) return;
		this.t += dt;
		for ( const Zn of this.zones ) {

			const d = Math.hypot( x - Zn.x, z - Zn.z ), near = d < ( Zn.near ? HI_R + 40 : HI_R );
			if ( near !== Zn.near || Zn.hi.visible !== near ) { Zn.near = near; Zn.hi.visible = near; Zn.far.visible = ! near; }
			if ( near && d < LIVE_R ) for ( const m of Zn.mixers ) m.update( dt );

		}

		const A = this.zones[ 0 ];
		this.lb.on = !! this.loader;
		if ( this.loader && A.near ) { this.driveLoader( dt ); if ( Math.hypot( x - A.x, z - A.z ) < LIVE_R ) this.moveStones(); }

	}

	// ---------- building ----------
	place( name, x, z, hx, hz, y ) {

		const g = new THREE.Group(), src = this.gltf.scene.getObjectByName( name ), still = this.gltf.scene.getObjectByName( name + '_still' );
		g.add( src.clone( true ) ); if ( still ) g.add( still.clone( true ) );
		g.traverse( m => { if ( m.isMesh ) { m.material = this.mat; m.castShadow = true; m.receiveShadow = true; } } );
		g.position.set( x, y ?? this.park.base( x, z ), z ); g.rotation.y = Math.atan2( - hz, hx );
		return g;

	}

	build() {

		const P = this.park, base = ( x, z ) => P.base( x, z );
		const G = [], S = [], FAR = [ [], [], [] ], HI = this.zones.map( () => new THREE.Group() );
		// a box in a thing's own frame ( a along its heading, b to its left ... as local z ), y from its foot
		const boxAt = ( list, o, a, b, y0, la, h, lb, hex, pitch = 0, yawOff = 0 ) => {

			const g = new THREE.BoxGeometry( la, h, lb );
			if ( pitch ) g.rotateZ( pitch );
			g.rotateY( Math.atan2( - o.hz, o.hx ) + yawOff ); g.translate( o.x + o.hx * a - o.hz * b, o.y + y0 + h / 2, o.z + o.hz * a + o.hx * b );
			list.push( tint( g, hex ) );

		};
		const frame = ( x, z, yaw ) => ( { x, z, hx: Math.cos( yaw ), hz: - Math.sin( yaw ), y: base( x, z ) - 0.05 } );

		// ---- piles: stockpiles of crushed stone, piles of blasted rock ----
		for ( const c of CONES ) {

			c.y0 = base( c.x, c.z ) - 0.05;
			const seg = 22, rings = [ 0, 0.1, 0.2, 0.4, 0.6, 0.8, 1 ], pos = [], colr = [], rock = c.kind === 'rock';
			const top = new THREE.Color( rock ? 0xa39c8c : 0xd2cdbd ), foot = new THREE.Color( rock ? 0x8a8375 : 0xb9b3a2 ), cc = new THREE.Color();
			const pt = ( ri, k ) => {

				const t = rings[ ri ], a = k / seg * Math.PI * 2, j = 1 + ( rock ? 0.09 : 0.035 ) * Math.sin( k * 2.4 + ri * 1.7 + c.x ) * ( ri ? 1 : 0 );
				const x = c.x + Math.cos( a ) * c.r * t * j, z = c.z + Math.sin( a ) * c.r * t * j;
				return [ x, ri === rings.length - 1 ? Math.min( base( x, z ), c.y0 ) - 0.15 : c.y0 + c.h * prof( t ), z ];

			};
			for ( let ri = 0; ri < rings.length - 1; ri ++ ) for ( let k = 0; k < seg; k ++ ) {

				const a = pt( ri, k ), b = pt( ri, k + 1 ), d = pt( ri + 1, k ), e = pt( ri + 1, k + 1 );
				const sh = 0.93 + 0.07 * Math.sin( k * 1.3 + ri * 2.1 );
				cc.copy( top ).lerp( foot, rings[ ri ] ).multiplyScalar( sh );
				const tri = ( p, q, r ) => { pos.push( ...p, ...q, ...r ); for ( let i = 0; i < 3; i ++ ) colr.push( cc.r, cc.g, cc.b ); };
				if ( ri > 0 ) tri( a, e, b ); tri( a, d, e );

			}

			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( colr, 3 ) );
			G.push( g );

		}

		// ---- site cabins, toilets, the diesel tank, stone blocks ----
		const CAB = [ [ 0xe6e7e2, 0x2f5f8a ], [ 0x2f5f8a, 0xe6e7e2 ], [ 0x4f7a52, 0xe6e7e2 ] ];
		for ( const c of DATA.cabins ) {

			const o = frame( c.x, c.z, c.yaw ), [ body, stripe ] = CAB[ c.col % CAB.length ];
			for ( let k = 0; k < c.stack; k ++ ) {

				const y = k * 2.62;
				boxAt( G, o, 0, 0, y + 0.12, 6.06, 2.42, 2.44, body ); boxAt( G, o, 0, 0, y, 6.1, 0.12, 2.48, 0x2b2e31 ); boxAt( G, o, 0, 0, y + 2.54, 6.14, 0.08, 2.52, 0xb9bcbd );
				boxAt( G, o, 0, 0, y + 0.5, 6.08, 0.22, 2.46, stripe );
				for ( const a of [ - 0.9, 1.5 ] ) boxAt( G, o, a, 1.225, y + 1.1, 1.25, 0.95, 0.04, 0x1d2a33 );
				boxAt( G, o, - 2.35, 1.225, y + 0.14, 0.92, 2.02, 0.04, 0x8d9296 ); boxAt( G, o, 1.2, - 1.225, y + 1.1, 1.25, 0.95, 0.04, 0x1d2a33 );

			}

			if ( c.stack > 1 ) {

				// the stair to the upper cabin's door: a landing, the flight along the wall, a rail
				boxAt( G, o, - 2.35, 1.85, 2.56, 1.3, 0.08, 1.2, 0x8d9296 );
				boxAt( G, o, 0.35, 1.85, 1.24, 4.9, 0.1, 1.0, 0x8d9296, - Math.atan2( 2.6, 4.2 ) );
				for ( const a of [ - 2.95, - 1.75 ] ) boxAt( G, o, a, 2.4, 0, 0.08, 2.56, 0.08, 0x6d7276 );
				boxAt( G, o, - 2.35, 2.42, 3.5, 1.3, 0.06, 0.06, 0xc9971c );

			}

			boxAt( S, o, 0, 0, 0, 6.2, c.stack * 2.62, c.stack > 1 ? 3.9 : 2.6, 0xffffff );

		}

		for ( const c of DATA.toilets ) { const o = frame( c.x, c.z, c.yaw ); boxAt( G, o, 0, 0, 0, 1.15, 2.2, 1.15, 0x1f6fb0 ); boxAt( G, o, 0, 0, 2.2, 1.25, 0.12, 1.25, 0xe6e7e2 ); boxAt( G, o, 0, 0.585, 0.1, 0.7, 1.9, 0.03, 0x185a90 ); boxAt( S, o, 0, 0, 0, 1.2, 2.3, 1.2, 0xffffff ); }
		for ( const c of DATA.tanks ) {

			const o = frame( c.x, c.z, c.yaw );
			boxAt( G, o, 0, 0, 0, 4.6, 0.45, 2.3, 0x4b4f53 );
			const g = new THREE.CylinderGeometry( 0.95, 0.95, 3.8, 14 ); g.rotateZ( Math.PI / 2 ); g.rotateY( Math.atan2( - o.hz, o.hx ) ); g.translate( o.x, o.y + 1.45, o.z ); G.push( tint( g, 0xe9e9e4 ) );
			boxAt( G, o, 2.1, 0, 0.45, 0.5, 1.3, 0.6, 0xc8251c ); boxAt( S, o, 0, 0, 0, 4.6, 2.4, 2.3, 0xffffff );

		}

		for ( const [ x, z, yaw, n ] of DATA.blocks ) { const o = frame( x, z, yaw ); for ( let k = 0; k < n; k ++ ) boxAt( G, o, k * 0.12, 0, k * 1.0, 1.6, 1.0, 1.0, k ? 0xd4cebd : 0xdcd7c8 ); boxAt( S, o, 0, 0, 0, 1.6, n, 1.0, 0xffffff ); }

		// ---- the crusher: a tracked jaw crusher, hopper at the loader's end, its own belt out at the other ----
		{

			const c = DATA.crusher, o = { ...c, y: base( c.x, c.z ) - 0.05 };
			for ( const b of [ - 1.05, 1.05 ] ) boxAt( G, o, - 0.3, b, 0, 5.2, 0.85, 0.55, 0x26282b ); // tracks
			boxAt( G, o, 0, 0, 0.85, 8.6, 0.9, 2.3, 0xd9dbd6 ); // the chassis
			boxAt( G, o, - 2.9, 0, 1.75, 3.4, 0.9, 2.5, 0xb8bbb6 ); boxAt( G, o, - 2.9, 0, 2.65, 3.9, 0.75, 3.2, 0xd9dbd6 ); // the hopper, flared at the top
			boxAt( G, o, - 2.9, 0, 3.32, 3.5, 0.1, 2.8, 0x3a3d40 ); // into the hopper
			boxAt( G, o, - 0.2, 0, 1.75, 2.0, 2.3, 2.2, 0xc2571f ); boxAt( G, o, - 0.2, 1.2, 2.4, 1.5, 1.5, 0.2, 0x2b2e31 ); boxAt( G, o, - 0.2, - 1.2, 2.4, 1.5, 1.5, 0.2, 0x2b2e31 ); // the jaw's housing, its flywheels
			boxAt( G, o, 2.3, 0, 1.75, 2.8, 1.5, 2.2, 0xd9dbd6 ); boxAt( G, o, 2.3, 1.11, 2.0, 2.2, 0.9, 0.03, 0x3a3d40 ); // the engine, its grille
			boxAt( G, o, 5.0, 0, 0.75, 4.6, 0.18, 1.0, 0x1c1d20, Math.atan2( 1.2, 4.4 ) ); // the belt out
			boxAt( S, o, 0, 0, 0, 9, 3.4, 2.8, 0xffffff );

		}

		// ---- conveyors: the kit's belt from the crusher's end up to each stockpile's top, on two trestles; stones on it ----
		this.belts = [];
		const A = this.zones[ 0 ];
		for ( const c of DATA.conveyors ) {

			const y0 = base( c.x0, c.z0 ) + c.y0, k = CONES[ c.cone ], y1 = k.y0 + c.y1;
			const a = new THREE.Vector3( c.x0, y0, c.z0 ), b = new THREE.Vector3( c.x1, y1, c.z1 ), dir = b.clone().sub( a ), len = dir.length(); dir.normalize();
			// (the file's positions are quantised under the node's own matrix: the node goes in whole, under a frame of its own)
			const m = new THREE.Group(), cm = this.gltf.scene.getObjectByName( 'conveyor' ).clone(); cm.material = this.mat; cm.castShadow = true; cm.receiveShadow = true; m.add( cm );
			const yaw = Math.atan2( - dir.z, dir.x ), pitch = Math.asin( dir.y );
			m.quaternion.setFromAxisAngle( Y, yaw ).multiply( new THREE.Quaternion().setFromAxisAngle( Z, pitch ) );
			m.scale.set( len / 20.7, 0.7, 0.55 ); m.position.copy( a ).add( b ).multiplyScalar( 0.5 ); m.position.y -= 0.75;
			HI[ 0 ].add( m );
			const hx = Math.cos( yaw ), hz = - Math.sin( yaw );
			for ( const t of [ 0.42, 0.86 ] ) {

				const x = c.x0 + ( c.x1 - c.x0 ) * t, z = c.z0 + ( c.z1 - c.z0 ) * t, o = { x, z, hx, hz, y: base( x, z ) - 0.1 }, top = y0 + ( y1 - y0 ) * t - 0.85 - o.y;
				if ( coneY( x, z ) > o.y + 0.6 ) continue; // (the trestle would stand in the pile)
				for ( const s of [ - 1, 1 ] ) boxAt( G, o, 0, s * 0.95, 0, 0.14, top, 0.14, 0x9da2a3 );
				boxAt( G, o, 0, 0, top * 0.55, 0.1, 0.1, 1.9, 0x9da2a3 ); boxAt( G, o, 0, 0, top - 0.1, 0.16, 0.12, 2.1, 0x9da2a3 );

			}

			this.belts.push( { a, b, len, cone: k } );
			FAR[ 0 ].push( tint( new THREE.BoxGeometry( len, 0.5, 1.3 ).rotateZ( pitch ).rotateY( yaw ).translate( m.position.x, m.position.y + 0.6, m.position.z ), 0x8f9392 ) );

		}

		const NS = 14; // stones a belt: nine riding, five falling
		const stones = this.stones = new THREE.InstancedMesh( new THREE.DodecahedronGeometry( 0.2, 0 ), new THREE.MeshLambertMaterial( { color: 0xc4bfb0, flatShading: true } ), this.belts.length * NS );
		stones.frustumCulled = false; stones.userData.n = NS; HI[ 0 ].add( stones );

		// ---- the machines: models near their place, plain boxes far off ----
		const far = ( zi, o, la, h, lb, hex ) => boxAt( FAR[ zi ], { ...o, y: base( o.x, o.z ) }, 0, 0, 0.4, la, h, lb, hex );
		for ( const e of DATA.excavators ) {

			const zi = zoneOf( e.x ), g = this.place( 'excavator', e.x, e.z, e.hx, e.hz ); HI[ zi ].add( g );
			const mx = new THREE.AnimationMixer( g ), clip = this.gltf.animations.find( a => a.name === 'excavator' );
			mx.clipAction( clip ).play(); mx.setTime( e.phase || 0 ); this.zones[ zi ].mixers.push( mx );
			far( zi, e, 4.6, 2.6, 3.0, 0xb98a1a ); boxAt( S, { ...e, y: base( e.x, e.z ) }, 0, 0, 0, 4.8, 3.0, 3.3, 0xffffff );

		}

		for ( const d of DATA.dumpers ) {

			const zi = zoneOf( d.x ); HI[ zi ].add( this.place( 'dumper', d.x, d.z, d.hx, d.hz ) );
			far( zi, d, 9, 3.6, 4.4, 0xb98a1a ); boxAt( S, { ...d, y: base( d.x, d.z ) }, 0, 0, 0, 9.2, 4.3, 4.6, 0xffffff );
			// what the excavator has tipped into it so far
			if ( d.load ) { const o = { ...d, y: base( d.x, d.z ) }; boxAt( G, o, - 1.6, 0, 2.6, 4.6, 1.0, 3.4, 0xa39c8c ); boxAt( G, o, - 1.6, 0, 3.6, 3.0, 0.5, 2.2, 0x968f80 ); }

		}

		for ( const l of DATA.loaders2 ) { const zi = zoneOf( l.x ); HI[ zi ].add( this.place( 'loader2', l.x, l.z, l.hx, l.hz ) ); far( zi, l, 7.6, 2.6, 2.8, 0xb98a1a ); boxAt( S, { ...l, y: base( l.x, l.z ) }, 0, 0, 0, 7.8, 3.2, 3.0, 0xffffff ); }

		{

			// the wheel loader that drives: its parts by name, the clip held by hand
			const g = this.place( 'loader', LD.P[ 0 ], LD.P[ 1 ], 1, 0 ); HI[ 0 ].add( g );
			const mx = new THREE.AnimationMixer( g ), act = mx.clipAction( this.gltf.animations.find( a => a.name === 'loader' ) ); act.play();
			const tyres = [], rest = new Map(); let joint = null;
			g.traverse( n => { if ( /^Tire_(RR|FL|FR)/.test( n.name ) ) { tyres.push( n ); rest.set( n, n.quaternion.clone() ); } if ( n.name === 'Steering' ) { joint = n; rest.set( n, n.quaternion.clone() ); } } );
			this.loader = { g, mx, tyres, joint, rest, roll: 0, steer: 0, lenP: bezLen( LD.P ), lenH: bezLen( LD.H ), q: new THREE.Quaternion(), p: {} };
			far( 0, { x: LD.V[ 0 ], z: LD.V[ 1 ], hx: 0, hz: - 1 }, 7.8, 2.8, 2.9, 0xd9941a );

		}

		// ---- into the scene ----
		const still = new THREE.Mesh( mergeGeometries( G, false ), this.mat ); still.castShadow = true; still.receiveShadow = true; this.group.add( still );
		this.zones.forEach( ( Zn, i ) => {

			Zn.hi = HI[ i ]; Zn.hi.visible = false; this.group.add( Zn.hi );
			Zn.far = new THREE.Mesh( mergeGeometries( FAR[ i ], false ), this.mat ); this.group.add( Zn.far );

		} );
		const solid = mergeGeometries( S, false );
		this.bvh = new MeshBVH( solid ); solid.boundsTree = this.bvh; solid.computeBoundingBox(); this.box = solid.boundingBox;
		this.solidMesh = new THREE.Mesh( solid, new THREE.MeshBasicMaterial() );
		this.driveLoader( 0 ); this.moveStones();

	}

	// ---------- the loader's round ----------
	driveLoader( dt ) {

		const L = this.loader, p = L.p; let t = this.t % ROUND, step = 0;
		while ( t >= STEPS[ step ] ) { t -= STEPS[ step ]; step ++; }
		const k = t / STEPS[ step ]; let E = LD.P, u = 1, clip = 0, len = L.lenP;
		if ( step === 0 ) { clip = 0.9 * smooth( k ); } // scoop: the bucket curls back, the arms lift a little
		else if ( step === 1 ) { u = 1 - smooth( k ); clip = 0.9; }
		else if ( step === 2 ) { E = LD.H; len = L.lenH; u = smooth( k ); clip = 0.9 + 1.3 * smooth( ( k - 0.45 ) / 0.5 ); } // the arms go up on the way in
		else if ( step === 3 ) { E = LD.H; len = L.lenH; clip = 4.8 + 0.8 * smooth( k / 0.6 ); } // tip into the hopper
		else if ( step === 4 ) { E = LD.H; len = L.lenH; u = 1 - smooth( k ); clip = 5.6 + 1.05 * smooth( k / 0.3 ); } // the arms come down while backing off
		else { u = smooth( k ); clip = 0; }
		bez( E, u, p );
		const h = Math.hypot( p.tx, p.tz ), hx = p.tx / h, hz = p.tz / h, ox = L.g.position.x, oz = L.g.position.z;
		const moved = ( p.x - ox ) * hx + ( p.z - oz ) * hz, oldYaw = L.g.rotation.y, yaw = Math.atan2( - hz, hx );
		L.g.position.set( p.x, this.park.base( p.x, p.z ), p.z ); L.g.rotation.y = yaw;
		if ( dt > 0 && Math.abs( moved ) < 2 ) {

			L.roll += moved / 0.78;
			// the joint between the halves follows the turn: yaw per metre driven
			let dy = yaw - oldYaw; if ( dy > Math.PI ) dy -= 2 * Math.PI; if ( dy < - Math.PI ) dy += 2 * Math.PI;
			const want = Math.abs( moved ) > 0.004 ? Math.max( - 0.5, Math.min( 0.5, dy / moved * 3.2 ) ) : L.steer;
			L.steer += ( want - L.steer ) * Math.min( 1, dt * 4 );

		}

		for ( const n of L.tyres ) n.quaternion.copy( L.rest.get( n ) ).multiply( L.q.setFromAxisAngle( X, L.roll ) );
		if ( L.joint ) L.joint.quaternion.copy( L.rest.get( L.joint ) ).multiply( L.q.setFromAxisAngle( Z, L.steer ) );
		L.mx.setTime( clip );
		const b = this.lb; b.x = p.x; b.z = p.z; b.hx = hx; b.hz = hz; b.y = L.g.position.y;

	}

	// stones on the belts: nine riding up each, five in the air from its head onto the pile
	moveStones() {

		const S = this.stones, n = S.userData.n, m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
		this.belts.forEach( ( B, bi ) => {

			for ( let i = 0; i < n; i ++ ) {

				const ride = i < 9, ph = ride ? ( this.t * 1.5 / B.len + i / 9 + ( ( i * 7 ) % 5 ) * 0.013 ) % 1 : ( this.t * 0.9 + ( i - 9 ) / 5 ) % 1;
				if ( ride ) v.copy( B.a ).lerp( B.b, 0.1 + ph * 0.9 ).y += 0.28;
				else { const top = B.cone.y0 + B.cone.h * 0.88, fall = B.b.y + 0.2 - top; v.copy( B.b ); v.x += ( B.b.x - B.a.x ) / B.len * ( 0.4 + ph * 1.2 ); v.z += ( B.b.z - B.a.z ) / B.len * ( 0.4 + ph * 1.2 ); v.y += 0.2 - fall * ph * ph; }
				const s = 0.7 + ( ( i * 13 + bi * 5 ) % 7 ) * 0.09; q.setFromAxisAngle( Y, i * 1.3 + ( ride ? 0 : this.t * 3 ) ); sc.set( s, s * 0.8, s );
				S.setMatrixAt( bi * n + i, m.compose( v, q, sc ) );

			}

		} );
		S.instanceMatrix.needsUpdate = true;

	}

}
