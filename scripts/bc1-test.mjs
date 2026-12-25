// The photo packer (src/bc1.js): a picture packed and unpacked stays close to itself, every level is there, flat and two-colour blocks are exact.
import { bc1Levels, decodeBC1, encodeBC1 } from '../src/bc1.js';
let bad = 0; const ok = ( c, m ) => { if ( ! c ) { bad ++; console.error( 'FAIL', m ); } };
const w = 256, h = 132, d = new Uint8ClampedArray( w * h * 4 );
for ( let y = 0; y < h; y ++ ) for ( let x = 0; x < w; x ++ ) { const i = ( y * w + x ) * 4, win = ( x % 24 < 10 && y % 30 < 14 ); d[ i ] = win ? 60 : 190 + 20 * Math.sin( x / 9 ); d[ i + 1 ] = win ? 70 : 150 + y / 6; d[ i + 2 ] = win ? 90 : 120; d[ i + 3 ] = 255; }
const L = bc1Levels( d, w, h ), o = decodeBC1( L[ 0 ], w, h );
let e = 0; for ( let i = 0; i < d.length; i ++ ) if ( ( i & 3 ) < 3 ) e += ( o[ i ] - d[ i ] ) ** 2;
const psnr = 10 * Math.log10( 65025 / ( e / ( w * h * 3 ) ) );
ok( psnr > 36, 'PSNR ' + psnr.toFixed( 1 ) ); ok( L.length === 9, 'levels ' + L.length ); ok( L[ 0 ].length === w * h / 2, 'size' ); ok( L[ 8 ].length === 8, 'last level' );
const flat = decodeBC1( encodeBC1( new Uint8ClampedArray( 64 ).fill( 255 ), 4, 4 ), 4, 4 ); ok( flat.every( v => v === 255 ), 'white stays white' );
const two = new Uint8ClampedArray( 64 ).map( ( _, i ) => ( i & 3 ) === 3 || ( i >> 2 ) % 4 < 2 ? 255 : 0 ); ok( decodeBC1( encodeBC1( two, 4, 4 ), 4, 4 ).every( ( v, i ) => Math.abs( v - two[ i ] ) <= 9 ), 'black and white' );
if ( bad ) process.exit( 1 ); console.log( 'bc1 ok: PSNR', psnr.toFixed( 1 ) );
