// The parked TLT city bus of the Kadaka tee depot (src/bussipark.js) -> public/models/bus_tlt.glb
// Raw file: karpworkz' "MAN Lion's City 12G (EfficiencyHybrid)" (Sketchfab f4910577387c491bb37832d4abb1b01e, CC BY, the author
// asks for the credit "Made By KarpWorkz"), fetched with the Sketchfab MCP to Martin's Downloads\tallinn-racing-cars\
// man-lions-city.glb -> scripts/models/raw/tr-man-lions-city.glb.
// Martin, 18 Dec 2026: the buses are obstacles of the depot's vigursõit, they need not be high fidelity. So, like the harbour's
// coach (build-harbour.mjs `bake`): everything in ONE mesh with the colours in the vertices, no textures, flat-shaded in the game.
// Two meshes in the file: `hi` (the model thinned, the buses near the car) and `lo` (a drawn box in the same livery, about
// 800 triangles, the rest of the yard).
// The livery is TLT's (white body, turquoise lower panels with slanted ends, turquoise dashes along the roof's edge, read off
// ERR's photo of the 2020 gas buses): painted by position on the body's own material, which is cut into small triangles first so
// the pattern has vertices to live in.
//   node scripts/models/build-bus.mjs   (needs @gltf-transform/core extensions, meshoptimizer: npm i --no-save ...)
import fs from 'fs';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );

const SRC = 'scripts/models/raw/tr-man-lions-city.glb', OUT = 'public/models/bus_tlt.glb';
const LEN = 11.98; // MAN Lion's City 12 m
// the bus in the file: x across (the doors at -x), y up, z along (front +z); stray badge layers float far above and below it
const BOX = { x: [ - 0.42, 0.42 ], y: [ 0.98, 1.95 ], z: [ - 2.06, 1.36 ] };
const lin = c => c <= 0.04045 ? c / 12.92 : ( ( c + 0.055 ) / 1.055 ) ** 2.4;
const rgb = ( r, g, b ) => [ lin( r / 255 ), lin( g / 255 ), lin( b / 255 ) ];
const WHITE = rgb( 236, 238, 236 ), TURQ = rgb( 24, 178, 163 ), GLASS = rgb( 22, 28, 34 ), DARK = rgb( 34, 36, 38 );
const BODY = /^Base_Color$|^Material\.0(07|13|16)$/, GLASSM = /^Material$|^Headlight/;

