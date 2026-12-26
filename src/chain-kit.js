import DATA from './stores-data.json';

// The food and builders' stores (Martin, 24 Dec 2026: "the places people drive to must be recognisable"). scripts/stores/ says where each house
// stands, how high its roofs are, which wall has the entrance and where; here is what a chain looks like, read off photographs of its stores
// (.claude/rules/stores.md lists them). A store becomes an ordinary site of malls.js with a `facade` for mall-kit.js.
// Names are plain type in the chain's colours, never its logo (mall-law.md, article 6).

const WHITE = '#f6f7f7', GLASS = '#2a2d31';
// wall / band: the house; name: how it is written; fg / bg: letters and their board; make: the entrance
const CHAINS = {
	selver: { name: 'SELVER', wall: '#85898d', band: '#5c5f63', fg: '#e3222b', bg: '#d4d7d9', make: portal, box: '#eceeef', extra: '#ffc02e' },
	coop: { name: 'Coop', wall: '#747a80', band: '#4c5055', fg: WHITE, bg: '#0a8fcb', make: canopy, box: '#33373b', extra: '#0a9fe0' },
	maxima: { name: 'MAXIMA', wall: '#94796a', band: '#6d574b', fg: WHITE, bg: '#22399c', make: board, box: '#22399c', word: [ '#d8202a', WHITE ] },
	lidl: { name: 'LIDL', wall: '#cdd2d5', band: '#b3b9be', fg: '#ffe500', bg: '#0a50a8', make: glazed, box: '#30353a' },
	rimi: { name: 'RIMI', wall: '#888d91', band: '#5f6367', fg: WHITE, bg: '#d5211e', make: portal, box: '#d5211e', extra: '#d5211e' },
	grossi: { name: 'GROSSI TOIDUKAUBAD', wall: '#e2dfd8', band: '#b9b5ac', fg: WHITE, bg: '#cd1f2b', make: board, box: '#cd1f2b' },
	bauhof: { name: 'BAUHOF', wall: '#e3e4e1', band: '#cdcfcc', fg: '#e4551d', bg: '#e4551d', make: canopy, box: '#e8e9e6', loose: 1, under: 'EHITUS JA AED' },
	krauta: { name: 'K-RAUTA', wall: '#e4e5e3', band: '#12357a', fg: WHITE, bg: '#12357a', make: canopy, box: '#f39200' },
	bauhaus: { name: 'BAUHAUS', wall: '#cfd1d2', band: '#b9bcbe', fg: WHITE, bg: '#d3141d', make: hall, box: '#d3141d' },
	depo: { name: 'DEPO', wall: '#eceded', band: '#d3222a', fg: WHITE, bg: '#d3222a', make: hall, box: '#d3222a', roof: 8 },
	espak: { name: 'ESPAK', wall: '#dde1e5', band: '#01285f', fg: WHITE, bg: '#01285f', make: canopy, box: '#01285f' },
	decora: { name: 'DECORA', wall: '#d9dadb', band: '#1c1c1e', fg: '#ffe800', bg: '#1c1c1e', make: canopy, box: '#1c1c1e' },
	eabc: { name: 'EHITUSE ABC', wall: '#dcdcd8', band: '#23256b', fg: '#23256b', bg: '#f0dc14', make: board, box: '#f0dc14' },
	magaziin: { name: 'MAGAZIIN', wall: '#d9dbde', band: '#1f3c92', fg: WHITE, bg: '#1f3c92', make: board, box: '#1f3c92' },
	mall: { wall: '#dcdedd', band: '#4b525a', fg: WHITE, bg: '#2a2e33', make: centre, box: '#3a3f45' },
};
// centres somebody has a photograph of; the others are plain: a light house, a dark box over the doors
const LOOKS = {
	w1446355732: { wall: '#dcc45c', band: '#cdb44c', box: '#dcc45c', ground: 1 }, // Keila keskus: brass-coloured sheet over a dark glazed ground floor (keilakeskus.ee)
	w1109959835: { wall: '#6a625b', band: '#4d4742', box: '#3a3632', fins: '#d39a45' }, // Tabasalu keskus: dark brown with upright ochre boards (tabasalukeskus.ee)
};
const clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) );
// a line of plain capitals h high is about this wide
const wide = ( s, h ) => ( s.length + 0.5 ) * h * 0.86;

