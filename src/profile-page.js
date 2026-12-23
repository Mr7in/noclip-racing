// A player's page (Martin, 23 Dec 2026: "more flex, a profile page, not only leaderboards"): emblem, name, level and title, the
// favourite car, the driving numbers, records, garage, mischief and collections. main.js openPlayer puts the board places under it.
//   playerPage( box, P, c )   P: GET /api/player; c: what main.js hands in
// Someone who has not saved to the account since 19 Dec 2026 has no P.stats: what is not known is left out, never drawn as 0.
import { t, getLang } from './i18n.js';
import { xpFor, levelOf, levelFrac, titleOf, MAX_LEVEL } from './xp.js';
import { ACH_BY } from './achieve-list.js';
import { achBadge, achName } from './achieve-page.js';

const el = ( tag, cls, text ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( text !== undefined && text !== null ) e.textContent = text; return e; };
const num = ( n, d = 0 ) => Number( n ).toLocaleString( getLang() === 'en' ? 'en-GB' : 'et-EE', { maximumFractionDigits: d } );
const bar = f => { const b = el( 'span', 'ui-bar' ), i = el( 'i' ); i.style.width = ( Math.max( 0, Math.min( 1, f ) ) * 100 ).toFixed( 1 ) + '%'; b.append( i ); return b; };
const MONTHS = [ 'jaanuar', 'veebruar', 'märts', 'aprill', 'mai', 'juuni', 'juuli', 'august', 'september', 'oktoober', 'november', 'detsember' ];

// what is counted for fun (worker PROFILE_COUNTS): the biggest six are shown
const DEEDS = [ [ 'smash', 'Asju lõhutud' ], [ 'tree', 'Puid rammitud' ], [ 'parked', 'Pargitud autosid mõlgitud' ], [ 'house', 'Maju proovitud' ], [ 'shelter', 'Ootekodasid lammutatud' ], [ 'sink', 'Autosid uputatud' ], [ 'roof', 'Katusele jäädud' ], [ 'roll', 'Tünne keeratud' ], [ 'cam', 'Kiiruskaameraid välgatanud' ] ];
// the boards that are a record of driving, not of one track
const RECORDS = [ 'speed', 'jump.dist', 'jump.air', 'drift', 'bk.seeria' ];

