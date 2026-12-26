// The photo-built junctions (src/signals-data.json): every one builds, its faces are in the atlas, two crossing groups are never green together, nothing hangs
// lower than 4.5 m over the lanes, every gantry names its photo, the mesh stays small.     node scripts/signals/check.mjs
import { JUNCTIONS, phases, ownSignal } from '../../src/signals-rules.js';
import { buildJunction } from '../../src/signals-build.js';
import { readFileSync, existsSync } from 'node:fs';
const CITY = JSON.parse( readFileSync( 'public/signals/city.json', 'utf8' ) ), bad = [], QUIET = ! process.argv.includes( '-v' );
const sum = { junctions: 0, gantries: 0, posts: 0, guess: 0, tris: 0, most: 0 };
const ALL = [ ...JUNCTIONS, ...CITY.cells.flatMap( c => c.j.map( j => ( { ...j, a: c.a } ) ) ) ];
for ( const j of ALL ) {

	const city = j.a !== undefined, P = phases( j ), { build: B, posts } = buildJunction( j, () => 0, CITY.atlas[ j.a ] ), used = new Set();
	const stage = g => j.stages.map( ( s, i ) => s[ 0 ].includes( g ) ? i : - 1 ).filter( i => i >= 0 );
	for ( const G of j.gantries ) {

		if ( ! /^\d{10,}$/.test( G.src || '' ) || ! /^20\d\d-\d\d$/.test( G.at || '' ) ) bad.push( `${ j.name }: a gantry at ${ G.posts[ 0 ] } without its photo` );
		for ( const it of [ ...( G.beam || [] ).map( b => b[ 1 ] ), ...( G.on || [] ).flatMap( o => o[ 2 ] ) ] ) if ( it.startsWith( 'sig:' ) ) used.add( it.split( ':' )[ 2 ] );
		for ( const s of G.side || [] ) { const [ k, a, b ] = s[ 2 ].split( ':' ); used.add( k === 'ped' ? a : b ); if ( k === 'ped' ) { sum.ped = ( sum.ped || 0 ) + 1; const cars = j.gantries.filter( g => { const d = Math.abs( ( ( g.h - G.h ) % 180 + 270 ) % 180 - 90 ); return Math.abs( s[ 1 ] ) === 1 ? d < 28 : d > 62; } ).flatMap( g => [ ...( g.beam || [] ).map( b => b[ 1 ] ), ...( g.on || [] ).flatMap( o => o[ 2 ] ) ] ).filter( v => v.startsWith( 'sig:' ) && ! v.startsWith( 'sig:oR' ) ).map( v => v.split( ':' )[ 2 ] ); if ( stage( a ).some( i => cars.some( c => stage( c ).includes( i ) ) ) ) bad.push( `${ j.name }: people walk (${ a }) while the cars they cross have green` ); } else sum.side = ( sum.side || 0 ) + 1; }
		if ( ! city ) for ( const q of G.posts ) if ( ! ownSignal( q[ 0 ], q[ 1 ] ) ) bad.push( `${ j.name }: the post ${ q } is outside the junction's reach r ${ j.r }: the map's own poles stay round it` );

	}
	for ( const a in P ) {

		if ( ! used.has( a ) ) bad.push( `${ j.name }: the group ${ a } has no light` );
		const s = stage( a ); if ( s.some( ( v, i ) => i && v !== s[ i - 1 ] + 1 ) ) bad.push( `${ j.name }: the group ${ a } is green in stages that do not follow each other` );
		for ( const b in P ) if ( a < b && ! stage( a ).some( i => stage( b ).includes( i ) ) && P[ a ][ 0 ] < P[ b ][ 1 ] - 1e-9 && P[ b ][ 0 ] < P[ a ][ 1 ] - 1e-9 ) bad.push( `${ j.name }: ${ a } and ${ b } are green together` );

	}
	// over a lane = further than 1 m from every post
	for ( let i = 0; i < B.p.length; i += 3 ) if ( B.p[ i + 1 ] < 4.5 && ! posts.some( p => Math.hypot( p.x - B.p[ i ], p.z - B.p[ i + 2 ] ) < 1.45 ) ) { bad.push( `${ j.name }: something hangs ${ B.p[ i + 1 ].toFixed( 2 ) } m over the road at ${ B.p[ i ].toFixed( 1 ) }, ${ B.p[ i + 2 ].toFixed( 1 ) }` ); break; }
	const tris = B.i.length / 3, kb = Math.round( B.p.length / 3 * 40 / 1024 ); if ( tris > 14000 ) bad.push( `${ j.name }: ${ tris } triangles` );
	sum.junctions ++; sum.gantries += j.gantries.length; sum.posts += posts.length; sum.guess += j.gantries.filter( g => g.guess ).length; sum.tris += tris;
	if ( ! city || ! QUIET ) console.log( j.name, j.gantries.length, 'gantries,', posts.length, 'posts,', tris, 'triangles,', kb, 'kB,', j.gantries.filter( g => g.guess ).length, 'a guess' );

}
for ( const c of CITY.cells ) { const t = buildJunction( c, () => 0, CITY.atlas[ c.a ] ).build.i.length / 3; sum.most = Math.max( sum.most, t ); if ( t > 40000 ) bad.push( `cell ${ c.name }: ${ t } triangles` ); if ( ! existsSync( `public/signals/city-${ c.a }.webp` ) ) bad.push( `cell ${ c.name }: no atlas ${ c.a }` ); }
console.log( 'signals', JSON.stringify( sum ), CITY.cells.length, 'cells' );
if ( bad.length ) { console.error( bad.join( '\n' ) ); process.exit( 1 ); }
