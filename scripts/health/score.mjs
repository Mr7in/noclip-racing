// Map health, the headline (19 Dec 2026; the council's decision of 18 Dec, project doc claude/kaardiagent-skoop.md "Raamistik 2"):
// jump-free lane kilometres inside the city, out of the kilometres rolled. Not the lidar's clean %: that stood at 99.8 %
// while the city looked broken.
//   node scripts/health/score.mjs            the line and the numbers
//   node scripts/health/score.mjs --push     also writes the day's row to D1 (MAP_KEY, see store.mjs)
//   node scripts/health/score.mjs --gate before.json   exit 2 when a number that must not fall has fallen (see GATE below)
//   node scripts/health/score.mjs --json > before.json   the numbers, for the gate
// The unit is the 750 m square of steps.py / lanes.py. A square counts as rolled only when one of them has a result for it
// (lanes.py wins: both wheel tracks, all levels, seams). A place where the surface jumps 15 cm in half a metre takes 25 m of
// its square's road out of the jump-free kilometres (the detectors keep one place per 15 m cluster). What was not rolled is
// never counted as healthy: it is simply not in `tested_km`.
// The city: a square whose middle is nearest one of Tallinn's eight district centres (badges.js DISTRICTS; the towns around
// are the rest). That is not the administrative border, it is the same split the game's district boards use.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
import { toLest } from '../../src/lest.js';
import { mapKey } from './store.mjs';
const HERE = path.dirname( fileURLToPath( import.meta.url ) ), ROOT = path.join( HERE, '..', '..' ), S = 750, PER_PLACE = 0.025;
const CITY = [ [ 59.4355, 24.7545 ], [ 59.4495, 24.6975 ], [ 59.4265, 24.6215 ], [ 59.4225, 24.7115 ], [ 59.4045, 24.6735 ], [ 59.3785, 24.6845 ], [ 59.4335, 24.8435 ], [ 59.4655, 24.8495 ] ];
const AROUND = [ [ 59.5025, 24.8335 ], [ 59.4715, 24.9985 ], [ 59.3615, 24.8815 ], [ 59.3515, 24.6215 ], [ 59.4155, 24.5465 ] ];
const W = ( [ lat, lon ] ) => { const p = toLest( lat, lon ); return [ p.E - 542000, 6589000 - p.N ]; }, C = CITY.map( W ), A = AROUND.map( W );
const inCity = ( x, z ) => { const d = P => Math.min( ...P.map( p => Math.hypot( p[ 0 ] - x, p[ 1 ] - z ) ) ); return d( C ) <= d( A ); };
const read = f => fs.existsSync( f ) ? JSON.parse( fs.readFileSync( f, 'utf8' ) ) : {};

