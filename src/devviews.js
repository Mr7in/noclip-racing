// /map/dev/?kiht=views: every viewpoint (src/poi-data.json) on the photo map, with the flight the game makes there, for Martin to
// correct by hand (23 Dec 2026). He drags the pillar, the camera and what it looks at; each change is saved at once in D1
// (`devviews`, GET /api/dev/views, POST /api/dev/view). Nothing here changes the game: Claude reads the rows and builds from them.
// Pictures: scripts/poi/flights.py -> public/dev-views/<index>.webp (start, middle, end of the flight in one strip).
import POI from './poi-data.json';
import INFO from './devviews-data.json'; // [ verdict 0 good / 1 so-so / 2 bad, remark ] a viewpoint, from the pictures
const OWN = { 'Pakri tuletorn': [ [ - 40560, 5500 ], [ - 40112, 5672 ], [ - 39880, 5756 ] ] }; // src/pakri.js SHOT: a camera of its own
const ST = { ok: 'Korras', muuda: 'Muuda', kustuta: 'Kustuta' };
const VC = [ '#7ccf6a', '#f5b041', '#ff6a5a' ];

// the game's flight (src/main.js updateCamera, game.cine) seen from above: where the camera is at e = 0..1 and the way it looks
function flight( v, e ) {

	const own = OWN[ v[ 0 ] ];
	if ( own ) { const [ a, b, t ] = own, x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * e, z = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * e, l = Math.hypot( t[ 0 ] - x, t[ 1 ] - z ); return { x, z, dx: ( t[ 0 ] - x ) / l, dz: ( t[ 1 ] - z ) / l }; }
	const l = Math.hypot( v[ 4 ] - v[ 1 ], v[ 5 ] - v[ 2 ] ) || 1, th = Math.atan2( ( v[ 1 ] - v[ 4 ] ) / l, ( v[ 2 ] - v[ 5 ] ) / l ) + e * 1.9, R = 52 + e * 62;
	return { x: v[ 1 ] + Math.sin( th ) * R, z: v[ 2 ] + Math.cos( th ) * R, dx: - Math.sin( th ), dz: - Math.cos( th ) };

}

