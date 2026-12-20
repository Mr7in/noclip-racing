// The Hiireform aero discs (Martin, 20 Dec 2026: discs in the open aero disc style, our own brand name, on the front wheels only,
// because it is the front brakes that need the cooling). Drawn here, no file: one flat plate per design with real openings
// the rim and the brake show through, its lettering in the plate's own picture, so a disc is one draw.
//   frame: radius 1, the axle along X, the face towards +X, its back at x = 0. Scaled evenly to the rim by car.js setAero.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const DEPTH = 0.022, BEVEL = 0.012;
export const DISC_T = DEPTH + 2 * BEVEL; // the plate's thickness at radius 1
const TAU = Math.PI * 2;
// the openings of each design, as closed outlines of [ x, y ]; way: 1 or -1, so that a car's two sides sweep the same way
const slot = ( n, r0, r1, half, sweep, way ) => Array.from( { length: n }, ( _, i ) => {

	const a0 = i / n * TAU, up = [], dn = [], N = 10;
	for ( let k = 0; k <= N; k ++ ) {

		const u = k / N, r = r0 + ( r1 - r0 ) * u, w = half * Math.sqrt( Math.max( 0, 1 - ( 2 * u - 1 ) ** 6 ) ) * ( 0.55 + 0.45 * u ), a = a0 + way * sweep * u * u, d = w / r;
		up.push( [ Math.cos( a + d ) * r, Math.sin( a + d ) * r ] ); if ( k && k < N ) dn.push( [ Math.cos( a - d ) * r, Math.sin( a - d ) * r ] );

	}
	return [ ...up, ...dn.reverse() ];

} );
const holes = ( n, r, s ) => Array.from( { length: n }, ( _, i ) => Array.from( { length: 14 }, ( _, k ) => [ Math.cos( i / n * TAU ) * r + Math.cos( k / 14 * TAU ) * s, Math.sin( i / n * TAU ) * r + Math.sin( k / 14 * TAU ) * s ] ) );
const DESIGN = {
	discs: { cut: way => slot( 14, 0.5, 0.89, 0.052, 0.42, way ), base: '#c4c8ce', ink: '#15171a', text: 0.335, size: 62, metal: 0.75, rough: 0.34 },
	dslot: { cut: () => slot( 10, 0.48, 0.89, 0.045, 0, 1 ), base: '#1a1c20', ink: '#f2f4f7', text: 0.335, size: 62, metal: 0.35, rough: 0.38 },
	dring: { cut: () => holes( 24, 0.87, 0.05 ), base: '#eceef1', ink: '#15171a', text: 0.58, size: 92, metal: 0.1, rough: 0.36 },
};
const GEO = new Map(), MAT = new Map();
function geometry( id, way ) {

	const key = id + way; if ( GEO.has( key ) ) return GEO.get( key );
	const s = new THREE.Shape(); s.absarc( 0, 0, 1 - BEVEL, 0, TAU );
	for ( const o of DESIGN[ id ].cut( way ) ) { const h = new THREE.Path(); h.setFromPoints( o.map( p => new THREE.Vector2( ...p ) ) ); h.closePath(); s.holes.push( h ); }
	const g = new THREE.ExtrudeGeometry( s, { depth: DEPTH, bevelEnabled: true, bevelSize: BEVEL, bevelThickness: BEVEL, bevelSegments: 2, curveSegments: 56 } ).translate( 0, 0, BEVEL );
	// the picture lies flat on the face; the edges take the plain colour from its corner
	const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
	for ( let i = 0; i < P.count; i ++ ) N.getZ( i ) > 0.9 ? U.setXY( i, P.getX( i ) / 2 + 0.5, P.getY( i ) / 2 + 0.5 ) : U.setXY( i, 0.01, 0.01 );
	g.clearGroups();
	const cap = new THREE.CylinderGeometry( 0.135, 0.155, 0.035, 28 ).rotateX( Math.PI / 2 ).translate( 0, 0, DISC_T + 0.016 ).toNonIndexed(), cu = cap.attributes.uv;
	for ( let i = 0; i < cu.count; i ++ ) cu.setXY( i, 0.01, 0.01 );
	const out = mergeGeometries( [ g, cap ] ).rotateY( Math.PI / 2 );
	GEO.set( key, out ); return out;

}
// the plate's picture: the plain colour with fine turning marks, HIIREFORM round the top, a small mouse under it
function material( id ) {

	if ( MAT.has( id ) ) return MAT.get( id );
	const D = DESIGN[ id ], S = 1024, c = document.createElement( 'canvas' ); c.width = c.height = S; const g = c.getContext( '2d' );
	g.fillStyle = D.base; g.fillRect( 0, 0, S, S ); g.translate( S / 2, S / 2 );
	g.strokeStyle = D.ink; g.lineWidth = 1.5; g.globalAlpha = 0.05; for ( let r = 90; r < S / 2; r += 5 ) { g.beginPath(); g.arc( 0, 0, r, 0, TAU ); g.stroke(); } g.globalAlpha = 1;
	const R = D.text * S / 2, word = 'HIIREFORM';
	g.fillStyle = D.ink; g.font = `italic 800 ${ D.size }px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
	const gap = D.size * 0.1, W = [ ...word ].map( q => g.measureText( q ).width + gap ), all = W.reduce( ( a, b ) => a + b, 0 );
	let x = - all / 2; [ ...word ].forEach( ( q, i ) => { const a = ( x + W[ i ] / 2 ) / R; x += W[ i ]; g.save(); g.rotate( a ); g.fillText( q, 0, - R ); g.restore(); } );
	// the mouse, from the side: a drop of a body, an ear, an eye, a long tail
	g.save(); g.translate( 0, R ); g.scale( D.size / 50, D.size / 50 );
	g.beginPath(); g.moveTo( - 42, 12 ); g.quadraticCurveTo( - 20, - 24, 12, - 18 ); g.quadraticCurveTo( 30, - 14, 30, 2 ); g.quadraticCurveTo( 30, 14, 18, 14 ); g.lineTo( - 36, 14 ); g.closePath(); g.fill();
	g.beginPath(); g.ellipse( - 12, - 14, 7, 9, - 0.4, 0, TAU ); g.fill();
	g.strokeStyle = D.ink; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo( 26, 12 ); g.bezierCurveTo( 46, 18, 44, - 8, 62, - 4 ); g.stroke();
	g.fillStyle = D.base; g.beginPath(); g.arc( - 25, - 1, 2.8, 0, TAU ); g.fill(); g.restore();
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	const m = new THREE.MeshStandardMaterial( { map: t, metalness: D.metal, roughness: D.rough } ); MAT.set( id, m ); return m;

}
// side: 1 = the wheel on +X. The other side is the same plate turned half round, its openings swept the other way
export function discMesh( id, side = 1 ) {

	if ( ! DESIGN[ id ] ) return null;
	const m = new THREE.Mesh( geometry( id, side ), material( id ) );
	if ( side < 0 ) m.rotation.y = Math.PI;
	m.castShadow = false; m.receiveShadow = true; m.userData.shared = true; m.userData.aero = 1;
	return m;

}
