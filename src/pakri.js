import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import DATA from './pakri-data.json';
import { stagger } from './reveal.js';

// Pakri cape (Martin, 20 Dec 2026: "ehita välja Paldiski tuletorni koht ... tuletorn näeks enam-vähem õige välja ... majad ... vana
// bunker panga peal", "lisa ka elektrituulikud"). The map had no lighthouse, no turbines, grey boxes for houses and patches of wall for the
// klint. Built by hand here:
//   - the klint: 2 km of cliff from the 1 m lidar (scripts/pakri/build-pakri.py -> public/pakri/klint.bin), the rock drawn by height
//     (limestone, the green glauconite band, the dark shale, rubble at the foot), fallen slabs; the ground follows it
//   - the lighthouse of 1889 (52 m: shape and weathered paint off photographs of 2011..2025), the stump of the old lighthouse of 1760 on the
//     cliff's edge (the "bunker"), the Soviet fire control tower in the woods, the radar mast, the houses, the ruin, the white fences
//   - all 26 wind turbines at their real places (OSM): 8 Nordex N90 (hub 80 m, rotor 90 m), 18 GE 2.5-100 (rotor 100 m, hub 85 m assumed)
// Places: OSM outlines and the 2023 orthophoto; heights: Maa-amet's 1 m surface model. Notes: .claude/rules/places/pakri.md
const TOWER = [ - 39856.7, 5726.3, 25.1 ], OLD = [ - 39952.6, 5742, 24.9 ], BUNKER = [ - 39632, 6215.6, 29.7 ], MAST = [ - 39738.7, 5553.8, 23.3 ];
const CX = - 39830, CZ = 5700, NEAR = 1500, SHOW = 2600, SEE = 4300, WX = - 38000, WZ = 7300;

// ---------- the cells that are ours ----------
const ROWS = new Map(), ZMIN = DATA.own[ 0 ][ 0 ], ZMAX = DATA.own[ DATA.own.length - 1 ][ 0 ] + 1;
{ let at = 0; for ( const r of DATA.own ) { const L = []; for ( let k = 1; k < r.length; k += 2 ) { L.push( r[ k ], r[ k ] + r[ k + 1 ], at ); at += r[ k + 1 ]; } ROWS.set( r[ 0 ], L ); } }
const cellAt = ( i, j ) => { const L = ROWS.get( j ); if ( L ) for ( let k = 0; k < L.length; k += 3 ) if ( i >= L[ k ] && i < L[ k + 1 ] ) return L[ k + 2 ] + i - L[ k ]; return - 1; };
const inBox = ( x, z ) => x < - 39170 && x > - 40100 && z >= ZMIN && z < ZMAX;
export const ownAt = ( x, z ) => inBox( x, z ) && cellAt( Math.floor( x ), Math.floor( z ) ) >= 0;
// a wall the lidar search put on the klint here: the cliff's own mesh stands instead (src/walls.js)
export const wallGone = ( x, z ) => { if ( ! inBox( x, z ) ) return false; for ( const [ a, b ] of [ [ 0, 0 ], [ 3, 0 ], [ - 3, 0 ], [ 0, 3 ], [ 0, - 3 ] ] ) if ( ownAt( x + a, z + b ) ) return true; return false; };

// ---------- the houses ----------
// c: centre, u: the ridge's direction, L along it, W across, e: eaves, r: ridge (a flat roof without it), wall / roof colours,
// win: [ side, along, sill, width, height ] (side 0 / 1: the long walls, v + / -; 2 / 3: the ends, u + / -), sky: roof windows
const HOUSES = [
	// Majaka tee 43: grey-blue boards, dark standing seam roof, white gables to the sea
	{ c: [ - 39910.6, 5774.8 ], u: [ 0.907, 0.421 ], L: 11.1, W: 10.3, e: 3.2, r: 7.2, wall: 0x6d8492, roof: 0x2d3238, trim: 1, sky: 4, win: [ [ 0, - 3.4, 0.3, 2.4, 2 ], [ 0, 0.4, 0.9, 1.2, 1.2 ], [ 0, 3.2, 0.9, 1.2, 1.2 ], [ 1, - 3, 0.9, 1.4, 1.3 ], [ 1, 2.6, 0.2, 1.1, 2.1 ], [ 3, - 2.2, 0.6, 1.6, 1.8 ], [ 3, 2.2, 0.6, 1.6, 1.8 ], [ 3, 0, 3.6, 2, 1.7 ], [ 2, 0, 3.6, 1.6, 1.5 ], [ 2, - 2.4, 0.9, 1.4, 1.3 ] ] },
	// 43/1, the cafe by the road: brown boards, blue-black roof, white frames
	{ c: [ - 39928.2, 5755.4 ], u: [ 0.365, - 0.931 ], L: 12, W: 5.6, e: 2.5, r: 4.9, wall: 0x85705f, roof: 0x1f2c3a, trim: 1, win: [ [ 0, - 3.6, 0.9, 1.7, 1.2 ], [ 0, - 0.9, 0.2, 1.1, 2 ], [ 0, 1.1, 0.8, 2.1, 1.3 ], [ 0, 4, 0.9, 1.2, 1.2 ], [ 1, - 3, 0.9, 1.4, 1.2 ], [ 1, 0.5, 0.9, 1.4, 1.2 ], [ 1, 3.8, 0.9, 1.4, 1.2 ], [ 2, 0, 0.9, 1.2, 1.2 ], [ 2, 0.2, 2.8, 1, 1.1 ], [ 3, 0, 2.8, 1, 1.1 ] ] },
	// 43a, the black cube at the gate, a lattice on its roof
	{ c: [ - 39923.8, 5742.7 ], u: [ 0.939, - 0.342 ], L: 4.8, W: 4.8, e: 3.5, wall: 0x35393d, roof: 0x4a4d4f, lattice: 1, win: [ [ 0, 0.6, 0.1, 1, 2.1, 1 ], [ 2, 0.4, 1.1, 1.2, 0.9 ] ] },
	{ c: [ - 39894.8, 5802 ], u: [ 0.916, 0.401 ], L: 6.5, W: 4.4, e: 1.9, r: 2.8, wall: 0x4c5154, roof: 0x3d4347, win: [ [ 0, 0, 0.1, 1, 1.7, 1 ] ] },
	// the black box with the glass front and the long lean-to behind it, by the lawn
	{ c: [ - 39863.4, 5779.6 ], u: [ 0.804, - 0.594 ], L: 6.2, W: 6.6, e: 2.8, wall: 0x2c2e30, roof: 0x26282a, win: [ [ 1, 0, 0.3, 4.6, 2 ], [ 3, 0, 0.3, 4, 2 ] ] },
	{ c: [ - 39858.2, 5783.8 ], u: [ 0.804, - 0.594 ], L: 13, W: 2.6, e: 2.6, wall: 0x45494c, roof: 0x5c6164, win: [] },
	// 45, the technical building of 1950: faded plaster, the two-level hipped roof of green sheet metal
	{ c: [ - 39822.7, 5676.2 ], u: [ 0.517, - 0.856 ], L: 17.5, W: 17.5, e: 4, hip: 1, wall: 0xd0b3a1, roof: 0x9db3a4, trim: 1, win: [ [ 0, - 5.6, 1.2, 1.2, 1.9 ], [ 0, 5.6, 1.2, 1.2, 1.9 ], [ 0, 0, 0.2, 1.6, 2.6, 1 ], [ 1, - 5.6, 1.2, 1.2, 1.9 ], [ 1, 0, 1.2, 1.2, 1.9 ], [ 1, 5.6, 1.2, 1.2, 1.9 ], [ 2, - 5, 1.2, 1.2, 1.9 ], [ 2, 5, 1.2, 1.2, 1.9 ], [ 3, - 5, 1.2, 1.2, 1.9 ], [ 3, 5, 1.2, 1.2, 1.9 ] ] },
	{ c: [ - 39826.5, 5785.3 ], u: [ - 0.467, 0.884 ], L: 10.6, W: 6.6, e: 2.5, r: 5, wall: 0x726859, roof: 0x8b8e8b, win: [ [ 2, 0, 0.1, 1.2, 1.9, 1 ] ] },
	// 51, the border guard station (Paldiski kordon) at the tip
	{ c: [ - 39719.6, 5528.8 ], u: [ 0.749, 0.663 ], L: 37.8, W: 10.2, e: 3.9, r: 6.3, wall: 0xdad6ca, roof: 0xc3c9cc, trim: 1, win: [ - 15, - 11, - 7, - 3, 3, 7, 11, 15 ].flatMap( a => [ [ 0, a, 1, 1.6, 1.5 ], [ 1, a, 1, 1.6, 1.5 ] ] ) },
	{ c: [ - 39698.4, 5507.5 ], u: [ 0.724, 0.69 ], L: 25.9, W: 9.6, e: 3.6, r: 5.6, wall: 0xc9c6bb, roof: 0x929a9f, win: [ - 9, - 4, 1, 6 ].map( a => [ 0, a, 0.1, 3, 2.8, 1 ] ) },
	{ c: [ - 39721.2, 5572.6 ], u: [ 0.67, - 0.742 ], L: 34.5, W: 8.3, e: 3.1, r: 4.3, wall: 0xcbc6b8, roof: 0x3b3e40, win: [ - 12, - 7, - 2, 3, 8, 13 ].flatMap( a => [ [ 0, a, 1, 1.5, 1.3 ], [ 1, a, 1, 1.5, 1.3 ] ] ) },
	{ c: [ - 39738.2, 5596.3 ], u: [ 0.722, 0.692 ], L: 16, W: 5.7, e: 2.6, wall: 0x9a978e, roof: 0xc6c6c0, win: [ - 5.8, - 1.9, 1.9, 5.8 ].map( a => [ 1, a, 0.1, 2.7, 2.1, 1 ] ) },
	{ c: [ - 39709, 5640.5 ], u: [ 0.577, - 0.817 ], L: 12.4, W: 4.8, e: 2.8, wall: 0xb3aea2, roof: 0xd9dad6, win: [ [ 0, 0, 0.1, 2.6, 2.2, 1 ] ] },
	{ c: [ - 39712.4, 5492.2 ], u: [ 0.72, - 0.694 ], L: 10.6, W: 6, e: 2.4, wall: 0x8f8b80, roof: 0x9aa0a3, win: [] },
	{ c: [ - 39669.4, 5490.4 ], u: [ 0.635, - 0.772 ], L: 5.6, W: 3.7, e: 2.6, wall: 0xa39e92, roof: 0x8e9396, win: [] },
];
// the map's own blocks that go: the outlines 1.2 m wider (src/passages.js)
const rect = ( c, u, L, W, d = 1.2 ) => { const v = [ - u[ 1 ], u[ 0 ] ], a = L / 2 + d, b = W / 2 + d; return [ [ a, b ], [ - a, b ], [ - a, - b ], [ a, - b ] ].map( ( [ p, q ] ) => [ c[ 0 ] + u[ 0 ] * p + v[ 0 ] * q, c[ 1 ] + u[ 1 ] * p + v[ 1 ] * q ] ); };
const ring = ( c, r, n = 8 ) => Array.from( { length: n }, ( _, k ) => [ c[ 0 ] + Math.cos( k / n * Math.PI * 2 ) * r, c[ 1 ] + Math.sin( k / n * Math.PI * 2 ) * r ] );
const RUIN = { c: [ - 39900.2, 5852.8 ], u: [ 0.933, 0.36 ], L: 13.9, W: 14.9 };
export const CUTS = [ ...HOUSES.map( h => rect( h.c, h.u, h.L, h.W, 1.4 ) ), rect( [ - 39925.5, 5754.5 ], [ 0.365, - 0.931 ], 13.5, 11 ), rect( [ - 39899.5, 5852.3 ], [ 0.929, 0.371 ], 21, 17 ), rect( [ - 39741.2, 5562.8 ], [ 0.64, 0.77 ], 10, 7 ), rect( [ - 39717.2, 5499.5 ], [ 0.72, - 0.694 ], 7, 6 ), rect( [ - 39862, 5778 ], [ 0.804, - 0.594 ], 10, 9 ), ring( TOWER, 8 ), ring( OLD, 6.6 ), ring( BUNKER, 5 ) ].map( h => [ 'P', 1000, ...h.flat().map( v => + v.toFixed( 2 ) ) ] );
// no lamps, map fences or trees: the lighthouse yard (its white fences stand here), in the houses, at the turbines' feet
// the yard's gravel (off the 2023 photo), drivable as gravel
const Y = [ [ - 39944, 5743 ], [ - 39926, 5737.5 ], [ - 39912, 5746.5 ], [ - 39884, 5766.5 ], [ - 39872.5, 5775.5 ], [ - 39862.5, 5767 ], [ - 39855, 5775.5 ], [ - 39846, 5768 ], [ - 39840, 5754 ], [ - 39837.5, 5757.5 ], [ - 39848, 5782 ], [ - 39861, 5810 ], [ - 39880, 5843 ], [ - 39885, 5842 ], [ - 39871, 5810 ], [ - 39866, 5800 ], [ - 39882, 5795 ], [ - 39891, 5807 ], [ - 39910, 5801 ], [ - 39911, 5798 ], [ - 39909, 5785 ], [ - 39904, 5774 ], [ - 39916, 5763 ], [ - 39916, 5755 ], [ - 39926, 5749 ], [ - 39937, 5762 ], [ - 39946, 5759 ] ];
const YARD = [ [ - 39950, 5712 ], [ - 39862, 5702 ], [ - 39838, 5718 ], [ - 39846, 5745 ], [ - 39838, 5757 ], [ - 39862, 5815 ], [ - 39905, 5825 ], [ - 39917, 5850 ], [ - 39925, 5850 ], [ - 39916, 5800 ], [ - 39936, 5766 ], [ - 39955, 5762 ] ];
const inPoly = ( P, x, z ) => { let c = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) if ( ( P[ i ][ 1 ] > z ) !== ( P[ j ][ 1 ] > z ) && x < ( P[ j ][ 0 ] - P[ i ][ 0 ] ) * ( z - P[ i ][ 1 ] ) / ( P[ j ][ 1 ] - P[ i ][ 1 ] ) + P[ i ][ 0 ] ) c = ! c; return c; };
const onHouse = ( h, x, z, d ) => { const dx = x - h.c[ 0 ], dz = z - h.c[ 1 ]; return Math.abs( dx * h.u[ 0 ] + dz * h.u[ 1 ] ) < h.L / 2 + d && Math.abs( - dx * h.u[ 1 ] + dz * h.u[ 0 ] ) < h.W / 2 + d; };
export const clearAt = ( x, z ) => {

	if ( x > - 36000 || z < 5300 || z > 9000 || x < - 40200 ) return false;
	for ( const t of DATA.turb ) if ( Math.abs( t[ 0 ] - x ) < 11 && Math.abs( t[ 1 ] - z ) < 11 ) return true;
	if ( x > - 39600 || z > 6300 ) return false;
	return inPoly( YARD, x, z ) || Math.hypot( x - BUNKER[ 0 ], z - BUNKER[ 1 ] ) < 4 || Math.hypot( x - MAST[ 0 ], z - MAST[ 1 ] ) < 4 || onHouse( RUIN, x, z, 1 ) || HOUSES.some( h => onHouse( h, x, z, 1 ) );

};