const doc = await io.read( SRC ), root = doc.getRoot();
const tris = []; // [ ax, ay, az, bx, by, bz, cx, cy, cz, kind, r, g, b ] in the file's frame; kind 1 = body paint
const v = [ 0, 0, 0 ];
for ( const node of root.listNodes() ) {

	const mesh = node.getMesh();
	if ( ! mesh ) continue;
	const w = node.getWorldMatrix();
	const flip = w[ 0 ] * ( w[ 5 ] * w[ 10 ] - w[ 6 ] * w[ 9 ] ) - w[ 4 ] * ( w[ 1 ] * w[ 10 ] - w[ 2 ] * w[ 9 ] ) + w[ 8 ] * ( w[ 1 ] * w[ 6 ] - w[ 2 ] * w[ 5 ] ) < 0;
	for ( const prim of mesh.listPrimitives() ) {

		if ( prim.getMode() !== 4 ) continue;
		const pos = prim.getAttribute( 'POSITION' ), idx = prim.getIndices(), m = prim.getMaterial(), name = m ? m.getName() : '';
		const n = idx ? idx.getCount() : pos.getCount(), P = [];
		const lo = [ 9, 9, 9 ], hi = [ - 9, - 9, - 9 ];
		for ( let i = 0; i < n; i ++ ) {

			pos.getElement( idx ? idx.getScalar( i ) : i, v );
			const q = [ w[ 0 ] * v[ 0 ] + w[ 4 ] * v[ 1 ] + w[ 8 ] * v[ 2 ] + w[ 12 ], w[ 1 ] * v[ 0 ] + w[ 5 ] * v[ 1 ] + w[ 9 ] * v[ 2 ] + w[ 13 ], w[ 2 ] * v[ 0 ] + w[ 6 ] * v[ 1 ] + w[ 10 ] * v[ 2 ] + w[ 14 ] ];
			P.push( q );
			for ( let a = 0; a < 3; a ++ ) { lo[ a ] = Math.min( lo[ a ], q[ a ] ); hi[ a ] = Math.max( hi[ a ], q[ a ] ); }

		}

		// stray layers outside the bus, and the inside of it (the cab, seats, rails: nothing of them shows behind dark glass)
		if ( lo[ 1 ] > BOX.y[ 1 ] || hi[ 1 ] < BOX.y[ 0 ] || hi[ 1 ] > BOX.y[ 1 ] + 0.3 || lo[ 1 ] < BOX.y[ 0 ] - 0.3 ) continue;
		const body = BODY.test( name ), glass = GLASSM.test( name );
		if ( ! body && ! glass && lo[ 0 ] > - 0.315 && hi[ 0 ] < 0.315 && lo[ 1 ] > 1.1 && hi[ 1 ] < 1.8 && lo[ 2 ] > - 1.98 && hi[ 2 ] < 1.28 ) continue;
		if ( /Inside|Steering|Speaker|Radio/.test( name ) ) continue;
		const f = m ? m.getBaseColorFactor() : [ 0.5, 0.5, 0.5 ], tex = m && m.getBaseColorTexture();
		const c = glass ? GLASS : tex ? DARK : [ f[ 0 ], f[ 1 ], f[ 2 ] ];
		for ( let i = 0; i + 2 < P.length; i += 3 ) { const [ a, b, d ] = flip ? [ P[ i ], P[ i + 2 ], P[ i + 1 ] ] : [ P[ i ], P[ i + 1 ], P[ i + 2 ] ]; tris.push( [ ...a, ...b, ...d, body ? 1 : 0, ...c ] ); }

	}

}

// the livery: body paint by where it is. s = 0 at the tail .. 1 at the nose, h = 0 at the skirt .. 1 at the roof
const Y0 = 1.03, Y1 = 1.80;
function livery( x, y, z ) {

	const s = ( z - BOX.z[ 0 ] ) / ( BOX.z[ 1 ] - BOX.z[ 0 ] ) * LEN, h = ( y - Y0 ) / ( Y1 - Y0 );
	const side = Math.abs( x ) > 0.3;
	if ( ! side ) return h < 0.3 && ( z > 1.2 || z < - 1.9 ) ? TURQ : WHITE; // the nose and the tail: a turquoise bumper band
	if ( h < 0.43 ) { const u = ( s + h * 2.2 ) % 4.1; return u < 3.0 ? TURQ : WHITE; } // lower panels, their ends slanted
	if ( h > 0.9 && s > 1.2 && s < 11 ) return ( s + h ) % 0.8 < 0.45 ? TURQ : WHITE; // dashes along the roof's edge
	return WHITE;

}

// body triangles cut until no edge is over 6 cm of the file (about 20 cm on the bus)
function cut( t, out ) {

	const P = [ t.slice( 0, 3 ), t.slice( 3, 6 ), t.slice( 6, 9 ) ], d = ( a, b ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );
	const L = [ d( P[ 0 ], P[ 1 ] ), d( P[ 1 ], P[ 2 ] ), d( P[ 2 ], P[ 0 ] ) ], k = L.indexOf( Math.max( ...L ) );
	if ( L[ k ] < 0.06 ) { out.push( t ); return; }
	const a = P[ k ], b = P[ ( k + 1 ) % 3 ], c = P[ ( k + 2 ) % 3 ], m = [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ];
	cut( [ ...a, ...m, ...c, ...t.slice( 9 ) ], out ); cut( [ ...m, ...b, ...c, ...t.slice( 9 ) ], out );

}