export function makeViews( { $, api, esc, toPx, redraw, center, cv } ) {

	const edits = new Map(); // id -> d
	let sel = null, placing = false, timer = 0, due = null, state = '';
	const all = () => [ ...POI.views.map( ( v, i ) => ( { id: String( i ), n: i + 1, v, name: v[ 0 ], x: v[ 1 ], z: v[ 2 ] } ) ),
		...[ ...edits ].filter( ( [ id ] ) => id[ 0 ] === 'n' ).map( ( [ id, d ], k ) => ( { id, n: POI.views.length + k + 1, v: null, name: d.name || 'Uus huvipunkt', x: d.x, z: d.z } ) ) ];
	const get = id => all().find( q => q.id === id );
	const ed = id => edits.get( id ) || {};
	const pos = q => { const d = ed( q.id ); return d.x != null ? { x: d.x, z: d.z } : { x: q.x, z: q.z }; };
	// the camera and its target: what he set, else a first guess to take hold of (the flight's end, the pillar itself)
	const cam = q => ed( q.id ).cam || ( q.v ? ( f => [ f.x, f.z, 42 ] )( flight( q.v, 1 ) ) : [ pos( q ).x + 80, pos( q ).z + 80, 42 ] );
	const aim = q => { const p = pos( q ); return ed( q.id ).aim || [ p.x, p.z, 8 ]; };

	async function save( id ) {

		const d = edits.get( id ); state = 'Salvestan…'; count();
		try { await api( 'dev/view', { body: { id, d: d && Object.keys( d ).length ? d : null } } ); state = 'Salvestatud'; } catch ( e ) { state = 'EI SALVESTUNUD: ' + e.message; }
		count();

	}
	const set = ( id, patch, wait = 0 ) => {

		const d = { ...ed( id ), ...patch };
		for ( const k of Object.keys( d ) ) if ( d[ k ] == null || d[ k ] === '' ) delete d[ k ];
		edits.set( id, d ); redraw(); clearTimeout( timer );
		if ( due && due !== id ) save( due ); // a change of another point still waiting goes out now
		due = id;
		if ( wait >= 0 ) timer = setTimeout( () => { due = null; save( id ); }, wait );

	};
	function count() { const n = [ ...edits.values() ].filter( d => d.st ).length; $( 'count' ).textContent = `${POI.views.length} huvipunkti | üle vaadatud ${n}${state ? ' | ' + state : ''}`; }

	function render() {

		count();
		$( 'list' ).innerHTML = all().map( q => {

			const d = ed( q.id ), i = INFO[ q.id ];
			return `<div class="row view${q.id === sel ? ' sel' : ''}" data-id="${q.id}"><span class="num">${q.n}</span><div><b>${esc( d.name || q.name )}</b><p>${esc( d.note || ( i && i[ 1 ] ) || '' )}</p></div><small style="color:${d.st ? '#fff' : i ? VC[ i[ 0 ] ] : '#fff'}">${d.st ? ST[ d.st ] : i ? [ 'Hea', 'Nii ja naa', 'Halb' ][ i[ 0 ] ] : 'Uus'}</small></div>`;

		} ).join( '' );
		for ( const r of $( 'list' ).children ) r.onclick = () => choose( r.dataset.id, true );
		redraw();

	}

	function detail() {

		const q = get( sel ), D = $( 'detail' );
		if ( ! q ) { D.style.display = 'none'; return; }
		const d = ed( q.id ), i = INFO[ q.id ], p = pos( q ), c = cam( q ), a = aim( q );
		D.style.display = 'block';
		D.innerHTML = `<h2>${q.n}. ${esc( d.name || q.name )}</h2>
			${i ? `<div class="note">${esc( i[ 1 ] )}</div>` : ''}
			<div class="btns" style="margin:0 0 10px">${Object.entries( ST ).map( ( [ k, v ] ) => `<button class="btn${d.st === k ? ' cur' : ''}" data-st="${k}">${v}</button>` ).join( '' )}</div>
			<label>Kommentaar</label><textarea id="v-note" rows="2" placeholder="Mis valesti, mida näidata">${esc( d.note || '' )}</textarea>
			${q.v ? '' : `<label>Nimi</label><input type="text" id="v-name" value="${esc( d.name || '' )}">`}
			<label>Kaamera kõrgus maast: <span id="v-ch">${Math.round( c[ 2 ] )}</span> m</label><input type="range" id="v-c" min="3" max="250" value="${c[ 2 ]}">
			<label>Sihtmärgi kõrgus maast: <span id="v-ah">${Math.round( a[ 2 ] )}</span> m</label><input type="range" id="v-a" min="0" max="150" value="${a[ 2 ]}">
			<div class="btns" style="margin-bottom:12px"><a class="btn primary" href="/?goto=${p.x.toFixed( 1 )},${p.z.toFixed( 1 )}">Sõida sinna</a><button class="btn" id="v-undo">${q.v ? 'Võta muudatused tagasi' : 'Eemalda'}</button></div>
			${q.v ? `<div class="strip">${[ 'Lennu algus', 'Keskel', 'Lõpp' ].map( ( t, k ) => `<figure><div class="ph" style="background-image:url(/dev-views/${q.id}.webp);background-position:${k * 50}% 0"></div><figcaption>${t}</figcaption></figure>` ).join( '' )}</div>` : ''}`;
		D.scrollTop = 0;
		for ( const b of D.querySelectorAll( '[data-st]' ) ) b.onclick = () => { set( q.id, { st: d.st === b.dataset.st ? null : b.dataset.st } ); render(); detail(); };
		$( 'v-note' ).oninput = e => { const n = e.target.value; set( q.id, { note: n, st: ed( q.id ).st || ( n ? 'muuda' : null ) }, 700 ); };
		$( 'v-note' ).onchange = () => { render(); };
		if ( $( 'v-name' ) ) { $( 'v-name' ).oninput = e => set( q.id, { name: e.target.value }, 700 ); $( 'v-name' ).onchange = () => render(); }
		$( 'v-c' ).oninput = e => { $( 'v-ch' ).textContent = e.target.value; const c = cam( q ); set( q.id, { cam: [ c[ 0 ], c[ 1 ], + e.target.value ], st: 'muuda' }, 500 ); };
		$( 'v-a' ).oninput = e => { $( 'v-ah' ).textContent = e.target.value; const a = aim( q ); set( q.id, { aim: [ a[ 0 ], a[ 1 ], + e.target.value ], st: 'muuda' }, 500 ); };
		$( 'v-undo' ).onclick = () => { clearTimeout( timer ); due = null; edits.delete( q.id ); if ( ! q.v ) sel = null; save( q.id ); render(); detail(); };

	}

	function choose( id, go ) {

		sel = id; const q = get( id ); if ( ! q ) return;
		if ( go ) { const p = pos( q ); center( p.x, p.z, OWN[ q.name ] ? 1.6 : 0.5 ); }
		render(); detail();
		const r = $( 'list' ).querySelector( `[data-id="${id}"]` ); if ( r ) r.scrollIntoView( { block: 'nearest' } );

	}

	const dot = ( g, x, z, r, col, text ) => { const [ px, py ] = toPx( x, z ); g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc( px, py, r, 0, 7 ); g.fill(); g.stroke(); if ( text ) { g.fillStyle = '#fff'; g.font = `700 ${r > 11 ? 14 : 12}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText( text, px, py + 0.5 ); } };
	const tag = ( g, x, z, text, col, dy = 24 ) => { const [ px, py ] = toPx( x, z ); g.font = '600 14px "Barlow Condensed",sans-serif'; const w = g.measureText( text ).width + 12; g.fillStyle = 'rgba(11,14,21,.88)'; g.fillRect( px - w / 2, py + dy - 10, w, 20 ); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText( text, px, py + dy ); };
	const cone = ( g, x, z, dx, dz, col ) => { const [ px, py ] = toPx( x, z ), a = Math.atan2( dz, dx ); g.fillStyle = col; g.beginPath(); g.moveTo( px, py ); g.arc( px, py, 90, a - 0.6, a + 0.6 ); g.fill(); };

	return {
		choose,
		points: () => all().map( pos ),
		async open() { sel = null; edits.clear(); for ( const r of ( await api( 'dev/views' ) ).views ) edits.set( r.id, r.d ); state = ''; render(); },
		add() { placing = ! placing; cv.classList.toggle( 'add', placing ); state = placing ? 'Klõpsa kaardil, kuhu punkt tuleb' : ''; count(); },
		grab( px, py, r ) {

			const q = sel && ! placing && get( sel ); if ( ! q ) return null;
			const p = pos( q ), c = cam( q ), a = aim( q ), near = ( x, z ) => { const s = toPx( x, z ); return Math.hypot( s[ 0 ] - px, s[ 1 ] - py ) < r; };
			// the target lies on the pillar until it is moved: its handle stands beside it (see draw)
			if ( near( c[ 0 ], c[ 1 ] ) ) return 'cam';
			if ( ed( q.id ).aim ) { if ( near( a[ 0 ], a[ 1 ] ) ) return 'aim'; } else { const s = toPx( p.x, p.z ); if ( Math.hypot( s[ 0 ] + 34 - px, s[ 1 ] - py ) < r ) return 'aim'; }
			return near( p.x, p.z ) ? 'pos' : null;

		},
		move( what, x, z ) {

			const q = get( sel ); if ( ! q ) return;
			if ( what === 'pos' ) set( q.id, { x, z, st: 'muuda' }, - 1 );
			else set( q.id, { [ what ]: [ x, z, ( what === 'cam' ? cam( q ) : aim( q ) )[ 2 ] ], st: 'muuda' }, - 1 );

		},
		drop() { due = null; save( sel ); render(); detail(); },
		click( px, py, x, z ) {

			if ( placing ) { const id = 'n' + Date.now(); placing = false; cv.classList.remove( 'add' ); set( id, { x, z, st: 'muuda' } ); choose( id, false ); return; }
			let best = null, bd = 20;
			for ( const q of all() ) { const p = pos( q ), s = toPx( p.x, p.z ), d = Math.hypot( s[ 0 ] - px, s[ 1 ] - py ); if ( d < bd ) { bd = d; best = q; } }
			if ( best ) choose( best.id, false );

		},
		draw( g ) {

			for ( const q of all() ) if ( q.id !== sel ) { const p = pos( q ), d = ed( q.id ); dot( g, p.x, p.z, 11, d.st === 'kustuta' ? '#5d636e' : d.st === 'ok' ? '#2f8f3a' : d.st ? '#c77d00' : '#0082b0', String( q.n ) ); }
			const q = sel && get( sel ); if ( ! q ) return;
			const p = pos( q ), d = ed( q.id ), c = cam( q ), a = aim( q );
			if ( q.v ) { // today's flight: a dashed path and the way it looks at the start and at the end

				const s = flight( q.v, 0 ), e = flight( q.v, 1 );
				cone( g, s.x, s.z, s.dx, s.dz, 'rgba(255,255,255,.22)' ); cone( g, e.x, e.z, e.dx, e.dz, 'rgba(255,255,255,.38)' );
				g.setLineDash( [ 7, 6 ] ); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath();
				for ( let k = 0; k <= 24; k ++ ) { const f = flight( q.v, k / 24 ), [ x, y ] = toPx( f.x, f.z ); k ? g.lineTo( x, y ) : g.moveTo( x, y ); }
				g.stroke(); g.setLineDash( [] ); dot( g, s.x, s.z, 5, '#fff' ); tag( g, s.x, s.z, 'praegu: algus', '#fff', 18 );
				if ( d.cam ) { dot( g, e.x, e.z, 5, '#fff' ); tag( g, e.x, e.z, 'praegu: lõpp', '#fff', 18 ); }
				if ( d.x != null ) { const [ x0, y0 ] = toPx( q.x, q.z ), [ x1, y1 ] = toPx( p.x, p.z ); g.strokeStyle = '#00a6e0'; g.beginPath(); g.moveTo( x0, y0 ); g.lineTo( x1, y1 ); g.stroke(); dot( g, q.x, q.z, 5, '#00a6e0' ); }

			}
			if ( d.cam || d.aim ) { const [ x0, y0 ] = toPx( c[ 0 ], c[ 1 ] ), [ x1, y1 ] = toPx( a[ 0 ], a[ 1 ] ), l = Math.hypot( a[ 0 ] - c[ 0 ], a[ 1 ] - c[ 1 ] ) || 1; cone( g, c[ 0 ], c[ 1 ], ( a[ 0 ] - c[ 0 ] ) / l, ( a[ 1 ] - c[ 1 ] ) / l, 'rgba(245,176,65,.4)' ); g.strokeStyle = '#f5b041'; g.lineWidth = 2.5; g.beginPath(); g.moveTo( x0, y0 ); g.lineTo( x1, y1 ); g.stroke(); }
			dot( g, p.x, p.z, 13, '#00a6e0', String( q.n ) ); tag( g, p.x, p.z, 'sammas', '#6fd3f5' );
			dot( g, c[ 0 ], c[ 1 ], 10, '#f5b041' ); tag( g, c[ 0 ], c[ 1 ], d.cam ? 'kaamera' : 'kaamera (praegu lõpp)', '#f5b041', 22 );
			if ( d.aim ) { dot( g, a[ 0 ], a[ 1 ], 9, '#ff6a5a' ); tag( g, a[ 0 ], a[ 1 ], 'vaatab siia', '#ff8f83', - 22 ); }
			else { const [ x, y ] = toPx( p.x, p.z ); g.fillStyle = '#ff6a5a'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc( x + 34, y, 9, 0, 7 ); g.fill(); g.stroke(); g.fillStyle = 'rgba(11,14,21,.88)'; g.fillRect( x + 46, y - 10, 72, 20 ); g.fillStyle = '#ff8f83'; g.font = '600 14px "Barlow Condensed",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText( 'vaatab siia', x + 52, y ); }

		},
	};

}
