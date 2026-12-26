// The daily streak on screen (Martin, 26 Dec 2026: "the first thing a player sees after signing in, what brings them back every day"):
//   strip( box )   the row on top of Avaleht: the day, thirty steps with the cars on them, the next car
//   card( j )      the day's card: today's step is stamped, the XP counts up, a milestone brings its car out. Once a day by itself,
//                  any time from the strip. Every day in it says what it gives (a word and a colour a kind, cars twice as wide)
//   detail( d, j ) one day on its own: what it is, on what it goes, when it comes; opened by a click on the day
//                  Rules and days: src/streak-core.js and POST /api/streak. Notes: .claude/rules/streak.md
import { t } from './i18n.js';
import { DAYS, FREE, MILES, xpOf, dayOf } from './streak-core.js';
import { giftAt, giftHi, DUP_XP } from './streak-gifts.js';
import './streak.css';

const el = ( tag, cls, text ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( text !== undefined && text !== null ) e.textContent = text; return e; };
const fill = ( s, o ) => Object.entries( o ).reduce( ( a, [ k, v ] ) => a.replace( '%' + k, v ), t( s ) );
const days = n => n === 1 ? t( '1 päev' ) : fill( '%n päeva', { n } );
const calm = () => matchMedia( '(prefers-reduced-motion:reduce)' ).matches;

