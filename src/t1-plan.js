// T1 keskus, Peterburi tee 2: the parking house and its two spiral ramps (Martin, 22 Dec 2026: "the parking house and the spiral
// ramps matter most, a drift challenge can go there"). Plain numbers and the ramp's shape, no three.js: src/malls.js drives on it,
// src/t1.js draws it, scripts/malls/drive-check.mjs and scripts/t1/check.mjs test it. Sources and what is estimated:
// .claude/rules/places/t1.md.
//
// The house's own frame: u along the long walls (east, 15.2 degrees north of it), v across (south), metres from the middle of the
// west drum. An angle in a drum runs anticlockwise on the map from +u: 0 east, 90 north, 180 west, 270 south.
const TH = - 15.2 * Math.PI / 180, O = [ 2979.2, 1410.8 ];
export const U = [ Math.cos( TH ), Math.sin( TH ) ], V = [ - Math.sin( TH ), Math.cos( TH ) ];
export const f = ( u, v ) => [ O[ 0 ] + u * U[ 0 ] + v * V[ 0 ], O[ 1 ] + u * U[ 1 ] + v * V[ 1 ] ];
export const toUV = ( x, z ) => [ ( x - O[ 0 ] ) * U[ 0 ] + ( z - O[ 1 ] ) * U[ 1 ], ( x - O[ 0 ] ) * V[ 0 ] + ( z - O[ 1 ] ) * V[ 1 ] ];
export const O0 = [ O[ 0 ] * U[ 0 ] + O[ 1 ] * U[ 1 ], O[ 0 ] * V[ 0 ] + O[ 1 ] * V[ 1 ] ]; // the frame's zero for mall-kit.js (it measures from the map's)

// the six parking levels with the names on the centre's own plan (t1tallinn.com, plans of October 2025): half a shop storey each
export const LEVELS = [ [ 'P2', 'PARIIS', 48.2 ], [ 'P2A', 'MILANO', 51.7 ], [ 'P3', 'NEW YORK', 55.2 ], [ 'P3A', 'LONDON', 58.7 ], [ 'P4', 'TOKYO', 62.2 ], [ 'P4A', 'BANGKOK', 65.7 ] ];
const TOP = LEVELS.length - 1, Y = k => LEVELS[ k ][ 2 ];
export const ROOF = 69.4; // the slab over the top level, from below
export const GW = 40.78, GE = 39.85; // the yard at the way in (west drum) and at the way out (east drum), the game's own ground

// ---------- the drums ----------
// a: angle that goes on past 360, y: height there; straight between the knots. West: up from the street, east: down to it, both
// anticlockwise, as the real ones are driven.
const R0 = 4.3, R1 = 10;
const west = [ [ - 56, GW ] ], east = [];
for ( let k = 0; k <= TOP; k ++ ) { west.push( [ - 54 + 360 * ( k + 2 ), Y( k ) ], [ 16 + 360 * ( k + 2 ), Y( k ) ] ); east.push( [ 88 + 360 * k + ( k ? 4 : 0 ), Y( TOP - k ) ], [ 146 + 360 * k, Y( TOP - k ) ] ); }
west[ west.length - 1 ][ 0 ] += 4;
east.push( [ 180 + 360 * ( TOP + 2 ), GE ] );
// mouth: where the levels' bridge joins the ring; gate: the way in or out on the ground; stop: the wall across the ring behind it
export const DRUMS = [
	{ id: 'w', c: [ 0, 0 ], r0: R0, r1: R1, knots: west, mouth: [ - 48.5, 12 ], gate: [ 262, 304 ], stop: 258, g: GW, end: west[ west.length - 1 ][ 0 ], cols: [ 16, 60, 105, 150, 195, 240, 308 ] },
	{ id: 'e', c: [ 151.3, 40.8 ], r0: R0, r1: R1, knots: east, mouth: [ 96, 143 ], gate: [ 180, 246 ], stop: 250, g: GE, end: east[ 0 ][ 0 ], cols: [ 90, 50, 10, 330, 290, 252, 150 ] },
];
export const inArc = ( a, [ p, q ] ) => { a = ( ( a - p ) % 360 + 360 ) % 360; return a < q - p; };

export class Helix { // stands among a site's ramps (malls.js): at( x, z, out ) gives every turn's height there

	constructor( D ) {

		const c = f( ...D.c ); this.D = D; this.c = c; this.kind = 'spiral'; this.K = D.knots; this.w = D.r1 - D.r0;
		this.bb = [ c[ 0 ] - D.r1, c[ 0 ] + D.r1, c[ 1 ] - D.r1, c[ 1 ] + D.r1 ];

	}

