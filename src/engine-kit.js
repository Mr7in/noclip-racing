// What the engine parts put on a car (20 Dec 2026, tuning stage 5, .claude/rules/tuning.md): the brakes behind the spokes and the
// tailpipes. Drawn here, no file. scripts/icons/engine.html uses the same pieces for the garage tiles.
import * as THREE from 'three';

const std = ( color, metalness, roughness, o = {} ) => new THREE.MeshStandardMaterial( { color, metalness, roughness, ...o } );
export const KIT = {
	steel: std( 0x9a9da2, 0.9, 0.38 ), polished: std( 0xd6d9dd, 1, 0.16 ), inside: std( 0x070707, 0, 1, { side: THREE.DoubleSide } ),
	disc: std( 0x8d9094, 0.9, 0.42 ), carbon: std( 0x3a3b3e, 0.15, 0.7 ), bell: std( 0x2a2b2e, 0.6, 0.5 ), hole: std( 0x101113, 0.2, 0.9 ),
	cal: [ std( 0xb3161c, 0.25, 0.4 ), std( 0xf2c200, 0.25, 0.4 ), std( 0xff6a13, 0.25, 0.4 ) ],
	// titanium coloured by the heat towards the mouth: straw, purple, blue (vertex colours along the pipe)
	titanium: std( 0xffffff, 0.95, 0.28, { vertexColors: true } ),
};
// the tip's outer radius and how far it stands out of the bumper, per stage (metres)
export const TIP_R = [ 0.034, 0.043, 0.054 ], TIP_OUT = [ 0.025, 0.045, 0.07 ];
const GEO = new Map();
const once = ( k, f ) => { if ( ! GEO.has( k ) ) GEO.set( k, f() ); return GEO.get( k ); };

// a tailpipe's end: mouth at z = 0 looking back (-Z), 0.2 m long; a rolled lip, dark inside
export function tailpipe( stage ) {

	const R = TIP_R[ stage - 1 ], L = 0.2, g = new THREE.Group();
	const shell = once( 'tip' + stage, () => {

		const w = 0.004 + 0.0015 * stage, P = [ [ R - w, 0.12 ], [ R - w, 0.004 ], [ R - w * 0.5, 0 ], [ R, 0.004 ], [ R, 0.03 ], [ R * 0.985, 0.07 ], [ R * 0.97, 0.12 ], [ R * 0.92, L ] ].map( ( [ r, z ] ) => new THREE.Vector2( r, z ) );
		const q = new THREE.LatheGeometry( P, 28 ).rotateX( Math.PI / 2 );
		if ( stage === 3 ) {

			const pos = q.attributes.position, col = new Float32Array( pos.count * 3 ), c = new THREE.Color(), S = [ [ 0, 0x2f55c8 ], [ 0.03, 0x7a3fae ], [ 0.06, 0xc98a3a ], [ 0.1, 0xb9b4ac ], [ 0.2, 0xa5a29d ] ], a = new THREE.Color();
			for ( let i = 0; i < pos.count; i ++ ) { const z = Math.abs( pos.getZ( i ) ); let k = 1; while ( k < S.length - 1 && S[ k ][ 0 ] < z ) k ++; const t = Math.min( 1, Math.max( 0, ( z - S[ k - 1 ][ 0 ] ) / ( S[ k ][ 0 ] - S[ k - 1 ][ 0 ] ) ) ); c.setHex( S[ k - 1 ][ 1 ] ).lerp( a.setHex( S[ k ][ 1 ] ), t ); col.set( [ c.r, c.g, c.b ], i * 3 ); }
			q.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) );

		}

		return q;

	} );
	const m = new THREE.Mesh( shell, stage === 3 ? KIT.titanium : stage === 2 ? KIT.polished : KIT.steel ); m.castShadow = true;
	const dark = new THREE.Mesh( once( 'tipin' + stage, () => new THREE.CircleGeometry( R * 0.95, 20 ) ), KIT.inside ); dark.position.z = 0.06;
	g.add( m, dark );
	return g;

}

// a brake for one corner, the axle along X, the outer face to +X: { disc: turns with the wheel, cal: stays with the hub }.
// R: the tyre's radius; max: the room inside the rim. Street a plain disc, Sport drilled, Race a carbon one; the caliper grows
// with it (red, yellow, orange)
export function brakeKit( stage, R, front, max = R * 0.6 ) {

	const r = Math.min( max - 0.016, R * [ 0.49, 0.53, 0.57 ][ stage - 1 ] * ( front ? 1 : 0.93 ) ), key = [ 'brk', stage, r.toFixed( 3 ) ].join();
	const disc = new THREE.Group(), cal = new THREE.Group(), mat = stage === 3 ? KIT.carbon : KIT.disc;
	const ring = once( key, () => { const s = new THREE.Shape(); s.absarc( 0, 0, r, 0, Math.PI * 2 ); const h = new THREE.Path(); h.absarc( 0, 0, r * 0.5, 0, Math.PI * 2, true ); s.holes.push( h ); return new THREE.ExtrudeGeometry( s, { depth: 0.016 + 0.004 * stage, bevelEnabled: false, curveSegments: 20 } ).translate( 0, 0, - 0.01 ).rotateY( Math.PI / 2 ); } );
	disc.add( new THREE.Mesh( ring, mat ), new THREE.Mesh( once( key + 'bell', () => new THREE.CylinderGeometry( r * 0.44, r * 0.52, 0.04, 20 ).rotateZ( - Math.PI / 2 ) ), KIT.bell ) );
	if ( stage > 1 ) {

		// the holes: one mesh of small flat discs just proud of the face
		const holes = once( key + 'holes', () => {

			const n = 16, rows = [ 0.64, 0.76, 0.88 ], P = [], I = [];
			for ( let i = 0; i < n; i ++ ) rows.forEach( ( q, j ) => { const a = ( i + j * 0.33 ) / n * Math.PI * 2, y = Math.sin( a ) * r * q, z = Math.cos( a ) * r * q, s = r * 0.028, b = P.length / 3; for ( let k = 0; k < 6; k ++ ) P.push( 0.0125 + 0.004 * stage, y + Math.sin( k / 6 * 6.283 ) * s, z + Math.cos( k / 6 * 6.283 ) * s ); for ( let k = 1; k < 5; k ++ ) I.push( b, b + k + 1, b + k ); } );
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setIndex( I ); g.computeVertexNormals(); return g;

		} );
		const h = new THREE.Mesh( holes, KIT.hole ); h.material.side = THREE.DoubleSide; disc.add( h );

	}

	const w = [ 0.5, 0.62, 0.76 ][ stage - 1 ] * ( front ? 1 : 0.8 ), a0 = ( front ? 0 : Math.PI ) - w, a1 = ( front ? 0 : Math.PI ) + w;
	cal.add( new THREE.Mesh( once( key + front, () => {

		const s = new THREE.Shape(); s.absarc( 0, 0, r + 0.013, a0, a1, false ); s.absarc( 0, 0, r * 0.6, a1, a0, true ); s.closePath();
		return new THREE.ExtrudeGeometry( s, { depth: 0.054 + 0.006 * stage, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 10 } ).rotateY( - Math.PI / 2 ).translate( 0.031, 0, 0 );

	} ), KIT.cal[ stage - 1 ] ) );
	return { disc, cal };

}
