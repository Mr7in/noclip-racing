// Every kind of street furniture has its own number (src/props.js). On 24 Dec 2026 the "pass this side" disc took 32, the port's fence: each metre
// of fence on Reidi tee and in the harbours became a blue sign with white arrows (Martin, 25 Dec 2026).
import fs from 'node:fs';
const src = fs.readFileSync( new URL( '../src/props.js', import.meta.url ), 'utf8' ), roads = fs.readFileSync( new URL( '../src/roads.js', import.meta.url ), 'utf8' );
const ids = [];
for ( const m of src.matchAll( /^\t\t(?:\/\/.*\n\t\t)?(\d+): \[/gm ) ) ids.push( + m[ 1 ] );
for ( const m of src.matchAll( /MODELS\[ (\d+) \] =/g ) ) ids.push( + m[ 1 ] );
const signs = src.match( /for \( const \[ t, sides \] of \[ (.*) \] \) MODELS/ ); if ( ! signs ) throw new Error( 'prop ids: the pass-this-side signs moved, fix this test' );
const pass = [ ...signs[ 1 ].matchAll( /\[ (\d+), \[/g ) ].map( m => + m[ 1 ] ); ids.push( ...pass );
const sp = src.match( /for \( let v = (\d+); v <= (\d+); v \+\+ \) MODELS\[ 20 \+ v \]/ ); if ( ! sp ) throw new Error( 'prop ids: the speed signs moved, fix this test' );
for ( let v = + sp[ 1 ]; v <= + sp[ 2 ]; v ++ ) ids.push( 20 + v );
const twice = ids.filter( ( v, k ) => ids.indexOf( v ) !== k );
if ( twice.length ) throw new Error( 'prop ids used twice: ' + twice.join( ', ' ) );
const hand = roads.match( /const HAND_SIGNS = \[([\s\S]*?)\n\];/ )[ 1 ], used = [ ...hand.matchAll( /^\t\[ (\d+),/gm ) ].map( m => + m[ 1 ] );
if ( ! used.length || used.some( v => ! pass.includes( v ) ) ) throw new Error( 'HAND_SIGNS in roads.js use a number that is not a pass-this-side sign: ' + used );
const fence = + roads.match( /inPort\( this\.world, d\.b\[ k \+ 1 \], d\.b\[ k \+ 2 \] \) \) d\.b\[ k \] = (\d+)/ )[ 1 ];
if ( pass.includes( fence ) || ! ids.includes( fence ) ) throw new Error( 'the port fence is drawn as a sign: ' + fence );
console.log( `prop ids ok (${ ids.length } kinds)` );
