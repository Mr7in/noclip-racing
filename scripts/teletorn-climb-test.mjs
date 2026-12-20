// Teletorni trepijooks (src/teletorn-climb.js): the ramp is whole, clear of the bowl, not too steep, and its gates stand in order.
import { climb, rampY, slope, towerTracks, RAIL_LOW, DECK_Y } from '../src/teletorn-climb.js';
const { C, N, grade } = climb(), bad = [], X = 8307, Z = - 3940;
for ( const c of C ) {

	const on = rampY( c.x, c.z, c.y + 0.3 ), r = Math.hypot( c.x - X, c.z - Z ) - c.w / 2, h = c.y - 24;
	if ( on === null || Math.abs( on - c.y ) > 0.03 ) bad.push( `no floor at ${c.s}: ${on} for ${c.y}` );
	// the slope holds out to the very edge, both sides (a wall there threw cars over, 20 Dec 2026)
	if ( c.s > 3 && c.s < N - 4 ) for ( const v of [ - c.w / 2 - 0.1, - c.w / 2 + 0.2, 0, c.w / 2 - 0.2, c.w / 2 + 0.1 ] ) { const y = rampY( c.x + c.nx * v, c.z + c.nz * v, c.y + 0.5 ); if ( y === null || slope.y < 0.97 ) bad.push( `edge at ${c.s}, ${v.toFixed( 1 )}: floor ${y}, slope ${slope.y.toFixed( 2 )}` ); }
	if ( h > 157 && h < 175.2 && r < 17.1 && c.s < N - 60 ) bad.push( `in the bowl at ${c.s}` );
	if ( c.s > 60 && c.s < N - 60 ) { const over = rampY( c.x, c.z, 1e5 ); if ( over - c.y > 0.1 && over - c.y < 6 ) bad.push( `low ceiling at ${c.s}` ); const below = rampY( c.x, c.z, c.y - 3 ); if ( below !== null && c.y - below < 6 ) bad.push( `floor too near under ${c.s}` ); }

}
if ( grade > 0.16 ) bad.push( 'grade ' + grade );
if ( Math.abs( C[ N - 1 ].y - DECK_Y ) > 0.15 ) bad.push( 'the end hangs ' + ( C[ N - 1 ].y - DECK_Y ) );
const [ T ] = towerTracks(), n = T.pts.length / 3; if ( T.gates.some( ( g, i ) => g >= n || i && g - T.gates[ i - 1 ] < 5 ) ) bad.push( 'gates ' + T.gates );
if ( ! ( RAIL_LOW[ 1 ] > 0.3 && RAIL_LOW[ 1 ] < 2 ) ) bad.push( 'rail ' + RAIL_LOW );
if ( bad.length ) { console.error( bad.slice( 0, 10 ).join( '\n' ) ); process.exit( 1 ); }
console.log( `trepijooks ok: ${N} m, grade ${( grade * 100 ).toFixed( 1 )} %, ${T.gates.length} gates` );
