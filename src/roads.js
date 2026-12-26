import { ownSignal } from './signals-rules.js';
import YARD from './ulemiste-yard.json';
import { ribbonMask, inMask, fullMask } from './ribbons.js';
import { AreaGrid, layOnGrid } from './area-grid.js';
import { markOf, lips, lipsSteps, relay } from './relay.js';
import { widthFn, reachesDeck, overDeck, deckRim, footBeside, bankHeight, yardHeight, nearJunction, footLevel } from './road-profile.js';
import { blendForks, forkWays, PAD } from './forks.js';
import { rimSeeds, clearOf } from './rim-seeds.js';
import { quayLevel, onClimb } from './quay-level.js';
import { cellCover, moveShare, coverCell, areaCover, straightenSteps } from './class-cells.js'; // the drawn ground's classes, edges kept straight
import { FX, fxLit } from './streetfx.js';
import * as THREE from 'three';
import STRUCT from './structures-data.json';
import STRUCT_HAND from './structures-hand.json';
import { stagger } from './reveal.js';
import { Pools, View } from './pool.js';
import { ParkedCars } from './parked.js';
import { bayRows } from './bay-rows.js';
import { StreetNames } from './streetnames.js';
import { chunkJson } from './packs.js';
import CUT from './cuttings-data.json';
import noWalls from './no-walls.json';
import ISLANDS_OFF from './islands-off.json';
import HWY_WIDTHS from './hwy-widths.json';
import HWY_POCKETS from './hwy-pockets.json';
import { near as pitNear, pitAt, outside as pitOutside, dropWays as pitWays } from './pits.js'; // sunk garage ramps: the base map's areas are cut out of them
import { bankAt as leanAt, bankNear as leanNear } from './road-bank.js'; // streets that lean into their bends
import HAND_TUNNELS from './hand-tunnels.json'; // pedestrian underpasses under road decks or streets, by hand off the lidar
import HAND_ISLANDS from './hand-islands.json'; // traffic islands the map has no polygon for, by hand off the photo (Kaardipatrull mxmd0ep7)
import OFF_STREETS from './wall-streets.json'; // street points beside a wall that take the wall's ground correction: their own height is off the bare ground (scripts/walls/off-streets.py)
import { WEST_ID, wayIds } from './way-ids.js';
import { camProps } from './speedcams.js';
import { levelTram } from './tram-decks.js';
import { trimRails } from './railway-rules.js';
import WAY_LEVELS from './way-levels.json'; // ground streets' heights re-read off the lidar where the map's were wrong (scripts/levels/way-levels.py)
import FOOT_LEVELS from './foot-levels.json'; // footbridges and the paths up to them, heights off the lidar (scripts/levels/foot-levels.py)
import WAY_TUNNELS from './way-tunnels.json'; // streets that pass under a road the map drew over them on the ground (scripts/levels/underpass.py)
import WAY_MOVES from './way-moves.json'; // ways the map drew beside their real place: axis, width by hand off the photo and the lidar (map health steps)
import SIGNS from './signs-data.json'; // town limit signs: the hull of them is the town (outside it big road decks carry no footway)
import WIDEDECKS from './widedecks-data.json'; // slabs the lidar shows over 4 m wider than the carriageway (scripts/bridges/wide-decks.py)
import DECKWALKS from './deckwalks-data.json'; // footway bridges OSM maps beside road decks (scripts/bridges/deck-walks.py) // rock cuttings read off the lidar (scripts/cuttings/laagna.py): Laagna tee's limestone walls
import { paintFor, parkFor } from './paint.js';
import { groundGaps } from './ground-gaps.js';
import { deckGapsSteps, deckLevel } from './deck-gaps.js';
import { groundDip } from './ground-dip.js';
import { farStreets, farClass, wholly } from './far-streets.js';
import { gapRow, scanFill, relaxUp, relaxDown, markKind, dropCaps, carryRow, growMask, topCells } from './build-loops.js';
import { vertexNormals, chunkKey } from './lean.js';
import { flatNormals, LAID } from './flat-normals.js';
import { ceiling, capUnder, STEP } from './lane-cap.js';
import { treadAt, carried } from './wheel-level.js';
import { wallsFor, wallBare, prepWalls, sampleW, edgeFix, crossW, liftData, setOffStreets, buildWalls } from './walls.js'; // vertical walls the smoothed terrain cannot show (scripts/walls)
// bridge decks made longer than the map built them (scripts/bridges/extend-decks.py -> public/deckext.json)
let DECKEXT = null;
const inPoly = ( P, x, z ) => { let r = false; for ( let a = 0, b = P.length - 2; a < P.length; b = a, a += 2 ) if ( ( P[ a + 1 ] > z ) !== ( P[ b + 1 ] > z ) && x < ( P[ b ] - P[ a ] ) * ( z - P[ a + 1 ] ) / ( P[ b + 1 ] - P[ a + 1 ] ) + P[ a ] ) r = ! r; return r; };
// base map pavements the robot found lying on lanes beside a deck (scripts/sweep/neardeck-walks.py -> public/walkfix.json)
let WALKFIX = null;
const walkFix = () => WALKFIX || ( WALKFIX = fetch( './walkfix.json' ).then( r => r.ok ? r.json() : null ).catch( () => null ) );
// a neighbour's higher areas that one of this chunk's own areas runs on under, over the seam (scripts/areas/cross-areas.mjs -> public/area-over.json, 22 Dec 2026)
let AREAOVER = null;
const areaOver = () => AREAOVER || ( AREAOVER = fetch( './area-over.json' ).then( r => r.ok ? r.json() : null ).catch( () => null ) );
const deckExt = () => DECKEXT || ( DECKEXT = /nodeckext/.test( location.search ) ? Promise.resolve( null ) : fetch( './deckext.json' ).then( r => r.ok ? r.json() : null ).catch( () => null ) ); // ?nodeckext: the map as built (to compare)
import { models, LENS, LENS_Z } from './props.js';
import { FENCE, STYLES as FENCES, LOOK_STEP, unpack as fenceLooks, fenceGeo, fenceMat } from './fences.js';
// what every fence, bench and bin looks like and which props are not there in reality (scripts/street/build-furniture.py -> public/furniture.json)
let FURN = null;
const furniture = () => FURN || ( FURN = fetch( './furniture.json' ).then( r => r.ok ? r.json() : null ).catch( () => null ) );
function furnish( d, F ) {

	if ( d.furn ) return;
	d.furn = true;
	const b = d.b || [], P = d.p || []; let n = 0;
	for ( let k = 0; k < b.length; k += 5 ) if ( b[ k ] === 9 || b[ k ] === 12 ) n ++;
	const L = F && fenceLooks( F[ 0 ], n ); n = 0;
	for ( let k = 0; k < b.length; k += 5 ) if ( b[ k ] === 9 || b[ k ] === 12 ) { b[ k ] = FENCE + ( L ? L[ n ] : b[ k ] === 9 ? 6 : 0 ); n ++; }
	if ( ! F || ( n && ! L ) ) return; // made for another map
	const look = d.looks = new Map(), V = F[ 1 ], A = F[ 2 ] || [];
	for ( let k = 0; k < V.length; k += 2 ) { const q = V[ k ] * 4; if ( V[ k + 1 ] === 15 ) P[ q ] = 0; else look.set( P[ q + 1 ] + ',' + P[ q + 2 ], V[ k + 1 ] ); }
	if ( A.length && ! d.p ) d.p = P;
	for ( let k = 0; k < A.length; k += 4 ) { P.push( A[ k ], A[ k + 1 ], A[ k + 2 ], 0 ); if ( A[ k + 3 ] ) look.set( A[ k + 1 ] + ',' + A[ k + 2 ], A[ k + 3 ] ); }

}
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ORIGIN_E, ORIGIN_N, CELL, cellGrid } from './world.js';
import { onIdle } from './idle.js';
import { StreetBatch } from './street-batch.js';
import { museumWays } from './evm-rules.js';
import { record as bakeRecord, apply as bakeApply } from './bake.js'; // a chunk's computed surfaces kept on the device (bake.js)
import { onReplacedRamp, replacedRampY } from './malls.js';
// tests on a deck's points ( x, z, y, ... ): true drops the map's deck (a module that builds that bridge itself adds one)
export const OVER_SINK = 0.15; // metres a street's ribbon lies under a module's own paving (`roads.over`: a forecourt slab, the airport's apron), which stands 8.5..10 cm over the ground (invariants.mjs)
export const PAVE_SINK = 0.06; // metres a service way's asphalt lies under a base map paved yard it crosses (invariants.mjs)
// Signs put up by hand (type of src/props.js, x, z, yaw: the face looks that way): where a rail's end stands between lanes that part (viaducts.md rule 8)
const HAND_SIGNS = [
	[ 34, - 5034.3, 1394.3, 2.03 ], // Haabersti, the up-ramp's north rail end: through lanes pass on its right, the ramp's lane on its left
	[ 35, - 5032.2, 1400.9, 2.03 ], // its south rail end: the ramp's lane passes on the right of it
];
const STEEL_DECKS = [ [ - 5530, 1455, - 5150, 1770 ] ]; // Haabersti viaduct (Paldiski mnt over Rannamõisa tee / Ehitajate tee): Mapillary 2025..2026
export const DROP_DECKS = [], LOW_RAIL = []; // LOW_RAIL: tests ( x, z ): a deck there has a kerb at its edge, its railing is drawn by hand (Pirita sild, src/landmarks.js)
// ( flat, kind ) => void: moves the heights of a deck piece's points in place (src/tammsaare-ramp.js)
export const DECK_LEVELS = [];
// ways dropped from the map because a module builds what stands there (the upper linkspan at the D-terminal: src/silja.js)
export const DROP_WAYS = new Set(), FLAT_WAYS = new Set(), DROP_PIERS = []; // DROP_PIERS: tests ( x, z ) on pier rows // FLAT_WAYS: ways laid on the ground whatever heights the map gave them

setOffStreets( OFF_STREETS );

// Ground streets whose map heights are wrong, re-read off the 1 m lidar (src/way-levels.json, scripts/levels/way-levels.py):
// [ x, z, y, dy ] along the way, dy = the map's height minus the lidar's. Laagna tee's south carriageway (way 3972) stood up to
// 1.4 m over the road for 150 m (x 2810..2950) while the north one beside it was right, so the median crossover between them
// at x 2905 ended 1.2 m under the south lanes in a black step (Kaardipatrull mxnlg9fx, 16 Dec 2026). Every piece of the way,
// in every chunk, takes the profile's heights (no seams at chunk edges); junction discs, caps, ghost pieces and the rock
// cutting's floor within 12 m that stood at the old level move down by the same dy.
const WLV = new Map( Object.entries( { ...WAY_LEVELS.ways, ...YARD } ).map( ( [ id, P ] ) => [ + id, P ] ) );
// each profile's box + 12 m: most of them are nowhere near a given point
const WLB = new Map( [ ...WLV.values(), ...( WAY_LEVELS.west || [] ) ].map( P => { let a = Infinity, b = - Infinity, c = Infinity, e = - Infinity; for ( const q of P ) { a = Math.min( a, q[ 0 ] ); b = Math.max( b, q[ 0 ] ); c = Math.min( c, q[ 1 ] ); e = Math.max( e, q[ 1 ] ); } return [ P, [ a - 12, b + 12, c - 12, e + 12 ] ]; } ) );
function levelOn( P, x, z ) {

	// nearest point of the profile: [ y, dy, distance ]; past its ends dy is the end's (0)
	let bk = - 1, bt = 0, be = Infinity;
	for ( let k = 0; k + 1 < P.length; k ++ ) {

		const a = P[ k ], b = P[ k + 1 ], dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], l = dx * dx + dz * dz || 1;
		const t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l ) ), ex = a[ 0 ] + dx * t - x, ez = a[ 1 ] + dz * t - z, e = ex * ex + ez * ez;
		if ( e < be ) { be = e; bk = k; bt = t; }

	}
	if ( bk < 0 ) return null;
	const a = P[ bk ], b = P[ bk + 1 ];
	return [ a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * bt, a[ 3 ] + ( b[ 3 ] - a[ 3 ] ) * bt, Math.sqrt( be ) ];

}
// The same for the west's ways ( id over WEST_ID ): their numbers change with every build, so their profiles stand without one (`west`) and a point finds its
// own by place: within 0.5 m of one that starts from the height the map has there ( y + dy, 0.25 m: a road over or under it does not ).
function westLevel( x, z, y ) {

	for ( const P of WAY_LEVELS.west || [] ) { const B = WLB.get( P ); if ( x < B[ 0 ] || x > B[ 1 ] || z < B[ 2 ] || z > B[ 3 ] ) continue; const L = levelOn( P, x, z ); if ( L && L[ 2 ] < 0.5 && Math.abs( L[ 0 ] + L[ 1 ] - y ) < 0.25 ) return L[ 0 ]; }
	return null;

}
// the drop for something else at ( x, z, y ): within 12 m of a fixed way and at its old level (0.6 m), else 0
let WLL = [];
function levelShift( x, z, y ) {

	// (the nearest such way: where several fixed ways meet, a junction disc takes the shift of the way it lies on, not of the
	// first one listed; Kitseküla level crossing, 17 Dec 2026)
	let best = null;
	if ( WLL.length !== WLB.size ) WLL = [ ...WLB ]; // (a Map's walk makes a pair for every entry at every call)
	for ( let w = 0; w < WLL.length; w ++ ) { const P = WLL[ w ][ 0 ], B = WLL[ w ][ 1 ]; if ( x < B[ 0 ] || x > B[ 1 ] || z < B[ 2 ] || z > B[ 3 ] ) continue; const L = levelOn( P, x, z ); if ( L && L[ 2 ] < 12 && Math.abs( L[ 1 ] ) > 0.02 && Math.abs( y - ( L[ 0 ] + L[ 1 ] ) ) < 0.6 && ( ! best || L[ 2 ] < best[ 2 ] ) ) best = L; }
	return best ? best[ 1 ] : 0;

}
// a way lying mostly (80 %, every 1 m) on ground a place lays itself
function ownWay( own, f ) {

	let n = 0, m = 0;
	for ( let k = 0; k + 3 < f.length; k += 2 ) {

		const L = Math.hypot( f[ k + 2 ] - f[ k ], f[ k + 3 ] - f[ k + 1 ] ), s = Math.max( 1, Math.ceil( L ) );
		for ( let i = 0; i < s; i ++ ) { const t = ( i + 0.5 ) / s; n ++; if ( own( f[ k ] + ( f[ k + 2 ] - f[ k ] ) * t, f[ k + 1 ] + ( f[ k + 3 ] - f[ k + 1 ] ) * t ) ) m ++; }

	}
	return n > 0 && m >= 0.8 * n;

}
// Hand tunnels (src/hand-tunnels.json: w width, h clear height, p = x, z, floor height, ...): a pedestrian underpass the map has
// nothing for goes into the chunk holding its first point as a tunnel piece (kind 3, type 2) with its two mouths; `d.tunH` is the
// chunk's clear height under the tunnel roof (5 m for road tunnels). One tunnel lies in one chunk. (map health scan, 18 Dec 2026)
function handTunnels( d, e0, n0 ) {

	if ( d.handTun ) return;
	d.handTun = true;
	const x0 = e0 - 542000, z1 = 6589000 - n0;
	for ( const h of HAND_TUNNELS ) {

		const p = h.p, n = p.length;
		if ( p[ 0 ] < x0 || p[ 0 ] >= x0 + 250 || p[ 1 ] <= z1 - 250 || p[ 1 ] > z1 ) continue;
		const flat = [], ys = [];
		for ( let k = 0; k < n; k += 3 ) { flat.push( p[ k ], p[ k + 1 ] ); ys.push( p[ k + 2 ] ); }
		( d.w || ( d.w = [] ) ).push( [ 3, h.w, 0, 0, 2, 0, 0, flat, 0, ys ] );
		for ( const [ a, b ] of [ [ 0, 3 ], [ n - 3, n - 6 ] ] ) { const dx = p[ b ] - p[ a ], dz = p[ b + 1 ] - p[ a + 1 ], l = Math.hypot( dx, dz ) || 1; ( d.tm || ( d.tm = [] ) ).push( p[ a ], p[ a + 1 ], p[ a + 2 ], dx / l, dz / l, h.w / 2 + 0.3 ); }
		if ( h.h ) d.tunH = h.h; // (none: a road tunnel's 5 m)
		if ( h.lid === 0 ) d.tunNoLid = true; // (a place lays the ground round it: src/nomme-hill.js)
		if ( h.cover ) d.tunCover = true; // (under an embankment, not a deck: see the lid below)

	}

}
// Streets that pass under a motorway which the map has on the ground, so that the street climbed over its lanes (a 3 m cliff on both
// sides; map health steps 9985,62; -10180,14030; 10482,-1234, 18 Dec 2026): the listed ways (src/way-tunnels.json, each from portal to
// portal) become road tunnels, with a mouth where the way begins and ends. Their heights and the approaches' are in way-levels.json.
const UNDER = new Set( WAY_TUNNELS.filter( t => t.id != null ).map( t => t.id ) );
// An entry with `at` instead of `id` (the west, whose way ids change with every build, see way-ids.js): every ground car way piece
// whose line passes within 2 m of one of its points and that is no longer than `len` (default 80 m) goes under, whatever its number.
// First: Pärnu mnt under the road at Topi (-13289,29210; OSM ways 1561031882 / 1561031884, tunnel=yes; the map had both carriageways
// running into the bank of the road over them, a 6.6 m wall across the motorway; Martin, 20 Dec 2026).
const UNDER_AT = WAY_TUNNELS.filter( t => t.at );
function underAt( d ) {

	if ( ! UNDER_AT.length || d.underAt ) return;
	d.underAt = true;
	for ( const w of d.w || [] ) {

		if ( w[ 0 ] > 3 || w[ 4 ] || ! Array.isArray( w[ 9 ] ) || w[ 12 ] == null ) continue;
		const f = w[ 7 ];
		let L = 0;
		for ( let k = 2; k < f.length; k += 2 ) L += Math.hypot( f[ k ] - f[ k - 2 ], f[ k + 1 ] - f[ k - 1 ] );
		for ( const t of UNDER_AT ) {

			if ( L > ( t.len || 80 ) ) continue;
			let hit = false;
			for ( let q = 0; q < t.at.length && ! hit; q += 2 ) for ( let k = 0; k + 3 < f.length && ! hit; k += 2 ) {

				const ax = f[ k ], az = f[ k + 1 ], dx = f[ k + 2 ] - ax, dz = f[ k + 3 ] - az, l2 = dx * dx + dz * dz;
				const u = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( t.at[ q ] - ax ) * dx + ( t.at[ q + 1 ] - az ) * dz ) / l2 ) ) : 0;
				hit = Math.hypot( ax + dx * u - t.at[ q ], az + dz * u - t.at[ q + 1 ] ) < 2;

			}
			if ( hit ) { UNDER.add( w[ 12 ] ); UNDER_HOLD.add( w[ 12 ] ); }

		}

	}

}
function wayTunnels( d ) {

	if ( d.under ) return;
	d.under = true;
	for ( const w of d.w || [] ) {

		if ( ! UNDER.has( w[ 12 ] ) || w[ 4 ] || ! Array.isArray( w[ 9 ] ) ) continue;
		w[ 4 ] = 2;
		const f = w[ 7 ], X = w[ 11 ], n = f.length, m = w[ 9 ].length;
		let L = 0;
		for ( let k = 2; k < n; k += 2 ) L += Math.hypot( f[ k ] - f[ k - 2 ], f[ k + 1 ] - f[ k - 1 ] );
		const ends = [];
		if ( X[ 1 ] < 0.5 ) ends.push( [ 0, 2, 0 ] );
		if ( X[ 1 ] + L > X[ 2 ] - 0.5 ) ends.push( [ n - 2, n - 4, m - 1 ] );
		for ( const [ a, b, y ] of ends ) { const dx = f[ b ] - f[ a ], dz = f[ b + 1 ] - f[ a + 1 ], l = Math.hypot( dx, dz ) || 1; ( d.tm || ( d.tm = [] ) ).push( f[ a ], f[ a + 1 ], w[ 9 ][ y ], dx / l, dz / l, w[ 1 ] / 2 + 0.3 ); }

	}
	if ( d.g && d.gi ) for ( let k = 0, q = 0; k < d.g.length; k += 10, q ++ ) if ( UNDER.has( d.gi[ q ] ) ) d.g[ k + 7 ] = 2;

}
// The lidar walls (walls.js) know no opening: the motorway's side ran across the street's mouth as one wall. The stretch of it within the
// tunnel's width (and 12 m before each mouth) is taken out, and the pack's shifts of the street's own vertices away from that wall.
function underWalls( d, wl ) {

	const A = [], P = [], own = [];
	for ( const w of d.w ) if ( UNDER_HOLD.has( w[ 12 ] ) ) { const f = w[ 7 ], u = UNDER.has( w[ 12 ] ); for ( let k = 0; k < f.length; k += 2 ) { own.push( f[ k ], f[ k + 1 ] ); if ( u ) P.push( f[ k ], f[ k + 1 ] ); } for ( let k = 0; k + 3 < f.length; k += 2 ) A.push( [ f[ k ], f[ k + 1 ], f[ k + 2 ], f[ k + 3 ], w[ 1 ] / 2 + 0.7, u ] ); }
	if ( d.g && d.gi ) for ( let k = 0, q = 0, G = d.g; k < G.length; k += 10, q ++ ) if ( UNDER_HOLD.has( d.gi[ q ] ) ) { const u = UNDER.has( d.gi[ q ] ); A.push( [ G[ k ], G[ k + 1 ], G[ k + 3 ], G[ k + 4 ], G[ k + 6 ] + 0.7, u ] ); if ( u ) P.push( G[ k ], G[ k + 1 ], G[ k + 3 ], G[ k + 4 ] ); }
	if ( ! P.length ) return wl;
	const hit = ( x, z ) => A.some( ( [ ax, az, bx, bz, h, u ] ) => { const dx = bx - ax, dz = bz - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); if ( Math.hypot( ax + dx * t - x, az + dz * t - z ) > h ) return false; if ( u ) return true; for ( let k = 0; k < P.length; k += 2 ) if ( Math.hypot( P[ k ] - x, P[ k + 1 ] - z ) < 12 ) return true; return false; } );
	const S = [], M = [];
	for ( let k = 0, W = wl.s || []; k < W.length; k += 5 ) { let h = false; for ( let t = 0; t <= 1 && ! h; t += 0.125 ) h = hit( W[ k ] + ( W[ k + 2 ] - W[ k ] ) * t, W[ k + 1 ] + ( W[ k + 3 ] - W[ k + 1 ] ) * t ); if ( ! h ) for ( let e = 0; e < 5; e ++ ) S.push( W[ k + e ] ); }
	for ( let k = 0, W = wl.m || []; k < W.length; k += 4 ) { let o = false; for ( let q = 0; q < own.length && ! o; q += 2 ) o = Math.hypot( own[ q ] - W[ k ], own[ q + 1 ] - W[ k + 1 ] ) < 0.1; if ( ! o ) for ( let e = 0; e < 4; e ++ ) M.push( W[ k + e ] ); }
	return Object.assign( {}, wl, { s: S, m: M } );

}
// The walls of such an underpass stand right beside the street, and the correction of the ground at a wall (liftData) took the
// street's end up to the motorway: the street under the road and its two approaches (`hold`) keep the lidar's heights.
const UNDER_HOLD = new Set( WAY_TUNNELS.flatMap( t => [ t.id, ...( t.hold || [] ) ] ) );
function underLevels( d ) {

	const at = ( id, x, z ) => { const P = UNDER_HOLD.has( id ) && WLV.get( id ), L = P && levelOn( P, x, z ); return L && L[ 2 ] < 4 ? L[ 0 ] : null; }, V = [];
	for ( const w of d.w || [] ) if ( UNDER_HOLD.has( w[ 12 ] ) && Array.isArray( w[ 9 ] ) ) for ( let k = 0; k < w[ 9 ].length; k ++ ) { const x = w[ 7 ][ 2 * k ], z = w[ 7 ][ 2 * k + 1 ], y = at( w[ 12 ], x, z ); if ( y !== null ) { w[ 9 ][ k ] = y; V.push( x, z, y ); } }
	const G = d.g;
	if ( G && d.gi ) for ( let k = 0, q = 0; k < G.length; k += 10, q ++ ) for ( const e of [ 0, 3 ] ) { const y = at( d.gi[ q ], G[ k + e ], G[ k + e + 1 ] ); if ( y !== null ) G[ k + e + 2 ] = y; }
	for ( const K of [ 'j', 'jc' ] ) if ( d[ K ] ) for ( let k = 0, A = d[ K ]; k < A.length; k += 5 ) for ( let q = 0; q < V.length; q += 3 ) if ( Math.hypot( A[ k ] - V[ q ], A[ k + 1 ] - V[ q + 1 ] ) < 1 ) { A[ k + 3 ] = V[ q + 2 ]; break; }

}
// Asphalt beside a highway that the photo has and the game did not draw (src/hwy-pockets.json, scripts/paint/photo-reach.py; road-classes.md,
// "The photo's asphalt", 25 Dec 2026: Martin at Kiia, "the turn pocket is missing altogether"): turn pockets, bays, a third lane, the
// side of a road whose axis the map drew off its middle. Each polygon goes into the chunk of its first point as an asphalt yard (type 0).
const HWY_POCK = new Map();
for ( const p of HWY_POCKETS.p ) { const q = Math.floor( p[ 0 ] / 250 ) + ',' + Math.ceil( p[ 1 ] / 250 ); ( HWY_POCK.get( q ) || HWY_POCK.set( q, [] ).get( q ) ).push( p ); }
function hwyPockets( d, e0, n0 ) {

	if ( d.hwyPock ) return;
	d.hwyPock = true;
	const L = HWY_POCK.get( ( e0 - 542000 ) / 250 + ',' + ( 6589000 - n0 ) / 250 );
	if ( L ) for ( const p of L ) ( d.a || ( d.a = [] ) ).push( [ 0, p.slice() ] );

}
// hand islands (src/hand-islands.json): each goes into the data of the chunk holding its first point as a base map island
// (area type 2: light paving, raised, driveable), drawn over the ways' asphalt (Rannamõisa roundabout, Kaardipatrull mxmd0ep7)
function handIslands( d, e0, n0 ) {

	if ( ! HAND_ISLANDS.length || d.handIsl ) return;
	d.handIsl = true;
	const x0 = e0 - 542000, z1 = 6589000 - n0;
	for ( const h of HAND_ISLANDS ) {

		const x = h.p[ 0 ], z = h.p[ 1 ];
		if ( h.lawn ) {

			// junction discs drawn round the lawn's edge stop at it (a ring's discs were 10 m round: a way 20 m wide)
			for ( const K of [ 'j', 'jc' ] ) { const A = d[ K ]; if ( A ) for ( let k = 0; k < A.length; k += 5 ) {

				let m = Infinity;
				for ( let i = 0; i < h.p.length; i += 2 ) m = Math.min( m, Math.hypot( h.p[ i ] - A[ k ], h.p[ i + 1 ] - A[ k + 1 ] ) );
				if ( A[ k + 2 ] > m - 0.3 ) A[ k + 2 ] = Math.max( 0.5, m - 0.3 );

			} }
			continue;

		}
		if ( x < x0 || x >= x0 + 250 || z <= z1 - 250 || z > z1 ) continue;
		( d.a || ( d.a = [] ) ).push( [ 2, h.p.slice() ] );

	}

}
// hand lawns (hand-islands.json entries with lawn: 1): ground class cells inside are lawn (main and other class)
function inHandPoly( p, x, z ) {

	let a = false;
	for ( let i = 0, j = p.length - 2; i < p.length; j = i, i += 2 ) if ( ( p[ i + 1 ] > z ) !== ( p[ j + 1 ] > z ) && x < ( p[ j ] - p[ i ] ) * ( z - p[ i + 1 ] ) / ( p[ j + 1 ] - p[ i + 1 ] ) + p[ i ] ) a = ! a;
	return a;

}
const HAND_LAWNS = HAND_ISLANDS.filter( h => h.lawn );
// Base map footways and islands that lie below the street beside them (a point inside each): they do not take the street's level
// for the ground (AM below), the ground under them keeps its 12 m blend from the street. Kitseküla (map health scan find -285,2777,
// 17 Dec 2026): the paved walk along the siding in the yard south-east of the level crossing (lidar 21.2, flat) took the crossing
// street's level and lifted the yard beside it 1.8..2.6 m; the photo has a grass bank with stairs down from the pavement.
const AM_SKIP = [ [ -290, 2770 ], [ -281, 2785 ], [ -279.5, 2770 ] ];
// (the paths before the mouths of a tunnel under an embankment: they took the road's level, 2.5 m over the tunnel's floor)
for ( const h of HAND_TUNNELS ) if ( h.cover ) for ( const [ a, b ] of [ [ 0, 3 ], [ h.p.length - 3, h.p.length - 6 ] ] ) for ( const e of [ 4, 10 ] ) { const p = h.p, dx = p[ a ] - p[ b ], dz = p[ a + 1 ] - p[ b + 1 ], l = Math.hypot( dx, dz ); AM_SKIP.push( [ p[ a ] + dx / l * e, p[ a + 1 ] + dz / l * e ] ); }
function handLawnAt( x, z ) { for ( const h of HAND_LAWNS ) if ( inHandPoly( h.p, x, z ) ) return true; return false; }
// any hand island or lawn: the base map's carriageway and the junction hulls are not drawn under them (drawn on another drape, the
// asphalt came through the islands' paving in strips)
const HAND_BOX = HAND_ISLANDS.map( h => { let a = Infinity, b = - Infinity, c = Infinity, e = - Infinity; for ( let k = 0; k < h.p.length; k += 2 ) { a = Math.min( a, h.p[ k ] ); b = Math.max( b, h.p[ k ] ); c = Math.min( c, h.p[ k + 1 ] ); e = Math.max( e, h.p[ k + 1 ] ); } return [ a, b, c, e ]; } );
function handAt( x, z ) { for ( let i = 0; i < HAND_ISLANDS.length; i ++ ) { const B = HAND_BOX[ i ]; if ( x >= B[ 0 ] && x <= B[ 1 ] && z >= B[ 2 ] && z <= B[ 3 ] && inHandPoly( HAND_ISLANDS[ i ].p, x, z ) ) return true; } return false; }
function handLawn( arr, c ) {

	const S = arr.size, f = 250 / S, x0 = c.e0 - 542000, z1 = 6589000 - c.n0;
	for ( const h of HAND_ISLANDS ) {

		if ( ! h.lawn ) continue;
		const inH = ( x, z ) => inHandPoly( h.p, x, z );
		let xa = Infinity, xb = - Infinity, za = Infinity, zb = - Infinity;
		for ( let k = 0; k < h.p.length; k += 2 ) { xa = Math.min( xa, h.p[ k ] ); xb = Math.max( xb, h.p[ k ] ); za = Math.min( za, h.p[ k + 1 ] ); zb = Math.max( zb, h.p[ k + 1 ] ); }
		if ( xb < x0 || xa > x0 + 250 || zb < z1 - 250 || za > z1 ) continue;
		for ( let b = Math.max( 0, Math.floor( ( z1 - zb ) / f ) ); b < Math.min( S, Math.ceil( ( z1 - za ) / f ) ); b ++ ) for ( let a = Math.max( 0, Math.floor( ( xa - x0 ) / f ) ); a < Math.min( S, Math.ceil( ( xb - x0 ) / f ) ); a ++ ) {

			coverCell( arr, b * S + a, 0, areaCover( inH, x0 + ( a + 0.5 ) * f, z1 - ( b + 0.5 ) * f, f ) );

		}

	}

}
function wayLevels( d ) {

	if ( ! WLV.size || d.levelled ) return;
	d.levelled = true; // once per chunk's data (the discs move by a difference)
	let any = false;
	for ( const w of d.w || [] ) {

		const P = WLV.get( w[ 12 ] );
		if ( ! Array.isArray( w[ 9 ] ) || ! P && ! ( w[ 12 ] >= WEST_ID ) ) continue;
		const F = w[ 7 ];
		if ( ! P ) { if ( ! w[ 4 ] && ! w[ 10 ] ) for ( let k = 0; k < w[ 9 ].length; k ++ ) { const y = westLevel( F[ 2 * k ], F[ 2 * k + 1 ], w[ 9 ][ k ] ); if ( y !== null ) { w[ 9 ][ k ] = y; any = true; } } continue; }
		for ( let k = 0; k < w[ 9 ].length; k ++ ) { const L = levelOn( P, F[ 2 * k ], F[ 2 * k + 1 ] ); if ( L && L[ 2 ] < 1 ) { w[ 9 ][ k ] = L[ 0 ]; any = true; } }

	}
	const G = d.g;
	if ( G && d.gi ) for ( let k = 0, q = 0; k < G.length; k += 10, q ++ ) {

		const P = WLV.get( d.gi[ q ] );
		if ( ! P ) { if ( d.gi[ q ] >= WEST_ID ) for ( const e of [ 0, 3 ] ) { const y = westLevel( G[ k + e ], G[ k + e + 1 ], G[ k + e + 2 ] ); if ( y !== null ) { G[ k + e + 2 ] = y; any = true; } } continue; }
		for ( const e of [ 0, 3 ] ) { const L = levelOn( P, G[ k + e ], G[ k + e + 1 ] ); if ( L && L[ 2 ] < 1 ) { G[ k + e + 2 ] = L[ 0 ]; any = true; } }

	}
	if ( ! any ) return;
	for ( const K of [ 'j', 'jc' ] ) if ( d[ K ] ) { const A = d[ K ]; for ( let k = 0; k < A.length; k += 5 ) A[ k + 3 ] -= levelShift( A[ k ], A[ k + 1 ], A[ k + 3 ] ); }
	if ( d.jp ) for ( const h of d.jp ) { let sx = 0, sz = 0, n = 0; for ( let k = 1; k + 1 < h.length; k += 2 ) { sx += h[ k ]; sz += h[ k + 1 ]; n ++; } if ( n ) h[ 0 ] -= levelShift( sx / n, sz / n, h[ 0 ] ); }

}

// Footbridges the map build eased down to the smoothed ground at their ends, 1.5..8 m early (src/foot-levels.json, scripts/levels/foot-levels.py;
// map health steps 2283,12329, 18 Dec 2026: a deck's end lay across the lanes of the street beside the motorway). `p[ 0 ]` is the deck's line,
// the others the paths up to it: they go to the raster as ghost pieces with heights, so the ground makes the bank under them. `tails`:
// stairs the map has on the ground, hung on the deck's end as a slope; `piers`: x, z, y, direction of the row.
const FOOT = FOOT_LEVELS.map( h => { const b = [ Infinity, Infinity, - Infinity, - Infinity ]; for ( const r of [ ...h.p, ...( h.tails || [] ) ] ) for ( let k = 0; k < r.length; k += 3 ) { b[ 0 ] = Math.min( b[ 0 ], r[ k ] ); b[ 1 ] = Math.min( b[ 1 ], r[ k + 1 ] ); b[ 2 ] = Math.max( b[ 2 ], r[ k ] ); b[ 3 ] = Math.max( b[ 3 ], r[ k + 1 ] ); } return { h, b }; } );
function footLevels( d, e0, n0 ) {

	if ( d.footed ) return;
	d.footed = true;
	const x0 = e0 - 542000, z1 = 6589000 - n0, R = 15;
	for ( const { h, b } of FOOT ) {

		if ( b[ 0 ] > x0 + 250 + R || b[ 2 ] < x0 - R || b[ 1 ] > z1 + R || b[ 3 ] < z1 - 250 - R ) continue;
		const D = h.p[ 0 ], n = D.length, at = ( x, z ) => { let m = 1.5, y = null; for ( let k = 0; k + 5 < n; k += 3 ) { const dx = D[ k + 3 ] - D[ k ], dz = D[ k + 4 ] - D[ k + 1 ], t = Math.max( 0, Math.min( 1, ( ( x - D[ k ] ) * dx + ( z - D[ k + 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ), q = Math.hypot( D[ k ] + dx * t - x, D[ k + 1 ] + dz * t - z ); if ( q < m ) { m = q; y = D[ k + 2 ] + ( D[ k + 5 ] - D[ k + 2 ] ) * t; } } return y; };
		for ( const p of d.d || [] ) {

			const f = p[ 4 ];
			if ( p[ 0 ] < 4 || at( f[ 0 ], f[ 1 ] ) === null || at( f[ f.length - 3 ], f[ f.length - 2 ] ) === null ) continue;
			for ( let k = 0; k + 2 < f.length; k += 3 ) { const y = at( f[ k ], f[ k + 1 ] ); if ( y !== null ) f[ k + 2 ] = y; }
			for ( const [ e, q ] of [ [ n - 3, 0 ], [ 0, 1 ] ] ) { // the stairs at the line's two ends: tails[ 0 ] at its start, [ 1 ] at its end

				const T = h.tails && h.tails[ q ^ 1 ]; if ( ! T ) continue;
				if ( Math.hypot( f[ 0 ] - D[ e ], f[ 1 ] - D[ e + 1 ] ) < 0.5 ) { const r = []; for ( let k = T.length - 3; k >= 0; k -= 3 ) r.push( T[ k ], T[ k + 1 ], T[ k + 2 ] ); p[ 4 ] = [ ...r, ...p[ 4 ] ]; }
				else if ( Math.hypot( f[ f.length - 3 ] - D[ e ], f[ f.length - 2 ] - D[ e + 1 ] ) < 0.5 ) p[ 4 ] = [ ...p[ 4 ], ...T ];

			}

		}
		if ( h.tails && d.w ) d.w = d.w.filter( w => { if ( w[ 0 ] < 4 || w[ 4 ] ) return true; const f = w[ 7 ]; return ! h.tails.some( T => { const on = ( x, z ) => { for ( let k = 0; k < T.length; k += 3 ) if ( Math.hypot( T[ k ] - x, T[ k + 1 ] - z ) < 0.5 ) return true; return false; }; return on( f[ 0 ], f[ 1 ] ) && ( on( f[ f.length - 2 ], f[ f.length - 1 ] ) || at( f[ f.length - 2 ], f[ f.length - 1 ] ) !== null ) || on( f[ f.length - 2 ], f[ f.length - 1 ] ) && at( f[ 0 ], f[ 1 ] ) !== null; } ); } );
		for ( const r of h.p.slice( 1 ) ) for ( let k = 0; k + 5 < r.length; k += 3 ) {

			if ( Math.max( r[ k ], r[ k + 3 ] ) < x0 - R || Math.min( r[ k ], r[ k + 3 ] ) > x0 + 250 + R || Math.max( r[ k + 1 ], r[ k + 4 ] ) < z1 - 250 - R || Math.min( r[ k + 1 ], r[ k + 4 ] ) > z1 + R ) continue;
			( d.g || ( d.g = [] ) ).push( r[ k ], r[ k + 1 ], r[ k + 2 ], r[ k + 3 ], r[ k + 4 ], r[ k + 5 ], 1.5, 0, 6, 0 );
			if ( d.gi ) d.gi.push( - 1 ); if ( d.gn ) d.gn.push( 1 );

		}
		for ( const q of h.piers || [] ) if ( q[ 0 ] >= x0 && q[ 0 ] < x0 + 250 && q[ 1 ] > z1 - 250 && q[ 1 ] <= z1 ) ( d.pr || ( d.pr = [] ) ).push( q[ 0 ], q[ 1 ], q[ 3 ], 1.5, q[ 2 ] - 7, q[ 2 ] - 0.45, 0 );

	}

}

// a footbridge whose end lies in a street's lane at the bank's level, not the street's (-10330,328: 0.4 m pit across the lane, 18 Dec 2026):
// the end takes the street's height, eased out over 8 m of the deck
function footEnds( d ) {

	for ( const p of d.d || [] ) {

		const f = p[ 4 ], n = f.length; if ( p[ 0 ] < 4 || n < 6 ) continue;
		for ( const e of [ 0, n - 3 ] ) {

			let m = Infinity, y = 0;
			for ( const w of d.w || [] ) {

				if ( w[ 0 ] > 3 || w[ 4 ] || ! Array.isArray( w[ 9 ] ) ) continue;
				const q = w[ 7 ], h = w[ 9 ];
				for ( let k = 0; k + 3 < q.length; k += 2 ) { const dx = q[ k + 2 ] - q[ k ], dz = q[ k + 3 ] - q[ k + 1 ], t = Math.max( 0, Math.min( 1, ( ( f[ e ] - q[ k ] ) * dx + ( f[ e + 1 ] - q[ k + 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ), r = Math.hypot( q[ k ] + dx * t - f[ e ], q[ k + 1 ] + dz * t - f[ e + 1 ] ); if ( r < w[ 1 ] / 2 + 0.3 && r < m ) { m = r; y = h[ k / 2 ] + ( h[ k / 2 + 1 ] - h[ k / 2 ] ) * t; } }

			}
			const dy = y - f[ e + 2 ]; if ( m === Infinity || Math.abs( dy ) < 0.08 || Math.abs( dy ) > 1.5 ) continue;
			const st = e ? - 3 : 3; let s = 0;
			for ( let k = e; k >= 0 && k < n && s < 8; k += st ) { f[ k + 2 ] += dy * ( 1 - s / 8 ); const j = k + st; if ( j >= 0 && j < n ) s += Math.hypot( f[ j ] - f[ k ], f[ j + 1 ] - f[ k + 1 ] ); }

		}

	}

}

// The map's retaining walls (`rw`) where there is none: the lidar and the aerial photo have a grass bank. Boxes x0, z0, x1, z1; a wall
// segment goes when both its ends are inside one. Pärnu mnt by the car park at -820,4637 (Kaardipatrull mxjl05of, 16 Dec 2026): a
// 22 m concrete face 3 m high stood at the road's edge like a bridge abutment (the lidar: 39.6 -> 42 m over 5 m of grass), and a
// 1.3 m one in the median 20 m east, inside the lanes (the lidar: a grass swale rising 1 m over 8 m).
// (2459..2478: a grass bank south of slip road 7540 at Ülemiste, photo 2023)
// (-1090..-995: Järve keskus, walls along the sunk ramp the map drew through the car park's lanes; the yard is level on the lidar)
const NO_WALLS = [ [ - 1090, 4795, - 995, 4885 ], [ 2459, 1434.5, 2478, 1444 ], [ - 828, 4624, - 815, 4660 ], [ - 806, 4630, - 799, 4658 ] ];
function noWall( x, z ) {

	for ( const b of NO_WALLS ) if ( x >= b[ 0 ] && x <= b[ 2 ] && z >= b[ 1 ] && z <= b[ 3 ] ) return true;
	return false;

}
// and the single segments scripts/walls/false-walls.py picks (middles x, z): walls the 1 m lidar does not have
const FALSE_WALLS = new Set(); for ( let k = 0; k < noWalls.length; k += 2 ) FALSE_WALLS.add( Math.round( noWalls[ k ] ) + ',' + Math.round( noWalls[ k + 1 ] ) );
function falseWall( x, z ) {

	for ( let a = - 0.5; a < 1; a += 0.5 ) for ( let b = - 0.5; b < 1; b += 0.5 ) if ( FALSE_WALLS.has( Math.round( x + a ) + ',' + Math.round( z + b ) ) ) return true;
	return false;

}

// Ways the map drew narrower than the road is (hand list: id, width, and the way's two ends x, z, x, z). Outside Tallinn the width
// is OSM lanes x 3.3 m, and OSM puts a turn lane's `lanes=3` on some pieces of one road and `lanes=2` on the pieces between, so the
// carriageway jumped 9.9 -> 6.6 -> 9.9 m with tapers, while the real road (2023 photo) is one ~10..11 m carriageway with a hatched
// median where there is no turn lane. Tabasalu, Klooga mnt x -11205..-10714 (Kaardipatrull mxlx1hmo, mxmd3nte, 16 Dec 2026).
// The way's pieces and ghosts take the width; a neighbour's taper that narrowed towards the old width at a listed end goes.
const WAY_WIDTHS = [
	// over the tunnel between T1 Mall's two sunk ramps (hand-tunnels.json t1-mall): the lane over it closes the ground cut away round its box
	[ 11036, 7.5, 2948.63, 1293.53, 2928.51, 1347.66 ],
	[ 39914, 9.9, - 11204.81, 894.97, - 11173.59, 899.29 ],
	[ 39913, 9.9, - 11089.21, 908.85, - 11073.13, 910.65 ],
	[ 39912, 9.9, - 11073.13, 910.65, - 10996.5, 916.71 ],
	[ 13313, 9.9, - 10799.83, 913.22, - 10725.2, 902.06 ],
	[ 35274, 9.9, - 10725.2, 902.06, - 10714.39, 900.43 ],
	// Tabasalu, Klooga mnt at -10185,745 (mxmd1h4i): the southbound one-lane carriageway (3.3 m) of a stretch mapped as two one-way
	// ways 5..8 m apart, with ground between them; the photo: one ~13 m carriageway, a hatched median flush with the lanes. 10 m closes
	// the gap (the outer edge ends up 2..3 m past the real one, where the map had paving); the 3.3 m tapers at its two ends go
	[ 39908, 10, - 10208.36, 787.02, - 10157.97, 709.96 ],
	// Rannamõisa tee roundabout at -10069,552 (mxmd0ep7): the ring's five pieces were 11.5..20.3 m wide (the base map's width across
	// where an arm flares in), so the asphalt covered the central island's edge and the splitter islands. Photo 2023: ring 8.2 m
	// between the island's apron (r 16.3) and the outer kerb (r 24), the base map's carriageway draws all of it; the mapped ring runs at
	// r 18..19, so the ways keep 6 m: wider they reach over the island's lawn (hand-islands.json)
	[ 23542, 6, - 10088.6, 562.1, - 10073.5, 570.3 ],
	[ 23543, 6, - 10073.5, 570.3, - 10051.5, 539.9 ],
	[ 23544, 6, - 10051.5, 539.9, - 10068.9, 532.9 ],
	[ 23672, 6, - 10068.9, 532.9, - 10090.9, 556.9 ],
	[ 37790, 6, - 10090.9, 556.9, - 10088.6, 562.1 ]
];
const WW = new Map( WAY_WIDTHS.map( r => [ r[ 0 ], r[ 1 ] ] ) );
function wwEnd( x, z ) {

	for ( const r of WAY_WIDTHS ) for ( const e of [ 2, 4 ] ) if ( Math.abs( r[ e ] - x ) < 1 && Math.abs( r[ e + 1 ] - z ) < 1 ) return r[ 1 ];
	return 0;

}
// A highway is its lanes and its paved shoulders (road-classes.md, Martin, 24 Dec 2026: "the road narrows and widens under the lines"). Out
// of town the map's width is OSM lanes x 3.3 .. 3.4 m, the real edge lines stand 3.6 .. 3.8 m from the axis with 0.5 m+ of asphalt past
// them, and the asphalt beside the way was ETAK's ragged traffic area, so the edge lines had to be pulled in and out to stay on it.
// A marked main road on the ground out of town is HWY_SHOULDER wider (a metre a side), a smaller marked road half of that; the
// paint plan (scripts/paint/plan-paint.py SHOULDER) counts on exactly these numbers.
export const HWY_SHOULDER = 2.0, HWY_DECK = 1.0;
function wayWidths( d ) {

	if ( d.widened ) return;
	d.widened = true;
	for ( const w of d.w || [] ) {

		const X0 = w[ 11 ], f0 = w[ 7 ];
		// a bridge (level 1) too, by HWY_DECK: its approaches' edge lines stand 0.2 m past the map's width and run on over it (Hüüru sild,
		// Martin, 25 Dec 2026: "the road is narrow at the bridge"), so the deck's asphalt must reach past them; the rest of the shoulder ends at the bridge
		const deck = w[ 4 ] === 1;
		// the photo's own width where the asphalt is wider than the map's lanes on both sides (hwy-widths.json, key: the ends in decimetres)
		{ const D = v => Math.floor( v * 10 + 0.5 ), o = f0 && f0.length >= 4 && HWY_WIDTHS.w[ D( f0[ 0 ] ) + ',' + D( f0[ 1 ] ) + ',' + D( f0[ f0.length - 2 ] ) + ',' + D( f0[ f0.length - 1 ] ) ];
			if ( o && o > w[ 1 ] && w[ 0 ] <= 2 && Array.isArray( X0 ) && X0.length > 8 ) { const k = o - w[ 1 ]; w[ 1 ] = o; X0[ 4 ] += k; X0[ 8 ] += k; } }
		if ( w[ 0 ] > 2 || ( w[ 4 ] && ! deck ) || w[ 6 ] || w[ 10 ] || ! Array.isArray( X0 ) || ! ( X0[ 0 ] > 0 ) || ! f0 || f0.length < 4 ) continue;
		const m = ( f0.length >> 2 ) << 1;
		if ( inTown( f0[ m ], f0[ m + 1 ] ) ) continue;
		const e = deck ? HWY_DECK : w[ 0 ] === 1 ? HWY_SHOULDER : HWY_SHOULDER / 2;
		w[ 1 ] += e; X0[ 4 ] += e; X0[ 8 ] += e; w.wide = 1;

	}
	const G0 = d.g;
	if ( G0 ) for ( let k = 0; k < G0.length; k += 10 ) if ( G0[ k + 8 ] === 1 && ! G0[ k + 7 ] && ! G0[ k + 9 ] && ! inTown( ( G0[ k ] + G0[ k + 3 ] ) / 2, ( G0[ k + 1 ] + G0[ k + 4 ] ) / 2 ) ) G0[ k + 6 ] += HWY_SHOULDER / 2; // (a ghost has no mark: main roads only)
	for ( const w of d.w || [] ) {

		const nw = WW.get( w[ 12 ] ), X = w[ 11 ];
		if ( nw && nw > w[ 1 ] ) { w[ 1 ] = nw; if ( Array.isArray( X ) ) { if ( X[ 4 ] < nw ) X[ 4 ] = nw; if ( X[ 8 ] < nw ) X[ 8 ] = nw; } }
		if ( ! Array.isArray( X ) ) continue;
		const f = w[ 7 ];
		// a taper towards a listed way's old width, at the end of this way that meets it
		if ( X[ 3 ] && ! X[ 1 ] ) { const e = wwEnd( f[ 0 ], f[ 1 ] ); if ( e && X[ 4 ] < e ) { X[ 4 ] = Math.min( e, w[ 1 ] ); if ( X[ 4 ] >= w[ 1 ] ) X[ 3 ] = 0; } }
		if ( X[ 7 ] ) { const e = wwEnd( f[ f.length - 2 ], f[ f.length - 1 ] ); if ( e && X[ 8 ] < e ) { X[ 8 ] = Math.min( e, w[ 1 ] ); if ( X[ 8 ] >= w[ 1 ] ) X[ 7 ] = 0; } }

	}
	const G = d.g;
	if ( G && d.gi ) for ( let k = 0, q = 0; k < G.length; k += 10, q ++ ) { const nw = WW.get( d.gi[ q ] ); if ( nw ) G[ k + 6 ] = Math.max( G[ k + 6 ], nw / 2 ); } // (a ghost carries the half width)

}

// Ways whose axis the map drew metres beside the real one, so that two streets at different levels lie over each other and the car
// meets a step on its lane (map health steps 378,1071; 2472,1432; -5482,1741, 18 Dec 2026). src/way-moves.json: `{ id, w?, why,
// p: [ [ old x, old z, new x, new z, level? ], ... ] }`: each vertex of the way (its pieces, its ghosts in the neighbours, joint caps and
// junction discs on it) goes to its new place, `w` is the new width; the way's retaining walls keep their distance from its edge.
const MOVES = new Map( WAY_MOVES.map( m => [ m.id, m ] ) );
function movedTo( m, x, z ) { for ( const r of m.p || [] ) if ( Math.abs( r[ 0 ] - x ) < 0.12 && Math.abs( r[ 1 ] - z ) < 0.12 ) return r; return null; }
// does a deck of the next chunk (a ghost) end here? (the linkspan at 1250,-968: its street lies in the chunk before it)
function ghostDeck( d, x, z ) { const G = d.g || []; for ( let k = 0; k < G.length; k += 10 ) if ( G[ k + 7 ] === 1 ) for ( const e of [ 0, 3 ] ) if ( Math.hypot( G[ k + e ] - x, G[ k + e + 1 ] - z ) < 0.3 ) return true; return false; }
function wayMoves( d ) {

	if ( d.moved ) return;
	d.moved = true;
	// `cut`: vertices at an end of the way that are not a road (it stops at the next one): out of its pieces, its ghosts and end discs
	const cutAt = ( m, x, z ) => { for ( let k = 0; k < m.cut.length; k += 2 ) if ( Math.abs( m.cut[ k ] - x ) < 0.12 && Math.abs( m.cut[ k + 1 ] - z ) < 0.12 ) return true; return false; };
	for ( const m of WAY_MOVES ) if ( m.cut ) {

		d.w = ( d.w || [] ).filter( w => {

			if ( w[ 12 ] !== m.id ) return true;
			const f = w[ 7 ], ys = Array.isArray( w[ 9 ] ) ? w[ 9 ] : null, X = w[ 11 ];
			let n = 0; while ( f.length > 2 * n && cutAt( m, f[ 2 * n ], f[ 2 * n + 1 ] ) ) n ++;
			if ( n && X ) for ( let i = 0; i < n && 2 * i + 3 < f.length; i ++ ) X[ 1 ] += Math.hypot( f[ 2 * i + 2 ] - f[ 2 * i ], f[ 2 * i + 3 ] - f[ 2 * i + 1 ] );
			f.splice( 0, 2 * n ); if ( ys ) ys.splice( 0, n );
			while ( f.length && cutAt( m, f[ f.length - 2 ], f[ f.length - 1 ] ) ) { f.length -= 2; if ( ys ) ys.length --; }
			return f.length > 3;

		} );
		if ( d.g && d.gi ) for ( let q = d.gi.length - 1; q >= 0; q -- ) if ( d.gi[ q ] === m.id && ( cutAt( m, d.g[ 10 * q ], d.g[ 10 * q + 1 ] ) || cutAt( m, d.g[ 10 * q + 3 ], d.g[ 10 * q + 4 ] ) ) ) { d.g.splice( 10 * q, 10 ); d.gi.splice( q, 1 ); if ( d.gn ) d.gn.splice( q, 1 ); }
		if ( m.disc ) for ( const K of [ 'j', 'jc' ] ) if ( d[ K ] ) for ( let k = d[ K ].length - 5; k >= 0; k -= 5 ) if ( cutAt( m, d[ K ][ k ], d[ K ][ k + 1 ] ) ) d[ K ].splice( k, 5 );

	}
	const E = []; // [ old x, old z, dx, dz, normal x, z, old half width, new half width, level ] per vertex of a moved way
	for ( const w of d.w || [] ) {

		const m = MOVES.get( w[ 12 ] );
		if ( ! m ) continue;
		const f = w[ 7 ], o = f.slice(), n = f.length / 2, wide = () => { const F = widthFn( w ), W0 = w[ 1 ]; let s = ( w[ 11 ] && w[ 11 ][ 1 ] ) || 0; return Array.from( { length: n }, ( _, i ) => { if ( i ) s += Math.hypot( o[ 2 * i ] - o[ 2 * i - 2 ], o[ 2 * i + 1 ] - o[ 2 * i - 1 ] ); return ( F ? F( s ) : W0 ) / 2; } ); };
		const H0 = wide(), ys = Array.isArray( w[ 9 ] ) ? w[ 9 ] : [];
		if ( m.w ) { w[ 1 ] = m.w; const X = w[ 11 ]; if ( Array.isArray( X ) ) for ( const k of [ 4, 8 ] ) if ( X[ k ] > m.w ) X[ k ] = m.w; }
		// `w0`: the width at the way's first point, where the map tapers it to a narrower deck's carriageway but the deck's slab is wider (viaducts.md article 3)
		if ( m.w0 && Array.isArray( w[ 11 ] ) && ! ( w[ 11 ][ 1 ] > 0 ) ) w[ 11 ][ 4 ] = m.w0;
		const H1 = wide();
		for ( let i = 0; i < n; i ++ ) {

			const r = movedTo( m, o[ 2 * i ], o[ 2 * i + 1 ] ), a = Math.max( 0, i - 1 ), b = Math.min( n - 1, i + 1 ), dx = o[ 2 * b ] - o[ 2 * a ], dz = o[ 2 * b + 1 ] - o[ 2 * a + 1 ], l = Math.hypot( dx, dz ) || 1;
			E.push( [ o[ 2 * i ], o[ 2 * i + 1 ], r ? r[ 2 ] - r[ 0 ] : 0, r ? r[ 3 ] - r[ 1 ] : 0, dz / l, - dx / l, H0[ i ], H1[ i ], ys[ i ] ] );
			if ( ! r ) continue;
			f[ 2 * i ] = r[ 2 ]; f[ 2 * i + 1 ] = r[ 3 ];
			if ( r.length > 4 && Array.isArray( w[ 9 ] ) ) w[ 9 ][ i ] = r[ 4 ];

		}
	}
	const G = d.g;
	if ( G && d.gi ) for ( let k = 0, q = 0; k < G.length; k += 10, q ++ ) {

		const m = MOVES.get( d.gi[ q ] );
		if ( ! m ) continue;
		for ( const e of [ 0, 3 ] ) { const r = movedTo( m, G[ k + e ], G[ k + e + 1 ] ); if ( r ) { G[ k + e ] = r[ 2 ]; G[ k + e + 1 ] = r[ 3 ]; if ( r.length > 4 ) G[ k + e + 2 ] = r[ 4 ]; } }
		if ( m.w ) G[ k + 6 ] = m.wide ? m.w / 2 : Math.min( G[ k + 6 ], m.w / 2 ); // (`wide`: the way was drawn narrower than the road, 24 Dec 2026)

	}
	for ( const K of [ 'j', 'jc' ] ) if ( d[ K ] ) for ( let k = 0, A = d[ K ]; k < A.length; k += 5 ) for ( const m of WAY_MOVES ) {

		const r = movedTo( m, A[ k ], A[ k + 1 ] );
		if ( ! r ) continue;
		A[ k ] = r[ 2 ]; A[ k + 1 ] = r[ 3 ]; if ( r.length > 4 ) A[ k + 3 ] = r[ 4 ]; if ( m.w ) A[ k + 2 ] = Math.min( A[ k + 2 ], m.w / 2 );
		break;

	}
	// a wall point at the way's own level within 2 m of a moved way's old edge goes with that edge
	if ( d.rw && E.length ) for ( let k = 0; k < d.rw.length; k += 8 ) for ( const e of [ 0, 3 ] ) {

		const px = d.rw[ k + e ], pz = d.rw[ k + e + 1 ];
		let best = null, bd = 2;
		for ( const v of E ) {

			const off = ( px - v[ 0 ] ) * v[ 4 ] + ( pz - v[ 1 ] ) * v[ 5 ], along = Math.abs( ( px - v[ 0 ] ) * v[ 5 ] - ( pz - v[ 1 ] ) * v[ 4 ] ), q = Math.abs( Math.abs( off ) - v[ 6 ] ) + along * 0.1 + ( v[ 8 ] === undefined ? 0 : Math.abs( d.rw[ k + e + 2 ] - v[ 8 ] ) * 5 );
			if ( along < 5 && q < bd ) { bd = q; best = [ v, off ]; }

		}
		if ( ! best ) continue;
		const v = best[ 0 ], s = Math.sign( best[ 1 ] || 1 ) * ( v[ 7 ] - v[ 6 ] );
		d.rw[ k + e ] += v[ 2 ] + v[ 4 ] * s; d.rw[ k + e + 1 ] += v[ 3 ] + v[ 5 ] * s;
		if ( e === 0 && d.rw[ k + 7 ] > 0 ) d.rw[ k + 7 ] = Math.max( 0.3, d.rw[ k + 7 ] + 2 * ( v[ 7 ] - v[ 6 ] ) ); // the room between the two walls; never under 0: that marks an abutment, and a widened ramp lost its railing and its wall on that side (Haabersti's west ramp, 26 Dec 2026)

	}
	// a joint with `w0`: the walls' ends stand at that width too, in line with the deck's parapets. The build had them at its own narrower taper, and the end of
	// Haabersti's west ramp stood 1.1 m inside the lane right behind the deck: a car sliding along the parapet ran onto it (26 Dec 2026)
	if ( d.rw ) for ( const w of d.w || [] ) {

		const m = MOVES.get( w[ 12 ] );
		if ( ! m || ! m.w0 || ! Array.isArray( w[ 11 ] ) || w[ 11 ][ 1 ] > 0 ) continue;
		const f = w[ 7 ], y = ( w[ 9 ] || [] )[ 0 ], l = Math.hypot( f[ 2 ] - f[ 0 ], f[ 3 ] - f[ 1 ] ) || 1, ux = ( f[ 2 ] - f[ 0 ] ) / l, uz = ( f[ 3 ] - f[ 1 ] ) / l;
		for ( let k = 0; k < d.rw.length; k += 8 ) if ( d.rw[ k + 7 ] > 0 ) for ( const e of [ 0, 3 ] ) {

			const dx = d.rw[ k + e ] - f[ 0 ], dz = d.rw[ k + e + 1 ] - f[ 1 ], al = dx * ux + dz * uz, off = dx * uz - dz * ux, o = Math.sign( off ) * ( m.w0 / 2 + 0.4 );
			if ( Math.abs( al ) > 2 || Math.abs( off ) < 2 || Math.abs( off - o ) > 2 || Math.abs( d.rw[ k + e + 2 ] - y ) > 0.5 ) continue;
			d.rw[ k + e ] = f[ 0 ] + uz * o; d.rw[ k + e + 1 ] = f[ 1 ] - ux * o;

		}

	}

	// `nose`: a ramp's walls begin where it leaves the ground, as low as it is there (.claude/rules/viaducts.md, 24 Dec 2026). The build walls a ramp only
	// from where it stands 0.9 m up, so its first 25 m had an open edge over ragged ground and then a wall a metre high at once (Haabersti, -5058,1409)
	for ( const w of d.w || [] ) {

		const m = MOVES.get( w[ 12 ] );
		if ( ! m || ! m.nose || ! d.rw || ! Array.isArray( w[ 9 ] ) ) continue;
		const f = w[ 7 ], ys = w[ 9 ], n = f.length / 2, hw = w[ 1 ] / 2 + 0.4, R = d.rw, n0 = R.length; // (the build's walls stand 0.4 m beyond the kerb)
		let foot = Infinity;
		for ( let k = 0; k < n0; k += 8 ) for ( let i = 0; i < n; i ++ ) if ( R[ k + 7 ] > 0 && Math.hypot( R[ k ] - f[ 2 * i ], R[ k + 1 ] - f[ 2 * i + 1 ] ) < hw + 1.5 ) foot = Math.min( foot, R[ k + 6 ] );
		if ( foot === Infinity ) continue;
		const nrm = i => { const a = Math.max( 0, i - 1 ), b = Math.min( n - 1, i + 1 ), dx = f[ 2 * b ] - f[ 2 * a ], dz = f[ 2 * b + 1 ] - f[ 2 * a + 1 ], l = Math.hypot( dx, dz ) || 1; return [ dz / l, - dx / l ]; };
		const walled = ( x, z ) => { for ( let k = 0; k < n0; k += 8 ) { const ax = R[ k ], az = R[ k + 1 ], dx = R[ k + 3 ] - ax, dz = R[ k + 4 ] - az, t = Math.min( 1, Math.max( 0, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); if ( Math.hypot( ax + dx * t - x, az + dz * t - z ) < 1.2 ) return true; } return false; };
		for ( let i = 0; i < n - 1; i ++ ) for ( const sd of [ 1, - 1 ] ) {

			const [ ax, az ] = nrm( i ), [ bx, bz ] = nrm( i + 1 );
			const A = [ f[ 2 * i ] + ax * sd * hw, f[ 2 * i + 1 ] + az * sd * hw, ys[ i ] ], Bp = [ f[ 2 * i + 2 ] + bx * sd * hw, f[ 2 * i + 3 ] + bz * sd * hw, ys[ i + 1 ] ];
			if ( Math.max( A[ 2 ], Bp[ 2 ] ) < foot + 0.12 || walled( ( A[ 0 ] + Bp[ 0 ] ) / 2, ( A[ 1 ] + Bp[ 1 ] ) / 2 ) ) continue;
			const [ P, Q ] = sd > 0 ? [ A, Bp ] : [ Bp, A ]; // the ground side is on the left of a wall's a -> b
			R.push( P[ 0 ], P[ 1 ], P[ 2 ], Q[ 0 ], Q[ 1 ], Q[ 2 ], Math.min( foot, P[ 2 ], Q[ 2 ] ), 2 * hw );

		}

	}

}

// a map bridge that is really a level crossing (structures-hand.json `lc`: its outline holds `at`) is not built
export function levelCrossing( b ) {

	if ( ! STRUCT_HAND.lc || ! b.o ) return false;
	for ( const l of STRUCT_HAND.lc ) {

		const [ x, z ] = l.at, O = b.o;
		let inside = false;
		for ( let i = 0, j = O.length - 1; i < O.length; j = i ++ ) if ( ( O[ i ][ 1 ] > z ) !== ( O[ j ][ 1 ] > z ) && x < ( O[ j ][ 0 ] - O[ i ][ 0 ] ) * ( z - O[ i ][ 1 ] ) / ( O[ j ][ 1 ] - O[ i ][ 1 ] ) + O[ i ][ 0 ] ) inside = ! inside;
		if ( inside ) return true;

	}
	return false;

}

// Level crossings the map built as railway bridges (src/structures-hand.json `lc`, map health scan find -317,2783, 17 Dec 2026): the
// map build cut the land rails at the bridge's outline; the rails across the street join them again (at the street's level).
function crossingRails( d ) {

	if ( ! STRUCT_HAND.lc || ! d.r || ! d.r.length || d.crossed ) return;
	d.crossed = true;
	for ( const l of STRUCT_HAND.lc ) for ( const [ ax, az, bx, bz ] of l.rails ) {

		const src = d.r.find( p => [ 2, p.length - 2 ].some( k => Math.abs( p[ k ] - ax ) < 0.1 && Math.abs( p[ k + 1 ] - az ) < 0.1 ) );
		if ( src && ! d.r.some( p => p.length === 6 && p[ 2 ] === ax && p[ 3 ] === az && p[ 4 ] === bx ) ) d.r.push( [ src[ 0 ], src[ 1 ], ax, az, bx, bz ] );

	}

}

// Railway bridges added by hand (src/structures-hand.json, structures.js builds the deck and its tracks): the land rails are cut
// at the outline, as the map build does for its own bridges, else they crossed the street at its level under the deck (Rohu tn,
// Kaardipatrull mxjji28q, 16 Dec 2026: the map ran the street up over the tracks on a level crossing).
function handRails( d ) {

	if ( ! STRUCT_HAND.b.length || ! d.r || ! d.r.length || d.railsCut ) return;
	d.railsCut = true;
	const out = [];
	for ( const piece of d.r ) {

		const pts = [];
		for ( let k = 2; k + 1 < piece.length; k += 2 ) pts.push( [ piece[ k ], piece[ k + 1 ] ] );
		// parameter intervals of each segment inside an outline (convex, Cyrus-Beck), and the runs between them
		let cur = null, cut = false;
		const flush = () => { if ( cur && cur.length >= 4 ) out.push( [ piece[ 0 ], piece[ 1 ], ...cur ] ); cur = null; };
		for ( let k = 0; k + 1 < pts.length; k ++ ) {

			const [ ax, az ] = pts[ k ], [ bx, bz ] = pts[ k + 1 ];
			const ins = [];
			for ( const b of STRUCT_HAND.b ) {

				const O = b.o; let t0 = 0, t1 = 1, ok = true;
				const cx = O.reduce( ( a, p ) => a + p[ 0 ], 0 ) / O.length, cz = O.reduce( ( a, p ) => a + p[ 1 ], 0 ) / O.length;
				for ( let i = 0, j = O.length - 1; i < O.length && ok; j = i ++ ) {

					// inward normal of edge j -> i (towards the middle)
					const ex = O[ i ][ 0 ] - O[ j ][ 0 ], ez = O[ i ][ 1 ] - O[ j ][ 1 ], sg = ( cx - O[ j ][ 0 ] ) * - ez + ( cz - O[ j ][ 1 ] ) * ex > 0 ? 1 : - 1, nx = - ez * sg, nz = ex * sg;
					const num = ( ax - O[ j ][ 0 ] ) * nx + ( az - O[ j ][ 1 ] ) * nz, den = ( bx - ax ) * nx + ( bz - az ) * nz;
					if ( Math.abs( den ) < 1e-9 ) { if ( num < 0 ) ok = false; continue; }
					const t = - num / den;
					if ( den > 0 ) t0 = Math.max( t0, t ); else t1 = Math.min( t1, t );

				}
				if ( ok && t1 > t0 ) ins.push( [ t0, t1 ] );

			}
			ins.sort( ( p, q ) => p[ 0 ] - q[ 0 ] );
			let t = 0;
			const at = u => [ ax + ( bx - ax ) * u, az + ( bz - az ) * u ];
			for ( const [ t0, t1 ] of ins ) {

				if ( t0 > t ) { if ( ! cur ) cur = [ ...at( t ) ]; cur.push( ...at( t0 ) ); }
				flush(); cut = true; t = Math.max( t, t1 );

			}
			if ( t < 1 ) { if ( ! cur ) cur = [ ...at( t ) ]; cur.push( bx, bz ); }

		}
		flush();
		if ( ! cut ) { out.pop(); out.push( piece ); } // (untouched: as it was)

	}
	d.r = out;

}

// squares kept open (x0, z0, x1, z1): OSM's benches there are not on the ground (orthophoto 2023, Martin). Raekoja plats:
// five benches stood on the open setts and among the café terraces (Kaardipatrull mxmdubtp, 15 Dec 2026); lamps and the rest stay.
const OPEN_SQUARES = [ [ 250, - 112, 336, - 44 ] ];
// places without traffic lights (x0, z0, x1, z1): OSM maps the crossings as crossing=traffic_signals, the photo (2023) and
// Martin say there are none, so the signal poles (with their blue crossing signs) are left out. Rannamõisa tee roundabout
// (Kaardipatrull mxrrq5j7, 17 Dec 2026): seven poles on the splitter islands' crossings.
const NO_SIGNALS = [ [ - 10110, 500, - 10030, 605 ] ];
const PIER = new THREE.BoxGeometry( 1, 1, 1 );
const COLUMN = new THREE.CylinderGeometry( 0.5, 0.5, 1, 12 );
const GLOW = new THREE.BoxGeometry( 0.3, 0.05, 0.56 ).translate( 0, 8.045, 1.21 );
const GLOW_MAT = new THREE.MeshBasicMaterial( { color: 0xfff0cc, toneMapped: false } );
GLOW_MAT.color.multiplyScalar( 2.4 );

// Streets drawn from OpenStreetMap: asphalt, pavements, kerbs, lane markings, zebra crossings,
// parking lots, plus street furniture (lamps, traffic lights, bus shelters, speed cameras, signs, benches, bins).
// Everything is draped on the terrain and kept crisp up close (world-space tiling textures).

// ---------- procedural tiling textures ----------
function canvasTex( size, repeatM, draw ) {

	const c = document.createElement( 'canvas' );
	c.width = c.height = size;
	draw( c.getContext( '2d' ), size );
	const t = new THREE.CanvasTexture( c );
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	t.userData.repeatM = repeatM;
	return t;

}

function noise( ctx, s, base, amp, n, sizeMax = 2 ) {

	ctx.fillStyle = base;
	ctx.fillRect( 0, 0, s, s );
	for ( let i = 0; i < n; i ++ ) {

		const v = ( Math.random() - 0.5 ) * amp;
		ctx.fillStyle = v > 0 ? `rgba(255,255,255,${ v / 255 })` : `rgba(0,0,0,${ - v / 255 })`;
		const r = Math.random() * sizeMax + 0.5;
		ctx.fillRect( Math.random() * s, Math.random() * s, r, r );

	}

}

const TEX = {};
export function textures() {

	if ( TEX.asphalt ) return TEX;
	// Asphalt as the visual target shows it (11 Dec 2026, Martin's Nano Banana pictures): a warm mid grey with visible aggregate
	// (dark and light stones), hairline cracks and a few sealed crack lines. 1024 px over 8 m (the same 128 px a metre as
	// before, half the repeats). Still one even tone: no patches and no wear bands (they read as dark rectangles, 5 Dec).
	// world.js ground class 6 is matched to this tone: change one, change the other.
	TEX.asphalt = canvasTex( 1024, 8, ( x, s ) => {

		noise( x, s, '#686868', 84, 220000, 1.5 );
		// light stones of the aggregate, a few millimetres to a centimetre
		for ( let i = 0; i < 14000; i ++ ) { const g = 150 + Math.random() * 60; x.fillStyle = `rgba(${ g },${ g * 0.98 },${ g * 0.93 },${ 0.25 + Math.random() * 0.3 })`; const r = 0.8 + Math.random() * 1.6; x.fillRect( Math.random() * s, Math.random() * s, r, r * ( 0.6 + Math.random() * 0.8 ) ); }
		// dark binder pits
		for ( let i = 0; i < 7000; i ++ ) { x.fillStyle = `rgba(20,20,20,${ 0.2 + Math.random() * 0.25 })`; const r = 0.7 + Math.random() * 1.3; x.fillRect( Math.random() * s, Math.random() * s, r, r ); }
		// hairline cracks
		x.lineCap = 'round';
		for ( let i = 0; i < 9; i ++ ) {

			x.strokeStyle = `rgba(22,22,22,${ 0.18 + Math.random() * 0.14 })`;
			x.lineWidth = 0.9 + Math.random() * 0.8;
			x.beginPath();
			let px = Math.random() * s, py = Math.random() * s, a = Math.random() * 6.3;
			x.moveTo( px, py );
			for ( let k = 0, n = 6 + Math.random() * 14; k < n; k ++ ) { a += ( Math.random() - 0.5 ) * 1.1; const l = 8 + Math.random() * 22; px += Math.cos( a ) * l; py += Math.sin( a ) * l; x.lineTo( px, py ); }
			x.stroke();

		}

		// two sealed cracks: thin, darker tar lines, nearly straight
		for ( let i = 0; i < 2; i ++ ) {

			x.strokeStyle = 'rgba(28,27,26,0.32)';
			x.lineWidth = 3 + Math.random() * 2;
			x.beginPath();
			let px = Math.random() * s, py = Math.random() * s; const a = Math.random() * 6.3;
			x.moveTo( px, py );
			for ( let k = 0; k < 10; k ++ ) { px += Math.cos( a ) * 30 + ( Math.random() - 0.5 ) * 8; py += Math.sin( a ) * 30 + ( Math.random() - 0.5 ) * 8; x.lineTo( px, py ); }
			x.stroke();

		}

	} );
	TEX.paving = canvasTex( 512, 2.4, ( x, s ) => {

		noise( x, s, '#a9a69f', 40, 9000, 1.5 );
		const k = s / 8; // 0.3 m slabs
		for ( let i = 0; i < 8; i ++ ) for ( let j = 0; j < 8; j ++ ) {

			x.fillStyle = Math.random() < 0.5 ? `rgba(${ Math.random() < 0.5 ? '0,0,0' : '255,255,255' },${ Math.random() * 0.13 })` : `rgba(${ Math.random() < 0.5 ? '150,120,90' : '90,100,110' },${ Math.random() * 0.12 })`; // slab to slab: lighter, darker, warmer, cooler (visual target)
			x.fillRect( i * k, j * k, k, k );

		}

		x.strokeStyle = 'rgba(60,58,54,0.55)';
		x.lineWidth = 2;
		for ( let i = 0; i <= 8; i ++ ) {

			x.beginPath(); x.moveTo( i * k, 0 ); x.lineTo( i * k, s ); x.stroke();
			x.beginPath(); x.moveTo( 0, i * k ); x.lineTo( s, i * k ); x.stroke();

		}

	} );
	TEX.cobble = canvasTex( 512, 2, ( x, s ) => {

		noise( x, s, '#6d6861', 30, 3000, 1 );
		const k = s / 12;
		for ( let j = 0; j < 12; j ++ ) for ( let i = 0; i < 12; i ++ ) {

			const g = 110 + Math.random() * 60;
			x.fillStyle = `rgb(${ g },${ g * 0.95 },${ g * 0.88 })`;
			x.beginPath();
			x.ellipse( ( i + ( j % 2 ) * 0.5 ) * k, j * k + k / 2, k * 0.44, k * 0.4, 0, 0, 7 );
			x.fill();

		}

	} );
	TEX.gravel = canvasTex( 256, 3, ( x, s ) => noise( x, s, '#8b8170', 90, 9000, 2.5 ) );
	// sand and bare earth roads: warm, pale, soft grain with darker damp patches
	TEX.sand = canvasTex( 256, 3.4, ( x, s ) => {

		noise( x, s, '#a8956f', 46, 12000, 1.6 );
		for ( let i = 0; i < 9; i ++ ) { x.fillStyle = `rgba(70,52,30,${ 0.03 + Math.random() * 0.05 })`; x.beginPath(); x.ellipse( Math.random() * s, Math.random() * s, 20 + Math.random() * 50, 12 + Math.random() * 30, Math.random() * 3, 0, 7 ); x.fill(); }

	} );
	// a track over grass: worn turf, the earth showing through
	TEX.turf = canvasTex( 256, 3, ( x, s ) => {

		noise( x, s, '#55602c', 60, 14000, 1.8 );
		for ( let i = 0; i < 14; i ++ ) { x.fillStyle = `rgba(120,98,60,${ 0.08 + Math.random() * 0.14 })`; x.beginPath(); x.ellipse( Math.random() * s, Math.random() * s, 10 + Math.random() * 34, 8 + Math.random() * 20, Math.random() * 3, 0, 7 ); x.fill(); }

	} );
	// Lasnamäe limestone as it stands in the walls of the Laagna tee channel: flat beds a hand to half a metre thick, grey to
	// warm buff, darker bedding joints, a few vertical joints that stop at a bed, rust and damp streaks. Tile: 8 m along, 8 m up.
	TEX.pae = canvasTex( 512, 8, ( x, s ) => {

		noise( x, s, '#a39d8d', 30, 5000, 2 );
		let y = 0;
		while ( y < s ) {

			const h = 6 + Math.random() * 26, g = 138 + Math.random() * 46, w = 0.94 + Math.random() * 0.05;
			x.fillStyle = `rgba(${ g },${ g * w },${ g * ( w - 0.09 ) },0.78)`; x.fillRect( 0, y, s, h );
			// the bed's own grain and broken face
			for ( let i = 0; i < h * 5; i ++ ) { x.fillStyle = `rgba(${ Math.random() < 0.5 ? '0,0,0' : '255,250,235' },${ Math.random() * 0.1 })`; x.fillRect( Math.random() * s, y + Math.random() * h, 4 + Math.random() * 30, 1 + Math.random() * 3 ); }
			// vertical joints, each within its bed
			for ( let i = 0, n = 2 + Math.random() * 5; i < n; i ++ ) { const jx = Math.random() * s; x.fillStyle = 'rgba(40,36,28,0.5)'; x.fillRect( jx, y, 1.5, h ); x.fillStyle = 'rgba(255,250,235,0.16)'; x.fillRect( jx + 1.5, y, 1.5, h ); }
			// the bedding joint under it: a dark line with a lit edge below
			x.fillStyle = 'rgba(38,34,27,0.62)'; x.fillRect( 0, y + h - 1.6, s, 1.6 );
			x.fillStyle = 'rgba(255,250,235,0.14)'; x.fillRect( 0, y + h, s, 1.2 );
			y += h;

		}

		for ( let i = 0; i < 7; i ++ ) { const sx = Math.random() * s, sy = Math.random() * s, g = x.createLinearGradient( 0, sy, 0, sy + 140 ); g.addColorStop( 0, `rgba(${ Math.random() < 0.5 ? '120,84,48' : '48,52,44' },0.2)` ); g.addColorStop( 1, 'rgba(0,0,0,0)' ); x.fillStyle = g; x.fillRect( sx, sy, 8 + Math.random() * 26, 140 ); }

	} );
	// kerb stones, 1 m long (visual target, 11 Dec 2026): concrete grain, a joint at each end, a lighter worn top edge
	TEX.kerb = canvasTex( 256, 1, ( x, s ) => {

		noise( x, s, '#bdbab2', 34, 9000, 1.4 );
		x.fillStyle = 'rgba(70,68,62,0.45)'; x.fillRect( 0, 0, 2.5, s );
		x.fillStyle = 'rgba(255,255,250,0.18)'; x.fillRect( 3, 0, 1.5, s );

	} );
	TEX.white = new THREE.Color( 0xf0f0ea );
	return TEX;

}

// every point of a way (flat x, z[, y] list) lies where the predicate says another builder draws the surface
function hiddenWay( hidden, flat, stride ) {

	if ( ! flat || flat.length < stride ) return false;
	for ( let k = 0; k < flat.length; k += stride ) if ( ! hidden( flat[ k ], flat[ k + 1 ] ) ) return false;
	return true;

}

// k: the surface's share of the asphalt sheen (streetfx.js): 1 asphalt, less for paving and setts, 0 loose ground
function surfaceMat( tex, factor, units, k = 0 ) {

	return fxLit( new THREE.MeshLambertMaterial( { map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: units } ), k );

}

// ---------- draped mesh builder ----------
// Footway / cycleway bridges beside a road deck, in a 10 m grid of segments: a deck's spare slab with one of these in it is a
// footway on a kerb, however wide (10 Dec 2026, the Pärnu mnt viaduct drew its footways and cycle path as asphalt shoulder)
const WALK_GRID = new Map();
for ( const L of DECKWALKS ) for ( let k = 0; k + 3 < L.length; k += 2 ) {

	const ax = L[ k ], az = L[ k + 1 ], bx = L[ k + 2 ], bz = L[ k + 3 ];
	for ( let gx = Math.floor( Math.min( ax, bx ) / 10 ) - 1; gx <= Math.floor( Math.max( ax, bx ) / 10 ) + 1; gx ++ ) for ( let gz = Math.floor( Math.min( az, bz ) / 10 ) - 1; gz <= Math.floor( Math.max( az, bz ) / 10 ) + 1; gz ++ ) {

		const key = gx * 65536 + gz;
		if ( ! WALK_GRID.has( key ) ) WALK_GRID.set( key, [] );
		WALK_GRID.get( key ).push( ax, az, bx, bz );

	}

}
// The town: the convex hull of the town limit signs plus 120 m (scripts/street/build-rails.py uses the same). Outside it a
// big road's bridge (motorway .. secondary) has a hard shoulder and the rail on the slab beside the lanes, not a footway on a
// kerb (robot 4, 12 Dec 2026: eight highway bridges and ramps round Väo, Jüri, Saue, Tartu mnt had a paved footway the photos
// do not show). A footway OSM maps beside such a deck still makes one (`walkNear`).
const TOWN = ( () => {

	const P = SIGNS.filter( s => s.t === 0 || s.t === 1 ).map( s => [ s.x, s.z ] ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] || a[ 1 ] - b[ 1 ] );
	if ( P.length < 3 ) return null;
	const cr = ( o, a, b ) => ( a[ 0 ] - o[ 0 ] ) * ( b[ 1 ] - o[ 1 ] ) - ( a[ 1 ] - o[ 1 ] ) * ( b[ 0 ] - o[ 0 ] ), lo = [], hi = [];
	for ( const p of P ) { while ( lo.length >= 2 && cr( lo[ lo.length - 2 ], lo[ lo.length - 1 ], p ) <= 0 ) lo.pop(); lo.push( p ); }
	for ( let i = P.length - 1; i >= 0; i -- ) { const p = P[ i ]; while ( hi.length >= 2 && cr( hi[ hi.length - 2 ], hi[ hi.length - 1 ], p ) <= 0 ) hi.pop(); hi.push( p ); }
	lo.pop(); hi.pop();
	return lo.concat( hi ); // counter-clockwise in x, z

} )();
// a chunk's car way pieces (kind 1..2, not on a bridge or in a tunnel): [ ax, az, dx, dz, half width ] each (laneDepth, verge)
const lanesOf = c => {

	let L = c.propLanes;
	if ( L ) return L;
	L = c.propLanes = [];
	for ( const w of c.data.w || [] ) {

		if ( w[ 0 ] > 2 || w[ 4 ] || w[ 6 ] || w[ 10 ] || ! w[ 7 ] ) continue;
		const f = w[ 7 ];
		for ( let k = 0; k + 3 < f.length; k += 2 ) L.push( f[ k ], f[ k + 1 ], f[ k + 2 ] - f[ k ], f[ k + 3 ] - f[ k + 1 ], w[ 1 ] / 2 );

	}
	return L;

};
export const VERGE = 2.5; // metres of gravel verge past a country road's asphalt (Roads.verge, world.ground)
const inTown = ( x, z ) => {

	if ( ! TOWN ) return true;
	let inside = true, near = Infinity;
	for ( let i = 0; i < TOWN.length; i ++ ) {

		const a = TOWN[ i ], b = TOWN[ ( i + 1 ) % TOWN.length ], dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], l2 = dx * dx + dz * dz;
		if ( dx * ( z - a[ 1 ] ) - dz * ( x - a[ 0 ] ) < 0 ) inside = false;
		const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / l2 ) ) : 0;
		near = Math.min( near, Math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t ) );

	}

	return inside || near < 120;

};
const walkNear = ( x, z, r ) => {

	const S = WALK_GRID.get( Math.floor( x / 10 ) * 65536 + Math.floor( z / 10 ) );
	if ( ! S ) return false;
	for ( let k = 0; k < S.length; k += 4 ) {

		const ax = S[ k ], az = S[ k + 1 ], dx = S[ k + 2 ] - ax, dz = S[ k + 3 ] - az, l2 = dx * dx + dz * dz;
		const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
		if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < r ) return true;

	}
	return false;

};

const KERB_FOOT = 0.52, KERB_TOP = 0.1;
// the kerb material reads the darkness (a mesh without the attribute, the bridge columns, reads 0: no change)
function kerbMat( m ) {

	const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
	m.onBeforeCompile = ( sh, r ) => {

		prev.call( m, sh, r );
		sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>\nattribute float aDk; varying float vDk;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvDk = aDk;' );
		sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>\nvarying float vDk;' ).replace( '#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - vDk;' );

	};
	m.customProgramCacheKey = () => key + '|dk';
	return m;

}

// A growing typed array with an array's `push` and `length` (16 Dec 2026, Mootor 2.0). The Builder's positions, texture
// coordinates and indices were plain arrays: a street chunk pushed a few hundred thousand numbers into them, each array grew
// by copying itself, and mesh() then copied every number once more into a Float32Array. Measured on the benchmark's drive
// (headless, sampling heap profiler): 8.4 MB of garbage a second from the chunk builder, the biggest single source.
class Grow {

	constructor( T ) { this.a = new T( 512 ); this.length = 0; }

	push( a, b, c, d, e, f ) {

		const n = arguments.length, L = this.length;
		if ( L + n > this.a.length ) { const na = new this.a.constructor( Math.max( this.a.length * 2, L + n ) ); na.set( this.a ); this.a = na; }
		const A = this.a;
		A[ L ] = a;
		if ( n > 1 ) { A[ L + 1 ] = b; if ( n > 2 ) { A[ L + 2 ] = c; if ( n > 3 ) { A[ L + 3 ] = d; if ( n > 4 ) { A[ L + 4 ] = e; if ( n > 5 ) { A[ L + 5 ] = f; for ( let k = 6; k < n; k ++ ) A[ L + k ] = arguments[ k ]; } } } } }
		this.length = L + n;
		return this.length;

	}

	// the filled part, as its own array of exactly that size
	done() { return this.a.slice( 0, this.length ); }

}

// a polyline moved sideways by off (left positive, x east / z south), mitred at the bends as Builder.strip does, so a wall
// along it has no slit on the outer side of a bend; the points keep their height (index 2) if they have one
function mitred( pts, off ) {

	const n = pts.length, out = [];
	for ( let k = 0; k < n; k ++ ) {

		const a = pts[ Math.max( 0, k - 1 ) ], b = pts[ k ], c = pts[ Math.min( n - 1, k + 1 ) ];
		let d1x = b[ 0 ] - a[ 0 ], d1z = b[ 1 ] - a[ 1 ], d2x = c[ 0 ] - b[ 0 ], d2z = c[ 1 ] - b[ 1 ];
		const l1 = Math.hypot( d1x, d1z ) || 1, l2 = Math.hypot( d2x, d2z ) || 1;
		d1x /= l1; d1z /= l1; d2x /= l2; d2z /= l2;
		if ( k === 0 ) { d1x = d2x; d1z = d2z; }
		if ( k === n - 1 ) { d2x = d1x; d2z = d1z; }
		let nx = d1z + d2z, nz = - d1x - d2x;
		const nl = Math.hypot( nx, nz ) || 1;
		nx /= nl; nz /= nl;
		const miter = Math.min( 2, 1 / Math.max( 0.3, nx * d1z - nz * d1x ) );
		const q = b.slice(); q[ 0 ] = b[ 0 ] + nx * off * miter; q[ 1 ] = b[ 1 ] + nz * off * miter;
		out.push( q );

	}

	return out;

}

export class Builder {

	constructor( world, repeatM ) {

		this.w = world; this.rep = repeatM;
		this.p = new Grow( Float32Array ); this.uv = new Grow( Float32Array ); this.i = new Grow( Uint32Array );
		this.dk = null; // kerbs: darkness per vertex (0 = none), set where a vertex is pushed with one (aDk, see kerbMat)

	}

	v( x, z, lift, yAt ) {

		const y = typeof yAt === 'number' ? yAt : yAt ? yAt( x, z ) : this.w.heightSmooth( x, z );
		this.p.push( x, y + lift, z );
		this.uv.push( x / this.rep, z / this.rep );
		return this.p.length / 3 - 1;

	}

	// a vertex with its own texture coordinates (metres along and up a wall)
	vu( x, y, z, u, v, dk = 0 ) {

		this.p.push( x, y, z ); this.uv.push( u / this.rep, v / this.rep );
		if ( dk ) { if ( ! this.dk ) this.dk = []; this.dk[ this.p.length / 3 - 1 ] = dk; }
		return this.p.length / 3 - 1;

	}

	quad( a, b, c, d ) { this.i.push( a, b, c, a, c, d ); }

	// strip between lateral offsets o0..o1 (left positive) along a polyline [[x,z],...]
	strip( pts, o0, o1, lift, step = 4, yAt = null ) {

		const n = pts.length;
		if ( n < 2 ) return;
		const L = [], R = [];
		for ( let k = 0; k < n; k ++ ) {

			const a = pts[ Math.max( 0, k - 1 ) ], b = pts[ k ], c = pts[ Math.min( n - 1, k + 1 ) ];
			let d1x = b[ 0 ] - a[ 0 ], d1z = b[ 1 ] - a[ 1 ], d2x = c[ 0 ] - b[ 0 ], d2z = c[ 1 ] - b[ 1 ];
			const l1 = Math.hypot( d1x, d1z ) || 1, l2 = Math.hypot( d2x, d2z ) || 1;
			d1x /= l1; d1z /= l1; d2x /= l2; d2z /= l2;
			if ( k === 0 ) { d1x = d2x; d1z = d2z; }
			if ( k === n - 1 ) { d2x = d1x; d2z = d1z; }
			// left normal of direction (dx,dz) in x-east/z-south frame is (dz, -dx)
			let nx = d1z + d2z, nz = - d1x - d2x;
			const nl = Math.hypot( nx, nz ) || 1;
			nx /= nl; nz /= nl;
			const miter = Math.min( 2, 1 / Math.max( 0.3, nx * d1z - nz * d1x ) );
			// an offset may be a function of the point (a road that widens, a lane line that moves over)
			const q1 = typeof o1 === 'function' ? o1( b ) : o1, q0 = typeof o0 === 'function' ? o0( b ) : o0;
			L.push( [ b[ 0 ] + nx * q1 * miter, b[ 1 ] + nz * q1 * miter ] );
			R.push( [ b[ 0 ] + nx * q0 * miter, b[ 1 ] + nz * q0 * miter ] );

		}

		const ys = Array.isArray( yAt ) ? yAt : pts[ 0 ].length > 2 ? pts.map( p => p[ 2 ] ) : null;
		const Y = ( k, t ) => ys ? ys[ k ] + ( ys[ Math.min( n - 1, k + 1 ) ] - ys[ k ] ) * t : yAt;
		let pl = this.v( L[ 0 ][ 0 ], L[ 0 ][ 1 ], lift, Y( 0, 0 ) ), pr = this.v( R[ 0 ][ 0 ], R[ 0 ][ 1 ], lift, Y( 0, 0 ) );
		for ( let k = 0; k + 1 < n; k ++ ) {

			const len = Math.hypot( pts[ k + 1 ][ 0 ] - pts[ k ][ 0 ], pts[ k + 1 ][ 1 ] - pts[ k ][ 1 ] );
			const m = Math.max( 1, Math.ceil( len / step ) );
			for ( let s = 1; s <= m; s ++ ) {

				const t = s / m;
				const ql = this.v( L[ k ][ 0 ] + ( L[ k + 1 ][ 0 ] - L[ k ][ 0 ] ) * t, L[ k ][ 1 ] + ( L[ k + 1 ][ 1 ] - L[ k ][ 1 ] ) * t, lift, Y( k, t ) );
				const qr = this.v( R[ k ][ 0 ] + ( R[ k + 1 ][ 0 ] - R[ k ][ 0 ] ) * t, R[ k ][ 1 ] + ( R[ k + 1 ][ 1 ] - R[ k ][ 1 ] ) * t, lift, Y( k, t ) );
				this.quad( pr, pl, ql, qr );
				pl = ql; pr = qr;

			}

		}

	}

	// a carriageway hw to both sides of pts ([ x, z, y? ]), level across as strip() lays it, but within reach of a junction node
	// (near( x, z, r )) or of its own ends in ~2.5 m pieces across at yOn( x, z, axis height )
	// (fork( x, z, r ): cells blended by forks.js there: finer pieces, so two ribbons over each other come out as one surface)
	// drop( x, z ): metres a vertex is laid lower there (a service way's asphalt under a base map paved yard, flat.py)
	stripLaid( pts, hw, lift, step, near, yOn, fork = null, drop = null ) {

		const n = pts.length, HW = typeof hw === 'function' ? hw : () => hw, ends = [ pts[ 0 ], pts[ n - 1 ] ], hasY = pts[ 0 ].length > 2;
		const N1 = mitred( pts, 1 ), rows = [];
		const row = ( k, t ) => {

			const e = Math.min( n - 1, k + 1 ), a = pts[ k ], b = pts[ e ], ha = HW( a ), hb = HW( b ), mix = ( p, q ) => p + ( q - p ) * t;
			const x = mix( a[ 0 ], b[ 0 ] ), z = mix( a[ 1 ], b[ 1 ] ), dx = mix( ( N1[ k ][ 0 ] - a[ 0 ] ) * ha, ( N1[ e ][ 0 ] - b[ 0 ] ) * hb ), dz = mix( ( N1[ k ][ 1 ] - a[ 1 ] ) * ha, ( N1[ e ][ 1 ] - b[ 1 ] ) * hb );
			const h = mix( ha, hb ), fk = fork !== null && fork( x, z, h + 1 ), on = fk || near( x, z, h + 2 ) || ends.some( q => ( q[ 0 ] - x ) ** 2 + ( q[ 1 ] - z ) ** 2 < ( h + 3 ) ** 2 );
			rows.push( { x, z, dx, dz, h, on, fk, y: hasY ? mix( a[ 2 ], b[ 2 ] ) : this.w.heightSmooth( x, z ) } );

		};
		const a0x = ( k, t, q ) => pts[ k ][ q ] + ( pts[ k + 1 ][ q ] - pts[ k ][ q ] ) * t;
		row( 0, 0 );
		for ( let k = 0; k + 1 < n; k ++ ) { const l = Math.hypot( pts[ k + 1 ][ 0 ] - pts[ k ][ 0 ], pts[ k + 1 ][ 1 ] - pts[ k ][ 1 ] ), m = Math.max( 1, Math.ceil( l / step ) ); for ( let s = 1; s <= m; s ++ ) { if ( fork !== null && l / m > 2.2 && fork( a0x( k, ( s - 0.5 ) / m, 0 ), a0x( k, ( s - 0.5 ) / m, 1 ), HW( pts[ k ] ) + 2 ) ) row( k, ( s - 0.5 ) / m ); row( k, s / m ); } }
		const put = ( r, c, on ) => { const o = []; for ( let q = 0; q <= c; q ++ ) { const f = 1 - 2 * q / c, x = r.x + r.dx * f, z = r.z + r.dz * f; o.push( this.v( x, z, drop ? lift - drop( x, z ) : lift, on ? yOn( x, z, r.y, r.h * Math.abs( f ) ) : hasY ? r.y : null ) ); } return o; };
		let prev = null, pc = 0;
		for ( let k = 0; k + 1 < rows.length; k ++ ) {

			const A = rows[ k ], E = rows[ k + 1 ], c = A.on || E.on ? Math.max( 2, Math.ceil( Math.max( A.h, E.h ) * 2 / ( A.fk || E.fk ? 1.25 : 2.5 ) ) ) : 1;
			const ra = prev && pc === c ? prev : put( A, c, A.on ), re = put( E, c, E.on );
			for ( let q = 0; q < c; q ++ ) this.quad( ra[ q + 1 ], ra[ q ], re[ q ], re[ q + 1 ] );
			prev = re; pc = c;

		}

	}

	// the same wall with texture coordinates along it (metres from its start) and up it: kerb stones show their joints
	wallAlong( pts, off, ys, h0, h1 ) {

		let s = 0;
		for ( let k = 0; k + 1 < pts.length; k ++ ) {

			const [ ax, az ] = pts[ k ], [ bx, bz ] = pts[ k + 1 ];
			const l = Math.hypot( bx - ax, bz - az ) || 1, nx = ( bz - az ) / l, nz = - ( bx - ax ) / l;
			const ya = typeof ys[ k ] === 'number' ? ys[ k ] : this.w.heightSmooth( ax, az ), yb = typeof ys[ k + 1 ] === 'number' ? ys[ k + 1 ] : this.w.heightSmooth( bx, bz );
			const X0 = ax + nx * off, Z0 = az + nz * off, X1 = bx + nx * off, Z1 = bz + nz * off;
			// contact shade (12 Dec 2026): the face of a kerb stone is dark at its foot, where it meets the street, and
			// lightens to the top edge
			const a0 = this.vu( X0, ya + h0, Z0, s, h0, KERB_FOOT ), a1 = this.vu( X0, ya + h1, Z0, s, h1, KERB_TOP ), b0 = this.vu( X1, yb + h0, Z1, s + l, h0, KERB_FOOT ), b1 = this.vu( X1, yb + h1, Z1, s + l, h1, KERB_TOP );
			this.quad( a0, b0, b1, a1 );
			s += l;

		}

	}

	// vertical wall along a polyline at lateral offset off (left positive), from y+h0 to y+h1
	wall( pts, off, ys, h0, h1 ) {

		if ( ! ys ) ys = pts.map( p => p[ 2 ] );
		if ( this.alongUV && h1 - h0 < 0.3 ) return this.wallAlong( pts, off, ys, h0, h1 ); // kerb faces only, not parapets
		for ( let k = 0; k + 1 < pts.length; k ++ ) {

			const [ ax, az ] = pts[ k ], [ bx, bz ] = pts[ k + 1 ];
			const l = Math.hypot( bx - ax, bz - az ) || 1, nx = ( bz - az ) / l, nz = - ( bx - ax ) / l;
			const a0 = this.v( ax + nx * off, az + nz * off, h0, ys[ k ] ), a1 = this.v( ax + nx * off, az + nz * off, h1, ys[ k ] );
			const b0 = this.v( bx + nx * off, bz + nz * off, h0, ys[ k + 1 ] ), b1 = this.v( bx + nx * off, bz + nz * off, h1, ys[ k + 1 ] );
			this.quad( a0, b0, b1, a1 );

		}

	}

	disc( x, z, r, lift, seg = 14, yAt = null ) {

		const c = this.v( x, z, lift, yAt );
		const first = this.p.length / 3;
		for ( let k = 0; k < seg; k ++ ) this.v( x + Math.cos( k / seg * 6.283 ) * r, z + Math.sin( k / seg * 6.283 ) * r, lift, yAt );
		for ( let k = 0; k < seg; k ++ ) this.i.push( c, first + ( k + 1 ) % seg, first + k );

	}

	// rectangle centred at (x,z), half sizes along (ax,az) and across
	rect( x, z, ax, az, ha, hc, lift, yAt = null ) {

		const cx = az, cz = - ax;
		const a = this.v( x + ax * ha + cx * hc, z + az * ha + cz * hc, lift, yAt );
		const b = this.v( x + ax * ha - cx * hc, z + az * ha - cz * hc, lift, yAt );
		const c = this.v( x - ax * ha - cx * hc, z - az * ha - cz * hc, lift, yAt );
		const d = this.v( x - ax * ha + cx * hc, z - az * ha + cz * hc, lift, yAt );
		this.quad( a, b, c, d );

	}

	// side( x, z ): -1 / 1 for the two sides of a wall the surface must not climb (0: no wall near): a triangle with corners on
	// both sides is left out
	// cut( ax, az, bx, bz ): true when that edge crosses a vertical wall (src/walls.js): such a triangle is split down to
	// about a metre and what still crosses is left out, so the surface ends at the wall on both levels
	// under( x, z ): true where another surface that wins is drawn (overlapping areas): triangles wholly there are left out,
	// triangles across its edge are split down like a cut (so only a ~1 m rim overlaps)
	// later: an object that gets the area's triangles ( tris ), the way to lay one ( old( a, b, c ) ) and what ends the work ( done() ) instead (polygonOn)
	polygon( flat, lift, side = null, yAt = null, cut = null, e2 = 36, under = null, street = null, later = null ) {

		const pts = [];
		for ( let k = 0; k < flat.length; k += 2 ) pts.push( new THREE.Vector2( flat[ k ], flat[ k + 1 ] ) );
		if ( pts.length < 3 ) return;
		const tris = THREE.ShapeUtils.triangulateShape( pts, [] );
		// in a harbour zone nothing is laid over the water (the base map's quays reach over the berths)
		const W = this.w, wet = W && W.harbour && W.harbourWater( pts[ 0 ].x, pts[ 0 ].y ) !== null ? ( x, z ) => W.harbourWater( x, z ) === true : null;
		// split big triangles so the area follows the terrain instead of floating over it
		const P = pts.map( p => [ p.x, p.y ] ), key = new Map(), idx = [];
		const vid = ( a ) => {

			const k = ( Math.round( a[ 0 ] * 100 ) + 2097152 ) * 4194304 + Math.round( a[ 1 ] * 100 ) + 2097152; // centimetre grid, as a number
			let i = key.get( k );
			if ( i === undefined ) { i = this.v( a[ 0 ], a[ 1 ], lift, yAt ); key.set( k, i ); }
			return i;

		};

		const mid = ( a, b ) => [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2 ];
		const d2 = ( a, b ) => ( a[ 0 ] - b[ 0 ] ) ** 2 + ( a[ 1 ] - b[ 1 ] ) ** 2;
		const level = a => this.p.a[ vid( a ) * 3 + 1 ];
		// (24 Dec 2026) A surface never stands up a wall. The map's own retaining walls (`rw`: a ramp up to a viaduct beside the street it left) are no `cut`,
		// so the base map's areas that reach over both levels ran up the wall's face as shards of asphalt, 4..8 m high (Haabersti -5405,1652; every walled ramp).
		// A triangle whose corners lie 0.35 m+ apart in height and that stands steeper than 31 degrees is split down to 0.7 m and what is still steep is left out.
		const hk = new Map(), hy = a => { const k = ( Math.round( a[ 0 ] * 100 ) + 2097152 ) * 4194304 + Math.round( a[ 1 ] * 100 ) + 2097152; let y = hk.get( k ); if ( y === undefined ) { y = typeof yAt === 'number' ? yAt : yAt ? yAt( a[ 0 ], a[ 1 ] ) : W.heightSmooth( a[ 0 ], a[ 1 ] ); hk.set( k, y ); } return y; };
		const upright = ( a, b, c ) => {

			if ( typeof yAt === 'number' || ! W ) return false;
			const ya = hy( a ), yb = hy( b ), yc = hy( c );
			if ( Math.max( ya, yb, yc ) - Math.min( ya, yb, yc ) < 0.35 ) return false;
			const ux = b[ 0 ] - a[ 0 ], uy = yb - ya, uz = b[ 1 ] - a[ 1 ], vx = c[ 0 ] - a[ 0 ], vy = yc - ya, vz = c[ 1 ] - a[ 1 ];
			const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
			return ny * ny < 0.735 * ( nx * nx + ny * ny + nz * nz ); // ( steeper than 31 degrees, a 60 % slope )

		};
		const split = ( a, b, c, depth ) => {

			const ab = d2( a, b ), bc = d2( b, c ), ca = d2( c, a ), m = Math.max( ab, bc, ca );
			const X = cut && ( cut( a[ 0 ], a[ 1 ], b[ 0 ], b[ 1 ] ) || cut( b[ 0 ], b[ 1 ], c[ 0 ], c[ 1 ] ) || cut( c[ 0 ], c[ 1 ], a[ 0 ], a[ 1 ] ) );
			if ( X && ( m < 1.7 || depth > 15 || idx.length > 60000 ) ) return;
			if ( under && ! X ) {

				const n = ( under( a[ 0 ], a[ 1 ] ) ? 1 : 0 ) + ( under( b[ 0 ], b[ 1 ] ) ? 1 : 0 ) + ( under( c[ 0 ], c[ 1 ] ) ? 1 : 0 ) + ( under( ( a[ 0 ] + b[ 0 ] + c[ 0 ] ) / 3, ( a[ 1 ] + b[ 1 ] + c[ 1 ] ) / 3 ) ? 1 : 0 );
				if ( n === 4 ) return;
				if ( n > 0 && m >= 1.7 && depth <= 15 && idx.length <= 60000 ) {

					if ( m === ab ) { const q = mid( a, b ); split( a, q, c, depth + 1 ); split( q, b, c, depth + 1 ); }
					else if ( m === bc ) { const q = mid( b, c ); split( a, b, q, depth + 1 ); split( a, q, c, depth + 1 ); }
					else { const q = mid( c, a ); split( a, b, q, depth + 1 ); split( q, b, c, depth + 1 ); }
					return;

				}

			}
			if ( ! X && ( m < e2 || depth > 11 || idx.length > 60000 ) ) {

				if ( upright( a, b, c ) ) {

					if ( m < 0.5 || depth > 22 || idx.length > 60000 ) return;
					if ( m === ab ) { const q = mid( a, b ); split( a, q, c, depth + 1 ); split( q, b, c, depth + 1 ); }
					else if ( m === bc ) { const q = mid( b, c ); split( a, b, q, depth + 1 ); split( a, q, c, depth + 1 ); }
					else { const q = mid( c, a ); split( a, b, q, depth + 1 ); split( q, b, c, depth + 1 ); }
					return;

				}
				if ( side ) { const sa = side( a[ 0 ], a[ 1 ] ), sb = side( b[ 0 ], b[ 1 ] ), sc = side( c[ 0 ], c[ 1 ] ); if ( Math.min( sa, sb, sc ) < 0 && Math.max( sa, sb, sc ) > 0 ) return; }
				if ( wet && wet( ( a[ 0 ] + b[ 0 ] + c[ 0 ] ) / 3, ( a[ 1 ] + b[ 1 ] + c[ 1 ] ) / 3 ) ) return;
				// over a street's cells the surface bends with the street: an edge whose middle lies 4 cm+ off is split there (the neighbour over the same
				// edge finds the same, so no gap opens). Pavement triangles up to 6 m long ran straight from a high street over a yard's lane
				// beside it, 0.15..0.4 m over the lane (949,-866; 1094,503; -953,72; map health, 19 Dec 2026)
				// (each edge is judged by itself, never by its triangle: judged by the triangle the two sides disagreed and the carriageway showed dark cracks)
				if ( street && depth <= 22 && idx.length <= 60000 ) {

					const off = ( p, q, l ) => { if ( l <= 1.4 ) return 0; const m = mid( p, q ); return street( p[ 0 ], p[ 1 ] ) || street( q[ 0 ], q[ 1 ] ) || street( m[ 0 ], m[ 1 ] ) ? Math.abs( level( m ) - ( level( p ) + level( q ) ) / 2 ) : 0; };
					const q1 = off( a, b, ab ), q2 = off( b, c, bc ), q3 = off( c, a, ca ), w = Math.max( q1, q2, q3 );
					if ( w > 0.04 ) {

						if ( w === q1 ) { const q = mid( a, b ); split( a, q, c, depth + 1 ); split( q, b, c, depth + 1 ); }
						else if ( w === q2 ) { const q = mid( b, c ); split( a, b, q, depth + 1 ); split( a, q, c, depth + 1 ); }
						else { const q = mid( c, a ); split( a, b, q, depth + 1 ); split( q, b, c, depth + 1 ); }
						return;

					}

				}
				idx.push( vid( a ), vid( c ), vid( b ) ); return;

			}
			if ( m === ab ) { const q = mid( a, b ); split( a, q, c, depth + 1 ); split( q, b, c, depth + 1 ); }
			else if ( m === bc ) { const q = mid( b, c ); split( a, b, q, depth + 1 ); split( a, q, c, depth + 1 ); }
			else { const q = mid( c, a ); split( a, b, q, depth + 1 ); split( q, b, c, depth + 1 ); }

		};

		// (a sunk garage ramp is cut out of the area exactly along its edge, src/pits.js)
		if ( later && ! side && ! wet ) {

			later.tris = tris.map( t => t.map( i => P[ i ] ) ); later.old = ( a, b, c ) => split( a, b, c, 0 ); later.done = () => { for ( const i of idx ) this.i.push( i ); };
			return;

		}
		let px0 = Infinity, px1 = - Infinity, pz0 = Infinity, pz1 = - Infinity;
		for ( const p of P ) { px0 = Math.min( px0, p[ 0 ] ); px1 = Math.max( px1, p[ 0 ] ); pz0 = Math.min( pz0, p[ 1 ] ); pz1 = Math.max( pz1, p[ 1 ] ); }
		if ( pitNear( px0, px1, pz0, pz1 ) ) { for ( const t of tris ) for ( const c of pitOutside( t.map( i => P[ i ] ) ) ) for ( let k = 2; k < c.length; k ++ ) split( c[ 0 ], c[ k - 1 ], c[ k ], 0 ); }
		else for ( const t of tris ) split( P[ t[ 0 ] ], P[ t[ 1 ] ], P[ t[ 2 ] ], 0 );
		for ( const i of idx ) this.i.push( i );

	}

	// the same area laid on a grid of cells (area-grid.js), in slices of a frame; by a quay or in a rock cutting as polygon() does it
	*polygonOn( flat, lift, grid, side, cut, under, tick ) {

		const q = {};
		this.polygon( flat, lift, side, null, cut, 36, under, null, q );
		if ( ! q.tris ) return;
		let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
		for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
		const T = pitNear( x0, x1, z0, z1 ) ? q.tris.flatMap( t => pitOutside( t ) ).filter( c => c.length > 2 ) : q.tris;
		yield* layOnGrid( this, T, lift, grid, q.old, tick );
		q.done();

	}

	// (24 Dec 2026) Nothing one drives or walks on stands up, nor does paint. Triangles steeper than 31 degrees (a 60 % slope) whose corners lie 0.35 m+ apart in
	// height are taken out of the index: a lane line that ran up an abutment as a white pole, a joint cap or a gap sheet with one corner on the ramp above
	// (scripts/bridges/upright.py counts them). Builder.polygon and layOnGrid split their areas finer first, so those end close to the wall.
	dropUpright() {

		const P = this.p.a, I = this.i.a, n = this.i.length, tg = this.tg; let o = 0, t = 0;
		for ( let k = 0; k + 2 < n; k += 3 ) {

			while ( tg && t < tg.length && tg[ t ][ 0 ] <= k ) tg[ t ++ ][ 0 ] = o;
			const a = I[ k ] * 3, b = I[ k + 1 ] * 3, c = I[ k + 2 ] * 3, ya = P[ a + 1 ], yb = P[ b + 1 ], yc = P[ c + 1 ];
			if ( Math.max( ya, yb, yc ) - Math.min( ya, yb, yc ) >= 0.35 ) {

				const ux = P[ b ] - P[ a ], uy = yb - ya, uz = P[ b + 2 ] - P[ a + 2 ], vx = P[ c ] - P[ a ], vy = yc - ya, vz = P[ c + 2 ] - P[ a + 2 ];
				const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
				if ( ny * ny < 0.735 * ( nx * nx + ny * ny + nz * nz ) ) continue;

			}
			I[ o ] = I[ k ]; I[ o + 1 ] = I[ k + 1 ]; I[ o + 2 ] = I[ k + 2 ]; o += 3;

		}
		while ( tg && t < tg.length ) tg[ t ++ ][ 0 ] = o;
		this.i.length = o;

	}

	// flat: a surface to drive or walk on (flatNormals)
	mesh( mat, order, flat = false ) {

		if ( ! this.i.length ) return null;
		const g = new THREE.BufferGeometry();
		g.setAttribute( 'position', new THREE.BufferAttribute( this.p.done(), 3 ) );
		g.setAttribute( 'uv', new THREE.BufferAttribute( this.uv.done(), 2 ) );
		if ( this.dk ) { const d = this.dk instanceof Float32Array ? this.dk : new Float32Array( this.p.length / 3 ); if ( d !== this.dk ) for ( const k in this.dk ) d[ k ] = this.dk[ k ]; g.setAttribute( 'aDk', new THREE.BufferAttribute( d, 1 ) ); }
		// 16-bit indices where they fit, as three.js picked for the plain array
		g.setIndex( new THREE.BufferAttribute( this.p.length / 3 > 65535 ? this.i.done() : new Uint16Array( this.i.a.subarray( 0, this.i.length ) ), 1 ) );
		if ( flat ) flatNormals( g, this.up ); else vertexNormals( g );
		g.computeBoundingSphere();
		const m = new THREE.Mesh( g, mat );
		m.renderOrder = order;
		if ( this.tg ) m.userData.tg = this.tg; // (__dbg only: which build step laid which triangles, scripts/health/why.py and probes)
		return m;

	}

}

// resample a polyline at ~1 m and return the runs where keep(x, z, s) is true
function runs( pts, keep, step = 1 ) {

	const out = [];
	let cur = null, s = 0;
	for ( let k = 0; k + 1 < pts.length; k ++ ) {

		const [ ax, az ] = pts[ k ], [ bx, bz ] = pts[ k + 1 ];
		const len = Math.hypot( bx - ax, bz - az );
		const m = Math.max( 1, Math.ceil( len / step ) );
		for ( let i = ( k === 0 ? 0 : 1 ); i <= m; i ++ ) {

			const t = i / m, x = ax + ( bx - ax ) * t, z = az + ( bz - az ) * t;
			const ss = s + len * t;
			const sw = pts[ k ].s === undefined ? ss : pts[ k ].s + ( pts[ k + 1 ].s - pts[ k ].s ) * t; // distance along the whole way
			if ( keep( x, z, sw, ( bx - ax ) / ( len || 1 ), ( bz - az ) / ( len || 1 ) ) ) {

				if ( ! cur ) { cur = []; out.push( cur ); }
				const q = pts[ k ].length > 2 ? [ x, z, pts[ k ][ 2 ] + ( pts[ k + 1 ][ 2 ] - pts[ k ][ 2 ] ) * t ] : [ x, z ];
				q.s = sw;
				cur.push( q );

			} else cur = null;

		}

		s += len;

	}

	return out.filter( r => r.length > 1 );

}

// ---------- lanes, tapers and paint ----------
// A street piece carries (index 11): whether it is painted, where the piece starts along its way, the way's length,
// and for each end of the way a taper: its length, the width of the neighbouring way, that way's lanes.
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * ( 3 - 2 * t );
// width of the way at distance s from its start, or null when it is the same all along
// A street on an embankment that the base map widened over a street beside it on the ground (Kaardipatrull mxn6ui89,
// Haabersti, 14 Dec 2026): the city's base map is flat, so the carriageway polygon under Paldiski mnt's viaduct ramp held the
// ramp and the ground street 1140 beside it in one, prepare-extra moved the ramp's axis 4 m onto the ground street and made it
// 18.6 m wide, and its retaining wall stood across the ground street's lanes. The 1 m lidar has the ramp's top 10 m wide,
// starting 1 m from the old axis. Test: a ground car road whose band holds another ground car road 1.5 m or more below it for 3
// points or more (the whole map has this one case). The ramp is narrowed to 10 m (lanes kept) and moved off the low street so
// its near edge keeps 1.2 m from that street's edge, easing in over 20 m from an end that meets another piece (the deck); its
// retaining walls move with it to its new edges.
// a way with a point within 50 m of a port's flat quays (the flat zone of harbour.json)
function nearFlat( W, f ) {

	for ( let k = 0; k < f.length; k += 2 ) for ( const r of [ 0, 25, 50 ] ) for ( let a = 0; a < ( r ? 8 : 1 ); a ++ )
		if ( W.harbourFlat( f[ k ] + r * Math.cos( a * Math.PI / 4 ), f[ k + 1 ] + r * Math.sin( a * Math.PI / 4 ) ) ) return true;
	return false;

}

// in a port: inside a harbour zone's box, and at Muuga (whose box also holds villages, woods and the railway viaducts' ramps)
// only within 50 m of the flat quays (map health find 12950,-5559, 18 Dec 2026)
// (Kopli's and Paldiski's zones, 22 Dec 2026, x < 0: their boxes hold the klint and half a town besides the port, so like Muuga's they are a port only by
// the flat quays. With the whole box a port a retaining wall on Kopli's bank was dropped and its street stepped 0.56 m: -4536,-2661, map health lanes)
const inPort = ( W, x, z ) => W.harbourWater( x, z ) !== null && ( ( x > 0 && x < 10000 ) || nearFlat( W, [ x, z ] ) );

// Pedestrian streets (Kaardipatrull, 15 Dec 2026, marks mxmdy6jx Pikk jalg, mxmdxdnu its gate passage): a footway piece
// 3.5 m wide or more (OSM pedestrian streets; park paths are 2.4 m) has no heights of its own, so it lay on the smoothed
// terrain, which beside a wall or a steep bank tips it sideways: Pikk jalg tilted 1..3 m across its 4 m (1 m lidar: level
// within 0.2 m) and in the gate passage stood 2 m over the real street, into the passage's ceiling. Such a piece gets a level
// profile: at each 2 m along it the lowest of the walled ground ( smoothAt + TC ) across its width, smoothed along, its ends
// eased over 30 m to a street already laid there; written only into cells no other street holds (LV[ 0 ]), so the ground
// takes its shape like a street's and the car stands on it. Car streets, decks and park paths are not touched.
const PED_W = 3.5, EASE = 30, HUMP = 15, GRADE = 0.14;
function pedLevels( d, LV, level, cell, ox, oz, N, W, TC ) {

	let FW = null, FD = null;
	// pieces of one street meeting end to end (and no third one there) are one chain, so the profile runs on across the joints
	const ped = ( d.w || [] ).filter( w => w[ 0 ] === 4 && w[ 4 ] === 0 && ! w[ 9 ] && ! w[ 10 ] && w[ 1 ] >= PED_W );
	if ( ! ped.length ) return;
	const key = ( x, z ) => Math.round( x * 2 ) + ',' + Math.round( z * 2 ), ends = new Map();
	for ( const w of ped ) { const f = w[ 7 ]; for ( const e of [ 0, f.length - 2 ] ) { const k = key( f[ e ], f[ e + 1 ] ); ends.set( k, ( ends.get( k ) || [] ).concat( [ w ] ) ); } }
	const used = new Set(), chains = [];
	for ( const w0 of ped ) {

		if ( used.has( w0 ) ) continue;
		used.add( w0 );
		let pts = Array.from( w0[ 7 ] ), wd = w0[ 1 ];
		for ( const back of [ false, true ] ) for ( ;; ) {

			const ex = back ? pts[ 0 ] : pts[ pts.length - 2 ], ez = back ? pts[ 1 ] : pts[ pts.length - 1 ];
			const at = ends.get( key( ex, ez ) ) || [], nx = at.filter( w => ! used.has( w ) );
			if ( at.length !== 2 || nx.length !== 1 ) break;
			const w = nx[ 0 ], f = Array.from( w[ 7 ] );
			used.add( w ); wd = Math.min( wd, w[ 1 ] );
			const fw = key( f[ 0 ], f[ 1 ] ) === key( ex, ez ) ? f : ( () => { const r = []; for ( let k = f.length - 2; k >= 0; k -= 2 ) r.push( f[ k ], f[ k + 1 ] ); return r; } )();
			if ( back ) { const r = []; for ( let k = fw.length - 2; k >= 2; k -= 2 ) r.push( fw[ k ], fw[ k + 1 ] ); pts = r.concat( pts ); } else pts = pts.concat( fw.slice( 2 ) );

		}
		chains.push( [ pts, wd ] );

	}

	for ( const [ f, wd ] of chains ) {

		const half = wd / 2, P = [];
		for ( let k = 0; k + 3 < f.length; k += 2 ) {

			const ax = f[ k ], az = f[ k + 1 ], bx = f[ k + 2 ], bz = f[ k + 3 ], L = Math.hypot( bx - ax, bz - az );
			if ( L < 1e-3 ) continue;
			const nx = - ( bz - az ) / L, nz = ( bx - ax ) / L, n = Math.max( 1, Math.ceil( L / 2 ) );
			for ( let q = 0; q < n; q ++ ) P.push( ax + ( bx - ax ) * q / n, az + ( bz - az ) * q / n, nx, nz );
			if ( k + 4 >= f.length - 1 ) P.push( bx, bz, nx, nz );

		}

		const n = P.length / 4;
		if ( n < 2 ) continue;
		// the piece must touch this chunk
		let inside = false;
		for ( let q = 0; q < n && ! inside; q ++ ) { const [ i, j ] = cell( P[ q * 4 ], P[ q * 4 + 1 ] ); inside = i > - half && i < N + half && j > - half && j < N + half; }
		if ( ! inside ) continue;
		const at = ( x, z ) => { const [ i, j ] = cell( x, z ), ii = Math.floor( i ), jj = Math.floor( j ); return W.smoothAt( x, z ) + ( TC && ii >= 0 && ii < N && jj >= 0 && jj < N ? TC[ jj * N + ii ] : 0 ); };
		let Y = new Float32Array( n );
		for ( let q = 0; q < n; q ++ ) {

			const x = P[ q * 4 ], z = P[ q * 4 + 1 ], nx = P[ q * 4 + 2 ], nz = P[ q * 4 + 3 ];
			let m = Infinity;
			for ( const o of [ - 1, - 0.5, 0, 0.5, 1 ] ) m = Math.min( m, at( x + nx * o * half, z + nz * o * half ) );
			Y[ q ] = m;

		}

		// smoothed along (2 passes over 5 points: about 8 m)
		for ( let pass = 0; pass < 2; pass ++ ) {

			const S = new Float32Array( n );
			for ( let q = 0; q < n; q ++ ) { let s = 0, c = 0; for ( let r = - 2; r <= 2; r ++ ) { const t = q + r; if ( t >= 0 && t < n ) { s += Y[ t ]; c ++; } } S[ q ] = s / c; }
			Y = S;

		}

		// humps the smoothing of a wall or bank beside the street pushed up are cut: the profile is not above any chord over
		// 15 m either side (a street has no lumps; a real crest loses a few centimetres)
		{

			const S = Y.slice(), K = Math.round( HUMP / 2 );
			for ( let q = 1; q + 1 < n; q ++ ) for ( let a = Math.max( 0, q - K ); a < q; a ++ ) for ( let b = q + 1; b <= Math.min( n - 1, q + K ); b ++ ) {

				const y = Y[ a ] + ( Y[ b ] - Y[ a ] ) * ( q - a ) / ( b - a );
				if ( y < S[ q ] ) S[ q ] = y;

			}
			Y = S;

		}

		// the ends meet a street already in the raster: from where the piece leaves that street's cells it is eased onto the
		// street's height there over 30 m
		const G0 = LV[ 0 ];
		if ( G0 ) for ( const e of [ 0, n - 1 ] ) {

			const step = e ? - 1 : 1, gv = q => { const [ i, j ] = cell( P[ q * 4 ], P[ q * 4 + 1 ] ), ii = Math.floor( i ), jj = Math.floor( j ); if ( ii < 0 || ii >= N || jj < 0 || jj >= N ) return NaN; const k = jj * N + ii; return FW && FW[ k ] ? NaN : G0[ k ]; };
			let last = - 1, v = NaN;
			for ( let q = e; q >= 0 && q < n; q += step ) { const y = gv( q ); if ( y !== y ) break; last = q; v = y; }
			if ( last < 0 || Math.abs( v - Y[ last ] ) > 5 ) continue;
			const dv = v - Y[ last ];
			let s = 0;
			for ( let q = last; q >= 0 && q < n; q += step ) {

				if ( q !== last ) s += Math.hypot( P[ q * 4 ] - P[ ( q - step ) * 4 ], P[ q * 4 + 1 ] - P[ ( q - step ) * 4 + 1 ] );
				if ( s >= EASE ) break;
				Y[ q ] += dv * ( 1 - s / EASE );
				// (no steeper than GRADE away from the street: the smoothed bank beside a street's mouth is not its slope)
				if ( q !== last ) { const p = Y[ q - step ], ds = Math.hypot( P[ q * 4 ] - P[ ( q - step ) * 4 ], P[ q * 4 + 1 ] - P[ ( q - step ) * 4 + 1 ] ) * GRADE; Y[ q ] = Math.max( p - ds, Math.min( p + ds, Y[ q ] ) ); }

			}

		}

		const V = level( 0 );
		if ( ! FW ) { FW = new Uint8Array( N * N ); FD = new Float32Array( N * N ); }
		for ( let q = 0; q + 1 < n; q ++ ) {

			const [ ai, aj ] = cell( P[ q * 4 ], P[ q * 4 + 1 ] ), [ bi, bj ] = cell( P[ q * 4 + 4 ], P[ q * 4 + 5 ] );
			const i0 = Math.max( 0, Math.floor( Math.min( ai, bi ) - half ) ), i1 = Math.min( N - 1, Math.ceil( Math.max( ai, bi ) + half ) );
			const j0 = Math.max( 0, Math.floor( Math.min( aj, bj ) - half ) ), j1 = Math.min( N - 1, Math.ceil( Math.max( aj, bj ) + half ) );
			const dx = bi - ai, dy = bj - aj, l2 = dx * dx + dy * dy || 1;
			for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

				const px = i + 0.5, py = j + 0.5, t = Math.max( 0, Math.min( 1, ( ( px - ai ) * dx + ( py - aj ) * dy ) / l2 ) );
				const ex = ai + dx * t - px, ey = aj + dy * t - py;
				const e2 = ex * ex + ey * ey;
				if ( e2 > half * half ) continue;
				const k = j * N + i;
				if ( V[ k ] === V[ k ] && ( ! FW[ k ] || e2 >= FD[ k ] ) ) continue; // another street's cell, or nearer another pedestrian street's axis
				V[ k ] = Y[ q ] + ( Y[ q + 1 ] - Y[ q ] ) * t; FW[ k ] = 1; FD[ k ] = e2;

			}

		}

	}

}

function rampOffGround( d ) {

	const W = d.w, NEW = 10;
	for ( const w of W ) {

		if ( w[ 0 ] > 2 || w[ 4 ] !== 0 || ! Array.isArray( w[ 9 ] ) || w[ 1 ] / 2 < 6 ) continue;
		const f = w[ 7 ], ys = w[ 9 ], hw = w[ 1 ] / 2, n = f.length / 2;
		if ( n < 3 ) continue;
		// per point: the unit normal (right of the way's direction) and the distance along it
		const NX = [], NZ = [], S = [ 0 ];
		for ( let i = 0; i < n; i ++ ) {

			const a = Math.max( 0, i - 1 ), b = Math.min( n - 1, i + 1 ), dx = f[ b * 2 ] - f[ a * 2 ], dz = f[ b * 2 + 1 ] - f[ a * 2 + 1 ], l = Math.hypot( dx, dz ) || 1;
			NX.push( dz / l ); NZ.push( - dx / l );
			if ( i ) S.push( S[ i - 1 ] + Math.hypot( f[ i * 2 ] - f[ i * 2 - 2 ], f[ i * 2 + 1 ] - f[ i * 2 - 1 ] ) );

		}
		const near = ( px, pz ) => { let bi = 0, bd = 1e9; for ( let i = 0; i < n; i ++ ) { const e = Math.hypot( px - f[ i * 2 ], pz - f[ i * 2 + 1 ] ); if ( e < bd ) { bd = e; bi = i; } } return bi; };
		let side = 0, lims = [];
		for ( const o of W ) {

			if ( o === w || o[ 12 ] === w[ 12 ] || o[ 0 ] > 2 || o[ 4 ] !== 0 || ! Array.isArray( o[ 9 ] ) ) continue;
			const g = o[ 7 ], oh = o[ 1 ] / 2, L = [];
			let run = 0, best = 0, sd = 0;
			for ( let k = 0; k < g.length; k += 2 ) {

				const i = near( g[ k ], g[ k + 1 ] ), off = ( g[ k ] - f[ i * 2 ] ) * NX[ i ] + ( g[ k + 1 ] - f[ i * 2 + 1 ] ) * NZ[ i ];
				const along = Math.abs( ( g[ k ] - f[ i * 2 ] ) * NZ[ i ] - ( g[ k + 1 ] - f[ i * 2 + 1 ] ) * NX[ i ] );
				if ( Math.abs( off ) < hw - 0.5 && along < 8 && ys[ i ] - o[ 9 ][ k / 2 ] > 1.5 ) { run ++; best = Math.max( best, run ); sd += Math.sign( off ); L.push( Math.abs( off ) - oh - 1.2 ); } else run = 0;

			}
			if ( best >= 3 ) { side = Math.sign( sd ); lims = lims.concat( L ); }

		}
		if ( ! side || ! lims.length ) continue;
		lims.sort( ( a, b ) => a - b );
		const lim = lims[ Math.floor( lims.length / 2 ) ], nh = Math.min( NEW / 2, hw );
		// move the centre away from the low street (- side) so that the near edge lies at lim from the old axis
		const shift = Math.max( 0, Math.min( hw - nh, nh - lim ) );
		if ( shift < 0.5 ) continue;
		// an end that meets another piece (a deck, the next street) keeps its place and the shift eases in over 20 m
		const joined = i => W.some( o => o !== w && o[ 0 ] <= 3 && [ 0, o[ 7 ].length - 2 ].some( k => Math.hypot( o[ 7 ][ k ] - f[ i * 2 ], o[ 7 ][ k + 1 ] - f[ i * 2 + 1 ] ) < 1 ) );
		const j0 = joined( 0 ), j1 = joined( n - 1 ), T = 20, L = S[ n - 1 ];
		const sh = i => { let e = 1; if ( j0 ) e = Math.min( e, S[ i ] / T ); if ( j1 ) e = Math.min( e, ( L - S[ i ] ) / T ); e = Math.max( 0, Math.min( 1, e ) ); return - side * shift * e * e * ( 3 - 2 * e ); };
		const old = f.slice();
		for ( let i = 0; i < n; i ++ ) { const q = sh( i ); f[ i * 2 ] += NX[ i ] * q; f[ i * 2 + 1 ] += NZ[ i ] * q; }
		w[ 1 ] = nh * 2;
		if ( w[ 11 ] ) { const X = w[ 11 ]; if ( X[ 4 ] > w[ 1 ] ) X[ 4 ] = w[ 1 ]; if ( X[ 8 ] > w[ 1 ] ) X[ 8 ] = w[ 1 ]; }
		// its retaining walls: a wall point within the old half width + 1.5 m and lying along it goes to the new edge on its side
		if ( d.rw ) for ( let k = 0; k < d.rw.length; k += 8 ) for ( const e of [ 0, 3 ] ) {

			const px = d.rw[ k + e ], pz = d.rw[ k + e + 1 ];
			let bi = 0, bd = 1e9;
			for ( let i = 0; i < n; i ++ ) { const q = Math.hypot( px - old[ i * 2 ], pz - old[ i * 2 + 1 ] ); if ( q < bd ) { bd = q; bi = i; } }
			const off = ( px - old[ bi * 2 ] ) * NX[ bi ] + ( pz - old[ bi * 2 + 1 ] ) * NZ[ bi ], along = Math.abs( ( px - old[ bi * 2 ] ) * NZ[ bi ] - ( pz - old[ bi * 2 + 1 ] ) * NX[ bi ] );
			if ( Math.abs( off ) > hw + 1.5 || along > 6 ) continue;
			const ea = Math.abs( sh( bi ) ) / shift, target = sh( bi ) + Math.sign( off || 1 ) * ( Math.abs( off ) + ( nh + 0.2 - Math.abs( off ) ) * ea ), dm = target - off;
			d.rw[ k + e ] += NX[ bi ] * dm; d.rw[ k + e + 1 ] += NZ[ bi ] * dm;

		}

	}

}

// A retaining wall with a hole in it (Kaardipatrull mxn6or74, Ülemiste, 1859, 1626): prepare-extra left an 8 m gap in the
// cutting wall where a ramp piece starts beside it, so the 33 m ground came down through the gap into the 26 m street as a
// grey pyramid. Where one wall segment ends and the next one goes on along the same line within 14 m (same side, top
// within 1.5 m, both ends at least 1.5 m from the top: a real wall), and no way passes through the gap, the gap is walled.
// A whole-map scan of the chunk files found 4 such gaps (Ülemiste x2, 1532, 1895; 2677, 1369).
function closeWallGaps( d ) {

	const R = d.rw, n = R.length / 8, add = [];
	const starts = new Set();
	for ( let s = 0; s < n; s ++ ) starts.add( Math.round( R[ s * 8 ] * 10 ) + ',' + Math.round( R[ s * 8 + 1 ] * 10 ) );
	const cross = ( ax, az, bx, bz, cx, cz, ex, ez ) => { const o = ( px, pz, qx, qz, rx, rz ) => ( rx - px ) * ( qz - pz ) - ( rz - pz ) * ( qx - px ); return o( cx, cz, ex, ez, ax, az ) * o( cx, cz, ex, ez, bx, bz ) < 0 && o( ax, az, bx, bz, cx, cz ) * o( ax, az, bx, bz, ex, ez ) < 0; };
	const cos25 = Math.cos( 25 * Math.PI / 180 );
	for ( let s = 0; s < n; s ++ ) {

		const a = s * 8, bx = R[ a + 3 ], bz = R[ a + 4 ];
		if ( starts.has( Math.round( bx * 10 ) + ',' + Math.round( bz * 10 ) ) || Math.abs( R[ a + 5 ] - R[ a + 6 ] ) < 1.5 ) continue;
		const l = Math.hypot( bx - R[ a ], bz - R[ a + 1 ] ) || 1, ux = ( bx - R[ a ] ) / l, uz = ( bz - R[ a + 1 ] ) / l;
		let best = - 1, bg = 14;
		for ( let t = 0; t < n; t ++ ) {

			const b = t * 8, g = Math.hypot( R[ b ] - bx, R[ b + 1 ] - bz );
			if ( t === s || g <= 1 || g >= bg ) continue;
			if ( Math.abs( R[ b + 6 ] - R[ a + 6 ] ) > 1.5 || ( R[ b + 7 ] > 0 ) !== ( R[ a + 7 ] > 0 ) || Math.abs( R[ b + 2 ] - R[ b + 6 ] ) < 1.5 ) continue;
			const vl = Math.hypot( R[ b + 3 ] - R[ b ], R[ b + 4 ] - R[ b + 1 ] ) || 1;
			if ( ( ux * ( R[ b + 3 ] - R[ b ] ) + uz * ( R[ b + 4 ] - R[ b + 1 ] ) ) / vl < cos25 ) continue;
			if ( ( ux * ( R[ b ] - bx ) + uz * ( R[ b + 1 ] - bz ) ) / g < cos25 ) continue;
			best = t; bg = g;

		}
		if ( best < 0 ) continue;
		const b = best * 8, tx = R[ b ], tz = R[ b + 1 ];
		let through = false;
		for ( const w of d.w || [] ) { const P = w[ 7 ]; for ( let i = 0; i + 3 < P.length && ! through; i += 2 ) through = cross( bx, bz, tx, tz, P[ i ], P[ i + 1 ], P[ i + 2 ], P[ i + 3 ] ); if ( through ) break; }
		if ( ! through ) add.push( bx, bz, R[ a + 5 ], tx, tz, R[ b + 2 ], ( R[ a + 6 ] + R[ b + 6 ] ) / 2, R[ a + 7 ] );

	}
	if ( add.length ) d.rw = R.concat( add );

}


// the points of a piece with their height and distance along the way (p.s); finer inside a taper so it curves
// pavements stand this much over the street (Martin, 2.12.2026: a low kerb, felt but no fall)
export const RAISE = 0.045;
const PM = 24; // margin of the drawn-surface raster round a chunk, in 0.5 m sub-cells (12 m)
// per 1 m cell of a chunk the lowest of its four drawn sub-cells in c.upY (all four drawn), else NaN: ground-dip.js keeps the ground mesh under the laid surfaces too
function laidTops( T, N ) {

	if ( ! T ) return null;
	const G = 2 * N + 2 * PM, A = new Float32Array( N * N ).fill( NaN );
	for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) {

		const e = ( 2 * j + PM ) * G + 2 * i + PM, y = Math.min( T[ e ], T[ e + 1 ], T[ e + G ], T[ e + G + 1 ] );
		if ( y === y ) A[ j * N + i ] = y;

	}
	return A;

}

// the ground class map of a chunk: a base64 PNG (RGB, north row first, 0.5 m cells) -> main class per cell (south row first), plus the RGBA pixels
async function decodeClass( b64 ) {

	try {

		const bin = Uint8Array.from( atob( b64 ), ch => ch.charCodeAt( 0 ) );
		const bmp = await createImageBitmap( new Blob( [ bin ], { type: 'image/png' } ), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' } );
		const S = bmp.width;
		const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas( S, S ) : Object.assign( document.createElement( 'canvas' ), { width: S, height: S } );
		const x = cv.getContext( '2d', { willReadFrequently: true } );
		x.drawImage( bmp, 0, 0 );
		const px = x.getImageData( 0, 0, S, S ).data, out = new Uint8Array( S * S );
		out.size = S;
		for ( let k = 0; k < out.length; k ++ ) out[ k ] = px[ k * 4 ];
		out.rgba = new Uint8Array( px.buffer ); // R main class, G other class, B the main one's share: the shader's edges
		bmp.close && bmp.close();
		return out;

	} catch ( e ) { return null; }

}

function roadPoints( w ) {

	const flat = w[ 7 ], ys = w[ 9 ], X = w[ 11 ], pts = [];
	let s = X ? X[ 1 ] : 0;
	const L = X ? X[ 2 ] : 0, T0 = X ? X[ 3 ] : 0, T1 = X ? X[ 7 ] : 0;
	for ( let k = 0, q = 0; k < flat.length; k += 2, q ++ ) {

		const p = ys ? [ flat[ k ], flat[ k + 1 ], ys[ q ] ] : [ flat[ k ], flat[ k + 1 ] ];
		if ( k > 0 ) {

			const a = pts[ pts.length - 1 ], len = Math.hypot( p[ 0 ] - a[ 0 ], p[ 1 ] - a[ 1 ] );
			if ( ( T0 && a.s < T0 || T1 && s + len > L - T1 ) && len > 3 ) {

				const m = Math.ceil( len / 2.7 );
				for ( let i = 1; i < m; i ++ ) { const t = i / m, c = a.map( ( v, j ) => v + ( p[ j ] - v ) * t ); c.s = a.s + len * t; pts.push( c ); }

			}

			s += len;

		}

		p.s = s;
		pts.push( p );

	}

	return pts;

}

// painted lines of a carriageway: offsets from the centre line (left of the way direction positive).
// t: 0 lane line, 1 dashed centre line, 2 solid centre line, 3 double solid; d: which direction of travel a lane line belongs to
// OSM's lane tags of the pieces of one street disagree (3, 2, 3, 4 lanes within 150 m, forward lanes 3 then 2 then 2 then 1).
// The base map's measured carriageway width is the truth the player sees, so a two-way road's lane count follows the width
// (about 3.5 m a lane); an odd count puts the extra lane on the side OSM gives more lanes to (a turn pocket).
export function lanesByWidth( W, n, f, oneway ) {

	if ( oneway || W < 9 || n < 2 ) return [ n, f ];
	const m = Math.max( 2, Math.round( W / 3.5 ) );
	const fw = f > 0 ? f : Math.floor( n / 2 ), bw = n - fw;
	const g = m % 2 ? ( fw >= bw ? ( m + 1 ) / 2 : ( m - 1 ) / 2 ) : m / 2;
	return [ m, g ];

}

function laneLines( n, oneway, f, W ) {

	// A lane is at most about 3.6 m: where the base map's carriageway is much wider than the mapped lanes need (bus bays,
	// parking along the kerb, turn pockets), the lanes keep their width from the centre line out and the spare room is
	// left unpainted at the kerb (Peterburi tee: 2 lanes on 19 m were painted as two 9.5 m lanes).
	const out = [], lw = laneW( W, n ), hw = W / 2;
	if ( oneway ) { for ( let k = 1; k < n; k ++ ) out.push( { o: hw - lw * k, t: 0, d: 1 } ); return out; }
	let mid = 0;
	if ( f > 0 && f < n ) {

		// forward lanes are on the right (right-hand traffic)
		mid = - hw + W / n * f;
		for ( let k = 1; k < f; k ++ ) out.push( { o: mid - lw * k, t: 0, d: 1 } );
		for ( let k = 1; k < n - f; k ++ ) out.push( { o: mid + lw * k, t: 0, d: - 1 } );

	} else {

		const per = Math.max( 1, Math.floor( n / 2 ) ), lh = laneW( hw, per );
		for ( let k = 1; k < per; k ++ ) out.push( { o: - lh * k, t: 0, d: 1 }, { o: lh * k, t: 0, d: - 1 } );

	}

	out.push( { o: mid, t: n >= 4 ? 3 : n === 3 ? 2 : 1, d: 0 } );
	return out;

}

// lane width: the carriageway shared out, but no lane wider than 3.6 m once the share is clearly too wide
export function laneW( W, n ) { const l = W / Math.max( 1, n ); return l > 3.9 ? 3.6 : l; }

function joinLines( own, nb, e ) {

	const key = e ? 'm1' : 'm0';
	const cd = own.find( l => l.t ), nd = nb.find( l => l.t );
	if ( cd && nd ) cd[ key ] = nd.o;
	for ( const l of nb ) {

		if ( l.t ) continue;
		let best = null;
		for ( const o of own ) if ( ! o.t && o.d === l.d && o[ key ] === undefined && ( ! best || Math.abs( o.o - l.o ) < Math.abs( best.o - l.o ) ) ) best = o;
		if ( best && Math.abs( best.o - l.o ) < 3.5 ) best[ key ] = l.o;

	}

}

// Islands the base map raised that are only paint on the road (road-classes.md, "Islands the map raised", 24 Dec 2026; scripts/islands/find.py
// reads the photo): one point inside each piece, by 250 m cell. The piece and its kerb are not drawn; plan-paint.py hatches the place.
const ISL_OFF = new Map();
for ( let k = 0; k < ISLANDS_OFF.p.length; k += 2 ) { const q = Math.floor( ISLANDS_OFF.p[ k ] / 250 ) + ',' + Math.floor( ISLANDS_OFF.p[ k + 1 ] / 250 ); ( ISL_OFF.get( q ) || ISL_OFF.set( q, [] ).get( q ) ).push( ISLANDS_OFF.p[ k ], ISLANDS_OFF.p[ k + 1 ] ); }
const islOff = ( ax, az, bx, bz, cx, cz ) => {

	const q0 = Math.floor( Math.min( ax, bx, cx ) / 250 ), q1 = Math.floor( Math.max( ax, bx, cx ) / 250 ), r0 = Math.floor( Math.min( az, bz, cz ) / 250 ), r1 = Math.floor( Math.max( az, bz, cz ) / 250 );
	for ( let q = q0; q <= q1; q ++ ) for ( let r = r0; r <= r1; r ++ ) {

		const L = ISL_OFF.get( q + ',' + r );
		if ( L ) for ( let k = 0; k < L.length; k += 2 ) {

			const px = L[ k ], pz = L[ k + 1 ], d1 = ( px - bx ) * ( az - bz ) - ( ax - bx ) * ( pz - bz ), d2 = ( px - cx ) * ( bz - cz ) - ( bx - cx ) * ( pz - cz ), d3 = ( px - ax ) * ( cz - az ) - ( cx - ax ) * ( pz - az );
			if ( ! ( ( d1 < 0 || d2 < 0 || d3 < 0 ) && ( d1 > 0 || d2 > 0 || d3 > 0 ) ) ) return true;

		}

	}
	return false;

};

// a paved area of the map (OSM's traffic island, types 1 and 2) with a listed island's point in it: the same island again, not drawn either
const islArea = flat => {

	let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
	for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
	if ( x1 - x0 > 120 || z1 - z0 > 120 ) return false; // (a square or a yard is no island)
	for ( let q = Math.floor( x0 / 250 ); q <= Math.floor( x1 / 250 ); q ++ ) for ( let r = Math.floor( z0 / 250 ); r <= Math.floor( z1 / 250 ); r ++ ) {

		const L = ISL_OFF.get( q + ',' + r );
		if ( L ) for ( let k = 0; k < L.length; k += 2 ) {

			const px = L[ k ], pz = L[ k + 1 ]; let ins = false;
			for ( let i = 0, j = flat.length - 2; i < flat.length; j = i, i += 2 ) if ( ( flat[ i + 1 ] > pz ) !== ( flat[ j + 1 ] > pz ) && px < ( flat[ j ] - flat[ i ] ) * ( pz - flat[ i + 1 ] ) / ( flat[ j + 1 ] - flat[ i + 1 ] ) + flat[ i ] ) ins = ! ins;
			if ( ins ) return true;

		}

	}
	return false;

};
// the triangles of a chunk's raised pavements that belong to a listed island (pieces as the pavements are built: joined by their corners)
const ISL_TRIS = new WeakMap();
const islTris = d => {

	const SW = d && d.sw;
	if ( ! SW || ! SW.v || ! ISL_OFF.size ) return null;
	if ( ISL_TRIS.has( SW ) ) return ISL_TRIS.get( SW );
	const V = SW.v, I = SW.i, hit = [];
	for ( let k = 0; k < I.length; k += 3 ) { const a = I[ k ], b = I[ k + 1 ], q = I[ k + 2 ]; if ( islOff( V[ a * 2 ], V[ a * 2 + 1 ], V[ b * 2 ], V[ b * 2 + 1 ], V[ q * 2 ], V[ q * 2 + 1 ] ) ) hit.push( a ); }
	let T = null;
	if ( hit.length ) {

		const up = new Int32Array( V.length / 2 ).map( ( _, k ) => k ), find = k => { while ( up[ k ] !== k ) k = up[ k ] = up[ up[ k ] ]; return k; };
		for ( let k = 0; k < I.length; k += 3 ) { const a = find( I[ k ] ); up[ find( I[ k + 1 ] ) ] = a; up[ find( I[ k + 2 ] ) ] = a; }
		const G = new Set( hit.map( find ) ); T = [];
		for ( let k = 0; k < I.length; k += 3 ) if ( G.has( find( I[ k ] ) ) ) T.push( V[ I[ k ] * 2 ], V[ I[ k ] * 2 + 1 ], V[ I[ k + 1 ] * 2 ], V[ I[ k + 1 ] * 2 + 1 ], V[ I[ k + 2 ] * 2 ], V[ I[ k + 2 ] * 2 + 1 ] );

	}
	ISL_TRIS.set( SW, T );
	return T;

};

// lane arrows: flat shapes in metres, u along the lane and v to the left. m: 1 left, 2 straight on, 4 right
function arrowShape( m ) {

	const P = [], through = m & 2, top = through ? 0.8 : 1.05;
	P.push( [ [ - 2.2, - 0.075 ], [ top, - 0.075 ], [ top, 0.075 ], [ - 2.2, 0.075 ] ] );
	if ( through ) P.push( [ [ 0.8, - 0.36 ], [ 2.4, 0 ], [ 0.8, 0.36 ] ] );
	const branch = sg => { const u = through ? - 0.6 : 0.9; P.push( [ [ u - 0.15, 0 ], [ u + 0.15, 0 ], [ u + 0.15, 0.45 * sg ], [ u - 0.15, 0.45 * sg ] ], [ [ u - 0.55, 0.45 * sg ], [ u + 0.55, 0.45 * sg ], [ u, 1.15 * sg ] ] ); };
	if ( m & 1 ) branch( 1 );
	if ( m & 4 ) branch( - 1 );
	return P;

}

export const SEA_LEVEL = 0.0;
const WATER_GEO = new THREE.PlaneGeometry( 250, 250, 1, 1 ).rotateX( - Math.PI / 2 );
// water: dark green-blue, glossy, with small moving ripples; the mask texture cuts out the shore
function waterMaterial( mask, time, env ) {

	const m = new THREE.MeshStandardMaterial( { color: 0x23424c, roughness: 0.06, metalness: 0.1, transparent: true, opacity: mask ? 0.88 : 0.94, alphaMap: mask || null, alphaTest: mask ? 0.5 : 0, envMap: env || null, envMapIntensity: 0.9, depthWrite: true } );
	m.onBeforeCompile = s => {

		s.uniforms.uTime = time;
		s.vertexShader = s.vertexShader.replace( '#include <common>', '#include <common>\nvarying vec3 vWp;' ).replace( '#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;' );
		s.fragmentShader = s.fragmentShader
			.replace( '#include <common>', '#include <common>\nvarying vec3 vWp;\nuniform float uTime;' )
			.replace( '#include <normal_fragment_begin>', `#include <normal_fragment_begin>
				vec2 q = vWp.xz;
				float a = sin( q.x * 0.71 + q.y * 0.23 + uTime * 1.3 ) + sin( q.y * 1.13 - q.x * 0.31 - uTime * 1.1 ) + 0.5 * sin( q.x * 2.37 + q.y * 1.61 + uTime * 2.1 ) + 0.3 * sin( q.x * 4.1 - q.y * 3.3 - uTime * 2.9 );
				float b = cos( q.x * 1.07 - q.y * 0.37 - uTime * 1.2 ) + cos( q.y * 0.83 + q.x * 0.41 + uTime * 1.4 ) + 0.5 * cos( q.x * 1.9 - q.y * 2.6 + uTime * 1.9 ) + 0.3 * cos( q.y * 4.3 + q.x * 2.9 + uTime * 3.1 );
				float fade = 1.0 / ( 1.0 + length( vViewPosition ) * 0.02 ); // calmer far away, no moire
				normal = normalize( normal + ( viewMatrix * vec4( a * 0.018 * fade, 0.0, b * 0.018 * fade, 0.0 ) ).xyz );` );

	};

	return m;

}
const DIM = 0.13;
// Wheel tracks (visual target, 11 Dec 2026): a soft dark film where the tyres run, 0.95 m either side of every painted lane line.
// Not the old wear bands (5 Dec: they ended square with each dash and read as dark rectangles): this one runs on under the gaps
// of a dashed line, is a bell across (uv.y -1..1), fades in and out over 15 m at a line's real ends (uv.x 0..1; a chunk edge is
// no end) and wanders a little in strength along the road.
function wearMat() {

	const m = new THREE.MeshBasicMaterial( { color: 0x0b0b0a, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 0.8, polygonOffsetUnits: - 6 } );
	m.onBeforeCompile = sh => {

		// (12 Dec 2026) where the tyres run the asphalt is polished: at a shallow angle the film mirrors the sky instead of
		// darkening (vWg: the grazing share, worked out per vertex; off with the sheen, uFx.x = 0)
		sh.uniforms.uFx = FX.v; sh.uniforms.uFxSky = FX.sky;
		sh.vertexShader = sh.vertexShader
			.replace( '#include <common>', '#include <common>\nvarying vec2 vWr; varying vec2 vWp; varying float vWg;' )
			.replace( '#include <begin_vertex>', '#include <begin_vertex>\nvWr = uv; vec3 wW = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vWp = wW.xz; vWg = pow( 1.0 - clamp( normalize( cameraPosition - wW ).y, 0.0, 1.0 ), 4.0 );' );
		sh.fragmentShader = sh.fragmentShader
			.replace( '#include <common>', '#include <common>\nvarying vec2 vWr; varying vec2 vWp; varying float vWg; uniform vec4 uFx; uniform vec3 uFxSky;' )
			.replace( '#include <color_fragment>', '#include <color_fragment>\nfloat wv = 0.75 + 0.25 * sin( vWp.x * 0.071 + vWp.y * 0.053 ) * sin( vWp.x * 0.019 - vWp.y * 0.027 );\ndiffuseColor.a = 0.22 * exp( - vWr.y * vWr.y * 2.4 ) * clamp( vWr.x, 0.0, 1.0 ) * wv;\ndiffuseColor.rgb = mix( diffuseColor.rgb, uFxSky * 0.55, vWg * 0.85 * min( 1.0, uFx.x ) );' );

	};
	return m;

}

const FXY = new Float64Array( 2 );
export class Roads {

	// where at() found its point inside the chunk, metres east / north. Kept in a typed array: as plain fields every height lookup boxed two numbers (22 Dec 2026)
	get _fx() { return FXY[ 0 ]; } set _fx( v ) { FXY[ 0 ] = v; }
	get _fy() { return FXY[ 1 ]; } set _fy( v ) { FXY[ 1 ] = v; }

	constructor( world ) {

		this.world = world;
		this.group = new THREE.Group();
		world.group.add( this.group );
		world.props = this;
		world.roads = this;
		this.chunks = new Map();
		this.far = new Map(); // chunks past the radius whose data is in and whose plain streets are laid (far-streets.js); they move to `chunks` when they are to be built
		this.farR = 2; this.pvQ = []; this.pvs = new Set();
		this.falling = [];
		this.t = 0;
		this.radius = 2;
		this.fence = 1; this.propRing = 9; // street furniture detail (propLod)
		this.asked = new Set(); // chunks waiting in the job queue to be started
		this.keep = new Set();
		this.onPropFall = null;
		this.parked = new ParkedCars( this );
		this.names = new StreetNames( this );
		const T = textures();
		this.mats = {
			// small offsets only: a large polygon offset pulls the street in front of the wheels at low camera angles
			asphalt: surfaceMat( T.asphalt, - 0.5, - 4, 1 ),
			parking: surfaceMat( T.asphalt, - 0.25, - 3, 1 ),
			paving: surfaceMat( T.paving, - 0.5, - 5.5, 0.45 ), // over the asphalt where they meet (base map islands and footways)
			cobble: surfaceMat( T.cobble, - 0.5, - 5, 0.4 ), // over the asphalt where the two lie level (a sett street on an asphalt junction, a sett crossing over a lane): with one offset they fought in blotches (flat.py, 21 Dec 2026)
			// no two surfaces that can lie level share one offset (flat.py, 21 Dec 2026: a gravel track over sand, a kerb's top over the asphalt of
			// a street it runs into, an asphalt footway through a paved yard fought within 3 mm): the track over the sand over the turf
			gravel: surfaceMat( T.gravel, - 0.25, - 2.5 ),
			sand: surfaceMat( T.sand, - 0.25, - 2 ),
			turf: surfaceMat( T.turf, - 0.25, - 1.5 ),
			// (under the asphalt where a kerb's top runs level into another street's lanes; still over the car parks)
			kerb: kerbMat( fxLit( new THREE.MeshLambertMaterial( { map: T.kerb, color: 0xfafaf8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 0.5, polygonOffsetUnits: - 3.5 } ) ) ),
			mark: fxLit( new THREE.MeshLambertMaterial( { color: 0xf3f3ee, side: THREE.DoubleSide, emissive: 0x303030, polygonOffset: true, polygonOffsetFactor: - 1, polygonOffsetUnits: - 8 } ), 1.25 ), // paint is a little glossier than the asphalt
			// the darker bands where the tyres run (traced paint only): a thin dark film, soft enough to read as worn asphalt
			wear: wearMat(),
		};
		// (car parks and yards are the same asphalt as the street: a 10 % darker tint came out a third darker after the tone
		// curve, so every yard, driveway and car park lay on the street as a dark grey patch)
		// asphalt footways (Tallinn base map): the same asphalt, lighter than the carriageway, as pavements are without the traffic
		this.mats.walk = surfaceMat( T.asphalt, - 0.5, - 5.25, 1 ); // (under the paving where the two lie level, as the area loop's RANK has it; over the setts)
		this.mats.walk.emissive.setHex( 0x262626 );
		// manhole and drain covers: dark cast iron, a little shine
		this.mats.iron = new THREE.MeshStandardMaterial( { color: 0x34322f, roughness: 0.55, metalness: 0.55, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 6 } );
		this.mats.rail = new THREE.MeshLambertMaterial( { color: 0xc4c8cc, emissive: 0x2a2c2e, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 1, polygonOffsetUnits: - 8 } );
		this.mats.sleeper = new THREE.MeshLambertMaterial( { color: 0x8c857a, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 0.5, polygonOffsetUnits: - 4 } );
		world.barrier = ( p, n, from ) => this.barrier( p, n, from );
		this.mats.tunnel =  new THREE.MeshLambertMaterial( { color: 0x8d8f8c, emissive: 0x403f3a, side: THREE.DoubleSide } );
		// inside a tunnel (Kaardipatrull mxn6q5qp "tunnel ei ole reaalne", mxoinj4y, 16 Dec 2026): the box lies in the sun's
		// shadow, so its grey walls came out near black. A real road tunnel is lit: light wall panels up to ~3.8 m over the
		// kerb and rows of lamp fittings along the ceiling. Both glow on their own (emissive / unlit), like the lit tunnel does.
		this.mats.tunpanel = new THREE.MeshLambertMaterial( { color: 0xd4d5d0, emissive: 0x77776f, side: THREE.DoubleSide } );
		this.mats.tunlamp = new THREE.MeshBasicMaterial( { color: 0xfff3d6, side: THREE.DoubleSide } );
		// (24 Dec 2026, .claude/rules/viaducts.md rule 4) A bridge railing as Tallinn's viaducts have it (Mapillary, Haabersti 2025..2026): galvanised steel, a post
		// every 2 m, a hand rail and two rails under it, 0.95 m over a kerb. One quad a wall segment: the bars are the picture's alpha (u = metres / 2, v = 0 kerb .. 1 top).
		{ const c = document.createElement( 'canvas' ); c.width = 128; c.height = 64; const x = c.getContext( '2d' );
			x.fillStyle = '#8b9196'; x.fillRect( 0, 0, 9, 64 ); x.fillStyle = '#aab0b4'; x.fillRect( 2, 0, 4, 64 ); // the post
			for ( const [ y, h ] of [ [ 0, 8 ], [ 22, 5 ], [ 42, 5 ] ] ) { x.fillStyle = '#8b9196'; x.fillRect( 0, y, 128, h ); x.fillStyle = '#b4babe'; x.fillRect( 0, y + 1, 128, Math.max( 1, h - 3 ) ); }
			const t = new THREE.CanvasTexture( c ); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 4;
			this.mats.brail = new THREE.MeshLambertMaterial( { map: t, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x16181a } ); }
		this.mats.rwall = new THREE.MeshLambertMaterial( { color: 0xb4b2ab, emissive: 0x34332f, side: THREE.DoubleSide } ); // retaining walls: light concrete
		this.mats.pae = new THREE.MeshLambertMaterial( { map: T.pae, emissive: 0x1c1b18, side: THREE.DoubleSide } ); // limestone faces of a rock cutting
		// the concrete shoulder between the outer lane and the rock
		this.mats.verge = surfaceMat( T.asphalt, - 0.1, - 1, 0.8 ); this.mats.verge.emissive.setHex( 0x3a3936 );
		this.time = { value: 0 };
		onIdle( deadline => this.work( deadline - 1.5 ) ); // street chunks between the frames (idle.js)

	}

	update( x, z ) {

		// the open sea: one big sheet of water just under sea level that follows the car. Land lies above it,
		// the sea bed (terrain marked as sea is at -0.6 m) below it, so the shore draws itself.
		if ( ! this.sea ) {

			this.sea = new THREE.Mesh( new THREE.PlaneGeometry( 24000, 24000, 1, 1 ).rotateX( - Math.PI / 2 ), waterMaterial( null, this.time, this.env ) );
			this.sea.renderOrder = 6; this.sea.userData.sh = 1; this.sea.userData.water = true; this.sea.frustumCulled = false;
			this.group.add( this.sea );

		}

		this.sea.position.set( Math.round( x / 50 ) * 50, SEA_LEVEL - 0.14, Math.round( z / 50 ) * 50 );
		if ( this.env && this.sea.material.envMap !== this.env ) { this.sea.material.envMap = this.env; this.sea.material.needsUpdate = true; }

		const man = this.world.manifest;
		if ( ! man || ! man.osmChunks ) return;
		const has = this.has || ( this.has = new Set( man.osmChunks.map( c => c[ 0 ] + '_' + c[ 1 ] ) ) );
		if ( ! this.bareAsked ) { this.bareAsked = true; wallBare().then( L => { for ( const k of L ) has.add( k ); } ); } // chunks with walls and no street
		const [ cx, cy ] = this.world.chunkOf( x, z );
		const keep = new Set(), fresh = [];
		const R = this.radius;
		for ( let dy = - R; dy <= R; dy ++ ) for ( let dx = - R; dx <= R; dx ++ ) {

			const key = ( cx + dx ) + '_' + ( cy + dy );
			if ( ! has.has( key ) ) continue;
			keep.add( key );
			if ( ! this.chunks.has( key ) && ! this.far.has( key ) && ! this.asked.has( key ) ) fresh.push( [ dx * dx + dy * dy, key ] );

		}

		// At speed also the chunks one step past the radius that the car's way leads onto (22 Dec 2026): with radius 1 on a phone a street was asked for 7 s
		// before the car was on it and took longer than that to build. (unloading starts past R + 1, so they stay)
		const g = this.going, speed = g ? Math.hypot( g.vx, g.vz ) : 0;
		if ( speed > 12 ) for ( let m = 125; m <= 250 * ( R + 1 ); m += 125 ) {

			const [ kx, ky ] = this.world.chunkOf( x + g.vx / speed * m, z + g.vz / speed * m ), key = kx + '_' + ky;
			if ( keep.has( key ) || ! has.has( key ) || Math.max( Math.abs( kx - cx ), Math.abs( ky - cy ) ) > R + 1 ) continue;
			keep.add( key );
			if ( ! this.chunks.has( key ) && ! this.far.has( key ) && ! this.asked.has( key ) ) fresh.push( [ 1e3 + m, key ] );

		}

		// the ring past them: the data and plain streets only (far-streets.js)
		const F = Math.max( R, this.farR ), near = new Set( keep );
		if ( F > R ) for ( let dy = - F; dy <= F; dy ++ ) for ( let dx = - F; dx <= F; dx ++ ) {

			const key = ( cx + dx ) + '_' + ( cy + dy );
			if ( ! has.has( key ) || near.has( key ) ) continue;
			near.add( key );
			// those the car comes to first
			if ( ! this.chunks.has( key ) && ! this.far.has( key ) && ! this.asked.has( key ) ) fresh.push( [ 1e4 + dx * dx + dy * dy - ( speed > 5 ? ( dx * g.vx - dy * g.vz ) / speed : 0 ) * 2, key ] );

		}
		for ( const key of keep ) { const c = this.far.get( key ); if ( c ) { this.far.delete( key ); this.chunks.set( key, c ); this.enqueue( c ); } }
		for ( const [ key, c ] of this.far ) if ( Math.max( Math.abs( c.kx - cx ), Math.abs( c.ky - cy ) ) > F + 1 ) this.unload( key, c );

		// New chunks are started and old ones let go through the world's job queue, nearest first:
		// a whole row of them at a district border is spread over several frames.
		const moved = cx !== this.cx || cy !== this.cy;
		this.keep = keep; this.ring = near; this.cx = cx; this.cy = cy;
		if ( moved ) this.propLod();
		fresh.sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		for ( const [ , key ] of fresh ) {

			this.asked.add( key );
			this.world.defer( () => { this.asked.delete( key ); if ( this.ring.has( key ) && ! this.chunks.has( key ) && ! this.far.has( key ) ) this.load( key ); } );

		}

		for ( const [ key, c ] of this.chunks ) if ( ! keep.has( key ) && ! c.leaving ) {

			if ( Math.max( Math.abs( c.kx - cx ), Math.abs( c.ky - cy ) ) <= R + 1 ) continue;
			c.leaving = true;
			this.world.defer( () => {

				c.leaving = false;
				if ( this.chunks.get( key ) === c && Math.max( Math.abs( c.kx - this.cx ), Math.abs( c.ky - this.cy ) ) > this.radius + 1 ) this.unload( key, c );

			} );

		}

	}

	load( key ) {

		const c = { key, alive: true, group: null, props: [], signals: [] };
		const man = this.world.manifest, [ kx, ky ] = key.split( '_' ).map( Number );
		c.kx = kx; c.ky = ky;
		c.e0 = man.gridE + kx * man.chunk; c.n0 = man.gridN + ky * man.chunk;
		( this.keep.has( key ) ? this.chunks : this.far ).set( key, c );
		const tryBuild = () => {

			// terrain under the chunk must be loaded so the streets sit on the ground
			if ( ! c.alive ) return;
			const [ cx, cy ] = key.split( '_' ).map( Number );
			const man = this.world.manifest;
			const e = man.gridE + cx * man.chunk + 125, n = man.gridN + cy * man.chunk + 125;
			// built one chunk per frame (see animate), nearest first: no pile-up of work in a single frame
			this.world.loadTerrain( ...this.world.tileKey( e, n ) ).then( () => { if ( ! c.alive ) return; c.ready = true; this.pvQ.push( c ); this.enqueue( c ); } );

		};

		Promise.all( [ chunkJson( 'o', kx, ky ).catch( () => null ), paintFor( c.e0, c.n0 ), parkFor( c.e0, c.n0 ), wallsFor( c.e0, c.n0 ), deckExt(), walkFix(), areaOver(), furniture() ] ).then( ( [ d, paint, park, wl, dx, wf, ao, fu ] ) => {

			if ( d ) furnish( d, fu && fu.c[ key ] ); // before anything adds or drops props: the list counts them

			// bridges the map built too short, made as long as the lidar says (scripts/bridges/extend-decks.py): the chunk's
			// changed parts laid over it, when the chunk is the one the patch was made for
			if ( dx && dx.slabs && ! this.extSlabs ) this.extSlabs = dx.slabs;
			const X = dx && dx.chunks && dx.chunks[ key ];
			if ( X && d && d.w ) {

				const p0 = d.w.find( p => p[ 12 ] != null ), K = X.chk || [];
				if ( d.w.length === K[ 0 ] && ( K.length < 2 || ( p0 && p0[ 12 ] === K[ 1 ] && Math.abs( p0[ 7 ][ 0 ] - K[ 2 ] ) < 0.01 && Math.abs( p0[ 7 ][ 1 ] - K[ 3 ] ) < 0.01 ) ) ) {

					for ( const k in X ) if ( k !== 'chk' && k !== 'cx' ) d[ k ] = structuredClone( X[ k ] );
					if ( X.cx ) wl = Object.assign( {}, wl || {}, { cx: X.cx } );

				}

			}

			if ( d ) wayIds( d, c.e0, c.n0 ); // before any hand list by way id (after the extended decks above, which know the pack's own numbers)
			if ( d ) camProps( d, c.e0, c.n0 ); // the speed cameras of the register
			if ( d ) underAt( d ); // way-tunnels.json entries found by place (the west's ids change with every build)
			levelTram( d ); // tram beds on bridges, level with the carriageways beside them
			// areas of the neighbours this chunk's own areas reach under (an OSM car park listed whole here running on over a paved yard there): only for underOf, where the list was made for this pack
			{ const O = ao && ao[ key ]; if ( O && d && O.chk === ( d.a || [] ).length ) d.ao = O.a; }
			// pavements on lanes (walkfix): left out where the chunk is the one the list was made for
			const F = wf && wf[ key ];
			if ( F && d && F.chk && F.chk[ 0 ] === ( d.w || [] ).length && F.chk[ 1 ] === ( d.a || [] ).length && F.chk[ 2 ] === ( ( d.sw || {} ).i || [] ).length && F.chk[ 3 ] === ( ( d.swa || {} ).i || [] ).length ) {

				// what is left out is a lane: the drawn ground under it (the class map, from the same land cover) turns asphalt too
				const gone = c.walkGone = [];
				if ( F.a ) { const drop = new Set( F.a ); d.a.forEach( ( p, i ) => { if ( drop.has( i ) ) gone.push( p[ 1 ] ); } ); d.a = d.a.filter( ( _, i ) => ! drop.has( i ) ); }
				for ( const nm of [ 'sw', 'swa' ] ) if ( F[ nm ] && d[ nm ] ) {

					const drop = new Set( F[ nm ] ), I = d[ nm ].i, J = [], V = d[ nm ].v;
					for ( let t = 0; t * 3 < I.length; t ++ ) if ( ! drop.has( t ) ) J.push( I[ 3 * t ], I[ 3 * t + 1 ], I[ 3 * t + 2 ] ); else gone.push( [ V[ 2 * I[ 3 * t ] ], V[ 2 * I[ 3 * t ] + 1 ], V[ 2 * I[ 3 * t + 1 ] ], V[ 2 * I[ 3 * t + 1 ] + 1 ], V[ 2 * I[ 3 * t + 2 ] ], V[ 2 * I[ 3 * t + 2 ] + 1 ] ] );
					d[ nm ] = Object.assign( {}, d[ nm ], { i: J } );

				}

			}

			c.wl = wl && d && d.w && UNDER.size ? underWalls( d, wl ) : wl;
			if ( ! d ) { if ( ! wl ) return; d = {}; } // a quarry or a cliff far from every street: the chunk holds its walls only

			// the map's own pieces of a ramp malls.js builds are left out where their heights are not the ramp's. (They used to be
			// picked by OSM way id, but a piece's id is the map's own number, so nothing ever matched: Kristiine's ramp had a second,
			// flat 3 m deck at 9 m with its own parapets standing in the way up; Martin, 13 Dec 2026. Rocca al Mare's map deck follows
			// the measured ramp and stays.) A street that ends where such a piece began meets the ramp at the ramp's height.
			if ( d && d.w ) {

				const ends = [];
				d.w = d.w.filter( p => {

					const f = p[ 7 ], ys = p[ 9 ];
					if ( ! f || ! ys || p[ 0 ] > 3 || p[ 6 ] ) return true;
					let on = 0, off = 0;
					for ( let k = 0; k < f.length; k += 2 ) { const y = replacedRampY( f[ k ], f[ k + 1 ] ); if ( y === y ) { on ++; off = Math.max( off, Math.abs( y - ys[ k / 2 ] ) ); } }
					if ( on * 2 < f.length / 2 || off < ( p[ 4 ] === 1 ? 1 : 3 ) || ( p[ 4 ] !== 1 && on * 2 < f.length ) ) return true;
					ends.push( f[ 0 ], f[ 1 ], f[ f.length - 2 ], f[ f.length - 1 ] );
					return false;

				} );
				if ( ends.length ) {

					const atEnd = ( x, z, r ) => { for ( let k = 0; k < ends.length; k += 2 ) if ( Math.hypot( x - ends[ k ], z - ends[ k + 1 ] ) < r ) return true; return false; };
					for ( const p of d.w ) if ( p[ 9 ] && ! p[ 4 ] && ! p[ 6 ] && p[ 0 ] <= 3 ) for ( let k = 0; k < p[ 7 ].length; k += 2 ) if ( atEnd( p[ 7 ][ k ], p[ 7 ][ k + 1 ], 0.5 ) ) { const y = replacedRampY( p[ 7 ][ k ], p[ 7 ][ k + 1 ], 1 ); if ( y === y && Math.abs( y - p[ 9 ][ k / 2 ] ) < 3 ) p[ 9 ][ k / 2 ] = y; }
					// their junction discs, caps and corner hulls: onto the ramp at its foot, gone where they hung in the air
					for ( const K of [ 'j', 'jc' ] ) if ( d[ K ] ) { const q = [], A = d[ K ]; for ( let k = 0; k < A.length; k += 5 ) { const y = atEnd( A[ k ], A[ k + 1 ], 1.5 ) ? replacedRampY( A[ k ], A[ k + 1 ], 1 ) : NaN; if ( y === y && Math.abs( y - A[ k + 3 ] ) > 3 ) continue; if ( y === y ) A[ k + 3 ] = y; for ( let e = 0; e < 5; e ++ ) q.push( A[ k + e ] ); } d[ K ] = q; }
					if ( d.jp ) d.jp = d.jp.filter( h => { const y = atEnd( h[ 1 ], h[ 2 ], 3 ) ? replacedRampY( h[ 1 ], h[ 2 ], 1 ) : NaN; return ! ( y === y && Math.abs( y - h[ 0 ] ) > 0.25 ); } );

				}

			}

			if ( d && d.w ) {

				const gone = d.w.filter( p => DROP_WAYS.has( p[ 12 ] ) );
				if ( gone.length ) {

					d.w = d.w.filter( p => ! DROP_WAYS.has( p[ 12 ] ) );
					// and the piers under them
					const near = ( x, z ) => gone.some( p => { const f = p[ 7 ]; for ( let k = 0; k < f.length - 2; k += 2 ) { const ax = f[ k ], az = f[ k + 1 ], dx = f[ k + 2 ] - ax, dz = f[ k + 3 ] - az, l = dx * dx + dz * dz || 1, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l ) ); if ( Math.hypot( ax + dx * t - x, az + dz * t - z ) < 8 ) return true; } return false; } );
					if ( d.pr ) { const q = []; for ( let k = 0; k < d.pr.length; k += 7 ) if ( ! near( d.pr[ k ], d.pr[ k + 1 ] ) ) for ( let e = 0; e < 7; e ++ ) q.push( d.pr[ k + e ] ); d.pr = q; }

				}
				// on a port's flat quays a street lies on the quay: heights read off the lidar there (a deck above it) are dropped
				for ( const p of d.w ) if ( FLAT_WAYS.has( p[ 12 ] ) ) p[ 9 ] = 0; else if ( ! p[ 4 ] && p[ 9 ] ) {

					const f = p[ 7 ];
					let n = 0;
					for ( let k = 0; k < f.length; k += 2 ) if ( this.world.harbourFlat( f[ k ], f[ k + 1 ] ) ) n ++;
					if ( n * 2 >= f.length / 2 ) {

						// but a street that runs onto a linkspan climbs to it from the quay over its last 15 m: the quays' level is 0.6..1.2 m under
						// the ramp's hinge, a step across the lane (12949,-6042; 1900,-968; map health steps, 18 Dec 2026)
						const W = this.world, m = f.length / 2, ys = Array.from( { length: m }, ( _, q ) => W.smoothAt( f[ q * 2 ], f[ q * 2 + 1 ] ) ); let up = false;
						for ( const e of [ 0, m - 1 ] ) {

							const hinge = d.w.find( q => q[ 4 ] === 1 && Array.isArray( q[ 9 ] ) && [ 0, q[ 7 ].length - 2 ].some( r => Math.hypot( q[ 7 ][ r ] - f[ e * 2 ], q[ 7 ][ r + 1 ] - f[ e * 2 + 1 ] ) < 0.3 ) ) || ghostDeck( d, f[ e * 2 ], f[ e * 2 + 1 ] );
							const dy = p[ 9 ][ e ] - ys[ e ]; if ( ! hinge || dy < 0.15 || dy > 1.5 ) continue;
							up = true; let l = 0;
							for ( let q = e; q >= 0 && q < m && l < 15; q += e ? - 1 : 1 ) { ys[ q ] += dy * ( 1 - l / 15 ); const r = e ? q - 1 : q + 1; if ( r >= 0 && r < m ) l += Math.hypot( f[ r * 2 ] - f[ q * 2 ], f[ r * 2 + 1 ] - f[ q * 2 + 1 ] ); }

						}
						// (Kopli, Paldiski: x < 0; 22 Dec 2026) a way that leaves the flat zone keeps its own heights beyond it, joined over 20 m. Way 20774 runs 200 m
						// along BLRT's quay and then up Kopli's bank: laid on the ground whole it rode 1.6 m over its own cutting and stepped 0.56 m at the next
						// street (-4536,-2661, map health lanes). Vanasadam's and Muuga's ways are left as they were measured.
						if ( f[ 0 ] < 0 && n < m && Array.isArray( p[ 9 ] ) ) {

							const fl = q => W.harbourFlat( f[ q * 2 ], f[ q * 2 + 1 ] ), dist = new Array( m ).fill( 1e9 );
							for ( const dir of [ 1, - 1 ] ) { let acc = 1e9; for ( let q = dir > 0 ? 0 : m - 1; q >= 0 && q < m; q += dir ) { if ( fl( q ) ) acc = 0; else if ( q - dir >= 0 && q - dir < m ) acc += Math.hypot( f[ q * 2 ] - f[ ( q - dir ) * 2 ], f[ q * 2 + 1 ] - f[ ( q - dir ) * 2 + 1 ] ); dist[ q ] = Math.min( dist[ q ], acc ); } }
							for ( let q = 0; q < m; q ++ ) if ( dist[ q ] > 0 ) { const k = Math.min( 1, dist[ q ] / 20 ); ys[ q ] = ys[ q ] * ( 1 - k ) + p[ 9 ][ q ] * k; }
							up = true;

						}
						p[ 9 ] = up ? ys : 0;

					}
					// nor do streets in a port whose map heights lie well under the ground: the D-terminal yard's queue lanes kept
					// 0.0..0.5 m from the map while the yard is at 1.8..2.0 m (lidar, terrain), a 1.7 m pit with a step at the flat
					// zone's edge (mark mxm0xrcf). By the quays no ground street runs in a cutting, so they lie on the ground (only
					// within 50 m of the flat zone: Linnahall's paths keep the map's heights)
					// (not in Kopli's or Paldiski's zones, x < 0: there a street does run in a cutting by the quays. Way 20774 comes down Kopli's bank 1.6 m under
					// the terrain model's ground; laid on the ground it stepped 0.56 m where the next street met it: -4536,-2661, map health lanes, 22 Dec 2026)
					else if ( Array.isArray( p[ 9 ] ) && f[ 0 ] > 0 && this.world.harbourWater( f[ 0 ], f[ 1 ] ) !== null && nearFlat( this.world, f ) ) {

						let low = 0;
						for ( let k = 0; k < f.length; k += 2 ) if ( p[ 9 ][ k / 2 ] < this.world.smoothAt( f[ k ], f[ k + 1 ] ) - 0.6 ) low ++;
						if ( low * 2 >= f.length / 2 ) p[ 9 ] = 0;

					}

				}

			}

			// fences in a port are security fences, not garden pickets
			if ( d && d.b ) for ( let k = 0; k < d.b.length; k += 5 ) if ( d.b[ k ] >= FENCE && inPort( this.world, d.b[ k + 1 ], d.b[ k + 2 ] ) ) d.b[ k ] = FENCE + 11;
			// junction discs and caps of a dropped ramp hang where its top was (a black disc in the sky over the D-terminal yard)
			for ( const K of [ 'j', 'jc' ] ) if ( d && d[ K ] && DROP_PIERS.length ) { const q = [], A = d[ K ]; for ( let k = 0; k < A.length; k += 5 ) if ( ! ( A[ k + 3 ] > 5 && DROP_PIERS.some( f => f( A[ k ], A[ k + 1 ] ) ) ) ) for ( let e = 0; e < 5; e ++ ) q.push( A[ k + e ] ); d[ K ] = q; }
			if ( d && WAY_MOVES.length ) wayMoves( d );
			if ( d ) wayLevels( d );
			if ( d && ! d.footed ) { footLevels( d, c.e0, c.n0 ); footEnds( d ); }
			if ( d ) wayTunnels( d );
			if ( d ) wayWidths( d );
			if ( d && ! d.museum ) { d.museum = true; museumWays( d, c.e0 - ORIGIN_E, ORIGIN_N - c.n0 ); } // the Open Air Museum's paths: their real widths and surfaces (evm-rules.js)
			if ( d && ! d.signed ) { d.signed = true; for ( const [ t, x, z, yaw ] of HAND_SIGNS ) if ( x >= c.e0 - ORIGIN_E && x < c.e0 - ORIGIN_E + 250 && - z >= c.n0 - ORIGIN_N && - z < c.n0 - ORIGIN_N + 250 ) ( d.p || ( d.p = [] ) ).push( t, x, z, yaw ); }
			if ( d ) handRails( d );
			if ( d ) trimRails( d ); // the main lines are drawn by src/railway.js
			if ( d ) crossingRails( d );
			if ( d ) { handIslands( d, c.e0, c.n0 ); hwyPockets( d, c.e0, c.n0 ); handTunnels( d, c.e0, c.n0 ); pitWays( d ); if ( this.goneWay && d.w && ! d.gone ) { d.gone = true; d.w = d.w.filter( w => ! this.goneWay( w[ 7 ], w[ 0 ] ) ); } } // (goneWay: a place takes a car way of the map out whole, main.js: the trench of Vabaduse väljak's car park)
			if ( d && d.w ) rampOffGround( d );
			// a retaining wall that holds nothing (the street and the ground outside it within 0.3 m at both ends) is no wall: the
			// map put ~200 such along streets whose lidar heights match the ground beside them, drawn as 1 m concrete walls standing
			// on flat ground, with a dip between them where they shaped the ground (Vanasadam D-terminal yard, mark mxna5whi).
			// Nor in a port: the quays' ground was laid anew (harbour.json), the level the map read outside the wall is the old one
			// and a retaining wall the map put where the lidar and the photo have a grass bank (hand list `NO_WALLS`)
			if ( d && d.rw && d.rw.length ) {

				const q = [], gone = [];
				for ( let k = 0; k < d.rw.length; k += 8 ) {

					const no = falseWall( ( d.rw[ k ] + d.rw[ k + 3 ] ) / 2, ( d.rw[ k + 1 ] + d.rw[ k + 4 ] ) / 2 );
					if ( no ) gone.push( d.rw.slice( k, k + 8 ) );
					else if ( ! noWall( d.rw[ k ], d.rw[ k + 1 ] ) || ! noWall( d.rw[ k + 3 ], d.rw[ k + 4 ] ) ) for ( let e = 0; e < 8; e ++ ) q.push( d.rw[ k + e ] );

				}
				d.rw = q; if ( gone.length ) d.rwGone = gone;

			}
			if ( d && d.rw && d.rw.length ) { const q = []; for ( let k = 0; k < d.rw.length; k += 8 ) if ( ( Math.abs( d.rw[ k + 2 ] - d.rw[ k + 6 ] ) >= 0.3 || Math.abs( d.rw[ k + 5 ] - d.rw[ k + 6 ] ) >= 0.3 ) && ! inPort( this.world, d.rw[ k ], d.rw[ k + 1 ] ) && ! inPort( this.world, d.rw[ k + 3 ], d.rw[ k + 4 ] ) ) for ( let e = 0; e < 8; e ++ ) q.push( d.rw[ k + e ] ); d.rw = q; }
			if ( d && d.rw && d.rw.length ) closeWallGaps( d );
			// on a port's flat quays the streets lie on the quay (FLAT_WAYS, the flat zone above), so do their junction discs and caps:
			// they kept the lidar's heights of the dropped D-terminal ramp and hung 1 to 2 m over the yard as black slabs (mark mxna4str)
			if ( d ) { for ( const K of [ 'j', 'jc' ] ) if ( d[ K ] ) for ( let k = 0; k < d[ K ].length; k += 5 ) if ( this.world.harbourFlat( d[ K ][ k ], d[ K ][ k + 1 ] ) ) d[ K ][ k + 3 ] = this.world.smoothAt( d[ K ][ k ], d[ K ][ k + 1 ] ); if ( d.jp ) for ( const h of d.jp ) if ( this.world.harbourFlat( h[ 1 ], h[ 2 ] ) ) h[ 0 ] = this.world.smoothAt( h[ 1 ], h[ 2 ] ); }
			// and the neighbours' pieces that reach in, or the street stands at two heights at the chunk's seam (quay-level.js)
			if ( d && this.world.harbourBits( key ) ) quayLevel( d, ( x, z ) => this.world.harbourFlat( x, z ), ( x, z ) => this.world.smoothAt( x, z ) );
			// and those of the streets laid on the ground beside the quays (above, mark mxm0xrcf): a disc sunk under the ground goes onto it
			if ( d ) {

				const W = this.world, sunk = ( x, z, y ) => x > 0 && W.harbourWater( x, z ) !== null && y < W.smoothAt( x, z ) - 0.6 && nearFlat( W, [ x, z ] );
				for ( const K of [ 'j', 'jc' ] ) if ( d[ K ] ) for ( let k = 0; k < d[ K ].length; k += 5 ) if ( sunk( d[ K ][ k ], d[ K ][ k + 1 ], d[ K ][ k + 3 ] ) ) d[ K ][ k + 3 ] = W.smoothAt( d[ K ][ k ], d[ K ][ k + 1 ] );
				if ( d.jp ) for ( const h of d.jp ) if ( sunk( h[ 1 ], h[ 2 ], h[ 0 ] ) ) h[ 0 ] = W.smoothAt( h[ 1 ], h[ 2 ] );
				// the neighbours' pieces reaching into this chunk (ghosts, 10 numbers: ax, az, ay, bx, bz, by, half width, type, ...)
				if ( d.g ) for ( let k = 0; k < d.g.length; k += 10 ) if ( ! d.g[ k + 7 ] && ( sunk( d.g[ k ], d.g[ k + 1 ], d.g[ k + 2 ] ) || sunk( d.g[ k + 3 ], d.g[ k + 4 ], d.g[ k + 5 ] ) ) ) {

					d.g[ k + 2 ] = W.smoothAt( d.g[ k ], d.g[ k + 1 ] ); d.g[ k + 5 ] = W.smoothAt( d.g[ k + 3 ], d.g[ k + 4 ] );

				}

			}
			if ( d && d.jp && DROP_PIERS.length ) d.jp = d.jp.filter( h => ! ( h[ 0 ] > 5 && DROP_PIERS.some( f => f( h[ 1 ], h[ 2 ] ) ) ) );
			if ( d && d.pr && DROP_PIERS.length ) { const q = []; for ( let k = 0; k < d.pr.length; k += 7 ) if ( ! DROP_PIERS.some( f => f( d.pr[ k ], d.pr[ k + 1 ] ) ) ) for ( let e = 0; e < 7; e ++ ) q.push( d.pr[ k + e ] ); d.pr = q; }
			if ( d && d.d && DROP_DECKS.length ) d.d = d.d.filter( p => ! DROP_DECKS.some( f => f( p[ 4 ] ) ) ); // decks built by hand elsewhere (Admirali sild)
			if ( d && d.d ) for ( const f of DECK_LEVELS ) for ( const p of d.d ) f( p[ 4 ], p[ 0 ] ); // deck heights a place sets itself (the Tammsaare footbridge's end on its spiral ramp)
			// a footway / cycleway bridge OSM maps beside a road deck is the deck's own footway (drawn on its slab, `walkNear`):
			// as a footbridge of its own it took its heights off the lidar beside the deck (trees, the ground) and waved 8 m up and
			// down along the Pärnu mnt viaduct (Martin, 10 Dec 2026)
			if ( d && d.d ) d.d = d.d.filter( p => { const f = p[ 4 ]; let n = 0, m = 0; for ( let k = 0; k + 2 < f.length; k += 3 ) { m ++; if ( walkNear( f[ k ], f[ k + 1 ], 2.5 ) ) n ++; } return n < m * 0.6; } );
			if ( d && d.pr ) { const q = []; for ( let k = 0; k < d.pr.length; k += 7 ) if ( ! onReplacedRamp( d.pr[ k ], d.pr[ k + 1 ] ) ) for ( let e = 0; e < 7; e ++ ) q.push( d.pr[ k + e ] ); d.pr = q; } // the shopping centres' ramps are built by src/malls.js
			c.data = d; c.paint = paint; c.park = park;
			tryBuild();
			const useClass = async arr => {

				if ( ! c.alive || ! arr ) return;
				this.world.harbourPave( key, arr ); this.world.quayPave( key, arr ); for ( const f of this.world.sitePaves ) f( key, arr );
				if ( c.walkGone && c.walkGone.length ) {

					const S = arr.size, f = 250 / S, x0 = c.e0 - ORIGIN_E, z1 = - ( c.n0 - ORIGIN_N );
					for ( const P of c.walkGone ) {

						const inP = ( x, z ) => inPoly( P, x, z );
						let a0 = 1e9, a1 = - 1e9, b0 = 1e9, b1 = - 1e9;
						for ( let k = 0; k < P.length; k += 2 ) { a0 = Math.min( a0, P[ k ] ); a1 = Math.max( a1, P[ k ] ); b0 = Math.min( b0, P[ k + 1 ] ); b1 = Math.max( b1, P[ k + 1 ] ); }
						for ( let b = Math.max( 0, Math.floor( ( z1 - b1 ) / f ) ); b <= Math.min( S - 1, Math.ceil( ( z1 - b0 ) / f ) ); b ++ ) for ( let a = Math.max( 0, Math.floor( ( a0 - x0 ) / f ) ); a <= Math.min( S - 1, Math.ceil( ( a1 - x0 ) / f ) ); a ++ ) {

							coverCell( arr, b * S + a, 6, areaCover( inP, x0 + ( a + 0.5 ) * f, z1 - ( b + 0.5 ) * f, f ) );

						}

					}

				}
				// a big road out of town: ETAK's traffic area beside the lanes is the paved shoulder, drawn as paving (class 7) it read as a
				// footway between the lanes and the rail (robot 4, 12 Dec 2026). Within the way's half width + 4 m it is asphalt (6).
				{

					const S = arr.size, f = 250 / S, x0 = c.e0 - ORIGIN_E, z1 = - ( c.n0 - ORIGIN_N );
					// beyond that, to + 10 m (the gores of slip roads), unless OSM maps a footway or cycleway within 4 m of the cell
					const WK = [], DU = [];
					for ( const w of ( d && d.w ) || [] ) if ( w[ 0 ] === 1 && w[ 3 ] ) { const F = w[ 7 ]; for ( let k = 0; k + 1 < F.length; k += 2 ) DU.push( F[ k ], F[ k + 1 ] ); }
					const DUAL = ( x, z ) => { for ( let k = 0; k < DU.length; k += 2 ) if ( Math.abs( DU[ k ] - x ) < 80 && Math.abs( DU[ k + 1 ] - z ) < 80 ) return true; return false; };
					for ( const w of ( d && d.w ) || [] ) { if ( w[ 0 ] !== 4 && w[ 0 ] !== 6 ) continue; const F = w[ 7 ]; for ( let k = 0; k + 3 < F.length; k += 2 ) WK.push( F[ k ], F[ k + 1 ], F[ k + 2 ], F[ k + 3 ] ); }
					const byWalk = ( x, z ) => { // metres to the nearest of them

						let r = 1e9;
						for ( let k = 0; k < WK.length; k += 4 ) {

							const ax = WK[ k ], az = WK[ k + 1 ], dx = WK[ k + 2 ] - ax, dz = WK[ k + 3 ] - az, l2 = dx * dx + dz * dz;
							const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
							r = Math.min( r, Math.hypot( x - ax - dx * t, z - az - dz * t ) );

						}

						return r;

					};
					const TAKE = new Map(); // cell -> how much of its paving is asphalt: the ways' reaches together, so an edge is one edge (class-cells.js)
					for ( const w of ( d && d.w ) || [] ) {

						const slip = w[ 0 ] === 2 && w[ 3 ] && ! w[ 5 ] && ! w[ 10 ]; // a slip road: only the test that wants no footway near
						// a marked two-way road with no sidewalk tag is a highway too (road-classes.md, Martin, 24 Dec 2026: paving slabs along the
						// roads and in the corners of their junctions): the wide reach, kept off every footway OSM maps (`byWalk`). A smaller
						// marked road (kind 2) has no near band of its own: all of its reach wants no footway near
						const open2 = ! w[ 3 ] && ! w[ 5 ] && ! w[ 10 ], side2 = w[ 0 ] === 2 && open2 && w[ 11 ] && w[ 11 ][ 0 ] > 0;
						if ( w[ 0 ] !== 1 && ! slip && ! side2 ) continue;
						const F = w[ 7 ], R0 = slip || side2 ? 0 : w[ 1 ] / 2 + 4, R = w[ 1 ] / 2 + ( slip ? 4 : side2 ? 6 : w[ 3 ] ? 10 : open2 ? 14 : 4 );
						for ( let k = 0; k + 3 < F.length; k += 2 ) {

							const ax = F[ k ], az = F[ k + 1 ], bx = F[ k + 2 ], bz = F[ k + 3 ];
							if ( inTown( ( ax + bx ) / 2, ( az + bz ) / 2 ) || ( slip && ! DUAL( ( ax + bx ) / 2, ( az + bz ) / 2 ) ) ) continue;
							const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
							const a0 = Math.max( 0, Math.floor( ( Math.min( ax, bx ) - R - x0 ) / f ) ), a1 = Math.min( S - 1, Math.ceil( ( Math.max( ax, bx ) + R - x0 ) / f ) );
							const b0 = Math.max( 0, Math.floor( ( z1 - Math.max( az, bz ) - R ) / f ) ), b1 = Math.min( S - 1, Math.ceil( ( z1 - Math.min( az, bz ) + R ) / f ) );
							for ( let b = b0; b <= b1; b ++ ) for ( let a = a0; a <= a1; a ++ ) {

								const q = b * S + a;
								if ( arr[ q ] !== 7 && arr.rgba[ q * 4 + 1 ] !== 7 ) continue;
								const x = x0 + ( a + 0.5 ) * f, z = z1 - ( b + 0.5 ) * f, t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
								const dd = Math.hypot( x - ax - dx * t, z - az - dz * t );
								const had = TAKE.get( q ) || 0;
								let k = cellCover( dd - R, f );
								if ( k <= had ) continue;
								const k0 = R0 ? cellCover( dd - R0, f ) : 0;
								if ( k0 < k ) k = Math.min( k, Math.max( k0, cellCover( 4 - byWalk( x, z ), f ) ) );
								if ( k > had ) TAKE.set( q, k );

							}

						}

					}
					for ( const [ q, k ] of TAKE ) moveShare( arr, q, 7, 6, k );
					// an island the map raised that is paint on the road (islands-off.json): its paving is the road's asphalt, a cell round it too
					const IT = islTris( d );
					if ( IT ) for ( let k = 0; k < IT.length; k += 6 ) {

						const ax = IT[ k ], az = IT[ k + 1 ], bx = IT[ k + 2 ], bz = IT[ k + 3 ], cx = IT[ k + 4 ], cz = IT[ k + 5 ];
						const a0 = Math.max( 0, Math.floor( ( Math.min( ax, bx, cx ) - x0 ) / f ) - 1 ), a1 = Math.min( S - 1, Math.ceil( ( Math.max( ax, bx, cx ) - x0 ) / f ) + 1 );
						const b0 = Math.max( 0, Math.floor( ( z1 - Math.max( az, bz, cz ) ) / f ) - 1 ), b1 = Math.min( S - 1, Math.ceil( ( z1 - Math.min( az, bz, cz ) ) / f ) + 1 );
						for ( let b = b0; b <= b1; b ++ ) for ( let a = a0; a <= a1; a ++ ) {

							const q = b * S + a;
							if ( arr[ q ] !== 7 && arr.rgba[ q * 4 + 1 ] !== 7 ) continue;
							const x = x0 + ( a + 0.5 ) * f, z = z1 - ( b + 0.5 ) * f;
							let inT = false;
							for ( const [ ox_, oz_ ] of [ [ 0, 0 ], [ f, 0 ], [ - f, 0 ], [ 0, f ], [ 0, - f ] ] ) {

								const px = x + ox_, pz = z + oz_, d1 = ( px - bx ) * ( az - bz ) - ( ax - bx ) * ( pz - bz ), d2 = ( px - cx ) * ( bz - cz ) - ( bx - cx ) * ( pz - cz ), d3 = ( px - ax ) * ( cz - az ) - ( cx - ax ) * ( pz - az );
								if ( ! ( ( d1 < 0 || d2 < 0 || d3 < 0 ) && ( d1 > 0 || d2 > 0 || d3 > 0 ) ) ) { inT = true; break; }

							}
							if ( inT ) moveShare( arr, q, 7, 6, 1 );

						}

					}

				}
				// out of town, ETAK's traffic area takes in the embankments of a big road and the slopes down to a road under its
				// bridge: drawn as asphalt / paving they were dark grey wedges on grass slopes (Kaardipatrull mxm0nza3, 15 Dec 2026;
				// the 2023 photo has grass and concrete wing walls). A paved cell on ground drawn steeper than 1 : 3, off every road
				// and deck the chunk draws (half width + 0.5 m), is lawn. Again once the chunk is built (work), when the cut is known
				this.slopeLawn( arr, d, c );
				handLawn( arr, c );
				if ( this.world.patchClass ) this.world.patchClass( key, arr, c.e0, c.n0 ); // places that draw their ground as another class (the Harku quarry's gravel, src/stuntpark.js)
				for ( const _ of straightenSteps( arr ) ) { await new Promise( r => setTimeout( r ) ); if ( ! c.alive ) return; }
				const tex = new THREE.DataTexture( arr.rgba, arr.size, arr.size, THREE.RGBAFormat );
				tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
				c.gcTex = tex; c.gcls = arr;
				if ( c.wallMat ) { c.wallMat.userData.cls.value = tex; c.wallMat.userData.cres.value = arr.size; }
				if ( ! c.group && d && d.w ) c.pvTex = farClass( arr, d, c.e0 - ORIGIN_E, - ( c.n0 - ORIGIN_N ) );
				if ( c.pvTex ) this.pvs.add( c );
				this.world.setGroundClass( key, { tex: c.pvTex || tex, arr, size: arr.size } );

			};
			if ( d.gc ) Promise.all( [ decodeClass( d.gc ), this.world.quayReady( key ) ] ).then( ( [ arr ] ) => useClass( arr ) );
			else if ( this.world.wantsClass && this.world.wantsClass( c.e0, c.n0 ) ) {

				// a chunk the map gave no class map (all lawn) where a place draws its own: start from lawn everywhere
				const S = 250, arr = new Uint8Array( S * S ); arr.size = S; arr.rgba = new Uint8Array( S * S * 4 );
				for ( let k = 0; k < S * S; k ++ ) arr.rgba[ k * 4 + 2 ] = 255;
				useClass( arr );

			}

		} ).catch( () => {} );
		return c;

	}

	// A chunk is built in slices (a generator): each yield hands the frame back, so a new chunk never stalls the drive.
	build( c, d ) { for ( const _ of this.buildSteps( c, d ) ) { /* all at once */ } }

	// paved ground class on steep slopes out of town -> lawn (see useClass, mark mxm0nza3)
	slopeLawn( arr, d, c ) {

		const S = arr.size, f = 250 / S, x0 = c.e0 - ORIGIN_E, z1 = - ( c.n0 - ORIGIN_N ), W = this.world;
		if ( inTown( x0, z1 ) && inTown( x0 + 250, z1 ) && inTown( x0, z1 - 250 ) && inTown( x0 + 250, z1 - 250 ) ) return 0;
		const SEG = [], SY = []; // ax, az, bx, bz, half width; the lower height of the piece (ground more than 2 m under it is not on it: the slopes under a bridge)
		for ( const w of ( d && d.w ) || [] ) { const F = w[ 7 ], H = w[ 9 ]; for ( let k = 0; k + 3 < F.length; k += 2 ) { SEG.push( F[ k ], F[ k + 1 ], F[ k + 2 ], F[ k + 3 ], w[ 1 ] / 2 + 0.5 ); SY.push( H && H.length ? Math.min( H[ k / 2 ], H[ k / 2 + 1 ] ) : - 1e9 ); } }
		for ( const p of ( d && d.d ) || [] ) { const F = p[ 4 ]; for ( let k = 0; k + 5 < F.length; k += 3 ) { SEG.push( F[ k ], F[ k + 1 ], F[ k + 3 ], F[ k + 4 ], p[ 1 ] / 2 + 0.5 ); SY.push( Math.min( F[ k + 2 ], F[ k + 5 ] ) ); } }
		const onRoad = ( x, z, y ) => {

			for ( let k = 0; k < SEG.length; k += 5 ) {

				if ( y < SY[ k / 5 ] - 2 ) continue;

				const ax = SEG[ k ], az = SEG[ k + 1 ], dx = SEG[ k + 2 ] - ax, dz = SEG[ k + 3 ] - az, r = SEG[ k + 4 ];
				if ( Math.min( ax, ax + dx ) - r > x || Math.max( ax, ax + dx ) + r < x || Math.min( az, az + dz ) - r > z || Math.max( az, az + dz ) + r < z ) continue;
				const l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
				if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < r ) return true;

			}

			return false;

		};
		let n = 0;
		const G = ( x, z ) => W.visGround( x, z ), QC = new Map();
		for ( let b = 0; b < S; b ++ ) for ( let a = 0; a < S; a ++ ) {

			const q = b * S + a, o = arr.rgba[ q * 4 + 1 ];
			if ( arr[ q ] !== 6 && arr[ q ] !== 7 && o !== 6 && o !== 7 ) continue;
			const x = x0 + ( a + 0.5 ) * f, z = z1 - ( b + 0.5 ) * f;
			// the slope of the ground mesh as drawn (not the raw lidar, which still has the embankment's top where the map dug the
			// road under the bridge): 5 m squares (world.js loadChunk, 51 x 51), corners on visGround. Finer than
			// that the cut under a bridge is flat at the street's level while the mesh already climbs the embankment over it
			const i = Math.floor( a * f / 5 ), j = Math.floor( b * f / 5 ), key = j * 64 + i;
			let Q = QC.get( key );
			if ( ! Q ) { const xa = x0 + i * 5, za = z1 - j * 5; Q = [ G( xa, za ), G( xa + 5, za ), G( xa, za - 5 ), G( xa + 5, za - 5 ) ]; QC.set( key, Q ); }
			const gx = ( Q[ 1 ] - Q[ 0 ] + Q[ 3 ] - Q[ 2 ] ) / 10, gz = ( Q[ 2 ] - Q[ 0 ] + Q[ 3 ] - Q[ 1 ] ) / 10;
			if ( gx * gx + gz * gz < 1 / 9 || inTown( x, z ) || onRoad( x, z, ( Q[ 0 ] + Q[ 1 ] + Q[ 2 ] + Q[ 3 ] ) / 4 ) ) continue;
			if ( arr[ q ] === 6 || arr[ q ] === 7 ) { arr[ q ] = 0; arr.rgba[ q * 4 ] = 0; } // the cell's other class (where two meet) too
			if ( o === 6 || o === 7 ) arr.rgba[ q * 4 + 1 ] = arr.rgba[ q * 4 ];
			if ( arr.rgba[ q * 4 + 1 ] === arr.rgba[ q * 4 ] ) arr.rgba[ q * 4 + 2 ] = 255;
			n ++;

		}

		return n;

	}

	*buildSteps( c, d ) {

		// inside the long loops the builder hands the frame back when the frame's share of time (animate: deadline) is used up
		let sliceT = 0;
		const tick = () => performance.now() > this.deadline;

		const W = this.world, key = c.key;
		const PT = c.paint || null; // paint traced from the orthophoto (src/paint.js): replaces the computed lane lines, zebras, stop lines and arrows
		const g = new THREE.Group();
		const B = {
			asphalt: new Builder( W, 4 ), parking: new Builder( W, 4 ), walk: new Builder( W, 4 ), paving: new Builder( W, 2.4 ), cobble: new Builder( W, 2 ),
			gravel: new Builder( W, 3 ), sand: new Builder( W, 3.4 ), turf: new Builder( W, 3 ), kerb: Object.assign( new Builder( W, 1 ), { alongUV: true } ), mark: new Builder( W, 1 ), iron: new Builder( W, 1 ),
			rail: new Builder( W, 1 ), sleeper: new Builder( W, 1 ), tunnel: new Builder( W, 3 ), tunpanel: new Builder( W, 3 ), tunlamp: new Builder( W, 1 ), brail: new Builder( W, 1 ), rwall: new Builder( W, 3 ), wear: new Builder( W, 2 ), pae: new Builder( W, 8 ), verge: new Builder( W, 4 ),
		};
		// junction lookup (this chunk); markings and kerbs stop short of junctions
		const J = d.j || [], JS = 5;
		const nearJ = ( x, z, pad, level ) => nearJunction( J, x, z, pad, level );

		// junction boxes (map 2026-12-03 on): where the carriageways of a junction's arms overlap. Lane lines, edge lines and
		// kerbs stop at the box, tested where the line itself lies (not on the centre line); a road that runs straight
		// through a T or Y keeps its lane lines. [ axes, ( yaw, way id, way id )..., x, z, ... ]
		const JB = ( d.jb || [] ).map( b => {

			const na = b[ 0 ], flat = b.slice( 1 + na * 3 ), ax = [];
			for ( let k = 0; k < na; k ++ ) ax.push( [ b[ 1 + k * 3 ], b[ 2 + k * 3 ], b[ 3 + k * 3 ] ] );
			let x0 = 1e9, z0 = 1e9, x1 = - 1e9, z1 = - 1e9;
			for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
			return { ax: ax.map( ( [ y, a, c ] ) => [ Math.sin( y ), Math.cos( y ), a, c ] ), flat, x0, z0, x1, z1 };

		} );
		const inBox = ( x, z, pad, ux = 0, uz = 0, through = - 2 ) => {

			for ( const b of JB ) {

				if ( x < b.x0 - pad || x > b.x1 + pad || z < b.z0 - pad || z > b.z1 + pad ) continue;
				const F = b.flat;
				let ins = false, near = false;
				for ( let a = 0, q = F.length - 2; a < F.length; q = a, a += 2 ) {

					if ( ( F[ a + 1 ] > z ) !== ( F[ q + 1 ] > z ) && x < ( F[ q ] - F[ a ] ) * ( z - F[ a + 1 ] ) / ( F[ q + 1 ] - F[ a + 1 ] ) + F[ a ] ) ins = ! ins;
					if ( pad && ! near ) {

						const dx = F[ q ] - F[ a ], dz = F[ q + 1 ] - F[ a + 1 ], l2 = dx * dx + dz * dz || 1, t = Math.max( 0, Math.min( 1, ( ( x - F[ a ] ) * dx + ( z - F[ a + 1 ] ) * dz ) / l2 ) );
						near = ( F[ a ] + dx * t - x ) ** 2 + ( F[ a + 1 ] + dz * t - z ) ** 2 < pad * pad;

					}

				}

				if ( ! ins && ! near ) continue;
				// through: the id of the way the line belongs to; it runs on if that way is one of the box's single axis
				const A = b.ax[ 0 ];
				if ( through > - 2 && b.ax.length === 1 && ( A[ 2 ] === through || A[ 3 ] === through ) && Math.abs( ux * A[ 0 ] + uz * A[ 1 ] ) > 0.9 ) continue;
				return true;

			}

			return false;

		};
		const boxed = JB.length > 0;
		// Paint is not drawn where another car road's carriageway covers the line and that road comes first: a bigger
		// road over a smaller one, the wider of two of the same kind, and of two alike lying on top of each other the one
		// listed first. OSM ways that lie on one carriageway (after the base map moved them) used to paint two sets of
		// lanes over each other (Peterburi tee: eight rows of dashes on six lanes). Ways carry their id (piece index 12,
		// ghosts in gi); maps without it skip this.
		const OV = new Map(), OVC = 16;
		const ovAdd = ( ax, az, bx, bz, hw, kind, id, n = 1 ) => {

			const dx = bx - ax, dz = bz - az, L = Math.hypot( dx, dz );
			if ( L < 0.05 ) return;
			const seg = [ ax, az, dx / L, dz / L, L, hw, kind, id, n ];
			for ( let i = Math.floor( ( Math.min( ax, bx ) - hw ) / OVC ); i <= Math.floor( ( Math.max( ax, bx ) + hw ) / OVC ); i ++ ) for ( let j = Math.floor( ( Math.min( az, bz ) - hw ) / OVC ); j <= Math.floor( ( Math.max( az, bz ) + hw ) / OVC ); j ++ ) {

				const k = i * 100003 + j; let c = OV.get( k ); if ( ! c ) OV.set( k, c = [] ); c.push( seg );

			}

		};
		for ( const w of d.w || [] ) {

			if ( w[ 12 ] === undefined || w[ 0 ] > 3 || w[ 4 ] || w[ 10 ] ) continue;
			const f = w[ 7 ], wAt = widthFn( w );
			let s = w[ 11 ] ? w[ 11 ][ 1 ] : 0;
			for ( let k = 0; k + 3 < f.length; k += 2 ) {

				const L = Math.hypot( f[ k + 2 ] - f[ k ], f[ k + 3 ] - f[ k + 1 ] );
				ovAdd( f[ k ], f[ k + 1 ], f[ k + 2 ], f[ k + 3 ], ( wAt ? Math.min( wAt( s ), wAt( s + L ) ) : w[ 1 ] ) / 2, w[ 0 ], w[ 12 ], w[ 2 ] );
				s += L;

			}

		}

		if ( d.gi ) for ( let k = 0, q = 0; k < ( d.g || [] ).length; k += 10, q ++ ) { const G = d.g; if ( ! G[ k + 7 ] && G[ k + 8 ] <= 3 ) ovAdd( G[ k ], G[ k + 1 ], G[ k + 3 ], G[ k + 4 ], G[ k + 6 ], G[ k + 8 ], d.gi[ q ], d.gn ? d.gn[ q ] : 1 ); }
		// of two parallel ways of one kind the one with more lanes comes first (a slip road measured on the base map takes in the
		// main carriageway beside it and comes out wider than it is), then the wider, then the lower id; across, the wider
		const covered = ( x, z, ux, uz, kind, hw, id, n = 1 ) => {

			if ( id === undefined ) return false;
			for ( const S of OV.get( Math.floor( x / OVC ) * 100003 + Math.floor( z / OVC ) ) || [] ) {

				if ( S[ 7 ] === id ) continue;
				const t = ( x - S[ 0 ] ) * S[ 2 ] + ( z - S[ 1 ] ) * S[ 3 ];
				if ( t < 0 || t > S[ 4 ] ) continue; // flat ends: a road that only touches at its end does not count
				const e = Math.abs( ( x - S[ 0 ] ) * S[ 3 ] - ( z - S[ 1 ] ) * S[ 2 ] );
				if ( e > S[ 5 ] - 0.3 ) continue;
				const par = Math.abs( ux * S[ 2 ] + uz * S[ 3 ] ) > 0.94;
				if ( S[ 6 ] < kind ) return true;
				if ( S[ 6 ] > kind ) continue;
				if ( par ? S[ 8 ] > n || S[ 8 ] === n && ( S[ 5 ] > hw + 0.2 || S[ 5 ] >= hw - 0.2 && S[ 7 ] < id ) : S[ 5 ] > hw + 0.2 ) return true;

			}

			return false;

		};

		// The slab width read off the lidar (w[13]) runs into whatever stands beside a bridge: the twin bridge, trees, a ramp.
		// 9 m of "footway" on the Haabersti viaduct came from that. Beyond 4 m on a side (no footway on a Tallinn road bridge
		// is wider) it is a misreading: a 0.9 m concrete edge to the parapet instead (7 Dec 2026).
		// Except where the lidar shows one flat slab out to a clean edge, or OSM maps a footway bridge in the band (WIDEDECKS,
		// 18 Dec 2026): the cut took the cycle path or hard shoulder off 44 deck pieces. Y[ 4 ], Y[ 5 ]: the walk's own line.
		const deckX = w => {

			const X = w[ 13 ];
			if ( ! X ) return X;
			const hw = w[ 1 ] / 2, Y = X.slice(), V = WIDEDECKS[ w[ 7 ][ 0 ].toFixed( 1 ) + '_' + w[ 7 ][ 1 ].toFixed( 1 ) ];
			for ( const s of [ 0, 1 ] ) if ( ! Y[ 2 + s ] && Y[ s ] - hw > 4.0 ) {

				if ( V && V[ s ] ) { Y[ s ] = V[ s ]; Y[ 4 + s ] = V[ 2 + s ] || 0; Y[ 6 + s ] = 1; } else Y[ s ] = hw + 0.9;

			}


			return Y;

		};
		// 1 m rasters of this chunk: surface type (grip), and the height of the driving surface on three levels:
		// streets on the ground, bridge decks, tunnels. Where roads overlap, the one whose centre line is nearest wins.
		const N = 250, ras = new Uint8Array( N * N ), ox = c.e0 - ORIGIN_E, oz = - ( c.n0 - ORIGIN_N );
		const raisedMask = new Uint8Array( N * N ); // cells of raised pavement and islands (filled further down, with the drawing)
		const cell = ( x, z ) => [ x - ox, oz - z ]; // metres east / north inside the chunk
		// Vertical walls (src/walls.js): TC is how far the smoothed terrain is off beside them, cell by cell. Everything below
		// that asks for the terrain under the chunk gets terrain + TC, and the streets' own heights move with it first.
		const TW = c.wl && ( ( c.wl.s && c.wl.s.length ) || ( c.wl.c && c.wl.c.length ) || ( c.wl.m && c.wl.m.length ) || ( c.wl.cx && c.wl.cx.length ) ) ? prepWalls( c, c.wl, ox, oz ) : null, TC = TW ? TW.C : null;
		if ( TW ) liftData( d, TW, ( x, z ) => W.smoothAt( x, z ) );
		if ( TW && UNDER.size ) underLevels( d );
		const wallCut = TW && TW.n ? ( ax, az, bx, bz ) => crossW( TW, ax, az, bx, bz ) : null;
		const LV = [ null, null, null ], LD = [ null, null, null ], LA = [ null, null, null ];
		// a chunk this device has built before (src/bake.js, the same map and build) skips the middle of this function: its surfaces and fields come from the device's cache
		middle: { if ( c.baked ) { bakeApply( this, c, c.baked, B, g, ras, LV ); c.baked = null; c.fromBake = true; break middle; }
		// cells of a raised level laid by the round end of a deck or a raised junction disc (bit 1 deck, 2 tunnel)
		const CAP = new Uint8Array( N * N );
		const level = t => LV[ t ] || ( LD[ t ] = new Float32Array( N * N ).fill( 1e9 ), LA[ t ] = new Float32Array( N * N ).fill( NaN ), LV[ t ] = new Float32Array( N * N ).fill( NaN ) );
		let foot = null;
		const fillSeg = ( ax, az, bx, bz, hw, code, lv, ya, yb, taper = null, isFoot = false, flat = false, lim = null ) => { // (lim: [ left, right ] m from the line, a walled street's reach on each side) // (flat: a wide slab ends square, 2 m past its last point for a bend)

			const [ ai, aj ] = cell( ax, az ), [ bi, bj ] = cell( bx, bz );
			const i0 = Math.max( 0, Math.floor( Math.min( ai, bi ) - hw ) ), i1 = Math.min( N - 1, Math.ceil( Math.max( ai, bi ) + hw ) );
			const j0 = Math.max( 0, Math.floor( Math.min( aj, bj ) - hw ) ), j1 = Math.min( N - 1, Math.ceil( Math.max( aj, bj ) + hw ) );
			if ( i0 > i1 || j0 > j1 ) return;
			const dx = bi - ai, dy = bj - aj, l2 = dx * dx + dy * dy || 1;
			const V = lv === undefined ? null : level( lv ), D = V && LD[ lv ], A = V && LA[ lv ];
			// the direction of the segment (mod 180 deg; NaN for a junction disc): two ground streets that cross at heights more than
			// 2 m apart are not a junction but an underpass the map left on the ground (OSM's short tunnels under Tallinna ringtee at
			// Kanama, Lagedi tee, Peterburi tee at Loo): the upper street keeps its cells, or a trench is cut across it (map sweep, 9 Dec 2026)
			const dir = l2 > 0.01 && ( dx || dy ) ? Math.atan2( dy, dx ) : NaN;
			for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

				const px = i + 0.5, py = j + 0.5;
				const t0 = ( ( px - ai ) * dx + ( py - aj ) * dy ) / l2, t = Math.max( 0, Math.min( 1, t0 ) );
				const ex = ai + dx * t - px, ey = aj + dy * t - py, e2 = ex * ex + ey * ey;
				if ( e2 > hw * hw ) continue;
				// hw bounds the search. Use the same width as the mesh at this station.
				if ( taper && e2 > taper( t ) ** 2 ) continue;
				if ( lim ) { const lat = ( ( px - ai ) * - dy + ( py - aj ) * dx ) / Math.sqrt( l2 ); if ( lat > lim[ 0 ] || - lat > lim[ 1 ] ) continue; }
				// (a street running along the foot of a wall is drawn a little wider than it is: its cells beyond the wall are not street)
				if ( flat && Math.max( - t0, t0 - 1 ) * Math.sqrt( l2 ) > 2 ) continue;
				if ( wallCut && e2 > 0.2 && wallCut( ox + px, oz - py, ox + px + ex, oz - py - ey ) ) continue;
				const k = j * N + i;
				if ( V ) {

					const y = ya + ( yb - ya ) * t, o = V[ k ];
					let cross = false;
					if ( lv === 0 && o === o && Math.abs( y - o ) > 2 && dir === dir && A[ k ] === A[ k ] ) {

						let da = Math.abs( dir - A[ k ] ) % Math.PI; if ( da > Math.PI / 2 ) da = Math.PI - da;
						cross = da > 0.5;

					}

					if ( cross ? y > o : e2 < D[ k ] ) { if ( foot && lv === 1 ) foot[ k ] = + isFoot; D[ k ] = e2; V[ k ] = y; A[ k ] = dir; if ( lv ) CAP[ k ] = ( dir !== dir || t0 < 0 || t0 > 1 ) ? CAP[ k ] | lv : CAP[ k ] & ~ lv; }

				}
				if ( code && ( ras[ k ] === 0 || code === 1 ) ) ras[ k ] = code;

			}

		};

		const fillPoly = ( flat, code, mark = null, skip = null ) => {

			let i0 = N, i1 = 0, j0 = N, j1 = 0;
			const P = [];
			for ( let k = 0; k < flat.length; k += 2 ) { const q = cell( flat[ k ], flat[ k + 1 ] ); P.push( q ); i0 = Math.min( i0, q[ 0 ] ); i1 = Math.max( i1, q[ 0 ] ); j0 = Math.min( j0, q[ 1 ] ); j1 = Math.max( j1, q[ 1 ] ); }
			// scanline fill: the edges that cross a row are found once per row, not once per cell
			const ia = Math.max( 0, Math.floor( i0 ) ), ib = Math.min( N - 1, Math.ceil( i1 ) ), xs = [];
			for ( let j = Math.max( 0, Math.floor( j0 ) ); j <= Math.min( N - 1, Math.ceil( j1 ) ); j ++ ) {

				const py = j + 0.5;
				xs.length = 0;
				for ( let a = 0, b = P.length - 1; a < P.length; b = a ++ ) {

					if ( ( P[ a ][ 1 ] > py ) !== ( P[ b ][ 1 ] > py ) ) xs.push( ( P[ b ][ 0 ] - P[ a ][ 0 ] ) * ( py - P[ a ][ 1 ] ) / ( P[ b ][ 1 ] - P[ a ][ 1 ] ) + P[ a ][ 0 ] );

				}

				xs.sort( ( p, q ) => p - q );
				for ( let m = 0; m + 1 < xs.length; m += 2 ) {

					// a cell is inside when its centre lies in [ xs[m], xs[m+1] )
					const e = Math.min( ib, Math.ceil( xs[ m + 1 ] - 0.5 ) - 1 );
					for ( let i = Math.max( ia, Math.ceil( xs[ m ] - 0.5 ) ); i <= e; i ++ ) {

						const q = j * N + i;
						if ( skip && skip( ox + i + 0.5, oz - j - 0.5 ) ) continue; // a footway on another level (tunnel, footbridge)
						// raised pavement: the grip of a street cell stays, but the cell is raised wherever the pavement is drawn over it
						if ( mark ) { if ( ras[ q ] === 0 || ras[ q ] === code || code === 1 ) ras[ q ] = code; mark[ q ] = 1; }
						else if ( ras[ q ] === 0 || code === 1 ) ras[ q ] = code;

					}

				}

			}

		};

		// what the tyres stand on: 1 asphalt, 2 paving, 3 gravel, 4 setts, 5 sand and bare earth, 6 a grass track (0 is off the roads)
		const codeOf = ( kind, surf ) => surf === 4 ? 6 : surf === 3 ? 5 : surf === 2 ? 3 : surf === 1 ? 4 : kind === 5 ? 3 : kind === 4 ? 2 : 1;
		const LEVEL = [ 0, 1, 2 ]; // road type -> level: ground, deck, tunnel
		// Beside a deck whose slab edge the lidar measured (w[13], not joined to another deck on that side, not cut back by deckX)
		// the ground was seen: the gap filler below closes only a crack of up to 2 m there, not the gap between twin bridges. The twin one-way viaducts of Paldiski mnt at Haabersti
		// stand 3..5 m apart; the filler laid a deck-high asphalt floor over the gap (map health scan, -5263, 1536, 7.5 m over
		// the lidar; mark mxmcvlc9 "viadukt nihkes").
		let SEEN = null;
		const SLABS = []; // measured slabs: ax, az, bx, bz, half width, open left, open right
		const seenEdge = ( ax, az, bx, bz, hs, X, Y ) => SLABS.push( [ ax, az, bx, bz, hs, ! X[ 2 ] && ( Y[ 0 ] === X[ 0 ] || !! Y[ 6 ] ), ! X[ 3 ] && ( Y[ 1 ] === X[ 1 ] || !! Y[ 7 ] ) ] );
		const markSeen = () => { // after every deck is in: the band beside an open edge, less every cell inside another slab (or its seam)

			const each = ( S, R, f ) => {

				const [ ax, az, bx, bz ] = S, l = Math.hypot( bx - ax, bz - az ) || 1, ux = ( bx - ax ) / l, uz = ( bz - az ) / l;
				const [ ai, aj ] = cell( ax, az ), [ bi, bj ] = cell( bx, bz );
				const i0 = Math.max( 0, Math.floor( Math.min( ai, bi ) - R ) ), i1 = Math.min( N - 1, Math.ceil( Math.max( ai, bi ) + R ) );
				const j0 = Math.max( 0, Math.floor( Math.min( aj, bj ) - R ) ), j1 = Math.min( N - 1, Math.ceil( Math.max( aj, bj ) + R ) );
				for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

					const px = ox + i + 0.5 - ax, pz = oz - j - 0.5 - az, t = px * ux + pz * uz;
					f( j * N + i, t, l, px * uz - pz * ux ); // o > 0: left of the way (X[ 0 ])

				}

			};
			for ( const S of SLABS ) if ( S[ 5 ] || S[ 6 ] ) each( S, S[ 4 ] + 6, ( k, t, l, o ) => {

				if ( t < 0 || t > l ) return;
				if ( ( S[ 5 ] && o > S[ 4 ] + 0.05 && o <= S[ 4 ] + 6 ) || ( S[ 6 ] && - o > S[ 4 ] + 0.05 && - o <= S[ 4 ] + 6 ) ) ( SEEN || ( SEEN = new Uint8Array( N * N ) ) )[ k ] = 1;

			} );
			if ( SEEN ) for ( const S of SLABS ) each( S, S[ 4 ] + 2, ( k, t, l, o ) => { if ( t >= - 2 && t <= l + 2 && Math.abs( o ) <= S[ 4 ] + 0.05 ) SEEN[ k ] = 0; } );

		};
		const TH = d.tunH || 5; // clear height under a tunnel's roof (a pedestrian underpass is lower)
		const walls = []; // bridge and tunnel edges the car cannot cross: ax, az, ay, bx, bz, by, half width, type

		// ---- pass 1: heights and surface types (own roads, and the neighbours' roads that reach into this chunk) ----
		// (24 Dec 2026, .claude/rules/viaducts.md rule 5) Between its walls a street is street right up to them. The raster has whole metre cells and was filled to
		// the kerb + 0.25 m, so in the last 0.7 m before a ramp's wall a wheel stood by turns on the street and on the ground beside or under it: the box under the
		// wheel jumped with it and the car was thrown a metre up, on every walled ramp, as soon as it left the middle. `bankAt`: a wall that holds this segment up, per side.
		const BANKW = []; for ( let k = 0, R = d.rw || []; k < R.length; k += 8 ) if ( R[ k + 7 ] >= 0 && R[ k + 2 ] > R[ k + 6 ] - 0.1 && R[ k + 5 ] > R[ k + 6 ] - 0.1 && Math.max( R[ k + 2 ], R[ k + 5 ] ) > R[ k + 6 ] + 0.1 ) BANKW.push( ( R[ k ] + R[ k + 3 ] ) / 2, ( R[ k + 1 ] + R[ k + 4 ] ) / 2, ( R[ k + 2 ] + R[ k + 5 ] ) / 2 );
		const bankAt = ( ax, az, bx, bz, half, y ) => {

			if ( ! BANKW.length ) return null;
			const dx = bx - ax, dz = bz - az, l = Math.hypot( dx, dz ) || 1; let L = 0, R = 0;
			for ( let k = 0; k < BANKW.length; k += 3 ) {

				const px = BANKW[ k ] - ax, pz = BANKW[ k + 1 ] - az, t = ( px * dx + pz * dz ) / ( l * l );
				if ( t < - 0.6 || t > 1.6 || Math.abs( BANKW[ k + 2 ] - y ) > 1.2 ) continue;
				const lat = ( px * dz - pz * dx ) / l, a = Math.abs( lat ); // + = left of a -> b
				if ( a < half - 0.2 || a > half + 1.5 ) continue;
				if ( lat > 0 ) L = L ? Math.min( L, a ) : a; else R = R ? Math.min( R, a ) : a;

			}
			return L || R ? [ L || half + 0.25, R || half + 0.25 ] : null;

		};
		for ( const w of d.w || [] ) {

			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			const [ kind, width, , , type, , surf, flat ] = w, ys = w[ 9 ], wAt = widthFn( w );
			const code = codeOf( kind, surf );
			let sAt = w[ 11 ] ? w[ 11 ][ 1 ] : 0;
			for ( let k = 0, q = 0; k + 3 < flat.length; k += 2, q ++ ) {

				// the way is as wide here as it is drawn (it may be narrowing to the next way)
				const sA = sAt, sB = sAt + Math.hypot( flat[ k + 2 ] - flat[ k ], flat[ k + 3 ] - flat[ k + 1 ] );
				const half = ( wAt ? Math.max( wAt( sAt ), wAt( sB ) ) : width ) / 2, hw = half + ( kind >= 4 ? 0 : 0.25 );
				sAt = sB;
				if ( ys && type === 1 && w[ 13 ] ) {

					// a deck is driveable from parapet to parapet: its slab reaches w[13] = [ left, right ] of the centre line
					// (the footways beside the carriageway, the shared middle of a viaduct mapped as two ways)
					const X = deckX( w ), l = Math.hypot( flat[ k + 2 ] - flat[ k ], flat[ k + 3 ] - flat[ k + 1 ] ) || 1, o = ( X[ 0 ] - X[ 1 ] ) / 2;
					const sx = ( flat[ k + 3 ] - flat[ k + 1 ] ) / l * o, sz = - ( flat[ k + 2 ] - flat[ k ] ) / l * o, hs = ( X[ 0 ] + X[ 1 ] ) / 2 - ( X[ 2 ] && X[ 3 ] ? 0 : 0.3 );
					fillSeg( flat[ k ] + sx, flat[ k + 1 ] + sz, flat[ k + 2 ] + sx, flat[ k + 3 ] + sz, hs + 0.05, code, 1, ys[ q ], ys[ q + 1 ], null, false, true );
					seenEdge( flat[ k ] + sx, flat[ k + 1 ] + sz, flat[ k + 2 ] + sx, flat[ k + 3 ] + sz, ( X[ 0 ] + X[ 1 ] ) / 2, w[ 13 ], X );
					walls.push( flat[ k ] + sx, flat[ k + 1 ] + sz, ys[ q ], flat[ k + 2 ] + sx, flat[ k + 3 ] + sz, ys[ q + 1 ], hs, 1 );

				} else if ( ys ) {

					const taper = wAt && ! type && kind <= 3 ? t => wAt( sA + t * ( sB - sA ) ) / 2 + 0.25 : null;
					const bank = ! type && kind <= 3 ? bankAt( flat[ k ], flat[ k + 1 ], flat[ k + 2 ], flat[ k + 3 ], half, ( ys[ q ] + ys[ q + 1 ] ) / 2 ) : null;
					if ( bank ) fillSeg( flat[ k ], flat[ k + 1 ], flat[ k + 2 ], flat[ k + 3 ], Math.max( bank[ 0 ], bank[ 1 ] ) + 0.75, code, 0, ys[ q ], ys[ q + 1 ], null, false, false, bank );
					else fillSeg( flat[ k ], flat[ k + 1 ], flat[ k + 2 ], flat[ k + 3 ], hw + ( type ? 0.05 : 0 ), code, LEVEL[ type ], ys[ q ], ys[ q + 1 ], taper );
					if ( type ) walls.push( flat[ k ], flat[ k + 1 ], ys[ q ], flat[ k + 2 ], flat[ k + 3 ], ys[ q + 1 ], half, type );

				} else fillSeg( flat[ k ], flat[ k + 1 ], flat[ k + 2 ], flat[ k + 3 ], hw, code );

			}

		}

		const G = d.g || [];
		for ( let k = 0; k < G.length; k += 10 ) {
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			const type = G[ k + 7 ], hw = G[ k + 6 ];
			fillSeg( G[ k ], G[ k + 1 ], G[ k + 3 ], G[ k + 4 ], hw + 0.25 + ( type ? 0.05 : 0 ), codeOf( G[ k + 8 ], G[ k + 9 ] ), LEVEL[ type ], G[ k + 2 ], G[ k + 5 ], null, false, type === 1 && hw > 3 );
			if ( type ) walls.push( G[ k ], G[ k + 1 ], G[ k + 2 ], G[ k + 3 ], G[ k + 4 ], G[ k + 5 ], hw, type );

		}

		// the museum's paths where a neighbour's piece runs in over the seam (a footpath has no ghost): the tyres are on gravel there too
		for ( const q of d.mw || [] ) fillSeg( q[ 0 ], q[ 1 ], q[ 2 ], q[ 3 ], q[ 4 ] / 2, codeOf( 4, q[ 5 ] ) );
		for ( let k = 0; k < J.length; k += JS ) fillSeg( J[ k ], J[ k + 1 ], J[ k ], J[ k + 1 ], J[ k + 2 ] + 0.4, 1, LEVEL[ J[ k + 4 ] ], J[ k + 3 ], J[ k + 3 ] );
		// footbridges
		const carDeck = d.d?.length && LV[ 1 ] ? LV[ 1 ].slice() : null;
		if ( d.d?.length ) foot = new Uint8Array( N * N );
		for ( const [ , width, , , flat ] of d.d || [] ) for ( let k = 0; k + 5 < flat.length; k += 3 ) fillSeg( flat[ k ], flat[ k + 1 ], flat[ k + 3 ], flat[ k + 4 ], width / 2 + 0.3, 0, 1, flat[ k + 2 ], flat[ k + 5 ], null, true );
		if ( foot && LV[ 1 ] ) footBeside( LV[ 1 ], foot, carDeck, LV[ 0 ] ); // (a footway mapped as a bridge of its own beside a car deck never lies in its lanes)
		pedLevels( d, LV, level, cell, ox, oz, N, W, TC );

		// nearly parallel streets lying over each other (forks, slip lanes, twin carriageways): one surface that runs over from one to the other (forks.js)
		let FORK = null;
		const RIM = {};
		if ( LV[ 0 ] ) {

			yield; if ( ! c.alive ) return;
			const list = forkWays( d, cell ), RWS = d.rw || [], w2 = wallCut || RWS.length ? ( ai, aj, bi, bj ) => {

				const ax = ox + ai, az = oz - aj, bx = ox + bi, bz = oz - bj;
				if ( wallCut && wallCut( ax, az, bx, bz ) ) return true;
				for ( let k = 0; k < RWS.length; k += 8 ) { // ( ax, az, ay, bx, bz, by, ground, room )

					const px = RWS[ k ], pz = RWS[ k + 1 ], qx = RWS[ k + 3 ], qz = RWS[ k + 4 ], s = ( x, z ) => ( qx - px ) * ( z - pz ) - ( qz - pz ) * ( x - px ) > 0, t = ( x, z ) => ( bx - ax ) * ( z - az ) - ( bz - az ) * ( x - ax ) > 0;
					if ( s( ax, az ) !== s( bx, bz ) && t( px, pz ) !== t( qx, qz ) ) return true;

				}
				return false;

			} : null;
			FORK = yield* blendForks( list, LV[ 0 ], LA[ 0 ], N, w2, tick, RIM );
			yield; if ( ! c.alive ) return;

		}

		// The round end of a deck (or a raised junction disc) where a ramp on the ground goes on from it: the ground street
		// carries the car there. The flat cap, half the slab wide, lay over the ramp's slope and made a 0.3 m step on it
		// (Pärnu mnt at Tallinn-Väike, map sweep 9 Dec 2026). Done after every way is in: the ways come in no set order.
		if ( LV[ 0 ] ) for ( const lv of [ 1, 2 ] ) if ( LV[ lv ] ) {

			const V = LV[ lv ], G0 = LV[ 0 ];
			dropCaps( V, G0, CAP, foot, lv ); // (a footbridge's end beside a street stands higher over it: an unseen 0.74 m step on the lane, 6541,-2065)

		}

		yield; if ( ! c.alive ) return;
		const fillers = [];
		if ( LV[ 1 ] ) {

			// one viaduct is often mapped as several parallel ways: close the gaps of up to 6 m between their decks
			const V = LV[ 1 ];
			markSeen();
			for ( let pass = 0; pass < 2; pass ++ ) {

				const add = [];
				// (beside a measured slab edge only a crack of up to 2 m closes: one slab the lidar read a little short; not over a ground street at about that
				// height: a ramp going on from the decks' ends)
				for ( let j = 3; j < N - 3; j ++ ) { if ( ( j & 7 ) === 0 && tick() ) { yield; if ( ! c.alive ) return; } gapRow( V, SEEN, LV[ 0 ], N, j, add ); }

				for ( let q = 0; q < add.length; q += 2 ) { V[ add[ q ] ] = add[ q + 1 ]; fillers.push( add[ q ] ); if ( ! ras[ add[ q ] ] ) ras[ add[ q ] ] = 1; }

			}
			// a gap just on the limit, slanting across the cells, was closed on every second cell only: a chequerboard of holes in the
			// Pirita bridge's median with the river showing through (18 Dec 2026). A cell with filled deck on three sides closes too
			for ( let pass = 0, K = fillers.slice(); pass < 8 && K.length; pass ++ ) {

				const next = [];
				for ( const f of K ) for ( const o of [ 1, - 1, N, - N ] ) {

					const k = f + o, i = k % N, j = ( k - i ) / N;
					if ( V[ k ] === V[ k ] || i < 3 || j < 3 || i >= N - 3 || j >= N - 3 ) continue;
					let n = 0, y = 0;
					for ( const q of [ 1, - 1, N, - N ] ) if ( Math.abs( V[ k + q ] - V[ f ] ) < 0.6 ) { n ++; y += V[ k + q ]; }
					if ( n < 3 || ( LV[ 0 ] && Math.abs( LV[ 0 ][ k ] - y / n ) < 0.6 ) ) continue;
					V[ k ] = y / n; fillers.push( k ); next.push( k ); if ( ! ras[ k ] ) ras[ k ] = 1;

				}
				K = next;

			}

		}

		// a port's flat quays: every street there lies on the (flattened) quay, whatever height its junctions or the lidar gave it
		if ( LV[ 0 ] && W.harbourBits( key ) ) {

			const V = LV[ 0 ];
			for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) {

				const k = j * N + i;
				if ( V[ k ] !== V[ k ] ) continue;
				const x = ox + i + 0.5, z = oz - j - 0.5;
				if ( W.harbourFlat( x, z ) ) { const b = W.smoothAt( x, z ); V[ k ] = d.climb ? onClimb( d.climb, x, z, b ) : b; if ( FORK ) FORK[ k ] = 0; } // (a ship's ramp keeps its own slope over the quay, and the street that climbs to it)

			}

		}

		// a hand tunnel ends square at its mouths: the raster's round cap reached 2.5 m out, where no floor is drawn (a hole to the sky)
		if ( d.tunH && LV[ 2 ] ) for ( let k = 0, M = d.tm; k < M.length; k += 6 ) {

			const [ mi, mj ] = cell( M[ k ], M[ k + 1 ] ), R = M[ k + 5 ] + 2;
			for ( let j = Math.max( 0, Math.floor( mj - R ) ); j <= Math.min( N - 1, mj + R ); j ++ ) for ( let i = Math.max( 0, Math.floor( mi - R ) ); i <= Math.min( N - 1, mi + R ); i ++ ) if ( ( ox + i + 0.5 - M[ k ] ) * M[ k + 3 ] + ( oz - j - 0.5 - M[ k + 1 ] ) * M[ k + 4 ] < - 0.3 ) LV[ 2 ][ j * N + i ] = NaN;

		}
		c.fork = FORK; c.surf = ras; c.up = raisedMask; c.roadY = LV[ 0 ]; c.deck = LV[ 1 ]; c.footDeck = foot; c.tun = LV[ 2 ]; c.tunH = TH; c.walls = walls.length ? walls : null;
		yield; if ( ! c.alive ) return;
		// ---- the ground takes the shape of the streets: raised or cut to the road, blending out over 12 m ----
		// Retaining walls (d.rw, prepare-extra): a street on an embankment or in a cutting with no room for a bank. Outside a
		// wall the ground stays the terrain (a strip of cells seeded with no offset), so the bank does not spread onto the street
		// beside it. The ground mesh (5 m) cannot show a wall, so for the picture the walled street's own cells do not shape the
		// ground at all (c.vadj): it lies flat at the foot of the wall, and in a cutting it is cut away (mask) to show the floor.
		// Rock cuttings (CUT, per chunk: 12 numbers a segment, the map's 8 + the shoulder's width and the rock's top at both ends) are laid after
		// the map's own walls: rw from index CUT0 on are those; SH holds their shoulders.
		let RW = d.rw && d.rw.length ? d.rw : null, CUT0 = RW ? RW.length : 0, SH = null;
		{

			const X = CUT[ key ];
			if ( X && X.length ) {

				RW = RW ? RW.slice() : []; SH = [];
				for ( let k = 0; k < X.length; k += 12 ) { const r = RW.length; for ( let q = 0; q < 8; q ++ ) RW.push( X[ k + q ] ); SH.push( X[ k + 8 ], X[ k + 9 ], X[ k + 10 ], X[ k + 11 ] ); if ( WLV.size ) { RW[ r + 2 ] -= levelShift( RW[ r ], RW[ r + 1 ], RW[ r + 2 ] ); RW[ r + 5 ] -= levelShift( RW[ r + 3 ], RW[ r + 4 ], RW[ r + 5 ] ); } } // (a cutting's floor moves with a way-levels fix beside it)

			}

		}

		// how many cutting segments meet at each end point (1: the rock ends there)
		const cutEnds = new Map();
		for ( let k = CUT0; RW && k < RW.length; k += 8 ) for ( const q of [ 0, 3 ] ) { const e = Math.round( RW[ k + q ] * 10 ) + ',' + Math.round( RW[ k + q + 1 ] * 10 ); cutEnds.set( e, ( cutEnds.get( e ) || 0 ) + 1 ); }
		// a cutting run joined to a walls.js face (facades.py) carries on as that wall: no buttress there
		const WLS = c.wl && c.wl.s;
		for ( let k = 0; WLS && k < WLS.length; k += 5 ) for ( const q of [ 0, 2 ] ) { const e = Math.round( WLS[ k + q ] * 10 ) + ',' + Math.round( WLS[ k + q + 1 ] * 10 ); if ( cutEnds.has( e ) ) cutEnds.set( e, cutEnds.get( e ) + 1 ); }
		let seedRW = null, seedY = null, corr = null, corrW = null, corrS = null, corrA = null, corrY = null, seedP = null, seedPY = null, seedPO = null;
		if ( RW && LV[ 0 ] ) {

			const V = LV[ 0 ];
			seedRW = new Uint8Array( N * N ); seedY = new Float32Array( N * N ); corr = new Uint8Array( N * N ); corrW = new Uint8Array( N * N ); corrS = new Uint8Array( N * N ); corrA = new Float32Array( N * N ).fill( NaN ); corrY = new Float32Array( N * N ).fill( 1e9 ); seedP = new Uint8Array( N * N ); seedPY = new Float32Array( N * N ); seedPO = new Float32Array( N * N ); // corr: 1 walled street, 2 walled street in a cutting
			const band = ( ax, az, bx, bz, o0, o1, fn, ea = 0, eb = 0 ) => {

				// cells between lateral offsets o0..o1 (outside positive) of the wall segment a -> b
				const l = Math.hypot( bx - ax, bz - az ) || 1, ux = ( bx - ax ) / l, uz = ( bz - az ) / l, lx = uz, lz = - ux;
				const xs = [ ax + lx * o0 - ux * ea, ax + lx * o1 - ux * ea, bx + lx * o0 + ux * eb, bx + lx * o1 + ux * eb ], zs = [ az + lz * o0 - uz * ea, az + lz * o1 - uz * ea, bz + lz * o0 + uz * eb, bz + lz * o1 + uz * eb ];
				const [ i0, j1 ] = cell( Math.min( ...xs ), Math.min( ...zs ) ), [ i1, j0 ] = cell( Math.max( ...xs ), Math.max( ...zs ) );
				for ( let j = Math.max( 0, Math.floor( j0 ) ); j <= Math.min( N - 1, Math.ceil( j1 ) ); j ++ ) for ( let i = Math.max( 0, Math.floor( i0 ) ); i <= Math.min( N - 1, Math.ceil( i1 ) ); i ++ ) {

					const x = ox + i + 0.5, z = oz - j - 0.5, t = ( x - ax ) * ux + ( z - az ) * uz, o = ( x - ax ) * lx + ( z - az ) * lz;
					if ( t < - 0.5 - ea || t > l + 0.5 + eb || o < o0 || o > o1 ) continue;
					fn( j * N + i, x, z, o, t / l );

				}

			};

			// (map health scan find 5851,-488, 17 Dec 2026) Where two rock segments meet at a convex corner (the rock turning back
			// from the road, a bus stop pocket), the cells on the floor side beyond both ends were in neither inside band: the
			// ground there stood up through the asphalt in 1 m steps. At a joint of two cutting segments the inside band goes on
			// 6 m past the end, over cells no wall's outside holds (at a concave corner those are the other segment's rock), ground or
			// a street at the floor's level (not a drive climbing out of the cutting: that took a 0.25 m step at 5970,-428).
			const joint = ( k, e ) => { // a convex joint (the rock turns away from the floor by 10 deg or more) at end e (0: a, 3: b) of segment k

				const ux = RW[ k + 3 ] - RW[ k ], uz = RW[ k + 4 ] - RW[ k + 1 ], ul = Math.hypot( ux, uz ) || 1, px = RW[ k + e ], pz = RW[ k + e + 1 ];
				for ( let m = CUT0; m < RW.length; m += 8 ) {

					if ( m === k ) continue;
					const f = e === 0 ? 3 : 0; // the other segment's end that meets this one
					if ( Math.abs( RW[ m + f ] - px ) > 0.05 || Math.abs( RW[ m + f + 1 ] - pz ) > 0.05 ) continue;
					const vx = RW[ m + 3 ] - RW[ m ], vz = RW[ m + 4 ] - RW[ m + 1 ], vl = Math.hypot( vx, vz ) || 1;
					// the later segment turned to the rock's side (left: lx = uz, lz = - ux) of the earlier one
					const s = e === 3 ? ( vx * uz - vz * ux ) / vl / ul : ( ux * vz - uz * vx ) / vl / ul;
					if ( s > 0.17 ) return true;

				}
				return false;

			};
			// outside first (all walls), then inside, where no wall's outside is
			for ( let pass = 0; pass < 2; pass ++ ) for ( let k = 0; k < RW.length; k += 8 ) {

				const ax = RW[ k ], az = RW[ k + 1 ], ay = RW[ k + 2 ], bx = RW[ k + 3 ], bz = RW[ k + 4 ], by = RW[ k + 5 ], fy = RW[ k + 6 ], room = RW[ k + 7 ];
				// the wall across the street is none (false-walls.py): the land goes on level there, so only the strip along this wall goes
				// down to its foot (the whole street did, and the 5 m ground showed pits past its far edge: 2893,314)
				const one = k < CUT0 && d.rwGone && d.rwGone.some( w => ( w[ 3 ] - w[ 0 ] ) * ( bx - ax ) + ( w[ 4 ] - w[ 1 ] ) * ( bz - az ) < 0 && Math.hypot( w[ 0 ] + w[ 3 ] - ax - bx, w[ 1 ] + w[ 4 ] - az - bz ) < 32 );
				// outside: the ground at the level found there (a street beside a ramp, the ground over a cutting), 15 m out at
				// least: the smoothed terrain model spreads a bank about that far
				if ( pass === 0 ) band( ax, az, bx, bz, 0.3, Math.max( 15, Math.abs( room ) + 6 ), ( q, x, z, o ) => {

					if ( V[ q ] === V[ q ] ) return;
					let yo = fy;
					// (map health scan find 6400,-441, 18 Dec 2026) over a rock cutting a street may run higher than the rock's edge
					// (Laagna tee's slip roads, 1..3 m): level ground at the edge's height right up to it left the street on a dam with its
					// pavements sunk beside it. The ground climbs from the rock's edge to the first street behind it
					if ( k >= CUT0 ) {

						const L = Math.hypot( bx - ax, bz - az ) || 1, lx = ( bz - az ) / L, lz = - ( bx - ax ) / L;
						for ( let e = 1; e <= 26; e ++ ) {

							const i = Math.floor( x + lx * ( e - o ) - ox ), j = Math.floor( oz - ( z + lz * ( e - o ) ) );
							if ( i < 0 || j < 0 || i >= N || j >= N ) continue;
							const v = V[ j * N + i ];
							if ( v !== v ) continue;
							if ( v > fy + 0.3 && v < fy + 4 ) { if ( o > e + 4 && o > 15 ) return; yo = fy + ( v - fy ) * Math.min( 1, Math.max( 0, o - 1 ) / Math.max( 1, e - 2 ) ); }
							break;

						}

					}
					// A map wall has one foot level a segment ( fy ): along a street that climbs beside it the strip between its kerb and the wall lay in
					// treads as long as the segments, up to 0.45 m over the asphalt (378,1071, map regression, 21 Dec 2026). By a street at the foot's
					// level the ground is at the street's own.
					else yo = footLevel( V, N, x - ox, oz - z, ( bz - az ) / ( Math.hypot( bx - ax, bz - az ) || 1 ), ( bx - ax ) / ( Math.hypot( bx - ax, bz - az ) || 1 ), fy );
					seedRW[ q ] = 1; seedY[ q ] = yo - W.smoothAt( x, z ) - ( TC ? TC[ q ] : 0 );

				} );
				// inside: the walled street. Between its kerb and the wall (and between two carriageways in one cutting or on one
				// bank) the ground is at the street's own level, for driving and for what lies on the ground
				else band( ax, az, bx, bz, k >= CUT0 ? - 40 : - 22, 0.3, ( q, x, z, o, t ) => {

					const lk = Math.hypot( bx - ax, bz - az ) || 1;
					if ( t < - 0.5 / lk || t > 1 + 0.5 / lk ) { if ( seedRW[ q ] || o > - 0.5 || Math.abs( V[ q ] - ( t < 0 ? ay : by ) ) > 0.3 ) return; t = t < 0 ? 0 : 1; } // past a joint's end (above)
					// (a street up beside the cutting may have a map wall of its own, whose outside reaches down here: the cutting's floor wins)
					if ( seedRW[ q ] ) { if ( k < CUT0 ) return; seedRW[ q ] = 0; }
					// (a rock cutting: its shoulder and the edge of the lanes are floor; the median beyond the carriageway stays ground)
					// A footpath or stairs coming down the rock to the shoulder (a bus stop) is in the street raster at its own
					// height, half way up: within the shoulder it counts as floor too, or the ground stood there as a heap.
					const sh = k >= CUT0 ? SH[ ( k - CUT0 ) / 2 ] + ( SH[ ( k - CUT0 ) / 2 + 1 ] - SH[ ( k - CUT0 ) / 2 ] ) * t : 0, yw = ay + ( by - ay ) * t;
					const own = V[ q ] !== V[ q ] || ( k >= CUT0 && o > - ( sh + 0.8 ) && V[ q ] > yw + 0.6 ), y = own ? ( o > ( k >= CUT0 ? - ( sh + 6 ) : - 16 ) ? yw : NaN ) : V[ q ]; // 6 m on under the lanes: where the street is drawn narrower than mapped, no ground may show
					if ( y !== y ) {

						// The median between two carriageways in one cutting is level with them (Laagna tee: a flat strip of grass at
						// road level). Left to the terrain, the smoothed rock tops on both sides heaped it 1..2.5 m up and the lanes'
						// edges climbed it as grey shards (clash robot, 10 Dec 2026). A median cell is one with the other carriageway
						// beyond it within 25 m, at the floor's level; it seeds the picture's ground too (seedP 2), not only the physics.
						if ( k < CUT0 || V[ q ] === V[ q ] || ( seedP[ q ] && o <= seedPO[ q ] ) ) return;
						let other = false, vo = 0, eo = 0;
						const L = Math.hypot( bx - ax, bz - az ) || 1, lx = ( bz - az ) / L, lz = - ( bx - ax ) / L;
						for ( let e = 1; e <= 25 && ! other; e ++ ) {

							const i = Math.floor( x - lx * e - ox ), j = Math.floor( oz - ( z - lz * e ) );
							if ( i < 0 || j < 0 || i >= N || j >= N ) break;
							const v = V[ j * N + i ];
							if ( v === v ) { if ( Math.abs( v - yw ) < 1.5 ) { other = true; vo = v; eo = e; } else break; }

						}
						if ( ! other ) return;
						// (Kaardipatrull mxnlg9fx, 16 Dec 2026) the median's level: between the two carriageways straight across it, not
						// the wall's floor where the cell projects onto it: at a cutting's mouth the wall turns away, the cell projected
						// onto it 15 m along, and on a climbing road the crossover lay 0.5 m under both carriageways. The other side's
						// street across and this side's street (towards the wall), by distance; the wall's floor only when this side
						// leaves the chunk.
						let yo = vo;
						for ( let e = 1; e <= 25; e ++ ) {

							const i = Math.floor( x + lx * e - ox ), j = Math.floor( oz - ( z + lz * e ) );
							if ( i < 0 || j < 0 || i >= N || j >= N ) { yo = ( vo + yw ) / 2; break; }
							const v = V[ j * N + i ];
							if ( v === v ) { if ( Math.abs( v - yw ) < 1.5 ) yo = v + ( vo - v ) * e / ( e + eo ); break; }

						}
						seedP[ q ] = 2; seedPO[ q ] = o; seedPY[ q ] = yo - 0.05 - W.smoothAt( x, z ) - ( TC ? TC[ q ] : 0 );
						return;

					}
					// corr: 1 walled street (on a bank or beside a lower one), 2 in a cutting
					if ( one && o < - 2.5 ) return;
					if ( o > - 1.2 || Math.abs( y - fy ) > 0.8 ) { corr[ q ] = Math.max( corr[ q ], y < fy - 0.5 ? 2 : 1 ); corrY[ q ] = Math.min( corrY[ q ], fy ); if ( o > - 1.5 ) corrW[ q ] = 1; else if ( ! corrS[ q ] ) {

						// up on a bank walled on both sides (a wall facing this one also has the cell inside): its carriageways,
						// the median between them, the verges. A car park in the 16 m band of one wall stays at the foot
						const ang = Math.atan2( bz - az, bx - ax );
						if ( corrA[ q ] !== corrA[ q ] ) corrA[ q ] = ang;
						else if ( Math.abs( Math.atan2( Math.sin( ang - corrA[ q ] ), Math.cos( ang - corrA[ q ] ) ) ) > 2.3 ) corrS[ q ] = 1;

					} }
					if ( own && Math.abs( yw - fy ) > 0.8 && ( ! seedP[ q ] || o > seedPO[ q ] ) ) { seedP[ q ] = 1; seedPO[ q ] = o; seedPY[ q ] = yw - W.smoothAt( x, z ) - ( TC ? TC[ q ] : 0 ); }

				}, k >= CUT0 && joint( k, 0 ) ? 6 : 0, k >= CUT0 && joint( k, 3 ) ? 6 : 0 );
				if ( ( k / 8 & 3 ) === 3 && tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			}

		}

		// The base map's carriageways, medians and islands (and its footways close to a car road) are wider than the street
		// raster: past the raster the ground rose with its 12 m blend, so on a street in a cutting or under a viaduct the
		// abutments' banks came out over the drawn lanes as grey heaps, and the asphalt drawn on them climbed with them
		// (Pärnu mnt over Järvevana tee, 7 Dec 2026). Those polygons count as street for the ground: flat at the nearest
		// street's level, and the blend starts 1.2 m beyond their edge.
		// (Kaardipatrull mxjjixy4, mxn8x0ny, 14 Dec 2026) The same under a railway viaduct (src/structures-data.json): the map
		// build cut the base map along its deck, so under the Endla / Tehnika bridge the embankment's slope came down to the
		// lane edge and the lanes beside it ran on the bank. Under a deck the ground is open and level with the street up to
		// the abutment walls (structures.js takes them down deep enough), so the outline counts as street too.
		const SO = [];
		for ( const b of [ ...STRUCT.b, ...STRUCT_HAND.b ] ) {

			if ( b.g || ! b.o || b.o.length < 3 || levelCrossing( b ) ) continue;
			let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
			for ( const p of b.o ) { x0 = Math.min( x0, p[ 0 ] ); x1 = Math.max( x1, p[ 0 ] ); z0 = Math.min( z0, p[ 1 ] ); z1 = Math.max( z1, p[ 1 ] ); }
			if ( x1 < ox || x0 > ox + N || z1 < oz - N || z0 > oz ) continue;
			SO.push( [ 9, b.o.flat() ] );

		}
		if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

		let AM = null;
		// A4: cells of the base map's carriageway (type 4, bit 1) and of its islands and footways (bit 2), for the kerbs below.
		// OSM street-side parking (type 3) counts as carriageway: there is no kerb between the lane and the parking lane
		// (Telliskivi, Kaardipatrull mxnajun1). So does a base map yard or car park (type 0) lying right against the carriageway
		// with no footway between: the car park is flush with the street (Kristiine, Kaardipatrull mxn52trx)
		const A4 = d.a && d.a.length ? new Uint8Array( N * N ) : null;
		const T4 = A4 ? new Uint8Array( N * N ) : null; // 1 the base map's asphalt (carriageway 4, OSM parking 3, yards 0): a gravel track across it goes under (xing); 2 its paving and footways (1, 2, 5, 6): a track of setts, gravel, sand or turf goes under
		if ( A4 ) for ( const [ type, flat ] of d.a ) {

			if ( type !== 4 && type !== 3 && type !== 0 && type !== 1 && type !== 2 && type !== 5 && type !== 6 ) continue;
			const bit = type === 4 || type === 3 || type === 0 ? 1 : type === 1 ? 0 : 2; // (type 1, a paved yard, only for T4)
			scanFill( flat, ox, oz, N, A4, bit, true, T4, bit === 1 ? 1 : 2 );
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

		}

		if ( ( d.a && d.a.length || SO.length ) && LV[ 0 ] ) {

			AM = new Uint8Array( N * N );
			for ( const [ type, flat ] of ( d.a || [] ).concat( SO ) ) {

				if ( type !== 4 && type !== 2 && type !== 5 && type !== 6 && type !== 9 ) continue;
				if ( type !== 9 && AM_SKIP.some( q => Math.abs( q[ 0 ] - flat[ 0 ] ) < 150 && Math.abs( q[ 1 ] - flat[ 1 ] ) < 150 && inHandPoly( flat, q[ 0 ], q[ 1 ] ) ) ) continue;
				scanFill( flat, ox, oz, N, AM, type === 9 ? 3 : type === 5 || type === 6 ? 2 : 1, false );

				if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			}

		}

		// two-pass chamfer distance transform that carries the height offset of the nearest source cell; returns the
		// offset blended out over 12 m (null when nothing moves)
		const siteLevel = this.level; // a place that lays its own road on the bare terrain (Laitse's tracks): 1 where the streets must not move the ground
		// the streets past the seam shape this chunk's ground too (rim-seeds.js); not beside a wall or a cutting: there a level ends at the wall
		let rim = [];
		{

			const P = [], quay = W.harbourBits( key ), onQuay = ( x, z, y ) => { if ( ! quay || ! W.harbourFlat( x, z ) ) return y; const b = W.smoothAt( x, z ); return d.climb ? onClimb( d.climb, x, z, b ) : b; };
			for ( let k = 0; k < G.length; k += 10 ) if ( ! G[ k + 7 ] ) P.push( [ G[ k ], G[ k + 1 ], G[ k + 2 ], G[ k + 3 ], G[ k + 4 ], G[ k + 5 ], G[ k + 6 ] + 0.25 ] );
			for ( const w of d.w || [] ) if ( ! w[ 4 ] && w[ 0 ] <= 3 && Array.isArray( w[ 9 ] ) ) for ( let k = 0, q = 0, f = w[ 7 ]; k + 3 < f.length; k += 2, q ++ ) P.push( [ f[ k ], f[ k + 1 ], onQuay( f[ k ], f[ k + 1 ], w[ 9 ][ q ] ), f[ k + 2 ], f[ k + 3 ], onQuay( f[ k + 2 ], f[ k + 3 ], w[ 9 ][ q + 1 ] ), w[ 1 ] / 2 + 0.25 ] );
			// (over the edge of a 2 km terrain tile the next one may not be in yet, and the coarse map answers: then the terrain at the seam itself counts)
			rim = rimSeeds( { N, ox, oz, pieces: P, base: ( x, z ) => { const y = W.smoothAt( x, z ); return W.tiles.get( W._sk )?.data ? y : W.smoothAt( Math.min( ox + N - 0.01, Math.max( ox + 0.01, x ) ), Math.min( oz - 0.01, Math.max( oz - N + 0.01, z ) ) ); } } );
			// (a chunk with walls took none of them at all, however far off they stood: faces of up to 1.25 m along its seams, 134,250; 13750,-1944)
			if ( TC || corr || RW ) rim = clearOf( rim, { N, ox, oz, walls: [ ...( RW || [] ), ...( d.rw || [] ) ], held: k => TC && Math.abs( TC[ k ] ) > 0.03 || corr && corr[ k ] } );

		}
		const spread = function* ( use, phys = false ) {

			const V = LV[ 0 ] || new Float32Array( N * N ).fill( NaN ), dist = new Float32Array( N * N ).fill( 1e9 ), del = new Float32Array( N * N ), src = new Int32Array( N * N ).fill( - 1 );
			let any = false;
			for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) {

				if ( i === 0 && ( j & 1 ) === 0 && tick() ) { yield; if ( ! c.alive ) return null; sliceT = performance.now(); }
				const k = j * N + i, v = V[ k ];
				src[ k ] = k;
				if ( seedP && seedP[ k ] && ( phys || seedP[ k ] === 2 ) ) { dist[ k ] = 0; del[ k ] = seedPY[ k ]; any = true; continue; }
				if ( seedRW && seedRW[ k ] ) { dist[ k ] = 0; del[ k ] = seedY[ k ]; if ( Math.abs( seedY[ k ] ) > 0.03 ) any = true; continue; }
				if ( v !== v || ! use( k ) ) continue;
				const dl = v - W.smoothAt( ox + i + 0.5, oz - j - 0.5 ) - ( TC ? TC[ k ] : 0 );
				dist[ k ] = 0; del[ k ] = dl;
				if ( Math.abs( dl ) > 0.03 ) any = true;

			}

			const rimIn = () => { for ( let q = 0; q < rim.length; q += 3 ) if ( rim[ q + 1 ] < dist[ rim[ q ] ] ) { const k = rim[ q ]; dist[ k ] = rim[ q + 1 ]; del[ k ] = rim[ q + 2 ]; src[ k ] = - 1; if ( Math.abs( del[ k ] ) > 0.03 ) any = true; } };
			rimIn();
			if ( ! any ) return TC ? TC.slice() : null;
			yield; if ( ! c.alive ) return null;
			for ( let j = 0; j < N; j ++ ) { if ( ( j & 3 ) === 0 && tick() ) { yield; if ( ! c.alive ) return null; } relaxUp( dist, del, src, N, j ); }
			yield; if ( ! c.alive ) return null;
			for ( let j = N - 1; j >= 0; j -- ) { if ( ( j & 3 ) === 0 && tick() ) { yield; if ( ! c.alive ) return null; } relaxDown( dist, del, src, N, j ); }

			yield; if ( ! c.alive ) return null;
			let pad = 0;
			if ( AM ) {

				// the base map's street polygons take the nearest street's offset and become sources themselves (footways only
				// within 6 m of a street), then the distances are measured again from their edges
				pad = 1.2;
				for ( let k = 0; k < N * N; k ++ ) {

					if ( dist[ k ] === 0 ) continue;
					if ( AM[ k ] && dist[ k ] < ( AM[ k ] === 2 ? 6 : 18 ) && ( ! corr || ! corr[ k ] ) ) {

						dist[ k ] = 0;
						// under a viaduct: level with the nearest street (its absolute height), not the raw ground + its offset
						if ( AM[ k ] === 3 && src[ k ] >= 0 ) { const q = src[ k ], qi = q % N, qj = ( q - qi ) / N, i = k % N, j = ( k - i ) / N; del[ k ] = del[ q ] + W.smoothAt( ox + qi + 0.5, oz - qj - 0.5 ) + ( TC ? TC[ q ] : 0 ) - W.smoothAt( ox + i + 0.5, oz - j - 0.5 ) - ( TC ? TC[ k ] : 0 ); }

					} else dist[ k ] = 1e9;

				}
				rimIn();

				yield; if ( ! c.alive ) return null;
				for ( let j = 0; j < N; j ++ ) { if ( ( j & 3 ) === 0 && tick() ) { yield; if ( ! c.alive ) return null; } relaxUp( dist, del, src, N, j ); }

				yield; if ( ! c.alive ) return null;
				for ( let j = N - 1; j >= 0; j -- ) { if ( ( j & 3 ) === 0 && tick() ) { yield; if ( ! c.alive ) return null; } relaxDown( dist, del, src, N, j ); }

				yield; if ( ! c.alive ) return null;

			}

			const adj = new Float32Array( N * N );
			for ( let k = 0; k < N * N; k ++ ) { if ( ( k & 8191 ) === 8191 && tick() ) { yield; if ( ! c.alive ) return null; } const t = Math.min( 1, Math.max( 0, dist[ k ] - pad ) / 12 ); adj[ k ] = del[ k ] * ( 1 - t * t * ( 3 - 2 * t ) ) + ( TC ? TC[ k ] : 0 ); }
			if ( siteLevel ) for ( let k = 0; k < N * N; k ++ ) if ( adj[ k ] !== 0 ) { const f = siteLevel( ox + k % N + 0.5, oz - Math.floor( k / N ) - 0.5 ); if ( f > 0 ) adj[ k ] *= 1 - f; }
			// Limit the correction to the two surveyed sites and leave road cells
			// alone. Apply it in both the physics and the visual pass.
			const bank = ox < 5235 && ox + N > 5163 && oz > -3369 && oz - N < -3299;
			const yard = ox < 4500 && ox + N > 3790 && oz > 1380 && oz - N < 1480;
			if ( bank || yard ) for ( let j = 0; j < N; j ++ ) {

				const z = oz - j - 0.5;
				if ( bank ? z < -3369 || z > -3299 : z < 1380 || z > 1480 ) continue;
				for ( let i = 0; i < N; i ++ ) {

					const k = j * N + i, x = ox + i + 0.5;
					if ( Number.isFinite( V[ k ] ) || ( bank ? x < 5163 || x > 5235 : x < 3790 || x > 4500 ) ) continue;
					const base = W.smoothAt( x, z ), y = base + adj[ k ];
					adj[ k ] = ( bank ? bankHeight( x, z, y ) : yardHeight( YARD, x, z, y ) ) - base;

				}

			}
			return adj;

		};

		if ( LV[ 0 ] || rim.length ) {

			c.adj = yield* spread( () => true, true );
			if ( ! c.alive ) return;
			if ( corr ) {

				yield; if ( ! c.alive ) return;
				const A = ( yield* spread( k => ! corr[ k ] ) ) || new Float32Array( N * N );
				if ( ! c.alive ) return;
				// under a walled street the ground lies at the lowest foot of its walls: a mesh vertex in there must not stand
				// higher than the ground outside, or its triangles show past the wall
				for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) { const k = j * N + i; if ( corr[ k ] === 1 && corrY[ k ] < 1e8 ) A[ k ] = corrY[ k ] - W.smoothAt( ox + i + 0.5, oz - j - 0.5 ); }
				c.vadj = A; c.corr = corr; c.corrW = corrW; c.corrS = corrS;

			}

		} else if ( TC ) c.adj = TC.slice();

		c.tw = TW;
		c.shaped = true;
		yield; if ( ! c.alive ) return;
		// tunnel mouths: where the ground would hang into the tunnel, it is cut away
		if ( LV[ 2 ] || corr ) {

			const V = LV[ 2 ] || new Float32Array( 0 ), data = new Uint8Array( N * N * 4 );
			let any = false;
			const beyondMouth = ( x, z ) => { for ( let k = 0, M = d.tm; k < M.length; k += 6 ) if ( ( x - M[ k ] ) * M[ k + 3 ] + ( z - M[ k + 1 ] ) * M[ k + 4 ] < 0 && Math.hypot( x - M[ k ], z - M[ k + 1 ] ) < 8 ) return true; return false; };
			if ( corr ) for ( let k = 0; k < N * N; k ++ ) if ( corr[ k ] >= 2 ) { data[ k * 4 ] = 255; any = true; }
			for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) {

				if ( i === 0 && ( j & 7 ) === 0 && tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }
				const k = j * N + i; let v = V[ k ];
				if ( d.tunH && v !== v && ! beyondMouth( ox + i + 0.5, oz - j - 0.5 ) ) for ( let jj = Math.max( 0, j - 1 ); jj <= Math.min( N - 1, j + 1 ); jj ++ ) for ( let ii = Math.max( 0, i - 1 ); ii <= Math.min( N - 1, i + 1 ); ii ++ ) { const t = V[ jj * N + ii ]; if ( t === t ) v = t; } // a cell more, or the ground pokes through the walls
				if ( v === undefined || v !== v ) continue;
				// the ground mesh is a 5 m grid: between a point down in the cutting and one up on the surface it slopes through
				// the tunnel box. So the lowest ground within a grid step decides, not the ground right here.
				const gx = ox + i + 0.5, gz = oz - j - 0.5;
				const low = Math.min( W.height( gx, gz ), W.heightSmooth( gx, gz ), W.height( gx - 5, gz ), W.height( gx + 5, gz ), W.height( gx, gz - 5 ), W.height( gx, gz + 5 ),
					W.height( gx - 5, gz - 5 ), W.height( gx + 5, gz - 5 ), W.height( gx - 5, gz + 5 ), W.height( gx + 5, gz + 5 ) );
				if ( low < v + TH + 0.4 ) { data[ k * 4 ] = 255; any = true; }

			}

			if ( any ) { c.mask = new THREE.DataTexture( data, N, N ); c.mask.needsUpdate = true; W.setMask( key, c.mask ); }

		}

		// Vertical walls: the 5 m ground mesh cannot break along a wall, so it is cut away within 7.6 m of one and a fine
		// ground that does is laid there (src/walls.js), with the wall face between the two levels; the faces are solid.
		if ( TW && TW.n ) {

			const data = c.mask ? c.mask.image.data : new Uint8Array( N * N * 4 ), XM = W.ownMask ? W.ownMask( key ) : null;
			c.wallMat = W.groundMat( key, c.gcTex || null );
			// In a cutting (corr 2) the picture's offsets (vadj) are not the floor: those cells are cut away, and vadj there
			// spreads from the ground outside, up to the rock's top. A wall of public/walls along the cutting (Ülemiste, Laagna)
			// took its foot from vadj and stood a grey pyramid 4..5 m high on the floor (mark mxn6or74): its foot is the floor.
			let WA = c.vadj || c.adj;
			if ( c.vadj && c.corr && c.adj ) { WA = c.vadj.slice(); for ( let k = 0; k < N * N; k ++ ) if ( c.corr[ k ] === 2 ) WA[ k ] = c.adj[ k ]; }
			const it = buildWalls( TW, { A: WA, data, skip: ( k, x, z ) => ( XM && XM[ k ] ) || ( this.own && this.own( x, z ) ) || ( this.bare && this.bare( x, z ) ), smoothAt: ( x, z ) => W.smoothAt( x, z ), pae: B.pae, rwall: B.rwall, mat: c.wallMat, tick } );
			let r = it.next();
			while ( ! r.done ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); r = it.next(); }
			const res = r.value;
			if ( res.any ) { if ( ! c.mask ) c.mask = new THREE.DataTexture( data, N, N ); c.mask.needsUpdate = true; W.setMask( key, c.mask ); }
			if ( res.mesh ) g.add( res.mesh );
			c.wallRwb = res.rwb;

		}

		// harbours: the ground is not drawn over the water (world.js loadHarbour). The ground mesh is a 5 m grid and would slope
		// from the quay down into the water past the quay's edge; src/harbour.js draws the quay's deck and wall instead.
		const hbm = W.harbourBits( key );
		if ( hbm ) {

			const data = c.mask ? c.mask.image.data : new Uint8Array( N * N * 4 ), off = Math.ceil( N * N / 8 );
			let any = false;
			for ( let k = 0; k < N * N; k ++ ) if ( ( hbm[ off + ( k >> 3 ) ] & ( 128 >> ( k & 7 ) ) ) && ( hbm[ k >> 3 ] & ( 128 >> ( k & 7 ) ) ) ) { data[ k * 4 ] = 255; any = true; }
			if ( any ) {

				if ( ! c.mask ) c.mask = new THREE.DataTexture( data, N, N );
				c.mask.needsUpdate = true; W.setMask( key, c.mask );

			}

		}

		// retaining walls: concrete from below the foot to a parapet over the street (or a lip over the cutting), solid
		// (c.rwb: ax, az, bx, bz, bottom, top per segment, for barrier()); a segment is drawn in the chunk of its middle
		if ( RW ) {

			const rwb = [], cx0 = ox, cz1 = oz;
			const ends = ( y, g ) => [ Math.min( y, g ) - 5, Math.max( y + 0.95, g + 0.35 ) ]; // the foot goes deep: the ground beside it may dip
			for ( let k = 0; k < RW.length; k += 8 ) {

				const ax = RW[ k ], az = RW[ k + 1 ], ay = RW[ k + 2 ], bx = RW[ k + 3 ], bz = RW[ k + 4 ], by = RW[ k + 5 ], fy = RW[ k + 6 ], abut = RW[ k + 7 ] < 0;
				const l = Math.hypot( bx - ax, bz - az ) || 1, lx = ( bz - az ) / l, lz = - ( bx - ax ) / l;
				let [ a0, a1 ] = ends( ay, fy ), [ b0, b1 ] = ends( by, fy );
				if ( abut ) { a1 = ay - 0.12; b1 = by - 0.12; } // an abutment: up to just under the street that runs on onto the deck
				// (24 Dec 2026, .claude/rules/viaducts.md rule 5) A wall that holds a street up stops the car at the street's kerb, 0.3 m inside its own line: the build
				// stands it 0.4 m beyond the kerb, and the street's raster has whole metre cells, so past the kerb a wheel stood by turns on the street and on the
				// ground beside or 3 m under it; the box under the wheel jumped with it and threw the car a metre up. Off its middle line every walled ramp did that.
				const hold = k < CUT0 && ! abut && ay > fy - 0.1 && by > fy - 0.1 && Math.max( ay, by ) > fy + 0.1 ? 0.3 : 0;
				rwb.push( ax - lx * hold, az - lz * hold, bx - lx * hold, bz - lz * hold, Math.min( a0, b0 ), Math.max( a1, b1 ) );
				const mx = ( ax + bx ) / 2, mz = ( az + bz ) / 2;
				if ( mx < cx0 || mx >= cx0 + 250 || mz > cz1 || mz <= cz1 - 250 ) continue;
				if ( k >= CUT0 ) {

					// rock: the face from under the floor to the turf above, a ragged lip, and the shoulder from the rock to the lanes
					const P = B.pae, dx = ( bx - ax ) / l, dz = ( bz - az ) / l, ua = ax * dx + az * dz, ub = ua + l;
					const s0 = SH[ ( k - CUT0 ) / 2 ], s1 = SH[ ( k - CUT0 ) / 2 + 1 ], ta = Math.max( fy, SH[ ( k - CUT0 ) / 2 + 2 ] ) + 0.4, tb = Math.max( fy, SH[ ( k - CUT0 ) / 2 + 3 ] ) + 0.4; // the top follows the rock; the ground above is level along the segment
					P.quad( P.vu( ax, ay - 0.6, az, ua, ay - 0.6 ), P.vu( bx, by - 0.6, bz, ub, by - 0.6 ), P.vu( bx, tb, bz, ub, tb ), P.vu( ax, ta, az, ua, ta ) );
					P.quad( P.vu( ax, ta, az, ua, ta ), P.vu( bx, tb, bz, ub, tb ), P.vu( bx + lx * 1.3, fy - 0.2, bz + lz * 1.3, ub, tb + 1.3 ), P.vu( ax + lx * 1.3, fy - 0.2, az + lz * 1.3, ua, ta + 1.3 ) );
					// The floor from the rock right across under the lanes to 1.6 m beyond their far edge. The ground is cut away
					// under a carriageway in a cutting, by whole 1 m cells: between the asphalt's edge and the first cell of
					// lawn on the median there was nothing, and from low down one looked through the world there.
					const F = B.verge, far = ( x, z, s ) => {

						let seen = false, miss = 0, edge = s + 5.5;
						for ( let o = s + 0.5; o < 30; o += 0.5 ) {

							const i = Math.floor( x - lx * o - ox ), j = Math.floor( oz - ( z - lz * o ) );
							if ( i < 0 || j < 0 || i >= N || j >= N ) return seen ? edge : s + 16; // off this chunk: its neighbour draws the rest
							if ( LV[ 0 ] && LV[ 0 ][ j * N + i ] === LV[ 0 ][ j * N + i ] ) { seen = true; miss = 0; edge = o + 0.5; } else if ( seen && ++ miss > 3 ) break;

						}

						return edge;

					};

					const e0 = far( ax, az, s0 ) + 0.9, e1 = far( bx, bz, s1 ) + 0.9, A = B.asphalt;
					F.quad( F.v( ax - lx * ( s0 + 0.6 ), az - lz * ( s0 + 0.6 ), 0.005, ay ), F.v( bx - lx * ( s1 + 0.6 ), bz - lz * ( s1 + 0.6 ), 0.005, by ), F.v( bx + lx * 0.05, bz + lz * 0.05, 0.005, by ), F.v( ax + lx * 0.05, az + lz * 0.05, 0.005, ay ) );
					A.quad( A.v( ax - lx * e0, az - lz * e0, 0.004, ay ), A.v( bx - lx * e1, bz - lz * e1, 0.004, by ), A.v( bx - lx * ( s1 + 0.4 ), bz - lz * ( s1 + 0.4 ), 0.004, by ), A.v( ax - lx * ( s0 + 0.4 ), az - lz * ( s0 + 0.4 ), 0.004, ay ) );
					// and its edge on the median turned down into the ground
					A.quad( A.v( ax - lx * e0, az - lz * e0, 0.004, ay ), A.v( bx - lx * e1, bz - lz * e1, 0.004, by ), A.v( bx - lx * ( e1 + 0.3 ), bz - lz * ( e1 + 0.3 ), 0.004, by - 1.2 ), A.v( ax - lx * ( e0 + 0.3 ), az - lz * ( e0 + 0.3 ), 0.004, ay - 1.2 ) );
					// where the rock ends (no segment carries on from this end), a buttress across the shoulder closes it: the
					// face seen end-on, falling from the top at the wall to the floor at the edge of the lanes
					for ( const [ ex, ey, ez, et, es, eu ] of [ [ ax, ay, az, ta, s0, ua ], [ bx, by, bz, tb, s1, ub ] ] ) {

						if ( cutEnds.get( Math.round( ex * 10 ) + ',' + Math.round( ez * 10 ) ) > 1 ) continue;
						P.quad( P.vu( ex + lx * 1.3, ey - 0.6, ez + lz * 1.3, eu + 1.3, ey - 0.6 ), P.vu( ex - lx * ( es + 0.4 ), ey - 0.6, ez - lz * ( es + 0.4 ), eu - es, ey - 0.6 ), P.vu( ex - lx * ( es + 0.4 ), ey + 0.25, ez - lz * ( es + 0.4 ), eu - es, ey + 0.25 ), P.vu( ex + lx * 1.3, et, ez + lz * 1.3, eu + 1.3, et ) );

					}

					// rubble at the foot: a low slanted skirt
					P.quad( P.vu( ax - lx * 0.45, ay + 0.02, az - lz * 0.45, ua, ay - 1 ), P.vu( bx - lx * 0.45, by + 0.02, bz - lz * 0.45, ub, by - 1 ), P.vu( bx, by + 0.4, bz, ub, by + 0.4 ), P.vu( ax, ay + 0.4, az, ua, ay + 0.4 ) );
					continue;

				}

				const T = B.rwall, e = 0.05; // a hair longer, so segments meet on a bend
				const ux = ( bx - ax ) / l * e, uz = ( bz - az ) / l * e;
				// (24 Dec 2026, Martin's picture of Haabersti's ramp beside the real one; .claude/rules/viaducts.md) A wall that holds a ramp up over the street
				// beside it ends at the ramp's kerb, 15 cm over its asphalt, and carries a steel guard rail: the real ramps have no concrete parapet. It was a slab
				// a metre high and a metre wide from the ramp's first metre on. The face grows from nothing as the ramp climbs; the car is held as before (rwb).
				// As many triangles as before (the freeze): the face under the ramp is not drawn, the kerb is a slant from the asphalt up, the beam one quad.
				const bank = ! abut && ay > fy - 0.1 && by > fy - 0.1 && Math.max( ay, by ) > fy + 0.1;
				if ( bank ) {

					a1 = ay + 0.15; b1 = by + 0.15;
					const G = B.brail, o = - 0.15; // (over the kerb's inner half: the car is held 0.3 m inside the wall's line)
					G.quad( G.vu( ax + lx * o - ux, ay + 0.13, az + lz * o - uz, 0, 1 ), G.vu( bx + lx * o + ux, by + 0.13, bz + lz * o + uz, l / 2, 1 ), G.vu( bx + lx * o + ux, by + 1.08, bz + lz * o + uz, l / 2, 0 ), G.vu( ax + lx * o - ux, ay + 1.08, az + lz * o - uz, 0, 0 ) );

				}
				for ( const [ o, top ] of [ [ 0.2, true ], [ - 0.2, false ] ] ) {

					if ( bank && ! top ) continue;
					const p0 = T.v( ax + lx * o - ux, az + lz * o - uz, 0, a0 ), p1 = T.v( bx + lx * o + ux, bz + lz * o + uz, 0, b0 );
					const q0 = T.v( ax + lx * o - ux, az + lz * o - uz, 0, a1 ), q1 = T.v( bx + lx * o + ux, bz + lz * o + uz, 0, b1 );
					T.quad( p0, p1, q1, q0 );

				}

				// in a cutting: a strip of floor along the foot (the map's surfaces stop short of the wall)
				if ( fy > Math.max( ay, by ) + 0.5 ) {

					const f0 = T.v( ax - ux, az - uz, 0.02, ay ), f1 = T.v( bx + ux, bz + uz, 0.02, by );
					const g0 = T.v( ax - lx * 1.4 - ux, az - lz * 1.4 - uz, 0.02, ay ), g1 = T.v( bx - lx * 1.4 + ux, bz - lz * 1.4 + uz, 0.02, by );
					T.quad( g0, g1, f1, f0 );

				}

				// the coping on top, wider to the outside (it covers the ground's edge over a cutting)
				const cw = bank ? 0.22 : 0.7; // (a ramp's kerb is as wide as its wall)
				const ci = bank ? 0.45 : 0.25, c0 = T.v( ax - lx * ci - ux, az - lz * ci - uz, 0, bank ? ay + 0.01 : a1 ), c1 = T.v( bx - lx * ci + ux, bz - lz * ci + uz, 0, bank ? by + 0.01 : b1 ); // (a ramp's kerb starts on the asphalt's edge, 0.4 m inside the wall)
				const d0 = T.v( ax + lx * cw - ux, az + lz * cw - uz, 0, a1 ), d1 = T.v( bx + lx * cw + ux, bz + lz * cw + uz, 0, b1 );
				T.quad( c0, c1, d1, d0 );

			}

			c.rwb = rwb;

		}

		if ( c.wallRwb && c.wallRwb.length ) c.rwb = ( c.rwb || [] ).concat( c.wallRwb );

		// Twin tunnels: two one-way tubes side by side (OSM maps each carriageway) are one box in real life, with one portal
		// and a dividing wall (Ülemiste tunnel, marks mxn6q5qp / mxoinj4y: the game drew two 7 m tubes with earth between them,
		// green spikes in the portal). tunGap: how far off the axis the cells of another tunnel at this level begin (null: none
		// within 10 m); the roof and the head wall then reach halfway over the gap and a concrete face closes it at the mouth.
		const tunGap = ( x, z, nx, nz, y, hw ) => {

			const V = LV[ 2 ];
			if ( ! V ) return null;
			for ( let e = hw + 0.8; e <= hw + 10; e += 0.5 ) {

				const i = Math.floor( x + nx * e - ox ), j = Math.floor( oz - z - nz * e );
				if ( i < 0 || j < 0 || i >= N || j >= N ) return null;
				const v = V[ j * N + i ];
				if ( v === v && Math.abs( v - y ) < 1.5 ) return e;

			}

			return null;

		};

		// tunnel mouths: the head wall over the opening, from the tunnel roof up to the ground above it
		for ( let k = 0, M = d.tm || []; k < M.length; k += 6 ) {

			const x = M[ k ], z = M[ k + 1 ], y = M[ k + 2 ], ux = M[ k + 3 ], uz = M[ k + 4 ], hw = M[ k + 5 ];
			const g = Math.max( W.smoothAt( x + ux * 4, z + uz * 4 ), W.smoothAt( x - ux * 2, z - uz * 2 ) );
			const lx = uz, lz = - ux, T = B.rwall;
			// reach to the left (+l) and right (-l) of the axis: halfway to a twin tube (sampled 2 and 5 m either side of the mouth)
			const reach = s => {

				let e = null;
				for ( const o of [ 2, - 2, 5, - 5 ] ) { e = tunGap( x + ux * o, z + uz * o, lx * s, lz * s, y, hw - 0.3 ); if ( e !== null ) break; }
				return e === null ? hw + 0.4 : ( hw + 0.1 + e ) / 2;

			};
			const rL = reach( 1 ), rR = reach( - 1 ), twin = rL > hw + 0.4 || rR > hw + 0.4;
			if ( g < y + 5.1 && ! twin && ! d.tunH ) continue;
			const top = d.tunH ? y + TH + 0.6 : Math.max( g, y + 5.5 ) + 0.4;
			for ( const o of [ 0, 0.5 ] ) {

				const p0 = T.v( x + lx * rL + ux * o, z + lz * rL + uz * o, 0, y + TH - 0.1 ), p1 = T.v( x - lx * rR + ux * o, z - lz * rR + uz * o, 0, y + TH - 0.1 );
				const q0 = T.v( x + lx * rL + ux * o, z + lz * rL + uz * o, 0, top ), q1 = T.v( x - lx * rR + ux * o, z - lz * rR + uz * o, 0, top );
				T.quad( p0, p1, q1, q0 );

			}

			const c0 = T.v( x + lx * rL, z + lz * rL, 0, top ), c1 = T.v( x - lx * rR, z - lz * rR, 0, top );
			const d0 = T.v( x + lx * rL + ux * 0.5, z + lz * rL + uz * 0.5, 0, top ), d1 = T.v( x - lx * rR + ux * 0.5, z - lz * rR + uz * 0.5, 0, top );
			T.quad( c0, c1, d1, d0 );
			// the face of the dividing wall at the mouth, from below the floor to the roof
			for ( const [ s, r ] of [ [ 1, rL ], [ - 1, rR ] ] ) {

				if ( r <= hw + 0.4 ) continue;
				const a = hw + 0.3;
				for ( const o of [ 0, 0.5 ] ) {

					const f0 = T.v( x + lx * s * a + ux * o, z + lz * s * a + uz * o, 0, y - 0.6 ), f1 = T.v( x + lx * s * r + ux * o, z + lz * s * r + uz * o, 0, y - 0.6 );
					const h0 = T.v( x + lx * s * a + ux * o, z + lz * s * a + uz * o, 0, y + TH - 0.1 ), h1 = T.v( x + lx * s * r + ux * o, z + lz * s * r + uz * o, 0, y + TH - 0.1 );
					if ( ( s > 0 ) === ( o === 0 ) ) T.quad( f0, f1, h1, h0 ); else T.quad( f0, h0, h1, f1 );

				}

			}

		}

		yield; if ( ! c.alive ) return;
		// ---- pass 2: what you see ----
		// areas (parking, squares, traffic islands)
		// A surface on the floor of a rock cutting: the base map knows no wall, its footways and carriageway surfaces run from
		// the floor over the rock's edge to the ground above, and drawn in one piece they climbed the face as spikes. So a
		// triangle with corners on both sides of a cutting wall is left out (the shoulder strip covers the floor at the foot).
		const cutSide = ( x, z ) => {

			let best = 0, bo = 12;
			for ( let k = CUT0; k < RW.length; k += 8 ) {

				const ax = RW[ k ], az = RW[ k + 1 ], bx = RW[ k + 3 ], bz = RW[ k + 4 ], l = Math.hypot( bx - ax, bz - az ) || 1, ux = ( bx - ax ) / l, uz = ( bz - az ) / l;
				const t = ( ( x - ax ) * ux + ( z - az ) * uz ) / l;
				if ( t < - 0.05 || t > 1.05 ) continue;
				const o = ( x - ax ) * uz - ( z - az ) * ux;
				if ( Math.abs( o ) < bo ) { bo = Math.abs( o ); best = o > 0.1 ? 1 : - 1; }

			}

			return best;

		};

		// metres outside the nearest cutting wall (negative: on the floor side), null when none is within 16 m
		const cutO = ( x, z ) => {

			let best = null;
			for ( let k = CUT0; k < RW.length; k += 8 ) {

				const ax = RW[ k ], az = RW[ k + 1 ], bx = RW[ k + 3 ], bz = RW[ k + 4 ], l = Math.hypot( bx - ax, bz - az ) || 1, ux = ( bx - ax ) / l, uz = ( bz - az ) / l;
				const t = ( ( x - ax ) * ux + ( z - az ) * uz ) / l;
				if ( t < - 0.05 || t > 1.05 ) continue;
				const o = ( x - ax ) * uz - ( z - az ) * ux;
				if ( Math.abs( o ) < 16 && ( best === null || Math.abs( o ) < Math.abs( best ) ) ) best = o;

			}

			return best;

		};

		// Within 2.2 m of the foot of the rock the floor's height is taken from the wall itself: the height rasters are read
		// with a blend between cells, which lifted a corner near the wall part of the way up the face.
		const cutY = ( x, z ) => {

			let y = NaN, bo = 2.2;
			for ( let k = CUT0; k < RW.length; k += 8 ) {

				const ax = RW[ k ], az = RW[ k + 1 ], bx = RW[ k + 3 ], bz = RW[ k + 4 ], l = Math.hypot( bx - ax, bz - az ) || 1, ux = ( bx - ax ) / l, uz = ( bz - az ) / l;
				const t = ( ( x - ax ) * ux + ( z - az ) * uz ) / l;
				if ( t < - 0.05 || t > 1.05 ) continue;
				const o = ( x - ax ) * uz - ( z - az ) * ux;
				if ( o <= 0.1 && - o < bo ) { bo = - o; y = RW[ k + 2 ] + ( RW[ k + 5 ] - RW[ k + 2 ] ) * Math.max( 0, Math.min( 1, t ) ); }

			}

			return y === y ? y : W.heightSmooth( x, z );

		};

		// Footways, islands and raised pavements lie on the shaped ground, the carriageway on its own heights: where the street
		// stands a few centimetres over the ground beside it, the asphalt came up through the paving as grey shards (Martin,
		// 10 Dec 2026, Sõpruse pst and the Kristiine start). Within 2 m of a street they are laid no lower than its highest
		// cell there (a crowned road). Where two carriageways meet at different heights a few shards are left.
		const RY0 = LV[ 0 ];
		const TW_ = new Float64Array( 75 ), TH_ = Float64Array.from( { length: 25 }, ( _, k ) => 0.08 + 0.13 * Math.hypot( k % 5 - 2, Math.floor( k / 5 ) - 2 ) );
		// (a street's cell, also in the 6 m behind the chunk's seam: without them the paving on the two sides of a seam lay 0.15 m apart, -227,1000; -4748,1250)
		const cellY = ( i, j ) => { if ( i >= 0 && j >= 0 && i < N && j < N ) return RY0[ j * N + i ]; const M = RIM.N, p = i + PAD, q = j + PAD; return RIM.V && p >= 0 && q >= 0 && p < M && q < M ? RIM.V[ q * M + p ] : NaN; };
		const topY = RY0 ? ( x, z ) => {

			const h = W.heightSmooth( x, z ), ri = Math.round( x - ox - 0.5 ), rj = Math.round( oz - z - 0.5 );
			// on a street's own cell only what is one surface with it counts: a lane meeting a higher street got that street's paving over it
			// (0.4 m steps at -1580,-1091; -115,598; -953,72; map health steps, 18 Dec 2026, night)
			const own = cellY( ri, rj ), inn = ri > 1 && rj > 1 && ri < N - 2 && rj < N - 2;
			let r = - 1e9, n = 0, sx = 0, sy = 0, sw = 0, xx = 0, yy = 0, xy = 0, xw = 0, yw = 0;
			for ( let dj = - 2; dj <= 2; dj ++ ) for ( let di = - 2; di <= 2; di ++ ) {

				const w = inn ? RY0[ ( rj + dj ) * N + ri + di ] : cellY( ri + di, rj + dj );
				if ( w !== w || Math.abs( w - own ) > TH_[ ( dj + 2 ) * 5 + di + 2 ] ) continue;
				TW_[ n ++ ] = di; TW_[ n ++ ] = dj; TW_[ n ++ ] = w;
				sx += di; sy += dj; sw += w; xx += di * di; yy += dj * dj; xy += di * dj; xw += di * w; yw += dj * w;

			}
			if ( ! n ) return h;
			// its highest cell, less the street's own slope: on a hill the cell 2 m uphill lifted the paving 0.2..0.5 m over the lane
			// (a step across it at -2269,4276; 1146,569; -821,410 and some 100 more; map health steps, 18 Dec 2026)
			const m = n / 3, vx = xx - sx * sx / m + 3, vy = yy - sy * sy / m + 3, vc = xy - sx * sy / m, cx = xw - sx * sw / m, cy = yw - sy * sw / m, det = vx * vy - vc * vc;
			const gx = Math.max( - 0.25, Math.min( 0.25, ( cx * vy - cy * vc ) / det ) ), gy = Math.max( - 0.25, Math.min( 0.25, ( cy * vx - cx * vc ) / det ) );
			const fx = x - ox - 0.5 - ri, fy = oz - z - 0.5 - rj;
			let top = - 1e9;
			for ( let k = 0; k < n; k += 3 ) { top = Math.max( top, TW_[ k + 2 ] ); r = Math.max( r, TW_[ k + 2 ] - gx * ( TW_[ k ] - fx ) - gy * ( TW_[ k + 1 ] - fy ) ); }
			r = Math.min( top, r + 0.06 ); // (some of the old margin stays: the paving's triangles are coarser than the street's cells, asphalt came through as shards)

			// on the street itself no more than that margin over it: where a lane climbs or lies between two levels the paving across it stood
			// 0.15..0.25 m high, or on the ground's level beside it (1094,503; 2604,505; -7044,4758; map health, 19 Dec 2026)
			if ( own === own ) {

				const i = Math.floor( x - ox - 0.5 ), j = Math.floor( oz - z - 0.5 );
				{

					const a = cellY( i, j ), b = cellY( i + 1, j ), c2 = cellY( i, j + 1 ), e = cellY( i + 1, j + 1 ), u = x - ox - 0.5 - i, v = oz - z - 0.5 - j;
					if ( a === a && b === b && c2 === c2 && e === e ) { const l = ( a * ( 1 - u ) + b * u ) * ( 1 - v ) + ( c2 * ( 1 - u ) + e * u ) * v; if ( Math.abs( h - l ) < 0.6 ) return Math.min( Math.max( r, h ), l + 0.06 ); }

				}
				if ( Math.abs( h - own ) < 0.6 ) return Math.min( Math.max( r, h ), own + 0.1 ); // (its edge cells)

			}
			return r > h && r - h < 0.6 ? r : h;

		} : null;
		// the street raster's level at a point (NaN off it or off the chunk): the carriageways' ends, junction hulls and joint caps lie on it (below)
		const R0 = LV[ 0 ];
		const rasY = ( x, z ) => {

			if ( ! R0 ) return NaN;
			const fi = x - ox - 0.5, fj = oz - z - 0.5, i = Math.floor( fi ), j = Math.floor( fj );
			let a, b, c2, e;
			if ( i < 0 || j < 0 || i >= N - 1 || j >= N - 1 ) { // a ribbon runs on over the seam: the same streets' raster round the chunk, or it bent up to its axis' height there (30 seams stood 0.15..0.3 m apart, 19 Dec 2026)

				const M = RIM.N, p = i + PAD, q = j + PAD;
				if ( ! RIM.V || p < 0 || q < 0 || p >= M - 1 || q >= M - 1 ) return NaN;
				a = RIM.V[ q * M + p ]; b = RIM.V[ q * M + p + 1 ]; c2 = RIM.V[ ( q + 1 ) * M + p ]; e = RIM.V[ ( q + 1 ) * M + p + 1 ];

			} else { a = R0[ j * N + i ]; b = R0[ j * N + i + 1 ]; c2 = R0[ ( j + 1 ) * N + i ]; e = R0[ ( j + 1 ) * N + i + 1 ]; }
			if ( ! ( a === a && b === b && c2 === c2 && e === e ) || Math.max( a, b, c2, e ) - Math.min( a, b, c2, e ) > 1 ) return NaN; // (a street 4 m up the wall beside this one: between the two the edge stood 0.3..0.5 m over the lower lane, 2747,1359; 7644,8510)
			const u = fi - i, v = fj - j;
			return ( a * ( 1 - u ) + b * u ) * ( 1 - v ) + ( c2 * ( 1 - u ) + e * u ) * v;

		};
		// Tunnel mouths: the base map's surfaces of the open cutting reach a few metres past the portal, and laid on the ground
		// they climbed from the tunnel floor up over its roof as a grey ramp filling the opening (Ülemiste tunnel, mark
		// mxoimzmw, 15 Dec 2026). A piece of an area within 2 m of a tunnel whose ground lies 1 m+ over the tunnel floor is
		// left out (the tunnel lays its own floor); edges are tested like the wall cut, so the area ends in a fine saw at the mouth.
		// (the base map's carriageway is left out where two ribbons were blended (forks.js): laid on coarse triangles it stood a few cm over them and hid their paint)
		const inFork = FORK ? ( x, z ) => { const i = Math.floor( x - ox ), j = Math.floor( oz - z ), k = j * N + i; return i > 0 && j > 0 && i < N - 1 && j < N - 1 && FORK[ k ] === 1 && FORK[ k - 1 ] === 1 && FORK[ k + 1 ] === 1 && FORK[ k - N ] === 1 && FORK[ k + N ] === 1; } : null;
		const under4 = HAND_ISLANDS.length ? ( inFork ? ( x, z ) => handAt( x, z ) || inFork( x, z ) : handAt ) : inFork;
		const onRoad = RY0 && ! SH ? ( x, z ) => { const i = Math.floor( x - ox ), j = Math.floor( oz - z ); return i >= 0 && j >= 0 && i < N && j < N && RY0[ j * N + i ] === RY0[ j * N + i ]; } : null;
		const TV = LV[ 2 ];
		const inMouth = TV ? ( x, z ) => {

			const ri = Math.floor( x - ox ), rj = Math.floor( oz - z );
			let v = Infinity;
			if ( d.tunH ) { // nothing else is drawn on a hand underpass's own floor, nor within a metre of it (it has its own apron)

				for ( let jj = Math.max( 0, rj - 1 ); jj <= Math.min( N - 1, rj + 1 ); jj ++ ) for ( let ii = Math.max( 0, ri - 1 ); ii <= Math.min( N - 1, ri + 1 ); ii ++ ) { const t = TV[ jj * N + ii ]; if ( t === t ) return true; }
				return false;

			}
			for ( let dj = - 2; dj <= 2; dj += 2 ) for ( let di = - 2; di <= 2; di += 2 ) {

				const ii = ri + di, jj = rj + dj;
				if ( ii < 0 || jj < 0 || ii >= N || jj >= N ) continue;
				const t = TV[ jj * N + ii ];
				if ( t === t && t < v ) v = t;

			}

			return v < Infinity && W.heightSmooth( x, z ) > v + 1;

		} : null;
		const areaCut = inMouth ? ( ax, az, bx, bz ) => ( wallCut && wallCut( ax, az, bx, bz ) ) || inMouth( ax, az ) || inMouth( bx, bz ) || inMouth( ( ax + bx ) / 2, ( az + bz ) / 2 ) || ( d.tunH && Math.hypot( bx - ax, bz - az ) > 1.5 && [ 0.125, 0.25, 0.375, 0.625, 0.75, 0.875 ].some( t => inMouth( ax + ( bx - ax ) * t, az + ( bz - az ) * t ) ) ) : wallCut; // (a hand underpass is narrower than half a triangle)
		// (not inFork here: a blended cell may lie past both ribbons, and the cells cut it out exactly: a hole at -5498,1740)
		if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); } // (each ribbon mask is up to 18 ms of one chunk's build)
		const RIB = LV[ 0 ] ? ribbonMask( d.w, cell, N, this.hidden ? w => hiddenWay( this.hidden, w[ 7 ], 2 ) : null ) : null, inRib = RIB ? inMask( RIB, N ) : null;
		const ribXZ = inRib ? ( x, z ) => inRib( x - ox, oz - z ) : null;
		const RIBN = RIB ? growMask( RIB, 2 * N ) : null, ribNear = RIBN ? ( x, z ) => { const i = Math.floor( ( x - ox ) * 2 ), j = Math.floor( ( oz - z ) * 2 ), M = 2 * N; return i < 0 || j < 0 || i >= M || j >= M || RIBN[ j * M + i ] === 1; } : null; // false: no ribbon within 0.9 m (the grids ask 20 points round every node)
		// a lane's height, also at the raster's ragged edge: the cell the point is in, else the lowest one beside it
		const laneY = ( x, z ) => {

			const l = rasY( x, z );
			if ( l === l ) return l;
			const i = Math.round( x - ox - 0.5 ), j = Math.round( oz - z - 0.5 );
			if ( i >= 0 && j >= 0 && i < N && j < N && R0[ j * N + i ] === R0[ j * N + i ] ) return R0[ j * N + i ];
			let v = NaN;
			for ( let b = Math.max( 0, j - 1 ); b <= Math.min( N - 1, j + 1 ); b ++ ) for ( let a = Math.max( 0, i - 1 ); a <= Math.min( N - 1, i + 1 ); a ++ ) { const q = R0[ b * N + a ]; if ( q === q && ! ( v <= q ) ) v = q; }
			return v;

		};
		// on a lane a surface lies at most `more` over the street's own raster (the shaped ground beside it reaches 0.3 m up there: 975,450)
		const onLane = ( h, more ) => ribXZ ? ( x, z ) => { const y = h( x, z ); if ( ! ribXZ( x, z ) ) return y; const l = laneY( x, z ) + more; return l < y && y - l < 0.8 ? l : y; } : h;
		// The base map's carriageway is asphalt. Under a street of setts or gravel (OSM `surface`) it crossed the street's own ribbon a cm over, a cm under, and the two
		// showed through each other in blotches (flat.py, 21 Dec 2026: asphalt vs gravel 3 600 m2, vs setts 2 800 m2): there it goes 6 cm under the street
		if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); } // (each ribbon mask is up to 18 ms of one chunk's build)
		const RIBS = LV[ 0 ] && ( d.w || [] ).some( w => w[ 6 ] && w[ 0 ] <= 3 && ! w[ 4 ] ) ? ribbonMask( d.w, cell, N, this.hidden ? w => hiddenWay( this.hidden, w[ 7 ], 2 ) : null, 0, false, true ) : null, inRibS = RIBS ? inMask( RIBS, N ) : null;
		const sinkS = inRibS ? ( x, z ) => { if ( ! inRibS( x - ox, oz - z ) ) return NaN; const l = laneY( x, z ); return l === l ? l - 0.06 : NaN; } : null;
		const ovr4 = this.over && this.over.near( [ ox - 12, oz + 12, ox + N + 12, oz - N - 12 ] ) ? this.over.at : null, hand4 = HAND_ISLANDS.length ? handAt : null; // (the airport's paving: `roads.over`)
		// (22 Dec 2026) pav4: inside a base map paved yard, square or island lying over the carriageway, set once the areas are read (below)
		let pav4 = null;
		const u4base = ovr4 ? ( hand4 ? ( x, z ) => hand4( x, z ) || ovr4( x, z ) : ovr4 ) : hand4;
		const GRID4 = new AreaGrid( ( x, z ) => W.heightSmooth( x, z ), areaCut, u4base ? ( x, z ) => u4base( x, z ) || pav4 !== null && pav4( x, z ) : ( x, z ) => pav4 !== null && pav4( x, z ), ribXZ, inRib ? ( f => ( x, z, e ) => f( x - ox, oz - z - e, e ) )( fullMask( RIB, N ) ) : null, false, sinkS, ribNear );
		// other surfaces that run over a lane are laid again on a grid like the base map's carriageway's (relay.js): GRIDS on the ground, nothing of it inside a
		// ribbon; GRIDP paving and footways, which lie over the asphalt. In a rock cutting the rock's edge is a wall too
		const cutSH = SH ? ( ax, az, bx, bz ) => areaCut && areaCut( ax, az, bx, bz ) || cutSide( ax, az ) * cutSide( bx, bz ) < 0 : areaCut;
		const GRIDS = new AreaGrid( onLane( SH ? cutY : ( x, z ) => W.heightSmooth( x, z ), 0 ), cutSH, u4base, ribXZ, GRID4.full, true, null, ribNear ), GRIDP = new AreaGrid( onLane( SH ? cutY : topY || ( ( x, z ) => W.heightSmooth( x, z ) ), 0.06 ), cutSH, null, ribXZ, null, true, null, ribNear );
		if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); } // (each ribbon mask is up to 18 ms of one chunk's build)
		const RIB0 = RIB ? ribbonMask( d.w, cell, N, this.hidden ? w => hiddenWay( this.hidden, w[ 7 ], 2 ) : null, 0 ) : null, inRib0 = RIB0 ? inMask( RIB0, N ) : null;
		// (21 Dec 2026, night) Where an asphalt street and a street of setts or gravel meet, their two ribbons lay over each other on different grids and crossed a cm over,
		// a cm under (flat.py: asphalt / cobble, 877,-390; 1411,468: a sett lane's end in the main street's asphalt). The bigger street wins (as the real one runs on and the
		// side street starts at its kerb; two of one kind are left as they were: the loser sunk 6 cm met the yard under it, 182,1136): the loser's corners inside the winner's ribbon go PAVE_SINK under. KA / KS: per half metre cell the
		// smallest kind of an asphalt / a sett ribbon there (0: none), 1 m inside its edge (nearer the edge a sunk corner tilted the loser's
		// last triangle where a sett lane runs alongside a main street, 0.4 m into it, and the car met 0.16 m at an island's kerb, 1859,759). Only the picture: the car stands on the raster and the drawn top as before.
		const KA = RIBS ? new Uint8Array( 4 * N * N ) : null, KS = RIBS ? new Uint8Array( 4 * N * N ) : null;
		if ( RIBS ) for ( const [ K, sf ] of [ [ KA, false ], [ KS, true ] ] ) for ( let k = 3; k >= 1; k -- ) { const m = ribbonMask( d.w, cell, N, w => w[ 0 ] !== k || sf && w[ 6 ] !== 1 || this.hidden && hiddenWay( this.hidden, w[ 7 ], 2 ), 1, false, sf ); if ( m ) markKind( K, m, k ); if ( tick() ) { yield; if ( ! c.alive ) return; } }
		const kAt = ( K, x, z ) => { const i = Math.floor( ( x - ox ) * 2 ), j = Math.floor( ( oz - z ) * 2 ), M = N * 2; return i >= 0 && j >= 0 && i < M && j < M ? K[ j * M + i ] : 0; };
		const surfLoses = RIBS ? ( kind => ( x, z ) => { const a = kAt( KA, x, z ); return a && a < kind ? PAVE_SINK : 0; } ) : null; // a surfaced way of this kind under a bigger asphalt one
		const asphLoses = RIBS ? ( kind => ( x, z ) => { const a = kAt( KS, x, z ); return a && a < kind ? PAVE_SINK : 0; } ) : null; // an asphalt way of this kind under a surfaced one
		const hullSinks = RIBS ? ( x, z ) => { if ( ! inRibS( x - ox, oz - z ) ) return false; const s = kAt( KS, x, z ), a = kAt( KA, x, z ); return ! ( s && a && a < s ); } : null; // the hull goes under a surfaced street (its whole ribbon, as before: KS starts 0.5 m in, and the hull left level in that band fought the gravel at -2832,-2671) unless a bigger asphalt one wins there
		const offLane = function* ( b, m, lift, g, walls = false ) { const on = RIB0 ? yield* lipsSteps( b, m, ( x, z ) => inRib0( x - ox, oz - z ), laneY, 0.07, tick ) : null; if ( on ) yield* relay( b, m, on, lift, g, tick, walls ); };
		if ( SH ) { yield* offLane( B.asphalt, { p: 0, uv: 0, i: 0 }, 0.004, GRIDS, true ); if ( ! c.alive ) return; } // the cutting's floor under the lanes: level along the rock's foot, 0.2 m over a lane at 3317,137
		// Overlapping areas of different surfaces: the base map's pieces sometimes lie on top of each other (an island and an
		// asphalt footway with one outline), and OSM's parking polygons (type 3) reach over the base map's paved yards. Laid
		// a centimetre apart on grids of different sizes, the two fought: blotches of dark asphalt in the light paving
		// (Kaardipatrull mxlvrkho, a car park at -2300,1612; mxnalfo3, an island at the Kristiine junction). The surface that
		// wins (paving > asphalt footway > OSM parking) is drawn whole, the other is left out under it.
		// The base map's asphalt yards (type 0) rank with OSM parking: under a paved yard, square or island they crossed it the same way (flat.py,
		// 21 Dec 2026: roads.parking / roads.paving, 99,771; -811,906).
		const RANK = { 1: 3, 2: 3, 6: 3, 5: 2, 3: 1, 0: 1 };
		const ARV = [];
		for ( const [ type, flat ] of d.a || [] ) {

			if ( ! RANK[ type ] || flat.length < 6 ) continue;
			if ( ( type === 1 || type === 2 ) && ISL_OFF.size && islArea( flat ) ) continue;
			let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
			for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
			ARV.push( { r: RANK[ type ], t: type, flat, x0, x1, z0, z1 } );

		}
		// (22 Dec 2026) the neighbours' areas over the seam: an OSM car park (type 3) is listed whole in one chunk, the base map's paving is cut at the chunk's edge, so the car park ran on
		// over the next chunk's paved yard and the two crossed (flat.py: parking / paving, -3287,3241; -2687,-1262). Only underOf asks them (`nb`): the other users of ARV lay this chunk's own surfaces.
		for ( const [ type, flat ] of d.ao || [] ) {

			let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
			for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
			ARV.push( { r: RANK[ type ], t: type, flat, x0, x1, z0, z1, nb: true } );

		}
		if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }
		const inFlat = ( flat, x, z ) => {

			let o = false;
			for ( let i = 0, j = flat.length - 2; i < flat.length; j = i, i += 2 ) {

				const xi = flat[ i ], zi = flat[ i + 1 ], xj = flat[ j ], zj = flat[ j + 1 ];
				if ( ( zi > z ) !== ( zj > z ) && x < ( xj - xi ) * ( z - zi ) / ( zj - zi ) + xi ) o = ! o;

			}
			return o;

		};
		const underOf = ( type, flat ) => {

			const r = RANK[ type ];
			if ( ! r || r >= 3 ) return null;
			let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
			for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
			const over = ARV.filter( q => q.r > r && q.flat !== flat && q.x0 < x1 && q.x1 > x0 && q.z0 < z1 && q.z1 > z0 );
			if ( ! over.length ) return null;
			// (a yard keeps its part within 1.5 m of a street: left out there, the paving's edge stood as a 0.16 m step on a service lane, 101.9,407.2)
			const lane = type === 0 && onRoad ? ( x, z ) => onRoad( x, z ) || onRoad( x + 1.5, z ) || onRoad( x - 1.5, z ) || onRoad( x, z + 1.5 ) || onRoad( x, z - 1.5 ) : null;
			return ( x, z ) => { if ( lane && lane( x, z ) ) return false; for ( const q of over ) if ( x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inFlat( q.flat, x, z ) ) return true; return false; };

		};
		// (22 Dec 2026) The base map's carriageway (type 4, laid on GRID4) under a paved yard, square or island of the base map (types 1, 2): the two lay on
		// different grids and crossed a cm over, a cm under (flat.py: asphalt / paving, 3861,-1165; 7408,-275; -4907,2096). The paving wins, as RANK has it: GRID4 lays
		// nothing there, but keeps its part within 1.5 m of a street (as a yard does: the paving's edge must not stand as a step on a lane). Only the picture.
		{ const P4 = ARV.filter( q => ( q.t === 1 || q.t === 2 ) && ! q.nb ); // (not the footways 5, 6: a footway on another level, a bridge or a tunnel, lies over the carriageway it crosses, otherLevelOf)
			if ( P4.length ) { const BK = new Map(), key = ( i, j ) => i * 100003 + j;
				for ( const q of P4 ) for ( let i = Math.floor( q.x0 / 25 ); i <= Math.floor( q.x1 / 25 ); i ++ ) for ( let j = Math.floor( q.z0 / 25 ); j <= Math.floor( q.z1 / 25 ); j ++ ) { const k = key( i, j ); let L = BK.get( k ); if ( ! L ) BK.set( k, L = [] ); L.push( q ); }
				const lane = onRoad ? ( x, z ) => onRoad( x, z ) || onRoad( x + 1.5, z ) || onRoad( x - 1.5, z ) || onRoad( x, z + 1.5 ) || onRoad( x, z - 1.5 ) : null;
				pav4 = ( x, z ) => { const L = BK.get( key( Math.floor( x / 25 ), Math.floor( z / 25 ) ) ); if ( ! L ) return false; for ( const q of L ) if ( x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inFlat( q.flat, x, z ) ) return ! ( lane && lane( x, z ) ); return false; }; } }
		// Footways on another level: the base map draws every level, so a footway in a tunnel under a street (the four
		// pedestrian tunnels under the Ülemiste roundabout, Kaardipatrull mxoik1n5) or on a footbridge over a cutting (Laagna
		// tee) lies on top of the carriageway polygon (type 4) it crosses. Laid on the ground it drew a light band across the
		// lanes. Where a footway piece (5, 6) lies inside a base map carriageway AND an OSM car way on the ground (kind 1..3)
		// runs there within its drawn half width, the footway is on the other level: that part is left out (a footbridge OSM
		// maps is drawn as its own deck). Map-wide 72 such overlaps, ~2 000 m² (scripts/paint/check-levels.py).
		const CW4 = ( d.a || [] ).filter( ( [ t, f ] ) => t === 4 && f.length >= 6 ).map( ( [ , flat ] ) => {

			let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
			for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
			return { flat, x0, x1, z0, z1 };

		} );
		const CWS = [];
		if ( CW4.length ) for ( const w of d.w || [] ) {

			if ( w[ 0 ] > 3 || w[ 4 ] !== 0 ) continue;
			const f = w[ 7 ], hw = w[ 1 ] / 2;
			for ( let k = 0; k + 3 < f.length; k += 2 ) {

				// the axis and four lines beside it inside the drawn width (a carriageway polygon of the base map may hold
				// only the turn lanes or one side of the road, which the axis does not run through)
				const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], l = Math.hypot( dx, dz ) || 1, nx = dz / l, nz = - dx / l;
				for ( const o of [ 0, - 0.85, - 0.45, 0.45, 0.85 ] ) CWS.push( f[ k ] + nx * o * hw, f[ k + 1 ] + nz * o * hw, f[ k + 2 ] + nx * o * hw, f[ k + 3 ] + nz * o * hw, hw );

			}

		}
		const otherLevelOf = ( type, flat ) => {

			if ( ( type !== 5 && type !== 6 ) || ! CWS.length ) return null;
			let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
			for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
			// the carriageway polygons a car way on the ground runs through (a point of it, or a segment's middle, inside)
			const polys = CW4.filter( q => {

				if ( ! ( q.x0 < x1 && q.x1 > x0 && q.z0 < z1 && q.z1 > z0 ) ) return false;
				if ( q.car !== undefined ) return q.car;
				q.car = false;
				for ( let k = 0; k < CWS.length && ! q.car; k += 5 ) {

					for ( const s of [ 0, 0.5, 1 ] ) {

						const x = CWS[ k ] + ( CWS[ k + 2 ] - CWS[ k ] ) * s, z = CWS[ k + 1 ] + ( CWS[ k + 3 ] - CWS[ k + 1 ] ) * s;
						if ( x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inFlat( q.flat, x, z ) ) { q.car = true; break; }

					}

				}
				return q.car;

			} );
			if ( ! polys.length ) return null;
			const f = ( x, z ) => { for ( const q of polys ) if ( x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inFlat( q.flat, x, z ) ) return true; return false; };
			// only when the piece really crosses: some of its own outline points must test inside (a footway beside the
			// street shares the carriageway's edge, its points sit on it and test either way: that is not enough)
			let n = 0;
			for ( let k = 0; k + 3 < flat.length; k += 2 ) for ( let s = 0.25; s < 1; s += 0.25 ) if ( f( flat[ k ] + ( flat[ k + 2 ] - flat[ k ] ) * s, flat[ k + 1 ] + ( flat[ k + 3 ] - flat[ k + 1 ] ) * s ) ) n ++;
			return n >= 2 ? f : null;

		};
		// (scripts/health/why.py, only with __dbg: which step of the build laid a drawn triangle)
		const TAG = globalThis.__dbg ? n => { for ( const k in B ) ( B[ k ].tg || ( B[ k ].tg = [] ) ).push( [ B[ k ].i.length, n ] ); } : null;
		for ( const [ type, flat ] of d.a || [] ) {

			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }
			if ( TAG ) TAG( 'area' + type );
			if ( ( type === 1 || type === 2 ) && ISL_OFF.size && islArea( flat ) ) continue; // (islands-off.json)

			const wallCut = areaCut, under0 = underOf( type, flat ), other0 = otherLevelOf( type, flat );
			// a place that lays its own paving over the ground (the airport's aprons, runway and taxiways, `roads.over`): the base map's
			// pieces under it are left out there, drape on another grid they crossed the concrete a cm over, a cm under (flat.py, 21 Dec 2026)
			const ovr = this.over && this.over.near( flat ) ? this.over.at : null;
			const other = ovr ? ( other0 ? ( x, z ) => other0( x, z ) || ovr( x, z ) : ovr ) : other0;
			const under = other ? ( under0 ? ( x, z ) => under0( x, z ) || other( x, z ) : other ) : under0;
			const fy = SH ? cutSide : null, cy = SH ? cutY : ( type === 4 || type === 0 || type === 3 ) ? null : topY;
			// a place that lays its own ground (Vabaduse väljak's terrace and the car park's ramp): the base map's pieces there go
			if ( this.own && ( () => { let x = 0, z = 0; for ( let k = 0; k < flat.length; k += 2 ) { x += flat[ k ]; z += flat[ k + 1 ]; } return this.own( x * 2 / flat.length, z * 2 / flat.length ); } )() ) continue;
			// a place whose paths and squares are all one asphalt (the Song Festival Grounds): the base map's footways and
			// squares are laid with the street asphalt, so they do not show a second, lighter layer beside the mapped paths
			if ( type !== 4 && type !== 0 && type !== 3 && this.asphaltAt && ( () => { let x = 0, z = 0; for ( let k = 0; k < flat.length; k += 2 ) { x += flat[ k ]; z += flat[ k + 1 ]; } return this.asphaltAt( x * 2 / flat.length, z * 2 / flat.length ); } )() ) { B.asphalt.polygon( flat, 0.069, fy, cy, wallCut ); fillPoly( flat, 1 ); continue; }
			if ( type === 4 ) { const u4 = ovr ? ( under4 ? ( x, z ) => under4( x, z ) || ovr( x, z ) : ovr ) : under4; yield* B.asphalt.polygonOn( flat, 0.069, GRID4, fy, wallCut, u4, tick ); if ( ! c.alive ) return; fillPoly( flat, 1, null, ovr ); continue; } // between the two carriageways of one road
			// The base map's footways, squares and islands lie OVER the asphalt the game lays along the OSM ways (8 Dec 2026, Martin:
			// dark asphalt showed through the light islands): the junction caps (hulls of the arms, 7.1 cm) and the carriageway
			// strips (6.8..6.9 cm) reach over them where the junction is not a neat hull, and they were drawn at 5.5..6 cm. The base
			// map is kerb-exact, the hulls are not: the base map wins (7.3 cm, and a stronger polygon offset in paving / walk).
			if ( type === 5 ) { const m = markOf( B.walk ); B.walk.polygon( flat, 0.073, fy, cy, wallCut, 36, under, onRoad ); yield* offLane( B.walk, m, 0.073, GRIDP ); if ( ! c.alive ) return; fillPoly( flat, 1, raisedMask, other ); continue; } // asphalt footway (Tallinn base map)
			if ( type === 6 ) { const m = markOf( B.paving ); B.paving.polygon( flat, 0.073, fy, cy, wallCut, 36, other, onRoad ); yield* offLane( B.paving, m, 0.073, GRIDP ); if ( ! c.alive ) return; fillPoly( flat, 2, raisedMask, other ); continue; } // paved footway (Tallinn base map)
			// (22 Dec 2026) A service way of gravel or setts (OSM `surface`) across a yard or car park lay on the street's raster, the yard draped on the ground: the two
			// crossed a cm over, a cm under and gravel showed in the car park in blotches (flat.py: gravel / parking 655 m2, -637,2170; 1087,466; setts 1194,220).
			// The yard is left out under such a street (only the picture: the car is on the street's raster there)
			const underS = inRibS && ( type === 0 || type === 3 ) ? ( under ? ( x, z ) => under( x, z ) || inRibS( x - ox, oz - z ) : ( x, z ) => inRibS( x - ox, oz - z ) ) : under;
			if ( type === 0 || type === 3 ) { const m = markOf( B.parking ), l = type === 3 ? 0.074 : 0.05; B.parking.polygon( flat, l, fy, cy, wallCut, 36, underS, onRoad ); yield* offLane( B.parking, m, l, GRIDS ); if ( ! c.alive ) return; fillPoly( flat, 1, null, ovr ); }
			else if ( type === 1 ) { const m = markOf( B.paving ); B.paving.polygon( flat, 0.073, fy, cy, wallCut, 36, ovr, onRoad ); yield* offLane( B.paving, m, 0.073, GRIDP ); if ( ! c.alive ) return; fillPoly( flat, 2, null, ovr ); }
			else { const m = markOf( B.paving ); B.paving.polygon( flat, 0.0735, fy, cy, wallCut, 36, ovr, onRoad ); yield* offLane( B.paving, m, 0.0735, GRIDP ); if ( ! c.alive ) return; fillPoly( flat, 2, raisedMask, ovr ); } // traffic islands: drawn flat and driveable (they were 16 cm proud with no ground under them, so the car sank into them)

		}

		yield; if ( ! c.alive ) return;
		let sliceN = 0;
		const deckBody = ( pts, ys, hw, width, X, kind, walkTag ) => {

			// The slab under the road and its parapets (the piers are planned with the map: d.pr). X = [ left, right, joined
			// left, joined right ]: how far the slab reaches beyond the centre line, measured on the lidar surface. Between the
			// carriageway and the parapet lies the footway, a kerb higher; where another deck joins there is no parapet.
			const E = X ? [ X[ 0 ], X[ 1 ] ] : [ hw + 0.35, hw + 0.35 ];
			const mid = pts[ pts.length >> 1 ], open = ( kind === 1 || ( kind === 2 && ! walkTag ) ) && ! inTown( mid[ 0 ], mid[ 1 ] ); // out of town: shoulder, not footway (a street OSM tags a sidewalk on keeps it)
			B.kerb.strip( pts, - E[ 1 ], E[ 0 ], - 0.9, 4, ys );
			for ( const side of [ 1, - 1 ] ) {

				const e = side > 0 ? E[ 0 ] : E[ 1 ];
				// another deck right beside this one (the other carriageway, the tram tracks): no parapet between them
				let joined = X && X[ side > 0 ? 2 : 3 ] ? pts.length : 0;
				if ( ! joined ) for ( let k = 0; k + 1 < pts.length; k ++ ) {

					const dx = pts[ k + 1 ][ 0 ] - pts[ k ][ 0 ], dz = pts[ k + 1 ][ 1 ] - pts[ k ][ 1 ], l = Math.hypot( dx, dz ) || 1;
					const qx = ( pts[ k ][ 0 ] + pts[ k + 1 ][ 0 ] ) / 2 + dz / l * side * ( e + 1.1 ), qz = ( pts[ k ][ 1 ] + pts[ k + 1 ][ 1 ] ) / 2 - dx / l * side * ( e + 1.1 );
					const i = Math.floor( qx - ox ), j = Math.floor( oz - qz );
					if ( i >= 0 && j >= 0 && i < N && j < N && LV[ 1 ] ) { const v = LV[ 1 ][ j * N + i ]; if ( v === v && Math.abs( v - ( ys[ k ] + ys[ k + 1 ] ) / 2 ) < 1.2 ) joined ++; }

				}

				const isJoined = joined > ( pts.length - 1 ) * 0.5, room = e - hw - ( isJoined ? 0 : 0.35 );
				// what the slab carries beside the carriageway: a footway on a kerb when there is room for one, else plain concrete
				// (a one-lane way of 3.4 m on a slab measured 6 m wide is a two-lane bridge mapped narrow, Haabersti: the rest of
				// the slab is road shoulder, not a footway)
				// a band OSM maps a footway bridge in: the middle of the band on most of the piece's segments
				let walkIn = 0;
				if ( room > 1.1 && ! isJoined && WALK_GRID.size ) for ( let k = 0; k + 1 < pts.length; k ++ ) {

					const dx = pts[ k + 1 ][ 0 ] - pts[ k ][ 0 ], dz = pts[ k + 1 ][ 1 ] - pts[ k ][ 1 ], l = Math.hypot( dx, dz ) || 1, o = side * ( hw + e ) / 2;
					if ( walkNear( ( pts[ k ][ 0 ] + pts[ k + 1 ][ 0 ] ) / 2 + dz / l * o, ( pts[ k ][ 1 ] + pts[ k + 1 ][ 1 ] ) / 2 - dx / l * o, ( e - hw ) / 2 + 1 ) ) walkIn ++;

				}
				// (25 Dec 2026) Haabersti's two-way deck: its ramp is asphalt from wall to wall, a footway on a kerb ended in the ramp's lanes
				if ( room > 1.1 && ! isJoined && ! STEEL_DECKS.some( b => mid[ 0 ] > b[ 0 ] && mid[ 0 ] < b[ 2 ] && mid[ 1 ] > b[ 1 ] && mid[ 1 ] < b[ 3 ] ) && ( ( ! open && width >= 6 && room < 3.4 ) || walkIn > ( pts.length - 1 ) * 0.5 ) ) {

					// a wide band with a mapped walk in it: the hard shoulder first, then the walk (3.8 m or so) up to the parapet
					const wl = X ? X[ side > 0 ? 4 : 5 ] || 0 : 0, h0 = wl - 1.9 > hw + 0.9 ? wl - 1.9 : hw;
					if ( h0 > hw ) B.asphalt.strip( pts, Math.min( side * hw, side * h0 ), Math.max( side * hw, side * h0 ), 0.068, 4, ys );
					const a = side * ( h0 + 0.02 ), b = side * ( e - 0.3 );
					B.paving.strip( pts, Math.min( a, b ), Math.max( a, b ), 0.2, 4, ys );
					B.kerb.wall( pts, side * ( h0 + 0.02 ), ys, 0.05, 0.2 );

				} else if ( room > 0.05 ) { const a = side * hw, b = side * ( e - ( isJoined ? 0 : 0.3 ) ); B.asphalt.strip( pts, Math.min( a, b ), Math.max( a, b ), 0.068, 4, ys ); }
				if ( isJoined ) continue;
				// (24 Dec 2026) a viaduct with a steel railing on a kerb, not a concrete parapet (STEEL_DECKS: boxes x0, z0, x1, z1 looked at on photos)
				const steel = STEEL_DECKS.some( b => mid[ 0 ] > b[ 0 ] && mid[ 0 ] < b[ 2 ] && mid[ 1 ] > b[ 1 ] && mid[ 1 ] < b[ 3 ] );
				const top = steel || LOW_RAIL.some( f => f( mid[ 0 ], mid[ 1 ] ) ) ? 0.28 : 0.95;
				if ( steel ) { const G = B.brail, o = side * ( e - 0.15 ); let u = 0; for ( let k = 0; k + 1 < pts.length; k ++ ) {

					const [ px, pz ] = pts[ k ], [ qx, qz ] = pts[ k + 1 ], l = Math.hypot( qx - px, qz - pz ) || 1, nx = ( qz - pz ) / l * o, nz = - ( qx - px ) / l * o;
					G.quad( G.vu( px + nx, ys[ k ] + 0.26, pz + nz, u, 1 ), G.vu( qx + nx, ys[ k + 1 ] + 0.26, qz + nz, u + l / 2, 1 ), G.vu( qx + nx, ys[ k + 1 ] + 1.21, qz + nz, u + l / 2, 0 ), G.vu( px + nx, ys[ k ] + 1.21, pz + nz, u, 0 ) ); u += l / 2;

				} }
				B.kerb.wall( pts, side * ( e - 0.3 ), ys, 0, top );
				B.kerb.wall( pts, side * e, ys, - 0.9, top );
				B.kerb.strip( pts, side * e - ( side > 0 ? 0.3 : 0 ), side * e + ( side > 0 ? 0 : 0.3 ), top, 4, ys );

			}

		};

		// raised pavements and traffic islands (scripts/ground/build-ground.py): 4.5 cm over the street, with a kerb face
		// all round; under the tyres they are paving, and the car rides up on them
		// (swa: the asphalt ones, from the Tallinn base map's asphalt footways, drawn as light asphalt)
		// ... but not in the middle of a painted lane: a grey patch where cars drive is a hole in the base map's carriageway
		const lanesSeg = [];
		for ( const w of d.w || [] ) {

			const X = w[ 11 ];
			if ( ! X || ! X[ 0 ] || w[ 0 ] > 2 || w[ 4 ] || w[ 6 ] || w[ 1 ] < 5 ) continue;
			const f = w[ 7 ], half = w[ 1 ] / 2 - 0.9;
			for ( let k = 0; k + 3 < f.length; k += 2 ) lanesSeg.push( f[ k ], f[ k + 1 ], f[ k + 2 ], f[ k + 3 ], half );
		
		}
		if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

		const inLane = ( x, z ) => {

			for ( let k = 0; k < lanesSeg.length; k += 5 ) {

				const ax = lanesSeg[ k ], az = lanesSeg[ k + 1 ], dx = lanesSeg[ k + 2 ] - ax, dz = lanesSeg[ k + 3 ] - az, l2 = dx * dx + dz * dz;
				const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
				if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < lanesSeg[ k + 4 ] ) return true;

			}

			return false;

		};
		// ... nor along a big road out of town: ETAK's traffic area there takes in the paved shoulders, and the part of it within
		// 5 m of the carriageway came out as a raised footway on a kerb between the lanes and the rail (robot 4, 12 Dec 2026)
		const shSeg = [], dual = [];
		for ( const w of d.w || [] ) if ( w[ 0 ] === 1 && w[ 3 ] ) { const f = w[ 7 ]; for ( let k = 0; k + 1 < f.length; k += 2 ) dual.push( f[ k ], f[ k + 1 ] ); }
		const nearDual = ( x, z ) => { for ( let k = 0; k < dual.length; k += 2 ) if ( Math.abs( dual[ k ] - x ) < 80 && Math.abs( dual[ k + 1 ] - z ) < 80 ) return true; return false; };
		for ( const w of d.w || [] ) {

			// slip roads are not big roads on the map (kind 2, one way, no sidewalk tag): they count only for the wider test below,
			// the one that wants no footway mapped along the piece (half is set so that + 6 gives half width + 4)
			// and only beside a carriageway of a divided big road (kind 1, one way): a village's main street keeps its pavements
			const slip = w[ 0 ] === 2 && w[ 3 ] && ! w[ 5 ] && ! w[ 10 ];
			const open2 = ! w[ 3 ] && ! w[ 5 ] && ! w[ 10 ], side2 = w[ 0 ] === 2 && open2 && w[ 11 ] && w[ 11 ][ 0 ] > 0; // as in useClass: a marked road with no sidewalk tag
			if ( w[ 0 ] !== 1 && ! slip && ! side2 ) continue;
			const f = w[ 7 ], half = w[ 1 ] / 2 + ( slip || side2 ? - 2 : 4 );
			for ( let k = 0; k + 3 < f.length; k += 2 ) {

				const mx = ( f[ k ] + f[ k + 2 ] ) / 2, mz = ( f[ k + 1 ] + f[ k + 3 ] ) / 2;
				if ( inTown( mx, mz ) || ( slip && ! nearDual( mx, mz ) ) ) continue;
				shSeg.push( f[ k ], f[ k + 1 ], f[ k + 2 ], f[ k + 3 ], half, slip || w[ 3 ] || open2 ? 6 : 0 );

			}

		}
		if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

		const onShoulder = ( x, z, more = 0 ) => {

			for ( let k = 0; k < shSeg.length; k += 6 ) {

				const ax = shSeg[ k ], az = shSeg[ k + 1 ], dx = shSeg[ k + 2 ] - ax, dz = shSeg[ k + 3 ] - az, l2 = dx * dx + dz * dz;
				const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
				if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < shSeg[ k + 4 ] + more * shSeg[ k + 5 ] ) return true;

			}

			return false;

		};
		// the wedges between a big road and its slip roads (ETAK's traffic area again, robot 4, 13 Dec 2026: paving slabs in the
		// gores of highway junctions): a piece mostly within half width + 10 m goes too, unless OSM maps a footway or cycleway along it
		const wkSeg = [];
		if ( shSeg.length ) for ( const w of d.w || [] ) { if ( w[ 0 ] !== 4 && w[ 0 ] !== 6 ) continue; const f = w[ 7 ]; for ( let k = 0; k + 3 < f.length; k += 2 ) wkSeg.push( f[ k ], f[ k + 1 ], f[ k + 2 ], f[ k + 3 ] ); }
		const onWalk = ( x, z ) => {

			for ( let k = 0; k < wkSeg.length; k += 4 ) {

				const ax = wkSeg[ k ], az = wkSeg[ k + 1 ], dx = wkSeg[ k + 2 ] - ax, dz = wkSeg[ k + 3 ] - az, l2 = dx * dx + dz * dz;
				const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
				if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < 4 ) return true;

			}

			return false;

		};
		const flatQ = W.harbourBits( key ) ? ( x, z ) => W.harbourFlat( x, z ) : null;
		// ways widened by hand (WAY_WIDTHS): the base map's pavement that lay in the new width is cut away, triangles split to ~1 m
		const wwSeg = [];
		for ( const w of d.w || [] ) { if ( ! WW.has( w[ 12 ] ) && ! w.wide ) continue; const f = w[ 7 ]; for ( let k = 0; k + 3 < f.length; k += 2 ) wwSeg.push( f[ k ], f[ k + 1 ], f[ k + 2 ], f[ k + 3 ], w[ 1 ] / 2 ); }
		const wwIn = wwSeg.length ? ( x, z ) => {

			for ( let k = 0; k < wwSeg.length; k += 5 ) {

				const ax = wwSeg[ k ], az = wwSeg[ k + 1 ], dx = wwSeg[ k + 2 ] - ax, dz = wwSeg[ k + 3 ] - az, l2 = dx * dx + dz * dz;
				const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
				if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < wwSeg[ k + 4 ] ) return true;

			}
			return false;

		} : null;
		const wwClip = ( ax, az, bx, bz, qx, qz, put, depth ) => {

			const ia = wwIn( ax, az ), ib = wwIn( bx, bz ), iq = wwIn( qx, qz ), ic = wwIn( ( ax + bx + qx ) / 3, ( az + bz + qz ) / 3 );
			const m = Math.max( ( bx - ax ) ** 2 + ( bz - az ) ** 2, ( qx - bx ) ** 2 + ( qz - bz ) ** 2, ( ax - qx ) ** 2 + ( az - qz ) ** 2 );
			if ( ! ia && ! ib && ! iq && ! ic && ( m < 4 || depth > 6 ) ) { put( ax, az, bx, bz, qx, qz ); return; }
			if ( m < 1 || depth > 7 ) { if ( ! ic ) put( ax, az, bx, bz, qx, qz ); return; }
			const abx = ( ax + bx ) / 2, abz = ( az + bz ) / 2, bqx = ( bx + qx ) / 2, bqz = ( bz + qz ) / 2, qax = ( qx + ax ) / 2, qaz = ( qz + az ) / 2;
			wwClip( ax, az, abx, abz, qax, qaz, put, depth + 1 ); wwClip( abx, abz, bx, bz, bqx, bqz, put, depth + 1 );
			wwClip( qax, qaz, bqx, bqz, qx, qz, put, depth + 1 ); wwClip( abx, abz, bqx, bqz, qax, qaz, put, depth + 1 );

		};
		const inSW = ( I, V, x, z ) => {

			for ( let k = 0; k < I.length; k += 3 ) {

				const a = I[ k ] * 2, b = I[ k + 1 ] * 2, q = I[ k + 2 ] * 2;
				const d1 = ( x - V[ b ] ) * ( V[ a + 1 ] - V[ b + 1 ] ) - ( V[ a ] - V[ b ] ) * ( z - V[ b + 1 ] ), d2 = ( x - V[ q ] ) * ( V[ b + 1 ] - V[ q + 1 ] ) - ( V[ b ] - V[ q ] ) * ( z - V[ q + 1 ] ), d3 = ( x - V[ a ] ) * ( V[ q + 1 ] - V[ a + 1 ] ) - ( V[ q ] - V[ a ] ) * ( z - V[ a + 1 ] );
				if ( ! ( ( d1 < 0 || d2 < 0 || d3 < 0 ) && ( d1 > 0 || d2 > 0 || d3 > 0 ) ) ) return true;

			}
			return false;

		};
		// a kerb ring that enters the widened way is drawn here in runs outside it (points every metre); true when done
		const wwRing = ( e ) => {

			let hit = false;
			for ( let k = 0; k < e.length && ! hit; k += 2 ) { const j = ( k + 2 ) % e.length; for ( let t = 0; t <= 1 && ! hit; t += 0.25 ) hit = wwIn( e[ k ] + ( e[ j ] - e[ k ] ) * t, e[ k + 1 ] + ( e[ j + 1 ] - e[ k + 1 ] ) * t ); }
			if ( ! hit ) return false;
			const swY = SH ? cutY : topY;
			let run = [];
			const flush = () => { if ( run.length > 1 ) B.kerb.wall( run, 0, null, 0.055, RAISE + 0.07 ); run = []; };
			for ( let k = 0; k < e.length; k += 2 ) {

				const j = ( k + 2 ) % e.length, n = Math.max( 1, Math.ceil( Math.hypot( e[ j ] - e[ k ], e[ j + 1 ] - e[ k + 1 ] ) ) );
				for ( let i = 0; i < n || ( j === 0 && i === n ); i ++ ) { const x = e[ k ] + ( e[ j ] - e[ k ] ) * i / n, z = e[ k + 1 ] + ( e[ j + 1 ] - e[ k + 1 ] ) * i / n; if ( wwIn( x, z ) ) flush(); else run.push( swY ? [ x, z, swY( x, z ) ] : [ x, z ] ); }

			}
			flush();
			return true;

		};
		if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }
		for ( const [ SW, P ] of [ [ d.sw, B.paving ], [ d.swa, B.walk ] ] ) {

			if ( ! SW ) continue;
			if ( TAG ) TAG( 'sw' );
			const { v: V, i: I, e: EG } = SW;
			const swY = SH ? cutY : topY && ( ( x, z ) => GRIDP.h( x, z ) ), hY = swY || ( ( x, z ) => W.heightSmooth( x, z ) );
			// triangles are split (down to about 3 m, where they bend) and laid on swY vertex by vertex: the base map's pavement triangles are long
			// slivers, and a flat sliver over a crowned street dipped under the asphalt between its corners
			const emit = ( T, seen, ax, az, bx, bz, qx, qz, flip, depth ) => {

				const ab = ( bx - ax ) ** 2 + ( bz - az ) ** 2, bq = ( qx - bx ) ** 2 + ( qz - bz ) ** 2, qa = ( ax - qx ) ** 2 + ( az - qz ) ** 2, m = Math.max( ab, bq, qa );
				// only where the flat triangle would leave the surface by more than 2.5 cm, half the raise (most pavements stay as they were)
				const bend = () => { const ya = hY( ax, az ), yb = hY( bx, bz ), yq = hY( qx, qz ); return Math.abs( hY( ( ax + bx ) / 2, ( az + bz ) / 2 ) - ( ya + yb ) / 2 ) > 0.025 || Math.abs( hY( ( bx + qx ) / 2, ( bz + qz ) / 2 ) - ( yb + yq ) / 2 ) > 0.025 || Math.abs( hY( ( qx + ax ) / 2, ( qz + az ) / 2 ) - ( yq + ya ) / 2 ) > 0.025 || Math.abs( hY( ( ax + bx + qx ) / 3, ( az + bz + qz ) / 3 ) - ( ya + yb + yq ) / 3 ) > 0.025; };
				// a hand underpass goes through: split to ~1.3 m along its edge, nothing on its floor
				const inT = d.tunH && areaCut && ( areaCut( ax, az, bx, bz ) || areaCut( bx, bz, qx, qz ) || areaCut( qx, qz, ax, az ) );
				if ( inT && m <= 1.7 ) return;
				if ( ( inT && depth < 14 ) || ( m > 9 && depth < 8 && bend() ) ) {

					if ( m === ab ) { const mx = ( ax + bx ) / 2, mz = ( az + bz ) / 2; emit( T, seen, ax, az, mx, mz, qx, qz, flip, depth + 1 ); emit( T, seen, mx, mz, bx, bz, qx, qz, flip, depth + 1 ); }
					else if ( m === bq ) { const mx = ( bx + qx ) / 2, mz = ( bz + qz ) / 2; emit( T, seen, ax, az, bx, bz, mx, mz, flip, depth + 1 ); emit( T, seen, ax, az, mx, mz, qx, qz, flip, depth + 1 ); }
					else { const mx = ( qx + ax ) / 2, mz = ( qz + az ) / 2; emit( T, seen, ax, az, bx, bz, mx, mz, flip, depth + 1 ); emit( T, seen, mx, mz, bx, bz, qx, qz, flip, depth + 1 ); }
					return;

				}
				const id = ( x, z ) => { const k = ( Math.round( x * 100 ) + 2097152 ) * 4194304 + Math.round( z * 100 ) + 2097152; let i = seen.get( k ); if ( i === undefined ) { i = T.v( x, z, RAISE + 0.07, swY ); seen.set( k, i ); } return i; };
				const a = id( ax, az ), b = id( bx, bz ), q = id( qx, qz );
				if ( flip ) T.i.push( a, b, q ); else T.i.push( a, q, b );

			};
			const seenP = new Map(), seenA = new Map(), m0 = markOf( P );
			// a place whose own cover lies over the raised pavements too (Vabaduse väljak, `roads.overSW`): its pieces and their kerbs go there. The cover is laid on what
			// is drawn; with the base map's paving out under it (`over`) the pavement's 11 cm rise came through the cover's 1 m grid at its rim (flat.py, 22 Dec 2026)
			const swOver = this.overSW && this.overSW.near( [ ox - 12, oz + 12, ox + N + 12, oz - N - 12 ] ) ? this.overSW.at : null;
			// in a painted lane or not is decided for a whole piece of pavement (triangles joined by their corners), by area:
			// triangle by triangle it left saw-toothed shards of islands and medians standing in the road (Martin, 10 Dec 2026)
			let dropT = null, ringDrop = null;
			const sho = SW === d.sw && shSeg.length;
			const isl = SW === d.sw && ISL_OFF.size > 0;
			if ( lanesSeg.length || sho || isl ) {

				const up = new Int32Array( V.length / 2 ).map( ( _, k ) => k ), find = k => { while ( up[ k ] !== k ) k = up[ k ] = up[ up[ k ] ]; return k; };
				for ( let k = 0; k < I.length; k += 3 ) { const a = find( I[ k ] ); up[ find( I[ k + 1 ] ) ] = a; up[ find( I[ k + 2 ] ) ] = a; }
				const tot = new Map(), inl = new Map(), far = new Map(), wk = new Map();
				for ( let k = 0; k < I.length; k += 3 ) {

					if ( k % 192 === 189 && tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); } // (a chunk's pavements are thousands of triangles: this loop and the next held a frame for up to 69 ms, 21 Dec 2026)
					const a = I[ k ], b = I[ k + 1 ], q = I[ k + 2 ], r = find( a );
					const ar = Math.abs( ( V[ b * 2 ] - V[ a * 2 ] ) * ( V[ q * 2 + 1 ] - V[ a * 2 + 1 ] ) - ( V[ b * 2 + 1 ] - V[ a * 2 + 1 ] ) * ( V[ q * 2 ] - V[ a * 2 ] ) );
					tot.set( r, ( tot.get( r ) || 0 ) + ar );
					const cx = ( V[ a * 2 ] + V[ b * 2 ] + V[ q * 2 ] ) / 3, cz = ( V[ a * 2 + 1 ] + V[ b * 2 + 1 ] + V[ q * 2 + 1 ] ) / 3;
					if ( inLane( cx, cz ) || ( sho && onShoulder( cx, cz ) ) ) inl.set( r, ( inl.get( r ) || 0 ) + ar );
					if ( sho ) { if ( onShoulder( cx, cz, 1 ) ) far.set( r, ( far.get( r ) || 0 ) + ar ); if ( onWalk( cx, cz ) ) wk.set( r, ( wk.get( r ) || 0 ) + ar ); }

				}
				const gone = new Set();
				if ( isl ) for ( let k = 0; k < I.length; k += 3 ) { const a = I[ k ], b = I[ k + 1 ], q = I[ k + 2 ]; if ( islOff( V[ a * 2 ], V[ a * 2 + 1 ], V[ b * 2 ], V[ b * 2 + 1 ], V[ q * 2 ], V[ q * 2 + 1 ] ) ) gone.add( find( a ) ); }
				for ( const [ r, t ] of tot ) if ( ( inl.get( r ) || 0 ) > t * 0.5 || ( ( far.get( r ) || 0 ) > t * 0.5 && ( wk.get( r ) || 0 ) < t * 0.15 ) ) gone.add( r );
				dropT = k => gone.has( find( I[ k ] ) );
				const at = new Map();
				for ( let k = 0; k < V.length; k += 2 ) at.set( Math.round( V[ k ] * 100 ) + ',' + Math.round( V[ k + 1 ] * 100 ), k / 2 );
				ringDrop = ( e ) => { for ( let k = 0; k < e.length; k += 2 ) { const v = at.get( Math.round( e[ k ] * 100 ) + ',' + Math.round( e[ k + 1 ] * 100 ) ); if ( v !== undefined ) return gone.has( find( v ) ); } return null; };

			}
			for ( let k = 0; k < I.length; k += 3 ) {

				if ( k % 96 === 93 && tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }
				const a = I[ k ], b = I[ k + 1 ], q = I[ k + 2 ];
				if ( dropT && dropT( k ) ) continue;
				if ( this.bare ) { // a place that lays its own ground (the kart track): no triangle with its middle, a corner or the middle of a side on it (by the middle alone a lawn's big triangle lay as a wedge of grass over half of Laitse's road under the viaduct)
					const ax = V[ a * 2 ], az = V[ a * 2 + 1 ], bx = V[ b * 2 ], bz = V[ b * 2 + 1 ], qx = V[ q * 2 ], qz = V[ q * 2 + 1 ];
					if ( this.bare( ( ax + bx + qx ) / 3, ( az + bz + qz ) / 3 ) || this.bare( ax, az ) || this.bare( bx, bz ) || this.bare( qx, qz ) || this.bare( ( ax + bx ) / 2, ( az + bz ) / 2 ) || this.bare( ( bx + qx ) / 2, ( bz + qz ) / 2 ) || this.bare( ( ax + qx ) / 2, ( az + qz ) / 2 ) ) continue;
				} // a place that lays its own ground (the kart track)
				if ( this.own && this.own( ( V[ a * 2 ] + V[ b * 2 ] + V[ q * 2 ] ) / 3, ( V[ a * 2 + 1 ] + V[ b * 2 + 1 ] + V[ q * 2 + 1 ] ) / 3 ) ) continue;
				if ( swOver && swOver( ( V[ a * 2 ] + V[ b * 2 ] + V[ q * 2 ] ) / 3, ( V[ a * 2 + 1 ] + V[ b * 2 + 1 ] + V[ q * 2 + 1 ] ) / 3 ) ) continue;
				if ( flatQ && flatQ( ( V[ a * 2 ] + V[ b * 2 ] + V[ q * 2 ] ) / 3, ( V[ a * 2 + 1 ] + V[ b * 2 + 1 ] + V[ q * 2 + 1 ] ) / 3 ) ) continue; // a port's flat quays have no raised pavements
				if ( SH ) { const s0 = cutSide( V[ a * 2 ], V[ a * 2 + 1 ] ), s1 = cutSide( V[ b * 2 ], V[ b * 2 + 1 ] ), s2 = cutSide( V[ q * 2 ], V[ q * 2 + 1 ] ); if ( Math.min( s0, s1, s2 ) < 0 && Math.max( s0, s1, s2 ) > 0 ) continue; } // not up the face of a rock cutting
				if ( wallCut && ( wallCut( V[ a * 2 ], V[ a * 2 + 1 ], V[ b * 2 ], V[ b * 2 + 1 ] ) || wallCut( V[ b * 2 ], V[ b * 2 + 1 ], V[ q * 2 ], V[ q * 2 + 1 ] ) || wallCut( V[ q * 2 ], V[ q * 2 + 1 ], V[ a * 2 ], V[ a * 2 + 1 ] ) ) ) continue; // nor up a wall
				const cr = ( V[ b * 2 ] - V[ a * 2 ] ) * ( V[ q * 2 + 1 ] - V[ a * 2 + 1 ] ) - ( V[ b * 2 + 1 ] - V[ a * 2 + 1 ] ) * ( V[ q * 2 ] - V[ a * 2 ] );
				const put = ( ax, az, bx, bz, qx, qz ) => {

					if ( this.asphaltAt && this.asphaltAt( ( ax + bx + qx ) / 3, ( az + bz + qz ) / 3 ) ) emit( B.asphalt, seenA, ax, az, bx, bz, qx, qz, cr < 0, 0 );
					else emit( P, seenP, ax, az, bx, bz, qx, qz, cr < 0, 0 );
					// raster: paving, raised (cells a street already holds stay street)
					fillPoly( [ ax, az, bx, bz, qx, qz ], 2, raisedMask );

				};
				if ( wwIn ) wwClip( V[ a * 2 ], V[ a * 2 + 1 ], V[ b * 2 ], V[ b * 2 + 1 ], V[ q * 2 ], V[ q * 2 + 1 ], put, 0 );
				else put( V[ a * 2 ], V[ a * 2 + 1 ], V[ b * 2 ], V[ b * 2 + 1 ], V[ q * 2 ], V[ q * 2 + 1 ] );

			}
			yield* offLane( P, m0, RAISE + 0.07, GRIDP );
			if ( ! c.alive ) return;
			// a pavement cut by a widened way (WAY_WIDTHS) gets its kerb along the way's new edge, where it goes on outside
			if ( wwIn ) for ( let k = 0; k < wwSeg.length; k += 5 ) {

				const ax = wwSeg[ k ], az = wwSeg[ k + 1 ], dx = wwSeg[ k + 2 ] - ax, dz = wwSeg[ k + 3 ] - az, l = Math.hypot( dx, dz ) || 1, h = wwSeg[ k + 4 ];
				for ( const sd of [ - 1, 1 ] ) {

					let run = [];
					const flush = () => { if ( run.length > 1 ) B.kerb.wall( run, 0, null, 0.055, RAISE + 0.07 ); run = []; };
					const n = Math.max( 1, Math.ceil( l ) );
					for ( let i = 0; i <= n; i ++ ) {

						const t = i / n, ox = - dz / l * sd, oz = dx / l * sd, x = ax + dx * t + ox * h, z = az + dz * t + oz * h;
						if ( ! wwIn( x - ox * 0.05, z - oz * 0.05 ) || wwIn( x + ox * 0.3, z + oz * 0.3 ) || ! inSW( I, V, x + ox * 0.3, z + oz * 0.3 ) ) { flush(); continue; }
						run.push( swY ? [ x, z, swY( x, z ) ] : [ x, z ] );

					}
					flush();

				}

			}

			for ( const e of EG ) {

				const pts = [];
				let mx = 0, mz = 0;
				for ( let k = 0; k < e.length; k += 2 ) { pts.push( [ e[ k ], e[ k + 1 ] ] ); mx += e[ k ]; mz += e[ k + 1 ]; }
				const rd = ringDrop ? ringDrop( e ) : false;
				if ( rd || ( rd === null && lanesSeg.length && pts.length && inLane( mx / pts.length, mz / pts.length ) ) ) continue;
				if ( flatQ && pts.length && flatQ( mx / pts.length, mz / pts.length ) ) continue;
				if ( wwIn && wwRing( e ) ) continue;
				pts.push( pts[ 0 ] );
				// the kerb follows the pavement's top: a point every 3 m where an edge is not straight, each with its own height
				if ( swY ) {

					const dn = [];
					for ( let k = 0; k + 1 < pts.length; k ++ ) {

						const [ ax, az ] = pts[ k ], [ bx, bz ] = pts[ k + 1 ], ya = swY( ax, az ), yb = swY( bx, bz );
						let n = Math.max( 1, Math.ceil( Math.hypot( bx - ax, bz - az ) / 3 ) );
						if ( n > 1 && Math.abs( swY( ( ax + bx ) / 2, ( az + bz ) / 2 ) - ( ya + yb ) / 2 ) < 0.025 ) n = 1; // straight enough as it is
						for ( let s = 0; s < n; s ++ ) { const x = ax + ( bx - ax ) * s / n, z = az + ( bz - az ) * s / n; dn.push( [ x, z, s ? swY( x, z ) : ya ] ); }

					}
					dn.push( [ pts[ pts.length - 1 ][ 0 ], pts[ pts.length - 1 ][ 1 ], swY( pts[ pts.length - 1 ][ 0 ], pts[ pts.length - 1 ][ 1 ] ) ] );
					pts.length = 0; pts.push( ...dn );

				}
				if ( swOver && pts.some( q => swOver( q[ 0 ], q[ 1 ] ) ) ) { // (not under that cover either)

					let run = [];
					const flush = () => { if ( run.length > 1 ) B.kerb.wall( run, 0, null, 0.055, RAISE + 0.07 ); run = []; };
					for ( const q of pts ) { if ( swOver( q[ 0 ], q[ 1 ] ) ) flush(); else { if ( run.length && swOver( ( run[ run.length - 1 ][ 0 ] + q[ 0 ] ) / 2, ( run[ run.length - 1 ][ 1 ] + q[ 1 ] ) / 2 ) ) flush(); run.push( q ); } }
					flush();
					continue;

				}
				if ( SH ) {

					// a pavement's kerb is not drawn across the face of a rock cutting (it showed as a pale line slanting down
					// the rock) nor within 2.2 m of its foot, where heights read from the rasters are part of the way up
					let run = [];
					const flush = () => { if ( run.length > 1 ) B.kerb.wall( run, 0, null, 0.055, RAISE + 0.07 ); run = []; };
					for ( const q of pts ) { const o = cutO( q[ 0 ], q[ 1 ] ); if ( o !== null && o > - 2.2 && o < 1.5 ) flush(); else { if ( run.length && cutSide( run[ run.length - 1 ][ 0 ], run[ run.length - 1 ][ 1 ] ) * cutSide( q[ 0 ], q[ 1 ] ) < 0 ) flush(); run.push( q ); } }
					flush();
					continue;

				}

				if ( wallCut ) { // the kerb does not run up a wall either

					let run = [ pts[ 0 ] ];
					for ( let k = 1; k < pts.length; k ++ ) { if ( wallCut( pts[ k - 1 ][ 0 ], pts[ k - 1 ][ 1 ], pts[ k ][ 0 ], pts[ k ][ 1 ] ) ) { if ( run.length > 1 ) B.kerb.wall( run, 0, null, 0.055, RAISE + 0.07 ); run = []; } run.push( pts[ k ] ); }
					if ( run.length > 1 ) B.kerb.wall( run, 0, null, 0.055, RAISE + 0.07 );
					continue;

				}

				if ( d.tunH && areaCut ) { // nor through a hand underpass

					let run = [ pts[ 0 ] ];
					const flush = () => { if ( run.length > 1 ) B.kerb.wall( run, 0, null, 0.055, RAISE + 0.07 ); run = []; };
					for ( let k = 1; k < pts.length; k ++ ) {

						const a = pts[ k - 1 ], b = pts[ k ], m = Math.max( 1, Math.ceil( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) ) );
						for ( let q = 1; q <= m; q ++ ) { const e = a.map( ( v, i ) => v + ( b[ i ] - v ) * q / m ); if ( areaCut( e[ 0 ], e[ 1 ], e[ 0 ], e[ 1 ] ) ) flush(); else run.push( e ); }

					}
					flush();
					continue;

				}

				B.kerb.wall( pts, 0, null, 0.055, RAISE + 0.07 );

			}

			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

		}

		for ( const [ kind, width, , , flat ] of d.d || [] ) {
			if ( TAG ) TAG( 'deck' );
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			const pts = [], ys = [];
			for ( let k = 0; k < flat.length; k += 3 ) { pts.push( [ flat[ k ], flat[ k + 1 ] ] ); ys.push( flat[ k + 2 ] ); }
			( kind >= 4 ? B.paving : B.asphalt ).strip( pts, - width / 2, width / 2, 0, 3, ys );
			deckBody( pts, ys, width / 2, width, null, kind );

		}

		// the plane: least squares over 1 m samples of the raster inside a hull's or disc's box (within 1 m of the node's level)
		let plane = null;
		const fitPlane = ( x0, x1, z0, z1, cx, cz, y ) => {

			let S = 0, Sx = 0, Sz = 0, Sxx = 0, Szz = 0, Sxz = 0, Sy = 0, Sxy = 0, Szy = 0;
			for ( let x = x0; x <= x1; x += 1 ) for ( let z = z0; z <= z1; z += 1 ) {

				const l = rasY( x, z );
				if ( l !== l || Math.abs( l - y ) >= 1 ) continue;
				const X = x - cx, Z = z - cz;
				S ++; Sx += X; Sz += Z; Sxx += X * X; Szz += Z * Z; Sxz += X * Z; Sy += l; Sxy += X * l; Szy += Z * l;

			}
			if ( S >= 6 ) {

				// solve [ S Sx Sz; Sx Sxx Sxz; Sz Sxz Szz ] [ a b c ] = [ Sy Sxy Szy ]
				const M = [ [ S, Sx, Sz, Sy ], [ Sx, Sxx, Sxz, Sxy ], [ Sz, Sxz, Szz, Szy ] ];
				let ok = true;
				for ( let col = 0; col < 3 && ok; col ++ ) {

					let piv = col;
					for ( let r = col + 1; r < 3; r ++ ) if ( Math.abs( M[ r ][ col ] ) > Math.abs( M[ piv ][ col ] ) ) piv = r;
					if ( Math.abs( M[ piv ][ col ] ) < 1e-6 ) { ok = false; break; }
					[ M[ col ], M[ piv ] ] = [ M[ piv ], M[ col ] ];
					for ( let r = 0; r < 3; r ++ ) if ( r !== col ) { const f = M[ r ][ col ] / M[ col ][ col ]; for ( let q = col; q < 4; q ++ ) M[ r ][ q ] -= f * M[ col ][ q ]; }

				}
				// a plane steeper than 10 % is a misfit (a few cells beside a wall), not a street
				if ( ok ) { const a = M[ 0 ][ 3 ] / M[ 0 ][ 0 ], b = M[ 1 ][ 3 ] / M[ 1 ][ 1 ], c3 = M[ 2 ][ 3 ] / M[ 2 ][ 2 ]; if ( Math.hypot( b, c3 ) < 0.1 ) return [ a, b, c3, cx, cz ]; }

			}
			return null;

		};
		const capY = ( x, z, y ) => {

			let l = rasY( x, z );
			if ( l !== l && R0 ) { // off the raster or at its ragged edge: a mean of the street cells within 3 m, the nearest weighing most (in the wedge of a fork the
				// nearest one alone jumped from the one street to the other, and the hull stood over the lower lane's edge; 19 Dec 2026)

				const fi = x - ox - 0.5, fj = oz - z - 0.5, i = Math.round( fi ), j = Math.round( fj );
				let sw = 0, sy = 0, bd = 1e9;
				for ( let b = Math.max( 0, j - 3 ); b <= Math.min( N - 1, j + 3 ); b ++ ) for ( let a = Math.max( 0, i - 3 ); a <= Math.min( N - 1, i + 3 ); a ++ ) {

					const v = R0[ b * N + a ], e = ( a - fi ) ** 2 + ( b - fj ) ** 2;
					if ( v !== v || e > 9.5 || Math.abs( v - y ) >= 1 ) continue;
					const w = 1 / ( e * e + 0.02 ); sw += w; sy += w * v; if ( e < bd ) bd = e;

				}
				if ( bd < 2.6 ) l = sy / sw; // (none within 1.6 m: the plane)

			}
			if ( l !== l && plane ) l = plane[ 0 ] + plane[ 1 ] * ( x - plane[ 3 ] ) + plane[ 2 ] * ( z - plane[ 4 ] );
			return l === l && Math.abs( l - y ) < 1 ? l : y;

		};
		// a junction disc lies on the streets the same way (map health steps, 18 Dec 2026): flat at its node's level, up to 10 m
		// wide, it stood 0.2..0.9 m over every street that climbs through the junction, a kerb across the lanes
		const layDisc = ( x, z, r, y ) => {

			plane = fitPlane( x - r, x + r, z - r, z + r, x, z, y );
			const A = B.asphalt, rings = Math.max( 1, Math.ceil( r / 2 ) ), c0 = A.v( x, z, 0.071, capY( x, z, y ) );
			let prev = null;
			for ( let q = 1; q <= rings; q ++ ) {

				const R = r * q / rings, sn = 14, ids = [];
				for ( let k = 0; k < sn; k ++ ) { const px = x + Math.cos( k / sn * 6.283 ) * R, pz = z + Math.sin( k / sn * 6.283 ) * R; ids.push( A.v( px, pz, 0.071, capY( px, pz, y ) ) ); }
				for ( let k = 0; k < sn; k ++ ) { const e = ( k + 1 ) % sn; if ( ! prev ) A.i.push( c0, ids[ e ], ids[ k ] ); else A.i.push( prev[ k ], prev[ e ], ids[ e ], prev[ k ], ids[ e ], ids[ k ] ); }
				prev = ids;

			}

		};
		// (map health steps, 18 Dec 2026) A wide carriageway is level across at its axis' height, and in a junction its end lies over the
		// street it meets: 5..10 m out from the node that street has climbed or fallen 0.2..0.9 m, and the car drives on what is
		// drawn, so the ribbon's edge was a kerb across the lanes (every fourth step on the map's car roads). Near a junction node
		// and near a way's own ends the carriageway is laid on the street raster, as the hulls are, in ~2.5 m pieces across.
		const nearNode = ( x, z, r ) => { for ( let k = 0; k < J.length; k += JS ) if ( ( J[ k ] - x ) ** 2 + ( J[ k + 1 ] - z ) ** 2 < ( J[ k + 2 ] + r ) ** 2 ) return true; return false; };
		const onFork = ( x, z ) => { const i = Math.floor( x - ox ), j = Math.floor( oz - z ); return i >= 0 && j >= 0 && i < N && j < N && FORK[ j * N + i ] === 1; };
		const forkNear = FORK ? ( x, z, r ) => {

			const i0 = Math.max( 0, Math.floor( x - ox - r ) ), i1 = Math.min( N - 1, Math.floor( x - ox + r ) ), j0 = Math.max( 0, Math.floor( oz - z - r ) ), j1 = Math.min( N - 1, Math.floor( oz - z + r ) );
			for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) if ( FORK[ j * N + i ] ) return true;
			return false;

		} : null;
		const laid = ( x, z, y, o ) => { plane = null; const l = capY( x, z, y ); return Math.abs( l - y ) < 0.25 + 0.09 * o || FORK && onFork( x, z ) ? l : y; }; // (o metres off the axis: more than a street falls there is the bank or the wall beside it)
		// Out of town a road has no kerb unless a footway runs beside it (Martin, 19 Dec 2026: Haapsalu mnt, the roads to Keila had a kerb the
		// whole way; real country roads end in a gravel shoulder and the ditch). FW: this chunk's footways and cycleways in a 10 m grid, for `walkBy`.
		const FW = new Map();
		for ( const v of d.w || [] ) if ( v[ 0 ] === 4 || v[ 0 ] === 6 ) { const f = v[ 7 ]; for ( let k = 0; k + 3 < f.length; k += 2 ) {
			const ax = f[ k ], az = f[ k + 1 ], bx = f[ k + 2 ], bz = f[ k + 3 ];
			for ( let gx = Math.floor( Math.min( ax, bx ) / 10 ) - 1; gx <= Math.floor( Math.max( ax, bx ) / 10 ) + 1; gx ++ ) for ( let gz = Math.floor( Math.min( az, bz ) / 10 ) - 1; gz <= Math.floor( Math.max( az, bz ) / 10 ) + 1; gz ++ ) { const key = gx * 65536 + gz; let L = FW.get( key ); if ( ! L ) FW.set( key, L = [] ); L.push( ax, az, bx, bz ); }
		} }
		const walkBy = ( x, z, r ) => { const S = FW.get( Math.floor( x / 10 ) * 65536 + Math.floor( z / 10 ) ); if ( ! S ) return false; for ( let k = 0; k < S.length; k += 4 ) { const ax = S[ k ], az = S[ k + 1 ], dx = S[ k + 2 ] - ax, dz = S[ k + 3 ] - az, l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0; if ( Math.hypot( x - ax - dx * t, z - az - dz * t ) < r ) return true; } return false; };
		for ( const w of d.w || [] ) {

			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			if ( ++ sliceN % 10 === 0 ) { yield; if ( ! c.alive ) return; }
			if ( TAG ) TAG( 'way' + w[ 12 ] );

			const [ kind, width, lanes, oneway, type, side, surf, flat ] = w, lanesF = w[ 8 ] || 0, X = w[ 11 ];
			const hw = width / 2;
			// a way that a place draws itself (the Tabasalu kart track's raceway under its own resurfaced ribbon) is left out of the
			// picture; its raster stays, so the physics and the map are unchanged
			if ( this.hidden && hiddenWay( this.hidden, flat, 2 ) ) continue;
			// a footway on ground a place lays itself (the Harjumägi stairs at Vabaduse väljak) is not drawn over it
			if ( kind >= 4 && this.own && ownWay( this.own, flat ) ) continue;
			if ( kind >= 4 ) {

				// footways, cycleways, paths, tracks
				const pts = [];
				for ( let k = 0; k < flat.length; k += 2 ) pts.push( [ flat[ k ], flat[ k + 1 ] ] );
				const b = surf === 4 ? B.turf : surf === 3 ? B.sand : kind === 5 || surf === 2 ? B.gravel : surf === 1 ? B.cobble : kind === 6 ? B.asphalt : B.paving;
				if ( SH ) {

					// A path that comes down into a rock cutting (the stairs to a bus stop) was a ramp of asphalt sticking out
					// of the rock face: the stairs themselves are not built. Such a path is drawn on top only, up to 1.5 m
					// from the edge, and where it runs along the foot of the wall on the floor.
					const fine = [ pts[ 0 ] ];
					for ( let k = 1; k < pts.length; k ++ ) { const a = pts[ k - 1 ], e = pts[ k ], m = Math.max( 1, Math.ceil( Math.hypot( e[ 0 ] - a[ 0 ], e[ 1 ] - a[ 1 ] ) / 1.5 ) ); for ( let q = 1; q <= m; q ++ ) fine.push( [ a[ 0 ] + ( e[ 0 ] - a[ 0 ] ) * q / m, a[ 1 ] + ( e[ 1 ] - a[ 1 ] ) * q / m ] ); }
					const O = fine.map( q => cutO( q[ 0 ], q[ 1 ] ) );
					if ( O.some( o => o !== null && o > 0.1 ) && O.some( o => o !== null && o < - 0.1 ) ) {

						let run = [];
						const flush = () => { if ( run.length > 1 ) b.strip( run, - hw, hw, 0.06, 4 ); run = []; };
						fine.forEach( ( q, k ) => { if ( O[ k ] === null || O[ k ] > 1.5 ) run.push( q ); else flush(); } );
						flush();
						continue;

					}

				}

				const m = markOf( b );
				// A footway of paving, setts or gravel across a car street's asphalt (a crossing) lay draped on the ground's grid, the street on its raster:
				// the two crossed a cm over, a cm under and paving showed in the asphalt in blotches (flat.py, 21 Dec 2026, -9944,14105). It is laid in 1 m
				// rows there and every corner of it inside the street's drawn asphalt goes PAVE_SINK under (the car is on the street there anyway).
				// (21 Dec 2026) The same over the base map's asphalt (carriageway, car park, yard: `T4`) where no car way's ribbon is: a gravel track the city's base map
				// draws as carriageway or yard crossed its asphalt (flat.py: asphalt / gravel 1 600 m2, 9222,-324; 6626,-1893)
				// (22 Dec 2026) And over the base map's paving and footways (types 1, 2, 5, 6: `T4` 2) for a track of setts, gravel, sand or turf: it crossed the paved square or
				// footway it runs over the same way (flat.py: cobble / paving 211,159; gravel / paving 90,316; gravel / walk). The base map is kerb-exact: its paving wins
				const soft = b !== B.paving && b !== B.asphalt && b !== B.walk;
				const inX = T4 ? ( a, b ) => { if ( inRib0 && inRib0( a, b ) ) return true; const i = Math.floor( a ), j = Math.floor( b ); return i >= 0 && j >= 0 && i < N && j < N && ( T4[ j * N + i ] === 1 || soft && T4[ j * N + i ] === 2 ); } : inRib0;
				const xing = inX && b !== B.asphalt && pts.some( ( q, k ) => { if ( ! k ) return false; const p0 = pts[ k - 1 ], n = Math.ceil( Math.hypot( q[ 0 ] - p0[ 0 ], q[ 1 ] - p0[ 1 ] ) * 2 ); for ( let e = 0; e <= n; e ++ ) if ( inX( p0[ 0 ] + ( q[ 0 ] - p0[ 0 ] ) * e / n - ox, oz - p0[ 1 ] - ( q[ 1 ] - p0[ 1 ] ) * e / n ) ) return true; return false; } );
				b.strip( pts, - hw, hw, 0.06, xing ? 1 : 4 );
				if ( xing ) { const P = b.p.a; for ( let k = m.p; k + 2 < b.p.length; k += 3 ) if ( inX( P[ k ] - ox, oz - P[ k + 2 ] ) ) P[ k + 1 ] -= PAVE_SINK; }
				yield* offLane( b, m, 0.06, GRIDS );
				if ( ! c.alive ) return;
				continue;

			}

			// the carriageway, as wide at every point as the way is there
			const pts = roadPoints( w ), ys = w[ 9 ] ? pts.map( p => p[ 2 ] ) : null, wAt = widthFn( w );
			const HW = wAt ? p => wAt( p.s ) / 2 : hw;
			const add = ( f, a, sg = 1 ) => typeof f === 'function' ? p => sg * ( f( p ) + a ) : sg * ( f + a );
			// tram tracks on a bridge (prepare-extra makes them deck pieces, w[ 10 ] = no cars): their bed is concrete, not the
			// road's asphalt (Pärnu mnt viaduct, 10 Dec 2026: the tram corridor read as more carriageway)
			const top = w[ 10 ] && type === 1 ? B.verge : [ B.asphalt, B.cobble, B.gravel, B.sand, B.turf ][ surf ] || B.asphalt;
			// A service way's asphalt across a base map paved yard (type 1, 2, 6: RANK 3) lay draped on another grid than the paving and the two crossed a cm
			// over, a cm under: asphalt blotches in the light paving (flat.py, 21 Dec 2026, 4674,-429). The paving wins, as the area loop's RANK has it: the ribbon
			// goes 6 cm under it there. Only the picture: the car stands on the street raster and the drawn top as before.
			// (22 Dec 2026) The base map's asphalt footway (type 5, RANK 2) too: a service way laid over one crossed it the same way (flat.py: asphalt / walk,
			// 6045,-283; 2543,290; 1222,-1158). The base map is kerb-exact, the way's width a guess: the footway wins.
			const pave = kind === 3 && ! surf && type === 0 ? ( () => { let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity; for ( let k = 0; k < flat.length; k += 2 ) { x0 = Math.min( x0, flat[ k ] ); x1 = Math.max( x1, flat[ k ] ); z0 = Math.min( z0, flat[ k + 1 ] ); z1 = Math.max( z1, flat[ k + 1 ] ); }
				const P = ARV.filter( q => q.r >= 2 && q.x0 < x1 + hw && q.x1 > x0 - hw && q.z0 < z1 + hw && q.z1 > z0 - hw && ! q.nb ); return P.length ? P : null; } )() : null;
			const sunk0 = pave ? ( x, z ) => { for ( const q of pave ) if ( x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inFlat( q.flat, x, z ) ) return PAVE_SINK; return 0; } : null;
			const lose = RIBS && ! w[ 10 ] && kind <= 3 && surf !== 2 ? ( surf ? surfLoses( kind ) : asphLoses( kind ) ) : null; // (setts only: a gravel lane's sunk end crossed the junction hull in the band where it slopes, -21465,-144)
			const sunk1 = lose ? ( sunk0 ? ( x, z ) => Math.max( sunk0( x, z ), lose( x, z ) ) : lose ) : sunk0;
			// (22 Dec 2026) A street through a place that lays its own paving (`roads.over`: the airport's apron and taxiways, a fuel station's forecourt slab,
			// a kart track) lay on the street raster, the module's paving on its own grid: the two crossed a cm over, a cm under (flat.py: Lambert#ffffff+map /
			// fuel vs roads.asphalt, 3605,2137; 7716,8547). The module's paving wins: the ribbon goes OVER_SINK under there (PAVE_SINK left it in the slab where the street raster lies a few cm over the ground, -17945,13838). Only the picture.
			const sunk = ovr4 ? ( sunk1 ? ( x, z ) => ovr4( x, z ) ? OVER_SINK : sunk1( x, z ) : ( x, z ) => ovr4( x, z ) ? OVER_SINK : 0 ) : sunk1;
			if ( type === 0 && R0 && pts.length > 1 ) top.stripLaid( pts, HW, 0.07, 4, nearNode, laid, forkNear, sunk ); else top.strip( pts, add( HW, 0, - 1 ), HW, 0.07, 4 );
			if ( type === 1 ) deckBody( pts, ys, hw, width, deckX( w ), kind, w[ 5 ] );
			if ( type === 2 ) {

				// tunnel: walls and a ceiling; near the mouths the box stands out of the ground as the portal. The walls run on
				// mitred offset lines (`mitred`): offset square to each segment, the outer side of every bend left a slit
				// that showed the sky as a thin pole of light in the wall (Ülemiste tunnel, 16 Dec 2026)
				for ( const sd of [ - 1, 1 ] ) B.tunnel.wall( mitred( pts, sd * ( hw + 0.3 ) ), 0, ys, - 0.2, TH + ( d.tunH ? 0.6 : 0 ) );
				// the roof reaches halfway to a twin tube beside it (see tunGap)
				const roofTo = sd => p => {

					const k = pts.indexOf( p ), a = pts[ Math.max( 0, k - 1 ) ], b = pts[ Math.min( pts.length - 1, k + 1 ) ];
					const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], l = Math.hypot( dx, dz ) || 1;
					const e = tunGap( p[ 0 ], p[ 1 ], sd * dz / l, - sd * dx / l, ys ? ys[ k ] : p[ 2 ], hw );
					return sd * ( e === null ? hw + 0.3 : ( hw + 0.3 + e ) / 2 + 0.05 );

				};
				B.tunnel.strip( pts, roofTo( - 1 ), roofTo( 1 ), TH, 4, ys );
				if ( d.tunH ) {

					B.tunnel.strip( pts, roofTo( - 1 ), roofTo( 1 ), TH + 0.6, 4, ys ); // the slab's top, seen at the mouths beyond the road
					// an asphalt apron on the ground along the walls and before the mouths, where the ground is cut away round the box
					const P2 = pts.map( p => [ p[ 0 ], p[ 1 ] ] ), n2 = P2.length;
					const PE = P2.map( p => p.slice() ); // 0.6 m past the ends, over the mouths' own aprons
					for ( const [ a, b ] of [ [ PE[ 0 ], P2[ 1 ] ], [ PE[ n2 - 1 ], P2[ n2 - 2 ] ] ] ) { const l = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ) || 1; a[ 0 ] += ( a[ 0 ] - b[ 0 ] ) / l * 0.6; a[ 1 ] += ( a[ 1 ] - b[ 1 ] ) / l * 0.6; }
					if ( d.tunCover ) { // under an embankment: a grass lid closes the ground cut away round the box, over its roof and down its sides

						for ( const sd of [ - 1, 1 ] ) B.asphalt.strip( pts, Math.min( sd * ( hw - 0.1 ), sd * ( hw + 0.34 ) ), Math.max( sd * ( hw - 0.1 ), sd * ( hw + 0.34 ) ), 0.06, 4, ys ); // the floor runs to the walls
						const EO = hw + 2.6, off = [ - EO, - hw - 1.4, - hw - 0.45, 0, hw + 0.45, hw + 1.4, EO ];
						let prev = null;
						for ( let q = 0; q + 1 < n2 && ! d.tunNoLid; q ++ ) {

							const a = P2[ q ], b = P2[ q + 1 ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1, ux = ( b[ 0 ] - a[ 0 ] ) / l, uz = ( b[ 1 ] - a[ 1 ] ) / l, m = Math.max( 1, Math.round( l ) );
							for ( let s = q ? 1 : 0; s <= m; s ++ ) {

								const x = a[ 0 ] + ux * l * s / m, z = a[ 1 ] + uz * l * s / m, yr = ys[ q ] + ( ys[ q + 1 ] - ys[ q ] ) * s / m + TH + 0.63;
								const row = off.map( o => { const px = x + uz * o, pz = z - ux * o, yg = W.heightSmooth( px, pz ) + 0.02; return B.turf.v( px, pz, 0, Math.abs( o ) < hw + 1 ? Math.max( yg, yr ) : yg ); } );
								if ( prev ) for ( let e = 0; e + 1 < off.length; e ++ ) B.turf.quad( prev[ e ], prev[ e + 1 ], row[ e + 1 ], row[ e ] );
								prev = row;
								// the lid's open end beside the mouth: a wing wall under it
								if ( ( q === 0 && s === 0 ) || ( q + 2 === n2 && s === m ) ) for ( const sd of [ - 1, 1 ] ) {

									const E = [ hw + 0.25, hw + 0.45, hw + 1.4, EO ], yb = yr - TH - 1.2, W0 = E.map( o => { const px = x + uz * o * sd, pz = z - ux * o * sd, yg = W.heightSmooth( px, pz ) + 0.03; return [ B.rwall.v( px, pz, 0, yb ), B.rwall.v( px, pz, 0, o < hw + 1 ? Math.max( yg, yr ) : yg ) ]; } );
									for ( let e = 0; e < 3; e ++ ) { B.rwall.quad( W0[ e ][ 0 ], W0[ e + 1 ][ 0 ], W0[ e + 1 ][ 1 ], W0[ e ][ 1 ] ); B.rwall.quad( W0[ e ][ 1 ], W0[ e + 1 ][ 1 ], W0[ e + 1 ][ 0 ], W0[ e ][ 0 ] ); }

								}

							}

						}

					} else for ( const sd of [ - 1, 1 ] ) B.asphalt.strip( PE, Math.min( sd * ( hw + 0.3 ), sd * ( hw + 2.4 ) ), Math.max( sd * ( hw + 0.3 ), sd * ( hw + 2.4 ) ), 0.055, 1 );
					for ( const [ a, b ] of [ [ P2[ 0 ], P2[ 1 ] ], [ P2[ n2 - 1 ], P2[ n2 - 2 ] ] ] ) {

						const dx = a[ 0 ] - b[ 0 ], dz = a[ 1 ] - b[ 1 ], l = Math.hypot( dx, dz ) || 1, e = hw + 2.4, ya = ys[ a === P2[ 0 ] ? 0 : n2 - 1 ];
						for ( const o of [ 0, 0.05 ] ) B.tunnel.wall( [ [ a[ 0 ] + dz / l * hw + dx / l * o, a[ 1 ] - dx / l * hw + dz / l * o ], [ a[ 0 ] - dz / l * hw + dx / l * o, a[ 1 ] + dx / l * hw + dz / l * o ] ], 0, [ ya, ya ], - 0.8, 0.07 ); // the sill under the floor's end
						for ( let o = - e; o < e - 0.1; o += e / 4 ) B.asphalt.strip( [ [ a[ 0 ], a[ 1 ] ], [ a[ 0 ] + dx / l * 2.4, a[ 1 ] + dz / l * 2.4 ] ], o, o + e / 4, d.tunCover ? 0.13 : 0.06, 0.8 );

					}

				}
				// light wall panels on both sides, a hand's breadth inside the structural wall
				// (0.4 m past each end of the piece, so two pieces meeting at a bend leave no slit between their panels)
				for ( const sd of [ - 1, 1 ] ) {

					const ext = mitred( pts, sd * ( hw + 0.22 ) ), ne = ext.length;
					if ( ne > 1 ) for ( const [ e, f ] of [ [ 0, 1 ], [ ne - 1, ne - 2 ] ] ) {

						const dx = ext[ e ][ 0 ] - ext[ f ][ 0 ], dz = ext[ e ][ 1 ] - ext[ f ][ 1 ], l = Math.hypot( dx, dz ) || 1;
						ext[ e ][ 0 ] += dx / l * 0.4; ext[ e ][ 1 ] += dz / l * 0.4;

					}
					B.tunpanel.wall( ext, 0, ys, 0.25, Math.min( 3.8, TH - 0.25 ) );

				}
				// two rows of lamp fittings under the ceiling, 1.5 m long every 4 m
				const tl = [ 0 ];
				for ( let k = 1; k < pts.length; k ++ ) tl.push( tl[ k - 1 ] + Math.hypot( pts[ k ][ 0 ] - pts[ k - 1 ][ 0 ], pts[ k ][ 1 ] - pts[ k - 1 ][ 1 ] ) );
				const tAt = s => {

					let k = 1; while ( k < pts.length - 1 && tl[ k ] < s ) k ++;
					const a = pts[ k - 1 ], b = pts[ k ], t = Math.min( 1, Math.max( 0, ( s - tl[ k - 1 ] ) / ( ( tl[ k ] - tl[ k - 1 ] ) || 1 ) ) );
					const ya = ys ? ys[ k - 1 ] : a[ 2 ], yb = ys ? ys[ k ] : b[ 2 ];
					return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, ya === undefined ? undefined : ya + ( yb - ya ) * t ];

				};
				const lo = Math.min( 2.2, hw * 0.55 );
				for ( let s = 1; s + 1.5 < tl[ tl.length - 1 ]; s += 4 ) {

					const p0 = tAt( s ), p1 = tAt( s + 1.5 ), seg = [ p0.slice( 0, 2 ), p1.slice( 0, 2 ) ], sy = p0[ 2 ] === undefined ? null : [ p0[ 2 ], p1[ 2 ] ];
					for ( const o of [ - lo, lo ] ) B.tunlamp.strip( seg, o - 0.15, o + 0.15, TH - 0.04, 2, sy );

				}

			}

			if ( kind === 3 || w[ 10 ] ) continue;
			// kerbs and tagged pavements, cut back at junctions; a gravel or sand road has neither
			const hwAt = s => typeof HW === 'function' ? HW( { s } ) : HW;
			if ( ! ( type || surf >= 2 ) ) for ( const sg of [ 1, - 1 ] ) {

				// each side on its own: at a T the kerb across from the side street runs on
				// and no kerb where another carriageway goes on beyond this one (two ways on one carriageway, a side street)
				// nor where the base map's carriageway goes on beyond the edge, flat (Haabersti, 14 Dec 2026: Paldiski mnt is mapped as
				// one-lane ways of 3.4 m inside a 30 m carriageway, and the kerbs of their edges lay as pale lines across the real lanes)
				// also where the base map's carriageway goes on 0.6 m beyond the edge and its own footway or island begins before 1.5 m:
				// the real kerb is the base map's edge there, and the way's kerb and pavement strip lay as pale broken lines in the
				// parking lane between them (Kalaranna by Kultuurikatel, Kaardipatrull mxnafgys, 17 Dec 2026)
				const roadOn = ( x, z, s, ux, uz ) => { for ( const e of [ 0.6, 1.5 ] ) { const o = sg * ( hwAt( s ) + e ), q = cell( x + uz * o, z - ux * o ), i = Math.floor( q[ 0 ] ), j = Math.floor( q[ 1 ] ); if ( i < 0 || j < 0 || i >= N || j >= N ) return false; const k = j * N + i; if ( e > 1 && ( A4[ k ] & 2 ) ) return true; if ( A4[ k ] !== 1 || raisedMask && raisedMask[ k ] ) return false; } return true; };
				const keepK0 = boxed ? ( x, z, s, ux, uz ) => { const o = sg * ( hwAt( s ) + 0.12 ), o2 = sg * ( hwAt( s ) + 0.45 ); return ! inBox( x + uz * o, z - ux * o, 0.6 ) && ! covered( x + uz * o2, z - ux * o2, ux, uz, 99, 0, w[ 12 ] ); } : ( x, z ) => ! nearJ( x, z, 1.5, type );
				const keepK1 = A4 && ! type ? ( x, z, s, ux, uz ) => keepK0( x, z, s, ux, uz ) && ! roadOn( x, z, s, ux, uz ) : keepK0;
				// out of town (the Tallinn signs' hull + 120 m): a kerb only on a side OSM tags a sidewalk on, or where a footway or cycleway is mapped
				// within 6 m of the edge (a village street with its pavement, a bus stop's platform path); the rest is the asphalt's edge on the shoulder
				const tagged = !! ( side & ( sg > 0 ? 1 : 2 ) );
				// a highway's `sidewalk` tag out of town is the path beside it, not a pavement on a kerb at the lanes' edge (Martin, 24 Dec 2026: Hüüru): it
				// counts like no tag, the kerb and its paving band stand only where a footway is really mapped alongside
				const wayOut = ( ! tagged || kind === 1 ) && ( ! inTown( flat[ 0 ], flat[ 1 ] ) || ! inTown( flat[ flat.length - 2 ], flat[ flat.length - 1 ] ) );
				const keepK = ! wayOut ? keepK1 : ( x, z, s, ux, uz ) => { if ( ! inTown( x, z ) ) { const o = sg * ( hwAt( s ) + 3 ); if ( ! walkBy( x + uz * o, z - ux * o, 3.2 ) ) return false; } return keepK1( x, z, s, ux, uz ); };
				// where the base map's carriageway goes on beyond most of this side (a parking lane, Telliskivi), a short run left
				// between the dropped stretches and a junction is not a kerb either: a slanted pale strip of pavement stood in the
				// parking lane at the Telliskivi / Kopli junction (Kaardipatrull mxnajun1, 15 Dec 2026). Runs under 12 m go when
				// the base map test took out more than half of what the junction cut leaves.
				let R = runs( pts, keepK );
				if ( keepK !== keepK0 ) { // (the base map test or the out-of-town test took stretches: scraps go)

					const len = rr => { let L = 0; for ( let k = 1; k < rr.length; k ++ ) L += Math.hypot( rr[ k ][ 0 ] - rr[ k - 1 ][ 0 ], rr[ k ][ 1 ] - rr[ k - 1 ][ 1 ] ); return L; };
					const kept = R.reduce( ( a, rr ) => a + len( rr ), 0 ), all = runs( pts, keepK0 ).reduce( ( a, rr ) => a + len( rr ), 0 );
					if ( all > 0 && kept < all * 0.5 ) R = R.filter( rr => len( rr ) >= 12 );
					else if ( kept < all - 0.5 ) R = R.filter( rr => len( rr ) >= 3 ); // a scrap left between dropped stretches (mxnafgys)

				}

				for ( const r of R ) if ( sg > 0 ) B.kerb.strip( r, HW, add( HW, 0.25 ), 0.064, 2 ); else B.kerb.strip( r, add( HW, 0.25, - 1 ), add( HW, 0, - 1 ), 0.064, 2 );
				// the footway beside it stops where it would lie on another street's lane (a slip road running in beside the main road: the band
				// stood 0.2 m over its lane, -6392,9838; -6604,10154; map health, 19 Dec 2026)
				if ( side & ( sg > 0 ? 1 : 2 ) ) {

					const onStreet = ( x, z, s, ux, uz ) => { if ( ! R0 || type ) return false; for ( const e of [ 0.9, 1.7, 2.5 ] ) { const o = sg * ( hwAt( s ) + e ), i = Math.floor( x + uz * o - ox ), j = Math.floor( oz - z + ux * o ); if ( i >= 0 && j >= 0 && i < N && j < N && R0[ j * N + i ] === R0[ j * N + i ] ) return true; } return false; };
					// nor where the base map already draws the ground there (a footway, island, yard or car park, `A4`): the band (paving, 6.2 cm, 4 m
					// pieces) lay under the base map's asphalt footway (7.3 cm, its own grid) and the two crossed a cm over, a cm under: light paving in the
					// walk in blotches (flat.py, 21 Dec 2026, 4584,-38; 3455,2027). The base map is kerb-exact, the band a guess off OSM's sidewalk tag.
					const based = A4 ? ( x, z, s, ux, uz ) => { for ( const e of [ 0.9, 2.0 ] ) { const o = sg * ( hwAt( s ) + e ), q = cell( x + uz * o, z - ux * o ), i = Math.floor( q[ 0 ] ), j = Math.floor( q[ 1 ] ); if ( i < 0 || j < 0 || i >= N || j >= N || ! A4[ j * N + i ] ) return false; } return true; } : null;
					const keepP = ( x, z, s, ux, uz ) => keepK( x, z, s, ux, uz ) && ! onStreet( x, z, s, ux, uz ) && ! ( based && based( x, z, s, ux, uz ) );
					for ( const r of R.length ? runs( pts, keepP ) : R ) if ( sg > 0 ) B.paving.strip( r, add( HW, 0.25 ), add( HW, 2.6 ), 0.062, 3 ); else B.paving.strip( r, add( HW, 2.6, - 1 ), add( HW, 0.25, - 1 ), 0.062, 3 );

				}

			}

			// ---- paint, as on the street: only where the street is painted (the small streets are bare asphalt) ----
			const mark = X ? X[ 0 ] : 0;
			if ( ! mark || surf || width < 4.6 || PT ) continue;
			const [ n, nF ] = lanesByWidth( width, Math.max( 1, lanes ), lanesF, oneway ), Lw = X[ 2 ], T0 = X[ 3 ], T1 = X[ 7 ], flags = X[ 11 ] || 0;
			const lines = laneLines( n, oneway, nF, width );
			// where the way narrows to its neighbour, its lines run on from the neighbour's lines; a line the neighbour
			// does not have begins where the road has reached its full width
			if ( T0 && X[ 5 ] > 0 ) { const [ a, b ] = lanesByWidth( X[ 4 ], X[ 5 ], X[ 6 ], oneway ); joinLines( lines, laneLines( a, oneway, b, X[ 4 ] ), 0 ); }
			if ( T1 && X[ 9 ] > 0 ) { const [ a, b ] = lanesByWidth( X[ 8 ], X[ 9 ], X[ 10 ], oneway ); joinLines( lines, laneLines( a, oneway, b, X[ 8 ] ), 1 ); }
			const lw = mark === 2 ? 0.15 : 0.12, per = mark === 2 ? 12 : 6, on = mark === 2 ? 3 : 1.5;
			const nearEnd = s => ( flags & 1 ) && Lw - s < 24, nearStart = s => ( flags & 2 ) && s < 24;
			const draw = ( off, keep, wd = lw ) => { for ( const r of runs( pts, keep ) ) B.mark.strip( r, add( off, - wd / 2 ), add( off, wd / 2 ), 0.097, 2 ); };
			for ( const l of lines ) {

				const o = l.o, a0 = l.m0 === undefined ? 0 : l.m0 - o, a1 = l.m1 === undefined ? 0 : l.m1 - o;
				// a line that goes on into the neighbouring way shifts to the neighbour's place in a short straight run at the end of
				// the way (not an S-curve over the whole taper: lines are straight, lanes keep their width, the lane that is added begins
				// where the road has its full width)
				const sh0 = a0 ? Math.min( T0 || 12, Math.max( 8, Math.abs( a0 ) * 12 ) ) : 0, sh1 = a1 ? Math.min( T1 || 12, Math.max( 8, Math.abs( a1 ) * 12 ) ) : 0;
				const off = a0 || a1 ? p => o + ( a0 ? a0 * Math.max( 0, 1 - p.s / sh0 ) : 0 ) + ( a1 ? a1 * Math.max( 0, 1 - ( Lw - p.s ) / sh1 ) : 0 ) : o;
				const there = s => ( ! T0 || l.m0 !== undefined || s >= T0 ) && ( ! T1 || l.m1 !== undefined || s <= Lw - T1 );
				// before a junction the lines are solid: lane lines of the lanes that drive towards it, and the centre line
				const solid = l.t >= 2 ? () => true : l.t === 1 || oneway ? s => nearEnd( s ) || nearStart( s ) : l.d === 1 ? nearEnd : nearStart;
				const offAt = typeof off === 'function' ? s => off( { s } ) : () => off;
				const keep = boxed ? ( x, z, s, ux, uz ) => { if ( ! there( s ) || ! ( solid( s ) || ( s % per ) < on ) ) return false; const o = offAt( s ), lx = x + uz * o, lz = z - ux * o; return ! inBox( lx, lz, 0.4, ux, uz, w[ 12 ] ?? - 1 ) && ! covered( lx, lz, ux, uz, kind, hwAt( s ), w[ 12 ], lanes ); }
					: ( x, z, s ) => there( s ) && ( solid( s ) || ( s % per ) < on ) && ! nearJ( x, z, 3, type );
				if ( l.t === 3 ) { draw( add( off, - 0.11 ), keep, 0.1 ); draw( add( off, 0.11 ), keep, 0.1 ); }
				else draw( off, keep, l.t === 1 && width < 5.5 ? 0.1 : lw );

			}

			// edge lines on the highways
			if ( mark === 2 ) for ( const sg of [ 1, - 1 ] ) {

				const edge = boxed ? ( x, z, s, ux, uz ) => { const o = sg * ( hwAt( s ) - 0.3 ), lx = x + uz * o, lz = z - ux * o; return ! inBox( lx, lz, 0.4 ) && ! covered( lx, lz, ux, uz, kind, hwAt( s ), w[ 12 ], lanes ); } : ( x, z ) => ! nearJ( x, z, 3, type );
				draw( add( HW, - 0.3, sg ), edge );

			}

		}

		yield; if ( ! c.alive ) return;
		// a sheet of asphalt on the deck, its corners at the deck's level there (src/deck-gaps.js)
		const onDeck = ( x0, z1, x1, z0, lift, y ) => { const A = B.asphalt, q = ( x, z ) => A.v( x, z, lift, deckLevel( LV[ 1 ], N, x - ox, oz - z, y ) ); A.quad( q( x0, z0 ), q( x1, z0 ), q( x1, z1 ), q( x0, z1 ) ); };
		// the closed gaps between decks, one square metre each
		for ( const k of fillers ) {
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			const i = k % N, j = ( k - i ) / N, y = LV[ 1 ][ k ], x0 = ox + i - 0.05, z1 = oz - j + 0.05, x1 = x0 + 1.1, z0 = z1 - 1.1;
			onDeck( x0, z1, x1, z0, 0.06, y );
			B.kerb.quad( B.kerb.v( x0, z1, - 0.9, y ), B.kerb.v( x1, z1, - 0.9, y ), B.kerb.v( x1, z0, - 0.9, y ), B.kerb.v( x0, z0, - 0.9, y ) );

		}

		// and the deck cells beside them, a centimetre and a half down: a cell counts as deck by its middle, the deck's drawn edge runs
		// across it (a row of small holes along both edges of the closed gap)
		if ( fillers.length ) {

			const F = new Set( fillers ), E = new Set(), V = LV[ 1 ];
			for ( const k of fillers ) for ( const o of [ 1, - 1, N, - N, N + 1, N - 1, 1 - N, - N - 1 ] ) if ( ! F.has( k + o ) && Math.abs( V[ k + o ] - V[ k ] ) < 0.3 ) E.add( k + o );
			for ( const k of E ) {

				const i = k % N, j = ( k - i ) / N, y = V[ k ], x0 = ox + i - 0.05, z1 = oz - j + 0.05, x1 = x0 + 1.1, z0 = z1 - 1.1;
				onDeck( x0, z1, x1, z0, 0.045, y );

			}

		}

		// The floor of a walled cutting (corr 2, no rock): the ground mesh is cut away there, and the base map's areas do not quite meet the
		// ways (a way moved onto its lanes, or tapering at a joint): slits up to 1.5 m wide with the sky in them between the lanes and the
		// median in the Ülemiste trench (1862,1616; 18 Dec 2026). A plain sheet under everything, left out deep inside the ways' own asphalt.
		if ( TAG ) TAG( 'sheet' );
		if ( c.corr && LV[ 0 ] && ! SH ) {

			const CO = c.corr, V = LV[ 0 ], T2 = LV[ 2 ];
			const open = k => { if ( CO[ k ] !== 2 || ( T2 && T2[ k ] === T2[ k ] ) ) return false; const i = k % N, j = ( k - i ) / N; for ( let b = - 3; b <= 3; b += 2 ) for ( let a = - 3; a <= 3; a += 2 ) { const ii = i + a, jj = j + b; if ( ii >= 0 && jj >= 0 && ii < N && jj < N ) { const v = V[ jj * N + ii ]; if ( v !== v ) return true; } } return false; };
			for ( let j = 0; j < N; j ++ ) {

				if ( ( j & 15 ) === 0 && tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }
				for ( let i = 0; i < N; i ++ ) {

					if ( ! open( j * N + i ) ) continue;
					let e = i + 1; while ( e < N && e < i + 4 && open( j * N + e ) ) e ++;
					const x0 = ox + i, z1 = oz - j, z0 = z1 - 1, A = B.asphalt, H = ( x, z ) => GRIDS.h( x, z );
					let x1 = ox + e, y = [ H( x0, z0 ), H( x1, z0 ), H( x1, z1 ), H( x0, z1 ) ];
					if ( e > i + 1 && Math.max( ...y ) - Math.min( ...y ) > 0.2 ) { e = i + 1; x1 = x0 + 1; y = [ y[ 0 ], H( x1, z0 ), H( x1, z1 ), y[ 3 ] ]; } // (4 m pieces ran up the wall's foot over the lane, -11,333)
					A.quad( A.v( x0, z0, - 0.04, y[ 0 ] ), A.v( x1, z0, - 0.04, y[ 1 ] ), A.v( x1, z1, - 0.04, y[ 2 ] ), A.v( x0, z1, - 0.04, y[ 3 ] ) );
					i = e - 1;

				}

			}

		}

		if ( TAG ) TAG( 'hull' );
		if ( d.jp ) {

			// The hull lies on the streets under it (Kaardipatrull mxoil9hq, 16 Dec 2026): drawn flat at its node's level it stood up
			// to 0.2 m over a street that climbs through the junction (Depo's entrance on Peterburi tee), and since the car drives on
			// what is drawn (9828564) that edge was a step it jumped on. The fan is cut into ~2 m triangles, each corner at the street
			// raster's level where that is within 1 m of the node (else the node's level: a street passing under or over).
			// A hull reaching past the chunk (it is listed in one chunk only) takes a plane fitted to its own corners inside the raster.
			// (21 Dec 2026) Inside a street of setts or gravel (OSM `surface`, `inRibS`) its corners go PAVE_SINK under: the asphalt hull and the street's own
			// ribbon crossed a cm over, a cm under, and asphalt showed through the setts at every junction of the old town (flat.py, asphalt / cobble 1 700 m2).
			for ( const h of d.jp ) {

				const y = h[ 0 ], n = ( h.length - 1 ) / 2;
				let cx = 0, cz = 0;
				for ( let k = 1; k < h.length; k += 2 ) { cx += h[ k ]; cz += h[ k + 1 ]; }
				cx /= n; cz /= n;
				let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
				for ( let k = 1; k < h.length; k += 2 ) { x0 = Math.min( x0, h[ k ] ); x1 = Math.max( x1, h[ k ] ); z0 = Math.min( z0, h[ k + 1 ] ); z1 = Math.max( z1, h[ k + 1 ] ); }
				plane = fitPlane( x0, x1, z0, z1, cx, cz, y );
				for ( let k = 0; k < n; k ++ ) {

					const ax = h[ 1 + 2 * k ], az = h[ 2 + 2 * k ], bx = h[ 1 + 2 * ( ( k + 1 ) % n ) ], bz = h[ 2 + 2 * ( ( k + 1 ) % n ) ];
					const m = Math.max( 1, Math.min( 12, Math.ceil( Math.max( Math.hypot( ax - cx, az - cz ), Math.hypot( bx - cx, bz - cz ), Math.hypot( bx - ax, bz - az ) ) / 2 ) ) );
					// rows from the centre (r = 0) to the edge (r = m), row r has r + 1 points from the a side to the b side
					const row = [], rowP = [];
					for ( let r = 0; r <= m; r ++ ) {

						const ids = [], ps = [];
						for ( let q = 0; q <= r; q ++ ) {

							const ta = r ? ( r - q ) / m : 0, tb = r ? q / m : 0;
							const x = cx + ( ax - cx ) * ta + ( bx - cx ) * tb, z = cz + ( az - cz ) * ta + ( bz - cz ) * tb;
							ids.push( B.asphalt.v( x, z, 0.071, capY( x, z, y ) - ( hullSinks && hullSinks( x, z ) ? PAVE_SINK : 0 ) ) ); ps.push( x, z );

						}
						row.push( ids ); rowP.push( ps );

					}
					// not on a hand lawn (a roundabout's central island the hull reached into, mxmd0ep7)
					// (a triangle with any corner on it goes: those across the edge lie under the island's paved apron)
					// (under the islands' paving: a triangle wholly inside one)
					const lawn = HAND_ISLANDS.length ? ( r0, q0, r1, q1, r2, q2 ) => {

						const P = [ rowP[ r0 ][ 2 * q0 ], rowP[ r0 ][ 2 * q0 + 1 ], rowP[ r1 ][ 2 * q1 ], rowP[ r1 ][ 2 * q1 + 1 ], rowP[ r2 ][ 2 * q2 ], rowP[ r2 ][ 2 * q2 + 1 ] ];
						return handLawnAt( P[ 0 ], P[ 1 ] ) || handLawnAt( P[ 2 ], P[ 3 ] ) || handLawnAt( P[ 4 ], P[ 5 ] ) || ( handAt( P[ 0 ], P[ 1 ] ) && handAt( P[ 2 ], P[ 3 ] ) && handAt( P[ 4 ], P[ 5 ] ) );

					} : () => false;
					for ( let r = 0; r < m; r ++ ) for ( let q = 0; q <= r; q ++ ) {

						if ( ! lawn( r, q, r + 1, q + 1, r + 1, q ) ) B.asphalt.i.push( row[ r ][ q ], row[ r + 1 ][ q + 1 ], row[ r + 1 ][ q ] );
						if ( q < r && ! lawn( r, q, r, q + 1, r + 1, q + 1 ) ) B.asphalt.i.push( row[ r ][ q ], row[ r ][ q + 1 ], row[ r + 1 ][ q + 1 ] );

					}

				}

			}

			if ( TAG ) TAG( 'disc' );
			for ( let k = 0; k < J.length; k += JS ) if ( J[ k + 4 ] ) layDisc( J[ k ], J[ k + 1 ], J[ k + 2 ] + 0.4, J[ k + 3 ] );

		} else for ( let k = 0; k < J.length; k += JS ) layDisc( J[ k ], J[ k + 1 ], J[ k + 2 ] + 0.4, J[ k + 3 ] );
		// one road drawn as two carriageways: a double line between them, or a solid line along each where they are further apart
		for ( const [ wide, A, Bq ] of PT ? [] : d.ml || [] ) {

			const n = A.length / 2;
			if ( n < 2 ) continue;
			const pa = [], pb = [], pm = [];
			for ( let k = 0; k < A.length; k += 2 ) { pa.push( [ A[ k ], A[ k + 1 ] ] ); pb.push( [ Bq[ k ], Bq[ k + 1 ] ] ); pm.push( [ ( A[ k ] + Bq[ k ] ) / 2, ( A[ k + 1 ] + Bq[ k + 1 ] ) / 2 ] ); }
			// these lines stop at the junction box too
			const cut = P => boxed ? runs( P, ( x, z ) => ! inBox( x, z, 0.4 ), 0.5 ) : [ P ];
			if ( ! wide ) { for ( const r of cut( pm ) ) { B.mark.strip( r, - 0.16, - 0.06, 0.097, 2 ); B.mark.strip( r, 0.06, 0.16, 0.097, 2 ); } continue; }
			for ( const r of cut( pa ) ) B.mark.strip( r, - 0.075, 0.075, 0.097, 2 );
			for ( const r of cut( pb ) ) B.mark.strip( r, - 0.075, 0.075, 0.097, 2 );

		}

		// where one way of a street runs into the next: a cap of the same surface, so a bend at the joint leaves no wedge open
		const JC = d.jc || [];
		if ( TAG ) TAG( 'cap' );
		// (on the street raster where that is within 1 m of the cap's level, as the hulls: flat, a cap on a climbing street stood up
		// to 0.1 m over it at the joint and the car jumped on it, mxoil9hq)
		for ( let k = 0; k < JC.length; k += 5 ) { const y = JC[ k + 3 ]; ( [ B.asphalt, B.cobble, B.gravel, B.sand, B.turf ][ JC[ k + 4 ] ] || B.asphalt ).disc( JC[ k ], JC[ k + 1 ], JC[ k + 2 ], 0.07, 12, ( x, z ) => { plane = null; return capY( x, z, capY( JC[ k ], JC[ k + 1 ], y ) ); } ); } // (at the raster's ragged edge the cells beside it: at the cap's own level it stood over a climbing lane, 7644,8510)
		if ( TAG ) TAG( 'late' );
		// zebra crossings: stripes parallel to the road, across its full width
		const X = PT ? [] : d.x || [];
		for ( let k = 0; k < X.length; k += 4 ) {
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			const x = X[ k ], z = X[ k + 1 ], yaw = X[ k + 2 ], w = X[ k + 3 ];
			// two crossings on top of each other (both carriageways of a road, a crossing on a junction node): one is enough
			let dup = false;
			for ( let q = 0; q < k && ! dup; q += 4 ) dup = Math.hypot( X[ q ] - x, X[ q + 1 ] - z ) < 6;
			if ( dup ) continue;
			const ax = Math.sin( yaw ), az = Math.cos( yaw );
			const n = Math.max( 2, Math.floor( ( w - 0.6 ) / 1.0 ) );
			for ( let s = 0; s < n; s ++ ) {

				const o = ( s - ( n - 1 ) / 2 ) * 1.0;
				B.mark.rect( x + az * o, z - ax * o, ax, az, 2.0, 0.25, 0.095 );

			}

		}

		// manhole covers in the carriageway (round, on the lane centre about every 40 m) and drain gratings at the kerb
		for ( const w of d.w || [] ) {

			const [ kind, wd, , oneway, type, , surf, flat ] = w;
			if ( kind > 2 || type !== 0 || surf > 1 || ! flat || flat.length < 4 ) continue;
			if ( this.hidden && hiddenWay( this.hidden, flat, 2 ) ) continue; // no covers on a kart track
			let acc = 0;
			for ( let k = 0; k + 3 < flat.length; k += 2 ) {

				const x0 = flat[ k ], z0 = flat[ k + 1 ], dx = flat[ k + 2 ] - x0, dz = flat[ k + 3 ] - z0, L = Math.hypot( dx, dz );
				if ( L < 0.01 ) continue;
				const ux = dx / L, uz = dz / L;
				for ( let t = ( 40 - acc % 40 ) % 40; t < L; t += 40 ) {

					const x = x0 + ux * t, z = z0 + uz * t, hsh = Math.abs( Math.sin( x * 12.9898 + z * 78.233 ) * 43758.5453 ) % 1;
					const lane = oneway ? ( hsh - 0.5 ) * wd * 0.4 : ( hsh < 0.5 ? - 1 : 1 ) * wd / 4;
					if ( hsh < 0.8 ) B.iron.disc( x - uz * lane, z + ux * lane, 0.32, 0.082, 12 );
					// a gully grating by the kerb, half the time
					if ( hsh > 0.45 ) { const e = wd / 2 - 0.35, sd = hsh > 0.72 ? 1 : - 1; B.iron.rect( x + ux * 6 - uz * e * sd, z + uz * 6 + ux * e * sd, ux, uz, 0.25, 0.18, 0.082 ); }

				}

				acc += L;

			}

		}

		// stop lines at the traffic lights and stop signs: across the lanes that drive up to them
		const SL = PT ? [] : d.sl || [];
		for ( let k = 0; k < SL.length; k += 5 ) {
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			const x = SL[ k ], z = SL[ k + 1 ], y = SL[ k + 2 ], ax = Math.sin( SL[ k + 3 ] ), az = Math.cos( SL[ k + 3 ] ), hl = SL[ k + 4 ];
			const q = ( u, v ) => B.mark.v( x + ax * u + az * v, z + az * u - ax * v, 0.1, y );
			B.mark.quad( q( - 0.2, - hl ), q( 0.2, - hl ), q( 0.2, hl ), q( - 0.2, hl ) );

		}

		// arrows in the turn lanes
		const AR = PT ? [] : d.ar || [];
		for ( let k = 0; k < AR.length; k += 6 ) {
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			const x = AR[ k ], z = AR[ k + 1 ], y = AR[ k + 2 ], ax = Math.sin( AR[ k + 3 ] ), az = Math.cos( AR[ k + 3 ] ), slope = AR[ k + 5 ];
			for ( const poly of arrowShape( AR[ k + 4 ] ) ) {

				const id = poly.map( ( [ u, v ] ) => B.mark.v( x + ax * u + az * v, z + az * u - ax * v, 0.1, y + slope * u ) );
				for ( let i = 1; i + 1 < id.length; i ++ ) B.mark.i.push( id[ 0 ], id[ i ], id[ i + 1 ] );

			}

		}

		// ---- paint traced from the orthophoto: lines, zebra stripes and stop lines, arrows, and the darker wheel tracks ----
		if ( PT ) {

			const RY = LV[ 0 ], DY = LV[ 1 ], TY = LV[ 2 ];
			// the street's own height under the paint (1 m raster of the drawn carriageway), the ground where there is none
			// (a line along a tunnel is on the tunnel's floor, not on the ground above it)
			// a line planned on a deck (flag 16) or in a tunnel (32) takes that level first: a deck's lines used to be laid on
			// the street under it wherever one passes below
			const ORD = { 0: [ RY, DY, TY ], 16: [ DY, RY, TY ], 32: [ TY, RY, DY ] };
			const lvAt = ( V, x, z ) => {

				const fi = x - ox - 0.5, fj = oz - z - 0.5, i = Math.max( 0, Math.min( N - 2, Math.floor( fi ) ) ), j = Math.max( 0, Math.min( N - 2, Math.floor( fj ) ) );
				const a = V[ j * N + i ], b = V[ j * N + i + 1 ], c2 = V[ ( j + 1 ) * N + i ], e = V[ ( j + 1 ) * N + i + 1 ];
				if ( a === a && b === b && c2 === c2 && e === e ) { const u = Math.min( 1, Math.max( 0, fi - i ) ), v = Math.min( 1, Math.max( 0, fj - j ) ); return ( a * ( 1 - u ) + b * u ) * ( 1 - v ) + ( c2 * ( 1 - u ) + e * u ) * v; }
				const ri = Math.round( fi ), rj = Math.round( fj );
				for ( let r = 0; r <= 2; r ++ ) for ( let dj = - r; dj <= r; dj ++ ) for ( let di = - r; di <= r; di ++ ) {

					if ( Math.max( Math.abs( di ), Math.abs( dj ) ) !== r ) continue;
					const ii = ri + di, jj = rj + dj;
					if ( ii < 0 || jj < 0 || ii >= N || jj >= N ) continue;
					const w = V[ jj * N + ii ];
					if ( w === w ) return w;

				}

				return NaN;

			};
			// One piece of paint (a dash, a line, a zebra stripe) stays on one level: it used to take each corner from whichever
			// raster had a value there, so a stripe at a deck's edge had one corner up on the deck and three on the street
			// below and hung down as a green blade (Ülemiste, 7 Dec 2026). The first corner picks the level by the line's
			// order, every further corner keeps to the height it is near (`last`), `yAt.reset()` starts a new piece.
			const yAtL = ord => {

				let last = NaN;
				const f = ( x, z ) => {

					let best = NaN, first = NaN;
					for ( const V of ORD[ ord ] ) {

						if ( ! V ) continue;
						const y = lvAt( V, x, z );
						if ( y !== y ) continue;
						if ( first !== first ) first = y;
						if ( last !== last || Math.abs( y - last ) < 1.0 ) { best = y; break; }

					}

					if ( best !== best ) best = first === first ? first : W.heightSmooth( x, z );
					last = best;
					return best;

				};
				f.reset = () => { last = NaN; };
				return f;

			};
			const yAt = yAtL( 0 ), yAtD = yAtL( 16 ), yAtT = yAtL( 32 );
			const poly = ( Bd, F, lift ) => {

				const pts = [];
				for ( let k = 0; k + 1 < F.length; k += 2 ) pts.push( new THREE.Vector2( F[ k ] / 100, F[ k + 1 ] / 100 ) );
				if ( pts.length < 3 ) return;
				yAt.reset();
				const id = pts.map( p => Bd.v( p.x, p.y, lift, yAt ) );
				for ( const t of THREE.ShapeUtils.triangulateShape( pts, [] ) ) Bd.i.push( id[ t[ 0 ] ], id[ t[ 2 ] ], id[ t[ 1 ] ] );

			};
			// wheel tracks either side of a lane line (wearMat): the whole polyline, dashes or not, faded at real ends only
			const WX0 = c.e0 - ORIGIN_E, WZ1 = - ( c.n0 - ORIGIN_N );
			const onEdge = ( x, z ) => { const rx = x - WX0, rz = z - WZ1; return Math.abs( rx - Math.round( rx / 250 ) * 250 ) < 0.6 || Math.abs( rz - Math.round( rz / 250 ) * 250 ) < 0.6; };
			const wearAlong = ( P, fl, yL ) => {

				if ( P.length < 2 ) return;
				const cum = [ 0 ];
				for ( let k = 1; k < P.length; k ++ ) cum.push( cum[ k - 1 ] + Math.hypot( P[ k ][ 0 ] - P[ k - 1 ][ 0 ], P[ k ][ 1 ] - P[ k - 1 ][ 1 ] ) );
				const len = cum[ cum.length - 1 ];
				if ( len < 20 ) return;
				const e0 = onEdge( P[ 0 ][ 0 ], P[ 0 ][ 1 ] ), e1 = onEdge( P[ P.length - 1 ][ 0 ], P[ P.length - 1 ][ 1 ] );
				const fade = d => Math.min( 1, ( e0 ? 1e9 : d ) / 15, ( e1 ? 1e9 : len - d ) / 15 );
				// samples every 8 m along the line (and at every corner of it): the film is soft, a finer step only cost build time
				const S = [];
				for ( let k = 0; k + 1 < P.length; k ++ ) {

					const a = P[ k ], b = P[ k + 1 ], l = cum[ k + 1 ] - cum[ k ];
					if ( l < 1e-4 ) continue;
					const m = Math.max( 1, Math.ceil( l / 8 ) ), tx = ( b[ 0 ] - a[ 0 ] ) / l, tz = ( b[ 1 ] - a[ 1 ] ) / l;
					for ( let q = S.length ? 1 : 0; q <= m; q ++ ) S.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * q / m, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * q / m, cum[ k ] + l * q / m, tz, - tx ] );

				}

				const Bw = B.wear, R = Bw.rep;
				for ( const side of [ 1, - 1 ] ) {

					if ( side > 0 && fl & 2 || side < 0 && fl & 4 ) continue; // kerb on that side: no lane there
					for ( const off of [ 0.95 ] ) {

						yL.reset();
						let pa = - 1, pb = - 1;
						for ( const [ x, z, d, nx, nz ] of S ) {

							const o0 = side * ( off - 0.42 ), o1 = side * ( off + 0.42 ), u = fade( d ) * R;
							const xa = x + nx * o0, za = z + nz * o0, xb = x + nx * o1, zb = z + nz * o1;
							// one height for both edges, read at the middle of the strip (0.84 m across: the camber is millimetres)
							const ym = yL( x + nx * side * off, z + nz * side * off ) + 0.0755;
							const a = Bw.vu( xa, ym, za, u, - R ), b = Bw.vu( xb, ym, zb, u, R );
							if ( pa >= 0 ) Bw.quad( pa, pb, b, a );
							pa = a; pb = b;

						}

					}

				}

			};
			// lines: a polyline with a dash pattern (period 0 = solid), walked along its length so the dashes of one line
			// carry on evenly from chunk to chunk; a double line is two thin ones
			for ( const L of PT.l ) {

				if ( tick() ) { yield; if ( ! c.alive ) return; }
				const hw = L[ 0 ] / 200, on = L[ 1 ] / 100, per = L[ 2 ] / 100, ph = L[ 3 ] / 100, pts = [];
				for ( let k = 5; k + 1 < L.length; k += 2 ) pts.push( [ L[ k ] / 100, L[ k + 1 ] / 100 ] );
				const yL = L[ 4 ] & 16 ? yAtD : L[ 4 ] & 32 ? yAtT : yAt;
				const put = P => { yL.reset(); if ( L[ 4 ] & 1 ) { B.mark.strip( P, - 0.11 - hw, - 0.11 + hw, 0.097, 1.5, yL ); yL.reset(); B.mark.strip( P, 0.11 - hw, 0.11 + hw, 0.097, 1.5, yL ); } else B.mark.strip( P, - hw, hw, 0.097, 1.5, yL ); };
				wearAlong( pts, L[ 4 ], yL );
				if ( ! per ) { put( pts ); continue; }
				let s = 0, cur = null;
				for ( let k = 0; k + 1 < pts.length; k ++ ) {

					const a = pts[ k ], b = pts[ k + 1 ], len = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
					if ( len < 1e-4 ) continue;
					const at = t => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t / len, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t / len ];
					let t = 0;
					while ( t < len - 1e-6 ) {

						const m = ( ( s + t + ph ) % per + per ) % per, isOn = m < on - 1e-6;
						const next = Math.min( len, t + Math.max( 1e-4, isOn ? on - m : per - m ) ); // (never a step of nothing: per - m of 1e-17 hung the game, 26 Dec 2026)
						if ( isOn ) { if ( ! cur ) cur = [ at( t ) ]; cur.push( at( next ) ); if ( next < len - 1e-6 ) { put( cur ); cur = null; } }
						else if ( cur ) { put( cur ); cur = null; }
						t = next;

					}

					s += len;

				}

				if ( cur && cur.length > 1 ) put( cur );

			}

			for ( const R of PT.q ) poly( B.mark, R, 0.098 );
			// parking stalls: the lines between the stalls of every painted row, and the long line two rows share at their far ends
			// (and the stalls of street-side bays the plan knows nothing of: the parked cars stand in these same rows, src/parked.js)
			if ( c.park && ! c.bays ) { c.bays = true; const more = bayRows( d, c.park, ( x, z ) => this.parked.offLane( c, x, z ) === 0 ); if ( more.length ) c.park = [ ...c.park, ...more ]; }
			for ( const R of c.park || [] ) {

				if ( ! ( R[ 7 ] & 1 ) ) continue;
				if ( tick() ) { yield; if ( ! c.alive ) return; }
				const x = R[ 0 ] / 100, z = R[ 1 ] / 100, px = R[ 2 ] / 100, pz = R[ 3 ] / 100, dx = R[ 4 ] / 100, dz = R[ 5 ] / 100, n = R[ 6 ];
				const dl = Math.hypot( dx, dz ) || 1, pl = Math.hypot( px, pz ) || 1;
				const bar = ( ax, az, bx, bz, hw ) => {

					const l = Math.hypot( bx - ax, bz - az ) || 1, nx = ( bz - az ) / l * hw, nz = - ( bx - ax ) / l * hw;
					yAt.reset();
					B.mark.quad( B.mark.v( ax + nx, az + nz, 0.098, yAt ), B.mark.v( bx + nx, bz + nz, 0.098, yAt ), B.mark.v( bx - nx, bz - nz, 0.098, yAt ), B.mark.v( ax - nx, az - nz, 0.098, yAt ) );

				};
				// a kerbside row: short ticks from the kerb; a stall row: full length lines
				for ( let k = 0; k <= n; k ++ ) bar( x + px * k, z + pz * k, x + px * k + dx, z + pz * k + dz, 0.05 );
				if ( R[ 7 ] & 4 ) bar( x + dx - px / pl * 0.05, z + dz - pz / pl * 0.05, x + dx + px * n + px / pl * 0.05, z + dz + pz * n + pz / pl * 0.05, 0.05 );
				if ( R[ 7 ] & 2 ) bar( x + dx, z + dz, x + dx + px * n, z + dz + pz * n, 0.05 ); // the lane-side line of a kerbside row

			}
			// lane arrows, in the middle of their lane: [ x, z, yaw x 1000, m ] (cm)
			const A = PT.a || [];
			for ( let k = 0; k + 3 < A.length; k += 4 ) {

				const x = A[ k ] / 100, z = A[ k + 1 ] / 100, yw = A[ k + 2 ] / 1000, ax = Math.sin( yw ), az = Math.cos( yw );
				for ( const pl of arrowShape( A[ k + 3 ] ) ) {

					yAt.reset();
					const id = pl.map( ( [ u, v ] ) => B.mark.v( x + ax * u + az * v, z + az * u - ax * v, 0.098, yAt ) );
					for ( let i = 1; i + 1 < id.length; i ++ ) B.mark.i.push( id[ 0 ], id[ i ], id[ i + 1 ] );

				}

			}

		}

		yield; if ( ! c.alive ) return;
		// ---- railways and tram lines: rails you can see and feel ----
		const rails = [];
		for ( const piece of d.r || [] ) {
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			const g = piece[ 0 ], street = piece[ 1 ], pts = [];
			for ( let k = 2; k + 1 < piece.length; k += 2 ) pts.push( [ piece[ k ], piece[ k + 1 ] ] );
			if ( pts.length < 2 ) continue;
			// the zoo's children's railway (src/zootrain.js): the map gives it the tram's gauge, the real one is a narrow toy track
			const toy = pts[ 0 ][ 0 ] < - 4440 && pts[ 0 ][ 0 ] > - 4525 && pts[ 0 ][ 1 ] > 1295 && pts[ 0 ][ 1 ] < 1370;
			const hg = toy ? 0.32 : g / 2 + 0.036, bedW = toy ? 0.55 : 1;
			if ( ! street ) {

				// ballast bed and sleepers
				if ( toy ) B.gravel.strip( pts, - hg - bedW, hg + bedW, 0.085, 3 );
				else B.gravel.strip( pts, - hg - 1.0, hg + 1.0, 0.085, 3 );
				for ( let k = 0; k + 1 < pts.length; k ++ ) fillSeg( pts[ k ][ 0 ], pts[ k ][ 1 ], pts[ k + 1 ][ 0 ], pts[ k + 1 ][ 1 ], hg + bedW, 3 );
				for ( const r of runs( pts, ( x, z, sd ) => true, 0.65 ) ) for ( let k = 0; k + 1 < r.length; k ++ ) {

					const ax = r[ k + 1 ][ 0 ] - r[ k ][ 0 ], az = r[ k + 1 ][ 1 ] - r[ k ][ 1 ], l = Math.hypot( ax, az ) || 1;
					// on the bed's own plane across (the bed has a vertex only at its two edges): on the terrain's curve the sleepers
					// crossed the ballast a cm over, a cm under and flickered (flat.py, rail yards; 22 Dec 2026); 5.5 cm over
					// it, not 3.5: along the track the bed is two triangles a 3 m step and still bends away by up to ~2 cm
					const x0 = r[ k ][ 0 ], z0 = r[ k ][ 1 ], cx = az / l, cz = - ax / l, e = hg + 1.0;
					const yL = W.heightSmooth( x0 + cx * e, z0 + cz * e ), yR = W.heightSmooth( x0 - cx * e, z0 - cz * e );
					const bedY = ( x, z ) => { const t = ( ( x - x0 ) * cx + ( z - z0 ) * cz ) / ( 2 * e ) + 0.5; return yR + ( yL - yR ) * t; };
					if ( toy ) B.sleeper.rect( x0, z0, ax / l, az / l, 0.12, hg + 0.2, 0.14, bedY );
					else B.sleeper.rect( x0, z0, ax / l, az / l, 0.12, hg + 0.32, 0.14, bedY );

				}

			}

			const top = street ? 0.085 : 0.2;
			const onDeck = street === 2 && LV[ 1 ] ? ( x, z ) => { const i = Math.floor( x - ox ), j = Math.floor( oz - z ); const v = i >= 0 && j >= 0 && i < N && j < N ? LV[ 1 ][ j * N + i ] : NaN; return v === v ? v : W.height( x, z ); } : null;
			for ( const sd of [ - 1, 1 ] ) B.rail.strip( pts, sd * hg - 0.036, sd * hg + 0.036, top, 2, onDeck );
			for ( let k = 0; k + 1 < pts.length; k ++ ) rails.push( pts[ k ][ 0 ], pts[ k ][ 1 ], pts[ k + 1 ][ 0 ], pts[ k + 1 ][ 1 ], hg, street );

		}

		if ( rails.length ) {

			// 8 m grid of rail segments for the bump under the wheels
			c.rails = rails;
			c.railGrid = new Map();
			for ( let q = 0; q < rails.length; q += 6 ) {

				const [ ax, az, bx, bz ] = rails.slice( q, q + 4 );
				for ( let gx = Math.floor( ( Math.min( ax, bx ) - 1 ) / 8 ); gx <= Math.floor( ( Math.max( ax, bx ) + 1 ) / 8 ); gx ++ ) for ( let gz = Math.floor( ( Math.min( az, bz ) - 1 ) / 8 ); gz <= Math.floor( ( Math.max( az, bz ) + 1 ) / 8 ); gz ++ ) {

					const k = gx + ',' + gz;
					if ( ! c.railGrid.has( k ) ) c.railGrid.set( k, [] );
					c.railGrid.get( k ).push( q );

				}

			}

		}

		yield; if ( ! c.alive ) return;
		// What the car drives on is what is drawn (Martin, 16 Dec 2026: "auto vajub läbi igalt poolt"). Pavements, islands and
		// medians were drawn 4.5 cm up on the street's crown, footways, squares, car parks and park paths on the smoothed terrain
		// plus their lift, while the physics took the street's raster or the raw terrain 7 cm down: the wheels sank 5..20 cm
		// into every footway and median, and the kerb was only a picture. Every flat surface drawn here is rasterised on a 0.5 m
		// grid (top of the highest one, read off its triangles); driveY stands the car on it where it is above the street.
		// Decks are left out (a car under a viaduct keeps the street below; on it the deck raster serves), and so are walls.
		{
			// with a margin of PM sub-cells round the chunk: a pavement this chunk draws over its edge is found from the next one
			const G = 2 * N + 2 * PM, TOP = new Float32Array( G * G ).fill( NaN );
			const SRC = TAG ? c.upS = new Array( G * G ) : null;
			const DK = LV[ 1 ], DCOV = DK ? new Uint8Array( G * G ) : null;
			let any = false, n = 0;
			// what stands over a lane (src/lane-cap.js): the cells where a surface lies more than its own lift and a bit over the street
			const OVER = { paving: 0.07 + RAISE + 0.02, walk: 0.07 + RAISE + 0.02 }, S2 = 2 * ( N + 2 * PAD );
			// (on the raster with its apron: a surface one chunk draws over its edge lay on the next one's lane, 5750,-420; the neighbours' ways are the ghosts d.g)
			const cellP = ( x, z ) => [ x - ox + PAD, oz - z + PAD ], waysP = ( d.w || [] ).slice();
			for ( let k = 0, G = d.g || []; k < G.length; k += 10 ) waysP.push( [ G[ k + 8 ], 2 * G[ k + 6 ], 1, 0, G[ k + 7 ], 0, 0, [ G[ k ], G[ k + 1 ], G[ k + 3 ], G[ k + 4 ] ], 0, [ G[ k + 2 ], G[ k + 5 ] ] ] );
			const RIB1 = R0 ? ribbonMask( waysP, cellP, N + 2 * PAD, this.hidden ? w => hiddenWay( this.hidden, w[ 7 ], 2 ) : null, 0, true ) : null, onLane1 = RIB1 ? inMask( RIB1, N + 2 * PAD ) : null, cx = ox - PAD, cz = oz + PAD;
			// (where the two chunks do not agree on the lane's level at the seam, -4500,2532, each keeps to its own side)
			const rimFits = ( u, v ) => { const i = ( u >> 1 ) - PAD, j = ( v >> 1 ) - PAD, a = Math.min( N - 1, Math.max( 0, i ) ), b = Math.min( N - 1, Math.max( 0, j ) ); return a === i && b === j || ! ( Math.abs( cellY( i, j ) - cellY( a, b ) ) > 0.1 + 0.15 * Math.hypot( i - a, j - b ) ); };
			const bad = [], hadBad = new Set();
			const overLane = ( u, v, y, over ) => {

				if ( u < 0 || v < 0 || u >= S2 || v >= S2 ) return;
				const r = cellY( ( u >> 1 ) - PAD, ( v >> 1 ) - PAD ), e = y - r - over;
				if ( ! ( e > STEP * 0.5 && e < 1.1 ) || ! onLane1( ( u + 0.5 ) / 2, ( v + 0.5 ) / 2 ) || hadBad.has( v * S2 + u ) ) return;
				const l = laneY( cx + ( u + 0.5 ) / 2, cz - ( v + 0.5 ) / 2 );
				if ( y - l - over > STEP && y - l - over < 0.9 ) { hadBad.add( v * S2 + u ); bad.push( u, v ); }

			};
			const raster = function* ( only = null ) {

				for ( const k of [ 'asphalt', 'parking', 'walk', 'paving', 'cobble', 'gravel', 'sand', 'turf', 'verge' ] ) {

					const b = B[ k ], P = b.p.a, I = b.i.a, IL = b.i.length, over = OVER[ k ] || 0.08, tell = RIB1 && k !== 'verge' ? ( u, v, y ) => overLane( u - PM + 2 * PAD, v - PM + 2 * PAD, y, over ) : null;
					for ( let t = 0; t + 2 < IL; t += 3 ) {

						if ( ( ++ n & 511 ) === 0 && tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }
						const a = I[ t ] * 3, e = I[ t + 1 ] * 3, f = I[ t + 2 ] * 3;
						// in sub-cells: u east, v north of the chunk's corner
						const ua = ( P[ a ] - ox ) * 2 + PM, va = ( oz - P[ a + 2 ] ) * 2 + PM, ub = ( P[ e ] - ox ) * 2 + PM, vb = ( oz - P[ e + 2 ] ) * 2 + PM, uc = ( P[ f ] - ox ) * 2 + PM, vc = ( oz - P[ f + 2 ] ) * 2 + PM;
						const ya = P[ a + 1 ], yb = P[ e + 1 ], yc = P[ f + 1 ];
						const det = ( vb - vc ) * ( ua - uc ) + ( uc - ub ) * ( va - vc );
						if ( Math.abs( det ) < 1e-6 ) continue; // seen edge on: a wall or a kerb face
						const u0 = Math.max( 0, Math.ceil( Math.min( ua, ub, uc ) - 0.5 ) ), u1 = Math.min( G - 1, Math.floor( Math.max( ua, ub, uc ) - 0.5 ) );
						const v0 = Math.max( 0, Math.ceil( Math.min( va, vb, vc ) - 0.5 ) ), v1 = Math.min( G - 1, Math.floor( Math.max( va, vb, vc ) - 0.5 ) );
						if ( u0 > u1 || v0 > v1 ) continue;
						// steeper than 1 : 2 is a face, not a surface (4 sub-cells = 2 m: a rise of 1 m)
						const gx = ( ( yb - yc ) * ( va - vc ) - ( ya - yc ) * ( vb - vc ) ) / det, gz = ( ( ya - yc ) * ( ub - uc ) - ( yb - yc ) * ( ua - uc ) ) / det;
						if ( gx * gx + gz * gz > 0.0625 ) continue;
						// a deck: at the deck raster's level there (its cells are its own drawn width); what is drawn on it is only noted (DCOV, for deckGaps)
						let lid = false;
						if ( DK ) { const ci = Math.floor( ( ua + ub + uc ) / 6 - PM / 2 ), cj = Math.floor( ( va + vb + vc ) / 6 - PM / 2 ); if ( ci >= 0 && cj >= 0 && ci < N && cj < N ) { const dv = DK[ cj * N + ci ]; if ( dv === dv && ( ya + yb + yc ) / 3 > dv - 0.6 ) lid = ( ya + yb + yc ) / 3 < dv + 0.6; if ( dv === dv && ! lid && ( ya + yb + yc ) / 3 > dv - 0.6 ) continue; } }
						if ( ! only && ! SRC ) { if ( topCells( ua, va, ub, vb, uc, vc, ya, yb, yc, det, u0, u1, v0, v1, G, TOP, lid ? DCOV : null, tell ) ) any = true; continue; }
						for ( let v = v0; v <= v1; v ++ ) for ( let u = u0; u <= u1; u ++ ) {

							const px = u + 0.5, py = v + 0.5;
							const l1 = ( ( vb - vc ) * ( px - uc ) + ( uc - ub ) * ( py - vc ) ) / det, l2 = ( ( vc - va ) * ( px - uc ) + ( ua - uc ) * ( py - vc ) ) / det, l3 = 1 - l1 - l2;
							if ( l1 < - 1e-6 || l2 < - 1e-6 || l3 < - 1e-6 ) continue;
							const y = l1 * ya + l2 * yb + l3 * yc, q = v * G + u;
							if ( lid ) { DCOV[ q ] = 1; continue; }
							if ( only ) { const a = u - PM + 2 * PAD, b = v - PM + 2 * PAD; if ( a < 0 || b < 0 || a >= S2 || b >= S2 || ! only[ b * S2 + a ] ) continue; }
							else if ( RIB1 && k !== 'verge' ) overLane( u - PM + 2 * PAD, v - PM + 2 * PAD, y, over );
							if ( ! ( TOP[ q ] >= y ) ) { TOP[ q ] = y; any = true; if ( SRC ) { let m = 0; while ( m + 1 < ( b.tg || [] ).length && b.tg[ m + 1 ][ 0 ] <= t ) m ++; SRC[ q ] = k + ':' + ( b.tg && b.tg[ 0 ] && b.tg[ 0 ][ 0 ] <= t ? b.tg[ m ][ 1 ] : 'early' ) + ' [' + [ a, e, f ].map( i => P[ i ].toFixed( 1 ) + ' ' + P[ i + 2 ].toFixed( 1 ) + ' ' + P[ i + 1 ].toFixed( 2 ) ).join( ' | ' ) + ']'; } }

						}

					}

				}

			}.bind( this );
			yield* raster(); if ( ! c.alive ) return;
			if ( bad.length ) {

				if ( TAG ) TAG( 'cap' );
				const top = ceiling( bad, S2, cx, cz, ( u, v ) => onLane1( ( u + 0.5 ) / 2, ( v + 0.5 ) / 2 ) && rimFits( u, v ) ? laneY( cx + ( u + 0.5 ) / 2, cz - ( v + 0.5 ) / 2 ) : NaN, DK ? ( u, v ) => { const i = ( u >> 1 ) - PAD, j = ( v >> 1 ) - PAD, a = i >= 0 && j >= 0 && i < N && j < N ? DK[ j * N + i ] : NaN; return a === a; } : null );
				if ( TAG ) c.capDbg = { bad, top, laneY, inRib0: onLane1, ox: cx, oz: cz };
				let down = 0;
				for ( const k of LAID ) { down += yield* capUnder( B[ k ], OVER[ k ] || 0.08, top, S2, cx, cz, true, tick ); if ( ! c.alive ) return; }
				down += yield* capUnder( B.kerb, OVER.paving, top, S2, cx, cz, false, tick ); if ( ! c.alive ) return;
				c.capped = down;
				if ( down ) { for ( let k = 0; k < S2 * S2; k ++ ) if ( top.near[ k ] ) { const u = k % S2 + PM - 2 * PAD, v = Math.floor( k / S2 ) + PM - 2 * PAD; if ( u >= 0 && v >= 0 && u < G && v < G ) TOP[ v * G + u ] = NaN; } yield* raster( top.near ); if ( ! c.alive ) return; }

			}
			// a deck's cells that no surface on it covers (src/deck-gaps.js); the car stands on the deck's raster there already
			if ( DK ) {

				yield; if ( ! c.alive ) return; sliceT = performance.now();
				if ( TAG ) TAG( 'deckgap' );
				const L = yield* deckGapsSteps( N, ( i, j ) => DK[ j * N + i ], ( u, v, y ) => { const q = ( v + PM ) * G + u + PM; return u >= - PM && v >= - PM && u < G - PM && v < G - PM && ( DCOV[ q ] === 1 || Math.abs( TOP[ q ] - y - 0.07 ) < 0.3 ); } , tick );
				if ( ! c.alive ) return; sliceT = performance.now();
				for ( const [ u, v, e ] of L ) onDeck( ox + u / 2, oz - v / 2, ox + e / 2, oz - ( v + 1 ) / 2, 0.04, DK[ ( v >> 1 ) * N + ( u >> 1 ) ] );
				c.deckGaps = L.length;

			}
			// nothing drawn and the ground metres below (src/ground-gaps.js)
			if ( corr && c.vadj || LV[ 2 ] && c.mask && R0 ) {

				yield; if ( ! c.alive ) return; sliceT = performance.now();
				const CO = corr || new Uint8Array( N * N ), XM = W.ownMask ? W.ownMask( key ) : null, T2 = LV[ 2 ], at = ( i, j ) => [ ox + i + 0.5, oz - j - 0.5 ];
				// per 5 m square: half a metre under the lowest street within 10 m
				const sunk = new Float32Array( 2500 ).fill( Infinity );
				for ( let k = 0; k < N * N; k ++ ) if ( R0[ k ] < sunk[ Math.floor( k / N / 5 ) * 50 + Math.floor( k % N / 5 ) ] ) sunk[ Math.floor( k / N / 5 ) * 50 + Math.floor( k % N / 5 ) ] = R0[ k ];
				{ const S0 = sunk.slice(); for ( let b = 0; b < 50; b ++ ) for ( let a = 0; a < 50; a ++ ) { let m = Infinity; for ( let q = Math.max( 0, b - 2 ); q <= Math.min( 49, b + 2 ); q ++ ) for ( let p = Math.max( 0, a - 2 ); p <= Math.min( 49, a + 2 ); p ++ ) m = Math.min( m, S0[ q * 50 + p ] ); sunk[ b * 50 + a ] = m < Infinity ? m - 0.5 : - Infinity; } }
				// just past the end of a walled stretch (3 m): 0.35 m under the nearest street within 6 m. The median's polygon came down there from the streets to the walls' foot (52,2157)
				const RL = new Map(), rimLow = k => {

					if ( RL.has( k ) ) return RL.get( k );
					const i = k % N, j = ( k - i ) / N; let e = - Infinity, d = 37, by = false;
					for ( let b = - 6; b <= 6; b ++ ) for ( let a = - 6; a <= 6; a ++ ) { const p = i + a, q = j + b, m = a * a + b * b; if ( p < 0 || q < 0 || p >= N || q >= N ) continue; const n = q * N + p; if ( m <= 9 && CO[ n ] === 1 ) by = true; if ( m < d && R0[ n ] === R0[ n ] ) { d = m; e = R0[ n ] - 0.35; } }
					if ( ! by ) e = - Infinity; RL.set( k, e ); return e;

				};
				const gaps = yield* groundGaps( { N, ox, oz, corr: CO, tick, G5: ( a, b ) => W.visGround( ox + Math.min( a * 5, 249.99 ), oz - Math.min( b * 5, 249.99 ) ),
					// (a yard's polygon that hangs from a street's level down to the walls' foot closes nothing: 4242,-61; 2823,1327)
					top: ( u, v, deck ) => {

						const y = TOP[ ( v + PM ) * G + u + PM ];
						if ( u < 0 || v < 0 || u >= 2 * N || v >= 2 * N ) return y;
						const k = ( v >> 1 ) * N + ( u >> 1 ), r = R0[ k ];
						if ( y === y && ! ( T2 && y < T2[ k ] + 1 ) && ! ( CO[ k ] === 0 && y < rimLow( k ) ) && ! ( CO[ k ] === 1 && ( r === r ? y < r - 0.5 : y < corrY[ k ] + 0.35 || y < sunk[ Math.floor( v / 10 ) * 50 + Math.floor( u / 10 ) ] ) ) ) return y;
						return deck && DK ? DK[ k ] + 0.07 : NaN;

					},
					// the ground is cut away over a road tunnel; a strip between two carriageways over it was open down to the tunnel's roof (the ring road at -10181,14035)
					bare: T2 ? ( i, j ) => { const k = j * N + i; return T2[ k ] === T2[ k ] && !! c.mask && c.mask.image.data[ k * 4 ] > 127; } : null,
					out: ( i, j, y ) => { const k = j * N + i, [ x, z ] = at( i, j ), over = T2 && y > T2[ k ] + 4; return DK && DK[ k ] === DK[ k ] || ! over && ( T2 && T2[ k ] === T2[ k ] || c.mask && CO[ k ] < 2 && c.mask.image.data[ k * 4 ] > 127 ) || XM && XM[ k ] || this.own && this.own( x, z ) || !! pitAt( x, z, 1 ) || this.waterLevel( x, z ) !== null || W.harbour && W.harbourWater( x, z ) === true; } } );
				if ( ! c.alive ) return;
				if ( gaps.length ) {

					if ( TAG ) TAG( 'gap' );
					const A = B.asphalt, GP = new Uint8Array( 4 * N * N );
					for ( const q of gaps ) {

						const [ x0, z0, x1, z1, nw, ne, sw, se ] = q;
						A.quad( A.v( x0, z1, - 0.005, sw ), A.v( x1, z1, - 0.005, se ), A.v( x1, z0, - 0.005, ne ), A.v( x0, z0, - 0.005, nw ) );
						for ( let u = Math.round( ( x0 - ox ) * 2 ), v = Math.round( ( oz - z1 ) * 2 ); u < Math.round( ( x1 - ox ) * 2 ); u ++ ) GP[ v * 2 * N + u ] = 1;
						if ( q.f === 3 ) continue;
						const v = Math.round( ( oz - z1 ) * 2 ) + PM; for ( let u = Math.round( ( x0 - ox ) * 2 ) + PM; u < Math.round( ( x1 - ox ) * 2 ) + PM; u ++ ) { TOP[ v * G + u ] = ( nw + ne + sw + se ) / 4; if ( SRC ) SRC[ v * G + u ] = 'asphalt:gap'; }

					}
					// tram rails laid down in the pit come up on it (they broke off for 20 m at the south end of the Pärnu mnt viaduct)
					for ( let P = B.rail.p.a, k = 0; k < B.rail.p.length; k += 3 ) { const u = Math.floor( ( P[ k ] - ox ) * 2 ), v = Math.floor( ( oz - P[ k + 2 ] ) * 2 ); if ( u < 4 || v < 4 || u >= 2 * N - 4 || v >= 2 * N - 4 || ! [ 0, 4, - 4, 8 * N, - 8 * N ].some( o => GP[ v * 2 * N + u + o ] ) ) continue; const y = TOP[ ( v + PM ) * G + u + PM ] + 0.016; if ( P[ k + 1 ] < y && P[ k + 1 ] > y - 4 ) P[ k + 1 ] = y; }
					any = true; c.gaps = gaps.length;

				}

			}
			// a street's own cell in a cutting, where no ground is drawn, with nothing drawn on it either: a sheet at the street's level. The raster reaches half a street's width past a way's end, the
			// ribbon does not: the sky showed through the yard where two sunk ramps end (4211,-61; also in a chunk with a rock cutting in it, which lays its floor under the rock's foot only)
			if ( corr && R0 ) {

				if ( TAG ) TAG( 'ownfloor' );
				const T2 = LV[ 2 ]; let m = 0;
				for ( let k = 0; k < N * N; k ++ ) {

					if ( corr[ k ] < 2 || R0[ k ] !== R0[ k ] || T2 && T2[ k ] === T2[ k ] || DK && DK[ k ] === DK[ k ] ) continue;
					const i = k % N, j = ( k - i ) / N, x0 = ox + i, z1 = oz - j, y = R0[ k ]; let hole = false;
					for ( const q of [ 0, 1, G, G + 1 ] ) { const e = ( 2 * j + PM ) * G + 2 * i + PM + q; if ( ! ( TOP[ e ] > y - 0.5 ) ) { TOP[ e ] = y + 0.04; hole = any = true; if ( SRC ) SRC[ e ] = 'asphalt:ownfloor'; } }
					if ( ! hole || pitAt( x0 + 0.5, z1 - 0.5, 1 ) || this.own && this.own( x0 + 0.5, z1 - 0.5 ) ) continue;
					const A = B.asphalt, v = ( x, z ) => A.v( x, z, 0.04, deckLevel( R0, N, x - ox, oz - z, y ) );
					A.quad( v( x0, z1 - 1 ), v( x0 + 1, z1 - 1 ), v( x0 + 1, z1 ), v( x0, z1 ) ); m ++;

				}
				c.ownFloor = m;

			}
			// a street's ribbon sunk OVER_SINK under a module's own paving (see `sunk` in the ribbons) still carries the car at the street's level + 7 cm, as before: the module's
			// slab stands there, and the car on the sunk ribbon sat 0.1 m into the forecourt
			if ( any && ovr4 && R0 ) for ( let j = 0; j < N; j ++ ) { if ( ( j & 7 ) === 0 && tick() ) { yield; if ( ! c.alive ) return; } carryRow( R0, TOP, N, G, PM, j, ox, oz, ovr4 ); }
			c.upY = any ? TOP : null;
		}

		yield; if ( ! c.alive ) return;
		if ( this.bakeStore ) { yield; if ( ! c.alive ) return; try { this.bakeStore.put( key, bakeRecord( this, c, B, g ) ); } catch ( e ) { this.bakeStore.skip ++; this.bakeStore.last = String( e.message ); } } // (a chunk whose middle left something a bake cannot hold is built every time)
		} // middle
		const LEAN = leanNear( ox, oz - N, ox + N, oz ); // a street that leans into its bend (src/road-bank.js): last of all, or what caps and levels the surfaces above would take it out again
		const order = { parking: 1, walk: 1, iron: 5, gravel: 1, sand: 1, turf: 1, paving: 2, cobble: 2, asphalt: 3, wear: 4, kerb: 4, mark: 5, rail: 5, sleeper: 2, tunnel: 4, tunpanel: 4, tunlamp: 5, brail: 5, rwall: 4, pae: 4, verge: 2 };
		for ( const k in B ) {
			if ( tick() ) { yield; if ( ! c.alive ) return; sliceT = performance.now(); }

			if ( LAID.has( k ) || k === 'mark' || k === 'wear' || k === 'iron' ) B[ k ].dropUpright();
			if ( LEAN && k !== 'tunnel' && k !== 'tunpanel' && k !== 'tunlamp' ) { const P = B[ k ].p.a; for ( let q = 0, e = B[ k ].p.length; q < e; q += 3 ) P[ q + 1 ] += leanAt( P[ q ], P[ q + 2 ], P[ q + 1 ] ); }
			const m = B[ k ].mesh( this.mats[ k ], order[ k ], LAID.has( k ) );
			if ( m ) { g.add( m ); if ( this.batch ) this.batch.take( c, k, m ); } // (street-batch.js: the mesh stays in the group, hidden, and is drawn from its material's batch)

		}

		yield; if ( ! c.alive ) return;
		// street furniture in slices too (16 Dec 2026, benchmark: this one call was up to 42 ms, the longest single step of a chunk)
		for ( const _ of this.buildProps( c, d.p || [], g, d.b || [] ) ) if ( tick() ) { yield; if ( ! c.alive ) return; }
		yield; if ( ! c.alive ) return;
		for ( const _ of this.parked.fillSteps( c ) ) if ( tick() ) { yield; if ( ! c.alive ) return; }
		// rows of piers under the decks, where the map build found room for them between the roads below (d.pr: x, z,
		// direction of the row, half length, foot, underside of the deck, 1 = a wall pier): round columns under a cross beam
		const PR = d.pr || [];
		if ( PR.length ) {

			const cols = [], beams = [];
			for ( let k = 0; k < PR.length; k += 7 ) {

				const [ x, z, yaw, half, bot, top ] = PR.slice( k, k + 6 ), ux = Math.sin( yaw ), uz = Math.cos( yaw );
				const BEAM = 0.8, nc = Math.max( 2, Math.round( ( half * 2 - 1.4 ) / 4.2 ) + 1 );
				for ( let q = 0; q < nc; q ++ ) { const e = nc === 1 ? 0 : ( - half + 0.9 ) + ( half * 2 - 1.8 ) * q / ( nc - 1 ), px = x + ux * e, pz = z + uz * e; cols.push( px, pz, Math.min( bot, W.heightSmooth( px, pz ) - 0.3 ), top - BEAM ); } // down to the ground as drawn (beside a retaining wall it lies lower than the map build thought)
				beams.push( x, z, yaw, half + 0.35, top - BEAM, top );

			}

			const m = new THREE.Matrix4(), q = new THREE.Quaternion(), im = new THREE.InstancedMesh( COLUMN, this.mats.kerb, cols.length / 4 );
			for ( let k = 0; k < cols.length; k += 4 ) im.setMatrixAt( k / 4, m.compose( new THREE.Vector3( cols[ k ], ( cols[ k + 2 ] + cols[ k + 3 ] ) / 2, cols[ k + 1 ] ), q.identity(), new THREE.Vector3( 1, cols[ k + 3 ] - cols[ k + 2 ], 1 ) ) );
			const ib = new THREE.InstancedMesh( PIER, this.mats.kerb, beams.length / 6 );
			for ( let k = 0; k < beams.length; k += 6 ) { q.setFromAxisAngle( Y, beams[ k + 2 ] ); ib.setMatrixAt( k / 6, m.compose( new THREE.Vector3( beams[ k ], ( beams[ k + 4 ] + beams[ k + 5 ] ) / 2, beams[ k + 1 ] ), q, new THREE.Vector3( 1.25, beams[ k + 5 ] - beams[ k + 4 ], beams[ k + 3 ] * 2 ) ) ); }
			for ( const o of [ im, ib ] ) { o.computeBoundingSphere(); o.castShadow = true; o.receiveShadow = true; g.add( o ); }
			c.piers = PR;

		}

		yield; if ( ! c.alive ) return;
		this.buildWater( c, d.wt || [], ras, g );
		yield; if ( ! c.alive ) return;
		c.group = g;
		this.names.build( c );
		yield; if ( ! c.alive ) return;
		stagger( g ); // its buffers go to the graphics card a few meshes a frame (reveal.js)
		this.group.add( g );
		this.propLod( c );
		const wc = W.chunks.get( key );
		if ( wc ) W.cullTrees( wc );
		yield; if ( ! c.alive ) return;
		// The ground is a 5 m mesh: across a blended fork it ran straight from the high street to the low one and came through the asphalt as a
		// green blade (2606,500). Its nodes round such cells go down until it lies 3 cm under every one of them (visGround, dipAt).
		// The same where a plain street runs in a hollow narrower than the mesh (2668,372; -4883,1014; map health holes.py, 19 Dec 2026): there only
		// where the ground does stand over the drawn asphalt, a metre inside the street's edge.
		// And along the edge of a street on a slope, where the bank's lawn ate the kerb (20 Dec 2026; src/ground-dip.js).
		c.dip = null;
		{

			// a node on the seam takes its height from the chunk east or north of it, once that is there: each chunk asks for what its own streets need,
			// dipAt takes the most anybody asks, and the neighbours' cells by the seam are gone through again as this chunk comes in
			const run = ( n, part ) => {

				const XM = W.ownMask ? W.ownMask( n.key ) : null, m = n.mask ? n.mask.image.data : null, x0 = n.e0 - ORIGIN_E, z0 = ORIGIN_N - n.n0;
				return groundDip( { N, V: n.roadY, A: laidTops( n.upY, N ), fork: n.fork, shut: k => m && m[ k * 4 ] > 127 || !! ( XM && XM[ k ] ), tick, dip: part && n.dip, part,
					G5: ( a, b ) => { const x = x0 + a * 5, z = z0 - b * 5; return W.visGround( x, z ) + this.dipAt( x, z ); } } );

			};
			const dip = LV[ 0 ] ? yield* run( c, null ) : null; if ( ! c.alive ) return;
			c.dip = dip;
			for ( let dy = - 1; dy <= 1; dy ++ ) for ( let dx = - 1; dx <= 1; dx ++ ) {

				const n = dx || dy ? this.chunks.get( ( c.kx + dx ) + '_' + ( c.ky + dy ) ) : null;
				if ( ! n || ! n.group || ! n.alive || ! n.roadY ) continue;
				const d = yield* run( n, [ dx < 0 ? N - 5 : 0, dy < 0 ? N - 5 : 0, dx > 0 ? 5 : N, dy > 0 ? 5 : N ] ); if ( ! c.alive ) return;
				n.dip = d;

			}

		}
		W.resinkGround( ox - 5, oz - N - 5, ox + N + 5, oz + 5 );

	}

	// The surfaces of all chunks in one draw call a material (src/street-batch.js), or back to a mesh each. `slots`: how many chunks may stand built at once.
	setBatch( on, slots ) {

		if ( this.batch && ( ! on || this.batch.slots !== slots ) ) { this.batch.dispose(); this.batch = null; }
		if ( ! on || this.batch ) return;
		this.batch = new StreetBatch( this, slots );
		const name = new Map(); for ( const k in this.mats ) name.set( this.mats[ k ], k );
		for ( const c of this.chunks.values() ) if ( c.group ) for ( const m of c.group.children ) { const k = m.isMesh && ! m.isInstancedMesh && m.userData.prop === undefined ? name.get( m.material ) : null; if ( k && this.batch.has( k ) && m.renderOrder > 0 ) this.batch.take( c, k, m ); }

	}

	// Street furniture by distance (quality.js). Chunks beyond `propRing` draw none. The fences are one kind for all their looks (fences.js).
	propLod( one ) {

		if ( this.cx === undefined ) return;
		const M = models();
		for ( const c of one ? [ one ] : this.chunks.values() ) {

			if ( ! c.group ) continue;
			const ring = Math.max( Math.abs( c.kx - this.cx ), Math.abs( c.ky - this.cy ) );
			for ( const v of c.pviews || [] ) {

				const want = ring > this.propRing ? null : v.type;
				if ( v.want === want ) continue;
				v.want = want;
				if ( v.view ) { v.view.release(); v.view = null; }
				if ( want === null ) continue;
				if ( ! this.propPools ) { this.propPools = new Pools( this.group, 2000 ); this.propSetup = m => { m.userData.sh = 1; m.userData.pooled = 1; }; }
				const pool = this.propPools.get( 'p' + want, want === 'fence' ? fenceGeo() : M[ want ][ 0 ], want === 'fence' ? fenceMat() : M.mat, v.ax, v.az, v.ay, { cap: 4096, setup: this.propSetup } );
				v.view = new View( pool, v.list.length );
				v.list.forEach( ( p, i ) => v.view.setMatrixAt( i, this.matrix( p, _pm ) ) );

			}

			// small things of the street (manhole covers, tram rails and sleepers) are a draw call each per chunk and a
			// fraction of a pixel beyond the first ring: chunks further out leave them out (8 Dec 2026). Not the kerb
			// material: the decks' edges and parapets are drawn with it and are seen from far away.
			const far = this.farHide || ( this.farHide = new Set( [ this.mats.iron, this.mats.rail, this.mats.brail, this.mats.sleeper, this.mats.wear ].filter( Boolean ) ) ); // + the soft wheel tracks (11 Dec 2026: transparent, sorted, a draw call a chunk, invisible far out)
			for ( const o of c.group.children ) {

				if ( o.isMesh && far.has( o.material ) ) { o.visible = ring <= 1; continue; }
				if ( o.userData.ad ) { o.visible = ring <= 1; continue; } // shelter adverts and bin stickers: the near chunks only
				const type = o.userData.prop;
				if ( type === undefined ) continue;
				o.visible = ring <= this.propRing;

			}

		}

	}

	// a generator: it yields between pieces of work and the caller (buildSteps) decides whether the frame's time is up
	*buildProps( c, P, g, B = [] ) {

		const M = models(), W = this.world, looks = c.data && c.data.looks;
		const byType = {};
		// two speed limit signs with different limits side by side, facing the same way (the map signs the limit of each
		// way that leaves a fork 12 m in, so where a slip road parts from the main road both stood together: 50 and 70,
		// 40 and 50, 50 and 90; Kaardipatrull mxmes95e, mxmeqba9, mxm0mhpe): they contradict each other, neither stays
		const noSign = new Set();
		for ( let k = 0; k < P.length; k += 4 ) {

			if ( P[ k ] < 23 || P[ k ] > 29 ) continue;
			for ( let j = k + 4; j < P.length; j += 4 ) {

				if ( P[ j ] < 23 || P[ j ] > 29 || P[ j ] === P[ k ] ) continue;
				if ( Math.hypot( P[ j + 1 ] - P[ k + 1 ], P[ j + 2 ] - P[ k + 2 ] ) > 8 ) continue;
				const dy = Math.abs( ( ( P[ j + 3 ] - P[ k + 3 ] ) % ( 2 * Math.PI ) + 3 * Math.PI ) % ( 2 * Math.PI ) - Math.PI );
				if ( dy < Math.PI / 3 ) { noSign.add( k ); noSign.add( j ); }

			}

		}

		for ( let k = 0; k < P.length; k += 4 ) {

			if ( ( k & 63 ) === 60 ) yield;
			const type = P[ k ];
			if ( ! M[ type ] || noSign.has( k ) ) continue;
			let x = P[ k + 1 ], z = P[ k + 2 ];
			let yaw = P[ k + 3 ];
			if ( type === 3 ) { x -= Math.sin( yaw ) * 1.4; z -= Math.cos( yaw ) * 1.4; } // shelter sits back from the kerb
			if ( type === 2 && ( ownSignal( x, z ) || NO_SIGNALS.some( r => x > r[ 0 ] && x < r[ 2 ] && z > r[ 1 ] && z < r[ 3 ] ) ) ) continue; // (NO_SIGNALS; a junction built from photos: signals.js)
			if ( type === 5 && OPEN_SQUARES.some( r => x > r[ 0 ] && x < r[ 2 ] && z > r[ 1 ] && z < r[ 3 ] ) ) continue; // (OPEN_SQUARES)
			// a bench stands along the nearest path or street and looks onto it (the map gives every bench yaw 0, so on a path that
			// runs at a slant they stood askew; Martin, 13 Dec 2026)
			if ( type === 5 ) {

				let best = 14;
				for ( const w of ( c.data && c.data.w ) || [] ) {

					const f = w[ 7 ];
					if ( ! f || w[ 4 ] || w[ 6 ] ) continue;
					for ( let q = 0; q + 3 < f.length; q += 2 ) {

						const ax = f[ q ], az = f[ q + 1 ], dx = f[ q + 2 ] - ax, dz = f[ q + 3 ] - az, l2 = dx * dx + dz * dz;
						if ( l2 < 0.01 ) continue;
						const t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) );
						const ex = ax + dx * t - x, ez = az + dz * t - z, e = Math.hypot( ex, ez ) - ( w[ 0 ] <= 3 ? 0 : 3 ); // (a footpath wins over a street a little further off)
						if ( e >= best ) continue;
						best = e;
						// square to the path, facing it; standing on its line: along it all the same
						const side = ex * - dz + ez * dx >= 0 ? 1 : - 1;
						yaw = Math.atan2( - dz * side, dx * side );

					}

				}

			}

			if ( this.clearAt && this.clearAt( x, z ) ) continue; // a place that lays its own ground (the Lauluväljak circuit)
			if ( type > 22 && type < 30 ) continue; // the map's own guesses of speed signs: the real ones come from public/roadsigns.json (scripts/limits/build-speedsigns.py, 26 Dec 2026)
			// nothing but the signal poles and the hand signs of a gore (34, 35: HAND_SIGNS) stands in a lane: to the kerb, or left out (toKerb)
			if ( type !== 2 && type !== 3 && type !== 34 && type !== 35 ) { const k = this.toKerb( x, z ); if ( k === null ) continue; if ( k ) { x = k[ 0 ]; z = k[ 1 ]; } }
			let y = W.height( x, z );
			// a lamp over water stands on the bridge deck (Pirita bridge's median lamps stood in the river)
			if ( type === 1 && W.heightRaw( x, z ) < - 0.35 ) { const d = W.ground( x, z, y + 20 ); if ( d > y + 1.5 ) y = d; }
			( byType[ type ] || ( byType[ type ] = [] ) ).push( { type, x, z, y, yaw, h: M[ type ][ 1 ], r: M[ type ][ 2 ], fallen: false, look: looks && ( type === 5 || type === 6 ) ? looks.get( P[ k + 1 ] + ',' + P[ k + 2 ] ) || 0 : 0 } );

		}

		// a fence, hedge or wall panel standing on a way the game draws (a footway, path, track or street, its pieces and
		// ghosts here): where a mapped way goes through a fence line there is a gate, so the panel is left out. The cadastre's
		// yard fences (12, 10) ran across lanes and alleys: Katariina käik in the old town was shut by a board fence across it
		// (Kaardipatrull mxme4cu7, 15 Dec 2026). The test is the panel's whole length against the way's drawn half width.
		const onWay = B.length ? this.panelOnWay( c.data ) : null;
		yield;
		for ( let k = 0; k < B.length; k += 5 ) {

			if ( k % 80 === 75 ) yield;
			const type = B[ k ], x = B[ k + 1 ], z = B[ k + 2 ];
			if ( this.clearAt && this.clearAt( x, z ) ) continue;
			if ( this.laneDepth( x, z ) > 0.3 ) continue; // a fence or hedge panel across a lane
			if ( W.heightRaw( x, z ) < - 0.35 ) continue; // nor in the water: a fence line ran across the Pirita river under the bridge (18 Dec 2026)
			if ( onWay && onWay( x, z, B[ k + 3 ], B[ k + 4 ] ) ) continue;
			if ( type >= FENCE ) { // (9: sounds like wood, 12: like metal; `what`: the achievements' counter)

				const look = type - FENCE, F = FENCES[ look ];
				( byType.fence || ( byType.fence = [] ) ).push( { type: F.what === 'plank' ? 9 : F.what === 'concfence' ? 11 : 12, what: F.what, x, z, y: W.height( x, z ), yaw: B[ k + 3 ], len: B[ k + 4 ], h: F.h, sy: F.h, look, r: 0.5, fallen: false } );
				continue;

			}
			( byType[ type ] || ( byType[ type ] = [] ) ).push( { type, x, z, y: W.height( x, z ), yaw: B[ k + 3 ], len: B[ k + 4 ], h: M[ type ][ 1 ], r: M[ type ][ 2 ], fallen: false } );

		}

		const m4 = new THREE.Matrix4();
		c.pviews = c.pviews || [];
		for ( const type in byType ) {

			yield;
			const list = byType[ type ];
			// adverts on bus shelters and stickers on litter bins (src/ads.js), shown with their furniture
			if ( this.ads && ( + type === 3 || + type === 6 ) ) this.ads.furniture( this, c, + type, list, g );
			if ( + type !== 2 && this.poolProps ) {

				// pooled by 2 km block (pool.js): a kind of furniture is one draw call a block, not one a chunk. (1 km blocks, tried on
				// 8 Dec 2026 so the blocks behind the camera would be culled, were 57 draw calls instead of 21: the frame is bound by
				// the calls, not by these triangles.) Which pool
				// (or none, beyond propRing) is decided in propLod.
				let ax = 0, az = 0, ay = 0;
				for ( const p of list ) { ax += p.x; az += p.z; ay += p.y; }
				const v = { type: type === 'fence' ? type : + type, list, ax: ax / list.length, az: az / list.length, ay: ay / list.length, want: undefined, view: null,
					setMatrixAt( k, m ) { if ( this.view ) this.view.setMatrixAt( k, m ); }, instanceMatrix: { needsUpdate: false } };
				list.forEach( ( p, i ) => { p.mesh = v; p.slot = i; p.chunk = c; p.fell = ( dx, dz ) => this.fell( p, dx, dz ); c.props.push( p ); } );
				c.pviews.push( v );
				continue;

			}

			const im = type === 'fence' ? new THREE.InstancedMesh( fenceGeo(), fenceMat(), list.length ) : new THREE.InstancedMesh( ( M[ 'lite' + type ] || M[ type ] )[ 0 ], M.mat, list.length ); // (lite5, lite6: this path is the light tiers')
			im.userData.sh = 1; // street furniture: no shadow casting (cheap shadow pass)
			im.userData.prop = type === 'fence' ? type : + type;
			list.forEach( ( p, i ) => {

				p.mesh = im; p.slot = i; p.chunk = c;
				p.fell = ( dx, dz ) => this.fell( p, dx, dz );
				im.setMatrixAt( i, this.matrix( p, m4 ) );
				c.props.push( p );

			} );
							im.computeBoundingSphere();
				g.add( im );
				if ( + type === 1 && false ) {

					// (the game is set at noon now: street lamps are off, no glow)
					const gl = new THREE.InstancedMesh( GLOW, GLOW_MAT, list.length );
					gl.userData.sh = 1;
					list.forEach( ( p, i ) => { p.glow = gl; gl.setMatrixAt( i, this.matrix( p, m4 ) ); } );
					gl.computeBoundingSphere();
					g.add( gl );

				}

				if ( + type === 2 ) {

				const sig = list.concat( this.buildArms( c, list, g ) );
				c.signals = sig;
				c.lenses = LENS.map( ( [ y ] ) => {

					const lm = new THREE.InstancedMesh( M.lens, M.lensMat, sig.length );
					lm.userData.y = y; lm.userData.prop = 2;
					sig.forEach( ( p, i ) => lm.setMatrixAt( i, this.lensMatrix( p, y, m4 ) ) );
					lm.computeBoundingSphere();
					g.add( lm );
					return lm;

				} );
				this.colorSignals( c );

			}

		}

	}

	// Mast arms over the big roads (as on Tallinn's main streets): a light at the kerb of a road 9 m or wider
	// gets a taller pole with an arm reaching over its lanes and a second head hanging above them.
	// Returns the hanging heads, which join the chunk's signals (same phase as their pole).
	buildArms( c, list, g ) {

		const W = ( c.data && c.data.w ) || [], M = models(), heads = [], arms = [];
		for ( const p of list ) {

			let best = null;
			for ( const [ kind, width, , oneway, bridge, , , flat ] of W ) {

				if ( kind > 2 || bridge || width < 9 ) continue;
				for ( let k = 0; k + 2 < flat.length; k += 2 ) {

					const ax = flat[ k ], az = flat[ k + 1 ], dx = flat[ k + 2 ] - ax, dz = flat[ k + 3 ] - az, l2 = dx * dx + dz * dz || 1;
					const t = Math.max( 0, Math.min( 1, ( ( p.x - ax ) * dx + ( p.z - az ) * dz ) / l2 ) );
					const px = ax + dx * t, pz = az + dz * t, d = Math.hypot( p.x - px, p.z - pz );
					if ( d < width / 2 + 5 && ( ! best || d < best.d ) ) best = { d, px, pz, width, oneway };

				}

			}

			// at the kerb, not on an island in the middle of the road
			if ( ! best || best.d < best.width / 2 - 1 || best.d < 2 ) continue;
			const ux = ( best.px - p.x ) / best.d, uz = ( best.pz - p.z ) / best.d;
			const L = Math.max( 4, Math.min( 11, best.oneway ? best.d + best.width / 2 - 2 : best.d - 0.8 ) );
			// one arm per approach
			if ( arms.some( a => Math.hypot( a.x - p.x, a.z - p.z ) < 14 && a.ux * ux + a.uz * uz > 0.7 ) ) continue;
			arms.push( { x: p.x, z: p.z, y: p.y, ux, uz, L } );
			p.h = 6; p.armI = arms.length - 1;
			for ( const f of L > 8 ? [ 0.45, 0.85 ] : [ 0.75 ] ) heads.push( { type: 2, head: true, of: p, x: p.x + ux * L * f, z: p.z + uz * L * f, y: p.y + 2.0, yaw: p.yaw, fallen: false } );

		}

		if ( ! arms.length ) return heads;
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
		const mast = new THREE.InstancedMesh( M.mast, M.mat, arms.length ), arm = new THREE.InstancedMesh( M.arm, M.mat, arms.length );
		arms.forEach( ( a, i ) => {

			mast.setMatrixAt( i, m4.compose( v.set( a.x, a.y, a.z ), q.identity(), ONE ) );
			arm.setMatrixAt( i, m4.compose( v.set( a.x, a.y + 5.9, a.z ), q.setFromAxisAngle( Y, Math.atan2( - a.uz, a.ux ) ), sc.set( a.L, 1, 1 ) ) );

		} );
		const hm = new THREE.InstancedMesh( M.head, M.mat, heads.length );
		heads.forEach( ( h, i ) => hm.setMatrixAt( i, this.matrix( h, m4 ) ) );
		for ( const im of [ mast, arm, hm ] ) { im.userData.sh = 1; im.userData.prop = 2; im.computeBoundingSphere(); g.add( im ); }
		c.armMeshes = { mast, arm, hm, heads };
		return heads;

	}

	// panelOnWay( chunk data ) -> ( x, z, yaw, len ) => true when a fence panel (1 m along +X turned by yaw, scaled to len)
	// comes closer to a way's axis than its drawn half width less 0.1 m. Ways on decks and in tunnels (w[ 4 ]) do not count.
	panelOnWay( d ) {

		const S = [];
		for ( const w of ( d && d.w ) || [] ) {

			const f = w[ 7 ];
			if ( ! f || w[ 4 ] || w[ 0 ] > 6 ) continue;
			for ( let q = 0; q + 3 < f.length; q += 2 ) S.push( f[ q ], f[ q + 1 ], f[ q + 2 ], f[ q + 3 ], w[ 1 ] / 2 - 0.1 );

		}

		const G = ( d && d.g ) || [];
		for ( let k = 0; k < G.length; k += 10 ) if ( ! G[ k + 7 ] && G[ k + 8 ] <= 6 ) S.push( G[ k ], G[ k + 1 ], G[ k + 3 ], G[ k + 4 ], G[ k + 6 ] / 2 - 0.1 );
		if ( ! S.length ) return null;
		// 16 m buckets of the segments' boxes
		const cell = new Map(), C = 16, key = ( i, j ) => i * 65536 + j;
		for ( let s = 0; s < S.length; s += 5 ) {

			const r = S[ s + 4 ];
			const i0 = Math.floor( ( Math.min( S[ s ], S[ s + 2 ] ) - r ) / C ), i1 = Math.floor( ( Math.max( S[ s ], S[ s + 2 ] ) + r ) / C );
			const j0 = Math.floor( ( Math.min( S[ s + 1 ], S[ s + 3 ] ) - r ) / C ), j1 = Math.floor( ( Math.max( S[ s + 1 ], S[ s + 3 ] ) + r ) / C );
			for ( let i = i0; i <= i1; i ++ ) for ( let j = j0; j <= j1; j ++ ) { const kk = key( i, j ); let a = cell.get( kk ); if ( ! a ) cell.set( kk, a = [] ); a.push( s ); }

		}

		const pd = ( px, pz, ax, az, bx, bz ) => {

			const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
			const t = l2 < 1e-9 ? 0 : Math.max( 0, Math.min( 1, ( ( px - ax ) * vx + ( pz - az ) * vz ) / l2 ) );
			return Math.hypot( ax + vx * t - px, az + vz * t - pz );

		};
		const cross = ( ax, az, bx, bz, cx, cz, dx, dz ) => {

			const o = ( px, pz, qx, qz, rx, rz ) => ( rz - pz ) * ( qx - px ) - ( qz - pz ) * ( rx - px );
			return ( o( ax, az, bx, bz, cx, cz ) > 0 ) !== ( o( ax, az, bx, bz, dx, dz ) > 0 ) && ( o( cx, cz, dx, dz, ax, az ) > 0 ) !== ( o( cx, cz, dx, dz, bx, bz ) > 0 );

		};
		return ( x, z, yaw, len ) => {

			const ux = Math.cos( yaw ) * len / 2, uz = - Math.sin( yaw ) * len / 2;
			const ax = x - ux, az = z - uz, bx = x + ux, bz = z + uz;
			const seen = new Set();
			for ( let i = Math.floor( Math.min( ax, bx ) / C ); i <= Math.floor( Math.max( ax, bx ) / C ); i ++ ) for ( let j = Math.floor( Math.min( az, bz ) / C ); j <= Math.floor( Math.max( az, bz ) / C ); j ++ ) {

				for ( const s of cell.get( key( i, j ) ) || [] ) {

					if ( seen.has( s ) ) continue;
					seen.add( s );
					const cx = S[ s ], cz = S[ s + 1 ], dx = S[ s + 2 ], dz = S[ s + 3 ], r = S[ s + 4 ];
					if ( r <= 0 ) continue;
					if ( cross( ax, az, bx, bz, cx, cz, dx, dz ) ) return true;
					if ( Math.min( pd( ax, az, cx, cz, dx, dz ), pd( bx, bz, cx, cz, dx, dz ), pd( cx, cz, ax, az, bx, bz ), pd( dx, dz, ax, az, bx, bz ) ) < r ) return true;

				}

			}

			return false;

		};

	}

	matrix( p, m ) {

		const q = new THREE.Quaternion().setFromAxisAngle( Y, p.yaw );
		if ( p.fall ) q.premultiply( new THREE.Quaternion().setFromAxisAngle( p.fall.axis, p.fall.angle ) );
		return m.compose( new THREE.Vector3( p.x, p.y, p.z ), q, p.len ? SC.set( p.len * 1.02, p.sy || 1, 1 + ( p.look || 0 ) * LOOK_STEP ) : p.look ? SC.set( 1, 1, 1 + p.look * LOOK_STEP ) : ONE ); // (the look rides in the depth: fences.js, props.js)

	}

	lensMatrix( p, y, m ) {

		return this.matrix( p, m ).multiply( new THREE.Matrix4().makeTranslation( 0, y, LENS_Z ) );

	}

	// north-south and east-west approaches take turns: 10 s green, 3 s amber, then red
	colorSignals( c ) {

		if ( ! c.lenses ) return;
		const col = new THREE.Color();
		c.signals.forEach( ( p, i ) => {

			const grp = ( ( ( p.yaw % Math.PI ) + Math.PI ) % Math.PI ) < Math.PI / 4 || ( ( ( p.yaw % Math.PI ) + Math.PI ) % Math.PI ) > Math.PI * 0.75 ? 0 : 1;
			const t = ( this.t + grp * 13 ) % 26;
			const state = p.fallen ? - 1 : t < 10 ? 2 : t < 13 ? 1 : 0;
			LENS.forEach( ( [ , hex ], k ) => {

				col.setHex( hex );
				if ( k !== state ) col.multiplyScalar( DIM );
				c.lenses[ k ].setColorAt( i, col );

			} );

		} );
		for ( const l of c.lenses ) l.instanceColor.needsUpdate = true;

	}

	fell( p, dx, dz ) {

		if ( p.fallen ) return;
		p.fallen = true;
		this.parked.dirty = true; // its contact shade goes (parked.js)
		p.fall = { axis: new THREE.Vector3( dz, 0, - dx ).normalize(), angle: 0, v: 0 };
		if ( p.armI !== undefined && p.chunk && p.chunk.armMeshes ) {

			// the mast, its arm and the heads hanging from it come down with the pole (they disappear; the pole falls)
			const A = p.chunk.armMeshes, zero = new THREE.Matrix4().makeScale( 0, 0, 0 );
			A.mast.setMatrixAt( p.armI, zero ); A.arm.setMatrixAt( p.armI, zero );
			A.heads.forEach( ( h, i ) => { if ( h.of === p ) { A.hm.setMatrixAt( i, zero ); h.fallen = true; } } );
			for ( const m of [ A.mast, A.arm, A.hm ] ) m.instanceMatrix.needsUpdate = true;

		}

		if ( p.glow ) { p.glow.setMatrixAt( p.slot, new THREE.Matrix4().makeScale( 0, 0, 0 ) ); p.glow.instanceMatrix.needsUpdate = true; }
		this.falling.push( p );
		if ( this.onPropFall ) this.onPropFall( p );

	}

	// ---- water: the sea (low terrain) and the lakes, ponds and rivers of OpenStreetMap ----
	buildWater( c, polys, ras, g ) {

		const N = 250, W = this.world, ox = c.e0 - ORIGIN_E, oz = - ( c.n0 - ORIGIN_N );
		const water = new Uint8Array( N * N ), levels = [];
		// sea: where the terrain model has no land (it is filled with -0.4 m there)
		let sea = false;
		// coarse first (a 5 m lattice): only the blocks with a low corner get the metre by metre look
		const CN = N / 5 + 1, low = new Uint8Array( CN * CN );
		for ( let j = 0; j < CN; j ++ ) for ( let i = 0; i < CN; i ++ ) if ( W.heightRaw( ox + i * 5, oz - j * 5 ) < 0.6 ) low[ j * CN + i ] = 1;
		for ( let bj = 0; bj < CN - 1; bj ++ ) for ( let bi = 0; bi < CN - 1; bi ++ ) {

			if ( ! ( low[ bj * CN + bi ] || low[ bj * CN + bi + 1 ] || low[ ( bj + 1 ) * CN + bi ] || low[ ( bj + 1 ) * CN + bi + 1 ] ) ) continue;
			for ( let j = bj * 5; j < bj * 5 + 5; j ++ ) for ( let i = bi * 5; i < bi * 5 + 5; i ++ ) if ( W.heightRaw( ox + i + 0.5, oz - j - 0.5 ) < - 0.2 ) { water[ j * N + i ] = 1; sea = true; }

		}

		// harbour zones: the orthophoto's quay edges win over the terrain model (world.js loadHarbour)
		const hb = W.harbourBits( c.key || ( Math.round( ( c.e0 - this.world.manifest.gridE ) / this.world.manifest.chunk ) + '_' + Math.round( ( c.n0 - this.world.manifest.gridN ) / this.world.manifest.chunk ) ) );
		if ( hb ) {

			const off = Math.ceil( N * N / 8 ); // each bit plane is padded to whole bytes
			for ( let k = 0; k < N * N; k ++ ) {

				if ( ! ( hb[ off + ( k >> 3 ) ] & ( 128 >> ( k & 7 ) ) ) ) continue;
				const wet = hb[ k >> 3 ] & ( 128 >> ( k & 7 ) );
				water[ k ] = wet ? 1 : 0;
				if ( wet ) sea = true;

			}

		}

		if ( sea ) levels.push( SEA_LEVEL );
		for ( const [ level, ...rings ] of polys ) {

			const mine = []; // this polygon's cells; its level comes after them
			const R = rings.map( f => { const P = []; for ( let k = 0; k + 1 < f.length; k += 2 ) P.push( [ f[ k ] - ox, oz - f[ k + 1 ] ] ); return P; } );
			let i0 = N, i1 = 0, j0 = N, j1 = 0;
			for ( const P of R ) for ( const [ a, b ] of P ) { i0 = Math.min( i0, a ); i1 = Math.max( i1, a ); j0 = Math.min( j0, b ); j1 = Math.max( j1, b ); }
			for ( let j = Math.max( 0, Math.floor( j0 ) ); j <= Math.min( N - 1, Math.ceil( j1 ) ); j ++ ) {

				const py = j + 0.5;
				for ( let i = Math.max( 0, Math.floor( i0 ) ); i <= Math.min( N - 1, Math.ceil( i1 ) ); i ++ ) {

					const px = i + 0.5;
					let inside = false;
					for ( const P of R ) for ( let a = 0, b = P.length - 1; a < P.length; b = a ++ ) {

						if ( ( P[ a ][ 1 ] > py ) !== ( P[ b ][ 1 ] > py ) && px < ( P[ b ][ 0 ] - P[ a ][ 0 ] ) * ( py - P[ a ][ 1 ] ) / ( P[ b ][ 1 ] - P[ a ][ 1 ] ) + P[ a ][ 0 ] ) inside = ! inside;

					}

					if ( inside ) mine.push( j * N + i );

				}

			}

			// A river is one polygon over kilometres and the map gives it one level, the median of its whole length: the Vääna river's water
			// lay at 6.96 m over the beach at its mouth (20 Dec 2026). Where that is more than 1.5 m off the model's own water here (less makes a step in the Pirita river),
			// the chunk's median counts. (Not round Keila juga: two levels in one chunk, src/keilajuga.js draws both.)
			let lv = level;
			if ( mine.length > 40 && Math.hypot( ox + N / 2 + 25250, oz - N / 2 - 4795 ) > 450 ) {

				const h = []; for ( let q = 0, st = Math.max( 1, mine.length / 300 | 0 ); q < mine.length; q += st ) h.push( W.heightRaw( ox + mine[ q ] % N + 0.5, oz - ( mine[ q ] / N | 0 ) - 0.5 ) );
				h.sort( ( a, b ) => a - b ); const m = h[ h.length >> 1 ];
				if ( Math.abs( m - level ) > 1.5 ) lv = Math.max( SEA_LEVEL, Math.round( m * 20 ) / 20 );

			}
			// (24 Dec 2026) A water polygon that fills a twelfth of the chunk or more and whose ground is not flat is not all water: the map's Pirita river polygon holds the land
			// inside its old loops too (the island's hole was lost when the rings were joined), so 250 x 210 m of park north of the bridge stood under water with its
			// trees and the road a causeway (5545,-3320; Martin's mark my00gyn0). Real water is the lidar's flat low part: a cell 0.5 m+ over the piece's own low
			// level ( its lowest 3 % ) stays land there, when half the piece lies 0.8 m+ over that. Flat pieces (lakes, the sea, a river's own bed) are left as they are.
			let dry = null;
			if ( mine.length > N * N * 0.08 ) {

				const h = []; for ( let q = 0, st = Math.max( 1, mine.length / 600 | 0 ); q < mine.length; q += st ) h.push( W.heightRaw( ox + mine[ q ] % N + 0.5, oz - ( mine[ q ] / N | 0 ) - 0.5 ) );
				h.sort( ( a, b ) => a - b ); const lo = h[ h.length * 0.03 | 0 ], mid = h[ h.length >> 1 ];
				if ( mid - lo > 0.8 ) dry = lo + 0.5;

			}
			let li = levels.indexOf( lv );
			if ( li < 0 ) { if ( levels.length >= 254 ) continue; levels.push( lv ); li = levels.length - 1; }
			for ( const k of mine ) if ( dry === null || W.heightRaw( ox + k % N + 0.5, oz - ( k / N | 0 ) - 0.5 ) < dry ) water[ k ] = li + 1;

		}

		if ( ! levels.length ) return;
		// streets and paths stay dry (bridge decks are drawn over the water). In a harbour zone the photo wins: the base map's
		// yards and quays reach over berths where ferries lie, and those cells are water, not street (a deck still carries the car)
		if ( hb ) { const off = Math.ceil( N * N / 8 ); for ( let k = 0; k < N * N; k ++ ) if ( ras[ k ] && ( hb[ off + ( k >> 3 ) ] & ( 128 >> ( k & 7 ) ) ) && ( hb[ k >> 3 ] & ( 128 >> ( k & 7 ) ) ) ) ras[ k ] = 0; }
		for ( let k = 0; k < N * N; k ++ ) if ( ras[ k ] ) water[ k ] = 0;
		c.water = water; c.levels = levels;
		levels.forEach( ( level, li ) => {

			// The sea is the big sheet's (update()), in a harbour and at a river's mouth too: the ground is cut away over these cells and the sheet shows under it.
			// A second sheet of this raster lay 0.14 m over the first one, ended a few metres short of every shore with a soft edge (the mask's last cell is where the
			// bed is 0.2 m down) and fought the first one for depth from 300 m on: two waterlines along every quay that crawled as the camera moved (Martin, Kakumäe, 24 Dec 2026).
			if ( Math.abs( level - SEA_LEVEL ) < 0.005 ) return;
			const data = new Uint8Array( N * N * 4 );
			let any = false;
			for ( let k = 0; k < N * N; k ++ ) if ( water[ k ] === li + 1 ) { data[ k * 4 + 1 ] = 255; any = true; }
			if ( ! any ) return;
			const mask = new THREE.DataTexture( data, N, N );
			mask.magFilter = THREE.LinearFilter; mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;
			const m = new THREE.Mesh( WATER_GEO, waterMaterial( mask, this.time, this.env ) );
			m.position.set( ox + N / 2, level, oz - N / 2 );
			m.renderOrder = 7;
			m.userData.sh = 1;
			m.userData.water = true;
			g.add( m );

		} );

	}

	waterLevel( x, z ) {

		const r = this.rasterAt( x, z );
		const v = r && r[ 0 ].water ? r[ 0 ].water[ r[ 1 ] ] : 0;
		if ( v ) return r[ 0 ].levels[ v - 1 ];
		const hw = this.world.harbourWater( x, z );
		if ( hw !== null ) return hw ? SEA_LEVEL - 0.14 : null;
		// the open sea has no raster of its own: the terrain marks it (-0.6 m)
		return this.world.heightRaw( x, z ) < - 0.35 ? SEA_LEVEL - 0.14 : null;

	}

	// height of a rail head under (x, z): a short rounded ridge, so the car bumps over tram and train tracks
	railBump( x, z ) {

		const man = this.world.manifest;
		if ( ! man ) return 0;
		const E = x + ORIGIN_E, Nn = - z + ORIGIN_N;
		const c = this.chunks.get( Math.floor( ( E - man.gridE ) / man.chunk ) + '_' + Math.floor( ( Nn - man.gridN ) / man.chunk ) );
		if ( ! c || ! c.railGrid ) return 0;
		const L = c.railGrid.get( Math.floor( x / 8 ) + ',' + Math.floor( z / 8 ) );
		if ( ! L ) return 0;
		const R = c.rails;
		let h = 0;
		for ( const q of L ) {

			const ax = R[ q ], az = R[ q + 1 ], dx = R[ q + 2 ] - ax, dz = R[ q + 3 ] - az, l2 = dx * dx + dz * dz;
			if ( l2 < 1e-6 ) continue;
			const t = ( ( x - ax ) * dx + ( z - az ) * dz ) / l2;
			if ( t < - 0.02 || t > 1.02 ) continue;
			const d = Math.abs( ( ( x - ax ) * dz - ( z - az ) * dx ) / Math.sqrt( l2 ) );
			const dd = Math.abs( d - R[ q + 4 ] );
			if ( dd < 0.14 ) h = Math.max( h, ( R[ q + 5 ] ? 0.022 : 0.05 ) * 0.5 * ( 1 + Math.cos( Math.PI * dd / 0.14 ) ) );

		}

		return h;

	}

	// chunk under (x, z) and the position inside it (metres east / north); the last chunk is remembered
	at( x, z ) {

		const man = this.world.manifest;
		if ( ! man ) return null;
		const fe = x + ORIGIN_E - man.gridE, fn = - z + ORIGIN_N - man.gridN;
		const cx = Math.floor( fe / 250 ), cy = Math.floor( fn / 250 );
		let c = this._lc;
		if ( ! c || c.kx !== cx || c.ky !== cy || ! c.alive ) { c = this.chunks.get( chunkKey( cx, cy ) ); if ( c && c.surf ) this._lc = c; }
		if ( ! c || ! c.surf || ! c.shaped ) {

			const own = c && c.surf ? c : null;
			// A point exactly on the west or south edge of a chunk that is not there yet belongs just as well to the chunk
			// it borders: while that one is built, its surfaces' edge corners must get its own shaped ground, not the raw
			// terrain (in the Laagna cutting they stood up to 3 m over the floor as asphalt heaps at x = 3250).
			// (shaped: its ground adjustment is worked out, not only its rasters)
			const ex = fe - cx * 250 < 0.02, ey = fn - cy * 250 < 0.02;
			if ( ex || ey ) for ( const [ dx, dy ] of [ [ ex ? 1 : 0, 0 ], [ 0, ey ? 1 : 0 ], [ ex ? 1 : 0, ey ? 1 : 0 ] ] ) {

				if ( ! dx && ! dy ) continue;
				const n = this.chunks.get( chunkKey( cx - dx, cy - dy ) );
				if ( n && n.surf && n.shaped ) { this._fx = dx ? 249.999 : fe - cx * 250; this._fy = dy ? 249.999 : fn - cy * 250; return n; }

			}

			if ( ! own ) return null;
			c = own;

		}

		this._fx = fe - cx * 250; this._fy = fn - cy * 250;
		return c;

	}

	rasterAt( x, z ) {

		const c = this.at( x, z );
		if ( ! c ) return null;
		const i = Math.min( 249, Math.floor( this._fx ) ), j = Math.min( 249, Math.floor( this._fy ) );
		return [ c, j * 250 + i ];

	}

	// bilinear sample of a height raster (cell centres at +0.5 m); cells without a value are left out
	sample( V, fx, fy ) {

		const gx = fx - 0.5, gy = fy - 0.5;
		const i0 = Math.max( 0, Math.min( 248, Math.floor( gx ) ) ), j0 = Math.max( 0, Math.min( 248, Math.floor( gy ) ) );
		const ax = Math.max( 0, Math.min( 1, gx - i0 ) ), ay = Math.max( 0, Math.min( 1, gy - j0 ) );
		const k = j0 * 250 + i0;
		const a = V[ k ], b = V[ k + 1 ], c = V[ k + 250 ], d = V[ k + 251 ];
		if ( a === a && b === b && c === c && d === d && Math.max( a, b, c, d ) - Math.min( a, b, c, d ) > 1 ) return V[ Math.min( 249, Math.floor( fy ) ) * 250 + Math.min( 249, Math.floor( fx ) ) ]; // two levels side by side: the one it is on (2 m up on the lane beside a bridge's abutment, 7633,8516)
		if ( a === a && b === b && c === c && d === d ) return ( a * ( 1 - ax ) + b * ax ) * ( 1 - ay ) + ( c * ( 1 - ax ) + d * ax ) * ay;
		// at the edge of a road: the nearest cell that has a value
		const n = V[ Math.min( 249, Math.floor( fy ) ) * 250 + Math.min( 249, Math.floor( fx ) ) ];
		if ( n === n ) return n;
		let s = 0, w = 0;
		if ( a === a ) { const q = ( 1 - ax ) * ( 1 - ay ); s += a * q; w += q; }
		if ( b === b ) { const q = ax * ( 1 - ay ); s += b * q; w += q; }
		if ( c === c ) { const q = ( 1 - ax ) * ay; s += c * q; w += q; }
		if ( d === d ) { const q = ax * ay; s += d * q; w += q; }
		return w > 0.25 ? s / w : NaN;

	}

	// Street furniture in the lane (Kaardipatrull, 14 Dec 2026: lamps, signs and posts stood in the road: OSM puts them on islands
	// and kerb edges the game draws as carriageway). laneDepth: how deep ( x, z ) is inside a kind 1 / 2 street's drawn width
	// (> 0 = in it; null = no chunk). onCarriage: in a lane, or on flat asphalt (not a raised pavement) within 4 m of one.
	// toKerb: where such an item can stand instead: the nearest clear point within `max` m, or null = leave it out;
	// 0 = it stands clear already (or the streets are not there to ask).
	laneDepth( x, z ) {

		const man = this.world.manifest;
		if ( ! man ) return null;
		const cx = Math.floor( ( x + ORIGIN_E - man.gridE ) / 250 ), cy = Math.floor( ( - z + ORIGIN_N - man.gridN ) / 250 );
		let worst = - 1e9, any = false;
		for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) {

			const c = this.chunks.get( chunkKey( cx + i, cy + j ) );
			if ( ! c || ! c.data ) continue;
			if ( ! i && ! j ) any = true;
			const L = lanesOf( c );

			for ( let k = 0; k < L.length; k += 5 ) {

				const ax = L[ k ], az = L[ k + 1 ];
				if ( Math.abs( x - ax ) > 80 || Math.abs( z - az ) > 80 ) continue;
				const dx = L[ k + 2 ], dz = L[ k + 3 ], l2 = dx * dx + dz * dz;
				const t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
				const ex = x - ax - dx * t, ez = z - az - dz * t, e = L[ k + 4 ] - Math.sqrt( ex * ex + ez * ez ); // (Math.hypot makes garbage)
				if ( e > worst ) worst = e;

			}

		}

		return any ? worst : null;

	}

	// Out of town a big road's asphalt ends on its gravel verge, not on a kerb (no kerb there since 19 Dec 2026). The ground off the asphalt is
	// drawn 7 cm under the terrain and the asphalt 6.5 cm over it, and the terrain falls to the ditch, so a wheel dropped 0.15..0.3 m at the edge
	// and the edge felt broken (Martin, 20 Dec 2026). Here: the nearest car way piece (kind 1..2, not a bridge or tunnel; the same list as
	// laneDepth) whose half width ends within VERGE metres of ( x, z ). Returns null in town or away from such a road, else [ metres off the axis,
	// the axis point x, z, the unit normal towards ( x, z ), half width ]. world.ground finds the drawn asphalt's edge on that normal (a way can be
	// mapped wider than its asphalt: a divided road's middle, Pärnu mnt by Saue) and lays the verge from it (small drops only: a bank stays a bank).
	verge( x, z ) {

		if ( inTown( x, z ) ) return null;
		const man = this.world.manifest;
		if ( ! man ) return null;
		const cx = Math.floor( ( x + ORIGIN_E - man.gridE ) / 250 ), cy = Math.floor( ( - z + ORIGIN_N - man.gridN ) / 250 );
		let best = - 1e9, out = null;
		for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) {

			const c = this.chunks.get( chunkKey( cx + i, cy + j ) );
			if ( ! c || ! c.data ) continue;
			const L = lanesOf( c );
			for ( let k = 0; k < L.length; k += 5 ) {

				const ax = L[ k ], az = L[ k + 1 ], dx = L[ k + 2 ], dz = L[ k + 3 ], hw = L[ k + 4 ];
				if ( Math.abs( x - ax ) > Math.abs( dx ) + hw + 4 || Math.abs( z - az ) > Math.abs( dz ) + hw + 4 ) continue;
				const l2 = dx * dx + dz * dz, t = l2 > 0 ? Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) ) : 0;
				const px = ax + dx * t, pz = az + dz * t, d = Math.hypot( x - px, z - pz ), e = hw - d;
				if ( e <= best || e < - VERGE || d < 1e-3 ) continue;
				best = e; out = [ d, px, pz, ( x - px ) / d, ( z - pz ) / d, hw ];

			}

		}

		return out;

	}

	onCarriage( x, z ) {

		const d = this.laneDepth( x, z );
		if ( d === null ) return null;
		if ( d > - 0.15 ) return true;
		return d > - 4 && this.surface( x, z ) === 1 && ! this.raised( x, z );

	}

	toKerb( x, z, max = 3.5 ) {

		const on = this.onCarriage( x, z );
		if ( ! on ) return 0;
		for ( let r = 0.5; r <= max + 1e-6; r += 0.5 ) for ( let a = 0; a < 24; a ++ ) {

			const nx = x + Math.cos( a * Math.PI / 12 ) * r, nz = z + Math.sin( a * Math.PI / 12 ) * r;
			if ( this.onCarriage( nx, nz ) || ! this.surface( nx, nz ) && this.laneDepth( nx, nz ) > - 0.6 ) continue;
			// keep a little room: the post's neighbourhood must be clear too
			if ( this.onCarriage( nx + 0.3, nz ) || this.onCarriage( nx - 0.3, nz ) || this.onCarriage( nx, nz + 0.3 ) || this.onCarriage( nx, nz - 0.3 ) ) continue;
			return [ nx, nz ];

		}

		return null;

	}

	surface( x, z ) {

		const c = this.at( x, z );
		return c ? c.surf[ Math.min( 249, Math.floor( this._fy ) ) * 250 + Math.min( 249, Math.floor( this._fx ) ) ] : 0;

	}

	// Boonusklass (src/boonus.js): is the car on a carriageway, and on its right side? (hx, hz) is the car's heading.
	// The nearest car way piece of the chunk (kind 1..3, no tram) whose half width reaches the car and whose height is within
	// 3 m (a bridge over a street is a different road). Two-way ways of 6 m or more: right-hand traffic, so going along the
	// piece the car must be right of its centre line (left normal is ( dz, -dx )); wrong once 0.8 m over it. One-way ways:
	// wrong when driving against the piece (OSM oneway=-1 ways are not marked in the chunks; they are rare in Tallinn).
	// Returns { on, wrong, off } or null when no chunk is there.
	laneAt( x, z, y, hx, hz ) {

		const man = this.world.manifest;
		if ( ! man ) return null;
		const cx = Math.floor( ( x + ORIGIN_E - man.gridE ) / 250 ), cy = Math.floor( ( - z + ORIGIN_N - man.gridN ) / 250 );
		const c = this.chunks.get( chunkKey( cx, cy ) );
		if ( ! c || ! c.data ) return null;
		const s = this.surface( x, z ), up = this.raised( x, z );
		// out of town (the Tallinn signs' hull + 120 m) a road's shoulder is part of it: the gravel and grass verge SH metres past the
		// asphalt's edge is not a pavement (Martin, 20 Dec 2026: the edge of Paldiski mnt cost points as "Kõnnitee"). A mapped footway
		// with a raised edge there (`up`) still is.
		const SH = inTown( x, z ) ? 0 : 2.5;
		let best = null, bd = 1e9, bw = 0;
		for ( const w of c.data.w || [] ) {

			if ( w[ 0 ] > 3 || w[ 10 ] ) continue;
			const f = w[ 7 ], ys = w[ 9 ], wAt = widthFn( w );
			let sAt = w[ 11 ]?.[ 1 ] || 0;
			for ( let k = 0; k + 3 < f.length; k += 2 ) {

				const ax = f[ k ], az = f[ k + 1 ], dx = f[ k + 2 ] - ax, dz = f[ k + 3 ] - az, l2 = dx * dx + dz * dz;
				if ( l2 < 1e-4 ) continue;
				const t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / l2 ) );
				const px = ax + dx * t, pz = az + dz * t, d = Math.hypot( x - px, z - pz );
				const width = wAt ? wAt( sAt + t * Math.sqrt( l2 ) ) : w[ 1 ];
				if ( wAt ) sAt += Math.sqrt( l2 );
				if ( d > width / 2 + 0.3 + SH || d >= bd ) continue;
				if ( ys && ys.length > ( k >> 1 ) + 1 && y !== undefined ) { const yy = ys[ k >> 1 ] + ( ys[ ( k >> 1 ) + 1 ] - ys[ k >> 1 ] ) * t; if ( Math.abs( y - yy ) > 3 ) continue; }
				const l = Math.sqrt( l2 );
				bd = d; bw = width; best = { w, ux: dx / l, uz: dz / l, o: ( ( x - ax ) * dz - ( z - az ) * dx ) / l };

			}

		}

		const verge = SH > 0 && best && bd <= bw / 2 + 0.3 + SH; // on a country road or its shoulder
		const off = ( s === 0 && ! verge ) || up; // lawn or a raised pavement / island
		if ( ! best ) return { on: false, wrong: false, off };
		const along = hx * best.ux + hz * best.uz, oneway = best.w[ 3 ], width = best.w[ 1 ], lanes = best.w[ 2 ];
		let wrong = false;
		if ( oneway ) wrong = along < - 0.5;
		else if ( width >= 6 && lanes !== 1 && Math.abs( along ) > 0.5 ) wrong = along * best.o > 0.8;
		return { on: ! off && s % 7 !== 0, wrong: wrong && ! off, off };

	}

	// a raised pavement or traffic island under (x, z)
	raised( x, z ) {

		const c = this.at( x, z );
		return c && c.up ? c.up[ Math.min( 249, Math.floor( this._fy ) ) * 250 + Math.min( 249, Math.floor( this._fx ) ) ] === 1 : false;

	}

	surfaceIn( c, x, z ) {

		const i = Math.floor( x + ORIGIN_E - c.e0 ), j = Math.floor( - z + ORIGIN_N - c.n0 );
		return i < 0 || j < 0 || i > 249 || j > 249 ? 0 : c.surf[ j * 250 + i ];

	}

	// how much the ground is raised or cut to meet the streets
	adjAt( x, z ) {

		const c = this.at( x, z );
		if ( ! c || ! c.adj ) return 0;
		return c.tw ? sampleW( c.tw, c.adj, this._fx, this._fy ) + edgeFix( c.tw, this._fx, this._fy ) : this.sample( c.adj, this._fx, this._fy );

	}

	// the same for the picture: beside a retaining wall the ground mesh lies at the wall's foot (c.vadj). Things drawn on
	// the ground (areas, paths: cut = true) lie in a cutting on its floor, where the ground mesh is cut away.
	visAdjAt( x, z, cut = false ) {

		const c = this.at( x, z );
		if ( ! c ) return 0;
		let A = c.vadj || c.adj;
		if ( cut && c.corr ) {

			const fx = this._fx, fy = this._fy, i = Math.max( 0, Math.min( 249, Math.floor( fx ) ) ), j = Math.max( 0, Math.min( 249, Math.floor( fy ) ) );
			// On a walled bank (corr 1) the ground mesh lies at the walls' foot, but the street, its median and islands are up
			// on the bank: drawn on vadj the median between two raised carriageways lay 5.8 m down in a slot (map health find
			// 2716,1356, the ramps east of Ülemiste). Areas and paths there take the street's level, as the physics does.
			// Only on a bank walled on both sides (c.corrS) and not within 1.5 m of a wall line (c.corrW): a lower street's
			// surface reaching over the wall line stood up the wall face as a slanted sheet, and a car park in the 16 m band of
			// one wall (Laagna tee's west end, 2980,153) rose with the bank's top.
			const cr = c.corr[ j * 250 + i ];
			if ( cr === 2 ) {

				// (Kaardipatrull mxq4qb02, 16 Dec 2026) On the floor's last cell before the wall the bilinear blend reached the
				// cell beyond, up on the rock 7 m higher: the asphalt's edge rose 1..1.5 m up the wall's foot as grey wedges along
				// the whole cutting (Ülemiste, x 1850..1890), and since the car drives on what is drawn it jumped on them. Next to
				// a cell that is not floor, the drape blends the floor cells' own levels only (absolute, so the smoothed rock's
				// rise between cell centres does not come in either).
				const gx = fx - 0.5, gy = fy - 0.5, i0 = Math.max( 0, Math.min( 248, Math.floor( gx ) ) ), j0 = Math.max( 0, Math.min( 248, Math.floor( gy ) ) );
				const k0 = j0 * 250 + i0;
				if ( c.corr[ k0 ] !== 2 || c.corr[ k0 + 1 ] !== 2 || c.corr[ k0 + 250 ] !== 2 || c.corr[ k0 + 251 ] !== 2 ) {

					const ax = Math.max( 0, Math.min( 1, gx - i0 ) ), ay = Math.max( 0, Math.min( 1, gy - j0 ) ), W = this.world;
					const ox = c.e0 - ORIGIN_E, oz = - ( c.n0 - ORIGIN_N );
					let s = 0, w = 0;
					for ( const [ di, dj, q ] of [ [ 0, 0, ( 1 - ax ) * ( 1 - ay ) ], [ 1, 0, ax * ( 1 - ay ) ], [ 0, 1, ( 1 - ax ) * ay ], [ 1, 1, ax * ay ] ] ) {

						const kk = k0 + dj * 250 + di;
						if ( q < 1e-5 || c.corr[ kk ] !== 2 ) continue;
						s += ( c.adj[ kk ] + W.smoothAt( ox + i0 + di + 0.5, oz - j0 - dj - 0.5 ) ) * q; w += q;

					}
					if ( w > 1e-4 ) return s / w - W.smoothAt( x, z );
					return c.adj[ j * 250 + i ];

				}
				A = c.adj;

			} else if ( cr === 1 && c.corrS && c.corrS[ j * 250 + i ] && ! c.corrW[ j * 250 + i ] ) A = c.adj;
			else {

				// A street drawn as wide as its cutting has its edge on the wall line, a hair outside the floor's cells: there it
				// took the ground's height on top of the wall, and the asphalt climbed the wall as a grey pyramid (Ülemiste,
				// mark mxn6or74). Within 0.6 m of a floor cell the drape stands on the floor, read at that cell.
				let best = 0.6, bi = - 1, bj = - 1;
				for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

					const ii = i + di, jj = j + dj;
					if ( ( di || dj ) && ii >= 0 && jj >= 0 && ii < 250 && jj < 250 && c.corr[ jj * 250 + ii ] === 2 ) {

						const e = Math.hypot( Math.max( ii - fx, 0, fx - ii - 1 ), Math.max( jj - fy, 0, fy - jj - 1 ) );
						if ( e < best ) { best = e; bi = ii; bj = jj; }

					}

				}
				if ( bi >= 0 ) {

					return c.adj[ bj * 250 + bi ];

				}

			}

		}
		return A ? c.tw ? sampleW( c.tw, A, this._fx, this._fy ) + edgeFix( c.tw, this._fx, this._fy ) : this.sample( A, this._fx, this._fy ) : 0;

	}

	// the deck's height where a deck is the only street (on the slab, no street on the ground there), else NaN: things set
	// out along a road (guard rails, posts) stand on the deck, not on the ground under it (a bridge made longer than the
	// map's, scripts/bridges/extend-decks.py)
	deckOnly( x, z ) {

		if ( ! this.extSlabs || ! this.extSlabs.some( P => inPoly( P, x, z ) ) ) return NaN;
		const c = this.at( x, z );
		if ( ! c || ! c.deck ) return NaN;
		const i = Math.max( 0, Math.min( 249, Math.floor( this._fx ) ) ), j = Math.max( 0, Math.min( 249, Math.floor( this._fy ) ) ), k = j * 250 + i;
		const v = c.deck[ k ], r = c.roadY ? c.roadY[ k ] : NaN;
		return v === v && r !== r ? v : NaN;

	}

	// the drawn ground's height where the 5 m mesh went down beside a street (dipAt), else null: the car stands on what is drawn there (world.js ground)
	dipGround( x, z ) {

		const c = this.at( x, z );
		if ( ! c || ! c.dip ) return null;
		const a = Math.min( 49, Math.max( 0, Math.floor( this._fx / 5 ) ) ), b = Math.min( 49, Math.max( 0, Math.floor( this._fy / 5 ) ) ), q = b * 51 + a, D = c.dip;
		if ( ! ( D[ q ] > 0.1 || D[ q + 1 ] > 0.1 || D[ q + 51 ] > 0.1 || D[ q + 52 ] > 0.1 ) ) return null;
		const u = this._fx / 5 - a, v = this._fy / 5 - b, W = this.world, x0 = c.e0 - ORIGIN_E + a * 5, z0 = ORIGIN_N - c.n0 - b * 5;
		const A = W.visGround( x0, z0 ), E = W.visGround( x0 + 5, z0 - 5 ), M = u > v ? W.visGround( x0 + 5, z0 ) : W.visGround( x0, z0 - 5 );
		return A * ( 1 - Math.max( u, v ) ) + M * Math.abs( u - v ) + E * Math.min( u, v );

	}

	// how far the ground mesh's node nearest ( x, z ) goes down under a blended fork (0: not at all)
	dipAt( x, z ) {

		const c = this.at( x, z );
		if ( ! c ) return 0;
		const i = Math.round( Math.min( 50, Math.max( 0, this._fx / 5 ) ) ), j = Math.round( Math.min( 50, Math.max( 0, this._fy / 5 ) ) );
		let d = c.dip ? c.dip[ j * 51 + i ] : 0;
		const ex = i === 0 ? - 1 : i === 50 ? 1 : 0, ny = j === 0 ? - 1 : j === 50 ? 1 : 0;
		if ( ! ex && ! ny || ! c.key ) return d;
		const u = c.key.indexOf( '_' ), cx = + c.key.slice( 0, u ), cy = + c.key.slice( u + 1 );
		for ( let q = 1; q < 4; q ++ ) {

			const dx = q & 1 ? ex : 0, dy = q & 2 ? ny : 0;
			if ( q & 1 && ! ex || q & 2 && ! ny ) continue;
			const n = this.chunks.get( chunkKey( cx + dx, cy + dy ) );
			if ( n && n.dip ) d = Math.max( d, n.dip[ ( j - dy * 50 ) * 51 + i - dx * 50 ] );

		}
		return d;

	}

	// height of the driving surface under yRef: bridge deck, tunnel floor or street; null off the roads
	driveY( x, z, yRef ) {

		const y = this.driveOn( x, z, yRef ), c = this._at;
		if ( ! c || ! c.deck || yRef === undefined ) return y;
		// a wheel past the deck's last cell and still inside the parapet: the deck carries it (road-profile.js deckRim), unless there is ground at about that level
		const fx = this._fx, fy = this._fy;
		const d = this.sample( c.deck, fx, fy );
		if ( d === d ) return y;
		const r = deckRim( c.deck, c.footDeck, 250, fx, fy, yRef );
		return r === r && ( y === null ? this.world.height( x, z ) : y ) < r - 0.5 ? r + 0.065 : y;

	}

	driveOn( x, z, yRef ) {

		const c = this._at = this.at( x, z );
		if ( ! c ) return null;
		const fx = this._fx, fy = this._fy;
		if ( c.tun && c.tunH < 5 && yRef !== undefined ) { // a low underpass: its floor is less than 1.5 m + a car under the deck over it

			const v = this.sample( c.tun, fx, fy );
			if ( v === v && yRef < v + c.tunH - 0.3 ) return v + 0.065;

		}

		if ( c.deck ) {

			const v = this.sample( c.deck, fx, fy );
			// a deck counts only for a car near its level: under a viaduct the street below is the ground
			if ( reachesDeck( v, yRef, this.onFootDeck( c, fx, fy ) ) ) {

				// where a deck's round end dips under the street it runs into, the street drawn over it carries the car (4010,12: 0.85 m down
				// into the deck's end; map health 19 Dec 2026). Only a street within a car's reach over it, never a bank far above
				return overDeck( v, c.roadY ? this.sample( c.roadY, fx, fy ) : NaN, yRef ) + 0.065;

			}

		}

		if ( c.tun ) {

			const v = this.sample( c.tun, fx, fy );
			if ( v === v && yRef !== undefined && yRef < v + c.tunH - 0.8 ) return v + 0.065;

		}

		const p = this.paveIn( c, fx, fy, yRef );
		if ( c.roadY ) {

			let v = this.overSeam( c, fx, fy, this.sample( c.roadY, fx, fy ) );
			if ( yRef !== undefined && v > yRef + 1.5 ) { // a street high above beside this lane (a bridge's abutment, 7633,8516): the lowest cell round the point carries the car

				const i = Math.max( 0, Math.min( 248, Math.floor( fx - 0.5 ) ) ), j = Math.max( 0, Math.min( 248, Math.floor( fy - 0.5 ) ) ), k = j * 250 + i;
				for ( const q of [ k, k + 1, k + 250, k + 251 ] ) if ( c.roadY[ q ] < v && c.roadY[ q ] > yRef - 1.5 ) v = c.roadY[ q ];

			}
			if ( v === v ) return p !== null ? carried( p, v + 0.065 ) : v + 0.065 + this.railBump( x, z );

		}

		return p;

	}

	// The street raster's value within half a metre of the chunk's edge runs over to the neighbour's: each chunk held its last cell's there, so a street of
	// 16 % along or across the seam had the whole metre's rise at one point (0.15..0.2 m, map health 19 Dec 2026).
	overSeam( c, fx, fy, v ) {

		if ( v !== v || ! c.key || fx >= 0.5 && fx <= 249.5 && fy >= 0.5 && fy <= 249.5 ) return v;
		const u = c.key.indexOf( '_' ), cx = + c.key.slice( 0, u ), cy = + c.key.slice( u + 1 );
		const to = ( dx, dy, d, gx, gy ) => {

			const n = this.chunks.get( chunkKey( cx + dx, cy + dy ) );
			if ( ! n || ! n.roadY ) return;
			const o = this.sample( n.roadY, gx, gy );
			if ( o === o && Math.abs( o - v ) < 0.3 ) v += ( o - v ) * ( 0.5 - d );

		};
		if ( fx < 0.5 ) to( - 1, 0, fx, 249.9, fy ); else if ( fx > 249.5 ) to( 1, 0, 250 - fx, 0.1, fy );
		if ( fy < 0.5 ) to( 0, - 1, fy, fx, 249.9 ); else if ( fy > 249.5 ) to( 0, 1, 250 - fy, fx, 0.1 );
		return v;

	}

	// the drawn top of the surface under ( fx, fy ) of chunk c (null: nothing drawn there), from c's raster or from the
	// margin of a neighbour that drew over the edge
	paveIn( c, fx, fy, yRef ) {

		let v = this.paveOne( c, fx, fy, yRef );
		if ( v !== null || ! c.key ) return v;
		const ex = fx < PM / 2 ? - 1 : fx > 250 - PM / 2 ? 1 : 0, ny = fy < PM / 2 ? - 1 : fy > 250 - PM / 2 ? 1 : 0; // fy runs north
		if ( ! ex && ! ny ) return null;
		const u = c.key.indexOf( '_' ), cx = + c.key.slice( 0, u ), cy = + c.key.slice( u + 1 );
		for ( const [ dx, dy ] of [ [ ex, 0 ], [ 0, ny ], [ ex, ny ] ] ) {

			if ( ! dx && ! dy ) continue;
			const n = this.chunks.get( chunkKey( cx + dx, cy + dy ) );
			if ( ! n || ! n.upY ) continue;
			v = this.paveOne( n, fx - dx * 250, fy - dy * 250, yRef );
			if ( v !== null ) return v;

		}
		return null;

	}

	paveOne( c, fx, fy, yRef ) {

		const T = c.upY;
		if ( ! T ) return null;
		// 0.5 m sub-cells with a margin of PM round the chunk; the sub-cell under the wheel must be drawn, its neighbours only
		// give it its slope (src/wheel-level.js)
		const G = 500 + 2 * PM, gx = fx * 2 + PM, gy = fy * 2 + PM;
		if ( gx < 0 || gy < 0 || gx >= G || gy >= G ) return null;
		const v = treadAt( T, G, gx, gy );
		if ( v !== v ) return null;
		if ( yRef !== undefined && yRef < v - 1.5 ) return null; // not for a car in a cutting or tunnel below
		return v;

	}

	onFootDeck( c, fx, fy ) {

		if ( ! c.footDeck ) return false;
		// The deck sampler borrows an adjacent cell at the very edge of a strip.
		const i = Math.max( 0, Math.min( 248, Math.floor( fx - 0.5 ) ) ), j = Math.max( 0, Math.min( 248, Math.floor( fy - 0.5 ) ) );
		const k = j * 250 + i, a = c.footDeck;
		return a[ k ] || a[ k + 1 ] || a[ k + 250 ] || a[ k + 251 ];

	}

	deckY( x, z, yRef ) {

		const c = this.at( x, z );
		if ( ! c || ! c.deck ) return null;
		const v = this.sample( c.deck, this._fx, this._fy );
		return reachesDeck( v, yRef, this.onFootDeck( c, this._fx, this._fy ) ) ? v : null;

	}

	// lowest thing overhead at (x, z) for something at height y: tunnel ceiling or the underside of a deck
	ceiling( x, z, y ) {

		const c = this.at( x, z );
		if ( ! c ) return Infinity;
		let top = Infinity;
		if ( c.tun ) { const v = this.sample( c.tun, this._fx, this._fy ); if ( v === v && y < v + c.tunH && y > v - 2 ) top = v + c.tunH; }
		if ( c.deck ) { const v = this.sample( c.deck, this._fx, this._fy ); if ( v === v && y < v - 1.6 ) top = Math.min( top, v - 0.9 ); }
		return top;

	}

	// parapets of bridges and walls of tunnels: how far a ball of radius 0.62 at p is through one (0 = clear);
	// n gets the direction that pushes it back
	// from: where the body the ball belongs to is (vehicle.js: the car's middle). A thin wall pushes back to that side, also a ball whose middle is just past it:
	// by the ball's own side a car that met a wall's end at speed was held from both sides at once, stood across it and fell over the edge (Haabersti, 26 Dec 2026)
	barrier( p, n, from ) {

		const c = this.at( p.x, p.z );
		if ( ! c ) return 0;
		if ( this.level && this.level( p.x, p.z ) >= 1 ) return 0; // on a track that lays its own viaduct (Laitse): the map's parapets and piers for the same bridge are not there
		let best = 0;
		// rows of piers under a deck: a slab 1 m thick along the row
		if ( c.piers ) for ( let k = 0, P = c.piers; k < P.length; k += 7 ) {

			if ( p.y < P[ k + 4 ] || p.y > P[ k + 5 ] + 0.8 ) continue;
			const ux = Math.sin( P[ k + 2 ] ), uz = Math.cos( P[ k + 2 ] ), dx = p.x - P[ k ], dz = p.z - P[ k + 1 ];
			const al = dx * ux + dz * uz, ac = dx * uz - dz * ux, ea = Math.abs( al ) - P[ k + 3 ] - 0.1, ec = Math.abs( ac ) - 0.5;
			if ( ea > 0.62 || ec > 0.62 ) continue;
			// out through the nearer face (the long sides, or round the end of the row)
			if ( ea > ec ) { const pen = 0.62 - ea; if ( pen > best ) { best = pen; const sg = Math.sign( al ) || 1; n.set( ux * sg, 0, uz * sg ); } }
			else { const pen = 0.62 - ec; if ( pen > best ) { best = pen; const sg = Math.sign( ac ) || 1; n.set( uz * sg, 0, - ux * sg ); } }

		}

		// retaining walls: a slab 0.4 m thick from foot to top
		if ( c.rwb ) for ( let k = 0, R = c.rwb; k < R.length; k += 6 ) {

			if ( p.y < R[ k + 4 ] - 0.6 || p.y > R[ k + 5 ] + 0.3 ) continue;
			const ax = R[ k ], az = R[ k + 1 ], dx = R[ k + 2 ] - ax, dz = R[ k + 3 ] - az, l2 = dx * dx + dz * dz;
			if ( l2 < 0.01 ) continue;
			const t = ( ( p.x - ax ) * dx + ( p.z - az ) * dz ) / l2;
			if ( t < - 0.02 || t > 1.02 ) continue;
			const l = Math.sqrt( l2 ), sx = dz / l, sz = - dx / l, dl = ( p.x - ax ) * sx + ( p.z - az ) * sz;
			let sg = Math.sign( dl ) || 1, past = 0;
			if ( from && Math.abs( dl ) < 0.5 ) { const o = Math.sign( ( from.x - ax ) * sx + ( from.z - az ) * sz ); if ( o && o !== sg ) { sg = o; past = 2 * Math.abs( dl ); } }
			const pen = 0.62 + 0.2 - Math.abs( dl ) + past;
			if ( pen <= best ) continue;
			best = pen; n.set( sx * sg, 0, sz * sg );

		}

		if ( ! c.walls ) return best;
		const Wl = c.walls;
		for ( let k = 0; k < Wl.length; k += 8 ) {

			const ax = Wl[ k ], az = Wl[ k + 1 ], dx = Wl[ k + 3 ] - ax, dz = Wl[ k + 4 ] - az, l2 = dx * dx + dz * dz;
			if ( l2 < 0.01 ) continue;
			const t = ( ( p.x - ax ) * dx + ( p.z - az ) * dz ) / l2;
			if ( t < 0 || t > 1 ) continue;
			const y = Wl[ k + 2 ] + ( Wl[ k + 5 ] - Wl[ k + 2 ] ) * t;
			if ( p.y < y - 0.6 || p.y > y + ( Wl[ k + 7 ] === 2 ? c.tunH : 2.2 ) ) continue;
			const l = Math.sqrt( l2 ), sx = dz / l, sz = - dx / l; // unit normal to the segment
			const dl = ( p.x - ax ) * sx + ( p.z - az ) * sz, hw = Wl[ k + 6 ];
			const pen = Math.abs( dl ) + 0.62 - ( hw + 0.25 );
			if ( pen <= best || Math.abs( dl ) > hw + 1.2 ) continue;
			// no wall where another deck or tunnel joins on that side
			const sg = Math.sign( dl ) || 1, qx = ax + dx * t + sx * sg * ( hw + 1.3 ), qz = az + dz * t + sz * sg * ( hw + 1.3 );
			const o = this.at( qx, qz ), V = o && ( Wl[ k + 7 ] === 2 ? o.tun : o.deck );
			if ( V ) { const v = this.sample( V, this._fx, this._fy ); if ( v === v && Math.abs( v - y ) < 1.5 ) continue; }
			best = pen; n.set( - sx * sg, 0, - sz * sg );

		}

		return best;

	}

	near( x, z, r, out ) {

		const [ cx, cy ] = this.world.chunkOf( x, z );
		for ( let dy = - 1; dy <= 1; dy ++ ) for ( let dx = - 1; dx <= 1; dx ++ ) {

			const c = this.chunks.get( chunkKey( cx + dx, cy + dy ) );
			if ( ! c || ! c.props ) continue;
			// by an 8 m grid (world.js cellGrid), made again when the chunk's list of props has grown
			if ( c.pgridN !== c.props.length ) { const P = c.props; c.pgrid = cellGrid( P.length, i => P[ i ].x, i => P[ i ].z ); c.pgridN = P.length; }
			const G = c.pgrid;
			for ( let gz = Math.floor( ( z - r ) / CELL ); gz <= Math.floor( ( z + r ) / CELL ); gz ++ ) for ( let gx = Math.floor( ( x - r ) / CELL ); gx <= Math.floor( ( x + r ) / CELL ); gx ++ ) {

				const L = G.get( gx * 131072 + gz );
				if ( L ) for ( const i of L ) {

					const p = c.props[ i ];
					if ( p.fallen ) continue;
					const ddx = p.x - x, ddz = p.z - z;
					if ( ddx * ddx + ddz * ddz < r * r ) out.push( p );

				}

			}

		}

	}

	// a chunk whose data and terrain are in joins the ones to build, unless it lies past the radius
	enqueue( c ) {

		if ( c.named === undefined && this.chunks.get( c.key ) === c ) { c.named = true; this.names.load( c ); }
		if ( ! c.ready || c.waits || c.group || this.chunks.get( c.key ) !== c ) return;
		// the device's own cache of this chunk's computed surfaces (src/bake.js) is asked once, when the chunk is first to be built (not for the far ring's
		// chunks: a bake is 3 MB in memory); the chunk joins the queue when the answer is there, and is built as ever when there is none
		if ( this.bakeStore && this.bakeStore.on && ! c.bakeAsked ) { c.bakeAsked = true; const go = bk => { if ( ! c.alive ) return; c.baked = bk || null; this.enqueue( c ); }; this.bakeStore.get( c.key ).then( go, () => go( null ) ); return; }
		c.waits = true;
		( this.queue || ( this.queue = [] ) ).push( c );

	}

	// the plain streets of a chunk not built yet (far-streets.js)
	*preview( c ) {

		const B = { asphalt: new Builder( this.world, 4 ), mark: new Builder( this.world, 1 ) };
		const tick = () => performance.now() > this.pvUntil;
		for ( const _ of farStreets( B, c.data, this.farPaint === false ? null : c.paint, f => !! ( this.hidden && hiddenWay( this.hidden, f, 2 ) ), tick ) ) { yield; if ( ! c.alive || c.group ) return; }
		const g = new THREE.Group();
		for ( const k of [ 'asphalt', 'mark' ] ) { if ( tick() ) { yield; if ( ! c.alive || c.group ) return; } const m = B[ k ].mesh( this.mats[ k ], k === 'mark' ? 5 : 3 ); if ( m ) { m.receiveShadow = true; g.add( m ); } }
		if ( ! g.children.length ) return;
		c.pv = g; this.pvs.add( c );
		this.group.add( g ); // two meshes of materials every street has: not through reveal.js, where they waited behind whole chunks

	}

	dropPreview( c ) {

		this.pvs.delete( c );
		if ( c.pvTex ) { if ( c.alive && c.gcTex ) this.world.setGroundClass( c.key, { tex: c.gcTex, arr: c.gcls, size: c.gcls.size } ); c.pvTex.dispose(); c.pvTex = null; }
		if ( ! c.pv ) return;
		this.group.remove( c.pv ); c.pv.traverse( o => { if ( o.isMesh ) o.geometry.dispose(); } ); c.pv = null;

	}

	// How badly the streets are missing where the car is going (11 Dec 2026, Martin on his phone at 215 km/h on Mustamäe tee:
	// grey placeholder ground, no streets, no paint). 2 = the chunk under the car (or 70 m round it) is not built yet,
	// 1 = one the car reaches within 3 s, 0 = all there. main.js gives the loading a slice in the frame by it, whatever the
	// frame costs: a dropped frame is better than driving on grey. A chunk that stays missing for 20 s stops counting (one
	// that cannot be built must not keep the slice open for ever).
	missing( x, z, vx, vz ) {

		if ( ! this.has || ! this.world.manifest ) return 0;
		const G = this.going || ( this.going = {} ); G.x = x; G.z = z; G.vx = vx; G.vz = vz; // (for turnOf)
		const now = performance.now(), seen = this._miss || ( this._miss = new Map() );
		let worst = 0;
		const test = ( px, pz, lvl ) => {

			const [ cx, cy ] = this.world.chunkOf( px, pz ), key = cx + '_' + cy;
			if ( ! this.has.has( key ) ) return;
			const c = this.chunks.get( key );
			if ( c && c.group ) return;
			let t0 = seen.get( key );
			if ( t0 === undefined ) { t0 = now; seen.set( key, now ); if ( seen.size > 200 ) seen.clear(); }
			if ( now - t0 < 20000 ) worst = Math.max( worst, lvl );

		};
		test( x, z, 2 );
		for ( const [ ox, oz ] of [ [ 70, 0 ], [ - 70, 0 ], [ 0, 70 ], [ 0, - 70 ] ] ) test( x + ox, z + oz, 2 );
		for ( const s of [ 1, 2, 3 ] ) test( x + vx * s, z + vz * s, s === 1 ? 2 : 1 );
		this.world.streetsDue = worst > 0 && !! ( this.job || ( this.queue && this.queue.length ) );
		return worst;

	}

	// A waiting chunk's turn, lowest first: seconds until the car is on it if it goes on as it goes now, 15 m beside its way counting as one
	// second more (22 Dec 2026, Martin's phone: he drove on ground without its street while chunks beside and behind the car were being built).
	// Counted from when it could be ready ( `took`, seconds the last ones needed from start to end ): on a slow phone a chunk the car has left by then
	// is no use, the next one is. Standing still it is the nearest first, as before.
	turnOf( c ) {

		const g = this.going;
		if ( ! g ) return ( c.kx - this.cx ) ** 2 + ( c.ky - this.cy ) ** 2;
		const x0 = c.e0 - ORIGIN_E, z1 = - ( c.n0 - ORIGIN_N ), x1 = x0 + 250, z0 = z1 - 250;
		let best = Infinity;
		const s0 = Math.min( 6, this.took || 0 );
		for ( let s = s0; s <= s0 + 12; s += 0.5 ) {

			const x = g.x + g.vx * s, z = g.z + g.vz * s;
			best = Math.min( best, s + Math.hypot( Math.max( x0 - x, 0, x - x1 ), Math.max( z0 - z, 0, z - z1 ) ) / 15 );

		}
		return best;

	}

	// build street chunks until `until` (performance.now() ms): one chunk at a time, in steps. Called from animate with the
	// frame's slice (`budget`, none while driving) and between the frames (idle.js) with the time left before the next one.
	work( until ) {

		while ( performance.now() < until ) {

			// the plain streets first: a few ms, and there is a street where the car looks
			if ( ! this.pvJob && this.pvQ.length ) {

				let bi = 0, bd = Infinity;
				if ( this.cx !== undefined ) this.pvQ.forEach( ( q, i ) => { const d = q.alive && ! q.group ? this.turnOf( q ) : - 1; if ( d < bd ) { bd = d; bi = i; } } );
				const c = this.pvQ.splice( bi, 1 )[ 0 ];
				if ( c.alive && ! c.group ) this.pvJob = this.preview( c ); else continue;

			}
			if ( this.pvJob ) { this.pvUntil = until; if ( this.pvJob.next().done ) this.pvJob = null; continue; }

			if ( ! this.job ) {

				if ( ! this.queue || ! this.queue.length ) return;
				// the nearest waiting chunk first (the queue filled in the order the terrain tiles came in, so at speed a
				// chunk behind the car could be built before the one it was driving onto)
				let bi = 0;
				if ( this.queue.length > 1 && this.cx !== undefined ) {

					let bd = Infinity;
					this.queue.forEach( ( q, i ) => { const d = q.alive && ! q.group ? this.turnOf( q ) : - 1; if ( d < bd ) { bd = d; bi = i; } } );

				}
				const c = this.queue.splice( bi, 1 )[ 0 ];
				c.waits = false;
				// left behind while it waited
				if ( c.alive && ! c.group && this.going && this.cx !== undefined && Math.max( Math.abs( c.kx - this.cx ), Math.abs( c.ky - this.cy ) ) > this.radius + 1 ) { this.chunks.delete( c.key ); this.far.set( c.key, c ); c.baked = null; c.bakeAsked = false; continue; }
				if ( c.alive && ! c.group ) { this.job = this.buildSteps( c, c.data ); this.jobC = c; this.jobT = performance.now(); }
				continue;

			}

			this.deadline = until; // the builder's loops hand the time back at this moment
			if ( this.job.next().done ) {

				this.job = null;
				this.took = ( this.took || 0 ) * 0.5 + ( performance.now() - this.jobT ) / 2000;
				// the slopes are known once the chunk is built (its cut raster shapes the ground): paved class on them goes again
				const c = this.jobC; this.jobC = null;
				if ( c && c.alive && c.gcls && c.gcTex && ! ( this.world.wantsClass && this.world.wantsClass( c.e0, c.n0 ) ) && this.slopeLawn( c.gcls, c.data, c ) ) c.gcTex.needsUpdate = true;

			}

		}

	}

	animate( dt ) {

		if ( this.propPools ) { this.propPools.flush(); if ( ( this._sw = ( this._sw || 0 ) + dt ) > 5 ) { this._sw = 0; this.propPools.sweep(); } }


		const budget = dt === 0 ? 1e9 : this.budget === undefined ? 3.5 : this.budget;
		if ( budget > 0 ) this.work( performance.now() + budget );

		if ( this.batch ) this.batch.tick();
		for ( const c of this.pvs ) if ( ! c.alive || ( c.group && c.group.parent && ! c.bq && wholly( c.group ) ) ) this.dropPreview( c );

		this.world.sinkStep( dt === 0 );

		this.t += dt;
		this.time.value += dt;
		const m = new THREE.Matrix4();
		for ( let k = this.falling.length - 1; k >= 0; k -- ) {

			const p = this.falling[ k ], f = p.fall;
			f.v += ( 2 + Math.sin( f.angle ) * 12 ) * dt;
			f.angle = Math.min( Math.PI / 2 - 0.04, f.angle + f.v * dt );
			p.mesh.setMatrixAt( p.slot, this.matrix( p, m ) );
			p.mesh.instanceMatrix.needsUpdate = true;
			if ( p.ad ) { p.ad.mesh.setMatrixAt( p.ad.slot, this.matrix( p, m ) ); p.ad.mesh.instanceMatrix.needsUpdate = true; }
			if ( p.type === 2 ) {

				const c = p.chunk;
				if ( c && c.lenses ) for ( const l of c.lenses ) { l.setMatrixAt( p.slot, this.lensMatrix( p, l.userData.y, m ) ); l.instanceMatrix.needsUpdate = true; }

			}

			if ( f.angle >= Math.PI / 2 - 0.04 ) this.falling.splice( k, 1 );

		}

		this.sigT = ( this.sigT || 0 ) - dt;
		if ( this.sigT <= 0 ) {

			this.sigT = 0.25;
			for ( const c of this.chunks.values() ) this.colorSignals( c );

		}

	}

	unload( key, c ) {

		c.alive = false;
		this.parked.drop( c );
		this.names.drop( c );
		this.chunks.delete( key ); this.far.delete( key ); this.dropPreview( c ); if ( this.batch ) this.batch.drop( c );
		if ( c.group ) {

			this.group.remove( c.group );
			this.world.defer( () => c.group.traverse( o => {

				if ( o.userData.water ) { o.material.alphaMap.dispose(); o.material.dispose(); return; }
				if ( o.isMesh && ! o.isInstancedMesh ) o.geometry.dispose();
				if ( o.isInstancedMesh ) o.dispose();

			} ) );

		}

		this.falling = this.falling.filter( p => ! c.props.includes( p ) );
		for ( const v of c.pviews || [] ) if ( v.view ) { v.view.release(); v.view = null; }
		c.pviews = [];
		if ( this._lc === c ) this._lc = null;
		if ( c.mask ) { this.world.setMask( key, null ); c.mask.dispose(); }
		if ( c.wallMat ) this.world.disposeLater( c.wallMat );
		if ( c.gcTex ) { this.world.setGroundClass( key, null ); c.gcTex.dispose(); }
		if ( c.adj || c.roadY ) this.world.resinkGround( c.e0 - ORIGIN_E - 5, - ( c.n0 - ORIGIN_N ) - 255, c.e0 - ORIGIN_E + 255, - ( c.n0 - ORIGIN_N ) + 5 );

	}

}

const Y = new THREE.Vector3( 0, 1, 0 ), ONE = new THREE.Vector3( 1, 1, 1 ), SC = new THREE.Vector3(), _pm = new THREE.Matrix4();
