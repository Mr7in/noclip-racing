// When the graphics context is gone (25 Dec 2026; performance.md, "Chrome blocks the page after a second loss").
// Chrome gives a page whose GPU process went down twice no new WebGL context for about two minutes ("Web page caused context
// loss and was blocked"). Tried in Chrome by killing its GPU process: a reload made by the page, from a timer or a button, does
// not lift that, F5 does at once, and it runs out by itself (115 s). So the page says so, asks again every five seconds and
// loads itself when a context is given.
import { t } from './i18n.js';

let box = null;
export function glNotice( text, button ) {

	if ( ! box ) {

		box = document.createElement( 'div' ); box.id = 'gl-notice';
		box.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;gap:1rem;align-items:center;justify-content:center;background:#0d1017;color:#fff;font:600 1.2rem/1.5 system-ui,sans-serif;text-align:center;padding:2rem;white-space:pre-line';
		document.body.appendChild( box );

	}

	box.textContent = text;
	if ( button ) { const b = document.createElement( 'button' ); b.textContent = t( 'Laadi uuesti' ); b.style.cssText = 'font:inherit;padding:.6rem 1.4rem;border-radius:.5rem;border:0;cursor:pointer'; b.onclick = () => location.reload(); box.appendChild( b ); }

}

// is a context to be had now? '' = yes, else the browser's own words
export function glProbe() {

	const c = document.createElement( 'canvas' ); let why = '';
	c.addEventListener( 'webglcontextcreationerror', e => { why = e.statusMessage || ''; } );
	const gl = c.getContext( 'webgl2' );
	if ( ! gl ) return why || 'no context';
	const x = gl.getExtension( 'WEBGL_lose_context' ); if ( x ) x.loseContext();
	return '';

}

// the page got no context: tell, wait, load again. `say( what, why, seconds )` writes the event
export function glWait( say, touch ) {

	const t0 = performance.now(), why = glProbe(), blocked = /blocked/i.test( why );
	say( blocked ? 'blocked' : 'none', why, 0 );
	glNotice( blocked ? t( 'Brauser pani pärast graafika katkemist mängu pausile.' ) + '\n' + ( touch ? t( 'Mäng laeb end ise kuni 2 minuti pärast.' ) : t( 'Vajuta F5, siis jätkub kohe. Muidu laeb mäng end ise kuni 2 minuti pärast.' ) )
		: t( 'Brauser ei anna mängule graafikat.' ) + '\n' + t( 'Sulge brauser täielikult ja ava mäng uuesti.' ) );
	// three automatic loads in ten minutes at most: a browser that gives the probe a context and the game none must not go round for ever
	let n = []; try { n = JSON.parse( sessionStorage.getItem( 'tr-gl-auto' ) || '[]' ).filter( a => Date.now() - a < 600000 ); } catch { /* private mode */ }
	if ( n.length >= 3 ) return;
	const id = setInterval( () => {

		if ( glProbe() ) return;
		clearInterval( id );
		try { sessionStorage.setItem( 'tr-gl-auto', JSON.stringify( [ ...n, Date.now() ] ) ); } catch { return; }
		say( 'back', '', Math.round( ( performance.now() - t0 ) / 1000 ) );
		setTimeout( () => location.reload(), 300 );

	}, 5000 );

}
