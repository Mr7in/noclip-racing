import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import DATA from './workshops-data.json';
import { lettering, letterAspect } from './fuel-kit.js';

// Car repair workshops (Martin, 19 Dec 2026; .claude/rules/tuning.md, "Stage 3"): twenty real Tallinn workshops with their
// real names, spread evenly over town (scripts/workshops/osm.py + pick.py -> src/workshops-data.json). Each has a door on
// its wall: drive in through it, as in GTA, and the tuning view opens (main.js: the garage, on the wheels); driving on puts
// the car back before the door, nose out. A workshop's frame: c the door's middle on the wall, u the way a car drives in.
export const WORKSHOPS = DATA.map( d => ( { k: d.k, n: d.n, x: d.c[ 0 ], z: d.c[ 1 ], ux: d.u[ 0 ], uz: d.u[ 1 ], st: d.st } ) );
// no parked car in a workshop's way in: 4 m wide, 14 m out from the door (main.js keepOutOfTheWay)
export function shopKeepOut( x, z ) {

	for ( const w of WORKSHOPS ) { const dx = x - w.x, dz = z - w.z; if ( Math.abs( dx ) > 20 || Math.abs( dz ) > 20 ) continue; const a = dx * w.ux + dz * w.uz, c = - dx * w.uz + dz * w.ux; if ( a > - 14 && a < 3 && Math.abs( c ) < 3.6 ) return true; }
	return false;

}
const NEAR = 230, FAR = 420, DW = 3.8, DH = 3.1; // door opening, metres

const M = {};
const mat = ( k, o ) => M[ k ] ||= new THREE.MeshStandardMaterial( o );

export class Workshops {

	// o: { onEnter( w ) }
	constructor( world, scene, o ) {

		this.world = world; this.o = o;
		this.group = new THREE.Group(); scene.add( this.group );
		this.items = WORKSHOPS.map( w => ( { w, state: 0, mesh: null, a0: 0, y0: 0 } ) );
		this.armed = true; this.last = null;

	}

	update( x, z ) {

		for ( const it of this.items ) {

			const d = Math.hypot( x - it.w.x, z - it.w.z );
			if ( it.state === 0 && d < NEAR ) {

				it.state = 1;
				const [ tx, ty ] = this.world.tileKey( it.w.x + 542000, - it.w.z + 6589000 );
				this.world.loadTerrain( tx, ty ).then( () => this.build( it ) ).catch( e => { console.warn( 'workshop', e ); it.state = 0; } );

			}
			// the wall is read off the game's own building, which comes in with its chunk: try again until it is there
			if ( it.state === 2 && ! it.wall && d < 120 && ( it.tries = ( it.tries || 0 ) + 1 ) % 90 === 0 && it.tries < 2000 ) this.seat( it );
			if ( it.mesh ) it.mesh.visible = d < FAR;

		}

	}

	// where the game's wall really is: the collision point straight ahead of a point 5 m before the mapped wall
	seat( it ) {

		const w = it.w, W = this.world, y = W.height( w.x - w.ux * 5, w.z - w.uz * 5 ) + 1.3;
		const p = new THREE.Vector3( w.x - w.ux * 5, y, w.z - w.uz * 5 ), h = W.closest( p, 9 );
		if ( ! h ) return;
		const a = ( h.point.x - p.x ) * w.ux + ( h.point.z - p.z ) * w.uz, c = Math.abs( ( h.point.x - p.x ) * - w.uz + ( h.point.z - p.z ) * w.ux );
		if ( a < 1.5 || c > 2.5 ) return; // something else beside the way in, not the wall ahead
		it.wall = true; it.a0 = a - 5;
		if ( it.mesh ) it.mesh.position.set( w.x + w.ux * it.a0, it.y0, w.z + w.uz * it.a0 );

	}

