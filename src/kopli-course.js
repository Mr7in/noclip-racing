// Kopli vigursõit: the course's geometry, no three.js in here (scripts/kopli/course-check.mjs draws it over a raster of
// what the game has in BLRT's yard). The yard itself is src/kopli.js, the ships src/ships.js.
// Three frames, all read off the game's own data (public/harbour.json's quay edges, a 2 m probe of the map's buildings):
//   q( s, d )  the south basin's north quay: s metres along its edge from the basin's north-west corner (south-east is +),
//              d metres inland from the edge. The scrap quay west of the corner lies on the same line (s < 0).
//   h( a, c )  the plate hall (the blue-roofed hall between the scrap yard and the white tent halls): a along it from its
//              middle (south-east is +), c across (north-east, away from the water, is +)
//   sh( X, W ) the bulk carrier at the quay: X from amidships towards the bow, W from the centre line towards the quay
import { kicker } from './vigur-rules.js';

export const Q0 = [ - 4994, - 2738 ], QU = [ 0.840, 0.542 ], QN = [ 0.542, - 0.840 ];
export const q = ( s, d ) => [ Q0[ 0 ] + QU[ 0 ] * s + QN[ 0 ] * d, Q0[ 1 ] + QU[ 1 ] * s + QN[ 1 ] * d ];
export const toQ = ( x, z ) => [ ( x - Q0[ 0 ] ) * QU[ 0 ] + ( z - Q0[ 1 ] ) * QU[ 1 ], ( x - Q0[ 0 ] ) * QN[ 0 ] + ( z - Q0[ 1 ] ) * QN[ 1 ] ];

// the hall: 117 x 36 m, a door 10 m wide and 6.2 m high in the middle of each gable
export const HALL = { o: [ - 5003.3, - 2893.6 ], u: [ 0.855, 0.518 ], n: [ 0.518, - 0.855 ], half: 58.5, hw: 18, door: 10, doorH: 6.2, eaves: 10.5, ridge: 13.5 };
export const h = ( a, c ) => [ HALL.o[ 0 ] + a * HALL.u[ 0 ] + c * HALL.n[ 0 ], HALL.o[ 1 ] + a * HALL.u[ 1 ] + c * HALL.n[ 1 ] ];
export const toH = ( x, z ) => [ ( x - HALL.o[ 0 ] ) * HALL.u[ 0 ] + ( z - HALL.o[ 1 ] ) * HALL.u[ 1 ], ( x - HALL.o[ 0 ] ) * HALL.n[ 0 ] + ( z - HALL.o[ 1 ] ) * HALL.n[ 1 ] ];

// the ship the course jumps onto: the bulk carrier without her cranes and hatch covers (cargo_ships.glb `bulk`), drawn 204 m
// long (1.2 times the model: a car lands 43..59 m past the ramp's lip and needs the rest of her main deck to slow down, turn
// round the post and line up for the ramp off), moored port side to the quay with her bow to the south-east as the red bulk
// carrier lay there in April 2023. Heights over the keel at that size: main deck 18.48, bulwark 19.3, forecastle deck 19.3
// (from X 60), the deckhouse's front at X -56.
// deck: the main deck's height in the game, 1.65 m over the quay (3.5): low enough to jump onto from a 3.3 m ramp.
export const SHIP = { s: 159, d: - 19.2, len: 204, half: 18, deck: 5.15, aft: - 55, fore: 60, bow: 100, fc: 0.84, hw: 17, modelDeck: 18.48 };
export const sh = ( X, W ) => q( SHIP.s + X, SHIP.d + W );
export const toShip = ( x, z ) => { const [ s, d ] = toQ( x, z ); return [ s - SHIP.s, d - SHIP.d ]; };
// the forecastle deck's half width (it runs to a point at the stem)
const fcHalf = X => Math.max( 0, 16.2 - ( X - SHIP.fore ) * 0.42 );
// the deck's height under ( x, z ), or null off it: the main deck, a 4 m plate up to the forecastle, the forecastle
export function deckY( x, z ) {

	const [ X, W ] = toShip( x, z );
	if ( X < SHIP.aft || X > SHIP.bow || Math.abs( W ) > SHIP.hw ) return null;
	if ( X <= SHIP.fore - 4 ) return SHIP.deck;
	if ( X <= SHIP.fore ) return SHIP.deck + SHIP.fc * ( X - SHIP.fore + 4 ) / 4;
	return Math.abs( W ) <= fcHalf( X ) ? SHIP.deck + SHIP.fc : null;

}

