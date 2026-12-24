import * as THREE from 'three';
import { Batch, item } from './knock.js';
import { drawLogo, whenLogos } from './team-logos.js';

// Flag poles for the circuits (src/raceway.js, src/tabasalu.js). A flag is a code:
//   ee, tln (Tallinn: three blue and three white bars, blue on top), harku (Harku vald: white over blue, the parish arms in the
//   middle of the white bar: a blue shield quartered by a silver cross, a silver eight-pointed star in the first quarter),
//   lv, lt, fi, se, dk, no, pl, and t0..t9: the game's own racing teams (TEAMS). The teams are invented for the game, names and
//   marks alike (Martin, 5 Dec 2026: no car makers' logos; made-up teams instead).
// and p0..p6, viru: one-colour and shop flags (PLAIN).
// All flags of a site are one mesh: one atlas. The cloth is a real cloth simulation, run once by scripts/flags/bake-cloth.mjs and
// played back in the vertex shader from a small texture (public/flag-cloth.bin), each flag at its own moment of the loop.

export const TEAMS = [
	{ name: 'PAEKIVI RACING', a: '#f26a1b', b: '#1d1f24', mark: 'chevron' },
	{ name: 'PÕHJATÄHT RALLY', a: '#0b2a6f', b: '#ffd21e', mark: 'star' },
	{ name: 'KANALI MOTORSPORT', a: '#c8102e', b: '#ffffff', mark: 'bars' },
	{ name: 'HUNDIULG RT', a: '#2b2d31', b: '#9be22d', mark: 'fang' },
	{ name: 'MERIKOTKAS RACING', a: '#0f6f8a', b: '#f3f3ef', mark: 'wing' },
	{ name: 'TUULISPASK', a: '#6a2bb0', b: '#ffffff', mark: 'swirl' },
	{ name: 'RAUDROHI MOTORSPORT', a: '#1f7a3a', b: '#f2e641', mark: 'chevron' },
	{ name: 'VIRMALISED RALLY', a: '#101a3a', b: '#35e0c2', mark: 'wave' },
	{ name: 'SUUR TÕLL RACING', a: '#e6e6e0', b: '#c8102e', mark: 'bars' },
	{ name: 'KADAKAS SPORT', a: '#f2c200', b: '#16181c', mark: 'star' },
	// real teams with their own logos (Martin, 20 Dec 2026; src/team-logos.js): t10..t12
	{ name: 'TEAM-O RACING', a: '#f4f4f2', b: '#ed1c24', mark: 'logo', hor: 'teamo_hor', sym: 'teamo_mark', site: 'TEAM-O.RACING' },
	{ name: 'EST1 RACING', a: '#121212', b: '#ff5f1f', mark: 'logo', hor: 'est1_hor', sym: 'est1_mark', site: 'EST1RACING.COM' },
	{ name: 'STICKIT', a: '#2b2d31', b: '#ffbb00', mark: 'logo', hor: 'stickit_mark', sym: 'stickit_mark', slogan: 'stickit_slogan', site: 'STICKIT.EE' },
];

// one colour: Rocca al Mare's row (green-blue, blue, yellow, pale blue, green), the runway kicker's orange
const PLAIN = { p0: '#1f8c84', p1: '#3b6fc4', p2: '#e8c62a', p3: '#7fb2e0', p4: '#1c7a4c', p5: '#ff6a00', viru: '#d2256f' };
const CODES = [ 'ee', 'tln', 'harku', 'lv', 'lt', 'fi', 'se', 'dk', 'no', 'pl', ...TEAMS.map( ( t, i ) => 't' + i ), ...Object.keys( PLAIN ), 'maardu', 'viimsi' ]; // (new codes go at the end: a flag's cell is its place in this list)
const COLS = 4, ROWS = Math.ceil( CODES.length / COLS ), CW = 264, CHH = 168; // 11 : 7 cells

function star( x, cx, cy, r, n, col ) {

	x.fillStyle = col; x.beginPath();
	for ( let i = 0; i < n * 2; i ++ ) { const a = - Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * 0.45 : r; x.lineTo( cx + Math.cos( a ) * q, cy + Math.sin( a ) * q ); }
	x.closePath(); x.fill();

}

