// EV chargers and the battery: the list is sane, a stall takes a car, an electric car drains and fills its battery, not the tank (npm test).
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import assert from 'node:assert/strict';

const D = JSON.parse( readFileSync( new URL( '../src/charge-data.json', import.meta.url ) ) );
const AREA = JSON.parse( readFileSync( new URL( './area.json', import.meta.url ) ) ).map( ( [ e, n ] ) => [ e - 542000, 6589000 - n ] );
const inside = ( x, z ) => { let c = false; for ( let i = 0, j = AREA.length - 1; i < AREA.length; j = i ++ ) if ( ( AREA[ i ][ 1 ] > z ) !== ( AREA[ j ][ 1 ] > z ) && x < ( AREA[ j ][ 0 ] - AREA[ i ][ 0 ] ) * ( z - AREA[ i ][ 1 ] ) / ( AREA[ j ][ 1 ] - AREA[ i ][ 1 ] ) + AREA[ i ][ 0 ] ) c = ! c; return c; };
assert.ok( D.length >= 150, 'stations: ' + D.length );
assert.equal( new Set( D.map( d => d.k ) ).size, D.length, 'keys are unique' );
for ( const d of D ) {

	assert.ok( Number.isInteger( d.k ) && Math.abs( d.k ) < 16777216, 'key in the server\'s range: ' + d.osm );
	assert.equal( ( d.k % 16 + 16 ) % 16, d.b, 'the brand is in the key: ' + d.osm );
	assert.ok( d.s.length >= 1 && d.s.length <= 8 && d.kw >= 11 && d.kw <= 500, 'stalls and power: ' + d.osm );
	assert.ok( Math.abs( Math.hypot( ...d.u ) - 1 ) < 0.01, 'unit direction: ' + d.osm );
	assert.ok( d.s.every( p => inside( ...p ) ), 'inside the map: ' + d.osm );
	assert.ok( d.w >= 2 && d.w <= 4.5 && d.d >= 4 && d.d <= 7, `a car fits the stall: ${d.osm} ${d.w} x ${d.d}` );

}

// the game's own module over the same data (node wants the JSON's type spelled out: a loader adds it)
register( 'data:text/javascript,' + encodeURIComponent( `export async function load( url, ctx, next ) { if ( url.endsWith( '.json' ) ) { const { readFileSync } = await import( 'node:fs' ); return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync( new URL( url ), 'utf8' ) }; } return next( url, ctx ); }` ) );
const { CHARGERS, BRANDS, chargerAt, nearestCharger, chargeKeepOut, chargeSecs } = await import( '../src/charge-stations.js' );
for ( const c of CHARGERS ) {

	assert.ok( BRANDS.includes( c.brand ), 'a named brand' );
	for ( const p of c.s ) { assert.ok( chargerAt( ...p ), 'every stall charges' ); assert.ok( chargeKeepOut( ...p ), 'and holds no parked car' ); }

}

assert.equal( chargerAt( 0, 100000 ), null ); assert.ok( ! chargeKeepOut( 0, 100000 ) );
assert.ok( nearestCharger( - 900, 1030 ).d < 1500, 'one near the start' );
assert.ok( chargeSecs( 22 ) === 20 && chargeSecs( 400 ) === 4 && chargeSecs( 50 ) > chargeSecs( 150 ), 'a stronger plug is faster' );
console.log( 'charge-test ok:', D.length, 'stations', D.reduce( ( a, d ) => a + d.s.length, 0 ), 'stalls' );
