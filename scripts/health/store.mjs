// Map health store (19 Dec 2026): the detectors' results live in D1 (migrations/0018), not in git. This script moves them
// between D1 and the files the detectors read and write (scripts/health/latest/*.json, not tracked).
//   node scripts/health/store.mjs pull                 D1 -> files (merged with what is already there: the newer square wins)
//   node scripts/health/store.mjs push                 files -> D1, only what differs from the last pull / push
//   node scripts/health/store.mjs lease <who> <what>   take the one lease for shipping map changes (exit 3: someone else holds it)
//   node scripts/health/store.mjs release <who>
// Reading needs nothing. Writing needs MAP_KEY: `select v from map_kv where k = 'key'` with the D1 connector
// (database ba73ec4c-9fea-49b5-8ac8-edd3e8273211), then write it to /home/claude/.mapkey (or set MAP_KEY). Never write the key into a file of the repo.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname( fileURLToPath( import.meta.url ) ), LATEST = path.join( HERE, 'latest' ), SNAP = path.join( HERE, '..', '..', '.cache', 'health' );
const BASE = process.env.MAP_BASE || 'https://tallinn.racing';
// the write key: MAP_KEY, or the file /home/claude/.mapkey (outside the repo; a shell variable does not last between an agent's commands)
export const mapKey = () => process.env.MAP_KEY || ( fs.existsSync( process.env.MAP_KEY_FILE || '/home/claude/.mapkey' ) ? fs.readFileSync( process.env.MAP_KEY_FILE || '/home/claude/.mapkey', 'utf8' ).trim() : '' );
export const DETS = { lidar: 'boxes.json', steps: 'steps.json', lanes: 'lanes.json', holes: 'holes.json', flat: 'flat.json' }; // detector -> its file { "ix_iz": { x, z, at, ... } }
const read = f => fs.existsSync( f ) ? JSON.parse( fs.readFileSync( f, 'utf8' ) ) : {};
const write = ( f, d ) => { fs.mkdirSync( path.dirname( f ), { recursive: true } ); fs.writeFileSync( f, JSON.stringify( d ) ); };
const count = ( det, v ) => det === 'lidar' ? ( v.finds || [] ).length : ( v.steps || v.holes || v.flat || [] ).length;
async function get( q ) { const r = await fetch( BASE + '/api/map/' + q ); if ( ! r.ok ) throw Error( q + ' ' + r.status ); return r.json(); }
async function post( body ) {

	if ( ! mapKey() ) throw Error( 'no write key: MAP_KEY or /home/claude/.mapkey (see the head of scripts/health/store.mjs)' );
	const r = await fetch( BASE + '/api/map/health', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + mapKey() }, body: JSON.stringify( body ) } );
	if ( ! r.ok ) throw Error( 'POST ' + r.status + ' ' + ( await r.text() ).slice( 0, 200 ) );
	return r.json();

}

export async function pull() {

	for ( const [ det, file ] of Object.entries( DETS ) ) {

		const rows = ( await get( 'health?d=' + det ) ).rows, f = path.join( LATEST, file ), local = read( f ), remote = {};
		for ( const r of rows ) remote[ r.key ] = JSON.parse( r.data );
		write( path.join( SNAP, 'pulled-' + file ), remote );
		let kept = 0;
		for ( const [ k, v ] of Object.entries( local ) ) if ( ! remote[ k ] || String( v.at || '' ) > String( remote[ k ].at || '' ) ) kept ++; else local[ k ] = remote[ k ];
		for ( const [ k, v ] of Object.entries( remote ) ) if ( ! local[ k ] ) local[ k ] = v;
		if ( Object.keys( local ).length ) write( f, local );
		console.log( det, rows.length, 'squares in D1,', kept, 'newer here' );

	}
	const V = ( await get( 'health?d=verdicts' ) ).rows, f = path.join( LATEST, 'verdicts.json' ), local = read( f ), remote = {}, last = read( path.join( SNAP, 'pulled-verdicts.json' ) );
	for ( const r of V ) { try { remote[ r.key ] = JSON.parse( r.why ); } catch { remote[ r.key ] = { verdict: r.verdict, why: r.why, date: r.day }; } } // (`why` holds the whole verdict as the detectors wrote it)
	write( path.join( SNAP, 'pulled-verdicts.json' ), remote );
	// a verdict changed here since the last pull is this run's and wins until it is pushed; one left as it was pulled gives way to D1's
	// (it always won: a run that pulled over an older copy wrote 11 verdicts of the run before it back, 19 Dec 2026)
	for ( const [ k, v ] of Object.entries( remote ) ) if ( ! local[ k ] || JSON.stringify( local[ k ] ) === JSON.stringify( last[ k ] ) ) local[ k ] = v;
	if ( Object.keys( local ).length ) write( f, local );
	console.log( 'verdicts', V.length, 'in D1,', Object.keys( local ).length, 'here' );

}

export async function push() {

	for ( const [ det, file ] of Object.entries( DETS ) ) {

		const local = read( path.join( LATEST, file ) ), snapF = path.join( SNAP, 'pulled-' + file ), snap = read( snapF ), rows = [];
		for ( const [ key, v ] of Object.entries( local ) ) { const data = JSON.stringify( v ); if ( JSON.stringify( snap[ key ] ) !== data ) rows.push( { key, x: v.x, z: v.z, at: v.at || '', rev: v.rev, city: v.city, n: count( det, v ), data } ); }
		for ( let i = 0; i < rows.length; i += 150 ) await post( { det, rows: rows.slice( i, i + 150 ) } );
		write( snapF, local );
		console.log( det, rows.length, 'squares written' );

	}
	const local = read( path.join( LATEST, 'verdicts.json' ) ), snapF = path.join( SNAP, 'pulled-verdicts.json' ), snap = read( snapF ), V = [];
	for ( const [ key, v ] of Object.entries( local ) ) if ( JSON.stringify( snap[ key ] ) !== JSON.stringify( v ) ) V.push( { key, det: v.det || 'lidar', verdict: v.state === 'fixed' || v.state === 'blocked' || v.state === 'fixing' ? v.state : v.verdict, why: JSON.stringify( v ), day: v.date || '' } );
	for ( let i = 0; i < V.length; i += 200 ) await post( { verdicts: V.slice( i, i + 200 ) } );
	write( snapF, local );
	console.log( 'verdicts', V.length, 'written' );

}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {

	const [ cmd, who, ...what ] = process.argv.slice( 2 );
	if ( cmd === 'pull' ) await pull();
	else if ( cmd === 'push' ) await push();
	else if ( cmd === 'lease' || cmd === 'release' ) {

		if ( ! who ) throw Error( 'who?' );
		const r = await post( { lease: { holder: who, what: what.join( ' ' ), release: cmd === 'release' } } );
		if ( ! r.ok ) { console.log( 'held by', r.lease.holder, '(' + r.lease.what + ') since', new Date( r.lease.at ).toISOString() ); process.exit( 3 ); }
		console.log( cmd === 'lease' ? 'lease taken' : 'lease released' );

	} else { console.log( 'pull | push | lease <who> <what> | release <who>' ); process.exit( 1 ); }

}
