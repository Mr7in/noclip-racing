// The painter of the big wall at Ülemiste City (src/mural.js): Kalevipoeg with a laptop in an Estonian bog. An original picture made for the game (Martin, 26 Dec 2026):
// it is NOT the painting that hangs on this wall in real life and must not be brought nearer to it (.claude/rules/places/mural.md). Only the bake runs this file.
// Metres: x 0..W along the wall from its west end, y 0..H down from the top.
export const W = 215.6, H = 21.8;
const CW = 3072, CH = 620; // 28 px a metre: two halves

const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul( seed ^ seed >>> 15, 1 | seed ); t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t; return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; };

function scene( g ) {

	// a closed smooth outline through points
	const blob = ( P, close = true ) => {

		const n = P.length, at = i => close ? P[ ( i + n ) % n ] : P[ Math.max( 0, Math.min( n - 1, i ) ) ];
		g.beginPath(); g.moveTo( ...P[ 0 ] );
		for ( let i = 0; i < ( close ? n : n - 1 ); i ++ ) { const a = at( i - 1 ), b = at( i ), c = at( i + 1 ), d = at( i + 2 ); g.bezierCurveTo( b[ 0 ] + ( c[ 0 ] - a[ 0 ] ) / 6, b[ 1 ] + ( c[ 1 ] - a[ 1 ] ) / 6, c[ 0 ] - ( d[ 0 ] - b[ 0 ] ) / 6, c[ 1 ] - ( d[ 1 ] - b[ 1 ] ) / 6, c[ 0 ], c[ 1 ] ); }
		if ( close ) g.closePath();

	};
	const fill = ( c, P ) => { g.fillStyle = c; blob( P ); g.fill(); };
	const poly = ( c, P ) => { g.fillStyle = c; g.beginPath(); P.forEach( ( p, i ) => i ? g.lineTo( ...p ) : g.moveTo( ...p ) ); g.closePath(); g.fill(); };
	const line = ( c, w, P ) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; blob( P, false ); g.stroke(); };
	const oval = ( c, x, y, a, b, r = 0 ) => { g.fillStyle = c; g.beginPath(); g.ellipse( x, y, a, b, r, 0, 7 ); g.fill(); };
	const mir = ( cx, P ) => P.map( p => [ 2 * cx - p[ 0 ], p[ 1 ] ] );

	// ---- the sky: flat bands of an early morning, wavy where they meet
	let R = rnd( 11 );
	const HOR = 10.2, SKY = [ '#2b4a78', '#3f6592', '#5f86a8', '#8aa9b5', '#b9c4b3', '#e6cfa2', '#f4bd85', '#f3a273' ];
	SKY.forEach( ( c, k ) => { const y = k * HOR / SKY.length, P = [ [ - 5, H ] ]; const f = R() * 6; for ( let x = - 5; x <= W + 5; x += 5 ) P.push( [ x, k ? y + 0.5 * Math.sin( x / 13 + f ) + 0.3 * Math.sin( x / 5.3 + f * 2 ) : - 1 ] ); P.push( [ W + 5, H ] ); fill( c, P ); } );
	// the sun, low on the right, with rings
	const SX = 158, SY = 7.6; [ [ 9.5, 'rgba(255,225,160,0.20)' ], [ 7.2, 'rgba(255,225,160,0.28)' ], [ 5.2, 'rgba(255,232,175,0.5)' ], [ 3.7, '#fff1c4' ] ].forEach( q => oval( q[ 1 ], SX, SY, q[ 0 ], q[ 0 ] ) );
	// long thin clouds
	for ( let k = 0; k < 26; k ++ ) { const x = R() * W, y = 1 + R() * 6.4, l = 6 + R() * 15; fill( y < 3.4 ? 'rgba(214,190,186,0.45)' : 'rgba(255,214,170,0.55)', [ [ x - l, y ], [ x - l * 0.3, y - 0.28 - R() * 0.25 ], [ x + l * 0.4, y - 0.2 ], [ x + l, y + 0.05 ], [ x + l * 0.2, y + 0.26 ], [ x - l * 0.5, y + 0.2 ] ] ); }
	// cranes on their way
	const crane = ( x, y, s, f ) => { line( '#22324a', 0.16 * s, [ [ x - 1.7 * s, y - 0.5 * f * s ], [ x - 0.7 * s, y - 0.42 * s ], [ x, y ], [ x + 0.75 * s, y - 0.5 * s ], [ x + 1.7 * s, y - 0.35 * f * s ] ] ); line( '#22324a', 0.13 * s, [ [ x - 0.9 * s, y + 0.34 * s ], [ x, y ], [ x + 1.15 * s, y - 0.12 * s ] ] ); };
	for ( let k = 0; k < 11; k ++ ) { const i = k < 6 ? k : k - 5, s = k < 6 ? 1 : - 1; crane( 46 - i * 3.1, 2.6 + ( s > 0 ? i * 0.62 : - i * 0.3 ) + ( s < 0 ? 0.1 : 0 ), 0.86 - i * 0.05, 0.4 + R() * 1.3 ); }

	// ---- the woods round the bog, paler the further
	const wood = ( c, base, h, step, seed, spruce ) => { const r = rnd( seed ), P = [ [ - 3, base + 2 ] ]; let env = 0; for ( let x = - 3; x < W + 3; ) { const w = step * ( 0.6 + r() * 0.8 ); env = 0.62 + 0.38 * Math.sin( x / 17 + seed ) * Math.sin( x / 7.3 + seed * 2 ); const t = base - h * env * ( 0.55 + r() * 0.5 ); if ( spruce ) P.push( [ x, base - h * 0.2 ], [ x + w * 0.3, t + h * 0.22 ], [ x + w * 0.24, t + h * 0.2 ], [ x + w / 2, t ], [ x + w * 0.76, t + h * 0.2 ], [ x + w * 0.7, t + h * 0.22 ] ); else P.push( [ x, t ] ); x += w; } P.push( [ W + 3, base + 2 ] ); poly( c, P ); };
	wood( '#c99a86', HOR + 0.1, 1.7, 1.1, 3, false );
	wood( '#8f8088', HOR + 0.35, 2.3, 1.0, 5, true );
	g.fillStyle = 'rgba(250,214,176,0.55)'; for ( let k = 0; k < 14; k ++ ) { const x = R() * W, l = 12 + R() * 22; fill( 'rgba(250,214,176,0.42)', [ [ x - l, HOR + 0.1 ], [ x, HOR - 0.5 ], [ x + l, HOR + 0.05 ], [ x, HOR + 0.5 ] ] ); }
	wood( '#4d5a68', HOR + 0.9, 2.5, 1.25, 8, true );
	fill( 'rgba(246,216,184,0.5)', [ [ - 4, HOR + 1 ], [ 40, HOR + 0.35 ], [ 90, HOR + 0.8 ], [ 140, HOR + 0.3 ], [ 190, HOR + 0.7 ], [ W + 4, HOR + 0.5 ], [ W + 4, HOR + 1.6 ], [ 100, HOR + 1.5 ] ] );

	// ---- the bog: stripes of moss, sedge and heather
	const BOG = [ '#c79a55', '#b5793d', '#9b5b36', '#8a6a34', '#6f6a35', '#7b4030', '#4f5a31', '#3a4a30' ];
	BOG.forEach( ( c, k ) => { const y = HOR + 1.1 + ( k / BOG.length ) ** 1.25 * ( H - HOR - 1 ), P = [ [ - 5, H + 2 ] ], f = R() * 6; for ( let x = - 5; x <= W + 5; x += 3.4 ) P.push( [ x, y + ( 0.12 + k * 0.05 ) * ( Math.sin( x / 9 + f ) + Math.sin( x / 4.1 + f * 3 ) + R() - 0.5 ) ] ); P.push( [ W + 5, H + 2 ] ); fill( c, P ); } );
	R = rnd( 21 );
	for ( let k = 0; k < 900; k ++ ) { const y = HOR + 1.6 + R() ** 1.3 * 10, s = 0.3 + ( y - HOR ) * 0.1, x = R() * W; g.globalAlpha = 0.5; oval( [ '#d9b060', '#a8452f', '#6d7a3a', '#c98a45', '#5d3a30', '#87904a' ][ R() * 6 | 0 ], x, y, s * ( 1 + R() * 1.6 ), s * 0.2 ); } g.globalAlpha = 1;

	// the pools (laukad): the sky lies in them
	const pool = ( x, y, a, b, seed ) => {

		const r = rnd( seed ), P = []; for ( let i = 0; i < 14; i ++ ) { const t = i / 14 * 6.2832, q = 0.82 + r() * 0.32; P.push( [ x + Math.cos( t ) * a * q, y + Math.sin( t ) * b * q ] ); }
		fill( '#2d2a26', P.map( p => [ x + ( p[ 0 ] - x ) * 1.03, y + ( p[ 1 ] - y ) * 1.13 - b * 0.02 ] ) );
		g.save(); blob( P ); g.clip();
		[ '#f0b183', '#e9c59c', '#b9c1b2', '#87a5b4', '#567d9f', '#37598a' ].forEach( ( c, i ) => { const yy = y - b * 1.2 + i * b * 0.4; g.fillStyle = c; g.beginPath(); g.moveTo( x - a * 1.3, y + b * 2 ); for ( let u = - 1.3; u <= 1.31; u += 0.1 ) g.lineTo( x + a * u, yy + 0.05 * b * Math.sin( u * 14 + i * 2 ) ); g.lineTo( x + a * 1.3, y + b * 2 ); g.fill(); } );
		for ( let i = 0; i < a * 1.6; i ++ ) { g.fillStyle = 'rgba(255,240,214,0.5)'; g.beginPath(); g.ellipse( x + ( r() * 2 - 1 ) * a, y + ( r() * 2 - 1 ) * b, 0.5 + r() * a * 0.09, 0.05, 0, 0, 7 ); g.fill(); }
		g.restore();

	};
	[ [ 14, 12.9, 9, 0.55 ], [ 37, 13.5, 8, 0.6 ], [ 121, 12.7, 10, 0.5 ], [ 141, 13.6, 7, 0.55 ], [ 172, 12.8, 11, 0.55 ], [ 203, 13.3, 9, 0.6 ], [ 24, 15.9, 12, 1.05 ], [ 187, 15.9, 12.5, 1.1 ], [ 152, 17.3, 12, 1.35 ], [ 8, 19.3, 10, 1.3 ], [ 46, 18.9, 9, 1.2 ], [ 209, 19.4, 10, 1.3 ] ].forEach( ( p, i ) => pool( ...p, 40 + i ) );
	pool( 86, 20.3, 25, 1.75, 99 );
	// the sun's path on the water below it
	for ( let k = 0; k < 9; k ++ ) oval( 'rgba(255,240,196,0.8)', SX - 3 + Math.sin( k * 2 ) * 0.7, 16.2 + k * 0.27, 1.9 - k * 0.12, 0.07 );

	// ---- the boardwalk, from the lower right to the woods
	const way = t => { const q = 1 - t; return [ 118 + 52 * t ** 1.6 * Math.cos( t * 2.4 ) + 18 * t, H + 0.6 - ( H - HOR - 0.6 ) * ( 1 - q ** 2.1 ), 2.9 * q ** 2 + 0.1 ]; };
	{ const L = [], K = []; for ( let i = 0; i <= 60; i ++ ) { const [ x, y, w ] = way( i / 60 ); L.push( [ x - w, y ] ); K.push( [ x + w, y ] ); }
		poly( '#40342b', [ ...L.map( p => [ p[ 0 ] + 0.1, p[ 1 ] + 0.3 ] ), ...K.map( p => [ p[ 0 ] + 0.3, p[ 1 ] + 0.35 ] ).reverse() ] );
		for ( let i = 0; i < 120; i ++ ) { const t = 1 - ( 1 - i / 120 ) ** 1, a = way( t ), b = way( Math.min( 1, t + 0.0062 ) ), c = [ '#d5b283', '#c49c6c', '#dfc297', '#b98f61' ][ i * 7 % 4 ]; poly( c, [ [ a[ 0 ] - a[ 2 ], a[ 1 ] ], [ a[ 0 ] + a[ 2 ], a[ 1 ] ], [ b[ 0 ] + b[ 2 ], b[ 1 ] ], [ b[ 0 ] - b[ 2 ], b[ 1 ] ] ] ); } }

	// ---- bog pines: a crooked stem, flat clouds of needles
	const pine = ( x, y, h, seed ) => {

		const r = rnd( seed ), lean = ( r() - 0.5 ) * 0.5, S = []; for ( let i = 0; i <= 5; i ++ ) S.push( [ x + lean * h * ( i / 5 ) ** 1.5 + ( i % 2 ? 1 : - 1 ) * h * 0.028 * ( i > 0 ), y - h * 0.94 * i / 5 ] );
		oval( 'rgba(40,34,28,0.45)', x - h * 0.2, y + 0.05, h * 0.36, h * 0.035 );
		for ( let i = 0; i < 5; i ++ ) line( i < 2 ? '#5b3d2e' : '#b0673c', h * ( 0.05 - i * 0.007 ), [ S[ i ], S[ i + 1 ] ] );
		const B = 6 + ( r() * 3 | 0 );
		for ( let i = 0; i < B; i ++ ) { const f = 0.36 + 0.62 * i / ( B - 1 ), k = Math.min( 4, f * 5 | 0 ), u = f * 5 - k, sx = S[ k ][ 0 ] + ( S[ k + 1 ][ 0 ] - S[ k ][ 0 ] ) * u, sy = S[ k ][ 1 ] + ( S[ k + 1 ][ 1 ] - S[ k ][ 1 ] ) * u, d = i === B - 1 ? 0 : ( i % 2 ? 1 : - 1 ) * h * ( 0.12 + r() * 0.13 ), w = h * ( 0.2 - f * 0.07 ) * ( 0.85 + r() * 0.4 ), cy = sy - h * 0.03;
			if ( d ) line( '#7a4a32', h * 0.018, [ [ sx, sy ], [ sx + d * 0.6, sy - h * 0.005 ], [ sx + d, cy ] ] );
			const cl = ( c, ox, oy, s ) => { const P = []; for ( let j = 0; j < 12; j ++ ) { const t = j / 12 * 6.2832, q = j % 2 ? 1 : 0.8; P.push( [ sx + d + ox + Math.cos( t ) * w * s * q, cy + oy + Math.sin( t ) * w * 0.44 * s * q ] ); } fill( c, P ); };
			cl( '#22382f', 0, w * 0.1, 1 ); cl( '#3b5a3a', w * 0.08, - w * 0.03, 0.82 ); cl( '#7d8f4a', w * 0.26, - w * 0.12, 0.46 ); }

	};
	R = rnd( 77 );
	for ( let k = 0; k < 46; k ++ ) { const x = R() * W, y = 12.1 + R() * 1.7; if ( Math.abs( x - 86 ) > 13 ) pine( x, y, 1.3 + ( y - 11.6 ) * 0.9 + R() * 0.7, 300 + k ); }
	[ [ 5, 17.2, 9.5 ], [ 31, 17.8, 7 ], [ 58.5, 17.4, 8.6 ], [ 113, 16.4, 6.4 ], [ 167, 15.4, 5.2 ], [ 176, 18.9, 11.5 ], [ 197, 17.7, 7.6 ], [ 212, 17.2, 9.8 ] ].forEach( ( p, i ) => pine( ...p, 500 + i ) );

	// two cranes standing at the right-hand pool
	const wader = ( x, y, s, d ) => { const q = ( a, b ) => [ x + a * s * d, y - b * s ]; line( '#2b2b30', 0.1 * s, [ q( - 0.1, 1.5 ), q( - 0.15, 0 ) ] ); line( '#2b2b30', 0.1 * s, [ q( 0.2, 1.5 ), q( 0.35, 0.8 ), q( 0.2, 0 ) ] ); fill( '#9aa3ab', [ q( - 1.15, 1.35 ), q( - 0.5, 2.05 ), q( 0.4, 2.15 ), q( 0.75, 1.8 ), q( 0.2, 1.4 ), q( - 0.5, 1.3 ) ] ); fill( '#3a3f47', [ q( - 1.5, 0.95 ), q( - 1.05, 1.65 ), q( - 0.35, 1.75 ), q( - 0.8, 1.2 ) ] ); line( '#e8e6df', 0.24 * s, [ q( 0.5, 1.95 ), q( 0.95, 2.6 ), q( 0.85, 3.3 ) ] ); line( '#2b2b30', 0.2 * s, [ q( 0.62, 2.1 ), q( 0.98, 2.62 ), q( 0.93, 3.1 ) ] ); oval( '#2b2b30', ...q( 0.92, 3.42 ), 0.24 * s, 0.19 * s ); oval( '#c8352b', ...q( 0.88, 3.56 ), 0.16 * s, 0.09 * s ); poly( '#8b7a55', [ q( 1.1, 3.5 ), q( 1.75, 3.32 ), q( 1.1, 3.34 ) ] ); };
	wader( 189, 17.4, 1.15, - 1 ); wader( 193.5, 17.75, 1.3, 1 );

	kalevipoeg( { g, blob, fill, poly, line, oval, mir } );

	// ---- the near edge: tussocks, cotton grass, cranberries
	R = rnd( 131 );
	for ( let k = 0; k < 150; k ++ ) { const x = R() * W, y = H + 0.3 - R() * 0.8, a = 1.1 + R() * 2.6; if ( Math.abs( x - 86 ) < 24 && R() < 0.75 ) continue; fill( [ '#35452c', '#5a3027', '#46552f', '#6b3a2a' ][ R() * 4 | 0 ], [ [ x - a, y + 1 ], [ x - a * 0.7, y - 0.25 ], [ x, y - 0.55 - R() * 0.4 ], [ x + a * 0.7, y - 0.2 ], [ x + a, y + 1 ] ] );
		for ( let i = 0; i < 6; i ++ ) if ( R() < 0.5 ) { const bx = x + ( R() * 2 - 1 ) * a * 0.8, by = y - 0.1 - R() * 0.3; oval( '#7d1220', bx, by, 0.17, 0.16 ); oval( '#d2323b', bx + 0.03, by - 0.03, 0.12, 0.11 ); } }
	for ( let k = 0; k < 210; k ++ ) { const x = R() * W, y = H + 0.3, h = 1.1 + R() * 2.3, d = ( R() - 0.35 ) * 0.9; if ( Math.abs( x - 86 ) < 22 && R() < 0.8 ) continue; line( '#8d8a4c', 0.06, [ [ x, y ], [ x + d * 0.3, y - h * 0.6 ], [ x + d, y - h ] ] ); if ( R() < 0.72 ) { oval( '#e9e2d2', x + d, y - h - 0.12, 0.3, 0.24 ); oval( '#fffaf0', x + d + 0.08, y - h - 0.18, 0.2, 0.16 ); } }

	// ---- it is paint on a factory wall: the ribs of the plastic sheets, the seams of the panels
	g.fillStyle = 'rgba(20,20,30,0.045)'; for ( let x = 0; x < W; x += 0.36 ) g.fillRect( x, 0, 0.13, H );
	g.fillStyle = 'rgba(20,20,30,0.16)'; for ( const y of [ 5.9, 9.1 ] ) g.fillRect( 0, y, W, 0.07 ); for ( let x = 0; x < W; x += 6.0 ) g.fillRect( x, 0, 0.06, H );

}