// One wall in reading order: t metres from its left end, o metres out of it, heights over the ground before the door
function wallOf( w, gy ) {

	const n = w.n, r = [ n[ 1 ], - n[ 0 ] ]; let a = w.a, b = w.b, door = w.door;
	const L = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
	if ( ( b[ 0 ] - a[ 0 ] ) * r[ 0 ] + ( b[ 1 ] - a[ 1 ] ) * r[ 1 ] < 0 ) { [ a, b ] = [ b, a ]; if ( door !== undefined ) door = L - door; }
	const e = [ ( b[ 0 ] - a[ 0 ] ) / L, ( b[ 1 ] - a[ 1 ] ) / L ], at = ( t, o = 0 ) => [ a[ 0 ] + e[ 0 ] * t + n[ 0 ] * o, a[ 1 ] + e[ 1 ] * t + n[ 1 ] * o ];
	const m = at( door ?? L / 2, 2 ), g = gy( ...m );
	return { L, n, at, g, H: w.y - g, door: door ?? L / 2,
		slab: ( t0, t1, y0, y1, o0, o, c, hard ) => ( { t: 'slab', a: at( t0 ), b: at( t1 ), n, y0: g + y0, y1: g + y1, o0, o, c, hard } ),
		glass: ( t0, t1, y1, o = 0.12, hard ) => ( { t: 'glass', a: at( t0 ), b: at( t1 ), n, y0: g - 0.1, y1: g + y1, o, front: 1, c: GLASS, hard } ),
		sign: ( s, t, y, w, h, o, fg, bg, more ) => ( { t: 'sign', s, at: at( t ), n, y: g + y, w, h, o, fg, weight: 800, big: h > 1.3 ? 2 : 1, ...( bg ? { bg, bw: w + h * 0.9, bh: h * 1.55 } : {} ), ...more } ) };

}

// letters as high as the room allows, not wider than the wall lets them
const fit = ( s, w, h ) => { const k = Math.min( h, w / wide( s, 1 ) ); return [ wide( s, k ), k ]; };

// a frame standing before the wall and over the roof's edge, glass in it, the name on it (Selver: grey with red letters; Rimi: a red box)
function portal( W, C, d ) {

	const w = clamp( W.L * 0.32, 8, 17 ), t = clamp( W.door, w / 2 + 0.2, W.L - w / 2 - 0.2 ), t0 = t - w / 2, t1 = t + w / 2, top = W.H + 1.5, gh = clamp( W.H * 0.5, 2.8, 4.2 );
	const word = d.word && C.name === 'RIMI' ? d.word : '', [ lw, lh ] = fit( C.name, w * 0.84, ( top - gh ) * ( word ? 0.42 : 0.55 ) ), mid = ( gh + top ) / 2;
	const F = [ W.slab( t0, t1, gh, top, 0, 1.6, C.box, true ), W.slab( t0, t0 + 1.1, - 0.4, gh, 0, 1.6, C.box, true ), W.slab( t1 - 1.1, t1, - 0.4, gh, 0, 1.6, C.box, true ),
		W.glass( t0 + 1.1, t1 - 1.1, gh - 0.2 ), W.sign( C.name, t, mid + ( word ? lh * 0.45 : 0 ), lw, lh, 1.75, C.box === C.bg ? C.fg : C.fg ) ];
	if ( word ) F.push( W.sign( word, t, mid - lh * 0.75, wide( word, lh * 0.42 ), lh * 0.42, 1.75, C.fg ) );
	if ( d.word === 'ABC' ) F.push( W.sign( 'ABC', t1 - 2, gh + 0.55, 1.8, 0.6, 1.75, '#f6f7f7', '#e3222b' ) );
	// a glazed run beside it with the chain's second colour over it, on the longer side
	const right = W.L - t1 > t0, room = Math.max( W.L - t1, t0 ), l = Math.min( room - 1, 22 );
	if ( l > 5 ) { const a = right ? t1 + 0.3 : t0 - 0.3 - l, gy1 = Math.min( 3, W.H - 1.2 ); F.push( W.glass( a, a + l, gy1 ), W.slab( a, a + l, gy1 + 0.3, Math.min( W.H + 0.3, gy1 + 1.5 ), 0, 0.25, C.extra ) ); }
	return F;

}

