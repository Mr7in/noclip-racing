// One everyday car as a clean low-poly skin: every panel is laid out as cells that share their corners, so nothing is cut by a simplifier and
// nothing can fall off (the old parked cars were big models squeezed to 16 000 and 2 000 triangles: holes in the sides, melted wheels).
// build( spec, lo ) -> { pos, col } unindexed triangles; nose at +z, ground at 0, metres. Colours are linear; alpha tells src/parked.js what
// a face is: 1 paint, 0.5 glass, 0.25 lamp or chrome, 0 matt.
const TRIM = [ 0.022, 0.022, 0.024, 0 ], DARK = [ 0.006, 0.006, 0.007, 0 ], TYRE = [ 0.016, 0.016, 0.017, 0 ], GLASS = [ 0.02, 0.026, 0.032, 0.5 ], PAINT = [ 1, 1, 1, 1 ];
const HEAD = [ 0.42, 0.46, 0.5, 0.25 ], TAIL = [ 0.34, 0.008, 0.008, 0.25 ], AMBER = [ 0.5, 0.17, 0.015, 0.25 ], RIM = [ 0.36, 0.37, 0.39, 0.25 ], PLATE = [ 0.72, 0.72, 0.7, 0 ], RAIL = [ 0.25, 0.26, 0.27, 0.25 ];
const lerp = ( a, b, t ) => a + ( b - a ) * t, clamp = ( t, a = 0, b = 1 ) => Math.max( a, Math.min( b, t ) ), ss = t => { t = clamp( t ); return t * t * ( 3 - 2 * t ); };
// piecewise linear through [ z, y ] with z falling (nose to tail)
const line = ( P, z ) => { if ( z >= P[ 0 ][ 0 ] ) return P[ 0 ][ 1 ]; for ( let i = 1; i < P.length; i ++ ) if ( z >= P[ i ][ 0 ] ) return lerp( P[ i - 1 ][ 1 ], P[ i ][ 1 ], ( P[ i - 1 ][ 0 ] - z ) / ( P[ i - 1 ][ 0 ] - P[ i ][ 0 ] ) ); return P[ P.length - 1 ][ 1 ]; };

