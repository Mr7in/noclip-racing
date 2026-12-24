import * as THREE from 'three';
import RANNAMAE from './rannamae-data.json';
import { staggerAdds } from './reveal.js';

// Paving laid over the map's own ground, draped on it when the car comes near (Martin, 23 Dec 2026):
//   - Lennusadam's plaza between the hangar and Suur Tõll: rings of dark setts round the point in front of the hangar's doors, one ring every 12.15 m, dark and light by turns
//     (read off the 2023 orthophoto). The dark ones are a tint over the ground's own paving, the light ones the paving itself.
//   - Rannamäe tee: the walkers' half on the town side of the bollards (scripts/street/rannamae.py lays both), lighter slabs and a white line along the posts.
const C = [ - 113, - 1760 ], STEP = 12.15;
const quay = x => - 1794.2 + ( x + 218 ) * 0.07; // its edge to the quay's own paving
const plaza = ( x, z ) => { // where the plaza is paved so
	if ( x < - 299 || x > - 61 || z < quay( x ) || z > - 1640 ) return false;
	if ( x < - 171 ) return z < - 1772.5; if ( x < - 142 ) return ! ( z > - 1764 && x < - 158 ) && z < - 1645; if ( x < - 87 ) return z < - 1734; return z < - 1712;
};
function rings( W ) {

	const pos = [], idx = [];
	for ( let k = 0; k < 16; k += 2 ) for ( let q = 0; q < 6; q ++ ) {

		const r0 = STEP * ( k + q / 6 ), r1 = STEP * ( k + ( q + 1 ) / 6 ), n = Math.max( 36, Math.min( 480, Math.ceil( STEP * ( k + 1 ) * 6.283 / 2 ) ) ); // (one count a ring: no seams between its bands)
		for ( let i = 0; i < n; i ++ ) {

			const P = []; for ( const [ r, a ] of [ [ r0, i ], [ r1, i ], [ r1, i + 1 ], [ r0, i + 1 ] ] ) { const t = a / n * 6.28318; P.push( [ C[ 0 ] + Math.sin( t ) * r, C[ 1 ] + Math.cos( t ) * r ] ); }
			if ( ! P.some( p => plaza( p[ 0 ], p[ 1 ] ) ) ) continue;
			for ( const p of P ) { p[ 0 ] = Math.max( - 299, Math.min( - 61, p[ 0 ] ) ); p[ 1 ] = Math.max( quay( p[ 0 ] ), p[ 1 ] ); } // cut straight along the quay
			const b = pos.length / 3; for ( const [ x, z ] of P ) pos.push( x, W.ground( x, z, 7 ) + 0.035, z ); idx.push( b, b + 1, b + 2, b, b + 2, b + 3 );

		}

	}
	return [ [ pos, idx, new THREE.MeshBasicMaterial( { color: 0x17191c, transparent: true, opacity: 0.46, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 6 } ) ] ];

}
function walk( W, a, b ) {

	const L = RANNAMAE.L, out = [ [ [], [] ], [ [], [] ] ];
	for ( let i = a; i <= b; i ++ ) {

		const p = L[ i ], q0 = L[ Math.max( 0, i - 1 ) ], q1 = L[ Math.min( L.length - 1, i + 1 ) ], h = Math.hypot( q1[ 0 ] - q0[ 0 ], q1[ 1 ] - q0[ 1 ] ), nx = - ( q1[ 1 ] - q0[ 1 ] ) / h, nz = ( q1[ 0 ] - q0[ 0 ] ) / h; let w = 3.4;
		while ( w < 9.5 && [ 1, 2 ].includes( W.surface( p[ 0 ] + nx * ( w + 0.3 ), p[ 1 ] + nz * ( w + 0.3 ) ) ) ) w += 0.25; // as far as it is paved
		[ [ 2.62, w ], [ 2.12, 2.26 ] ].forEach( ( [ e0, e1 ], k ) => { const [ pos, idx ] = out[ k ], m = k ? 1 : 8; for ( let j = 0; j <= m; j ++ ) { const e = e0 + ( e1 - e0 ) * j / m, x = p[ 0 ] + nx * e, z = p[ 1 ] + nz * e, y = W.height( x, z ); pos.push( x, W.ground( x, z, y + 1.5 ) + 0.055, z ); } if ( i > a ) for ( let j = 0; j < m; j ++ ) { const c = pos.length / 3 - m - 1 + j, d = c - m - 1; idx.push( d, d + 1, c, c, d + 1, c + 1 ); } } );

	}
	const mat = c => new THREE.MeshLambertMaterial( { color: c, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 6 } );
	return [ [ ...out[ 0 ], mat( 0x86888a ) ], [ ...out[ 1 ], mat( 0xe4e4de ) ] ];

}
const ITEMS = [ { x: - 150, z: - 1770, near: 260, far: 700, make: rings } ];
for ( let i = 0; i + 1 < RANNAMAE.L.length; i += 24 ) { const b = Math.min( RANNAMAE.L.length - 1, i + 24 ), m = RANNAMAE.L[ ( i + b ) >> 1 ]; ITEMS.push( { x: m[ 0 ], z: m[ 1 ], near: 130, far: 420, make: W => walk( W, i, b ) } ); }

export class GroundPaint {

	constructor( world, scene ) { this.world = world; this.scene = scene; this.t = 0; }
	update( x, z, quiet = true ) {

		if ( -- this.t > 0 ) return; this.t = 20;
		for ( const it of ITEMS ) {

			const d = Math.hypot( x - it.x, z - it.z );
			if ( d < it.near && ! it.g && quiet ) {

				it.g = new THREE.Group();
				for ( const [ pos, idx, mat ] of it.make( this.world ) ) { if ( ! idx.length ) continue; const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); const up = new Float32Array( pos.length ); for ( let i = 1; i < up.length; i += 3 ) up[ i ] = 1; g.setAttribute( 'normal', new THREE.BufferAttribute( up, 3 ) ); g.setIndex( idx ); const m = new THREE.Mesh( g, mat ); m.receiveShadow = true; m.userData.sh = 1; m.renderOrder = 1; it.g.add( m ); }
				staggerAdds( it.g ); this.scene.add( it.g );

			}
			if ( it.g ) it.g.visible = d < it.far;

		}

	}

}
