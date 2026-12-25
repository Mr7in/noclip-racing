import { f, O0, ring, inArc, Helix, LEVELS, ROOF, DRUMS, UW, UE, VN, VS, LINK, BRIDGE, DECK, BRIDGE_P, LINK_P, COLS, ROW, WHEEL, FRONT, FRONT_S } from './t1-plan.js';

// T1 keskus: the parking house drawn (its shape and what is measured: src/t1-plan.js, .claude/rules/places/t1.md). Called by
// malls.js build() for the site 't1'. Concrete goes into the site's own builder B; names, dark cladding, the wheel and other
// one-colour parts become elements of mall-kit.js (`d.facade`), which folds them into two meshes.
// What a car can touch is `hard`. All in the house's frame: u east along the walls, v south, see t1-plan.js.

const SLAB = 0.35, RAIL = 1.05, STEP = 15;
const DARK = '#5a5653', GREY = '#b9bbbc', BLUE = '#1f5fb4', WHITE = '#e9ebec';

export function t1Extras( B, d, gy ) {

	const F = [], K = ( u, v, y ) => [ u + O0[ 0 ], v + O0[ 1 ], y ]; // a point for mall-kit.js
	const W3 = ( [ u, v ], y ) => { const p = f( u, v ); return [ p[ 0 ], y, p[ 1 ] ]; };
	const UV0 = [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ];
	const g = ( u, v ) => gy( ...f( u, v ) ) - 0.4;
	// an upright wall from a to b, y0 .. y1 at each end (two-sided concrete)
	const wall = ( mat, a, b, y0a, y0b, y1a, y1b, hard = true ) => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / 3; B.quad( mat, W3( a, y0a ), W3( b, y0b ), W3( b, y1b ), W3( a, y1a ), [ [ 0, y0a / 3 ], [ l, y0b / 3 ], [ l, y1b / 3 ], [ 0, y1a / 3 ] ], hard ); };
	// a level polygon (convex, any way round) facing up, or down with `under`
	const flat = ( mat, P, y, uv, under ) => {

		let a = 0; for ( let i = 0; i < P.length; i ++ ) { const p = P[ i ], q = P[ ( i + 1 ) % P.length ]; a += p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }
		// u, v lies like x, z: corners in the order of a positive area face down
		const Q = a > 0 === !! under ? P : P.slice().reverse(), pos = [], t = [];
		for ( let i = 1; i + 1 < Q.length; i ++ ) for ( const k of [ 0, i, i + 1 ] ) { pos.push( ...W3( Q[ k ], y ) ); t.push( ...uv( ...Q[ k ] ) ); }
		B.tris( mat, pos, t, false );

	};
	const conc = ( u, v ) => [ u / 4, v / 4 ];
	// the floor is one picture (malls.js deckTex, 2.5 x 16.5 m: a double row of bays, then the lane): plain lane, or bays from their back line
	const lane = ( v0, v1 ) => ( u, v ) => [ u / 2.5, 0.24 + 0.12 * ( v - v0 ) / ( v1 - v0 ) ];
	const bays = v0 => ( u, v ) => [ u / 2.5, 1 - ( v - v0 ) / 16.5 ];
	const rect = ( u0, v0, u1, v1 ) => [ [ u0, v0 ], [ u1, v0 ], [ u1, v1 ], [ u0, v1 ] ];
	const face = ( p, c, o = {} ) => F.push( { t: 'quad', p: p.map( q => K( ...q ) ), c, ...o } );
	// a flat coloured face on a wall seen from +v (south), or from -u / +u; corners anticlockwise from the front
	const south = ( u0, u1, v, y0, y1, c, o ) => face( [ [ u0, v, y0 ], [ u1, v, y0 ], [ u1, v, y1 ], [ u0, v, y1 ] ], c, o );
	const east = ( u, v0, v1, y0, y1, c, o ) => face( [ [ u, v1, y0 ], [ u, v0, y0 ], [ u, v0, y1 ], [ u, v1, y1 ] ], c, o );
	const west = ( u, v0, v1, y0, y1, c, o ) => face( [ [ u, v0, y0 ], [ u, v1, y0 ], [ u, v1, y1 ], [ u, v0, y1 ] ], c, o );
	const sign = ( s, u, v, y, n, w, h, o = {} ) => F.push( { t: 'sign', s, at: [ u + O0[ 0 ], v + O0[ 1 ] ], y, n, w, h, o: 0.1, fg: '#ffffff', ...o } );

	// ---------- the drums ----------
	for ( const D of DRUMS ) {

		const H = new Helix( D ), E = D.knots, a0 = E[ 0 ][ 0 ], a1 = E[ E.length - 1 ][ 0 ], up = D.id === 'w';
		// the ring is cut at every knot, so the level landings lie exactly level
		const A = new Set( E.map( k => k[ 0 ] ) ); for ( let a = Math.ceil( a0 / STEP ) * STEP; a < a1; a += STEP ) if ( ! E.some( k => Math.abs( k[ 0 ] - a ) < 5 ) ) A.add( a );
		const S = [ ...A ].sort( ( p, q ) => p - q );
		for ( let i = 0; i + 1 < S.length; i ++ ) {

			const a = S[ i ], b = S[ i + 1 ], ya = H.yAt( a ), yb = H.yAt( b ), m = ( a + b ) / 2;
			const ia = ring( D, D.r0, a ), ib = ring( D, D.r0, b ), oa = ring( D, D.r1, a ), ob = ring( D, D.r1, b );
			B.quad( 'udeck', W3( ia, ya ), W3( oa, ya ), W3( ob, yb ), W3( ib, yb ), [ [ 0.2, 0.26 ], [ 2.4, 0.26 ], [ 2.4, 0.34 ], [ 0.2, 0.34 ] ], false );
			B.quad( 'concIn', W3( ib, yb - SLAB ), W3( ob, yb - SLAB ), W3( oa, ya - SLAB ), W3( ia, ya - SLAB ), UV0, false );
			// the lowest turn stands on the ground: its skirt closes the wedge under the ramp, all but the gate
			const low = up ? a < a0 + 360 : b > a1 - 360, gate = low && inArc( m, D.gate ) && Math.min( ya, yb ) > D.g + 1.5;
			const foot = y => low && ! gate ? D.g - 0.4 : y - SLAB - 0.35;
			const level = LEVELS.some( L => Math.abs( ( ya + yb ) / 2 - L[ 2 ] ) < 0.12 );
			if ( ! ( level && inArc( m, D.mouth ) ) ) {

				const pa = ring( D, D.r1 + 0.22, a ), pb = ring( D, D.r1 + 0.22, b );
				wall( 'concIn', pa, pb, foot( ya ), foot( yb ), ya + RAIL, yb + RAIL );
				wall( 'concIn', ob, oa, yb, ya, yb + RAIL, ya + RAIL );
				B.quad( 'concIn', W3( oa, ya + RAIL ), W3( pa, ya + RAIL ), W3( pb, yb + RAIL ), W3( ob, yb + RAIL ), [ [ 0, 0 ], [ 0.1, 0 ], [ 0.1, 1 ], [ 0, 1 ] ], false );

			}
			if ( i % 4 === 1 && ! low ) { const t = 7.2, c = ring( D, t, m ), dr = [ Math.cos( m * Math.PI / 180 ), - Math.sin( m * Math.PI / 180 ) ], y = ( ya + yb ) / 2 - SLAB - 0.12, q = ( r, s ) => W3( [ c[ 0 ] + dr[ 0 ] * r - dr[ 1 ] * s, c[ 1 ] + dr[ 1 ] * r + dr[ 0 ] * s ], y ); B.quad( 'lamp', q( 0.8, - 0.1 ), q( - 0.8, - 0.1 ), q( - 0.8, 0.1 ), q( 0.8, 0.1 ), UV0, false ); B.quad( 'lamp', q( 0.8, 0.1 ), q( - 0.8, 0.1 ), q( - 0.8, - 0.1 ), q( 0.8, - 0.1 ), UV0, false ); }
			wall( 'concIn', ib, ia, low ? D.g - 0.4 : yb - SLAB - 0.35, low ? D.g - 0.4 : ya - SLAB - 0.35, yb + RAIL, ya + RAIL );

		}
		// walls across the ring: behind the gate under the first turn, and where the top landing ends over the turn below
		{

			const y = H.yAt( up ? D.stop : D.stop + 360 * Math.floor( ( a1 - D.stop ) / 360 ) ) - SLAB;
			wall( 'concIn', ring( D, D.r0, D.stop ), ring( D, D.r1, D.stop ), D.g - 0.4, D.g - 0.4, y, y );
			wall( 'concIn', ring( D, D.r0, D.end ), ring( D, D.r1, D.end ), LEVELS[ 5 ][ 2 ] - 0.8, LEVELS[ 5 ][ 2 ] - 0.8, ROOF + 0.4, ROOF + 0.4 );

		}
		for ( const a of D.cols ) { const p = f( ...ring( D, D.r1 + 0.3, a ) ); B.box( 'concIn', p[ 0 ], ( D.g + ROOF ) / 2, p[ 1 ], 0.42, ROOF + 0.4 - D.g, 0.42, 0, true, false ); }
		// the roof: closed over the west drum, a ring over the east one (photo from above, 2023)
		const hole = up ? 0 : 3.7, yR = 70.2;
		for ( let a = 0; a < 360; a += STEP ) {

			const p = ring( D, 10.7, a ), q = ring( D, 10.7, a + STEP ), i = ring( D, hole, a ), j = ring( D, hole, a + STEP );
			face( [ [ ...i, yR ], [ ...p, yR ], [ ...q, yR ], [ ...j, yR ] ], '#8b8d8e' );
			B.quad( 'concIn', W3( j, yR - 0.4 ), W3( q, yR - 0.4 ), W3( p, yR - 0.4 ), W3( i, yR - 0.4 ), UV0, false );
			face( [ [ ...p, yR - 0.4 ], [ ...q, yR - 0.4 ], [ ...q, yR + 0.12 ], [ ...p, yR + 0.12 ] ], WHITE );

		}

	}

	// ---------- the levels ----------
	const S1 = [ 71.3, VS ], S0 = [ UW, 18 ], cut = u => 18 + ( u - UW ) * ( VS - 18 ) / ( 71.3 - UW ); // the oblique south-west front
	LEVELS.forEach( ( [ code, name, y ], k ) => {

		const uc = 50.94; // where the oblique front meets the south lane's edge
		flat( 'udeck', BRIDGE_P, y - 0.01, lane( VN, BRIDGE ) );
		flat( 'udeck', LINK_P, y - 0.01, lane( VS, 34 ) );
		flat( 'udeck', rect( UW, VN, 57.5, 3.2 ), y, lane( VN, 3.2 ) );
		flat( 'udeck', rect( 57.5, VN, UE, 3.2 ), y, bays( VN - 5 ) );
		flat( 'udeck', rect( UW, 3.2, UE, 9.2 ), y, lane( 3.2, 9.2 ) );
		flat( 'udeck', [ [ UW, 9.2 ], [ ROW[ 0 ], 9.2 ], [ ROW[ 0 ], 19.2 ], [ uc, 19.2 ], S0 ], y, lane( 9.2, 19.2 ) );
		flat( 'udeck', rect( ROW[ 0 ], 9.2, ROW[ 1 ], 19.2 ), y, bays( 9.2 ) );
		flat( 'udeck', rect( ROW[ 1 ], 9.2, UE, 19.2 ), y, lane( 9.2, 19.2 ) );
		flat( 'udeck', [ [ uc, 19.2 ], [ UE, 19.2 ], [ UE, VS ], S1 ], y, lane( 19.2, VS ) );
		// the slab from below (under the lowest level only where the open air is: the bridge and the link)
		flat( 'concIn', BRIDGE_P, y - SLAB, conc, true ); flat( 'concIn', LINK_P, y - SLAB, conc, true );
		if ( k ) flat( 'concIn', DECK, y - SLAB, conc, true );
		// spandrels: the bridge's south side, the south front (open to the link), the link's two sides
		const rail = ( a, b, both ) => { wall( 'concIn', a, b, y - SLAB - 0.4, y - SLAB - 0.4, y + RAIL, y + RAIL ); };
		rail( [ 6.6, BRIDGE ], [ UW, BRIDGE ] ); rail( S0, S1 ); rail( S1, [ LINK[ 0 ], VS ] ); rail( [ LINK[ 1 ], VS ], [ UE, VS ] );
		rail( [ LINK[ 0 ], VS ], [ LINK[ 0 ], 34.6 ] ); rail( [ LINK[ 1 ], VS ], [ LINK[ 1 ], 30.9 ] );
		// lamps over the two lanes, a blue band round every column, the level's name where a car comes in and at the far end
		for ( const v of [ 6.2, 22 ] ) for ( let u = v > 10 ? 78 : 54; u < 156; u += 12 ) B.quad( 'lamp', ...[ [ u - 0.8, v - 0.1 ], [ u + 0.8, v - 0.1 ], [ u + 0.8, v + 0.1 ], [ u - 0.8, v + 0.1 ] ].map( p => W3( p, ( k < 5 ? LEVELS[ k + 1 ][ 2 ] : ROOF + SLAB ) - SLAB - 0.05 ) ), UV0, false );
		for ( const [ u, v ] of COLS ) { const p = f( u, v ); B.box( 'accent', p[ 0 ], y + 1.25, p[ 1 ], 0.62, 1.5, 0.62, 15.2 * Math.PI / 180, false, false ); }
		sign( `${code} ${name}`, 34, VN, y + 2.0, [ 0, 1 ], 9, 0.75, { bg: BLUE, bw: 9.6, bh: 1.3 } );
		sign( `${code} ${name}`, UE, 9.5, y + 2.0, [ - 1, 0 ], 9, 0.75, { bg: BLUE, bw: 9.6, bh: 1.3 } );
		// the door to the lifts (the centre's plan: the middle of the inner wall)
		south( 107, 112, VN + 0.09, y, y + 2.3, '#22303a' ); south( 109.4, 109.6, VN + 0.12, y, y + 2.3, WHITE );
		sign( 'KESKUS', 109.5, VN, y + 2.62, [ 0, 1 ], 4, 0.4, { bg: '#2f3032', bw: 5, bh: 0.5 } );

	} );
	for ( const [ u, v ] of COLS ) { const p = f( u, v ); B.box( 'concIn', p[ 0 ], ( 47.7 + ROOF ) / 2, p[ 1 ], 0.55, ROOF - 47.7, 0.55, 15.2 * Math.PI / 180, true, false ); }
	flat( 'concIn', DECK, ROOF, conc, true );
	// the bridge's roof
	flat( 'concIn', [ [ 5, VN ], [ UW, VN ], [ UW, 7.9 ], [ 5, 7.9 ] ], 69.6, conc, true );
	face( [ [ 5, 7.9, 70 ], [ UW, 7.9, 70 ], [ UW, VN - 0.3, 70 ], [ 5, VN - 0.3, 70 ] ], '#8b8d8e' );
	south( 8, UW, 7.9, 69.55, 70.1, WHITE );
	// inner walls: the shops behind the bridge and the deck, both ends of the deck, the shops' wall under the bridge
	wall( 'concIn', [ 10.1, VN + 0.02 ], [ UW, VN + 0.02 ], g( 10, VN ), g( UW, VN ), 70, 70 );
	wall( 'concIn', [ UW, VN + 0.02 ], [ UE + 0.1, VN + 0.02 ], 47.3, 47.3, ROOF, ROOF );
	wall( 'concIn', [ UE + 0.05, VN ], [ UE + 0.05, VS + 0.3 ], 47.3, 47.3, ROOF, ROOF );
	wall( 'concIn', [ UW - 0.05, BRIDGE ], [ UW - 0.05, 18.2 ], 47.3, 47.3, ROOF, ROOF );
	wall( 'concIn', [ UW, VN ], [ UW, 7.9 ], g( UW, 0 ), g( UW, 7 ), 47.9, 47.9 );
	// ---------- outside ----------
	east( UE + 0.45, VN - 0.3, VS + 0.6, 47.3, ROOF, DARK );
	// the south front's metal mesh in its steel frames, from the stair tower to the way out
	for ( const [ a, b ] of [ [ [ UW, 18.4 ], [ 71.2, VS + 0.45 ] ], [ [ 71.2, VS + 0.45 ], [ 129.8, VS + 0.45 ] ] ] ) {

		B.quad( 'glassRail', W3( a, 47.5 ), W3( b, 47.5 ), W3( b, ROOF ), W3( a, ROOF ), UV0, false );
		const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), n = Math.round( l / 7.3 );
		for ( let i = 0; i <= n; i ++ ) { const u = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * i / n, v = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * i / n + 0.12; F.push( { t: 'bar', p: [ K( u, v, 47.3 ), K( u, v, ROOF ) ], s: 0.3, c: '#777a7c' } ); }

	}
	south( 129.8, LINK[ 0 ] - 0.1, VS + 0.4, 47.3, ROOF, DARK ); south( LINK[ 1 ] + 0.1, UE + 0.45, VS + 0.4, 47.3, ROOF, DARK );
	// the wall by the west drum and the stair tower: bare in the map's model
	south( - 17.4, - 2, - 10.6, g( - 10, - 10.6 ) + 2.4, 75.1, GREY ); south( - 17.4, - 2, - 10.58, g( - 10, - 10.6 ), g( - 10, - 10.6 ) + 2.4, '#c9c9c5' ); south( - 14, - 6, - 10.5, 48.6, 52.4, '#2f4a56' );
	const yT = 75.1; // the stair tower
	west( 41.5, 7.6, 16.1, g( 41, 12 ), yT, DARK, { hard: true } ); south( 41.5, 46.6, 16.1, g( 44, 16 ), yT, DARK, { hard: true } ); west( 46.55, 16.1, 18.5, g( 46, 17 ), yT, DARK );
	face( [ [ 46.6, 7.6, 47.3 ], [ 41.5, 7.6, 47.3 ], [ 41.5, 7.6, yT ], [ 46.6, 7.6, yT ] ], DARK ); face( [ [ 41.5, 16.1, yT ], [ 46.6, 16.1, yT ], [ 46.6, 7.6, yT ], [ 41.5, 7.6, yT ] ], '#8b8d8e' );
	face( [ [ 46.6, 7.6, g( 44, 7 ) ], [ 41.5, 7.6, g( 44, 7 ) ], [ 41.5, 7.6, 47.8 ], [ 46.6, 7.6, 47.8 ] ].map( ( p, i ) => [ p[ 0 ], p[ 1 ] - 0.05, p[ 2 ] ] ), DARK, { hard: true } );
	// the shops' wall under the mesh east of the photographed part: brown over a white plinth, as beside it
	{ const p = [ 58.2, cut( 58.2 ) + 0.75 ], q = [ 71.4, VS + 0.75 ]; for ( const [ y0, y1, c ] of [ [ 43.4, 47.35, '#6b514c' ], [ g( 65, 23 ), 43.4, '#cfcfca' ] ] ) face( [ [ ...p, y0 ], [ ...q, y0 ], [ ...q, y1 ], [ ...p, y1 ] ], c ); }
	// under the bridge: loading bay 1
	south( 11, UW - 0.1, VN + 0.08, 42, 47.8, '#4a4b4e' ); for ( const u of [ 24, 29.5, 35 ] ) south( u, u + 4, VN + 0.12, 40.9, 44, '#6d7072' );
	sign( 'LAADIMISALA 1', 32, VN, 45.6, [ 0, 1 ], 9, 0.6 );
	// boards at the way in and the way out
	const [ w, e ] = DRUMS, at = ( D, a, s, y, wd, h, o ) => { const r = a * Math.PI / 180, p = ring( D, D.r1 + 0.32, a ); sign( s, p[ 0 ], p[ 1 ], y, [ Math.cos( r ), - Math.sin( r ) ], wd, h, o ); };
	at( w, 274, 'P', 44.6, 1.3, 0.9, { bg: '#17181a', bw: 1.7, bh: 1.7, o: 0.3 } );
	at( w, 290, 'SISSESÕIT', 44.6, 2.6, 0.42, { bg: BLUE, bw: 2.9, bh: 0.8, o: 0.3 } );
	at( e, 214, 'VÄLJASÕIT', 43.6, 2.6, 0.42, { bg: '#b3261e', bw: 2.9, bh: 0.8, o: 0.3 } );
	// the names on the frame over the south front (photo from above 2023; the third, Cinamon, closed: ERR, its board is gone)
	for ( const [ s, u, c, wd ] of [ [ 'SUPER SKYPARK', 79, '#49b4ea', 13 ], [ 'RADEMAR OUTLET', 106, '#f3f4f5', 15 ] ] ) sign( s, u, VS, 72.6, [ 0, 1 ], wd, 1.7, { fg: c, bg: '#26282b', bw: wd + 1, bh: 2.6, o: 0.4 } );
	F.push( { t: 'bar', p: [ K( 72, VS + 0.1, 71.1 ), K( 129.5, VS + 0.1, 71.1 ) ], s: 0.18, c: '#777a7c' } );
	for ( let u = 73; u < 130; u += 8 ) F.push( { t: 'bar', p: [ K( u, VS + 0.1, 69.4 ), K( u, VS + 0.1, 73.9 ) ], s: 0.16, c: '#777a7c' } );

	// ---------- the Skywheel's stand on the roof: the wheel itself turns (src/t1-show.js) ----------
	{

		const [ hu, hv ] = WHEEL.hub, y = WHEEL.y;
		for ( const o of [ - 1, 1 ] ) for ( const s of [ - 1, 1 ] ) { F.push( { t: 'bar', p: [ K( hu + s * 0.5, hv + o * 2.4, y ), K( hu + s * 8.5, hv + o * 6.5, 74.5 ) ], s: 0.85, c: WHITE } ); F.push( { t: 'bar', p: [ K( hu + s * 0.3, hv + o * 2.4, y ), K( hu + s * 3.4, hv + o * 6.2, 74.5 ) ], s: 0.55, c: WHITE } ); F.push( { t: 'bar', p: [ K( hu + s * 4.4, hv + o * 4.45, 87.3 ), K( hu + s * 1.9, hv + o * 4.35, 87.3 ) ], s: 0.35, c: WHITE } ); }
		F.push( { t: 'bar', p: [ K( hu, hv - 2.7, y ), K( hu, hv + 2.7, y ) ], s: 1.5, c: WHITE } );
		// the boarding deck with its glass rail and the white arch over it
		F.push( { t: 'bar', p: [ K( hu - 11, hv, 75.6 ), K( hu + 11, hv, 75.6 ) ], s: 1.1, c: '#d4d7d8' } );
		for ( const o of [ - 6.6, 6.6 ] ) F.push( { t: 'bar', p: Array.from( { length: 9 }, ( _, i ) => K( hu + ( i / 8 - 0.5 ) * 17, hv + o, 74.6 + 3 * Math.sin( i / 8 * Math.PI ) ) ), s: 0.6, c: WHITE } );

	}
	fronts( F, K, g, sign );
	d.facade = F;

}

