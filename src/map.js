// 2D map drawn on a canvas from the game's own map data (src/map2d.js; until 19 Dec 2026 the Maa- ja Ruumiamet photo tiles).
// Used three times: the small heading-up minimap in the HUD, the full-screen map (M) where a click teleports the car, and the
// menu's intro maps.
import { cityUrl } from './ver.js';
import { ORIGIN_E, ORIGIN_N } from './world.js';
import { AREA_EN, areaAt, inArea } from './area.js';
import { THEMES, renderTile } from './map2d.js';

const GRID_E = 40500, GRID_N = 5993000, RES0 = 4000; // L-EST tile grid: origin and m/px at zoom 0
export const ME_COL = '#ff2a2a'; // you on every map (index.html #minicar and the legend's `me` have the same)
const MAXZ = 15; // 31 m tiles: the vector data stays sharp where the photo ended at 14

// ---- theme: dark or light, for every map at once (main.js keeps the player's pick in store `mapth`) ----
let theme = 'dark';
export const mapTheme = () => theme;
export function setMapTheme( name ) {

	name = name === 'light' ? 'light' : 'dark';
	if ( name === theme ) return;
	theme = name;
	for ( const t of cache.values() ) { t.dead = true; if ( t.img && t.img.close ) t.img.close(); }
	cache.clear(); pending.length = 0; gen ++;

}

