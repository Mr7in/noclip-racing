// The navigator's graph (today's OSM, public/nav/graph.bin) against the signs that forbid the way: a street it may lead a player into has no such sign.
//   node scripts/street/ban-check.mjs          fails on one (npm test)
//   node scripts/street/ban-check.mjs fix      takes those out of public/roadbans.json and public/roadsigns.json (after build-bans.py)
import { readFileSync, writeFileSync } from 'node:fs';
import { parseGraph, arcOpen, arcPoints } from '../../src/nav-route.js';
const read = f => JSON.parse( readFileSync( f, 'utf8' ) ), b = readFileSync( 'public/nav/graph.bin' ), G = parseGraph( b.buffer.slice( b.byteOffset, b.byteOffset + b.byteLength ) );
const F = read( 'public/roadbans.json' ), S = read( 'public/roadsigns.json' ), by = new Map(), key = ( x, z ) => Math.floor( x / 60 ) + '_' + Math.floor( z / 60 );
F.bans.forEach( q => { for ( const k of new Set( [ key( q[ 0 ], q[ 1 ] ), key( q[ 2 ], q[ 3 ] ) ] ) ) by.has( k ) ? by.get( k ).push( q ) : by.set( k, [ q ] ); } );
const wrong = new Set();
for ( let a = 0; a < G.nE * 2; a ++ ) {

	if ( ! arcOpen( G, a ) ) continue;
	const P = arcPoints( G, a ), Q = typeof P[ 0 ] === 'number' ? Array.from( { length: P.length / 2 }, ( _, k ) => [ P[ 2 * k ], P[ 2 * k + 1 ] ] ) : P;
	for ( let i = 0; i + 1 < Q.length; i ++ ) {

		const [ ax, az ] = Q[ i ], [ bx, bz ] = Q[ i + 1 ], l = Math.hypot( bx - ax, bz - az ), near = new Set(); if ( l < 0.01 ) continue;
		for ( let t = 0; t <= Math.ceil( l / 40 ); t ++ ) for ( const q of by.get( key( ax + ( bx - ax ) * t / Math.ceil( l / 40 ), az + ( bz - az ) * t / Math.ceil( l / 40 ) ) ) || [] ) near.add( q );
		for ( const q of near ) {

			const h = q[ 4 ] * Math.PI / 180; if ( ( ( bx - ax ) * Math.sin( h ) - ( bz - az ) * Math.cos( h ) ) / l < 0.45 ) continue;
			const ux = q[ 2 ] - q[ 0 ], uz = q[ 3 ] - q[ 1 ], c = ( ax - q[ 0 ] ) * uz - ( az - q[ 1 ] ) * ux, d = ( bx - q[ 0 ] ) * uz - ( bz - q[ 1 ] ) * ux; if ( c < 0 === d < 0 ) continue;
			const t = c / ( c - d ), k = ( ( ax + ( bx - ax ) * t - q[ 0 ] ) * ux + ( az + ( bz - az ) * t - q[ 1 ] ) * uz ) / ( ux * ux + uz * uz ); if ( k >= - 0.15 && k <= 1.15 ) wrong.add( q );

		}

	}

}

if ( process.argv[ 2 ] === 'fix' ) {

	const T = S.liiklusmargid, n = T.tsign.length;
	F.bans = F.bans.filter( q => ! wrong.has( q ) );
	T.tsign = T.tsign.filter( s => s[ 3 ] !== 3 && s[ 3 ] !== 4 || ! [ ...wrong ].some( q => { const h = q[ 4 ] * Math.PI / 180; return Math.hypot( ( q[ 0 ] + q[ 2 ] ) / 2 - s[ 0 ], ( q[ 1 ] + q[ 3 ] ) / 2 - s[ 1 ] ) < Math.hypot( q[ 2 ] - q[ 0 ], q[ 3 ] - q[ 1 ] ) / 2 + 6 && - Math.sin( s[ 2 ] ) * Math.sin( h ) + Math.cos( s[ 2 ] ) * Math.cos( h ) > 0.7; } ) );
	writeFileSync( 'public/roadbans.json', JSON.stringify( F ) ); writeFileSync( 'public/roadsigns.json', JSON.stringify( S ) );
	console.log( `ban-check: ${ wrong.size } forbidden ways and ${ n - T.tsign.length } signs taken out, ${ F.bans.length } left` );

} else if ( wrong.size ) { console.error( `ban-check: the navigator may lead past ${ wrong.size } signs that forbid it, e.g. ${ [ ...wrong ].slice( 0, 5 ).map( q => q.slice( 0, 2 ) ).join( ' | ' ) }` ); process.exit( 1 ); }
else console.log( `ban-check ok: ${ F.bans.length } forbidden ways, none on the navigator's way` );
