// Player emblems (14 Dec 2026, Martin: the cartoon faces did not fit the game; "like Battlefield 4": a tiny editor where the
// player builds a picture from simple shapes, and the same picture rides on the car as a sticker under the driver's mirror).
// An emblem is up to 24 layers on a 256 x 256 grid. Each layer: shape, centre x, y, size (% of the shape's 100 unit box),
// rotation in degrees, colour, mirrored. Kept as a short string, the same on the device, on the server and in the live city:
//   "s,x,y,k,r,rrggbb,f;s,x,y,k,r,rrggbb,f;..."   (s 0..231, x y 0..256, k 10..250, r 0..359, f 0 / 1)
// A new shape goes at the END of SHAPES (the index is stored). worker/index.js checks the same format (EMBLEM_RE).

import { iconShape, ICON_N } from './achieve-icons.js';

const star = ( () => { const p = []; for ( let i = 0; i < 10; i ++ ) { const a = - Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 52; p.push( ( r * Math.cos( a ) ).toFixed( 1 ) + ' ' + ( r * Math.sin( a ) ).toFixed( 1 ) ); } return 'M' + p.join( 'L' ) + 'Z'; } )();

// every shape drawn round 0,0 inside about -55..55
export const SHAPES = [
	{ id: 'circle', name: 'Ring', svg: '<circle r="50"/>' },
	{ id: 'ring', name: 'Rõngas', svg: '<path fill-rule="evenodd" d="M-50 0a50 50 0 1 0 100 0a50 50 0 1 0-100 0M-34 0a34 34 0 1 0 68 0a34 34 0 1 0-68 0"/>' },
	{ id: 'square', name: 'Ruut', svg: '<rect x="-50" y="-50" width="100" height="100"/>' },
	{ id: 'triangle', name: 'Kolmnurk', svg: '<path d="M0-50L52 40H-52Z"/>' },
	{ id: 'diamond', name: 'Romb', svg: '<path d="M0-55L40 0 0 55-40 0Z"/>' },
	{ id: 'star', name: 'Täht', svg: `<path d="${star}"/>` },
	{ id: 'stripe', name: 'Triip', svg: '<rect x="-60" y="-11" width="120" height="22"/>' },
	{ id: 'chevron', name: 'Nool üles', svg: '<path d="M-50-20L0 18 50-20V6L0 44-50 6Z"/>' },
	{ id: 'bolt', name: 'Välk', svg: '<path d="M12-55-30 6H-2L-12 55 32-8H4Z"/>' },
	{ id: 'half', name: 'Poolring', svg: '<path d="M-50 0A50 50 0 0 1 50 0Z"/>' },
	{ id: 'wing', name: 'Tiib', svg: '<path d="M-55 10Q-20-40 55-30Q10-10 0 30Q-30 10-55 10Z"/>' },
	{ id: 'arrow', name: 'Nool', svg: '<path d="M-50-12H10V-35L50 0 10 35V12H-50Z"/>' },
];
// the icons of the achievements (achieve-icons.js, 20 Dec 2026): shape 11 + n is achievement n's, open in the editor from its
// silver on. They hang behind the twelve, so a thirteenth plain shape has to go behind them.
export const OWN_SHAPES = SHAPES.length;
for ( let n = 1; n <= ICON_N; n ++ ) SHAPES.push( { id: 'ach' + n, ach: n, svg: iconShape( n ) } );

// the swatches: the rainbow in two strengths, then white, greys and black (any other colour comes from the picker)
export const SWATCHES = [
	'#e53935', '#f4511e', '#fb8c00', '#f5b041', '#fdd835', '#c0ca33', '#43a047', '#00897b', '#00a6e0', '#1e88e5', '#3949ab', '#8e24aa', '#d81b60',
	'#ff8a80', '#ffcc80', '#fff59d', '#a5d6a7', '#80deea', '#90caf9', '#ce93d8',
	'#ffffff', '#b0b6bf', '#5c636e', '#2a2e35', '#0c0d0f',
];

export const MAX_LAYERS = 24;
const LAYER_RE = /^(\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3}),(\d{1,3}),([0-9a-f]{6}),([01])$/;
const clamp = ( v, a, b ) => Math.max( a, Math.min( b, Math.round( v ) ) );

