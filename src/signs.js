import * as THREE from 'three';
import TALLINN from './signs-data.json';
import PLACES from './place-signs-data.json';
const DATA = TALLINN.concat( PLACES ).filter( d => d.t !== 1 && d.t !== 4 ); // (t 1 and 4, the names struck through in red for traffic leaving, are not put up any more)
import { stagger } from './reveal.js';
import { nextIdle } from './idle.js';

// Town signs and distance boards at the Tallinn city limit (scripts/street/build-signs.py: where OpenStreetMap's main roads
// cross the city boundary). t 0: the blue TALLINN sign for traffic coming in, 1: for traffic leaving (not put up since
// 23 Dec 2026), 2: a blue board with road distances on the numbered main roads. Each stands on the right-hand verge and
// faces the traffic it is for (yaw = the way that traffic drives). A few dozen in all, built when the car comes near.
// Out of Tallinn (scripts/street/build-place-signs.py, src/place-signs-data.json, `n` the name): t 3 the name of a town or
// alevik, 4 leaving it (not put up), 5 the name of a village: all one blue board.

const NEAR = 900, FAR = 1600;

function face( w, h, draw ) {

	const c = document.createElement( 'canvas' ); c.width = 512; c.height = Math.round( 512 * h / w );
	const g = c.getContext( '2d' ); draw( g, c.width, c.height );
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return new THREE.MeshBasicMaterial( { map: t } );

}

// a place's name: white on blue, every one (Martin, 23 Dec 2026: "asulamärgid on Eestis sinisega, mitte punasega")
function placeFace( name, w = 1.9 ) {

	return face( w, 0.6, ( g, W, H ) => {

		g.fillStyle = '#0c4da2'; g.fillRect( 0, 0, W, H );
		g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect( 10, 10, W - 20, H - 20 );
		g.fillStyle = '#fff'; g.font = `700 ${Math.round( H * 0.5 )}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
		g.fillText( name.toUpperCase(), W / 2, H * 0.54, W - 60 ); // capitals on every board (Martin, 23 Dec 2026)

	} );

}

function boardFace( rows, w, h ) {

	return face( w, h, ( g, W, H ) => {

		g.fillStyle = '#0c4da2'; g.fillRect( 0, 0, W, H );
		g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect( 8, 8, W - 16, H - 16 );
		const rh = ( H - 28 ) / rows.length;
		g.fillStyle = '#fff'; g.font = `700 ${Math.round( rh * 0.66 )}px Arial, Helvetica, sans-serif`; g.textBaseline = 'middle';
		rows.forEach( ( [ name, km ], i ) => {

			const y = 14 + rh * ( i + 0.54 );
			g.textAlign = 'left'; g.fillText( name.toUpperCase(), 34, y );
			g.textAlign = 'right'; g.fillText( String( km ), W - 34, y );

		} );

	} );

}

export class Signs {

	constructor( world, scene ) {

		this.world = world;
		this.group = new THREE.Group();
		scene.add( this.group );
		this.items = DATA.map( d => ( { d, state: 0, mesh: null } ) );
		this.metal = new THREE.MeshStandardMaterial( { color: 0x9a9da0, roughness: 0.5, metalness: 0.6 } );
		this.back = new THREE.MeshStandardMaterial( { color: 0x8d9093, roughness: 0.7 } );

	}

	update( x, z ) {

		for ( const it of this.items ) {

			const ex = x - it.d.x, ez = z - it.d.z, d = Math.sqrt( ex * ex + ez * ez ); // (Math.hypot makes garbage)
			if ( it.state === 0 && d < NEAR ) {

				it.state = 1;
				const [ tx, ty ] = this.world.tileKey( it.d.x + 542000, - it.d.z + 6589000 );
				this.world.loadTerrain( tx, ty ).then( nextIdle ).then( () => this.build( it ) ).catch( () => { it.state = 0; } );

			}

			if ( it.mesh ) { it.mesh.visible = d < FAR; if ( d < 320 && ! it.up && ( it.n = ( it.n || 0 ) + 1 ) % 40 === 1 ) this.lift( it ); }

		}

	}

	// A sign whose road runs over a bridge here stood on the ground under it (Keila, Keila-Joa; Martin, 23 Dec 2026): it goes up to the deck's edge. The deck has to
	// go on along the sign's own direction for 12 m each way: a bridge that only crosses over its road leaves the sign where it is. Asked again while the car is near, the decks load late.
	lift( it ) {

		const W = this.world, d = it.d, g = it.mesh, y0 = W.height( d.x, d.z ), fx = Math.sin( d.yaw ), fz = Math.cos( d.yaw ), top = ( x, z ) => W.ground( x, z, 1e4 );
		for ( let k = 0; k <= 12; k += 0.5 ) { // from the sign in over the road, to its left

			const x = d.x + fz * k, z = d.z - fx * k, y = top( x, z );
			if ( y - y0 < ( k < 3 ? 0.8 : 2.2 ) ) continue;
			if ( [ - 12, - 6, 6, 12 ].some( a => Math.abs( top( x + fx * a, z + fz * a ) - y ) > 1.6 ) ) continue;
			g.position.set( x + fz * 0.5, top( x + fz * 0.5, z - fx * 0.5 ), z - fx * 0.5 ); it.up = true; return true;

		}
		const y = top( d.x, d.z ); g.position.y = y - y0 < 0.8 ? y : y0; // (put up while the far, coarse ground was there: it could stand metres under the real one)
		return false;

	}

	build( it ) {

		const d = it.d, board = d.t === 2;
		const named = d.t >= 3, w = board ? 3.4 : named ? Math.min( 3.4, Math.max( 1.2, 0.5 + 0.235 * d.n.length ) ) : 1.9, h = board ? 0.3 + 0.52 * d.rows.length : 0.6, low = board ? 2.0 : 1.7;
		const g = new THREE.Group();
		const mat = board ? boardFace( d.rows, w, h ) : placeFace( named ? d.n : 'TALLINN', w );
		const f = new THREE.Mesh( new THREE.PlaneGeometry( w, h ), mat );
		f.position.set( 0, low + h / 2, 0.04 );
		const b = new THREE.Mesh( new THREE.BoxGeometry( w, h, 0.05 ), this.back );
		b.position.set( 0, low + h / 2, 0 );
		g.add( f, b );
		for ( const sx of [ - w / 2 + 0.25, w / 2 - 0.25 ] ) {

			const p = new THREE.Mesh( new THREE.CylinderGeometry( 0.04, 0.04, low + h + 0.5, 8 ), this.metal );
			p.position.set( sx, ( low + h - 0.5 ) / 2, - 0.06 ); p.castShadow = true;
			g.add( p );

		}

		b.castShadow = true;
		// the face (+z of the group) looks back at the traffic that drives along yaw
		g.rotation.y = d.yaw + Math.PI;
		g.position.set( d.x, this.world.height( d.x, d.z ), d.z );
		stagger( g );
		this.group.add( g );
		it.mesh = g; it.state = 2;

	}

}
