// the phone's HUD: which card holds which place (src/phone-hud.js)
import assert from 'node:assert/strict';
import { pick, ZONE_SECS } from '../src/phone-hud.js';
const P = o => { const p = pick( { land: false, mode: '', zoneT: 0, ...o } ); return p.a + '/' + p.b + '/' + p.n; };
assert.equal( P( {} ), '//' );
assert.equal( P( { goal: true, song: true } ), 'song//' );
assert.equal( P( { goal: true, song: true, mode: 'zone', zoneT: 1 } ), 'mode//' ); // Martin's picture of 23 Dec: three cards at once
assert.equal( P( { goal: true, mode: 'zone', zoneT: ZONE_SECS + 1 } ), 'goal//' );
assert.equal( P( { mode: 'zone', zoneT: ZONE_SECS + 1 } ), 'mode//' );
assert.equal( P( { goal: true, nav: true } ), 'nav//' );
assert.equal( P( { task: true, nav: true, goal: true } ), 'task/nav/' ); // the courier needs both
assert.equal( P( { mode: 'live', task: true, nav: true } ), 'mode/nav/' );
assert.equal( P( { ach: true, mode: 'run' } ), 'ach//' );
assert.equal( P( { land: true, ach: true, mode: 'run', goal: true } ), 'goal//' ); // on its side the box and the notice stand in the middle
assert.equal( P( { land: true, mode: 'zone', goal: true } ), 'goal//' );
assert.equal( P( { unlock: true, prompt: true, replay: true } ), '//unlock' );
assert.equal( P( { prompt: true, replay: true } ), '//prompt' );
console.log( 'phone hud ok' );