// the viewpoint's own camera: from far out over the sea in towards the cliff (main.js, the viewpoint shot). p: camera, a: looked at; fov in degrees
export const SHOT = { dur: 13, p0: [ - 40560, 9, 5500 ], p1: [ - 40112, 33, 5672 ], a0: [ - 39890, 34, 5752 ], a1: [ - 39880, 37, 5756 ], fov0: 30, fov1: 43 };

// ---------- small helpers ----------
export const rnd = s => () => { s = s * 1664525 + 1013904223 >>> 0; return s / 4294967296; };
export const canvas = ( w, h, f ) => { const c = document.createElement( 'canvas' ); c.width = w; c.height = h; f( c.getContext( '2d' ), w, h ); const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// Landmarks are seen from kilometres off: the haze thins them but the light tiers' near fog (560 m) does not swallow them. Their foot does
// go into it, so nothing stands on ground that is not drawn. `foot`: the height the fog's edge lets go of.
export const HAZE = foot => `
#ifdef USE_FOG
{
	float pkD = length( vAerRay ), pkY = cameraPosition.y + vAerRay.y;
	float pkK = max( 1.0 - exp( - pkD / 9000.0 ), smoothstep( 2900.0, 3900.0, pkD ) ); // (the camera sees 4 km)
	pkK = max( pkK, smoothstep( fogNear, fogFar, vFogDepth ) * ( 1.0 - smoothstep( ${ typeof foot === 'string' ? foot + ' - 8.0, ' + foot + ' + 14.0' : ( foot - 8 ).toFixed( 1 ) + ', ' + ( foot + 14 ).toFixed( 1 ) }, pkY ) ) );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * aerTint( vAerRay ), pkK );
}
#endif
`;
// The sun stands in the south and one comes to all this from the north and west: the shaded sides get the light the sea and the sky throw back.
export const lift = ( s, k, w = '' ) => { s.fragmentShader = s.fragmentShader.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ' + k.toFixed( 3 ) + w + ';' ); };
export const lit = ( m, k, g ) => { m.onBeforeCompile = s => { lift( s, k ); if ( g ) s.fragmentShader = s.fragmentShader.replace( '#include <map_fragment>', 'diffuseColor.rgb *= 0.45 + 0.6 * texture2D( map, vMapUv ).g;' ); }; m.customProgramCacheKey = () => 'pakri-lit' + k + ( g ? 'g' : '' ); return m; };
export const farSeen = ( m, foot, more ) => { m.onBeforeCompile = s => { lift( s, more || foot > 30 ? 0.42 : 0.24 ); s.fragmentShader = s.fragmentShader.replace( '#include <fog_fragment>', typeof THREE.ShaderChunk.fog_fragment === 'string' && THREE.ShaderChunk.fog_fragment.includes( 'aerTint' ) ? HAZE( foot ) : '#include <fog_fragment>' ); if ( more ) more( s ); }; m.customProgramCacheKey = () => 'pakri' + foot + ( more ? 'r' : '' ); return m; };

// triangles with a colour a corner, merged into one mesh
export class Mass {

	constructor() { this.p = []; this.c = []; this.k = new THREE.Color(); }
	tri( a, b, c, col ) { this.p.push( ...a, ...b, ...c ); this.k.setHex( col ); for ( let i = 0; i < 3; i ++ ) this.c.push( this.k.r, this.k.g, this.k.b ); }
	quad( a, b, c, d, col ) { this.tri( a, b, c, col ); this.tri( a, c, d, col ); }
	// a bar of square section from a to b
	bar( a, b, w, col ) {

		const A = new THREE.Vector3( ...a ), B = new THREE.Vector3( ...b ), d = B.clone().sub( A ).normalize();
		const s = new THREE.Vector3().crossVectors( d, Math.abs( d.y ) > 0.9 ? new THREE.Vector3( 1, 0, 0 ) : new THREE.Vector3( 0, 1, 0 ) ).normalize().multiplyScalar( w / 2 ), t = new THREE.Vector3().crossVectors( d, s ).normalize().multiplyScalar( w / 2 );
		const q = ( P, i ) => { const [ x, y ] = [ [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ][ i & 3 ]; return [ P.x + s.x * x + t.x * y, P.y + s.y * x + t.y * y, P.z + s.z * x + t.z * y ]; };
		for ( let i = 0; i < 4; i ++ ) this.quad( q( A, i ), q( A, i + 1 ), q( B, i + 1 ), q( B, i ), col );
		this.quad( q( B, 0 ), q( B, 1 ), q( B, 2 ), q( B, 3 ), col );

	}
	// a round body from [ radius, height ] pairs about x, z; n sides
	turn( x, z, y, P, n, col, turn = 0 ) {

		const at = ( r, h, i ) => { const a = turn + i / n * Math.PI * 2; return [ x + Math.sin( a ) * r, y + h, z + Math.cos( a ) * r ]; };
		for ( let k = 0; k + 1 < P.length; k ++ ) for ( let i = 0; i < n; i ++ ) this.quad( at( ...P[ k ], i ), at( ...P[ k ], i + 1 ), at( ...P[ k + 1 ], i + 1 ), at( ...P[ k + 1 ], i ), Array.isArray( col ) ? col[ k ] : col );

	}
	geo() { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( this.p, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( this.c, 3 ) ); g.computeVertexNormals(); return g; }

}

// the lighthouse's plaster: red, flaked off down to the pale brick where the weather comes from (south and west); u round the tower from
// the south by the east, v up the shaft. Photographs of 2025: most of the shaft bare on the south-west, red on the north-east.
function paintTex() {

	const R = rnd( 1889 ), W = 1024, H = 2048;
	return canvas( W, H, g => {

		g.fillStyle = '#e2dccf'; g.fillRect( 0, 0, W, H );
		for ( let y = 0; y < H; y += 6 ) { g.fillStyle = 'rgba(120,108,95,0.30)'; g.fillRect( 0, y, W, 1 ); for ( let x = ( y / 6 % 2 ) * 8; x < W; x += 16 ) g.fillRect( x, y, 1, 6 ); }
		for ( let k = 0; k < 5000; k ++ ) { const v = R() < 0.5 ? '90,80,70' : '255,252,244'; g.fillStyle = `rgba(${v},${0.05 + R() * 0.12})`; g.fillRect( R() * W, R() * H, 6 + R() * 18, 3 + R() * 5 ); }
		// what is left of the paint: noise of three sizes against a threshold that follows the side
		const N = ( n, m ) => { const a = Array.from( { length: n * m }, R ); return ( u, v ) => { const x = u * n, y = v * m, i = Math.floor( x ), j = Math.floor( y ), s = x - i, t = y - j, q = ( p, o ) => a[ ( ( o % m + m ) % m ) * n + ( p % n + n ) % n ], f = s * s * ( 3 - 2 * s ), h = t * t * ( 3 - 2 * t ); return ( q( i, j ) * ( 1 - f ) + q( i + 1, j ) * f ) * ( 1 - h ) + ( q( i, j + 1 ) * ( 1 - f ) + q( i + 1, j + 1 ) * f ) * h; }; };
		const n1 = N( 7, 13 ), n2 = N( 22, 44 ), n3 = N( 70, 150 ), im = g.getImageData( 0, 0, W, H ), D = im.data;
		for ( let y = 0; y < H; y ++ ) for ( let x = 0; x < W; x ++ ) {

			const u = x / W, v = y / H, w = 0.5 + 0.5 * Math.cos( ( u - 0.86 ) * Math.PI * 2 ); // 1 in the south-west
			const n = n1( u, v ) * 0.5 + n2( u, v ) * 0.32 + n3( u, v ) * 0.18, e = Math.min( v, 1 - v );
			const keep = n - ( 0.23 + 0.42 * w ) * Math.min( 1, e / 0.035 );
			if ( keep > 0 ) { const k = y * W * 4 + x * 4, s = 0.93 + 0.1 * n3( u * 3, v * 3 ) - ( keep < 0.012 ? 0.2 : 0 ); D[ k ] = 196 * s; D[ k + 1 ] = 76 * s; D[ k + 2 ] = 50 * s; }

		}
		g.putImageData( im, 0, 0 );

	} );

}

// rough limestone with plaster left on it (the old lighthouse, the ruins)
function stoneTex() {

	const R = rnd( 1760 );
	return canvas( 512, 512, ( g, W, H ) => {

		g.fillStyle = '#8f897c'; g.fillRect( 0, 0, W, H );
		for ( let y = 0; y < H; ) { const h = 10 + R() * 12; for ( let x = - R() * 30; x < W; ) { const w = 18 + R() * 44, v = 150 + R() * 70 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 20})`; g.fillRect( x + 1, y + 1, w - 2, h - 2 ); x += w; } y += h; }
		for ( let k = 0; k < 46; k ++ ) { const x = R() * W, y = R() * H, r = 16 + R() * 52, v = 188 + R() * 36 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 8},0.9)`; g.beginPath(); for ( let i = 0; i <= 14; i ++ ) { const a = i / 14 * Math.PI * 2, q = r * ( 0.6 + R() * 0.6 ); g.lineTo( x + Math.cos( a ) * q * 1.3, y + Math.sin( a ) * q ); } g.fill(); }
		for ( let k = 0; k < 1500; k ++ ) { g.fillStyle = `rgba(60,55,48,${R() * 0.16})`; g.fillRect( R() * W, R() * H, 2 + R() * 4, 2 + R() * 9 ); }

	} );

}

// layered rock for the klint, grey round 0.5: thin beds with joints (the shader gives each height its colour); and rubble for the foot
function rockTex() {

	const R = rnd( 450 );
	return canvas( 512, 512, ( g, W, H ) => {

		g.fillStyle = '#b4b4b4'; g.fillRect( 0, 0, W, H );
		for ( let y = 0; y < H; ) { const h = 5 + R() * 17, v = 150 + R() * 80 | 0; for ( let x = - R() * 60; x < W; ) { const w = 24 + R() * 110, q = v + R() * 34 - 17 | 0; g.fillStyle = `rgb(${q},${q},${q})`; g.fillRect( x, y, w - 1, h - 1 ); g.fillStyle = 'rgba(40,40,40,0.55)'; g.fillRect( x + w - 1.5, y, 1.5, h ); x += w; } g.fillStyle = `rgba(30,30,30,${0.35 + R() * 0.4})`; g.fillRect( 0, y + h - 2, W, 2 ); y += h; }
		for ( let k = 0; k < 260; k ++ ) { g.fillStyle = `rgba(30,28,25,${0.08 + R() * 0.22})`; g.fillRect( R() * W, R() * H, 3 + R() * 10, 14 + R() * 70 ); }
		// the blue channel: broken stone seen from above
		const c = document.createElement( 'canvas' ); c.width = c.height = 512; const q = c.getContext( '2d' ); q.fillStyle = '#3c3c3c'; q.fillRect( 0, 0, W, H );
		for ( let k = 0; k < 2600; k ++ ) { const x = R() * W, y = R() * H, r = k < 500 ? 12 + R() * 16 : 3 + R() * 10, v = 110 + R() * 130 | 0, n = 5 + ( R() * 3 | 0 ), a0 = R() * 6; for ( const [ d, f ] of [ [ 2, 'rgba(15,15,15,0.5)' ], [ 0, `rgb(${v},${v},${v})` ] ] ) for ( const ox of [ 0, W, - W ] ) for ( const oy of [ 0, H, - H ] ) { if ( x + ox < - 30 || x + ox > W + 30 || y + oy < - 30 || y + oy > H + 30 ) continue; q.fillStyle = f; q.beginPath(); for ( let i = 0; i < n; i ++ ) { const a = a0 + i / n * Math.PI * 2, e = r * ( 0.75 + ( ( i * 37 + k ) % 10 ) * 0.05 ); q.lineTo( x + ox + d + Math.cos( a ) * e, y + oy + d + Math.sin( a ) * e * 0.8 ); } q.fill(); } }
		const im = g.getImageData( 0, 0, W, H ), b = q.getImageData( 0, 0, W, H ).data; for ( let k = 0; k < b.length; k += 4 ) im.data[ k + 2 ] = b[ k ]; g.putImageData( im, 0, 0 );

	} );

}

export class Pakri {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group(); this.group.visible = false; // the cape itself
		this.tall = new THREE.Group(); this.tall.visible = false; // the lighthouse: seen from afar
		this.mills = new THREE.Group(); this.mills.visible = false; // the turbines
		scene.add( this.group, this.tall, this.mills );
		this.state = 0; this.t = { value: 0 }; this.tick = 0; this.masked = false;
		this.hook();

	}

	pending( x, z ) { return this.state !== 2 && Math.hypot( x - CX, z - CZ ) < 1200; }

	maskCells() { const out = []; for ( const r of DATA.own ) for ( let k = 1; k < r.length; k += 2 ) for ( let i = 0; i < r[ k + 1 ]; i ++ ) out.push( [ r[ k ] + i + 0.5, r[ 0 ] + 0.5 ] ); return out; }

	update( dt, x, z ) {

		const d = Math.hypot( x - CX, z - CZ ), w = Math.hypot( x - WX, z - WZ );
		if ( ! this.masked && d < 4500 ) { this.masked = true; if ( this.onMask ) this.onMask( this.maskCells() ); }
		if ( ! this.milled && w < SEE + 1700 ) { this.milled = true; this.buildMills(); }
		if ( ! this.towered && d < SEE ) { this.towered = true; this.buildTower(); }
		if ( this.state === 0 && d < NEAR ) { this.state = 1; this.build().catch( e => { console.warn( 'pakri', e ); this.state = 0; } ); }
		this.group.visible = this.state === 2 && d < SHOW;
		this.tall.visible = !! this.towered && d < SEE;
		this.mills.visible = !! this.milled && w < SEE + 1700;
		if ( this.mills.visible ) this.t.value = ( this.t.value + dt * 1.35 ) % ( Math.PI * 200 );
		if ( this.group.visible && ( this.tick += dt ) > 0.4 ) { this.tick = 0; this.rim(); }

	}

	// ---------- the ground ----------
	// height of our cell ( i, j ), or null
	cell( i, j ) { const k = cellAt( i, j ); return k < 0 ? null : this.H[ k ] / 100; }

	hook() {

		const W = this.world, me = this;
		const ground = W.ground.bind( W ), surface = W.surface.bind( W ), closest = W.closest.bind( W ), raycast = W.raycast.bind( W );
		// between the centres of our cells; at the edge of them it runs into the world's own ground over 3 m
		W.ground = ( x, z, yRef ) => {

			if ( me.state !== 2 || ! inBox( x, z ) ) return ground( x, z, yRef );
			const i = Math.floor( x ), j = Math.floor( z ), k = cellAt( i, j );
			if ( k < 0 ) return ground( x, z, yRef );
			const fx = x - 0.5, fz = z - 0.5, a = Math.floor( fx ), b = Math.floor( fz ), s = fx - a, t = fz - b;
			let y = 0, w = 0;
			for ( const [ p, q, v ] of [ [ a, b, ( 1 - s ) * ( 1 - t ) ], [ a + 1, b, s * ( 1 - t ) ], [ a, b + 1, ( 1 - s ) * t ], [ a + 1, b + 1, s * t ] ] ) { const h = me.cell( p, q ); if ( h !== null ) { y += h * v; w += v; } }
			y = w > 1e-3 ? y / w : me.H[ k ] / 100;
			const e = me.B[ k ];
			if ( e >= 3 ) return y;
			const o = ground( x, z, yRef ); return o + ( y - o ) * e / 3;

		};
		W.surface = ( x, z ) => me.state !== 2 || x > - 39170 || x < - 40100 ? surface( x, z ) : ownAt( x, z ) ? 0 : x < - 39836 && x > - 39947 && z > 5736 && z < 5844 && inPoly( Y, x, z ) ? 3 : surface( x, z );
		const tmp = {}, tp = new THREE.Vector3();
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			if ( me.bvh && p.x < - 36000 && me.box.distanceToPoint( p ) <= ( best ? best.distance : maxD ) ) {

				const h = me.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: tp.copy( h.point ).clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}
			return best;

		};
		const ray = new THREE.Raycaster();
		W.raycast = ( origin, dir, far ) => {

			let best = raycast( origin, dir, far );
			if ( me.solidMesh && origin.x < - 35500 && me.box.distanceToPoint( origin ) <= far ) {

				ray.set( origin, dir ); ray.far = best ? best.distance : far; ray.firstHitOnly = true;
				const h = ray.intersectObject( me.solidMesh, false );
				if ( h.length && ( ! best || h[ 0 ].distance < best.distance ) ) best = h[ 0 ];

			}
			return best;

		};

	}

	// the cliff's inland rim lies on the world's ground as drawn: set square by square as the map's streets layer comes in there
	rim() {

		const W = this.world, P = this.klint.geometry.attributes.position, A = P.array; let n = 0;
		for ( const [ key, L ] of this.rims ) {

			const x0 = A[ L[ 0 ] * 3 ], z0 = A[ L[ 0 ] * 3 + 2 ];
			if ( ! W.roads || ! W.roads.rasterAt( x0, z0 ) ) continue;
			for ( const v of L ) { const x = A[ v * 3 ], z = A[ v * 3 + 2 ], k = cellAt( Math.floor( x ), Math.floor( z ) ), o = W.heightSmooth( x, z ); A[ v * 3 + 1 ] = k < 0 ? o - 0.05 : o + ( this.Y[ v ] - o ) * Math.min( 1, this.B[ k ] / 3 ); }
			P.needsUpdate = true; this.rims.delete( key );
			if ( ++ n === 3 ) break; // a few squares a time

		}

	}

	async build() {

		const buf = await ( await fetch( './pakri/klint.bin' ) ).arrayBuffer(), W = this.world;
		const [ nv, nt, nb ] = new Int32Array( buf, 0, 7 );
		let o = 28; const V = new Float32Array( buf, o, nv * 3 ).slice(); o += nv * 12; const I = new Uint32Array( buf, o, nt * 3 ).slice(); o += nt * 12; const BL = new Float32Array( buf, o, nb * 4 ); o += nb * 16;
		this.H = new Int16Array( buf, o ).slice();
		// metres from each cell to the edge on land (3 and more: ours alone); the sea's side counts as ours
		this.B = new Uint8Array( this.H.length ).fill( 3 );
		for ( const r of DATA.own ) for ( let k = 1; k < r.length; k += 2 ) for ( let i = r[ k ]; i < r[ k ] + r[ k + 1 ]; i ++ ) {

			const q = cellAt( i, r[ 0 ] ); if ( this.H[ q ] < 300 ) continue;
			let best = 9; for ( let a = - 3; a <= 3; a ++ ) for ( let b = - 3; b <= 3; b ++ ) if ( a * a + b * b < best && cellAt( i + a, r[ 0 ] + b ) < 0 ) best = a * a + b * b;
			this.B[ q ] = Math.sqrt( best ) - 0.5 | 0;

		}
		await Promise.all( [ ...new Set( [ [ CX, CZ ], [ - 39950, 5750 ], [ - 39632, 6215 ], [ - 39700, 5500 ], [ - 39990, 5990 ], [ - 39990, 6010 ] ].map( p => W.tileKey( p[ 0 ] + 542000, 6589000 - p[ 1 ] ).join( ',' ) ) ) ].map( k => { const [ a, b ] = k.split( ',' ).map( Number ); return W.loadTerrain( a, b ); } ) );
		this.buildKlint( V, I, BL );
		this.buildPlace();
		stagger( this.group );
		this.state = 2;

	}

	buildKlint( V, I, BL ) {

		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.BufferAttribute( V, 3 ) ); g.setIndex( new THREE.BufferAttribute( I, 1 ) ); g.computeVertexNormals();
		const rock = rockTex();
		const m = new THREE.MeshStandardMaterial( { map: rock, roughness: 0.96, metalness: 0 } );
		// what a point of the cliff is made of: by its height and how steep it stands
		m.onBeforeCompile = s => {

			s.vertexShader = s.vertexShader.replace( '#include <common>', '#include <common>\nvarying vec3 vPk; varying vec3 vPkN;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvPk = position; vPkN = normal;' );
			s.fragmentShader = s.fragmentShader.replace( '#include <common>', '#include <common>\nvarying vec3 vPk; varying vec3 vPkN; float pkLift;' ).replace( '#include <map_fragment>', `
			{
				vec3 n = normalize( vPkN ), an = abs( n );
				float kx = an.x / ( an.x + an.z + 1e-4 ); kx = smoothstep( 0.3, 0.7, kx );
				vec2 q = vPk.xz;
				float side = mix( texture2D( map, vec2( q.x / 13.0, vPk.y / 9.0 ) ).g, texture2D( map, vec2( q.y / 13.0, vPk.y / 9.0 ) ).g, kx );
				float flat1 = texture2D( map, vec2( q.x + q.y * 0.6, q.y - q.x * 0.6 ) / 17.0 ).b, big = texture2D( map, q.yx / 97.0 ).g;
				float wob = ( big - 0.6 ) * 2.6, y = vPk.y + wob;
				// from the top: buff limestone, the green glauconite sandstone, dark shale, pale sandstone by the water
				vec3 c = vec3( 0.56, 0.50, 0.38 );
				c = mix( c, vec3( 0.76, 0.68, 0.52 ), smoothstep( 3.0, 5.0, y ) );
				c = mix( c, vec3( 0.23, 0.205, 0.175 ), smoothstep( 8.6, 9.4, y ) );
				c = mix( c, vec3( 0.37, 0.45, 0.35 ), smoothstep( 12.6, 13.4, y ) );
				c = mix( c, vec3( 0.86, 0.735, 0.53 ), smoothstep( 15.6, 16.6, y ) );
				c = mix( c, vec3( 0.76, 0.655, 0.475 ), smoothstep( 21.0, 22.5, y ) );
				c *= 0.42 + side * 0.86;
				// rubble on what is not steep below the ledge, grass on the top
				float steep = 1.0 - smoothstep( 0.50, 0.74, n.y );
				vec3 rub = vec3( 0.80, 0.735, 0.59 ) * ( 0.22 + flat1 * 0.95 );
				vec3 gr = mix( vec3( 0.105, 0.148, 0.042 ), vec3( 0.165, 0.205, 0.064 ), big ) * ( 0.86 + flat1 * 0.2 ); // (the world's grass, world.js)
				float gw = smoothstep( 16.0, 19.5, vPk.y + ( flat1 - 0.4 ) * 4.0 );
				vec3 fl = mix( rub, gr, gw );
				pkLift = 1.0 - gw * ( 1.0 - steep );
				c = mix( fl, c, steep );
				c *= mix( 0.5, 1.0, smoothstep( 0.1, 0.9, vPk.y ) ); // wet at the waterline
				diffuseColor.rgb *= c;
			}` );
			lift( s, 0.24, ' * pkLift' );

		};
		m.customProgramCacheKey = () => 'pakri-klint';
		// (`map` needs uvs only to be declared)
		g.setAttribute( 'uv', new THREE.BufferAttribute( new Float32Array( V.length / 3 * 2 ), 2 ) );
		this.klint = new THREE.Mesh( g, m ); this.klint.receiveShadow = true; this.klint.castShadow = true; this.group.add( this.klint );
		this.Y = new Float32Array( V.length / 3 ); this.rims = new Map();
		for ( let v = 0; v < V.length / 3; v ++ ) {

			const x = V[ v * 3 ], y = this.Y[ v ] = V[ v * 3 + 1 ], z = V[ v * 3 + 2 ], k = cellAt( Math.floor( x ), Math.floor( z ) );
			if ( k < 0 ? y > 12 : this.B[ k ] < 3 ) { const q = Math.floor( x / 60 ) + ',' + Math.floor( z / 60 ); if ( ! this.rims.has( q ) ) this.rims.set( q, [] ); this.rims.get( q ).push( v ); }

		}
		// the fallen slabs
		const R = rnd( 77 ), bg = new THREE.BoxGeometry( 1, 1, 1, 2, 1, 2 ), p = bg.attributes.position, seen = new Map();
		for ( let k = 0; k < p.count; k ++ ) { const id = [ p.getX( k ), p.getY( k ), p.getZ( k ) ].map( v => v.toFixed( 2 ) ).join(); let d = seen.get( id ); if ( ! d ) seen.set( id, d = [ R() * 0.3 - 0.15, R() * 0.3 - 0.15, R() * 0.3 - 0.15 ] ); p.setXYZ( k, p.getX( k ) + d[ 0 ], p.getY( k ) + d[ 1 ], p.getZ( k ) + d[ 2 ] ); }
		const bn = bg.toNonIndexed(); bn.computeVertexNormals(); { const q = bn.attributes.uv; for ( let k = 0; k < q.count; k ++ ) q.setXY( k, q.getX( k ) * 0.12, q.getY( k ) * 0.06 ); }
		const n = BL.length / 4, im = new THREE.InstancedMesh( bn, lit( new THREE.MeshStandardMaterial( { map: rock, color: 0xfff0d2, roughness: 0.95, metalness: 0 } ), 0.3, 1 ), n ), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
		for ( let k = 0; k < n; k ++ ) {

			const s = BL[ k * 4 + 3 ]; E.set( R() * 0.9 - 0.45, R() * 6.28, R() * 0.9 - 0.45 );
			M.compose( new THREE.Vector3( BL[ k * 4 ], BL[ k * 4 + 1 ] + s * 0.16, BL[ k * 4 + 2 ] ), Q.setFromEuler( E ), new THREE.Vector3( s * ( 0.9 + R() * 0.7 ), s * ( 0.35 + R() * 0.4 ), s * ( 0.7 + R() * 0.5 ) ) );
			im.setMatrixAt( k, M ); im.setColorAt( k, C.setScalar( 0.85 + R() * 0.4 ) );

		}
		im.receiveShadow = true; this.group.add( im );

	}

	// the lighthouse: an octagonal red foot, the round shaft with its iron hoops, the moulded crown, two galleries, the lantern
	buildTower() {

		const [ x, z, y ] = TOWER, M = new Mass(), red = 0xb84a31, iron = 0xb0362a, dark = 0x27302d, grey = 0x3c4643;
		const n = 40, uv = [], pos = [], idx = [], S = [ [ 3.42, 6.6 ], [ 3.2, 14 ], [ 3.02, 22 ], [ 2.87, 30 ], [ 2.75, 38.6 ] ];
		for ( const [ r, h ] of S ) for ( let i = 0; i <= n; i ++ ) { const a = i / n * Math.PI * 2; pos.push( x + Math.sin( a ) * r, y + h, z + Math.cos( a ) * r ); uv.push( i / n, ( h - 6.6 ) / 32 ); }
		for ( let k = 0; k + 1 < S.length; k ++ ) for ( let i = 0; i < n; i ++ ) { const a = k * ( n + 1 ) + i, b = a + n + 1; idx.push( a, a + 1, b + 1, a, b + 1, b ); }
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) ); g.setIndex( idx ); g.computeVertexNormals();
		const shaft = new THREE.Mesh( g, farSeen( new THREE.MeshStandardMaterial( { map: paintTex(), roughness: 0.9, metalness: 0 } ), 26 ) ); shaft.castShadow = shaft.receiveShadow = true;
		// the foot: white stone, eight red sides, the pale cornice
		M.turn( x, z, y, [ [ 5, - 1 ], [ 5, 0.8 ], [ 4.75, 0.9 ] ], 8, 0xd9d2c4, Math.PI / 8 );
		M.turn( x, z, y, [ [ 4.72, 0.9 ], [ 4.45, 5.5 ], [ 4.75, 5.6 ], [ 4.85, 6.0 ], [ 4.85, 6.3 ], [ 3.4, 6.9 ] ], 8, [ red, 0xd9d2c4, 0xd9d2c4, 0xd9d2c4, 0xc9c2b4 ], Math.PI / 8 );
		// the crown: rings, the cove under the gallery, the gallery's slab
		M.turn( x, z, y, [ [ 2.75, 38.5 ], [ 2.98, 38.7 ], [ 2.98, 39.1 ], [ 2.85, 39.25 ], [ 2.92, 39.9 ], [ 3.14, 40.1 ], [ 3.14, 40.45 ], [ 2.98, 40.65 ], [ 3.06, 41.2 ], [ 3.22, 41.4 ], [ 3.22, 41.75 ], [ 3.12, 41.9 ], [ 3.42, 42.2 ], [ 3.66, 42.65 ], [ 3.76, 43.1 ], [ 3.9, 43.2 ], [ 3.9, 43.6 ], [ 2.2, 43.65 ] ], 32, red );
		// the watch room (red iron), the upper gallery, the lantern's sill, the dome, the ball, the vane
		M.turn( x, z, y, [ [ 2.2, 43.6 ], [ 2.2, 45.1 ], [ 2.62, 45.35 ], [ 2.62, 45.5 ], [ 2.1, 45.52 ], [ 2.1, 45.75 ] ], 24, iron );
		M.turn( x, z, y, [ [ 2.3, 48.75 ], [ 2.3, 48.95 ], [ 2.05, 49.3 ], [ 1.5, 49.85 ], [ 0.8, 50.2 ], [ 0.3, 50.3 ], [ 0.5, 50.5 ], [ 0.55, 50.75 ], [ 0.4, 51.05 ], [ 0, 51.15 ] ], 20, dark );
		M.turn( x, z, y, [ [ 2.3, 48.75 ], [ 0, 48.8 ] ], 20, dark );
		M.bar( [ x, y + 51, z ], [ x, y + 52.4, z ], 0.07, grey ); M.bar( [ x - 0.5, y + 51.9, z ], [ x + 0.5, y + 51.9, z ], 0.05, grey ); M.bar( [ x, y + 51.9, z - 0.5 ], [ x, y + 51.9, z + 0.5 ], 0.05, grey );
		const rim = ( r, h, w, col, k = 24 ) => { for ( let i = 0; i < k; i ++ ) { const a = i / k * Math.PI * 2, b = ( i + 1 ) / k * Math.PI * 2; M.bar( [ x + Math.sin( a ) * r, y + h, z + Math.cos( a ) * r ], [ x + Math.sin( b ) * r, y + h, z + Math.cos( b ) * r ], w, col ); } };
		const posts = ( r, h0, h1, k, w, col ) => { for ( let i = 0; i < k; i ++ ) { const a = i / k * Math.PI * 2; M.bar( [ x + Math.sin( a ) * r, y + h0, z + Math.cos( a ) * r ], [ x + Math.sin( a ) * r, y + h1, z + Math.cos( a ) * r ], w, col ); } };
		rim( 3.82, 44.6, 0.07, iron ); rim( 3.82, 44.1, 0.04, iron ); posts( 3.82, 43.6, 44.6, 28, 0.045, iron );
		rim( 2.6, 46.4, 0.05, iron ); posts( 2.12, 45.7, 48.8, 12, 0.1, 0xdfe3df ); posts( 2.58, 45.4, 49, 12, 0.055, dark ); for ( const h of [ 46.9, 48, 49 ] ) rim( 2.58, h, 0.05, dark );
		// the lens, the hoops round the shaft with a window over each, the door to the south-west side
		M.turn( x, z, y, [ [ 0.3, 45.6 ], [ 0.95, 46.2 ], [ 1.05, 47.1 ], [ 0.95, 48 ], [ 0.3, 48.5 ] ], 12, 0x9fb5b2 );
		const rAt = h => { let k = 0; while ( k + 2 < S.length && h > S[ k + 1 ][ 1 ] ) k ++; return S[ k ][ 0 ] + ( S[ k + 1 ][ 0 ] - S[ k ][ 0 ] ) * ( h - S[ k ][ 1 ] ) / ( S[ k + 1 ][ 1 ] - S[ k ][ 1 ] ); };
		const pane = ( a, h, w, t, off, col, r0 ) => { const r = ( r0 || rAt( h ) ) + off, s = Math.sin( a ), c = Math.cos( a ), p = ( k, q ) => [ x + s * r + c * k, y + h + q, z + c * r - s * k ]; M.quad( p( - w / 2, 0 ), p( w / 2, 0 ), p( w / 2, t ), p( - w / 2, t ), col ); };
		for ( const h of [ 15.8, 22.9, 30, 37 ] ) {

			M.turn( x, z, y, [ [ rAt( h ) + 0.02, h - 0.1 ], [ rAt( h ) + 0.16, h - 0.1 ], [ rAt( h ) + 0.16, h + 0.12 ], [ rAt( h ) + 0.02, h + 0.12 ] ], 28, red );
			for ( const a of [ - 1.05, 2.1 ] ) { pane( a, h + 0.5, 1.15, 1.85, 0.05, red ); pane( a, h + 0.65, 0.8, 1.5, 0.08, 0x2a3a44 ); pane( a, h + 1.36, 0.8, 0.06, 0.1, 0xdad6cc ); }

		}
		{ const a = - Math.PI / 2; pane( a, 1.2, 1.9, 3, 0.1, 0xd9d2c4, 4.38 ); pane( a, 1.2, 1.4, 2.6, 0.14, 0x2b2a28, 4.38 ); for ( let k = 0; k < 4; k ++ ) { const r = 4.9 + k * 0.4, t = 1.05 - k * 0.28, p = ( q, h, e ) => [ x + Math.sin( a ) * ( r + e ) + Math.cos( a ) * q, y + h, z + Math.cos( a ) * ( r + e ) - Math.sin( a ) * q ]; M.quad( p( - 1.1, t, 0 ), p( 1.1, t, 0 ), p( 1.1, t, 0.4 ), p( - 1.1, t, 0.4 ), 0xc2bcae ); M.quad( p( - 1.1, t - 0.6, 0.4 ), p( 1.1, t - 0.6, 0.4 ), p( 1.1, t, 0.4 ), p( - 1.1, t, 0.4 ), 0xa8a294 ); } }
		const body = new THREE.Mesh( M.geo(), farSeen( new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide } ), 26 ) ); body.castShadow = body.receiveShadow = true;
		const glass = new THREE.Mesh( new THREE.CylinderGeometry( 2.08, 2.08, 3.05, 24, 1, true ).translate( x, y + 47.25, z ), farSeen( new THREE.MeshStandardMaterial( { color: 0xbcd0d2, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.38, depthWrite: false } ), 26 ) );
		glass.userData.sh = 1; glass.renderOrder = 3;
		this.tall.add( shaft, body, glass ); stagger( this.tall );

	}

	// the turbines: two instanced meshes (tower with nacelle, rotor); the rotors turn in the vertex shader
	buildMills() {

		const T = DATA.turb, wind = 0.75, A = new Mass(), B = new Mass(), white = 0xe9ecec; // the rotors look into a south-west wind
		// unit tower: 1 high, base radius 1; scaled by the instance
		A.turn( 0, 0, 0, [ [ 2.1, - 2 ], [ 2.0, 0.5 ], [ 1.65, 40 ], [ 1.25, 78 ] ], 14, white );
		for ( const [ a, b, c, d ] of [ [ [ - 1.7, 78, - 6 ], [ 1.7, 78, - 6 ], [ 1.7, 82, - 6 ], [ - 1.7, 82, - 6 ] ], [ [ - 1.5, 78.3, 4 ], [ 1.5, 78.3, 4 ], [ 1.5, 81.7, 4 ], [ - 1.5, 81.7, 4 ] ], [ [ - 1.7, 78, - 6 ], [ - 1.5, 78.3, 4 ], [ - 1.5, 81.7, 4 ], [ - 1.7, 82, - 6 ] ], [ [ 1.7, 78, - 6 ], [ 1.5, 78.3, 4 ], [ 1.5, 81.7, 4 ], [ 1.7, 82, - 6 ] ], [ [ - 1.7, 82, - 6 ], [ 1.7, 82, - 6 ], [ 1.5, 81.7, 4 ], [ - 1.5, 81.7, 4 ] ], [ [ - 1.7, 78, - 6 ], [ 1.7, 78, - 6 ], [ 1.5, 78.3, 4 ], [ - 1.5, 78.3, 4 ] ] ] ) A.quad( a, b, c, d, white );
		// the rotor for a radius of 45 m, round its own hub: a spinner and three tapering blades
		const q = ( r, k, n ) => { const a = k / n * Math.PI * 2; return [ Math.cos( a ) * r, Math.sin( a ) * r ]; };
		for ( const [ r0, z0, r1, z1 ] of [ [ 1.7, - 1, 1.6, 0.6 ], [ 1.6, 0.6, 0.1, 2 ] ] ) for ( let k = 0; k < 10; k ++ ) { const [ a, b ] = q( r0, k, 10 ), [ c, d ] = q( r0, k + 1, 10 ), [ e, f ] = q( r1, k, 10 ), [ g, h ] = q( r1, k + 1, 10 ); B.quad( [ a, b, z0 ], [ c, d, z0 ], [ g, h, z1 ], [ e, f, z1 ], white ); }
		const CH = [ [ 1.2, 0.9, 0.9 ], [ 4, 1.1, 0.8 ], [ 9, 2, 0.5 ], [ 20, 1.5, 0.35 ], [ 34, 1, 0.25 ], [ 44, 0.5, 0.12 ], [ 45, 0.1, 0.05 ] ]; // radius, half chord, half thickness
		for ( let b = 0; b < 3; b ++ ) {

			const a = b * Math.PI * 2 / 3, s = Math.sin( a ), c = Math.cos( a ), at = ( r, u, w, tw ) => { const x = u * Math.cos( tw ) - w * Math.sin( tw ), zz = u * Math.sin( tw ) + w * Math.cos( tw ); return [ x * c + r * s, - x * s + r * c, zz ]; };
			for ( let k = 0; k + 1 < CH.length; k ++ ) for ( let e = 0; e < 4; e ++ ) { const P = i => ( { r: CH[ i ][ 0 ], c: CH[ i ][ 1 ], t: CH[ i ][ 2 ], w: 0.35 * ( 1 - CH[ i ][ 0 ] / 45 ) } ), K = ( o, j ) => [ [ o.c * 0.6, 0 ], [ 0, o.t ], [ - o.c * 1.4, 0 ], [ 0, - o.t ] ][ j & 3 ], o = P( k ), p = P( k + 1 ); B.quad( at( o.r, ...K( o, e ), o.w ), at( o.r, ...K( o, e + 1 ), o.w ), at( p.r, ...K( p, e + 1 ), p.w ), at( p.r, ...K( p, e ), p.w ), white ); }

		}
		const mat = more => farSeen( new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.55, metalness: 0 } ), 34, more );
		const tw = new THREE.InstancedMesh( A.geo(), Object.assign( mat(), { side: THREE.DoubleSide } ), T.length ), rg = B.geo(), ro = new THREE.InstancedMesh( rg, Object.assign( mat( s => {

			s.uniforms.pkT = this.t;
			s.vertexShader = s.vertexShader.replace( '#include <common>', '#include <common>\nuniform float pkT; attribute vec2 aSpin;' )
				.replace( '#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat pkA = - pkT * aSpin.y + aSpin.x; mat2 pkR = mat2( cos( pkA ), sin( pkA ), - sin( pkA ), cos( pkA ) ); objectNormal.xy = pkR * objectNormal.xy;' )
				.replace( '#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xy = pkR * transformed.xy;' );

		} ), { side: THREE.DoubleSide } ), T.length );
		const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3( 0, 1, 0 ), R = rnd( 26 ), sp = new Float32Array( T.length * 2 );
		T.forEach( ( t, i ) => {

			const yaw = - wind + R() * 0.16 - 0.08, k = t[ 3 ] / 80, f = t[ 4 ] / 90; // ( + z of the model looks south-west )
			Q.setFromAxisAngle( UP, yaw );
			M.compose( new THREE.Vector3( t[ 0 ], t[ 2 ], t[ 1 ] ), Q, new THREE.Vector3( 1, k, 1 ) ); tw.setMatrixAt( i, M );
			M.compose( new THREE.Vector3( t[ 0 ] + Math.sin( yaw ) * 5.2, t[ 2 ] + 80 * k, t[ 1 ] + Math.cos( yaw ) * 5.2 ), Q, new THREE.Vector3( f, f, 1 ) ); ro.setMatrixAt( i, M );
			sp[ i * 2 ] = R() * 6.28; sp[ i * 2 + 1 ] = [ 0.8, 0.9, 1, 1.1 ][ R() * 4 | 0 ];

		} );
		rg.setAttribute( 'aSpin', new THREE.InstancedBufferAttribute( sp, 2 ) );
		tw.computeBoundingSphere(); ro.computeBoundingSphere(); tw.userData.sh = ro.userData.sh = 1; // (no shadows: main.js leaves meshes with `sh` alone)
		this.mills.add( tw, ro ); stagger( this.mills );

	}

	// the old lighthouse, the bunker tower, the mast, the houses, the ruins, the fences, the gravel yard; everything a car can hit
	buildPlace() {

		const W = this.world, M = new Mass(), S = new Mass(), G = ( x, z ) => W.ground( x, z, W.height( x, z ) + 3 ), uv = [];
		const solid = [], box = ( c, u, L, Wd, y0, h ) => solid.push( new THREE.BoxGeometry( L, h, Wd ).rotateY( - Math.atan2( u[ 1 ], u[ 0 ] ) ).translate( c[ 0 ], y0 + h / 2, c[ 1 ] ) ), cyl = ( c, r, y0, h ) => solid.push( new THREE.CylinderGeometry( r, r, h, 12 ).translate( c[ 0 ], y0 + h / 2, c[ 1 ] ) );
		const cd = 0xb9b4a8;

		// ---- stone (textured): quads with the wall's own metres for uv ----
		const sq = ( a, b, c, d, u0, u1, v0, v1 ) => { S.quad( a, b, c, d, 0xffffff ); uv.push( u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1 ); };
		// the old lighthouse of 1760: a blunt cone of plastered limestone, 8.6 m, a slab on it, the doorway to the south-east
		{

			const [ x, z, y ] = OLD, n = 36, H = [ - 3, 0, 3, 6, 8.4 ], r = [ 4.8, 4.66, 4.5, 4.36, 4.26 ], R = rnd( 5 ), wob = Array.from( { length: n }, () => R() * 0.12 - 0.06 ), topW = Array.from( { length: n }, () => - R() * 0.35 );
			const at = ( k, i ) => { const a = i / n * Math.PI * 2, q = r[ k ] + wob[ i % n ]; return [ x + Math.sin( a ) * q, y + H[ k ] + ( k === 4 ? topW[ i % n ] : 0 ), z + Math.cos( a ) * q ]; };
			for ( let k = 0; k < 4; k ++ ) for ( let i = 0; i < n; i ++ ) sq( at( k, i ), at( k, i + 1 ), at( k + 1, i + 1 ), at( k + 1, i ), i * 0.82 / 5, ( i + 1 ) * 0.82 / 5, H[ k ] / 5, H[ k + 1 ] / 5 );
			M.turn( x, z, y, [ [ 4.25, 8.2 ], [ 0, 8.35 ] ], n, 0x8f8a7d ); M.turn( x, z, y, [ [ 3.5, 8.3 ], [ 3.5, 8.65 ], [ 0, 8.7 ] ], 14, 0xa9a598 );
			const pane = ( a, h, w, t, off, col ) => { const q = 4.6 - h * 0.045 + off, s = Math.sin( a ), c = Math.cos( a ), p = ( k, e ) => [ x + s * q + c * k, y + h + e, z + c * q - s * k ]; M.quad( p( - w / 2, 0 ), p( w / 2, 0 ), p( w / 2, t ), p( - w / 2, t ), col ); };
			pane( 0.9, - 0.2, 1.5, 2.7, 0.1, 0x1d1b19 ); pane( 0.9, 2.5, 2, 0.35, 0.13, 0xa9a598 ); pane( - 1.6, 4.4, 1, 1.1, 0.1, 0x24211e ); pane( 2.6, 4.8, 0.9, 1, 0.1, 0x24211e );
			cyl( OLD, 4.7, y - 1, 10 );

		}
		// the fire control tower: 12 m of board-marked concrete, the look-out slits under its slab
		{

			const [ x, z, y ] = BUNKER;
			M.turn( x, z, y, [ [ 2.5, - 1 ], [ 2.4, 8.6 ], [ 2.75, 9 ], [ 2.75, 9.9 ], [ 2.5, 9.9 ], [ 2.5, 10.7 ], [ 2.9, 10.7 ], [ 2.9, 11.3 ], [ 2.5, 11.3 ], [ 2.5, 12.2 ], [ 2.2, 12.2 ], [ 2.2, 11.4 ], [ 0, 11.4 ] ], 18, [ 0xa7a398, 0x9b978c, 0xa9a59a, 0x9b978c, 0x1c1b1a, 0x8f8b81, 0xb1ada2, 0x8f8b81, 0xa7a398, 0xa7a398, 0x7d7a71, 0x7d7a71 ] );
			for ( const [ a, h ] of [ [ 0.4, 0.1 ], [ 2.4, 3.5 ], [ 4.4, 6 ], [ 5.6, 3 ] ] ) { const s = Math.sin( a ), c = Math.cos( a ), w = h < 1 ? 0.5 : 0.28, t = h < 1 ? 2 : 0.9, p = ( k, e ) => [ x + s * 2.54 + c * k, y + h + e, z + c * 2.54 - s * k ]; M.quad( p( - w, 0 ), p( w, 0 ), p( w, t ), p( - w, t ), 0x1c1b1a ); }
			cyl( BUNKER, 2.6, y - 1, 13 );

		}
		// the border guard's lattice mast: 36 m, red and white by turns (its height read off photographs against the lighthouse)
		{

			const [ x, z, y ] = MAST, n = 12, hh = 3, w = k => 1.5 - k * 0.075, C = [ [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ], p = ( k, i ) => [ x + C[ i & 3 ][ 0 ] * w( k ), y + k * hh, z + C[ i & 3 ][ 1 ] * w( k ) ];
			for ( let k = 0; k < n; k ++ ) { const col = ( k >> 1 ) % 2 ? 0xe6e4de : 0xc0392b; for ( let i = 0; i < 4; i ++ ) { M.bar( p( k, i ), p( k + 1, i ), 0.16, col ); M.bar( p( k, i ), p( k + 1, i + 1 ), 0.08, col ); M.bar( p( k + 1, i ), p( k + 1, i + 1 ), 0.08, col ); } }
			M.turn( x, z, y + n * hh, [ [ 1.5, 0 ], [ 1.5, 0.2 ], [ 0, 0.25 ] ], 8, 0x8b9094 ); M.turn( x, z, y + n * hh, [ [ 0.9, 0.2 ], [ 0.9, 1.6 ], [ 0, 2.2 ] ], 10, 0xe9ebea ); M.bar( [ x - 1.6, y + n * hh + 2.6, z ], [ x + 1.6, y + n * hh + 2.6, z ], 0.35, 0xe9ebea );
			box( MAST, [ 1, 0 ], 3.2, 3.2, y - 1, 8 );

		}

		// ---- the houses ----
		for ( const h of HOUSES ) {

			const [ cx, cz ] = h.c, l = Math.hypot( ...h.u ), u = [ h.u[ 0 ] / l, h.u[ 1 ] / l ], v = [ - u[ 1 ], u[ 0 ] ], a = h.L / 2, b = h.W / 2;
			const gs = [ [ a, b ], [ - a, b ], [ - a, - b ], [ a, - b ], [ 0, 0 ] ].map( ( [ p, q ] ) => G( cx + u[ 0 ] * p + v[ 0 ] * q, cz + u[ 1 ] * p + v[ 1 ] * q ) ), y0 = gs[ 4 ], lowest = Math.min( ...gs ) - 0.4;
			const P = ( p, y, q ) => [ cx + u[ 0 ] * p + v[ 0 ] * q, y0 + y, cz + u[ 1 ] * p + v[ 1 ] * q ], B = ( p, q ) => { const t = P( p, 0, q ); t[ 1 ] = lowest; return t; };
			const e = h.e, shade = new THREE.Color( h.roof ).multiplyScalar( 0.8 ).getHex(), white = 0xeceae3;
			for ( const [ p, q ] of [ [ [ - a, b ], [ a, b ] ], [ [ a, b ], [ a, - b ] ], [ [ a, - b ], [ - a, - b ] ], [ [ - a, - b ], [ - a, b ] ] ] ) M.quad( B( ...p ), B( ...q ), P( q[ 0 ], e, q[ 1 ] ), P( p[ 0 ], e, p[ 1 ] ), h.wall );
			const o = 0.4;
			if ( h.r ) {

				for ( const s of [ 1, - 1 ] ) M.tri( P( s * a, e, - b ), P( s * a, e, b ), P( s * a, h.r, 0 ), h.trim && s < 0 && h.sky ? white : h.wall );
				const dr = ( h.r - e ) / b * o;
				for ( const s of [ 1, - 1 ] ) {

					M.quad( P( - a - o, e - dr + 0.12, s * ( b + o ) ), P( a + o, e - dr + 0.12, s * ( b + o ) ), P( a + o, h.r + 0.12, 0 ), P( - a - o, h.r + 0.12, 0 ), h.roof );
					for ( const t of [ 1, - 1 ] ) M.quad( P( t * ( a + o ), e - dr - 0.12, s * ( b + o ) ), P( t * ( a + o ), e - dr + 0.13, s * ( b + o ) ), P( t * ( a + o ), h.r + 0.13, 0 ), P( t * ( a + o ), h.r - 0.12, 0 ), h.trim ? white : shade ); // the verge
					for ( let k = - a; k <= a + 0.01; k += h.L > 20 ? 3 : 1 ) M.bar( P( k, e - dr + 0.15, s * ( b + o ) ), P( k, h.r + 0.15, 0 ), 0.06, shade ); // the seams
					if ( h.sky ) for ( let k = 0; k < h.sky; k ++ ) { const t = ( k - ( h.sky - 1 ) / 2 ) * 1.9, r = f => e + ( h.r - e ) * f + 0.2, w = f => s * b * ( 1 - f ); M.quad( P( t - 0.42, r( 0.42 ), w( 0.42 ) ), P( t + 0.42, r( 0.42 ), w( 0.42 ) ), P( t + 0.42, r( 0.64 ), w( 0.64 ) ), P( t - 0.42, r( 0.64 ), w( 0.64 ) ), 0x7f99a8 ); }

				}

			} else if ( h.hip ) {

				const inr = 4.4, y1 = e + 2, y2 = y1 + 0.9, y3 = y2 + 1.9, sq4 = ( r, y ) => [ [ r, r ], [ - r, r ], [ - r, - r ], [ r, - r ] ].map( ( [ p, q ] ) => P( p, y, q ) ), A = sq4( a + 0.5, e - 0.1 ), C = sq4( inr, y1 ), D = sq4( inr, y2 ), E = sq4( inr + 0.5, y2 - 0.1 );
				for ( let k = 0; k < 4; k ++ ) { const m = ( k + 1 ) & 3; M.quad( A[ k ], A[ m ], C[ m ], C[ k ], k & 1 ? h.roof : 0xb4c0b5 ); M.quad( C[ k ], C[ m ], D[ m ], D[ k ], h.wall ); M.tri( E[ k ], E[ m ], P( 0, y3, 0 ), k & 1 ? 0xb4c0b5 : h.roof ); }
				M.quad( ...sq4( a + 0.5, e - 0.12 ), white );
				M.tri( P( - 2.6, e, a + 0.1 ), P( 2.6, e, a + 0.1 ), P( 0, e + 1.5, a + 0.1 ), h.wall ); for ( const s of [ 1, - 1 ] ) M.quad( P( s * 2.9, e - 0.05, a + 0.45 ), P( 0, e + 1.65, a + 0.45 ), P( 0, e + 1.65, inr ), P( s * 2.9, e - 0.05, inr + 3 ), h.roof ); // the pediment over the door

			} else {

				M.quad( P( - a - 0.15, e + 0.12, b + 0.15 ), P( a + 0.15, e + 0.12, b + 0.15 ), P( a + 0.15, e + 0.12, - b - 0.15 ), P( - a - 0.15, e + 0.12, - b - 0.15 ), h.roof );
				for ( const [ p, q ] of [ [ [ - a, b ], [ a, b ] ], [ [ a, b ], [ a, - b ] ], [ [ a, - b ], [ - a, - b ] ], [ [ - a, - b ], [ - a, b ] ] ] ) { const w = t => t + Math.sign( t ) * 0.15; M.quad( P( w( p[ 0 ] ), e - 0.15, w( p[ 1 ] ) ), P( w( q[ 0 ] ), e - 0.15, w( q[ 1 ] ) ), P( w( q[ 0 ] ), e + 0.12, w( q[ 1 ] ) ), P( w( p[ 0 ] ), e + 0.12, w( p[ 1 ] ) ), shade ); }
				if ( h.lattice ) for ( let k = - 3; k <= 3; k ++ ) { M.bar( P( k * 0.75, e + 0.5, - b ), P( k * 0.75, e + 0.5, b ), 0.09, white ); M.bar( P( - a, e + 0.55, k * 0.75 ), P( a, e + 0.55, k * 0.75 ), 0.09, white ); }

			}
			for ( const [ s, t, sill, w, hg, door ] of h.win ) {

				const f = ( m, k, y ) => s < 2 ? P( t + k, y, ( s ? - 1 : 1 ) * ( b + m ) ) : P( ( s === 3 ? - 1 : 1 ) * ( a + m ), y, t + k ), q = ( m, k0, k1, y, y1, col ) => M.quad( f( m, k0, y ), f( m, k1, y ), f( m, k1, y1 ), f( m, k0, y1 ), col );
				q( 0.03, - w / 2 - 0.12, w / 2 + 0.12, sill - 0.12, sill + hg + 0.12, h.trim ? white : shade ); q( 0.06, - w / 2, w / 2, sill, sill + hg, door ? 0x3a3631 : 0x31424c );
				if ( ! door && w > 1.1 ) q( 0.08, - 0.04, 0.04, sill, sill + hg, h.trim ? white : shade );

			}
			if ( h.trim ) for ( const [ p, q ] of [ [ a, b ], [ - a, b ], [ - a, - b ], [ a, - b ] ] ) M.bar( B( p, q ), P( p, e, q ), 0.16, white );
			box( h.c, u, h.L, h.W, lowest, e + y0 - lowest );

		}

		// ---- the roofless house at Majaka tee 41: limestone walls with empty windows, two gables ----
		{

			const { c, u, L, W: Wd } = RUIN, v = [ - u[ 1 ], u[ 0 ] ], y0 = G( ...c ), T = 0.6, P = ( p, y, q ) => [ c[ 0 ] + u[ 0 ] * p + v[ 0 ] * q, y0 + y, c[ 1 ] + u[ 1 ] * p + v[ 1 ] * q ];
			// a wall from A to B (local), the holes as [ from, to, sill, head ]; both faces, the top and the holes' cheeks
			const wall = ( A, B, n, h, holes ) => {

				const l = Math.hypot( B[ 0 ] - A[ 0 ], B[ 1 ] - A[ 1 ] ), d = [ ( B[ 0 ] - A[ 0 ] ) / l, ( B[ 1 ] - A[ 1 ] ) / l ], X = ( t, y, m ) => P( A[ 0 ] + d[ 0 ] * t + n[ 0 ] * m, y, A[ 1 ] + d[ 1 ] * t + n[ 1 ] * m );
				const piece = ( t0, t1, b, tp ) => { for ( const m of [ 0, T ] ) sq( X( t0, b, m ), X( t1, b, m ), X( t1, tp, m ), X( t0, tp, m ), t0 / 5, t1 / 5, b / 5, tp / 5 ); sq( X( t0, tp, 0 ), X( t1, tp, 0 ), X( t1, tp, T ), X( t0, tp, T ), t0 / 5, t1 / 5, 0, T / 5 ); for ( const t of [ t0, t1 ] ) sq( X( t, b, 0 ), X( t, b, T ), X( t, tp, T ), X( t, tp, 0 ), 0, T / 5, b / 5, tp / 5 ); };
				let t = 0; for ( const [ a, b, s, e ] of holes ) { piece( t, a, - 0.6, h ); piece( a, b, - 0.6, s ); piece( a, b, e, h ); t = b; } piece( t, l, - 0.6, h );
				return X;

			};
			const a = L / 2, b = Wd / 2, H = 3.7, win = l => [ 0.2, 0.5, 0.8 ].map( f => [ l * f - 0.6, l * f + 0.6, 1, 2.7 ] );
			wall( [ - a, b ], [ a, b ], [ 0, - 1 ], H, win( L ) ); wall( [ - a, - b ], [ a, - b ], [ 0, 1 ], H, [ [ 2, 3.2, 1, 2.7 ], [ 6.2, 7.6, - 0.2, 2.6 ], [ 10.6, 11.8, 1, 2.7 ] ] );
			for ( const s of [ - 1, 1 ] ) { const X = wall( [ s * a, - b ], [ s * a, b ], [ - s, 0 ], H, win( Wd ) ); for ( const m of [ 0, T ] ) { S.tri( X( 0.8, H, m ), X( Wd - 0.8, H, m ), X( Wd / 2, 6.6, m ), 0xffffff ); uv.push( 0, 0, Wd / 5, 0, Wd / 10, 0.6 ); } for ( const [ t0, y, t1, y1 ] of [ [ 0.8, H, Wd / 2, 6.6 ], [ Wd / 2, 6.6, Wd - 0.8, H ] ] ) sq( X( t0, y, 0 ), X( t1, y1, 0 ), X( t1, y1, T ), X( t0, y, T ), 0, 1.4, 0, T / 5 ); }
			wall( [ 0.5, - b + T ], [ 0.5, b - T ], [ 1, 0 ], 2.9, [ [ 5.5, 6.8, - 0.2, 2.2 ] ] );
			box( c, u, L, Wd, y0 - 1, 4.5 );

		}
		// the broken foundation by the car park at the road's end (OSM: historic ruins): low lumps of masonry in a ring
		{ const R = rnd( 1941 ); for ( let k = 0; k < 22; k ++ ) { const a = k / 22 * Math.PI * 2, r = 5.2 + R() * 2.6, x = - 39794 + Math.cos( a ) * r, z = 5531.5 + Math.sin( a ) * r, w = 1 + R() * 1.4, h = 0.5 + R() * 1.1, d = 0.6 + R() * 0.7, y = G( x, z ) - 0.3, t = a + 1.57 + R() * 0.6 - 0.3, c = Math.cos( t ), s = Math.sin( t ), p = ( i, j, q ) => [ x + c * i * w - s * j * d, y + q * ( h + 0.3 ), z + s * i * w + c * j * d ], C = [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ]; for ( let i = 0; i < 4; i ++ ) sq( p( ...C[ i ], 0 ), p( ...C[ i + 1 & 3 ], 0 ), p( ...C[ i + 1 & 3 ], 0.8 + R() * 0.2 ), p( ...C[ i ], 1 ), 0, w / 2.5, 0, h / 5 ); sq( p( ...C[ 0 ], 0.95 ), p( ...C[ 1 ], 0.95 ), p( ...C[ 2 ], 0.95 ), p( ...C[ 3 ], 0.95 ), 0, 0.4, 0, 0.3 ); } solid.push( new THREE.CylinderGeometry( 7, 7.5, 2, 12 ).translate( - 39794, G( - 39794, 5531.5 ) + 0.1, 5531.5 ) ); }

		// ---- the white fences: posts and two rails, off the 2023 photo (10 cm) ----
		const F = [ [ - 39953.5, 5722.8, - 39940.5, 5727.2, - 39946, 5744, - 39951.3, 5760, - 39960.3, 5757.5 ], [ - 39876, 5727.5, - 39865.5, 5712, - 39861, 5705.2, - 39835.5, 5720.5 ], [ - 39877, 5730.5, - 39851.5, 5746 ], [ - 39877, 5730.5, - 39912.5, 5745, - 39920.5, 5741.6 ], [ - 39930, 5766, - 39922, 5781, - 39911.5, 5800, - 39912.5, 5820, - 39922, 5848.7 ], [ - 39935, 5758.5, - 39930, 5766 ] ];
		for ( const f of F ) for ( let k = 0; k + 3 < f.length; k += 2 ) {

			const [ x0, z0, x1, z1 ] = f.slice( k, k + 4 ), l = Math.hypot( x1 - x0, z1 - z0 ), n = Math.max( 1, Math.round( l / 2.4 ) ); let q = null;
			for ( let i = 0; i <= n; i ++ ) { const x = x0 + ( x1 - x0 ) * i / n, z = z0 + ( z1 - z0 ) * i / n, y = G( x, z ); M.bar( [ x, y - 0.3, z ], [ x, y + 1.15, z ], 0.13, 0xf0eee8 ); if ( q ) for ( const h of [ 0.5, 1 ] ) M.bar( [ q[ 0 ], q[ 1 ] + h, q[ 2 ] ], [ x, y + h, z ], 0.1, 0xf0eee8 ); q = [ x, y, z ]; }

		}

		// ---- the yard's pale gravel, laid on the ground square by square ----
		{

			const isl = ( x, z ) => ( ( x + 39882 ) / 8.4 ) ** 2 + ( ( z - 5782.5 ) / 7.6 ) ** 2 < 1;
			const pos = [], col = [], R = rnd( 9 );
			const near = ( x, z ) => { let m = [ x, z, 1e9 ]; for ( let i = 0, j = Y.length - 1; i < Y.length; j = i ++ ) { const [ ax, az ] = Y[ j ], dx = Y[ i ][ 0 ] - ax, dz = Y[ i ][ 1 ] - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) ), px = ax + dx * t, pz = az + dz * t, d = Math.hypot( px - x, pz - z ); if ( d < m[ 2 ] ) m = [ px, pz, d ]; } return m; }; // the outline's nearest point: the squares at the edge reach to it
			for ( let x = - 39947; x < - 39836; x ++ ) for ( let z = 5736; z < 5844; z ++ ) {

				const on = inPoly( Y, x + 0.5, z + 0.5 ), is = isl( x + 0.5, z + 0.5 ); if ( ! on && ! is ) continue;
				const y = is ? 0.16 : 0.07, O = is ? null : Y, p = [ [ x, z ], [ x, z + 1 ], [ x + 1, z + 1 ], [ x + 1, z ] ]
					.map( ( [ a, b ] ) => { if ( O ) { const e = near( a, b ); if ( e[ 2 ] < 0.75 || ! inPoly( Y, a, b ) ) { a = e[ 0 ]; b = e[ 1 ]; } } return [ a, G( a, b ) + y, b ]; } ), c = is ? [ 0.30 + R() * 0.12, 0.33 + R() * 0.07, 0.15 ] : ( v => [ v, v * 0.985, v * 0.95 ] )( 0.5 + R() * 0.05 );
				for ( const i of [ 0, 1, 2, 0, 2, 3 ] ) { pos.push( ...p[ i ] ); col.push( ...c ); }

			}
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) ); g.computeVertexNormals();
			const m = new THREE.Mesh( g, new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } ) ); m.receiveShadow = true; this.group.add( m );

		}

		const all = new THREE.Mesh( M.geo(), lit( new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide } ), 0.24 ) ); all.castShadow = all.receiveShadow = true; this.group.add( all );
		const sg = S.geo(); sg.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) );
		const st = new THREE.Mesh( sg, lit( new THREE.MeshStandardMaterial( { map: stoneTex(), roughness: 0.95, metalness: 0, side: THREE.DoubleSide } ), 0.24 ) ); st.castShadow = st.receiveShadow = true; this.group.add( st );

		// ---- solid: plain boxes and cylinders ----
		cyl( TOWER, 4.9, TOWER[ 2 ] - 1, 8 ); cyl( TOWER, 3.5, TOWER[ 2 ] + 7, 40 );
		for ( const t of DATA.turb ) cyl( t, 2.1, t[ 2 ] - 2, 20 );
		const P = []; for ( const g of solid ) { const q = g.index ? g.toNonIndexed() : g; P.push( ...q.attributes.position.array ); }
		const bg = new THREE.BufferGeometry(); bg.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) );
		this.bvh = new MeshBVH( bg ); bg.boundsTree = this.bvh; bg.computeBoundingBox();
		this.box = bg.boundingBox.clone().expandByScalar( 1 );
		this.solidMesh = new THREE.Mesh( bg, new THREE.MeshBasicMaterial( { side: THREE.DoubleSide } ) ); this.solidMesh.updateMatrixWorld();

	}

}
