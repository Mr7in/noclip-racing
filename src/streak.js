// The daily streak on screen (Martin, 26 Dec 2026: "the first thing a player sees after signing in, what brings them back every day").
// Its third form, after four season passes he sent (Rocket League, F1, You Suck at Parking): one big thing in the middle, one calm row
// under it, words only about the chosen day. Rules and days: src/streak-core.js, src/streak-gifts.js, POST /api/streak. Notes: .claude/rules/streak.md
//   strip( box )   the row on top of Avaleht: the day, then today, tomorrow and the day after, and the next car
//   page( j )      the streak's own page (#v-streak): the player's car on the turntable wearing what the chosen day gives (a car's day:
//                  that car), the thirty days in one row that scrolls. Opens by itself once a day, from the strip at any time
import { t } from './i18n.js';
import { DAYS, FREE, MILES, xpOf, dayOf } from './streak-core.js';
import { giftAt, giftHi, DUP_XP } from './streak-gifts.js';
import './streak.css';

const el = ( tag, cls, text ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( text !== undefined && text !== null ) e.textContent = text; return e; };
const fill = ( s, o ) => Object.entries( o ).reduce( ( a, [ k, v ] ) => a.replace( '%' + k, v ), t( s ) );
const days = n => n === 1 ? t( '1 päev' ) : fill( '%n päeva', { n } );
const calm = () => matchMedia( '(prefers-reduced-motion:reduce)' ).matches;

