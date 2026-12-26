// The two slippery tracks (libedarajad) of the game's map: their shape, their ice and their courses, with no scene and no mesh
// (src/place-rules.js asks it too). The meshes are src/ice.js. Notes: .claude/rules/places/ice.md
//   Männiku: Autosõit's track, Karjääri tee 5 (OSM way 1123436312), read off the 10 cm orthophoto of April 2023 (sheets 577540, 578540)
//   Laitse:  LaitseRallyPark's training ground (OSM way 1105827275), off the orthophoto and the park's own dimensioned drawing
//            (laitserallypark.ee, "Libedaraja skeem")
// In the real world both are artificial slippery surfaces, a part of the yard. In the game the ice covers all of the driving area, so a course fits on it.
import { corridor } from './vigur-rules.js';
import { smoothPath, bussiparkTracks } from './bussipark-course.js';

export const inPoly = ( P, x, z ) => { let q = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) { const a = P[ i ], b = P[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) q = ! q; } return q; };
const frame = ( O, A ) => { const B = [ - A[ 1 ], A[ 0 ] ]; return ( a, b ) => [ O[ 0 ] + a * A[ 0 ] + b * B[ 0 ], O[ 1 ] + a * A[ 1 ] + b * B[ 1 ] ]; };
// a circle round c: from angle t0 to t1 in degrees, 0 = east, 90 = south
function ring( out, c, r, t0, t1, step = 3 ) { const n = Math.max( 2, Math.ceil( Math.abs( t1 - t0 ) * Math.PI / 180 * r / step ) ); for ( let i = 0; i <= n; i ++ ) { const t = ( t0 + ( t1 - t0 ) * i / n ) * Math.PI / 180; out.push( [ c[ 0 ] + Math.cos( t ) * r, c[ 1 ] + Math.sin( t ) * r ] ); } }

// ---------- Männiku ----------
const MP = [ - 1872.5, 11147 ], MQ = [ - 1840.5, 10976 ], MS = - 1862; // the post in the circle painted there in the real world; the second post; the slalom's line
const MAN = {
	key: 'manniku', C: [ - 1856, 11000 ],
	// the exam yard's dark asphalt north of the ice (the map has pale hard ground there, on which no run may start)
	lot: [ [ - 1881.5, 10806 ], [ - 1840, 10806 ], [ - 1840, 10893 ], [ - 1826.8, 10893 ], [ - 1826.4, 10907 ], [ - 1871.4, 10907 ], [ - 1871.5, 10903.4 ], [ - 1881.5, 10903 ] ],
	ice: [ [ - 1871.2, 10906 ], [ - 1870.6, 10925 ], [ - 1872.2, 10990 ], [ - 1874.6, 11020 ], [ - 1879.5, 11100 ], [ - 1884, 11140 ], [ - 1885.5, 11157 ], [ - 1881.5, 11166 ], [ - 1875, 11168.8 ], [ - 1868.4, 11165.4 ], [ - 1863.6, 11154.6 ], [ - 1859.6, 11129.6 ], [ - 1853.6, 11079.8 ], [ - 1846.6, 11044.8 ], [ - 1840.5, 11021 ], [ - 1831, 11019.4 ], [ - 1828, 10950 ], [ - 1825.4, 10915 ], [ - 1826.6, 10906 ] ],
	open: [ 18 ], // the ice's sides without a snow bank (index of a side's first point): the way on from the yard
	keep: [ [ - 1882, 10806 ], [ - 1840, 10806 ], [ - 1840, 10893 ], [ - 1826, 10893 ], [ - 1824, 10915 ], [ - 1828, 11021 ], [ - 1840, 11023 ], [ - 1857, 11130 ], [ - 1862, 11158 ], [ - 1875, 11171 ], [ - 1887, 11160 ], [ - 1873, 10990 ], [ - 1872, 10904 ], [ - 1882, 10903 ] ],
	board: [ - 1836.5, 10897, 0, - 1 ], // the sign: where, the way it faces
	D: {
		id: 'vigur-manniku', name: 'Männiku libedarada', label: 'MÄNNIKU LIBEDARADA', gw: 8,
		intro: 'Autokooli libedarada Männikul, vigursõit jääl\nTavarehvidega ülilibe: pane alla naelrehvid\nSlaalom, sõõrik ümber lõunaotsa posti, teine sõõrik tagasiteel\nPidurda varakult: STOP-kast on ka jää peal\nIga maha sõidetud koonus: +1 sekund',
		slalom: [ 0, 1, 2, 3 ].map( i => [ MS, 10930 + i * 20 ] ), kickers: [],
		pillars: [ [ ...MP, 1.2, 3.4 ], [ ...MQ, 1.2, 3.4 ] ],
		must: [ [ MP[ 0 ], MP[ 1 ] + 7.8 ], [ MQ[ 0 ] + 8.6, MQ[ 1 ] ] ],
		points() {

			const Q = [ [ MS, 10848 ], [ MS, 10862 ], [ MS, 10885 ], [ MS, 10908 ] ];
			this.slalom.forEach( ( [ x, z ], i ) => Q.push( [ x + ( i % 2 ? 5 : - 5 ), z ] ) );
			Q.push( [ - 1865, 11008 ], [ - 1869.5, 11030 ], [ - 1873.5, 11062 ], [ - 1876.4, 11095 ], [ - 1879.6, 11125 ] );
			ring( Q, MP, 7.8, 185, - 350 ); // down its west side and to the left round the post, a turn and a half
			Q.push( [ - 1864, 11130 ], [ - 1861.2, 11105 ], [ - 1858.4, 11080 ], [ - 1853.6, 11050 ], [ - 1849.6, 11020 ], [ - 1849.4, 10998 ] );
			ring( Q, MQ, 8.6, 175, 535 ); // up its west side and to the right round the second post, one turn
			Q.push( [ - 1849, 10966 ], [ - 1848.6, 10956 ], [ - 1848.4, 10946 ], [ - 1848.4, 10938 ] );
			return Q;

		},
	},
	words: [ [ 'SLAALOM', MS, 10915 ], [ 'SÕÕRIK', - 1877, 11101 ], [ 'SÕÕRIK', - 1849.6, 11006 ] ],
};

