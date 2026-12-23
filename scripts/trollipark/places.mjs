// node scripts/trollipark/places.mjs -> scripts/landmarks/trollipark.json: [ x, z, dx, dz, long ] of every trolley of the depot. The rows are the 2023 orthophoto's (along the
// north hall, before the big hall, in the west yard); one that would stand within 6.5 m of the course's line is left out. The four the course jumps over come first.
import fs from 'fs';
import { COURSE, coursePath, f } from '../../src/trollipark-course.js';
const C = coursePath(), out = COURSE.buses.map( b => [ ...b, false ] ), A = [ 0.842, - 0.5395 ], B = [ 0.5395, 0.842 ];
const put = ( a, b, d, long ) => { const [ x, z ] = f( a, b ), h = long ? 9.2 : 6; for ( let t = - h; t <= h; t += h / 4 ) for ( const p of C ) if ( Math.hypot( p[ 0 ] - x - d[ 0 ] * t, p[ 1 ] - z - d[ 1 ] * t ) < 6.5 ) return; out.push( [ x, z, ...d, long ] ); };
for ( const [ a, l ] of [ [ - 34, true ], [ - 12.5, true ], [ 5.5, false ], [ 19.5, false ], [ 36.5, true ] ] ) put( a, - 69, A, l );
for ( const [ a, l ] of [ [ - 36, true ], [ - 17.5, false ] ] ) put( a, - 38.5, A, l );
for ( const [ a, b, l ] of [ [ - 67, 0, true ], [ - 67, 21, true ], [ - 67, 42, true ], [ - 63.6, 0, true ], [ - 63.6, 21, true ], [ - 63.6, 42, true ], [ - 60.2, 0, true ], [ - 60.2, 21, true ], [ - 56.8, - 3, false ], [ - 56.8, 11, false ], [ - 56.8, 25, false ] ] ) put( a, b, [ - B[ 0 ], - B[ 1 ] ], l );
for ( const [ a, b, l ] of [ [ 100.5, - 70, false ], [ 100.5, - 56, false ] ] ) put( a, b, B, l );
fs.writeFileSync( new URL( '../landmarks/trollipark.json', import.meta.url ), JSON.stringify( out.map( r => r.map( v => typeof v === 'number' ? + v.toFixed( 3 ) : v ) ) ) );
let len = 0; for ( let i = 1; i < C.length; i ++ ) len += Math.hypot( C[ i ][ 0 ] - C[ i - 1 ][ 0 ], C[ i ][ 1 ] - C[ i - 1 ][ 1 ] );
console.log( out.length, 'trolleys, course', Math.round( len ), 'm' );
