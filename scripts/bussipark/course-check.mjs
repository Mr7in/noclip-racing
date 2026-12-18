// node scripts/bussipark/course-check.mjs > /tmp/course.json : the lap, the course's own buses and ramps for a drawing
import { coursePath, COURSE, bussiparkTracks, keepBus, WASH, w, f } from '../../src/bussipark-course.js';
import fs from 'fs';
const D = JSON.parse( fs.readFileSync( new URL( '../../src/bussipark-data.json', import.meta.url ) ) );
const T = bussiparkTracks()[ 0 ];
console.log( JSON.stringify( { path: coursePath(), len: T.len, gates: T.gates.length, buses: COURSE.buses, kickers: COURSE.kickers, slalom: COURSE.slalom,
	real: D.buses.map( b => [ ...b, keepBus( b[ 0 ], b[ 1 ], b[ 2 ], b[ 3 ] ) ? 1 : 0 ] ), wash: [ w( 0, 0 ), w( WASH.len, 0 ), w( WASH.len, WASH.w ), w( 0, WASH.w ) ] } ) );
