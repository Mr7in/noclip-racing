import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHARGERS } from './charge-stations.js';
import { stagger } from './reveal.js';

// The chargers themselves (Martin, 19 Dec 2026; .claude/rules/charging.md): one charger between two stalls at the cars' noses,
// a slim post for 22 kW plugs, a cabinet with a screen and two cables for fast ones, a sign with the brand and the power at
// the end of a fast station, the EV mark painted on every stall. Built when the car comes near, like the fuel stations;
// solid for the car. Names are plain lettering, never the brands' logos.

// Colours off photos of the real chargers (19 Dec 2026: Enefit's green cabinets, Ignitis ON black with blue and yellow,
// Elektrum white with yellow sides, Eleport silver and black, Terminal's teal) and, for the fuel chains, their stations in
// fuel-kit.js. `?` marks a brand whose charger no photo was found of: plain white with the name.
const LOOK = {
	Enefit: { body: 0x1f9d3a, side: 0x17802e, ink: '#ffffff', sign: 0x1f9d3a, name: 'enefit' },
	Alexela: { body: 0xf1f3f4, side: 0x1f9ad6, ink: '#ffffff', sign: 0x1f9ad6, name: 'ALEXELA' },
	eTerminal: { body: 0xf1f3f4, side: 0x12a5a0, ink: '#ffffff', sign: 0x12a5a0, name: 'eTerminal' },
	Eleport: { body: 0xd5d9dc, side: 0x22262b, ink: '#ffffff', sign: 0x22262b, name: 'eleport' },
	'Elektrum Drive': { body: 0xf1f3f4, side: 0xffb71b, ink: '#22262b', sign: 0xffb71b, name: 'elektrum DRIVE' },
	'Ignitis ON': { body: 0x17191d, side: 0x1f62ff, ink: '#ffdd00', sign: 0x17191d, name: 'ignitis ON' },
	Lidl: { body: 0xf1f3f4, side: 0x0050aa, ink: '#ffe600', sign: 0x0050aa, name: 'LIDL' },
	'Circle K': { body: 0xf1f3f4, side: 0xda291c, ink: '#ffffff', sign: 0xda291c, name: 'CIRCLE K' },
	Neste: { body: 0xf1f3f4, side: 0x0056a4, ink: '#ffffff', sign: 0x0056a4, name: 'NESTE' },
}; // ? LIFF, VOOL, EuroPark, Allego, Elinta Charge, Cloudics
const plain = n => ( { body: 0xf1f3f4, side: 0x3a4048, ink: '#ffffff', sign: 0x3a4048, name: n } );

const NEAR = 320;
// Drawn from here (m), and the small parts and lettering from here. A charger is 2 m tall: ten pixels at 170 m. One draw call a
// station when far, four when near (perf gate, 19 Dec 2026: the first version cost the phone tier 7 % at Kristiine).
const FAR = { full: 170, lite: 110 }, DETAIL = { full: 60, lite: 40 };

// every station's boxes and cables share one material, the colours in the vertices, a little of their own light like paint()
let SHEET = null;
function sheetMat() {

	if ( SHEET ) return SHEET;
	SHEET = new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.45 } );
	SHEET.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace( '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vColor.rgb * 0.26;' ); };
	SHEET.customProgramCacheKey = () => 'charge-sheet';
	return SHEET;

}

// the lettering of a brand and a power on one small texture: the name in the upper half, the kilowatts in the lower
const TXT = {};
function textMat( name, kw, ink ) {

	const key = name + kw; if ( TXT[ key ] ) return TXT[ key ];
	const c = document.createElement( 'canvas' ); c.width = 256; c.height = 128; const g = c.getContext( '2d' );
	g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
	let px = 58; do g.font = `700 ${px}px Arial, Helvetica, sans-serif`; while ( g.measureText( name ).width > 246 && ( px -= 2 ) > 16 );
	g.fillText( name, 128, 34 ); g.font = '700 48px Arial, Helvetica, sans-serif'; g.fillText( kw + ' kW', 128, 98 );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return TXT[ key ] = new THREE.MeshBasicMaterial( { map: t, transparent: true, alphaTest: 0.4 } );

}

