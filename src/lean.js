// The same results as three.js and plain code, without the garbage (22 Dec 2026). A garbage collection holds the frame for 19..31 ms, and the drive made
// 40 MB a second. three's computeVertexNormals and PlaneGeometry box every number they touch; a chunk key was a new string at every height lookup.
import * as THREE from 'three';

// BufferGeometry.computeVertexNormals for an indexed or plain geometry whose position is a Float32Array: the same sums in the same order
export function vertexNormals( g ) {

	const P = g.attributes.position.array, I = g.index ? g.index.array : null, count = g.attributes.position.count;
	if ( g.attributes.position.isInterleavedBufferAttribute || ! ( P instanceof Float32Array ) ) return g.computeVertexNormals();
	const had = g.attributes.normal, N = had && had.count === count ? had.array.fill( 0 ) : new Float32Array( count * 3 );
	const n = g.index ? g.index.count : count;
	for ( let t = 0; t + 2 < n; t += 3 ) {

		const a = ( I ? I[ t ] : t ) * 3, b = ( I ? I[ t + 1 ] : t + 1 ) * 3, c = ( I ? I[ t + 2 ] : t + 2 ) * 3;
		const cx = P[ c ] - P[ b ], cy = P[ c + 1 ] - P[ b + 1 ], cz = P[ c + 2 ] - P[ b + 2 ], ax = P[ a ] - P[ b ], ay = P[ a + 1 ] - P[ b + 1 ], az = P[ a + 2 ] - P[ b + 2 ];
		const x = cy * az - cz * ay, y = cz * ax - cx * az, z = cx * ay - cy * ax;
		N[ a ] += x; N[ a + 1 ] += y; N[ a + 2 ] += z;
		N[ b ] += x; N[ b + 1 ] += y; N[ b + 2 ] += z;
		N[ c ] += x; N[ c + 1 ] += y; N[ c + 2 ] += z;

	}
	for ( let k = 0; k < N.length; k += 3 ) {

		const x = N[ k ], y = N[ k + 1 ], z = N[ k + 2 ], s = 1 / ( Math.sqrt( x * x + y * y + z * z ) || 1 );
		N[ k ] = x * s; N[ k + 1 ] = y * s; N[ k + 2 ] = z * s;

	}
	if ( had && had.array === N ) had.needsUpdate = true; else g.setAttribute( 'normal', new THREE.BufferAttribute( N, 3 ) );

}

// new THREE.PlaneGeometry( 1, 1, n - 1, n - 1 ) for a ground whose positions, uvs and normals are all written by the caller: the index is the same every time
const IDX = new Map();
export function gridGeometry( n ) {

	let I = IDX.get( n );
	if ( ! I ) IDX.set( n, I = Uint16Array.from( new THREE.PlaneGeometry( 1, 1, n - 1, n - 1 ).index.array ) );
	const g = new THREE.BufferGeometry();
	g.setIndex( new THREE.BufferAttribute( I.slice(), 1 ) ); // (its own copy: a geometry may be disposed alone)
	g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( n * n * 3 ), 3 ) );
	g.setAttribute( 'uv', new THREE.BufferAttribute( new Float32Array( n * n * 2 ), 2 ) );
	return g;

}

// 'cx_cy', made once a chunk
const KEYS = new Map();
export function chunkKey( cx, cy ) {

	if ( ! ( cx > - 1000 && cx < 1000 && cy > - 1000 && cy < 1000 ) ) return cx + '_' + cy;
	const n = ( cx + 1000 ) * 2000 + cy + 1000;
	let s = KEYS.get( n );
	if ( s === undefined ) KEYS.set( n, s = cx + '_' + cy );
	return s;

}