// The hero, seen from the front: he sits cross-legged on a tussock, sun from the right. K = his middle.
function kalevipoeg( { g, blob, fill, poly, line, oval, mir } ) {

	const K = 86, p = ( ...a ) => { const P = []; for ( let i = 0; i < a.length; i += 2 ) P.push( [ K + a[ i ], a[ i + 1 ] ] ); return P; };
	const both = ( c, P, d ) => { fill( c, P ); fill( d || c, mir( K, P ) ); }, shade = ( c, P, Q ) => { g.save(); blob( P ); g.clip(); fill( c, Q ); g.restore(); };
	const SKIN = '#e2a77c', SKIN2 = '#b97a57', HAIR = '#b5552a', HAIR2 = '#83381f', HAIR3 = '#dd8443', LINEN = '#ece2cc', LINEN2 = '#b9ab95', LEA = '#6b412a', LEA2 = '#472a1d', RED = '#b3282d';

	// the sword, stuck in the bog on his right
	{ const x = K - 19.5; g.save(); g.translate( x, 18.6 ); g.rotate( - 0.09 ); poly( '#c9d2d6', [ [ - 0.62, 0 ], [ - 0.62, - 10.4 ], [ 0, - 10.4 ], [ 0, 0 ] ] ); poly( '#8796a0', [ [ 0, 0 ], [ 0, - 10.4 ], [ 0.62, - 10.4 ], [ 0.62, 0 ] ] ); poly( '#5d6c78', [ [ - 0.1, 0 ], [ - 0.1, - 9.4 ], [ 0.1, - 9.4 ], [ 0.1, 0 ] ] ); poly( '#8a6a2f', [ [ - 2.4, - 10.2 ], [ - 2.2, - 11 ], [ 2.2, - 11 ], [ 2.4, - 10.2 ] ] ); poly( '#c9a24c', [ [ - 2.3, - 10.55 ], [ - 2.2, - 11 ], [ 2.2, - 11 ], [ 2.3, - 10.55 ] ] ); poly( LEA, [ [ - 0.36, - 11 ], [ - 0.36, - 13.6 ], [ 0.36, - 13.6 ], [ 0.36, - 11 ] ] ); for ( let i = 0; i < 5; i ++ ) line( '#a57a4c', 0.09, [ [ - 0.36, - 11.3 - i * 0.48 ], [ 0.36, - 11.5 - i * 0.48 ] ] ); oval( '#c9a24c', 0, - 14, 0.62, 0.55 ); oval( '#f0d58a', 0.15, - 14.12, 0.25, 0.2 ); g.restore(); fill( '#3a4a30', [ [ x - 2.4, 19.4 ], [ x - 1, 18.3 ], [ x + 0.6, 18.1 ], [ x + 2.4, 19.3 ] ] ); }

	// the tussock he sits on
	fill( '#2b3425', p( - 17.5, 19.6, - 13, 18.1, - 6, 17.4, 0, 17.2, 7, 17.4, 13, 18, 17.5, 19.6, 9, 20.3, 0, 20.5, - 9, 20.3 ) );
	fill( '#5b6a35', p( - 16, 19, - 12.5, 17.8, - 5, 17.2, 5, 17.2, 13, 17.8, 16.6, 19, 8, 18.7, - 7, 18.8 ) );
	for ( let i = 0; i < 60; i ++ ) { const x = - 16 + i * 0.54, y = 19.3 - 0.9 * Math.cos( x / 11 ) + ( i * 7 % 5 ) * 0.1; line( i % 3 ? '#7f8c45' : '#a9603a', 0.09, p( x, y + 0.5, x + 0.1, y, x + ( i % 5 - 2 ) * 0.12, y - 0.6 ) ); }

	// a wolf's pelt over his shoulders, down to the ground
	fill( '#3b3a3f', p( - 6.2, 7.6, - 8.8, 9.6, - 10.4, 13, - 11.4, 16.8, - 9, 18, 9, 18, 11.4, 16.8, 10.4, 13, 8.8, 9.6, 6.2, 7.6, 0, 6.6 ) );
	for ( let i = 0; i < 44; i ++ ) { const s = i % 2 ? 1 : - 1, t = ( i >> 1 ) / 22, x = s * ( 6.6 + 4.6 * Math.sqrt( t ) ), y = 8.2 + t * 9; line( s > 0 ? '#8b8890' : '#57555c', 0.2, p( x - s * 0.5, y - 0.5, x, y, x + s * 0.55, y + 0.65 ) ); }

	// the crossed legs: the far shin first, then the near one; linen trousers, laced leather
	const THIGH = p( 1, 15.4, 5, 14.7, 9.4, 14.9, 12, 16.1, 12.3, 17.6, 10.6, 18.6, 6, 18.7, 1, 18.4 );
	both( '#7f8a8e', THIGH, '#59646b' ); g.save(); blob( THIGH ); g.clip(); fill( '#a3adae', p( 3, 14.5, 9, 14.3, 13.4, 16, 12.4, 16.7, 8, 15.7, 3, 15.8 ) ); g.restore();
	line( '#465057', 0.13, p( 9.6, 15.5, 8.6, 16.6, 6.6, 17.1 ) ); line( '#3a434a', 0.13, p( - 9.6, 15.5, - 8.6, 16.6, - 6.6, 17.1 ) );
	const SHIN = p( - 11.6, 17, - 9, 16.5, - 3, 17.1, 3.4, 17.9, 6.6, 18.5, 6.8, 19.5, 4.4, 19.9, - 2, 19.6, - 9.6, 19, - 11.8, 18.2 ), SHIN2 = mir( K, SHIN );
	fill( '#8d989b', SHIN2 ); shade( '#aab4b4', SHIN2, p( 12, 16.6, 8, 16.2, 1, 17, 1, 17.7, 8, 17.2, 12, 17.6 ) );
	const bind = ( s, c, d ) => { fill( c, p( s * - 1.6, 17.3, s * 3.5, 17.8, s * 6.7, 18.4, s * 8.2, 19, s * 7.8, 20.1, s * 5, 20.3, s * 1.2, 19.9, s * - 2, 19.6 ) ); for ( let i = 0; i < 4; i ++ ) { line( d, 0.17, p( s * ( - 1.2 + i * 1.5 ), 17.5 + i * 0.13, s * ( - 0.2 + i * 1.5 ), 19.7 + i * 0.1 ) ); line( d, 0.17, p( s * ( 0 + i * 1.5 ), 17.6 + i * 0.13, s * ( - 1.4 + i * 1.5 ), 19.6 + i * 0.1 ) ); } fill( d, p( s * 5.4, 20.35, s * 8.3, 20.1, s * 8.5, 19.5, s * 6.6, 19.9 ) ); };
	bind( - 1, LEA, LEA2 );
	fill( '#6b767c', SHIN ); shade( '#87928f', SHIN, p( - 12, 16.4, - 6, 16.4, 4, 17.6, 4, 18.1, - 6, 17.2, - 12, 17.3 ) );
	bind( 1, '#7d4e33', LEA2 );

	// the shirt and its woven belt
	const SHIRT = p( - 6, 8.3, - 3, 7.2, 3, 7.2, 6, 8.3, 6.4, 11, 5.6, 14, 5.8, 16.6, - 5.8, 16.6, - 5.6, 14, - 6.4, 11 );
	fill( LINEN, SHIRT ); shade( LINEN2, SHIRT, p( - 7, 7, - 2.4, 7, - 2.8, 11, - 1.6, 17, - 7, 17 ) );
	poly( RED, p( - 5.8, 14.5, 5.8, 14.5, 5.9, 15.8, - 5.9, 15.8 ) ); for ( let x = - 5.4; x < 5.6; x += 0.9 ) { poly( '#f1e6cf', p( x, 15.15, x + 0.36, 14.7, x + 0.72, 15.15, x + 0.36, 15.6 ) ); poly( '#26324f', p( x + 0.2, 15.15, x + 0.36, 14.95, x + 0.52, 15.15, x + 0.36, 15.35 ) ); }

	// arms: wide sleeves with a red cuff, down to the keyboard behind the lid
	const ARM = p( 4.4, 8, 6.7, 8.5, 8.4, 10.6, 9.3, 13, 8.6, 14.6, 6.8, 15.2, 4.6, 14.6, 4.7, 13.1, 6.3, 12.7, 5.6, 11 );
	fill( LINEN, ARM ); shade( '#cfc2a8', ARM, p( 4, 8, 5.6, 9, 6.9, 12, 6.4, 13.4, 4, 13.5 ) ); fill( '#cbbda5', mir( K, ARM ) ); shade( '#9b8e7b', mir( K, ARM ), p( - 7.4, 8, - 10, 12, - 9.4, 15.4, - 7, 15.6, - 7.8, 12.6, - 6.6, 9.4 ) );
	for ( const s of [ 1, - 1 ] ) { line( s > 0 ? '#b9ab95' : '#83775f', 0.14, p( s * 6.4, 9.6, s * 7.3, 11.4, s * 7.7, 13 ) ); fill( RED, p( s * 4.9, 12.9, s * 5.7, 12.8, s * 5.5, 14.9, s * 4.7, 14.7 ) ); fill( s > 0 ? SKIN : SKIN2, p( s * 4.9, 13, s * 4.9, 14.6, s * 3.6, 14.7, s * 2.9, 14, s * 3.4, 13.1 ) ); }

	// the laptop: its lid towards us, a glow behind it, an eight-pointed star on it
	poly( '#20262e', p( - 4.6, 11.75, 4.6, 11.75, 4.95, 16.7, - 4.95, 16.7 ) ); poly( '#5d6873', p( - 4.42, 11.93, 4.42, 11.93, 4.75, 16.5, - 4.75, 16.5 ) ); poly( '#7e8a95', p( 0.8, 11.93, 4.42, 11.93, 4.75, 16.5, 2.9, 16.5 ) );
	poly( '#161a20', p( - 5.4, 16.6, 5.4, 16.6, 5.1, 17.15, - 5.1, 17.15 ) ); poly( '#99e6ff', p( - 4.5, 11.62, 4.5, 11.62, 4.6, 11.8, - 4.6, 11.8 ) );
	{ const x = K, y = 14.2, r = 1.25; for ( const [ c, q ] of [ [ 'rgba(160,235,255,0.35)', 1.3 ], [ '#eafaff', 1 ] ] ) for ( let k = 0; k < 8; k ++ ) { const a = k * Math.PI / 4, u = a + Math.PI / 8, v = a - Math.PI / 8; poly( c, [ [ x, y ], [ x + Math.cos( v ) * r * q * 0.62, y + Math.sin( v ) * r * q * 0.62 ], [ x + Math.cos( a ) * r * q * 1.12, y + Math.sin( a ) * r * q * 1.12 ], [ x + Math.cos( u ) * r * q * 0.62, y + Math.sin( u ) * r * q * 0.62 ] ] ); } oval( '#5d6873', x, y, 0.3, 0.3 ); }
	for ( const s of [ 1, - 1 ] ) for ( let i = 0; i < 4; i ++ ) oval( s > 0 ? SKIN : SKIN2, K + s * ( 4.75 + ( i > 2 ? 0.05 : 0 ) ), 13.2 + i * 0.5, 0.42, 0.23 ); // his fingers round the lid's edge

	// hair behind, the neck, the face
	fill( HAIR2, p( - 3.3, 3.4, - 3.9, 6, - 4.6, 8.6, - 3.2, 9.6, 3.2, 9.6, 4.6, 8.6, 3.9, 6, 3.3, 3.4, 1.8, 1.4, - 1.8, 1.4 ) );
	const FACE = p( - 2.5, 3.2, - 2.55, 5, - 2.1, 6.9, 0, 8.3, 2.1, 6.9, 2.55, 5, 2.5, 3.2, 1.4, 2, - 1.4, 2 );
	fill( SKIN, FACE ); shade( SKIN2, FACE, p( - 3, 1.6, - 0.5, 1.6, - 1.2, 4.4, - 0.6, 5.6, - 1.4, 8.4, - 3, 8 ) );
	oval( SKIN, K + 2.62, 5, 0.36, 0.62 ); oval( SKIN2, K - 2.62, 5, 0.36, 0.62 );
	oval( 'rgba(214,96,70,0.4)', K + 1.55, 5.75, 0.55, 0.36 ); oval( 'rgba(180,70,55,0.35)', K - 1.55, 5.75, 0.55, 0.36 );
	// eyes down on the screen, brows, the nose
	for ( const s of [ 1, - 1 ] ) { fill( '#fbf6ea', p( s * 0.55, 4.72, s * 1.1, 4.5, s * 1.72, 4.72, s * 1.15, 5.06 ) ); oval( '#2d5f86', K + s * 1.08, 4.86, 0.27, 0.22 ); oval( '#15202b', K + s * 1.08, 4.9, 0.13, 0.13 ); fill( s > 0 ? '#c98a62' : '#9a6246', p( s * 0.45, 4.7, s * 1.1, 4.24, s * 1.85, 4.66, s * 1.1, 4.72 ) ); fill( HAIR2, p( s * 0.35, 4.1, s * 1.1, 3.64, s * 2.05, 3.98, s * 1.9, 4.22, s * 1.1, 4.02, s * 0.4, 4.36 ) ); }
	fill( '#c98a62', p( - 0.3, 4.6, 0.25, 4.6, 0.62, 6, 0, 6.3, - 0.62, 6 ) ); fill( '#eebb92', p( 0, 4.5, 0.25, 4.6, 0.5, 5.9, 0.1, 5.95 ) );
	// the beard: three big locks, two braids with rings; the moustache over a smile
	const BEARD = p( - 2.55, 5.2, - 2.9, 7.2, - 2.6, 9.2, - 1.3, 11, 0, 11.8, 1.3, 11, 2.6, 9.2, 2.9, 7.2, 2.55, 5.2, 1.5, 6.5, 0, 6.6, - 1.5, 6.5 );
	fill( HAIR, BEARD ); shade( HAIR2, BEARD, p( - 3.2, 5, - 1.8, 6.4, - 1.2, 9, - 0.4, 12, - 3.4, 12 ) );
	for ( let i = - 5; i <= 5; i ++ ) line( i > 0 ? HAIR3 : i < - 1 ? '#6b2c18' : HAIR, 0.13, p( i * 0.42, 7.2 + Math.abs( i ) * - 0.12, i * 0.46, 8.9, i * 0.2, 10.9 - Math.abs( i ) * 0.2 ) );
	for ( const s of [ 1, - 1 ] ) { for ( let i = 0; i < 5; i ++ ) oval( i % 2 ? HAIR2 : s > 0 ? HAIR3 : HAIR, K + s * ( 1.75 + ( i % 2 ) * 0.12 ), 9.4 + i * 0.44, 0.42 - i * 0.03, 0.32 ); poly( '#d9b257', p( s * 1.45, 11.35, s * 2.1, 11.35, s * 2.05, 11.62, s * 1.5, 11.62 ) ); }
	fill( '#7c2a22', p( - 0.8, 7.05, 0, 7.2, 0.8, 7.05, 0.45, 7.5, 0, 7.62, - 0.45, 7.5 ) ); poly( '#f6eede', p( - 0.55, 7.13, 0.55, 7.13, 0.4, 7.32, - 0.4, 7.32 ) );
	fill( HAIR3, p( 0, 6.3, 0.9, 6.15, 2, 6.7, 2.9, 7.5, 1.9, 7.35, 0.8, 7.08, 0, 6.95 ) ); fill( HAIR, p( 0, 6.3, - 0.9, 6.15, - 2, 6.7, - 2.9, 7.5, - 1.9, 7.35, - 0.8, 7.08, 0, 6.95 ) );
	// the crown of hair and the woven band across his forehead
	fill( HAIR, p( - 2.9, 3.5, - 2.7, 1.8, - 1.2, 0.75, 0.4, 0.62, 2, 1.1, 2.9, 2.3, 2.95, 3.5, 1.4, 2.75, - 1.4, 2.75 ) ); fill( HAIR3, p( 0.4, 0.8, 1.9, 1.25, 2.75, 2.4, 2.8, 3.1, 1.7, 2.2, 0.6, 1.8 ) );
	for ( let i = - 3; i <= 3; i ++ ) line( HAIR2, 0.1, p( i * 0.25, 0.9 + Math.abs( i ) * 0.05, i * 0.55, 1.7, i * 0.8, 2.6 ) );
	for ( const s of [ 1, - 1 ] ) { fill( s > 0 ? HAIR : HAIR2, p( s * 2.6, 3.2, s * 3.3, 4.6, s * 3.7, 6.8, s * 4.5, 8.7, s * 3.3, 9.3, s * 2.8, 7.4, s * 2.7, 5.4 ) ); line( s > 0 ? HAIR3 : '#6b2c18', 0.14, p( s * 2.95, 4, s * 3.25, 6.2, s * 3.8, 8.6 ) ); }
	{ const B = p( - 2.95, 2.7, 0, 2.28, 2.95, 2.7, 2.95, 3.45, 0, 3.03, - 2.95, 3.45 ); poly( RED, B ); for ( let i = - 4; i <= 4; i ++ ) { const x = i * 0.64, y = 2.66 + Math.abs( x ) * 0.142; poly( i % 2 ? '#f1e6cf' : '#26324f', p( x - 0.22, y, x, y - 0.24, x + 0.22, y, x, y + 0.24 ) ); } }
	// the screen's light on him
{ const L = g.createRadialGradient( K, 11.6, 0.4, K, 11.6, 4.6 ); L.addColorStop( 0, 'rgba(150,230,255,0.5)' ); L.addColorStop( 1, 'rgba(150,230,255,0)' ); g.save(); g.beginPath(); g.rect( K - 6, 6, 12, 5.72 ); g.clip(); g.fillStyle = L; g.fillRect( K - 6, 6, 12, 6 ); g.restore(); }

	// the hedgehog that told him to use the planks edgewise, with the planks
	{ const x = K + 21.5, y = 18.9;
		for ( let i = 0; i < 6; i ++ ) { const q = x + 3.6 + i * 0.75; poly( [ '#d9b788', '#c79f6d' ][ i % 2 ], [ [ q, y + 0.5 ], [ q + 0.5, y + 0.6 ], [ q + 3.6, y - 5.4 + i * 0.35 ], [ q + 3.1, y - 5.5 + i * 0.35 ] ] ); poly( '#8b6640', [ [ q + 0.5, y + 0.6 ], [ q + 0.75, y + 0.5 ], [ q + 3.85, y - 5.5 + i * 0.35 ], [ q + 3.6, y - 5.4 + i * 0.35 ] ] ); }
		fill( '#3a4a30', [ [ x - 4.6, y + 1.2 ], [ x - 2, y + 0.2 ], [ x + 4, y + 0.1 ], [ x + 9, y + 1.2 ] ] );
		const S = []; for ( let i = 0; i <= 22; i ++ ) { const t = Math.PI * ( 0.98 - i / 22 * 1.02 ), q = i % 2 ? 1 : 1.17; S.push( [ x + 0.5 + Math.cos( t ) * 3 * q, y + 0.35 - Math.sin( t ) * 2.8 * q ] ); } poly( '#4a3528', [ ...S, [ x + 3.4, y + 0.6 ], [ x - 2.3, y + 0.6 ] ] );
		for ( let k = 1; k < 5; k ++ ) for ( let i = 0; i < 13; i ++ ) { const t = Math.PI * ( 0.8 - i / 13 * 0.8 ), r = 0.92 - k * 0.17, a = [ x + 0.5 + Math.cos( t ) * 3 * r, y + 0.2 - Math.sin( t ) * 2.8 * r ]; line( ( i + k ) % 2 ? '#c49a6c' : '#7d5b43', 0.12, [ a, [ a[ 0 ] + Math.cos( t ) * 0.5, a[ 1 ] - Math.sin( t ) * 0.5 ] ] ); }
		fill( '#d8b48c', [ [ x - 1.4, y - 1.5 ], [ x - 2.7, y - 1 ], [ x - 4.1, y - 0.25 ], [ x - 4, y + 0.1 ], [ x - 2.5, y + 0.55 ], [ x - 1.2, y + 0.5 ], [ x - 0.8, y - 0.5 ] ] ); oval( '#1c1613', x - 4.15, y - 0.15, 0.27, 0.23 ); oval( '#1c1613', x - 2.5, y - 0.55, 0.19, 0.21 ); oval( '#fff', x - 2.56, y - 0.62, 0.07, 0.07 ); oval( '#b98a63', x - 1.35, y - 1.35, 0.42, 0.5 ); line( '#6b4a35', 0.09, [ [ x - 3.6, y + 0.18 ], [ x - 3, y + 0.26 ], [ x - 2.6, y + 0.1 ] ] );
		for ( const d of [ - 1.7, - 0.6, 1.7, 2.6 ] ) oval( '#b98a63', x + d, y + 0.65, 0.42, 0.24 ); }

}

// the whole wall in one picture: the west half above, the east half below
export function paintWall() {

	const c = document.createElement( 'canvas' ); c.width = CW; c.height = CH * 2;
	const g = c.getContext( '2d' );
	for ( const k of [ 0, 1 ] ) { g.save(); g.beginPath(); g.rect( 0, k * CH, CW, CH ); g.clip(); g.setTransform( CW * 2 / W, 0, 0, CH / H, - k * CW, k * CH ); scene( g ); g.restore(); }
	return c;

}
export const source = () => String( scene ) + kalevipoeg + W + H + CW + CH; // (what the bake's hash is taken of)
