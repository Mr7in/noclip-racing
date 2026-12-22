// Car washes and dirt: the list is sane and the dirt adds up as the scope says (npm test).
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Dirt, DIRT_M } from '../src/dirt.js';

const D = JSON.parse( readFileSync( new URL( '../src/wash-data.json', import.meta.url ) ) );
const AREA = JSON.parse( readFileSync( new URL( './area.json', import.meta.url ) ) ).map( ( [ e, n ] ) => [ e - 542000, 6589000 - n ] );
const inside = ( x, z ) => { let c = false; for ( let i = 0, j = AREA.length - 1; i < AREA.length; j = i ++ ) if ( ( AREA[ i ][ 1 ] > z ) !== ( AREA[ j ][ 1 ] > z ) && x < ( AREA[ j ][ 0 ] - AREA[ i ][ 0 ] ) * ( z - AREA[ i ][ 1 ] ) / ( AREA[ j ][ 1 ] - AREA[ i ][ 1 ] ) + AREA[ i ][ 0 ] ) c = ! c; return c; };
assert.ok( D.length >= 60, 'washes: ' + D.length );
assert.equal( new Set( D.map( d => d.k ) ).size, D.length, 'keys are unique' );
for ( const d of D ) {

	assert.ok( Number.isInteger( d.k ) && Math.abs( d.k ) < 16777216, 'key in the server\'s range: ' + d.osm );
	assert.ok( [ 0, 1, 2 ].includes( d.t ) && d.n, 'kind and name: ' + d.osm );
	assert.ok( Math.abs( Math.hypot( ...d.u ) - 1 ) < 0.01, 'unit direction: ' + d.osm );
	assert.ok( inside( ...d.c ), 'inside the map: ' + d.osm );
	assert.ok( d.bays >= 1 && d.l >= 4 && d.w / d.bays >= ( d.t === 2 ? 3 : 4 ), 'a car fits each lane or bay: ' + d.osm + ' ' + d.w + ' / ' + d.bays );
	if ( d.t === 0 ) assert.ok( d.l >= 9 && d.l <= 45, 'a hall\'s length: ' + d.osm + ' ' + d.l );

}

for ( const t of [ 0, 1, 2 ] ) assert.ok( D.filter( d => d.t === t ).length >= 10, 'ten or more of kind ' + t );

// dirt: about 83 km of asphalt to full, grass about six times faster, a wash takes it all, half a wash leaves what was not sprayed
const mem = {}, store = { get: ( k, d ) => k in mem ? mem[ k ] : d, set: ( k, v ) => { mem[ k ] = v; } };
const dirt = new Dirt( store ); dirt.setCar( 'a' );
for ( let m = 0; m < DIRT_M / 2; m += 20 ) dirt.add( 20, 1 );
assert.ok( Math.abs( dirt.lvl - 0.5 ) < 0.01, 'half dirty after half of DIRT_M on asphalt: ' + dirt.lvl );
dirt.setCar( 'b' ); assert.equal( dirt.lvl, 0, 'another car starts clean' );
let km = 0; while ( dirt.lvl < 1 && km < 100 ) { dirt.add( 100, 0 ); km += 0.1; }
assert.ok( Math.abs( km - DIRT_M / 6000 ) < 0.5, 'grass: six times faster than asphalt, was ' + km.toFixed( 1 ) );
assert.ok( dirt.col[ 0 ] < 0.25 && dirt.col[ 2 ] < 0.12, 'mud is brown' );
dirt.setCar( 'a' ); assert.ok( Math.abs( dirt.lvl - 0.5 ) < 0.01, 'each car keeps its own dirt' );
dirt.wipe( 0.5 ); assert.ok( Math.abs( dirt.left() - 0.5 ) < 0.05, 'half wiped' );
dirt.settle(); assert.ok( Math.abs( dirt.lvl - 0.25 ) < 0.03, 'a wash left half done leaves half the dirt' );
dirt.clean(); assert.equal( dirt.lvl, 0 ); assert.equal( mem.dirt1.a, undefined, 'a clean car is not kept' );
// hits: a tree leaves more than a post, a harder hit more than a light one, and it is brown
dirt.setCar( 'c' ); dirt.bump( 'tree', 0.5 ); const tree = dirt.lvl; assert.ok( tree > 0.018 && tree < 0.03, 'a tree at a middling hit: ' + tree );
dirt.setCar( 'd' ); dirt.bump( 'metal', 0.5 ); assert.ok( dirt.lvl < tree / 2, 'a post leaves less than a tree' );
dirt.setCar( 'e' ); dirt.bump( 'tree', 1 ); assert.ok( dirt.lvl > tree && dirt.col[ 2 ] < 0.1, 'harder: more; bark is brown' );
console.log( 'wash-test ok:', D.length, 'washes' );
