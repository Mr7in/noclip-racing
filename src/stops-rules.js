// The railway's stops for the street builder, the world and the railway: where a platform lies and what a car stands on there. No scene, no mesh (src/place-rules.js); drawn by
// src/stops.js. Data: src/stops-data.json (scripts/rail/stops.py, OpenStreetMap). .claude/rules/places/railway.md, "The stops".
import DATA from './stops-data.json';
import { LINES, onLines } from './railway-rules.js';

export const TOP = 0.55, EDGE = 0.45, RAMP = 9, FALL = 1.45; // a platform's top over the rail head; the slope a wheel climbs at its edges; the ramp at each end, metres, and how far it comes down
export const STOPS = DATA.map( ( d, i ) => ( { ...d, i, p: d.p.map( ( [ line, a, b, side, i0, o, isl ] ) => ( { line, a, b, side, i: i0, o, isl } ) ) } ) );
const CELL = 200, GRID = new Map(), BY = new Map();
for ( const S of STOPS ) { for ( let u = Math.floor( ( S.x - S.r ) / CELL ); u <= Math.floor( ( S.x + S.r ) / CELL ); u ++ ) for ( let v = Math.floor( ( S.z - S.r ) / CELL ); v <= Math.floor( ( S.z + S.r ) / CELL ); v ++ ) { const k = u + ',' + v; if ( ! GRID.has( k ) ) GRID.set( k, [] ); GRID.get( k ).push( S ); } for ( const p of S.p ) { if ( ! BY.has( p.line ) ) BY.set( p.line, [] ); BY.get( p.line ).push( p ); } }
export const near = ( x, z ) => { const g = GRID.get( Math.floor( x / CELL ) + ',' + Math.floor( z / CELL ) ); return g && g.some( S => Math.abs( x - S.x ) < S.r && Math.abs( z - S.z ) < S.r ); };

// f( platform, metres along its line, metres out from the track on its side, the rail head's height ) for every platform within m of a point
function at( x, z, m, f ) {

	if ( ! LINES.length || ! near( x, z ) ) return;
	onLines( x, z, 11, ( L, i, t, o, y ) => { const Q = BY.get( L.id ); if ( ! Q ) return; const s = L.S[ i ] + ( L.S[ i + 1 ] - L.S[ i ] ) * t; for ( const p of Q ) { const q = o * p.side; if ( s > p.a - RAMP - m && s < p.b + RAMP + m && q > p.i - m && q < p.o + m ) f( p, s, q, y ); } } );

}
// what a car stands on: the slab, the ramps at its ends, a short slope at its edges
export function top( x, z ) {

	let h = null;
	at( x, z, EDGE, ( p, s, q, y ) => { const e = Math.max( p.i - q, q - p.o, 0 ) / EDGE, r = Math.max( p.a - s, s - p.b, 0 ) / RAMP; if ( r > 1 ) return; const v = y + TOP - Math.max( e * 0.85, r * FALL ); if ( h === null || v > h ) h = v; } );
	return h;

}
// which stop's platform is under a point: its number in STOPS, or -1
export function stopAt( x, z ) { if ( ! near( x, z ) || top( x, z ) === null ) return - 1; const S = GRID.get( Math.floor( x / CELL ) + ',' + Math.floor( z / CELL ) ).filter( S => Math.hypot( x - S.x, z - S.z ) < S.r + 20 ); return S.length ? S.reduce( ( a, b ) => Math.hypot( x - a.x, z - a.z ) < Math.hypot( x - b.x, z - b.z ) ? a : b ).i : - 1; }
// no tree, lamp, bench or fence of the map's on a platform or its ramps
export const clearAt = ( x, z ) => { let on = false; at( x, z, 1.2, () => { on = true; } ); return on; };
// is there a platform beside this place of a line on this side (the masts of the wires keep off it)
export const beside = ( id, s, side ) => { const Q = BY.get( id ); return !! Q && Q.some( p => p.side === side && s > p.a - RAMP - 6 && s < p.b + RAMP + 6 ); };
