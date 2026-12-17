import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stagger } from './reveal.js';
import { DECK_LEVELS } from './roads.js';

// The footbridge over Tammsaare tee and its spiral ramp (Kaardipatrull mxjky4q9, 17 Dec 2026: "viadukt ja jooned on vale").
// The real bridge crosses level at 34.0 m (1 m lidar, sheet 585541, the road under it at 27.5) and lands on the north side on an
// oval ramp: an earth mound inside a low inner parapet, a 3.5 m band of red paving between it and a high outer concrete wall,
// running from the bridge (south-east) west, round the north and down to the ground at the north-east opening, and a flight
// of stairs on the east side from the bridge straight down to the same opening (2023 photo, 10 cm). The map has only the
// ring path on the ground, and the deck's last 8 m dived 6 m down into it (a dark slope). Measured on the photo:
// outer wall's face an ellipse 17.0 x 11.2 m round (-791.4, 3794.5), the mound's edge 13.75 x 6.9 m round (-791.3, 3794.1).
const C = [ - 791.4, 3794.5 ], AO = 17.0, BO = 11.2;
const CI = [ - 791.3, 3794.1 ], AI = 13.75, BI = 6.9;
const Y_TOP = 34.0, MOUND = 33.0;
// angles in degrees, x = cos, z = sin (z runs south): the bridge meets the ring at 57.7, the ramp runs on through the south and
// west to 296 (north-east, x -784) at ground level; the stairs run from the bridge back through the east to -10; between -64 and
// -10 the band lies on the ground (the opening, no outer wall there)
const J = 57.7, RE = 296, SB = - 10, OPEN = [ 296, 350 ], LAND = 8; // a level landing as wide as the bridge (+-8 deg) where it meets the ring
const JOINT = [ - 782.6, 3803.8 ];
const NEAR = 600, SHOW = 1400;

const so = ( x, z ) => Math.hypot( ( x - C[ 0 ] ) / AO, ( z - C[ 1 ] ) / BO );
const si = ( x, z ) => Math.hypot( ( x - CI[ 0 ] ) / AI, ( z - CI[ 1 ] ) / BI );
const thetaOf = ( x, z ) => { let t = Math.atan2( ( z - C[ 1 ] ) / BO, ( x - C[ 0 ] ) / AO ) * 180 / Math.PI; while ( t < - 64 ) t += 360; while ( t >= 296 ) t -= 360; return t; };

export const ownAt = ( x, z ) => so( x, z ) < 1;
export const clearAt = ( x, z ) => so( x, z ) < 1.08; // no lamps, benches, trees or hedges on the ramp

// the bridge stays level to the ring (the map's last points went down to the road)
DECK_LEVELS.push( ( f, kind ) => {

	if ( kind < 4 ) return;
	for ( let k = 0; k + 2 < f.length; k += 3 ) if ( Math.hypot( f[ k ] - JOINT[ 0 ], f[ k + 1 ] - JOINT[ 1 ] ) < 9 && f[ k + 2 ] < Y_TOP ) f[ k + 2 ] = Y_TOP;

} );

