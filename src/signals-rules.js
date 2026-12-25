// signals.js's rule for the street builder (no scene, no mesh): inside a junction that is built from photos (src/signals-data.json) the map's own
// guessed light poles (roads.js, prop 2) are left out. `r` is the junction's reach in metres; `not` = boxes inside it that keep the map's poles.
import DATA from './signals-data.json' with { type: 'json' };
import OWN from './signals-own.json' with { type: 'json' }; // the rest of the city (scripts/signals/city.py): `c` circles, `stay` the map's poles in them no photo replaces
export const JUNCTIONS = Object.entries( DATA ).map( ( [ name, j ] ) => ( { name, ...j } ) );
export const ownSignal = ( x, z ) => JUNCTIONS.some( j => Math.hypot( x - j.c[ 0 ], z - j.c[ 1 ] ) < j.r )
	|| OWN.c.some( c => Math.hypot( x - c[ 0 ], z - c[ 1 ] ) < c[ 2 ] ) && ! OWN.stay.some( s => Math.abs( x - s[ 0 ] ) < 0.8 && Math.abs( z - s[ 1 ] ) < 0.8 );

// the lights' plan: `stages` = [ [ groups that are green together ], seconds ]. A group is green in one stage only, so two groups that are not named
// in one stage are never green at the same time. -> { group: [ start, end ] } as parts of the cycle
export const CYCLE = 90;
export function phases( j ) {

	const all = j.stages.reduce( ( s, a ) => s + a[ 1 ], 0 ), P = {}; let t = 0;
	for ( const [ groups, sec ] of j.stages ) { for ( const g of groups ) P[ g ] = P[ g ] ? [ P[ g ][ 0 ], ( t + sec ) / all ] : [ t / all, ( t + sec ) / all ]; t += sec; }
	return P;

}
