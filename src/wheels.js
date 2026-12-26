// Tuning shop wheels (19 Dec 2026): sixteen rims and whole wheels from Sketchfab in one file, public/models/wheels.glb
// (scripts/models/build-wheels.mjs), put on any car in place of its own wheels. See .claude/rules/tuning.md.
//   wheel frame: the axle along X, the outer face towards +X, the hub at the origin
//   a rim comes with radius 1 at its lip: the tyre round it is made here to the car's own tyre radius and width
//   a `whole` wheel comes with radius 1 at the tread and is only scaled
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import DATA from './wheels-data.json';

export const WHEEL_DATA = DATA;
export const WHEEL_IDS = Object.keys( DATA );
export const wheelName = id => DATA[ id ] ? DATA[ id ].name : '';

// stance steps (garage rows): rim size as a share of the tyre's radius, width and track as factors / metres, camber in radians
export const RIM_SIZE = [ 0.64, 0.7, 0.76, 0.82 ];
export const WIDTHS = [ 1, 1.1, 1.2 ];
// The garage shows real sizes (Martin, 23 Dec 2026): rims in whole inches, tyres in mm as they are sold (..5), worked out from the
// car's own tyres and drawn at exactly that size. The steps above stay the stored choice. An inch size is the bead seat; the lip
// drawn stands 15 mm outside it. Both axles take one rim size; the tyres get two widths only where they differ by 12 mm or more.
const LIP = 0.015, tyreMm = m => Math.round( ( m * 1000 - 5 ) / 10 ) * 10 + 5;
export function wheelSizes( wheels ) {

	const mid = ( k, a, b ) => ( wheels[ a ][ k ] + wheels[ b ][ k ] ) / 2;
	const R = ( mid( 'r', 0, 1 ) + mid( 'r', 2, 3 ) ) / 2, f = mid( 'w', 0, 1 ), b = mid( 'w', 2, 3 ), one = Math.abs( f - b ) < 0.012;
	const inch = RIM_SIZE.map( k => Math.round( 2 * ( R * k - LIP ) / 0.0254 ) );
	const mm = WIDTHS.map( k => ( one ? [ ( f + b ) / 2, ( f + b ) / 2 ] : [ f, b ] ).map( w => tyreMm( w * k ) ) );
	return { inch, mm, lip: inch.map( i => i * 0.0254 / 2 + LIP ),
		rimNames: inch.map( i => i + '"' ), tyreNames: mm.map( ( [ p, q ] ) => ( p === q ? p : p + '/' + q ) + ' mm' ) };

}
export const OFFSETS = [ 0, 0.012, 0.024, 0.036 ];
export const CAMBERS = [ 0, 0.035, 0.07, 0.11 ]; // 0, 2, 4 and about 6 degrees, the top leaning in

const packs = {}, nodes = {};
// a file is fetched the first time one of its wheels is wanted (2 MB nobody needs on a factory car): wheels.glb the tuning shop's sixteen,
// wheels2.glb the daily streak's (`f: 2` in the data)
const fileOf = id => DATA[ id ] && DATA[ id ].f ? 'wheels' + DATA[ id ].f : 'wheels';
export function wheelPack( id, dir = './models/' ) {

	const f = fileOf( id );
	if ( packs[ f ] ) return packs[ f ];
	const loader = new GLTFLoader(); loader.setMeshoptDecoder( MeshoptDecoder );
	return packs[ f ] = loader.loadAsync( dir + f + '.glb' ).then( g => {

		g.scene.updateMatrixWorld( true );
		g.scene.traverse( o => { if ( o.isMesh ) { o.userData.shared = true; if ( o.material.map ) o.material.map.anisotropy = 8; } } );
		for ( const n of g.scene.children ) if ( n.name.startsWith( 'w_' ) ) nodes[ n.name.slice( 2 ) ] = n;
		return true;

	} ).catch( e => { console.warn( 'wheels', e ); delete packs[ f ]; return false; } );

}
export const wheelsReady = id => !! nodes[ id ];

const RUBBER = new THREE.MeshStandardMaterial( { color: 0x0b0b0c, roughness: 0.86, metalness: 0 } ); RUBBER.name = 'tyre';
const DISC = new THREE.MeshStandardMaterial( { color: 0x8d9094, metalness: 0.9, roughness: 0.42 } ); DISC.name = 'disc';
const CALIPER = new THREE.MeshStandardMaterial( { color: 0xb3161c, metalness: 0.25, roughness: 0.4 } ); CALIPER.name = 'caliper';

const TYRES = new Map();
// a tyre of outer radius R and width W round a rim of radius r: square shoulders, a sidewall that swells a little,
// the bead tucked 6 mm inside the rim's lip. Revolved round the axle.
function tyreGeo( R, W, r ) {

	const key = [ R, W, r ].map( v => v.toFixed( 3 ) ).join();
	if ( TYRES.has( key ) ) return TYRES.get( key );
	const h = W / 2, sh = Math.min( 0.028, ( R - r ) * 0.45 ), bulge = Math.min( 0.012, ( R - r ) * 0.16 ), pts = [];
	const add = ( x, y ) => pts.push( new THREE.Vector2( y, x ) ); // Lathe: ( radius, along the axis )
	add( - h * 0.86, r - 0.006 ); add( - h * 0.93, r + 0.004 );
	const mid = ( r + R - sh ) / 2;
	add( - h - bulge, mid );
	for ( let i = 0; i <= 5; i ++ ) { const a = i / 5 * Math.PI / 2; add( - h + sh - Math.cos( a ) * sh, R - sh + Math.sin( a ) * sh ); }
	// three grooves round the tread, 5 mm deep
	for ( const k of [ - 0.5, 0, 0.5 ] ) { const x = k * ( h - sh ), g = Math.min( 0.006, W * 0.03 ); add( x - g, R ); add( x - g * 0.6, R - 0.005 ); add( x + g * 0.6, R - 0.005 ); add( x + g, R ); }
	for ( let i = 5; i >= 0; i -- ) { const a = i / 5 * Math.PI / 2; add( h - sh + Math.cos( a ) * sh, R - sh + Math.sin( a ) * sh ); }
	add( h + bulge, mid ); add( h * 0.93, r + 0.004 ); add( h * 0.86, r - 0.006 );
	const g = new THREE.LatheGeometry( pts, 40 ).rotateZ( - Math.PI / 2 );
	TYRES.set( key, g );
	return g;

}

