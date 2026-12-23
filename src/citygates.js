import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stagger } from './reveal.js';
import { nextIdle } from './idle.js';

// The city gates (Martin, 23 Dec 2026): the pairs of black upside-down L's with LED text where the main roads come into Tallinn. The one on the right of the
// traffic coming in says "Tallinn" and the time of day (the real one, in Tallinn), the one on the right of the traffic going out says "HEAD TEED!". Their
// backs are blank. Where they stand and how big they are: .claude/rules/street-furniture.md.
// [ x, z of the post's middle, yaw = the way the traffic that reads it drives, 1 = coming in ]; one row a pair
const PAIRS = [
	[ [ 4098.96, 3596.13, - 2.549, 1 ], [ 4072.85, 3618.2, 0.582, 0 ] ], // Tartu mnt, at the Circle K before Raudkivi tee
	[ [ - 6217.2, 9484.75, 2.809, 1 ], [ - 6246.78, 9481.45, - 0.337, 0 ] ], // Pärnu mnt, Pääsküla
	[ [ - 7634.22, 745.26, 1.323, 1 ], [ - 7622.21, 717.32, - 1.817, 0 ] ], // Rannamõisa tee, Tiskre
];
const H = 10, W = 6.9, B = 2.2, D = 1.2; // height, the arm's length with the post, the band's breadth, thickness (m)
const NEAR = 700, SHOW = 1100;

// trees and lamps of the map keep off the post
export const gateClear = ( x, z ) => { for ( const p of PAIRS ) for ( const g of p ) if ( ( x - g[ 0 ] ) ** 2 + ( z - g[ 1 ] ) ** 2 < 9 ) return true; return false; };

// no trees before a screen: the 70 m from which it is read, from the kerb to 5 m past the post (as in Street View)
export const gateView = ( x, z ) => { for ( const p of PAIRS ) for ( const [ gx, gz, yaw ] of p ) { const dx = x - gx, dz = z - gz; if ( dx * dx + dz * dz > 5100 ) continue; const sx = Math.sin( yaw ), cz = Math.cos( yaw ), u = dx * sx + dz * cz, v = dz * sx - dx * cz; if ( u > - 70 && u < 3 && v > - 7 && v < 5 ) return true; } return false; };

const clockFmt = new Intl.DateTimeFormat( 'et-EE', { timeZone: 'Europe/Tallinn', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } );

function paint( g, hex ) {

	const c = new THREE.Color( hex ), n = g.attributes.position.count, a = new Float32Array( n * 3 );
	for ( let i = 0; i < n; i ++ ) { a[ i * 3 ] = c.r; a[ i * 3 + 1 ] = c.g; a[ i * 3 + 2 ] = c.b; }
	g.deleteAttribute( 'uv' ); g.setAttribute( 'color', new THREE.BufferAttribute( a, 3 ) ); return g;

}

// light on black: the text is added to the dark glass behind it
function screen( w, h, draw ) {

	const c = document.createElement( 'canvas' ); c.width = w; c.height = h;
	const g = c.getContext( '2d' ), t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	const put = text => { g.fillStyle = '#000'; g.fillRect( 0, 0, w, h ); g.textAlign = 'center'; g.textBaseline = 'middle'; draw( g, w, h, text ); t.needsUpdate = true; };
	return { put, mat: new THREE.MeshBasicMaterial( { map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false } ) };

}

// one gate in its own frame: the post stands on the origin, the arm goes to the reader's left ( -x ), the screen looks along +z
function body() {

	const G = [], box = ( w, h, d, hex, x, y, z ) => { const g = new THREE.BoxGeometry( w, h, d ); g.translate( x, y, z ); G.push( paint( g, hex ) ); };
	const ax = B / 2 - W / 2, ay = H - B / 2, METAL = 0xc4c8cb, GLASS = 0x23282e, SEAM = 0x4a525a;
	box( B, H + 1, D, METAL, 0, ( H - 1 ) / 2, 0 ); box( W - B, B, D, METAL, - W / 2, ay, 0 ); // (a metre in the ground: it stands on a slope too)
	for ( const s of [ 1, - 1 ] ) {

		const z = s * ( D / 2 + 0.02 );
		box( B - 0.04, H - B, 0.05, GLASS, 0, ( H - B ) / 2, z ); box( W - 0.04, B - 0.04, 0.05, GLASS, ax, ay, z );
		for ( let y = 1.1; y < H - B; y += 1.1 ) box( B - 0.04, 0.025, 0.054, SEAM, 0, y, z );
		for ( const x of [ - B / 2, - B / 2 - ( W - B ) / 2 ] ) box( 0.025, B - 0.04, 0.054, SEAM, x, ay, z );

	}

	const g = mergeGeometries( G ); for ( const q of G ) q.dispose(); return g;

}