// a flat roof on two posts over the doors, the name on its front (Coop: black; the builders: their own colour)
function canopy( W, C, d ) {

	const big = C.loose || W.L > 45, w = clamp( W.L * 0.3, 8, big ? 20 : 13 ), t = clamp( W.door, w / 2 + 0.2, W.L - w / 2 - 0.2 ), t0 = t - w / 2, t1 = t + w / 2, h0 = clamp( W.H * 0.55, 3, 4.4 ), dep = 3.4;
	const coop = C.name === 'Coop', s = C.name, h1 = coop ? W.H + 1.5 : h0 + 0.7;
	const F = [ W.glass( t0 + 0.6, t1 - 0.6, h0 - 0.2 ), W.slab( t0, t1, h0, h1, 0, dep, C.box ) ];
	for ( const q of [ t0 + 0.4, t1 - 0.4 ] ) { const [ x, z ] = W.at( q, dep - 0.4 ); F.push( { t: 'bar', p: [ [ x, z, W.g - 0.3 ], [ x, z, W.g + h0 ] ], s: 0.45, c: C.box, hard: true } ); }
	if ( coop ) { // the kind of shop under the name, smaller

		const [ lw, lh ] = fit( s, w * 0.8, ( h1 - h0 ) * ( d.word ? 0.5 : 0.62 ) ); F.push( W.sign( s, t, h0 + ( h1 - h0 ) * ( d.word ? 0.62 : 0.5 ), lw, lh, dep + 0.1, C.fg ) );
		if ( d.word ) { const [ ww, wh ] = fit( d.word, w * 0.8, lh * 0.36 ); F.push( W.sign( d.word, t, h0 + ( h1 - h0 ) * 0.2, ww, wh, dep + 0.1, '#8fd3f5' ) ); }

	}
	else {

		const room = W.H + 0.4 - h1, [ lw, lh ] = fit( s, Math.min( W.L * 0.62, 40 ), Math.min( room * ( C.under ? 0.62 : 0.6 ), 3.4 ) ), y = h1 + room * ( C.under ? 0.66 : 0.52 ), q = clamp( t, lw / 2 + 1.2, W.L - lw / 2 - 1.2 );
		F.push( W.sign( s, q, y, lw, lh, 0.3, C.fg, C.loose ? null : C.bg ) );
		if ( C.under ) F.push( W.sign( C.under, q + lw * 0.1, h1 + room * 0.16, wide( C.under, lh * 0.3 ), lh * 0.3, 0.3, C.fg ) );

	}

	// the band of the chain's colour along the rest of the wall (Coop's Maksimarket in Laagri: mustard)
	if ( C.extra ) { const c = d.word === 'MAKSIMARKET' ? '#b5933f' : C.extra; for ( const [ a, b ] of [ [ 0.2, t0 ], [ t1, W.L - 0.2 ] ] ) if ( b - a > 3 ) F.push( W.slab( a, b, W.H - 0.75, W.H + 0.35, 0, 0.2, c ) ); }
	return F;

}

