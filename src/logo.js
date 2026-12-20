import * as THREE from 'three';
import LOGO from './logo-data.json';
import TOWN_LOGOS from './logo-towns.json';

// The Tallinn logo (the shield with the wavy blue bands, traced from Martin's picture into src/logo-data.json) as a slowly
// turning blue-and-white hologram: the hidden "TLN-märk" tokens. One shared geometry and material, so a hundred of them
// cost nothing. The colour of the logo is #0072CE.
const H = 2.9; // height of the shield in metres

const shapes = LOGO.polys.map( p => { const s = new THREE.Shape(); p.forEach( ( [ x, y ], i ) => i ? s.lineTo( x, y ) : s.moveTo( x, y ) ); return s; } );
const geo = new THREE.ExtrudeGeometry( shapes, { depth: 0.05, bevelEnabled: false, curveSegments: 1 } );
geo.translate( 0, 0, - 0.025 ); geo.scale( H, H, H );

const holo = new THREE.ShaderMaterial( {
	uniforms: { uTime: { value: 0 } },
	transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
	vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
		void main() { vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( - mv.xyz ); vY = position.y; gl_Position = projectionMatrix * mv; }`,
	// logo blue, scan lines that run up it, a bright band that sweeps up now and then, and a white rim where it is seen edge on
	fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vY;
		void main() {
			float f = pow( 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ), 2.0 );
			float scan = 0.78 + 0.22 * sin( vY * 34.0 - uTime * 3.5 );
			float sweep = smoothstep( 0.0, 1.0, 1.0 - abs( fract( uTime * 0.28 ) * 3.6 - 1.8 - vY ) * 2.2 );
			vec3 col = mix( vec3( 0.0, 0.447, 0.808 ), vec3( 0.80, 0.93, 1.0 ), clamp( f * 0.85 + sweep * 0.6, 0.0, 1.0 ) );
			gl_FragColor = vec4( col * ( 1.0 + sweep * 0.5 ), clamp( 0.74 * scan + f * 0.26 + sweep * 0.2, 0.0, 0.97 ) );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
		}`,
} );

// white-blue outline of every piece
const edges = [];
for ( const p of LOGO.polys ) { const q = []; for ( let i = 0; i < p.length; i ++ ) { const a = p[ i ], b = p[ ( i + 1 ) % p.length ]; q.push( a[ 0 ] * H, a[ 1 ] * H, 0.03 * H, b[ 0 ] * H, b[ 1 ] * H, 0.03 * H, a[ 0 ] * H, a[ 1 ] * H, - 0.03 * H, b[ 0 ] * H, b[ 1 ] * H, - 0.03 * H ); } edges.push( ...q ); }
const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute( 'position', new THREE.Float32BufferAttribute( edges, 3 ) );
const lineMat = new THREE.LineBasicMaterial( { color: 0xd8efff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false } );

// the glow: a soft blue-white disc that always faces the camera, and a ring of light on the road under it
const glowTex = ( () => {

	const c = document.createElement( 'canvas' ); c.width = c.height = 128;
	const x = c.getContext( '2d' ), g = x.createRadialGradient( 64, 64, 0, 64, 64, 64 );
	g.addColorStop( 0, 'rgba(235,247,255,0.85)' ); g.addColorStop( 0.25, 'rgba(70,165,255,0.5)' ); g.addColorStop( 0.6, 'rgba(0,114,206,0.16)' ); g.addColorStop( 1, 'rgba(0,114,206,0)' );
	x.fillStyle = g; x.fillRect( 0, 0, 128, 128 );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; return t;

} )();
const glowMat = new THREE.SpriteMaterial( { map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0.85 } );
const ringGeo = new THREE.RingGeometry( 1.15, 1.4, 40 ).rotateX( - Math.PI / 2 );
const ringMat = new THREE.MeshBasicMaterial( { color: 0x49a9ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide } );
const beamGeo = new THREE.CylinderGeometry( 0.05, 0.05, 1.6, 6, 1, true ).translate( 0, 0.8, 0 );

