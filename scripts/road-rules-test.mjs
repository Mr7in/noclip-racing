// The lights and the forbidden ways (src/road-rules.js): what counts as red, amber, green, waited, a sign passed; the gates' data holds together.
import { readFileSync } from 'node:fs';
import { RoadRules, lightAt, plainAt, RED, AMBER, GREEN } from '../src/road-rules.js';
import { CYCLE } from '../src/signals-rules.js';
import { Boonus, premiumAt, needleAt, PREMIUM, CLASSES } from '../src/boonus.js';
const bad = [], ok = ( v, m ) => { if ( ! v ) bad.push( m ); };
const g = [ 0.2, 0.6 ], ms = f => ( f + 1000 ) * CYCLE * 1000;
ok( lightAt( g, ms( 0.21 ) ) === GREEN && lightAt( g, ms( 0.6 ) - 4000 ) === GREEN && lightAt( g, ms( 0.6 ) - 1500 ) === AMBER && lightAt( g, ms( 0.61 ) ) === RED && lightAt( g, ms( 0.2 ) - 1000 ) === RED, 'the colours of a light' );
ok( plainAt( 0, 5 ) === GREEN && plainAt( 0, 11 ) === AMBER && plainAt( 0, 20 ) === RED && plainAt( Math.PI / 2, 5 ) === RED, 'a plain pole' );
// a drive north (z falls) over a gate at z = 0; path: [ vx, vz, seconds ]
function drive( path, start, { rows = [ [ - 4, 0, 4, 0, 0, g, 0, 0 ] ], bans = [], poles = [], x = 2, z = 40, pass, clock = 0 } = {} ) {

	const got = [], R = new RoadRules( { light: ( c, w ) => got.push( c + ( w ? '+' : '' ) ), ban: k => got.push( 'ban' + k ) } ); R.setLights( rows ); R.setBans( bans );
	let now = start; for ( const [ vx, vz, sec ] of path ) for ( let t = 0; t < sec; t += 1 / 60 ) { x += vx / 60; z += vz / 60; now += 1000 / 60; clock += 1 / 60; R.update( { dt: 1 / 60, x, z, vx, vz, now, poles, clock, pass } ); }
	return got.join( ' ' );

}
const is = ( a, b, m ) => ok( a === b, `${ m }: got "${ a }", not "${ b }"` ), N = [ 0, - 14, 6 ];
is( drive( [ N ], ms( 0.3 ) ), 'green', 'green' ); is( drive( [ N ], ms( 0.7 ) ), 'red', 'red' ); is( drive( [ N ], ms( 0.6 ) - 4700 ), 'amber', 'amber' );
is( drive( [ [ 0, - 14, 2.6 ], [ 0, 0, 20 ], N ], ms( 0.2 ) - 20000 ), 'green+', 'waited, then green' );
is( drive( [ [ 0, - 14, 2.6 ], [ 0, 0, 4 ], N ], ms( 0.7 ) ), 'red+', 'waited, lost patience' );
is( drive( [ [ 0, 14, 6 ] ], ms( 0.7 ), { z: - 40 } ), '', 'out of the junction the other way' ); is( drive( [ N ], ms( 0.7 ), { x: 6 } ), '', 'beside the lanes' );
is( drive( [ [ 0, - 14, 3 ], [ 0, 0, 60 ] ], ms( 0.7 ) ), '', 'two metres over the line and stopped' );
const A = [ [ - 4, 0, 4, 0, 0, g, [ 0.65, 0.8 ], 0 ] ]; // a left arrow of its own
is( drive( [ [ 0, - 14, 3.4 ], [ - 10, 0, 4 ] ], ms( 0.3 ), { rows: A } ), 'red', 'left on a red arrow' ); is( drive( [ [ 0, - 14, 3.4 ], [ - 10, 0, 4 ] ], ms( 0.68 ), { rows: A } ), 'green', 'left on a green arrow' );
is( drive( [ N ], ms( 0.68 ), { rows: A } ), 'red', 'straight on while only the arrow is green' );
is( drive( [ N ], ms( 0.7 ), { rows: [ ...A, [ - 4, - 3, 4, - 3, 10, [ 0.65, 0.95 ], 0, 0 ] ] } ), 'green', 'two lines of one approach: the kinder' );
is( drive( [ N ], 0, { rows: [], poles: [ { x: 5, z: 0, yaw: 0 } ], clock: 18 } ), 'red', 'a plain pole' ); is( drive( [ N ], 0, { rows: [], poles: [ { x: - 5, z: 0, yaw: 0 } ], clock: 18 } ), '', 'a plain pole on the left' );
const B = { rows: [], bans: [ [ - 4, 0, 4, 0, 0, 1 ] ] };
is( drive( [ N, [ 0, 14, 5 ], N ], 0, B ), 'ban1', 'a sign counts once in 20 s, and not from behind' ); is( drive( [ N ], 0, { ...B, pass: k => k === 1 } ), '', 'who may pass' );
// the insurance: always dearer after an offence, the needle goes left, the scale's thirds
for ( const q of [ 100, 60, 25, 6 ] ) { const b = new Boonus( { get: ( k, d ) => k === 'bk' ? { q, km: 9 } : d, set() {} } ), n = needleAt( b.level ), r = b.offence( 'red', false, 0 ); ok( r[ 1 ] - r[ 0 ] >= 0.9 && needleAt( b.level ) < n, `a red light at ${ q }: ${ r }` ); ok( b.offence( 'ban', true, 0 ) === null, 'neutral ground' ); }
for ( let v = 1; v <= 100; v ++ ) ok( premiumAt( v ) <= premiumAt( v - 1 ) && needleAt( v ) > needleAt( v - 1 ), `the scale at ${ v }` );
ok( premiumAt( 0 ) === PREMIUM[ 0 ] && premiumAt( 100 ) === PREMIUM[ CLASSES.length - 1 ] && needleAt( 0 ) === 0 && Math.abs( needleAt( 100 ) - 1 ) < 1e-9 && needleAt( 25 ) > 0.36 && needleAt( 25 ) < 0.6, 'the ends of the scale' );
// the data
const L = JSON.parse( readFileSync( 'public/signals/gates.json', 'utf8' ) ).gates, S = JSON.parse( readFileSync( 'public/roadbans.json', 'utf8' ) ).bans, T = JSON.parse( readFileSync( 'public/roadsigns.json', 'utf8' ) ).liiklusmargid.tsign;
for ( const [ q, k ] of [ ...L.map( q => [ q, 'light' ] ), ...S.map( q => [ q, 'ban' ] ) ] ) {

	const w = Math.hypot( q[ 2 ] - q[ 0 ], q[ 3 ] - q[ 1 ] ), h = q[ 4 ] * Math.PI / 180, right = ( ( q[ 2 ] - q[ 0 ] ) * Math.cos( h ) + ( q[ 3 ] - q[ 1 ] ) * Math.sin( h ) ) / w;
	ok( w > 1 && w < 40 && right > 0.95, `${ k } gate ${ q.slice( 0, 5 ) }: ${ w.toFixed( 1 ) } m wide, ${ right.toFixed( 2 ) } across` );
	if ( k === 'light' ) ok( q[ 5 ] && q[ 5 ][ 1 ] > q[ 5 ][ 0 ], `light gate ${ q }: no green` );

}
ok( L.length > 700, `${ L.length } light gates` );
for ( const s of T ) ok( s.length === 4 && s[ 3 ] >= 0 && s[ 3 ] <= 24, `sign ${ s }` );
if ( bad.length ) { console.error( 'road rules:\n  ' + bad.slice( 0, 30 ).join( '\n  ' ) ); process.exit( 1 ); }
console.log( `road rules ok: ${ L.length } light gates, ${ S.length } forbidden ways, ${ T.filter( s => s[ 3 ] > 2 ).length } signs of 26 Dec` );