	yAt( a ) { const K = this.K; if ( a < K[ 0 ][ 0 ] || a > K[ K.length - 1 ][ 0 ] ) return null; let i = 0; while ( i + 2 < K.length && a > K[ i + 1 ][ 0 ] ) i ++; const p = K[ i ], q = K[ i + 1 ]; return p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * ( a - p[ 0 ] ) / ( q[ 0 ] - p[ 0 ] ); }

	at( x, z, out ) {

		const dx = x - this.c[ 0 ], dz = z - this.c[ 1 ], r2 = dx * dx + dz * dz, D = this.D;
		if ( r2 < D.r0 * D.r0 || r2 > D.r1 * D.r1 ) return null;
		let a = Math.atan2( - ( dx * V[ 0 ] + dz * V[ 1 ] ), dx * U[ 0 ] + dz * U[ 1 ] ) * 180 / Math.PI, first = null;
		if ( a < this.K[ 0 ][ 0 ] ) a += 360;
		for ( ; a <= this.K[ this.K.length - 1 ][ 0 ]; a += 360 ) {

			const y = this.yAt( a ); if ( y === null ) continue;
			if ( ! out ) return y;
			out.push( y ); if ( first === null ) first = y;

		}

		return first;

	}

}
// a point of a drum's ring: radius and angle -> [ u, v ]
export const ring = ( D, r, a ) => [ D.c[ 0 ] + r * Math.cos( a * Math.PI / 180 ), D.c[ 1 ] - r * Math.sin( a * Math.PI / 180 ) ];

// ---------- the levels: the deck (111 x 27 m), the bridge to the west drum, the short link to the east one ----------
export const UW = 46.5, UE = 157.9, VN = - 2, VS = 24.7, LINK = [ 143.2, 150.2 ], BRIDGE = 7.6;
export const DECK = [ [ UW, VN ], [ UE, VN ], [ UE, VS ], [ 71.3, VS ], [ UW, 18 ] ];
export const BRIDGE_P = [ [ 8, VN ], [ UW, VN ], [ UW, BRIDGE ], [ 6, BRIDGE ] ], LINK_P = [ [ LINK[ 0 ], VS ], [ LINK[ 1 ], VS ], [ LINK[ 1 ], 34 ], [ LINK[ 0 ], 34 ] ];
const FLOOR = [ [ 8, VN ], [ UE, VN ], [ UE, VS ], [ LINK[ 1 ], VS ], [ LINK[ 1 ], 34 ], [ LINK[ 0 ], 34 ], [ LINK[ 0 ], VS ], [ 71.3, VS ], [ UW, 18 ], [ UW, BRIDGE ], [ 6, BRIDGE ] ];
export const COLS = Array.from( { length: 9 }, ( _, k ) => [ 74 + k * 8.125, 14.2 ] ); // down the middle row
export const ROW = [ 74, 139 ]; // the double row of bays, u
export const levelOf = y => LEVELS.findIndex( L => Math.abs( y - L[ 2 ] ) < 0.4 );
// which parking level a point stands on, off the drums ( -1: none )
export const onDeck = ( x, z, y ) => { const [ u, v ] = toUV( x, z ); return u > 14 && u < UE && v > VN && v < VS ? levelOf( y ) : - 1; };

// ---------- the west and north fronts: the outline of OSM way 418807762 from the south-west corner round to the north-east, u, v; FRONT_S: metres along it ----------
export const FRONT = [ [ -17.6, -11.0 ], [ -17.6, -38.9 ], [ -17.4, -40.3 ], [ -14.6, -51.0 ], [ -11.5, -60.3 ], [ -8.4, -66.1 ], [ -5.2, -69.8 ], [ -3.6, -71.7 ], [ 2.8, -76.9 ], [ 6.7, -79.0 ], [ 10.0, -80.7 ], [ 10.9, -81.0 ], [ 17.7, -83.3 ], [ 26.6, -84.3 ], [ 31.1, -84.3 ], [ 93.6, -84.3 ], [ 211.6, -84.2 ], [ 215.2, -83.8 ], [ 221.5, -82.3 ], [ 239.4, -69.9 ], [ 243.6, -63.2 ], [ 245.2, -59.8 ], [ 247.3, -53.9 ], [ 248.7, -47.2 ], [ 248.9, -39.6 ], [ 248.0, -33.4 ], [ 244.3, -19.9 ] ];
export const FRONT_S = FRONT.reduce( ( S, p, i ) => ( S.push( i ? S[ i - 1 ] + Math.hypot( p[ 0 ] - FRONT[ i - 1 ][ 0 ], p[ 1 ] - FRONT[ i - 1 ][ 1 ] ) : 0 ), S ), [] );
// the Skywheel: hub, height, radius of its rim; 27 cabins (the centre's page); a turn in 150 s (estimated: a ride is 12 minutes)
export const WHEEL = { hub: [ 26.5, - 24.8 ], y: 100, R: 19.6, n: 27, T: 150 };

