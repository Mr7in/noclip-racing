// the brands' collection (src/dealers.js): node scripts/dealers-test.mjs (in npm test)
import { readFileSync, existsSync } from 'node:fs';
const src = readFileSync( new URL( '../src/dealers.js', import.meta.url ), 'utf8' ).replace( /import DATA from .*/, 'const DATA = ' + readFileSync( new URL( '../src/dealers-data.json', import.meta.url ), 'utf8' ) + ';' );
const D = await import( 'data:text/javascript;base64,' + Buffer.from( src ).toString( 'base64' ) ), specs = readFileSync( new URL( '../src/vehicle.js', import.meta.url ), 'utf8' );
let bad = 0; const ok = ( c, t ) => { if ( ! c ) { bad ++; console.log( 'FAIL', t ); } };
for ( const p of D.PLACES ) { ok( Number.isFinite( p.x ) && p.brands.length, p.k + ' has no door point or brand' ); ok( existsSync( new URL( `../public/landmarks/d-${p.k}.bin`, import.meta.url ) ), p.k + ' has no house' ); }
for ( const [ b, c ] of Object.entries( D.GIFTS ) ) { ok( D.BRANDS[ b ] && D.BRANDS[ b ].length > 1, b + ': a car for one house is too cheap' ); ok( specs.includes( `{ id: '${c}'` ), c + ' is no car' ); }
const s = new Set(); D.setDealers( s ); ok( ! D.dealerGift( 'celica' ), 'open at the start' );
const T = D.BRANDS.TOYOTA; ok( T.length === 3, 'three Toyota houses' );
T.forEach( ( k, i ) => { const r = D.visit( k ); ok( r.cars.includes( 'celica' ) === ( i === 2 ), 'Toyota ' + i ); } );
ok( D.dealerGift( 'celica' ) && D.visit( T[ 0 ] ) === null, 'Celica after three, no visit twice' );
let china = 0, all = 0; for ( const p of D.PLACES ) { const r = D.visit( p.k ); if ( r ) { china += r.china; all += r.all; } } ok( china === 1 && all === 1, 'the Chinese set and the whole set end once' );
const p = D.PLACES[ 0 ]; s.clear(); ok( D.at( p.x, p.z, 1 ) === p && ! D.at( p.x, p.z, 9 ) && ! D.at( p.x + 40, p.z, 1 ), 'only slowly and before the door' );
console.log( bad ? 'dealers: FAILED' : `dealers ok: ${D.PLACES.length} houses, ${Object.keys( D.BRANDS ).length} brands, ${D.CHINA_KEYS.length} with Chinese ones` ); process.exit( bad ? 1 : 0 );
