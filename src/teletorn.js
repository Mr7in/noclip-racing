import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { stagger } from './reveal.js';
import { T, buildTower, buildPlace, clearAt as placeClear } from './teletorn-tower.js';
import { rampY as climbY, slope, onTerrace, ROOF as POD_ROOF, DECK_Y } from './teletorn-climb.js';
import { buildRamp } from './teletorn-ramp.js'; // the tower itself, its podium and the yard round it

// The TV tower's entrance (map health find 8293,-3992, 18 Dec 2026): from the square a concrete ramp climbs 24.6 -> 29 m between parapets
// to the tower's foot; beside it runs a gallery at ground level under concrete beams, and east of that the building under a grass roof,
// 29.6 m at the gallery and down to the lawn on the east side. The map had flat paving and lawn there. Lines off the 2023 photo, heights off the
// 1 m lidar. The ramp and the roof can be driven on.
const C = [ 8309, - 3939 ], RT = 26.4, RR = 29.4; // the tower's round foot; the paved ring round it, where the grass roof ends in a wall
const MID = [ 8302, - 4008 ], NEAR = 700, SHOW = 1600, ZN = - 4048, ZS = - 3960, SEE = 4300;
const line = ( P, z ) => { let k = 0; while ( k + 4 < P.length && z > P[ k + 2 ] ) k += 2; return P[ k + 1 ] + ( P[ k + 3 ] - P[ k + 1 ] ) * ( z - P[ k ] ) / ( P[ k + 2 ] - P[ k ] ); };
const W0 = z => line( [ - 4041.9, 8270.5, - 4000, 8286.1, - 3968, 8298 ], z ); // the ramp's west edge, its east edge, the roof's west and east edge
const W1 = z => line( [ - 4047.4, 8292.4, - 4000, 8298.6, - 3968, 8302.6 ], z );
const G0 = z => line( [ - 4048, 8297.2, - 4000, 8301.4, - 3964, 8305 ], z );
const G1 = z => line( [ - 4048, 8330.5, - 4010, 8334.5, - 3960, 8334.5 ], z );
const front = x => - 4041.9 - ( x - 8270.5 ) * 0.2466; // the ramp's foot on the square
const tower = ( x, z, r = RT ) => Math.hypot( x - C[ 0 ], z - C[ 1 ] ) < r;
const onRamp = ( x, z ) => z < ZS && z > front( x ) && x > W0( z ) && x < W1( z ) && ! tower( x, z );
const onRoof = ( x, z ) => z < ZS && z > ZN && x > G0( z ) && x < G1( z ) && ! tower( x, z, RR );
const ROOF = [ 8297, 29.6, 8302, 29.5, 8306, 28.9, 8310, 28.4, 8314, 27.9, 8318, 27.2, 8322, 26.5, 8326, 25.7, 8330, 24.9, 8336, 24.0 ];

export const ownAt = ( x, z ) => onRamp( x, z ) || onRoof( x, z );
export const clearAt = ( x, z ) => placeClear( x, z ) || z > ZN - 1 && z < ZS && x > 8265 && x < 8337 && ! tower( x, z ) && x > W0( z ) - 1 && x < G1( z ) + 0.5; // no lamps, benches or trees