	build( it ) {

		const w = it.w, W = this.world, yaw = Math.atan2( w.ux, w.uz ), grp = new THREE.Group();
		it.y0 = Math.max( W.height( w.x - w.ux * 1.5, w.z - w.uz * 1.5 ), W.height( w.x - w.ux * 5, w.z - w.uz * 5 ) ) + 0.05;
		// in the door's frame: z into the wall, x along it, y up; everything stands out of the wall towards the street
		const parts = { frame: [], dark: [], slat: [], board: [], mark: [] };
		const box = ( k, sx, sy, sz, x, y, z ) => { const g = new THREE.BoxGeometry( sx, sy, sz ); g.translate( x, y + sy / 2, z ); parts[ k ].push( g ); };
		for ( const s of [ - 1, 1 ] ) box( 'frame', 0.32, DH + 0.3, 0.5, s * ( DW / 2 + 0.16 ), 0, - 0.2 );
		box( 'frame', DW + 0.64, 0.34, 0.5, 0, DH, - 0.2 );
		box( 'dark', DW, DH, 0.06, 0, 0, - 0.04 ); // the open doorway: dark inside
		for ( let i = 0; i < 4; i ++ ) box( 'slat', DW, 0.16, 0.1, 0, DH - 0.18 - i * 0.17, - 0.12 ); // the door rolled up under the lintel
		box( 'board', DW + 1.2, 0.95, 0.14, 0, DH + 0.5, - 0.3 );
		// the way in on the ground: two lines and chevrons
		for ( const s of [ - 1, 1 ] ) box( 'mark', 0.12, 0.02, 6, s * ( DW / 2 - 0.1 ), 0, - 3.4 );
		for ( let i = 0; i < 3; i ++ ) for ( const s of [ - 1, 1 ] ) { const g = new THREE.BoxGeometry( 1.25, 0.02, 0.14 ); g.rotateY( s * 0.62 ); g.translate( s * 0.5, 0.01, - 2 - i * 1.5 ); parts.mark.push( g ); }
		const MAT = { frame: mat( 'frame', { color: 0x3a3f47, roughness: 0.6, metalness: 0.3 } ), dark: mat( 'dark', { color: 0x07080a, roughness: 1 } ), slat: mat( 'slat', { color: 0xb9bec6, roughness: 0.5, metalness: 0.5 } ),
			board: mat( 'board', { color: 0x14263a, roughness: 0.6 } ), mark: mat( 'mark', { color: 0xffc233, roughness: 0.8, emissive: 0xffc233, emissiveIntensity: 0.25 } ) };
		for ( const k in parts ) { const m = new THREE.Mesh( mergeGeometries( parts[ k ] ), MAT[ k ] ); m.castShadow = k === 'frame' || k === 'board'; m.receiveShadow = k !== 'dark'; grp.add( m ); }
		// the name on the board, and what the place is under it
		const name = w.n.toUpperCase(), h = Math.min( 0.5, ( DW + 0.8 ) * letterAspect( name ) );
		const L = new THREE.Mesh( new THREE.PlaneGeometry( h / letterAspect( name ), h ), lettering( name, '#ffffff' ) ); L.position.set( 0, DH + 0.5 + 0.56, - 0.38 ); L.rotation.y = Math.PI; grp.add( L );
		const sub = 'AUTOREMONT', hs = 0.2, L2 = new THREE.Mesh( new THREE.PlaneGeometry( hs / letterAspect( sub ), hs ), lettering( sub, '#ffc233' ) ); L2.position.set( 0, DH + 0.5 + 0.17, - 0.38 ); L2.rotation.y = Math.PI; grp.add( L2 );
		grp.rotation.y = yaw; grp.position.set( w.x, it.y0, w.z );
		this.group.add( grp ); it.mesh = grp; it.state = 2;
		this.seat( it );

	}

	// the car, driven: in through a door? (free: not in a race, not in a wash ...)
	tick( v, free ) {

		let inside = false;
		for ( const it of this.items ) {

			if ( it.state !== 2 || Math.abs( v.pos.x - it.w.x ) > 14 || Math.abs( v.pos.z - it.w.z ) > 14 ) continue;
			const w = it.w, dx = v.pos.x - w.x, dz = v.pos.z - w.z, a = dx * w.ux + dz * w.uz - it.a0, c = Math.abs( - dx * w.uz + dz * w.ux );
			if ( a > - 6.2 && a < 0.5 && c < DW / 2 + 0.6 && Math.abs( v.pos.y - it.y0 ) < 3 ) inside = true; else continue;
			const into = v.vel.x * w.ux + v.vel.z * w.uz, sp = Math.hypot( v.vel.x, v.vel.z );
			if ( this.armed && free && a > - 4.4 && c < DW / 2 - 0.5 && into > 0.6 && sp < 14 ) { this.armed = false; this.last = it; this.o.onEnter( w ); }

		}
		if ( ! inside ) this.armed = true; // out of every doorway: the next drive in counts again

	}

	// where the car stands when it comes out of workshop w: before the door, nose out
	out( w ) { const it = this.items.find( q => q.w === w ), a = ( it ? it.a0 : 0 ) - 9; return { x: w.x + w.ux * a, z: w.z + w.uz * a, yaw: Math.atan2( - w.ux, - w.uz ), y: it ? it.y0 : undefined }; }

}
