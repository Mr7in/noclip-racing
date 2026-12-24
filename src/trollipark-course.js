// Trollipargi vigursõit (Martin, 23 Dec 2026: "ehita välja paldiski mnt 48 trollipark ... lisa sinna ka gymkhana rada"): the course's
// geometry, no three.js in here. The yard is src/trollipark.js on the bus depot's class.
// Frame: f( a, b ), square to the halls: a metres east-north-east, b metres south-south-east from the middle of the big hall. Free ground:
// the yard between the halls (b -72..-32, a -48..60), the lane along the big hall (a 49..67), a grass verge (a 68..77, b -84..47), the lane
// behind it (a 79..104, b -92..47).
import { kicker } from './vigur-rules.js';
import { smoothPath, bussiparkTracks } from './bussipark-course.js';

const O = [ - 1690, 545 ], A = [ 0.842, - 0.5395 ], B = [ 0.5395, 0.842 ];
export const f = ( a, b ) => [ O[ 0 ] + a * A[ 0 ] + b * B[ 0 ], O[ 1 ] + a * A[ 1 ] + b * B[ 1 ] ];
function ringF( out, a, b, r, t0, t1, step = 3 ) { // t 0 = +a, 90 = +b; t rising turns right

	const n = Math.max( 2, Math.ceil( Math.abs( t1 - t0 ) * Math.PI / 180 * r / step ) );
	for ( let i = 0; i <= n; i ++ ) { const t = ( t0 + ( t1 - t0 ) * i / n ) * Math.PI / 180; out.push( f( a + Math.cos( t ) * r, b + Math.sin( t ) * r ) ); }

}

const SL = [ - 14, 0, 14, 28 ], SB = - 52;
const K1 = kicker( ...f( 91, - 34 ), B[ 0 ], B[ 1 ], { len: 19, h: 3.3, w: 7.5, back: 1.2, arch: false, own: true, name: 'T1' } ); // south over three trolleys (3.7 m high)
const POST = [ 89.5, 17 ];
const over = ( k, n ) => Array.from( { length: n }, ( _, i ) => [ k.x + k.dx * ( 4.3 + i * 3.2 ), k.z + k.dz * ( 4.3 + i * 3.2 ), - k.dz, k.dx ] );
export const COURSE = {
	id: 'vigur-trollipark', name: 'Trollipargi vigursõit', label: 'TROLLIPARGI VIGURSÕIT', gw: 8.5,
	intro: 'Järgi türkiissiniseid nooli Paldiski mnt trollipargis\nSlaalom trollide vahel, tagasipööre ümber haljasriba\nHüpe üle kolme trolli, sõõrik ümber posti\nPeatu kollases STOP-kastis\nIga maha sõidetud koonus: +1 sekund',
	slalom: SL.map( a => f( a, SB ) ),
	kickers: [ K1 ],
	buses: over( K1, 3 ), // [ x, z, nose x, nose z ]
	pillars: [ [ ...f( ...POST ), 1.3, 3.6 ] ],
	must: [ f( POST[ 0 ], POST[ 1 ] + 10 ) ],
	// east through the slalom between the halls, left round the verge's north end, south over the trolleys, a turn and a quarter round the post,
	// round the verge's south end and north beside the big hall to the stop box
	points() {

		const Q = [ f( - 44, SB ), f( - 34, SB ), f( - 24, SB ) ];
		SL.forEach( ( a, i ) => Q.push( f( a, SB + ( i % 2 ? 4.4 : - 4.4 ) ) ) );
		Q.push( f( 40, SB ), f( 48, SB - 5 ), f( 54, SB - 15 ), f( 57, - 78 ), f( 61, - 88 ), f( 70, - 94 ), f( 81, - 93 ), f( 88, - 86 ), f( 91, - 77 ), f( 91, - 60 ), f( 91, - 45 ), f( 91, - 34 ), f( 91, - 20 ), f( 90.5, - 6 ), f( 87, 2 ), f( 81.5, 9 ) );
		ringF( Q, ...POST, 10, 195, - 190 ); // to the left round the post (anticlockwise from above), a bit over a turn
		Q.push( f( 79.5, 28 ), f( 81.5, 39 ), f( 82, 50 ), f( 77, 59 ), f( 69, 60 ), f( 61, 54 ), f( 58, 44 ), f( 58, 30 ), f( 58, 14 ), f( 58, 0 ), f( 58, - 12 ) );
		return Q;

	},
};
let cache = null;
export const coursePath = () => cache || ( cache = smoothPath( COURSE.points() ) );
export const trolliTracks = hY => bussiparkTracks( hY, coursePath(), COURSE );
