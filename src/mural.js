import * as THREE from 'three';
import { staggerAdds } from './reveal.js';
import { idleStep } from './idle.js';
import { placeTex, bakeCheck } from './place-tex.js';
import { freeTexture } from './upload.js';
import { paintWall, source } from './mural-art.js';

// The big wall at Ülemiste City (Martin, 26 Dec 2026): the south side of the old factory hall between Suur-Sõjamäe and Sepapaja, 215 x 24 m, seen over the whole car park.
// In real life SBoy's painting of 2026 hangs there; it is his, so the game has a picture of its own: Kalevipoeg with a laptop in a bog. .claude/rules/places/mural.md.
// One mesh, four triangles, one draw. It hangs 0.6 m before the wall (the photo wall is pulled 0.45 m, facades.js) and starts over the cars, so nobody drives into it.
const A = [ 3767.8, 1559 ], B = [ 3983.4, 1556.8 ], Y0 = 46.3, Y1 = 68, OFF = 0.6;
const CX = ( A[ 0 ] + B[ 0 ] ) / 2, CZ = ( A[ 1 ] + B[ 1 ] ) / 2, BUILD = 750, SEE = 1500, DROP = 2600;
if ( import.meta.env.DEV ) paintWall.toString = source;
export const BAKE = import.meta.env.DEV ? () => ( { 'mural/wall': paintWall } ) : null;

export class Mural {

	constructor( scene, renderer ) {

		this.renderer = renderer; this.state = 0; this.t = 0; this.mesh = null; this.group = staggerAdds( new THREE.Group() ); scene.add( this.group );
		if ( import.meta.env.DEV ) bakeCheck( 'mural/wall', paintWall );

	}

	update( x, z ) {

		if ( -- this.t > 0 ) return; this.t = 15;
		const d = Math.hypot( x - CX, z - CZ );
		this.group.visible = d < SEE && z > CZ - 40; // (it faces south: from the street behind the hall there is nothing to draw)
		if ( this.state === 0 && d < BUILD ) { this.state = 1; this.build().catch( e => { console.warn( 'mural', e ); this.state = 3; } ); }
		else if ( this.state === 2 && d > DROP ) { const m = this.mesh; this.group.remove( m ); m.geometry.dispose(); freeTexture( this.renderer, m.material.map ); m.material.dispose(); this.mesh = null; this.state = 0; }

	}

	async build() {

		const map = await placeTex( 'mural/wall' );
		if ( ! map ) { this.state = 3; return; } // no picture: the wall stays as the map has it
		await idleStep( 'mural', () => {

			const p = [], u = [], l = Math.hypot( B[ 0 ] - A[ 0 ], B[ 1 ] - A[ 1 ] ), nx = - ( B[ 1 ] - A[ 1 ] ) / l * OFF, nz = ( B[ 0 ] - A[ 0 ] ) / l * OFF, at = s => [ A[ 0 ] + ( B[ 0 ] - A[ 0 ] ) * s + nx, A[ 1 ] + ( B[ 1 ] - A[ 1 ] ) * s + nz ];
			for ( const k of [ 0, 1 ] ) { const [ x0, z0 ] = at( k / 2 ), [ x1, z1 ] = at( k / 2 + 0.5 ), v1 = 1 - k / 2 - 0.001, v0 = v1 - 0.498; p.push( x0, Y0, z0, x1, Y0, z1, x1, Y1, z1, x0, Y0, z0, x1, Y1, z1, x0, Y1, z0 ); u.push( 0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1 ); }
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( u, 2 ) ); g.computeVertexNormals();
			const m = this.mesh = new THREE.Mesh( g, new THREE.MeshLambertMaterial( { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3, side: THREE.DoubleSide } ) ); m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add( m );

		} );
		this.state = 2;

	}

}