// the mark on a stall: white outline, a car with a plug; fast stations stand on green paint, as on the orthophoto
const MARK = {};
function markMat( green ) {

	if ( MARK[ green ] ) return MARK[ green ];
	const c = document.createElement( 'canvas' ); c.width = 128; c.height = 256; const g = c.getContext( '2d' );
	if ( green ) { g.fillStyle = 'rgba(58,150,92,0.78)'; g.fillRect( 0, 0, 128, 256 ); }
	g.strokeStyle = g.fillStyle = 'rgba(244,246,246,0.95)'; g.lineWidth = 6; g.lineJoin = g.lineCap = 'round';
	g.beginPath(); g.moveTo( 2, 2 ); g.lineTo( 2, 254 ); g.moveTo( 126, 2 ); g.lineTo( 126, 254 ); g.stroke();
	// (drawn with its foot towards the stall's open end: read by the driver coming in)
	g.beginPath(); g.moveTo( 30, 150 ); g.lineTo( 36, 128 ); g.lineTo( 46, 108 ); g.lineTo( 82, 108 ); g.lineTo( 92, 128 ); g.lineTo( 98, 150 ); g.closePath(); g.stroke();
	g.beginPath(); g.arc( 44, 152, 8, 0, 7 ); g.arc( 84, 152, 8, 0, 7 ); g.fill();
	g.beginPath(); g.moveTo( 64, 160 ); g.lineTo( 64, 186 ); g.stroke(); g.fillRect( 52, 184, 24, 16 ); g.fillRect( 55, 198, 5, 12 ); g.fillRect( 68, 198, 5, 12 );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return MARK[ green ] = new THREE.MeshStandardMaterial( { map: t, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 14 } );

}

export class Charge {

	constructor( world, scene ) {

		this.world = world; this.group = new THREE.Group(); scene.add( this.group ); this.lite = false; // main.js applyDetail: the light tiers
		this.items = CHARGERS.map( c => ( { c, state: 0, mesh: null, bvh: null, box: null } ) );
		this.solid = []; // the built ones: the nearest-point test looks at these only
		this.hook();
		window.__charge = this; // for the test tools

	}

	hook() {

		const W = this.world, closest = W.closest.bind( W ), me = this, tmp = {};
		W.closest = ( p, maxD, target ) => {

			let best = closest( p, maxD, target );
			for ( const it of me.solid ) {

				if ( it.box.distanceToPoint( p ) > ( best ? best.distance : maxD ) ) continue;
				const h = it.bvh.closestPointToPoint( p, tmp, 0, best ? best.distance : maxD );
				if ( h && h.distance < ( best ? best.distance : maxD ) ) { best = { point: h.point.clone(), distance: h.distance }; if ( target ) target.copy( h.point ); }

			}

			return best;

		};

	}

	update( x, z ) {

		for ( const it of this.items ) {

			const dx = x - it.c.x, dz = z - it.c.z;
			if ( it.state === 0 ) {

				if ( Math.abs( dx ) > NEAR || Math.abs( dz ) > NEAR ) continue;
				it.state = 1;
				const [ tx, ty ] = this.world.tileKey( it.c.x + 542000, - it.c.z + 6589000 );
				this.world.loadTerrain( tx, ty ).then( () => this.build( it ) ).catch( e => { console.warn( 'charge', e ); it.state = 0; } );

			} else if ( it.mesh ) {

				const d = Math.hypot( dx, dz ), q = this.lite ? 'lite' : 'full', see = d < FAR[ q ], near = d < DETAIL[ q ];
				if ( it.mesh.visible !== see ) it.mesh.visible = see;
				if ( it.near !== near ) { it.near = near; it.mesh.traverse( o => { if ( o.userData.detail ) o.visible = near; } ); }

			}

		}

	}

