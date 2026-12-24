import * as THREE from 'three';
import { SEA_LEVEL } from './roads.js';
import { buildFlags } from './flags.js';
import DATA from './marinas-data.json';
import { staggerAdds } from './reveal.js';

// Small harbours with life in them (Martin, 24 Dec 2026: "pane väikseid kaatreid ja purjekaid, tekita elu sadamatesse, igale poole lipp").
//   - src/marinas-data.json (scripts/marinas/build.py): per harbour the floating pontoons read off the 2023 orthophoto and cut to the game's own water,
//     their fingers, the boats ( x, z, heading in degrees, kind, length, hull colour ) and the flag poles ( x, z, code ).
//   - the boats: a sailing yacht, a motor yacht and a fishing boat from Sketchfab (src/boats-geo.json, scripts/models/build-boats.mjs; CREDITS.md), 420..500
//     triangles each with the colours in the vertices, fetched when the first harbour is built. The open day boat and the RIB are drawn here (`kind()`), and so is
//     every boat on the light tiers (90..150 triangles: the map's detail is frozen for them until they hold 60 FPS).
//   - **one mesh a harbour**: every boat, walkway and finger is merged into one geometry when the car comes within NEAR: one draw call, no shadow pass,
//     nothing per frame. The light tiers (Mini..Kerge) draw every second boat and hide the harbour sooner. Flags are flags.js' (two meshes).
//   - nothing here is solid: a car that drives off a quay sinks between the boats as it does in open water.

const NEAR = 1300, Y = new THREE.Vector3( 0, 1, 0 );
const WATER = SEA_LEVEL - 0.14; // the sea sheet's level (roads.js)
const hex = h => { const c = new THREE.Color( h ); return [ c.r, c.g, c.b ]; };
const WHITE = 0xf2f3f0, GLASS = 0x1c2730, ALU = 0xb9bec2, TEAK = 0xa8855c, BLACK = 0x18191b, ANTI = 0x7a1f1f;
const HULLS = {
	sail: [ WHITE, WHITE, 0x1b2f52, 0xece6d4, 0x8a1f24 ],
	cruiser: [ WHITE, WHITE, 0xe9e4d6 ],
	day: [ WHITE, 0x1b2f52, 0xb3262a, 0xd9e3ea, 0xf0d23c ],
	rib: [ 0x8f959a, 0xe2571f, 0x2a2d31 ],
	fish: [ 0x1d4a73, 0x1f5a3c, 0x23262a, 0x8c2b22 ],
};

// triangles pushed as plain floats: positions and colours
class Soup {

	constructor() { this.p = []; this.c = []; }
	tri( a, b, c, col ) { this.p.push( ...a, ...b, ...c ); this.c.push( ...col, ...col, ...col ); }
	quad( a, b, c, d, col ) { this.tri( a, b, c, col ); this.tri( a, c, d, col ); }
	box( x0, x1, y0, y1, z0, z1, h, bottom = false ) {

		const col = hex( h ), v = ( x, y, z ) => [ x, y, z ];
		this.quad( v( x0, y1, z0 ), v( x0, y1, z1 ), v( x1, y1, z1 ), v( x1, y1, z0 ), col );
		this.quad( v( x0, y0, z1 ), v( x1, y0, z1 ), v( x1, y1, z1 ), v( x0, y1, z1 ), col );
		this.quad( v( x1, y0, z0 ), v( x0, y0, z0 ), v( x0, y1, z0 ), v( x1, y1, z0 ), col );
		this.quad( v( x1, y0, z1 ), v( x1, y0, z0 ), v( x1, y1, z0 ), v( x1, y1, z1 ), col );
		this.quad( v( x0, y0, z0 ), v( x0, y0, z1 ), v( x0, y1, z1 ), v( x0, y1, z0 ), col );
		if ( bottom ) this.quad( v( x0, y0, z0 ), v( x1, y0, z0 ), v( x1, y0, z1 ), v( x0, y0, z1 ), col );

	}
	// a hull lofted through stations [ x, half beam, sheer, keel ] from the transom to the stem: bottom (keel to the waterline's chine), topsides, deck
	hull( S, side, deck, bottom = ANTI ) {

		const cs = hex( side ), cd = hex( deck ), cb = hex( bottom );
		const P = S.map( ( [ x, hb, sh, kl ] ) => ( { k: [ x, kl, 0 ], cl: [ x, 0.06, - hb * 0.9 ], cr: [ x, 0.06, hb * 0.9 ], gl: [ x, sh, - hb ], gr: [ x, sh, hb ] } ) );
		for ( let i = 0; i < P.length - 1; i ++ ) {

			const a = P[ i ], b = P[ i + 1 ];
			this.quad( a.k, b.k, b.cr, a.cr, cb ); this.quad( b.k, a.k, a.cl, b.cl, cb );
			this.quad( a.cr, b.cr, b.gr, a.gr, cs ); this.quad( b.cl, a.cl, a.gl, b.gl, cs );
			this.quad( a.gl, a.gr, b.gr, b.gl, cd );

		}
		const t = P[ 0 ]; this.quad( t.cl, t.cr, t.gr, t.gl, cs ); this.tri( t.k, t.cr, t.cl, cb );

	}

}

