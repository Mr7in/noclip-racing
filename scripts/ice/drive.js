// Drives a slippery track's course in the game's own physics, course and world, stepped by hand: evaluated in the page by drive.py.
async ( [ id, car, studs, TOP, LAT = 3.8 ] ) => {
 const T = window.__tr, g = T.game, v = T.vehicle, G = window.__game, sleep = ms => new Promise( r => setTimeout( r, ms ) );
 const i = g.data.tracks.findIndex( t => t.id === id ), P = g.data.tracks[ i ].pts, n = P.length / 3, L = []; for ( let k = 0; k < n; k ++ ) L.push( [ P[ k * 3 ], P[ k * 3 + 1 ] ] );
 if ( g.run ) g.stop(); if ( v.spec.id !== car ) G.selectCar( car );
 G.freeze = false; g.startCircuit( i, false );
 let card = null;
 for ( let k = 0; k < 900; k ++ ) { const c = document.querySelector( '#shopcard' ); if ( c && ! c.hidden ) { card = c.innerText.replace( /\s+/g, ' ' ); await sleep( 900 ); c.querySelector( studs ? '[data-a=go]' : '[data-a=no]' ).click(); break; } if ( v.spec.studs && ! G.spawning && g.run && k > 40 ) break; await sleep( 100 ); }
 G.freeze = true; await sleep( 400 );
 const res = { id, car: v.spec.id, studs: !! v.spec.studs, card, gates: 0, of: g.run && g.run.gates.length, cones: 0, off: 0, top: 0, surf: {} };
 const V = L.map( ( p, k ) => { const a = L[ Math.max( 0, k - 2 ) ], b = L[ Math.min( n - 1, k + 2 ) ], h1 = Math.atan2( p[ 0 ] - a[ 0 ], p[ 1 ] - a[ 1 ] ), h2 = Math.atan2( b[ 0 ] - p[ 0 ], b[ 1 ] - p[ 1 ] ), q = Math.abs( Math.atan2( Math.sin( h2 - h1 ), Math.cos( h2 - h1 ) ) ) / 6; return Math.min( TOP, Math.sqrt( ( studs ? LAT : 0.9 ) / Math.max( q, 1e-3 ) ) ); } );
 for ( let q = n - 1; q > 0; q -- ) V[ q - 1 ] = Math.min( V[ q - 1 ], Math.sqrt( V[ q ] ** 2 + 2 * ( studs ? 3 : 0.7 ) * 3 ) );
 let at = 0; const c = { throttle: 0, brake: 0, steer: 0, handbrake: false, analog: true }, DT = 1 / 60;
 for ( let t = 0; t < 260; t += DT ) {
  const r = g.run; if ( ! r ) break;
  let d = 1e9; { let b = at; for ( let j = - 4; j < 12; j ++ ) { const k = Math.max( 0, Math.min( n - 1, at + j ) ), e = ( L[ k ][ 0 ] - v.pos.x ) ** 2 + ( L[ k ][ 1 ] - v.pos.z ) ** 2; if ( e < d ) { d = e; b = k; } } at = b; d = Math.sqrt( d ); }
  const sp = Math.hypot( v.vel.x, v.vel.z ); let want = V[ Math.min( n - 1, at + 1 ) ], [ tx, tz ] = L[ Math.min( n - 1, at + Math.max( 2, Math.round( ( 4 + sp * 0.35 ) / 3 ) ) ) ];
  if ( r.box || at >= n - 3 ) { const e = L[ n - 1 ], f = L[ n - 2 ], l = Math.hypot( e[ 0 ] - f[ 0 ], e[ 1 ] - f[ 1 ] ), ux = ( e[ 0 ] - f[ 0 ] ) / l, uz = ( e[ 1 ] - f[ 1 ] ) / l; tx = e[ 0 ] + ux * 16; tz = e[ 1 ] + uz * 16; want = ( v.pos.x - e[ 0 ] ) * ux + ( v.pos.z - e[ 1 ] ) * uz > 5 ? 0 : 5; }
  const yaw = Math.atan2( tx - v.pos.x, tz - v.pos.z ), e = Math.atan2( Math.sin( yaw - v.yaw ), Math.cos( yaw - v.yaw ) );
  c.steer = Math.max( - 1, Math.min( 1, e * 2.2 ) ); c.throttle = g.hold ? 0 : sp < want ? studs ? 0.5 : sp < 1.5 ? 0.4 : 0.25 : 0; c.brake = want === 0 ? 1 : sp > want + 0.7 ? 0.5 : 0; if ( want === 0 ) c.throttle = 0;
  v.update( DT, c ); g.update( DT, false ); res.off = Math.max( res.off, d ); res.top = Math.max( res.top, sp * 3.6 ); res.t = t;
  const s = v.wheels[ 0 ].surf; res.surf[ s ] = ( res.surf[ s ] || 0 ) + 1;
  if ( g.run ) { res.gates = Math.max( res.gates, g.run.next || 0 ); res.cones = g.run.cones || 0; if ( g.run.state === 'done' ) { res.done = true; res.time = + ( g.run.total || g.run.t || 0 ).toFixed( 2 ); break; } }
  if ( d > 25 ) { res.lost = [ v.pos.x, v.pos.z, at ]; break; }
  if ( Math.round( t / DT ) % 300 === 0 ) await sleep( 0 );
 }
 if ( g.run ) g.stop(); G.freeze = false; return res;
}
