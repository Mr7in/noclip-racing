// /map/dev/?kiht=views: every viewpoint (src/poi-data.json) on the photo map, with the flight the game makes there, for Martin to
// correct by hand (23 Dec 2026). He drags the pillar, the camera's start (A), the curve's middle, its end (B) and what it looks at, and plays the flight on the map; each change is saved at once in D1
// (`devviews`, GET /api/dev/views, POST /api/dev/view). The game sees them once he presses "Ehita muudatused" (POST /api/dev/publish -> GET /api/views, src/view-flight.js).
// Pictures: scripts/poi/flights.py -> public/dev-views/<index>.webp (start, middle, end of the flight in one strip).
import POI from './poi-data.json';
import INFO from './devviews-data.json'; // [ verdict 0 good / 1 so-so / 2 bad, remark ] a viewpoint, from the pictures
const OWN = { 'Pakri tuletorn': [ [ - 40560, 5500 ], [ - 40112, 5672 ], [ - 39880, 5756 ] ] }; // src/pakri.js SHOT: a camera of its own
const OWN_H = { 'Pakri tuletorn': [ 9, 21, 33 ] };
const EASE = k => k * k * ( 3 - 2 * k ); // the game's timing (main.js cine): slow, faster, slow
const DUR = 10;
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
	// ---- the flight: a parabola from A to B through the middle handle at half way, heights too ----
	// today's flight as three points; the game flies it round the pillar, so it goes along when the pillar moves
	const at = q => { const p = pos( q ); return q.v && ! OWN[ q.name ] ? [ q.v[ 0 ], p.x, p.z, q.v[ 3 ], q.v[ 4 ], q.v[ 5 ] ] : q.v; };
	const today = q => {

		if ( ! q.v ) { const p = pos( q ); return [ [ p.x - 20, p.z + 55, 6 ], [ p.x + 60, p.z + 60, 24 ], [ p.x + 105, p.z - 20, 42 ] ]; }
		return [ 0, 0.5, 1 ].map( ( e, k ) => { const f = flight( at( q ), e ); return [ f.x, f.z, ( OWN_H[ q.name ] || [ 6, 24, 42 ] )[ k ] ]; } );

	};
	// the middle keeps the curve's shape when an end moves: turned and scaled with the line A - B
	const carry = ( m, a, b, a2, b2 ) => {

		const ux = b[ 0 ] - a[ 0 ], uz = b[ 1 ] - a[ 1 ], vx = b2[ 0 ] - a2[ 0 ], vz = b2[ 1 ] - a2[ 1 ], L = ux * ux + uz * uz;
		if ( L < 1 ) return [ ( a2[ 0 ] + b2[ 0 ] ) / 2, ( a2[ 1 ] + b2[ 1 ] ) / 2, m[ 2 ] ];
		const c = ( vx * ux + vz * uz ) / L, s = ( vz * ux - vx * uz ) / L, x = m[ 0 ] - a[ 0 ], z = m[ 1 ] - a[ 1 ];
		return [ a2[ 0 ] + x * c - z * s, a2[ 1 ] + x * s + z * c, m[ 2 ] ];

	};
	const edited = q => { const d = ed( q.id ); return !! ( d.a || d.m || d.cam || d.aim ); };
	const nameOf = q => { const d = ed( q.id ); if ( d.name ) return d.name; const m = /muuda nimeks\s*["'„“”]?\s*([^"'„“”\n]+)/i.exec( d.note || '' ); return m ? m[ 1 ].trim() : q.name; }; // (names he wrote as a comment before there was a field)
	const path = q => { // [ A, middle, B ]; a row from before the start could be set holds only `cam`, the end

		const d = ed( q.id ), t = today( q ), a = d.a || t[ 0 ], b = d.cam || t[ 2 ];
		return [ a, d.m || carry( t[ 1 ], t[ 0 ], t[ 2 ], a, b ), b ];

	};
	const along = ( P, e ) => [ 0, 1, 2 ].map( i => { const a = P[ 0 ][ i ], b = P[ 2 ][ i ], c = 2 * P[ 1 ][ i ] - ( a + b ) / 2, u = 1 - e; return u * u * a + 2 * u * e * c + e * e * b; } );
	// where the camera is and which way it looks at e = 0..1, as it is now on the map
	const eye = ( q, e ) => {

		const own = ed( q.id ).aim, p = pos( q ), h = along( path( q ), e )[ 2 ];
		if ( ! edited( q ) && q.v ) { const f = flight( at( q ), e ); if ( ! own ) return { ...f, h }; const l = Math.hypot( own[ 0 ] - f.x, own[ 1 ] - f.z ) || 1; return { x: f.x, z: f.z, h, dx: ( own[ 0 ] - f.x ) / l, dz: ( own[ 1 ] - f.z ) / l }; }
		const c = along( path( q ), e ), t = own || [ p.x, p.z ], l = Math.hypot( t[ 0 ] - c[ 0 ], t[ 1 ] - c[ 1 ] ) || 1;
		return { x: c[ 0 ], z: c[ 1 ], h, dx: ( t[ 0 ] - c[ 0 ] ) / l, dz: ( t[ 1 ] - c[ 1 ] ) / l };

	};
	const setPath = ( q, P, wait ) => set( q.id, { a: P[ 0 ], m: P[ 1 ], cam: P[ 2 ], st: 'muuda' }, wait );
	const aim = q => { const p = pos( q ); return ed( q.id ).aim || [ p.x, p.z, 8 ]; };

	// ---- into the game: every point that differs from the file, worked out in full ----
	let live = null, busy = false;
	const r1 = v => Math.round( v * 10 ) / 10, tri = p => p.map( r1 );
	const built = () => all().map( q => {

		const d = ed( q.id ), o = { id: q.id };
		if ( d.st === 'kustuta' ) return { ...o, off: true };
		const n = nameOf( q ); if ( ! q.v || n !== q.v[ 0 ] ) o.name = n;
		if ( d.x != null ) { o.x = r1( d.x ); o.z = r1( d.z ); }
		if ( ! q.v || edited( q ) ) { const P = path( q ); o.a = tri( P[ 0 ] ); o.m = tri( P[ 1 ] ); o.b = tri( P[ 2 ] ); o.aim = tri( aim( q ) ); }
		return o;

	} ).filter( o => Object.keys( o ).length > 1 );
	const same = o => JSON.stringify( [ o.id, o.name || '', o.x ?? null, o.z ?? null, !! o.off, o.a || 0, o.m || 0, o.b || 0, o.aim || 0 ] );
	const pending = () => { const now = new Set( built().map( same ) ), was = new Set( ( ( live && live.list ) || [] ).map( same ) ), ids = new Set(); for ( const s of now ) if ( ! was.has( s ) ) ids.add( JSON.parse( s )[ 0 ] ); for ( const s of was ) if ( ! now.has( s ) ) ids.add( JSON.parse( s )[ 0 ] ); return ids; };
	function buildButton() {

		const n = pending().size, B = $( 'build' ), T = live && new Date( live.at ).toLocaleString( 'et-EE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' } );
		B.disabled = busy || ! n; B.textContent = busy ? 'Panen mängu…' : n ? `Ehita muudatused (${n})` : 'Kõik muudatused on mängus';
		$( 'built' ).textContent = T ? `Viimati mängu pandud ${T}. Mängus näha poole minuti pärast, värskenda mängu lehte.` : 'Nupp paneb muudatused kohe mängu, kõigile mängijatele.';
		B.onclick = async () => {

			clearTimeout( timer ); if ( due ) { const id = due; due = null; save( id ); }
			busy = true; buildButton();
			try { live = ( await api( 'dev/publish', { body: { list: built() } } ) ).live; state = ''; } catch ( e ) { alert( 'Ei läinud mängu: ' + e.message ); }
			busy = false; render();

		};

	}

	// ---- the preview: the camera flies its path on the map in the game's own time ----
	let play = null; // { t0, k }
	const dur = q => OWN[ q.name ] ? 13 : DUR;
	function run( on = true ) {

		play = on && sel && get( sel ) ? { t0: performance.now(), k: 0 } : null;
		const b = $( 'v-play' ); if ( b ) b.textContent = play ? 'Peata' : '▶ Mängi lend ette';
		redraw();
		const p = play; if ( ! p ) return;
		const step = () => { if ( play !== p ) return; const q = get( sel ); if ( ! q ) { play = null; return; } p.k = ( performance.now() - p.t0 ) / 1000 / dur( q ); if ( p.k >= 1 ) { run( false ); side( q ); return; } redraw(); side( q ); requestAnimationFrame( step ); };
		requestAnimationFrame( step );

	}
	// the flight from the side: height over the ground along the way
	function side( q ) {

		const E = $( 'v-side' ); if ( ! E ) return;
		const N = 30, pts = []; let s = 0, was = null, top = 20;
		for ( let i = 0; i <= N; i ++ ) { const c = eye( q, i / N ); if ( was ) s += Math.hypot( c.x - was.x, c.z - was.z ); was = c; pts.push( [ s, c.h ] ); top = Math.max( top, c.h ); }
		const X = v => 16 + v / ( s || 1 ) * 328, Y = h => 74 - h / top * 56, now = play ? EASE( Math.min( 1, play.k ) ) : null;
		const dotAt = e => { const i = Math.min( N - 1, Math.floor( e * N ) ), f = e * N - i, a = pts[ i ], b = pts[ i + 1 ]; return [ X( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * f ), Y( a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * f ) ]; };
		const mark = ( e, t, c ) => { const [ x, y ] = dotAt( e ); return `<circle cx="${x}" cy="${y}" r="5" fill="${c}" stroke="#000"/><text x="${Math.max( 22, Math.min( 336, x ) )}" y="${y - 9}" fill="#e0e2ec" font-size="12" text-anchor="middle">${t}</text>`; };
		E.innerHTML = `<svg viewBox="0 0 360 92" style="width:100%;display:block;background:var(--bg);border:1px solid var(--line)"><line x1="8" x2="352" y1="74" y2="74" stroke="#5d636e" stroke-width="2"/><text x="180" y="88" fill="#a9abb5" font-size="11" text-anchor="middle">maapind, tee pikkus ${Math.round( s )} m</text>
			<polyline fill="none" stroke="#f5b041" stroke-width="2.5" points="${pts.map( p => X( p[ 0 ] ) + ',' + Y( p[ 1 ] ) ).join( ' ' )}"/>${mark( 0, 'A ' + Math.round( pts[ 0 ][ 1 ] ) + ' m', '#7ccf6a' )}${mark( 0.5, Math.round( eye( q, 0.5 ).h ) + ' m', '#f5b041' )}${mark( 1, 'B ' + Math.round( pts[ N ][ 1 ] ) + ' m', '#f5b041' )}${now == null ? '' : ( ( [ x, y ] ) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="#000" stroke-width="2"/>` )( dotAt( now ) )}</svg>`;

	}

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
	function count() { const n = [ ...edits.values() ].filter( d => d.st ).length; $( 'count' ).textContent = `${POI.views.length} huvipunkti | üle vaadatud ${n}${state ? ' | ' + state : ''}`; buildButton(); }

	function render() {

		count();
		$( 'list' ).innerHTML = all().map( q => {

			const d = ed( q.id ), i = INFO[ q.id ];
			return `<div class="row view${q.id === sel ? ' sel' : ''}" data-id="${q.id}"><span class="num">${q.n}</span><div><b>${esc( nameOf( q ) )}</b><p>${esc( d.note || ( i && i[ 1 ] ) || '' )}</p></div><small style="color:${d.st ? '#fff' : i ? VC[ i[ 0 ] ] : '#fff'}">${d.st ? ST[ d.st ] : i ? [ 'Hea', 'Nii ja naa', 'Halb' ][ i[ 0 ] ] : 'Uus'}</small></div>`;

		} ).join( '' );
		for ( const r of $( 'list' ).children ) r.onclick = () => choose( r.dataset.id, true );
		redraw();

	}

	function detail() {

		const q = get( sel ), D = $( 'detail' );
		if ( ! q ) { D.style.display = 'none'; return; }
		const d = ed( q.id ), i = INFO[ q.id ], p = pos( q ), P = path( q ), a = aim( q );
		const bar = ( id, t, v, lo, hi ) => `<label>${t}: <span id="${id}-t">${Math.round( v )}</span> m</label><input type="range" id="${id}" min="${lo}" max="${hi}" value="${v}">`;
		D.style.display = 'block';
		D.innerHTML = `<h2>${q.n}. ${esc( nameOf( q ) )}</h2>
			${i && ! d.st ? `<div class="note">${esc( i[ 1 ] )}</div>` : ''}
			<div class="btns" style="margin:0 0 10px">${Object.entries( ST ).map( ( [ k, v ] ) => `<button class="btn${d.st === k ? ' cur' : ''}" data-st="${k}">${v}</button>` ).join( '' )}</div>
			<label>Kommentaar Claude'ile (mängu ei lähe)</label><textarea id="v-note" rows="2" placeholder="Mis valesti, mida näidata">${esc( d.note || '' )}</textarea>
			<label>Nimi mängus</label><input type="text" id="v-name" maxlength="60" value="${esc( nameOf( q ) )}">
			<div class="btns"><button class="btn primary" id="v-play">▶ Mängi lend ette</button><button class="btn" id="v-line">Sirge</button><button class="btn" id="v-swap">Vaheta A ja B</button></div>
			<div class="sub" style="margin:8px 0">Kaamera lendab punktist A punkti B ${dur( q )} sekundiga. Lohista kaardil A, B ja kaare keskkohta.</div>
			<div id="v-side"></div>
			${bar( 'v-h0', 'A, lennu alguse kõrgus', P[ 0 ][ 2 ], 2, 250 )}${bar( 'v-h1', 'Kõrgus poolel teel', P[ 1 ][ 2 ], 2, 250 )}${bar( 'v-h2', 'B, lennu lõpu kõrgus', P[ 2 ][ 2 ], 2, 250 )}${bar( 'v-a', 'Sihtmärgi kõrgus', a[ 2 ], 0, 150 )}
			<div class="btns" style="margin-bottom:12px"><a class="btn primary" href="/?goto=${p.x.toFixed( 1 )},${p.z.toFixed( 1 )}">Sõida sinna</a><button class="btn" id="v-undo">${q.v ? 'Võta muudatused tagasi' : 'Eemalda'}</button></div>
			${q.v ? `<div class="strip">${[ 'Lennu algus', 'Keskel', 'Lõpp' ].map( ( t, k ) => `<figure><div class="ph" style="background-image:url(/dev-views/${q.id}.webp);background-position:${k * 50}% 0"></div><figcaption>${t}</figcaption></figure>` ).join( '' )}</div>` : ''}`;
		D.scrollTop = 0;
		for ( const b of D.querySelectorAll( '[data-st]' ) ) b.onclick = () => { set( q.id, { st: d.st === b.dataset.st ? null : b.dataset.st } ); render(); detail(); };
		$( 'v-note' ).oninput = e => { const n = e.target.value; set( q.id, { note: n, st: ed( q.id ).st || ( n ? 'muuda' : null ) }, 700 ); };
		$( 'v-note' ).onchange = () => { render(); };
		if ( $( 'v-name' ) ) { $( 'v-name' ).oninput = e => set( q.id, { name: e.target.value.trim() }, 700 ); $( 'v-name' ).onchange = () => render(); }
		$( 'v-play' ).onclick = () => { run( ! play ); side( q ); };
		$( 'v-line' ).onclick = () => { const P = path( q ); setPath( q, [ P[ 0 ], P[ 0 ].map( ( v, i ) => ( v + P[ 2 ][ i ] ) / 2 ), P[ 2 ] ] ); render(); detail(); run(); };
		$( 'v-swap' ).onclick = () => { setPath( q, path( q ).reverse() ); render(); detail(); run(); };
		for ( const k of [ 0, 1, 2 ] ) $( 'v-h' + k ).oninput = e => { $( 'v-h' + k + '-t' ).textContent = e.target.value; const P = path( q ).map( c => c.slice() ); P[ k ][ 2 ] = + e.target.value; setPath( q, P, 500 ); side( q ); };
		side( q );
		$( 'v-a' ).oninput = e => { $( 'v-a-t' ).textContent = e.target.value; const a = aim( q ); set( q.id, { aim: [ a[ 0 ], a[ 1 ], + e.target.value ], st: 'muuda' }, 500 ); };
		$( 'v-undo' ).onclick = () => { clearTimeout( timer ); due = null; run( false ); edits.delete( q.id ); if ( ! q.v ) sel = null; save( q.id ); render(); detail(); };

	}

	function choose( id, go ) {

		sel = id; const q = get( id ); if ( ! q ) return;
		if ( go ) { // the pillar, the whole flight and the target in the picture

			const p = pos( q ), a = aim( q ), xs = [ p.x, a[ 0 ] ], zs = [ p.z, a[ 1 ] ];
			for ( let k = 0; k <= 8; k ++ ) { const c = eye( q, k / 8 ); xs.push( c.x ); zs.push( c.z ); }
			const x0 = Math.min( ...xs ), x1 = Math.max( ...xs ), z0 = Math.min( ...zs ), z1 = Math.max( ...zs );
			center( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2, Math.max( 0.35, ( x1 - x0 ) / cv.offsetWidth * 1.7, ( z1 - z0 ) / cv.offsetHeight * 1.7 ) );

		}
		render(); detail(); run();
		const r = $( 'list' ).querySelector( `[data-id="${id}"]` ); if ( r ) r.scrollIntoView( { block: 'nearest' } );

	}

	const dot = ( g, x, z, r, col, text ) => { const [ px, py ] = toPx( x, z ); g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc( px, py, r, 0, 7 ); g.fill(); g.stroke(); if ( text ) { g.fillStyle = '#fff'; g.font = `700 ${r > 11 ? 14 : 12}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText( text, px, py + 0.5 ); } };
	const tag = ( g, x, z, text, col, dy = 24 ) => { const [ px, py ] = toPx( x, z ); g.font = '600 14px "Barlow Condensed",sans-serif'; const w = g.measureText( text ).width + 12; g.fillStyle = 'rgba(11,14,21,.88)'; g.fillRect( px - w / 2, py + dy - 10, w, 20 ); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText( text, px, py + dy ); };
	const cone = ( g, x, z, dx, dz, col ) => { const [ px, py ] = toPx( x, z ), a = Math.atan2( dz, dx ); g.fillStyle = col; g.beginPath(); g.moveTo( px, py ); g.arc( px, py, 90, a - 0.6, a + 0.6 ); g.fill(); };

	return {
		choose,
		points: () => all().map( pos ),
		async open() { sel = null; play = null; edits.clear(); const j = await api( 'dev/views' ); live = j.live || null; for ( const r of j.views ) edits.set( r.id, r.d ); state = ''; render(); },
		add() { placing = ! placing; cv.classList.toggle( 'add', placing ); state = placing ? 'Klõpsa kaardil, kuhu punkt tuleb' : ''; count(); },
		grab( px, py, r ) {

			const q = sel && ! placing && get( sel ); if ( ! q ) return null;
			const p = pos( q ), P = path( q ), a = aim( q ), near = ( x, z ) => { const s = toPx( x, z ); return Math.hypot( s[ 0 ] - px, s[ 1 ] - py ) < r; };
			// the target lies on the pillar until it is moved: its handle stands beside it (see draw)
			for ( const k of [ 0, 2, 1 ] ) if ( near( P[ k ][ 0 ], P[ k ][ 1 ] ) ) return 'p' + k;
			if ( ed( q.id ).aim ) { if ( near( a[ 0 ], a[ 1 ] ) ) return 'aim'; } else { const s = toPx( p.x, p.z ); if ( Math.hypot( s[ 0 ] + 34 - px, s[ 1 ] - py ) < r ) return 'aim'; }
			return near( p.x, p.z ) ? 'pos' : null;

		},
		move( what, x, z ) {

			const q = get( sel ); if ( ! q ) return;
			if ( what === 'pos' ) set( q.id, { x, z, st: 'muuda' }, - 1 );
			else if ( what === 'aim' ) set( q.id, { aim: [ x, z, aim( q )[ 2 ] ], st: 'muuda' }, - 1 );
			else {

				const P = path( q ), k = + what[ 1 ], n = P.map( c => c.slice() );
				n[ k ][ 0 ] = x; n[ k ][ 1 ] = z;
				if ( k !== 1 ) n[ 1 ] = carry( P[ 1 ], P[ 0 ], P[ 2 ], n[ 0 ], n[ 2 ] );
				setPath( q, n, - 1 );

			}
			play = null;

		},
		drop() { due = null; save( sel ); render(); detail(); run(); },
		click( px, py, x, z ) {

			if ( placing ) { const id = 'n' + Date.now(); placing = false; cv.classList.remove( 'add' ); set( id, { x, z, st: 'muuda' } ); choose( id, false ); return; }
			let best = null, bd = 20;
			for ( const q of all() ) { const p = pos( q ), s = toPx( p.x, p.z ), d = Math.hypot( s[ 0 ] - px, s[ 1 ] - py ); if ( d < bd ) { bd = d; best = q; } }
			if ( best ) choose( best.id, false );

		},
		draw( g ) {

			for ( const q of all() ) if ( q.id !== sel ) { const p = pos( q ), d = ed( q.id ); dot( g, p.x, p.z, 11, d.st === 'kustuta' ? '#5d636e' : d.st === 'ok' ? '#2f8f3a' : d.st ? '#c77d00' : '#0082b0', String( q.n ) ); }
			const q = sel && get( sel ); if ( ! q ) return;
			const p = pos( q ), d = ed( q.id ), P = path( q ), a = aim( q ), now = play ? Math.min( 1, play.k ) : null;
			const curve = ( f, col, w, dash ) => { g.setLineDash( dash ); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for ( let k = 0; k <= 32; k ++ ) { const c = f( k / 32 ), [ x, y ] = toPx( c.x, c.z ); k ? g.lineTo( x, y ) : g.moveTo( x, y ); } g.stroke(); g.setLineDash( [] ); };
			if ( q.v && ( edited( q ) || d.x != null ) ) curve( e => flight( q.v, e ), 'rgba(255,255,255,.75)', 2, [ 5, 7 ] ); // the flight the game has today
			if ( d.x != null && q.v ) { const [ x0, y0 ] = toPx( q.x, q.z ), [ x1, y1 ] = toPx( p.x, p.z ); g.strokeStyle = '#00a6e0'; g.lineWidth = 2; g.beginPath(); g.moveTo( x0, y0 ); g.lineTo( x1, y1 ); g.stroke(); dot( g, q.x, q.z, 5, '#00a6e0' ); }
			curve( e => eye( q, e ), '#000', 7, [] ); curve( e => eye( q, e ), '#f5b041', 4, [] );
			for ( const e of [ 0.25, 0.75, 0.93 ] ) { // which way it flies

				const u = eye( q, e - 0.02 ), v = eye( q, e ), s = toPx( u.x, u.z ), t = toPx( v.x, v.z ), w = Math.atan2( t[ 1 ] - s[ 1 ], t[ 0 ] - s[ 0 ] );
				g.save(); g.translate( t[ 0 ], t[ 1 ] ); g.rotate( w ); g.fillStyle = '#f5b041'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo( 10, 0 ); g.lineTo( - 7, 8 ); g.lineTo( - 7, - 8 ); g.closePath(); g.fill(); g.stroke(); g.restore();

			}
			if ( now == null ) for ( const e of [ 0, 1 ] ) { const c = eye( q, e ); cone( g, c.x, c.z, c.dx, c.dz, e ? 'rgba(245,176,65,.42)' : 'rgba(124,207,106,.36)' ); }
			dot( g, p.x, p.z, 13, '#00a6e0', String( q.n ) ); tag( g, p.x, p.z, 'sammas', '#6fd3f5' );
			dot( g, P[ 1 ][ 0 ], P[ 1 ][ 1 ], 8, '#fff' ); tag( g, P[ 1 ][ 0 ], P[ 1 ][ 1 ], 'kaar', '#fff', 21 );
			const small = ( k, t, col ) => { dot( g, P[ k ][ 0 ], P[ k ][ 1 ], 12, col ); const [ x, y ] = toPx( P[ k ][ 0 ], P[ k ][ 1 ] ); g.fillStyle = '#000'; g.font = '700 15px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText( t, x, y + 0.5 ); };
			small( 0, 'A', '#7ccf6a' ); tag( g, P[ 0 ][ 0 ], P[ 0 ][ 1 ], 'lennu algus', '#9be08c' );
			small( 2, 'B', '#f5b041' ); tag( g, P[ 2 ][ 0 ], P[ 2 ][ 1 ], 'lennu lõpp', '#f5b041' );
			if ( d.aim ) { dot( g, a[ 0 ], a[ 1 ], 9, '#ff6a5a' ); tag( g, a[ 0 ], a[ 1 ], 'vaatab siia', '#ff8f83', - 22 ); }
			else { const [ x, y ] = toPx( p.x, p.z ); g.fillStyle = '#ff6a5a'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc( x + 34, y, 9, 0, 7 ); g.fill(); g.stroke(); g.fillStyle = 'rgba(11,14,21,.88)'; g.fillRect( x + 46, y - 10, 72, 20 ); g.fillStyle = '#ff8f83'; g.font = '600 14px "Barlow Condensed",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText( 'vaatab siia', x + 52, y ); }
			if ( now != null ) { const c = eye( q, EASE( now ) ); cone( g, c.x, c.z, c.dx, c.dz, 'rgba(255,255,255,.55)' ); dot( g, c.x, c.z, 9, '#fff' ); tag( g, c.x, c.z, `kaamera ${Math.floor( now * dur( q ) )} s, ${Math.round( c.h )} m`, '#fff', - 24 ); }

		},
	};

}
