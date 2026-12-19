// The map is two builds side by side since 19 Dec 2026 (.claude/rules/map-build.md "West expansion"): the west was built by itself and
// numbers its ways from 0 again, so some 6 400 way ids belong to two ways kilometres apart. Every hand list by id (DROP_WAYS,
// WAY_WIDTHS, way-levels.json, way-moves.json, way-tunnels.json, ...) was written for the first build: a service lane at -7610,16002 was
// not drawn because its number was the one of a ramp in Vanasadam. The west's ways get numbers of their own as their chunk is loaded.
// They change with every build of the west: never write one into a list.
import AREA0 from '../scripts/area-2026-12-05.json' with { type: 'json' }; // the first build's play area (E, N corners), as scripts/merge-city.py had it
export const WEST_ID = 1e6, WEST_E = 534750; // the west's chunks begin west of this
// is this chunk ( its south-west corner, 250 m ) from the west's build?
export function westChunk( e0, n0 ) {

	const e = e0 + 125, n = n0 + 125, P = AREA0;
	if ( e0 > WEST_E ) return false;
	let c = false;
	for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) if ( ( P[ i ][ 1 ] > n ) !== ( P[ j ][ 1 ] > n ) && e < ( P[ j ][ 0 ] - P[ i ][ 0 ] ) * ( n - P[ i ][ 1 ] ) / ( P[ j ][ 1 ] - P[ i ][ 1 ] ) + P[ i ][ 0 ] ) c = ! c;
	return ! c;

}
export function wayIds( d, e0, n0 ) {

	if ( d.ownIds || ! westChunk( e0, n0 ) ) return;
	d.ownIds = true;
	for ( const w of d.w || [] ) if ( w[ 12 ] != null ) w[ 12 ] += WEST_ID;
	for ( let k = 0, G = d.gi || []; k < G.length; k ++ ) if ( G[ k ] >= 0 ) G[ k ] += WEST_ID;

}