export class TammsaareRamp {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group(); this.group.visible = false;
		scene.add( this.group );
		this.state = 0;
		this.yg = 29.6; // the ground at the opening (set from the game's ground once it is loaded)
		this.hook();

	}

	// the walking level at angle t: the ramp, the stairs (as a slope for the wheels), the landing at the opening
	levelAt( t ) {

		const yg = this.yg;
		if ( t >= J + LAND ) return Y_TOP + ( yg - Y_TOP ) * ( t - J - LAND ) / ( RE - J - LAND );
		if ( t >= J - LAND ) return Y_TOP;
		if ( t >= SB ) return yg + ( Y_TOP - yg ) * ( t - SB ) / ( J - LAND - SB );
		return yg;

	}

	pending( x, z ) { return this.state !== 2 && Math.hypot( x - C[ 0 ], z - C[ 1 ] ) < 200; }

	update( dt, x, z ) {

		const d = Math.hypot( x - C[ 0 ], z - C[ 1 ] );
		if ( this.state === 0 && d < NEAR ) { this.state = 1; this.build().catch( e => { console.warn( 'tammsaare-ramp', e ); this.state = 0; } ); }
		this.group.visible = this.state === 2 && d < SHOW;

	}

	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W );
		this.base = ( x, z ) => ground( x, z, W.height( x, z ) + 3 );
		this.groundAt = ( x, z ) => {

			if ( me.state !== 2 || so( x, z ) >= 1 ) return null;
			const t = thetaOf( x, z );
			const s = si( x, z );
			if ( s < 1 ) return MOUND + ( me.levelAt( t ) + 0.9 - MOUND ) * s * s;
			return Math.max( me.levelAt( t ), me.base( x, z ) + 0.03 );

		};
		W.ground = ( x, z, yRef ) => { const y = me.groundAt( x, z ); return y !== null ? y : ground( x, z, yRef ); };
		W.surface = ( x, z ) => { if ( me.state === 2 && so( x, z ) < 1 ) return si( x, z ) < 1 ? 0 : 2; return surface( x, z ); };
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

		const W = this.world;
		const keys = new Set( [ W.tileKey( C[ 0 ] + 542000, - C[ 1 ] + 6589000 ).join( ',' ) ] );
		await Promise.all( [ ...keys ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) );
		for ( let t = 0; t < 240 && ! ( W.roads && W.roads.rasterAt( C[ 0 ], C[ 1 ] ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );
		// the opening's ground (the middle of the landing)
		{ const a = - 37 * Math.PI / 180, r = 0.5; const x = C[ 0 ] + Math.cos( a ) * ( AO + AI ) * r, z = C[ 1 ] + Math.sin( a ) * ( BO + BI ) * r; const y = this.base( x, z ); if ( isFinite( y ) ) this.yg = y + 0.05; }

		const P = ( E, A, B, t ) => { const a = t * Math.PI / 180; return [ E[ 0 ] + Math.cos( a ) * A, E[ 1 ] + Math.sin( a ) * B ]; };
		const outer = ( t, d = 0 ) => P( C, AO - d, BO - d * BO / AO, t );
		const inner = ( t, d = 0 ) => P( CI, AI + d, BI + d * BI / AI, t );
		const N = 240, T0 = - 64, step = 360 / N;
		const pos = [], col = [], wpos = [], solid = [];
		const red = new THREE.Color( 0xb4857a ), grey = new THREE.Color( 0xc4c0b6 ), grass = new THREE.Color( 0x6f8a45 );
		const tri = ( A, B, Cc, c ) => { pos.push( ...A, ...B, ...Cc ); for ( let k = 0; k < 3; k ++ ) col.push( c.r, c.g, c.b ); };
		const quad = ( A, B, Cc, D, c ) => { tri( A, B, Cc, c ); tri( A, Cc, D, c ); };
		const wq = ( A, B, Cc, D ) => { wpos.push( ...A, ...B, ...Cc, ...A, ...Cc, ...D ); };
		// the visible level: the stairs in 0.16 m risers
		const vis = t => { const y = this.levelAt( t ); return t >= SB && t < J - LAND ? this.yg + Math.floor( ( y - this.yg ) / 0.16 ) * 0.16 : y; };
		const bandY = ( t, x, z ) => Math.max( vis( t ), this.base( x, z ) + 0.03 );
		for ( let k = 0; k < N; k ++ ) {

			const t0 = T0 + k * step, t1 = t0 + step, tm = ( t0 + t1 ) / 2;
			const stairs = tm >= SB && tm < J - LAND;
			const c = stairs ? grey : red;
			const o0 = outer( t0, 0.3 ), o1 = outer( t1, 0.3 ), i0 = inner( t0 ), i1 = inner( t1 );
			const y = bandY( tm, ( o0[ 0 ] + i0[ 0 ] ) / 2, ( o0[ 1 ] + i0[ 1 ] ) / 2 );
			// the band (flat per sliver: the stairs show their treads, the ramp's slivers are 1.5 cm apart)
			if ( stairs ) quad( [ i0[ 0 ], y, i0[ 1 ] ], [ i1[ 0 ], y, i1[ 1 ] ], [ o1[ 0 ], y, o1[ 1 ] ], [ o0[ 0 ], y, o0[ 1 ] ], c );
			else { const ya = bandY( t0, ( o0[ 0 ] + i0[ 0 ] ) / 2, ( o0[ 1 ] + i0[ 1 ] ) / 2 ), yb = bandY( t1, ( o1[ 0 ] + i1[ 0 ] ) / 2, ( o1[ 1 ] + i1[ 1 ] ) / 2 ); quad( [ i0[ 0 ], ya, i0[ 1 ] ], [ i1[ 0 ], yb, i1[ 1 ] ], [ o1[ 0 ], yb, o1[ 1 ] ], [ o0[ 0 ], ya, o0[ 1 ] ], c ); }
			// the riser between this tread and the next
			const yn = bandY( tm + step, ( o1[ 0 ] + i1[ 0 ] ) / 2, ( o1[ 1 ] + i1[ 1 ] ) / 2 );
			if ( stairs && Math.abs( yn - y ) > 0.005 ) quad( [ i1[ 0 ], y, i1[ 1 ] ], [ i1[ 0 ], yn, i1[ 1 ] ], [ o1[ 0 ], yn, o1[ 1 ] ], [ o1[ 0 ], y, o1[ 1 ] ], stairs ? new THREE.Color( 0x9a978f ) : c );
			// the mound: rings from the inner parapet to the top
			const R = 6;
			for ( let r = 0; r < R; r ++ ) {

				const s0 = 1 - r / R, s1 = 1 - ( r + 1 ) / R;
				const pt = ( t, s ) => { const q = P( CI, AI * s, BI * s, t ); return [ q[ 0 ], MOUND + ( this.levelAt( t ) + 0.9 - MOUND ) * s * s, q[ 1 ] ]; };
				quad( pt( t0, s0 ), pt( t0, s1 ), pt( t1, s1 ), pt( t1, s0 ), grass );

			}
			// the inner parapet: from the band to 0.9 m over it, and its face down to the mound's edge
			const yi0 = this.levelAt( t0 ), yi1 = this.levelAt( t1 );
			wq( [ i0[ 0 ], Math.min( y, yi0 ) - 0.2, i0[ 1 ] ], [ i1[ 0 ], Math.min( y, yi1 ) - 0.2, i1[ 1 ] ], [ i1[ 0 ], yi1 + 0.9, i1[ 1 ] ], [ i0[ 0 ], yi0 + 0.9, i0[ 1 ] ] );
			// the outer wall (not at the opening): from under the ground to 1.1 m over the band, 0.3 m thick with a cap
			if ( ( tm < OPEN[ 0 ] - 360 || tm > OPEN[ 1 ] - 360 ) && Math.abs( tm - J ) > 6.5 ) { // (and not where the bridge comes in)

				const a0 = outer( t0 ), a1 = outer( t1 );
				const g0 = this.base( a0[ 0 ], a0[ 1 ] ) - 0.5, g1 = this.base( a1[ 0 ], a1[ 1 ] ) - 0.5;
				const h0 = this.levelAt( t0 ) + 1.1, h1 = this.levelAt( t1 ) + 1.1;
				wq( [ a0[ 0 ], g0, a0[ 1 ] ], [ a1[ 0 ], g1, a1[ 1 ] ], [ a1[ 0 ], h1, a1[ 1 ] ], [ a0[ 0 ], h0, a0[ 1 ] ] );
				wq( [ o0[ 0 ], y - 0.1, o0[ 1 ] ], [ o1[ 0 ], y - 0.1, o1[ 1 ] ], [ o1[ 0 ], h1, o1[ 1 ] ], [ o0[ 0 ], h0, o0[ 1 ] ] );
				wq( [ a0[ 0 ], h0, a0[ 1 ] ], [ a1[ 0 ], h1, a1[ 1 ] ], [ o1[ 0 ], h1, o1[ 1 ] ], [ o0[ 0 ], h0, o0[ 1 ] ] );

			}

		}
		const geo = ( p, c ) => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); if ( c ) g.setAttribute( 'color', new THREE.Float32BufferAttribute( c, 3 ) ); g.computeVertexNormals(); return g; };
		const floor = new THREE.Mesh( geo( pos, col ), new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, emissive: 0x141312 } ) );
		floor.receiveShadow = true; this.group.add( floor );
		const wg = geo( wpos );
		const walls = new THREE.Mesh( wg, new THREE.MeshStandardMaterial( { color: 0xd6d2c9, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, emissive: 0x57554f } ) );
		walls.castShadow = walls.receiveShadow = true; this.group.add( walls );
		solid.push( wg.clone() );
		const sg = mergeGeometries( solid );
		this.bvh = new MeshBVH( sg ); sg.boundsTree = this.bvh; sg.computeBoundingBox();
		this.box = sg.boundingBox.clone().expandByScalar( 1 );
		this.solidMesh = new THREE.Mesh( sg, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) ); this.solidMesh.updateMatrixWorld();
		stagger( this.group );
		this.state = 2;

	}

}
