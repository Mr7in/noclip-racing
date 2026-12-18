import assert from 'node:assert/strict';
import { judge, agentOf, isProtected } from './guard.mjs';

const ok = { branch: 'codex/pirita-kerbs', files: [ 'src/roads.js', 'public/paint/q_534_6588.json' ], added: [], sizes: {}, behind: 3, conflicts: [], others: [] };
assert.deepEqual( judge( ok ).fail, [] );
assert.equal( agentOf( 'grok/fix' ), 'grok' );
assert.equal( agentOf( 'cursor/tondi-viaduct-4d19' ), 'cursor' );
assert.equal( agentOf( 'malls-fix' ), null );
assert.equal( agentOf( 'evil/claude/x' ), null );
assert.ok( isProtected( '.github/workflows/agent-guard.yml' ) && isProtected( 'package.json' ) && isProtected( 'scripts/health/latest/verdicts.json' ) );
assert.ok( ! isProtected( 'src/roads.js' ) && ! isProtected( 'scripts/health/scan.py' ) );

const fails = x => judge( { ...ok, ...x } ).fail.length;
assert.equal( fails( { branch: 'map-fixes' } ), 1 );
assert.equal( fails( { files: [ 'CLAUDE.md' ] } ), 1 );
assert.equal( fails( { branch: 'claude/rules', files: [ 'CLAUDE.md', 'worker/index.js' ] } ), 0 );
assert.equal( fails( { conflicts: [ 'src/roads.js' ] } ), 1 );
assert.equal( fails( { branch: 'claude/x', conflicts: [ 'src/roads.js' ] } ), 1 );
assert.equal( fails( { behind: 41 } ), 1 );
assert.equal( fails( { files: [ 'public/img/a.webp' ], sizes: { 'public/img/a.webp': 3 << 20 } } ), 1 );
assert.equal( fails( { files: [ 'src/big.json' ], sizes: { 'src/big.json': 26 << 20 } } ), 1 );
assert.equal( fails( { added: Array.from( { length: 21 }, ( _, i ) => `public/x/${i}.webp` ) } ), 1 );
assert.equal( fails( { files: Array.from( { length: 61 }, ( _, i ) => `src/f${i}.js` ) } ), 1 );
// an older open pull request on the same paint pack blocks; on the same source file it only warns
assert.equal( fails( { others: [ { number: 7, branch: 'grok/paint', files: [ 'public/paint/q_534_6588.json' ] } ] } ), 1 );
const code = judge( { ...ok, others: [ { number: 7, branch: 'grok/roads', files: [ 'src/roads.js' ] } ] } );
assert.equal( code.fail.length, 0 ); assert.equal( code.warn.length, 1 );
console.log( 'Agent guard rules passed' );
