// The fuel prices' page reader (worker/fuel.js) and what a board shows (src/fuel-prices.js)
import { parsePrices } from '../worker/fuel.js';
import { priceOf, setPrices } from '../src/fuel-prices.js';
const td = v => `<td><div><span class="v">${v} €</span><span class="s">▼ -0.013</span></div></td>`;
const tr = ( k, n, a ) => `<tr><td class="tleft"><b><a href="/kutus/${k}">${n}</a></b></td>${a.map( v => v ? td( v ) : '<td>—</td>' ).join( '' )}</tr>`;
const page = d => `<p>Hinnad uuendatud: <b>25.12.2026</b></p><table><thead><tr><th class="tleft">Tanklakett</th><th>Diislikütus</th><th>Bensiin 95</th><th>Bensiin 98</th><th>Autogaas LPG</th></tr></thead><tbody>${tr( 'circle-k', 'Circle K', [ d, '1.500', '1.600', '1.000' ] )}${tr( 'neste', 'Neste', [ '1.800', '1.510', '1.610', '' ] )}${tr( 'alexela', 'Alexela', [ '1.810', '1.520', '1.620', '1.010' ] )}${tr( 'olerex', 'Olerex', [ '1.820', '1.530', '1.630', '1.020' ] )}</tbody></table>`;
const bad = [], is = ( n, a, b ) => { if ( a !== b ) bad.push( `${n}: ${a}, not ${b}` ); };
is( 'before the server answers', priceOf( 'NESTE', 'D' ), '1.869' );
const r = parsePrices( page( '1.790' ) );
is( 'day', r.day, '2026-12-25' ); is( 'Neste has no LPG', r.p.Neste.LPG, undefined );
is( 'an odd price', parsePrices( page( '9.790' ) ), null ); is( 'a missing price', parsePrices( page( '' ) ), null ); is( 'another page', parsePrices( '<html></html>' ), null );
setPrices( r.p );
is( 'Circle K D', priceOf( 'CIRCLE K', 'D' ), '1.790' ); is( 'Olerex 95', priceOf( 'OLEREX', '95' ), '1.530' );
is( 'a small chain: the mean', priceOf( 'JETOIL', '95' ), '1.515' ); is( 'no chain', priceOf( '', 'D' ), '1.805' ); is( 'CNG', priceOf( 'EESTI GAAS', 'CNG' ), '2.044' );
if ( process.argv[ 2 ] ) console.log( JSON.stringify( parsePrices( ( await import( 'node:fs' ) ).readFileSync( process.argv[ 2 ], 'utf8' ) ) ) ); // a saved copy of the real page
if ( bad.length ) { console.error( 'fuel-prices-test:\n  ' + bad.join( '\n  ' ) ); process.exit( 1 ); }
console.log( 'fuel-prices-test: ok' );
