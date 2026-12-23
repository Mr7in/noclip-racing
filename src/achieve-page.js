// Karjäär > Saavutused: the page of the 200 achievements, and the small notice when one is reached (Martin, 20 Dec 2026).
// Everything is on show from the start with what to do for it. Data: achievements.js (`ach`), icons: achieve-icons.js.
// Left the groups, middle the cards, right the picked one: its three tiers, how many players have it, what it gives.
import { t, getLang } from './i18n.js';
import { ACH, ACH_BY, GROUPS } from './achieve-list.js';
import { achIcon } from './achieve-icons.js';
import { doneText } from './achieve-done.js';
import { LEVELS } from './courier.js';
import { CLASSES } from './boonus.js';

const el = ( tag, cls, text ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( text !== undefined && text !== null ) e.textContent = text; return e; };
const en = () => getLang() === 'en';
export const achName = a => en() ? a.en : a.name;
export const achWhat = a => en() ? a.whatEn : a.what;
const TIER = [ '', 'Pronks', 'Hõbe', 'Kuld' ];
export const tierName = k => t( TIER[ k ] );

// the badge: the icon on a plate in the tier's metal (0 = not reached: an outline)
export function achBadge( n, tier, cls = '' ) { const b = el( 'span', 'ab t' + tier + ( cls ? ' ' + cls : '' ) ); b.innerHTML = achIcon( n ); return b; }

const num = ( v, d = 0 ) => ( Math.floor( v * 10 ** d + 1e-6 ) / 10 ** d ).toLocaleString( en() ? 'en-GB' : 'et-EE', { maximumFractionDigits: d } );
export function fmtVal( a, v, round ) {

	if ( v === null || v === undefined ) return '–';
	if ( a.unit === 'polt' ) return LEVELS[ Math.min( LEVELS.length - 1, v ) ].name[ en() ? 1 : 0 ];
	if ( a.unit === 'bk' ) return CLASSES[ v ] || '–';
	const small = ! round && a.unit && a.unit !== 'p' && v < 100 && ! Number.isInteger( v );
	return num( v, small ? 1 : 0 ) + ( a.unit === '€' ? ' €' : a.unit && a.unit !== 'p' ? ' ' + a.unit : '' );

}