// ---------- the site for malls.js ----------
const xz = P => P.map( q => f( ...q ).map( n => + n.toFixed( 2 ) ) );
const prism = ( P, bottom, top = 1000 ) => Object.assign( [ 'P', top, ...xz( P ).flat() ], { bottom } );
const disc = ( D, r ) => Array.from( { length: 16 }, ( _, k ) => ring( D, r, k * 22.5 ) );
// what goes of the map's own house: the drums, the bridge and the link whole; the deck only between the shops below and the roof above
export const T1_CUTS = [ ...DRUMS.map( D => prism( disc( D, 12.6 ).map( ( [ u, v ] ) => [ u, Math.max( v, - 10.65 ) ] ).filter( ( q, i, A ) => Math.hypot( q[ 0 ] - A.at( i - 1 )[ 0 ], q[ 1 ] - A.at( i - 1 )[ 1 ] ) > 0.05 ) ) ), prism( [ [ 5, - 3.3 ], [ UW + 0.1, - 3.3 ], [ UW + 0.1, 7.95 ], [ 40.8, 8.8 ], [ 5, 8.8 ] ] ), prism( [ [ 40.8, 7.9 ], [ 46.6, 7.9 ], [ 46.6, 18.6 ], [ 40.8, 17 ] ] ), prism( [ [ 142.9, 24 ], [ 150.6, 24 ], [ 150.6, 35 ], [ 142.9, 35 ] ] ),
	prism( [ [ UW, - 2.6 ], [ 158.4, - 2.6 ], [ 158.4, 25.3 ], [ 71.3, 25.3 ], [ UW, 18.4 ] ], 47.3, ROOF + 0.05 ),
	prism( [ [ 12, - 32 ], [ 38, - 32 ], [ 38, - 15 ], [ 12, - 15 ] ], 75.6 ) ]; // the lidar's stumps of the wheel's legs
// the map's photo walls (live only, from R2) of the main house and 10 m before it: the game draws these fronts itself (fronts() in t1.js), the photos lay over them.
// The south with the drums and the decks keeps its photos (v > -10.6).
export const T1_PHOTO_CUTS = [ prism( [ [ - 28, - 10.7 ], [ - 28, - 60 ], [ 0, - 95 ], [ 244, - 97 ], [ 264, - 80 ], [ 264, - 19 ] ] ) ];
export const T1_SITE = { id: 't1', name: 'T1', t1: true, style: { wall: '#8f9193', band: '#55524e', accent: '#1f5fb4', glass: '#5d7a92' }, frame: { u: U, v: V },
	blocks: [], ramps: [], garages: [], under: [], signs: [], portals: [], cut: [], c: f( 75, 12 ), r: 110,
	flats: LEVELS.map( L => ( { p: xz( FLOOR ), y: L[ 2 ] } ) ), spirals: DRUMS };

// ---------- the drift area "T1 keerdrambid" (src/poi.js): both drums, the bridge, the deck and the two yards before the gates ----------
// tight: a car slides at 25..35 km/h in a spiral of 7 m, under what counts as a drift in the city: the score reads the speed times
// this. levels: the first drift on each of the six levels is worth a style bonus (modes.js).
const T1_TEXT = '4 minutit kahel keerdrambil ja kuuel korrusel\nLäänetrumlist üles, idatrumlist alla, korrustel ümber postirea\nIga korruse esimene drift annab lisapunkte ja kasvatab kordajat\nKiirusest ära hooli: kitsas kurvis loeb nurk\nPuudutus poolitab kordaja, kokkupõrge kaotab kombo';
export const T1_ZONE = ( () => {

	const P = [], [ w, e ] = DRUMS, add = ( u, v ) => P.push( ...f( u, v ).map( n => + n.toFixed( 1 ) ) ), arc = ( D, a, b, s ) => { for ( ; a <= b; a += s ) add( ...ring( D, 11, a ) ); };
	arc( w, 14, 240, 22 ); add( - 9, 11 ); add( - 9, 20 ); add( 6, 20 ); add( 10.5, 8.6 ); add( 41.5, 8.6 ); add( 46.5, 18.6 ); add( 71.3, 25.4 ); add( 142.6, 25.4 ); add( 142.6, 34 );
	arc( e, 150, 212, 20 ); add( 140.5, 54 ); add( 147, 54 ); arc( e, 250, 450, 22 ); add( 150.8, 25.4 ); add( 158.4, 25.4 ); add( 158.4, - 2.4 );
	const s = f( - 3.4, 14.6 ), t = f( 1.5, 8.8 );
	return { id: 't1', name: 'T1 keerdrambid', rings: [ P ], start: [ s[ 0 ], s[ 1 ], Math.atan2( t[ 0 ] - s[ 0 ], t[ 1 ] - s[ 1 ] ) ], area: 4470, tight: 1.8, levels: true, text: T1_TEXT };

} )();
