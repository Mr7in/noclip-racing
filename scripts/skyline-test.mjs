// Tallinn's marks from afar (src/skyline-data.js): the mesh is whole, every mark stands where its landmark stands, hills hide feet and not spires, the far blocks keep no tower.
import { readFileSync } from 'node:fs';
import { unzlibSync } from 'fflate';
import { MARKS, build, blocks, cap } from '../src/skyline-data.js';
import { decode, R2 } from '../src/horizon-core.js';
let bad = 0; const ok = ( c, t ) => { console.log( ( c ? 'ok   ' : 'FAIL ' ) + t ); if ( ! c ) bad ++; };
const L = JSON.parse( readFileSync( 'src/landmarks-data.json', 'utf8' ) ), m = build(), n = m.p.length / 2;
ok( MARKS.every( k => k.id === 'teletorn' || L.some( d => d.id === k.id && Math.hypot( d.x - k.x, d.z - k.z ) < 3 ) ), 'every mark is a landmark and stands at its place' );
ok( m.d.length === n * 4 && m.n.length === n * 3 && m.at.length === n * 3 && m.c.length === n && Math.max( ...m.idx ) < n && [ ...m.p, ...m.d, ...m.n ].every( Number.isFinite ), `one mesh, ${ m.idx.length / 3 } triangles` );
ok( m.idx.length / 3 < 2500, 'light enough for a phone' );
ok( MARKS.every( k => ( k.lathe || [] ).every( l => ! Array.isArray( l[ 5 ] ) || l[ 5 ].length === l[ 4 ].length - 1 ) ), 'a colour for every part' );
const raw = unzlibSync( readFileSync( 'public/far/horizon.bin' ) ), H = decode( raw, new Int16Array( 1241 * 1001 ).fill( 100 ), { fe0: 500000, fn0: 6556000, cw: 1241, ch: 1001, step: 50 } );
const see = ( x, z, eye, id, y ) => { const k = MARKS.find( q => q.id === id ), b = blocks( H, 542000 + x, 6589000 - z, eye, { near: 900, houses: 3700, marks: [ [ 542000 + k.x, 6589000 - k.z ] ] }, R2 ), d = Math.hypot( k.x - x, k.z - z ); return ( y - d * d / R2 - eye ) / d > ( b[ 0 ] - eye ) / b[ 1 ]; };
ok( see( 4000, - 2400, 6, 'oleviste', 120 ), 'Maarjamäe: Oleviste stands over the bay' ); ok( see( 4000, - 2400, 6, 'korsten', 80 ), 'Maarjamäe: the chimney too' );
ok( see( 2700, - 1300, 6, 'teletorn', 190 ) && ! see( 2700, - 1300, 6, 'teletorn', 26 ), 'Russalka: the TV tower, its foot behind the woods' ); ok( see( - 17000, - 3700, 6, 'teletorn', 190 ), 'Suurupi: the TV tower at 25 km' );
ok( cap( 600, - 891, 25 ) < 30 && cap( 408, - 516, 50 ) < 60 && cap( 920, 143, 25 ) === null, 'the far blocks: no box in the chimney\'s and the spire\'s place' );
if ( bad ) process.exit( 1 );