// a kind of boat in her own frame: bow +x, the waterline y = 0, metres at the nominal length of scripts/marinas/defs.py
function kind( name, hullHex ) {

	const s = new Soup();
	if ( name === 'sail' ) {

		s.hull( [ [ - 5, 1.3, 0.95, - 0.2 ], [ - 2, 1.65, 0.95, - 0.45 ], [ 1.5, 1.6, 1.0, - 0.45 ], [ 3.8, 0.95, 1.1, - 0.3 ], [ 5, 0.04, 1.2, 0.35 ] ], hullHex, 0xdedcd2 );
		s.box( - 1.6, 2.3, 0.97, 1.45, - 1.0, 1.0, WHITE ); s.box( - 1.3, 2.0, 1.12, 1.32, - 1.02, 1.02, GLASS ); // the coach roof and its windows
		s.box( - 4.3, - 1.7, 0.95, 1.0, - 0.85, 0.85, TEAK ); // the cockpit
		s.box( 0.95, 1.1, 1.45, 13.6, - 0.075, 0.075, ALU ); s.box( 0.98, 1.07, 7.6, 7.66, - 0.95, 0.95, ALU ); // mast, spreaders
		s.box( - 2.7, 0.95, 2.5, 2.62, - 0.06, 0.06, ALU ); s.box( - 2.6, 0.85, 2.62, 2.95, - 0.14, 0.14, 0x24406e ); // boom, the sail under its cover
		s.box( - 4.6, - 4.45, 1.0, 1.9, - 0.5, 0.5, ALU ); // the pushpit

	} else if ( name === 'cruiser' ) {

		s.hull( [ [ - 4.5, 1.45, 1.0, - 0.3 ], [ - 1, 1.55, 1.05, - 0.4 ], [ 2, 1.4, 1.2, - 0.35 ], [ 3.7, 0.8, 1.35, - 0.15 ], [ 4.5, 0.04, 1.45, 0.4 ] ], hullHex, 0xe4e2da );
		s.box( - 1.3, 2.3, 1.1, 2.0, - 1.2, 1.2, WHITE ); s.box( - 1.15, 2.34, 1.45, 1.85, - 1.22, 1.22, GLASS );
		s.box( - 1.7, 2.1, 2.0, 2.08, - 1.28, 1.28, WHITE ); s.box( - 1.5, - 1.3, 2.08, 2.55, - 1.0, 1.0, WHITE ); // the roof, the radar arch
		s.box( - 4.3, - 1.5, 1.0, 1.05, - 1.15, 1.15, TEAK ); s.box( - 4.95, - 4.5, 0.12, 0.22, - 1.3, 1.3, TEAK ); // cockpit, bathing platform

	} else if ( name === 'day' ) {

		s.hull( [ [ - 3, 1.05, 0.7, - 0.2 ], [ - 1, 1.1, 0.7, - 0.3 ], [ 1.2, 1.0, 0.78, - 0.25 ], [ 2.5, 0.55, 0.85, - 0.1 ], [ 3, 0.04, 0.9, 0.3 ] ], hullHex, 0xe6e4dc );
		s.box( - 2.6, 0.2, 0.68, 0.73, - 0.82, 0.82, 0xcdbf9f ); s.box( 0.2, 1.0, 0.7, 0.9, - 0.9, 0.9, WHITE ); s.box( 0.28, 0.36, 0.9, 1.3, - 0.85, 0.85, GLASS ); // cockpit, dash, screen
		s.box( - 1.5, - 0.9, 0.73, 1.15, - 0.75, 0.75, 0xcdbf9f ); // the seat
		s.box( - 3.4, - 2.98, 0.05, 1.05, - 0.19, 0.19, BLACK ); // the outboard

	} else if ( name === 'rib' ) {

		s.hull( [ [ - 2.75, 1.05, 0.6, - 0.15 ], [ 1.2, 1.05, 0.62, - 0.2 ], [ 2.2, 0.6, 0.68, - 0.1 ], [ 2.75, 0.05, 0.72, 0.2 ] ], hullHex, hullHex, 0x2a2d31 );
		s.box( - 2.5, 1.3, 0.6, 0.64, - 0.62, 0.62, 0x3a3d42 ); s.box( - 0.3, 0.4, 0.64, 1.35, - 0.3, 0.3, WHITE ); s.box( - 0.95, - 0.45, 0.64, 1.05, - 0.4, 0.4, 0x2a2d31 ); // deck, console, seat
		s.box( - 3.15, - 2.74, 0.05, 1.0, - 0.19, 0.19, BLACK );

	} else {

		s.hull( [ [ - 5.5, 1.6, 1.1, - 0.5 ], [ - 2, 1.9, 1.0, - 0.7 ], [ 2, 1.8, 1.2, - 0.65 ], [ 4.3, 1.0, 1.6, - 0.3 ], [ 5.5, 0.05, 1.9, 0.5 ] ], hullHex, 0x7a6a55, 0x5a1c1c );
		s.box( 0.8, 3.2, 1.2, 3.3, - 1.2, 1.2, WHITE ); s.box( 0.9, 3.24, 2.5, 3.0, - 1.22, 1.22, GLASS ); s.box( 0.6, 3.4, 3.3, 3.4, - 1.3, 1.3, hullHex ); // the wheelhouse
		s.box( - 0.5, - 0.36, 1.1, 6.2, - 0.07, 0.07, 0x3a3d42 ); s.box( - 4.2, - 0.4, 4.6, 4.72, - 0.06, 0.06, 0x3a3d42 ); // mast and derrick
		s.box( - 4.6, - 3.5, 1.1, 1.95, - 0.8, 0.8, 0xd9772b ); // the net drum

	}
	return { p: new Float32Array( s.p ), c: new Float32Array( s.c ) };

}

