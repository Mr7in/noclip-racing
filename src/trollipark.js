import * as THREE from 'three';
import { Bussipark } from './bussipark.js';
import { corridor } from './vigur.js';
import { COURSE, coursePath, trolliTracks, f } from './trollipark-course.js';

// The trolley depot at Paldiski mnt 48 (Martin, 23 Dec 2026): its halls are the map's own blocks, the parked trolleys are src/fleet.js'
// (places: scripts/landmarks/trollipark.json, then scripts/models/fleet/places.py; the json is, written by scripts/trollipark/places.mjs so that none stands in the
// course's lane) and Trollipargi vigursõit runs round the halls (src/trollipark-course.js). Built on the bus depot's class: ramp, cones, paint.
export { trolliTracks };
const CENTRE = new THREE.Vector2( ...f( 40, - 15 ) );
let lane = null, wide = null;
export const trolliClear = ( x, z ) => ( lane || ( lane = corridor( [ coursePath() ], 5.5 ) ) )( x, z );
export const trolliKeepOut = ( x, z ) => Math.abs( x - CENTRE.x ) < 170 && Math.abs( z - CENTRE.y ) < 170; // the yard belongs to the trolleys: no parked cars of the map

export class Trollipark extends Bussipark {

	get D() { return COURSE; }
	get C() { return CENTRE; }
	path() { return coursePath(); }
	busList() { return COURSE.buses.map( b => b.slice() ); } // (the landmark draws them and makes them solid; the cones keep clear of them)
	corners() { return [ f( - 40, - 52 ), f( 60, - 60 ), f( 91, - 40 ), f( 91, 40 ), f( 58, 30 ) ]; }
	inWash() { return false; }
	buildYard() { this.buildRamps(); this.buildCourse(); }
	words( D, K, word, toe ) { return [ word( 'SLAALOM', ...D.slalom[ 0 ], 14 ), word( 'HÜPE', ...toe( K[ 0 ] ), 9 ), word( 'SÕÕRIK', ...f( 89, - 6 ), 6 ) ]; }

}
