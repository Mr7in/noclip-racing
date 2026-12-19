import DATA from './charge-data.json';

// Tallinn's EV charging stations (Martin, 19 Dec 2026; .claude/rules/charging.md): src/charge-data.json comes from
// scripts/charge/charge.py, the stations OpenStreetMap has out in the open inside the game's area, under the brand they
// carry today, each with the stalls it serves. An electric car (spec.ev) charges in any of those stalls.
// The order of BRANDS is the data's brand number and part of the keys: add at the end only.
export const BRANDS = [ 'Enefit', 'Alexela', 'eTerminal', 'Eleport', 'Elektrum Drive', 'Ignitis ON', 'LIFF', 'VOOL', 'Lidl', 'Circle K', 'Neste', 'EuroPark', 'Allego', 'Elinta Charge', 'Cloudics' ];

export const CHARGERS = DATA.map( d => {

	const n = d.s.length, x = d.s.reduce( ( a, p ) => a + p[ 0 ], 0 ) / n, z = d.s.reduce( ( a, p ) => a + p[ 1 ], 0 ) / n;
	return { k: d.k, brand: BRANDS[ d.b ], kw: d.kw, x, z, ux: d.u[ 0 ], uz: d.u[ 1 ], w: d.w, d: d.d, own: ! d.r, s: d.s, r: Math.max( ...d.s.map( p => Math.hypot( p[ 0 ] - x, p[ 1 ] - z ) ) ) + 4 };

} );
export const BRAND_TOTAL = {};
for ( const c of CHARGERS ) BRAND_TOTAL[ c.brand ] = ( BRAND_TOTAL[ c.brand ] || 0 ) + 1;

// seconds from empty to full at a plug of so many kW: a 22 kW post 20 s, 50 kW 12 s, 150 kW 6 s, 300 kW and up 4 s (game time)
export const chargeSecs = kw => Math.max( 4, Math.min( 20, 20 * Math.pow( 22 / kw, 0.6 ) ) );

const inStall = ( c, p, x, z, m ) => { const dx = x - p[ 0 ], dz = z - p[ 1 ]; return Math.abs( dx * c.ux + dz * c.uz ) < c.d / 2 + m && Math.abs( dz * c.ux - dx * c.uz ) < c.w / 2 + m * 0.4; };
// the station in one of whose stalls the point lies (a metre and a half of slack along it: the cable reaches), or null
export function chargerAt( x, z ) {

	for ( const c of CHARGERS ) if ( Math.abs( c.x - x ) < c.r && Math.abs( c.z - z ) < c.r && c.s.some( p => inStall( c, p, x, z, 1.5 ) ) ) return c;
	return null;

}

// no parked car in a charging stall (parked.js keepOut): it is kept for the player
const GRID = new Map(), G = 64, gk = ( x, z ) => Math.floor( x / G ) * 4096 + Math.floor( z / G );
for ( const c of CHARGERS ) for ( const p of c.s ) for ( const i of [ - 1, 0, 1 ] ) for ( const j of [ - 1, 0, 1 ] ) { const k = gk( p[ 0 ] + i * 4, p[ 1 ] + j * 4 ), l = GRID.get( k ) || GRID.set( k, [] ).get( k ); if ( ! l.some( q => q[ 1 ] === p ) ) l.push( [ c, p ] ); }
export const chargeKeepOut = ( x, z ) => { const l = GRID.get( gk( x, z ) ); return !! l && l.some( ( [ c, p ] ) => inStall( c, p, x, z, 1.2 ) ); };

export function nearestCharger( x, z ) {

	let best = null, bd = 1e9;
	for ( const c of CHARGERS ) { const d = Math.hypot( c.x - x, c.z - z ); if ( d < bd ) { bd = d; best = c; } }
	return { s: best, d: bd };

}