// the floating dock in the south basin (the western of BLRT's two in the 2023 photo): middle, the way its length runs, length, width,
// the pontoon deck's and the side walls' height (the sea is at 0)
export const DOCK = { x: - 4658, z: - 2388, ux: - 0.387, uz: 0.922, len: 160, w: 44, floor: 2.2, top: 13.5 };

const rot = ( v, deg, n ) => { const c = Math.cos( deg * Math.PI / 180 ), s = Math.sin( deg * Math.PI / 180 ); return [ v[ 0 ] * c + n[ 0 ] * s, v[ 1 ] * c + n[ 1 ] * s ]; };
// The ramp onto the ship: on the quay, its lip 3.9 m inside the quay's edge, turned 28 degrees towards the water: the one
// straight line that reaches it runs between the two quay houses (8 m from either) out of the open yard. Its flight crosses the
// ship's side 11 m past the lip, 10 m forward of the deckhouse, and comes down on the main deck 43..59 m past it (the rally car,
// 69..86 km/h at the lip), from 8 m inside the near side to the centre line.
const U1 = rot( QU, - 28, QN ), ON_LIP = q( 104, 3.9 );
export const K_ON = kicker( ON_LIP[ 0 ], ON_LIP[ 1 ], U1[ 0 ], U1[ 1 ], { len: 20, h: 3.3, w: 7.5, back: 1.2, arch: false, own: true, name: 'ON' } );
// The ramp off her: on the main deck by the port side, turned 45 degrees towards the quay; from 35 km/h a car clears the
// bulwark, the gap and the quay's edge
const U2 = rot( QU, 45, QN ), OFF_LIP = sh( 54.5, 11.5 );
export const K_OFF = kicker( OFF_LIP[ 0 ], OFF_LIP[ 1 ], U2[ 0 ], U2[ 1 ], { len: 9, h: 1.5, w: 6, back: 1.0, arch: false, deck: true, name: 'OFF' } );

// headings turn clockwise on the map (x east, z south) by `deg`; the way to the right of a heading
const cw = ( v, deg ) => { const c = Math.cos( deg * Math.PI / 180 ), s = Math.sin( deg * Math.PI / 180 ); return [ v[ 0 ] * c - v[ 1 ] * s, v[ 0 ] * s + v[ 1 ] * c ]; };
const rightOf = v => [ - v[ 1 ], v[ 0 ] ];
// an arc from p with heading v, radius r, through deg degrees to the right (dir 1) or left (dir -1): points every 3 m, -> [ end, heading, centre ]
function arc( out, p, v, r, deg, dir ) {

	const n = rightOf( v ), c = [ p[ 0 ] + n[ 0 ] * r * dir, p[ 1 ] + n[ 1 ] * r * dir ], k = Math.max( 2, Math.ceil( deg * Math.PI / 180 * r / 3 ) );
	let e = p, w = v;
	for ( let i = 1; i <= k; i ++ ) { w = cw( v, dir * deg * i / k ); const m = rightOf( w ); e = [ c[ 0 ] - m[ 0 ] * r * dir, c[ 1 ] - m[ 1 ] * r * dir ]; out.push( e ); }
	return [ e, w, c ];

}

