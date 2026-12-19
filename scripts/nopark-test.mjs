// Parked cars stay out of the way: before every car wash and out of the ways in named by hand (src/nopark.js; npm test).
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { noPark, beforeWash, HAND } from '../src/nopark.js';

const read = f => JSON.parse( readFileSync( new URL( '../' + f, import.meta.url ) ) );
const W = read( 'src/wash-data.json' );

// the two cars at the Circle K at Tammsaare / Sõpruse (Martin, 19 Dec 2026), as the photo has them
assert.ok( noPark( W, - 2235.89, 3482.89 ), 'before the wash\'s way out' );
assert.ok( noPark( W, - 2181.97, 3493.63 ), 'in the way in from Sõpruse pst' );
// and the cars beside them stay
assert.ok( ! noPark( W, - 2244.9, 3467.39 ), 'a car behind the station stays' );
assert.ok( ! noPark( W, - 2189.78, 3448.33 ), 'a car by the restaurant stays' );

// where the wash lets the car go there is room for it, at both ends of every drive-through
for ( const w of W ) if ( w.t === 0 ) for ( const s of w.thru ? [ 1, - 1 ] : [ - 1 ] ) {

	const a = s * ( w.l / 2 + 5.2 );
	assert.ok( beforeWash( w, w.c[ 0 ] + w.u[ 0 ] * a, w.c[ 1 ] + w.u[ 1 ] * a ), 'free before the door: ' + w.osm );

}

// it takes only a few cars and stalls of the map: a rule gone wide would empty car parks
let traced = 0, stalls = 0, hand = 0;
const each = ( dir, c0, f ) => { for ( const n of readdirSync( new URL( '../public/' + dir, import.meta.url ) ) ) if ( n[ 0 ] === c0 ) for ( const v of Object.values( read( 'public/' + dir + '/' + n ) ) ) f( v ); };
each( 'paint', 'q', v => { for ( const c of v && v.c || [] ) { const x = c[ 0 ] / 100, z = c[ 1 ] / 100; if ( noPark( W, x, z ) ) traced ++; if ( HAND.some( h => Math.hypot( h[ 0 ] - x, h[ 1 ] - z ) < h[ 2 ] ) ) hand ++; } } );
each( 'park', 'k', v => { for ( const R of v || [] ) for ( let i = 0; i < R[ 6 ]; i ++ ) if ( noPark( W, ( R[ 0 ] + R[ 2 ] * ( i + 0.5 ) + R[ 4 ] / 2 ) / 100, ( R[ 1 ] + R[ 3 ] * ( i + 0.5 ) + R[ 5 ] / 2 ) / 100 ) ) stalls ++; } );
assert.equal( hand, HAND.length, 'every hand entry takes exactly one traced car' );
assert.ok( traced < 40 && stalls < 120, 'only a few: ' + traced + ' cars, ' + stalls + ' stalls' );
console.log( 'nopark-test ok:', traced, 'traced cars and', stalls, 'stalls kept free' );
