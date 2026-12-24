// place-rules-test.mjs : src/place-rules.js answers from data alone. It is bundled and loaded here, where there is no page (no document, no window, no scene), and
// its module graph may not reach a module that builds meshes: the builder is to ask these rules off the main thread (.claude/rules/performance.md, "The places'
// rules apart from their meshes"). OUT=file keeps the bundle (scripts/perf/place-rules-sample.mjs reads it).
import { rolldown } from 'rolldown';
import { writeFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, dirname, basename } from 'node:path';
const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '..' ), SRC = resolve( ROOT, 'src' );
const b = await rolldown( { input: resolve( SRC, 'place-rules.js' ), external: [ /^three/ ], logLevel: 'silent' } );
const { output } = await b.generate( { format: 'esm' } );
const chunk = output.find( o => o.type === 'chunk' ), mods = Object.keys( chunk.modules ).map( m => basename( m ) );
let bad = 0; const fail = s => { console.error( 'place-rules: ' + s ); bad ++; };
// no module that has a rules file of its own, nor the builder, the world or the game, may be in the graph
const split = new Set( readdirSync( SRC ).filter( f => f.endsWith( '-rules.js' ) ).map( f => f.replace( '-rules.js', '.js' ) ) );
for ( const m of mods ) if ( split.has( m ) || [ 'roads.js', 'world.js', 'main.js', 'reveal.js', 'flags.js', 'car.js', 'kart-track.js', 'tabasalu.js' ].includes( m ) ) fail( 'reaches ' + m + ', a module that builds meshes' );
if ( /\b(document|window|navigator)\s*\./.test( chunk.code.replace( /\/\/[^\n]*/g, '' ) ) ) fail( 'the bundle names the page (document / window / navigator)' );
const out = process.env.OUT || resolve( ROOT, 'node_modules/.cache/place-rules.mjs' );
mkdirSync( dirname( out ), { recursive: true } ); writeFileSync( out, chunk.code );
const R = await import( pathToFileURL( out ).href + '?t=' + Date.now() ), H = R.ROAD_RULES;
for ( const k of [ 'clearAt', 'asphaltAt', 'own', 'goneWay', 'bare', 'hidden', 'level' ] ) if ( typeof H[ k ] !== 'function' ) fail( 'no hook ' + k );
for ( const k of [ 'over', 'overSW' ] ) if ( ! H[ k ] || typeof H[ k ].near !== 'function' || typeof H[ k ].at !== 'function' ) fail( 'no hook ' + k );
// a few places whose answer is their reason to exist
const J = f => JSON.parse( readFileSync( resolve( SRC, f ), 'utf8' ) );
const T = ( name, got, want ) => { if ( got !== want ) fail( name + ': ' + got + ', expected ' + want ); };
const oi = J( 'oismae-kart-data.json' ).P[ 0 ], rx = J( 'laitse-rx-data.json' ).P[ 0 ], sp = J( 'speedway-data.json' ).P[ 0 ];
T( 'own in the A. Le Coq Arena', H.own( - 438.89, 1724.86 ), true );
T( 'own in the open sea', H.own( 0, - 9000 ), false );
T( 'hidden on Õismäe kardirada', H.hidden( oi[ 0 ], oi[ 1 ] ), true );
T( 'bare on Õismäe kardirada', H.bare( oi[ 0 ], oi[ 1 ] ), true );
T( 'level on Laitse (the map does not move its ground)', H.level( rx[ 0 ], rx[ 1 ] ), 1 );
T( 'level on Õismäe (it does)', H.level( oi[ 0 ], oi[ 1 ] ), 0 );
T( 'over on the speedway\'s asphalt', H.over.at( sp[ 0 ], sp[ 1 ] ), true );
T( 'clearAt on the speedway', H.clearAt( sp[ 0 ], sp[ 1 ] ), true );
T( 'noRail on the speedway', R.noRail( sp[ 0 ], sp[ 1 ] ), true );
T( 'over on Vabaduse väljak', H.over.at( 219, 330 ), true ); T( 'overSW there', H.overSW.at( 219, 330 ), true );
T( 'over.near far from everything', H.over.near( [ 0, - 9000, 10, - 9010 ] ), false );
{ let n = 0; for ( let x = 3300; x < 7600; x += 10 ) for ( let z = 1900; z < 3000; z += 10 ) if ( H.over.at( x + 0.5, z + 0.5 ) ) n ++; if ( n < 6000 || n > 9000 ) fail( 'the airport\'s paving: ' + n + ' of the 10 m samples, about 7 400 expected (src/airport-mask.json)' ); }
T( 'treeClear in a city gate\'s view counts trees out', typeof R.treeClear( 0, 0 ), 'boolean' );
if ( R.DROP_DECK_TESTS.length !== 2 || R.LOW_RAIL_TESTS.length !== 1 || R.DROP_WAY_IDS.length !== 3 ) fail( 'the lists for roads.js changed length' );
if ( bad ) process.exit( 1 );
console.log( 'place-rules: ' + mods.length + ' modules, no page, no mesh module' );
