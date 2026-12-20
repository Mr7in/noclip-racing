// The emblem editor (Karjäär > the avatar, 14 Dec 2026, Martin: "like Battlefield 4, a tiny MS Paint"): up to 24 shapes on
// a square, each with its colour, size, turn, place and mirror. Every change is kept at once (this device, and the account
// a moment later); the same picture is the player's avatar everywhere and the sticker under the mirror of their car.
// Pad: every control is a .nav item; the sliders take left / right (`_side`, main.js navSide). Mouse and touch drag the
// shapes on the square. Built from the menu's own pieces (ui-tile, ui-label, ui-btn), styles in ui-v2.css "Emblem editor".

import { achName } from './achieve-page.js';
import { ACH_BY } from './achieve-list.js';
import { SHAPES, OWN_SHAPES, SWATCHES, MAX_LAYERS, layerSVG, emblemSVG, defaultEmblem } from './emblem.js';
import { ownEmblem, setOwnEmblem, emblemOf } from './avatar.js';

export function initEmblemEditor( c ) {

	const { root, t } = c;
	let L = [], sel = 0, hist = [], drag = null, saveT = 0;
	const el = ( tag, cls, txt ) => { const e = document.createElement( tag ); if ( cls ) e.className = cls; if ( txt !== undefined ) e.textContent = txt; return e; };
	const svgOf = ( inner, vb = '0 0 256 256' ) => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;

	root.innerHTML = '';
	const wrap = el( 'div', 'em-wrap' );
	// left: the square, the layers under it
	const left = el( 'div', 'em-left' ), board = el( 'div', 'ui-tile em-board' ), cv = el( 'div', 'em-cv' );
	const lhead = el( 'div', 'em-head' ), layers = el( 'div', 'em-layers' ), lcount = el( 'b', 'em-n' );
	lhead.append( el( 'span', 'ui-label', t( 'Kihid' ) ), lcount, el( 'small', '', t( 'Lohista kujundeid ruudul' ) ) );
	board.append( cv, lhead, layers );
	left.append( board );
	// middle: shapes, colours, the layer's sliders and actions
	const mid = el( 'div', 'em-mid' );
	const tShapes = el( 'div', 'ui-tile em-box' ), shapes = el( 'div', 'em-shapes' );
	tShapes.append( el( 'span', 'ui-label', t( 'Lisa kujund' ) ), shapes );
	const tCol = el( 'div', 'ui-tile em-box' ), sw = el( 'div', 'em-sw' ), own = el( 'label', 'em-own nav' ), pick = el( 'input' );
	pick.type = 'color'; own.append( el( 'span', '', t( 'Oma värv' ) ), pick );
	tCol.append( el( 'span', 'ui-label', t( 'Värv' ) ), sw, own );
	const tLay = el( 'div', 'ui-tile em-box' ), sliders = el( 'div', 'em-sliders' ), acts = el( 'div', 'em-acts' );
	tLay.append( el( 'span', 'ui-label', t( 'Valitud kujund' ) ), sliders, acts );
	mid.append( tShapes, tCol, tLay );
	// right: how it looks, done
	const right = el( 'div', 'em-right' ), tPrev = el( 'div', 'ui-tile em-box em-prev' );
	const pBig = el( 'span', 'ui-av xl' ), pChip = el( 'div', 'em-chip' ), pSmall = el( 'span', 'ui-av' ), pName = el( 'b' );
	pChip.append( pSmall, pName );
	const pRow = el( 'div', 'em-prow' ); pRow.append( pBig, pChip );
	tPrev.append( el( 'span', 'ui-label', t( 'Nii näevad teised' ) ), pRow );
	const tDo = el( 'div', 'em-do' ), done = el( 'button', 'ui-btn primary nav', t( 'Valmis' ) );
	const undo = el( 'button', 'ui-btn sm nav', t( 'Võta tagasi' ) ), rnd = el( 'button', 'ui-btn sm nav', t( 'Juhuslik' ) ), clr = el( 'button', 'ui-btn sm nav', t( 'Tühjenda' ) );
	const tSmall = el( 'div', 'em-acts' ); tSmall.append( undo, rnd, clr );
	tDo.append( tSmall, done );
	right.append( tPrev, tDo );
	wrap.append( left, mid, right );
	root.append( wrap );

	// ---- controls built once ----
	SHAPES.slice( 0, OWN_SHAPES ).forEach( ( S, i ) => {

		const b = el( 'button', 'em-shape nav' ); b.title = t( S.name ); b.setAttribute( 'aria-label', t( S.name ) );
		b.innerHTML = svgOf( `<g fill="currentColor">${S.svg}</g>`, '-60 -60 120 120' );
		b.onclick = () => add( i );
		shapes.append( b );

	} );
	// the icons of the player's own silver and gold achievements, newest rows filled in when the editor opens
	const tAch = el( 'div', 'ui-tile em-box em-achs' ), aLab = el( 'span', 'ui-label' ), aBox = el( 'div', 'em-shapes' ); tAch.append( aLab, aBox ); tShapes.after( tAch );
	function achShapes() {

		const N = c.achShapes ? c.achShapes() : [];
		aLab.textContent = `${t( 'Saavutuste kujundid' )} | ${N.length}/200`; aBox.innerHTML = '';
		if ( ! N.length ) aBox.append( el( 'small', 'em-none', t( 'Hõbedane saavutus avab siin oma ikooni.' ) ) );
		for ( const n of N ) {

			const i = OWN_SHAPES + n - 1, b = el( 'button', 'em-shape nav' ), name = achName( ACH_BY.get( n ) ); b.title = name; b.setAttribute( 'aria-label', name );
			b.innerHTML = svgOf( `<g fill="currentColor">${SHAPES[ i ].svg}</g>`, '-60 -60 120 120' );
			b.onclick = () => add( i ); aBox.append( b );

		}

	}
	for ( const col of SWATCHES ) {

		const b = el( 'button', 'em-swatch nav' ); b.style.background = col; b.dataset.c = col; b.setAttribute( 'aria-label', col );
		b.onclick = () => recolor( col );
		sw.append( b );

	}

	pick.oninput = () => recolor( pick.value, true );

	// the sliders: [ label, key, min, max, step, format ]
	const SL = [
		[ 'Suurus', 'k', 10, 250, 5, v => v + ' %' ],
		[ 'Pööre', 'r', 0, 355, 5, v => v + '°' ],
		[ 'Vasak – parem', 'x', 0, 256, 4, v => String( v - 128 ) ],
		[ 'Üles – alla', 'y', 0, 256, 4, v => String( v - 128 ) ],
	];
	const rows = SL.map( ( [ label, k, min, max, step, fmt ] ) => {

		const r = el( 'div', 'em-sl nav' ), inp = el( 'input' ), out = el( 'em' );
		r.tabIndex = 0; inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.tabIndex = - 1;
		r.append( el( 'span', '', t( label ) ), inp, out );
		const set = ( v, quiet ) => {

			const l = L[ sel ]; if ( ! l ) return;
			if ( k === 'r' ) v = ( ( v % 360 ) + 360 ) % 360; else v = Math.max( min, Math.min( max, v ) );
			if ( ! quiet ) mark( 'sl' + k );
			l[ k ] = Math.round( v ); changed();

		};
		inp.oninput = () => set( + inp.value );
		inp.onkeydown = e => e.stopPropagation();
		r._side = d => set( ( L[ sel ] ? L[ sel ][ k ] : 0 ) + d * step );
		sliders.append( r );
		return { r, inp, out, k, fmt };

	} );
	const act = ( label, fn ) => { const b = el( 'button', 'ui-btn sm nav', t( label ) ); b.onclick = fn; acts.append( b ); return b; };
	act( 'Peegelda', () => { const l = L[ sel ]; if ( ! l ) return; mark(); l.f = ! l.f; changed(); } );
	act( 'Kopeeri', () => { const l = L[ sel ]; if ( ! l || L.length >= MAX_LAYERS ) return; mark(); L.push( { ...l, x: Math.min( 256, l.x + 14 ), y: Math.min( 256, l.y + 14 ) } ); sel = L.length - 1; changed(); } );
	act( 'Ette', () => { if ( sel >= L.length - 1 ) return; mark(); [ L[ sel ], L[ sel + 1 ] ] = [ L[ sel + 1 ], L[ sel ] ]; sel ++; changed(); } );
	act( 'Taha', () => { if ( sel <= 0 ) return; mark(); [ L[ sel ], L[ sel - 1 ] ] = [ L[ sel - 1 ], L[ sel ] ]; sel --; changed(); } );
	act( 'Kustuta', () => { if ( ! L[ sel ] ) return; mark(); L.splice( sel, 1 ); sel = Math.min( sel, L.length - 1 ); changed(); } );

	undo.onclick = () => { const h = hist.pop(); if ( ! h ) return; L = h.L; sel = Math.min( h.sel, L.length - 1 ); changed(); };
	rnd.onclick = () => { mark(); L = defaultEmblem( Math.floor( Math.random() * 4294967296 ) ); sel = L.length - 1; changed(); };
	clr.onclick = () => { mark(); L = [ { s: 2, x: 128, y: 128, k: 250, r: 0, c: '#2a2e35', f: false } ]; sel = 0; changed(); };
	done.onclick = () => c.back();

	// ---- history: one step per action; a slider or picker drag is one step while it goes on ----
	let lastMark = '', lastAt = 0;
	function mark( key = '' ) {

		const now = performance.now();
		if ( key && key === lastMark && now - lastAt < 1200 ) { lastAt = now; return; }
		lastMark = key; lastAt = now;
		hist.push( { L: L.map( l => ( { ...l } ) ), sel } );
		if ( hist.length > 40 ) hist.shift();

	}

	function add( s ) {

		if ( L.length >= MAX_LAYERS ) return;
		mark();
		const prev = L[ sel ];
		L.push( { s, x: 128, y: 128, k: 90, r: 0, c: prev ? prev.c : '#f5b041', f: false } );
		sel = L.length - 1; changed();

	}

	function recolor( col, live ) {

		const l = L[ sel ]; if ( ! l ) return;
		mark( live ? 'pick' : '' );
		l.c = col.toLowerCase(); changed();

	}

	// ---- drawing ----
	function draw() {

		const l = L[ sel ];
		const ring = l ? `<circle cx="${l.x}" cy="${l.y}" r="${Math.max( 10, Math.round( 0.6 * l.k ) )}" fill="none" stroke="#f5b041" stroke-width="2" stroke-dasharray="6 5" pointer-events="none"/>` : '';
		cv.innerHTML = `<svg viewBox="0 0 256 256" aria-label="${t( 'Embleem' )}"><rect width="256" height="256" fill="#1d2027"/>${L.map( ( q, i ) => layerSVG( q, ` data-i="${i}"` ) ).join( '' )}${ring}</svg>`;
		lcount.textContent = `${L.length} / ${MAX_LAYERS}`;
		layers.innerHTML = '';
		L.forEach( ( q, i ) => {

			const b = el( 'button', 'em-layer nav' ); b.setAttribute( 'aria-pressed', i === sel );
			b.innerHTML = svgOf( layerSVG( { ...q, x: 128, y: 128, k: 190, r: q.r } ) );
			b.append( el( 'small', '', String( i + 1 ) ) );
			b.onclick = () => { sel = i; draw(); };
			layers.append( b );

		} );
		for ( const R of rows ) { const v = l ? l[ R.k ] : 0; R.inp.value = v; R.out.textContent = l ? R.fmt( v ) : '–'; R.r.classList.toggle( 'off', ! l ); }
		for ( const b of sw.children ) b.setAttribute( 'aria-pressed', !! l && b.dataset.c === l.c );
		if ( l && /^#[0-9a-f]{6}$/.test( l.c ) ) pick.value = l.c;
		const me = { u: c.user() || '', L: L.length ? L : emblemOf( c.user() ) };
		pBig.innerHTML = emblemSVG( me.L ); pSmall.innerHTML = emblemSVG( me.L );
		pName.textContent = c.user() || t( 'Külaline' );
		undo.classList.toggle( 'off', ! hist.length );

	}

	function changed() {

		draw();
		setOwnEmblem( L.length ? L.map( l => ( { ...l } ) ) : null );
		c.changed && c.changed();

	}

	// ---- dragging on the square (mouse, touch) ----
	const pt = e => { const s = cv.querySelector( 'svg' ), r = s.getBoundingClientRect(); return { x: ( e.clientX - r.left ) / r.width * 256, y: ( e.clientY - r.top ) / r.height * 256 }; };
	cv.addEventListener( 'pointerdown', e => {

		const g = e.target.closest( 'g[data-i]' );
		const p = pt( e );
		if ( g ) sel = + g.dataset.i;
		else { // nothing under the finger: the nearest shape whose ring it is in
			let best = - 1, bd = 1e9;
			L.forEach( ( q, i ) => { const d = Math.hypot( q.x - p.x, q.y - p.y ); if ( d < 0.6 * q.k && d < bd ) { bd = d; best = i; } } );
			if ( best < 0 ) return;
			sel = best;
		}
		mark();
		drag = { dx: p.x - L[ sel ].x, dy: p.y - L[ sel ].y, id: e.pointerId };
		cv.setPointerCapture( e.pointerId );
		draw();
		e.preventDefault();

	} );
	cv.addEventListener( 'pointermove', e => {

		if ( ! drag || e.pointerId !== drag.id ) return;
		const p = pt( e ), l = L[ sel ];
		l.x = Math.round( Math.max( 0, Math.min( 256, p.x - drag.dx ) ) ); l.y = Math.round( Math.max( 0, Math.min( 256, p.y - drag.dy ) ) );
		draw();

	} );
	const up = () => { if ( drag ) { drag = null; changed(); } };
	cv.addEventListener( 'pointerup', up ); cv.addEventListener( 'pointercancel', up );
	// the wheel turns the shape under the pointer; with Shift it sizes it
	cv.addEventListener( 'wheel', e => {

		const l = L[ sel ]; if ( ! l ) return;
		e.preventDefault(); mark( 'wheel' );
		if ( e.shiftKey ) l.k = Math.max( 10, Math.min( 250, l.k - Math.sign( e.deltaY ) * 5 ) ); else l.r = ( ( l.r + Math.sign( e.deltaY ) * 5 ) % 360 + 360 ) % 360;
		changed();

	}, { passive: false } );

	return {
		// opened: start from the player's own emblem, or the one they have by default
		open() {

			const o = ownEmblem();
			L = ( o || emblemOf( c.user() ) ).map( l => ( { ...l } ) );
			sel = L.length - 1; hist = []; achShapes();
			draw();

		},
		get first() { return shapes.firstChild; },
	};

}
