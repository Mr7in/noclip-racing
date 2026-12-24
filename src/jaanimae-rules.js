// jaanimae.js's rules for the street builder and the world: what stands where, with no scene and no mesh (src/place-rules.js)
import D from './jaanimae-data.json';
import { SiteGround } from './site-ground.js';
import { TRACKS } from './track-rules.js';


// Jaanimäe rallirada (Jaanimäe Ring, Rahula küla, Saku vald): the gravel track of the folk sprints and the youth rally sprint, as it lay in
// 2007 (Martin, 20 Dec 2026), clockwise. The lap is src/kart-track.js; what is this place's own:
//   - the ground: a 2 m grid off the lidar of 2009 and 2013 (src/site-ground.js), because the earth banks between the legs are the track
//   - the way in from the Rahula - Saku road, the service area on the field beside it, the judges' bus with the notice board, the old building in the middle
// Where everything stands: scripts/tracks/jaanimae.py, read off the 2007 orthophoto.
export const X = D.ex, SITE = new SiteGround( D.site );

export const seg = ( x, z, a, b ) => { const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); return Math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z ); };
export const along = ( P, x, z ) => { let d = 1e9; for ( let i = 0; i + 1 < P.length; i ++ ) d = Math.min( d, seg( x, z, P[ i ], P[ i + 1 ] ) ); return d; };
export const inside = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) if ( ( Q[ i ][ 1 ] > z ) !== ( Q[ j ][ 1 ] > z ) && x < ( Q[ j ][ 0 ] - Q[ i ][ 0 ] ) * ( z - Q[ i ][ 1 ] ) / ( Q[ j ][ 1 ] - Q[ i ][ 1 ] ) + Q[ i ][ 0 ] ) c = ! c; return c; };
export const PATHS = [ ...X.paths, [ 5, X.lane ] ];
// gravel beside the track: a 1 m raster, made once
export const all = [ ...X.pads.flat(), ...PATHS.flatMap( p => p[ 1 ] ) ], GX = Math.floor( Math.min( ...all.map( p => p[ 0 ] ) ) ) - 4, GZ = Math.floor( Math.min( ...all.map( p => p[ 1 ] ) ) ) - 4;
export const GW = Math.ceil( Math.max( ...all.map( p => p[ 0 ] ) ) ) + 4 - GX, GH = Math.ceil( Math.max( ...all.map( p => p[ 1 ] ) ) ) + 4 - GZ;
export let RAS = null;
export function gravelAt( x, z ) {

	const i = Math.floor( x - GX ), j = Math.floor( z - GZ );
	if ( i < 0 || j < 0 || i >= GW || j >= GH ) return false;
	if ( ! RAS ) { RAS = new Uint8Array( GW * GH ); for ( let b = 0; b < GH; b ++ ) for ( let a = 0; a < GW; a ++ ) { const px = GX + a + 0.5, pz = GZ + b + 0.5; if ( X.pads.some( Q => inside( Q, px, pz ) ) || PATHS.some( ( [ w, P ] ) => along( P, px, pz ) < w / 2 ) ) RAS[ b * GW + a ] = 1; } }
	return RAS[ j * GW + i ] === 1;

}
// the service field and the visitors' parking: no map trees, fences or lamps (today there are heaps of soil with bushes)
export const FIELD = [ ...X.tents, ...X.vans, ...X.visitors, X.bus, X.toilets ];
export const CX = D.P.reduce( ( a, p ) => a + p[ 0 ], 0 ) / D.P.length, CZ = D.P.reduce( ( a, p ) => a + p[ 1 ], 0 ) / D.P.length;
export const jaanimaeClear = ( x, z ) => Math.abs( x - CX ) < 320 && Math.abs( z - CZ ) < 340 && ( SITE.at( x, z ) !== null || gravelAt( x, z ) || FIELD.some( p => Math.hypot( p[ 0 ] - x, p[ 1 ] - z ) < 9 ) );

// the lap's rules (src/kart-rules.js) with what is this place's own: the way in and the gravel beside the track are the place's surface too, nothing of the map's
// stands on its field, and the map's streets do not move the ground anywhere on the site's own grid. The class (src/jaanimae.js) answers with these.
const K = TRACKS.jaanimae;
export const JAANIMAE = { ...K,
	covers: ( x, z ) => K.covers( x, z ) || along( X.paths[ 0 ][ 1 ], x, z ) < 4 || gravelAt( x, z ),
	site: ( x, z ) => K.site( x, z ) || gravelAt( x, z ),
	clear: ( x, z, m ) => K.clear( x, z, m ) || jaanimaeClear( x, z ),
	level: ( x, z ) => SITE.at( x, z ) !== null ? 1 : K.level( x, z ) };