export function build( [ id, kind, era, L, W, H, wb, , X ], lo = false ) {

	const pos = [], col = [];
	const tri = ( a, b, c, k ) => {

		const u = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], v = [ c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ], c[ 2 ] - a[ 2 ] ];
		if ( Math.hypot( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) < 2e-6 ) return;
		pos.push( ...a, ...b, ...c ); for ( let i = 0; i < 3; i ++ ) col.push( ...k );

	};
	// four corners; `out` says which way the face looks: a direction, or { from: p } away from a point, { to: p } towards one
	const quad = ( a, b, c, d, k, out ) => {

		const u = [ c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ], c[ 2 ] - a[ 2 ] ], v = [ d[ 0 ] - b[ 0 ], d[ 1 ] - b[ 1 ], d[ 2 ] - b[ 2 ] ];
		const n = [ u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ], r = out.from || out.to;
		const w = r ? [ 0, 1, 2 ].map( i => ( ( a[ i ] + b[ i ] + c[ i ] + d[ i ] ) / 4 - r[ i ] ) * ( out.to ? - 1 : 1 ) ) : out;
		if ( n[ 0 ] * w[ 0 ] + n[ 1 ] * w[ 1 ] + n[ 2 ] * w[ 2 ] >= 0 ) { tri( a, b, c, k ); tri( a, c, d, k ); } else { tri( a, c, b, k ); tri( a, d, c, k ); }

	};
	const mir = p => [ - p[ 0 ], p[ 1 ], p[ 2 ] ], SIDE = [ 1, 0, 0 ];
	// a face of the car's left side and its mirror image
	const both = ( a, b, c, d, k, out = SIDE ) => { quad( a, b, c, d, k, out ); quad( mir( a ), mir( b ), mir( c ), mir( d ), k, out.from ? { from: mir( out.from ) } : out.to ? { to: mir( out.to ) } : mir( out ) ); };
	const box = ( x0, x1, y0, y1, z0, z1, k, taper = 0 ) => { // both sides; x0 inside, x1 outside
		const t = taper, A = [ [ x0, y0, z0 ], [ x0, y1, z0 ], [ x0, y1, z1 ], [ x0, y0, z1 ] ], B = [ [ x1, y0 + t, z0 + t ], [ x1, y1 - t, z0 + t ], [ x1, y1 - t, z1 - t ], [ x1, y0 + t, z1 - t ] ];
		const m = { from: [ ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, ( z0 + z1 ) / 2 ] };
		both( ...B, k ); for ( let i = 0; i < 4; i ++ ) { const j = ( i + 1 ) % 4; both( A[ i ], A[ j ], B[ j ], B[ i ], k, m ); }
	};

	// ---------- proportions ----------
	const tall = kind === 'suv' || kind === 'pickup', van = kind === 'van', high = tall || van || kind === 'mpv';
	const R = X.wheel || ( tall ? 0.355 : L < 3.8 ? 0.285 : [ 0.30, 0.31, 0.325, 0.335 ][ era ] ), Ra = R + ( tall ? 0.065 : 0.05 );
	const N = L / 2, fo = X.fo || ( L - wb ) * ( kind === 'hatch' || van ? 0.53 : kind === 'sedan' || kind === 'pickup' ? 0.44 : 0.48 ), zf = N - fo, zr = zf - wb;
	const sill = tall ? 0.27 : 0.19, belt = H * ( van ? 0.56 : tall ? 0.615 : kind === 'mpv' ? 0.60 : [ 0.625, 0.635, 0.65, 0.665 ][ era ] );
	const nose = belt - ( tall ? 0.10 : van ? 0.16 : [ 0.20, 0.19, 0.16, 0.15 ][ era ] ), b = [ 0.07, 0.13, 0.15, 0.13 ][ era ]; // height of the bonnet's edge; how far the ends bow out
	const three = kind === 'sedan' || kind === 'pickup', cowl = zf - ( van ? 0.12 : high ? 0.36 : three ? 0.52 : 0.42 ) + ( L < 3.8 ? 0.12 : 0 );
	// the roof's line: base of the windscreen, its top, the roof, the top of the rear window, its foot
	const lean = ( H - belt ) * ( van ? 1.05 : [ 1.15, 1.35, 1.5, 1.6 ][ era ] ), top0 = cowl - lean;
	const tail = - N + 0.03, foot = { hatch: - N + 0.12, mpv: - N + 0.10, suv: - N + 0.14, wagon: - N + 0.13, van: - N + 0.05, sedan: - N + ( X.fast ? 0.34 : [ 0.68, 0.62, 0.55, 0.5 ][ era ] ), lift: - N + 0.27, pickup: zr + 0.62 }[ kind ];
	const run = { hatch: [ 0.26, 0.32, 0.36, 0.38 ][ era ], mpv: 0.3, suv: 0.36, wagon: 0.36, van: 0.07, sedan: X.fast ? 1.15 : [ 0.5, 0.62, 0.75, 0.82 ][ era ], lift: 0.92, pickup: 0.14 }[ kind ];
	const top1 = foot + run, back = H - { hatch: 0.07, mpv: 0.05, suv: 0.06, wagon: 0.05, van: 0.01, sedan: 0.075, lift: 0.075, pickup: 0.03 }[ kind ];
	const deckY = three ? ( kind === 'pickup' ? belt : belt + [ 0.0, 0.02, 0.04, 0.05 ][ era ] ) : belt + 0.02;
	const crest = lerp( top0, top1, 0.36 );
	const EDGE = [ [ N, nose ], [ N - 0.35, lerp( nose, belt, 0.42 ) ], [ cowl, belt - 0.015 ], [ foot, deckY ], [ - N, deckY - ( three ? 0.03 : 0.01 ) ] ], edge = z => line( EDGE, z );
	// plan: straight along the doors, drawn in towards both ends
	const pull = [ 0.06, 0.10, 0.12, 0.11 ][ era ], half = z => W / 2 * ( 1 - pull * Math.pow( clamp( ( z - zf + 0.1 ) / ( N - zf + 0.1 ) ), 2.2 ) - pull * 0.8 * Math.pow( clamp( ( zr - z + 0.1 ) / ( N + zr + 0.1 ) ), 2.2 ) );
	// rows of the side: sill, skirt, crease / rubbing strip, foot of the lamps, their top, the edge
	const lampH = [ 0.15, 0.17, 0.13, 0.095 ][ era ], tl = ( kind === 'hatch' || kind === 'wagon' || high ) && era < 3 ? 0.24 : era === 3 ? 0.11 : 0.16;
	const F = [ sill, sill + 0.11, lerp( sill, nose, 0.52 ), nose - 0.045 - lampH, nose - 0.045, nose ], bk = deckY - 0.02;
	const Bk = [ sill + 0.03, sill + 0.15, lerp( sill, bk, 0.46 ), bk - 0.05 - tl, bk - 0.05, bk ];
	const mid0 = lerp( sill, belt, 0.44 ), M = [ sill, sill + ( tall ? 0.13 : 0.08 ), mid0, mid0 + ( era === 0 ? 0.075 : 0.13 ), belt - 0.13, belt ];
	const wheelY = z => { let y = lerp( sill, sill + 0.03, z < zr ? 1 : 0 ); for ( const c of [ zf, zr ] ) { const d = Math.abs( z - c ); if ( d < Ra ) y = Math.max( y, R + Math.sqrt( Ra * Ra - d * d ) ); } return y; };
	const row = ( i, z ) => { const f = ss( ( z - zf - 0.05 ) / ( N - zf - 0.2 ) ), r = ss( ( zr - 0.05 - z ) / ( N + zr - 0.2 ) ), e = edge( z ), y = i === 5 ? e : lerp( lerp( M[ i ], F[ i ], f ), Bk[ i ], r ); return i === 0 ? wheelY( z ) : Math.min( e, Math.max( y, wheelY( z ) + 0.0 ) ); };
	// the section: a little in at the sill and above the crease
	const sect = [ 0.968, 0.985, 1, 1, 0.988, 0.955 ], lean5 = [ - 0.05, - 0.005, 0, - 0.02, - 0.05, - 0.105 ], leanB = [ - 0.04, 0, 0, - 0.04, - 0.055, - 0.075 ];
	const at = ( i, z, f = 1 ) => { // the point of row i at z; f across the end faces
		const e = ss( ( z - ( N - 0.42 ) ) / 0.3 ), r = ss( ( - N + 0.42 - z ) / 0.3 ), bow = b * ( 1 - f * f );
		return [ half( z ) * sect[ i ] * f, row( i, z ), z + ( z > 0 ? e * ( lean5[ i ] + bow ) : - r * ( leanB[ i ] + bow * 0.7 ) ) ];
	};
	const z0 = N - b, z1 = - N + b * 0.7;

	// ---------- the sides ----------
	const lampL = era === 0 ? 0.1 : era === 3 ? 0.3 : 0.26, tailL = era === 0 ? 0.12 : 0.2;
	const gaps = lo || van && 0 ? [] : [ cowl + 0.02 ]; // door gaps
	const zB = kind === 'pickup' ? lerp( top0, foot, 0.5 ) : X.doors === 3 ? lerp( cowl, zr, 0.72 ) : lerp( cowl - 0.05, zr, 0.55 ) - ( van ? 0.05 : 0 ), zD = Math.max( zr + Ra * 0.55, foot + 0.2 );
	if ( ! lo ) { gaps.push( zB ); if ( X.doors !== 3 ) gaps.push( kind === 'pickup' ? foot + 0.02 : zD ); }
	const G = 0.007, ZS = new Set( [ z0, z0 - lampL, z1, z1 + tailL, cowl, foot ] ), inGap = [];
	for ( const g of gaps ) { ZS.add( g + G ); ZS.add( g - G ); inGap.push( g ); }
	const A = lo ? [ 0, 45, 90, 135, 180 ] : [ 0, 20, 42, 66, 90, 114, 138, 160, 180 ];
	for ( const c of [ zf, zr ] ) { ZS.add( c + Ra + 0.004 ); ZS.add( c - Ra - 0.004 ); for ( const a of A ) ZS.add( c + Math.cos( a * Math.PI / 180 ) * ( Ra - 1e-4 ) ); }
	if ( ! lo ) { ZS.add( ( z0 + zf + Ra ) / 2 ); ZS.add( ( z1 + zr - Ra ) / 2 ); ZS.add( ( zf + zr ) / 2 ); }
	const Z = [ ...ZS ].sort( ( p, q ) => q - p ).filter( ( z, i, a ) => ! i || a[ i - 1 ] - z > 0.0035 ).filter( z => z <= z0 + 1e-9 && z >= z1 - 1e-9 );
	const clad = tall && era > 0 && ! X.noClad;
	for ( let j = 0; j + 1 < Z.length; j ++ ) {

		const p = Z[ j ], q = Z[ j + 1 ], m = ( p + q ) / 2, gap = inGap.some( g => Math.abs( m - g ) < G * 0.6 );
		const arch = Math.min( Math.abs( m - zf ), Math.abs( m - zr ) ) < Ra;
		for ( let i = 0; i < 5; i ++ ) {

			let k = PAINT;
			if ( gap && i > 0 && ! arch ) k = DARK;
			else if ( i === 0 && ( clad || era === 1 && high ) ) k = TRIM;
			else if ( era === 0 && i === 2 && m < z0 - lampL ) k = TRIM; // the rubbing strip
			if ( i === 3 && m > z0 - lampL ) k = era === 0 ? AMBER : HEAD;
			if ( i === 3 && m < z1 + tailL ) k = TAIL;
			if ( era === 0 && i === 2 && ( m > z0 - lampL || m < z1 + tailL ) ) k = TRIM;
			both( at( i, p ), at( i + 1, p ), at( i + 1, q ), at( i, q ), k );

		}
		// the arch goes in: the wheel stands in a dark well
		if ( arch ) { const a = at( 0, p ), c = at( 0, q ), n = [ a[ 0 ] - 0.24, a[ 1 ], a[ 2 ] ], o = [ c[ 0 ] - 0.24, c[ 1 ], c[ 2 ] ]; both( a, c, o, n, DARK, { to: [ a[ 0 ] - 0.12, R, Math.abs( m - zf ) < Ra ? zf : zr ] } ); both( n, o, [ o[ 0 ], sill, o[ 2 ] ], [ n[ 0 ], sill, n[ 2 ] ], DARK ); }
		// a dark or painted lip round it on the ones with cladding
		if ( arch && clad && ! lo ) { const a = at( 0, p ), c = at( 0, q ), u = ( v, z ) => { const near = Math.abs( z - zf ) < Math.abs( z - zr ) ? zf : zr, d = Math.hypot( z - near, v[ 1 ] - R ) || 1, g = 0.055; return [ v[ 0 ] + 0.006, v[ 1 ] + ( v[ 1 ] - R ) / d * g, v[ 2 ] + ( z - near ) / d * g ]; }; const a2 = [ a[ 0 ] + 0.012, a[ 1 ], a[ 2 ] ], c2 = [ c[ 0 ] + 0.012, c[ 1 ], c[ 2 ] ]; both( a2, u( a, p ), u( c, q ), c2, TRIM ); }

	}
	{ // the floor, seen from low down
		const y = sill + 0.01, w = W / 2 * 0.9; quad( [ - w, y, z0 ], [ - w, y, z1 ], [ w, y, z1 ], [ w, y, z0 ], DARK, [ 0, - 1, 0 ] );
	}

	// ---------- nose and tail ----------
	const grille = X.grille || ( era === 3 ? 'wide' : 'slim' );
	const ends = [ 1, era === 3 ? 0.56 : era === 0 ? 0.62 : 0.6, 0.36, 0, - 0.36, era === 3 ? - 0.56 : era === 0 ? - 0.62 : - 0.6, - 1 ];
	for ( const s of [ 1, - 1 ] ) {

		const z = s > 0 ? z0 : z1;
		for ( let i = 0; i < 5; i ++ ) for ( let j = 0; j < 6; j ++ ) {

			const o = j === 0 || j === 5, n = j === 1 || j === 4; // under the lamp, beside the middle
			let k = PAINT;
			if ( s > 0 ) {

				if ( i === 0 && ( clad || era === 0 ) ) k = TRIM;
				if ( i === 1 && ! o ) k = TRIM; // the lower intake
				if ( i === 1 && o && era === 3 ) k = TRIM;
				if ( i === 2 && era === 0 ) k = TRIM;
				if ( i === 2 && ! o && ! n && grille === 'big' ) k = TRIM;
				if ( i === 3 ) k = o ? HEAD : grille === 'none' ? PAINT : grille === 'slim' && n && era > 0 ? PAINT : TRIM;

			} else {

				if ( i === 0 ) k = TRIM;
				if ( i === 1 && clad ) k = TRIM;
				if ( i === 2 && era === 0 ) k = TRIM;
				if ( i === 3 ) k = o ? TAIL : X.bar ? TAIL : PAINT;

			}
			const P = [ at( i, z, ends[ j ] ), at( i + 1, z, ends[ j ] ), at( i + 1, z, ends[ j + 1 ] ), at( i, z, ends[ j + 1 ] ) ];
			quad( ...P, k, [ 0, 0, s ] );

		}
		// the plate, a thin board on the bumper (or on the tailgate, where that is where it goes)
		if ( ! lo ) {

			const r = s > 0 ? 2 : kind === 'hatch' || kind === 'van' || three && era > 1 ? 2 : 3, a = at( r, z, 0 ), c = at( r + 1, z, 0 ), y = ( a[ 1 ] + c[ 1 ] ) / 2, zz = ( s > 0 ? Math.max( a[ 2 ], c[ 2 ] ) + 0.014 : Math.min( a[ 2 ], c[ 2 ] ) - 0.014 );
			const Q = [ [ - 0.26, y - 0.055, zz ], [ 0.26, y - 0.055, zz ], [ 0.26, y + 0.055, zz ], [ - 0.26, y + 0.055, zz ] ]; quad( ...Q, PLATE, [ 0, 0, s ] );

		}

	}

	// ---------- bonnet, boot, the ledge under the windows ----------
	const deck = ( zs, crown, k ) => {

		for ( let j = 0; j + 1 < zs.length; j ++ ) for ( let f = 0; f < 6; f ++ ) {

			const P = ( z, g ) => { const v = at( 5, z, g ), t = clamp( ( Math.abs( z ) > N - 0.6 ? ( N - Math.abs( z ) - ( z > 0 ? b : b * 0.7 ) ) / 0.35 : 1 ) ); v[ 1 ] += crown * ( 1 - g * g ) * ss( t ); return v; };
			quad( P( zs[ j ], ends[ f ] ), P( zs[ j ], ends[ f + 1 ] ), P( zs[ j + 1 ], ends[ f + 1 ] ), P( zs[ j + 1 ], ends[ f ] ), k, [ 0, 1, 0 ] );

		}

	};
	const inner = Z.filter( z => z > cowl + 0.01 ), rear = Z.filter( z => z < foot - 0.01 );
	const thin = a => a.filter( ( z, i ) => ! i || i === a.length - 1 || ( lo ? i % 4 === 0 : i % 2 === 0 ) );
	deck( [ ...inner, cowl, cowl - 0.14 ].filter( ( z, i, a ) => i > a.length - 3 || thin( inner ).includes( z ) ), [ 0.02, 0.04, 0.05, 0.045 ][ era ], PAINT );
	deck( [ foot + 0.1, foot, ...rear ].filter( ( z, i ) => i < 2 || thin( rear ).includes( z ) ), three ? 0.02 : 0.004, PAINT );
	if ( kind === 'pickup' ) { const y = deckY + 0.035, w = W / 2 * 0.8; quad( [ w, y, foot - 0.05 ], [ - w, y, foot - 0.05 ], [ - w, y, - N + 0.16 ], [ w, y, - N + 0.16 ], TRIM, [ 0, 1, 0 ] ); }
	const inset = van ? 0.015 : 0.035, th = van ? 0.07 : [ 0.15, 0.17, 0.19, 0.2 ][ era ] * ( high ? 0.75 : 1 );
	const wg = z => half( z ) * sect[ 5 ] - inset;
	{ const zs = Z.filter( z => z <= cowl - 0.139 && z >= foot + 0.099 ); zs.unshift( cowl - 0.14 ); zs.push( foot + 0.1 ); const t = lo ? thin( zs ) : zs.filter( ( z, i, a ) => ! i || i === a.length - 1 || i % 2 === 0 );
		for ( let j = 0; j + 1 < t.length; j ++ ) { const a = at( 5, t[ j ] ), c = at( 5, t[ j + 1 ] ), o = v => [ v[ 0 ] - inset - 0.05, v[ 1 ] + 0.002, v[ 2 ] ]; both( a, o( a ), o( c ), c, PAINT, [ 0, 1, 0 ] ); } }

	// ---------- the cabin ----------
	const PR = [ [ cowl, belt - 0.03 ], [ lerp( cowl, top0, 0.55 ), lerp( belt - 0.03, H - 0.05, 0.575 ) ], [ top0, H - 0.05 ], [ lerp( top0, crest, 0.35 ), H - 0.014 ], [ crest, H ], [ lerp( crest, top1, 0.62 ), lerp( H, back, 0.42 ) ], [ top1, back ], [ foot, deckY - 0.02 ] ];
	const roof = z => line( PR, z ), under = z => edge( z ) - 0.03;
	const xAt = ( z, y ) => wg( z ) * ( 1 - th * clamp( ( y - under( z ) ) / ( H - belt ) ) );
	const T = van ? 0.09 : 0.055, sill2 = 0.05; // frame above the glass; below it
	const segs = []; for ( let i = 0; i + 1 < PR.length; i ++ ) { const s = ( PR[ i + 1 ][ 1 ] - PR[ i ][ 1 ] ) / ( PR[ i + 1 ][ 0 ] - PR[ i ][ 0 ] ); segs.push( [ s, PR[ i ][ 1 ] - s * PR[ i ][ 0 ] - ( i === 6 ? T * 1.5 : T ) * Math.sqrt( 1 + s * s ) ] ); }
	const head = z => Math.min( ...segs.map( ( [ s, c ] ) => s * z + c ) );
	const winB = z => Math.min( roof( z ), under( z ) + sill2 ), winT = z => Math.min( roof( z ), Math.max( head( z ), winB( z ) ) );
	const C = new Set( PR.map( p => p[ 0 ] ) );
	for ( let i = 0; i + 1 < segs.length; i ++ ) { const [ s, c ] = segs[ i ], [ t, d ] = segs[ i + 1 ]; if ( Math.abs( s - t ) > 0.02 ) C.add( ( d - c ) / ( s - t ) ); }
	for ( const i of [ 0, 6 ] ) { const [ s, c ] = segs[ i ]; let z = i ? foot : cowl; for ( let n = 0; n < 6; n ++ ) z = ( under( z ) + sill2 - c ) / s; C.add( z ); }
	const pil = [ [ zB, 0.045, era === 0 ? PAINT : TRIM ] ];
	const zC = zD - ( kind === 'sedan' || kind === 'lift' ? 0.0 : 0.02 );
	if ( kind === 'wagon' || kind === 'suv' || kind === 'mpv' ) pil.push( [ zC, 0.04, era === 0 ? PAINT : TRIM ] ); // glass goes on behind the rear door
	else if ( kind === 'hatch' && X.doors !== 3 ) pil.push( [ zC - 0.02, 0.05, PAINT ] );
	const last = van ? zB - 0.02 : kind === 'sedan' ? lerp( foot, top1, 0.55 ) : kind === 'lift' ? lerp( foot, top1, 0.5 ) : kind === 'pickup' ? foot + 0.2 : kind === 'hatch' ? top1 - 0.02 : top1 + 0.02;
	for ( const [ z, w ] of pil ) { C.add( z + w ); C.add( z - w ); } C.add( last );
	const cs = [ ...C ].filter( z => z <= cowl + 1e-6 && z >= foot - 1e-6 ).sort( ( p, q ) => q - p ).filter( ( z, i, a ) => ! i || a[ i - 1 ] - z > 0.004 );
	for ( let j = 0; j + 1 < cs.length; j ++ ) {

		const p = cs[ j ], q = cs[ j + 1 ], m = ( p + q ) / 2; let k = m < last ? PAINT : GLASS;
		for ( const [ z, w, c ] of pil ) if ( Math.abs( m - z ) < w && m > last ) k = c;
		const Y = z => [ under( z ), winB( z ), winT( z ), roof( z ) ], a = Y( p ), c = Y( q ), V = ( z, y ) => [ xAt( z, y ), y, z ];
		for ( let i = 0; i < 3; i ++ ) both( V( p, a[ i ] ), V( p, a[ i + 1 ] ), V( q, c[ i + 1 ] ), V( q, c[ i ] ), i === 1 ? k : i === 0 && era > 0 && m > last ? TRIM : PAINT );

	}
	// windscreen, roof, rear window: one skin across, its edges on the sides' own top edge
	const cut = ( a, c, t ) => [ lerp( a[ 0 ], c[ 0 ], t ), lerp( a[ 1 ], c[ 1 ], t ) ];
	const S = [ [ PR[ 0 ], PAINT ], [ cut( PR[ 0 ], PR[ 1 ], 0.07 ), GLASS ], [ PR[ 1 ], GLASS ], [ cut( PR[ 1 ], PR[ 2 ], 0.93 ), PAINT ], [ PR[ 2 ], PAINT ], [ PR[ 3 ], PAINT ], [ PR[ 4 ], PAINT ], [ PR[ 5 ], PAINT ], [ PR[ 6 ], PAINT ], [ cut( PR[ 6 ], PR[ 7 ], 0.1 ), van ? PAINT : GLASS ], [ cut( PR[ 6 ], PR[ 7 ], three && kind !== 'pickup' ? 0.9 : 0.82 ), PAINT ], [ PR[ 7 ], PAINT ] ];
	const gs = lo ? [ 1, 0.89, 0, - 0.89, - 1 ] : [ 1, 0.9, 0.5, 0, - 0.5, - 0.9, - 1 ];
	const cap = ( [ z, y ], g ) => { const w = xAt( z, y ), u = 1 - g * g, v = clamp( ( H - y ) / ( H - belt ) ), f = z > crest ? 1 : - 1; return [ w * g, y + 0.028 * u * ( 1 - v ), z + f * u * ( z > crest ? 0.05 + 0.1 * v : ( kind === 'van' ? 0.01 : 0.03 + 0.03 * v ) ) * ( Math.abs( z - crest ) < 0.05 ? 0 : 1 ) ]; };
	for ( let j = 0; j + 1 < S.length; j ++ ) for ( let i = 0; i + 1 < gs.length; i ++ ) {

		const rim = i === 0 || i === gs.length - 2, k = rim ? PAINT : S[ j ][ 1 ];
		quad( cap( S[ j ][ 0 ], gs[ i ] ), cap( S[ j ][ 0 ], gs[ i + 1 ] ), cap( S[ j + 1 ][ 0 ], gs[ i + 1 ] ), cap( S[ j + 1 ][ 0 ], gs[ i ] ), k, { from: [ 0, belt - 0.4, crest ] } );

	}

	// ---------- wheels ----------
	const n = lo ? 10 : 20, r1 = R * [ 0.62, 0.66, 0.7, 0.73 ][ era ];
	for ( const c of [ zf, zr ] ) {

		const x = half( c ) - 0.022, tw = 0.2, P = ( r, a, d ) => [ x - d, R + Math.sin( a ) * r, c + Math.cos( a ) * r ];
		for ( let i = 0; i < n; i ++ ) {

			const a = i / n * Math.PI * 2, e = ( i + 1 ) / n * Math.PI * 2;
			both( P( R, a, tw ), P( R, a, 0.02 ), P( R, e, 0.02 ), P( R, e, tw ), TYRE, { from: [ x - 0.1, R, c ] } );
			both( P( R, a, 0.02 ), P( r1, a, 0 ), P( r1, e, 0 ), P( R, e, 0.02 ), TYRE );
			if ( lo ) both( P( r1, a, 0 ), P( 0, 0, 0.012 ), P( 0, 0, 0.012 ), P( r1, e, 0 ), [ 0.17, 0.175, 0.185, 0.25 ] );
			else {

				both( P( r1, a, 0 ), P( r1 * 0.9, a, 0.012 ), P( r1 * 0.9, e, 0.012 ), P( r1, e, 0 ), RIM );
				const spoke = era === 0 ? i % 4 !== 3 : i % 4 < 2, dd = spoke ? 0.014 : 0.05;
				both( P( r1 * 0.9, a, dd ), P( r1 * 0.2, a, dd * 0.6 ), P( r1 * 0.2, e, dd * 0.6 ), P( r1 * 0.9, e, dd ), spoke ? RIM : DARK );
				both( P( r1 * 0.2, a, 0.008 ), P( 0, 0, 0.004 ), P( 0, 0, 0.004 ), P( r1 * 0.2, e, 0.008 ), RIM );

			}

		}

	}

	// ---------- small things ----------
	const mz = cowl - 0.3 + ( van ? 0.12 : 0 ), mx = half( mz ) * sect[ 5 ] - 0.045, my = belt + 0.02;
	if ( ! lo ) {

		box( mx, mx + 0.21, my, my + ( van ? 0.22 : 0.13 ), mz - 0.05, mz + 0.06, era === 0 || van ? TRIM : PAINT, 0.022 );
		for ( const g of X.doors === 3 ? [ zB ] : [ zB, zD ] ) { const z = g + 0.13, y = belt - 0.115, h = half( z ) * 0.975; box( h - 0.02, h + 0.026, y, y + 0.03, z - 0.07, z + 0.07, era === 0 || van ? TRIM : PAINT, 0.006 ); }
		if ( X.rails ) for ( const [ p, q ] of [ [ top0 - 0.12, crest ], [ crest, top1 + 0.12 ] ] ) { const V = ( z, h, d ) => [ xAt( z, roof( z ) ) - 0.05 - d, roof( z ) + h, z ]; both( V( p, - 0.01, 0 ), V( p, 0.045, 0.004 ), V( q, 0.045, 0.004 ), V( q, - 0.01, 0 ), RAIL ); both( V( p, 0.045, 0.004 ), V( p, 0.045, 0.04 ), V( q, 0.045, 0.04 ), V( q, 0.045, 0.004 ), RAIL, [ 0, 1, 0 ] ); }

	}
	return { pos, col };

}
