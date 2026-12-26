// One house, one drawing (Martin, 26 Dec 2026: "3D mudel ja foto lähevad konflikti"). The map's photo walls (R2 facades/v1) are another model than the houses the game draws: they stand
// metres off, and a cut along the drawn house's outline leaves their canopies and fronts hanging before it. This finds the photo houses that ARE such a house, whole, triangle by triangle:
//   WRITE=1 node scripts/facades/doubles.mjs       writes src/photo-own.json (src/facades.js leaves those triangles out, src/world.js the same house's plain block); run it after a drawn house was added or moved
//   node scripts/facades/doubles.mjs [id ...]      what is still left at each house, and whose it seems to be; packs come from the live game (.cache/facades)
//   node scripts/facades/doubles.mjs --stale       offline (npm test): fails when the outlines (or the map) have changed since the list was written
// A house of the map goes when a quarter of its roof or more lies in the drawn outline and nothing of what the cuts leave of it reaches 4 m past that. One that reaches further has parts nobody drew: it stays, cut (unless that is under 7 % of a house otherwise wholly ours, within 6 m).
import { createServer } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const el = () => new Proxy( function () {}, { get: ( t, k ) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : el(), apply: () => el(), set: () => true, construct: () => el() } );
globalThis.document = { createElement: el, createElementNS: el, addEventListener() {}, body: el(), documentElement: el(), querySelector: () => null, getElementById: () => null };
globalThis.window = globalThis; globalThis.addEventListener ||= () => {}; globalThis.location ||= { search: '', href: 'https://x/', hash: '', hostname: 'x' }; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia ||= () => ( { matches: false, addEventListener() {} } ); globalThis.innerWidth = 1280; globalThis.innerHeight = 720; globalThis.devicePixelRatio = 1; globalThis.requestAnimationFrame ||= () => 0;
const v = await createServer( { configFile: false, define: { __CITY_VER__: '"dev"', __MODELS_VER__: '"dev"', __BAKE_VER__: '"dev"' }, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true } } );
const L = f => v.ssrLoadModule( '/src/' + f + '.js' );
const { cutMesh, boxBounds } = await L( 'passages' ), malls = await L( 'malls' ), lm = await L( 'landmarks' ), fuel = await L( 'fuel-stations' ), wash = await L( 'wash' ), t1 = await L( 't1-plan' );
const M = process.argv.includes( '--stale' ) ? {} : { ...JSON.parse( readFileSync( 'public/city/manifest.json' ) ), ...JSON.parse( readFileSync( 'public/city/extra.json' ) ) };
const REST = []; for ( const f of [ 'lauluvaljak', 'vabaduse', 'skijump', 'football', 'teletorn-tower', 'laane', 'pakri', 'bussipark', 'kopli' ] ) REST.push( [ f, ( await L( f ) ).CUTS ] );
const LINDA = ( await L( 'linda-rules' ) ).LINDA_CUTS;
const PHOTO = new Set( [ ...fuel.ROOF_CUTS, ...wash.WASH_PHOTO_CUTS, ...malls.PHOTO_CUTS, ...t1.T1_PHOTO_CUTS ] ), ALL = [ ...LINDA, ...fuel.STATION_CUTS, ...wash.WASH_CUTS, ...malls.CUTS, ...lm.CUTS, ...REST.flatMap( r => r[ 1 ] ), ...fuel.ROOF_CUTS, ...wash.WASH_PHOTO_CUTS, ...malls.PHOTO_CUTS, ...t1.T1_PHOTO_CUTS ];
for ( const r of REST ) if ( ! r[ 1 ] ) throw new Error( 'no CUTS in ' + r[ 0 ] );
const poly = c => { const p = []; for ( let i = 2; i + 1 < c.length; i += 2 ) p.push( [ c[ i ], c[ i + 1 ] ] ); return p; };
// the airport: its deck's outline cuts the map's terminal at the kerb on purpose, the terminal itself is the photo
const KEEP = new Set( [ 'lennujaam' ] );
const OBJ = [ ...malls.SITES.filter( s => ( s.cut || [] ).length ).map( s => ( { id: s.id, kind: s.facade ? 'facade' : s.chain ? 'store' : 'plain', P: s.cut.map( c => poly( [ 0, 0, ...c ] ) ) } ) ),
	...JSON.parse( readFileSync( 'src/landmarks-data.json' ) ).filter( d => d.cut.length ).map( d => ( { id: d.id, kind: 'landmark', P: d.cut.map( c => poly( [ 0, 0, ...c ] ) ) } ) ),
	...REST.map( ( [ id, C ] ) => ( { id, kind: 'place', P: C.filter( c => c[ 0 ] === 'P' ).map( poly ) } ) ) ].filter( o => ! KEEP.has( o.id ) ), WANT = process.argv.slice( 2 ).filter( a => a[ 0 ] !== '-' ), OUT = 'src/photo-own.json';
