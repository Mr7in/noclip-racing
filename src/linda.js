import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { staggerAdds } from './reveal.js';
import { idleStep } from './idle.js';
import { placeTex, bakeCheck } from './place-tex.js';
import { at, near, top, railY, PLATS, PW, FLAT, NORTH, SOUTH, HW, PLAT, DECK } from './linda-rules.js';

// Ülemiste joint terminal "Linda" as it will stand (Martin, 25 Dec 2026: "heita välja ka siis seal kõrval olev Rail Baltica terminal ... vaata joonise pealt, milline ta
// peaks tulema"). Plan: the architects' key plan (src/linda-rules.js); heights: the hall over the tracks about 180 m long and up to 20 m over the street (Rail Baltic
// Estonia, November 2026); look: the five published views (railbaltica.org, July 2025). Three meshes: everything solid by vertex colour, the glass, the names.
// The hall is one roof drawn along a bent spine; six arms run from it down on to the three platforms. .claude/rules/places/railway.md says what is estimated.

const BUILD = 900, SEE = 1700, FLOOR = 51.4, CREST = 61.4;
const SHELL = [ 0.72, 0.735, 0.75 ], EDGE = [ 0.83, 0.835, 0.83 ], GOLD = [ 0.4, 0.245, 0.095 ], CONC = [ 0.47, 0.465, 0.445 ], CONC2 = [ 0.38, 0.375, 0.36 ], DARK = [ 0.035, 0.04, 0.05 ], PANEL = [ 0.05, 0.07, 0.115 ], PAVE = [ 0.42, 0.41, 0.385 ], YEL = [ 0.8, 0.42, 0.05 ], SOFF = [ 0.33, 0.2, 0.1 ];
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t ), mix = ( a, b, t ) => a + ( b - a ) * t;

export const BAKE = import.meta.env.DEV ? () => ( { 'linda/names': paintNames } ) : null;
function paintNames() { // 512 x 256: the station's name in white on blue, the platforms' numbers, the name over the doors

	const c = document.createElement( 'canvas' ); c.width = 512; c.height = 256; const g = c.getContext( '2d' ); g.fillStyle = '#1b2a86'; g.fillRect( 0, 0, 512, 192 ); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
	g.font = '600 74px Arial, Helvetica, sans-serif'; g.fillText( 'ÜLEMISTE', 256, 50, 480 ); g.font = '700 70px Arial, Helvetica, sans-serif'; [ '3', '4', '5' ].forEach( ( n, i ) => g.fillText( n, 64 + i * 128, 146 ) );
	g.fillStyle = '#20262c'; g.fillRect( 0, 192, 512, 64 ); g.fillStyle = '#ffffff'; g.font = '600 44px Arial, Helvetica, sans-serif'; g.fillText( 'TALLINN-ÜLEMISTE', 256, 226, 490 ); return c;

}

class Buf {