// ---------- LaitseRallyPark ----------
const lf = frame( [ - 21509, 29569 ], [ 0.98823, - 0.15299 ] ); // a along the yard to the east, b across it to the south
const LP = lf( 42, 3.5 ), LQ = lf( 122, - 14 );
const LAI = {
	key: 'laitse', C: [ - 21400, 29550 ],
	// the yard's asphalt: the map has a lawn there
	lot: [ [ - 21517, 29542 ], [ - 21440, 29529.4 ], [ - 21380, 29520.6 ], [ - 21321, 29511.6 ], [ - 21313, 29495 ], [ - 21305, 29486 ], [ - 21300, 29489 ], [ - 21306.5, 29507 ], [ - 21301, 29528 ], [ - 21295, 29549 ], [ - 21257, 29552 ], [ - 21252, 29553 ], [ - 21252, 29565 ], [ - 21290, 29566 ], [ - 21340, 29573 ], [ - 21400, 29582 ], [ - 21440, 29589 ], [ - 21498, 29596.5 ], [ - 21501, 29590 ] ],
	ice: [ [ - 21514.4, 29543.4 ], [ - 21440, 29531.2 ], [ - 21380, 29522.4 ], [ - 21331, 29514.8 ], [ - 21322, 29568.8 ], [ - 21340, 29571.4 ], [ - 21400, 29580.4 ], [ - 21440, 29587.3 ], [ - 21497, 29594.7 ], [ - 21499.4, 29589.4 ] ],
	open: [ 3 ],
	patch: [ [ - 21417, 29551.5 ], [ - 21405, 29551.5 ], [ - 21398, 29540.5 ], [ - 21385, 29544.5 ], [ - 21376, 29546 ], [ - 21365, 29544 ], [ - 21353, 29540 ], [ - 21346, 29552 ], [ - 21334, 29552 ], [ - 21334, 29560 ], [ - 21417, 29559 ] ], // the real artificial surface: clear, blue ice
	keep: null,
	board: [ - 21318.5, 29515.5, 0.95, 0.3 ],
	D: {
		id: 'vigur-laitse', name: 'Laitse libedarada', label: 'LAITSE LIBEDARADA', gw: 8,
		intro: 'LaitseRallyPargi õppeväljak, vigursõit jääl\nTavarehvidega ülilibe: pane alla naelrehvid\nSlaalom viie koonuse vahel, kaks sõõrikut ümber postide\nPidurda varakult: STOP-kast on ka jää peal\nIga maha sõidetud koonus: +1 sekund',
		slalom: [ 164, 144, 124, 104, 84 ].map( a => lf( a, 15 ) ), kickers: [],
		pillars: [ [ ...LP, 1.2, 3.4 ], [ ...LQ, 1.2, 3.4 ] ],
		must: [ lf( 42 - 10.5, 3.5 ), lf( 122, - 23 ) ],
		points() {

			const Q = [ lf( 232, 25 ), lf( 222, 23.6 ), lf( 208, 20.6 ), lf( 194, 17.4 ), lf( 182, 15.4 ) ];
			this.slalom.forEach( ( p, i ) => { const a = 164 - i * 20; Q.push( lf( a, 15 + ( i % 2 ? - 5 : 5 ) ) ); } );
			Q.push( lf( 68, 14.4 ), lf( 56, 14.2 ) );
			const R = []; ring( R, [ 0, 0 ], 10.5, 85, 630 ); // west past its south side and to the right round the post, a turn and a half
			for ( const [ a, b ] of R ) Q.push( lf( 42 + a, 3.5 + b ) );
			Q.push( lf( 58, - 6.6 ), lf( 76, - 5.6 ), lf( 94, - 5 ), lf( 108, - 5 ) );
			const S = []; ring( S, [ 0, 0 ], 9, 95, - 270 ); // east past its south side and to the left round the second post, one turn
			for ( const [ a, b ] of S ) Q.push( lf( 122 + a, - 14 + b ) );
			Q.push( lf( 132, - 5.4 ), lf( 142, - 6.4 ), lf( 150, - 7.2 ) );
			return Q;

		},
	},
	words: [ [ 'SLAALOM', ...lf( 178, 15 ) ], [ 'SÕÕRIK', ...lf( 63, 14.3 ) ], [ 'SÕÕRIK', ...lf( 98, - 5 ) ] ],
};
LAI.keep = LAI.lot;

