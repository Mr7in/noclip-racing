// Player avatars are emblems now (14 Dec 2026, Martin: the cartoon faces were too cartoon for the game). See src/emblem.js
// for the shapes and the format, and main.js `openEmblem` for the editor (Karjäär > Embleem).
//   avatarOf( user, store ) -> { u, L }: the player's emblem layers (whose: user name, '' for this device's guest)
//   avatarSVG( a )          -> the SVG; a number (older callers, scripts/avatars-sheet.mjs) draws that number's default emblem
// Other players' emblems come from the server (GET /api/emblems) in batches and are kept for the session; a picture drawn
// before its emblem arrived is swapped in place (every avatar SVG carries data-emb = the name). Without one a player gets
// the default emblem their name hashes to, the same on every device.

import { decode, encode, emblemSVG, defaultEmblem } from './emblem.js';

const known = new Map(); // lower-case name -> layers or null (asked, has none)
const asked = new Set(), queue = new Set(), listeners = new Set();
let fetcher = null, store = null, own = null, who = () => null, timer = 0;
const me = () => { const u = who(); return u ? u.toLowerCase() : null; };

const hashOf = s => { let h = 2166136261; for ( const ch of s.toLowerCase() ) h = Math.imul( h ^ ch.codePointAt( 0 ), 16777619 ) >>> 0; return h; };
const esc = s => String( s ).replace( /[&<>"]/g, c => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } )[ c ] );

// main.js: how to ask the server ( names -> { name: code } ), the store this device keeps its own emblem in, and who is
// signed in ( () => name or null ): their own emblem is drawn from this device, never from the cache
export function initEmblems( o ) {

	fetcher = o.fetch; store = o.store; if ( o.who ) who = o.who;
	own = decode( store.get( 'emblem', '' ) );

}

export function ownEmblem() { return own; }
export function ownCode() { return own ? encode( own ) : ''; }

// a new emblem of this player's (the editor, or the account's from the server): kept, every picture of it redrawn
export function setOwnEmblem( L ) {

	own = L && L.length ? L : null;
	if ( store ) store.set( 'emblem', own ? encode( own ) : '' );
	if ( me() ) known.set( me(), own );
	redraw( me() || '' );
	for ( const f of listeners ) f( me() || '', own );

}

// live.js: be told when someone's emblem arrives (their car's sticker)
export function onEmblem( f ) { listeners.add( f ); return () => listeners.delete( f ); }

// the layers to draw for a player right now (asks the server in the background when not known yet)
export function emblemOf( user ) {

	if ( ! user || ( me() && user.toLowerCase() === me() ) ) {

		if ( own ) return own;
		if ( user ) return defaultEmblem( hashOf( user ) );
		let n = store ? store.get( 'avatar', - 1 ) : 1;
		if ( store && ! ( n >= 0 ) ) { n = Math.floor( Math.random() * 4294967296 ); store.set( 'avatar', n ); }
		return defaultEmblem( n );

	}

	const k = user.toLowerCase();
	if ( known.has( k ) ) return known.get( k ) || defaultEmblem( hashOf( user ) );
	want( user );
	return defaultEmblem( hashOf( user ) );

}

// is this player's emblem their own (made in the editor) or the default one: the car sticker only shows a made one
export function hasEmblem( user ) {

	if ( ! user || ( me() && user.toLowerCase() === me() ) ) return !! own;
	const k = user.toLowerCase();
	if ( ! known.has( k ) ) want( user );
	return !! known.get( k );

}

export function avatarOf( user ) { return { u: user || '', L: emblemOf( user ) }; }

export function avatarSVG( a ) {

	if ( typeof a === 'number' ) return emblemSVG( defaultEmblem( a ) );
	return emblemSVG( a.L, { attrs: ` data-emb="${esc( a.u.toLowerCase() )}"` } );

}

function want( user ) {

	const k = user.toLowerCase();
	if ( asked.has( k ) || ! fetcher ) return;
	asked.add( k ); queue.add( user );
	if ( ! timer ) timer = setTimeout( flush, 60 );

}

async function flush() {

	timer = 0;
	const names = [ ...queue ].slice( 0, 60 );
	for ( const n of names ) queue.delete( n );
	if ( queue.size ) timer = setTimeout( flush, 60 );
	let got = null;
	try { got = await fetcher( names ); } catch { got = null; }
	if ( ! got ) { for ( const n of names ) asked.delete( n.toLowerCase() ); return; } // try again on the next draw
	const lower = {};
	for ( const [ n, code ] of Object.entries( got ) ) lower[ n.toLowerCase() ] = code;
	for ( const n of names ) {

		const k = n.toLowerCase(), L = decode( lower[ k ] || '' );
		known.set( k, L );
		if ( L ) { redraw( k ); for ( const f of listeners ) f( n, L ); }

	}

}

// swap every avatar of this player already on screen
function redraw( k ) {

	if ( typeof document === 'undefined' ) return;
	for ( const s of document.querySelectorAll( 'svg[data-emb]' ) ) {

		if ( s.getAttribute( 'data-emb' ) !== k ) continue;
		const t = document.createElement( 'template' );
		t.innerHTML = avatarSVG( { u: k, L: emblemOf( k || null ) } );
		s.replaceWith( t.content.firstChild );

	}

}
