// Compares the game's routes with a real navigator's: OSRM's public demo (router.project-osrm.org, OSM car profile, today's
// map). Courier-length trips inside Tallinn, one request a second (the demo's fair use). Prints each pair and the routes whose
// length differs by more than 5 %, so they can be looked at by hand. Not in npm test (network).
//   node scripts/nav/compare-osrm.mjs [pairs]          default 50
import { readFileSync } from 'node:fs';
import { parseGraph, snap, route } from '../../src/nav-route.js';
import { fromLest } from '../../src/lest.js';

const buf = readFileSync( new URL( '../../public/nav/graph.bin', import.meta.url ) );
const G = parseGraph( buf.buffer.slice( buf.byteOffset, buf.byteOffset + buf.byteLength ) );
const N = + ( process.argv[ 2 ] || 50 );
const ll = ( x, z ) => { const r = fromLest( x + 542000, 6589000 - z ); return [ r.lon, r.lat ]; };
let seed = 11; const rnd = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
const res = [];
while ( res.length < N ) {

	// Tallinn: x -6000..9000, z -4000..5000; trips 0.8..5 km as the crow flies
	const ax = - 6000 + rnd() * 15000, az = - 4000 + rnd() * 9000, ang = rnd() * Math.PI * 2, d = 800 + rnd() * 4200;
	const bx = ax + Math.cos( ang ) * d, bz = az + Math.sin( ang ) * d;
	const f = snap( G, ax, az, 0, 0, 40, true ), t = snap( G, bx, bz, 0, 0, 40, true );
	if ( ! f || ! t ) continue;
	const R = route( G, f, t ); if ( ! R ) continue;
	const [ lo1, la1 ] = ll( f.x, f.z ), [ lo2, la2 ] = ll( t.x, t.z );
	const url = `https://router.project-osrm.org/route/v1/driving/${lo1.toFixed( 6 )},${la1.toFixed( 6 )};${lo2.toFixed( 6 )},${la2.toFixed( 6 )}?overview=false&continue_straight=true`;
	let o = null;
	try { const r = await fetch( url ); o = await r.json(); } catch ( e ) { console.log( 'osrm failed', String( e ) ); }
	await new Promise( r => setTimeout( r, 1100 ) );
	if ( ! o || o.code !== 'Ok' ) continue;
	const osrm = o.routes[ 0 ].distance, diff = ( R.len - osrm ) / osrm;
	res.push( { from: [ Math.round( f.x ), Math.round( f.z ) ], to: [ Math.round( t.x ), Math.round( t.z ) ], game: Math.round( R.len ), osrm: Math.round( osrm ), diff } );
	console.log( `${res.length}. ${res.at( - 1 ).from} -> ${res.at( - 1 ).to}: game ${R.len.toFixed( 0 )} m, OSRM ${osrm.toFixed( 0 )} m, ${( diff * 100 ).toFixed( 1 )} %` );

}

const ab = res.map( r => Math.abs( r.diff ) ).sort( ( a, b ) => a - b );
console.log( `median difference ${( ab[ ab.length >> 1 ] * 100 ).toFixed( 1 )} %, within 5 %: ${res.filter( r => Math.abs( r.diff ) <= 0.05 ).length} of ${res.length}` );
console.log( 'over 5 %:', JSON.stringify( res.filter( r => Math.abs( r.diff ) > 0.05 ) ) );
