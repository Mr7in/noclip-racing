// Every car's own instrument cluster for the cockpit view (Martin, 13 Dec 2026: "every car gets its own cluster; the
// analogue speedometer and rev counter sit in random places, find what each car's dashboard really looks like and build
// it"). Each cluster is drawn on a canvas after photographs of the real car's instruments (layout, scales, face and
// needle colours) and laid on the model's own binnacle (cockpit-data.json `dash`, cockpit.js Gauges).
//
// A cluster: { W, H canvas pixels, plate( x ) the background (optional; without it the canvas is clear outside the dials),
// dials: [ dial ], over( x ) static marks drawn after the faces, live( x, s ) what changes besides the needles }, or
// { W, H, draw( x, s ) } for a display that is drawn whole every time (the rally cars' screens).
// A dial: centre cx cy, radius r, scale min..max over the angles a0..a1 (degrees clockwise from 12 o'clock), `major` step
// with `minor` parts, numbers ( num( v ) ), `zones` [ from, to, colour, width, radius ], `val( s )` the value its needle shows.
// s: { rpm, redline, kmh, gear, thr, boost (0..1), fuel (0..1), now (Date) }.

const RAD = Math.PI / 180;
const F = '"Helvetica Neue", Arial, "Liberation Sans", sans-serif';
const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ang = ( d, v ) => d.a0 + ( d.a1 - d.a0 ) * c01( ( v - d.min ) / ( d.max - d.min ) );
const P = ( cx, cy, r, a ) => [ cx + Math.sin( a * RAD ) * r, cy - Math.cos( a * RAD ) * r ];
const arc = ( x, cx, cy, r, a0, a1 ) => x.arc( cx, cy, r, ( a0 - 90 ) * RAD, ( a1 - 90 ) * RAD, a1 < a0 );
const INK = '#ecebe4';

