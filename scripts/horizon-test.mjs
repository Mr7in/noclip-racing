// The sky's horizon (src/horizon-core.js) against public/far/horizon.bin: no houses on the open sea, the right things in the right directions.
import { readFileSync, existsSync } from 'node:fs';
import { unzlibSync } from 'fflate';
import { decode, profile, mapPixels, R2, RINGS } from '../src/horizon-core.js';
const raw = unzlibSync( readFileSync( new URL( '../public/far/horizon.bin', import.meta.url ) ) );
const F = { fe0: 500000, fn0: 6556000, cw: 1241, ch: 1001, step: 50 };
const cf = process.env.COARSE || 'public/city/coarse.bin'; // without the map the ground is taken as 10 m everywhere: directions and distances are the same
const coarse = existsSync( cf ) ? new Int16Array( new Uint8Array( readFileSync( cf ) ).buffer ) : new Int16Array( F.cw * F.ch ).fill( 100 );
const H = decode( raw, coarse, F ), O = { az: 4096, near: 900, houses: 0, towers: [ [ 550307, 6592940, 338, 2.5, 3800 ] ] };
let bad = 0;
const ok = ( c, t ) => { console.log( ( c ? 'ok   ' : 'FAIL ' ) + t ); if ( ! c ) bad ++; };
const at = ( tab, b, r ) => { const a = Math.atan2( - Math.cos( b * Math.PI / 180 ), Math.sin( b * Math.PI / 180 ) ), k = Math.floor( ( a / Math.PI / 2 + 0.5 ) * O.az ) % O.az; return tab.subarray( ( r * O.az + k ) * 4, ( r * O.az + k ) * 4 + 4 ); };
const bearing = ( e, n, E, N ) => Math.atan2( E - e, N - n ) * 180 / Math.PI;
const t0 = performance.now(), S = profile( H, 524600, 6592700, 3, O ), ms = performance.now() - t0;
ok( [ 345, 350, 355, 0, 5 ].every( b => [ 0, 1, 2 ].every( r => at( S, b, r )[ 1 ] === 0 ) ), 'Suurupi, north: open sea' );
{ const q = at( S, bearing( 524600, 6592700, 529500, 6602000 ), 2 ); ok( q[ 1 ] > 8000 && q[ 1 ] < 14000 && q[ 2 ] === 1, `Suurupi: Naissaar's woods at ${ ( q[ 1 ] / 1000 ).toFixed( 1 ) } km` ); }
{ const q = at( S, bearing( 524600, 6592700, 550307, 6592940 ), 2 ); ok( q[ 0 ] === 338, 'Suurupi: the TV tower stands over the bay' ); }
const P = profile( H, 502000, 6583500, 30, O );
ok( [ 300, 320, 340, 0 ].every( b => [ 0, 1, 2 ].every( r => at( P, b, r )[ 1 ] === 0 ) ), 'Pakri cape, north-west: open sea' );
const C = profile( H, 546700, 6592000, 3, O );
ok( at( C, bearing( 546700, 6592000, 543196, 6588583 ), 1 )[ 2 ] === 2, 'Pirita: houses of the centre over the bay' );
{ let n = 0; for ( let i = 0; i < S.length; i += 4 ) if ( ! Number.isFinite( S[ i ] ) || S[ i + 1 ] && ( S[ i + 1 ] < 900 || S[ i + 1 ] >= RINGS[ 2 ] ) ) n ++; ok( n === 0, 'every entry finite and inside its reach' ); }
ok( Math.abs( Math.sqrt( 120 * R2 ) - 41900 ) < 1500, 'from 120 m the sea ends about 42 km out' );
ok( mapPixels( H ).length === H.nx * H.ny * 4, 'the map picture is whole' );
console.log( `a table takes ${ ms.toFixed( 0 ) } ms here` );
if ( bad ) process.exit( 1 );