export function initStreak( c ) { // c: { $, account, xp, specOf, peekCar, openCard( card, btns ), closeCard, ready(), audio, track, signIn, changed, giftView }

	const { account } = c;
	let shown = 0, busy = false, wait = null, hourly = 0; // shown: the day whose card has come up by itself in this tab
	const st = () => account.user && account.streak || null;
	const carOf = m => m.car && c.specOf( m.car );
	const nextOf = n => MILES.find( m => m.d > n ) || null;
	const pic = ( m, cls ) => { if ( carOf( m ) ) { const i = el( 'img', cls ); i.src = `./cars/${m.car}.webp`; i.alt = ''; return i; } return el( 'span', cls + ' q', '?' ); };
	const nameOf = m => carOf( m ) ? carOf( m ).name : t( 'Üllatusauto' );
	const G = c.giftView;
	const giftPic = ( g, cls, onCar ) => { const [ k, at ] = G.pic( g, onCar ), i = el( 'span', cls + ' sk-g ' + k ); i.style.backgroundPosition = at; return i; };
	// what a day gives, car or gift: { pic, name, kind }
	const prize = d => { const m = MILES.find( q => q.d === d ), g = giftAt( d ); return m ? { pic: k => pic( m, k ), name: nameOf( m ), kind: t( 'Auto' ), k: 'car', m } : g ? { pic: k => giftPic( g, k ), name: G.name( g ), kind: G.kind( g ), k: g.kind, g } : null; };
	const chip = p => el( 'span', 'sk-kind kc-' + p.k, p.kind );
	// the strip's thirty steps: a car takes two places and says so, the rest a sign in the colour of its kind
	const cells = ( n, now ) => {

		const g = el( 'span', 'sk-days' );
		for ( let d = 1; d <= DAYS; d ++ ) {

			const p = prize( d ), b = el( 'span', `sk-d kc-${p.k}` + ( d <= n ? ' on' : '' ) + ( d === now ? ' now' : '' ) + ( p.m ? ' m' : '' ) );
			if ( p.m ) b.append( pic( p.m, 'sk-pic' ), el( 'b', '', t( 'Auto' ) ) ); else b.append( el( 'em', 'k-' + p.k ) );
			g.append( b );

		}
		return g;

	};
	// the card's calendar: 25 gifts and five cars twice as wide = 35 places, seven or (upright phone) five in a row without a gap
	const calendar = j => {

		const g = el( 'div', 'sk-cal' ), n = j.n, next = n + 1;
		for ( let d = 1; d <= DAYS; d ++ ) {

			const p = prize( d ), b = el( 'button', `sk-c nav kc-${p.k}` + ( d <= n ? ' on' : '' ) + ( j.fresh && d === n ? ' now' : '' ) + ( d === next ? ' next' : '' ) + ( p.m ? ' m' : '' ) ); b.type = 'button'; b.dataset.d = d;
			const no = el( 'i' ), num = el( 'span', '', d ); if ( d === next ) num.append( el( 'small', '', ' ' + t( got() ? 'Homme' : 'Täna' ) ) );
			no.append( num ); if ( p.m ) no.append( el( 'em', '', p.kind ) );
			b.append( no, p.pic( 'sk-pic' ), p.m ? el( 'b', 'sk-w', p.name ) : el( 'em', 'sk-w', p.kind ) );
			b.setAttribute( 'aria-label', `${fill( 'Päev %n', { n: d } )}. ${p.kind}: ${p.name}${d <= n ? '. ' + t( 'Olemas' ) : ''}` );
			b.onclick = () => detail( d, j );
			g.append( b );

		}
		return g;

	};

	// one day: what it is, in words nobody can take for a car when it is not one
	function detail( d, j ) {

		const p = prize( d ), have = d <= giftHi(), away = d - j.n, k = el( 'div', 'sa-card sk-card sk-det kc-' + p.k ), head = el( 'div', 'sk-head' ), tx = el( 'div' ), h = el( 'h3', '', p.name ); h.id = 'sa-h';
		const top = el( 'div', 'sk-top' ); top.append( chip( p ), el( 'span', 'ui-label', fill( 'Päev %n', { n: d } ) ) );
		tx.append( top, h ); head.append( tx, el( 'b', 'sk-when' + ( have ? ' have' : '' ), have ? t( 'Olemas' ) : away <= 1 ? t( got() ? 'Homme' : 'Täna' ) : fill( 'Veel %d', { d: days( away ) } ) ) );
		const w = el( 'div', 'sk-show' ); w.append( p.pic( 'sk-big' ) );
		if ( p.g && p.k !== 'wheel' ) { const f = el( 'figure' ); f.append( giftPic( p.g, 'sk-ex', true ), el( 'figcaption', '', t( p.k === 'sticker' ? 'Läheb mõlemale uksele' : 'Näidis auto peal' ) ) ); if ( p.k !== 'sticker' ) w.append( f ); }
		k.append( head, w, el( 'p', 'sk-what', t( { car: 'Terve auto sinu garaaži. Saad sellega kohe sõitma minna.', wheel: 'Velgede komplekt. Paned oma autole, millisele tahad.', paint: 'Ainult värv, auto on sul endal. Paned oma autole, millisele tahad.', wrap: 'Kujundus auto värvi peale. Paned oma autole, millisele tahad.', sticker: 'Kleebis mõlemale uksele. Paned oma autole, millisele tahad.' }[ p.k ] ) ) );
		if ( p.m && carOf( p.m ) ) {

			const I = c.carText( p.m.car ), dl = el( 'dl', 'sk-fig' );
			for ( const [ a, v ] of I.fig ) { const q = el( 'div' ); q.append( el( 'dt', '', a ), el( 'dd', '', v ) ); dl.append( q ); }
			k.append( el( 'p', 'sk-say', I.tag ), dl );

		}
		k.append( el( 'p', 'sk-say', fill( 'Sama päev annab ka +%x XP.', { x: xpOf( d ) } ) ) );
		const back = () => card( { ...j, seen: true }, d ), acts = el( 'div', 'sa-acts' ), btn = ( s, cls, fn ) => { const b = el( 'button', 'nav ui-btn' + cls, s ); b.type = 'button'; b.onclick = fn; acts.append( b ); };
		if ( p.m ) { if ( carOf( p.m ) ) btn( t( have ? 'Vaata autot' : 'Vaata garaažis' ), ' primary', () => { c.closeCard(); c.peekCar( p.m.car ); } ); }
		else if ( G.fits( p.g ) ) btn( t( have ? 'Pane autole' : 'Proovi oma auto peal' ), ' primary', () => { c.closeCard(); G.use( p.g ); } );
		btn( t( 'Tagasi' ), acts.childElementCount ? '' : ' primary', back );
		k.append( acts );
		c.openCard( k, acts, back );
		c.track( 'streak', 'day', d );

	}

	const got = () => { const s = st(); return !! s && ( s.last >= dayOf( Date.now() ) || s.n >= DAYS ); };
	function strip( box ) {

		if ( ! box ) return;
		const s = st(), n = s ? s.n : 0, m = nextOf( n ), got = !! s && ( s.last >= dayOf( Date.now() ) || n >= DAYS );
		box.innerHTML = ''; box.className = 'sk nav' + ( got ? ' got' : '' ); box.type = 'button';
		const a = el( 'span', 'sk-a' ), z = el( 'span', 'sk-z' );
		a.append( el( 'span', 'ui-label', t( '30 päeva seeria' ) ), el( 'b', '', n ? fill( 'Päev %n', { n } ) : t( 'Päev 1 ootab' ) ), el( 'small', '', ! account.user ? t( 'Logi sisse ja hakka koguma' ) : got ? t( 'Tänane kingitus on käes' ) : t( 'Tänane kingitus ootab' ) ) );
		const up = n < DAYS ? prize( n + 1 ) : null, zt = el( 'span', 'sk-zt' ); // what the next day gives
		zt.append( el( 'span', 'ui-label', up ? t( got ? 'Homme' : 'Täna' ) : t( 'Seeria täis' ) ), el( 'b', '', up ? up.name : t( 'Kõik 30 päeva' ) ), el( 'small', '', m ? m.d === n + 1 ? t( 'Suur päev' ) : fill( '%c, veel %d', { c: nameOf( m ), d: days( m.d - n ) } ) : t( 'Kõik on sinu garaažis' ) ) );
		if ( up ) zt.firstChild.append( chip( up ) );
		z.append( zt ); if ( up ) z.append( up.pic( 'sk-zp' ) );
		box.append( a, cells( n, got ? n : n + 1 ), z );
		box.setAttribute( 'aria-label', `${t( '30 päeva seeria' )}. ${a.querySelector( 'b' ).textContent}. ${zt.textContent}` );
		box.onclick = () => account.user ? card( { n, free: s ? s.free : FREE, fresh: false } ) : c.signIn();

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

	function card( j, at ) { // j.seen: come back to from a day's page, nothing is stamped or counted again; at: that day

		const n = j.n, m = nextOf( n ), hit = j.fresh && MILES.find( q => q.d === n ), won = hit && carOf( hit ), gift = j.fresh && giftAt( n );
		const k = el( 'div', 'sa-card sk-card' + ( j.fresh && ! j.seen ? ' fresh' : '' ) ), h = el( 'h3', '', won ? won.name : gift ? G.name( gift ) : n ? fill( 'Päev %n', { n } ) : t( 'Päev 1 ootab' ) ), head = el( 'div', 'sk-head' ), tx = el( 'div' ); h.id = 'sa-h';
		const top = el( 'div', 'sk-top' ); if ( won || gift ) top.append( chip( prize( n ) ) ); top.append( el( 'span', 'ui-label', won || gift ? fill( 'Päev %n', { n } ) : t( '30 päeva seeria' ) ) );
		tx.append( top, h );
		head.append( tx );
		if ( j.fresh ) {

			const x = el( 'b', 'sk-xp', '+' + ( calm() || j.seen ? j.xp : 0 ) + ' XP' ); head.append( x );
			if ( ! calm() && ! j.seen ) { const t0 = performance.now() + 450, run = () => { const f = Math.max( 0, Math.min( 1, ( performance.now() - t0 ) / 700 ) ); x.textContent = '+' + Math.round( j.xp * ( 1 - ( 1 - f ) ** 3 ) ) + ' XP'; if ( f < 1 && x.isConnected ) requestAnimationFrame( run ); }; requestAnimationFrame( run ); }

		}
		k.append( head );
		if ( won ) { const w = el( 'div', 'sk-won' ); w.append( pic( hit, 'sk-big' ) ); k.append( w ); }
		if ( gift ) {

			const w = el( 'div', 'sk-won gift' ), tx2 = el( 'p', '', j.dup ? fill( 'See on sul juba olemas, seega saad juurde +%x XP.', { x: DUP_XP } ) : t( { paint: 'Uus värv. Paned selle ükskõik millisele oma autole.', wrap: 'Uus kujundus. Paned selle ükskõik millisele oma autole.', sticker: 'Uus kleebis. Läheb mõlemale uksele, igale autole.', wheel: 'Uued veljed. Paned need ükskõik millisele oma autole.' }[ gift.kind ] ) );
			w.append( giftPic( gift, 'sk-big' ), tx2 ); k.append( w );

		}
		k.append( calendar( j ) );
		// what happened to the days in between, plainly
		const say = j.fell ? ( n > 1 ? fill( 'Olid %a. päeval ja vahele jäi liiga palju päevi. Jätkad %b. päevast, avatud autod jäid sulle.', { a: j.fell, b: n } ) : t( 'Vahele jäi liiga palju päevi, seeria algas uuesti.' ) )
			: j.used ? fill( 'Vahele jäi %u, selleks on vabad päevad. Alles on %f.', { u: days( j.used ), f: j.free } ) : n && n < DAYS ? fill( 'Vahele võib jääda %f, siis seeria ei katke.', { f: days( j.free ) } ) : '';
		if ( m ) {

			const up = prize( n + 1 ), r = el( 'p', 'sk-next' );
			r.append( el( 'span', '', t( got() ? 'Homme' : 'Täna' ) ), chip( up ), el( 'b', '', up.name ) );
			if ( m.d !== n + 1 ) r.append( el( 'span', '', fill( 'Järgmine auto: %c, veel %d', { c: nameOf( m ), d: days( m.d - n ) } ) ) );
			k.append( r );

		} else k.append( el( 'p', 'sk-say', t( 'Kõik 30 päeva on koos. Suur töö!' ) ) );
		if ( say ) k.append( el( 'p', 'sk-say', say ) );
		const acts = el( 'div', 'sa-acts' ), btn = ( s, cls, fn ) => { const b = el( 'button', 'nav ui-btn' + cls, s ); b.type = 'button'; b.onclick = fn; acts.append( b ); };
		if ( gift && ! j.dup && G.fits( gift ) ) btn( t( 'Pane autole' ), ' primary', () => { c.closeCard(); G.use( gift ); } );
		if ( won ) btn( t( 'Vaata autot' ), ' primary', () => { c.closeCard(); c.peekCar( hit.car ); } );
		btn( t( j.fresh ? 'Edasi' : 'Sulge' ), won || acts.childElementCount ? '' : ' primary', c.closeCard );
		k.append( acts );
		c.openCard( k, acts, null, at && k.querySelector( `[data-d="${at}"]` ) );
		if ( j.fresh && ! j.seen ) setTimeout( () => chime( won ), calm() ? 0 : 420 );

	}

	// the card waits for its place: the menu's home page, nothing else open over it
	function offer( j ) { clearInterval( wait ); const go = () => { if ( ! c.ready() ) return false; clearInterval( wait ); wait = null; shown = j.today; card( j ); return true; }; if ( ! go() ) wait = setInterval( go, 400 ); }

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
		if ( j.fresh && shown !== j.today ) offer( j );

	}

	return { strip, card, check };

}
