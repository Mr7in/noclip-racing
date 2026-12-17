// Virves' Fabia (vecarz "Skoda Fabia RS WRC", CC BY 4.0): the faces inside the wheel arches get their own dark material.
// The file maps them on the body atlases, so the inside of every arch showed the livery's white and green (and the arch
// flares' inner face looked like a loose white panel next to the tyre; Martin, 17 Dec 2026). A face counts as inside the
// arch when it lies round a wheel's axle (0.29 .. 0.56 m from it, over the hub's height minus 12 cm) and faces the axle.
// Usage (after livery/paint-fabia.py): node fabia-prep.mjs raw/tr-fabia_rs-livery.glb raw/tr-fabia_rs-prep.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

const io = new NodeIO().registerExtensions( ALL_EXTENSIONS );
const [ , , src, out, orphFile ] = process.argv;
import { readFileSync } from 'node:fs';
// faces that cannot show the livery at their own place (their texels belong to another face; paint-fabia.py lists them with
// the design's colour there): a plain material per colour
const orph = new Map(), toLin = v => v <= 0.04045 ? v / 12.92 : Math.pow( ( v + 0.055 ) / 1.055, 2.4 );
const keyOf = c => c.map( v => Math.round( v * 200 ) ).join( ',' );
if ( orphFile ) for ( const o of JSON.parse( readFileSync( orphFile, 'utf8' ) ) ) { const k = keyOf( o.c ); if ( ! orph.has( k ) ) orph.set( k, [] ); orph.get( k ).push( o ); }
const plain = new Map();
const doc = await io.read( src ), root = doc.getRoot();

// the file's frame: nose at -z, +x the car's right. Hubs from the tyres' bounds; tyre radius 0.2925
const HY = 0.1425, HZ = [ - 1.2465, 0.9755 ], R0 = 0.29, R1 = 0.56;
const BODY = /^(Fabia_r5_2018_external|Fabia_r5_2018_external_parts|Fabia_r5_2018_external_dynamic|fabia_r5_2018_external_int)$/;
const liner = doc.createMaterial( 'arch_liner' ).setBaseColorFactor( process.env.DBG ? [ 1, 0, 0, 1 ] : [ 0.018, 0.018, 0.02, 1 ] ).setMetallicFactor( 0 ).setRoughnessFactor( 0.92 ).setDoubleSided( true );

const mul = ( m, p ) => [ m[ 0 ] * p[ 0 ] + m[ 4 ] * p[ 1 ] + m[ 8 ] * p[ 2 ] + m[ 12 ], m[ 1 ] * p[ 0 ] + m[ 5 ] * p[ 1 ] + m[ 9 ] * p[ 2 ] + m[ 13 ], m[ 2 ] * p[ 0 ] + m[ 6 ] * p[ 1 ] + m[ 10 ] * p[ 2 ] + m[ 14 ] ];
let moved = 0, moved2 = 0, total = 0;
for ( const node of root.listNodes() ) {

	const mesh = node.getMesh(); if ( ! mesh ) continue;
	const M = node.getWorldMatrix();
	for ( const prim of mesh.listPrimitives() ) {

		const mat = prim.getMaterial(); if ( ! mat || ! BODY.test( mat.getName() ) ) continue;
		const pos = prim.getAttribute( 'POSITION' ), nor = prim.getAttribute( 'NORMAL' ), ix = prim.getIndices(); if ( ! ix || ! nor ) continue;
		const I = ix.getArray(), keep = [], arch = [], c = [], n = [];
		for ( let t = 0; t < I.length; t += 3 ) {

			c[ 0 ] = c[ 1 ] = c[ 2 ] = n[ 0 ] = n[ 1 ] = n[ 2 ] = 0;
			for ( let k = 0; k < 3; k ++ ) {

				const p = mul( M, pos.getElement( I[ t + k ], [] ) ), q = nor.getElement( I[ t + k ], [] );
				for ( let e = 0; e < 3; e ++ ) { c[ e ] += p[ e ] / 3; n[ e ] += q[ e ]; } // the nodes carry no rotation (checked): normals as they are

			}
			const nl = Math.hypot( ...n ) || 1, ax = Math.abs( c[ 0 ] ), out = n[ 0 ] * Math.sign( c[ 0 ] ) / nl;
			let hit = false;
			for ( const hz of HZ ) {

				const dy = c[ 1 ] - HY, dz = c[ 2 ] - hz, d = Math.hypot( dy, dz );
				if ( d > R1 || dy < - 0.13 || ax > 0.9 ) continue;
				// the tub's inner wall: an upright panel inboard of the tyre, facing out at it
				if ( ax < 0.66 && ax > 0.3 && out > 0.6 && d > 0.12 && d < 0.46 && dy > - 0.1 ) { hit = true; break; }
				// the arch's skin over the tyre: faces the axle
				const f = - ( n[ 1 ] * dy + n[ 2 ] * dz ) / nl / Math.max( d, 1e-6 );
				if ( d > R0 && ax > 0.42 && f > 0.5 && out < 0.7 ) { hit = true; break; }

			}
			if ( ! hit && orph.size && mat.getName() === 'Fabia_r5_2018_external' ) {

				const o = ( orph.get( keyOf( c ) ) || [] ).find( q => Math.hypot( q.c[ 0 ] - c[ 0 ], q.c[ 1 ] - c[ 1 ], q.c[ 2 ] - c[ 2 ] ) < 2e-4 );
				if ( o ) {

					const ck = o.col.map( v => Math.round( v * 20 ) ).join( ',' );
					if ( ! plain.has( ck ) ) plain.set( ck, { mat: doc.createMaterial( 'Fabia_r5_2018_external_plain' ).setBaseColorFactor( [ ...o.col.map( toLin ), 1 ] ).setDoubleSided( true ), tris: new Map() } );
					const P = plain.get( ck ); if ( ! P.tris.has( prim ) ) P.tris.set( prim, [] ); P.tris.get( prim ).push( I[ t ], I[ t + 1 ], I[ t + 2 ] ); moved2 ++;
					continue;

				}

			}
			( hit ? arch : keep ).push( I[ t ], I[ t + 1 ], I[ t + 2 ] );

		}
		total += I.length / 3;
		if ( ! arch.length && keep.length === I.length ) continue;
		moved += arch.length / 3;
		const mk = arr => doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( arr ) ).setBuffer( ix.getBuffer() );
		prim.setIndices( mk( keep ) );
		if ( arch.length ) mesh.addPrimitive( prim.clone().setIndices( mk( arch ) ).setMaterial( liner ) );
		for ( const P of plain.values() ) { const t3 = P.tris.get( prim ); if ( t3 ) { mesh.addPrimitive( prim.clone().setIndices( mk( t3 ) ).setMaterial( P.mat ) ); P.tris.delete( prim ); } }

	}

}
// the livery's picture is named so build-cars.mjs keeps it at 2048 (`bigTex`): at 1024 its bars' edges went soft
for ( const m of root.listMaterials() ) if ( m.getName() === 'Fabia_r5_2018_external' ) m.getBaseColorTexture()?.setName( 'livery' );
await doc.transform( prune() );
await io.write( out, doc );
console.log( 'arch faces', moved, 'of', total, 'plain', moved2, 'in', plain.size, 'colours' );