// The run-up to the ship ramp is one straight line, 150 m long, across the open yard between the hall and the quay houses:
// ap( t ) is the point t metres before the lip. A slalom of four cones stands on it, the last 64 m before the ramp's foot.
export const ap = ( t, side = 0 ) => { const n = rightOf( U1 ); return [ K_ON.x - U1[ 0 ] * t + n[ 0 ] * side, K_ON.z - U1[ 1 ] * t + n[ 1 ] * side ]; };
const SL = [ 138, 120, 102, 84 ];
// Between the hall's far door and that line: a sweep to the right through 210 degrees (R1) until the car heads back along
// the line's own direction, 8 m straight, and a turn back to the left round a pillar (R2) onto the line. Where the sweep
// starts (A0 metres along the hall's axis) follows from that: the turn back has to end ON the line.
const R1 = 18, R2 = 13.35, LO = 8, BACK = [ - U1[ 0 ], - U1[ 1 ] ];
const cross = ( a, b ) => a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ];
const SWEEP = ( () => { let d = Math.atan2( cross( HALL.u, BACK ), HALL.u[ 0 ] * BACK[ 0 ] + HALL.u[ 1 ] * BACK[ 1 ] ) * 180 / Math.PI; if ( d < 0 ) d += 360; return d; } )(); // degrees clockwise from the hall's axis to the way back
const A0 = ( () => {

	// everything after the sweep's start, as an offset from it: the sweep's end, LO straight, across the turn back
	const nu = rightOf( HALL.u ), nb = rightOf( BACK ), K = [ nu[ 0 ] * R1 - nb[ 0 ] * R1 + BACK[ 0 ] * LO - nb[ 0 ] * 2 * R2, nu[ 1 ] * R1 - nb[ 1 ] * R1 + BACK[ 1 ] * LO - nb[ 1 ] * 2 * R2 ];
	const o = h( 0, 0 ), e = [ o[ 0 ] + K[ 0 ] - K_ON.x, o[ 1 ] + K[ 1 ] - K_ON.z ];
	return - cross( e, U1 ) / cross( HALL.u, U1 );

} )();
const turnBack = ( () => { const P = []; let [ e, v ] = arc( P, h( A0, 0 ), HALL.u, R1, SWEEP, 1 ); e = [ e[ 0 ] + v[ 0 ] * LO, e[ 1 ] + v[ 1 ] * LO ]; const [ end, , c ] = arc( [], e, v, R2, 180, - 1 ); return { c, end, far: [ c[ 0 ] + v[ 0 ] * R2, c[ 1 ] + v[ 1 ] * R2 ] }; } )();
const DECK_POST = [ 24, 0 ]; // the pillar on the ship's centre line, passed on the far (starboard) side
export const COURSE = {
	id: 'vigur-kopli', name: 'Kopli vigursõit', label: 'KOPLI VIGURSÕIT', gw: 9,
	intro: 'Järgi türkiissiniseid nooli BLRT laevatehases\nLäbi plekihalli, tagasipööre ümber posti\nSlaalom ja kai äärest hüpe kaubalaeva tekile\nTekil ümber posti ja hüpe tagasi kaile\nFiniš on teises kohas kui start: peatu kollases STOP-kastis, kell käib, kuni auto seisab\nIga maha sõidetud koonus: +1 sekund',
	slalom: SL.map( t => ap( t ) ),
	kickers: [ K_ON, K_OFF ],
	pillars: [ [ ...turnBack.c, 1.3, 3.6 ], [ ...sh( ...DECK_POST ), 1.2, 3.4 ] ],
	turn: turnBack,
	// a gate on the far side of the turn back and beside the ship's pillar: neither can be left out
	must: [ turnBack.far, sh( DECK_POST[ 0 ], - 5.2 ) ],
	// the gate at the deck pillar is the whole far side of the deck, from the pillar to the boxes along her side: a car comes down
	// anywhere across 10 m and bounces, and a gate as wide as the line's own missed one run in nine that passed the pillar correctly
	deckGate: { at: sh( DECK_POST[ 0 ], - 7.7 ), w: 14 },
	// world points of the run, in driving order: an open line from the quay north-west of the hall to the stop box on the
	// ship quay
	points() {

		const P = [ h( - 88, 0 ), h( - 70, 0 ), h( - 58.5, 0 ), h( - 30, 0 ), h( 0, 0 ), h( 30, 0 ), h( 58.5, 0 ), h( A0 - 12, 0 ), h( A0, 0 ) ];
		let [ e, v ] = arc( P, h( A0, 0 ), HALL.u, R1, SWEEP, 1 ); // out of the hall and round to the right, until the car heads back
		e = [ e[ 0 ] + v[ 0 ] * LO, e[ 1 ] + v[ 1 ] * LO ]; P.push( e );
		arc( P, e, v, R2, 180, - 1 ); // the turn back to the left round the pillar, onto the run-up's line
		P.push( ap( 144 ), ...SL.map( ( t, i ) => ap( t, i % 2 ? 3.2 : - 3.2 ) ), ap( 68 ), ap( 50 ), ap( 35 ), ap( 20 ), ap( 10 ), ap( 0 ) );
		// the flight onto the deck, round the far side of the pillar, the ramp off her
		// (on the deck the line keeps the flight's own heading for 20 m, then bends 28 degrees over 20 m: the first deck line turned that much in
		// 12 m right where the car comes down, and a driver who braked for it spun)
		P.push( ap( - 14 ), ap( - 30 ), sh( - 14, 1.3 ), sh( - 6, - 2.9 ), sh( 4, - 5 ), sh( 14, - 5.5 ), sh( DECK_POST[ 0 ], - 5.2 ) );
		arc( P, sh( 30, - 4.76 ), QU, 20, 45, - 1 ); // left, towards the quay, onto the line of the ramp off her
		P.push( sh( 48.1, 5.1 ), sh( 54.5, 11.5 ) );
		// the flight back to the quay and round to the right along it
		P.push( sh( 66, 24.5 ), q( 238, 14 ), q( 252, 19 ), q( 268, 21 ), q( 286, 21 ) );
		return P;

	},
};

