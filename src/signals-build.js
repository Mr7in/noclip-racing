// The mesh of one junction's lights and lane signs (signals.js) from its data: no scene, no page, so scripts/signals/check.mjs can build it in node.
// A gantry: `h` the heading of its drivers; `posts` [ x, z ] from the driver's left to right (a third number 0: the beam reaches there, no post);
// `arm` [ x, z ] the end of a mast's one arm; `beam` [ where, what, metres over the beam ]: 1.4 = 40 % of the way from post 1 to post 2; `on` [ post, metres aside, [ what,
// from the light up ] ]; `truss` the old lattice masts; `src`, `at` the Mapillary photo and its month; `guess` a place no photo settles.
import * as THREE from 'three';
import ATLAS from './signals-atlas.json' with { type: 'json' };
import { phases } from './signals-rules.js';
import { TOUGH } from './signals-fall.js';

const BEAM = 6.1; // the beam's axis over the higher foot (m)
const GALV = [ 0.6, 0.62, 0.64 ], DARK = [ 0.42, 0.44, 0.46 ], RUST = [ 0.23, 0.18, 0.15 ], BLACK = [ 0.035, 0.037, 0.04 ], BACK = [ 0.55, 0.57, 0.59 ], WHITE = [ 1, 1, 1 ];
const DISCS = new Set( [ 'noU', 'noR', 'noL', 'h35', 'h40', 'h44', 'bike', 'either', 'right', 'left', 'noentry', 'nostop', 'nopark', 'v30', 'v40', 'v50', 'v70', 't30', 'noT' ] );
const LAMP = [ [ 1, [ 1, 0.07, 0.03 ] ], [ 2, [ 1, 0.55, 0.02 ] ], [ 3, [ 0.05, 1, 0.45 ] ] ]; // red, amber, green from the top

// the vertices of one junction
class Build {

