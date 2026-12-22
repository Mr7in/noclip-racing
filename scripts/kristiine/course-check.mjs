// Kristiine vigursõit against the car park's own data (no browser): every point of the driving line lies on the surface it
// should (the wing's roof, the roof ramp, the covered floor, the bridge, the old roof deck, in that order), clear of the
// columns, the atrium, the roof houses, the ramp's walls and the edges; the post stands where the circle goes round it; the
// gates come in the right order. Run: node scripts/kristiine/course-check.mjs (npm test)
import { readFileSync } from 'fs';
const KR = JSON.parse( readFileSync( new URL( '../../src/kristiine-data.json', import.meta.url ) ) );
const src = readFileSync( new URL( '../../src/kristiine-course.js', import.meta.url ), 'utf8' ).replace( /^import .*$/mg, '' ).replace( /^export /mg, '' );
const { COURSE, coursePath, kristiineTracks, toUV, LEVEL, ROOF } = new Function( 'KR', src + '\nreturn { COURSE, coursePath, kristiineTracks, toUV, LEVEL, ROOF };' )( KR );
const S = KR.sites[ 0 ], P = S.park, C = coursePath(), T = kristiineTracks()[ 0 ], n = C.length;
const inPoly = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) { const a = Q[ i ], b = Q[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c; } return c; };
const edge = ( Q, x, z ) => { let d = 1e9; for ( let i = 0; i < Q.length; i ++ ) { const p = Q[ i ], q = Q[ ( i + 1 ) % Q.length ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) || 1, t = Math.max( 0, Math.min( 1, ( ( x - p[ 0 ] ) * ( q[ 0 ] - p[ 0 ] ) + ( z - p[ 1 ] ) * ( q[ 1 ] - p[ 1 ] ) ) / ( l * l ) ) ); d = Math.min( d, Math.hypot( x - p[ 0 ] - ( q[ 0 ] - p[ 0 ] ) * t, z - p[ 1 ] - ( q[ 1 ] - p[ 1 ] ) * t ) ); } return d; };
const wing = S.blocks.find( b => b.id === 'wing' ).p, ne = S.blocks.find( b => b.id === 'ne' ).p, houses = S.blocks.filter( b => b.house ).map( b => b.p );
const A = P.atrium, R = P.roofRamp;
let fails = 0; const bad = ( m ) => { fails ++; console.log( 'FAIL', m ); };
const rectD = ( u, v, u0, v0, u1, v1 ) => Math.hypot( Math.max( u0 - u, 0, u - u1 ), Math.max( v0 - v, 0, v - v1 ) );
let off = 0, len = 0, seq = '';
const min = { edge: 1e9, column: 1e9, atrium: 1e9, house: 1e9, ramp: 1e9 }, m = ( k, d ) => { if ( d < min[ k ] ) min[ k ] = d; };
C.forEach( ( [ x, z, y ], i ) => {

	if ( i ) { const L = Math.hypot( x - C[ i - 1 ][ 0 ], z - C[ i - 1 ][ 1 ] ); len += L; if ( Math.abs( y - C[ i - 1 ][ 2 ] ) > 0.13 * L + 0.01 ) bad( `a step in the line's height at point ${i}` ); }
	const [ u, v ] = toUV( x, z ), onNe = inPoly( ne, x, z ), roof = Math.abs( y - ROOF ) < 0.01, floor = Math.abs( y - LEVEL ) < 0.01;
	const w = roof ? 'R' : ! floor ? 'D' : onNe ? 'N' : 'F'; // Roof, Down the ramp, Floor, the bridge and the old deck (Ne)
	if ( seq[ seq.length - 1 ] !== w ) seq += w;
	if ( ! onNe && ! inPoly( wing, x, z ) ) { off ++; return; }
	if ( w === 'D' ) { if ( Math.abs( u - R.u ) > R.w / 2 - 1.6 ) bad( `the line ${( u - R.u ).toFixed( 1 )} m off the ramp's middle` ); return; }
	if ( ! ( Math.abs( v - 729.5 ) < 3 && floor ) ) m( 'edge', edge( onNe ? ne : wing, x, z ) ); // (not at the bridge's mouth, where the two meet)
	if ( roof ) for ( const h of houses ) m( 'house', inPoly( h, x, z ) ? 0 : edge( h, x, z ) );
	if ( w === 'F' ) {

		for ( const [ cu, cv ] of P.cols ) m( 'column', Math.hypot( u - cu, v - cv ) );
		m( 'atrium', rectD( u, v, A[ 0 ], A[ 1 ], A[ 2 ], A[ 3 ] ) );
		if ( Math.abs( u - R.u ) > 2 || v < R.v1 ) m( 'ramp', rectD( u, v, R.u - R.w / 2, R.v1, R.u + R.w / 2, R.v0 ) );

	}

} );
if ( seq !== 'RDFN' ) bad( 'levels in the order ' + seq + ', not roof, down, floor, terrace' );
if ( off ) bad( off + ' points of the line off the car park' );
for ( const k in min ) if ( min[ k ] < 2.2 ) bad( `${k}: ${min[ k ].toFixed( 2 )} m from the line` );
// the spawn, 14 m behind the start line, on the roof; the stop box (20 x 10 m past the line) on the old deck
const ray = ( i, j, s, w = 0 ) => { const a = C[ i ], b = C[ j ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), dx = ( b[ 0 ] - a[ 0 ] ) / l, dz = ( b[ 1 ] - a[ 1 ] ) / l; return [ a[ 0 ] - dx * s - dz * w, a[ 1 ] - dz * s + dx * w ]; };
{ const q = ray( 0, 1, 14 ), cam = ray( 0, 1, 21.5 ); if ( ! inPoly( wing, ...q ) || edge( wing, ...q ) < 3 || ! inPoly( wing, ...cam ) ) bad( 'the spawn, or the camera behind it, is not on the roof (Coop\'s board on the west edge stood in the picture)' ); }
for ( const s of [ 1, 20 ] ) for ( const w of [ - 5, 5 ] ) if ( ! inPoly( ne, ...ray( n - 1, n - 2, s, w ) ) ) bad( 'the stop box is not on the terrace' );
for ( const [ px, pz, r, , py ] of COURSE.pillars ) { const d = Math.min( ...C.filter( p => Math.abs( p[ 2 ] - py ) < 1 ).map( p => Math.hypot( p[ 0 ] - px, p[ 1 ] - pz ) ) ); if ( d < r + 1.5 || d > 9 ) bad( 'a post ' + d.toFixed( 2 ) + ' m from the line' ); }
for ( const [ cx, cz ] of COURSE.slalom ) { const d = Math.min( ...C.map( p => Math.hypot( p[ 0 ] - cx, p[ 1 ] - cz ) ) ); if ( d < 1.4 || d > 4.5 ) bad( 'a slalom cone ' + d.toFixed( 2 ) + ' m from the line' ); }
if ( T.gates.length < 9 || T.gates[ 0 ] !== 0 || T.gates[ T.gates.length - 1 ] !== n - 1 || T.gates.some( ( g, i ) => i && g - T.gates[ i - 1 ] < 4 ) ) bad( 'gates ' + T.gates.join() );
T.gates.forEach( ( g, i ) => { const [ x, z, y ] = C[ g ]; if ( Math.abs( y - LEVEL ) < 0.01 && ! inPoly( ne, x, z ) && T.ghs[ i ] > 2.7 ) bad( 'gate ' + i + ' goes through the roof slab' ); } );
console.log( `${fails ? 'FAIL' : 'ok  '} Kristiine vigursõit: ${Math.round( len )} m, ${T.gates.length} gates (${T.gates.join()}; ${T.ghs.join()}), clear by ${Object.entries( min ).map( ( [ k, d ] ) => k + ' ' + d.toFixed( 1 ) ).join( ', ' )} m` );
process.exit( fails ? 1 : 0 );