// ---- tiles: drawn by a worker, so a new tile never costs the game a frame; on the main thread, one at a time, only
// where the browser has no OffscreenCanvas ----
let worker = null, workerTried = false, nextId = 1;
const waiting = new Map(); // id -> resolve
function tileWorker() {

	if ( workerTried ) return worker;
	workerTried = true;
	try {

		if ( typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined' ) return null;
		worker = new Worker( new URL( './map2d-worker.js', import.meta.url ), { type: 'module' } );
		worker.postMessage( { base: new URL( './map2d/', location.href ).href } );
		worker.onmessage = e => { const r = waiting.get( e.data.id ); if ( r ) { waiting.delete( e.data.id ); r( e.data ); } };
		worker.onerror = () => { // the worker did not start: every waiting tile is asked for again on the main thread
			worker = null;
			for ( const r of waiting.values() ) r( { fail: true } );
			waiting.clear();
		};

	} catch { worker = null; }
	return worker;

}

let slowChain = Promise.resolve();
const slowTile = ( th, z, x, y ) => ( slowChain = slowChain.then( () => new Promise( r => setTimeout( r, 30 ) ) ).then( () => renderTile( th, z, x, y, ( w, h ) => Object.assign( document.createElement( 'canvas' ), { width: w, height: h } ) ) )
	.then( r => r ? { bmp: r.canvas, nums: r.nums } : { bmp: null } ).catch( () => ( { fail: true } ) ) );
function askTile( th, z, x, y ) {

	const w = tileWorker();
	if ( ! w ) return slowTile( th, z, x, y );
	return new Promise( res => { const id = nextId ++; waiting.set( id, res ); w.postMessage( { id, theme: th, z, x, y } ); } ).then( r => r.fail && ! worker ? slowTile( th, z, x, y ) : r );

}

const cache = new Map();
let gen = 0; // bumps whenever a tile becomes drawable, so cached maps know to redraw
export const tileGen = () => gen;
function tile( layer, z, x, y, pin = false, ahead = false ) {

	const key = layer + z + '/' + x + '/' + y;
	const now = performance.now();
	let t = cache.get( key );
	// a tile that failed is asked for again after a moment
	if ( t && t.fail && now - t.fail > 2500 ) { t.dead = true; cache.delete( key ); t = null; }
	if ( ! t ) {

		if ( cache.size >= 520 ) {

			// drop the least recently used third (never what was drawn in the last 2 s, never the pinned overview)
			const list = [ ...cache.entries() ].filter( e => ! e[ 1 ].pin && now - e[ 1 ].used > 2000 ).sort( ( a, b ) => a[ 1 ].used - b[ 1 ].used ).slice( 0, 170 );
			for ( const [ k, v ] of list ) { v.dead = true; if ( v.img && v.img.close ) v.img.close(); v.img = null; cache.delete( k ); }

		}

		t = { img: null, ok: false, used: now, dead: false, pin, far: false, fail: 0, nums: null, key, z, x, y, seq: 0, ord: 0 };
		cache.set( key, t );
		pending.push( t );

	}

	if ( pin ) t.pin = true;
	t.used = now;
	if ( ahead ) { if ( ! t.seq ) { t.seq = - 1; t.ord = aheadOrd ++; } return t; } // drawn ahead: after everything a map asked for
	t.seq = drawSeq; t.ord = drawOrd ++; t.far = false;
	if ( pending.length ) pump();
	return t;

}

// Tiles wait here and go to the worker four at a time: the latest draw's first, nearest its centre first, so a map that is
// zoomed or dragged fast does not wait behind tiles nobody looks at any more (those are dropped and asked for again if needed).
const pending = [];
let active = 0, drawSeq = 0, drawOrd = 0, aheadOrd = 0;
function pump() {

	while ( active < 4 && pending.length ) {

		let bi = 0;
		for ( let i = 1; i < pending.length; i ++ ) { const a = pending[ i ], b = pending[ bi ]; if ( a.seq > b.seq || ( a.seq === b.seq && a.ord < b.ord ) ) bi = i; }
		const t = pending.splice( bi, 1 )[ 0 ];
		if ( t.dead ) continue;
		if ( ! t.pin && ! t.far && performance.now() - t.used > 4000 ) { t.dead = true; if ( cache.get( t.key ) === t ) cache.delete( t.key ); gen ++; continue; }
		active ++;
		const th = theme;
		askTile( th, t.z, t.x, t.y ).then( r => {

			active --;
			if ( t.dead || th !== theme ) { if ( r.bmp && r.bmp.close ) r.bmp.close(); }
			else if ( r.fail ) t.fail = performance.now();
			else { t.img = r.bmp; t.nums = r.nums && r.nums.length ? r.nums : null; t.ok = true; gen ++; } // (no picture: nothing of the map lies under the tile)
			pump();

		} );

	}

}

// Tiles round the car drawn ahead of need (20 Dec 2026, Martin: the minimap stutters; it redrew with blown-up stand-ins and
// again when the sharp tiles came). `n` tiles each way from the point, at the zoom a map of `mpp` metres a CSS pixel uses,
// nearest first and always behind what a map on the screen waits for. Called every second or so, so they also stay in the cache.
export function prefetchTiles( E, N, mpp, n ) {

	const z = zoomOf( mpp / Math.min( 2, window.devicePixelRatio || 1 ) ), tileM = RES0 / 2 ** z * 256;
	const cx = ( E - GRID_E ) / tileM - 0.5, cy = ( N - GRID_N ) / tileM - 0.5, X = Math.round( cx ), Y = Math.round( cy ), L = [];
	for ( let y = Y - n; y <= Y + n; y ++ ) for ( let x = X - n; x <= X + n; x ++ ) L.push( [ ( x - cx ) ** 2 + ( y - cy ) ** 2, x, y ] );
	L.sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
	const now = performance.now();
	for ( const [ , x, y ] of L ) {

		const have = cache.get( 'foto' + z + '/' + x + '/' + y );
		if ( have ) { if ( ! have.fail ) { have.used = now; if ( ! have.ok ) have.far = true; continue; } }
		const t = tile( 'foto', z, x, y, false, true );
		if ( ! t.ok && ! t.fail ) t.far = true;

	}

	pump();

}

// the zoom level whose pixels are about the size of a screen pixel (`m`: metres a device pixel)
const zoomOf = m => Math.max( 5, Math.min( MAXZ, Math.ceil( Math.log2( RES0 / m ) - 0.25 ) ) );

// ---- street names: drawn over the tiles (a name inside a tile would be cut at its edge); city/streets.json, one label at
// the middle of each named line, the longest streets first ----
let labels = null, labelsAsked = false;
function streetLabels() {

	if ( labels || labelsAsked ) return labels;
	labelsAsked = true;
	fetch( cityUrl( 'streets.json' ) ).then( r => r.json() ).then( S => {

		const out = [];
		for ( const L of S.lines ) {

			let len = 0; const seg = [];
			for ( let i = 1; i + 3 < L.length; i += 2 ) { const l = Math.hypot( L[ i + 2 ] - L[ i ], L[ i + 3 ] - L[ i + 1 ] ); seg.push( l ); len += l; }
			if ( len < 40 ) continue;
			let at = len / 2, i = 0; while ( i < seg.length - 1 && at > seg[ i ] ) at -= seg[ i ++ ];
			const a = 1 + i * 2, f = seg[ i ] ? at / seg[ i ] : 0;
			let ang = Math.atan2( L[ a + 3 ] - L[ a + 1 ], L[ a + 2 ] - L[ a ] ); if ( ang > Math.PI / 2 ) ang -= Math.PI; if ( ang < - Math.PI / 2 ) ang += Math.PI;
			out.push( { t: S.names[ L[ 0 ] ], E: L[ a ] + ( L[ a + 2 ] - L[ a ] ) * f + ORIGIN_E, N: ORIGIN_N - ( L[ a + 1 ] + ( L[ a + 3 ] - L[ a + 1 ] ) * f ), ang, len, w: 0 } );

		}

		out.sort( ( p, q ) => q.len - p.len );
		labels = out; gen ++;

	} ).catch( () => {} );
	return null;

}

// The whole play area as coarse tiles, kept for good: a map that opens over streets whose sharp tiles
// are still on their way shows this overview at once instead of a blank sheet.
const OVERVIEW_Z = 8;
export function warmOverview( E, N, R ) {

	const tileM = RES0 / 2 ** OVERVIEW_Z * 256;
	const x0 = Math.floor( ( E - R - GRID_E ) / tileM ), x1 = Math.floor( ( E + R - GRID_E ) / tileM );
	const y0 = Math.floor( ( N - R - GRID_N ) / tileM ), y1 = Math.floor( ( N + R - GRID_N ) / tileM );
	for ( let y = y0; y <= y1; y ++ ) for ( let x = x0; x <= x1; x ++ ) tile( 'foto', OVERVIEW_Z, x, y, true );

}

export class TileMap {

	constructor( canvas, { labels = true, rotate = false } = {} ) {

		this.canvas = canvas;
		this.ctx = canvas.getContext( '2d' );
		this.labels = labels;
		this.rotate = rotate;
		this.E = ORIGIN_E; this.N = ORIGIN_N; // view centre (L-EST metres)
		this.mpp = 2; // metres per CSS pixel
		this.heading = 0; // radians, for heading-up maps
		this.car = null; // { E, N, yaw }
		this.places = [];
		this.cursor = false;
		this.bound = 0; // set: the map is grey outside the play area (src/area.js)
		this.off = new Set(); // layers the player switched off in the big map's legend (main.js mapLegend): a kind, 'fuel', 'charge', 'wash', 'food', 'dist', 'live'
		this.zoneNow = null; this.zoneAll = false; // drift areas: only the running session's outline, or all of them (the menu's intro map)

	}

	resize() {

		const r = { width: this.canvas.offsetWidth, height: this.canvas.offsetHeight }, d = Math.min( 2, window.devicePixelRatio || 1 );
		const w = Math.max( 1, Math.round( r.width * d ) ), h = Math.max( 1, Math.round( r.height * d ) );
		if ( this.canvas.width !== w || this.canvas.height !== h ) { this.canvas.width = w; this.canvas.height = h; }
		this.dpr = d; this.w = r.width; this.h = r.height;

	}

	// What a marker under the point (CSS pixels) is: { layer, q, x, y } or null. Nearest first; of two as near the one drawn later.
	// The layers are the ones draw() puts markers on, in its order; a hidden layer (legend) has nothing to find.
	hit( px, py, reach = 14 ) {

		if ( ! this.w || this.rotate ) return null;
		const k = 1 / this.mpp, off = this.off;
		let best = null, bd = reach;
		const look = ( layer, list, hidden ) => {

			if ( ! list || hidden ) return;
			for ( const q of list ) {

				if ( layer === 'events' && off.has( q.kind === 'step' ? 'view' : q.kind ) ) continue;
				const x = this.w / 2 + ( q.E - this.E ) * k, y = this.h / 2 + ( this.N - q.N ) * k;
				// a district's badge is a pill, the rest are discs and squares
				const d = layer === 'districts' ? ( Math.abs( x - px ) < 60 && Math.abs( y - py ) < 13 ? bd - 1e-3 : Infinity ) : Math.hypot( x - px, y - py );
				if ( d <= bd ) { bd = d; best = { layer, q, x, y }; }

			}

		};
		look( 'districts', this.districts, off.has( 'dist' ) );
		for ( const n of [ 'cam', 'fuel', 'charge', 'wash', 'shop', 'dealer', 'food', 'gig' ] ) look( n, this[ n ], off.has( n ) );
		look( 'events', this.events ); look( 'tasks', this.tasks ); look( 'marks', this.marks );
		// (a goal without a name of its own leaves the word to the place it stands on)
		if ( best === null || ( this.goal && this.goal.label ) ) look( 'goal', this.goal && [ this.goal ] );
		look( 'live', this.live, off.has( 'live' ) ); look( 'places', this.places );
		look( 'car', this.car && [ this.car ] );
		return best;

	}

	// CSS pixel inside the canvas -> L-EST
	toEN( px, py ) {

		if ( ! this.w ) this.resize(); // asked before the first draw (a pad panning a map that has just opened)
		let dx = ( px - this.w / 2 ) * this.mpp, dy = ( py - this.h / 2 ) * this.mpp;
		if ( this.rotate ) { const c = Math.cos( this.heading ), s = Math.sin( this.heading ); [ dx, dy ] = [ dx * c - dy * s, dx * s + dy * c ]; }
		return { E: this.E + dx, N: this.N - dy };

	}

	draw() {

		this.resize();
		drawSeq ++; drawOrd = 0;
		const ctx = this.ctx, d = this.dpr, W = this.w, H = this.h;
		ctx.setTransform( 1, 0, 0, 1, 0, 0 );
		ctx.fillStyle = THEMES[ theme ].bg;
		ctx.fillRect( 0, 0, this.canvas.width, this.canvas.height );
		// zoom level whose pixels are about the size of a screen pixel
		const z = zoomOf( this.mpp / d );
		this.partial = this.labels && ! labels; // something of this picture is still on its way (main.js: the minimap draws again only then)
		const tileM = RES0 / 2 ** z * 256;
		const k = 1 / this.mpp; // CSS px per metre
		ctx.setTransform( d, 0, 0, d, 0, 0 );
		ctx.translate( W / 2, H / 2 );
		if ( this.rotate ) ctx.rotate( - this.heading );
		// tiles under the view (a rotated map needs the circle through its corners), nearest to the centre first:
		// what you look at arrives before the edges
		const RX = ( this.rotate ? Math.hypot( W, H ) : W ) / 2 * this.mpp, RY = ( this.rotate ? Math.hypot( W, H ) : H ) / 2 * this.mpp;
		const tx0 = Math.floor( ( this.E - RX - GRID_E ) / tileM ), tx1 = Math.floor( ( this.E + RX - GRID_E ) / tileM );
		const ty0 = Math.floor( ( this.N - RY - GRID_N ) / tileM ), ty1 = Math.floor( ( this.N + RY - GRID_N ) / tileM );
		const order = [];
		const fx = ( this.E - GRID_E ) / tileM - 0.5, fy = ( this.N - GRID_N ) / tileM - 0.5;
		for ( let ty = ty0; ty <= ty1; ty ++ ) for ( let tx = tx0; tx <= tx1; tx ++ ) order.push( [ ( tx - fx ) ** 2 + ( ty - fy ) ** 2, tx, ty ] );
		order.sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		ctx.imageSmoothingEnabled = true;
		const numTiles = [];
		for ( const layer of [ 'foto' ] ) {

			for ( const [ , tx, ty ] of order ) {

				const e0 = GRID_E + tx * tileM, n1 = GRID_N + ( ty + 1 ) * tileM;
				const x = ( e0 - this.E ) * k, y = ( this.N - n1 ) * k, s = tileM * k;
				const t = tile( layer, z, tx, ty );
				if ( t.ok ) { if ( t.img ) ctx.drawImage( t.img, x, y, s + 0.6, s + 0.6 ); if ( t.nums ) numTiles.push( t.nums ); continue; }
				this.partial = true;
				// not loaded yet: a scaled-up parent tile keeps the map from flashing
				for ( let up = 1; z - up >= 5; up ++ ) {

					const pz = z - up, pM = RES0 / 2 ** pz * 256;
					const px = Math.floor( ( e0 + 1 - GRID_E ) / pM ), py = Math.floor( ( n1 - 1 - GRID_N ) / pM );
					const p = cache.get( 'foto' + pz + '/' + px + '/' + py );
					if ( ! p || ! p.ok || p.dead || ! p.img ) { if ( up === 2 ) tile( 'foto', pz, px, py ); continue; } // one coarser level is fetched as a stand-in; the pinned overview is already there
					p.used = performance.now();
					const f = 256 / 2 ** up, sx = ( e0 - ( GRID_E + px * pM ) ) / pM * 256, sy = ( ( GRID_N + ( py + 1 ) * pM ) - n1 ) / pM * 256;
					ctx.drawImage( p.img, sx, sy, f, f, x, y, s + 0.6, s + 0.6 );
					break;

				}

			}

		}

		// street names and, close up, house numbers: text over the tiles, in the theme's ink
		if ( this.labels ) {

			const T = THEMES[ theme ], L = streetLabels(), used = [], RW = ( this.rotate ? Math.hypot( W, H ) : W ) / 2 + 60, RH = ( this.rotate ? Math.hypot( W, H ) : H ) / 2 + 20;
			const free = ( x, y, w, h ) => { for ( const u of used ) if ( Math.abs( u[ 0 ] - x ) < ( u[ 2 ] + w ) / 2 && Math.abs( u[ 1 ] - y ) < ( u[ 3 ] + h ) / 2 ) return false; used.push( [ x, y, w, h ] ); return true; };
			ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
			if ( L && k > 0.05 ) {

				const fs = this.w < 260 ? 11.5 : 13.5;
				ctx.font = `600 ${fs}px "Barlow Condensed", sans-serif`;
				for ( const q of L ) {

					if ( q.len * k < 70 ) break; // sorted by length: the rest are shorter still
					const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k;
					if ( x < - RW || x > RW || y < - RH || y > RH ) continue;
					if ( ! q.w ) q.w = ctx.measureText( q.t ).width / fs;
					const w = q.w * fs; if ( w > q.len * k * 0.9 || ! free( x, y, w + 26, fs + 12 ) ) continue;
					ctx.save(); ctx.translate( x, y ); ctx.rotate( q.ang );
					ctx.lineWidth = 3.5; ctx.strokeStyle = T.halo; ctx.strokeText( q.t, 0, 0 ); ctx.fillStyle = T.txt; ctx.fillText( q.t, 0, 0 ); ctx.restore();

				}

			}

			if ( k > 1.5 && numTiles.length ) {

				ctx.font = '500 11px "Barlow", sans-serif'; ctx.fillStyle = T.num;
				for ( const list of numTiles ) for ( const n of list ) { const x = ( n[ 0 ] - this.E ) * k, y = ( this.N - n[ 1 ] ) * k; if ( Math.abs( x ) > RW || Math.abs( y ) > RH || ! free( x, y, 20, 14 ) ) continue; ctx.fillText( n[ 2 ], x, y ); }

			}

			ctx.textBaseline = 'alphabetic';

		}

		// outside the play area the map is grey and dimmed, with the border drawn: what is in colour can be driven
		if ( this.bound ) {

			const D = Math.hypot( W, H ), here = areaAt( this.E - ORIGIN_E, - ( this.N - ORIGIN_N ) );
			const border = () => { ctx.beginPath(); AREA_EN.forEach( ( [ e, n ], i ) => ctx[ i ? 'lineTo' : 'moveTo' ]( ( e - this.E ) * k, ( this.N - n ) * k ) ); ctx.closePath(); };
			if ( ! here.inside || here.d * k < D / 2 ) {

				ctx.save();
				border(); ctx.rect( - D, - D, 2 * D, 2 * D ); ctx.clip( 'evenodd' );
				ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect( - D, - D, 2 * D, 2 * D );
				ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(22,24,28,.5)'; ctx.fillRect( - D, - D, 2 * D, 2 * D );
				ctx.restore();
				border();
				ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(13,16,22,.75)'; ctx.stroke();
				ctx.lineWidth = 2.5; ctx.strokeStyle = '#e0442e'; ctx.setLineDash( [ 12, 8 ] ); ctx.stroke(); ctx.setLineDash( [] );

			}

		}

		// drift zones: the area where slides score
		// (since 6 Dec 2026 real outlines: car parks, junctions, port yards; { rings in E / N, name, E, N, r })
		// Martin, 19 Dec 2026: no pink areas on the minimap or the big map, only the starts (the drift disc in `events`).
		// The outline shows for the area whose session is running (leaving it kills the combo) and on the menu's intro map.
		for ( const z of this.zones || [] ) {

			if ( ! this.zoneAll && z.id !== this.zoneNow ) continue;
			const x = ( z.E - this.E ) * k, y = ( this.N - z.N ) * k, r = z.r * k;
			if ( x < - r || y < - r || x > this.w + r || y > this.h + r ) continue;
			ctx.beginPath();
			if ( r < 5 ) ctx.arc( x, y, 5, 0, 7 );
			else for ( const R of z.rings ) { for ( let i = 0; i < R.length; i += 2 ) { const px = ( R[ i ] - this.E ) * k, py = ( this.N - R[ i + 1 ] ) * k; if ( i ) ctx.lineTo( px, py ); else ctx.moveTo( px, py ); } ctx.closePath(); }
			ctx.fillStyle = 'rgba(255,79,154,.2)'; ctx.fill( 'evenodd' );
			ctx.strokeStyle = 'rgba(255,79,154,.95)'; ctx.lineWidth = 2; ctx.setLineDash( [ 7, 5 ] ); ctx.stroke(); ctx.setLineDash( [] );
			if ( r > 14 ) { ctx.font = '600 12px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText( 'DRIFT', x, y + 4 ); ctx.fillStyle = '#ffc2dc'; ctx.fillText( 'DRIFT', x, y + 4 ); }

		}

		// Kaardipatrull's heat map (main.js patrolMapMarks, only while patrolling): a soft red glow per 50 m cell of open faults,
		// stronger where more of them gather; the fixed faults to check as patrol-red pins with a question mark
		if ( this.heat && this.heat.length ) {

			ctx.save(); ctx.globalCompositeOperation = 'lighter';
			for ( const q of this.heat ) {

				const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k, r = Math.max( 9, q.r * 1.1 * k );
				if ( Math.abs( x ) > ( this.rotate ? Math.hypot( this.w, this.h ) : this.w ) / 2 + r || Math.abs( y ) > ( this.rotate ? Math.hypot( this.w, this.h ) : this.h ) / 2 + r ) continue;
				const a = Math.min( 0.75, 0.28 + 0.12 * q.n ), g = ctx.createRadialGradient( x, y, 0, x, y, r );
				g.addColorStop( 0, `rgba(255,60,50,${a})` ); g.addColorStop( 0.55, `rgba(229,72,77,${a * 0.5})` ); g.addColorStop( 1, 'rgba(229,72,77,0)' );
				ctx.fillStyle = g; ctx.beginPath(); ctx.arc( x, y, r, 0, 7 ); ctx.fill();

			}

			ctx.restore();

		}

		for ( const q of this.tasks || [] ) {

			const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k;
			if ( Math.abs( x ) > Math.hypot( this.w, this.h ) / 2 + 12 || Math.abs( y ) > Math.hypot( this.w, this.h ) / 2 + 12 ) continue;
			ctx.fillStyle = '#e5484d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
			ctx.beginPath(); ctx.arc( x, y, 7, 0, 7 ); ctx.fill(); ctx.stroke();
			ctx.font = '700 11px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText( '?', x, y + 4 );

		}

		// the route of the running mode: blue, so it stands out from the yellow streets of the map,
		// with white dashes that flow the way you drive
		const now = performance.now() / 1000;
		if ( this.route && this.route.length > 3 ) {

			const R = this.route;
			ctx.lineJoin = 'round'; ctx.lineCap = 'round';
			const path = () => { ctx.beginPath(); for ( let q = 0; q < R.length; q += 2 ) { const x = ( R[ q ] - this.E ) * k, y = ( this.N - R[ q + 1 ] ) * k; if ( q ) ctx.lineTo( x, y ); else ctx.moveTo( x, y ); } };
			for ( const [ wd, col ] of [ [ 9, 'rgba(8,12,24,.85)' ], [ 5.5, '#19a3ff' ] ] ) { ctx.lineWidth = wd; ctx.strokeStyle = col; path(); ctx.stroke(); }
			ctx.lineWidth = 2.6; ctx.strokeStyle = '#fff'; ctx.setLineDash( [ 9, 21 ] ); ctx.lineDashOffset = - now * 46; path(); ctx.stroke();
			ctx.setLineDash( [] ); ctx.lineDashOffset = 0;

		}

		// markers (start, finish, next gate); the pulsing ones are the ones to find
		for ( const m of this.marks || [] ) {

			const x = ( m.E - this.E ) * k, y = ( this.N - m.N ) * k, r = m.r || 7;
			if ( m.pulse ) for ( const ph of [ 0, 0.5 ] ) { const f = ( now * 0.8 + ph ) % 1; ctx.strokeStyle = m.color || '#e0442e'; ctx.globalAlpha = 1 - f; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc( x, y, r + f * 26, 0, 7 ); ctx.stroke(); ctx.globalAlpha = 1; }
			ctx.fillStyle = m.color || '#e0442e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
			ctx.beginPath(); ctx.arc( x, y, r, 0, 7 ); ctx.fill(); ctx.stroke();
			if ( m.label ) { ctx.font = '600 15px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText( m.label, x, y - r - 6 ); ctx.fillStyle = '#fff'; ctx.fillText( m.label, x, y - r - 6 ); }

		}

		// Tallinn badges near the car (minimap, within ~300 m): a small blue-and-white disc like the hologram on the road
		for ( const q of this.tokens || [] ) {

			const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k;
			const f = 0.5 + 0.5 * Math.sin( now * 4 + q.E );
			ctx.globalAlpha = 0.35 + 0.35 * f; ctx.fillStyle = '#2c9bff'; ctx.beginPath(); ctx.arc( x, y, 9 + f * 3, 0, 7 ); ctx.fill(); ctx.globalAlpha = 1;
			ctx.fillStyle = q.col || '#1d5fd0'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc( x, y, 6, 0, 7 ); ctx.fill(); ctx.stroke();
			ctx.fillStyle = q.col2 || '#fff'; ctx.fillRect( x - 2.5, y - 1, 5, 2 );

		}

		// part crates near the car (minimap, within 250 m): a magenta box (was yellow, the same as fuel)
		for ( const q of this.crates || [] ) {

			const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k, f = 0.5 + 0.5 * Math.sin( now * 4 );
			ctx.globalAlpha = 0.3 + 0.3 * f; ctx.fillStyle = '#ff3fd2'; ctx.beginPath(); ctx.arc( x, y, 10 + f * 3, 0, 7 ); ctx.fill(); ctx.globalAlpha = 1;
			drawPoi( ctx, 'crate', x, y, this.ico || 1, false ); // magenta box with straps: not the fuel stations' yellow square

		}

		// services (Martin, 21 Dec 2026: on the minimap food and workshops looked alike, too small and too close in colour): each
		// kind has its own shape and its own glyph, bigger on the small minimap; see drawPoi below. Grey once visited, the shape stays.
		const S = this.ico || 1;
		for ( const n of [ 'cam', 'fuel', 'charge', 'wash', 'shop', 'dealer', 'food', 'gig' ] ) {

			if ( this.off.has( n ) ) continue;
			for ( const q of this[ n ] || [] ) {

				const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k;
				if ( Math.abs( x ) > this.w / 2 + 14 || Math.abs( y ) > this.h / 2 + 14 ) continue;
				drawPoi( ctx, n, x, y, S, q.done );

			}

		}

		// event starts and viewpoints in their kind's colour (src/kinds.js), each with its own white mark so colour is not the
		// only cue: circuit a ring, gymkhana a cone, sprint a flag-arrow, drift a swirl, viewpoint a dot (grey once visited)
		for ( const q of this.events || [] ) {

			const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k;
			if ( Math.abs( x ) > this.w / 2 + 12 || Math.abs( y ) > this.h / 2 + 12 ) continue;
			if ( this.off.has( q.kind === 'step' ? 'view' : q.kind ) ) continue;
			const r = q.r || 7;
			ctx.fillStyle = q.col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
			ctx.beginPath(); ctx.arc( x, y, r, 0, 7 ); ctx.fill(); ctx.stroke();
			ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath();
			const u = r * 0.5;
			switch ( q.kind ) {

				case 'circuit': ctx.arc( x, y, u, 0, 7 ); ctx.stroke(); break;
				case 'gym': ctx.moveTo( x, y - u ); ctx.lineTo( x + u * 0.8, y + u * 0.8 ); ctx.lineTo( x - u * 0.8, y + u * 0.8 ); ctx.closePath(); ctx.fill(); break;
				case 'sprint': ctx.moveTo( x - u * 0.7, y - u ); ctx.lineTo( x + u, y ); ctx.lineTo( x - u * 0.7, y + u ); ctx.closePath(); ctx.fill(); break;
				case 'drift': ctx.arc( x, y, u, 0.4, 4.6 ); ctx.stroke(); break;
				default: ctx.arc( x, y, u * 0.55, 0, 7 ); ctx.fill();

			}

			if ( q.label && this.mpp < 6 ) { ctx.font = '600 13px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText( q.label, x, y - r - 5 ); ctx.fillStyle = '#fff'; ctx.fillText( q.label, x, y - r - 5 ); }

		}

		// the career's next goal (minimap): a diamond in the goal's colour (the HUD arrow shows the way when it is off the map)
		if ( this.goal ) {

			const x = ( this.goal.E - this.E ) * k, y = ( this.N - this.goal.N ) * k;
			const G = this.goal, s = G.big ? 11 : 6;
			// big map: a pin that stands out from the event discs (a ring round the diamond, the address over it at any zoom)
			if ( G.big ) { ctx.beginPath(); ctx.arc( x, y, 22, 0, Math.PI * 2 ); ctx.lineWidth = 3; ctx.strokeStyle = G.col || '#ffd400'; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#111'; ctx.beginPath(); ctx.arc( x, y, 24.5, 0, Math.PI * 2 ); ctx.stroke(); }
			ctx.save(); ctx.translate( x, y ); ctx.rotate( Math.PI / 4 );
			ctx.fillStyle = G.col || '#ffd400'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
			ctx.fillRect( - s, - s, s * 2, s * 2 ); ctx.strokeRect( - s, - s, s * 2, s * 2 );
			ctx.restore();
			if ( G.big && G.label ) { ctx.font = '700 15px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText( G.label, x, y - 32 ); ctx.fillStyle = '#fff'; ctx.fillText( G.label, x, y - 32 ); }

		}

		// badges still to find, district by district (big map)
		for ( const q of this.off.has( 'dist' ) ? [] : this.districts || [] ) {

			const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k;
			if ( Math.abs( x ) > this.w / 2 + 80 || Math.abs( y ) > this.h / 2 + 30 ) continue; // the canvas origin is the centre of the map
			const txt = q.label || q.name.toUpperCase() + '  ' + ( q.left ? q.left : '✓' );
			ctx.font = '600 14px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
			const w = ctx.measureText( txt ).width + 30;
			ctx.fillStyle = q.left ? 'rgba(13,16,22,.82)' : 'rgba(20,60,32,.82)'; ctx.strokeStyle = q.left ? '#2c9bff' : '#3ecf6a'; ctx.lineWidth = 1.5;
			ctx.beginPath(); ctx.roundRect( x - w / 2, y - 12, w, 24, 12 ); ctx.fill(); ctx.stroke();
			ctx.fillStyle = q.left ? '#1d5fd0' : '#3ecf6a'; ctx.beginPath(); ctx.arc( x - w / 2 + 12, y, 6, 0, 7 ); ctx.fill();
			ctx.fillStyle = '#fff'; ctx.fillText( txt, x + 7, y + 5 );

		}

		// places
		ctx.font = '600 13px "Barlow Condensed", sans-serif';
		ctx.textAlign = 'center';
		for ( const p of this.places ) {

			const x = ( p.E - this.E ) * k, y = ( this.N - p.N ) * k;
			ctx.save(); ctx.translate( x, y ); if ( this.rotate ) ctx.rotate( this.heading );
			ctx.fillStyle = '#e63b2e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
			ctx.beginPath(); ctx.arc( 0, 0, 5, 0, 7 ); ctx.fill(); ctx.stroke();
			ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText( p.name.toUpperCase(), 0, - 10 );
			ctx.fillStyle = '#fff'; ctx.fillText( p.name.toUpperCase(), 0, - 10 );
			ctx.restore();

		}

		// the live city's other drivers (src/live.js): a white dot in a blue ring, the name once zoomed in
		for ( const q of this.off.has( 'live' ) ? [] : this.live || [] ) {

			const x = ( q.E - this.E ) * k, y = ( this.N - q.N ) * k;
			if ( Math.abs( x ) > this.w / 2 + 12 || Math.abs( y ) > this.h / 2 + 12 ) continue;
			ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2c9bff'; ctx.lineWidth = 3;
			ctx.beginPath(); ctx.arc( x, y, 5.5, 0, 7 ); ctx.fill(); ctx.stroke();
			if ( q.name && this.mpp < 8 ) { ctx.font = '600 13px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText( q.name, x, y - 11 ); ctx.fillStyle = '#bfe3ff'; ctx.fillText( q.name, x, y - 11 ); }

		}

		// the car: an arrow with a short tail along its heading (Martin, 7 Dec 2026: the plain triangle did not say which way was forward)
		if ( this.car ) {

			const x = ( this.car.E - this.E ) * k, y = ( this.N - this.car.N ) * k;
			ctx.save(); ctx.translate( x, y ); ctx.rotate( Math.PI - this.car.yaw );
			const sc = this.rotate ? 1 : 1.25;
			ctx.scale( sc, sc );
			ctx.beginPath(); ctx.moveTo( 0, - 13 ); ctx.lineTo( 10, - 1.5 ); ctx.lineTo( 3.6, - 1.5 ); ctx.lineTo( 3.6, 12 ); ctx.lineTo( - 3.6, 12 ); ctx.lineTo( - 3.6, - 1.5 ); ctx.lineTo( - 10, - 1.5 ); ctx.closePath(); // a real arrow with a tail: which end is the nose is clear
			// red with a white edge (Martin, 20 Dec 2026: the yellow one drowned in the yellow main roads)
			ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 5.5; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.fillStyle = ME_COL; ctx.fill();
			ctx.restore();

		}

		// the marker the cursor or the crosshair is on (main.js bigHover): a ring round it
		if ( this.hot && this.hot.layer !== 'districts' ) {

			const q = this.hot.q; ctx.beginPath(); ctx.arc( ( q.E - this.E ) * k, ( this.N - q.N ) * k, this.hot.layer === 'goal' ? 28 : 13, 0, 7 );
			ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();

		}

		ctx.setTransform( d, 0, 0, d, 0, 0 );
		if ( this.cursor ) {

			ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
			ctx.beginPath(); ctx.moveTo( W / 2 - 14, H / 2 ); ctx.lineTo( W / 2 - 4, H / 2 ); ctx.moveTo( W / 2 + 4, H / 2 ); ctx.lineTo( W / 2 + 14, H / 2 );
			ctx.moveTo( W / 2, H / 2 - 14 ); ctx.lineTo( W / 2, H / 2 - 4 ); ctx.moveTo( W / 2, H / 2 + 4 ); ctx.lineTo( W / 2, H / 2 + 14 ); ctx.stroke();
			ctx.shadowBlur = 0;

		}

	}

		// show all of these L-EST points with some air around them
	fit( pts, pad = 1.3 ) {

		this.resize();
		let e0 = Infinity, e1 = - Infinity, n0 = Infinity, n1 = - Infinity;
		for ( let q = 0; q < pts.length; q += 2 ) { e0 = Math.min( e0, pts[ q ] ); e1 = Math.max( e1, pts[ q ] ); n0 = Math.min( n0, pts[ q + 1 ] ); n1 = Math.max( n1, pts[ q + 1 ] ); }
		this.E = ( e0 + e1 ) / 2; this.N = ( n0 + n1 ) / 2;
		this.mpp = Math.max( 1.2, ( e1 - e0 ) / Math.max( 50, this.w ) * pad, ( n1 - n0 ) / Math.max( 50, this.h ) * pad );

	}

	inside( E, N ) { return ! this.bound || inArea( E - ORIGIN_E, - ( N - ORIGIN_N ) ); }

	zoomAt( f, px = this.w / 2, py = this.h / 2 ) {

		if ( ! this.w ) { this.resize(); if ( arguments.length < 2 ) { px = this.w / 2; py = this.h / 2; } }
		const a = this.toEN( px, py );
		this.mpp = Math.max( 0.18, Math.min( 40, this.mpp * f ) );
		const b = this.toEN( px, py );
		this.E += a.E - b.E; this.N += a.N - b.N;

	}

	pan( dx, dy ) {

		if ( ! this.w ) this.resize();
		const p = this.toEN( this.w / 2 - dx, this.h / 2 - dy );
		if ( isFinite( p.E ) && isFinite( p.N ) ) { this.E = p.E; this.N = p.N; }

	}

}

export const worldToEN = ( x, z ) => ( { E: x + ORIGIN_E, N: - z + ORIGIN_N } );
export const enToWorld = ( E, N ) => ( { x: E - ORIGIN_E, z: - ( N - ORIGIN_N ) } );


// One marker per kind of service, drawn round (x, y) at scale s (1 = the big map's size). Shapes differ so colour is never the
// only cue: fuel a yellow square with a pump, charging a green square with a bolt, wash a blue drop, workshop a dark hexagon
// (a nut) with a spanner, food a red-orange disc with fork and knife, a speed camera a white box with a lens, part crates a magenta box. The big map's legend draws
// its swatches with this too (main.js mapLegend), so the legend and the map always match.
export const POI_COL = { fuel: '#ffc400', charge: '#22e07a', wash: '#2f9bff', shop: '#2b3038', dealer: '#f4f6f8', food: '#ff4a1c', crate: '#e535c4', gig: '#8a2be2', cam: '#f4f6f8' };
export function drawPoi( ctx, kind, x, y, s = 1, done = false ) {

	const bg = done ? '#8a8f98' : POI_COL[ kind ] || '#fff', ink = done ? '#eef0f3' : ( kind === 'fuel' || kind === 'charge' || kind === 'cam' || kind === 'dealer' ) ? '#14161a' : '#fff';
	ctx.save(); ctx.translate( x, y ); ctx.scale( s, s );
	ctx.lineJoin = 'round'; ctx.lineCap = 'round';
	ctx.beginPath();
	switch ( kind ) {

		case 'fuel': case 'charge': case 'crate': ctx.roundRect( - 6.5, - 6.5, 13, 13, kind === 'crate' ? 1 : 2.5 ); break;
		case 'cam': ctx.roundRect( - 7.5, - 5, 15, 10.5, 2 ); break;
		case 'wash': ctx.moveTo( 0, - 8.5 ); ctx.bezierCurveTo( 4, - 3.5, 6.5, - 0.5, 6.5, 2 ); ctx.arc( 0, 2, 6.5, 0, Math.PI ); ctx.bezierCurveTo( - 6.5, - 0.5, - 4, - 3.5, 0, - 8.5 ); break;
		case 'shop': for ( let i = 0; i < 6; i ++ ) { const a = Math.PI / 6 + i * Math.PI / 3; ctx.lineTo( Math.cos( a ) * 7.4, Math.sin( a ) * 7.4 ); } ctx.closePath(); break;
		default: ctx.arc( 0, 0, 6.8, 0, 7 );

	}

	ctx.fillStyle = bg; ctx.fill();
	ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 3.4; ctx.stroke(); // a dark halo first: reads on light and dark tiles
	ctx.strokeStyle = kind === 'shop' && ! done ? '#ffb02e' : '#fff'; ctx.lineWidth = 1.8; ctx.stroke();
	ctx.fillStyle = ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
	switch ( kind ) {

		case 'fuel': // the pump: body, window, hose
			ctx.fillRect( - 3.6, - 3.8, 4.4, 7.6 ); ctx.fillStyle = bg; ctx.fillRect( - 2.8, - 3, 2.8, 2.2 ); ctx.fillStyle = ink;
			ctx.beginPath(); ctx.moveTo( 0.8, - 1 ); ctx.lineTo( 2.6, - 1 ); ctx.lineTo( 2.6, 2.6 ); ctx.moveTo( 2.6, - 1 ); ctx.lineTo( 3.4, - 3.4 ); ctx.lineWidth = 1.2; ctx.stroke(); break;
		case 'charge':
			ctx.beginPath(); ctx.moveTo( 1.4, - 5 ); ctx.lineTo( - 3.4, 0.9 ); ctx.lineTo( - 0.2, 0.9 ); ctx.lineTo( - 1.4, 5 ); ctx.lineTo( 3.4, - 0.9 ); ctx.lineTo( 0.2, - 0.9 ); ctx.closePath(); ctx.fill(); break;
		case 'wash': // two waves
			ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo( - 3.4, 1 ); ctx.quadraticCurveTo( - 1.7, - 0.4, 0, 1 ); ctx.quadraticCurveTo( 1.7, 2.4, 3.4, 1 ); ctx.moveTo( - 3.4, 4 ); ctx.quadraticCurveTo( - 1.7, 2.6, 0, 4 ); ctx.quadraticCurveTo( 1.7, 5.4, 3.4, 4 ); ctx.stroke(); break;
		case 'shop': // a spanner
			ctx.lineWidth = 1.9; ctx.beginPath(); ctx.moveTo( - 3.3, 3.3 ); ctx.lineTo( 1, - 1 ); ctx.stroke();
			ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc( 2.1, - 2.1, 2, 0.9, 5.4 ); ctx.stroke(); break;
		case 'food': // fork and knife
			ctx.lineWidth = 1.2; ctx.beginPath();
			ctx.moveTo( - 2.6, - 4 ); ctx.lineTo( - 2.6, 4 ); ctx.moveTo( - 3.8, - 4 ); ctx.lineTo( - 3.8, - 1.2 ); ctx.moveTo( - 1.4, - 4 ); ctx.lineTo( - 1.4, - 1.2 ); ctx.moveTo( - 3.8, - 1.2 ); ctx.lineTo( - 1.4, - 1.2 );
			ctx.stroke(); ctx.beginPath(); ctx.moveTo( 2.4, 4 ); ctx.lineTo( 2.4, - 4 ); ctx.quadraticCurveTo( 4.4, - 2, 3.6, 0.6 ); ctx.lineTo( 2.4, 0.6 ); ctx.lineWidth = 1.3; ctx.stroke(); break;
		case 'dealer': // a car from the side
			ctx.beginPath(); ctx.moveTo( - 4.6, 1.8 ); ctx.lineTo( - 4.6, - 0.2 ); ctx.lineTo( - 2.6, - 0.9 ); ctx.lineTo( - 1.4, - 3 ); ctx.lineTo( 1.8, - 3 ); ctx.lineTo( 3, - 0.9 ); ctx.lineTo( 4.6, - 0.2 ); ctx.lineTo( 4.6, 1.8 ); ctx.closePath(); ctx.fill();
			ctx.beginPath(); ctx.arc( - 2.5, 2, 1.3, 0, 7 ); ctx.arc( 2.5, 2, 1.3, 0, 7 ); ctx.fill(); break;
		case 'gig': // a note
			ctx.beginPath(); ctx.ellipse( - 1.6, 3, 2.1, 1.6, - 0.4, 0, 7 ); ctx.fill(); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo( 0.3, 2.6 ); ctx.lineTo( 0.3, - 4.4 ); ctx.lineTo( 3.6, - 3.2 ); ctx.lineTo( 3.6, - 1.2 ); ctx.stroke(); break;
		case 'cam': // the lens and the flash
			ctx.beginPath(); ctx.arc( - 1.2, 0.4, 3, 0, 7 ); ctx.fill(); ctx.fillStyle = done ? ink : '#e0442e'; ctx.fillRect( 3.4, - 3, 2.4, 2.2 ); break;
		case 'crate': // straps
			ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo( - 6.5, - 1 ); ctx.lineTo( 6.5, - 1 ); ctx.moveTo( 0, - 6.5 ); ctx.lineTo( 0, 6.5 ); ctx.stroke(); break;

	}

	ctx.restore();

}