	constructor() { this.p = []; this.c = []; this.hard = []; }
	// a face from the front, anticlockwise; points [ a, b, y ]
	quad( P, c, hard ) { const W = P.map( ( [ a, b, y ] ) => { const [ x, z ] = at( a, b ); return [ x, y, z ]; } ); for ( const k of [ 0, 1, 2, 0, 2, 3 ] ) { this.p.push( ...W[ k ] ); this.c.push( ...c ); } if ( hard ) for ( const k of [ 0, 1, 2, 0, 2, 3 ] ) this.hard.push( ...W[ k ] ); }
	box( a0, a1, b0, b1, y0, y1, c, hard, d = c ) { // y0, y1: numbers

		this.quad( [ [ a0, b1, y0 ], [ a1, b1, y0 ], [ a1, b1, y1 ], [ a0, b1, y1 ] ], d, hard ); this.quad( [ [ a1, b0, y0 ], [ a0, b0, y0 ], [ a0, b0, y1 ], [ a1, b0, y1 ] ], d, hard );
		this.quad( [ [ a1, b1, y0 ], [ a1, b0, y0 ], [ a1, b0, y1 ], [ a1, b1, y1 ] ], d, hard ); this.quad( [ [ a0, b0, y0 ], [ a0, b1, y0 ], [ a0, b1, y1 ], [ a0, b0, y1 ] ], d, hard );
		this.quad( [ [ a0, b1, y1 ], [ a1, b1, y1 ], [ a1, b0, y1 ], [ a0, b0, y1 ] ], c ); this.quad( [ [ a0, b0, y0 ], [ a1, b0, y0 ], [ a1, b1, y0 ], [ a0, b1, y0 ] ], d );

	}
	// a bar between two points, square, s thick
	bar( p, q, s, c ) { const d = [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], l = Math.hypot( ...d ), f = Math.hypot( d[ 0 ], d[ 1 ] ), m = f / l > 0.05 ? [ - d[ 1 ] / f, d[ 0 ] / f, 0 ] : [ 1, 0, 0 ], k = d.map( v => v / l ), n = [ k[ 1 ] * m[ 2 ] - k[ 2 ] * m[ 1 ], k[ 2 ] * m[ 0 ] - k[ 0 ] * m[ 2 ], k[ 0 ] * m[ 1 ] - k[ 1 ] * m[ 0 ] ], C = ( e, i, j ) => [ 0, 1, 2 ].map( t => e[ t ] + ( m[ t ] * i + n[ t ] * j ) * s / 2 ); for ( const [ i, j, u, v ] of [ [ - 1, - 1, 1, - 1 ], [ 1, - 1, 1, 1 ], [ 1, 1, - 1, 1 ], [ - 1, 1, - 1, - 1 ] ] ) this.quad( [ C( p, i, j ), C( p, u, v ), C( q, u, v ), C( q, i, j ) ], c ); }
	mesh( m, shade = true ) { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( this.p, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( this.c, 3 ) ); g.computeVertexNormals(); const o = new THREE.Mesh( g, m ); o.castShadow = shade; o.receiveShadow = true; o.matrixAutoUpdate = false; return o; }

}

// the spine: north wing, the bend over the tracks, south wing; every step [ a, b, unit across ( to the east side ), metres along ]
const SPINE = ( () => {

	const P = [], N = NORTH, S = SOUTH; for ( let b = N.b0; b < N.b1; b += 3.4 ) P.push( [ N.a, b ] );
	for ( let i = 0; i <= 20; i ++ ) { const t = i / 20, u = 1 - t, c0 = [ N.a, N.b1 + 25 ], c1 = [ S.a, S.b0 - 25 ]; P.push( [ 0, 1 ].map( k => u * u * u * [ N.a, N.b1 ][ k ] + 3 * u * u * t * c0[ k ] + 3 * u * t * t * c1[ k ] + t * t * t * [ S.a, S.b0 ][ k ] ) ); }
	for ( let b = S.b0 + 3.4; b < S.b1; b += 3.4 ) P.push( [ S.a, b ] ); P.push( [ S.a, S.b1 ] );
	return P.map( ( p, i ) => { const q = P[ Math.max( 0, i - 1 ) ], r = P[ Math.min( P.length - 1, i + 1 ) ], l = Math.hypot( r[ 0 ] - q[ 0 ], r[ 1 ] - q[ 1 ] ); return { a: p[ 0 ], b: p[ 1 ], na: ( r[ 1 ] - q[ 1 ] ) / l, nb: - ( r[ 0 ] - q[ 0 ] ) / l }; } );

} )();
const wingN = b => smooth( ( b + 60 ) / 42 ), wingS = b => smooth( ( 103 - b ) / 40 ); // 0 at a wing's foot, 1 where the roof is at its full height
const roofY = ( b, gN, gS ) => b < 20 ? mix( gN + 6.6, CREST, wingN( b ) ) : mix( gS + 6.6, CREST, wingS( b ) );

export class Linda {