// a team's own mark, drawn in a box of side s around ( cx, cy )
export function teamMark( x, t, cx, cy, s ) {

	if ( t.mark === 'logo' ) { drawLogo( x, t.sym, cx, cy, s * 1.3, s * 0.9 ); return; }
	x.save(); x.translate( cx, cy ); x.fillStyle = t.b; x.strokeStyle = t.b; x.lineWidth = s * 0.13; x.lineJoin = 'miter';
	if ( t.mark === 'chevron' ) for ( const o of [ - 0.2, 0.12 ] ) { x.beginPath(); x.moveTo( - s * 0.38, s * ( o + 0.2 ) ); x.lineTo( 0, s * ( o - 0.14 ) ); x.lineTo( s * 0.38, s * ( o + 0.2 ) ); x.stroke(); }
	else if ( t.mark === 'star' ) star( x, 0, 0, s * 0.42, 8, t.b );
	else if ( t.mark === 'bars' ) for ( let i = - 1; i <= 1; i ++ ) { x.save(); x.transform( 1, 0, - 0.45, 1, 0, 0 ); x.fillRect( i * s * 0.26 - s * 0.08, - s * 0.36, s * 0.16, s * 0.72 ); x.restore(); }
	else if ( t.mark === 'fang' ) { x.beginPath(); x.moveTo( - s * 0.4, - s * 0.3 ); x.lineTo( - s * 0.12, s * 0.36 ); x.lineTo( 0, - s * 0.08 ); x.lineTo( s * 0.12, s * 0.36 ); x.lineTo( s * 0.4, - s * 0.3 ); x.lineTo( 0, - s * 0.36 ); x.closePath(); x.fill(); }
	else if ( t.mark === 'wing' ) for ( let i = 0; i < 3; i ++ ) { x.beginPath(); x.moveTo( - s * 0.42, s * ( - 0.3 + i * 0.26 ) ); x.quadraticCurveTo( 0, s * ( - 0.42 + i * 0.26 ), s * ( 0.42 - i * 0.14 ), s * ( - 0.1 + i * 0.2 ) ); x.stroke(); }
	else if ( t.mark === 'swirl' ) { x.beginPath(); for ( let a = 0; a < 11; a += 0.2 ) { const r = s * 0.04 * a; x.lineTo( Math.cos( a ) * r, Math.sin( a ) * r ); } x.stroke(); }
	else { x.beginPath(); for ( let i = 0; i <= 20; i ++ ) x.lineTo( - s * 0.42 + i * s * 0.042, Math.sin( i * 0.75 ) * s * 0.2 ); x.stroke(); x.beginPath(); for ( let i = 0; i <= 20; i ++ ) x.lineTo( - s * 0.42 + i * s * 0.042, s * 0.24 + Math.sin( i * 0.75 + 1 ) * s * 0.12 ); x.stroke(); }
	x.restore();

}