// One tuned wheel for a car's corner. o: { R tyre radius, W tyre width (metres), size / width steps or lip / mm (wheelSizes), side (+1 the car's
// left: face to +X, -1 right), front, mats: a Map the caller keeps so a car's four wheels share one set of materials }.
// Returns { spin: what turns with the wheel, still: brake caliper for the pivot (null on a whole wheel), rims: materials that
// take the rim colour }, or null when the pack is not in yet.
export function tunedWheel( id, o ) {

	const D = DATA[ id ], src = nodes[ id ];
	if ( ! D || ! src ) return null;
	const R = o.R, W = o.mm ? o.mm / 1000 : o.W * WIDTHS[ o.width || 0 ], mats = o.mats || new Map(), rims = [];
	const spin = new THREE.Group(), turn = new THREE.Group(); // turn: the right-hand side is the left one turned round
	if ( o.side < 0 ) turn.rotation.y = Math.PI;
	spin.add( turn );
	const m = src.clone( true );
	m.traverse( x => {

		if ( ! x.isMesh ) return;
		x.castShadow = true;
		if ( ! mats.has( x.material ) ) { const c = x.material.clone(); if ( ! D.whole ) c.side = THREE.DoubleSide; /* a barrel is seen from inside through the spokes */ c.userData.rim0 = { color: c.color.clone(), map: c.map }; mats.set( x.material, c ); }
		x.material = mats.get( x.material );

	} );
	// rubber, disc and caliper: this car's own copies too (the game and the showroom light them differently)
	const mine = k => { if ( ! mats.has( k ) ) mats.set( k, k.clone() ); return mats.get( k ); };
	const paint = D.paint || [];
	for ( const c of mats.values() ) if ( c.userData.rim0 && paint.includes( c.name.split( ':' )[ 1 ] ) && ! rims.includes( c ) ) rims.push( c );
	let still = null; const brake = [];
	if ( D.whole ) {

		// scaled to the car's tyre radius and the chosen width (mm); without one it keeps its own shape within 80..125 % of the tyre
		const w = o.mm ? W : Math.min( W * 1.25, Math.max( W * 0.8, D.w * R ) );
		m.scale.set( w / D.w, R, R );
		turn.add( m );

	} else {

		const r = o.lip || R * RIM_SIZE[ o.size ?? 1 ];
		m.scale.set( W * 0.94 / D.w, r, r );
		turn.add( m );
		const tyre = new THREE.Mesh( tyreGeo( R, W, r ), mine( RUBBER ) ); tyre.castShadow = true; tyre.userData.shared = true; turn.add( tyre );
		// what shows between the spokes: a brake disc that turns and the caliper that does not
		const dr = r * ( o.front ? 0.8 : 0.72 );
		const disc = new THREE.Mesh( new THREE.CylinderGeometry( dr, dr, 0.016, 32 ).rotateZ( Math.PI / 2 ), mine( DISC ) ); disc.position.x = - W * 0.08;
		if ( o.brakes !== false ) { turn.add( disc ); brake.push( disc ); }
		still = new THREE.Group(); if ( o.side < 0 ) still.rotation.y = Math.PI;
		const a0 = o.front ? - 0.5 : Math.PI - 0.4, a1 = o.front ? 0.5 : Math.PI + 0.4, sh = new THREE.Shape();
		sh.absarc( 0, 0, dr + 0.012, a0, a1, false ); sh.absarc( 0, 0, dr * 0.6, a1, a0, true ); sh.closePath();
		// drawn in ( z, y ), pushed out along the axle; on the right-hand wheel the half turn would put it behind the axle
		const cal = new THREE.Mesh( new THREE.ExtrudeGeometry( sh, { depth: 0.05, bevelEnabled: false, curveSegments: 10 } ).rotateY( - Math.PI / 2 ), mine( CALIPER ) );
		cal.position.x = - W * 0.08 + 0.025; if ( o.side < 0 ) cal.rotation.x = Math.PI;
		if ( o.brakes !== false ) { still.add( cal ); brake.push( cal ); }

	}

	return { spin, still, rims, whole: !! D.whole, brake }; // brake: the disc and caliper, hidden when the car has tuned ones on (car.js setEngine)

}
// rim colour on a tuned wheel's paintable materials: null = as the wheel came
export function paintRims( rims, hex ) {

	for ( const c of rims ) { const z = c.userData.rim0; if ( hex === null || hex === undefined ) { c.color.copy( z.color ); c.map = z.map; } else { c.color.setHex( hex ); c.map = null; } c.needsUpdate = true; }

}
