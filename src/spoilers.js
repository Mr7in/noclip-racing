// Tuning shop spoilers and wings (19 Dec 2026): one file, public/models/spoilers.glb (scripts/models/build-spoilers.mjs),
// mounted on a car's tail by car.js `setSpoiler`. See .claude/rules/tuning.md.
//   wing frame: the span along X and 1 wide, up +Y with the feet at y = 0, the car's nose towards +Z, the feet at z = 0
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import DATA from './spoilers-data.json';

export const SPOILER_DATA = DATA;
export const SPOILER_IDS = Object.keys( DATA );

let pack = null, nodes = null;
export function spoilerPack( url = './models/spoilers.glb' ) {

	if ( pack ) return pack;
	const loader = new GLTFLoader(); loader.setMeshoptDecoder( MeshoptDecoder );
	return pack = loader.loadAsync( url ).then( g => {

		nodes = {};
		for ( const n of g.scene.children ) if ( n.name.startsWith( 's_' ) ) nodes[ n.name.slice( 2 ) ] = n;
		g.scene.traverse( o => { if ( o.isMesh ) { o.userData.shared = true; if ( o.material.map ) o.material.map.anisotropy = 8; } } );
		return true;

	} ).catch( e => { console.warn( 'spoilers', e ); pack = null; return false; } );

}
export const spoilersReady = () => !! nodes;

// One wing, its own copies of the materials. paints: the materials that take the car's body colour.
export function spoilerMesh( id ) {

	const D = DATA[ id ], src = nodes && nodes[ id ];
	if ( ! D || ! src ) return null;
	const mats = new Map(), paints = [], g = src.clone( true ), paint = D.paint || [];
	g.traverse( x => {

		if ( ! x.isMesh ) return;
		x.castShadow = true;
		if ( ! mats.has( x.material ) ) { const c = x.material.clone(); c.side = THREE.DoubleSide; mats.set( x.material, c ); if ( paint.includes( c.name.split( ':' )[ 1 ] ) ) paints.push( c ); }
		x.material = mats.get( x.material );

	} );
	return { group: g, paints, mats: [ ...mats.values() ] };

}
