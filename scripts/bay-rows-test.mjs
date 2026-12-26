// Stalls in street-side bays (src/bay-rows.js) and what may stand in a stall (npm test).
import assert from 'node:assert/strict';
import { bayRows } from '../src/bay-rows.js';
import { CARS } from './models/parked/cars.mjs';
const street = [ 1, 7, 0, 0, 0, 0, 0, [ - 50, 0, 50, 0 ] ];
const all = R => { const s = []; for ( const r of R ) for ( let k = 0; k < r[ 6 ]; k ++ ) s.push( [ ( r[ 0 ] + r[ 2 ] * ( k + 0.5 ) + r[ 4 ] / 2 ) / 100, ( r[ 1 ] + r[ 3 ] * ( k + 0.5 ) + r[ 5 ] / 2 ) / 100 ] ); return s; };
// a pocket along the street, 2.4 m deep and 30 m long: five stalls, the depth from the kerb (z = 6) to the lane (z = 3.6)
let R = bayRows( { a: [ [ 3, [ - 15, 3.6, 15, 3.6, 15, 6, - 15, 6 ] ] ], w: [ street ] }, [], () => true );
assert.equal( R.length, 1 ); assert.equal( R[ 0 ][ 6 ], 5 ); assert.ok( R[ 0 ][ 7 ] & 1 && R[ 0 ][ 7 ] & 2 ); assert.ok( R[ 0 ][ 5 ] < 0 && R[ 0 ][ 1 ] === 600 );
// a deep one: nose to the kerb, from the lane in
R = bayRows( { a: [ [ 3, [ - 15, 3.6, 15, 3.6, 15, 8.8, - 15, 8.8 ] ] ], w: [ street ] }, [], () => true );
assert.equal( all( R ).length, 12 ); assert.ok( ! ( R[ 0 ][ 7 ] & 2 ) && R[ 0 ][ 5 ] > 0 && R[ 0 ][ 1 ] === 360 );
// what drives through splits the row; a bay the plan already has gets nothing
assert.equal( bayRows( { a: [ [ 3, [ - 15, 3.6, 15, 3.6, 15, 6, - 15, 6 ] ] ], w: [ street ] }, [], x => Math.abs( x ) > 3 ).length, 2 );
assert.equal( bayRows( { a: [ [ 3, [ - 15, 3.6, 15, 3.6, 15, 6, - 15, 6 ] ] ], w: [ street ] }, [ [ - 200, 360, 580, 0, 0, 240, 1, 3 ] ], () => true ).length, 0 );
assert.equal( CARS.length, 50 ); assert.equal( new Set( CARS.map( c => c[ 0 ] ) ).size, 50 );
console.log( 'bay-rows-test ok' );