	build( it ) {

		const W = this.world, c = it.c, L = LOOK[ c.brand ] || plain( c.brand ), grp = new THREE.Group(), solid = [], big = [], small = [], text = [], col = new THREE.Color();
		const vx = - c.uz, vz = c.ux, yaw = Math.atan2( c.ux, c.uz ), n = c.s.length, fast = c.kw >= 50;
		const tint = ( g, hex, detail ) => { col.setHex( hex ); const k = g.attributes.position.count, a = new Float32Array( k * 3 ); for ( let i = 0; i < k; i ++ ) col.toArray( a, i * 3 ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); g.deleteAttribute( 'uv' ); ( detail ? small : big ).push( g ); };
		// a box at (x, z): w across the stalls, h up from y, l along u; a, b: its place off (x, z) along u and across
		const box = ( x, z, w, h, l, a, y, b, hex, hard, detail ) => {

			const g = new THREE.BoxGeometry( w, h, l ); g.rotateY( yaw ); g.translate( x + c.ux * a + vx * b, y + h / 2, z + c.uz * a + vz * b );
			tint( g, hex, detail ); if ( hard ) solid.push( g );

		};
		// a plate of lettering `wid` wide that faces the stalls (side 1) or away from them (-1): row 0 the name, 1 the power, 2 both
		const letters = ( x, z, row, wid, a, y, side = 1 ) => {

			const g = new THREE.PlaneGeometry( wid, wid * ( row === 2 ? 0.5 : 0.25 ) ), uv = g.attributes.uv;
			if ( row < 2 ) for ( let i = 0; i < uv.count; i ++ ) uv.setY( i, uv.getY( i ) / 2 + ( row ? 0 : 0.5 ) );
			g.rotateY( yaw + ( side > 0 ? Math.PI : 0 ) ); g.translate( x + c.ux * a, y, z + c.uz * a ); text.push( g );

		};
		const mBody = L.body, mSide = L.side, mDark = 0x17191d, mGrey = 0x8f959a, mLit = 0x9fd8ea;
		// one charger between two stalls, at their head
		for ( let i = 0; i < n; i += 2 ) {

			const p = c.s[ i ], q = c.s[ i + 1 ] || p, hx = ( p[ 0 ] + q[ 0 ] ) / 2 + c.ux * ( c.d / 2 + 0.3 ), hz = ( p[ 1 ] + q[ 1 ] ) / 2 + c.uz * ( c.d / 2 + 0.3 ), y = W.height( hx, hz );
			box( hx, hz, fast ? 1.1 : 0.5, 0.35, fast ? 0.8 : 0.4, 0, y - 0.2, 0, mGrey, false, true ); // the concrete foot
			if ( fast ) {

				const H = c.kw >= 200 ? 2.25 : 1.9;
				box( hx, hz, 0.62, H, 0.56, 0, y + 0.1, 0, mBody, true );
				for ( const s of [ - 1, 1 ] ) {

					box( hx, hz, 0.1, H + 0.04, 0.6, 0, y + 0.1, s * 0.36, mSide );
					box( hx, hz, 0.1, 0.22, 0.14, - 0.22, y + 0.95, s * 0.46, mDark, false, true ); // the plug in its holster
					// the cable: from the cabinet's foot up to the plug in one slack loop
					const P = [ [ - 0.12, 1.75 ], [ - 0.34, 1.1 ], [ - 0.36, 0.45 ], [ - 0.2, 0.3 ], [ - 0.22, 0.95 ] ].map( ( [ a, h ], k ) => new THREE.Vector3( hx + c.ux * a + vx * s * ( 0.44 + 0.04 * k ), y + h, hz + c.uz * a + vz * s * ( 0.44 + 0.04 * k ) ) );
					tint( new THREE.TubeGeometry( new THREE.CatmullRomCurve3( P ), 10, 0.022, 4 ), mDark, true );

				}

				box( hx, hz, 0.5, 0.75, 0.03, - 0.29, y + 1.12, 0, mDark, false, true ); // the front panel and its screen
				box( hx, hz, 0.34, 0.24, 0.02, - 0.31, y + 1.52, 0, mLit, false, true );
				box( hx, hz, 0.62, 0.26, 0.04, - 0.29, y + H - 0.22, 0, mSide, false, true ); // the brand's strip
				letters( hx, hz, 0, 0.6, - 0.316, y + H - 0.09 );
				for ( const s of [ - 1, 1 ] ) box( hx, hz, 0.09, 0.75, 0.09, - 0.42, y, s * 0.78, 0xf2c200, true, true ); // guard posts

			} else {

				box( hx, hz, 0.3, 1.45, 0.2, 0, y, 0, mBody, true );
				box( hx, hz, 0.32, 0.34, 0.22, 0, y + 1.2, 0, mSide );
				box( hx, hz, 0.2, 0.1, 0.02, - 0.11, y + 1.02, 0, mLit, false, true );
				for ( const s of [ - 1, 1 ] ) box( hx, hz, 0.05, 0.12, 0.1, 0, y + 0.85, s * 0.17, mDark, false, true ); // the sockets
				letters( hx, hz, 0, 0.3, - 0.118, y + 1.37 );

			}

		}

		// a fast station's sign at the end of the row: the brand and the power, read from both sides
		if ( fast ) {

			const p = c.s[ 0 ], b = - c.w / 2 - 0.3, hx = p[ 0 ] + c.ux * ( c.d / 2 + 0.35 ) + vx * b, hz = p[ 1 ] + c.uz * ( c.d / 2 + 0.35 ) + vz * b, y = W.height( hx, hz );
			box( hx, hz, 0.1, 3.5, 0.1, 0, y - 0.1, 0, mGrey, true );
			box( hx, hz, 1.9, 1.2, 0.12, 0, y + 2.3, 0, L.sign );
			for ( const s of [ 1, - 1 ] ) letters( hx, hz, 2, 1.84, - s * 0.07, y + 2.9, s );

		}

		// the marks on the stalls, laid on the ground point by point (the car parks' asphalt is drawn 7.5 cm over the physics ground)
		const marks = [];
		for ( const p of c.s ) {

			const g = new THREE.PlaneGeometry( c.w - 0.12, c.d - 0.1, 2, 4 ); g.rotateX( - Math.PI / 2 ); g.rotateY( yaw + Math.PI ); g.translate( p[ 0 ], 0, p[ 1 ] );
			const a = g.attributes.position; for ( let i = 0; i < a.count; i ++ ) a.setY( i, W.height( a.getX( i ), a.getZ( i ) ) + 0.09 );
			marks.push( g );

		}

		const add = ( list, mat, detail, shadow ) => { const m = new THREE.Mesh( mergeGeometries( list ), mat ); m.castShadow = !! shadow; m.receiveShadow = true; if ( detail ) { m.userData.detail = 1; m.visible = false; } grp.add( m ); return m; };
		add( big, sheetMat(), false, true ); add( small, sheetMat(), true ); add( text, textMat( L.name, c.kw, L.ink ), true );
		add( marks, markMat( fast ? 1 : 0 ), true ).renderOrder = 2;
		grp.visible = false; it.near = false;
		stagger( grp );
		this.group.add( grp );
		it.mesh = grp;
		const all = mergeGeometries( solid.map( g => { const q = g.index ? g.toNonIndexed() : g.clone(); for ( const k of Object.keys( q.attributes ) ) if ( k !== 'position' ) q.deleteAttribute( k ); return q; } ) );
		it.bvh = new MeshBVH( all ); all.computeBoundingBox(); it.box = all.boundingBox;
		this.solid.push( it );
		it.state = 2;

	}

}
