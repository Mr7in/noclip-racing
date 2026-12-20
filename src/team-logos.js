// Logos of the real teams in the paddock (Martin, 20 Dec 2026: Team-O Racing, EST1 Racing and Stickit join the game's invented
// teams in src/flags.js TEAMS). One sprite, public/ads/team-logos.png, made from each team's own logo files (team-o.racing,
// est1racing.com, stickit.ee). Drawn into the canvases of flags, tent valances and transporter sides; those are drawn at once
// with the team's colours and drawn again when the sprite has loaded (whenLogos).

export const LOGOS = {
	teamo_hor: [ 0, 0, 768, 287 ], teamo_mark: [ 768, 0, 256, 198 ],
	est1_hor: [ 0, 292, 768, 142 ], est1_mark: [ 768, 292, 256, 123 ],
	stickit_mark: [ 0, 440, 510, 225 ], stickit_slogan: [ 520, 440, 425, 278 ],
};

let IMG = null, OK = false;
const WAIT = [];
function load() {

	if ( IMG || typeof Image === 'undefined' ) return;
	IMG = new Image();
	IMG.onload = () => { OK = true; WAIT.splice( 0 ).forEach( f => { try { f(); } catch ( e ) { console.warn( e ); } } ); };
	IMG.src = './ads/team-logos.png';

}

// cb runs once the sprite is there (at once if it already is)
export function whenLogos( cb ) { load(); if ( OK ) cb(); else WAIT.push( cb ); }

// draws logo `name` into the box ( cx, cy, w, h ), kept to its own shape; false while the sprite is not there yet
export function drawLogo( x, name, cx, cy, w, h ) {

	load();
	if ( ! OK ) return false;
	const [ sx, sy, sw, sh ] = LOGOS[ name ], k = Math.min( w / sw, h / sh ), dw = sw * k, dh = sh * k;
	x.drawImage( IMG, sx, sy, sw, sh, cx - dw / 2, cy - dh / 2, dw, dh );
	return true;

}
