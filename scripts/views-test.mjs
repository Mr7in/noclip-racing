// the published viewpoints laid over the game's list, and the flight along a hand-set curve (src/view-flight.js)
import assert from 'node:assert';
import { layViews, makeFlight, viewsAll, viewsIn } from '../src/view-flight.js';
const V = () => [ [ 'A', 0, 0, 5, 9, 9 ], [ 'B', 100, 0, 5, 9, 9 ], [ 'C', 200, 0, 5, 9, 9 ] ];
const p = [ 0, 0, 6 ];
let v = layViews( V(), { list: [ { i: 0, off: true }, { i: 1, name: 'Uus', x: 110, z: 4, a: p, m: p, b: p, aim: p }, { i: 48, name: 'Rand', x: 1, z: 2 }, { i: 99, x: 1, z: 1 }, null ] } );
assert.equal( v.length, 49 ); assert.equal( v[ 1 ][ 0 ], 'Uus' ); assert.equal( v[ 1 ].own, 'B' ); assert( v[ 1 ].yFree && v[ 1 ].path && ! v[ 2 ].path );
assert.equal( viewsAll( { views: v } ), 3 ); assert.equal( viewsIn( { views: v }, new Set( [ 0, 1, 20 ] ) ), 1 );
for ( const bad of [ null, {}, { list: 'x' }, { list: [ { i: 0, a: [ 1 ] } ] } ] ) assert.equal( layViews( V(), bad ).length, 3 );
const P = { a: [ 0, 0, 6 ], m: [ 50, 40, 24 ], b: [ 100, 0, 42 ], aim: [ 50, - 50, 8 ] };
let f = makeFlight( P, () => 10, () => null );
for ( const [ e, q ] of [ [ 0, [ 0, 16, 0 ] ], [ 0.5, [ 50, 34, 40 ] ], [ 1, [ 100, 52, 0 ] ] ] ) f.at( e ).forEach( ( a, i ) => assert( Math.abs( a - q[ i ] ) < 0.01, e + ': ' + f.at( e ) ) );
f = makeFlight( P, () => - 6, () => null ); assert( Math.abs( f.at( 0 )[ 1 ] - 6 ) < 0.01, 'over the sea the height counts from the water' );
f = makeFlight( P, () => 10, x => x > 40 && x < 60 ? 60 : null );
let was = null, step = 0; for ( let k = 0; k <= 400; k ++ ) { const c = f.at( k / 400 ); if ( c[ 0 ] > 40 && c[ 0 ] < 60 ) assert( c[ 1 ] >= 61.5, 'too near the roof: ' + c ); if ( was ) step = Math.max( step, Math.abs( c[ 1 ] - was ) ); was = c[ 1 ]; }
assert( step < 1, 'a jump of ' + step );
console.log( 'views ok' );
