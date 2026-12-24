// vasalemma.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import { TRACKS } from './track-rules.js';
import D from './vasalemma-data.json';
import { SiteGround } from './site-ground.js';
import * as THREE from 'three';


// Vasalemma rallikrossirada (Vasalemma alevik, Lääne-Harju vald): Estonia's old rallycross track round the lakes of a limestone quarry (Martin, 20 Dec
// 2026), the layout of the championship round of August 2021, anticlockwise. The lap is src/kart-track.js; what is this place's own:
//   - the ground beside the track (src/site-ground.js, lidar): the causeway between the lakes is narrower than the game's 5 m terrain can draw
//   - the joker lap round the rocks at marshals' post 2: a gravel lane of its own; a lap through it counts, it is not compulsory
//   - the seven marshals' posts, the service park north of the road, the secretariat's cabin, the tower at the line
// Where everything is: scripts/tracks/vasalemma.py.
export const X = D.ex, SITE = new SiteGround( D.site );

export const seg = ( x, z, a, b ) => { const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); return Math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z ); };
export const along = ( P, x, z ) => { let d = 1e9; for ( let i = 0; i + 1 < P.length; i ++ ) d = Math.min( d, seg( x, z, P[ i ], P[ i + 1 ] ) ); return d; };
// the joker's line, rounded ( Catmull-Rom, 4 points a stretch )
export const JOKER = new THREE.CatmullRomCurve3( X.joker.map( p => new THREE.Vector3( p[ 0 ], 0, p[ 1 ] ) ) ).getPoints( X.joker.length * 4 ).map( p => [ p.x, p.z ] );
export const box2 = ( P, m ) => [ Math.min( ...P.map( p => p[ 0 ] ) ) - m, Math.max( ...P.map( p => p[ 0 ] ) ) + m, Math.min( ...P.map( p => p[ 1 ] ) ) - m, Math.max( ...P.map( p => p[ 1 ] ) ) + m ];
export const JB = box2( JOKER, 8 ), inB = ( B, x, z ) => x > B[ 0 ] && x < B[ 1 ] && z > B[ 2 ] && z < B[ 3 ];
export const FIELD = [ ...X.tents, ...X.visitors, X.cabin, X.tower, X.board, ...X.kp ], FB = box2( FIELD, 10 );
export const CX = D.P.reduce( ( a, p ) => a + p[ 0 ], 0 ) / D.P.length, CZ = D.P.reduce( ( a, p ) => a + p[ 1 ], 0 ) / D.P.length;
export const vasalemmaClear = ( x, z ) => Math.abs( x - CX ) < 360 && Math.abs( z - CZ ) < 420 && ( ( h => !! h && h.e < 4 )( TRACKS.vasalemma.lane( x, z ) ) || inB( JB, x, z ) && along( JOKER, x, z ) < X.jw / 2 + 2 || inB( FB, x, z ) && FIELD.some( p => Math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < 7 ) );

// the joker's lane is the track's own gravel
export const gravelAt = ( x, z ) => inB( JB, x, z ) && along( JOKER, x, z ) < X.jw / 2;
// the lap's rules (src/kart-rules.js) with what is this place's own: the joker is the place's surface too, nothing of the map's stands on its field, and the
// map's streets do not move the ground anywhere on the site's own grid. The class (src/vasalemma.js) answers with these.
const K = TRACKS.vasalemma;
export const VASALEMMA = { ...K,
	covers: ( x, z ) => K.covers( x, z ) || gravelAt( x, z ),
	site: ( x, z ) => K.site( x, z ) || gravelAt( x, z ),
	clear: ( x, z, m ) => K.clear( x, z, m ) || vasalemmaClear( x, z ),
	level: ( x, z ) => SITE.at( x, z ) !== null ? 1 : K.level( x, z ) };