	constructor( world, scene ) {

		this.world = world; this.state = 0; this.t = 0; this.bvh = null; this.box = new THREE.Box3();
		this.group = staggerAdds( new THREE.Group() ); scene.add( this.group );
		if ( import.meta.env.DEV ) bakeCheck( 'linda/names', paintNames );
		const W = world, ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), tmp = {}, me = this;
		W.ground = ( x, z, yRef ) => { const y = ground( x, z, yRef ); if ( ! near( x, z ) ) return y; const a = top( x, z ); return a !== null && ! ( yRef < a - 1.5 ) && ( y === null || y < a ) ? a : y; };
		W.surface = ( x, z ) => { const s = surface( x, z ); return near( x, z ) && top( x, z ) !== null ? 2 : s; };
		W.closest = ( p, maxD, target ) => { let best = closest( p, maxD, target ); if ( ! me.bvh || ! near( p.x, p.z ) ) return best; const h = me.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD ); if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: h.point.clone(), distance: h.distance }; if ( target ) target.copy( h.point ); } return best; };

	}

	update( x, z ) {

		if ( -- this.t > 0 ) return; this.t = 10;
		const d = Math.hypot( x - 3290, z - 1445 ); this.group.visible = d < SEE;
		if ( this.state === 0 && d < BUILD ) { this.state = 1; this.build().catch( e => { console.warn( 'linda', e ); this.state = 0; } ); }

	}

	async build() {

		const W = this.world, keys = new Map(); for ( const x of [ 3100, 3300, 3540 ] ) for ( const z of [ 1340, 1450, 1550 ] ) { const k = W.tileKey( x + 542000, 6589000 - z ); keys.set( k.join(), k ); }
		await Promise.all( [ ...keys.values() ].map( k => W.loadTerrain( ...k ) ) );
		const S = new Buf(), G = new Buf(), T = { p: [], u: [] }, g = ( a, b ) => W.heightSmooth( ...at( a, b ) ), gN = g( NORTH.a, NORTH.b0 + 4 ), gS = g( SOUTH.a, SOUTH.b1 - 4 ), step = f => idleStep( 'linda', f );
		// a board: middle, direction to its right as seen, width, height, which part of the names' picture [ u0, v0, u1, v1 ]
		const board = ( a, b, y, ra, rb, w, h, [ u0, v0, u1, v1 ] ) => { const C = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ].map( ( [ i, j ] ) => { const [ x, z ] = at( a + ra * i * w / 2, b + rb * i * w / 2 ); return [ x, y + j * h / 2, z ]; } ), U = [ [ u0, v0 ], [ u1, v0 ], [ u1, v1 ], [ u0, v1 ] ]; for ( const k of [ 0, 1, 2, 0, 2, 3 ] ) { T.p.push( ...C[ k ] ); T.u.push( ...U[ k ] ); } };
		await step( () => this.plateau( S, G, g, board ) );
		for ( let i = 0; i + 1 < SPINE.length; i += 8 ) await step( () => this.hall( S, G, g, gN, gS, i, Math.min( SPINE.length - 1, i + 8 ) ) );
		await step( () => this.ends( S, G, g, gN, gS, board ) );
		for ( const P of PLATS ) for ( const s of [ - 1, 1 ] ) await step( () => this.arm( S, G, P, s, board ) );
		const mats = { s: new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide } ), g: new THREE.MeshLambertMaterial( { vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.5, depthWrite: false } ) };
		const tex = await placeTex( 'linda/names', { tile: true } );
		await step( () => { this.group.add( S.mesh( mats.s ) ); } ); await step( () => { this.group.add( G.mesh( mats.g, false ) ); } );
		if ( tex ) { const q = new THREE.BufferGeometry(); q.setAttribute( 'position', new THREE.Float32BufferAttribute( T.p, 3 ) ); q.setAttribute( 'uv', new THREE.Float32BufferAttribute( T.u, 2 ) ); q.computeVertexNormals(); const m = new THREE.Mesh( q, new THREE.MeshLambertMaterial( { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 } ) ); m.matrixAutoUpdate = false; m.castShadow = false; this.group.add( m ); }
		await step( () => { const h = new THREE.BufferGeometry(); h.setAttribute( 'position', new THREE.Float32BufferAttribute( S.hard.concat( G.hard ), 3 ) ); this.bvh = new MeshBVH( h ); } );
		this.state = 2;

	}

	// what the tracks stand on: the plateau with its wall to the north square, the platforms
	plateau( S, G, g, board ) {

		const [ a0, a1, b0, b1 ] = FLAT, n = 22, A = i => mix( a0, a1, i / n );
		for ( let i = 0; i < n; i ++ ) {

			const p = A( i ), q = A( i + 1 ), y = railY( p ) + DECK, z = railY( q ) + DECK; S.quad( [ [ p, b1, y ], [ q, b1, z ], [ q, b0, z ], [ p, b0, y ] ], [ 0.27, 0.255, 0.235 ] );
			// the wall, a coping on it, dark doors of the plant rooms, the trams' way into their tunnel
			const f = Math.min( g( p, b0 - 0.6 ), g( q, b0 - 0.6 ) ) - 1, h = 1.0;
			S.quad( [ [ q, b0, f ], [ p, b0, f ], [ p, b0, y + h ], [ q, b0, z + h ] ], CONC, true ); S.quad( [ [ p, b0 + 0.35, y ], [ q, b0 + 0.35, z ], [ q, b0 + 0.35, z + h ], [ p, b0 + 0.35, y + h ] ], CONC, true ); S.quad( [ [ p, b0 + 0.4, y + h ], [ q, b0 + 0.4, z + h ], [ q, b0 - 0.12, z + h ], [ p, b0 - 0.12, y + h ] ], EDGE );
			S.bar( [ p, b0 - 0.05, f ], [ p, b0 - 0.05, y + h ], 0.12, CONC2 );
			// the low wall along Suur-Sõjamäe
			{ const e = Math.min( g( p, b1 + 1 ), g( q, b1 + 1 ) ) - 0.7; S.quad( [ [ p, b1, e ], [ q, b1, e ], [ q, b1, z + h ], [ p, b1, y + h ] ], CONC, true ); S.quad( [ [ q, b1 - 0.3, z ], [ p, b1 - 0.3, y ], [ p, b1 - 0.3, y + h ], [ q, b1 - 0.3, z + h ] ], CONC, true ); S.quad( [ [ p, b1 + 0.08, y + h ], [ q, b1 + 0.08, z + h ], [ q, b1 - 0.36, z + h ], [ p, b1 - 0.36, y + h ] ], EDGE ); }

		}
		for ( const [ a, b, h, c ] of [ [ 48, 62, 4.7, 0 ], [ - 14, 14, 4.4, 1 ], [ 17, 20, 2.6, 0 ], [ 23, 26, 2.6, 0 ], [ 30, 33, 2.6, 0 ], [ 36, 39, 2.6, 0 ], [ - 54, - 51, 2.6, 0 ], [ - 62, - 59, 2.6, 0 ] ] ) { const y = g( ( a + b ) / 2, b0 - 1.5 ); ( c ? G : S ).quad( [ [ b, b0 - 0.08, y - 0.5 ], [ a, b0 - 0.08, y - 0.5 ], [ a, b0 - 0.08, y + h ], [ b, b0 - 0.08, y + h ] ], c ? [ 0.3, 0.4, 0.46 ] : h > 4 ? DARK : [ 0.2, 0.25, 0.3 ] ); if ( c ) { for ( let u = a; u <= b; u += 2.8 ) S.bar( [ u, b0 - 0.12, y - 0.5 ], [ u, b0 - 0.12, y + h ], 0.12, DARK ); S.box( a - 1, b + 1, b0 - 3.2, b0, y + h, y + h + 0.35, EDGE ); board( ( a + b ) / 2, b0 - 3.25, y + h + 0.95, - 1, 0, 9.2, 1.15, [ 0, 0, 1, 0.25 ] ); } }
		const w = g( a0 - 1, 0 ); void w; // (the west and east ends run into the lines' own banks)
		for ( const a of [ a0, a1 ] ) S.quad( [ [ a, b0, railY( a ) + DECK - 7 ], [ a, b1, railY( a ) + DECK - 7 ], [ a, b1, railY( a ) + DECK ], [ a, b0, railY( a ) + DECK ] ], CONC );
		for ( const P of PLATS ) for ( let a = P.a0; a < P.a1; ) {

			const e = Math.min( P.a1, a + 25 ), y = railY( a ) + PLAT, z = railY( e ) + PLAT, u = P.b - PW, v = P.b + PW;
			S.quad( [ [ a, v, y ], [ e, v, z ], [ e, u, z ], [ a, u, y ] ], PAVE ); S.quad( [ [ a, v, y - 1.4 ], [ e, v, z - 1.4 ], [ e, v, z ], [ a, v, y ] ], CONC ); S.quad( [ [ e, u, z - 1.4 ], [ a, u, y - 1.4 ], [ a, u, y ], [ e, u, z ] ], CONC );
			for ( const s of [ - 1, 1 ] ) { const m = P.b + s * ( PW - 0.95 ); S.quad( [ [ a, m + 0.12, y + 0.02 ], [ e, m + 0.12, z + 0.02 ], [ e, m - 0.12, z + 0.02 ], [ a, m - 0.12, y + 0.02 ] ], YEL ); }
			if ( a === P.a0 ) S.quad( [ [ a, u, y - 1.4 ], [ a, v, y - 1.4 ], [ a, v, y ], [ a, u, y ] ], CONC ); if ( e === P.a1 ) S.quad( [ [ e, v, z - 1.4 ], [ e, u, z - 1.4 ], [ e, u, z ], [ e, v, z ] ], CONC );
			a = e;

		}
		// piers of the hall: on the platforms, beside the street and south of it
		for ( const [ a, b, y, w, l ] of [ [ - 38, 0, 0, 5.5, 1.6 ], [ - 26, 0, 0, 5.5, 1.6 ], [ - 52, 17.8, 0, 5, 1.6 ], [ - 40, 17.8, 0, 5, 1.6 ], [ - 68, 35.2, 0, 5, 1.6 ], [ - 58, 35.2, 0, 5, 1.6 ] ] ) S.box( a - w / 2, a + w / 2, b - l, b + l, railY( a ) + PLAT + y - 0.3, FLOOR - 0.8, CONC, true, CONC2 );

	}

	// the hall from step i0 to i1 of the spine: the roof's shell, its glass and gold blades, the side walls, the floor from below
	hall( S, G, g, gN, gS, i0, i1 ) {

		const row = i => {

			const s = SPINE[ i ], b = s.b, w = HW + 1.7 * smooth( ( b + 40 ) / 25 ) * smooth( ( 85 - b ) / 25 ), y = roofY( b, gN, gS ), over = b > - 12 && b < 62, k = b < 20 ? wingN( b ) : wingS( b );
			const q = ( o, h ) => [ s.a + s.na * o * w, s.b + s.nb * o * w, y - h ], R = [ - 1, - 0.93, - 0.74, - 0.62, - 0.5, - 0.24, 0.24, 0.5, 0.62, 0.74, 0.93, 1 ].map( o => q( o, [ 0, 0, 0.16, 0.3, 0.42, 0.62, 1.05, 2.3 ][ Math.abs( o ) < 0.3 ? 0 : Math.abs( o ) < 0.55 ? 2 : Math.abs( o ) < 0.7 ? 3 : Math.abs( o ) < 0.8 ? 4 : Math.abs( o ) < 0.95 ? 6 : 7 ] ) );
			const low = over ? FLOOR : mix( b < 20 ? gN : gS, FLOOR, Math.max( 0, k * 1.05 - 0.05 ) ); // the hall's floor: up the stairs from the wing's foot
			return { s, b, w, y, R, over, low, k, q };

		};
		for ( let i = i0; i < i1; i ++ ) {

			const p = row( i ), r = row( i + 1 ), slope = p.k > 0.02 && p.k < 0.99, C = [ EDGE, SHELL, slope ? null : SHELL, GOLD, SHELL, slope && p.b < 20 ? null : [ 0.6, 0.62, 0.64 ], SHELL, GOLD, slope ? null : SHELL, SHELL, EDGE ];
			for ( let m = 0; m < 11; m ++ ) ( C[ m ] ? S : G ).quad( [ r.R[ m ], r.R[ m + 1 ], p.R[ m + 1 ], p.R[ m ] ], C[ m ] || [ 0.3, 0.42, 0.5 ] );
			// blades over the glass
			if ( slope ) { for ( const [ m, n ] of [ [ 2, 3 ], [ 8, 9 ] ] ) for ( const t of [ 0.25, 0.75 ] ) { const u = p.R[ m ].map( ( v, j ) => mix( mix( v, p.R[ n ][ j ], t ), 0, 0 ) ), v = r.R[ m ].map( ( e, j ) => mix( e, r.R[ n ][ j ], t ) ); S.bar( [ u[ 0 ], u[ 1 ], u[ 2 ] + 0.16 ], [ v[ 0 ], v[ 1 ], v[ 2 ] + 0.16 ], 0.34, GOLD ); } if ( p.b < 20 ) S.bar( [ p.R[ 5 ][ 0 ], p.R[ 5 ][ 1 ], p.R[ 5 ][ 2 ] + 0.12 ], [ p.R[ 6 ][ 0 ], p.R[ 6 ][ 1 ], p.R[ 6 ][ 2 ] + 0.12 ], 0.22, GOLD ); }
			for ( const s of [ - 1, 1 ] ) {

				const e = s < 0 ? 0 : 11, I = ( z, y ) => { const o = s * ( 1 - 1.5 / z.w ); return [ z.s.a + z.s.na * o * z.w, z.s.b + z.s.nb * o * z.w, y ]; }, face = ( B, A, D, E, F, c, h ) => B.quad( s > 0 ? [ A, D, E, F ] : [ D, A, F, E ], c, h );
				const ep = p.R[ e ][ 2 ], er = r.R[ e ][ 2 ], gp = p.over ? 0 : g( p.s.a + s * HW, p.b ) - 0.8, gr = r.over ? gp : g( r.s.a + s * HW, r.b ) - 0.8;
				S.quad( s > 0 ? [ p.R[ e ], r.R[ e ], I( r, er - 0.35 ), I( p, ep - 0.35 ) ] : [ r.R[ e ], p.R[ e ], I( p, ep - 0.35 ), I( r, er - 0.35 ) ], SOFF );
				face( G, I( p, p.low + 0.5 ), I( r, r.low + 0.5 ), I( r, er - 0.3 ), I( p, ep - 0.3 ), [ 0.36, 0.47, 0.53 ], ! p.over );
				if ( i % 1 === 0 ) S.bar( I( p, p.low + 0.4 ), I( p, ep - 0.3 ), 0.2, DARK );
				// the floor's edge band, and under a wing's stairs the wall down to the ground
				const O = ( z, y ) => { const o = s; return [ z.s.a + z.s.na * o * z.w, z.s.b + z.s.nb * o * z.w, y ]; };
				face( S, O( p, p.low - 0.9 ), O( r, r.low - 0.9 ), O( r, r.low + 0.55 ), O( p, p.low + 0.55 ), EDGE, true ); face( S, O( p, p.low + 0.55 ), O( r, r.low + 0.55 ), I( r, r.low + 0.55 ), I( p, p.low + 0.55 ), EDGE );
				if ( ! p.over && ! r.over ) face( S, I( p, Math.min( gp, p.low - 0.9 ) ), I( r, Math.min( gr, r.low - 0.9 ) ), I( r, r.low - 0.5 ), I( p, p.low - 0.5 ), CONC, true );

			}
			// the floor inside, and the hall from below
			S.quad( [ [ - 0.8, p ], [ - 0.8, r ], [ 0.8, r ], [ 0.8, p ] ].map( ( [ o, z ] ) => [ z.s.a + z.s.na * o * z.w, z.s.b + z.s.nb * o * z.w, z.low + 0.02 ] ), [ 0.17, 0.165, 0.16 ] );
			const L = ( z, o ) => [ z.s.a + z.s.na * o * z.w, z.s.b + z.s.nb * o * z.w, z.low - 0.9 ];
			S.quad( [ L( p, - 1 ), L( p, 1 ), L( r, 1 ), L( r, - 1 ) ], p.over ? CONC2 : CONC );
			if ( p.over !== r.over ) { const z = p.over ? p : r, o = p.over ? r : p, y0 = g( o.s.a, o.b ) - 1; S.quad( [ [ ...L( o, - 0.82 ).slice( 0, 2 ), y0 ], [ ...L( o, 0.82 ).slice( 0, 2 ), y0 ], [ ...L( o, 0.82 ).slice( 0, 2 ), z.low - 0.8 ], [ ...L( o, - 0.82 ).slice( 0, 2 ), z.low - 0.8 ] ], CONC, true ); }

		}

	}

	// the two doors' fronts at the wings' feet
	ends( S, G, g, gN, gS, board ) {

		for ( const [ W, b, s, y0 ] of [ [ NORTH, NORTH.b0, - 1, gN ], [ SOUTH, SOUTH.b1, 1, gS ] ] ) {

			const y = roofY( b, gN, gS ), a0 = W.a - HW + 1.4, a1 = W.a + HW - 1.4, f = b - s * 1.8, F = ( p, q, h0, h1, o ) => s < 0 ? [ [ q, f + s * o, h0 ], [ p, f + s * o, h0 ], [ p, f + s * o, h1 ], [ q, f + s * o, h1 ] ] : [ [ p, f + s * o, h0 ], [ q, f + s * o, h0 ], [ q, f + s * o, h1 ], [ p, f + s * o, h1 ] ];
			G.quad( F( a0, a1, y0 - 0.6, y - 0.9, 0 ), [ 0.4, 0.5, 0.56 ], true );
			for ( let i = 0; i <= 8; i ++ ) { const a = mix( a0, a1, i / 8 ); S.bar( [ a, f + s * 0.05, y0 - 0.5 ], [ a, f + s * 0.05, y - 0.9 ], 0.13, DARK ); } S.bar( [ a0, f + s * 0.06, y0 + 2.7 ], [ a1, f + s * 0.06, y0 + 2.7 ], 0.16, DARK );
			S.quad( F( W.a - HW, W.a + HW, y - 1.4, y - 0.2, 1.75 ), EDGE ); S.quad( [ [ W.a - HW, b, y - 1.4 ], [ W.a + HW, b, y - 1.4 ], [ W.a + HW, f, y - 1.0 ], [ W.a - HW, f, y - 1.0 ] ], SOFF );
			board( W.a, f + s * 0.14, y0 + 3.6, s, 0, 9.6, 1.2, [ 0, 0, 1, 0.25 ] );

		}

	}

	// an arm from the hall down on to a platform: the roof bends down, runs level over the platform and ends in a point; stairs, glass and columns under it
	arm( S, G, P, side, board ) {

		const end = { 3: [ - 114, 108 ], 4: [ - 137, 95 ], 5: [ - 149, 83 ] }[ P.n ], root = { 3: [ - 36, - 26 ], 4: [ - 50, - 34 ], 5: [ - 62, - 52 ] }[ P.n ], k = side < 0 ? 0 : 1, a0 = root[ k ], a1 = end[ k ], L = Math.abs( a1 - a0 ), n = Math.round( L / 3 ), DOWN = 37, TIP = 13;
		const row = i => { const d = L * i / n, a = a0 + side * d, f = railY( a ) + PLAT + 4.75, t = smooth( ( d - 5 ) / DOWN ), y = mix( CREST - 1.3, f, t ), w = ( PW + 0.25 ) * ( d > L - TIP ? mix( 0.16, 1, smooth( ( L - d ) / TIP ) ) : 1 ) * mix( 1.12, 1, t ); return { a, d, y, w, t, f, pl: railY( a ) + PLAT }; };
		for ( let i = 0; i < n; i ++ ) {

			const p = row( i ), r = row( i + 1 ), Q = ( z, o, h ) => [ z.a, P.b + o * z.w, z.y - h ], X = [ [ - 1, 0.85 ], [ - 0.9, 0.2 ], [ - 0.62, 0 ], [ 0.62, 0 ], [ 0.9, 0.2 ], [ 1, 0.85 ] ], bend = p.t > 0.03 && p.t < 0.97;
			const F = ( B, A, c, h ) => B.quad( side > 0 ? A : [ A[ 1 ], A[ 0 ], A[ 3 ], A[ 2 ] ], c, h ); // (written for the east side; the west one is its mirror)
			for ( let m = 0; m < 5; m ++ ) F( S, [ Q( p, ...X[ m + 1 ] ), Q( r, ...X[ m + 1 ] ), Q( r, ...X[ m ] ), Q( p, ...X[ m ] ) ], m === 2 ? bend ? [ 0.2, 0.17, 0.13 ] : p.d < L - TIP - 2 && ! ( i % 7 === 6 ) && p.t >= 0.97 ? PANEL : SHELL : m === 1 || m === 3 ? SHELL : EDGE );
			if ( bend ) for ( const o of [ - 0.46, - 0.23, 0, 0.23, 0.46 ] ) S.bar( [ p.a, P.b + o * p.w, p.y + 0.16 ], [ r.a, P.b + o * r.w, r.y + 0.16 ], 0.36, GOLD );
			F( S, [ Q( r, - 1, 0.85 ), Q( r, 1, 0.85 ), Q( p, 1, 0.85 ), Q( p, - 1, 0.85 ) ].reverse(), SOFF );
			// columns and glass: a glazed waiting space under the level part, tall glass beside the stairs
			if ( p.d < L - TIP - 3 ) for ( const s of [ - 1, 1 ] ) {

				const o = s * 2.75, lowP = p.pl, lowR = r.pl; if ( i % 2 === 0 ) S.bar( [ p.a, P.b + o, lowP ], [ p.a, P.b + o, p.y - 0.8 ], 0.24, DARK );
				if ( p.d > 9 && ( p.t < 0.99 || i % 9 < 5 ) ) { const st = p.t < 0.99 ? Math.max( 0, 1 - ( p.d - 9 ) / 24 ) * ( FLOOR - p.pl ) : 0, st2 = r.t < 0.99 ? Math.max( 0, 1 - ( r.d - 9 ) / 24 ) * ( FLOOR - r.pl ) : 0, A = [ [ p.a, P.b + o, lowP + st + 0.1 ], [ r.a, P.b + o, lowR + st2 + 0.1 ], [ r.a, P.b + o, r.y - 0.85 ], [ p.a, P.b + o, p.y - 0.85 ] ]; G.quad( A, [ 0.42, 0.53, 0.58 ], st < 1.2 ); }

			}
			// the stairs: a concrete block from the platform up to the hall's floor
			if ( p.d < 33.5 && p.d >= 8.9 ) { const h = z => z.pl + Math.max( 0, 1 - ( z.d - 9 ) / 24 ) * ( FLOOR - z.pl ), u = z => Math.max( z.pl - 0.1, h( z ) - 3.1 ), y = h( p ), z = h( r ); for ( const s of [ - 1, 1 ] ) S.quad( [ [ p.a, P.b + s * 2.6, u( p ) ], [ r.a, P.b + s * 2.6, u( r ) ], [ r.a, P.b + s * 2.6, z + 0.9 ], [ p.a, P.b + s * 2.6, y + 0.9 ] ], CONC, true ); S.quad( [ [ p.a, P.b + 2.6, y ], [ r.a, P.b + 2.6, z ], [ r.a, P.b - 2.6, z ], [ p.a, P.b - 2.6, y ] ], CONC2 ); S.quad( [ [ p.a, P.b - 2.6, u( p ) ], [ r.a, P.b - 2.6, u( r ) ], [ r.a, P.b + 2.6, u( r ) ], [ p.a, P.b + 2.6, u( p ) ] ], CONC2 ); }

		}
		// names over the platform, both ways to look, and its number
		for ( let d = 48; d < L - 18; d += 26 ) { const a = a0 + side * d, y = railY( a ) + PLAT + 3.2, m = Number( P.n ) - 3; for ( const s of [ - 1, 1 ] ) { board( a, P.b + s * 2.95, y, s, 0, 4.4, 0.95, [ 0, 0.64, 1, 1 ] ); board( a + 5 * side, P.b + s * 2.95, y, s, 0, 1.0, 0.95, [ m / 4, 0.27, ( m + 1 ) / 4, 0.6 ] ); } }

	}

}