export const HOLO_HEIGHT = 2.2; // the middle of the shield above the road

// Keila's and Paldiski's tokens (badges.js TOWNS): the same hologram in the colours of the town's own emblem (src/logo-towns.json, traced by
// scripts/poi/town-logos.py). Built the first time one comes near, one geometry and one material a town.
const towns = {}; let townGlow = null;
function townParts( id ) {

	if ( towns[ id ] ) return towns[ id ];
	const L = TOWN_LOGOS[ id ], pos = [], nor = [], col = [], line = [], c = new THREE.Color();
	L.polys.forEach( ( p, k ) => {

		const s = new THREE.Shape(); p.forEach( ( [ x, y ], i ) => i ? s.lineTo( x, y ) : s.moveTo( x, y ) );
		// the pieces lie a little before one another, so nothing flickers where they touch
		const g = new THREE.ExtrudeGeometry( s, { depth: 0.05, bevelEnabled: false, curveSegments: 1 } ).toNonIndexed(); g.translate( 0, 0, - 0.025 ); g.scale( H, H, H );
		pos.push( ...g.attributes.position.array ); nor.push( ...g.attributes.normal.array ); c.set( L.cols[ k ] );
		for ( let i = 0; i < g.attributes.position.count; i ++ ) col.push( c.r, c.g, c.b );
		p.forEach( ( a, i ) => { const b = p[ ( i + 1 ) % p.length ]; line.push( a[ 0 ] * H, a[ 1 ] * H, 0.03 * H, b[ 0 ] * H, b[ 1 ] * H, 0.03 * H, a[ 0 ] * H, a[ 1 ] * H, - 0.03 * H, b[ 0 ] * H, b[ 1 ] * H, - 0.03 * H ); } );

	} );
	const g = new THREE.BufferGeometry(), f = ( n, a ) => g.setAttribute( n, new THREE.Float32BufferAttribute( a, 3 ) );
	f( 'position', pos ); f( 'normal', nor ); f( 'tint', col );
	const m = holo.clone(); m.uniforms.uTime = holo.uniforms.uTime;
	m.vertexShader = 'attribute vec3 tint; varying vec3 vT;\n' + holo.vertexShader.replace( 'void main() {', 'void main() { vT = tint;' );
	m.fragmentShader = 'varying vec3 vT;\n' + holo.fragmentShader.replace( 'vec3( 0.0, 0.447, 0.808 )', 'vT' ).replace( '0.74 * scan', '0.86 * scan' ).replace( 'f * 0.85 + sweep * 0.6', 'f * 0.85 + sweep * 0.35' );
	const l = new THREE.BufferGeometry(); l.setAttribute( 'position', new THREE.Float32BufferAttribute( line, 3 ) );
	return towns[ id ] = { geo: g, mat: m, line: l };

}

// a token: group.userData.holo is the part that turns and bobs. Positioned by the caller at the road.
export function makeLogoToken( town ) {

	const g = new THREE.Group(), h = new THREE.Group();
	const T = town && townParts( town );
	h.add( new THREE.Mesh( T ? T.geo : geo, T ? T.mat : holo ), new THREE.LineSegments( T ? T.line : lineGeo, lineMat ) );
	const s = new THREE.Sprite( T ? ( townGlow = townGlow || Object.assign( glowMat.clone(), { opacity: 0.38 } ) ) : glowMat ); // (the fine drawing of a town's emblem drowned in the full glow) s.scale.set( 6.5, 6.5, 1 ); h.add( s );
	h.position.y = HOLO_HEIGHT;
	const ring = new THREE.Mesh( ringGeo, ringMat ); ring.position.y = 0.12;
	const beam = new THREE.Mesh( beamGeo, ringMat );
	g.add( h, ring, beam );
	g.userData.holo = h;
	g.traverse( m => { m.userData.sh = 1; m.renderOrder = 9; m.frustumCulled = false; } );
	return g;

}

export const logoTime = t => { holo.uniforms.uTime.value = t; };