// ---------- the north and west fronts (Martin, 25 Dec 2026: "terve T1 keskus tee ilusaks") ----------
// The metal sheets with their pattern of slanted panels are src/t1-show.js; here what stands on them: the concrete plinth, bars of light, windows, the glass
// tower over the doors, pale sheets in the east, names in plain letters. After photos of October 2022 and of the centre's own page (visitestonia.com).
function fronts( F, K, g, sign ) {

	const at = ( s, o = 0 ) => { let i = 0; while ( i < FRONT_S.length - 2 && FRONT_S[ i + 1 ] < s ) i ++; const p = FRONT[ i ], q = FRONT[ i + 1 ], l = FRONT_S[ i + 1 ] - FRONT_S[ i ], t = ( s - FRONT_S[ i ] ) / l, n = [ ( q[ 1 ] - p[ 1 ] ) / l, - ( q[ 0 ] - p[ 0 ] ) / l ]; return { p: [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t + n[ 0 ] * o, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t + n[ 1 ] * o ], n }; };
	const cutS = ( a, b ) => [ a, ...FRONT_S.filter( s => s > a + 0.05 && s < b - 0.05 ), b ];
	// a band along the front, corners from the front anticlockwise (the way runs from its right to its left)
	const band = ( s0, s1, y0, y1, o, c, x = {} ) => { const S = cutS( s0, s1 ); for ( let i = 0; i + 1 < S.length; i ++ ) { const p = at( S[ i ] + 1e-4, o ).p, q = at( S[ i + 1 ] - 1e-4, o ).p, h = ( y, s ) => typeof y === 'function' ? y( s ) : y; F.push( { t: 'quad', p: [ K( ...q, h( y0, S[ i + 1 ] ) ), K( ...p, h( y0, S[ i ] ) ), K( ...p, h( y1, S[ i ] ) ), K( ...q, h( y1, S[ i + 1 ] ) ) ], c, ...x } ); } };
	const END = FRONT_S[ FRONT_S.length - 1 ], line = ( s0, y0, s1, y1, w, c, o = 0.62 ) => { const n = Math.max( 1, Math.round( Math.abs( s1 - s0 ) / 4 ) ); F.push( { t: 'bar', p: Array.from( { length: n + 1 }, ( _, i ) => K( ...at( s0 + ( s1 - s0 ) * i / n, o ).p, y0 + ( y1 - y0 ) * i / n ) ), s: w, c } ); };
	for ( let s = 0; s < END; s += 24 ) { const e = Math.min( END, s + 24 ), a = at( s, 1 ).p, b = at( e - 0.01, 1 ).p; band( s, e, Math.min( g( ...a ), g( ...b ) ) - 0.6, 43.9, 0.6, '#d5d0c6' ); }
	for ( const [ a, b, y ] of [ [ 0, 27.5, 74.95 ], [ 27.5, 131, 70.3 ], [ 131, 219, 62.95 ], [ 219, END, 70.2 ] ] ) line( a + 0.2, y + 0.1, b - 0.1, y + 0.1, 0.42, '#3a3d3f', 0.35 );
	// bars of light across the pattern
	for ( const [ a, ya, b, yb ] of [ [ 22, 74.5, 26, 44 ], [ 41, 70, 36, 44 ], [ 62, 70, 82, 44 ], [ 118, 70, 105, 44 ], [ 129, 69.8, 136, 44 ], [ 148, 62.6, 142, 44 ], [ 155, 62.6, 166, 44 ], [ 210, 62.6, 202, 44 ] ] ) line( a, ya, b, yb, 0.3, '#f1dfe3' );
	// the restaurants' windows round the corner, a smaller pair under them
	for ( const [ a, b, y0, y1 ] of [ [ 69, 127, 60.4, 66.6 ], [ 119, 129, 54.2, 58.2 ], [ 139, 173, 57.4, 61.2 ] ] ) { band( a, b, y0, y1, 0.55, '#5c7c90' ); for ( let s = a; s <= b; s += 2.4 ) line( s, y0, s, y1, 0.12, '#1d2226', 0.6 ); for ( const y of [ y0, ( y0 + y1 ) / 2, y1 ] ) line( a, y, b, y, 0.14, '#1d2226', 0.6 ); for ( let s = a + 1.2; s < b; s += 7.2 ) band( s, s + 2.4, y0 + 0.2, ( y0 + y1 ) / 2 - 0.1, 0.57, '#d9b878' ); }
	// the main doors: a tower of glass before the front
	{

		const u0 = 108.9, u1 = 128, v0 = - 84.3, v1 = - 89.7, y0 = g( 118, v1 ), y1 = 56.4, C = [ [ u1, v0 ], [ u1, v1 + 2 ], [ u1 - 3, v1 ], [ u0 + 3, v1 ], [ u0, v1 + 2 ], [ u0, v0 ] ];
		for ( let i = 0; i < 5; i ++ ) { const p = C[ i ], q = C[ i + 1 ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), n = Math.max( 1, Math.round( l / 2.2 ) ); F.push( { t: 'quad', p: [ K( ...p, y0 ), K( ...q, y0 ), K( ...q, y1 ), K( ...p, y1 ) ], c: '#b4c6c6', hard: true } ); F.push( { t: 'quad', p: [ K( ...p, y1 ), K( ...q, y1 ), K( ...q, y1 + 1.3 ), K( ...p, y1 + 1.3 ) ], c: '#3a3d3f' } ); for ( let k = 0; k <= n; k ++ ) F.push( { t: 'bar', p: [ K( p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * k / n, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * k / n, y0 ), K( p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * k / n, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * k / n, y1 ) ], s: 0.16, c: '#2a2e31' } ); for ( let y = y0 + 3.2; y < y1; y += 2.6 ) F.push( { t: 'bar', p: [ K( ...p, y ), K( ...q, y ) ], s: 0.14, c: '#2a2e31' } ); }
		F.push( { t: 'quad', p: [ K( ...C[ 5 ], y1 + 1.3 ), K( ...C[ 4 ], y1 + 1.3 ), K( ...C[ 1 ], y1 + 1.3 ), K( ...C[ 0 ], y1 + 1.3 ) ], c: '#8b8d8e' }, { t: 'quad', p: [ K( ...C[ 4 ], y1 + 1.3 ), K( ...C[ 3 ], y1 + 1.3 ), K( ...C[ 2 ], y1 + 1.3 ), K( ...C[ 1 ], y1 + 1.3 ) ], c: '#8b8d8e' } );
		for ( const u of [ 114.2, 118.6 ] ) F.push( { t: 'quad', p: [ K( u + 4.2, v1 - 0.05, y0 ), K( u, v1 - 0.05, y0 ), K( u, v1 - 0.05, y0 + 2.7 ), K( u + 4.2, v1 - 0.05, y0 + 2.7 ) ], c: '#26343c' } );
		sign( 'T1', 118.5, v1, y1 + 0.65, [ 0, - 1 ], 1.6, 0.95, { fg: '#ffffff' } );

	}
	// dark glass between the pattern and the pale sheets, then the sheets with their slits of windows, a glass stair at the east end
	band( 219, 231, 43.9, 70, 0.6, '#1c2125' ); for ( let y = 47; y < 69; y += 3.2 ) line( 219, y, 231, y, 0.12, '#444b50', 0.66 ); for ( let s = 219; s <= 231; s += 3 ) line( s, 44, s, 70, 0.14, '#444b50', 0.66 );
	{ const A = [ '#e3dbd0', '#d6cec3', '#ebe3d9', '#cbc3b9' ]; let k = 0; for ( const s0 of Array.from( { length: 33 }, ( _, i ) => 231 + i * 4 ) ) { const e = Math.min( END - 9, s0 + 4 ); if ( e <= s0 ) break; for ( let y = 43.9; y < 69.9; y += 4.35 ) { k = ( k * 5 + 3 + Math.round( s0 ) ) % 4; band( s0 + 0.03, e - 0.03, y + 0.03, Math.min( 70.1, y + 4.32 ), 0.5, A[ k ] ); } } band( 231, END - 9, 43.9, 70.1, 0.45, '#8f887f' ); }
	for ( const y of [ 50, 54.4, 58.8, 63.2 ] ) band( 236 + ( y - 50 ) * 0.8, 286, y, y + 0.95, 0.56, '#20262b' );
	for ( const [ a, b ] of [ [ 252, 245 ], [ 270, 281 ], [ 299, 292 ] ] ) line( a, 69.8, b, 44, 0.24, '#5b5652', 0.6 );
	band( END - 9, END, 43.9, 70, 0.6, '#b9cccf' ); for ( let s = END - 9; s <= END; s += 2.25 ) line( s, 43.9, s, 70, 0.16, '#2a2e31', 0.68 ); for ( let y = 47; y < 70; y += 3.3 ) line( END - 9, y, END, y, 0.14, '#2a2e31', 0.68 );
	// names (plain letters, no marks: mall-law.md article 6)
	const name = ( t, s, y, w, h, o = {} ) => { const q = at( s, 0.75 ); sign( t, ...q.p, y, q.n, w, h, { o: 0.5, big: 2, weight: 800, ...o } ); };
	name( 'T1', 17, 63.5, 6, 6.4 ); name( 'MALL OF', 17, 58.6, 7, 1.5 ); name( 'TALLINN', 17, 56.7, 7, 1.5 );
	name( 'SELVER', 51, 65.2, 10.5, 2.5, { fg: '#e32227' } ); name( 'LIDL', 51, 59.6, 8, 2.7, { fg: '#ffd400' } );
	name( 'SUPER SKYPARK', 91, 69, 15, 1.9, { bg: '#17426f', bw: 16.5, bh: 3, o: 1 } );
	name( 'T1', 99, 51.6, 13, 9.4, { fg: '#ef4f97' } ); name( 'MALL OF', 84.5, 52.4, 11.5, 2.4 ); name( 'TALLINN', 84.5, 49.2, 11.5, 2.4 );

}