export class Marinas {

	// lite(): true on the tiers that draw every second boat
	constructor( world, scene, lite = () => false ) {

		this.world = world; this.scene = scene; this.lite = lite;
		this.mat = new THREE.MeshLambertMaterial( { vertexColors: true, flatShading: true, side: THREE.DoubleSide } );
		this.kinds = new Map(); this.geo = null; this.asked = false; // the Sketchfab boats, once fetched
		this.list = DATA.marinas.map( m => ( { ...m, state: 0, group: null } ) );

	}

	update( x, z ) {

		const far = this.lite() ? 900 : 1800;
		for ( const M of this.list ) {

			const d = Math.hypot( x - M.x, z - M.z ) - M.r;
			if ( M.state === 0 && d < NEAR ) {

				if ( ! this.lite() && ! this.geo ) { if ( ! this.asked ) { this.asked = true; import( './boats-geo.json' ).then( m => { this.geo = m.default; } ).catch( e => { console.warn( 'marinas', e ); this.geo = {}; } ); } continue; }

				M.state = 1;
				// the flags stand on the ground: its tiles first
				const keys = new Map();
				for ( const f of M.flags ) { const [ tx, ty ] = this.world.tileKey( f[ 0 ] + 542000, 6589000 - f[ 1 ] ); keys.set( tx + '_' + ty, [ tx, ty ] ); }
				Promise.all( [ ...keys.values() ].map( ( [ tx, ty ] ) => this.world.loadTerrain( tx, ty ) ) ).then( () => { try { this.build( M ); M.state = 2; } catch ( e ) { console.warn( 'marinas', e ); } } ).catch( () => { M.state = 0; } );

			}

			if ( M.group ) M.group.visible = d < far;
			if ( M.state === 2 && d > far + 600 ) { this.scene.remove( M.group ); M.group.traverse( o => { if ( o.geometry ) o.geometry.dispose(); } ); M.group = null; M.state = 0; }

		}

	}

