// The figures on the stations' price boards: the chains' real prices, read once a day by the server (worker/fuel.js, GET /api/fuel).
// Until they are here, and wherever the server has none, the prices of 25 Dec 2026 stand. The small chains nobody publishes daily
// averages for (Terminal, Krooning, Jetoil, Premium 7) show the mean of the big four; Eesti Gaas's CNG is a fixed price.
let P = {
	'Circle K': { 95: 1.626, 98: 1.692, D: 1.899, LPG: 1.052 }, 'Neste': { 95: 1.626, 98: 1.688, D: 1.869 },
	'Alexela': { 95: 1.626, 98: 1.697, D: 1.921, LPG: 1.052 }, 'Olerex': { 95: 1.636, 98: 1.706, D: 1.867, LPG: 1.048 },
};
const FIXED = { CNG: 2.044 };

export const setPrices = p => { for ( const k in p || {} ) P = { ...P, [ k ]: { ...P[ k ], ...p[ k ] } }; };

// '1.626' for a chain (any case) and a fuel of its board
export function priceOf( chain, fuel ) {

	const k = Object.keys( P ).find( n => n.toLowerCase() === String( chain ).toLowerCase() );
	let v = k && P[ k ][ fuel ];
	if ( ! v ) { const a = Object.values( P ).map( o => o[ fuel ] ).filter( Boolean ); v = a.length ? a.reduce( ( s, x ) => s + x, 0 ) / a.length : FIXED[ fuel ]; }
	return v ? v.toFixed( 3 ) : '-.---';

}

// asked for once, when the first station is about to be built; a board is painted once, so the build waits for it, 3 s at the most
let asked = null;
export const pricesReady = () => asked ||= fetch( '/api/fuel', { signal: AbortSignal.timeout( 3000 ) } ).then( r => r.ok ? r.json() : null ).then( j => { if ( j ) setPrices( j.p ); } ).catch( () => {} );