// c: { root, account, xp, specOf, open(), leave(), preview( prize ), wearing( gift ), put( gift ), drive( car | null ), carLine( id ), focus( el ), ready(), clear() (no card over the menu), audio, track, signIn, changed, giftView }
export function initStreak( c ) {

	const { account, root } = c, G = c.giftView;
	let shown = 0, busy = false, wait = null, hourly = 0; // shown: the day whose page has come up by itself in this tab
	const st = () => account.user && account.streak || null;
	const got = () => { const s = st(); return !! s && ( s.last >= dayOf( Date.now() ) || s.n >= DAYS ); };
	const dayN = () => { const s = st(); return s ? s.n : 0; };
	const today = () => Math.min( DAYS, got() ? dayN() : dayN() + 1 ); // the step today stands on, taken or waiting
	const nextOf = n => MILES.find( m => m.d > n ) || null;
	// what a day gives: { d, k (car, wheel, paint, wrap, sticker), kind (the word), name, pic( cls ), m | g }
	function prize( d ) {

		const m = MILES.find( q => q.d === d ), g = giftAt( d );
		if ( m ) return { d, m, k: 'car', kind: t( 'Auto' ), name: c.specOf( m.car ).name, pic: cls => { const i = el( 'img', cls ); i.src = `./cars/${m.car}.webp`; i.alt = ''; return i; } };
		return { d, g, k: g.kind, kind: G.kind( g ), name: G.name( g ), pic: cls => { const [ k, at ] = G.pic( g ), i = el( 'span', `${cls} sk-g ${k}` ); i.style.backgroundPosition = at; return i; } };

	}
	// the days by name as far as people name them
	const near = d => ( { 0: t( 'Täna' ), 1: t( 'Homme' ), 2: t( 'Ülehomme' ) } )[ d - today() ];

	// ---------- the strip on Avaleht ----------
	function strip( box ) {

		if ( ! box ) return;
		const n = dayN(), now = today(), have = got();
		box.innerHTML = ''; box.className = 'sk nav'; box.type = 'button';
		const a = el( 'span', 'sk-a' );
		a.append( el( 'span', 'ui-label', t( '30 päeva seeria' ) ), el( 'b', '', n ? fill( 'Päev %n', { n } ) : t( 'Päev 1 ootab' ) ), el( 'small', '', ! account.user ? t( 'Logi sisse ja hakka koguma' ) : n >= DAYS ? t( 'Kõik 30 päeva on koos' ) : have ? t( 'Tänane on käes' ) : t( 'Tänane ootab' ) ) );
		const mid = el( 'span', 'sk-three' ), last = Math.min( DAYS, now + 2 );
		for ( let d = Math.max( 1, last - 2 ); d <= last; d ++ ) {

			const p = prize( d ), q = el( 'span', 'sk-s' + ( d === now ? ' now' : '' ) + ( p.m ? ' m' : '' ) ), w = el( 'span' );
			w.append( el( 'small', '', near( d ) || d ), el( 'b', '', p.m ? p.name : p.kind ) );
			q.append( p.pic( 'sk-sp' ), w ); mid.append( q );

		}
		box.append( a, mid );
		const m = nextOf( last );
		if ( m ) { const p = prize( m.d ), z = el( 'span', 'sk-s sk-z' ), w = el( 'span' ); w.append( el( 'small', '', fill( 'Veel %d', { d: days( m.d - now ) } ) ), el( 'b', '', p.name ) ); z.append( p.pic( 'sk-sp' ), w ); box.append( z ); }
		const bar = el( 'i', 'sk-bar' ); bar.style.setProperty( '--p', n / DAYS * 100 + '%' ); box.append( bar );
		box.setAttribute( 'aria-label', `${t( '30 päeva seeria' )}. ${a.querySelector( 'b' ).textContent}. ${a.querySelector( 'small' ).textContent}` );
		box.onclick = () => page();

	}

	// ---------- the page ----------
	let J = null, sel = 1, P = null; // J: the answer that opened it (fresh: this day was counted just now), sel: the chosen day, P: the page's parts
	const isOpen = () => root.classList.contains( 'on' );
	function page( j = null ) { J = j; sel = today(); c.open(); }
	// called by showView when the page is on: built anew every time, it is thirty tiles
	function enter() {

		root.innerHTML = '';
		const head = el( 'div', 'sk-head' ), info = el( 'div', 'sk-info' ), stage = el( 'div', 'sk-stage' ), wrap = el( 'div', 'sk-wrap' ), row = el( 'div', 'sk-row' );
		P = { head, info, stage, row, tiles: [] };
		const n = dayN(), now = today();
		row.style.setProperty( '--n', DAYS );
		for ( let d = 1; d <= DAYS; d ++ ) {

			const p = prize( d ), b = el( 'button', 'sk-t nav' + ( p.m ? ' m' : '' ) + ( d <= n ? ' on' : '' ) + ( d === now ? ' now' : '' ) + ( J && J.fresh && d === n ? ' fresh' : '' ) ); b.type = 'button'; b.dataset.d = d;
			const box = el( 'span', 'sk-box' ); box.append( p.pic( 'sk-pic' ), el( 'em', '', p.kind ) );
			b.append( box, el( 'i' ), el( 'span', 'sk-no', near( d ) || d ) );
			b.setAttribute( 'aria-label', `${fill( 'Päev %n', { n: d } )}. ${p.kind}: ${p.name}${d <= n ? '. ' + t( 'Olemas' ) : ''}` );
			b._peek = () => choose( d );
			b._side = s => { const q = P.tiles[ d - 1 + s ]; if ( q ) { c.focus( q ); choose( d + s ); } };
			b.onclick = () => { if ( sel === d && document.body.classList.contains( 'navkeys' ) ) { const go = info.querySelector( 'button' ); if ( go ) c.focus( go ); } else choose( d ); };
			row.append( b ); P.tiles.push( b );

		}
		const arrow = ( s, label ) => { const b = el( 'button', 'sk-arr ' + ( s < 0 ? 'l' : 'r' ) ); b.type = 'button'; b.tabIndex = - 1; b.setAttribute( 'aria-label', t( label ) ); b.onclick = () => row.scrollBy( { left: s * row.clientWidth * 0.7, behavior: calm() ? 'auto' : 'smooth' } ); return b; };
		const L = arrow( - 1, 'Varasemad päevad' ), R = arrow( 1, 'Hilisemad päevad' );
		row.onscroll = () => { L.disabled = row.scrollLeft < 4; R.disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 4; };
		wrap.append( L, row, R );
		root.append( head, stage, info, wrap );
		paintHead(); choose( sel, true ); row.onscroll();
		if ( J && J.fresh ) { const big = !! prize( n ).m; setTimeout( () => chime( big ), calm() ? 0 : 350 ); }

	}
	function paintHead() {

		const n = dayN(), s = st(), h = P.head; h.innerHTML = '';
		h.append( el( 'span', 'ui-label', t( '30 päeva seeria' ) ), el( 'h2', '', n ? fill( 'Päev %n', { n } ) : t( 'Päev 1 ootab' ) ) );
		// one line: what happened to days in between, else how many may be missed
		h.append( el( 'p', '', J && J.fell ? n > 1 ? fill( 'Vahele jäi liiga palju päevi. Jätkad %b. päevast, avatud asjad jäid sulle.', { b: n } ) : t( 'Vahele jäi liiga palju päevi, seeria algas uuesti.' )
			: J && J.used ? fill( 'Vahele jäi %u. Vabu päevi on alles %f.', { u: days( J.used ), f: J.free } )
				: n >= DAYS ? t( 'Kõik 30 päeva on koos. Suur töö!' ) : ! account.user ? t( 'Käi iga päev mängus ja saad iga päev midagi.' ) : fill( 'Vahele võib jääda %f.', { f: days( s ? s.free : FREE ) } ) ) );

	}
	function choose( d, jump ) {

		sel = d;
		const p = prize( d ), n = dayN(), now = today(), have = d <= n || d <= giftHi(), new1 = J && J.fresh && d === n, I = P.info;
		for ( const b of P.tiles ) b.setAttribute( 'aria-pressed', + b.dataset.d === d );
		// the chosen day stands a third of the way in: what was is behind it, what comes is ahead
		const b = P.tiles[ d - 1 ], x = b.offsetLeft - P.row.clientWidth * 0.3 + b.offsetWidth / 2;
		if ( jump || calm() ) P.row.scrollLeft = x; else P.row.scrollTo( { left: x, behavior: 'smooth' } );
		I.innerHTML = '';
		const when = new1 ? fill( '+%x XP', { x: J.xp } ) : have ? t( 'Olemas' ) : d === now + 1 ? t( 'Homme' ) : d === now ? t( 'Täna' ) : d === now + 2 ? t( 'Ülehomme' ) : fill( 'Veel %d', { d: days( d - now ) } );
		const k = el( 'p', 'sk-when' ); k.append( el( 'span', p.m ? 'm' : '', p.kind ), el( 'b', new1 ? 'xp' : have ? 'have' : '', when ) );
		I.append( k, el( 'h3', '', p.name ), el( 'p', 'sk-what', J && J.dup && new1 ? fill( 'See on sul juba olemas, seega saad juurde +%x XP.', { x: DUP_XP } )
			: p.m ? c.carLine( p.m.car ) : t( { wheel: 'Velgede komplekt, sobib igale autole.', paint: 'Värv, sobib igale autole.', wrap: 'Kujundus, sobib igale autole.', sticker: 'Kleebis ustele, sobib igale autole.' }[ p.k ] ) + ( G.fits( p.g ) ? ' ' + t( c.wearing( p.g ) ? 'Praegu sinu autol peal.' : 'Eelvaade sinu autol.' ) : '' ) ) );
		const acts = el( 'div', 'sk-acts' ), btn = ( s, cls, fn ) => { const q = el( 'button', 'nav ui-btn' + cls, s ); q.type = 'button'; q.onclick = fn; acts.append( q ); };
		if ( ! account.user ) btn( t( 'Logi sisse ja alusta' ), ' primary', c.signIn );
		else if ( have && p.m ) btn( t( 'Sõida selle autoga' ), ' primary', () => c.drive( p.m.car ) );
		else if ( have && G.fits( p.g ) && ! c.wearing( p.g ) ) btn( t( 'Pane autole' ), ' primary', () => { c.put( p.g ); choose( d ); const go = P.info.querySelector( 'button' ); if ( go ) c.focus( go ); } );
		else if ( have ) btn( t( 'Sõida' ), ' primary', () => c.drive( null ) );
		btn( t( 'Tagasi' ), '', c.leave );
		I.append( acts );
		c.preview( p );
		if ( ! jump ) c.track( 'streak', 'day', d );

	}

	// short rising notes, a longer chord with a car. Quiet, over the game's own volume; nothing while the browser holds the sound back
	function chime( big ) {

		const A = c.audio, x = A.ctx; if ( ! x || x.state !== 'running' || A.muted ) return;
		( big ? [ 392, 523, 659, 784, 1047 ] : [ 523, 659, 784 ] ).forEach( ( f, i ) => {

			const o = x.createOscillator(), g = x.createGain(), t0 = x.currentTime + i * 0.085, len = big && i === 4 ? 0.9 : 0.28;
			o.type = 'triangle'; o.frequency.value = f;
			g.gain.setValueAtTime( 0.0001, t0 ); g.gain.exponentialRampToValueAtTime( 0.11, t0 + 0.012 ); g.gain.exponentialRampToValueAtTime( 0.0001, t0 + len );
			o.connect( g ).connect( A.master ); o.start( t0 ); o.stop( t0 + len + 0.05 );

		} );

	}

	// the page waits for its place: the menu's home, nothing else open over it
	function offer( j ) { clearInterval( wait ); const go = () => { if ( ! c.ready() && ! ( isOpen() && c.clear() ) ) return false; clearInterval( wait ); wait = null; shown = j.today; page( j ); return true; }; if ( ! go() ) wait = setInterval( go, 400 ); }

	// signed in, a new day by Tallinn's clock: count it. Called at the start, after a sign-in, when the menu opens and when the tab comes back
	async function check() {

		if ( ! account.user || busy ) return;
		const s = st(), today = dayOf( Date.now() );
		// an account that has today's step already asks once per tab all the same (the kept answer may be another device's old one)
		if ( s && s.last >= today && hourly === today ) return;
		busy = true;
		const was = giftHi(); // a day walked before: XP in the gift's place
		const j = await account.streakPing();
		busy = false;
		if ( ! j || ! j.n ) return;
		hourly = j.today;
		if ( j.fresh ) { j.dup = !! giftAt( j.n ) && was >= j.n; j.xp = c.xp.add( xpOf( j.n ) + ( j.dup ? DUP_XP : 0 ), t( '30 päeva seeria' ), 'streak' ); c.track( 'streak', String( j.n ), j.fell ? 'fell' : j.used ? 'off' : '' ); }
		c.changed();
		if ( j.fresh && shown !== j.today ) offer( j ); else if ( isOpen() ) enter();

	}

	return { strip, check, enter, isOpen, stage: () => P && P.stage, at: () => P && P.tiles[ sel - 1 ], done: () => { J = null; } };

}
