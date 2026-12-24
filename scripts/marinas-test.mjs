// Small harbours (src/marinas.js, src/marinas-data.json): every boat is a kind the game draws, no two lie in each other, every flag is one flags.js knows,
// and the water's rule holds: roads.js draws no second sheet at sea level.
import { readFileSync } from 'node:fs';
const D = JSON.parse( readFileSync( new URL( '../src/marinas-data.json', import.meta.url ), 'utf8' ) );
const flags = readFileSync( new URL( '../src/flags.js', import.meta.url ), 'utf8' ), js = readFileSync( new URL( '../src/marinas.js', import.meta.url ), 'utf8' );
const roads = readFileSync( new URL( '../src/roads.js', import.meta.url ), 'utf8' ), main = readFileSync( new URL( '../src/main.js', import.meta.url ), 'utf8' );
let bad = 0; const fail = m => { console.log( 'FAIL', m ); bad ++; };
const codes = new Set( [ ...flags.match( /const CODES = \[([^\]]+)\]/ )[ 1 ].matchAll( /'(\w+)'/g ) ].map( m => m[ 1 ] ) );
for ( const [ name ] of D.types ) if ( ! new RegExp( `${ name }: \\[` ).test( js ) ) fail( 'no hull colours for the kind ' + name );
let boats = 0;
for ( const M of D.marinas ) {

	if ( ! M.flags.length ) fail( M.id + ': a harbour without a flag' );
	for ( const [ , , code ] of M.flags ) if ( ! codes.has( code ) ) fail( `${ M.id }: flag ${ code } is not in flags.js` );
	const B = M.boats.map( ( [ x, z, hd, ti, len ] ) => { const a = hd * Math.PI / 180, T = D.types[ ti ]; if ( ! T ) fail( M.id + ': kind ' + ti ); return { x, z, ux: Math.cos( a ), uz: - Math.sin( a ), hl: len / 2, hb: T[ 2 ] * len / T[ 1 ] / 2 }; } );
	boats += B.length;
	// two hulls overlap when neither's axes separate them (rectangles)
	const sep = ( p, q ) => { for ( const [ ax, az ] of [ [ p.ux, p.uz ], [ - p.uz, p.ux ] ] ) { const d = Math.abs( ( q.x - p.x ) * ax + ( q.z - p.z ) * az ); const rp = ax === p.ux && az === p.uz ? p.hl : p.hb; const rq = q.hl * Math.abs( q.ux * ax + q.uz * az ) + q.hb * Math.abs( - q.uz * ax + q.ux * az ); if ( d > rp + rq ) return true; } return false; };
	for ( let i = 0; i < B.length; i ++ ) for ( let j = i + 1; j < B.length; j ++ ) if ( Math.hypot( B[ i ].x - B[ j ].x, B[ i ].z - B[ j ].z ) < B[ i ].hl + B[ j ].hl && ! sep( B[ i ], B[ j ] ) && ! sep( B[ j ], B[ i ] ) ) fail( `${ M.id }: boats ${ i } and ${ j } lie in each other` );
	for ( const b of M.boats ) if ( Math.hypot( b[ 0 ] - M.x, b[ 1 ] - M.z ) > M.r ) fail( M.id + ': a boat outside the harbour\'s radius' );

}
if ( boats < 300 ) fail( 'only ' + boats + ' boats' );
if ( ! /Math\.abs\( level - SEA_LEVEL \) < 0\.005 \) return;/.test( roads ) ) fail( 'roads.js draws the sea a second time (buildWater: the raster at sea level is the sheet\'s)' );
if ( ! /roads\.env = waterEnv;/.test( main ) ) fail( 'the water mirrors something else than the sky alone (main.js waterEnv)' );
console.log( bad ? `marinas: ${ bad } failed` : `marinas: ${ D.marinas.length } harbours, ${ boats } boats ok` );
process.exit( bad ? 1 : 0 );