export function score() {

	// kilometres of car way per square, from the packed map (kinds 1..3, no tram decks), as lanes.py counts its squares
	const km = new Map(); const dir = path.join( ROOT, 'public', 'city' );
	for ( const f of fs.readdirSync( dir ) ) if ( /^pk_o_.*\.txt$/.test( f ) ) for ( const line of fs.readFileSync( path.join( dir, f ), 'utf8' ).split( '\n' ) ) {

		const t = line.indexOf( '\t' ); if ( t < 0 ) continue;
		for ( const w of JSON.parse( line.slice( t + 1 ) || '{}' ).w || [] ) {

			if ( w[ 0 ] > 3 || w[ 10 ] ) continue;
			const P = w[ 7 ];
			for ( let k = 0; k + 3 < P.length; k += 2 ) { const key = Math.floor( P[ k ] / S ) + '_' + Math.floor( P[ k + 1 ] / S ); km.set( key, ( km.get( key ) || 0 ) + Math.hypot( P[ k + 2 ] - P[ k ], P[ k + 3 ] - P[ k + 1 ] ) / 1000 ); }

		}

	}
	const lanes = read( path.join( HERE, 'latest', 'lanes.json' ) ), steps = read( path.join( HERE, 'latest', 'steps.json' ) ), verdicts = read( path.join( HERE, 'latest', 'verdicts.json' ) ), holes = read( path.join( HERE, 'latest', 'holes.json' ) ), flat = read( path.join( HERE, 'latest', 'flat.json' ) );
	// a place judged "not a fault" or lying where the world was rebuilt after the survey stays out (verdicts: key "x_z" of the place)
	const open = L => ( L || [] ).filter( s => { const v = verdicts[ Math.round( s[ 0 ] ) + '_' + Math.round( s[ 1 ] ) ]; return ! ( v && ( v.verdict === 'not_a_fault' || v.verdict === 'stale' ) ); } ).length;
	const o = { total_km: 0, city_km: 0, tested_km: 0, clean_km: 0, places: 0, squares: 0, squares_all: 0, extra: { by: { lanes: 0, steps: 0 }, around: { tested_km: 0, clean_km: 0, places: 0 }, worst: [], holes: { places: 0, km: 0, squares: 0 }, flat: { places: 0, m2: 0, squares: 0 } } }, per = {};
	for ( const [ key, k ] of km ) {

		const [ ix, iz ] = key.split( '_' ).map( Number ), city = inCity( ix * S + S / 2, iz * S + S / 2 );
		o.total_km += k; if ( city ) { o.city_km += k; o.squares_all ++; }
		// holes and pokes in the carriageway (holes.py): a count of its own beside the headline
		const H = holes[ key ], h = H ? open( H.holes ) : undefined;
		if ( H && city ) { o.extra.holes.places += h; o.extra.holes.km += k; o.extra.holes.squares ++; }
		// surfaces that fight in the depth buffer (flat.py, detector 4): square metres where the other surface shows, beside the headline
		const F = flat[ key ], fo = F ? ( F.flat || [] ).filter( s => open( [ s ] ) ) : null, f = fo ? + fo.reduce( ( a, s ) => a + s[ 2 ], 0 ).toFixed( 1 ) : undefined;
		if ( F && city ) { o.extra.flat.places += fo.length; o.extra.flat.m2 += f; o.extra.flat.squares ++; }
		const r = lanes[ key ] || steps[ key ]; if ( ! r ) { if ( H || F ) per[ key ] = { km: + k.toFixed( 3 ), h, f, city }; continue; }
		const n = open( r.steps );
		const clean = k - Math.min( k, n * PER_PLACE );
		per[ key ] = { km: + k.toFixed( 3 ), n, h, f, city };
		if ( city ) { o.tested_km += k; o.clean_km += clean; o.places += n; o.squares ++; o.extra.by[ lanes[ key ] ? 'lanes' : 'steps' ] ++; if ( n ) o.extra.worst.push( [ key, n ] ); }
		else { o.extra.around.tested_km += k; o.extra.around.clean_km += clean; o.extra.around.places += n; }

	}
	o.extra.holes.km = + o.extra.holes.km.toFixed( 2 ); o.extra.flat.m2 = Math.round( o.extra.flat.m2 );
	o.extra.worst = o.extra.worst.sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 12 );
	for ( const k of [ 'total_km', 'city_km', 'tested_km', 'clean_km' ] ) o[ k ] = + o[ k ].toFixed( 2 );
	for ( const k of [ 'tested_km', 'clean_km' ] ) o.extra.around[ k ] = + o.extra.around[ k ].toFixed( 2 );
	o.per = per;
	return o;

}

// (the first line leads with jumps per 100 km: the share of jump-free kilometres read 99.87 % on the first day, as blunt as the lidar's clean %)
export const line = o => `Hüppeid ${ ( 100 * o.places / Math.max( 1e-9, o.tested_km ) ).toFixed( 1 ) } / 100 km (${ o.places } kohta) | hüppevaba ${ o.clean_km.toFixed( 0 ) } / ${ o.tested_km.toFixed( 0 ) } km | testitud ${ ( 100 * o.tested_km / Math.max( 1e-9, o.city_km ) ).toFixed( 0 ) } % linna ${ o.city_km.toFixed( 0 ) } km-st | teid kokku ${ o.total_km.toFixed( 0 ) } km`;

