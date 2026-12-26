// The parts of the main menu that show where the player stands (Dec 2026 menu overhaul):
//   home()     Avaleht: the tiles under the big button (next XP car, next badge car, your rival, a track not driven yet)
//   career()   Karjäär: level and title, the cars still to come, collections, records
//   results    the screen after a sprint, or when a circuit session ends: time, place, XP, the way to the next car
// main.js hands in what it owns (c); this file only builds markup from the design system's classes (src/ui.css).

import { visited as dealersVisited, PLACES as DEALERS } from './dealers.js';
import { piBadge } from './pi.js';
import { t } from './i18n.js';
import { XP, xpFor, levelOf, levelFrac, titleOf, TITLES, MAX_LEVEL } from './xp.js';
import { UNLOCKS, XP_UNLOCKS, needFor, POLT_CARS, TOWNS } from './badges.js';
import { avatarSVG, avatarOf } from './avatar.js';
import { poltLogo } from './courier.js';
import { CLASSES, needleAt, titleOfClass } from './boonus.js';

const el = ( tag, cls, text ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( text !== undefined && text !== null ) e.textContent = text; return e; };
const num = n => Math.round( n ).toLocaleString( 'et-EE' );
const secs = ( s, sign ) => ( sign ? ( s < 0 ? '−' : '+' ) : '' ) + Math.abs( s ).toFixed( 2 ).replace( '.', ',' ) + ' s';
const today = () => { const d = new Date(); return d.getFullYear() + '-' + ( d.getMonth() + 1 ) + '-' + d.getDate(); };
const bar = ( frac, cls = '' ) => { const b = el( 'span', 'ui-bar ' + cls ), i = el( 'i' ); i.style.width = Math.max( 0, Math.min( 100, frac * 100 ) ).toFixed( 1 ) + '%'; b.append( i ); return b; };
const TIMED = id => ! /^(jump\.|drift$|zone\.|speed$)/.test( id );