const HASH = createHash( 'sha1' ).update( JSON.stringify( OBJ.map( o => [ o.id, o.P ] ) ) + readFileSync( 'scripts/city.json' ) ).digest( 'hex' ).slice( 0, 10 ), OLD = existsSync( OUT ) ? JSON.parse( readFileSync( OUT ) ) : { v: '', drop: {} };
if ( process.argv.includes( '--stale' ) ) { const ok = OLD.v === HASH; console.log( ok ? `photo doubles: ok (${ OBJ.length } drawn houses, ${ Object.keys( OLD.drop ).length } photo packs)` : 'photo doubles: a drawn house was added or moved; run WRITE=1 node scripts/facades/doubles.mjs' ); process.exit( ok ? 0 : 1 ); }
await v.close();
const inside = ( P, x, z ) => { let c = false; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) { const a = P[ i ], b = P[ j ]; if ( ( a[ 1 ] > z ) !== ( b[ 1 ] > z ) && x < ( b[ 0 ] - a[ 0 ] ) * ( z - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) + a[ 0 ] ) c = ! c; } return c; };
const gap = ( P, x, z ) => { if ( inside( P, x, z ) ) return 0; let m = 1e9; for ( let i = 0, j = P.length - 1; i < P.length; j = i ++ ) { const a = P[ j ], b = P[ i ], dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz || 1 ) ) ); m = Math.min( m, Math.hypot( a[ 0 ] + dx * t - x, a[ 1 ] + dz * t - z ) ); } return m; };
const DROP = {}, BLOCK = {}, sets = L => new Map( Object.entries( process.env.WRITE ? {} : L || {} ).map( ( [ k, R ] ) => { const S = new Set(); for ( let i = 0; i < R.length; i += 2 ) for ( let j = 0; j < R[ i + 1 ]; j ++ ) S.add( R[ i ] + j ); return [ k, S ]; } ) ), gone = sets( OLD.drop ), goneB = sets( OLD.block );
const has = new Set( M.facadeChunks.map( c => c[ 0 ] + '_' + c[ 1 ] ) ), C = '.cache/facades/', Q = 0.02; mkdirSync( C, { recursive: true } );
const packs = new Map();
const cpk = new Map(), blocks = new Map();
function block( key ) { // the map's own plain blocks of a chunk (public/city, world.js makeBuildings), the same way

	if ( blocks.has( key ) ) return blocks.get( key );
	const [ cx, cy ] = key.split( '_' ).map( Number ), f = `public/city/pk_c_${ Math.floor( cx / 4 ) }_${ Math.floor( cy / 4 ) }.bin`; let buf = null;
	if ( ! cpk.has( f ) ) cpk.set( f, existsSync( f ) ? readFileSync( f ) : null );
	const b = cpk.get( f ); if ( b ) { const q = b.buffer.slice( b.byteOffset, b.byteOffset + b.length ), n = new Int32Array( q, 0, 2 )[ 1 ], I = new Int32Array( q, 8, n * 4 ); for ( let i = 0; i < n; i ++ ) if ( I[ i * 4 ] === cx && I[ i * 4 + 1 ] === cy ) buf = q.slice( I[ i * 4 + 2 ], I[ i * 4 + 2 ] + I[ i * 4 + 3 ] ); }
	if ( ! buf ) { blocks.set( key, null ); return null; }
	const h = new Uint32Array( buf, 0, 4 ), nv = h[ 1 ], q = new Int16Array( buf, 16, nv * 3 ), a = 16 + ( nv * 3 + ( nv * 3 ) % 2 ) * 2, at = new Int16Array( buf, a, nv * 2 ), io = a + nv * 4, I = ( h[ 3 ] ? new Uint32Array( buf.slice( io ) ) : new Uint16Array( buf.slice( io ) ) ).subarray( 0, h[ 2 ] );
	const ox = M.gridE + cx * M.chunk - 542000, oz = 6589000 - M.gridN - cy * M.chunk, P = new Float32Array( I.length * 3 ), id = [];
	I.forEach( ( v, i ) => { P[ i * 3 ] = ox + q[ v * 3 ] / 10; P[ i * 3 + 1 ] = q[ v * 3 + 1 ] / 10; P[ i * 3 + 2 ] = oz - q[ v * 3 + 2 ] / 10; id.push( [ q[ v * 3 ], q[ v * 3 + 1 ], q[ v * 3 + 2 ], at[ v * 2 ], at[ v * 2 + 1 ] ].join() ); } );
	const o = { P, by: houses( id ) }; blocks.set( key, o ); return o;

}
function houses( id ) { // triangles joined by equal corners

	const V = id.length, up = Int32Array.from( { length: V }, ( _, i ) => i ), root = i => { while ( up[ i ] !== i ) i = up[ i ] = up[ up[ i ] ]; return i; }, at = new Map(), by = new Map();
	id.forEach( ( k, i ) => { if ( at.has( k ) ) up[ root( i ) ] = root( at.get( k ) ); else at.set( k, i ); } );
	for ( let i = 0; i < V; i += 3 ) { up[ root( i ) ] = root( i + 1 ); up[ root( i + 1 ) ] = root( i + 2 ); }
	for ( let i = 0; i < V; i += 3 ) { const r = root( i ); if ( ! by.has( r ) ) by.set( r, [] ); by.get( r ).push( i ); }
	return [ ...by.values() ];

}
async function pack( key ) { // the photo houses of a chunk: { P (world), comp of every triangle }

	if ( packs.has( key ) ) return packs.get( key );
	if ( ! existsSync( C + key ) ) { const r = await fetch( 'https://tallinn.racing/api/r2/facades/v1/' + key + '.bin' ); if ( ! r.ok ) { packs.set( key, null ); return null; } writeFileSync( C + key, Buffer.from( await r.arrayBuffer() ) ); }
	const f = readFileSync( C + key ), buf = f.buffer.slice( f.byteOffset, f.byteOffset + f.length ), H = new Uint32Array( buf, 0, 4 ), V = H[ 2 ], q = new Int16Array( buf, 16 + H[ 1 ] * 16 + V * 16, V * 3 );
	const [ kx, ky ] = key.split( '_' ).map( Number ), X0 = M.gridE + ( kx + 0.5 ) * M.chunk - 542000, Z0 = 6589000 - M.gridN - ( ky + 0.5 ) * M.chunk, P = new Float32Array( V * 3 );
	for ( let j = 0; j < V; j ++ ) { P[ j * 3 ] = q[ j * 3 ] * Q + X0; P[ j * 3 + 1 ] = q[ j * 3 + 1 ] * Q; P[ j * 3 + 2 ] = q[ j * 3 + 2 ] * Q + Z0; }
	const o = { P, by: houses( Array.from( { length: V }, ( _, i ) => q[ i * 3 ] + ',' + q[ i * 3 + 1 ] + ',' + q[ i * 3 + 2 ] ) ) }; packs.set( key, o ); return o;

}
const area = ( p, a, b, c, flat ) => { const u = [ 0, 1, 2 ].map( k => p[ b * 3 + k ] - p[ a * 3 + k ] ), w = [ 0, 1, 2 ].map( k => p[ c * 3 + k ] - p[ a * 3 + k ] ), y = Math.abs( u[ 2 ] * w[ 0 ] - u[ 0 ] * w[ 2 ] ) / 2; return flat ? y : Math.hypot( u[ 1 ] * w[ 2 ] - u[ 2 ] * w[ 1 ], u[ 2 ] * w[ 0 ] - u[ 0 ] * w[ 2 ], u[ 0 ] * w[ 1 ] - u[ 1 ] * w[ 0 ] ) / 2; };
const rows = [];
for ( const o of OBJ ) {

	if ( WANT.length && ! WANT.includes( o.id ) ) continue;
	const X = o.P.flat().map( p => p[ 0 ] ), Z = o.P.flat().map( p => p[ 1 ] ), bb = [ Math.min( ...X ) - 12, Math.max( ...X ) + 12, Math.min( ...Z ) - 12, Math.max( ...Z ) + 12 ];
	const cuts = ALL.filter( b => { const e = boxBounds( b ); return e[ 1 ] > bb[ 0 ] && e[ 0 ] < bb[ 1 ] && e[ 3 ] > bb[ 2 ] && e[ 2 ] < bb[ 3 ]; } );
	for ( let kx = Math.floor( ( bb[ 0 ] + 542000 - M.gridE ) / M.chunk ) - 1; kx <= ( bb[ 1 ] + 542000 - M.gridE ) / M.chunk + 1; kx ++ ) for ( let ky = Math.floor( ( 6589000 - bb[ 3 ] - M.gridN ) / M.chunk ) - 1; ky <= ( 6589000 - bb[ 2 ] - M.gridN ) / M.chunk + 1; ky ++ ) {

		const key = kx + '_' + ky;
		for ( const [ pk, went, OUTL, what ] of [ [ has.has( key ) ? await pack( key ) : null, gone, DROP, 'photo' ], [ block( key ), goneB, BLOCK, 'block' ] ] ) if ( pk )
		for ( const T of pk.by ) {

			if ( went.get( key )?.has( T[ 0 ] / 3 ) ) continue;
			const p = pk.P; let in1 = 0, all = 0, near = 1e9, hit = false;
			for ( const i of T ) { const x = p[ i * 3 ], z = p[ i * 3 + 2 ]; if ( x > bb[ 0 ] && x < bb[ 1 ] && z > bb[ 2 ] && z < bb[ 3 ] ) { hit = true; break; } }
			if ( ! hit ) continue;
			for ( const i of T ) { const w = area( p, i, i + 1, i + 2, true ); for ( const [ a, b ] of [ [ 0.33, 0.33 ], [ 0.7, 0.15 ], [ 0.15, 0.7 ], [ 0.15, 0.15 ] ] ) { const t = 1 - a - b, x = p[ i * 3 ] * t + p[ i * 3 + 3 ] * a + p[ i * 3 + 6 ] * b, z = p[ i * 3 + 2 ] * t + p[ i * 3 + 5 ] * a + p[ i * 3 + 8 ] * b, g = Math.min( ...o.P.map( q => gap( q, x, z ) ) ); near = Math.min( near, g ); all += w / 4; if ( g === 0 ) in1 += w / 4; } }
			if ( near > 1 ) continue;
			const sub = new Float32Array( T.length * 9 ); T.forEach( ( i, k ) => sub.set( p.subarray( i * 3, i * 3 + 9 ), k * 9 ) );
			const r = cutMesh( { pos: sub, attrs: [ new Float32Array( T.length * 6 ) ], index: null }, what === 'photo' ? cuts : cuts.filter( c => ! PHOTO.has( c ) ) ), O = r ? r.pos : sub, I = r ? r.index : Uint32Array.from( { length: T.length * 3 }, ( _, j ) => j );
			let left = 0, far = 0; const e = [ 1e9, - 1e9, 1e9, - 1e9, 1e9, - 1e9 ];
			for ( let j = 0; j < I.length; j += 3 ) { const w = area( O, I[ j ], I[ j + 1 ], I[ j + 2 ] ); if ( w < 0.05 ) continue; left += w; for ( let k = 0; k < 3; k ++ ) far = Math.max( far, Math.min( ...o.P.map( q => gap( q, O[ I[ j + k ] * 3 ], O[ I[ j + k ] * 3 + 2 ] ) ) ) ); for ( let k = 0; k < 3; k ++ ) for ( let m = 0; m < 3; m ++ ) { const c = O[ I[ j + k ] * 3 + m ]; e[ m * 2 ] = Math.min( e[ m * 2 ], c ); e[ m * 2 + 1 ] = Math.max( e[ m * 2 + 1 ], c ); } }
			const share = in1 / ( all || 1 ), own = share >= 0.25 && far <= 4 || share >= 0.95 && far <= 6 && left < 0.07 * all;
			if ( own && left > 0.5 ) ( OUTL[ key ] ||= new Set() ), T.forEach( i => OUTL[ key ].add( i / 3 ) );
			if ( left > 3 ) rows.push( { what, own, far, id: o.id, kind: o.kind, key, tri: T[ 0 ] / 3, n: T.length, share: in1 / ( all || 1 ), roof: all, left, e } );

		}

	}

}
for ( const r of rows.sort( ( a, b ) => a.kind.localeCompare( b.kind ) || a.id.localeCompare( b.id ) || b.left - a.left ) ) console.log( `${ r.own ? 'DOUBLE ' : 'stays  ' }${ r.what } ${ r.kind } ${ r.id }  own ${ ( r.share * 100 ).toFixed( 0 ) }% of ${ r.roof.toFixed( 0 ) } m2  left ${ r.left.toFixed( 0 ) } m2, ${ r.far.toFixed( 1 ) } m out  x ${ r.e[ 0 ].toFixed( 1 ) }..${ r.e[ 1 ].toFixed( 1 ) } y ${ r.e[ 2 ].toFixed( 1 ) }..${ r.e[ 3 ].toFixed( 1 ) } z ${ r.e[ 4 ].toFixed( 1 ) }..${ r.e[ 5 ].toFixed( 1 ) }  ${ r.key }#${ r.tri }+${ r.n }` );
if ( process.env.JSON ) writeFileSync( process.env.JSON, globalThis.JSON.stringify( rows ) );
if ( process.env.WRITE ) {

	const runs = D => { const o = {}; for ( const k of Object.keys( D ).sort() ) { const S = [ ...D[ k ] ].sort( ( a, b ) => a - b ), R = []; for ( const t of S ) if ( R.length && R.at( - 2 ) + R.at( - 1 ) === t ) R[ R.length - 1 ] ++; else R.push( t, 1 ); o[ k ] = R; } return o; }, sum = D => Object.values( D ).reduce( ( a, S ) => a + S.size, 0 );
	writeFileSync( OUT, JSON.stringify( { v: HASH, drop: runs( DROP ), block: runs( BLOCK ) } ) ); console.log( `left out: ${ sum( DROP ) } photo triangles in ${ Object.keys( DROP ).length } packs, ${ sum( BLOCK ) } of the plain blocks in ${ Object.keys( BLOCK ).length } chunks` ); process.exit( 0 );

}
const bad = rows.filter( r => r.own ); console.log( bad.length ? bad.length + ' photo houses still stand at a drawn one' : 'photo doubles: none' );
process.exit( bad.length ? 1 : 0 );