let pathCache = null;
// the run smoothed (corner cutting, twice, the ends kept) and laid out again at 3 m; the last point is the finish line
export function coursePath() {

	if ( pathCache ) return pathCache;
	let Q = COURSE.points();
	for ( let it = 0; it < 2; it ++ ) {

		const R = [ Q[ 0 ] ];
		for ( let i = 0; i + 1 < Q.length; i ++ ) { const a = Q[ i ], b = Q[ i + 1 ]; R.push( [ a[ 0 ] * 0.75 + b[ 0 ] * 0.25, a[ 1 ] * 0.75 + b[ 1 ] * 0.25 ], [ a[ 0 ] * 0.25 + b[ 0 ] * 0.75, a[ 1 ] * 0.25 + b[ 1 ] * 0.75 ] ); }
		R.push( Q[ Q.length - 1 ] );
		Q = R;

	}

	const out = []; let carry = 0;
	for ( let i = 0; i + 1 < Q.length; i ++ ) {

		const a = Q[ i ], b = Q[ i + 1 ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
		let s = carry;
		while ( s < L ) { out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * s / L, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * s / L ] ); s += 3; }
		carry = s - L;

	}

	const e = Q[ Q.length - 1 ], l = out[ out.length - 1 ];
	if ( Math.hypot( e[ 0 ] - l[ 0 ], e[ 1 ] - l[ 1 ] ) > 1 ) out.push( e ); else out[ out.length - 1 ] = e;
	return ( pathCache = out );

}

// in the air: past a ramp's lip until the line is over the deck (the first flight) or over the quay again (the second)
export function inAir( x, z ) {

	const on = deckY( x, z ) !== null, [ s, d ] = toQ( x, z );
	const u1 = ( x - K_ON.x ) * K_ON.dx + ( z - K_ON.z ) * K_ON.dz, u2 = ( x - K_OFF.x ) * K_OFF.dx + ( z - K_OFF.z ) * K_OFF.dz;
	if ( u1 > 0 && u1 < 60 && s < SHIP.s + 10 && ( ! on || u1 < 26 ) ) return true;
	if ( u2 > 0 && u2 < 22 && s > SHIP.s + 40 ) return true;
	return ! on && d < 0; // (over the water)

}