export class CityGates {

	constructor( world, scene ) {

		this.world = world; this.t = 0; this.time = ''; this.clock = null;
		this.group = new THREE.Group(); this.group.name = 'citygates'; scene.add( this.group );
		this.items = PAIRS.map( p => ( { p, x: ( p[ 0 ][ 0 ] + p[ 1 ][ 0 ] ) / 2, z: ( p[ 0 ][ 1 ] + p[ 1 ][ 1 ] ) / 2, state: 0, mesh: null } ) );
		this.posts = [];
		// the posts stop a car (world.treesNear, as the billboards' poles do)
		const near = world.treesNear.bind( world );
		world.treesNear = ( x, z, r, out = [] ) => { near( x, z, r, out ); for ( const p of this.posts ) if ( Math.abs( p.x - x ) < r && Math.abs( p.z - z ) < r ) out.push( p ); return out; };

	}

	update( dt, x, z ) {

		this.t += dt; if ( this.t < 0.5 ) return; this.t = 0;
		let close = false;
		for ( const it of this.items ) {

			const ex = x - it.x, ez = z - it.z, d = Math.sqrt( ex * ex + ez * ez );
			if ( it.state === 0 && d < NEAR ) {

				it.state = 1; const [ tx, ty ] = this.world.tileKey( it.x + 542000, - it.z + 6589000 );
				this.world.loadTerrain( tx, ty ).then( nextIdle ).then( () => this.build( it ) ).catch( () => { it.state = 0; } );

			}

			if ( ! it.mesh ) continue;
			it.mesh.visible = d < SHOW;
			if ( d < 400 ) { close = true; this.stand( it ); } // (the ground near the street comes in finer as the car gets near)

		}

		if ( close ) this.tick();

	}

	tick() { const s = clockFmt.format( new Date() ); if ( s !== this.time ) { this.time = s; this.clock.put( s ); } }

	parts() {

		if ( this.geo ) return;
		this.geo = body(); this.mat = new THREE.MeshLambertMaterial( { vertexColors: true } );
		const word = ( s, col, px ) => { const q = screen( 1024, 326, ( g, w, h ) => { g.fillStyle = col; g.font = `700 ${ px }px Arial, Helvetica, sans-serif`; g.fillText( s, w / 2, h * 0.53, w - 90 ); } ); q.put(); return q.mat; };
		this.words = [ word( 'HEAD TEED!', '#2fa4ff', 138 ), word( 'Tallinn', '#2a62ff', 230 ) ];
		this.clock = screen( 256, 128, ( g, w, h, s ) => { g.fillStyle = '#2a62ff'; g.font = '700 92px Arial, Helvetica, sans-serif'; g.fillText( s, w / 2, h * 0.54, w - 20 ); } );
		this.wordGeo = new THREE.PlaneGeometry( W - 0.1, B - 0.1 ); this.wordGeo.translate( B / 2 - W / 2, H - B / 2, D / 2 + 0.06 );
		this.clockGeo = new THREE.PlaneGeometry( 2, 1 ); this.clockGeo.translate( 0, H - B - 0.9, D / 2 + 0.06 );

	}

	ground( x, z ) { const h = this.world.height( x, z ); return this.world.ground( x, z, h + 3 ); }

	stand( it ) { it.mesh.children.forEach( ( g, i ) => { const [ x, z ] = it.p[ i ], y = this.ground( x, z ); if ( ! isFinite( y ) || Math.abs( y - g.position.y ) < 0.02 ) return; g.position.y = y; for ( const p of it.posts ) if ( p.gate === i ) p.y = y; } ); }

	build( it ) {

		this.parts(); this.tick();
		const pair = new THREE.Group(); it.posts = [];
		it.p.forEach( ( [ x, z, yaw, inn ], i ) => {

			const g = new THREE.Group(), y = this.ground( x, z ), b = new THREE.Mesh( this.geo, this.mat );
			b.castShadow = b.receiveShadow = true; g.add( b, new THREE.Mesh( this.wordGeo, this.words[ inn ] ) );
			if ( inn ) g.add( new THREE.Mesh( this.clockGeo, this.clock.mat ) );
			g.position.set( x, y, z ); g.rotation.y = yaw + Math.PI; pair.add( g );
			for ( const s of [ - 0.5, 0.5 ] ) it.posts.push( { type: - 1, solid: true, gate: i, x: x + Math.cos( yaw ) * s, z: z - Math.sin( yaw ) * s, y, h: H, r: 0.62, fallen: false, fell() {} } );

		} );
		this.posts.push( ...it.posts ); stagger( pair ); this.group.add( pair ); it.mesh = pair; it.state = 2;

	}

}
