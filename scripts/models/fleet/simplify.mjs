// simplify.mjs shell.f32 weld-tolerance targets...: meshoptimizer on a soup of floats, one .sN file a target
import fs from 'fs'; import { MeshoptSimplifier as S } from 'meshoptimizer'; await S.ready;
const [ , , f, tol, ...T ] = process.argv, a = new Float32Array( fs.readFileSync( f ).buffer.slice( 0 ) ), n = a.length / 3, m = new Map(), idx = new Uint32Array( n ), P = [];
for ( let i = 0; i < n; i ++ ) { const k = [ 0, 1, 2 ].map( j => Math.round( a[ i * 3 + j ] / tol ) ).join(); let v = m.get( k ); if ( v === undefined ) { v = P.length / 3; m.set( k, v ); P.push( a[ i * 3 ], a[ i * 3 + 1 ], a[ i * 3 + 2 ] ); } idx[ i ] = v; }
const I = []; for ( let i = 0; i < n; i += 3 ) if ( idx[ i ] !== idx[ i + 1 ] && idx[ i + 1 ] !== idx[ i + 2 ] && idx[ i ] !== idx[ i + 2 ] ) I.push( idx[ i ], idx[ i + 1 ], idx[ i + 2 ] );
const V = new Float32Array( P ); console.log( n / 3, '->', I.length / 3, V.length / 3 );
for ( const t of T ) { const [ r, e ] = S.simplify( new Uint32Array( I ), V, 3, t * 3, 1, [ 'Prune', 'Permissive' ] ); console.log( t, r.length / 3, e * S.getScale( V, 3 ) ); const o = new Float32Array( r.length * 3 ); r.forEach( ( v, i ) => o.set( V.subarray( v * 3, v * 3 + 3 ), i * 3 ) ); fs.writeFileSync( f.replace( '.f32', '.s' + t ), Buffer.from( o.buffer ) ); }
