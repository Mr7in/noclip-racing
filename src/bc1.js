// BC1 (DXT1) blocks from RGBA pixels, with the mip levels (25 Dec 2026). Runs in src/bc1-worker.js; no DOM, so node can test it.
// Why: a photo page of the houses is 2048 px wide, 11..22 MB on the graphics card as plain RGBA; as BC1 an eighth of that.
// A block of 4 x 4 pixels: two end colours in 5:6:5 along the block's main axis, refined once by least squares, two bits a pixel.

const LIN = new Float32Array( 256 ), SRGB = new Uint8Array( 4096 );
for ( let i = 0; i < 256; i ++ ) { const c = i / 255; LIN[ i ] = c <= 0.04045 ? c / 12.92 : Math.pow( ( c + 0.055 ) / 1.055, 2.4 ); }
for ( let i = 0; i < 4096; i ++ ) { const c = i / 4095; SRGB[ i ] = Math.round( 255 * ( c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow( c, 1 / 2.4 ) - 0.055 ) ); }

// half the size, averaged in linear light as the graphics card's own mip maps of an sRGB texture are
export function halve( s, w, h ) {

	const W = Math.max( 1, w >> 1 ), H = Math.max( 1, h >> 1 ), d = new Uint8ClampedArray( W * H * 4 ), dx = w > 1 ? 4 : 0, dy = h > 1 ? w * 4 : 0;
	for ( let y = 0, o = 0; y < H; y ++ ) for ( let x = 0, i = Math.min( y * 2, h - 1 ) * w * 4; x < W; x ++, i += 8, o += 4 ) {

		for ( let c = 0; c < 3; c ++ ) d[ o + c ] = SRGB[ ( ( LIN[ s[ i + c ] ] + LIN[ s[ i + c + dx ] ] + LIN[ s[ i + c + dy ] ] + LIN[ s[ i + c + dx + dy ] ] ) * 1023.75 + 0.5 ) | 0 ];
		d[ o + 3 ] = 255;

	}

	return { d, w: W, h: H };

}

const B = new Float32Array( 48 ), clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
const q565 = ( r, g, b ) => ( ( clamp( r ) * 31 / 255 + 0.5 ) | 0 ) << 11 | ( ( clamp( g ) * 63 / 255 + 0.5 ) | 0 ) << 5 | ( ( clamp( b ) * 31 / 255 + 0.5 ) | 0 );
let IDX = 0; // the block's indices as pick() left them (step 0..3 from the first end to the second, 2 bits a pixel)
function pick( c0, c1 ) { // which of the four colours each pixel is nearest to; returns the squared error

	const r0 = ( c0 >> 11 ) * 255 / 31, g0 = ( c0 >> 5 & 63 ) * 255 / 63, b0 = ( c0 & 31 ) * 255 / 31;
	const dr = ( c1 >> 11 ) * 255 / 31 - r0, dg = ( c1 >> 5 & 63 ) * 255 / 63 - g0, db = ( c1 & 31 ) * 255 / 31 - b0, l = dr * dr + dg * dg + db * db, k = l ? 3 / l : 0;
	let e = 0; IDX = 0;
	for ( let i = 0, p = 0; i < 16; i ++, p += 3 ) {

		const r = B[ p ] - r0, g = B[ p + 1 ] - g0, b = B[ p + 2 ] - b0;
		let s = ( ( r * dr + g * dg + b * db ) * k + 0.5 ) | 0; if ( s < 0 ) s = 0; else if ( s > 3 ) s = 3;
		const f = s / 3, x = r - dr * f, y = g - dg * f, z = b - db * f;
		e += x * x + y * y + z * z; IDX |= s << i * 2;

	}

	return e;

}

