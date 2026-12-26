// The daily streak on screen (Martin, 26 Dec 2026: "the first thing a player sees after signing in, what brings them back every day"):
//   strip( box )   the row on top of Avaleht: the day, thirty steps with the cars on them, the next car
//   card( j )      the day's card: today's step is stamped, the XP counts up, a milestone brings its car out. Once a day by itself,
//                  any time from the strip. Rules and days: src/streak-core.js and POST /api/streak. Notes: .claude/rules/streak.md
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
	const giftPic = ( g, cls ) => { const [ k, at ] = G.pic( g ), i = el( 'span', cls + ' sk-g ' + k ); i.style.backgroundPosition = at; return i; };
	// what a day gives, car or gift: { pic, name, kind }
	const prize = d => { const m = MILES.find( q => q.d === d ), g = giftAt( d ); return m ? { pic: k => pic( m, k ), name: nameOf( m ), kind: t( 'Uus auto' ) } : g ? { pic: k => giftPic( g, k ), name: G.name( g ), kind: G.kind( g ) } : null; };
	const cells = ( n, now, full ) => {

		const g = el( 'span', 'sk-days' );
		for ( let d = 1; d <= DAYS; d ++ ) {

			const m = MILES.find( q => q.d === d ), b = el( 'span', 'sk-d' + ( d <= n ? ' on' : '' ) + ( d === now ? ' now' : '' ) + ( m ? ' m' : '' ) );
			const gf = giftAt( d );
			if ( m ) b.append( pic( m, 'sk-pic' ) ); else if ( full ) b.append( giftPic( gf, 'sk-pic' ) ); else b.append( el( 'em', 'k-' + gf.kind ) );
			b.append( el( 'i', '', d ) ); if ( full ) b.title = `${d}. ${prize( d ).kind}: ${prize( d ).name}`;
			g.append( b );

		}
		return g;

	};

	const got = () => { const s = st(); return !! s && ( s.last >= dayOf( Date.now() ) || s.n >= DAYS ); };
	function strip( box ) {

		if ( ! box ) return;
		const s = st(), n = s ? s.n : 0, m = nextOf( n ), got = !! s && ( s.last >= dayOf( Date.now() ) || n >= DAYS );
		box.innerHTML = ''; box.className = 'sk nav' + ( got ? ' got' : '' ); box.type = 'button';
		const a = el( 'span', 'sk-a' ), z = el( 'span', 'sk-z' );
		a.append( el( 'span', 'ui-label', t( '30 päeva seeria' ) ), el( 'b', '', n ? fill( 'Päev %n', { n } ) : t( 'Päev 1 ootab' ) ), el( 'small', '', ! account.user ? t( 'Logi sisse ja hakka koguma' ) : got ? t( 'Tänane kingitus on käes' ) : t( 'Tänane kingitus ootab' ) ) );
		const up = n < DAYS ? prize( n + 1 ) : null, zt = el( 'span', 'sk-zt' ); // what the next day gives
		zt.append( el( 'span', 'ui-label', up ? `${t( got ? 'Homme' : 'Täna' )}: ${up.kind}` : t( 'Seeria täis' ) ), el( 'b', '', up ? up.name : t( 'Kõik 30 päeva' ) ), el( 'small', '', m ? m.d === n + 1 ? t( 'Suur päev' ) : fill( '%c, veel %d', { c: nameOf( m ), d: days( m.d - n ) } ) : t( 'Kõik on sinu garaažis' ) ) );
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

	function card( j ) {

		const n = j.n, m = nextOf( n ), hit = j.fresh && MILES.find( q => q.d === n ), won = hit && carOf( hit ), gift = j.fresh && giftAt( n );
		const k = el( 'div', 'sa-card sk-card' + ( j.fresh ? ' fresh' : '' ) ), h = el( 'h3', '', won ? won.name : gift ? G.name( gift ) : n ? fill( 'Päev %n', { n } ) : t( 'Päev 1 ootab' ) ), head = el( 'div', 'sk-head' ), tx = el( 'div' ); h.id = 'sa-h';
		tx.append( el( 'span', 'ui-label', won ? fill( 'Päev %n, uus auto', { n } ) : gift ? `${fill( 'Päev %n', { n } )}: ${G.kind( gift )}` : t( '30 päeva seeria' ) ), h );
		head.append( tx );
		if ( j.fresh ) {

			const x = el( 'b', 'sk-xp', '+' + ( calm() ? j.xp : 0 ) + ' XP' ); head.append( x );
			if ( ! calm() ) { const t0 = performance.now() + 450, run = () => { const f = Math.max( 0, Math.min( 1, ( performance.now() - t0 ) / 700 ) ); x.textContent = '+' + Math.round( j.xp * ( 1 - ( 1 - f ) ** 3 ) ) + ' XP'; if ( f < 1 && x.isConnected ) requestAnimationFrame( run ); }; requestAnimationFrame( run ); }

		}
		k.append( head );
		if ( won ) { const w = el( 'div', 'sk-won' ); w.append( pic( hit, 'sk-big' ) ); k.append( w ); }
		if ( gift ) {

			const w = el( 'div', 'sk-won gift' ), tx2 = el( 'p', '', j.dup ? fill( 'See on sul juba olemas, seega saad juurde +%x XP.', { x: DUP_XP } ) : t( { paint: 'Sobib kõikidele autodele. Leiad garaažist värvi alt.', wrap: 'Sobib kõikidele autodele. Leiad garaažist värvi alt.', sticker: 'Mõlemale uksele, igale autole. Leiad garaažist värvi alt.', wheel: 'Sinu oma, igale autole. Leiad garaažist velgede alt.' }[ gift.kind ] ) );
			w.append( giftPic( gift, 'sk-big' ), tx2 ); k.append( w );

		}
		k.append( cells( n, j.fresh ? n : 0, true ) );
		// what happened to the days in between, plainly
		const say = j.fell ? ( n > 1 ? fill( 'Olid %a. päeval ja vahele jäi liiga palju päevi. Jätkad %b. päevast, avatud autod jäid sulle.', { a: j.fell, b: n } ) : t( 'Vahele jäi liiga palju päevi, seeria algas uuesti.' ) )
			: j.used ? fill( 'Vahele jäi %u, selleks on vabad päevad. Alles on %f.', { u: days( j.used ), f: j.free } ) : n && n < DAYS ? fill( 'Vahele võib jääda %f, siis seeria ei katke.', { f: days( j.free ) } ) : '';
		if ( m ) {

			const from = MILES.reduce( ( a, q ) => q.d <= n ? q.d : a, 0 ), r = el( 'div', 'sk-next' ), b = el( 'span', 'ui-bar' ), i = el( 'i' ), q = el( 'div' ), up = prize( n + 1 );
			i.style.width = ( n - from ) / ( m.d - from ) * 100 + '%'; b.append( i );
			q.append( el( 'span', 'ui-label', `${t( got() ? 'Homme' : 'Täna' )}: ${up.kind}, +${xpOf( n + 1 )} XP` ), el( 'b', '', up.name ), b, el( 'small', '', m.d === n + 1 ? t( 'Suur päev' ) : fill( 'Järgmine auto: %c, veel %d', { c: nameOf( m ), d: days( m.d - n ) } ) ) );
			r.append( up.pic( 'sk-np' ), q ); k.append( r );

		} else k.append( el( 'p', 'sk-say', t( 'Kõik 30 päeva on koos. Suur töö!' ) ) );
		if ( say ) k.append( el( 'p', 'sk-say', say ) );
		const acts = el( 'div', 'sa-acts' ), btn = ( s, cls, fn ) => { const b = el( 'button', 'nav ui-btn' + cls, s ); b.type = 'button'; b.onclick = fn; acts.append( b ); };
		if ( gift && ! j.dup && G.fits( gift ) ) btn( t( 'Pane autole' ), ' primary', () => { c.closeCard(); G.use( gift ); } );
		if ( won ) btn( t( 'Vaata autot' ), ' primary', () => { c.closeCard(); c.peekCar( hit.car ); } );
		btn( t( j.fresh ? 'Edasi' : 'Sulge' ), won || acts.childElementCount ? '' : ' primary', c.closeCard );
		k.append( acts );
		c.openCard( k, acts );
		if ( j.fresh ) setTimeout( () => chime( won ), calm() ? 0 : 420 );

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