// GATE: a map change ships only when, against the numbers taken before it,
//   the map's car ways have not got shorter (nobody "fixes" a jump by dropping the road): total_km within 0.1 %
//   no square that was rolled before and after has more places than before, unless the caller names it (--allow key,key: with a reason in the commit)
//   the jump-free kilometres over the squares rolled both times have not fallen
//   no square looked at by holes.py before and after has more holes and pokes
//   no square looked at by flat.py before and after has more fighting surface than before + 5 % + 2 m2 (what loads first moves it a little)
export function gate( before, after, allow = [] ) {

	const bad = [];
	if ( after.total_km < before.total_km * 0.999 ) bad.push( `teid on vähem: ${ before.total_km } -> ${ after.total_km } km` );
	let b = 0, a = 0;
	for ( const [ key, p ] of Object.entries( before.per ) ) {

		const q = after.per[ key ]; if ( ! q ) { bad.push( `ruut ${ key } oli testitud, nüüd pole` ); continue; }
		if ( p.h !== undefined && q.h > p.h && ! allow.includes( key ) ) bad.push( `ruut ${ key }: auke ja läbitorkeid ${ p.h } -> ${ q.h }` );
		if ( p.f !== undefined && q.f > p.f * 1.05 + 2 && ! allow.includes( key ) ) bad.push( `ruut ${ key }: kattuvaid pindu ${ p.f } -> ${ q.f } m2` );
		if ( p.n === undefined || q.n === undefined ) { if ( p.n !== undefined ) bad.push( `ruut ${ key } oli testitud, nüüd pole` ); continue; }
		b += p.km - Math.min( p.km, p.n * PER_PLACE ); a += q.km - Math.min( q.km, q.n * PER_PLACE );
		if ( q.n > p.n && ! allow.includes( key ) ) bad.push( `ruut ${ key }: kohti ${ p.n } -> ${ q.n }` );
		if ( q.km < p.km * 0.995 ) bad.push( `ruut ${ key }: teid ${ p.km } -> ${ q.km } km` );

	}
	if ( a < b - 1e-6 ) bad.push( `hüppevabu km vähem: ${ b.toFixed( 2 ) } -> ${ a.toFixed( 2 ) }` );
	return bad;

}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {

	const o = score(), arg = process.argv.slice( 2 );
	if ( arg.includes( '--json' ) ) console.log( JSON.stringify( o ) );
	else {

		console.log( line( o ) );
		console.log( `augud ja läbitorked: ${ o.extra.holes.places } kohta ${ o.extra.holes.km } km-l (${ o.extra.holes.squares } / ${ o.squares_all } linna ruutu)\nkattuvad pinnad: ${ o.extra.flat.m2 } m2, ${ o.extra.flat.places } kohta (${ o.extra.flat.squares } / ${ o.squares_all } linna ruutu)\nümbrus: ${ o.extra.around.clean_km } / ${ o.extra.around.tested_km } km, kohti ${ o.extra.around.places } | ruute ${ o.squares } / ${ o.squares_all } (lanes ${ o.extra.by.lanes }, steps ${ o.extra.by.steps }) | halvimad: ${ o.extra.worst.slice( 0, 6 ).map( w => w.join( ':' ) ).join( ' ' ) }` );

	}
	const g = arg.indexOf( '--gate' );
	if ( g >= 0 ) { const al = arg.indexOf( '--allow' ), bad = gate( JSON.parse( fs.readFileSync( arg[ g + 1 ], 'utf8' ) ), o, al >= 0 ? arg[ al + 1 ].split( ',' ) : [] ); if ( bad.length ) { console.log( 'LUKK EI LUBA:\n ' + bad.join( '\n ' ) ); process.exit( 2 ); } console.log( 'lukk: korras' ); }
	if ( arg.includes( '--push' ) ) {

		const { per, ...row } = o; let rev = ''; try { rev = execSync( 'git rev-parse --short HEAD', { cwd: ROOT } ).toString().trim(); } catch { /* no git */ }
		const r = await fetch( ( process.env.MAP_BASE || 'https://tallinn.racing' ) + '/api/map/health', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + mapKey() }, body: JSON.stringify( { score: { ...row, day: new Date().toISOString().slice( 0, 10 ), rev } } ) } );
		console.log( 'D1:', r.status ); if ( ! r.ok ) process.exit( 1 );

	}

}