export const ICE_SITES = [ MAN, LAI ];
for ( const S of ICE_SITES ) {

	const P = S.ice; S.box = [ Math.min( ...S.keep.map( p => p[ 0 ] ) ) - 4, Math.min( ...S.keep.map( p => p[ 1 ] ) ) - 4, Math.max( ...S.keep.map( p => p[ 0 ] ) ) + 4, Math.max( ...S.keep.map( p => p[ 1 ] ) ) + 4 ];
	S.near = ( x, z ) => x > S.box[ 0 ] && x < S.box[ 2 ] && z > S.box[ 1 ] && z < S.box[ 3 ];
	S.onIce = ( x, z ) => S.near( x, z ) && inPoly( P, x, z );
	S.onLot = ( x, z ) => !! S.lot && S.near( x, z ) && inPoly( S.lot, x, z );
	S.D.ink = ( x, z ) => S.onIce( x, z ) ? '#0d3c5c' : null;
	S.D.noCone = ( x, z ) => S.onIce( x, z ) ? bankAt( S, x, z ) > 0.01 : ! S.onLot( x, z );
	S.path = () => S._path || ( S._path = smoothPath( S.D.points() ) );
	S.tracks = hY => bussiparkTracks( hY, S.path(), S.D ).map( T => ( { ...T, ice: true } ) );

}
// the snow bank round the ice: BANK_W wide, BANK_H high, soft enough to drive over. Its height at a point on the ice (0 inside it)
export const BANK_W = 2.2, BANK_H = 0.16;
export function bankAt( S, x, z ) {

	let d2 = BANK_W * BANK_W; const P = S.ice;
	for ( let i = 0; i < P.length; i ++ ) {

		if ( S.open.includes( i ) ) continue;
		const a = P[ i ], b = P[ ( i + 1 ) % P.length ], dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ) ) );
		d2 = Math.min( d2, ( x - a[ 0 ] - dx * t ) ** 2 + ( z - a[ 1 ] - dz * t ) ** 2 );

	}

	const s = Math.sin( Math.PI * Math.sqrt( d2 ) / BANK_W );
	return BANK_H * s * s;

}

// no tree, lamp or sign of the map on either yard (and none in the course's lane); no parked car
export const iceClear = ( x, z ) => ICE_SITES.some( S => S.near( x, z ) && ( inPoly( S.keep, x, z ) || ( S.lane || ( S.lane = corridor( [ S.path() ], 5.5 ) ) )( x, z ) ) );
export const iceSiteAt = ( x, z, r = 0 ) => ICE_SITES.find( S => x > S.box[ 0 ] - r && x < S.box[ 2 ] + r && z > S.box[ 1 ] - r && z < S.box[ 3 ] + r ) || null;
