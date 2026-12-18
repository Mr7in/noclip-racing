import assert from 'node:assert/strict';
import { paintFor } from '../src/paint.js';

const real = globalThis.fetch;
const known = { l: [ [ 12, 0, 0, 0, 0, 1, 2, 3, 4 ] ], q: [] };
let requests = 0;
const responses = [ null, null, { packs: [ 'q_542_6587' ] }, { bad: {} }, null ];
globalThis.fetch = async url => {

	requests ++;
	const data = responses.shift();
	if ( data === null ) throw Error( 'offline' );
	return { ok: true, json: async () => data };

};
try {

	assert.equal( await paintFor( 542000, 6587000 ), null );
	const load = () => paintFor( 542000, 6587000 );
	assert.deepEqual( await Promise.all( [ load(), load() ] ), [ null, null ] );
	assert.equal( requests, 5 );
	responses.push( null, { '542000_6587000': known } );
	assert.equal( await load(), known );
	assert.equal( await load(), known );
	assert.deepEqual( ( await paintFor( 542250, 6587000 ) ).l, [] );
	assert.deepEqual( ( await paintFor( 541000, 6587000 ) ).l, [] );
	assert.equal( requests, 7 );
	console.log( 'Paint index recovery, retries, concurrent reads and empty chunks passed' );

} finally { globalThis.fetch = real; }