// o: { $, ach, stats() -> Promise { n, s: [ [ bronze, silver, gold ] ... ] } | null, user(), changed() }
export function initAchPage( o ) {

	const { $, ach } = o;
	let group = 'near', pick = 0, stats = null, statsAt = 0;

	const near = () => ACH.map( a => [ a, ach.next( a ) ] ).filter( q => q[ 1 ] && q[ 1 ].f > 0 ).sort( ( a, b ) => b[ 1 ].f - a[ 1 ].f ).slice( 0, 12 ).map( q => q[ 0 ] );
	const listOf = id => id === 'near' ? near() : id === 'all' ? ACH : id === 'have' ? ACH.filter( a => ach.tier( a.n ) > 0 ) : ( GROUPS.find( g => g.id === id ) || GROUPS[ 0 ] ).items;
	const share = ( n, k ) => { // the share of players with tier k or better
		if ( ! stats || ! stats.n || ! stats.s[ n - 1 ] ) return null;
		const s = stats.s[ n - 1 ]; let q = 0; for ( let i = k - 1; i < 3; i ++ ) q += s[ i ];
		return q / stats.n * 100;
	};
	const pct = v => v === null ? '' : v > 0 && v < 1 ? '< 1 %' : Math.round( v ) + ' %';

	function card( a ) {

		const k = ach.tier( a.n ), nx = ach.next( a ), b = el( 'button', 'acard nav t' + k + ( a.n === pick ? ' on' : '' ) ), tx = el( 'span', 'tx' );
		b.dataset.n = a.n;
		tx.append( el( 'b', '', achName( a ) ), el( 'small', '', achWhat( a ) ) );
		const ln = el( 'span', 'ln' );
		if ( nx ) {

			const bar = el( 'span', 'ui-bar' ), i = el( 'i' ); i.style.width = ( nx.f * 100 ).toFixed( 1 ) + '%'; bar.append( i );
			ln.append( bar, el( 'em', '', a.tiers.length === 1 && a.unit === '' ? t( 'ühekordne' ) : a.low && nx.v === null ? fmtVal( a, nx.to, true ) : `${fmtVal( a, nx.v )} / ${nx.to === null ? '…' : fmtVal( a, nx.to, true )}` ) );

		} else ln.append( el( 'em', 'done', t( 'Käes' ) ) );
		tx.append( ln );
		b.append( achBadge( a.n, k ), tx );
		b.onclick = () => { pick = a.n; for ( const q of $( 'ach' ).querySelectorAll( '.acard' ) ) q.classList.toggle( 'on', q === b ); detail(); if ( document.body.classList.contains( 'nrw' ) ) $( 'ach' ).querySelector( '.adet' ).scrollIntoView( { block: 'nearest' } ); };
		return b;

	}

	function detail() {

		const box = $( 'ach' ).querySelector( '.adet' ); if ( ! box ) return;
		box.innerHTML = '';
		const a = ACH_BY.get( pick ); box.hidden = ! a; if ( ! a ) return;
		const k = ach.tier( a.n ), { v, T } = ach.value( a ), one = T.length === 1;
		const head = el( 'div', 'ah' ), tx = el( 'div' );
		tx.append( el( 'h3', '', achName( a ) ), el( 'p', '', achWhat( a ) ) );
		head.append( achBadge( a.n, k, 'xl' ), tx ); box.append( head );
		const rows = el( 'div', 'arows' );
		for ( const i of one ? [ 3 ] : [ 1, 2, 3 ] ) {

			const r = el( 'div', 'arow t' + i + ( k >= i ? ' has' : '' ) ), to = T[ one ? 0 : i - 1 ], s = share( a.n, i );
			r.append( el( 'i' ), el( 'b', '', tierName( i ) ), el( 'span', '', one && ! a.unit ? t( 'ühekordne' ) : to === null ? '…' : ( a.low && a.unit === 's' ? t( 'alla' ) + ' ' : '' ) + fmtVal( a, to, true ) ), el( 'em', '', s === null ? '' : pct( s ) ) );
			rows.append( r );

		}
		box.append( rows );
		const s = share( a.n, 1 );
		if ( s !== null ) box.append( el( 'p', 'ashare', t( 'Olemas %n mängijatest' ).replace( '%n', pct( s ) ) ) );
		if ( ! ( one && ! a.unit ) ) box.append( el( 'p', 'anow', `${t( 'Sinul praegu' )}: ${a.low && v === null ? '–' : fmtVal( a, v )}` ) );
		box.append( el( 'p', 'agive', one ? t( 'Annab embleemi kujundi ja tiitli' ) : t( 'Hõbe annab embleemi kujundi, kuld tiitli' ) ) );
		const act = el( 'div', 'aact' );
		const btn = ( label, fn, primary ) => { const b = el( 'button', 'ui-btn nav' + ( primary ? ' primary' : '' ), label ); b.onclick = () => { fn(); o.changed(); detail(); head5(); const q = [ ...box.querySelectorAll( '.ui-btn' ) ].find( e => e.dataset.k === b.dataset.k ); if ( q && b.classList.contains( 'focus' ) ) q.classList.add( 'focus' ); }; act.append( b ); return b; };
		if ( k ) btn( ach.pins.includes( a.n ) ? t( 'Võta profiililt ära' ) : t( 'Näita profiilil' ), () => ach.pin( a.n ), ! ach.pins.includes( a.n ) ).dataset.k = 'pin';
		if ( k === 3 ) btn( ach.title === a.n ? t( 'Võta tiitel maha' ) : t( 'Kasuta tiitlina' ), () => ach.setTitle( a.n ) ).dataset.k = 'title';
		if ( act.children.length ) box.append( act );

	}

	// the line at the top: how many of each metal, the three on the profile
	function head5() {

		const h = $( 'ach' ).querySelector( '.asum' ); if ( ! h ) return;
		h.innerHTML = '';
		const C = ach.counts(), big = el( 'div', 'abig' );
		big.append( el( 'b', '', String( C.any ) ), el( 'span', '', `/ ${C.all}` ) ); h.append( big );
		for ( const [ k, n ] of [ [ 3, C.gold ], [ 2, C.silver ], [ 1, C.bronze ] ] ) { const d = el( 'div', 'amet t' + k ); d.append( el( 'i' ), el( 'b', '', String( n ) ), el( 'span', '', tierName( k ) ) ); h.append( d ); }
		const pins = el( 'div', 'apins' ); pins.append( el( 'span', 'ui-label', t( 'Profiilil' ) ) );
		for ( let i = 0; i < 3; i ++ ) { const n = ach.pins[ i ]; pins.append( n ? achBadge( n, ach.tier( n ) ) : el( 'span', 'ab empty' ) ); }
		h.append( pins );

	}

	function cards() {

		const g = $( 'ach' ).querySelector( '.agrid' ), L = listOf( group );
		g.innerHTML = '';
		if ( ! L.some( a => a.n === pick ) ) pick = L.length ? L[ 0 ].n : 0;
		for ( const a of L ) g.append( card( a ) );
		if ( ! L.length ) g.append( el( 'p', 'anone', t( 'Siin pole veel midagi. Sõida natuke ringi.' ) ) );
		g.scrollTop = 0;
		detail();

	}

	function render() {

		const box = $( 'ach' ), keep = group;
		ach.check( true );
		box.innerHTML = '';
		box.append( el( 'div', 'asum' ) );
		const cols = el( 'div', 'acols' ), nav = el( 'div', 'agroups' ); nav.setAttribute( 'role', 'tablist' );
		const tab = ( id, name, sub ) => { const b = el( 'button', 'agr nav' ); b.setAttribute( 'role', 'tab' ); b.setAttribute( 'aria-selected', id === group ); b.append( el( 'b', '', name ), el( 'em', '', sub ) ); b.onclick = () => { group = id; for ( const q of nav.children ) q.setAttribute( 'aria-selected', q === b ); cards(); }; nav.append( b ); };
		if ( keep === 'near' && ! near().length ) group = 'all';
		tab( 'near', t( 'Peaaegu käes' ), '' ); tab( 'have', t( 'Käes' ), String( ach.counts().any ) ); tab( 'all', t( 'Kõik' ), String( ACH.length ) );
		for ( const g of GROUPS ) tab( g.id, en() ? g.en : g.name, `${g.items.filter( a => ach.tier( a.n ) > 0 ).length}/${g.items.length}` );
		const grid = el( 'div', 'agrid' ), det = el( 'div', 'adet' );
		cols.append( nav, grid, det ); box.append( cols );
		head5(); cards();
		if ( Date.now() - statsAt > 600000 ) { statsAt = Date.now(); o.stats().then( s => { if ( s && s.n ) { stats = s; detail(); } else statsAt = 0; } ).catch( () => { statsAt = 0; } ); }

	}

	return { render, open( n ) { pick = n; group = ( GROUPS.find( g => g.items.some( a => a.n === n ) ) || GROUPS[ 0 ] ).id; render(); } };

}

