import DATA from './dealers-data.json' with { type: 'json' }; // (Node reads this file too: badges.js in the tests)

// The brands' collection (Martin, 26 Dec 2026: "kui oled käinud kõikide Toyota keskuste juures, siis unlockib mingisuguse ägeda Toyota ... mingi selline loogika panna margi esindustele").
// 25 dealers' houses (scripts/landmarks/dealers.py). Slow down before a house's door and it is visited; every house of a brand visited opens that brand's car (GIFTS) or gives XP.
// A car here has its old way too (badges, XP levels): this is a second road to it. No DOM in this file: scripts/dealers-test.mjs reads it. Notes: .claude/rules/places/dealers.md
export const PLACES = Object.entries( DATA.places ).map( ( [ k, p ] ) => ( { k, n: p.name, addr: p.addr, brands: p.brands, x: p.at[ 0 ], z: p.at[ 1 ] } ) );
export const BRANDS = {};
for ( const p of PLACES ) for ( const b of p.brands ) ( BRANDS[ b ] ||= [] ).push( p.k );
export const GIFTS = { TOYOTA: 'celica', BMW: 'm3e36', VOLKSWAGEN: 'golf2', 'ŠKODA': 'fabia', HYUNDAI: 'i20' };
export const CHINA = [ 'BYD', 'GWM', 'OMODA', 'JAECOO', 'MAXUS' ]; // a set of their own: every house that sells one
export const CHINA_KEYS = [ ...new Set( CHINA.flatMap( b => BRANDS[ b ] ) ) ];
export const XP = { visit: 100, brand: 250, china: 1000, all: 2500 }, R = 14, SLOW = 5; // metres from the point before the door, m/s

let seen = new Set();
export const setDealers = s => { seen = s; };
export const visited = () => seen.size;
const n = ks => ks.reduce( ( a, k ) => a + seen.has( k ), 0 );
export const brandCount = b => [ n( BRANDS[ b ] ), BRANDS[ b ].length ];
export const chinaCount = () => [ n( CHINA_KEYS ), CHINA_KEYS.length ];
export const brandDone = b => n( BRANDS[ b ] ) === BRANDS[ b ].length;
export const dealerBrand = car => Object.keys( GIFTS ).find( b => GIFTS[ b ] === car ) || null;
export const dealerGift = car => { const b = dealerBrand( car ); return !! b && brandDone( b ); };

// one visit: what it brings. null when the house was already visited
export function visit( k ) {

	if ( seen.has( k ) ) return null;
	const p = PLACES.find( q => q.k === k ), c0 = chinaCount();
	seen.add( k );
	const done = p.brands.filter( brandDone ), c1 = chinaCount();
	return { p, done, cars: done.map( b => GIFTS[ b ] ).filter( Boolean ), china: c0[ 0 ] < c0[ 1 ] && c1[ 0 ] === c1[ 1 ], all: seen.size === PLACES.length, n: seen.size,
		xp: XP.visit + done.filter( b => ! GIFTS[ b ] ).length * XP.brand + ( c0[ 0 ] < c0[ 1 ] && c1[ 0 ] === c1[ 1 ] ? XP.china : 0 ) + ( seen.size === PLACES.length ? XP.all : 0 ) };

}
export const at = ( x, z, v ) => v > SLOW ? null : PLACES.find( p => ! seen.has( p.k ) && Math.hypot( p.x - x, p.z - z ) < R ) || null;
