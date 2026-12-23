import DATA from './lauluvaljak-data.json';
import MARKS from './landmarks-data.json';

// Tallinna lauluväljak (the Song Festival Grounds, Narva mnt 95). The song stage, the fire tower and the radio tower are models of
// src/landmarks.js now (laululava, tuletorn, raaditorn: scripts/landmarks/song.py, 23 Dec 2026; the first stage, lifted off the lidar's roof,
// is gone). Here: what of the map goes for them, where nothing of the map's may stand, and the grounds' one asphalt.
const CX = 3835, CZ = - 900; // the middle of the site
const OWN = DATA.hulls.concat( MARKS.filter( d => [ 'laululava', 'tuletorn', 'raaditorn' ].includes( d.id ) ).flatMap( d => d.cut.map( c => { const P = []; for ( let i = 0; i < c.length; i += 2 ) P.push( [ c[ i ], c[ i + 1 ] ] ); return P; } ) ) );
export const CUTS = DATA.hulls.map( h => Object.assign( [ 'P', 1000, ...h.flat() ], { lm: 1 } ) ); // the map's own blocks of the stage and the towers (world.js passages; lm: a landmark's own model is not cut by them)

const inPoly = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) if ( ( Q[ i ][ 1 ] > z ) !== ( Q[ j ][ 1 ] > z ) && x < ( Q[ j ][ 0 ] - Q[ i ][ 0 ] ) * ( z - Q[ i ][ 1 ] ) / ( Q[ j ][ 1 ] - Q[ i ][ 1 ] ) + Q[ i ][ 0 ] ) c = ! c; return c; };

// where nothing of the map's may stand (trees, street furniture)
export function clearAt( x, z ) {

	if ( Math.abs( x - CX ) > 200 || Math.abs( z - CZ ) > 160 ) return false;
	return OWN.some( Q => inPoly( Q, x, z ) );

}

// the grounds' paths and squares: all one asphalt, as on the real grounds. The base map draws them as light raised footways and
// paving beside the mapped paths' darker asphalt, which showed as a second layer.
export function asphaltAt( x, z ) {

	if ( Math.abs( x - CX ) > 220 || Math.abs( z - CZ ) > 180 ) return false;
	return inPoly( DATA.grounds, x, z );

}