// The notice: a slim row at the top, never over the road and never a pause (the unlock notice's rule, 5 Dec 2026). What comes
// in during a run waits for its end; more than three at once (the first day, another device's save) is one line.
// Under the name it says what was done and how far along that is (Martin, 23 Dec 2026): the number counts up ("100 puud"), the
// tier just reached fills in its metal, the next one shows how much of it is there already.
// o: { $, top(), busy() -> true while nothing may show, sound(), ach }
export function initAchNotice( o ) {

	const q = []; let left = 0, gap = 0, run = null; // run: the number counting up { el, from, to, fmt, t }
	const COUNT = 1.1, still = matchMedia( '(prefers-reduced-motion:reduce)' );
	const box = o.$( 'achn' );
	// Phones (21 Dec 2026, Martin): the notice in the middle hid the road. On a touch screen it is a thin strip at the very top
	// edge that stands in for the top HUD (mode box, street name, XP chip) while it shows; CSS body.touch #achn places it.
	const phone = () => document.body.classList.contains( 'touch' );
	const place = () => { box.style.top = phone() ? '' : o.top() + 'px'; };
	function show( badge, small, name, sub, prog ) {

		box.innerHTML = '';
		const tx = el( 'span', 'tx' ); tx.append( el( 'small', '', small ), el( 'b', '', name ) ); if ( prog ) tx.append( prog ); if ( sub && ! phone() ) tx.append( el( 'span', 'sub', sub ) );
		box.append( badge, tx );
		if ( prog ) { // measured once with the final number in it

			const dn = prog.querySelector( '.ln .dn' ), em = prog.querySelector( 'em' );
			if ( em && dn.scrollWidth > dn.clientWidth ) em.remove(); // a narrow strip: what was done matters more than what is next
			if ( run ) { run.el.style.minWidth = Math.ceil( run.el.offsetWidth ) + 'px'; run.el.textContent = run.fmt( run.from ); } // the row keeps its width while the number grows

		}
		place(); box.classList.add( 'on' ); document.body.classList.add( 'achn-on' ); left = ( phone() ? 3.5 : 4.5 ) + ( prog ? 1 : 0 ); o.sound();

	}

	// what was done: the number with its words, the bar of tiers under it. k: the tier just reached
	function progress( a, k ) {

		const { v: now, T } = o.ach.value( a ), one = T.length === 1, i = one ? 0 : k - 1, to = T[ i ];
		const p = el( 'span', 'pr t' + k ), ln = el( 'span', 'ln' ); run = null;
		// a place on a board can be lost again before the notice shows: never less than what the medal asked for
		const v = to === null ? now : now === null ? to : a.low ? Math.min( now, to ) : Math.max( now, to );
		const d = doneText( a.n, a.unit ? v : Math.floor( v ), en() );
		if ( d.whole ) { p.append( el( 'span', 'dn', d.text ) ); return p; }
		const round = v >= 100 || Math.abs( v - Math.round( v ) ) < 0.05, fmt = x => fmtVal( a, x, round ), n = el( 'b', 'nr', fmt( v ) );
		ln.append( n, el( 'span', 'dn', d.text ) );
		if ( ! a.low && a.unit !== 'bk' && a.unit !== 'polt' && ! still.matches ) {

			run = { el: n, from: i > 0 && T[ i - 1 ] < v ? T[ i - 1 ] : 0, to: v, fmt, t: 0 };

		}
		const nx = ! one && k < 3 ? o.ach.next( a ) : null; // (it is past k already when two tiers came at once)
		if ( nx && nx.tier === k + 1 && nx.to !== null ) ln.append( el( 'em', 't' + nx.tier, `${tierName( nx.tier )} ${fmtVal( a, nx.to, true )}` ) );
		p.append( ln );
		if ( ! one ) {

			const bar = el( 'span', 'seg' );
			for ( let j = 1; j <= 3; j ++ ) {

				const s = el( 'i', 't' + j + ( j < k ? ' had' : j === k ? ' got' : j === k + 1 && nx && nx.tier === j ? ' nxt' : '' ) ), f = el( 'u' );
				if ( j === k + 1 && nx && nx.tier === j ) f.style.setProperty( '--f', nx.f.toFixed( 3 ) );
				s.append( f ); bar.append( s );

			}
			p.append( bar );

		}
		return p;

	}

	return {
		push( list, first ) {

			for ( const [ a, k ] of list ) { const i = q.findIndex( e => e.a === a ); if ( i >= 0 ) q[ i ].k = k; else q.push( { a, k } ); }
			if ( first ) q.first = true;

		},
		tick( dt ) {

			if ( run ) {

				run.t = Math.min( 1, run.t + dt / COUNT );
				const s = run.fmt( run.from + ( run.to - run.from ) * ( 1 - ( 1 - run.t ) ** 3 ) );
				if ( s !== run.el.textContent ) run.el.textContent = s;
				if ( run.t >= 1 ) run = null;

			}
			if ( left > 0 ) { left -= dt; place(); if ( left <= 0 ) { box.classList.remove( 'on' ); document.body.classList.remove( 'achn-on' ); gap = 0.5; } return; }
			if ( ( gap -= dt ) > 0 || ! q.length || o.busy() ) return;
			if ( q.length > 3 ) {

				const n = q.length, best = q.reduce( ( a, b ) => b.k > a.k ? b : a ), first = q.first;
				q.length = 0; q.first = false; run = null;
				show( achBadge( best.a.n, best.k ), t( 'Saavutused' ), t( first ? 'Sul on juba %n saavutust' : '%n uut saavutust' ).replace( '%n', n ), t( 'Vaata: Karjäär > Saavutused' ) );
				return;

			}
			const { a, k } = q.shift(); q.first = false;
			show( achBadge( a.n, k ), `${t( 'Saavutus' )} | ${tierName( k )}`, achName( a ), a.tiers.length === 1 ? t( 'Uus tiitel ja embleemi kujund' ) : k === 3 ? t( 'Uus tiitel' ) : k === 2 ? t( 'Uus embleemi kujund' ) : '', progress( a, k ) );

		},
	};

}