// a long board of the chain's colour over a glazed front (Maxima, with its size in crosses beside the name; Grossi)
function board( W, C, d ) {

	const X = C.word && d.word, bh = clamp( W.H * 0.38, 1.4, 3.2 ), lh0 = bh * 0.62, need = wide( C.name, lh0 ) * 1.08 + ( X ? lh0 * 2.6 : 0 ) + 1.2, bw = Math.min( need, W.L - 0.6 ), k = Math.min( 1, bw / need ), lh = lh0 * k;
	const t = clamp( W.door, bw / 2 + 0.2, W.L - bw / 2 - 0.2 ), t0 = t - bw / 2, y1 = W.H + 0.35, y0 = y1 - bh, gh = Math.min( y0 - 0.15, 3.6 ), gw = clamp( bw, 6, 18 ), q = clamp( W.door, gw / 2 + 0.2, W.L - gw / 2 - 0.2 );
	const F = [ W.slab( t0, t0 + bw, y0, y1, 0, 0.35, C.box ), W.glass( q - gw / 2, q + gw / 2, gh ), W.slab( W.door - 2.4, W.door + 2.4, gh, gh + 0.22, 0, 2.2, C.band ) ];
	const lw = wide( C.name, lh ), px = X ? lh * 2.1 : 0, m = t - ( X ? px / 2 + 0.3 : 0 );
	F.push( W.sign( C.name, m, ( y0 + y1 ) / 2, lw, lh, 0.42, C.fg ) );
	if ( X ) F.push( W.sign( d.word, t0 + bw - px / 2 - 0.5, ( y0 + y1 ) / 2, px * 0.78, lh * 0.85, 0.5, C.word[ 0 ], C.word[ 1 ], { bw: px, bh: lh * 1.25 } ) );
	return F;

}

// a tall glazed corner round the doors, a dark frame, a square board (Lidl)
function glazed( W, C ) {

	const w = clamp( W.L * 0.34, 9, 22 ), t = clamp( W.door, w / 2 + 0.2, W.L - w / 2 - 0.2 ), h = W.H - 1.1, t0 = t - w / 2, t1 = t + w / 2, q = clamp( W.door, t0 + 3, t1 - 3 ), b = clamp( W.H * 0.55, 2.6, 4.4 );
	return [ W.glass( t0, t1, h ), W.slab( q - 2.9, q + 2.9, 2.9, 3.5, 0, 2.4, C.box ), W.slab( q - 2.9, q - 2.5, - 0.3, 2.9, 0, 2.4, C.box, true ), W.slab( q + 2.5, q + 2.9, - 0.3, 2.9, 0, 2.4, C.box, true ),
		W.sign( C.name, W.L - t1 > t0 ? Math.min( W.L - b, t1 + b ) : Math.max( b, t0 - b ), W.H + 0.9 - b / 2, b * 0.86, b * 0.42, 0.4, C.fg, C.bg, { bw: b, bh: b } ) ];

}

// a builders' hall: the chain's red all along under the roof, glass below it, a frame round the way in (Bauhaus), a roof over the pavement (Depo)
function hall( W, C ) {

	const y0 = W.H * 0.55, w = clamp( W.L * 0.16, 12, 20 ), t = clamp( W.door, w / 2 + 1, W.L - w / 2 - 1 ), t0 = t - w / 2, t1 = t + w / 2, F = [];
	const g0 = Math.max( 1, t - W.L * 0.3 ), g1 = Math.min( W.L - 1, t + W.L * 0.3 );
	F.push( W.slab( 0, W.L, y0, W.H + 0.6, 0, 0.3, C.box ), W.glass( g0, g1, y0 - 0.2 ) );
	if ( C.roof ) F.push( W.slab( 0, W.L, W.H * 0.72, W.H * 0.72 + 0.6, 0.3, C.roof, C.box ) );
	for ( const [ a, b ] of [ [ t0, t0 + 1 ], [ t1 - 1, t1 ] ] ) F.push( W.slab( a, b, - 0.4, W.H + 2, 0, 2.6, C.box, true ) );
	if ( C.roof ) { // Depo: the name on the head of the gate

		const y = W.H * 0.72 + 0.6, [ lw, lh ] = fit( C.name, w * 0.86, ( W.H + 3 - y ) * 0.62 );
		F.push( W.slab( t0, t1, y, W.H + 3, 0, 2.6, C.box ), W.sign( C.name, t, ( y + W.H + 3 ) / 2, lw, lh, 2.7, C.fg ) );
		return F;

	}
	F.push( W.slab( t0, t1, W.H + 1, W.H + 2, 0, 2.6, C.box ) );
	const [ lw, lh ] = fit( C.name, 46, ( W.H + 0.6 - y0 ) * 0.7 ), right = W.L - t1 > lw + 3, m = right ? t1 + 2 + lw / 2 : Math.max( lw / 2 + 1, t0 - 2 - lw / 2 );
	F.push( W.sign( C.name, m, ( y0 + W.H + 0.6 ) / 2, lw, lh, 0.4, C.fg ) );
	return F;

}

