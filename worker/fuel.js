// The fuel chains' real prices for the price boards of the stations (GET /api/fuel, src/fuel-prices.js).
//
// Source: https://xydata.ee/kutus/, one public page with the average posted price of Circle K, Neste, Alexela and Olerex, dated by the day
// (robots.txt allows it; the page says nothing about reuse). It is read once a day by the cron, one request, under our own name. Looked at and
// left out (25 Dec 2026): kütusehind.ee and kyts.ee (their terms forbid automated reading; prices typed in by drivers), fuelest.ee (typed in by
// drivers, its data answers 401 to anyone but its own page), tanklad.ee (its API is closed in robots.txt and its 95 was 30 cents off).
// A page that cannot be read or reads oddly changes nothing: the last good prices stay.
const SOURCE = 'https://xydata.ee/kutus/', DAY = 86400000, RETRY = 6 * 3600000;
const CHAINS = { 'circle-k': 'Circle K', neste: 'Neste', alexela: 'Alexela', olerex: 'Olerex' };
const COLS = [ [ /diis/i, 'D' ], [ /95/, '95' ], [ /98/, '98' ], [ /lpg/i, 'LPG' ] ];

// the page's table -> { day: '2026-12-25', p: { 'Circle K': { 95, 98, D, LPG }, ... } }, or null when it is not what it should be
export function parsePrices( html ) {

	for ( const [ tab ] of html.matchAll( /<table[\s\S]*?<\/table>/g ) ) {

		const cols = [ ...tab.matchAll( /<th[^>]*>([\s\S]*?)<\/th>/g ) ].map( m => ( COLS.find( c => c[ 0 ].test( m[ 1 ] ) ) || [] )[ 1 ] );
		if ( ! cols.includes( '95' ) || ! cols.includes( 'D' ) ) continue;
		const p = {};
		for ( const [ , row ] of tab.matchAll( /<tr[^>]*>([\s\S]*?)<\/tr>/g ) ) {

			const k = ( row.match( /href="\/kutus\/([a-z-]+)"/ ) || [] )[ 1 ], name = CHAINS[ k ];
			if ( ! name ) continue;
			const o = p[ name ] = {};
			[ ...row.matchAll( /<td[^>]*>([\s\S]*?)<\/td>/g ) ].forEach( ( m, i ) => { const v = m[ 1 ].match( />\s*(\d[.,]\d{3})\s*€/ ); if ( cols[ i ] && v ) o[ cols[ i ] ] = + v[ 1 ].replace( ',', '.' ); } );

		}

		const ok = Object.values( CHAINS ).every( n => p[ n ] && p[ n ][ 95 ] && p[ n ].D ) && Object.values( p ).every( o => Object.entries( o ).every( ( [ f, v ] ) => f === 'LPG' ? v > 0.4 && v < 2.5 : v > 0.9 && v < 4 ) );
		if ( ! ok ) return null;
		const d = html.match( /uuendatud:\s*(?:<[^>]+>\s*)*(\d\d)\.(\d\d)\.(\d{4})/ );
		return { day: d ? `${d[ 3 ]}-${d[ 2 ]}-${d[ 1 ]}` : null, p };

	}

	return null;

}

// migrations/0024_fuel_prices.sql: one row (id 1); `tried` is the last attempt, `at` the last good reading
const row = env => env.DB.prepare( 'select j, at, tried from fuel_prices where id = 1' ).first();

// read the page now; one attempt in `wait` ms however many ask at once
export async function refreshFuel( env, wait = RETRY ) {

	const now = Date.now();
	const claim = await env.DB.prepare( 'update fuel_prices set tried = ?1 where id = 1 and tried <= ?2' ).bind( now, now - wait ).run();
	if ( ! claim.meta.changes ) return false;
	try {

		const r = await fetch( SOURCE, { headers: { 'User-Agent': 'TallinnRacing/1.0 (+https://tallinn.racing)', Accept: 'text/html' }, signal: AbortSignal.timeout( 15000 ) } );
		const got = r.ok ? parsePrices( await r.text() ) : null;
		if ( ! got ) { console.error( 'fuel prices: nothing read', r.status ); return false; }
		await env.DB.prepare( 'update fuel_prices set j = ?1, at = ?2 where id = 1' ).bind( JSON.stringify( got ), now ).run();
		return true;

	} catch ( e ) { console.error( 'fuel prices', String( e ) ); return false; }

}

// { day, p, at }: the stored prices. Nothing stored yet: read them for this first asker; a missed day is caught up behind the answer.
export async function fuelPrices( env, ctx ) {

	let r = await row( env );
	if ( r && ! r.j && await refreshFuel( env ) ) r = await row( env );
	else if ( r && r.j && Date.now() - r.at > DAY * 1.1 ) ctx.waitUntil( refreshFuel( env ) );
	return r && r.j ? { ...JSON.parse( r.j ), at: r.at } : { day: null, p: {}, at: 0 };

}
