// The PI each tuning part adds to each car, from the game's physics: node scripts/pi/parts.mjs -> src/pi-parts.js
// Every car is measured (measure.mjs) with one part at a time in its data (part-fx.js tunedSpec) and put round the same
// reference lap as its factory index (build.mjs). A set of parts is shown as the sum of its parts' points (main.js
// tunedPi): close, not exact; the factory figure stays the one in pi-data.js.
import fs from 'node:fs';
import { CAR_SPECS } from '../../src/vehicle.js';
import { measure } from './measure.mjs';
import { PART_FX, tunedSpec } from '../../src/part-fx.js';
import { piRaw as piFrom } from './build.mjs'; // the unfloored index: a part's points are a difference
const only = process.argv[ 2 ] ? process.argv[ 2 ].split( ',' ) : null, out = {};
const ENG_OUT = new Set( [ 'f108' ] ); // takes no engine part
for ( const s of CAR_SPECS ) {

	if ( only && ! only.includes( s.id ) ) continue;
	const t0 = Date.now(), base = piFrom( measure( s ) ), row = {};
	// the physics wanders a few points from run to run: a part never shows less than nothing
	for ( const p in PART_FX ) if ( ! ( ENG_OUT.has( s.id ) && /\d$/.test( p ) ) ) row[ p ] = Math.max( 0, piFrom( measure( tunedSpec( s, [ p ] ) ) ) - base );
	out[ s.id ] = row;
	console.log( s.id, base, JSON.stringify( row ), ( Date.now() - t0 ) / 1000 + ' s' );

}
if ( ! only ) fs.writeFileSync( new URL( '../../src/pi-parts.js', import.meta.url ), `// Made by scripts/pi/parts.mjs from the game's physics; do not edit by hand. PI points each tuning part adds, per car.\nexport const PART_PI = ${ JSON.stringify( out ) };\n` );
process.exit( 0 );