	constructor( atlas = ATLAS ) { this.atlas = atlas; this.p = []; this.n = []; this.uv = []; this.c = []; this.l = []; this.i = []; const w = atlas.t.white; this.wu = ( w[ 0 ] + w[ 2 ] / 2 ) / atlas.w; this.wv = 1 - ( w[ 1 ] + w[ 3 ] / 2 ) / atlas.h; }
	at( o, u, n ) { this.o = o; this.u = u; this.f = n; return this; } // origin, right, towards the driver (level vectors)
	v( a, y, d, na, ny, nd, U, V, col, lamp ) {

		const { o, u, f } = this;
		this.p.push( o[ 0 ] + u[ 0 ] * a + f[ 0 ] * d, o[ 1 ] + y, o[ 2 ] + u[ 1 ] * a + f[ 1 ] * d ); this.n.push( u[ 0 ] * na + f[ 0 ] * nd, ny, u[ 1 ] * na + f[ 1 ] * nd );
		this.uv.push( U, V ); this.c.push( col[ 0 ], col[ 1 ], col[ 2 ] ); this.l.push( lamp ? lamp[ 0 ] : 0, lamp ? lamp[ 1 ] : 0, lamp ? lamp[ 2 ] : 0 ); return this.p.length / 3 - 1;

	}
	quad( P, N, col, uv, lamp ) { // P: four corners [ a, y, d ], counter-clockwise from the front
		const k = P.map( ( q, i ) => this.v( ...q, ...N, uv ? uv[ i ][ 0 ] : this.wu, uv ? uv[ i ][ 1 ] : this.wv, col, lamp ) ); this.i.push( k[ 0 ], k[ 1 ], k[ 2 ], k[ 0 ], k[ 2 ], k[ 3 ] );

	}
	box( a, y, d, w, h, t, col ) {

		const x0 = a - w / 2, x1 = a + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = d - t / 2, z1 = d + t / 2;
		this.quad( [ [ x0, y0, z1 ], [ x1, y0, z1 ], [ x1, y1, z1 ], [ x0, y1, z1 ] ], [ 0, 0, 1 ], col ); this.quad( [ [ x1, y0, z0 ], [ x0, y0, z0 ], [ x0, y1, z0 ], [ x1, y1, z0 ] ], [ 0, 0, - 1 ], col );
		this.quad( [ [ x1, y0, z1 ], [ x1, y0, z0 ], [ x1, y1, z0 ], [ x1, y1, z1 ] ], [ 1, 0, 0 ], col ); this.quad( [ [ x0, y0, z0 ], [ x0, y0, z1 ], [ x0, y1, z1 ], [ x0, y1, z0 ] ], [ - 1, 0, 0 ], col );
		this.quad( [ [ x0, y1, z1 ], [ x1, y1, z1 ], [ x1, y1, z0 ], [ x0, y1, z0 ] ], [ 0, 1, 0 ], col ); this.quad( [ [ x0, y0, z0 ], [ x1, y0, z0 ], [ x1, y0, z1 ], [ x0, y0, z1 ] ], [ 0, - 1, 0 ], col );

	}
	// a round bar between two points of the frame, k-sided
	bar( A, B, r0, r1, col, k = 7 ) {

		const D = [ B[ 0 ] - A[ 0 ], B[ 1 ] - A[ 1 ], B[ 2 ] - A[ 2 ] ], L = Math.hypot( ...D ) || 1, t = D.map( v => v / L ), up = Math.abs( t[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ];
		const X = [ up[ 1 ] * t[ 2 ] - up[ 2 ] * t[ 1 ], up[ 2 ] * t[ 0 ] - up[ 0 ] * t[ 2 ], up[ 0 ] * t[ 1 ] - up[ 1 ] * t[ 0 ] ], lx = Math.hypot( ...X ); X.forEach( ( v, i ) => { X[ i ] = v / lx; } );
		const Y = [ t[ 1 ] * X[ 2 ] - t[ 2 ] * X[ 1 ], t[ 2 ] * X[ 0 ] - t[ 0 ] * X[ 2 ], t[ 0 ] * X[ 1 ] - t[ 1 ] * X[ 0 ] ], a = [], b = [];
		for ( let i = 0; i <= k; i ++ ) {

			const w = i / k * Math.PI * 2, c = Math.cos( w ), s = Math.sin( w ), N = [ 0, 1, 2 ].map( q => X[ q ] * c + Y[ q ] * s );
			a.push( this.v( A[ 0 ] + N[ 0 ] * r0, A[ 1 ] + N[ 1 ] * r0, A[ 2 ] + N[ 2 ] * r0, ...N, this.wu, this.wv, col ) ); b.push( this.v( B[ 0 ] + N[ 0 ] * r1, B[ 1 ] + N[ 1 ] * r1, B[ 2 ] + N[ 2 ] * r1, ...N, this.wu, this.wv, col ) );

		}
		for ( let i = 0; i < k; i ++ ) this.i.push( a[ i ], a[ i + 1 ], b[ i + 1 ], a[ i ], b[ i + 1 ], b[ i ] );

	}
	uvOf( name ) { const A = this.atlas, t = A.t[ name ]; if ( ! t ) throw new Error( 'signals: no face ' + name ); return { u0: t[ 0 ] / A.w, u1: ( t[ 0 ] + t[ 2 ] ) / A.w, v0: 1 - ( t[ 1 ] + t[ 3 ] ) / A.h, v1: 1 - t[ 1 ] / A.h, w: t[ 4 ], h: t[ 5 ] }; }
	// a face at (a, y), its plate's middle; the back is bare metal
	face( name, a, y, d ) {

		const q = this.uvOf( name ), w = q.w / 2, h = q.h / 2, GL = [ - 1, 0, 0 ];
		let S = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ];
		if ( name === 'yield' ) S = [ [ 0, - 1 ], [ 1, 1 ], [ - 1, 1 ] ];
		if ( name === 'prio' ) S = [ [ 0, - 1 ], [ 1, 0 ], [ 0, 1 ], [ - 1, 0 ] ];
		if ( name === 'stop' ) S = Array.from( { length: 8 }, ( _, i ) => [ Math.cos( ( i + 0.5 ) / 4 * Math.PI ), Math.sin( ( i + 0.5 ) / 4 * Math.PI ) ] );
		if ( DISCS.has( name ) ) S = Array.from( { length: 16 }, ( _, i ) => [ Math.cos( i / 8 * Math.PI ), Math.sin( i / 8 * Math.PI ) ] );
		for ( const s of [ 1, - 1 ] ) {

			const k = S.map( ( [ p, r ] ) => this.v( a + p * w, y + r * h, d + ( s > 0 ? 0.012 : - 0.012 ), 0, 0, s, s > 0 ? q.u0 + ( p + 1 ) / 2 * ( q.u1 - q.u0 ) : this.wu, s > 0 ? q.v0 + ( r + 1 ) / 2 * ( q.v1 - q.v0 ) : this.wv, s > 0 ? WHITE : BACK, s > 0 ? GL : null ) );
			for ( let i = 1; i + 1 < k.length; i ++ ) s > 0 ? this.i.push( k[ 0 ], k[ i ], k[ i + 1 ] ) : this.i.push( k[ 0 ], k[ i + 1 ], k[ i ] );

		}
		return q;

	}
	// a light: its middle at (a, y); lens = the atlas's mask (o a full disc, oL ... an arrow), g = its green's start and end
	light( a, y, d, lens, g ) {

		this.box( a, y, d + 0.1, 0.3, 0.94, 0.18, BLACK );
		const q = this.uvOf( lens ), r = 0.105, z = d + 0.195;
		LAMP.forEach( ( [ kind, col ], i ) => {

			const cy = y + 0.3 - i * 0.3, L = [ kind, g[ 0 ], g[ 1 ] ];
			this.quad( [ [ a - r, cy - r, z ], [ a + r, cy - r, z ], [ a + r, cy + r, z ], [ a - r, cy + r, z ] ], [ 0, 0, 1 ], col, [ [ q.u0, q.v0 ], [ q.u1, q.v0 ], [ q.u1, q.v1 ], [ q.u0, q.v1 ] ], L );
			// the hood: three leaves over the lens, seen from both sides
			const w = 0.115, t = 0.17;
			for ( const [ p, s ] of [ [ [ - w, 0.02, w * 0.75, w ], 0 ], [ [ - w * 0.75, w, w * 0.75, w ], 1 ], [ [ w * 0.75, w, w, 0.02 ], 2 ] ] ) {

				const P = s === 0 ? [ [ - w, - 0.03 ], [ - w * 0.75, w ] ] : s === 1 ? [ [ - w * 0.75, w ], [ w * 0.75, w ] ] : [ [ w * 0.75, w ], [ w, - 0.03 ] ];
				const [ A, B ] = P, Q = [ [ a + A[ 0 ], cy + A[ 1 ], z ], [ a + B[ 0 ], cy + B[ 1 ], z ], [ a + B[ 0 ], cy + B[ 1 ], z + t ], [ a + A[ 0 ], cy + A[ 1 ], z + t ] ];
				this.quad( Q, [ 0, 1, 0 ], BLACK ); this.quad( [ Q[ 3 ], Q[ 2 ], Q[ 1 ], Q[ 0 ] ], [ 0, - 1, 0 ], BLACK );

			}

		} );

	}
	// a pedestrians' light: two small lamps, red over green (red also while the green has stopped blinking: kind 4)
	walk( a, y, d, g ) {

		this.box( a, y, d + 0.09, 0.27, 0.6, 0.16, BLACK );
		const r = 0.1, z = d + 0.175;
		for ( const [ face, kind, col, cy ] of [ [ 'pR', 4, LAMP[ 0 ][ 1 ], y + 0.145 ], [ 'pG', 3, LAMP[ 2 ][ 1 ], y - 0.145 ] ] ) {

			const q = this.uvOf( face ), t = 0.13, w = 0.115;
			this.quad( [ [ a - r, cy - r, z ], [ a + r, cy - r, z ], [ a + r, cy + r, z ], [ a - r, cy + r, z ] ], [ 0, 0, 1 ], col, [ [ q.u0, q.v0 ], [ q.u1, q.v0 ], [ q.u1, q.v1 ], [ q.u0, q.v1 ] ], [ kind, g[ 0 ], g[ 1 ] ] );
			const Q = [ [ a - w, cy + w, z ], [ a + w, cy + w, z ], [ a + w, cy + w, z + t ], [ a - w, cy + w, z + t ] ]; this.quad( Q, [ 0, 1, 0 ], BLACK ); this.quad( [ Q[ 3 ], Q[ 2 ], Q[ 1 ], Q[ 0 ] ], [ 0, - 1, 0 ], BLACK );

		}

	}
	geometry() {

		const g = new THREE.BufferGeometry(), f = ( a, n, T = Float32Array ) => new THREE.BufferAttribute( new T( a ), n );
		g.setAttribute( 'position', f( this.p, 3 ) ); g.setAttribute( 'normal', new THREE.BufferAttribute( Int8Array.from( this.n, v => Math.round( v * 127 ) ), 3, true ) ); g.setAttribute( 'uv', f( this.uv, 2 ) );
		g.setAttribute( 'color', new THREE.BufferAttribute( Uint8Array.from( this.c, v => Math.round( v * 255 ) ), 3, true ) ); g.setAttribute( 'lamp', f( this.l, 3 ) );
		g.setIndex( this.p.length / 3 > 65535 ? f( this.i, 1, Uint32Array ) : f( this.i, 1, Uint16Array ) ); g.computeBoundingSphere(); return g;

	}

}