function draw( x, code, w, h ) {

	const bars = ( ...c ) => c.forEach( ( col, i ) => { x.fillStyle = col; x.fillRect( 0, Math.round( i * h / c.length ), w, Math.ceil( h / c.length ) ); } );
	// a Nordic cross: field, cross, an inner cross (Norway); units of 1/16 of the height
	const cross = ( field, col, inner ) => {

		const u = h / 16; x.fillStyle = field; x.fillRect( 0, 0, w, h );
		const band = ( t, c ) => { x.fillStyle = c; x.fillRect( 0, h / 2 - t * u / 2, w, t * u ); x.fillRect( 6 * u + ( 4 - t ) * u / 2 - u * 0.5, 0, t * u, h ); };
		band( inner ? 4 : 3.2, col ); if ( inner ) band( 2, inner );

	};

	if ( PLAIN[ code ] ) {

		x.fillStyle = PLAIN[ code ]; x.fillRect( 0, 0, w, h );
		// an upright banner 1.2 x 5.2 m: the cell is stretched, so the word is drawn squeezed
		if ( code === 'viru' ) { x.save(); x.translate( w / 2, h * 0.5 ); x.scale( 1, ( h / 5.2 ) / ( w / 1.2 ) ); x.fillStyle = '#ffffff'; x.font = 'bold 104px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( 'viru', 0, 0, w * 0.86 ); x.restore(); }

	} else if ( code === 'ee' ) bars( '#0072ce', '#000000', '#ffffff' );
	else if ( code === 'tln' ) bars( '#0061a8', '#ffffff', '#0061a8', '#ffffff', '#0061a8', '#ffffff' );
	else if ( code === 'lv' ) { x.fillStyle = '#9d2235'; x.fillRect( 0, 0, w, h ); x.fillStyle = '#ffffff'; x.fillRect( 0, h * 0.4, w, h * 0.2 ); }
	else if ( code === 'lt' ) bars( '#fdb913', '#006a44', '#c1272d' );
	else if ( code === 'pl' ) bars( '#ffffff', '#dc143c' );
	else if ( code === 'fi' ) cross( '#ffffff', '#002f6c' );
	else if ( code === 'se' ) cross( '#006aa7', '#fecc02' );
	else if ( code === 'dk' ) cross( '#c8102e', '#ffffff' );
	else if ( code === 'no' ) cross( '#ba0c2f', '#ffffff', '#00205b' );
	else if ( code === 'maardu' ) { x.fillStyle = '#009fda'; x.fillRect( 0, 0, w, h ); x.fillStyle = '#ffffff'; x.fillRect( 0, h * 2 / 7, w, h * 3 / 7 ); } // Maardu linn: blue, white, blue 2 : 3 : 2 (Pantone 299; FOTW)
	else if ( code === 'viimsi' ) {

		// Viimsi vald: a blue cloth, the arms in the middle in a white frame. The arms (the parish statute; FOTW): a blue shield, a silver point down from its
		// top edge onto a silver wave, the foot black
		x.fillStyle = '#0072ce'; x.fillRect( 0, 0, w, h );
		const sw = h * 0.44, sh = h * 0.54, cx = w / 2, top = h * 0.23;
		const shield = k => { x.beginPath(); x.moveTo( cx - sw / 2 - k, top - k ); x.lineTo( cx + sw / 2 + k, top - k ); x.lineTo( cx + sw / 2 + k, top + sh * 0.55 ); x.quadraticCurveTo( cx + sw / 2 + k, top + sh * 0.9 + k, cx, top + sh + k ); x.quadraticCurveTo( cx - sw / 2 - k, top + sh * 0.9 + k, cx - sw / 2 - k, top + sh * 0.55 ); x.closePath(); };
		shield( h * 0.03 ); x.fillStyle = '#ffffff'; x.fill();
		x.save(); shield( 0 ); x.fillStyle = '#0072ce'; x.fill(); x.clip();
		x.fillStyle = '#111111'; x.fillRect( cx - sw / 2, top + sh * 0.66, sw, sh );
		x.fillStyle = '#e9edf2';
		x.beginPath(); x.moveTo( cx - sw * 0.36, top ); x.lineTo( cx + sw * 0.36, top ); x.lineTo( cx, top + sh * 0.56 ); x.closePath(); x.fill();
		x.beginPath(); x.moveTo( cx - sw / 2, top + sh * 0.58 ); for ( let i = 0; i <= 12; i ++ ) x.lineTo( cx - sw / 2 + sw * i / 12, top + sh * ( 0.56 + ( i % 2 ? 0.035 : - 0.035 ) ) ); for ( let i = 12; i >= 0; i -- ) x.lineTo( cx - sw / 2 + sw * i / 12, top + sh * ( 0.68 + ( i % 2 ? 0.035 : - 0.035 ) ) ); x.closePath(); x.fill();
		x.restore();

	}
	else if ( code === 'harku' ) {

		bars( '#ffffff', '#005eb8' );
		// the arms in the middle of the white bar
		const sw = h * 0.3, sh = h * 0.38, cx = w / 2, top = h * 0.06;
		x.save(); x.beginPath(); x.moveTo( cx - sw / 2, top ); x.lineTo( cx + sw / 2, top ); x.lineTo( cx + sw / 2, top + sh * 0.55 ); x.quadraticCurveTo( cx + sw / 2, top + sh * 0.9, cx, top + sh ); x.quadraticCurveTo( cx - sw / 2, top + sh * 0.9, cx - sw / 2, top + sh * 0.55 ); x.closePath();
		x.fillStyle = '#005eb8'; x.fill(); x.clip();
		x.fillStyle = '#e9edf2'; x.fillRect( cx - sw * 0.09, top, sw * 0.18, sh ); x.fillRect( cx - sw / 2, top + sh * 0.4 - sw * 0.09, sw, sw * 0.18 );
		star( x, cx - sw * 0.28, top + sh * 0.17, sw * 0.14, 8, '#e9edf2' );
		x.restore();

	} else {

		const t = TEAMS[ + code.slice( 1 ) ];
		x.fillStyle = t.a; x.fillRect( 0, 0, w, h );
		if ( t.mark === 'logo' ) {

			// a real team: its own logo across the flag, a stripe and the web address under it
			x.fillStyle = t.b; x.fillRect( 0, h * 0.8, w, h * 0.05 );
			drawLogo( x, t.hor, w / 2, h * 0.42, w * 0.86, h * 0.62 );
			x.font = `bold ${ Math.round( h * 0.1 ) }px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( t.site, w / 2, h * 0.92, w * 0.9 );
			return;

		}
		x.fillStyle = t.b; x.fillRect( 0, h * 0.8, w, h * 0.05 ); x.fillRect( 0, h * 0.15, w, h * 0.05 );
		teamMark( x, t, w * 0.5, h * 0.44, h * 0.44 );
		x.font = `bold ${ Math.round( h * 0.115 ) }px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( t.name, w / 2, h * 0.905, w * 0.94 );

	}

}

let ATLAS = null;
export function flagAtlas() {

	if ( ATLAS ) return ATLAS;
	const c = document.createElement( 'canvas' ); c.width = COLS * CW; c.height = ROWS * CHH;
	const x = c.getContext( '2d' );
	const all = () => CODES.forEach( ( code, i ) => { x.save(); x.translate( ( i % COLS ) * CW, Math.floor( i / COLS ) * CHH ); x.beginPath(); x.rect( 0, 0, CW, CHH ); x.clip(); draw( x, code, CW, CHH ); x.restore(); } );
	all();
	ATLAS = new THREE.CanvasTexture( c ); ATLAS.colorSpace = THREE.SRGBColorSpace; ATLAS.anisotropy = 4;
	whenLogos( () => { all(); ATLAS.needsUpdate = true; } );
	return ATLAS;

}

// a transporter's side, w x h (5 : 1), for the semi-trailers in the paddock (src/raceway.js `sides`): the team's colour, a
// swoosh in its second colour along the bottom, the name or the real team's logo big in the middle. Drawn again when the logo
// sprite has loaded.
export function teamSide( x, t, w, y0, h ) {

	x.fillStyle = t.a; x.fillRect( 0, y0, w, h );
	x.fillStyle = t.b;
	x.beginPath(); x.moveTo( 0, y0 + h * 0.78 ); x.lineTo( w * 0.62, y0 + h * 0.78 ); x.lineTo( w * 0.7, y0 + h * 0.62 ); x.lineTo( w, y0 + h * 0.62 ); x.lineTo( w, y0 + h * 0.74 ); x.lineTo( w * 0.73, y0 + h * 0.74 ); x.lineTo( w * 0.65, y0 + h * 0.9 ); x.lineTo( 0, y0 + h * 0.9 ); x.closePath(); x.fill();
	x.fillRect( 0, y0 + h * 0.06, w, h * 0.025 );
	x.textAlign = 'center'; x.textBaseline = 'middle';
	if ( t.mark !== 'logo' ) {

		teamMark( x, t, w * 0.13, y0 + h * 0.4, h * 0.46 );
		x.font = `bold ${ Math.round( h * 0.3 ) }px Arial`; x.fillText( t.name, w * 0.57, y0 + h * 0.41, w * 0.72 );
		return;

	}

	drawLogo( x, t.slogan ? t.sym : t.hor, w * 0.42, y0 + h * 0.4, w * 0.62, h * 0.56 );
	if ( t.slogan ) drawLogo( x, t.slogan, w * 0.82, y0 + h * 0.4, w * 0.24, h * 0.5 );
	else teamMark( x, t, w * 0.87, y0 + h * 0.4, h * 0.42 );
	x.font = `bold ${ Math.round( h * 0.075 ) }px Arial`; x.fillStyle = t.a; x.textAlign = 'left'; x.fillText( t.site, w * 0.03, y0 + h * 0.84 ); // on the swoosh

}

// one row a team, 1024 x 64 each, for tent valances and transporter sides (src/raceway.js): the team's colour, its mark at both
// ends and its name; a real team shows its own logo instead of the name. Drawn again when the logo sprite has loaded.
export function teamStrip( x, t, w, y0, h ) {

	x.fillStyle = t.a; x.fillRect( 0, y0, w, h );
	teamMark( x, t, h * 0.7, y0 + h / 2, h * 0.78 ); teamMark( x, t, w - h * 0.7, y0 + h / 2, h * 0.78 );
	x.fillStyle = t.b; x.textAlign = 'center'; x.textBaseline = 'middle';
	if ( t.mark !== 'logo' ) { x.font = `bold ${ Math.round( h * 0.66 ) }px Arial`; x.fillText( t.name, w / 2, y0 + h * 0.53, w - h * 3 ); return; }
	drawLogo( x, t.hor, w / 2, y0 + h / 2, w * 0.4, h * 0.92 );
	x.font = `bold ${ Math.round( h * 0.42 ) }px Arial`;
	x.fillText( t.site, w * 0.21, y0 + h * 0.53, w * 0.17 ); x.fillText( t.site, w * 0.79, y0 + h * 0.53, w * 0.17 );

}

// ---------- the cloth ----------
const NU = 16, NV = 8, FRAMES = 128, FPS = 20, COLS_T = ( NU + 1 ) * ( NV + 1 ); // as scripts/flags/bake-cloth.mjs writes them
const TIME = { value: 0 }, POS = { value: null }, NRM = { value: null }, ON = { value: 0 };
let CLOTH = null, POLE = null, asked = false;
const WIND = 0.9; // the cloth streams this way (radians from +z towards +x): a south-westerly, as most days in Tallinn

// the simulation's frames: a texel a vertex, a row a frame; the normals are worked out here
function loadCloth( tries = 0 ) {

	asked = true;
	fetch( './flag-cloth.bin' ).then( r => { if ( ! r.ok ) throw new Error( r.status ); return r.arrayBuffer(); } ).then( buf => {

		const D = new Int16Array( buf ), rows = D.length / 3 / COLS_T, P = new Uint16Array( COLS_T * rows * 4 ), N = new Uint8Array( COLS_T * rows * 4 );
		if ( rows !== FRAMES * 2 ) throw new Error( 'size' );
		for ( let r = 0; r < rows; r ++ ) for ( let v = 0; v <= NV; v ++ ) for ( let u = 0; u <= NU; u ++ ) {

			const at = ( a, b ) => ( r * COLS_T + b * ( NU + 1 ) + a ) * 3, k = at( u, v ), o = k / 3 * 4;
			for ( let q = 0; q < 3; q ++ ) P[ o + q ] = THREE.DataUtils.toHalfFloat( D[ k + q ] / 32767 * 1.6 );
			const a = at( Math.max( 0, u - 1 ), v ), b = at( Math.min( NU, u + 1 ), v ), c = at( u, Math.max( 0, v - 1 ) ), d = at( u, Math.min( NV, v + 1 ) );
			const ax = D[ b ] - D[ a ], ay = D[ b + 1 ] - D[ a + 1 ], az = D[ b + 2 ] - D[ a + 2 ], bx = D[ d ] - D[ c ], by = D[ d + 1 ] - D[ c + 1 ], bz = D[ d + 2 ] - D[ c + 2 ];
			const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = 127 / ( Math.sqrt( nx * nx + ny * ny + nz * nz ) || 1 );
			N[ o ] = 128 + nx * l; N[ o + 1 ] = 128 + ny * l; N[ o + 2 ] = 128 + nz * l;

		}

		const tex = ( data, type ) => { const t = new THREE.DataTexture( data, COLS_T, rows, THREE.RGBAFormat, type ); t.needsUpdate = true; return t; }; // nearest, no mipmaps
		POS.value = tex( P, THREE.HalfFloatType ); NRM.value = tex( N, THREE.UnsignedByteType ); ON.value = 1;

	} ).catch( e => { if ( tries < 3 ) setTimeout( () => loadCloth( tries + 1 ), 3000 * ( tries + 1 ) ); else console.warn( 'flag cloth', e ); } ); // without it the flags stand out flat

}

function clothMat() {

	if ( ! asked ) loadCloth();
	CLOTH = CLOTH || ( () => {

		const dot = new THREE.DataTexture( new Uint8Array( 4 ), 1, 1 ); dot.needsUpdate = true;
		if ( ! POS.value ) { POS.value = dot; NRM.value = dot; }
		const m = new THREE.MeshLambertMaterial( { map: flagAtlas(), side: THREE.DoubleSide } );
		// fa: the middle of the hoist. fl: the length along the fly (0: the flag has fallen, it lies as `position` has it), its moment
		// of the loop, the level direction it flies to. ft: its texel, the clip, how much higher than 7 : 11 it is.
		// A big flag moves slower: the same cloth, the time stretched by the root of its size.
		m.onBeforeCompile = s => {

			s.uniforms.uFlagT = TIME; s.uniforms.uFlagP = POS; s.uniforms.uFlagN = NRM; s.uniforms.uFlagOn = ON;
			s.vertexShader = 'attribute vec3 fa;\nattribute vec4 fl;\nattribute vec3 ft;\nuniform float uFlagT, uFlagOn;\nuniform highp sampler2D uFlagP;\nuniform highp sampler2D uFlagN;\n' + s.vertexShader.replace( '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
				vec3 flagAt = position;
				if ( fl.x > 0.0 && uFlagOn > 0.5 ) {
					float ff = fract( uFlagT * ${ ( FPS / FRAMES ).toFixed( 6 ) } * sqrt( 1.65 / max( fl.x, 1.0 ) ) + fl.y ) * ${ FRAMES }.0, f0 = floor( ff ), fk = ff - f0;
					ivec2 a0 = ivec2( int( ft.x + 0.5 ), int( ft.y + 0.5 ) * ${ FRAMES } + int( f0 ) % ${ FRAMES } ), a1 = ivec2( a0.x, int( ft.y + 0.5 ) * ${ FRAMES } + ( int( f0 ) + 1 ) % ${ FRAMES } );
					vec3 c = mix( texelFetch( uFlagP, a0, 0 ).xyz, texelFetch( uFlagP, a1, 0 ).xyz, fk ) * fl.x; c.y += ( floor( ( ft.x + 0.5 ) / ${ NU + 1 }.0 ) / ${ NV }.0 - 0.5 ) * fl.x * ${ ( 7 / 11 ).toFixed( 6 ) } * ( ft.z - 1.0 ); // an upright banner is longer, it does not sag more
					vec3 n = mix( texelFetch( uFlagN, a0, 0 ).xyz, texelFetch( uFlagN, a1, 0 ).xyz, fk ) * 255.0 - 128.0; n.y /= ft.z;
					flagAt = fa + vec3( fl.z * c.x - fl.w * c.z, c.y, fl.w * c.x + fl.z * c.z );
					objectNormal = normalize( vec3( fl.z * n.x - fl.w * n.z, n.y, fl.w * n.x + fl.z * n.z ) );
				}` ).replace( '#include <begin_vertex>', 'vec3 transformed = flagAt;' );
			s.fragmentShader = s.fragmentShader.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.14;' ); // thin cloth: the sun behind it shines through

		};
		return m;

	} )();
	return CLOTH;

}

// the attributes of a flag's vertices: su, sv = every how manieth thread of the simulation it is drawn with
function thread( g, su, sv, anchor, W, hs, clip, dx, dz, seed ) {

	const nu = NU / su, nv = NV / sv, n = ( nu + 1 ) * ( nv + 1 ), fa = new Float32Array( n * 3 ), fl = new Float32Array( n * 4 ), ft = new Float32Array( n * 3 );
	const h = Math.sin( seed ) * 43758.5453, ph = h - Math.floor( h );
	for ( let v = 0, k = 0; v <= nv; v ++ ) for ( let u = 0; u <= nu; u ++, k ++ ) { fa.set( anchor, k * 3 ); fl.set( [ W, ph, dx, dz ], k * 4 ); ft.set( [ v * sv * ( NU + 1 ) + u * su, clip, hs ], k * 3 ); }
	g.setAttribute( 'fa', new THREE.BufferAttribute( fa, 3 ) ); g.setAttribute( 'fl', new THREE.BufferAttribute( fl, 4 ) ); g.setAttribute( 'ft', new THREE.BufferAttribute( ft, 3 ) );

}

// a flag's cloth: row 0 is its bottom edge, u runs along the fly. `rest( u, v )`: where a point lies when the flag has fallen
function sheet( code, su, sv, rest ) {

	const i = Math.max( 0, CODES.indexOf( code ) ), nu = NU / su, nv = NV / sv, pos = [], uvs = [], idx = [];
	for ( let b = 0; b <= nv; b ++ ) for ( let a = 0; a <= nu; a ++ ) { const u = a / nu, v = b / nv; pos.push( ...rest( u, v ) ); uvs.push( ( i % COLS + 0.004 + u * 0.992 ) / COLS, 1 - ( Math.floor( i / COLS ) + 1 - 0.006 - v * 0.988 ) / ROWS ); }
	for ( let b = 0; b < nv; b ++ ) for ( let a = 0; a < nu; a ++ ) { const k = b * ( nu + 1 ) + a; idx.push( k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1 ); }
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uvs, 2 ) );
	g.setIndex( idx ); g.computeVertexNormals();
	return g;

}

// list: [ { x, y, z, code, h, w, t } ] (y: the ground; h: pole height, 7 m by default; w, t: the cloth's length and height, 1.65 x 1.05).
// Returns { group, items }: one knock-down item (src/knock.js) a flag, in the order of the list; the caller gives each its post.
export function buildFlags( list ) {

	if ( ! list.length ) return null;
	clothMat();
	POLE = POLE || new THREE.MeshStandardMaterial( { color: 0xd9dbde, roughness: 0.45, metalness: 0.5 } );
	const poles = new Batch(), items = [];
	const c = buildCloth( list.map( f => {

		const H = f.h || 7, it = item( f.x, f.y, f.z ); items.push( it );
		const pole = new THREE.CylinderGeometry( 0.035, 0.055, H, 6 ); pole.translate( f.x, f.y + H / 2, f.z ); poles.add( pole, it );
		const knob = new THREE.SphereGeometry( 0.07, 6, 4 ); knob.translate( f.x, f.y + H + 0.04, f.z ); poles.add( knob, it );
		return { x: f.x, z: f.z, top: f.y + H - 0.12, w: f.w, t: f.t, code: f.code, it };

	} ) );
	const grp = new THREE.Group(), q = poles.mesh( POLE ); q.castShadow = true; q.userData.sh = 1;
	grp.add( c, q );
	return { group: grp, items };

}

// the cloth alone, for a pole that is there already (landmarks.js, mall-kit.js): [ { x, z, top, w, t, code, off } ], top: the height of
// the cloth's upper edge, off: how far from the pole's middle it starts. One mesh.
export function buildCloth( list ) {

	clothMat();
	const cloth = new Batch(), sx = Math.sin( WIND ), cz = Math.cos( WIND );
	for ( const f of list ) {

		const W = f.w || 1.65, T = f.t || W * 7 / 11, off = f.off ?? 0.06, y = f.top - T / 2, X = f.x + sx * off, Z = f.z + cz * off, sv = W < 2.2 ? 2 : 1;
		const g = sheet( f.code, 1, sv, ( u, v ) => [ X + sx * u * W, y + ( v - 0.5 ) * T, Z + cz * u * W ] );
		thread( g, 1, sv, [ X, y, Z ], W, T / ( W * 7 / 11 ), 0, sx, cz, f.x * 12.9898 + f.z * 78.233 );
		cloth.add( g, f.it );

	}
	const c = cloth.mesh( CLOTH ); c.userData.sh = 1;
	return c;

}

export function tickFlags( dt ) { TIME.value += dt; }

// a cloth stretched on a wall (Vabaduse väljak 10): it cannot fly, the wind only runs over it in long shallow waves
export function rippling( m, w, h, deep ) {

	m.onBeforeCompile = s => {

		s.uniforms.uFlagT = TIME;
		s.vertexShader = 'uniform float uFlagT;\n' + s.vertexShader.replace( '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
			float rx = position.x / ${ w.toFixed( 3 ) } + 0.5, ry = position.y / ${ h.toFixed( 3 ) } + 0.5, hold = 16.0 * rx * ( 1.0 - rx ) * ry * ( 1.0 - ry ), gust = 0.6 + 0.4 * sin( uFlagT * 0.7 );
			float r1 = position.x * 0.9 - uFlagT * 2.1 + position.y * 0.35, r2 = position.x * 2.1 - uFlagT * 3.7 - position.y * 0.6;
			float ripple = hold * gust * ${ deep.toFixed( 3 ) } * ( sin( r1 ) + 0.35 * sin( r2 ) );
			objectNormal = normalize( objectNormal - hold * gust * ${ deep.toFixed( 3 ) } * vec3( 0.9 * cos( r1 ) + 0.735 * cos( r2 ), 0.35 * cos( r1 ) - 0.21 * cos( r2 ), 0.0 ) );` )
			.replace( '#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += ripple;' );

	};
	return m;

}

// Flags on street lamps (src/raceway.js, scripts/street/build-streetkit.py): list [ { x, y, z, yaw, code } ], ( x, z ) the lamp's
// pole, y its foot, yaw the way the lamp's arm points (over the road). As Tallinn hangs them (Martin's picture, 10 Dec 2026): a
// grey clamp round the pole at 4.2 m with two short sockets, one each way along the street, and in each a wooden staff rising at
// 45 degrees; a small flag (0.95 x 0.6 m) hangs from each staff, its hoist along the top of the staff (the top stripe at the
// tip), and the cloth hanging from it by its own weight, stirred by the wind (the simulation's second clip). One knock-down item a lamp: both flags go down with it.
let WOOD = null;
export function buildLampFlags( list ) {

	if ( ! list.length ) return null;
	clothMat();
	const HOLD = POLE || ( POLE = new THREE.MeshStandardMaterial( { color: 0xd9dbde, roughness: 0.45, metalness: 0.5 } ) );
	WOOD = WOOD || new THREE.MeshStandardMaterial( { color: 0xc9a77a, roughness: 0.8, metalness: 0 } );
	const cloth = new Batch(), holders = new Batch(), staffs = new Batch(), items = [];
	const Wf = 0.95, Tf = 0.6, H0 = 4.2, R0 = 0.11, SOCK = 0.22, STAFF = 1.05, C = Math.SQRT1_2;
	const rod = ( r, a, b, batch, it ) => { const g = new THREE.CylinderGeometry( r, r, a.distanceTo( b ), 6 ); g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( new THREE.Vector3( 0, 1, 0 ), b.clone().sub( a ).normalize() ) ); g.translate( ( a.x + b.x ) / 2, ( a.y + b.y ) / 2, ( a.z + b.z ) / 2 ); batch.add( g, it ); };
	for ( const f of list ) {

		const it = item( f.x, f.y, f.z ); items.push( it );
		const rx = Math.cos( f.yaw ), rz = - Math.sin( f.yaw ); // along the street
		const clamp = new THREE.CylinderGeometry( R0, R0, 0.12, 10 ); clamp.translate( f.x, f.y + H0, f.z ); holders.add( clamp, it );
		for ( const sd of [ 1, - 1 ] ) {

			const ux = rx * sd, uz = rz * sd, P = ( s, dy = 0 ) => new THREE.Vector3( f.x + ux * ( R0 + s * C ), f.y + H0 + s * C + dy, f.z + uz * ( R0 + s * C ) );
			rod( 0.028, P( - 0.06 ), P( SOCK ), holders, it ); // the socket
			rod( 0.014, P( SOCK - 0.05 ), P( SOCK + STAFF ), staffs, it ); // the staff
			const g = sheet( f.code, 2, 4, ( u, v ) => { const q = P( SOCK + STAFF - 0.04 - ( 1 - v ) * Tf ); return [ q.x + ux * u * 0.12, q.y - u * Wf, q.z + uz * u * 0.12 ]; } ); // fallen: the fly straight along the pole
			const mid = P( SOCK + STAFF - 0.04 - Tf / 2 );
			thread( g, 2, 4, [ mid.x, mid.y, mid.z ], Wf, 1, 1, ux, uz, f.x * 12.9898 + f.z * 78.233 + sd );
			cloth.add( g, it );

		}

	}

	const grp = new THREE.Group();
	const c = cloth.mesh( CLOTH ); c.userData.sh = 1;
	const q = holders.mesh( HOLD ); q.castShadow = true; q.userData.sh = 1;
	const w = staffs.mesh( WOOD ); w.castShadow = true; w.userData.sh = 1;
	grp.add( c, q, w );
	return { group: grp, items };

}
