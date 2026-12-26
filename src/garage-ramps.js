import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PITS as ALL, pitAt as anyPit, along, floorAt, outside } from './pits.js';
import { staggerAdds } from './reveal.js';

// Sunk ramps into underground garages (map health find -3267,4583, 18 Dec 2026): a concrete floor going down between two walls to
// a pointed end. The list is src/garage-ramps.json, the geometry src/pits.js. Here: the floor (world.ground / surface), the walls with a coping and
// a railing (solid), the three vent shafts on the edge, and the strip of the world's own ground between the cut's edge and the
// 1 m cells of the ground that are masked away.
const PITS = ALL.filter( P => ! P.own ), pitAt = ( x, z ) => { const P = anyPit( x, z ); return P && ! P.own ? P : null; }; // (`own`: floor and walls are another module's)
const NEAR = 500, SHOW = 900, EASE = 4; // EASE: the floor leaves the ground at the mouth over so many metres
const RAIL = 1.05, COPE = 0.3;

const centre = P => [ ( P.x0 + P.x1 ) / 2, ( P.z0 + P.z1 ) / 2 ];

export class GarageRamps {

	constructor( world, scene ) {

		this.world = world;
		this.items = PITS.map( P => {

			const group = staggerAdds( new THREE.Group() ); group.visible = false; scene.add( group );
			return { P, c: centre( P ), group, state: 0, bvh: null, box: null, mesh: null, made: [] };

		} );
		// the pieces of one curved ramp are drawn as one: with a group each, Ülemiste's four cost ten draws more (26 Dec 2026)
		let head = null; for ( const it of this.items ) { if ( ! it.P.cont ) head = it; it.head = head; ( head.chain || ( head.chain = [] ) ).push( it ); }
		this.hook();

	}

	pending( x, z ) { return this.items.some( it => it.state !== 2 && Math.hypot( x - it.c[ 0 ], z - it.c[ 1 ] ) < 150 ); }

	update( dt, x, z ) {

		for ( const it of this.items ) {

			const d = Math.hypot( x - it.c[ 0 ], z - it.c[ 1 ] );
			if ( it.state === 0 && d < NEAR ) { it.state = 1; this.build( it ).catch( e => { console.warn( 'garage-ramps', e ); it.state = 0; } ); }
			it.group.visible = it.state === 2 && d < SHOW;

		}

	}

	// the 1 m ground cells a cut touches (Malls.addMask); what lies outside the cut in them is drawn again in build
	cells( P ) {

		const r = [];
		for ( let z = Math.floor( P.z0 ); z < P.z1; z ++ ) for ( let x = Math.floor( P.x0 ); x < P.x1; x ++ ) {

			const sq = [ [ x, z ], [ x, z + 1 ], [ x + 1, z + 1 ], [ x + 1, z ] ], o = outside( sq );
			let a = 0; for ( const p of o ) for ( let k = 0; k < p.length; k ++ ) { const q = p[ ( k + 1 ) % p.length ]; a += p[ k ][ 0 ] * q[ 1 ] - q[ 0 ] * p[ k ][ 1 ]; }
			if ( Math.abs( a / 2 ) < 0.999 ) r.push( [ x, z, o ] );

		}
		return r;

	}