export function decode( code ) {

	if ( typeof code !== 'string' || ! code ) return null;
	const out = [];
	for ( const part of code.split( ';' ).slice( 0, MAX_LAYERS ) ) {

		const m = LAYER_RE.exec( part );
		if ( ! m || + m[ 1 ] >= SHAPES.length ) return null;
		out.push( { s: + m[ 1 ], x: clamp( + m[ 2 ], 0, 256 ), y: clamp( + m[ 3 ], 0, 256 ), k: clamp( + m[ 4 ], 10, 250 ), r: clamp( + m[ 5 ], 0, 359 ), c: '#' + m[ 6 ], f: m[ 7 ] === '1' } );

	}

	return out.length ? out : null;

}

export function encode( L ) {

	return L.slice( 0, MAX_LAYERS ).map( l => [ l.s, clamp( l.x, 0, 256 ), clamp( l.y, 0, 256 ), clamp( l.k, 10, 250 ), ( ( Math.round( l.r ) % 360 ) + 360 ) % 360, l.c.replace( '#', '' ).toLowerCase().slice( 0, 6 ), l.f ? 1 : 0 ].join( ',' ) ).join( ';' );

}

// one layer as SVG (inside a 0..256 view box)
export const layerSVG = ( l, extra = '' ) => `<g${extra} fill="${l.c}" color="${l.c}" transform="translate(${l.x} ${l.y}) rotate(${l.r}) scale(${( l.k / 100 * ( l.f ? - 1 : 1 ) ).toFixed( 2 )} ${( l.k / 100 ).toFixed( 2 )})">${SHAPES[ l.s ].svg}</g>`;

// The emblem as an SVG. `bg` = a plate behind it (the avatar's square); the sticker on the car has none.
export function emblemSVG( L, { bg = '#1d2027', attrs = '' } = {} ) {

	return `<svg viewBox="0 0 256 256"${attrs} aria-hidden="true">${bg ? `<rect width="256" height="256" fill="${bg}"/>` : ''}${( L || [] ).map( l => layerSVG( l ) ).join( '' )}</svg>`;

}

// Everyone who has not made an emblem yet gets one from their name (or a guest's random number): a plate shape, a
// mark on it and sometimes a stripe, in two or three colours that go together. Never a face.
const BASE = [ 0, 2, 4, 1 ], MARK = [ 5, 8, 7, 11, 3, 10, 9, 6 ];
export function defaultEmblem( n ) {

	let a = Math.imul( ( n >>> 0 ) ^ 0x9E3779B9, 2654435761 ) >>> 0;
	const r = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul( a ^ a >>> 15, 1 | a ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; };
	const pick = l => l[ Math.floor( r() * l.length ) ];
	const strong = SWATCHES.slice( 0, 13 ), dark = [ '#2a2e35', '#0c0d0f', '#1e3a5f', '#3b1f2b' ];
	const base = pick( BASE ), c1 = pick( dark ), c2 = pick( strong ), c3 = r() < 0.5 ? '#ffffff' : pick( strong );
	const L = [ { s: base, x: 128, y: 128, k: base === 4 ? 220 : 210, r: base === 2 && r() < 0.4 ? 45 : 0, c: c1, f: false } ];
	if ( base === 1 || r() < 0.5 ) L.push( { s: 1, x: 128, y: 128, k: base === 1 ? 210 : 190, r: 0, c: c2, f: false } );
	if ( r() < 0.35 ) L.push( { s: 6, x: 128, y: 128, k: 180, r: pick( [ 0, 45, 135 ] ), c: c3, f: false } );
	const m = pick( MARK );
	L.push( { s: m, x: 128, y: 128, k: 110 + Math.floor( r() * 40 ), r: m === 8 ? 10 : 0, c: L.length > 1 ? c3 : c2, f: r() < 0.3 } );
	return L;

}

// The emblem drawn into a canvas (the car sticker's texture); calls back when it is drawn.
export function emblemCanvas( L, size, done ) {

	const c = document.createElement( 'canvas' ); c.width = c.height = size;
	const img = new Image();
	img.onload = () => { c.getContext( '2d' ).drawImage( img, 0, 0, size, size ); done && done( c ); };
	img.onerror = () => {};
	img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent( emblemSVG( L, { bg: null, attrs: ` xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"` } ) );
	return c;

}
