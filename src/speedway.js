import * as THREE from 'three';
import D from './speedway-data.json';
import { kartTrack } from './kart-track.js';

// Hipodroomi Speedway (Martin, 23 Dec 2026: "Hipodroomi peale ehita 'Hipodroomi Speedway' ja lisa sinna ringrada"): a 1 000 m oval on Tallinn's trotting track, bends
// banked by 8 degrees (scripts/tracks/speedway.py). The class is src/kart-track.js; the outer wall, its catch fence, the banks' backs, the grandstand, the pit wall and
// the scoring tower are the baked landmark 'speedway' (scripts/landmarks/town2.py), solid like every landmark.
const Oval = kartTrack( D, { id: 'speedway', name: 'Hipodroomi Speedway', board: 'HIPODROOMI  SPEEDWAY', gw: 14, flags: [ 'ee', 'tln', 't0', 't1', 't2', 't3', 't4', 't5' ],
	intro: 'Hipodroomi Speedway: 1 km ovaal, kaks 8-kraadise kaldega kurvi\nGaas põhja, välissein andeks ei anna\nNeli ratast rajalt väljas: ring ei loe' } );

// The infield is grass (the map has half of it as bare building ground): a lawn on the game's own terrain, inside the asphalt's left edge.
const n = D.P.length, IN = [];
for ( let i = 0; i < n; i += 5 ) { const a = D.P[ ( i + n - 1 ) % n ], b = D.P[ ( i + 1 ) % n ], h = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ); IN.push( [ D.P[ i ][ 0 ] + ( b[ 1 ] - a[ 1 ] ) / h * 7, D.P[ i ][ 1 ] - ( b[ 0 ] - a[ 0 ] ) / h * 7 ] ); }
const X0 = Math.min( ...IN.map( p => p[ 0 ] ) ), X1 = Math.max( ...IN.map( p => p[ 0 ] ) ), Z0 = Math.min( ...IN.map( p => p[ 1 ] ) ), Z1 = Math.max( ...IN.map( p => p[ 1 ] ) );
function infield( x, z ) { if ( x < X0 || x > X1 || z < Z0 || z > Z1 ) return false; let c = false; for ( let i = 0, j = IN.length - 1; i < IN.length; j = i ++ ) { const a = IN[ i ], b = IN[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c; } return c; }

// The way in from the street, past the grandstand's south end (Martin, 23 Dec 2026): 9 m of asphalt on the game's own ground, from Hipodroomi's street to the gap in the wall (town2.py GAP).
const WAY = new THREE.CatmullRomCurve3( [ [ - 2033, 663 ], [ - 2022, 660.5 ], [ - 2008, 659.4 ], [ - 1995, 658.8 ], [ - 1980.5, 655 ] ].map( p => new THREE.Vector3( p[ 0 ], 0, p[ 1 ] ) ) ).getSpacedPoints( 60 );
export function wayAt( x, z, m = 0 ) { if ( x < - 2100 || x > - 1970 || z < 645 || z > 695 ) return false; for ( const p of WAY ) if ( ( x - p.x ) ** 2 + ( z - p.z ) ** 2 < ( 4.6 + m ) ** 2 ) return true; return false; }

export class Speedway extends Oval {

	hook() {

		super.hook();
		const W = this.world, surface = W.surface.bind( W );
		W.surface = ( x, z ) => { const s = surface( x, z ); return infield( x, z ) ? 0 : s !== 1 && wayAt( x, z ) ? 1 : s; }; // 0 = grass, 1 = asphalt

	}

	buildMarkings() {

		super.buildMarkings();
		{ // the way in: asphalt with a white line along each side
			const W = this.world, pos = [], col = [], idx = [], E = [ - 4.5, - 4.2, - 4.05, - 1.5, 1.5, 4.05, 4.2, 4.5 ], put = ( e0, e1, c, up ) => { const b = pos.length / 3; WAY.forEach( ( p, i ) => { const a = WAY[ Math.max( 0, i - 1 ) ], q = WAY[ Math.min( 60, i + 1 ) ], h = Math.hypot( q.x - a.x, q.z - a.z ), nx = - ( q.z - a.z ) / h, nz = ( q.x - a.x ) / h;
				for ( const e of [ e0, e1 ] ) { const x = p.x + nx * e, z = p.z + nz * e; pos.push( x, Math.max( W.heightSmooth( x, z ), W.ground( x, z, 12 ) ) + up, z ); col.push( c, c, c ); } if ( i ) { const k = b + i * 2; idx.push( k - 2, k - 1, k, k, k - 1, k + 1 ); } } ); };
			for ( let k = 0; k < 7; k ++ ) put( E[ k ], E[ k + 1 ], k === 1 || k === 5 ? 0.82 : 0.098, 0.045 );
			const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) ); g.setIndex( idx ); g.computeVertexNormals();
			if ( g.attributes.normal.getY( 40 ) < 0 ) { for ( let q = 0; q < idx.length; q += 3 ) [ idx[ q ], idx[ q + 1 ] ] = [ idx[ q + 1 ], idx[ q ] ]; g.setIndex( idx ); g.computeVertexNormals(); }
			this.add( g, new THREE.MeshLambertMaterial( { vertexColors: true, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 6 } ), false, 1 );
		}
		// rows every 5 m from the inner edge to the infield's own middle line, on the terrain; 5 cm over it, so the bare ground never comes through
		const W = this.world, pos = [], col = [], idx = [], cx = ( X0 + X1 ) / 2, cz = ( Z0 + Z1 ) / 2, m = IN.length, K = 24;
		const ax = - .612, az = - .791; // up the straights
		for ( let i = 0; i <= m; i ++ ) { const p = IN[ i % m ], u = Math.max( - 118, Math.min( 118, ( p[ 0 ] - cx ) * ax + ( p[ 1 ] - cz ) * az ) ), qx = cx + ax * u, qz = cz + az * u;
			for ( let k = 0; k <= K; k ++ ) { const t = k / K, x = p[ 0 ] + ( qx - p[ 0 ] ) * t, z = p[ 1 ] + ( qz - p[ 1 ] ) * t, v = 0.95 + 0.05 * Math.sin( ( ( x - cx ) * az - ( z - cz ) * ax ) * 0.26 ); pos.push( x, W.heightSmooth( x, z ) + ( k ? 0.05 : 0.02 ), z ); col.push( 0.17 * v, 0.215 * v, 0.05 * v );
				if ( i < m && k < K ) { const a = i * ( K + 1 ) + k, b = a + K + 1; idx.push( a, a + 1, b, b, a + 1, b + 1 ); } } }
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) ); g.setIndex( idx ); g.computeVertexNormals();
		if ( g.attributes.normal.getY( 40 ) < 0 ) { for ( let q = 0; q < idx.length; q += 3 ) [ idx[ q ], idx[ q + 1 ] ] = [ idx[ q + 1 ], idx[ q ] ]; g.setIndex( idx ); g.computeVertexNormals(); } // (seen from above: a back face would turn its light off)
		this.add( g, new THREE.MeshLambertMaterial( { vertexColors: true, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } ), false, 1 );

	}

}