export class Teletorn {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group(); this.group.visible = false;
		this.tall = new THREE.Group(); this.tall.visible = false; // the tower: seen from 4 km
		this.climb = new THREE.Group(); this.climb.visible = false; // the stair run's spiral ramp: only while that run is on
		this.climbing = false; this.carY = 0;
		scene.add( this.group, this.tall, this.climb );
		this.state = 0;
		this.hook();

	}

	pending( x, z ) { return this.state !== 2 && Math.hypot( x - MID[ 0 ], z - MID[ 1 ] ) < 250; }

	update( dt, x, z ) {

		const d = Math.hypot( x - MID[ 0 ], z - MID[ 1 ] );
		if ( ! this.towered && d < SEE ) { this.towered = true; this.fine = buildTower( this.tall ); stagger( this.tall ); }
		this.tall.visible = !! this.towered && d < SEE;
		if ( this.fine ) this.fine.visible = d < 800;
		if ( this.state === 0 && d < NEAR ) { this.state = 1; this.build().catch( e => { console.warn( 'teletorn', e ); this.state = 0; } ); }
		this.group.visible = this.state === 2 && d < SHOW;

	}

	// the stair run (src/teletorn-climb.js): `on` while its run is on; the ramp then stands until the car is down or on the terrace
	setClimb( on, pos ) {

		this.carY = pos.y;
		const near = Math.abs( pos.x - T.x ) < 45 && Math.abs( pos.z - T.z ) < 45;
		const want = on || this.climbing && near && pos.y > T.roof + 3 && ! onTerrace( pos );
		if ( want && ! this.ramped ) { this.ramped = true; buildRamp( this.climb ); }
		this.climbing = want; this.climb.visible = want;

	}

	// what one drives on above the ground: the spiral ramp, the terrace, the podium's roof. null: nothing there under yRef
	upper( x, z, yRef ) {

		const r = Math.hypot( x - T.x, z - T.z );
		if ( r > 45 || yRef < POD_ROOF - 0.75 ) return null;
		let y = this.climbing ? climbY( x, z, yRef ) : null;
		const f = r < 16.95 && r > 4 && yRef > DECK_Y - 1.2 ? DECK_Y + 0.02 : r < T.r - 0.2 ? POD_ROOF : null;
		if ( f !== null && ( y === null || f > y ) && f < yRef + 0.75 ) y = f;
		return y;

	}

	// the world's ground goes under every 1 m cell that is all ours (Malls.addMask)
	maskCells() {

		const out = [];
		for ( let z = ZN; z < ZS; z ++ ) for ( let x = 8268; x < 8337; x ++ ) if ( [ 0, 1 ].every( a => [ 0, 1 ].every( b => onRamp( x + a, z + b ) ) ) || [ 0, 1 ].every( a => [ 0, 1 ].every( b => onRoof( x + a, z + b ) ) ) ) out.push( [ x + 0.5, z + 0.5 ] );
		return out;

	}

	rampY( x, z ) { // level across; the first metres ease off the square

		const y = 24.62 + Math.max( 0, z + 4044 ) * 0.0588, t = Math.min( 1, Math.max( 0, z - front( x ) ) / 5 );
		return t < 1 ? ( this.base( x, z ) + 0.03 ) * ( 1 - t ) + y * t : y;

	}

	roofY( x, z ) {

		const y = line( ROOF, x ), t = Math.min( 1, Math.max( 0, ( G1( z ) - x ) / 5 ) ); // ( line's first number is the running one )
		return t < 1 ? ( this.base( x, z ) + 0.02 ) * ( 1 - t ) + y * t : y;

	}

	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W );
		this.base = ( x, z ) => ground( x, z, W.height( x, z ) + 3 );
		const tall = ( x, z ) => me.state === 2 && Math.abs( x - T.x ) < 45 && Math.abs( z - T.z ) < 45;
		const inside = ( x, z ) => me.state === 2 && x > 8265 && x < 8337 && z > ZN && z < ZS;
		W.ground = ( x, z, yRef ) => { if ( yRef > POD_ROOF - 0.75 && tall( x, z ) ) { const y = me.upper( x, z, yRef ); if ( y !== null ) return y; } return low( x, z, yRef ); };
		// a floor's slope up there is the floor's own. world.groundNormal takes the heights 1 m either side: within a metre of an edge one of
		// them is the ground a hundred metres down, the slope came out as a wall and threw the car on its side (Martin, 20 Dec 2026)
		const normal = W.groundNormal.bind( W );
		W.groundNormal = ( x, z, yRef, out = new THREE.Vector3() ) => {

			if ( yRef > POD_ROOF - 0.75 && tall( x, z ) ) {

				const y = me.upper( x, z, yRef );
				if ( y !== null ) return me.climbing && climbY( x, z, yRef ) === y ? out.set( slope.x, slope.y, slope.z ) : out.set( 0, 1, 0 );

			}
			return normal( x, z, yRef, out );

		};
		const low = ( x, z, yRef ) => inside( x, z ) ? onRamp( x, z ) ? me.rampY( x, z ) : onRoof( x, z ) ? me.roofY( x, z ) : ground( x, z, yRef ) : ground( x, z, yRef );
		W.surface = ( x, z ) => me.carY > POD_ROOF - 0.5 && tall( x, z ) ? 1 : inside( x, z ) ? onRamp( x, z ) ? 2 : onRoof( x, z ) ? 0 : surface( x, z ) : surface( x, z );
		const tmp = {}, tp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( me.bvh && me.box.distanceToPoint( p ) <= ( best ? best.distance : maxD ) ) {

				const h = me.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( h.point ).clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			return best;

		};
		const ray = new THREE.Raycaster();
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			if ( me.solidMesh && me.box.distanceToPoint( origin ) <= far ) {

				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( me.solidMesh, false );
				if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];

			}

			return best;

		};

	}

	async build() {

		const W = this.world, B = ( x, z ) => this.base( x, z );
		await Promise.all( [ ...new Set( [ [ 8266, - 4048 ], [ 8340, - 4048 ], [ 8266, - 3960 ], [ 8340, - 3960 ] ].map( p => W.tileKey( p[ 0 ] + 542000, 6589000 - p[ 1 ] ).join( ',' ) ) ) ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) );
		for ( let t = 0; t < 240 && ! ( W.roads && W.roads.rasterAt( 8290, - 4020 ) && W.roads.rasterAt( 8290, - 3980 ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		const floor = [], lawn = [], wall = [], beams = [];
		const quad = ( O, a, b, c, d ) => O.push( ...a, ...b, ...c, ...a, ...c, ...d );
		// where a line of constant t across a band starts and ends: the front, the tower's round foot
		const strips = ( O, x0, x1, z0, Y, n, r = RT ) => {

			for ( let i = 0; i < n; i ++ ) {

				const X = ( z, t ) => x0( z ) + ( x1( z ) - x0( z ) ) * t, end = t => { let z = ZS; while ( tower( X( z, t ), z, r ) ) z -= 0.1; return z; }, beg = t => { let z = ZN; while ( z < z0( X( z, t ) ) - 0.4 ) z += 0.1; return z; };
				const ta = i / n, tb = ( i + 1 ) / n, a0 = beg( ta ), a1 = end( ta ), b0 = beg( tb ), b1 = end( tb ), m = 45;
				for ( let k = 0; k < m; k ++ ) {

					const p = ( t, s0, s1, q ) => { const z = s0 + ( s1 - s0 ) * q / m, x = X( z, t ); return [ x, Y( x, z ), z ]; };
					quad( O, p( ta, a0, a1, k ), p( ta, a0, a1, k + 1 ), p( tb, b0, b1, k + 1 ), p( tb, b0, b1, k ) );

				}

			}

		};
		strips( floor, W0, W1, front, ( x, z ) => this.rampY( x, z ), 8 );
		strips( lawn, G0, G1, () => ZN, ( x, z ) => this.roofY( x, z ), 14, RR );
		// a wall 0.3 m thick along a line of points [ x, z ], from under the ground to `top`
		const run = ( P, top, side ) => {

			for ( let k = 0; k + 1 < P.length; k ++ ) {

				const a = P[ k ], b = P[ k + 1 ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1, nx = ( b[ 1 ] - a[ 1 ] ) / l * 0.3 * side, nz = - ( b[ 0 ] - a[ 0 ] ) / l * 0.3 * side;
				const ga = B( ...a ) - 0.6, gb = B( ...b ) - 0.6, ha = top( ...a ), hb = top( ...b );
				quad( wall, [ a[ 0 ], ga, a[ 1 ] ], [ b[ 0 ], gb, b[ 1 ] ], [ b[ 0 ], hb, b[ 1 ] ], [ a[ 0 ], ha, a[ 1 ] ] );
				quad( wall, [ a[ 0 ] + nx, ga, a[ 1 ] + nz ], [ b[ 0 ] + nx, gb, b[ 1 ] + nz ], [ b[ 0 ] + nx, hb, b[ 1 ] + nz ], [ a[ 0 ] + nx, ha, a[ 1 ] + nz ] );
				quad( wall, [ a[ 0 ], ha, a[ 1 ] ], [ b[ 0 ], hb, b[ 1 ] ], [ b[ 0 ] + nx, hb, b[ 1 ] + nz ], [ a[ 0 ] + nx, ha, a[ 1 ] + nz ] );
				if ( k === 0 ) quad( wall, [ a[ 0 ], ga, a[ 1 ] ], [ a[ 0 ] + nx, ga, a[ 1 ] + nz ], [ a[ 0 ] + nx, ha, a[ 1 ] + nz ], [ a[ 0 ], ha, a[ 1 ] ] );

			}

		};
		const along = ( X, z0, r = RT ) => { const P = []; for ( let z = z0; z < ZS; z += 2 ) { if ( tower( X( z ), z, r ) ) break; P.push( [ X( z ), z ] ); } return P; };
		const ramp = ( x, z ) => Math.max( this.rampY( x, z ), 24.62 + Math.max( 0, z + 4044 ) * 0.0588 ) + 0.9;
		run( along( W0, - 4040 ), ramp, - 1 );
		run( along( W1, - 4045 ), ramp, 1 );
		run( along( G0, ZN, RR ), ( x, z ) => this.roofY( x, z ) + 0.25, - 1 );
		{ const P = []; for ( let x = G0( ZN ); x < G1( ZN ) - 1; x += 2 ) P.push( [ x, ZN ] ); run( P, ( x, z ) => this.roofY( x, z ) + 0.15, - 1 ); }
		{ const P = []; for ( let a = - 101; a <= - 35; a += 3 ) { const x = C[ 0 ] + Math.cos( a * Math.PI / 180 ) * ( RR + 0.02 ), z = C[ 1 ] + Math.sin( a * Math.PI / 180 ) * ( RR + 0.02 ); if ( z < ZS && x > G0( z ) && x < G1( z ) - 1 ) P.push( [ x, z ] ); } run( P, ( x, z ) => this.roofY( x, z ) + 0.15, - 1 ); }
		// the gallery: paving between the two walls, a post and a beam every 2.4 m
		strips( floor, W1, G0, () => ZN + 1, ( x, z ) => B( x, z ) + 0.05, 2 );
		const box = ( x0, x1, y0, y1, z0, z1 ) => { const c = ( a, b, d ) => [ a ? x1 : x0, b ? y1 : y0, d ? z1 : z0 ]; quad( beams, c( 0, 0, 0 ), c( 1, 0, 0 ), c( 1, 1, 0 ), c( 0, 1, 0 ) ); quad( beams, c( 0, 0, 1 ), c( 1, 0, 1 ), c( 1, 1, 1 ), c( 0, 1, 1 ) ); quad( beams, c( 0, 0, 0 ), c( 0, 0, 1 ), c( 0, 1, 1 ), c( 0, 1, 0 ) ); quad( beams, c( 1, 0, 0 ), c( 1, 0, 1 ), c( 1, 1, 1 ), c( 1, 1, 0 ) ); quad( beams, c( 0, 1, 0 ), c( 1, 1, 0 ), c( 1, 1, 1 ), c( 0, 1, 1 ) ); quad( beams, c( 0, 0, 0 ), c( 1, 0, 0 ), c( 1, 0, 1 ), c( 0, 0, 1 ) ); };
		for ( let z = - 4046; z < ZS; z += 2.4 ) { const a = W1( z ), b = G0( z ); if ( tower( a, z ) || tower( b, z ) ) break; box( a, b, 28.9, 29.4, z, z + 0.4 ); box( a, a + 0.35, B( a, z ) - 0.3, 28.9, z, z + 0.4 ); }
		const geo = p => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); g.computeVertexNormals(); return g; };
		const add = ( g, color, emissive, cast ) => { const m = new THREE.Mesh( g, new THREE.MeshStandardMaterial( { color, emissive, roughness: 0.95, metalness: 0, side: THREE.DoubleSide } ) ); m.castShadow = cast; m.receiveShadow = true; this.group.add( m ); };
		// (seen from above: the strips are wound so that their normals point up)
		add( geo( floor ), 0xb9b6ae, 0x1c1b19, false );
		add( geo( lawn ), 0x6b8640, 0x0c1008, true );
		const wg = geo( wall.concat( beams ) );
		add( wg, 0xcfccc4, 0x3a3935, true );
		const solid = []; buildPlace( this.group, B, solid );
		const P3 = Array.from( wg.attributes.position.array ); for ( const g of solid ) for ( const v of ( g.index ? g.toNonIndexed() : g ).attributes.position.array ) P3.push( v );
		const sg = new THREE.BufferGeometry(); sg.setAttribute( 'position', new THREE.Float32BufferAttribute( P3, 3 ) );
		this.bvh = new MeshBVH( sg ); sg.boundsTree = this.bvh; sg.computeBoundingBox();
		this.box = sg.boundingBox.clone().expandByScalar( 1 );
		this.solidMesh = new THREE.Mesh( sg, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) ); this.solidMesh.updateMatrixWorld();
		stagger( this.group );
		this.state = 2;

	}

}