// a shopping centre: a dark box with its name over the doors, boards of the shops that draw people beside it
function centre( W, C, d ) {

	const w = clamp( W.L * 0.3, 10, 24 ), t = clamp( W.door, w / 2 + 0.2, W.L - w / 2 - 0.2 ), t0 = t - w / 2, t1 = t + w / 2, gh = clamp( W.H * 0.48, 2.8, 4.4 ), top = Math.min( W.H + 1.4, gh + 6.5 ), [ lw, lh ] = fit( d.title, w * 0.9, ( top - gh ) * 0.45 );
	const F = [ W.slab( t0, t1, gh, top, 0, 2.6, C.box ), W.glass( t0 + 0.5, t1 - 0.5, gh - 0.2 ), W.sign( d.title, t, ( gh + top ) / 2, lw, lh, 2.7, C.fg ) ];
	for ( const q of [ t0 + 0.4, t1 - 0.4 ] ) { const [ x, z ] = W.at( q, 2.2 ); F.push( { t: 'bar', p: [ [ x, z, W.g - 0.3 ], [ x, z, W.g + gh ] ], s: 0.5, c: C.box, hard: true } ); }
	if ( C.fins ) for ( let q = 2; q < W.L - 2; q += 4.2 ) if ( q < t0 - 1 || q > t1 + 1 ) F.push( W.slab( q, q + 1.1, 3.6, W.H - 0.4, 0, 0.12, C.fins ) );
	if ( C.ground ) F.push( W.glass( 0.4, t0 - 0.2, 3.4 ), W.glass( t1 + 0.2, W.L - 0.4, 3.4 ) );
	const right = W.L - t1 > t0, room = Math.max( W.L - t1, t0 ); let q = 1;
	for ( const [ k, word ] of d.shops ) {

		const S = CHAINS[ k ], h = clamp( W.H * 0.17, 0.9, 1.5 ), s = k === 'maxima' && word ? 'MAXIMA ' + word : S.name, bw = wide( s, h ) + h * 0.9;
		if ( q + bw > room ) break;
		F.push( W.sign( s, right ? t1 + q + bw / 2 : t0 - q - bw / 2, W.H - h * 1.1, wide( s, h ), h, 0.35, S.loose ? WHITE : k === 'selver' ? WHITE : S.fg, k === 'selver' ? '#e3222b' : S.bg ) );
		q += bw + 1;

	}

	const l = Math.min( room - 1.5, 26 ), a = right ? t1 + 0.4 : t0 - 0.4 - l;
	if ( l > 6 && ! C.ground ) F.push( W.glass( a, a + l, Math.min( 3.2, gh - 0.3 ) ) );
	return F;

}

// the wall that looks at the street or the second car park: the name alone
function sideName( W, C, d ) {

	const s = d.chain === 'mall' ? d.title : C.name; if ( ! s || W.H < 3 ) return [];
	const [ lw, lh ] = fit( s, Math.min( W.L * 0.6, 24 ), clamp( W.H * 0.2, 0.8, 2 ) );
	return [ W.sign( s, W.L / 2, W.H - lh * 1.1, lw, lh, 0.3, C.fg, C.loose ? null : d.chain === 'selver' ? null : C.bg ) ];

}