const all = [];
for ( const t of tris ) if ( t[ 9 ] ) cut( t, all ); else all.push( t );
const key = new Map(), P = [], C = [], I = [];
for ( const t of all ) {

	let c = t.slice( 10, 13 );
	if ( ! t[ 9 ] && ( t[ 1 ] + t[ 4 ] + t[ 7 ] ) / 3 > 1.72 && c[ 0 ] > 0.1 && Math.abs( c[ 0 ] - c[ 2 ] ) < 0.05 ) c = WHITE; // the roof's grey skin: white from above, as on the aerial photo
	if ( t[ 9 ] ) c = livery( ( t[ 0 ] + t[ 3 ] + t[ 6 ] ) / 3, ( t[ 1 ] + t[ 4 ] + t[ 7 ] ) / 3, ( t[ 2 ] + t[ 5 ] + t[ 8 ] ) / 3 );
	for ( let k = 0; k < 3; k ++ ) {

		const x = t[ k * 3 ], y = t[ k * 3 + 1 ], z = t[ k * 3 + 2 ], id = `${x.toFixed( 4 )},${y.toFixed( 4 )},${z.toFixed( 4 )},${c.map( q => q.toFixed( 3 ) ).join( ',' )}`;
		let j = key.get( id );
		if ( j === undefined ) { j = P.length / 3; key.set( id, j ); P.push( x, y, z ); C.push( ...c ); }
		I.push( j );

	}

}

// front +x, the wheels on y 0, the middle at the origin, real size
const s = LEN / ( BOX.z[ 1 ] - BOX.z[ 0 ] ), zc = ( BOX.z[ 0 ] + BOX.z[ 1 ] ) / 2;
let ymin = 9; for ( let i = 1; i < P.length; i += 3 ) ymin = Math.min( ymin, P[ i ] );
const W = new Float32Array( P.length );
for ( let i = 0; i < P.length; i += 3 ) { W[ i ] = ( P[ i + 2 ] - zc ) * s; W[ i + 1 ] = ( P[ i + 1 ] - ymin ) * s; W[ i + 2 ] = - P[ i ] * s; }

function thin( target, err ) {

	// vertices are split by colour, so a colour edge is an open border to the simplifier and stays where it is
	const [ T ] = MeshoptSimplifier.simplify( new Uint32Array( I ), W, 3, target * 3, err, [ 'LockBorder' ] );
	const map = new Map(), P2 = [], C2 = [], I2 = new Uint32Array( T.length );
	for ( let i = 0; i < T.length; i ++ ) { let j = map.get( T[ i ] ); if ( j === undefined ) { j = P2.length / 3; map.set( T[ i ], j ); P2.push( W[ T[ i ] * 3 ], W[ T[ i ] * 3 + 1 ], W[ T[ i ] * 3 + 2 ] ); C2.push( C[ T[ i ] * 3 ], C[ T[ i ] * 3 + 1 ], C[ T[ i ] * 3 + 2 ] ); } I2[ i ] = j; }
	return { P: new Float32Array( P2 ), C: new Float32Array( C2 ), I: I2 };

}

