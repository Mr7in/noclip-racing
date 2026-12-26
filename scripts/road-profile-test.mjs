import assert from 'node:assert/strict';
import { widthFn, reachesDeck, deckRim, footBeside, bankHeight, yardHeight, nearJunction, footLevel, groundUp } from '../src/road-profile.js';
import { rollLanes } from './health/roll-lanes.js';

import yard from '../src/ulemiste-yard.json' with { type: 'json' };

for ( const [x,z] of [[5215,-3319],[5183,-3349],[5199,-3334]] ) assert.equal( bankHeight( x, z, 4.9 ), 1.36 );
assert.equal( bankHeight( 5199, -3334, -0.6 ), -0.6 );
assert.equal( bankHeight( 5200, -3355, 5.4 ), 5.4 );
assert.ok( Math.abs( bankHeight( 5218, -3325, 4.7 ) - 2.4 ) < 0.4 ); // the lidar's bank at the north east end
assert.equal( bankHeight( 5215, -3329, 5.4 ), 5.4 ); // the abutment stays
{ // the ground at a wall's foot follows the street beside it, not the segment's one level

	const V = new Float32Array( 400 ).fill( NaN );
	for ( let i = 0; i < 20; i ++ ) for ( let j = 0; j < 8; j ++ ) V[ j * 20 + i ] = 22 - i * 0.03;
	const at = v => footLevel( V, 20, 10.5, v, 0, -1, 22.1 );
	assert.ok( Math.abs( at( 8.5 ) - 21.7 ) < 1e-5 && at( 14.5 ) === 22.1 && at( 11.9 ) > 21.7 && at( 11.9 ) < 22.1 );
	assert.equal( footLevel( V, 20, 10.5, 8.5, 0, -1, 24 ), 24 ); // another level

}
for ( const line of Object.values( yard ) ) {

	assert.equal( line[ 0 ][ 3 ], 0 );
	assert.ok( line.filter( p => p[ 0 ] >= 4500 ).every( p => p[ 3 ] === 0 ) );
	assert.equal( line.at( -1 )[ 3 ], 0 );
	for ( let i = 1; i < line.length; i ++ ) {

		const dx = line[ i ][ 0 ] - line[ i - 1 ][ 0 ];
		assert.ok( dx > 0 && dx < 12 );
		assert.ok( Math.abs( line[ i ][ 2 ] - line[ i - 1 ][ 2 ] ) < 0.06 * dx );

	}

}
assert.ok( Math.abs( yardHeight( yard, 4269, 1425, 45 ) - 46.46 ) < 0.08 );
assert.equal( yardHeight( yard, 4269, 1480, 45 ), 45 );

const w = [ 1, 10.5, 3, 1, 0, 0, 0, [ 240, 16, 250, 16 ], 0, [ 10, 10 ], 0, [ 1, 0, 50, 10, 7, 2, 0, 10, 7 ], 91 ];
const width = widthFn( w );
assert.deepEqual( [0,5,10,40,45,50].map( width ), [ 7, 8.75, 10.5, 10.5, 8.75, 7 ] );
assert.equal( reachesDeck( 13.8, 13, true ), false );
assert.equal( reachesDeck( 13.8, 14.4, true ), true );
assert.equal( reachesDeck( 13.8, 13, false ), true );
assert.equal( reachesDeck( NaN, 0, false ), false );
const chunk = { group: {}, data: { w: [ w ] } };
const R = { chunks: new Map( [ [ 'test', chunk ] ] ), at: () => chunk };
for ( const layer of [ 0, 1, 2 ] ) {

	w[ 4 ] = layer;
	const flat = rollLanes( R, { ground: () => 10 }, 250, 16, widthFn );
	assert.equal( flat.steps.length, 0 );
	assert.equal( flat.levels[ layer ], 1 );
	assert.equal( flat.seams, 9 );
	const bad = rollLanes( R, { ground: ( x, z ) => x >= 250 && z < 13 ? 10.4 : 10 }, 250, 16, widthFn );
	assert.ok( bad.steps.some( s => s[ 2 ] === 0.4 && s[ 7 ] === layer ) );

}
R.at = x => x >= 250 ? null : chunk;
assert.ok( rollLanes( R, { ground: () => 10 }, 250, 16, widthFn ).missing );
// what lies behind a wall is no slope (T1's spirals, every viaduct, 26 Dec 2026); without a wall the mean stays (a kicker's lip)
{

	const lean = ( g, wall, x = 0 ) => { const n = groundUp( g, wall, x, 0, [] ); return Math.hypot( n[ 0 ], n[ 2 ] ); };
	const edge = x => x < 0.5 ? 10 + x * 0.05 : 3, rail = x => Math.abs( x - 0.5 ) < 0.62;
	assert.ok( Math.abs( lean( edge, rail ) - 0.05 ) < 1e-9 ); // the deck's own fall
	assert.ok( lean( edge, () => false ) > 3 ); // open edge: as before
	assert.ok( Math.abs( lean( x => x * 0.9, () => true ) - 0.9 ) < 1e-9 ); // an even steep hill keeps its slope beside a wall

}
console.log( 'Tapers, bridge selection, outer wheel tracks and seams passed' );

const junctions = [0,0,4,12,1, 0,0,3,-4,2, 20,0,3,0,0];
assert.equal(nearJunction(junctions,0,0,1.5,0),false);
assert.equal(nearJunction(junctions,0,0,1.5,1),true);
assert.equal(nearJunction(junctions,0,0,1.5,2),true);
assert.equal(nearJunction(junctions,20,0,1.5,0),true);
assert.equal(nearJunction(junctions,25,0,1.5,0),false);
// a car deck's rim: one cell past the deck's last one carries a wheel at the deck's level, not a car below, not beside a footbridge, not two cells out
{

	const N = 10, V = new Float32Array( N * N ).fill( NaN ), foot = new Uint8Array( N * N );
	for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < 5; i ++ ) V[ j * N + i ] = 12;
	assert.equal( deckRim( V, null, N, 5.4, 5.5, 12.4 ), 12 );
	assert.ok( Number.isNaN( deckRim( V, null, N, 6.4, 5.5, 12.4 ) ), 'two cells out' );
	assert.ok( Number.isNaN( deckRim( V, null, N, 5.4, 5.5, 6.5 ) ), 'the street below' );
	assert.ok( Number.isNaN( deckRim( V, null, N, 5.4, 5.5, undefined ) ), 'things laid along a road' );
	foot.fill( 1 ); assert.ok( Number.isNaN( deckRim( V, foot, N, 5.4, 5.5, 12.4 ) ), 'a footbridge' );

}

// a footway's own bridge beside a road's: the car deck keeps its cells, a street on the ground too, a footbridge with no car deck under it stays
{

	const V = Float32Array.from( [ 24.8, 10, 23.4, 24 ] ), foot = Uint8Array.from( [ 1, 1, 1, 1 ] );
	assert.equal( footBeside( V, foot, Float32Array.from( [ 25.8, NaN, NaN, 17 ] ), Float32Array.from( [ NaN, 4, 25.4, 24.5 ] ) ), 3 );
	assert.ok( Math.abs( V[ 0 ] - 25.8 ) < 1e-5 && V[ 1 ] === 10 && Number.isNaN( V[ 2 ] ) && V[ 3 ] === 17, 'the deck far under a footway, a street between them' );
	assert.deepEqual( [ ...foot ], [ 0, 1, 0, 0 ] );

}