// a lattice mast with the name to both sides, seen from far along the road (Bauhaus twice, Depo)
function mast( [ x, z, h ], C, gy, n ) {

	const g = gy( x, z ), r = [ n[ 1 ], - n[ 0 ] ], F = [], P = ( i, j, y, s = 1.7 ) => [ x + ( r[ 0 ] * i + n[ 0 ] * j ) * s, z + ( r[ 1 ] * i + n[ 1 ] * j ) * s, g + y ], S = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ], bh = 3.6, bw = wide( C.name, 2.3 ) + 2;
	for ( const [ i, j ] of S ) F.push( { t: 'bar', p: [ P( i, j, - 0.5 ), P( i, j, h ) ], s: 0.28, c: '#e9ebec', hard: true } );
	const m = Math.round( ( h - bh ) / 4.2 ), st = ( h - bh ) / m;
	for ( let k = 0; k < m; k ++ ) for ( let q = 0; q < 4; q ++ ) { const a = S[ q ], b = S[ ( q + 1 ) % 4 ]; F.push( { t: 'bar', p: [ P( ...a, k * st + ( k ? 0 : 0.4 ) ), P( ...b, ( k + 1 ) * st ) ], s: 0.14, c: '#e9ebec' } ); }
	for ( const sg of [ 1, - 1 ] ) {

		const v = [ n[ 0 ] * sg, n[ 1 ] * sg ];
		F.push( { t: 'sign', s: C.name, at: [ x, z ], n: v, y: g + h - bh / 2, w: wide( C.name, 2.3 ), h: 2.3, o: 2, fg: C.fg, weight: 800, big: 2, bg: C.bg, bw, bh } );

	}

	return F;

}

export const STORES = DATA.sites.map( s => { const C = { ...CHAINS[ s.chain ], ...LOOKS[ s.id ] }; return { ...s, store: 1, style: { wall: C.wall, band: C.band, accent: C.box, glass: '#56748c', plinth: '#7d8083', lift: 0.14 }, ramps: [], garages: [], under: [], signs: [], portals: [], frame: { u: [ 1, 0 ], v: [ 0, 1 ] },
	facade: gy => { const W = wallOf( s.front, gy ), F = C.make( W, C, s ); if ( s.side ) F.push( ...sideName( wallOf( s.side, gy ), C, s ) ); if ( s.mast ) F.push( ...mast( s.mast, C, gy, s.front.n ) ); return F; } }; } );

// a house that is a landmark of its own (Järve keskus): only its trolley shelters are kept here, hung on a crumb of a block hidden inside the house
export const LOTS = ( DATA.lots || [] ).map( s => ( { ...s, store: 1, style: { wall: '#777777', band: '#777777', accent: '#777777', glass: '#777777' }, ramps: [], garages: [], under: [], signs: [], portals: [], cut: [], blocks: [ { y: s.y, p: [ s.c, [ s.c[ 0 ] + 0.5, s.c[ 1 ] ], [ s.c[ 0 ] + 0.5, s.c[ 1 ] + 0.5 ], [ s.c[ 0 ], s.c[ 1 ] + 0.5 ] ], h: [], deck: 0, f: [ 0, 0, 0, 0 ] } ] } ) );

// is a shop board of the map (shopsigns.js) one the store's own front already carries?
export const CHAIN_NAME = /selver|coop|konsum|maxima|\blidl|\brimi\b|grossi|bauhof|k-?rauta|bauhaus|\bdepo\b|espak|decora|ehituse abc|magaziin/i;
// the trolley shelters: no parked car on them
const BAYS = DATA.sites.concat( DATA.lots || [] ).flatMap( s => ( s.bays || [] ).map( b => [ ( b[ 0 ] + b[ 4 ] ) / 2, ( b[ 1 ] + b[ 5 ] ) / 2, Math.hypot( b[ 4 ] - b[ 0 ], b[ 5 ] - b[ 1 ] ) / 2 ] ) );
export const onShelter = ( x, z ) => BAYS.some( b => Math.hypot( b[ 0 ] - x, b[ 1 ] - z ) < b[ 2 ] + 0.3 );
