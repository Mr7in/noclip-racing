// Every dashed line of the paint plan ends: roads.js walks it by what is left of its period, and with 1e-17 left the old walker never moved on and the game hung (26 Dec 2026).
import fs from 'node:fs';
let lines = 0; const bad = [];
for ( const f of fs.readdirSync( 'public/paint' ).filter( f => /^q_.*json$/.test( f ) ) ) for ( const [ k, c ] of Object.entries( JSON.parse( fs.readFileSync( 'public/paint/' + f, 'utf8' ) ) ) ) for ( const L of c.l || [] ) {

	if ( ! L[ 2 ] ) continue;
	lines ++; const on = L[ 1 ] / 100, per = L[ 2 ] / 100, ph = L[ 3 ] / 100; let s = 0;
	walk: for ( let i = 5; i + 3 < L.length; i += 2 ) {

		const len = Math.hypot( L[ i + 2 ] - L[ i ], L[ i + 3 ] - L[ i + 1 ] ) / 100; if ( len < 1e-4 ) continue;
		for ( let t = 0; t < len - 1e-6; ) { const m = ( ( s + t + ph ) % per + per ) % per, n = Math.min( len, t + ( m < on - 1e-6 ? on - m : per - m ) ); if ( ! ( n > t ) ) { bad.push( `${ f } ${ k } ${ L.slice( 0, 7 ) }` ); break walk; } t = n; }
		s += len;

	}

}
if ( bad.length ) { console.error( bad.slice( 0, 9 ).join( '\n' ) ); console.error( bad.length + ' dashed lines that never end (move the phase by 1 cm)' ); process.exit( 1 ); }
console.log( 'dashed paint ok:', lines, 'lines' );
