// Trolley shelters break and mend (src/trolleys.js, src/trolley-scatter.js): in npm test.
globalThis.document = { createElement: () => ( { getContext: () => new Proxy( {}, { get: () => () => {}, set: () => true } ) } ) };
const THREE = await import( 'three' ), { buildTrolleys } = await import( '../../src/trolleys.js' ), L = await import( '../../src/trolley-scatter.js' );
const bad = [], ok = ( v, m ) => { if ( ! v ) bad.push( m ); };
const scene = new THREE.Scene(), t = buildTrolleys( [ [ 0, 0, 5, 0, 5, 5, 0, 5 ], [ 10, 0, 12.5, 0, 12.5, 5, 10, 5 ] ], 'selver', () => 3 );
L.initLoose( scene ); L.showLoose( true );
const items = [ ...new Set( t.posts.map( p => p.item ) ) ], sheds = items.filter( i => i.posts[ 0 ].what === 'cartshed' ), lines = items.filter( i => i.posts[ 0 ].what === 'carts' );
ok( sheds.length === 2 && lines.length >= 4, `${sheds.length} shelters, ${lines.length} lines` );
ok( t.posts.every( p => p.solid && p.crash > 0 && [ p.x, p.y, p.z ].every( Number.isFinite ) ), 'a post without its place or its speed' );
const pos = t.grp.children[ 0 ].geometry.attributes.position, was = pos.array.slice(), car = { pos: new THREE.Vector3( 2, 3.5, 2 ), vel: new THREE.Vector3( 0, 0, 15 ), quat: new THREE.Quaternion() };
sheds[ 0 ].posts[ 0 ].fell( 0, 1, 15 ); lines[ 0 ].posts[ 0 ].fell( 0, 1, 15 );
ok( sheds[ 0 ].posts.every( p => p.fallen ) && ! sheds[ 1 ].posts.some( p => p.fallen ), 'the wrong shelter fell' );
ok( pos.array.some( ( v, i ) => v !== was[ i ] ), 'nothing left the mesh' );
const far = { ...car, vel: new THREE.Vector3(), pos: new THREE.Vector3( 500, 0, 0 ) }, world = { ground: () => 3 }, [ carts, bits ] = scene.children[ 0 ].children;
for ( let i = 0; i < 1000; i ++ ) L.tickLoose( 1 / 60, far, world );
const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let low = 9, high = - 9, reach = 0;
for ( let i = 0; i < carts.count; i ++ ) { carts.getMatrixAt( i, m ); m.decompose( p, q, s ); low = Math.min( low, p.y - 3 ); high = Math.max( high, p.y - 3 ); reach = Math.max( reach, p.z ); }
ok( carts.count === lines[ 0 ].posts[ 0 ].n, 'not every trolley of the line flew' ); ok( low > 0.25 && high < 0.6, `trolleys lie at ${low.toFixed( 2 )}..${high.toFixed( 2 )} m` ); ok( reach > 8, `they only got ${reach.toFixed( 1 )} m` );
const v0 = carts.instanceMatrix.version; L.tickLoose( 1 / 60, far, world ); ok( carts.instanceMatrix.version === v0, 'still moving after 16 s' );
t.mend(); ok( pos.array.every( ( v, i ) => v === was[ i ] ) && ! t.posts.some( p => p.fallen ), 'not whole again' );
if ( bad.length ) { console.error( 'trolleys:\n  ' + bad.join( '\n  ' ) ); process.exit( 1 ); }
console.log( `trolleys ok: ${carts.count} flew up to ${reach.toFixed( 1 )} m, ${bits.count} pieces, all back` );
