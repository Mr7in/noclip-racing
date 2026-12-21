// Car classes and the performance index (Martin, 20 Dec 2026): see .claude/rules/classes.md. No three.js in here: the worker uses it too.
import { STOCK_PI } from './pi-data.js';

// [ letter, the lowest index in it ], slowest first
export const CLASSES = [ [ 'D', 0 ], [ 'C', 650 ], [ 'B', 800 ], [ 'A', 1000 ], [ 'S', 1200 ], [ 'R', 1450 ] ];
export const PI_MIN = 500;
export const stockPi = car => ( Object.hasOwn( STOCK_PI, car ) ? STOCK_PI[ car ] : 0 );
export const classOf = pi => { let c = CLASSES[ 0 ][ 0 ]; for ( const [ l, lo ] of CLASSES ) if ( pi >= lo ) c = l; return c; };
// a class's range: [ lowest index, the next class's lowest (Infinity for R) ], or null
export const classRange = l => { const i = CLASSES.findIndex( c => c[ 0 ] === l ); return i < 0 ? null : [ CLASSES[ i ][ 1 ], i + 1 < CLASSES.length ? CLASSES[ i + 1 ][ 1 ] : Infinity ]; };

// the badge: the class letter on its colour, the index beside it. pi: the index a result was driven with (tuned cars later);
// without it the car's factory one. null for something that is no car (Kaardipatrull's rows).
export function piBadge( car, pi, classOnly = false ) { // classOnly: the letter alone (live name tags, Martin 21 Dec 2026)

	const n = pi || stockPi( car );
	if ( ! n ) return null;
	const e = document.createElement( 'span' ), l = classOf( n );
	e.className = 'pi pi-' + l; e.setAttribute( 'aria-label', `${l} ${n}` );
	const a = document.createElement( 'strong' ), b = document.createElement( 'var' );
	a.textContent = l; b.textContent = n;
	if ( classOnly ) { e.classList.add( 'solo' ); e.append( a ); } else e.append( a, b );
	return e;

}