// everything of one junction, on the ground `y( x, z )`; also its posts for the car: { x, z, y, r, h, crash, loss, item } (item: the gantry's corners from..to and all its posts; it falls whole, signals-fall.js)
// A cell of the city (public/signals/city.json) is several junctions in one mesh: `j.j`, faces from its own atlas.
export function buildJunction( j, ground, atlas ) {

	const B = new Build( atlas ), posts = [];
	for ( const q of j.j || [ j ] ) build( q, ground, B, posts );
	return { build: B, posts };

}

function build( j, ground, B, posts ) {

	const P = phases( j );
	const green = g => { if ( ! P[ g ] ) throw new Error( `signals: ${ j.name } has no group ${ g }` ); return P[ g ]; };
	// what hangs on a post, one over the other from 2.3 m up. An entry: 'yield', 'sig:<lens>:<group>' or '@4' (go on from 4 m)
	const stack = ( list, a, r ) => {

		let y = 2.3;
		for ( const it of list ) { if ( /^@\d/.test( it ) ) { y = + it.slice( 1 ); continue; } const [ k, lens, g ] = it.split( ':' ); if ( k === 'sig' ) { B.light( a, y + 0.47, r, lens, green( g ) ); y += 1.02; } else { const h = B.uvOf( k ).h; B.face( k, a, y + h / 2, r + 0.03 ); y += h + 0.04; } }

	};
	for ( const G of j.gantries ) {

		const g0 = B.p.length / 3, mine = [];
		const Q = G.posts, h = THREE.MathUtils.degToRad( G.h ), Y = Q.map( q => ground( q[ 0 ], q[ 1 ] ) ), truss = !! G.truss;
		// where the beam runs: over the posts, or from one post out to `arm` (x, z of its end)
		const R = G.arm ? [ Q[ 0 ], G.arm ] : Q, beam = R.length > 1, top = Math.max( ...Y.filter( ( _, i ) => Q[ i ][ 2 ] !== 0 ) ) + ( G.top || BEAM );
		// everything of the gantry goes down together: its posts share one thing
		const done = () => { const it = { from: g0, to: B.p.length / 3, posts: mine, fallen: false }; mine.forEach( ( p, k ) => { p.item = it; p.k = k; posts.push( p ); } ); };
		const right = beam ? null : [ Math.cos( h ), Math.sin( h ) ];
		const unit = ( a, b ) => { const x = b[ 0 ] - a[ 0 ], z = b[ 1 ] - a[ 1 ], l = Math.hypot( x, z ), s = x * Math.cos( h ) + z * Math.sin( h ) < 0 ? - 1 : 1; return [ [ x / l * s, z / l * s ], l, s ]; }; // (u: the driver's right)
		const front = u => [ - u[ 1 ], u[ 0 ] ];
		Q.forEach( ( q, i ) => {

			if ( q[ 2 ] === 0 ) return; // (the beam reaches out past the post: no foot here)
			const u = beam ? unit( R[ Math.min( i, R.length - 2 ) ], R[ Math.min( i, R.length - 2 ) + 1 ] )[ 0 ] : right;
			B.at( [ q[ 0 ], Y[ i ], q[ 1 ] ], u, front( u ) );
			const H = beam ? top - Y[ i ] + ( G.mast || 0.12 ) : G.pole || 3.6, r = truss ? 0.2 : beam ? 0.1 : 0.055;
			if ( G.bare ) { /* the post is another gantry's: a mast with arms both ways */ } else if ( truss ) {

				const T = H + 2.2, w = 0.2;
				for ( const a of [ - w, w ] ) for ( const d of [ - w, w ] ) B.bar( [ a, - 0.4, d ], [ a * 0.6, T, d * 0.6 ], 0.035, 0.03, RUST, 4 );
				for ( let y = 0.2, s = 1; y < T - 0.7; y += 0.7, s = - s ) { const e = w * ( 1 - 0.4 * y / T ); for ( const d of [ - e, e ] ) { B.bar( [ - e * s, y, d ], [ e * s, y + 0.7, d ], 0.015, 0.015, RUST, 3 ); B.bar( [ d, y, - e * s ], [ d, y + 0.7, e * s ], 0.015, 0.015, RUST, 3 ); } }

			} else { B.bar( [ 0, - 0.5, 0 ], [ 0, H, 0 ], r * 1.15, r, GALV, beam ? 9 : 7 ); if ( beam ) B.bar( [ 0, - 0.3, 0 ], [ 0, 0.22, 0 ], 0.21, 0.21, DARK, 9 ); }
			for ( const [ k, a, list ] of G.on || [] ) if ( k === i ) stack( list, a, r );
			// heads that look another way: [ post, turn (-1 the driver's left, 1 his right, 2 away from him, 0 at him), 'ped:<group>' or 'sig:<lens>:<group>', height of its middle, aside ]
			for ( const [ k, turn, it, y, aside = 0 ] of G.side || [] ) if ( k === i ) {

				const w = turn < 0 ? [ - u[ 1 ], u[ 0 ] ] : turn === 1 ? [ u[ 1 ], - u[ 0 ] ] : turn === 2 ? [ - u[ 0 ], - u[ 1 ] ] : u, [ kind, lens, g ] = it.split( ':' );
				B.at( [ q[ 0 ], Y[ i ], q[ 1 ] ], w, front( w ) ); if ( kind === 'ped' ) B.walk( aside, y, r, green( lens ) ); else B.light( aside, y, r, lens, green( g ) );

			}
			mine.push( { x: q[ 0 ], z: q[ 1 ], y: Y[ i ], h: H, r: beam ? r + 0.06 : 0.09, bare: !! G.bare, ...TOUGH[ ! beam ? 'pole' : Q.filter( v => v[ 2 ] !== 0 ).length > 1 ? 'portal' : 'mast' ] } );

		} );
		if ( ! beam ) { done(); continue; }
		for ( let i = 0; i + 1 < R.length; i ++ ) {

			const [ u, l, s ] = unit( R[ i ], R[ i + 1 ] );
			B.at( [ R[ i ][ 0 ], top, R[ i ][ 1 ] ], u, front( u ) );
			if ( truss ) {

				for ( const y of [ - 0.18, 0.18 ] ) for ( const d of [ - 0.12, 0.12 ] ) B.bar( [ 0, y, d ], [ l * s, y, d ], 0.03, 0.03, RUST, 4 );
				const n = Math.round( l / 0.6 ); for ( let k = 0; k < n; k ++ ) { const e = k & 1 ? 0.18 : - 0.18; for ( const d of [ - 0.12, 0.12 ] ) B.bar( [ l * s * k / n, e, d ], [ l * s * ( k + 1 ) / n, - e, d ], 0.014, 0.014, RUST, 3 ); }

			} else B.bar( [ 0, 0, 0 ], [ l * s, 0, 0 ], 0.075, 0.075, GALV, 8 );
			for ( const [ t, it, up = 0 ] of G.beam || [] ) {

				if ( t < i || t >= i + 1 && i + 2 < R.length || t > i + 1 ) continue;
				const a = ( t - i ) * l * s, d = truss ? 0.16 : 0.09, [ k, lens, g ] = it.split( ':' );
				if ( k === 'sig' ) B.light( a, 0.25, d, lens, green( g ) ); else B.face( k, a, ( B.uvOf( k ).h > 1.3 ? - 0.05 : 0.04 ) + up, d + 0.03 );

			}

		}

		done();

	}

}