export function encodeBC1( s, w, h ) {

	const bw = Math.max( 1, ( w + 3 ) >> 2 ), bh = Math.max( 1, ( h + 3 ) >> 2 ), out = new Uint8Array( bw * bh * 8 ), O = new DataView( out.buffer );
	for ( let by = 0, o = 0; by < bh; by ++ ) for ( let bx = 0; bx < bw; bx ++, o += 8 ) {

		let mr = 0, mg = 0, mb = 0;
		for ( let y = 0, p = 0; y < 4; y ++ ) { const row = Math.min( h - 1, by * 4 + y ) * w; for ( let x = 0; x < 4; x ++, p += 3 ) { const i = ( row + Math.min( w - 1, bx * 4 + x ) ) * 4; mr += B[ p ] = s[ i ]; mg += B[ p + 1 ] = s[ i + 1 ]; mb += B[ p + 2 ] = s[ i + 2 ]; } }
		mr /= 16; mg /= 16; mb /= 16;
		let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0;
		for ( let p = 0; p < 48; p += 3 ) { const r = B[ p ] - mr, g = B[ p + 1 ] - mg, b = B[ p + 2 ] - mb; rr += r * r; rg += r * g; rb += r * b; gg += g * g; gb += g * b; bb += b * b; }
		// the main axis: four steps of the power method from the channel spreads
		let ax = rr, ay = rg, az = rb; if ( gg > rr && gg >= bb ) { ax = rg; ay = gg; az = gb; } else if ( bb > rr ) { ax = rb; ay = gb; az = bb; }
		for ( let k = 0; k < 4; k ++ ) { const x = rr * ax + rg * ay + rb * az, y = rg * ax + gg * ay + gb * az, z = rb * ax + gb * ay + bb * az, m = Math.max( Math.abs( x ), Math.abs( y ), Math.abs( z ) ) || 1; ax = x / m; ay = y / m; az = z / m; }
		const al = Math.hypot( ax, ay, az ) || 1; ax /= al; ay /= al; az /= al;
		let lo = 1e9, hi = - 1e9;
		for ( let p = 0; p < 48; p += 3 ) { const t = ( B[ p ] - mr ) * ax + ( B[ p + 1 ] - mg ) * ay + ( B[ p + 2 ] - mb ) * az; if ( t < lo ) lo = t; if ( t > hi ) hi = t; }
		const ins = ( hi - lo ) / 32; lo += ins; hi -= ins;
		let c0 = q565( mr + ax * hi, mg + ay * hi, mb + az * hi ), c1 = q565( mr + ax * lo, mg + ay * lo, mb + az * lo ), e = pick( c0, c1 ), ix = IDX;
		if ( e > 24 && c0 !== c1 ) { // the ends that fit these indices best

			let a = 0, bq = 0, c = 0, x0 = 0, x1 = 0, x2 = 0, y0 = 0, y1 = 0, y2 = 0;
			for ( let i = 0, p = 0; i < 16; i ++, p += 3 ) { const f = ( ix >>> i * 2 & 3 ) / 3, g = 1 - f; a += g * g; bq += f * g; c += f * f; x0 += g * B[ p ]; x1 += g * B[ p + 1 ]; x2 += g * B[ p + 2 ]; y0 += f * B[ p ]; y1 += f * B[ p + 1 ]; y2 += f * B[ p + 2 ]; }
			const det = a * c - bq * bq;
			if ( det > 1e-3 ) {

				const n0 = q565( ( x0 * c - y0 * bq ) / det, ( x1 * c - y1 * bq ) / det, ( x2 * c - y2 * bq ) / det ), n1 = q565( ( y0 * a - x0 * bq ) / det, ( y1 * a - x1 * bq ) / det, ( y2 * a - x2 * bq ) / det );
				if ( pick( n0, n1 ) < e ) { c0 = n0; c1 = n1; ix = IDX; }

			}

		}

		// c0 > c1 means four colours, in the order c0, c1, 2/3 c0, 1/3 c0; equal ends: every pixel the first
		if ( c0 < c1 ) { const t = c0; c0 = c1; c1 = t; ix = ~ ix; }
		let bits = 0;
		if ( c0 !== c1 ) for ( let i = 0; i < 32; i += 2 ) { const k = ix >>> i & 3; bits |= ( k === 0 ? 0 : k === 3 ? 1 : k + 1 ) << i; }
		O.setUint16( o, c0, true ); O.setUint16( o + 2, c1, true ); O.setUint32( o + 4, bits >>> 0, true );

	}

	return out;

}

// every level of a picture, the largest first
export function bc1Levels( d, w, h ) {

	const levels = [];
	for ( ;; ) { levels.push( encodeBC1( d, w, h ) ); if ( w === 1 && h === 1 ) return levels; ( { d, w, h } = halve( d, w, h ) ); }

}

// back to pixels, for the test
export function decodeBC1( b, w, h ) {

	const o = new Uint8ClampedArray( w * h * 4 ), V = new DataView( b.buffer, b.byteOffset ), bw = ( w + 3 ) >> 2, up = c => [ ( c >> 11 ) * 255 / 31, ( c >> 5 & 63 ) * 255 / 63, ( c & 31 ) * 255 / 31 ];
	for ( let y = 0; y < h; y ++ ) for ( let x = 0; x < w; x ++ ) {

		const q = ( ( y >> 2 ) * bw + ( x >> 2 ) ) * 8, a = V.getUint16( q, true ), c = V.getUint16( q + 2, true ), k = V.getUint32( q + 4, true ) >>> ( ( y & 3 ) * 4 + ( x & 3 ) ) * 2 & 3, A = up( a ), C = up( c );
		const f = k === 0 ? 0 : k === 1 ? 1 : a > c ? ( k - 1 ) / 3 : 0.5, i = ( y * w + x ) * 4;
		for ( let j = 0; j < 3; j ++ ) o[ i + j ] = A[ j ] + ( C[ j ] - A[ j ] ) * f;
		o[ i + 3 ] = 255;

	}

	return o;

}
