// Areas that cross a chunk seam (22 Dec 2026). The base map's polygons are cut at every chunk's edge, but an OSM car park (area
// type 3) is listed whole in one chunk and runs on into the next. roads.js leaves a lower area out under a higher one (`RANK`,
// `underOf`) only for the areas of its own chunk, so where such a car park reaches over a paved yard, island or footway of the
// next chunk both were laid and crossed a cm over, a cm under (flat.py: roads.parking / roads.paving, -3287,3241; -2687,-1262).
// This lists, per chunk, the higher areas of its neighbours that one of its own areas reaches under; roads.js adds them to `ARV`
// (only for `underOf`). chk = the chunk's own area count in the pack: a new map build without a new run leaves the list unused.
// node scripts/areas/cross-areas.mjs [out]   (default public/area-over.json)
import fs from 'node:fs';
const RANK = { 1: 3, 2: 3, 6: 3, 5: 2, 3: 1, 0: 1 }, dir = 'public/city', OUT = process.argv[ 2 ] || 'public/area-over.json';
const WF = JSON.parse( fs.readFileSync( 'public/walkfix.json', 'utf8' ) ), C = new Map();
for ( const f of fs.readdirSync( dir ).filter( f => /^pk_o_.*\.txt$/.test( f ) ) ) for ( const line of fs.readFileSync( dir + '/' + f, 'utf8' ).split( '\n' ) ) {

	const t = line.indexOf( '\t' ); if ( t < 0 ) continue;
	const key = line.slice( 0, t ), d = JSON.parse( line.slice( t + 1 ) || '{}' ); if ( ! d.a || ! d.a.length ) continue;
	const F = WF[ key ], drop = new Set( F && F.a || [] ); // pieces walkfix leaves out are not drawn there (its chk is on the same pack)
	C.set( key, { n: d.a.length, L: d.a.map( ( [ ty, fl ], i ) => {

		if ( ! RANK[ ty ] || fl.length < 6 || drop.has( i ) ) return null;
		let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
		for ( let k = 0; k < fl.length; k += 2 ) { x0 = Math.min( x0, fl[ k ] ); x1 = Math.max( x1, fl[ k ] ); z0 = Math.min( z0, fl[ k + 1 ] ); z1 = Math.max( z1, fl[ k + 1 ] ); }
		return { ty, r: RANK[ ty ], fl, x0, x1, z0, z1 };

	} ).filter( Boolean ) } );

}
const inF = ( fl, x, z ) => { let o = false; for ( let i = 0, j = fl.length - 2; i < fl.length; j = i, i += 2 ) { const xi = fl[ i ], zi = fl[ i + 1 ], xj = fl[ j ], zj = fl[ j + 1 ]; if ( ( zi > z ) !== ( zj > z ) && x < ( xj - xi ) * ( z - zi ) / ( zj - zi ) + xi ) o = ! o; } return o; };
const out = {}; let m2 = 0, n = 0;
for ( const [ key, { n: cnt, L } ] of C ) {

	const [ a, b ] = key.split( '_' ).map( Number ), ox = a * 250 - 501500, oz = 596000 - b * 250, got = new Set();
	for ( const q of L ) {

		if ( q.x0 >= ox - 0.05 && q.x1 <= ox + 250.05 && q.z0 >= oz - 250.05 && q.z1 <= oz + 0.05 ) continue; // within its own chunk
		for ( let da = - 1; da <= 1; da ++ ) for ( let db = - 1; db <= 1; db ++ ) {

			const M = ( da || db ) && C.get( ( a + da ) + '_' + ( b + db ) ); if ( ! M ) continue;
			for ( const p of M.L ) {

				if ( p.r <= q.r || got.has( p ) || ! ( p.x0 < q.x1 && p.x1 > q.x0 && p.z0 < q.z1 && p.z1 > q.z0 ) ) continue;
				let k = 0;
				for ( let x = Math.max( p.x0, q.x0 ) + 0.25; x < Math.min( p.x1, q.x1 ); x += 0.5 ) for ( let z = Math.max( p.z0, q.z0 ) + 0.25; z < Math.min( p.z1, q.z1 ); z += 0.5 ) if ( inF( p.fl, x, z ) && inF( q.fl, x, z ) ) k ++;
				if ( ! k ) continue;
				got.add( p ); m2 += k / 4; n ++;
				( out[ key ] || ( out[ key ] = { chk: cnt, a: [] } ) ).a.push( [ p.ty, p.fl.map( v => Math.round( v * 100 ) / 100 ) ] );

			}

		}

	}

}
fs.writeFileSync( OUT, JSON.stringify( out ) );
console.log( `${ n } areas of a neighbour over ${ Object.keys( out ).length } chunks' own areas, ${ Math.round( m2 ) } m2 -> ${ OUT }` );