// the far bus: a drawn box in the same livery (the sloppy simplifier's 700 triangles were a smeared lump). x along (nose +x),
// y up, z across; the sides in 0.5 m cells so the livery, the window band and the wheels are whole cells
function box() {

	const P2 = [], C2 = [], I2 = [], L = LEN, Wd = 2.55, H = 3.0, y0 = 0.32, TYRE = rgb( 26, 26, 28 ), ROOF = rgb( 226, 229, 228 );
	const quad = ( a, b, c, d, col ) => { const k = P2.length / 3; for ( const p of [ a, b, c, d ] ) { P2.push( ...p ); C2.push( ...col ); } I2.push( k, k + 1, k + 2, k, k + 2, k + 3 ); };
	const side = ( x, y ) => { // colour of a side cell: file frame z from x, h from y
		const fz = BOX.z[ 0 ] + ( x + L / 2 ) / L * ( BOX.z[ 1 ] - BOX.z[ 0 ] ), h = ( y - y0 ) / ( H - y0 );
		for ( const wx of [ - L / 2 + 2.75, L / 2 - 2.75 ] ) if ( Math.hypot( x - wx, y - 0.5 ) < 0.52 ) return TYRE;
		if ( h > 0.46 && h < 0.84 && Math.abs( x ) < L / 2 - 0.35 ) return GLASS;
		return livery( 0.35, Y0 + h * ( Y1 - Y0 ), fz );
	};
	const n = Math.round( L / 0.5 ), m = 8;
	for ( const z of [ - Wd / 2, Wd / 2 ] ) for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < m; j ++ ) {

		const x0 = - L / 2 + i * L / n, x1 = x0 + L / n, ya = y0 + j * ( H - y0 ) / m, yb = ya + ( H - y0 ) / m;
		quad( [ x0, ya, z ], [ x1, ya, z ], [ x1, yb, z ], [ x0, yb, z ], side( ( x0 + x1 ) / 2, ( ya + yb ) / 2 ) );

	}

	for ( const x of [ - L / 2, L / 2 ] ) for ( let j = 0; j < m; j ++ ) {

		const ya = y0 + j * ( H - y0 ) / m, yb = ya + ( H - y0 ) / m, h = ( j + 0.5 ) / m;
		quad( [ x, ya, - Wd / 2 ], [ x, ya, Wd / 2 ], [ x, yb, Wd / 2 ], [ x, yb, - Wd / 2 ], h < 0.3 ? TURQ : h > 0.42 && h < 0.86 ? GLASS : WHITE );

	}

	quad( [ - L / 2, H, - Wd / 2 ], [ L / 2, H, - Wd / 2 ], [ L / 2, H, Wd / 2 ], [ - L / 2, H, Wd / 2 ], ROOF );
	quad( [ - L / 2 + 0.6, H + 0.28, - 0.95 ], [ L / 2 - 4.2, H + 0.28, - 0.95 ], [ L / 2 - 4.2, H + 0.28, 0.95 ], [ - L / 2 + 0.6, H + 0.28, 0.95 ], WHITE ); // the gas tanks' cover
	for ( const z of [ - 0.95, 0.95 ] ) quad( [ - L / 2 + 0.6, H, z ], [ L / 2 - 4.2, H, z ], [ L / 2 - 4.2, H + 0.28, z ], [ - L / 2 + 0.6, H + 0.28, z ], ROOF );
	return { P: new Float32Array( P2 ), C: new Float32Array( C2 ), I: new Uint32Array( I2 ) };

}

const out = new Document(), buf = out.createBuffer(), scene = out.createScene();
const mat = out.createMaterial( 'bus' ).setBaseColorFactor( [ 1, 1, 1, 1 ] ).setRoughnessFactor( 0.7 ).setMetallicFactor( 0 ).setDoubleSided( true );
for ( const [ name, target, err ] of [ [ 'hi', + ( process.env.HI || 12000 ), 0.012 ], [ 'lo' ] ] ) {

	const g = name === 'lo' ? box() : thin( target, err );
	const prim = out.createPrimitive().setAttribute( 'POSITION', out.createAccessor().setType( 'VEC3' ).setArray( g.P ).setBuffer( buf ) )
		.setAttribute( 'COLOR_0', out.createAccessor().setType( 'VEC3' ).setArray( g.C ).setBuffer( buf ) )
		.setIndices( out.createAccessor().setType( 'SCALAR' ).setArray( g.I ).setBuffer( buf ) ).setMaterial( mat );
	scene.addChild( out.createNode( name ).setMesh( out.createMesh( name ).addPrimitive( prim ) ) );
	let lo = [ 99, 99, 99 ], hi = [ - 99, - 99, - 99 ];
	for ( let i = 0; i < g.P.length; i ++ ) { lo[ i % 3 ] = Math.min( lo[ i % 3 ], g.P[ i ] ); hi[ i % 3 ] = Math.max( hi[ i % 3 ], g.P[ i ] ); }
	console.log( name, I.length / 3, '->', g.I.length / 3, 'triangles', lo.map( q => q.toFixed( 2 ) ), hi.map( q => q.toFixed( 2 ) ) );

}

await out.transform( meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
await io.write( OUT, out );
console.log( OUT, ( fs.statSync( OUT ).size / 1e3 ).toFixed( 0 ), 'kB' );