	maskCells() { return PITS.flatMap( P => this.cells( P ).map( ( [ x, z ] ) => [ x + 0.5, z + 0.5 ] ) ); }

	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W );
		this.base = ( x, z ) => ground( x, z, W.height( x, z ) + 3 );
		this.floor = ( P, x, z ) => { const s = along( P, x, z ), y = floorAt( P, s ); return s >= EASE ? y : me.base( x, z ) + ( y - me.base( x, z ) ) * Math.max( 0, s / EASE ); };
		W.ground = ( x, z, yRef ) => { const P = pitAt( x, z ); return P ? me.floor( P, x, z ) : ground( x, z, yRef ); };
		W.surface = ( x, z ) => pitAt( x, z ) ? 2 : surface( x, z );
		const tmp = {};
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			for ( const it of me.items ) {

				const D = best ? best.distance : maxD;
				if ( ! it.bvh || it.box.distanceToPoint( p ) > D ) continue;
				const h = it.bvh.closestPointToPoint( p, tmp, 0, D );
				if ( h && h.distance < D ) { best = { point: h.point.clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}
			return best;

		};
		const ray = new THREE.Raycaster();
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			for ( const it of me.items ) {

				if ( ! it.mesh || it.box.distanceToPoint( origin ) > far ) continue;
				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( it.mesh, false );
				if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];

			}
			return best;

		};

	}

	async build( it ) {

		const W = this.world, P = it.P, m = W.manifest, q = P.q, n = q.length;
		const keys = new Set( [ ...q, it.c ].map( ( [ x, z ] ) => W.tileKey( x + 542000, - z + 6589000 ).join( ',' ) ) );
		await Promise.all( [ ...keys ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) );
		for ( let t = 0; t < 240 && ! ( W.roads && q.every( ( [ x, z ] ) => W.roads.rasterAt( x, z ) ) ); t ++ ) await new Promise( r => setTimeout( r, 250 ) );

		// the strip of ground round the cut, level with the world's 5 m ground mesh (visGround at its nodes, as maarjamae.js)
		const ox = ( ( m.gridE - 542000 ) % 5 + 5 ) % 5, oz = ( ( 6589000 - m.gridN ) % 5 + 5 ) % 5;
		const vis = ( x, z ) => {

			const fx = ( x - ox ) / 5, fz = ( z - oz ) / 5, i = Math.floor( fx ), j = Math.floor( fz ), a = fx - i, b = fz - j;
			const g = ( ii, jj ) => W.visGround( ii * 5 + ox, jj * 5 + oz );
			return ( g( i, j ) * ( 1 - a ) + g( i + 1, j ) * a ) * ( 1 - b ) + ( g( i, j + 1 ) * ( 1 - a ) + g( i + 1, j + 1 ) * a ) * b;

		};
		const strips = new Map();
		for ( const [ x, z, o ] of this.cells( P ) ) {

			const E = x + 0.5 + 542000, N = 6589000 - z - 0.5, key = Math.floor( ( E - m.gridE ) / m.chunk ) + '_' + Math.floor( ( N - m.gridN ) / m.chunk );
			let S = strips.get( key ); if ( ! S ) strips.set( key, S = [] );
			for ( const p of o ) for ( let k = 2; k < p.length; k ++ ) for ( const v of [ p[ 0 ], p[ k - 1 ], p[ k ] ] ) S.push( v[ 0 ], vis( v[ 0 ], v[ 1 ] ), v[ 1 ] );

		}

		// and a little under it, a metre wider: the 5 m mesh is flat in triangles, so its edge and the strip's part by a few centimetres
		{

			const C = new Set( this.cells( P ).map( c => c[ 0 ] + ',' + c[ 1 ] ) );
			for ( let z = Math.floor( P.z0 ) - 1; z <= P.z1 + 1; z ++ ) for ( let x = Math.floor( P.x0 ) - 1; x <= P.x1 + 1; x ++ ) {

				let near = false; for ( let b = - 1; b < 2; b ++ ) for ( let a = - 1; a < 2; a ++ ) near = near || C.has( ( x + a ) + ',' + ( z + b ) );
				if ( ! near ) continue;
				const S = strips.values().next().value;
				for ( const p of outside( [ [ x, z ], [ x, z + 1 ], [ x + 1, z + 1 ], [ x + 1, z ] ] ) ) for ( let k = 2; k < p.length; k ++ ) for ( const v of [ p[ 0 ], p[ k - 1 ], p[ k ] ] ) S.push( v[ 0 ], vis( v[ 0 ], v[ 1 ] ) - 0.08, v[ 1 ] );

			}

		}

		const pos = [], col = [], solid = [], wall = [], wcol = [];
		const FLOOR = new THREE.Color( 0xa9a59b ), WALL = new THREE.Color( 0xb9b5ab ), CAP = new THREE.Color( 0xcac6bc ), STEEL = new THREE.Color( 0x7d8388 ), DARK = new THREE.Color( 0x6b6a66 );
		// wound so its front looks along ( nx, ny, nz ): a face seen from behind is lit from behind
		const quad = ( A, B, C, D, c, nx = 0, ny = 1, nz = 0 ) => {

			const u = [ C[ 0 ] - A[ 0 ], C[ 1 ] - A[ 1 ], C[ 2 ] - A[ 2 ] ], v = [ D[ 0 ] - B[ 0 ], D[ 1 ] - B[ 1 ], D[ 2 ] - B[ 2 ] ];
			if ( ( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ] ) * nx + ( u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ] ) * ny + ( u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) * nz < 0 ) [ B, D ] = [ D, B ];
			const p = ny ? pos : wall, q = ny ? col : wcol; // upright faces apart: the sun stands high, they take more light of their own
			p.push( ...A, ...B, ...C, ...A, ...C, ...D ); for ( let k = 0; k < 6; k ++ ) q.push( c.r, c.g, c.b );

		};
		const sq = ( A, B, C, D ) => solid.push( ...A, ...B, ...C, ...A, ...C, ...D );
		// a box: middle, half sizes along ( dx, dz ) and across, bottom, top
		const box = ( x, z, dx, dz, a, b, y0, y1, c, hard ) => {

			const K = [ [ a, b ], [ a, - b ], [ - a, - b ], [ - a, b ] ].map( ( [ u, v ] ) => [ x + dx * u - dz * v, z + dz * u + dx * v ] );
			for ( let k = 0; k < 4; k ++ ) { const u = K[ k ], v = K[ ( k + 1 ) % 4 ], Q = [ [ u[ 0 ], y0, u[ 1 ] ], [ v[ 0 ], y0, v[ 1 ] ], [ v[ 0 ], y1, v[ 1 ] ], [ u[ 0 ], y1, u[ 1 ] ] ]; quad( ...Q, c, ( u[ 0 ] + v[ 0 ] ) / 2 - x, 0, ( u[ 1 ] + v[ 1 ] ) / 2 - z ); if ( hard ) sq( ...Q ); }
			quad( ...K.map( u => [ u[ 0 ], y1, u[ 1 ] ] ), c );

		};

		// the floor in strips across the axis, 1 m long
		const L = P.curve ? P.y[ 2 ] : Math.max( ...q.map( v => along( P, v[ 0 ], v[ 1 ] ) ) ), S0 = P.curve ? P.y[ 0 ] : Math.min( 0, ...q.map( v => along( P, v[ 0 ], v[ 1 ] ) ) );
		const cut = s => { // where the line across at s leaves the outline

			if ( P.curve ) { const t = Math.max( 0, Math.min( 1, ( s - P.y[ 0 ] ) / ( P.y[ 2 ] - P.y[ 0 ] ) ) ), m = ( a, b ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ]; return [ m( q[ 0 ], q[ 3 ] ), m( q[ 1 ], q[ 2 ] ) ]; }
			const h = [];
			for ( let i = 0; i < n; i ++ ) { const a = q[ i ], b = q[ ( i + 1 ) % n ], sa = along( P, ...a ), sb = along( P, ...b ); if ( ( sa - s ) * ( sb - s ) <= 0 && sa !== sb ) { const t = ( s - sa ) / ( sb - sa ); h.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ] ); } }
			h.sort( ( a, b ) => ( a[ 0 ] - b[ 0 ] ) * - P.uz + ( a[ 1 ] - b[ 1 ] ) * P.ux );
			return h.length ? [ h[ 0 ], h[ h.length - 1 ] ] : null;

		};
		const fy = p => [ p[ 0 ], this.floor( P, p[ 0 ], p[ 1 ] ) + 0.06 + 0.04 * Math.max( 0, 1 - Math.max( 0, along( P, p[ 0 ], p[ 1 ] ) ) / EASE ), p[ 1 ] ]; // (over the street's own lift at the mouth)
		const stops = [ ...( P.curve ? [ S0, L ] : q.map( v => along( P, ...v ) ) ), ...Array.from( { length: Math.ceil( L ) }, ( _, k ) => k ) ].filter( s => s >= S0 && s <= L ).sort( ( a, b ) => a - b ).filter( ( s, k, A ) => ! k || s - A[ k - 1 ] > 1e-6 );
		const cuts = stops.map( cut ); // (one set of points for the strips on both sides of a line: no cracks)
		for ( let k = 0; k + 1 < stops.length; k ++ ) { const a = cuts[ k ], b = cuts[ k + 1 ]; if ( a && b ) quad( fy( a[ 0 ] ), fy( a[ 1 ] ), fy( b[ 1 ] ), fy( b[ 0 ] ), FLOOR ); }
		// a lip before the mouth, on the street it meets, and a skirt under it
		if ( ! P.cont ) {

			const [ ex, ez, nx, nz ] = P.e[ 0 ], b = q[ 1 ], l = Math.hypot( b[ 0 ] - ex, b[ 1 ] - ez ), N = Math.ceil( l );
			const at = ( k, o ) => { const t = k / N, x = ex + ( b[ 0 ] - ex ) * t + nx * o, z = ez + ( b[ 1 ] - ez ) * t + nz * o; return [ x, Math.max( this.base( x, z ), vis( x, z ) ) + 0.09, z ]; };
			const low = v => [ v[ 0 ], v[ 1 ] - 0.8, v[ 2 ] ], in0 = k => { const t = k / N; return fy( [ ex + ( b[ 0 ] - ex ) * t, ez + ( b[ 1 ] - ez ) * t ] ); };
			const under = k => { const t = k / N, v = fy( [ ex + ( b[ 0 ] - ex ) * t - nx * 0.6, ez + ( b[ 1 ] - ez ) * t - nz * 0.6 ] ); v[ 1 ] -= 0.015; return v; }; // (the floor is straight between its corners, the street is not)
			for ( let k = 0; k < N; k ++ ) { const a = at( k, 0.6 ), c = at( k + 1, 0.6 ); quad( in0( k ), in0( k + 1 ), c, a, FLOOR ); const u = under( k ), v = under( k + 1 ); quad( in0( k ), in0( k + 1 ), v, u, FLOOR ); quad( low( in0( k ) ), low( in0( k + 1 ) ), in0( k + 1 ), in0( k ), FLOOR, nx, 0, nz ); quad( a, c, low( c ), low( a ), FLOOR, nx, 0, nz ); }

		}
		// the drain across the foot of the slope
		if ( ! P.next ) { const a = cut( P.y[ P.y.length - 2 ] - 0.2 ), b = cut( P.y[ P.y.length - 2 ] + 0.1 ), u = p => { const v = fy( p ); v[ 1 ] += 0.01; return v; }; if ( a && b ) quad( u( a[ 0 ] ), u( a[ 1 ] ), u( b[ 1 ] ), u( b[ 0 ] ), DARK ); }

		// the walls: every edge but the mouth, the coping outside them, the railing on it
		for ( let i = 1; i < n; i ++ ) {

			if ( P.next && i === 2 ) continue; // (a curved ramp goes on there)
			const a = q[ i ], b = q[ ( i + 1 ) % n ], e = P.e[ i ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), N = Math.ceil( l ), dx = ( b[ 0 ] - a[ 0 ] ) / l, dz = ( b[ 1 ] - a[ 1 ] ) / l;
			const at = k => { const s = l * k / N, x = a[ 0 ] + dx * s, z = a[ 1 ] + dz * s, cope = P.bare ? 1.2 : COPE, X = x + e[ 2 ] * cope, Z = z + e[ 3 ] * cope; // (wider along house walls: the ground is not drawn under the houses)
				 return { x, z, X, Z, f: this.floor( P, x, z ), t: Math.max( vis( X, Z ), this.base( X, Z ) ) + 0.2 }; };
			for ( let k = 0; k < N; k ++ ) {

				const u = at( k ), v = at( k + 1 );
				const low = P.open && i === 2 ? P.open : - 0.3; // `open`: the end wall is a lintel over a tunnel's mouth (src/hand-tunnels.json), so many metres up
				quad( [ u.x, u.f + low, u.z ], [ v.x, v.f + low, v.z ], [ v.x, v.t, v.z ], [ u.x, u.t, u.z ], WALL, - e[ 2 ], 0, - e[ 3 ] );
				quad( [ u.x, u.t, u.z ], [ v.x, v.t, v.z ], [ v.X, v.t, v.Z ], [ u.X, u.t, u.Z ], CAP );
				quad( [ u.X, u.t - 0.7, u.Z ], [ v.X, v.t - 0.7, v.Z ], [ v.X, v.t, v.Z ], [ u.X, u.t, u.Z ], CAP, e[ 2 ], 0, e[ 3 ] );
				sq( [ u.x, u.f + low, u.z ], [ v.x, v.f + low, v.z ], [ v.x, v.t + RAIL, v.z ], [ u.x, u.t + RAIL, u.z ] );
				if ( P.bare ) continue; // (a house wall stands there, no railing)
				const mx = ( u.x + u.X ) / 2, mz = ( u.z + u.Z ) / 2, w = 0.025;
				for ( const h of [ 0.55, RAIL ] ) for ( const [ o, r ] of [ [ - w, 0 ], [ w, 0 ], [ 0, w ], [ 0, - w ] ] ) { // two rails, thin crossed strips

					const X0 = mx + e[ 2 ] * o, Z0 = mz + e[ 3 ] * o, X1 = X0 + v.x - u.x, Z1 = Z0 + v.z - u.z;
					if ( r ) quad( [ X0 - e[ 2 ] * w, u.t + h + r, Z0 - e[ 3 ] * w ], [ X1 - e[ 2 ] * w, v.t + h + r, Z1 - e[ 3 ] * w ], [ X1 + e[ 2 ] * w, v.t + h + r, Z1 + e[ 3 ] * w ], [ X0 + e[ 2 ] * w, u.t + h + r, Z0 + e[ 3 ] * w ], STEEL );
					else quad( [ X0, u.t + h - w, Z0 ], [ X1, v.t + h - w, Z1 ], [ X1, v.t + h + w, Z1 ], [ X0, u.t + h + w, Z0 ], STEEL );

				}
				if ( k % 2 === 0 ) box( mx, mz, dx, dz, w, w, u.t, u.t + RAIL, STEEL, false );

			}

		}
		// beside a tunnel's mouth: the end wall goes on 0.8 m past the ramp's corners, where the tunnel is wider than the ramp
		if ( P.open ) for ( const [ a, b ] of [ [ q[ 2 ], q[ 3 ] ], [ q[ 3 ], q[ 2 ] ] ] ) {

			const e = P.e[ 2 ], l = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ), x = a[ 0 ] + ( a[ 0 ] - b[ 0 ] ) / l * 0.8, z = a[ 1 ] + ( a[ 1 ] - b[ 1 ] ) / l * 0.8, y = this.floor( P, a[ 0 ], a[ 1 ] );
			const Q = [ [ a[ 0 ], y - 0.3, a[ 1 ] ], [ x, y - 0.3, z ], [ x, y + P.open + 0.1, z ], [ a[ 0 ], y + P.open + 0.1, a[ 1 ] ] ]; quad( ...Q, WALL, e[ 2 ], 0, e[ 3 ] ); sq( ...Q );

		}
		// a shut roller door in the end wall (the ramp goes on inside the house: that is not in the map)
		if ( P.door ) {

			const a = q[ 2 ], b = q[ 3 ], e = P.e[ 2 ], y = this.floor( P, ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 ), pt = ( t, h, o ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t - e[ 2 ] * o, y + h, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t - e[ 3 ] * o ];
			quad( pt( 0.06, 0, 0.04 ), pt( 0.94, 0, 0.04 ), pt( 0.94, P.door, 0.04 ), pt( 0.06, P.door, 0.04 ), STEEL, - e[ 2 ], 0, - e[ 3 ] );
			for ( let h = 0.3; h < P.door; h += 0.3 ) quad( pt( 0.06, h, 0.05 ), pt( 0.94, h, 0.05 ), pt( 0.94, h + 0.03, 0.05 ), pt( 0.06, h + 0.03, 0.05 ), DARK, - e[ 2 ], 0, - e[ 3 ] );

		}
		// the vent shafts on the edge: one at the point of the end, one by each long wall (2023 photo; about 2 m high on the lidar)
		const vent = ( x, z, e ) => { const X = x + e[ 0 ] * 1.1, Z = z + e[ 1 ] * 1.1, y = this.base( X, Z ); box( X, Z, e[ 0 ], e[ 1 ], 0.75, 0.75, y - 0.4, y + 1.9, WALL, true ); box( X, Z, e[ 0 ], e[ 1 ], 0.85, 0.85, y + 1.9, y + 2.02, CAP, false ); };
		if ( P.vents ) { const t = q[ 3 ]; vent( t[ 0 ], t[ 1 ], [ P.ux, P.uz ] ); }
		if ( P.vents ) for ( const [ i, j, k ] of [ [ 2, 1, 1 ], [ 4, 0, 4 ] ] ) { const a = q[ i ], b = q[ j ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), s = 6.5 / l; vent( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s, [ P.e[ k ][ 2 ], P.e[ k ][ 3 ] ] ); }

		const geo = ( p, c ) => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); if ( c ) g.setAttribute( 'color', new THREE.Float32BufferAttribute( c, 3 ) ); g.computeVertexNormals(); return g; };
		for ( const [ key, S ] of strips ) if ( S.length ) { const me = new THREE.Mesh( geo( S ), W.groundMat( key ) ); me.receiveShadow = true; it.made.push( [ key, me ] ); }
		const M = e => new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.94, metalness: 0, side: THREE.DoubleSide, emissive: e } );
		this.mats = this.mats || [ M( 0x1c1b19 ), M( 0x4c4a45 ) ];
		[ [ pos, col ], [ wall, wcol ] ].forEach( ( [ p, c ], k ) => { const me = new THREE.Mesh( geo( p, c ), this.mats[ k ] ); me.castShadow = me.receiveShadow = true; it.made.push( [ k, me ] ); } );
		const g = geo( solid ); it.bvh = new MeshBVH( g ); g.boundsTree = it.bvh; g.computeBoundingBox(); it.box = g.boundingBox;
		it.mesh = new THREE.Mesh( g, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) ); it.mesh.updateMatrixWorld();
		it.state = 2;
		const H = it.head; if ( H.chain.some( q => q.state !== 2 ) ) return;
		const by = new Map(); for ( const q of H.chain ) { for ( const [ k, m ] of q.made ) ( by.get( k ) || by.set( k, [] ).get( k ) ).push( m ); q.made = []; }
		for ( const L of by.values() ) { const m = L[ 0 ]; if ( L.length > 1 ) m.geometry = mergeGeometries( L.map( q => q.geometry ) ); H.group.add( m ); }

	}

}