// the course for the game's circuit machinery (gates, ghost, leaderboards), as bussipark-course.js: one gate per slalom cone,
// standing off the line on the side the line passes it; gates on straights only; one at each ramp's foot, none in the air
const SL_OUT = 6;
export function kopliTracks( hY ) {

	const C = coursePath(), D = COURSE, n = C.length, pts = [];
	for ( const [ x, z ] of C ) { const dk = deckY( x, z ); pts.push( + x.toFixed( 2 ), + z.toFixed( 2 ), + ( dk !== null || inAir( x, z ) ? ( dk ?? SHIP.deck ) : hY ? Math.max( 2, hY( x, z ) ) : 3.5 ).toFixed( 2 ) ); }
	let len = 0;
	for ( let i = 0; i + 1 < n; i ++ ) len += Math.hypot( C[ i + 1 ][ 0 ] - C[ i ][ 0 ], C[ i + 1 ][ 1 ] - C[ i ][ 1 ] );
	const near = ( x, z ) => { let k = 0, bd = Infinity; for ( let i = 0; i < n; i ++ ) { const d = ( C[ i ][ 0 ] - x ) ** 2 + ( C[ i ][ 1 ] - z ) ** 2; if ( d < bd ) { bd = d; k = i; } } return k; };
	const sg = D.slalom.map( ( [ cx, cz ] ) => {

		const k = near( cx, cz );
		const a = C[ Math.max( 0, k - 1 ) ], b = C[ Math.min( n - 1, k + 1 ) ], L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1;
		let nx = - ( b[ 1 ] - a[ 1 ] ) / L, nz = ( b[ 0 ] - a[ 0 ] ) / L;
		if ( ( C[ k ][ 0 ] - cx ) * nx + ( C[ k ][ 1 ] - cz ) * nz < 0 ) { nx = - nx; nz = - nz; }
		return { k, x: cx + nx * SL_OUT, z: cz + nz * SL_OUT, w: 2 * ( SL_OUT - 2 ) };

	} );
	const turn = k => { const a = C[ Math.max( 0, k - 3 ) ], b = C[ k ], c = C[ Math.min( n - 1, k + 3 ) ]; let d = Math.atan2( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) - Math.atan2( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); while ( d > Math.PI ) d -= 2 * Math.PI; while ( d < - Math.PI ) d += 2 * Math.PI; return Math.abs( d ); };
	const gates = [ { k: 0, w: 0, xz: null } ];
	const far = ( k, d ) => gates.every( g => Math.abs( g.k - k ) >= d ) && sg.every( g => Math.abs( g.k - k ) >= 6 );
	for ( const g of sg ) gates.push( { k: g.k, w: g.w, xz: [ + g.x.toFixed( 2 ), + g.z.toFixed( 2 ) ] } );
	D.must.forEach( ( [ x, z ], i ) => gates.push( i === 1 ? { k: near( x, z ), w: D.deckGate.w, xz: D.deckGate.at.map( v => + v.toFixed( 2 ) ) } : { k: near( x, z ), w: 0, xz: null } ) );
	gates.push( { k: n - 1, w: 0, xz: null } ); // the finish line
	for ( let k = 14; k < n - 10; k += 14 ) {

		let best = - 1;
		for ( let j = 0; j <= 5 && best < 0; j ++ ) for ( const p of [ k + j, k - j ] ) if ( p > 6 && p < n - 8 && turn( p ) < 0.06 && far( p, 9 ) && ! inAir( ...C[ p ] ) && deckY( ...C[ p ] ) === null
			&& ! D.kickers.some( K => { const u = ( C[ p ][ 0 ] - K.x ) * K.dx + ( C[ p ][ 1 ] - K.z ) * K.dz; return u > - K.len - 4 && u < 45 && Math.abs( - ( C[ p ][ 0 ] - K.x ) * K.dz + ( C[ p ][ 1 ] - K.z ) * K.dx ) < 12; } ) ) { best = p; break; }
		if ( best >= 0 ) gates.push( { k: best, w: 0, xz: null } );

	}

	// a gate at each ramp's foot (the ramp has to be taken)
	for ( const K of D.kickers ) { const k = near( K.x - K.dx * ( K.len + 2 ), K.z - K.dz * ( K.len + 2 ) ); for ( let i = gates.length - 1; i > 0; i -- ) if ( ! gates[ i ].xz && gates[ i ].k < n - 1 && Math.abs( gates[ i ].k - k ) < 6 ) gates.splice( i, 1 ); gates.push( { k, w: 0, xz: null } ); }
	gates.sort( ( a, b ) => a.k - b.k );
	const gws = gates.map( g => g.w ), gxz = gates.map( g => g.xz );
	return [ { id: D.id, name: D.name, intro: D.intro, len: Math.round( len ), pts, gates: gates.map( g => g.k ), gws, gxz, gw: D.gw, noArrows: true, gym: true, open: true } ];

}