function face( x, d ) {

	const { cx, cy, r } = d, ink = d.ink || INK;
	if ( d.bezel ) { x.beginPath(); x.arc( cx, cy, r * ( 1 + ( d.bezelW || 0.05 ) ), 0, 7 ); x.fillStyle = d.bezel; x.fill(); }
	if ( ! d.noFace ) { x.beginPath(); x.arc( cx, cy, r, 0, 7 ); x.fillStyle = d.face || '#0a0a0b'; x.fill(); }
	x.lineCap = 'butt';
	for ( const z of d.zones || [] ) { x.beginPath(); arc( x, cx, cy, r * ( z[ 4 ] || 0.93 ), ang( d, z[ 0 ] ), ang( d, z[ 1 ] ) ); x.lineWidth = r * ( z[ 3 ] || 0.07 ); x.strokeStyle = z[ 2 ]; x.stroke(); }
	const sub = d.minor || 1, n = Math.round( ( d.max - d.min ) / d.major * sub ), to = d.tickR || 0.97;
	if ( d.ticks !== false ) for ( let i = 0; i <= n; i ++ ) {

		const v = d.min + i * d.major / sub, a = ang( d, v ), maj = i % sub === 0, mid = sub % 2 === 0 && i % ( sub / 2 ) === 0;
		if ( d.tickFrom !== undefined && v < d.tickFrom - 1e-6 ) continue;
		const l = r * ( maj ? 0.13 : mid ? 0.09 : 0.06 ), [ x0, y0 ] = P( cx, cy, r * to, a ), [ x1, y1 ] = P( cx, cy, r * to - l, a );
		x.beginPath(); x.moveTo( x0, y0 ); x.lineTo( x1, y1 ); x.lineWidth = r * ( maj ? 0.03 : 0.015 ); x.strokeStyle = ( d.tickCol && d.tickCol( v ) ) || ink; x.stroke();

	}

	if ( d.num !== false ) {

		const step = d.numStep || d.major, count = ( d.max - ( d.numFrom ?? d.min ) ) / step + 1; // many figures: smaller and further out
		x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${ d.fw || 600 } ${ r * ( d.fs || ( count > 12 ? 0.115 : count > 10 ? 0.135 : 0.17 ) ) }px ${ F }`;
		for ( let v = d.numFrom ?? d.min; v <= d.max + 1e-6; v += step ) {

			const s = d.num ? d.num( v ) : String( Math.round( v * 100 ) / 100 ); if ( s === null || s === '' ) continue;
			const [ tx, ty ] = P( cx, cy, r * ( d.numR || ( count > 10 ? 0.72 : 0.68 ) ), ang( d, v ) );
			x.fillStyle = ( d.numCol && d.numCol( v ) ) || ink; x.fillText( s, tx, ty );

		}

	}

	for ( const t of d.text || [] ) { x.font = `${ t[ 4 ] || 500 } ${ r * ( t[ 3 ] || 0.1 ) }px ${ F }`; x.fillStyle = t[ 5 ] || ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( t[ 0 ], cx + t[ 1 ] * r, cy + t[ 2 ] * r ); }

}

function hand( x, d, v ) {

	const a = ang( d, v ), { cx, cy, r } = d, [ x1, y1 ] = P( cx, cy, r * ( d.len || 0.86 ), a ), [ x0, y0 ] = P( cx, cy, - r * ( d.tail ?? 0.16 ), a );
	x.beginPath(); x.moveTo( x0, y0 ); x.lineTo( x1, y1 ); x.lineWidth = r * ( d.nw || 0.035 ); x.lineCap = 'round'; x.strokeStyle = d.needle || '#ff5a1e'; x.stroke();
	if ( d.hub !== 0 ) { x.beginPath(); x.arc( cx, cy, r * ( d.hub ?? 0.11 ), 0, 7 ); x.fillStyle = d.hubCol || '#141414'; x.fill(); }

}

// ---------- parts ----------
const kr = s => s.rpm / 1000, hr = s => s.rpm / 100;
const TEMP = 0.5; // the engine is always warm
const oilP = s => 0.35 + 0.4 * c01( s.rpm / 6000 );
const speedo = o => ( { min: 0, a0: - 130, a1: 130, major: 20, minor: 2, val: s => s.kmh, ...o } );
const tacho = o => ( { min: 0, a0: - 130, a1: 130, major: 1, minor: 2, val: kr, ...o } );
// a small gauge with two letters at its ends: fuel E..F, water C..H
const aux = ( cx, cy, r, kind, o = {} ) => ( {
	cx, cy, r, min: 0, max: 1, a0: - 55, a1: 55, major: 0.5, minor: 2, fs: 0.26, numR: 0.6, len: 0.8, nw: 0.06, hub: 0.16,
	num: v => kind === 'fuel' ? ( v === 0 ? 'E' : v === 1 ? 'F' : '' ) : kind === 'temp' ? ( v === 0 ? 'C' : v === 1 ? 'H' : '' ) : '',
	val: kind === 'fuel' ? s => s.fuel : kind === 'temp' ? () => TEMP : kind === 'boost' ? s => s.boost : kind === 'oil' ? oilP : () => 0.55, ...o } );
// a little gauge in the foot of a big dial (oil thermometer, boost, fuel), with its own pivot
const inset = ( cx, cy, r, o ) => ( { cx, cy: cy + r * 0.5, r: r * 0.36, noFace: true, a0: - 62, a1: 62, minor: 2, tickR: 0.98, fs: 0.22, numR: 0.6, len: 0.82, tail: 0, nw: 0.07, hub: 0.2, ...o } );
function rrect( x, x0, y0, w, h, r ) { x.beginPath(); x.roundRect( x0, y0, w, h, r ); }
function lcd( x, x0, y0, w, h, text, col = '#b9c4a6', ink = '#1c2417' ) {

	x.fillStyle = col; rrect( x, x0, y0, w, h, 3 ); x.fill();
	x.fillStyle = ink; x.font = `600 ${ h * 0.74 }px ${ F }`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( text, x0 + w / 2, y0 + h / 2 + 1 );

}

function lamps( x, x0, y0, cols, rows, s, cs ) { for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < cols; i ++ ) { x.fillStyle = cs[ ( i + j * cols ) % cs.length ]; rrect( x, x0 + i * s * 1.25, y0 + j * s * 1.25, s, s, s * 0.15 ); x.fill(); } }
// BMW M: three slanted stripes and the letter
function mLogo( x, cx, cy, h ) {

	const w = h * 0.3; [ '#4aa3df', '#1c3f8f', '#d22a2a' ].forEach( ( c, i ) => { x.fillStyle = c; x.beginPath(); const x0 = cx - h * 0.95 + i * w; x.moveTo( x0 + h * 0.35, cy - h / 2 ); x.lineTo( x0 + h * 0.35 + w, cy - h / 2 ); x.lineTo( x0 + w, cy + h / 2 ); x.lineTo( x0, cy + h / 2 ); x.fill(); } );
	x.fillStyle = '#e8e8e8'; x.font = `italic 800 ${ h * 1.25 }px ${ F }`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText( 'M', cx + h * 0.02, cy + h * 0.04 );

}

function clock( x, cx, cy, r, now, col = '#ff5a1e', ink = INK ) {

	const h = now.getHours() % 12 + now.getMinutes() / 60, m = now.getMinutes();
	const hd = { cx, cy, r, a0: 0, a1: 360, min: 0, max: 12, len: 0.5, tail: 0.08, nw: 0.06, needle: ink, hub: 0 };
	hand( x, hd, h ); hand( x, { ...hd, max: 60, len: 0.78, nw: 0.04, needle: col, hub: 0.09 }, m );

}

const clockFace = ( cx, cy, r, o = {} ) => ( { cx, cy, r, min: 0, max: 12, a0: 0, a1: 360, major: 1, minor: 5, numFrom: 3, numStep: 3, fs: 0.2, numR: 0.66, ...o } );
const NEEDLE = '#ff5a1e', RED = '#d8281e';

// Volvo 850: the three dark grey faces with a thin light ring, and the combination dial's pump and thermometer
function volvoFaces( x ) {

	for ( const [ cx, cy, r ] of [ [ 172, 178, 122 ], [ 512, 166, 152 ], [ 852, 178, 126 ] ] ) {

		x.beginPath(); x.arc( cx, cy, r * 1.04, 0, 7 ); x.fillStyle = '#3a3c40'; x.fill();
		x.beginPath(); x.arc( cx, cy, r, 0, 7 ); x.fillStyle = '#1e1f22'; x.fill();

	}

	x.fillStyle = INK; x.strokeStyle = INK; x.lineWidth = 2.5;
	// pump, left of the fuel arc
	x.fillRect( 98, 180, 13, 18 ); x.fillStyle = '#1e1f22'; x.fillRect( 101, 183, 7, 5 ); x.fillStyle = INK; x.fillRect( 96, 197, 17, 3 );
	x.beginPath(); x.moveTo( 111, 184 ); x.lineTo( 117, 188 ); x.lineTo( 117, 198 ); x.stroke();
	// thermometer, right of the water arc
	x.fillRect( 234, 176, 4, 16 ); x.beginPath(); x.arc( 236, 195, 5, 0, 7 ); x.fill();
	for ( let i = 0; i < 3; i ++ ) x.fillRect( 240, 178 + i * 5, 5, 2 );
	// 0 and 1 at the fuel arc's ends
	x.font = `600 15px ${ F }`; x.textAlign = 'center'; x.textBaseline = 'middle';
	x.fillText( '0', 122, 238 ); x.fillText( '1', 103, 141 );

}

// drum counter figures in black windows (`inv` last figures white with dark ink, a trip meter's tenths)
function drums( x, cx, cy, text, h, inv ) {

	const w = h * 0.72, n = text.length, x0 = cx - n * w / 2;
	x.fillStyle = '#050505'; rrect( x, x0 - 3, cy - h / 2 - 3, n * w + 6, h + 6, 2 ); x.fill();
	x.font = `600 ${ h * 0.86 }px ${ F }`; x.textAlign = 'center'; x.textBaseline = 'middle';
	for ( let i = 0; i < n; i ++ ) {

		const last = inv && i >= n - inv;
		if ( last ) { x.fillStyle = '#e6e6e0'; x.fillRect( x0 + i * w + 1, cy - h / 2, w - 2, h ); }
		x.fillStyle = last ? '#111' : '#e6e6e0'; x.fillText( text[ i ], x0 + ( i + 0.5 ) * w, cy + 1 );
		if ( i ) { x.fillStyle = '#2a2a2a'; x.fillRect( x0 + i * w - 0.5, cy - h / 2, 1, h ); }

	}

}

// ---------- the rally cars' screens ----------
// gear large, a row of shift lights, speed and revs; `o` is the look of one car's display
function screen( x, s, W, H, o ) {

	x.fillStyle = o.bg || '#050607'; x.fillRect( 0, 0, W, H );
	const r = c01( ( s.rpm / s.redline - 0.6 ) / 0.38 ), n = o.leds || 10, lit = Math.round( r * n ), top = s.rpm >= s.redline * 0.985;
	const lh = H * ( o.ledH || 0.16 ), lw = W / n;
	for ( let i = 0; i < n; i ++ ) {

		const col = top ? o.top || '#ff2a22' : o.led( i / n );
		x.fillStyle = i < lit || top ? col : '#191b1f'; x.beginPath();
		if ( o.ledBar ) x.rect( i * lw + 3, 4, lw - 6, lh * 0.7 ); else x.arc( ( i + 0.5 ) * lw, lh * 0.55, Math.min( lw, lh ) * 0.34, 0, 7 );
		x.fill();

	}

	o.body( x, s, W, H, lh );

}

const txt = ( x, t, px, py, size, col, align = 'center', w = 700 ) => { x.font = `${ w } ${ size }px ${ F }`; x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle'; x.fillText( t, px, py ); };
const cell = ( x, x0, y0, w, h, label, value, col, bg = '#11151a' ) => { x.fillStyle = bg; rrect( x, x0, y0, w, h, 4 ); x.fill(); txt( x, label, x0 + w / 2, y0 + h * 0.24, h * 0.24, '#7d8894', 'center', 600 ); txt( x, value, x0 + w / 2, y0 + h * 0.66, h * 0.5, col ); };
const kmhT = s => String( Math.round( s.kmh ) ), rpmT = s => String( Math.round( s.rpm / 10 ) * 10 );

// ---------- the electric cars' screens ----------
// speed, a power meter (throttle up, regeneration down), D / N / R and the battery; o.pixel: the N Vision 74's stepped bars
const evGear = s => s.gear === 'R' || s.gear === - 1 ? 'R' : s.gear === 'N' || s.gear === 0 ? 'N' : 'D';
function evScreen( x, s, W, H, o ) {

	x.fillStyle = o.bg; x.fillRect( 0, 0, W, H );
	const regen = s.thr < 0.02 && s.kmh > 8 ? Math.min( 1, s.kmh / 120 ) * 0.5 : 0, pw = c01( s.thr );
	if ( o.pixel ) {

		txt( x, kmhT( s ), W * 0.36, H * 0.4, H * 0.56, o.ink, 'center', 800 ); txt( x, 'km/h', W * 0.36, H * 0.74, H * 0.09, o.acc, 'center', 600 );
		const n = 20, bw = W * 0.56 / n, x0 = W * 0.08, y0 = H * 0.84, lit = Math.round( pw * n );
		for ( let i = 0; i < n; i ++ ) { x.fillStyle = i < lit ? ( i >= n - 3 ? o.hot : o.acc ) : '#101823'; x.fillRect( x0 + i * bw + 2, y0, bw - 4, H * 0.07 ); }
		txt( x, evGear( s ), W * 0.74, H * 0.36, H * 0.34, o.ink, 'center', 800 ); txt( x, o.label, W * 0.9, H * 0.16, H * 0.12, o.hot, 'center', 800 );
		const m = 10, by = H * 0.6, bh = H * 0.3 / m, on = Math.round( c01( s.fuel ) * m );
		for ( let i = 0; i < m; i ++ ) { x.fillStyle = i < on ? ( on <= 2 ? o.hot : o.acc ) : '#101823'; x.fillRect( W * 0.84, by + ( m - 1 - i ) * bh + 1, W * 0.1, bh - 3 ); }
		txt( x, Math.round( c01( s.fuel ) * 100 ) + ' %', W * 0.74, H * 0.78, H * 0.1, o.ink, 'center', 600 );
		if ( regen ) txt( x, 'CHG', W * 0.74, H * 0.6, H * 0.08, '#4fe08a', 'center', 700 );
		return;

	}

	const ring = ( cx, a ) => { x.lineCap = 'butt'; x.lineWidth = H * 0.035; x.strokeStyle = '#141c24'; x.beginPath(); arc( x, cx, H * 0.5, H * 0.4, - 135, 135 ); x.stroke(); return a; };
	const L = W * 0.2, R = W * 0.8;
	ring( L ); x.strokeStyle = o.acc; x.beginPath(); arc( x, L, H * 0.5, H * 0.4, - 135, - 135 + 270 * c01( s.kmh / 300 ) ); x.stroke();
	txt( x, kmhT( s ), L, H * 0.48, H * 0.3, o.ink, 'center', 700 ); txt( x, 'km/h', L, H * 0.7, H * 0.075, '#7d8894', 'center', 600 );
	ring( R );
	if ( regen ) { x.strokeStyle = '#4fe08a'; x.beginPath(); arc( x, R, H * 0.5, H * 0.4, - 45 - 90 * regen, - 45 ); x.stroke(); }
	else { x.strokeStyle = pw > 0.92 ? o.hot : o.acc; x.beginPath(); arc( x, R, H * 0.5, H * 0.4, - 45, - 45 + 180 * pw ); x.stroke(); }
	txt( x, regen ? 'CHG' : 'PWR', R, H * 0.36, H * 0.075, '#7d8894', 'center', 600 ); txt( x, String( Math.round( ( regen ? regen : pw ) * 100 ) ), R, H * 0.52, H * 0.24, o.ink, 'center', 700 ); txt( x, '%', R, H * 0.7, H * 0.075, '#7d8894', 'center', 600 );
	txt( x, evGear( s ), W * 0.5, H * 0.34, H * 0.3, o.ink, 'center', 800 ); txt( x, o.label, W * 0.5, H * 0.1, H * 0.1, o.acc, 'center', 800 );
	const bw = W * 0.2, bx = W * 0.5 - bw / 2, by = H * 0.66, f = c01( s.fuel );
	x.fillStyle = '#141c24'; rrect( x, bx, by, bw, H * 0.09, 5 ); x.fill(); x.fillStyle = f < 0.15 ? o.hot : '#4fe08a'; rrect( x, bx, by, Math.max( 6, bw * f ), H * 0.09, 5 ); x.fill();
	txt( x, Math.round( f * 100 ) + ' %', W * 0.5, H * 0.86, H * 0.08, o.ink, 'center', 600 );

}

export const CLUSTERS = {

	// Subaru Impreza 22B STi: white faces, the rev counter in the middle (0..10, red from 8), the speedometer on the right
	rally: {
		W: 1024, H: 400,
		bg: '#1b1c1e', rad: 60,
		dials: [
			tacho( { cx: 505, cy: 205, r: 185, max: 10, a0: - 140, a1: 125, face: '#eeefea', ink: '#16171a', needle: '#e8402a', hubCol: '#1a1a1c', fs: 0.19, numCol: v => v >= 8 ? '#d8281e' : null, tickCol: v => v >= 8 ? '#d8281e' : null,
				text: [ [ 'STi', 0, - 0.3, 0.24, 800, '#e0358a' ], [ '×1000r/min', 0, 0.42, 0.09, 500 ] ] } ),
			speedo( { cx: 845, cy: 225, r: 150, max: 280, a0: - 140, a1: 140, face: '#eeefea', ink: '#16171a', needle: '#e8402a', hubCol: '#1a1a1c', numStep: 40, fs: 0.15, text: [ [ 'km/h', 0, 0.3, 0.1, 500 ] ] } ),
			aux( 110, 235, 78, 'temp', { face: '#eeefea', ink: '#16171a', needle: '#e8402a', hubCol: '#1a1a1c' } ),
			aux( 255, 235, 78, 'fuel', { face: '#eeefea', ink: '#16171a', needle: '#e8402a', hubCol: '#1a1a1c' } ),
		],
		over( x ) { lcd( x, 800, 305, 90, 26, '022400', '#c9cdb8' ); },
	},

	// Volvo 850 T-5R (Martin's photo of a real 850 and the T-5R's own cluster, 14 Dec 2026): dark grey faces with white
	// figures, orange-red needles on big dark hub caps. Left the combination dial: fuel on its left arc (pump), the boost
	// gauge over the top ("Turbo", a red end), water on its right arc (thermometer). The speedometer in the middle, 0..260
	// km/h over 270 degrees, the trip meter and the odometer in its foot. The rev counter right, 0..7 with red from 6.
	// Under the speedometer the olive LCD strip: clock and outside temperature.
	touring: {
		W: 1024, H: 350,
		bg: '#141517', rad: 26,
		plate( x ) { volvoFaces( x ); },
		dials: [
			{ cx: 172, cy: 178, r: 122, noFace: true, min: 0, max: 1, a0: - 140, a1: - 62, major: 0.5, minor: 4, num: false, tickR: 0.95, zones: [ [ 0, 0.12, RED, 0.05, 0.9 ] ], val: s => s.fuel, needle: NEEDLE, len: 0.84, nw: 0.045, hub: 0 },
			{ cx: 172, cy: 178, r: 122, noFace: true, min: 0, max: 1, a0: - 36, a1: 40, major: 0.25, minor: 2, num: false, tickR: 0.95, zones: [ [ 0.78, 1, RED, 0.06, 0.9 ] ], text: [ [ 'Turbo', 0, - 0.38, 0.13, 500 ] ], val: s => s.boost, needle: NEEDLE, len: 0.84, nw: 0.045, hub: 0 },
			{ cx: 172, cy: 178, r: 122, noFace: true, min: 0, max: 1, a0: 140, a1: 62, major: 0.5, minor: 4, num: false, tickR: 0.95, zones: [ [ 0.86, 1, RED, 0.05, 0.9 ] ], val: () => TEMP, needle: NEEDLE, len: 0.84, nw: 0.045, hub: 0.17, hubCol: '#2c2d31' },
			speedo( { cx: 512, cy: 166, r: 152, max: 260, a0: - 135, a1: 135, minor: 2, face: '#1e1f22', fs: 0.13, numR: 0.7, needle: NEEDLE, len: 0.9, nw: 0.03, hub: 0.15, hubCol: '#2c2d31', text: [ [ 'km/h', 0, 0.47, 0.085, 500 ] ] } ),
			tacho( { cx: 852, cy: 178, r: 126, max: 7, a0: - 130, a1: 130, minor: 2, face: '#1e1f22', fs: 0.2, numR: 0.68, needle: NEEDLE, len: 0.88, nw: 0.035, hub: 0.16, hubCol: '#2c2d31', numCol: v => v >= 6 ? RED : null, zones: [ [ 6, 7, RED, 0.09, 0.92 ] ], text: [ [ '×1000 r/min', 0, 0.45, 0.075, 500 ] ] } ),
		],
		over( x ) {

			// the trip meter (last figure white) and the odometer, drum figures in black windows
			drums( x, 512, 166 + 152 * 0.3, '3106', 17, 1 );
			drums( x, 512, 166 + 152 * 0.66, '247944', 17, 0 );

		},
		live( x, s ) {

			const t = s.now || new Date(), hh = String( t.getHours() ).padStart( 2, '0' ), mm = String( t.getMinutes() ).padStart( 2, '0' );
			lcd( x, 392, 318, 240, 28, `${ hh }:${ mm }    18°C`, '#a9ad7c', '#1d2016' );

		},
	},

	// BMW M3 E30: fuel, speedometer to 260, rev counter to 8 with the oil thermometer in it, water; red needles
	coupe: {
		W: 1024, H: 370,
		bg: '#0c0c0d', rad: 40,
		plate( x ) { x.fillStyle = '#17181a'; x.fillRect( 60, 318, 904, 34 ); },
		dials: [
			aux( 95, 200, 72, 'fuel', { needle: '#e8281e', a0: - 60, a1: 60 } ),
			speedo( { cx: 345, cy: 160, r: 150, max: 260, a0: - 125, a1: 125, needle: '#e8281e', fs: 0.14, text: [ [ 'km/h', 0, - 0.36, 0.09, 500 ] ] } ),
			tacho( { cx: 680, cy: 160, r: 150, max: 8, a0: - 125, a1: 100, needle: '#e8281e', zones: [ [ 7.3, 8, RED, 0.1 ] ], text: [ [ '1/min ×1000', 0, - 0.36, 0.085, 500 ] ] } ),
			inset( 680, 160, 150, { min: 50, max: 150, major: 50, minor: 2, num: v => String( v ), val: () => 95, needle: '#e8281e' } ),
			aux( 930, 200, 72, 'temp', { needle: '#e8281e' } ),
		],
		over( x ) { mLogo( x, 520, 232, 26 ); lcd( x, 290, 205, 110, 26, '028637', '#141516', '#e2e2da' ); lamps( x, 90, 326, 4, 1, 18, [ '#2f6b3a', '#2a4c9a', '#b08a1e', '#8c2a22' ] ); lamps( x, 420, 326, 7, 1, 18, [ '#2f6b3a', '#2f6b3a', '#2f6b3a', '#2f6b3a', '#2f6b3a', '#b08a1e', '#8c2a22' ] ); lamps( x, 800, 326, 5, 1, 18, [ '#8c2a22', '#b08a1e' ] ); },
	},

	// Ford Sierra RS500 Cosworth: speedometer to 260 left, fuel and water with the warning lamps between, rev counter to 7 with
	// the little boost gauge in its corner
	sierra: {
		W: 1024, H: 350,
		bg: '#0d0d0e', rad: 18,
		dials: [
			speedo( { cx: 215, cy: 180, r: 155, max: 260, numFrom: 20, a0: - 140, a1: 140, needle: '#ff7a1e', nw: 0.045, text: [ [ 'km/h', 0, 0.55, 0.1, 500 ] ] } ),
			aux( 445, 115, 62, 'fuel', { needle: '#ff7a1e', zones: [ [ 0, 0.15, RED, 0.1, 0.9 ] ] } ),
			aux( 580, 115, 62, 'temp', { needle: '#ff7a1e', zones: [ [ 0.85, 1, RED, 0.1, 0.9 ] ] } ),
			tacho( { cx: 810, cy: 180, r: 155, max: 7, a0: - 110, a1: 140, needle: '#ff7a1e', nw: 0.045, zones: [ [ 6.5, 7, RED, 0.09 ] ], text: [ [ '×1000', 0.25, 0.5, 0.09, 500 ] ] } ),
			{ cx: 725, cy: 92, r: 50, min: 0, max: 1, a0: - 60, a1: 60, major: 0.5, minor: 2, num: false, text: [ [ 'TURBO', 0.2, - 1.15, 0.28, 600 ] ], val: s => s.boost, needle: '#ff7a1e', nw: 0.07, len: 0.8, hub: 0.18, face: '#0d0d0e' },
		],
		over( x ) { lamps( x, 430, 210, 6, 3, 22, [ '#1d1f22', '#2f6b3a', '#1d1f22', '#b08a1e', '#8c2a22', '#1d1f22', '#2a4c9a' ] ); lcd( x, 160, 232, 110, 24, '19945', '#141516', '#e2e2da' ); },
	},

	// Porsche 911 Turbo (930): five dials, the rev counter in the middle with the boost gauge in its foot, speedometer to 300
	porsche: {
		W: 1024, H: 300,
		dials: [
			{ cx: 92, cy: 165, r: 84, bezel: '#060606', min: 0, max: 1, a0: - 130, a1: - 50, major: 0.5, minor: 2, num: v => v === 0 ? '0' : v === 1 ? '1/1' : '', fs: 0.17, numR: 0.6, val: s => s.fuel, needle: NEEDLE, len: 0.78, hub: 0.12 },
			{ cx: 277, cy: 158, r: 104, bezel: '#060606', min: 0, max: 1, a0: - 130, a1: - 50, major: 0.5, minor: 2, num: v => v === 0 ? '50' : v === 1 ? '150' : '', fs: 0.14, numR: 0.6, text: [ [ '°C', - 0.3, - 0.25, 0.12 ] ], val: () => 0.45, needle: NEEDLE, len: 0.78, hub: 0 },
			{ cx: 277, cy: 158, r: 104, noFace: true, min: 0, max: 5, a0: 130, a1: 50, major: 1, minor: 1, num: v => v === 0 || v === 5 ? String( v ) : '', fs: 0.14, numR: 0.6, text: [ [ 'bar', 0.32, - 0.25, 0.12 ] ], val: s => 5 * oilP( s ), needle: NEEDLE, len: 0.78, hub: 0.12 },
			tacho( { cx: 512, cy: 150, r: 142, bezel: '#060606', max: 7, a0: - 135, a1: 105, minor: 5, needle: NEEDLE, nw: 0.05, fs: 0.2, numFrom: 1, zones: [ [ 6.8, 7, '#ff7a1e', 0.12, 0.9 ] ], text: [ [ '1/min', 0, - 0.2, 0.1, 500 ], [ '×1000', 0, - 0.08, 0.1, 500 ] ] } ),
			inset( 512, 150, 142, { min: 0, max: 1, major: 0.2, minor: 1, num: v => Math.abs( v - 0.4 ) < 0.01 ? '0,4' : Math.abs( v - 0.8 ) < 0.01 ? '0,8' : '', text: [ [ 'bar', 0, 0.62, 0.2 ] ], val: s => s.boost * 0.8, needle: NEEDLE } ),
			speedo( { cx: 747, cy: 158, r: 104, bezel: '#060606', max: 300, major: 50, minor: 5, a0: - 140, a1: 140, needle: NEEDLE, fs: 0.16, text: [ [ 'km/h', 0, 0.5, 0.11, 500 ] ] } ),
			clockFace( 932, 165, 84, { bezel: '#060606' } ),
		],
		over( x ) { lcd( x, 707, 120, 80, 20, '075085', '#141516', '#e2e2da' ); },
		live( x, s ) { clock( x, 932, 165, 84, s.now ); },
	},

	// Lancer Evo VI Tommi Mäkinen Edition: black faces with red figures, rev counter left, speedometer in the middle (JDM: 180)
	evo: {
		W: 1024, H: 340,
		bg: '#0a0a0b', rad: 70,
		dials: [
			tacho( { cx: 205, cy: 185, r: 135, max: 9, a0: - 135, a1: 100, ink: '#ff3b2e', needle: '#ff5540', zones: [ [ 7, 9, '#ff3b2e', 0.1 ] ], text: [ [ '×1000', 0.3, 0.42, 0.09, 500 ], [ 'r/min', 0.3, 0.54, 0.09, 500 ] ] } ),
			speedo( { cx: 525, cy: 172, r: 158, max: 180, a0: - 135, a1: 120, ink: '#ff3b2e', needle: '#ff5540', text: [ [ 'km/h', 0.55, 0.62, 0.09, 500 ] ] } ),
			aux( 850, 105, 66, 'temp', { ink: '#ff3b2e', needle: '#ff5540', a0: 30, a1: 140 } ),
			aux( 850, 250, 66, 'fuel', { ink: '#ff3b2e', needle: '#ff5540', a0: 140, a1: 30 } ),
		],
		over( x ) { lcd( x, 470, 215, 110, 30, '63643', '#c8b98a', '#2b2412' ); },
	},

	// Nissan 300ZX (Z32): water, speedometer with the boost gauge in its foot, rev counter to 9 with oil pressure, fuel
	zx: {
		W: 1024, H: 340,
		bg: '#0c0c0d', rad: 80,
		dials: [
			aux( 100, 190, 78, 'temp', { needle: '#ff4a22', a0: - 150, a1: - 40 } ),
			speedo( { cx: 340, cy: 165, r: 152, max: 180, a0: - 135, a1: 110, needle: '#ff4a22' } ),
			inset( 340, 165, 152, { min: 0, max: 1, major: 0.5, minor: 2, num: false, text: [ [ 'BOOST', 0, 0.62, 0.2 ] ], val: s => s.boost, needle: '#ff4a22' } ),
			tacho( { cx: 675, cy: 165, r: 152, max: 9, a0: - 135, a1: 110, needle: '#ff4a22', zones: [ [ 7, 9, RED, 0.11 ] ], text: [ [ '×1000r/min', 0, - 0.3, 0.075, 500 ] ] } ),
			inset( 675, 165, 152, { min: 0, max: 8, major: 4, minor: 2, num: false, text: [ [ 'OIL', 0, 0.62, 0.2 ] ], val: s => 8 * oilP( s ), needle: '#ff4a22' } ),
			aux( 920, 190, 78, 'fuel', { needle: '#ff4a22', a0: 150, a1: 40 } ),
		],
		over( x ) { lcd( x, 720, 300, 96, 24, '076579', '#141516', '#e2e2da' ); },
	},

	// Toyota Celica GT-Four (ST185): rev counter to 9 left, speedometer in the middle, fuel and water in the dial on the right
	celica: {
		W: 1024, H: 340,
		bg: '#0b0b0c', rad: 60,
		dials: [
			tacho( { cx: 205, cy: 180, r: 140, max: 9, a0: - 135, a1: 105, needle: '#ff6a1e', zones: [ [ 7, 9, RED, 0.11 ] ], text: [ [ '×1000r/min', 0, 0.45, 0.08, 500 ] ] } ),
			speedo( { cx: 525, cy: 172, r: 160, max: 180, a0: - 135, a1: 120, needle: '#ff6a1e', text: [ [ 'km/h', 0, 0.6, 0.09, 500 ] ] } ),
			{ cx: 845, cy: 180, r: 130, min: 0, max: 1, a0: - 125, a1: - 55, major: 0.5, minor: 2, num: v => v === 0 ? 'E' : v === 1 ? 'F' : '', fs: 0.15, numR: 0.62, val: s => s.fuel, needle: '#ff6a1e', len: 0.8, hub: 0 },
			{ cx: 845, cy: 180, r: 130, noFace: true, min: 0, max: 1, a0: 125, a1: 55, major: 0.5, minor: 2, num: v => v === 0 ? 'C' : v === 1 ? 'H' : '', fs: 0.15, numR: 0.62, val: () => TEMP, needle: '#ff6a1e', len: 0.8, hub: 0.13 },
		],
		over( x ) { lcd( x, 470, 220, 110, 28, '149633', '#141516', '#e2e2da' ); },
	},

	// Nissan Skyline GT-R (R34): black dials in a brushed plate, water, rev counter to 10 with the front torque gauge, speedometer
	// (JDM: 180), fuel
	r34: {
		W: 1024, H: 340,
		bg: '#9a9ea4', rad: 80,
		plate( x ) { const g = x.createLinearGradient( 0, 0, 0, 340 ); g.addColorStop( 0, '#9a9ea4' ); g.addColorStop( 0.5, '#b4b8bd' ); g.addColorStop( 1, '#9a9ea4' ); x.fillStyle = g; x.fillRect( 0, 0, 1024, 340 ); x.strokeStyle = 'rgba(255,255,255,0.07)'; x.lineWidth = 1; for ( let y = 4; y < 340; y += 5 ) { x.beginPath(); x.moveTo( 0, y ); x.lineTo( 1024, y ); x.stroke(); } },
		dials: [
			aux( 98, 205, 76, 'temp', { needle: '#f0281e', a0: - 150, a1: - 40 } ),
			tacho( { cx: 335, cy: 168, r: 152, max: 10, a0: - 135, a1: 110, needle: '#f0281e', zones: [ [ 8, 10, RED, 0.1 ] ], text: [ [ '×1000r/min', 0, - 0.3, 0.075, 500 ] ] } ),
			inset( 335, 168, 152, { min: 0, max: 50, major: 25, minor: 5, num: false, text: [ [ 'FRONT TORQUE', 0, 0.62, 0.2 ] ], val: s => 12 + 26 * s.thr, needle: '#f0281e' } ),
			speedo( { cx: 675, cy: 168, r: 152, max: 180, a0: - 135, a1: 110, needle: '#f0281e', text: [ [ 'km/h', 0, - 0.3, 0.08, 500 ] ] } ),
			aux( 925, 205, 76, 'fuel', { needle: '#f0281e', a0: 150, a1: 40 } ),
		],
		over( x ) { lcd( x, 620, 235, 110, 28, '34 112', '#c9cdb8' ); },
	},

	// Toyota GR Yaris Rally1: the small screen on the column: the gear in green, shift lights over it
	gryaris: {
		W: 512, H: 400,
		draw( x, s ) { screen( x, s, 512, 400, { leds: 10, ledH: 0.14, led: k => k < 0.5 ? '#34e04a' : k < 0.8 ? '#ffd23c' : '#ff2a22', body( x, s, W, H, lh ) {
			txt( x, s.gear, W / 2, lh + ( H - lh ) * 0.46, H * 0.62, '#b8f046', 'center', 800 );
			txt( x, kmhT( s ), 20, H - 34, 44, '#e9eef2', 'left' ); txt( x, 'km/h', 20, H - 76, 20, '#7d8894', 'left', 600 );
			txt( x, rpmT( s ), W - 20, H - 34, 36, '#e9eef2', 'right' ); txt( x, 'rpm', W - 20, H - 76, 20, '#7d8894', 'right', 600 );
		} } ); },
	},

	// Ferrari F40: speedometer to 360 and rev counter to 10 000, water and boost in the lower corners
	f40: {
		W: 1024, H: 430,
		plate( x ) { x.fillStyle = '#0b0b0c'; x.beginPath(); x.moveTo( 140, 0 ); x.lineTo( 884, 0 ); x.lineTo( 1024, 430 ); x.lineTo( 0, 430 ); x.fill(); },
		dials: [
			speedo( { cx: 345, cy: 170, r: 160, bezel: '#1c1c1e', max: 360, numStep: 40, numFrom: 40, a0: - 140, a1: 140, needle: '#f2efe6', nw: 0.03, fs: 0.13, text: [ [ 'km/h', 0, 0.55, 0.09, 500 ] ] } ),
			{ cx: 680, cy: 170, r: 160, bezel: '#1c1c1e', min: 0, max: 100, a0: - 140, a1: 140, major: 10, minor: 2, numFrom: 10, fs: 0.14, zones: [ [ 77.5, 100, RED, 0.1 ] ], text: [ [ 'giri/min ×100', 0, 0.55, 0.075, 500 ] ], val: hr, needle: '#f2efe6', nw: 0.03 },
			{ cx: 105, cy: 335, r: 82, bezel: '#1c1c1e', min: 40, max: 130, a0: - 120, a1: 120, major: 45, minor: 3, fs: 0.2, numR: 0.6, val: () => 88, needle: '#f2efe6', nw: 0.05, len: 0.8, hub: 0.15, text: [ [ '°C', 0, 0.5, 0.18 ] ] },
			{ cx: 920, cy: 335, r: 82, bezel: '#1c1c1e', min: 0, max: 1.5, a0: - 120, a1: 120, major: 0.5, minor: 5, fs: 0.2, numR: 0.6, val: s => s.boost * 1.1, needle: '#f2efe6', nw: 0.05, len: 0.8, hub: 0.15, text: [ [ 'bar', 0, 0.5, 0.18 ] ] },
		],
		over( x ) { lcd( x, 295, 215, 100, 24, '017731', '#141516', '#e2e2da' ); for ( const [ px, c ] of [ [ 512, '#d8281e' ], [ 430, '#1d1f22' ], [ 594, '#1d1f22' ] ] ) { x.beginPath(); x.arc( px, 385, 13, 0, 7 ); x.fillStyle = c; x.fill(); } },
	},

	// VW Golf GTI 16V (Mk2): speedometer left, rev counter right, the warning lamps and the MFA display between them
	golf2: {
		W: 1024, H: 330,
		bg: '#0b0b0c', rad: 10,
		dials: [
			speedo( { cx: 240, cy: 172, r: 150, max: 260, numFrom: 20, a0: - 140, a1: 140, needle: '#efe6c8', nw: 0.04, fs: 0.14, text: [ [ 'km/h', 0, 0.55, 0.09, 500 ] ] } ),
			{ cx: 785, cy: 172, r: 150, min: 0, max: 80, a0: - 140, a1: 100, major: 10, minor: 2, numFrom: 10, fs: 0.15, zones: [ [ 72, 80, '#ff5a1e', 0.09 ] ], text: [ [ '1/min ×100', 0, - 0.32, 0.08, 500 ] ], val: hr, needle: '#efe6c8', nw: 0.04 },
			inset( 785, 172, 150, { min: 0, max: 1, major: 0.5, minor: 2, num: false, val: s => s.fuel, needle: '#efe6c8' } ),
		],
		over( x ) { lamps( x, 452, 95, 4, 4, 24, [ '#8c2a22', '#1d1f22', '#2f6b3a', '#1d1f22', '#b08a1e', '#1d1f22', '#2a4c9a', '#1d1f22', '#1d1f22', '#8c2a22' ] ); lcd( x, 452, 40, 120, 36, '12:40', '#20241d', '#c7d6a2' ); lcd( x, 452, 240, 120, 44, '8.4', '#20241d', '#c7d6a2' ); lcd( x, 185, 225, 110, 26, '171475', '#141516', '#e2e2da' ); },
	},

	// Golf R32 Mk4: the Mk4's blue-lit pair, rev counter left to 8 with the water thermometer in its foot, speedometer right to
	// 300 with the fuel gauge, red needles, the red display between them
	golf4: {
		W: 1024, H: 330,
		bg: '#08090c', rad: 10,
		dials: [
			tacho( { cx: 240, cy: 172, r: 150, max: 8, a0: - 140, a1: 140, ink: '#7fb2ff', needle: '#f0281c', nw: 0.04, fs: 0.17, zones: [ [ 6.5, 8, '#f0281c', 0.09 ] ], text: [ [ '1/min × 1000', 0, - 0.32, 0.075, 500 ] ] } ),
			inset( 240, 172, 150, { min: 0, max: 1, major: 0.5, minor: 2, num: false, val: () => 0.5, ink: '#7fb2ff', needle: '#f0281c' } ),
			speedo( { cx: 785, cy: 172, r: 150, max: 300, numFrom: 20, numStep: 40, a0: - 140, a1: 140, ink: '#7fb2ff', needle: '#f0281c', nw: 0.04, fs: 0.13, text: [ [ 'km/h', 0, - 0.32, 0.08, 500 ] ] } ),
			inset( 785, 172, 150, { min: 0, max: 1, major: 0.5, minor: 2, num: false, val: s => s.fuel, ink: '#7fb2ff', needle: '#f0281c' } ),
		],
		over( x ) { lamps( x, 462, 60, 4, 2, 22, [ '#8c2a22', '#1d1f22', '#2f6b3a', '#1d1f22', '#b08a1e', '#1d1f22', '#2a4c9a', '#8c2a22' ] ); lcd( x, 437, 150, 150, 70, 'R32', '#1a0605', '#ff4a36' ); lcd( x, 452, 240, 120, 36, '12:40', '#1a0605', '#ff4a36' ); },
	},

	// BMW M3 E46: four dials in thin silver rings on black, red needles; the rev counter to 9 with its warning band and the oil
	// thermometer in the foot
	m3e46: {
		W: 1024, H: 340,
		bg: '#0d0d0e', rad: 90,
		dials: [
			aux( 92, 205, 74, 'fuel', { bezel: '#d4d7da', needle: '#ff3b1e' } ),
			speedo( { cx: 345, cy: 162, r: 148, bezel: '#d4d7da', bezelW: 0.04, max: 280, a0: - 130, a1: 130, needle: '#ff3b1e', fs: 0.13, text: [ [ 'km/h', 0, - 0.34, 0.085, 500 ] ] } ),
			tacho( { cx: 680, cy: 162, r: 148, bezel: '#d4d7da', bezelW: 0.04, max: 9, a0: - 130, a1: 110, needle: '#ff3b1e', zones: [ [ 7.5, 8, '#e6a21e', 0.06 ], [ 8, 9, RED, 0.06 ] ], text: [ [ '1/min ×1000', 0, - 0.34, 0.08, 500 ] ] } ),
			inset( 680, 162, 148, { min: 70, max: 150, major: 40, minor: 2, num: v => String( v ), val: () => 98, needle: '#ff3b1e' } ),
			aux( 932, 205, 74, 'temp', { bezel: '#d4d7da', needle: '#ff3b1e' } ),
		],
		over( x ) { mLogo( x, 350, 230, 22 ); lcd( x, 280, 285, 130, 28, '118204 km', '#1a0c08', '#ff6a3a' ); },
	},
	// Lancia Stratos HF: a flat black panel of round black dials with white figures and orange-red needles; speedometer and rev
	// counter in the middle, fuel and water outside
	stratos: {
		W: 1024, H: 330,
		bg: '#101011', rad: 12,
		dials: [
			aux( 110, 170, 74, 'fuel', { needle: '#ff5a1e' } ),
			tacho( { cx: 360, cy: 168, r: 142, max: 10, a0: - 135, a1: 135, needle: '#ff5a1e', zones: [ [ 7.8, 10, RED, 0.07 ] ], text: [ [ 'giri ×1000', 0, 0.5, 0.08, 500 ] ] } ),
			speedo( { cx: 676, cy: 168, r: 142, max: 280, a0: - 135, a1: 135, needle: '#ff5a1e', fs: 0.125, text: [ [ 'km/h', 0, 0.55, 0.085, 500 ] ] } ),
			aux( 916, 170, 74, 'temp', { needle: '#ff5a1e' } ),
		],
	},

	// BMW M3 E36: four dials in silver rings: fuel, speedometer to 280, rev counter to 8 with the oil thermometer, water
	// Opel Omega 3000 (A): one wide flat glass, rev counter left, speedometer right, the four small gauges outside and between
	omega: {
		W: 1024, H: 330,
		bg: '#0b0b0c', rad: 16,
		dials: [
			aux( 128, 108, 56, 'temp', { needle: '#ff5a1e' } ),
			aux( 122, 238, 56, 'fuel', { needle: '#ff5a1e' } ),
			tacho( { cx: 372, cy: 170, r: 138, max: 7, a0: - 130, a1: 130, needle: '#ff5a1e', zones: [ [ 6.4, 7, RED, 0.1 ] ], text: [ [ '1/min ×1000', 0, - 0.34, 0.08, 500 ] ] } ),
			speedo( { cx: 730, cy: 170, r: 138, max: 260, a0: - 130, a1: 130, needle: '#ff5a1e', fs: 0.13, text: [ [ 'km/h', 0, - 0.34, 0.085, 500 ] ] } ),
		],
		over( x ) { lcd( x, 665, 230, 130, 28, '204518 km', '#0b0f0b', '#c9d6c9' ); },
	},
	// Saab 900 Turbo 16S (seller's photos img-8273, img-8275): black faces with white figures and orange needles in the walnut
	// surround, speedometer left, rev counter right, the turbo gauge (no figures on the real one: here in bar) between them
	saab900: {
		W: 1024, H: 330,
		bg: '#0a0a0b', rad: 12,
		dials: [
			aux( 86, 168, 66, 'fuel', { needle: '#ff8c1a' } ),
			speedo( { cx: 310, cy: 168, r: 146, max: 240, a0: - 130, a1: 130, needle: '#ff8c1a', fs: 0.13, text: [ [ 'km/h', 0, - 0.34, 0.085, 500 ] ] } ),
			tacho( { cx: 690, cy: 168, r: 146, max: 8, a0: - 130, a1: 130, needle: '#ff8c1a', zones: [ [ 7, 8, RED, 0.1 ] ], text: [ [ 'RPM ×1000', 0, - 0.34, 0.08, 500 ] ] } ),
			aux( 930, 168, 70, 'boost', { needle: '#ff8c1a' } ),
		],
		over( x ) { lcd( x, 245, 232, 130, 30, '211480 km', '#0b0f0b', '#c9d6c9' ); },
	},
	// GMC Vandura (1983): two round pods in a flat black panel. Left the speedometer, in miles to 85 as every American car of
	// 1980..89 had it by law; right the fuel gauge with the three small gauges of the gauge package (water, oil, volts). No rev counter.
	vandura: {
		W: 1024, H: 330,
		bg: '#0a0a0b', rad: 14,
		dials: [
			{ cx: 300, cy: 165, r: 150, bezel: '#2a2b2e', bezelW: 0.05, min: 0, max: 85, a0: - 125, a1: 125, major: 10, minor: 2, fs: 0.13, numR: 0.7, text: [ [ 'MPH', 0, 0.42, 0.1, 600 ] ], val: s => Math.min( 88, s.kmh / 1.609 ), needle: '#ff6a1e', nw: 0.04 },
			{ cx: 730, cy: 165, r: 150, bezel: '#2a2b2e', bezelW: 0.05, min: 0, max: 1, a0: - 55, a1: 55, major: 0.5, num: v => v === 0 ? 'E' : v === 1 ? 'F' : '½', fs: 0.14, numR: 0.72, tickR: 0.9, text: [ [ 'FUEL', 0, - 0.3, 0.09, 600 ] ], val: s => s.fuel, needle: '#ff6a1e', len: 0.62, tail: - 0.2, nw: 0.035, hub: 0 },
			{ cx: 730, cy: 165, r: 150, noFace: true, min: 0, max: 1, a0: 215, a1: 250, major: 1, num: v => v === 0 ? 'C' : 'H', fs: 0.1, numR: 0.78, tickR: 0.92, val: () => TEMP, needle: '#ff6a1e', len: 0.6, tail: - 0.3, nw: 0.03, hub: 0 },
			{ cx: 730, cy: 165, r: 150, noFace: true, min: 0, max: 1, a0: 163, a1: 197, major: 1, num: v => v === 0 ? 'L' : 'H', fs: 0.1, numR: 0.78, tickR: 0.92, val: oilP, needle: '#ff6a1e', len: 0.6, tail: - 0.3, nw: 0.03, hub: 0 },
			{ cx: 730, cy: 165, r: 150, noFace: true, min: 0, max: 1, a0: 110, a1: 145, major: 1, num: v => v === 0 ? '−' : '+', fs: 0.1, numR: 0.78, tickR: 0.92, val: () => 0.6, needle: '#ff6a1e', len: 0.6, tail: - 0.3, nw: 0.03, hub: 0.12 },
		],
		over( x ) { lcd( x, 240, 238, 120, 26, '86412', '#141516', '#e2e2da' ); },
	},
	m3e36: {
		W: 1024, H: 340,
		bg: '#0d0d0e', rad: 90,
		dials: [
			aux( 92, 205, 74, 'fuel', { bezel: '#c9ccd0', needle: '#ff4326' } ),
			speedo( { cx: 345, cy: 165, r: 148, bezel: '#c9ccd0', bezelW: 0.04, max: 280, a0: - 130, a1: 130, needle: '#ff4326', fs: 0.13, text: [ [ 'km/h', 0, - 0.34, 0.085, 500 ] ] } ),
			tacho( { cx: 680, cy: 165, r: 148, bezel: '#c9ccd0', bezelW: 0.04, max: 8, a0: - 130, a1: 105, needle: '#ff4326', zones: [ [ 7, 8, RED, 0.1 ] ], text: [ [ '1/min ×1000', 0, - 0.34, 0.08, 500 ] ] } ),
			inset( 680, 165, 148, { min: 50, max: 150, major: 50, minor: 2, num: v => String( v ), val: () => 98, needle: '#ff4326' } ),
			aux( 932, 205, 74, 'temp', { bezel: '#c9ccd0', needle: '#ff4326' } ),
		],
		over( x ) { mLogo( x, 520, 268, 24 ); lcd( x, 280, 225, 130, 30, '256724 km', '#1a0c08', '#ff6a3a' ); },
	},

	// Mercedes 190E 2.5-16 Evo II: fuel, oil pressure and water in the left dial, the speedometer in the middle, rev counter
	// with the clock in it on the right
	evo190: {
		W: 1024, H: 340,
		bg: '#0c0c0d', rad: 12,
		dials: [
			{ cx: 180, cy: 172, r: 140, min: 0, max: 1, a0: - 60, a1: 35, major: 0.5, minor: 2, num: v => v === 0 ? '0' : v === 1 ? '1/1' : '', fs: 0.11, numR: 0.66, val: s => s.fuel, needle: '#ff7a1e', len: 0.8, hub: 0 },
			{ cx: 180, cy: 172, r: 140, noFace: true, min: 40, max: 120, a0: - 80, a1: - 150, major: 40, minor: 2, num: v => String( v ), fs: 0.11, numR: 0.66, val: () => 85, needle: '#ff7a1e', len: 0.8, hub: 0 },
			{ cx: 180, cy: 172, r: 140, noFace: true, min: 0, max: 3, a0: 150, a1: 60, major: 1, minor: 1, num: v => String( v ), fs: 0.11, numR: 0.66, text: [ [ 'bar', 0.3, 0.35, 0.09 ] ], val: s => 3 * c01( oilP( s ) + 0.25 ), needle: '#ff7a1e', len: 0.8, hub: 0.12 },
			speedo( { cx: 512, cy: 172, r: 160, max: 260, numFrom: 20, a0: - 140, a1: 140, needle: '#ff7a1e', nw: 0.045, fs: 0.14, zones: [ [ 30, 60, '#e6c21e', 0.03, 0.99 ] ], text: [ [ 'km/h', 0, 0.55, 0.09, 500 ] ] } ),
			{ cx: 842, cy: 172, r: 140, min: 0, max: 90, a0: - 140, a1: 90, major: 10, minor: 2, numFrom: 10, fs: 0.14, zones: [ [ 77, 90, RED, 0.1 ] ], text: [ [ '×100', 0, - 0.38, 0.08, 500 ], [ '1/min', 0, - 0.27, 0.08, 500 ] ], val: hr, needle: '#ff7a1e', nw: 0.045 },
		],
		over( x ) { lcd( x, 462, 222, 100, 24, '054424', '#141516', '#e2e2da' ); },
		live( x, s ) { clock( x, 842, 255, 40, s.now, '#ff7a1e' ); },
	},

	// Audi RS2 Avant: white faces, red needles; water, rev counter to 8, the lamp block, speedometer to 300, fuel
	rs2: {
		W: 1024, H: 340,
		bg: '#0d0d0e', rad: 40,
		dials: [
			aux( 88, 230, 70, 'temp', { face: '#f0f0ea', ink: '#15161a', needle: '#e0281e', hubCol: '#1a1a1c' } ),
			{ cx: 315, cy: 172, r: 148, min: 0, max: 80, a0: - 135, a1: 120, major: 10, minor: 2, numFrom: 10, face: '#f0f0ea', ink: '#15161a', fs: 0.15, numCol: v => v >= 70 ? '#d8281e' : null, zones: [ [ 70, 80, RED, 0.04, 0.985 ] ], text: [ [ '1/min × 100', 0, - 0.32, 0.08, 500 ] ], val: hr, needle: '#e0281e', hubCol: '#1a1a1c' },
			speedo( { cx: 715, cy: 172, r: 148, max: 300, numStep: 40, a0: - 135, a1: 135, face: '#f0f0ea', ink: '#15161a', fs: 0.14, text: [ [ 'km/h', 0, 0.55, 0.09, 500 ] ], needle: '#e0281e', hubCol: '#1a1a1c' } ),
			aux( 940, 230, 70, 'fuel', { face: '#f0f0ea', ink: '#15161a', needle: '#e0281e', hubCol: '#1a1a1c' } ),
		],
		over( x ) { lamps( x, 478, 70, 2, 5, 28, [ '#8c2a22', '#1d1f22', '#1d1f22', '#b08a1e', '#2f6b3a', '#1d1f22', '#8c2a22', '#1d1f22' ] ); lcd( x, 270, 232, 90, 28, '12:40', '#20241d', '#c7d6a2' ); lcd( x, 665, 228, 100, 24, '084663', '#141516', '#e2e2da' ); },
	},

	// BMW M5 E39: chrome rings, speedometer to 300, rev counter to 8 with the warm-up lights and the oil thermometer
	m5e39: {
		W: 1024, H: 350,
		bg: '#0d0d0e', rad: 90,
		dials: [
			aux( 90, 190, 72, 'fuel', { bezel: '#d4d7da', face: '#2a2c30', needle: '#ff4a22' } ),
			speedo( { cx: 345, cy: 158, r: 146, bezel: '#d4d7da', bezelW: 0.04, face: '#2a2c30', max: 300, a0: - 135, a1: 135, needle: '#ff4a22', fs: 0.125 } ),
			tacho( { cx: 680, cy: 158, r: 146, bezel: '#d4d7da', bezelW: 0.04, face: '#2a2c30', max: 8, a0: - 135, a1: 105, needle: '#ff4a22', zones: [ [ 6.5, 7, '#e6c21e', 0.05, 0.985 ], [ 7, 8, RED, 0.05, 0.985 ] ], text: [ [ '1/min', 0, - 0.38, 0.08, 500 ], [ '×1000', 0, - 0.27, 0.08, 500 ] ] } ),
			inset( 680, 158, 146, { min: 70, max: 150, major: 40, minor: 2, num: v => String( v ), val: () => 100, needle: '#ff4a22' } ),
			aux( 934, 190, 72, 'temp', { bezel: '#d4d7da', face: '#2a2c30', needle: '#ff4a22' } ),
		],
		over( x ) { mLogo( x, 350, 228, 22 ); x.fillStyle = '#1a0c08'; rrect( x, 250, 312, 524, 32, 4 ); x.fill(); txt( x, '061628 km   000.0   +21.5 °C', 512, 329, 22, '#ff6a3a', 'center', 600 ); },
	},

	// Toyota Supra (A80, left-hand drive): the big rev counter in the middle, speedometer to 300 right, fuel and water left
	supra: {
		W: 1024, H: 380,
		bg: '#0b0b0c', rad: 70,
		dials: [
			{ cx: 195, cy: 215, r: 150, bezel: '#0c0c0d', min: 0, max: 1, a0: - 40, a1: 40, major: 0.5, minor: 2, num: v => v === 0 ? 'E' : v === 1 ? 'F' : '', fs: 0.13, numR: 0.64, val: s => s.fuel, needle: '#ff6a2a', len: 0.8, hub: 0 },
			{ cx: 195, cy: 215, r: 150, noFace: true, min: 0, max: 1, a0: 140, a1: 220, major: 0.5, minor: 2, num: v => v === 0 ? 'C' : v === 1 ? 'H' : '', fs: 0.13, numR: 0.64, val: () => TEMP, needle: '#ff6a2a', len: 0.8, hub: 0.12 },
			speedo( { cx: 830, cy: 215, r: 150, bezel: '#0c0c0d', max: 300, numStep: 40, a0: - 135, a1: 135, needle: '#ff6a2a', fs: 0.14, text: [ [ 'km/h', 0, 0.55, 0.09, 500 ] ] } ),
			tacho( { cx: 512, cy: 178, r: 172, bezel: '#0c0c0d', max: 8, a0: - 135, a1: 110, needle: '#ff6a2a', nw: 0.04, fs: 0.19, zones: [ [ 6.8, 8, RED, 0.1 ] ], text: [ [ '×1000r/min', 0, 0.42, 0.075, 500 ] ] } ),
		],
		over( x ) { lcd( x, 780, 265, 100, 24, '098 214', '#141516', '#e2e2da' ); },
	},

	// Lancia Delta HF Integrale: yellow figures and needles on black dials in a grey panel
	delta: {
		W: 1024, H: 340,
		bg: '#7f8388', rad: 14,
		dials: [
			speedo( { cx: 235, cy: 170, r: 150, max: 240, a0: - 140, a1: 140, ink: '#f2c81e', needle: '#f2c81e', hubCol: '#1a1a1c', fs: 0.14, text: [ [ 'km/h', 0, 0.55, 0.09, 500 ] ] } ),
			tacho( { cx: 790, cy: 170, r: 150, max: 8, a0: - 135, a1: 120, ink: '#f2c81e', needle: '#f2c81e', hubCol: '#1a1a1c', zones: [ [ 6.5, 8, RED, 0.08 ] ], text: [ [ 'giri ×1000', 0, 0.5, 0.08, 500 ] ] } ),
			aux( 512, 92, 70, 'boost', { ink: '#f2c81e', needle: '#f2c81e', hubCol: '#1a1a1c', text: [ [ 'bar', 0, 0.5, 0.2 ] ] } ),
			aux( 445, 245, 62, 'fuel', { ink: '#f2c81e', needle: '#f2c81e', hubCol: '#1a1a1c' } ),
			aux( 580, 245, 62, 'temp', { ink: '#f2c81e', needle: '#f2c81e', hubCol: '#1a1a1c' } ),
		],
		over( x ) { lcd( x, 185, 110, 100, 24, '085110', '#e9e9e2', '#17181a' ); },
	},

	// Audi Sport Quattro S1 E2: a black panel of round works gauges, the big rev counter in front of the driver, boost beside it
	quattro: {
		W: 1024, H: 320,
		bg: '#121314', rad: 10,
		plate( x ) { for ( const [ px, py ] of [ [ 18, 18 ], [ 1006, 18 ], [ 18, 302 ], [ 1006, 302 ] ] ) { x.beginPath(); x.arc( px, py, 6, 0, 7 ); x.fillStyle = '#5a5d62'; x.fill(); } },
		dials: [
			{ cx: 115, cy: 165, r: 88, bezel: '#2c2e31', min: 0, max: 10, a0: - 130, a1: 130, major: 2, minor: 2, fs: 0.2, numR: 0.62, text: [ [ 'ÖL bar', 0, 0.5, 0.16 ] ], val: s => 10 * oilP( s ), needle: '#f2efe6', nw: 0.05, len: 0.8, hub: 0.14 },
			tacho( { cx: 380, cy: 160, r: 145, bezel: '#2c2e31', max: 10, a0: - 135, a1: 135, needle: '#ff5a1e', nw: 0.045, fs: 0.18, zones: [ [ 8.2, 10, RED, 0.08 ] ], text: [ [ 'U/min ×1000', 0, 0.5, 0.08, 500 ] ] } ),
			{ cx: 665, cy: 160, r: 112, bezel: '#2c2e31', min: 0, max: 3, a0: - 130, a1: 130, major: 0.5, minor: 5, num: v => Number.isInteger( v ) ? String( v ) : v === 1.5 || v === 2.5 || v === 0.5 ? String( v ) : '', fs: 0.16, numR: 0.64, text: [ [ 'LADEDRUCK bar', 0, 0.5, 0.09 ] ], val: s => 0.6 + s.boost * 2, needle: '#f2efe6', nw: 0.045, len: 0.82, hub: 0.12 },
			{ cx: 900, cy: 165, r: 88, bezel: '#2c2e31', min: 40, max: 120, a0: - 130, a1: 130, major: 20, minor: 2, fs: 0.2, numR: 0.62, text: [ [ 'WASSER °C', 0, 0.5, 0.14 ] ], val: () => 88, needle: '#f2efe6', nw: 0.05, len: 0.8, hub: 0.14 },
		],
	},

	// Peugeot 205 T16 Pikes Peak: the rev counter and a white-faced boost gauge side by side in the alloy panel
	pikes: {
		W: 1024, H: 420,
		dials: [
			tacho( { cx: 255, cy: 210, r: 200, bezel: '#b9bcc0', bezelW: 0.06, max: 10, a0: - 135, a1: 135, needle: '#ff5a1e', nw: 0.045, fs: 0.18, zones: [ [ 8, 10, RED, 0.08 ] ], text: [ [ 'tr/min ×1000', 0, 0.5, 0.08, 500 ] ] } ),
			{ cx: 760, cy: 210, r: 200, bezel: '#b9bcc0', bezelW: 0.06, face: '#eeeee8', ink: '#15161a', min: 0, max: 3, a0: - 135, a1: 135, major: 0.5, minor: 5, fs: 0.16, numR: 0.66, text: [ [ 'bar', 0, 0.5, 0.11, 600 ] ], val: s => 0.8 + s.boost * 1.8, needle: '#e0281e', nw: 0.04, hubCol: '#1a1a1c' },
		],
	},

	// Plymouth Hemi 'Cuda (Rallye dash): 150 mph speedometer, 8000 rpm rev counter, the four small gauges, the clock
	cuda: {
		W: 1024, H: 250,
		dials: [
			{ cx: 120, cy: 125, r: 108, bezel: '#d9dbdd', bezelW: 0.07, min: 0, max: 150, a0: - 135, a1: 135, major: 10, minor: 2, fs: 0.13, numR: 0.7, text: [ [ 'MPH', 0, 0.5, 0.11, 600 ] ], val: s => s.kmh / 1.609, needle: '#ff5a1e', nw: 0.045 },
			tacho( { cx: 380, cy: 125, r: 108, bezel: '#d9dbdd', bezelW: 0.07, max: 8, a0: - 135, a1: 135, needle: '#ff5a1e', nw: 0.045, fs: 0.2, numFrom: 1, numCol: v => v >= 7 ? '#e0281e' : v >= 5 ? '#e6c21e' : null, tickCol: v => v >= 6.5 ? '#e0281e' : v >= 5 ? '#e6c21e' : null, text: [ [ 'RPM ×1000', 0, 0.5, 0.1, 600 ] ] } ),
			{ cx: 645, cy: 125, r: 108, bezel: '#d9dbdd', bezelW: 0.07, min: 0, max: 1, a0: - 62, a1: - 28, major: 1, num: v => v === 0 ? 'E' : 'F', fs: 0.15, numR: 0.76, tickR: 0.9, val: s => s.fuel, needle: '#ff5a1e', len: 0.6, tail: - 0.25, nw: 0.035, hub: 0 },
			{ cx: 645, cy: 125, r: 108, noFace: true, min: 0, max: 1, a0: 28, a1: 62, major: 1, num: v => v === 0 ? 'C' : 'H', fs: 0.15, numR: 0.76, tickR: 0.9, val: () => TEMP, needle: '#ff5a1e', len: 0.6, tail: - 0.25, nw: 0.035, hub: 0 },
			{ cx: 645, cy: 125, r: 108, noFace: true, min: 0, max: 1, a0: 242, a1: 208, major: 1, num: v => v === 0 ? 'L' : 'H', fs: 0.15, numR: 0.76, tickR: 0.9, val: oilP, needle: '#ff5a1e', len: 0.6, tail: - 0.25, nw: 0.035, hub: 0 },
			{ cx: 645, cy: 125, r: 108, noFace: true, min: 0, max: 1, a0: 152, a1: 118, major: 1, num: v => v === 0 ? 'D' : 'C', fs: 0.15, numR: 0.76, tickR: 0.9, val: () => 0.6, needle: '#ff5a1e', len: 0.6, tail: - 0.25, nw: 0.035, hub: 0.14 },
			clockFace( 905, 125, 108, { bezel: '#d9dbdd', bezelW: 0.07, numFrom: 1, numStep: 1, fs: 0.15, numR: 0.72 } ),
		],
		over( x ) { lcd( x, 78, 162, 84, 22, '77573', '#141516', '#e2e2da' ); },
		live( x, s ) { clock( x, 905, 125, 108, s.now ); },
	},

	// Ford Fiesta WRC (2017): the display on the column: shift lights, the gear, speed, revs and two temperatures
	fiesta: {
		W: 640, H: 520,
		draw( x, s ) { screen( x, s, 640, 520, { leds: 12, ledH: 0.13, led: k => k < 0.4 ? '#34e04a' : k < 0.75 ? '#ffd23c' : '#3b7bff', top: '#3b7bff', body( x, s, W, H, lh ) {
			x.fillStyle = '#0b2a52'; x.fillRect( 0, lh, W, 8 );
			txt( x, s.gear, W / 2, lh + ( H - lh ) * 0.4, H * 0.5, '#ffffff', 'center', 800 );
			cell( x, 16, lh + 24, 170, 120, 'km/h', kmhT( s ), '#e9eef2' ); cell( x, W - 186, lh + 24, 170, 120, 'rpm', rpmT( s ), '#e9eef2' );
			cell( x, 16, H - 136, 190, 120, 'WATER °C', '88', '#7fd6ff' ); cell( x, 225, H - 136, 190, 120, 'OIL bar', ( 2 + 3 * oilP( s ) ).toFixed( 1 ), '#7fd6ff' ); cell( x, 434, H - 136, 190, 120, 'BOOST', ( 1 + s.boost * 1.5 ).toFixed( 2 ), '#7fd6ff' );
		} } ); },
	},

	// Škoda Fabia RS Rally2: the wide colour screen on the dash: coloured value rows left, the gear in its box right
	fabia: {
		W: 768, H: 330,
		draw( x, s ) { screen( x, s, 768, 330, { leds: 14, ledH: 0.13, ledBar: true, led: k => k < 0.45 ? '#34e04a' : k < 0.8 ? '#ffb02e' : '#ff2a22', body( x, s, W, H, lh ) {
			const rows = [ [ 'SPEED', kmhT( s ) + ' km/h', '#2fbf5a' ], [ 'RPM', rpmT( s ), '#ff9a2a' ], [ 'WATER', '88 °C', '#3b9bff' ], [ 'OIL', ( 2 + 3 * oilP( s ) ).toFixed( 1 ) + ' bar', '#b06bff' ] ], rh = ( H - lh - 16 ) / 4;
			rows.forEach( ( [ l, v, c ], i ) => { const y = lh + 8 + i * rh; x.fillStyle = c; rrect( x, 12, y + 3, 150, rh - 6, 4 ); x.fill(); txt( x, l, 87, y + rh / 2, rh * 0.42, '#06080a' ); x.fillStyle = '#11151a'; rrect( x, 170, y + 3, 300, rh - 6, 4 ); x.fill(); txt( x, v, 455, y + rh / 2, rh * 0.52, '#e9eef2', 'right' ); } );
			x.fillStyle = '#e9eef2'; rrect( x, 500, lh + 12, 256, H - lh - 24, 10 ); x.fill(); txt( x, s.gear, 628, lh + 12 + ( H - lh - 24 ) / 2 + 6, ( H - lh ) * 0.72, '#06080a', 'center', 800 );
		} } ); },
	},

	// Hyundai i20 N Rally1: the display behind the wheel: the gear in an amber box, value cells either side, amber lights
	i20: {
		W: 768, H: 400,
		draw( x, s ) { screen( x, s, 768, 400, { leds: 12, ledH: 0.13, led: k => k < 0.7 ? '#ff9a1e' : '#ff2a22', body( x, s, W, H, lh ) {
			x.fillStyle = '#ffa51e'; rrect( x, W / 2 - 110, lh + 14, 220, H - lh - 28, 10 ); x.fill(); txt( x, s.gear, W / 2, lh + 14 + ( H - lh - 28 ) / 2 + 8, ( H - lh ) * 0.7, '#0a0a0b', 'center', 800 );
			const ch = ( H - lh - 44 ) / 3;
			[ [ 'km/h', kmhT( s ) ], [ 'WATER', '88' ], [ 'OIL P', ( 2 + 3 * oilP( s ) ).toFixed( 1 ) ] ].forEach( ( [ l, v ], i ) => cell( x, 14, lh + 14 + i * ( ch + 8 ), 240, ch, l, v, '#e9eef2' ) );
			[ [ 'rpm', rpmT( s ) ], [ 'BOOST', ( 1 + s.boost * 1.5 ).toFixed( 2 ) ], [ 'FUEL', Math.round( s.fuel * 100 ) + ' %' ] ].forEach( ( [ l, v ], i ) => cell( x, W - 254, lh + 14 + i * ( ch + 8 ), 240, ch, l, v, '#e9eef2' ) );
		} } ); },
	},

	// ---- Hyundai's electric N cars (19 Dec 2026): no rev counter and no shift lights, the cars' own screens ----
	// Ioniq 5 N: the wide screen's N view, two rings in Performance Blue: speed on the left, power on the right (PWR up to
	// the red N Grin Boost end, CHG while it regenerates), the drive mode and the battery between them
	ioniq5n: {
		W: 1024, H: 360,
		draw( x, s ) { evScreen( x, s, 1024, 360, { ink: '#eaf2f8', acc: '#9cc4e0', hot: '#ff3b30', bg: '#04070a', label: 'N' } ); },
	},
	// N Vision 74: the concept's retro display, pale blue pixels on black: the speed in big square figures, a stepped
	// power bar under it, the battery beside it
	nvision74: {
		W: 900, H: 330,
		draw( x, s ) { evScreen( x, s, 900, 330, { ink: '#cfe6ff', acc: '#7fb6ff', hot: '#ff5a3c', bg: '#02050a', label: '74', pixel: true } ); },
	},

};

// the canvas of a cluster: the static face is drawn once, each update lays it down and draws what moves
export function makeCluster( id, aspect = 0, doc = document ) {

	const c = CLUSTERS[ id ]; if ( ! c ) return null;
	// a cluster with a plate grows to the height of the binnacle's opening (`aspect` = its width over its height): the plate
	// fills it and the dials stay in the middle
	const H = c.bg && aspect ? Math.max( c.H, Math.round( c.W / aspect ) ) : c.H, oy = ( H - c.H ) / 2;
	const canvas = doc.createElement( 'canvas' ); canvas.width = c.W; canvas.height = H;
	const x = canvas.getContext( '2d' );
	let base = null;
	if ( ! c.draw ) {

		base = doc.createElement( 'canvas' ); base.width = c.W; base.height = H;
		const b = base.getContext( '2d' );
		if ( c.bg ) { b.fillStyle = c.bg; rrect( b, 0, 0, c.W, H, c.rad || 0 ); b.fill(); }
		b.translate( 0, oy );
		if ( c.plate ) c.plate( b );
		for ( const d of c.dials ) face( b, d );
		if ( c.over ) c.over( b );

	}

	return {
		canvas, W: c.W, H,
		draw( s ) {

			if ( c.draw ) { c.draw( x, s ); return; }
			x.setTransform( 1, 0, 0, 1, 0, 0 ); x.clearRect( 0, 0, c.W, H ); x.drawImage( base, 0, 0 );
			x.translate( 0, oy );
			if ( c.live ) c.live( x, s );
			for ( const d of c.dials ) if ( d.val ) hand( x, d, d.val( s ) );

		},
	};

}
