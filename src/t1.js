import { f, O0, ring, inArc, Helix, LEVELS, ROOF, DRUMS, UW, UE, VN, VS, LINK, BRIDGE, DECK, BRIDGE_P, LINK_P, COLS, ROW } from './t1-plan.js';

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
	// the names on the frame over the south front (photo from above 2023; all three on the centre's list, 22 Dec 2026)
	for ( const [ s, u, c, wd ] of [ [ 'SUPER SKYPARK', 79, '#49b4ea', 13 ], [ 'RADEMAR OUTLET', 106, '#f3f4f5', 15 ], [ 'CINAMON', 122.5, '#ff4b3e', 11 ] ] ) sign( s, u, VS, 72.6, [ 0, 1 ], wd, 1.7, { fg: c, bg: '#26282b', bw: wd + 1, bh: 2.6, o: 0.4 } );
	F.push( { t: 'bar', p: [ K( 72, VS + 0.1, 71.1 ), K( 129.5, VS + 0.1, 71.1 ) ], s: 0.18, c: '#777a7c' } );
	for ( let u = 73; u < 130; u += 8 ) F.push( { t: 'bar', p: [ K( u, VS + 0.1, 69.4 ), K( u, VS + 0.1, 73.9 ) ], s: 0.16, c: '#777a7c' } );

	// ---------- the Skywheel on the roof: 40 m across, its top 120 m above the sea ----------
	{

		const hub = [ 26.5, - 24.8 ], R = 19.6, yc = 100, p = ( a, r, o ) => K( hub[ 0 ] + r * Math.cos( a ), hub[ 1 ] + o, yc + r * Math.sin( a ) ), n = 28;
		for ( const o of [ - 0.9, 0.9 ] ) {

			F.push( { t: 'bar', p: Array.from( { length: n + 1 }, ( _, i ) => p( i * 2 * Math.PI / n, R, o ) ), s: 0.34, c: WHITE } );
			for ( let i = 0; i < 14; i ++ ) F.push( { t: 'bar', p: [ p( i * 2 * Math.PI / 14, 0.6, o * 1.6 ), p( i * 2 * Math.PI / 14, R, o ) ], s: 0.14, c: WHITE } );
			for ( const s of [ - 1, 1 ] ) F.push( { t: 'bar', p: [ K( hub[ 0 ], hub[ 1 ] + o * 2.4, yc ), K( hub[ 0 ] + s * 8.5, hub[ 1 ] + o * 6.5, 74.5 ) ], s: 0.75, c: WHITE } );

		}
		F.push( { t: 'bar', p: [ K( hub[ 0 ], hub[ 1 ] - 2.6, yc ), K( hub[ 0 ], hub[ 1 ] + 2.6, yc ) ], s: 1.5, c: WHITE } );
		for ( let i = 0; i < n; i ++ ) { const a = i * 2 * Math.PI / n, u = hub[ 0 ] + R * Math.cos( a ), y = yc + R * Math.sin( a ); F.push( { t: 'bar', p: [ K( u, hub[ 1 ], y - 2.2 ), K( u, hub[ 1 ], y - 0.2 ) ], s: 1.5, c: '#8fb3cc' } ); }

	}
	d.facade = F;

}
