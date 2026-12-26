import { nextIdle } from './idle.js';
import { ownAt } from './vabaduse.js';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import DATA from './structures-data.json';
import HAND from './structures-hand.json'; // railway bridges the map has no outline for, by hand (Kaardipatrull)
import { Builder, levelCrossing } from './roads.js';
import { staggerAdds } from './reveal.js';
import { railDist, railTop, onLines, HEAD } from './railway-rules.js';

// Bridges the street renderer leaves out (scripts/prepare-structures.mjs): railway viaducts over streets and
// bridge outlines with no road on them (the Rail Baltica bridges at Ülemiste). Each is a concrete deck on its
// OpenStreetMap outline with parapets, abutments down to the ground, piers where there is no street under them,
// and the tracks on top. The deck rises from the embankment at one end to the other and always clears the street
// under it. Built when the car comes near (the terrain must be there), solid for the car.

const NEAR = 1400, FAR = 2000;

export class Structures {

	constructor( world, scene ) {

		this.world = world;
		this.group = staggerAdds( new THREE.Group() );
		scene.add( this.group );
		// (g: the map build measured this one lying on the ground, nothing to build)
		// (the stair from Vabaduse väljak up to the Victory Column's terrace, mapped as a bridge, is built by src/vabaduse.js)
		this.items = [ ...DATA.b, ...HAND.b ].filter( b => ! b.g && ! levelCrossing( b ) && ! ownAt( b.o.reduce( ( a, p ) => a + p[ 0 ], 0 ) / b.o.length, b.o.reduce( ( a, p ) => a + p[ 1 ], 0 ) / b.o.length ) ).map( b => {

			const cx = b.o.reduce( ( a, p ) => a + p[ 0 ], 0 ) / b.o.length, cz = b.o.reduce( ( a, p ) => a + p[ 1 ], 0 ) / b.o.length;
			const r = Math.max( ...b.o.map( p => Math.hypot( p[ 0 ] - cx, p[ 1 ] - cz ) ) );
			return { b, cx, cz, r, state: 0, mesh: null, bvh: null, box: null };

		} );
		const T = new THREE.TextureLoader();
		void T;
		this.mats = {
			// (Lambert like the road bridges: the standard material came out black on the side away from the sun)
			// plain colour: with the canvas texture as its map the deck drew black
			concrete: new THREE.MeshLambertMaterial( { color: 0xb9b7b0, side: THREE.DoubleSide } ),
			dark: new THREE.MeshLambertMaterial( { color: 0xa5a39c, side: THREE.DoubleSide } ),
			ballast: new THREE.MeshStandardMaterial( { color: 0x5a5650, roughness: 1 } ),
			steel: new THREE.MeshStandardMaterial( { color: 0x8a8d92, roughness: 0.35, metalness: 0.8 } ),
			fill: new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 1, polygonOffsetUnits: - 2 } ),
		};
		this.hook();

	}

	hook() {

		const W = this.world, closest = W.closest.bind( W ), ground = W.ground.bind( W ), me = this, tmp = {};
		// a railway bridge's deck and the banks at its ends are ground for whoever is up there (26 Dec 2026): as solid meshes the body's spheres caught on them at every end
		W.ground = ( x, z, yRef ) => {

			let y = ground( x, z, yRef ); if ( yRef === undefined ) return y;
			for ( const it of me.items ) { if ( ! it.floor || Math.abs( x - it.cx ) > it.r + 100 || Math.abs( z - it.cz ) > it.r + 100 ) continue; const a = it.floor( x, z ); if ( a !== null && yRef > a - 1.5 && ( y === null || y < a ) ) y = a; }
			return y;

		};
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

	update( x, z ) {

		for ( const it of this.items ) {

			const d = Math.hypot( x - it.cx, z - it.cz ) - it.r;
			if ( it.state === 0 && d < NEAR ) {

				it.state = 1;
				// the deck, its embankments (up to 110 m beyond the ends) and the street under it may lie on several terrain tiles
				const keys = new Map();
				for ( const dx of [ - 110, 0, 110 ] ) for ( const dz of [ - 110, 0, 110 ] ) { const k = this.world.tileKey( it.cx + dx + 542000, - ( it.cz + dz ) + 6589000 ); keys.set( k[ 0 ] + '_' + k[ 1 ], k ); }
				Promise.all( [ ...keys.values() ].map( ( [ tx, ty ] ) => this.world.loadTerrain( tx, ty ) ) ).then( nextIdle ).then( () => this.build( it ) ).catch( e => { console.warn( 'bridge', e ); it.state = 0; } );

			}

			if ( it.mesh ) it.mesh.visible = d < FAR;

		}

	}

	build( it ) {

		const W = this.world, b = it.b, O = b.o, h = ( x, z ) => W.smoothAt( x, z );
		// the streets around the viaduct, from the map build (b.s: [ half width, x, z, x, z, ... ] a street): no bank is heaped onto them
		const ST = b.s || [];
		const SB = ST.map( S => { let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity; for ( let k = 1; k + 1 < S.length; k += 2 ) { x0 = Math.min( x0, S[ k ] ); x1 = Math.max( x1, S[ k ] ); z0 = Math.min( z0, S[ k + 1 ] ); z1 = Math.max( z1, S[ k + 1 ] ); } const r = S[ 0 ] + 1.7; return [ x0 - r, x1 + r, z0 - r, z1 + r ]; } ); // (asked for thousands of points a viaduct: 20..33 ms of its build)
		const onStreet = ( x, z ) => {

			for ( let q = 0; q < ST.length; q ++ ) { const S = ST[ q ], B = SB[ q ]; if ( x < B[ 0 ] || x > B[ 1 ] || z < B[ 2 ] || z > B[ 3 ] ) continue; for ( let k = 1; k + 3 < S.length; k += 2 ) {

				const ax = S[ k ], az = S[ k + 1 ], dx = S[ k + 2 ] - ax, dz = S[ k + 3 ] - az, l2 = dx * dx + dz * dz || 1, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) );
				const ex = x - ax - dx * t, ez = z - az - dz * t;
				if ( Math.sqrt( ex * ex + ez * ez ) < S[ 0 ] + 1.6 ) return true;

			} }

			return false;

		};
		// main axis: the longest direction of the outline (the rails when there are any)
		let ax = 1, az = 0;
		if ( b.r.length ) { const r = b.r[ 0 ], a = r[ 0 ], c = r[ r.length - 1 ], l = Math.hypot( c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ) || 1; ax = ( c[ 0 ] - a[ 0 ] ) / l; az = ( c[ 1 ] - a[ 1 ] ) / l; }
		else {

			let best = 0;
			for ( let i = 0; i < O.length; i ++ ) for ( let j = i + 1; j < O.length; j ++ ) { const dx = O[ j ][ 0 ] - O[ i ][ 0 ], dz = O[ j ][ 1 ] - O[ i ][ 1 ], d = dx * dx + dz * dz; if ( d > best ) { best = d; const l = Math.sqrt( d ); ax = dx / l; az = dz / l; } }

		}

		const nx = - az, nz = ax; // across the deck
		const U = ( x, z ) => ( x - it.cx ) * ax + ( z - it.cz ) * az;
		const V = ( x, z ) => ( x - it.cx ) * nx + ( z - it.cz ) * nz;
		const at = ( u, v ) => [ it.cx + ax * u + nx * v, it.cz + az * u + nz * v ];
		const us = O.map( p => U( p[ 0 ], p[ 1 ] ) ), u0 = Math.min( ...us ), u1 = Math.max( ...us );
		const vs = O.map( p => V( p[ 0 ], p[ 1 ] ) ), v0 = Math.min( ...vs ), v1 = Math.max( ...vs );
		const TH = 1.3, CLEAR = 4.4;
		// The track bed is level with the railway on both sides of the bridge: take the height of the land beyond the
		// cutting (the 5 m terrain model has the embankment, but it slopes down into the street cutting under the bridge).
		const hasRail = b.r.length > 0;
		// a track of one of our lines (src/railway.js): it lays its own bed, its bank that follows the curve and the wing walls at the deck's end. Asked at the track's middle point,
		// on a curved deck the middle between its ends lies metres off it
		const mine = r => { const k = r.length - 1 >> 1, a = r[ k ], c = r[ k + 1 ] || a; return railDist( ( a[ 0 ] + c[ 0 ] ) / 2, ( a[ 1 ] + c[ 1 ] ) / 2, 2.4 ) < 2.4; };
		const ours = hasRail && b.r.every( mine ), others = b.r.filter( r => ! mine( r ) ).flat().map( q => V( q[ 0 ], q[ 1 ] ) ); // (the sidings the map alone knows)
		const rv = hasRail ? b.r.flat().map( q => V( q[ 0 ], q[ 1 ] ) ) : [ ( v0 + v1 ) / 2 ];
		const rvs = hasRail ? b.r.map( r => r.reduce( ( a, q ) => a + V( q[ 0 ], q[ 1 ] ), 0 ) / r.length ) : [ ( v0 + v1 ) / 2 ];
		const crest = sgn => {

			const e = [];
			for ( const d of [ 36, 48, 60 ] ) for ( const v of rvs ) { const [ x, z ] = at( sgn < 0 ? u0 - d : u1 + d, v ); e.push( h( x, z ) ); }
			e.sort( ( p, q ) => p - q );
			return e[ e.length >> 1 ];

		};

		let yA, yB;
		// measured on the lidar surface model by the map build (b.y: the top of the tracks at both ends), else from the terrain
		if ( b.y ) { yA = b.y[ 0 ] - ( hasRail ? 0.3 : 0 ); yB = b.y[ 1 ] - ( hasRail ? 0.3 : 0 ); }
		else if ( hasRail ) { yA = crest( - 1 ) - 0.2; yB = crest( 1 ) - 0.2; }
		else {

			// outline with no rails: the terrain just beyond the ends
			const endH = u => { let m = - Infinity; for ( let v = v0; v <= v1; v += 2 ) { const [ x, z ] = at( u, v ); m = Math.max( m, h( x, z ) ); } return m; };
			yA = endH( u0 - 4 ); yB = endH( u1 + 4 );

		}

		// under our own line the slab lies where the line's bed is: a culvert shorter than the line's points (12.5 m) stood on the rails as a bare plate (-21346,16556; 26 Dec 2026)
		if ( ours && u1 - u0 < 26 ) { const at1 = u => { let y = null, best = 9; for ( const r of rvs ) { const [ x, z ] = at( u, r ); onLines( x, z, 6, ( L, i, t, o, h1 ) => { if ( Math.abs( o ) < best ) { best = Math.abs( o ); y = h1; } } ); } return y; }, a = at1( u0 ), c = at1( u1 ); if ( a !== null && c !== null && Math.max( Math.abs( a - HEAD - yA ), Math.abs( c - HEAD - yB ) ) < 3 ) { yA = a - HEAD - 0.03; yB = c - HEAD - 0.03; } }

		// clearance over whatever is under the deck (the terrain model has the street below, not the bridge)
		let low = Infinity;
		for ( let i = 0; i < 40; i ++ ) { const u = u0 + ( u1 - u0 ) * ( 0.15 + 0.7 * i / 39 ); for ( let k = 0; k < 5; k ++ ) { const [ x, z ] = at( u, v0 + 1 + ( v1 - v0 - 2 ) * k / 4 ); low = Math.min( low, h( x, z ) ); } }
		const need = low + CLEAR + TH;
		// (a measured deck stays where it is: the map build has the street under it at its real height)
		const mn = Math.min( yA, yB ); if ( mn < need && ! b.y ) { yA += need - mn; yB += need - mn; }
		const top = ( x, z ) => { const t = ( U( x, z ) - u0 ) / ( u1 - u0 || 1 ); return yA + ( yB - yA ) * Math.min( 1, Math.max( 0, t ) ); };
		it.dbg = { yA, yB, low, u0, u1, ax, az, v0, v1 };

		let topN = 0; const G = [];
		// ---- embankments: the railway comes up to the deck on a bank of fill, not down into the street cutting ----
		// surface of the fill at distance d beyond an end and e metres beside the track bed
		const w0 = others.length < b.r.flat().length ? Math.min( ...others ) - 2.6 : v0, w1 = others.length < b.r.flat().length ? Math.max( ...others ) + 2.6 : v1; // how wide the bank's top is
		const BANK = 1.5, SH = 1.2;
		const banks = [];
		if ( hasRail && ! ours ) for ( const sgn of [ - 1, 1 ] ) { // (one straight on from a deck of ours lay over the curved track: Tondi, 26 Dec 2026)

			const yE = sgn < 0 ? yA : yB, uE = sgn < 0 ? u0 : u1, vm = ( w0 + w1 ) / 2;
			let Lf = 0;
			for ( let d = 2; d <= 90; d += 2 ) { const [ x, z ] = at( uE + sgn * d, vm ); Lf = d; if ( h( x, z ) >= yE - 0.15 ) break; }
			const [ ex, ez ] = at( uE + sgn * 1, vm );
			if ( yE - h( ex, ez ) < 0.4 || yE - h( ex, ez ) > 9 ) continue; // already level, or a real viaduct on tall piers
			banks.push( { sgn, yE: yE - ( railDist( ex, ez, 12 ) < 12 ? 0.14 : 0 ), uE, Lf, D: Lf + 8 } ); // (under the main line's own bed)

		}

		const bankY = ( bk, d, e ) => ( d <= bk.Lf ? bk.yE : bk.yE - ( d - bk.Lf ) * 0.04 ) - e / BANK;
		// the bed the rails lie on at (x, z): the deck, or the bank beyond its end
		const bedAt = ( x, z ) => {

			const u = U( x, z );
			if ( u >= u0 && u <= u1 ) return top( x, z );
			const bk = banks.find( k => k.sgn < 0 ? u < u0 : u > u1 );
			const t = h( x, z ) - 0.09;
			if ( ! bk ) return t + 0.09;
			return Math.max( t, bankY( bk, Math.abs( u - bk.uE ), 0 ) );

		};

		for ( const bk of banks ) {

			const S = 14, vA = w0 - SH - S, vB = w1 + SH + S, du = 2, dv = 1.5;
			const nd = Math.ceil( bk.D / du ), nv = Math.ceil( ( vB - vA ) / dv );
			const Pn = [], Cn = [], F = [], Y = [], T = [];
			for ( let i = 0; i <= nd; i ++ ) for ( let j = 0; j <= nv; j ++ ) {

				const d = Math.min( bk.D, i * du ), v = vA + j * dv, [ x, z ] = at( bk.uE + bk.sgn * d, v );
				// (no fill where a street runs beside the abutment: the bank ends at its kerb)
				const t = h( x, z ) - 0.09, e = Math.max( 0, w0 - SH - v, v - ( w1 + SH ) ), rt = railTop( x, z, 1e3 ), Pv = onStreet( x, z ) ? - 1e9 : rt === null ? bankY( bk, d, e ) : Math.min( rt - 0.2, bankY( bk, d, e ) );
				const y = Math.max( t, Pv );
				Pn.push( x, y, z ); T.push( t ); F.push( Pv > t + 0.01 ? 1 : 0 ); Y.push( y );
				if ( e < 0.05 ) Cn.push( 0.2, 0.19, 0.17 ); else if ( Pv > t + 0.01 ) Cn.push( 0.17, 0.215, 0.055 ); else Cn.push( 0.19, 0.225, 0.06 );

			}

			const idx = [], nodeAt = ( i, j ) => i * ( nv + 1 ) + j;
			for ( let i = 0; i < nd; i ++ ) for ( let j = 0; j < nv; j ++ ) {

				const a = nodeAt( i, j ), c = nodeAt( i + 1, j ), e2 = nodeAt( i + 1, j + 1 ), g = nodeAt( i, j + 1 );
				if ( ! ( F[ a ] || F[ c ] || F[ e2 ] || F[ g ] ) ) continue;
				idx.push( a, c, e2, a, e2, g );

			}

			// the end face against the deck: down to the ground
			const face = [];
			for ( let j = 0; j < nv; j ++ ) {

				const a = nodeAt( 0, j ), c = nodeAt( 0, j + 1 );
				if ( ! ( F[ a ] || F[ c ] ) ) continue;
				const k = Pn.length / 3;
				Pn.push( Pn[ a * 3 ], T[ a ] - 0.4, Pn[ a * 3 + 2 ], Pn[ c * 3 ], T[ c ] - 0.4, Pn[ c * 3 + 2 ] );
				for ( let q = 0; q < 2; q ++ ) Cn.push( 0.3, 0.29, 0.27 );
				face.push( a, k, k + 1, a, k + 1, c );

			}

			const g = new THREE.BufferGeometry();
			g.setAttribute( 'position', new THREE.Float32BufferAttribute( Pn, 3 ) );
			g.setAttribute( 'color', new THREE.Float32BufferAttribute( Cn, 3 ) );
			g.setIndex( [ ...idx, ...face ] );
			g.computeVertexNormals();
			G.push( [ g, this.mats.fill, 0, true ] );

		}

		// deck: top and bottom faces from the outline, side walls round it
		const shape = O.map( p => new THREE.Vector2( p[ 0 ], p[ 1 ] ) );
		const tris = THREE.ShapeUtils.triangulateShape( shape, [] );
		const P = [];
		for ( const t of tris ) for ( const k of t ) P.push( O[ k ][ 0 ], top( O[ k ][ 0 ], O[ k ][ 1 ] ), O[ k ][ 1 ] );
		const overTracks = ( a, c ) => b.r.some( r => { const p = r[ 0 ], q = r[ r.length - 1 ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) || 1, ux = ( q[ 0 ] - p[ 0 ] ) / l, uz = ( q[ 1 ] - p[ 1 ] ) / l, L = [ [ p[ 0 ] - ux * 6, p[ 1 ] - uz * 6 ], ...r, [ q[ 0 ] + ux * 6, q[ 1 ] + uz * 6 ] ], w = ( m, n, k ) => ( n[ 0 ] - m[ 0 ] ) * ( k[ 1 ] - m[ 1 ] ) - ( n[ 1 ] - m[ 1 ] ) * ( k[ 0 ] - m[ 0 ] ); for ( let k = 0; k + 1 < L.length; k ++ ) if ( w( L[ k ], L[ k + 1 ], a ) * w( L[ k ], L[ k + 1 ], c ) < 0 && w( a, c, L[ k ] ) * w( a, c, L[ k + 1 ] ) < 0 ) return true; return false; } );
		const edge = i => { const a = O[ i ], c = O[ ( i + 1 ) % O.length ], dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], l = Math.hypot( dx, dz ) || 1; return Math.abs( ( dx * ax + dz * az ) / l ) > 0.7 && ! overTracks( a, c ); }; // (a long side, not an end; on a skew bridge the end may run more along the tracks than across them)
		// twin railway bridges a metre apart: where a long side runs beside another track (nearer than a car's half width) it is a plain slab side, seen but not in the way
		const joined = O.map( ( a, i ) => { if ( ! hasRail || ! edge( i ) ) return false; const c = O[ ( i + 1 ) % O.length ], n = Math.max( 2, Math.ceil( Math.hypot( c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ) / 2 ) ); for ( let k = 0; k <= n; k ++ ) if ( railDist( a[ 0 ] + ( c[ 0 ] - a[ 0 ] ) * k / n, a[ 1 ] + ( c[ 1 ] - a[ 1 ] ) * k / n, 3 ) < 1.6 ) return true; return false; } );
		const wall = ( a, b, ya0, ya1, yb0, yb1 ) => P.push( a[ 0 ], ya0, a[ 1 ], b[ 0 ], yb0, b[ 1 ], b[ 0 ], yb1, b[ 1 ], a[ 0 ], ya0, a[ 1 ], b[ 0 ], yb1, b[ 1 ], a[ 0 ], ya1, a[ 1 ] );
		for ( let i = 0; i < O.length; i ++ ) if ( ! edge( i ) || joined[ i ] ) { const a = O[ i ], c = O[ ( i + 1 ) % O.length ], ta = top( a[ 0 ], a[ 1 ] ), tc = top( c[ 0 ], c[ 1 ] ); wall( a, c, ta - TH, ta, tc - TH, tc ); } // (with the top: seen, but not in the way of a car coming on to a railway bridge)
		topN = P.length;
		for ( const t of tris ) for ( const k of [ t[ 0 ], t[ 2 ], t[ 1 ] ] ) P.push( O[ k ][ 0 ], top( O[ k ][ 0 ], O[ k ][ 1 ] ) - TH, O[ k ][ 1 ] );
		for ( let i = 0; i < O.length; i ++ ) {

			const a = O[ i ], c = O[ ( i + 1 ) % O.length ];
			const ta = top( a[ 0 ], a[ 1 ] ), tc = top( c[ 0 ], c[ 1 ] );
			if ( joined[ i ] ) continue;
			if ( edge( i ) ) wall( a, c, ta - TH, ta, tc - TH, tc );
			const dx = c[ 0 ] - a[ 0 ], dz = c[ 1 ] - a[ 1 ], l = Math.hypot( dx, dz ) || 1;
			if ( edge( i ) ) {

				// parapet along the long sides
				if ( ! hasRail ) wall( a, c, ta, ta + 1.1, tc, tc + 1.1 );
				else { // a railway bridge: a low concrete edge and a steel railing on it, as on Eesti Raudtee's own (26 Dec 2026)

					wall( a, c, ta, ta + 0.35, tc, tc + 0.35 );
					const n = Math.max( 1, Math.round( l / 2 ) ), q = t => [ a[ 0 ] + dx * t, a[ 1 ] + dz * t ], ty = t => ta + ( tc - ta ) * t;
					for ( const h1 of [ 0.68, 1.02 ] ) wall( a, c, ta + h1, ta + h1 + 0.07, tc + h1, tc + h1 + 0.07 );
					for ( let k = 0; k <= n; k ++ ) { const t0 = Math.max( 0, k / n - 0.035 / l ), t1 = Math.min( 1, k / n + 0.035 / l ); wall( q( t0 ), q( t1 ), ty( t0 ) + 0.35, ty( t0 ) + 1.08, ty( t1 ) + 0.35, ty( t1 ) + 1.08 ); }

				}

			} else {

				// abutment: the end wall goes down into the ground (to the street's level under the deck at least: roads.js levels
				// the ground under the outline with the streets, so the raw terrain at the deck's end can stand metres above it)
				wall( a, c, Math.min( h( a[ 0 ], a[ 1 ] ), ta - TH - CLEAR - 1.5 ) - 1, ta - TH, Math.min( h( c[ 0 ], c[ 1 ] ), tc - TH - CLEAR - 1.5 ) - 1, tc - TH );

			}

		}

		const deck = new THREE.BufferGeometry();
		deck.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
		deck.computeVertexNormals();
		// world-space UVs for the concrete
		const uv = []; for ( let i = 0; i < P.length; i += 3 ) uv.push( ( P[ i ] + P[ i + 2 ] ) / 4, P[ i + 1 ] / 4 );
		deck.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) );
		G.push( [ deck, this.mats.concrete, 0, false, hasRail ? topN : 0 ] );

		// ---- piers: wall piers across the deck, as on a real viaduct, in the gaps between the street's carriageways
		// (the median, the pavements) and never on a street or path under the deck ----
		// The rows are planned with the map (scripts/prepare-extra.mjs, b.p: x, z, direction, half length): they run along the
		// street below, so on a skew crossing they are skew to the deck and never stand across a lane.
		const piers = [];
		// A row runs along the street below, so on a skew crossing of a narrow deck its planned length reaches far out from
		// under the deck: keep only the part under the outline (robot 4, 15 Dec 2026: the Rail Baltica viaduct at 10462,-1249
		// stood on 28 m dark walls that read as one solid block from the street).
		const inO = ( x, z ) => { let c = false; for ( let i = 0, j = O.length - 1; i < O.length; j = i ++ ) if ( ( O[ i ][ 1 ] > z ) !== ( O[ j ][ 1 ] > z ) && x < ( O[ j ][ 0 ] - O[ i ][ 0 ] ) * ( z - O[ i ][ 1 ] ) / ( O[ j ][ 1 ] - O[ i ][ 1 ] ) + O[ i ][ 0 ] ) c = ! c; return c; };
		for ( const [ x0, z0, yaw, half0 ] of b.p || [] ) {

			const ux = Math.sin( yaw ), uz = Math.cos( yaw );
			let e0 = Infinity, e1 = - Infinity;
			for ( let e = - half0; e <= half0 + 1e-6; e += 0.5 ) if ( inO( x0 + ux * e, z0 + uz * e ) ) { e0 = Math.min( e0, e ); e1 = Math.max( e1, e ); }
			if ( e1 - e0 < 1.5 ) continue;
			e0 += 0.3; e1 -= 0.3;
			const half = ( e1 - e0 ) / 2, x = x0 + ux * ( e0 + e1 ) / 2, z = z0 + uz * ( e0 + e1 ) / 2;
			const PT = 1.0, CAP = 0.75;
			let g = Infinity, tLo = Infinity, tHi = - Infinity;
			for ( const e of [ - half - 0.4, - half, 0, half, half + 0.4 ] ) {

				if ( Math.abs( e ) <= half ) g = Math.min( g, h( x + ux * e, z + uz * e ) );
				const t = top( x + ux * e, z + uz * e ); tLo = Math.min( tLo, t ); tHi = Math.max( tHi, t );

			}
			// the cap reaches 8 cm into the slab everywhere along it: its top lay in the deck's underside (one plane, two
			// greys fighting; on a sloped deck crossing it), map health detector 4, 22 Dec 2026
			const y0 = g - 0.6, y1 = tLo - TH - CAP, yc = Math.min( tHi - TH + 0.08, tLo - 0.2 );
			if ( y1 - y0 < 1 ) continue;
			piers.push( new THREE.BoxGeometry( PT, y1 - y0, half * 2 ).rotateY( yaw ).translate( x, ( y0 + y1 ) / 2, z ) );
			piers.push( new THREE.BoxGeometry( PT + 0.8, yc - y1, half * 2 + 0.8 ).rotateY( yaw ).translate( x, ( y1 + yc ) / 2, z ) );

		}

		if ( piers.length ) G.push( [ mergeGeometries( piers.map( g => { g.deleteAttribute( 'uv' ); return g; } ) ), this.mats.dark ] );

		// tracks: ballast bed, sleepers left out, two rails (1520 mm). They run on over the banks until the land rails take over.
		const trackLines = [];
		for ( const r of b.r ) {

			if ( mine( r ) ) continue; // (src/railway.js draws its own tracks over the bridge too)
			const line = r.map( q => [ q[ 0 ], q[ 1 ] ] );
			if ( ! mine( r ) ) for ( const bk of banks ) {

				// continue the rail beyond the end of the bridge on this side, straight on
				const first = bk.sgn < 0 ? U( r[ 0 ][ 0 ], r[ 0 ][ 1 ] ) < U( r[ r.length - 1 ][ 0 ], r[ r.length - 1 ][ 1 ] ) : U( r[ 0 ][ 0 ], r[ 0 ][ 1 ] ) > U( r[ r.length - 1 ][ 0 ], r[ r.length - 1 ][ 1 ] );
				const pe = first ? r[ 0 ] : r[ r.length - 1 ], pn = first ? r[ 1 ] : r[ r.length - 2 ];
				const l = Math.hypot( pe[ 0 ] - pn[ 0 ], pe[ 1 ] - pn[ 1 ] ) || 1, dx = ( pe[ 0 ] - pn[ 0 ] ) / l, dz = ( pe[ 1 ] - pn[ 1 ] ) / l;
				const ext = [];
				for ( let s = 4; s <= bk.Lf + 2; s += 4 ) ext.push( [ pe[ 0 ] + dx * s, pe[ 1 ] + dz * s ] );
				if ( first ) line.unshift( ...ext.reverse() ); else line.push( ...ext );

			}

			trackLines.push( line );

		}

		// the same ballast bed, sleepers and rails as the land railway (roads.js), laid on the deck and the banks
		const RM = W.roads && W.roads.mats;
		const bed = new Builder( W, 3 ), sleepers = new Builder( W, 1 ), rails = new Builder( W, 1 );
		for ( const B of [ bed, sleepers, rails ] ) B.v = function ( x, z, lift ) { this.p.push( x, bedAt( x, z ) + lift, z ); this.uv.push( x / this.rep, z / this.rep ); return this.p.length / 3 - 1; };
		const hg = 1.52 / 2 + 0.036;
		for ( const r of trackLines ) {

			bed.strip( r, - hg - 1.0, hg + 1.0, 0.085, 3 );
			for ( let i = 0; i + 1 < r.length; i ++ ) {

				const a = r[ i ], c = r[ i + 1 ], l = Math.hypot( c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ) || 1, dx = ( c[ 0 ] - a[ 0 ] ) / l, dz = ( c[ 1 ] - a[ 1 ] ) / l;
				for ( let s2 = 0; s2 < l; s2 += 0.65 ) sleepers.rect( a[ 0 ] + dx * s2, a[ 1 ] + dz * s2, dx, dz, 0.12, hg + 0.32, 0.12 );

			}

			for ( const sd of [ - 1, 1 ] ) rails.strip( r, sd * hg - 0.036, sd * hg + 0.036, 0.2, 2 );

		}

		const tracks = [ [ bed, RM ? RM.gravel : this.mats.ballast, 1 ], [ sleepers, RM ? RM.sleeper : this.mats.dark, 2 ], [ rails, RM ? RM.rail : this.mats.steel, 5 ] ];

		const grp = new THREE.Group();
		const solid = [];
		for ( const [ g, m, flat, soft, cut ] of G ) {

			const mesh = new THREE.Mesh( g, m );
			if ( flat ) m.side = THREE.DoubleSide;
			mesh.castShadow = true; mesh.receiveShadow = true;
			grp.add( mesh );
			if ( ! flat && ! soft ) { if ( cut ) { const q = new THREE.BufferGeometry(); q.setAttribute( 'position', new THREE.Float32BufferAttribute( P.slice( cut ), 3 ) ); solid.push( q ); continue; } const s = g.index ? g.toNonIndexed() : g.clone(); for ( const k of Object.keys( s.attributes ) ) if ( k !== 'position' ) s.deleteAttribute( k ); solid.push( s ); }

		}

		for ( const [ B, m, order ] of tracks ) { const mesh = B.mesh( m, order ); if ( mesh ) grp.add( mesh ); }
		this.group.add( grp );
		it.mesh = grp;
		const all = mergeGeometries( solid );
		it.bvh = new MeshBVH( all );
		all.computeBoundingBox();
		it.box = all.boundingBox;
		// the deck inside its outline, the banks beyond its ends with their slopes, nothing over a street beside them
		if ( hasRail ) it.floor = ( x, z ) => {

			const u = U( x, z ), v = V( x, z ); if ( v < v0 - 16 || v > v1 + 16 ) return null;
			if ( u >= u0 - 0.3 && u <= u1 + 0.3 && v > v0 - 0.3 && v < v1 + 0.3 && ( inO( x, z ) || inO( x + ax * 0.4, z + az * 0.4 ) || inO( x - ax * 0.4, z - az * 0.4 ) ) ) return top( x, z );
			const bk = banks.find( k => k.sgn < 0 ? u < u0 : u > u1 ); if ( ! bk ) return null; const d = Math.abs( u - bk.uE ); if ( d > bk.D || onStreet( x, z ) ) return null;
			const y = bankY( bk, d, Math.max( 0, w0 - SH - v, v - ( w1 + SH ) ) ); return y > h( x, z ) - 0.09 ? y : null;

		};
		it.state = 2;

	}

}