	build( M ) {

		const g = M.group = new THREE.Group(), T = DATA.types, lite = this.lite();
		const boats = lite ? M.boats.filter( ( b, i ) => i % 2 === 0 ) : M.boats;
		const parts = [];
		let n = 0;
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
		for ( const [ bx, bz, hd, ti, len, ci ] of boats ) {

			const name = T[ ti ][ 0 ], hull = HULLS[ name ][ ci % HULLS[ name ].length ], key = name + hull;
			const G = ! lite && this.geo && this.geo[ name ];
			let K = this.kinds.get( G ? name : key );
			if ( ! K ) { K = G ? { p: Float32Array.from( G.p, v => v / 100 ), c: Float32Array.from( G.c, v => v / 255 ) } : kind( name, hull ); this.kinds.set( G ? name : key, K ); }
			const k = len / T[ ti ][ 1 ];
			m4.compose( v.set( bx, WATER, bz ), q.setFromAxisAngle( Y, hd * Math.PI / 180 ), sc.set( k, k, k ) );
			parts.push( [ K, m4.clone() ] ); n += K.p.length;

		}

		// walkways and fingers: a deck 0.45 m over the water, sides down into it
		const dock = new Soup(), top = WATER + 0.45, bot = WATER - 0.25;
		const slab = ( cx, cz, ux, uz, L, w, col ) => {

			const nx = - uz, nz = ux, c = hex( col ), P = ( a, b, y ) => [ cx + ux * a + nx * b, y, cz + uz * a + nz * b ], h = L / 2, e = w / 2;
			dock.quad( P( - h, - e, top ), P( - h, e, top ), P( h, e, top ), P( h, - e, top ), c );
			const s = hex( 0x6f6a60 );
			dock.quad( P( - h, e, bot ), P( h, e, bot ), P( h, e, top ), P( - h, e, top ), s ); dock.quad( P( h, - e, bot ), P( - h, - e, bot ), P( - h, - e, top ), P( h, - e, top ), s );
			dock.quad( P( h, e, bot ), P( h, - e, bot ), P( h, - e, top ), P( h, e, top ), s ); dock.quad( P( - h, - e, bot ), P( - h, e, bot ), P( - h, e, top ), P( - h, - e, top ), s );

		};
		for ( const [ x0, z0, x1, z1, w ] of M.pont ) { const L = Math.hypot( x1 - x0, z1 - z0 ); slab( ( x0 + x1 ) / 2, ( z0 + z1 ) / 2, ( x1 - x0 ) / L, ( z1 - z0 ) / L, L, w, 0xb5a88f ); }
		for ( const [ fx, fz, hd, L ] of M.fingers ) { const a = hd * Math.PI / 180; slab( fx, fz, Math.cos( a ), - Math.sin( a ), L, 0.8, 0xab9f88 ); }
		n += dock.p.length;

		if ( n ) {

			const P = new Float32Array( n ), C = new Uint8Array( n );
			let o = 0;
			for ( const [ K, m ] of parts ) {

				const e = m.elements;
				for ( let i = 0; i < K.p.length; i += 3 ) {

					const x = K.p[ i ], y = K.p[ i + 1 ], z = K.p[ i + 2 ];
					P[ o + i ] = e[ 0 ] * x + e[ 4 ] * y + e[ 8 ] * z + e[ 12 ] - M.x; P[ o + i + 1 ] = e[ 1 ] * x + e[ 5 ] * y + e[ 9 ] * z + e[ 13 ]; P[ o + i + 2 ] = e[ 2 ] * x + e[ 6 ] * y + e[ 10 ] * z + e[ 14 ] - M.z;
					C[ o + i ] = K.c[ i ] * 255; C[ o + i + 1 ] = K.c[ i + 1 ] * 255; C[ o + i + 2 ] = K.c[ i + 2 ] * 255;

				}
				o += K.p.length;

			}
			for ( let i = 0; i < dock.p.length; i += 3 ) { P[ o + i ] = dock.p[ i ] - M.x; P[ o + i + 1 ] = dock.p[ i + 1 ]; P[ o + i + 2 ] = dock.p[ i + 2 ] - M.z; C[ o + i ] = dock.c[ i ] * 255; C[ o + i + 1 ] = dock.c[ i + 1 ] * 255; C[ o + i + 2 ] = dock.c[ i + 2 ] * 255; }
			const geo = new THREE.BufferGeometry();
			geo.setAttribute( 'position', new THREE.BufferAttribute( P, 3 ) ); geo.setAttribute( 'color', new THREE.BufferAttribute( C, 3, true ) );
			geo.computeBoundingSphere(); geo.computeBoundingBox();
			const mesh = new THREE.Mesh( geo, this.mat ); mesh.position.set( M.x, 0, M.z ); mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.sh = 1;
			mesh.updateMatrixWorld(); g.add( mesh ); M.tris = n / 9;

		}

		if ( M.flags.length ) {

			const f = buildFlags( M.flags.map( ( [ x, z, code ] ) => ( { x, z, y: this.world.height( x, z ), h: 9, w: 2.4, t: 1.53, code } ) ) );
			if ( f ) g.add( f.group );

		}

		staggerAdds( g ); // (every mesh comes in warmed: reveal.js)
		this.scene.add( g );

	}

}