export function initHub( c ) {

	const { $, game, xp, account } = c;
	const carImg = id => `./cars/${id}.webp`;
	const nextXpCar = lv => XP_UNLOCKS.find( u => u.lv > lv && c.specOf( u.id ) ) || null;
	const nextBadgeCar = () => { const n = c.tokensFound(), all = c.tokensAll(); return UNLOCKS.find( u => n < needFor( u.id, all ) && c.specOf( u.id ) ) || null; };

	// where a leaderboard id lives in the races screen
	const eventOf = id => {

		const d = game.data;
		if ( ! d ) return null;
		const base = id.endsWith( '.r' ) ? id.slice( 0, - 2 ) : id;
		const ti = d.tracks.findIndex( T => T.id === base );
		if ( ti >= 0 ) return [ 'circuit', ti ];
		const si = d.sprints.findIndex( ( q, i ) => ( q.id || 'sprint.' + i ) === id );
		return si >= 0 ? [ 'sprint', si ] : null;

	};

	// the column on the right of Avaleht (v2 menu, 11 Dec 2026): the car you drive and how it is set up, where your career stands
	function side() {

		const box = $( 'hub-side' );
		if ( ! box ) return;
		box.innerHTML = '';
		const id = c.carId(), sp = c.specOf( id ), L = xp.level;
		const DRV = { awd: '4WD', fwd: 'FWD', rwd: 'RWD' };
		const car = el( 'button', 'ui-tile hs-car nav' ), top = el( 'div', 'hs-top' );
		top.append( el( 'span', 'ui-label focus', t( 'Sinu auto' ) ), el( 'span', 'mono collect', `${sp.hp} ${t( 'hj' )} | ${DRV[ sp.drive ] || ''}` ) );
		const go = el( 'span', 'hs-act' ); go.append( el( 'span', '', t( 'Kohanda garaažis' ) ), el( 'i', '', '›' ) );
		car.append( top, el( 'h4', '', sp.name ), el( 'small', '', c.setupLine ? c.setupLine() : '' ), go );
		car.onclick = () => c.showView( 'garage' );
		const rank = el( 'button', 'ui-tile hs-rank nav' ), rt = el( 'div', 'hs-top' );
		rt.append( el( 'span', 'ui-label collect', t( 'Karjäär' ) ), el( 'span', 'mono', num( xp.total ) + ' XP' ) );
		rank.append( rt, el( 'h4', '', `${t( 'Level' )} ${L} | ${t( titleOf( L ) )}` ), bar( levelFrac( xp.total ), 'collect' ),
			el( 'small', '', L < MAX_LEVEL ? t( 'Level %l: veel %n XP' ).replace( '%n', num( xpFor( L + 1 ) - xp.total ) ).replace( '%l', L + 1 ) : t( 'Kõrgeim level' ) ) );
		rank.onclick = () => c.showView( 'career' );
		box.append( car, rank );

	}

	// ---------- Avaleht ----------
	let homeGen = 0;
	function tile( label, onclick ) {

		const b = el( onclick ? 'button' : 'div', 'ui-tile' + ( onclick ? ' nav' : '' ) );
		b.append( el( 'span', 'ui-label', label ) );
		if ( onclick ) b.onclick = onclick;
		return b;

	}

	function home() {

		const gen = ++ homeGen, box = $( 'hub-tiles' );
		box.innerHTML = '';
		$( 'go-b' ).textContent = t( c.store.get( 'played', false ) ? 'Jätka sõitu' : 'Sõida' );
		const done = xp.day === today();
		$( 'hub-daily' ).classList.toggle( 'done', done );
		$( 'hd-txt' ).textContent = t( done ? 'Tänane esimene kilomeeter on sõidetud' : 'Sõida täna esimene kilomeeter' );
		$( 'hd-xp' ).textContent = done ? t( 'Käes' ) : `+${XP.daily} XP`;

		side();

		// 0. the daily drive (career.js): one sprint and one car for everyone today, three tries; Thursday evening's meet
		const cr = c.career && c.career(), DD = cr && cr.dailyOf();
		if ( DD ) {

			const b = tile( `${t( 'Päeva sõit' )} | ${DD.left} / 3 ${t( 'katset' )}`, DD.left ? () => c.startDaily() : () => c.showView( 'boards' ) );
			const img = el( 'img' ); img.src = carImg( DD.car ); img.alt = '';
			b.append( img, el( 'h4', '', DD.S.name ), el( 'small', '', `${c.specOf( DD.car ).name} | ${DD.best ? t( 'parim' ) + ' ' + c.fmtTime( DD.best ) : DD.left ? t( 'Kõigil sama rada ja auto' ) + ' | +150 XP' : t( 'Homme uus rada' )}` ) );
			box.append( b );

		}

		if ( cr && cr.meetOn() ) { const b = tile( t( 'Neljapäeva kokkutulek' ) ); b.append( el( 'h4', 'lg', t( 'Ülemiste parklas topelt XP' ) ), el( 'small', '', t( 'Igal neljapäeval kell 18 kuni 23' ) ) ); box.append( b ); }

		// 1. the next car that opens with XP
		const nx = nextXpCar( xp.level );
		if ( nx ) {

			const need = xpFor( nx.lv ), left = Math.max( 0, need - xp.total ), b = tile( `${t( 'Järgmine auto' )} | ${t( 'level' )} ${nx.lv}`, () => c.peekCar( nx.id ) );
			const img = el( 'img' ); img.src = carImg( nx.id ); img.alt = '';
			b.append( img, el( 'h4', '', c.specOf( nx.id ).name ), bar( xp.total / need ), el( 'small', '', t( 'Veel %n XP, umbes %m minutit sõitu' ).replace( '%n', num( left ) ).replace( '%m', Math.max( 5, Math.ceil( left / 50 / 5 ) * 5 ) ) ) );
			box.append( b );

		} else { const b = tile( t( 'XP autod' ), () => c.showView( 'career' ) ); b.append( el( 'h4', 'lg', t( 'Kõik XP autod on avatud' ) ), el( 'div', 'sp' ), el( 'small', '', `${t( 'Level' )} ${xp.level} | ${t( titleOf( xp.level ) )}` ) ); box.append( b ); }

		// v4 (prototype "Avaleht", 14 Dec 2026): Polt's challenge of the day, one click to its page
		if ( cr && cr.poltInfo ) {

			try {

				const I = cr.poltInfo(), b = tile( `${t( 'Polti väljakutse' )} | +${I.day.xp} XP`, () => c.showView( 'modes', { race: 'polt' } ) ), lg = el( 'span', 'h-polt' );
				lg.innerHTML = poltLogo( 'lg' ); b.classList.add( 'h-poltt' );
				b.append( lg, el( 'h4', '', I.day.text ), bar( I.day.goal ? I.day.p / I.day.goal : 0 ), el( 'small', '', I.day.done ? t( 'Tehtud' ) : `${I.day.p} / ${I.day.goal}` ) );
				box.append( b );

			} catch { /* no Polt data yet */ }

		}

		// 2. the next car that opens with TLN badges
		const nF = c.tokensFound(), nAll = c.tokensAll(), nb = nextBadgeCar();
		if ( nb ) {

			const need = needFor( nb.id, nAll ), b = tile( `${t( 'Tallinna märgid' )} | ${nF} / ${nAll}`, () => c.peekCar( nb.id ) ); b.classList.add( 'h-badge' );
			const img = el( 'img' ); img.src = carImg( nb.id ); img.alt = '';
			b.append( img, el( 'h4', '', `${c.specOf( nb.id ).name} | ${need} ${t( 'märki' )}` ), bar( nF / need, 'collect' ), el( 'small', '', t( 'Veel %n märki. Minikaart näitab neid 300 m pealt.' ).replace( '%n', need - nF ) ) );
			box.append( b );

		} else { const b = tile( t( 'Tallinna märgid' ), () => c.showView( 'career' ) ); b.append( el( 'h4', 'lg', `${nF} / ${nAll}` ), bar( nAll ? nF / nAll : 0, 'collect' ), el( 'div', 'sp' ), el( 'small', '', t( 'Kõik märgiautod on avatud' ) ) ); box.append( b ); }

		// 3. your rival: the player right above you on the board where you stand highest
		const rv = tile( t( 'Sinu rivaal' ), () => c.showView( 'boards' ) );
		rv.append( el( 'h4', 'lg', '…' ) );
		box.append( rv );
		rival( rv, gen );

		// 4. a track you have not driven yet (the daily drive takes its place when there is one)
		const d = game.data;
		if ( d && ! DD ) {

			let ti = d.tracks.findIndex( T => ! game.best( T.id ) && ! game.best( T.id + '.r' ) ), fresh = ti >= 0;
			if ( ti < 0 ) ti = Math.floor( Math.random() * d.tracks.length );
			const T = d.tracks[ ti ];
			if ( T ) {

				const b = tile( t( fresh ? 'Proovimata' : 'Sõida uuesti' ), () => c.openEvent( 'circuit', ti ) );
				const map = el( 'div', 'map' ); map.innerHTML = c.pathThumb( T.pts );
				const best = game.best( T.id );
				b.append( el( 'h4', 'lg', t( T.name ) ), map, el( 'small', '', `${t( T.gym ? 'Vigursõit' : 'Ringrada' )} | ${T.gym ? Math.round( T.len ) + ' m' : ( T.len / 1000 ).toFixed( 1 ).replace( '.', ',' ) + ' km'}${best ? ' | ' + t( 'parim' ) + ' ' + c.fmtTime( best.t ) : ''}` ), el( 'div', 'sp' ), el( 'span', 'act', t( 'Vaata rada' ) ) );
				box.append( b );

			}

		}

	}

	async function rival( box, gen ) {

		const set = ( title, sub, act, fn ) => {

			if ( gen !== homeGen ) return;
			while ( box.children.length > 1 ) box.lastChild.remove();
			box.append( el( 'h4', 'lg', title ) );
			if ( sub instanceof Node ) box.append( sub ); else if ( sub ) box.append( el( 'small', '', sub ) );
			box.append( el( 'div', 'sp' ) );
			if ( act ) box.append( el( 'span', 'act', act ) );
			if ( fn ) box.onclick = fn;

		};

		if ( ! account.user ) return set( t( 'Edetabelid' ), t( 'Logi sisse, siis lähevad sinu ajad edetabelisse ja näed siin, keda püüda.' ), t( 'Logi sisse' ), () => c.showView( 'settings', { tab: 'acct' } ) );
		const L = await c.leaders();
		if ( gen !== homeGen ) return;
		if ( ! L ) return set( t( 'Edetabelid' ), t( 'Edetabeleid ei saanud laadida. Proovi hiljem uuesti.' ), t( 'Vaata edetabeleid' ) );
		const mine = Object.entries( L.me || {} ).filter( ( [ id, m ] ) => m && TIMED( id ) && eventOf( id ) );
		if ( ! mine.length ) return set( t( 'Sinu esimene aeg' ), t( 'Sõida üks ringrada või sprint läbi ja sinu nimi on edetabelis.' ), t( 'Vali võidusõit' ), () => c.showView( 'modes' ) );
		const chase = mine.filter( ( [ , m ] ) => m.rank > 1 ).sort( ( a, b ) => a[ 1 ].rank - b[ 1 ].rank )[ 0 ];
		if ( ! chase ) return set( t( 'Sa juhid %n edetabelit' ).replace( '%n', mine.length ), t( 'Keegi ei ole sinust kiirem. Hoia kohta.' ), t( 'Vaata edetabeleid' ) );
		const [ id, me ] = chase, info = c.boardInfo( id ), ev = eventOf( id );
		const B = await account.boardFull( id );
		if ( gen !== homeGen ) return;
		const up = B && B.rows.find( r => r.rank === me.rank - 1 );
		const rows = el( 'div', 'ui-rows' );
		const line = ( rank, name, v, mineRow ) => { const r = el( 'div', mineRow ? 'me' : '' ); r.append( el( 'span', '', `${rank}. ${name}` ), el( 'span', '', info.fmt( v ) ) ); rows.append( r ); };
		if ( up ) line( up.rank, up.username, up.v );
		line( me.rank, account.user, me.v, true );
		if ( up ) rows.append( el( 'small', '', t( '%n puudu %r. kohast' ).replace( '%n', secs( ( me.v - up.v ) / 1000 ) ).replace( '%r', up.rank ) ) );
		set( info.name, rows, t( 'Sõida uuesti' ), () => c.openEvent( ev[ 0 ], ev[ 1 ] ) );

	}

	// ---------- Karjäär ----------
	function carCard( id, cond, open ) {

		const b = el( 'button', 'ui-car nav ' + ( open ? 'open' : 'locked' ) ), img = el( 'img' );
		img.src = carImg( id ); img.alt = ''; img.loading = 'lazy';
		b.append( img, el( 'b', '', c.specOf( id ).name ), el( 'small', '', open ? t( 'Avatud' ) : cond ) );
		b.onclick = () => c.peekCar( id );
		return b;

	}

	// ---------- Karjäär v5 (Martin, 15 Dec 2026): the leaderboards' variant C look, no noise. A head (emblem, name, level,
	// the title as the profile's one flourish, one XP bar; km, races, play time on the right), then three columns: your
	// places on the boards (left, as on the boards page), one table in bands (middle: the next XP cars, the badge cars,
	// the challenges; rows and columns), and cards on the right (the next car, the insurance score, Polt).
	function career() {

		const box = $( 'career' ), P = game.progress(), L = xp.level, cr = c.career && c.career();
		box.innerHTML = ''; box.classList.add( 'c5' );
		const A = c.ach && c.ach(), head = el( 'div', 'c5-head' ), avb = el( 'button', 'c5-av nav' ), av = el( 'span', 'ui-av xl' );
		av.innerHTML = avatarSVG( avatarOf( account.user, c.store ) );
		avb.setAttribute( 'aria-label', t( 'Muuda embleemi' ) ); avb.append( av, el( 'span', 'ed', t( 'Muuda' ) ) ); avb.onclick = () => c.openEmblem && c.openEmblem();
		const who = el( 'div', 'c5-who' ), lv = el( 'div', 'c5-lv' ), xb = el( 'div', 'c5-xp' );
		lv.append( el( 'b', '', `${t( 'Level' )} ${L}` ), el( 'span', '', A && A.title ? c.achName( A.title ) : t( titleOf( L ) ) ) );
		xb.append( bar( levelFrac( xp.total ) ), el( 'small', '', L < MAX_LEVEL ? `${num( xp.total )} / ${num( xpFor( L + 1 ) )} XP` : t( 'Kõrgeim level' ) ) );
		who.append( el( 'span', 'ui-label', account.user || t( 'Külaline' ) ), lv, xb );
		const LF = c.life ? c.life() : { km: 0, races: 0, ms: 0 }, mins = Math.floor( LF.ms / 60000 ), nums = el( 'div', 'c5-nums' );
		const n = ( v, k ) => { const d = el( 'div' ); d.append( el( 'b', '', v ), el( 'span', 'ui-label', k ) ); nums.append( d ); };
		n( `${num( Math.floor( LF.km ) )} km`, t( 'Sõidetud' ) ); n( num( LF.races ), t( 'Võistlust' ) ); n( mins >= 60 ? `${Math.floor( mins / 60 )} h ${mins % 60} min` : `${mins} min`, t( 'Mänguaeg' ) );
		head.append( avb, who );
		if ( A && A.pins.length ) { const pb = el( 'div', 'c5-pins' ); for ( const n of A.pins ) { const b = el( 'button', 'nav' ); b.append( c.achBadge( n, A.tier( n ) ) ); b.title = c.achName( n ); b.setAttribute( 'aria-label', b.title ); b.onclick = () => c.openAch( n ); pb.append( b ); } head.append( pb ); }
		head.append( nums );
		box.append( head );

		const cols = el( 'div', 'c5-cols' ), left = el( 'div', 'c5-left' ), mid = el( 'div', 'c5-mid' ), right = el( 'div', 'c5-right' );
		cols.append( left, mid, right ); box.append( cols );

		// left: your places on the boards, the same rows as on the boards page
		left.append( el( 'div', 'ui-label c5-cap', t( 'Sinu kohad' ) ) );
		const pl = el( 'div', 'c5-places' ); left.append( pl );
		const prow = ( img, name, place, fn, cls ) => { const b = el( 'button', 'c5-pl nav' + ( cls ? ' ' + cls : '' ) ); if ( img ) { const i = el( 'img' ); i.src = img; i.alt = ''; i.loading = 'lazy'; b.append( i ); } b.append( el( 'b', '', name ), el( 'em', '', place ) ); b.onclick = fn; pl.append( b ); };
		if ( c.myPlaces ) c.myPlaces().then( Pl => {

			if ( Pl === null ) { prow( null, t( 'Logi sisse ja jõua edetabelitesse' ), '›', () => c.showView( 'boards' ), 'empty' ); return; }
			if ( ! Pl.length ) { prow( null, t( 'Sõida võistlus läbi ja saad koha' ), '›', () => c.showView( 'modes' ), 'empty' ); return; }
			for ( const q of Pl ) prow( q.img, q.name, q.rank + '.', q.go, q.rank === 1 ? 'lead' : '' );

		} ).catch( () => {} );
		left.append( el( 'div', 'ui-label c5-hint', t( 'Number paremal on sinu koht' ) ) );

		// middle: one table in bands
		const tab = el( 'div', 'c5-tab' ); mid.append( tab );
		const band = ( name, cls, cols3 ) => { tab.append( el( 'div', 'c5-band ' + cls, name ) ); const h = el( 'div', 'c5-h' ); for ( const x of cols3 ) h.append( el( 'span', '', x ) ); tab.append( h ); };
		const crow = ( a, id, name, right, frac, open, fn ) => {

			const r = el( 'button', 'c5-r nav' + ( open ? ' open' : '' ) ), cell = el( 'span', 'car' );
			if ( id ) { const i = el( 'img' ); i.src = carImg( id ); i.alt = ''; i.loading = 'lazy'; cell.append( i ); }
			cell.append( el( 'b', '', name ) );
			const st = el( 'span', 'st' ); st.append( el( 'small', '', right ) ); if ( frac != null ) st.append( bar( Math.max( 0, Math.min( 1, frac ) ) ) );
			r.append( el( 'i', '', a ), cell, st ); r.onclick = fn; tab.append( r );

		};
		// the XP cars: the last one you opened and the next four
		const xc = XP_UNLOCKS.filter( u => c.specOf( u.id ) ), ni = xc.findIndex( u => u.lv > L );
		const shown = ni < 0 ? xc.slice( -3 ) : xc.slice( Math.max( 0, ni - 1 ), ni + 4 );
		band( t( 'XP autod' ), 'b1', [ t( 'Level' ), t( 'Auto' ), t( 'Olek' ) ] );
		for ( const u of shown ) {

			const open = L >= u.lv, prev = ( [ ...xc ].reverse().find( q => q.lv < u.lv ) || { lv: 1 } ).lv, a = xpFor( prev ), b = xpFor( u.lv );
			crow( u.lv, u.id, c.specOf( u.id ).name, open ? t( 'Avatud' ) : `${t( 'veel' )} ${num( Math.max( 0, b - xp.total ) )} XP`, open ? null : ( b > a ? ( xp.total - a ) / ( b - a ) : 0 ), open, () => c.peekCar( u.id ) );

		}
		// the badge cars
		const bc = UNLOCKS.filter( u => c.specOf( u.id ) );
		if ( bc.length ) {

			band( t( 'Märgiautod' ), 'b2', [ t( 'Märke' ), t( 'Auto' ), t( 'Olek' ) ] );
			for ( const u of bc ) { const need = needFor( u.id, P.tokensAll ), open = P.tokens >= need; crow( need, u.id, c.specOf( u.id ).name, open ? t( 'Avatud' ) : `${P.tokens} / ${need}`, open ? null : P.tokens / need, open, () => c.peekCar( u.id ) ); }
			TOWNS.forEach( ( T, i ) => { const n = P.towns[ i ], open = n >= T.n; if ( c.specOf( T.car ) ) crow( T.n, T.car, `${c.specOf( T.car ).name} | ${T.name}`, open ? t( 'Avatud' ) : `${n} / ${T.n}`, open ? null : n / T.n, open, () => c.peekCar( T.car ) ); } );

		}
		// the challenges
		{

			const d = game.data || { tracks: [], sprints: [] }, tracks = d.tracks.filter( T => ! T.gym ), drivenT = tracks.filter( T => game.best( T.id ) || game.best( T.id + '.r' ) ).length;
			const sprints = d.sprints.filter( ( q, i ) => game.best( q.id || 'sprint.' + i ) ).length;
			band( t( 'Väljakutsed' ), 'b3', [ '', t( 'Väljakutse' ), t( 'Edenemine' ) ] );
			const ch = ( name, have, all, fn ) => crow( '', null, name, `${have} / ${all}`, all ? have / all : 0, all && have >= all, fn );
			ch( t( 'Ringrajad' ), drivenT, tracks.length, () => c.openEvent( 'circuit', 0 ) );
			ch( t( 'Sprindid' ), sprints, d.sprints.length, () => c.openEvent( 'sprint', 0 ) );
			ch( t( 'Driftiväljakud' ), P.zones, P.zonesAll, () => c.openEvent( 'drift', 0 ) );
			ch( t( 'Tallinna märgid' ), P.tokens, P.tokensAll, () => c.openEvent( 'find', 3 ) );
			TOWNS.forEach( ( T, i ) => ch( t( T.title ), P.towns[ i ], T.n, () => c.openEvent( 'find', 6 + i ) ) );
			ch( t( 'Vaatekohad' ), P.views, P.viewsAll, () => c.openEvent( 'find', 1 ) );
			ch( t( 'Tanklad' ), P.fuel, P.fuelAll, () => c.openEvent( 'find', 2 ) );
			ch( t( 'Pesulad' ), P.wash, P.washAll, () => c.openEvent( 'find', 4 ) );
			ch( t( 'Laadijad' ), P.charge, P.chargeAll, () => c.openEvent( 'find', 5 ) );
			ch( t( 'Autoesindused' ), dealersVisited(), DEALERS.length, () => c.openEvent( 'find', 8 ) );
			if ( cr ) { const all = cr.districts(), full = all.filter( D => D.done === D.n ).length; ch( t( 'Linnaosad' ), full, all.length, () => c.showView( 'modes' ) ); }

		}

		// right: cards
		right.append( el( 'div', 'c5-rh', t( 'Järgmine auto' ) ) );
		{

			const nx = nextXpCar( L );
			if ( nx ) {

				const prev = ( [ ...XP_UNLOCKS ].reverse().find( u => u.lv <= L ) || { lv: 1 } ).lv, a = xpFor( prev ), b = xpFor( nx.lv );
				const k = el( 'button', 'c5-next nav' ), img = el( 'img' ); img.src = carImg( nx.id ); img.alt = '';
				const tx = el( 'div', 'tx' ); tx.append( el( 'i', '', `${t( 'Level' )} ${nx.lv}` ), el( 'b', '', c.specOf( nx.id ).name ), el( 'span', '', `${t( 'veel' )} ${num( Math.max( 0, b - xp.total ) )} XP` ) );
				k.append( img, tx, bar( b > a ? ( xp.total - a ) / ( b - a ) : 0 ) ); k.onclick = () => c.peekCar( nx.id );
				right.append( k );

			} else right.append( el( 'div', 'ui-tile c5-card', t( 'Kõik XP autod on avatud' ) ) );

		}
		const B = c.boonus && c.boonus();
		if ( B ) {

			const k = el( 'button', 'ui-tile c5-card nav' ), r1 = el( 'div', 'r1' );
			r1.append( el( 'b', '', CLASSES[ B.cls ] ), el( 'span', '', `${Math.round( B.premium() )} € / ${t( 'kuu' )}` ) );
			const sc = el( 'span', 'bkscale' ), nd = el( 'b' ), en = el( 'span', 'bkends' ); nd.style.left = ( needleAt( B.level ) * 100 ).toFixed( 1 ) + '%'; sc.append( nd ); en.append( el( 'small', '', t( 'kallis' ) ), el( 'small', '', t( 'odav' ) ) );
			k.append( el( 'span', 'ui-label', t( 'Kindlustuse riskihinnang' ) ), r1, sc, en, el( 'small', '', `${t( 'Puhas seeria' )} ${( B.streak / 1000 ).toFixed( 1 ).replace( '.', ',' )} km` ) );
			k.onclick = () => c.showView( 'boards' );
			right.append( k );

		}
		if ( cr && cr.poltInfo ) {

			try {

				const I = cr.poltInfo(), k = el( 'button', 'ui-tile c5-card c5-polt nav' ), r1 = el( 'div', 'r1' ), lg = el( 'span', 'lg' ); lg.innerHTML = poltLogo( 'sm' );
				r1.append( lg, el( 'span', '', I.rated ? I.rate.toFixed( 2 ).replace( '.', ',' ) + ' ★' : '–' ) );
				k.append( el( 'span', 'ui-label', `${t( 'Kulleri level' )} | ${I.level}` ), r1, el( 'small', '', `${I.n} ${t( 'tellimust' )} | ${t( 'Päeva väljakutse' )}: ${I.day.done ? t( 'Tehtud' ) : `${I.day.p} / ${I.day.goal}`}` ) );
				k.onclick = () => c.showView( 'modes', { race: 'polt' } );
				right.append( k );

			} catch { /* no Polt data yet */ }

		}
		box.scrollTop = 0;

	}

	// ---------- the XP a run earned (from the countdown to the results screen) ----------
	const run = { items: new Map(), total: 0, start: xp.total };
	const runReset = () => { run.items.clear(); run.total = 0; run.start = xp.total; };
	const runGain = ( n, label, kind ) => {

		run.total += n;
		const k = [ 'km', 'drift', 'air', 'cam', 'daily' ].includes( kind ) || ! label ? 'Driftid, hüpped ja kilomeetrid' : label.split( ' | ' )[ 0 ];
		run.items.set( k, ( run.items.get( k ) || 0 ) + n );

	};

	// ---------- results ----------
	const R = { open: false, gen: 0, again: null };
	function show( o ) {

		const gen = ++ R.gen;
		R.open = true; R.again = o.again;
		const F = o.kind === 'fb', D = o.kind === 'drift' || F, G = o.kind === 'drag', T = G ? c.fmtDrag : c.fmtTime; // D: a score, not a time; G: a drag race, thousandths
		$( 'rs-kind' ).textContent = [ t( o.kind === 'rescue' ? ( o.job.site === 'fire' ? 'Päästeauto' : 'Kiirabi' ) : G ? 'Kiirendus' : F ? 'Autojalgpall' : D ? 'Driftiväljak' : o.kind === 'sprint' ? 'Sprint' : o.gym ? 'Vigursõit' : 'Ringrada' ), o.kind === 'circuit' && ! o.gym ? `${o.laps} ${t( o.laps === 1 ? 'ring' : 'ringi' )}` : '', c.specOf( o.car ).name ].filter( Boolean ).join( ' | ' );
		{ const p = piBadge( o.car, c.piOf && c.piOf( o.car ) ); if ( p ) $( 'rs-kind' ).append( p ); }
		$( 'rs-title' ).textContent = o.name;
		// v4 (prototype "Tulemused"): the event's picture behind, dimmed
		if ( c.eventPic ) $( 'results' ).style.setProperty( '--rs-img', `url("${c.eventPic( o.id, G ? 'drag' : F ? 'fb' : D ? 'drift' : o.gym ? 'gym' : o.job ? o.job.site : o.kind )}")` );
		$( 'rs-tl' ).textContent = t( F ? 'Väravad' : D ? 'Punktid' : o.kind === 'circuit' && ! o.gym ? 'Parim ring' : 'Sinu aeg' );
		$( 'rs-time' ).textContent = D ? num( o.score ) : T( o.t );
		const pb = $( 'rs-pb' ), dl = $( 'rs-delta' );
		pb.style.display = o.isBest ? '' : 'none';
		pb.textContent = t( o.prev ? 'Uus isiklik rekord' : D ? 'Esimene tulemus' : 'Esimene aeg' );
		dl.className = o.isBest ? '' : 'slow';
		const pts = n => ( n < 0 ? '−' : '+' ) + num( Math.abs( n ) );
		dl.textContent = ! o.prev ? '' : D ? ( o.isBest ? pts( o.score - o.prev ) : `${pts( o.score - o.prev )} ${t( 'isiklikust parimast' )}` ) : ( o.isBest ? secs( o.t - o.prev, true ) : `${secs( o.t - o.prev, true )} ${t( 'isiklikust parimast' )}` );
		const st = $( 'rs-stats' ); st.innerHTML = '';
		const srow = ( a, b ) => { const x = el( 'div' ); x.append( el( 'span', '', a ), el( 'b', '', b ) ); st.append( x ); };
		if ( F ) {

			srow( t( 'Isiklik parim' ), num( o.isBest ? o.score : o.prev ) );
			srow( t( 'Aeg' ), c.fmtTime( o.t ) );
			if ( o.why === 'away' ) srow( t( 'Lõppes' ), t( 'areenilt lahkusid' ) );

		} else if ( D ) {

			srow( t( 'Isiklik parim' ), num( o.isBest ? o.score : o.prev ) );
			srow( t( 'Kombosid' ), num( o.combos ) );
			srow( t( 'Suurim kombo' ), num( o.top ) );
			if ( o.why === 'away' ) srow( t( 'Lõppes' ), t( 'alast väljas' ) );

		} else srow( t( 'Isiklik parim' ), T( o.isBest ? o.t : o.prev ) );
		if ( G ) { // the time slip

			srow( t( 'Reaktsioon' ), T( o.react ) );
			for ( const [ n, v ] of o.splits ) srow( n, T( v ) );
			srow( t( 'Lõppkiirus' ), Math.round( o.kmh ) + ' km/h' );
			if ( o.shifts.length ) srow( t( 'Vahetused' ), o.shifts.map( g => t( { perfect: 'ideaalne', good: 'hea', early: 'vara', late: 'hilja' }[ g ] ) ).join( ', ' ) );
			if ( o.rival ) srow( o.rival.name, `${T( o.rival.t )} | ${t( o.t < o.rival.t ? 'võit' : 'kaotus' )}` );

		}
		if ( o.train ) srow( t( 'Elroni rong' ), `${T( o.train )} | ${t( o.t < o.train ? 'võit' : 'kaotus' )}` );
		if ( o.kind === 'circuit' && o.laps > 1 && ! ( o.lapList && o.lapList.length ) ) srow( t( 'Ringe sõidetud' ), o.laps );
		if ( o.falls !== undefined ) srow( t( 'Kukkumised' ), o.falls ? `${o.falls} | +${o.falls * 5} s` : t( 'puhas sõit' ) );
		else if ( o.gym ) srow( t( 'Koonused' ), o.cones ? `${o.cones} | +${o.cones} s` : t( 'puhas sõit' ) );
		if ( o.kind === 'rescue' ) { // what the clock was made of

			srow( t( 'Kolksud' ), o.hits ? `${o.hits} | +${o.hits * 3} s` : t( 'puhas sõit' ) ); if ( o.rolls ) srow( t( 'Ümberminekud' ), `${o.rolls} | +${o.rolls * 6} s` );
			if ( o.cond !== null ) srow( t( 'Patsiendi seisund' ), `${Math.round( o.cond )}% | +${secs( o.loss )}` );
			srow( t( 'Auto garaaži' ), `${Math.min( o.n, o.need )} / ${o.need}` );

		}
		if ( o.pen ) srow( t( 'Karistus teelt väljas' ), secs( o.pen, true ) );

		// v3: the left card is the laps of a circuit (time, gap to the best lap), the banner's second box their total
		const L = ! o.gym && o.lapList && o.lapList.length ? o.lapList : null, lp = $( 'rs-laps' );
		lp.innerHTML = '';
		$( 'rs-ll' ).textContent = t( L ? 'Ringid' : D ? 'Sessioon' : 'Tulemus' );
		$( 'rs-vs' ).textContent = L ? `${t( 'Parim ring' )} ${c.fmtTime( o.t )}` : '';
		$( 'rs-totbox' ).style.display = L && L.length > 1 ? '' : 'none';
		if ( L ) {

			$( 'rs-tot' ).textContent = c.fmtTime( L.reduce( ( a, b ) => a + b, 0 ) );
			const head = el( 'div', 'rs-lap h' ); head.append( el( 'span', '', t( 'Ring' ) ), el( 'span', '', t( 'Aeg' ) ), el( 'span', '', t( 'Parimast' ) ) ); lp.append( head );
			const best = Math.min( ...L );
			L.forEach( ( v, k ) => { const r = el( 'div', 'rs-lap' + ( v === best ? ' best' : '' ) ); r.append( el( 'span', '', `${t( 'Ring' )} ${k + 1}${v === best ? ' | ' + t( 'parim' ) : ''}` ), el( 'span', '', c.fmtTime( v ) ), el( 'span', '', v === best ? '—' : secs( v - best, true ) ) ); lp.append( r ); } );

		}
		$( 'rs-pl' ).textContent = t( 'Koht' );

		// XP: what the run gave, and how far that moved the bar towards the next car
		$( 'rs-xp' ).textContent = `+${num( run.total )} XP`;
		const xl = $( 'rs-xpl' ); xl.innerHTML = '';
		for ( const [ k, n ] of [ ...run.items ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 5 ) ) { const x = el( 'div' ); x.append( el( 'span', '', t( k ) ), el( 'b', '', '+' + num( n ) ) ); xl.append( x ); }
		const L0 = levelOf( run.start ), L1 = xp.level, nx = nextXpCar( L1 );
		const a = nx ? xpFor( ( [ ...XP_UNLOCKS ].reverse().find( u => u.lv <= L1 ) || { lv: 1 } ).lv ) : xpFor( L1 ), b = nx ? xpFor( nx.lv ) : xpFor( Math.min( MAX_LEVEL, L1 + 1 ) );
		const f = v => b > a ? Math.max( 0, Math.min( 1, ( v - a ) / ( b - a ) ) ) : 1;
		$( 'rs-nimg' ).style.display = nx ? '' : 'none';
		if ( nx ) $( 'rs-nimg' ).src = carImg( nx.id );
		$( 'rs-lv' ).textContent = L1 > L0 ? `${t( 'Level' )} ${L0} → ${L1}` : `${t( 'Level' )} ${L1}`;
		$( 'rs-ncar' ).textContent = nx ? `${c.specOf( nx.id ).name} | ${t( 'level' )} ${nx.lv}` : t( titleOf( L1 ) );
		$( 'rs-left' ).textContent = nx ? t( 'Veel %n XP uue autoni' ).replace( '%n', num( b - xp.total ) ) : L1 < MAX_LEVEL ? t( 'Level %l: veel %n XP' ).replace( '%n', num( b - xp.total ) ).replace( '%l', L1 + 1 ) : '';
		const i = $( 'rs-bar' ), u = $( 'rs-bar2' );
		i.style.width = ( f( run.start ) * 100 ).toFixed( 1 ) + '%'; u.style.transition = 'none'; u.style.width = '0%';
		requestAnimationFrame( () => requestAnimationFrame( () => { u.style.transition = ''; u.style.width = ( ( f( xp.total ) - f( run.start ) ) * 100 ).toFixed( 1 ) + '%'; } ) );

		// the board: your place and the players around you (the time was sent a moment ago)
		const rk = $( 'rs-rank' ), of = $( 'rs-of' ), note = $( 'rs-note' ), rows = $( 'rs-rows' );
		rows.innerHTML = ''; of.textContent = '';
		if ( ! account.user ) { rk.textContent = '–'; note.textContent = t( 'Logi sisse, siis lähevad sinu ajad edetabelisse ja näed siin, keda püüda.' ); }
		else { rk.textContent = '…'; note.textContent = ''; setTimeout( () => board( o, gen ), 900 ); }
		$( 'results' ).classList.add( 'on' );

	}

	async function board( o, gen ) {

		const B = await account.boardFull( o.id );
		if ( gen !== R.gen || ! R.open ) return;
		const rk = $( 'rs-rank' ), of = $( 'rs-of' ), note = $( 'rs-note' ), rows = $( 'rs-rows' ), info = c.boardInfo( o.id );
		if ( ! B || ! B.me ) { rk.textContent = '–'; note.textContent = t( B ? 'Sinu tulemust siin veel ei ole.' : 'Edetabelit ei saanud laadida. Proovi hiljem uuesti.' ); return; }
		const me = B.me;
		rk.textContent = me.rank + '.';
		of.textContent = t( 'koht %n sõitja seas' ).replace( '%n', B.n );
		const near = B.rows.filter( r => Math.abs( r.rank - me.rank ) <= 2 ).slice( 0, 5 );
		if ( ! near.some( r => r.mine ) ) near.push( { rank: me.rank, username: account.user, v: me.v, mine: true } );
		for ( const r of near ) { const x = el( 'div', r.mine ? 'me' : '' ); x.append( el( 'span', '', `${r.rank}. ${r.username}` ), el( 'span', '', info.fmt( r.v ) ) ); rows.append( x ); }
		const up = B.rows.find( r => r.rank === me.rank - 1 );
		note.textContent = me.rank === 1 ? t( 'Sa juhid seda edetabelit.' ) : up ? t( '%n puudu %r. kohast' ).replace( '%n', o.kind === 'fb' ? num( up.v - me.v ) + ' ' + t( 'väravat' ) : o.kind === 'drift' ? num( up.v - me.v ) + ' ' + t( 'punkti' ) : secs( ( me.v - up.v ) / 1000 ) ).replace( '%r', up.rank ) : '';

	}

	function close() { R.open = false; R.gen ++; $( 'results' ).classList.remove( 'on' ); }

	return { home, career, show, close, runReset, runGain, get open() { return R.open; }, get again() { return R.again; } };

}
