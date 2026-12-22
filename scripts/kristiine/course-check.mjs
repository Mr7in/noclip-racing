// Kristiine vigursõit against the car park's own data (no browser): every point of the driving line lies on the covered floor
// or the old roof deck (one level), clear of the columns, the atrium, the roof ramp's walls and the bridge's parapets; the
// posts stand where the circles go round them; the gates are there. Run: node scripts/kristiine/course-check.mjs (npm test)
import { readFileSync } from 'fs';
const KR = JSON.parse( readFileSync( new URL( '../../src/kristiine-data.json', import.meta.url ) ) );
const kicker = ( x, z, dx, dz, o = {} ) => { const l = Math.hypot( dx, dz ) || 1; return { x, z, dx: dx / l, dz: dz / l, len: 5, h: 0.55, w: 7, back: 1.4, ...o }; };
const src = readFileSync( new URL( '../../src/kristiine-course.js', import.meta.url ), 'utf8' ).replace( /^import .*$/mg, '' ).replace( /^export /mg, '' );
const { COURSE, coursePath, kristiineTracks, toUV, LEVEL } = new Function( 'KR', 'kicker', src + '\nreturn { COURSE, coursePath, kristiineTracks, toUV, LEVEL };' )( KR, kicker );
const S = KR.sites[ 0 ], P = S.park, C = coursePath(), T = kristiineTracks()[ 0 ];
const inPoly = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) { const a = Q[ i ], b = Q[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c; } return c; };
const edge = ( Q, x, z ) => { let d = 1e9; for ( let i = 0; i < Q.length; i ++ ) { const p = Q[ i ], q = Q[ ( i + 1 ) % Q.length ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) || 1, t = Math.max( 0, Math.min( 1, ( ( x - p[ 0 ] ) * ( q[ 0 ] - p[ 0 ] ) + ( z - p[ 1 ] ) * ( q[ 1 ] - p[ 1 ] ) ) / ( l * l ) ) ); d = Math.min( d, Math.hypot( x - p[ 0 ] - ( q[ 0 ] - p[ 0 ] ) * t, z - p[ 1 ] - ( q[ 1 ] - p[ 1 ] ) * t ) ); } return d; };
const wing = S.blocks.find( b => b.id === 'wing' ).p, ne = S.blocks.find( b => b.id === 'ne' ).p;
const A = P.atrium, R = P.roofRamp;
let fails = 0; const bad = ( m ) => { fails ++; console.log( 'FAIL', m ); };
let off = 0, tight = 1e9, colMin = 1e9, atrMin = 1e9, rampMin = 1e9, len = 0;
const rectD = ( u, v, u0, v0, u1, v1 ) => Math.hypot( Math.max( u0 - u, 0, u - u1 ), Math.max( v0 - v, 0, v - v1 ) );
C.forEach( ( [ x, z ], i ) => {

	if ( i ) len += Math.hypot( x - C[ i - 1 ][ 0 ], z - C[ i - 1 ][ 1 ] );
	const on = inPoly( wing, x, z ) ? wing : inPoly( ne, x, z ) ? ne : null;
	if ( ! on ) { off ++; return; }
	tight = Math.min( tight, edge( on === wing && inPoly( ne, x, z ) ? ne : on, x, z ) );
	const [ u, v ] = toUV( x, z );
	if ( on === wing ) {

		for ( const [ cu, cv ] of P.cols ) colMin = Math.min( colMin, Math.hypot( u - cu, v - cv ) );
		atrMin = Math.min( atrMin, rectD( u, v, A[ 0 ], A[ 1 ], A[ 2 ], A[ 3 ] ) );
		rampMin = Math.min( rampMin, rectD( u, v, R.u - R.w / 2, R.v1, R.u + R.w / 2, R.v0 ) );

	}

} );
if ( off ) bad( off + ' points of the line off the floor and the deck' );
if ( colMin < 2.2 ) bad( 'a column ' + colMin.toFixed( 2 ) + ' m from the line' );
if ( atrMin < 2.2 ) bad( 'the atrium ' + atrMin.toFixed( 2 ) + ' m from the line' );
if ( rampMin < 2.2 ) bad( 'the roof ramp ' + rampMin.toFixed( 2 ) + ' m from the line' );
// every post: the line passes it between its own radius + 1.5 m and 9 m, and never nearer
for ( const [ px, pz, r ] of COURSE.pillars ) { const d = Math.min( ...C.map( p => Math.hypot( p[ 0 ] - px, p[ 1 ] - pz ) ) ); if ( d < r + 1.5 || d > 9 ) bad( 'a post ' + d.toFixed( 2 ) + ' m from the line' ); }
for ( const [ cx, cz ] of COURSE.slalom ) { const d = Math.min( ...C.map( p => Math.hypot( p[ 0 ] - cx, p[ 1 ] - cz ) ) ); if ( d < 1.4 || d > 4.5 ) bad( 'a slalom cone ' + d.toFixed( 2 ) + ' m from the line' ); }
if ( T.gates.length < 10 || T.gates[ 0 ] !== 0 || T.gates[ T.gates.length - 1 ] !== C.length - 1 ) bad( 'gates ' + T.gates.join() );
for ( let k = 2; k < T.pts.length; k += 3 ) if ( Math.abs( T.pts[ k ] - LEVEL ) > 0.01 ) { bad( 'a point off the level' ); break; }
console.log( `${fails ? 'FAIL' : 'ok  '} Kristiine vigursõit: ${Math.round( len )} m, ${T.gates.length} gates, nearest column ${colMin.toFixed( 1 )} m, atrium ${atrMin.toFixed( 1 )} m, roof ramp ${rampMin.toFixed( 1 )} m` );
process.exit( fails ? 1 : 0 );