export function playerPage( box, P, c ) {

	const S = P.stats, page = el( 'div', 'pp' ), rows = new Map( P.rows.map( r => [ r.board, r ] ) ), L = levelOf( P.xp ), A = P.ach;
	const known = id => id && c.specOf( id );
	const cars = S ? S.cars.filter( q => known( q[ 0 ] ) ) : [];
	box.append( page );

	// ---------- the head ----------
	const head = el( 'div', 'pp-hero' ), ghost = el( 'span', 'pp-ghost' ), av = el( c.mine ? 'button' : 'span', 'pp-av' + ( c.mine ? ' nav' : '' ) ), who = el( 'div', 'pp-who' );
	ghost.innerHTML = c.avatar; ghost.setAttribute( 'aria-hidden', 'true' ); av.innerHTML = c.avatar;
	if ( c.mine ) { av.setAttribute( 'aria-label', t( 'Muuda embleemi' ) ); av.append( el( 'span', 'ed', t( 'Muuda' ) ) ); av.onclick = c.editEmblem; }
	const T = A && ACH_BY.get( A.title ), lv = el( 'div', 'pp-lv' ), xb = el( 'div', 'pp-xp' );
	lv.append( el( 'b', '', `${t( 'Level' )} ${L}` ), el( 'span', '', T ? achName( T ) : t( titleOf( L ) ) ) );
	xb.append( bar( levelFrac( P.xp ) ), el( 'small', '', L < MAX_LEVEL ? `${num( P.xp )} / ${num( xpFor( L + 1 ) )} XP` : `${num( P.xp )} XP` ) );
	who.append( el( 'h2', '', P.username ), lv, xb );
	const m = /^(\d{4})-(\d\d)$/.exec( P.since || '' );
	if ( m ) who.append( el( 'small', 'pp-since', `${t( 'Rajal alates' )}: ${t( MONTHS[ m[ 2 ] - 1 ] )} ${m[ 1 ]}` ) );
	head.append( ghost, av, who );
	const fav = cars[ 0 ] ? cars[ 0 ][ 0 ] : ( P.rows.find( r => known( r.car ) ) || {} ).car;
	if ( fav ) {

		const f = el( 'div', 'pp-fav' ), img = el( 'img' ), tx = el( 'div' );
		img.src = `./cars/${fav}.webp`; img.alt = '';
		tx.append( el( 'span', 'ui-label', t( cars[ 0 ] ? 'Lemmikauto' : 'Rekordiauto' ) ), el( 'b', '', c.carName( fav ) ) );
		if ( cars[ 0 ] ) tx.append( el( 'small', '', num( cars[ 0 ][ 1 ] ) + ' km' ) );
		f.append( img, tx ); head.append( f );

	}

	page.append( head );

	// ---------- the numbers ----------
	const nums = el( 'div', 'pp-nums' ), n = ( v, k, cls ) => { const d = el( 'div', cls ); d.append( el( 'b', '', v ), el( 'span', 'ui-label', k ) ); nums.append( d ); };
	if ( P.overall ) n( P.overall.rank + '.', t( 'Üldarvestus' ), P.overall.rank <= 3 ? 'p' + P.overall.rank : '' );
	n( num( P.rows.filter( r => r.rank === 1 ).length ), t( 'Esikohta' ) );
	n( num( P.rows.filter( r => r.rank <= 3 ).length ), t( 'Kohta esikolmikus' ) );
	if ( S && S.km ) n( num( Math.floor( S.km ) ) + ' km', t( 'Sõidetud' ) );
	if ( S && S.ms ) { const q = Math.floor( S.ms / 60000 ); n( q >= 60 ? num( Math.floor( q / 60 ) ) + ' h' + ( q % 60 ? ` ${q % 60} min` : '' ) : q + ' min', t( 'Mänguaeg' ) ); }
	if ( S && S.races ) n( num( S.races ), t( 'Võistlust' ) );
	page.append( nums );
	if ( c.badges ) page.append( c.badges );

	// ---------- the cards ----------
	const grid = el( 'div', 'pp-grid' ), card = ( name, cls = '' ) => { const k = el( 'section', 'pp-card ' + cls ); k.append( el( 'h3', 'pp-h', name ) ); return k; };
	const line = ( into, name, value, rank, fn ) => {

		const r = el( fn ? 'button' : 'div', 'pp-l' + ( fn ? ' nav' : '' ) );
		r.append( el( 'span', '', name ) );
		if ( rank ) r.append( el( 'i', rank <= 3 ? 'p' + rank : '', rank + '.' ) );
		r.append( el( 'b', '', value ) ); if ( fn ) r.onclick = fn; into.append( r );

	};

	{

		const k = card( t( 'Rekordid' ) );
		if ( S && S.c.vmax ) line( k, t( 'Tippkiirus' ), num( S.c.vmax ) + ' km/h' );
		for ( const id of RECORDS ) { const r = rows.get( id ); if ( r ) { const I = c.boardInfo( id ); line( k, I.name, I.fmt( r.v ), r.rank, () => c.openBoard( id ) ); } }
		if ( S && S.streak >= 0.1 && ! rows.has( 'bk.seeria' ) ) line( k, t( 'Pikim puhas seeria' ), num( S.streak, 1 ) + ' km' );
		if ( k.children.length > 1 ) grid.append( k );

	}

	if ( cars.length ) {

		const k = card( t( 'Enim sõidetud autod' ) );
		for ( const [ id, km ] of cars ) {

			const r = el( 'div', 'pp-car' ), img = el( 'img' ), tx = el( 'div' ), top = el( 'div', 'r1' );
			img.src = `./cars/${id}.webp`; img.alt = ''; img.loading = 'lazy';
			top.append( el( 'span', '', c.carName( id ) ), el( 'b', '', num( km ) + ' km' ) ); tx.append( top, bar( km / cars[ 0 ][ 1 ] ) );
			r.append( img, tx ); k.append( r );

		}

		grid.append( k );

	}

	if ( S ) {

		const k = card( t( 'Paturegister' ) );
		for ( const [ key, name ] of DEEDS.filter( q => S.c[ q[ 0 ] ] >= 1 ).sort( ( a, b ) => S.c[ b[ 0 ] ] - S.c[ a[ 0 ] ] ).slice( 0, 6 ) ) line( k, t( name ), num( S.c[ key ] ) );
		if ( k.children.length > 1 ) grid.append( k );

	}

	{

		const k = card( t( 'Kogu' ) ), got = ( name, have, all ) => { if ( ! all ) return; const r = el( 'div', 'pp-got' ), top = el( 'div', 'r1' ); top.append( el( 'span', '', name ), el( 'b', '', `${num( Math.min( have, all ) )} / ${num( all )}` ) ); r.append( top, bar( have / all ) ); k.append( r ); };
		if ( A ) {

			got( t( 'Saavutused' ), A.gold + A.silver + A.bronze, ACH_BY.size );
			const md = el( 'div', 'pp-medals' );
			for ( const [ v, i, name ] of [ [ A.gold, 1, 'kulda' ], [ A.silver, 2, 'hõbedat' ], [ A.bronze, 3, 'pronksi' ] ] ) { const s = el( 'span', 'p' + i ); s.append( el( 'b', '', num( v ) ), document.createTextNode( ' ' + t( name ) ) ); md.append( s ); }
			k.append( md );
			if ( A.pins.length ) { const pins = el( 'div', 'pp-pins' ); for ( const [ q, tier ] of A.pins ) { const a = ACH_BY.get( q ); if ( ! a ) continue; const d = el( 'div' ); d.append( achBadge( q, tier ), el( 'small', '', achName( a ) ) ); pins.append( d ); } k.append( pins ); }

		}

		got( t( 'Vaatekohad' ), P.found.views, c.viewsAll );
		got( t( 'Tallinna märgid' ), P.found.tokens, c.tokensAll );
		if ( S ) got( t( 'Linnaosad' ), S.dist, c.distAll );
		if ( S && S.orders ) line( k, t( 'Polti tellimusi viidud' ), num( S.orders ) );
		grid.append( k );

	}

	page.append( grid );

}
