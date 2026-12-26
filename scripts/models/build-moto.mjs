// The first motorcycle (Martin, 26 Dec 2026): node build-moto.mjs   (in a folder with @gltf-transform/core extensions functions, meshoptimizer; REPO=/path)
// Source: "Enduro bike" by Zaborchik (Sketchfab 5bb654ae..., CC BY 4.0), his own model: part names in his own words, no game's names in the file. The four "KTM 450 / 525
// EXC" files on Sketchfab are ONE mesh under four names, so whose it is nobody can say: not used.
// What is ours: the bike is turned round left to right (the source has the chain on the right and the rear disc on the left), its four-stroke exhaust is
// gone and a two-stroke's expansion chamber and silencer are built in, a head lamp, a tail lamp, hand guards. No maker's lettering anywhere.
// Out: public/models/ktm300.glb, top nodes body, fork (turns with the bars), slide (the lower fork, goes up and down), swing, wheel_0 .. wheel_3 (1 and 3 are
// specks inside the hubs: the game's wheels are pairs, src/moto.js).
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, prune, dedup, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
const REPO = process.env.REPO || new URL( '../..', import.meta.url ).pathname, SRC = REPO + '/scripts/models/raw/tr-enduro-zaborchik.glb', OUT = REPO + '/public/models/ktm300.glb';
const S = 1.48 / 3.03, TY = 0.35 + 0.605 * S, TZ = 0.79 - 1.645 * S;
const MAT = { // [ colour linear, metalness, roughness ]
	paint: [ [ 0.86, 0.105, 0.004 ], 0, 0.38 ], black: [ [ 0.012, 0.012, 0.013 ], 0, 0.6 ], seat: [ [ 0.016, 0.016, 0.018 ], 0, 0.92 ], tyre: [ [ 0.018, 0.018, 0.019 ], 0, 0.95 ], dark: [ [ 0.05, 0.051, 0.055 ], 0.55, 0.5 ],
	alu: [ [ 0.52, 0.53, 0.55 ], 0.85, 0.36 ], cast: [ [ 0.2, 0.2, 0.21 ], 0.6, 0.55 ], rim: [ [ 0.03, 0.03, 0.033 ], 0.6, 0.35 ], steel: [ [ 0.6, 0.6, 0.6 ], 1, 0.25 ], tank: [ [ 0.62, 0.6, 0.5 ], 0, 0.5 ], pipe: [ [ 0.5, 0.45, 0.37 ], 1, 0.24 ], lens: [ [ 0.86, 0.9, 0.95 ], 0.1, 0.08 ], tail: [ [ 0.5, 0.01, 0.012 ], 0, 0.2 ], white: [ [ 0.8, 0.8, 0.78 ], 0, 0.4 ] };
const tri = {}, put = ( g, m, a, b, c ) => ( ( ( tri[ g ] = tri[ g ] || {} )[ m ] = tri[ g ][ m ] || [] ).push( ...a, ...b, ...c ) );
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder } ); await MeshoptEncoder.ready;
const src = await io.read( SRC );
const DROP = /^(Cylinder\.019_42|Cylinder\.002_22|Cube\.005_23|Cylinder\.003_24)$/;
const matOf = ( n, s ) => /^shina/.test( n ) ? 'tyre' : /^disk_0/.test( n ) ? 'rim' : /^spici/.test( n ) ? 'steel' : /tormoznoi disk/.test( n ) ? 'steel' : /^sedlo/.test( n ) ? 'seat' : /^nomer/.test( n ) ? 'paint' : /^(Cube\.019|krishka)/.test( n ) ? ( /krishka/.test( n ) ? 'black' : 'tank' )
	: /^amortizator v_5/.test( n ) ? 'alu' : /^(amortizator v\.001|vtylka|bolt|RYCHKI|zvesdz)/.test( n ) ? ( s === 'Material.012' ? 'black' : 'cast' ) : /^(zadnii rama)/.test( n ) ? 'alu' : /^sep/.test( n ) ? 'dark' : /^(Cube_12|Cube\.011|provod|BezierCurve|Plane|knopki|zadnii kojyx)/.test( n ) ? 'black' : /^(Cylinder\.015|Cube\.026|Cylinder\.004|Cube\.010)/.test( n ) ? 'cast' : /^ricgag/.test( n ) ? 'alu' : 'dark';
for ( const n of src.getRoot().listNodes() ) {

	if ( ! n.getMesh() ) continue;
	const name = n.getParentNode().getName(), M = n.getWorldMatrix(); if ( DROP.test( name ) ) continue;
	for ( const p of n.getMesh().listPrimitives() ) {

		const P = p.getAttribute( 'POSITION' ), I = p.getIndices().getArray(), sm = p.getMaterial()?.getName(), N = P.getCount(), W = [], at = new Map(), rep = [];
		for ( let i = 0; i < N; i ++ ) { const [ x, y, z ] = P.getElement( i, [] ), w = [ M[ 0 ] * x + M[ 4 ] * y + M[ 8 ] * z + M[ 12 ], M[ 1 ] * x + M[ 5 ] * y + M[ 9 ] * z + M[ 13 ], M[ 2 ] * x + M[ 6 ] * y + M[ 10 ] * z + M[ 14 ] ], k = w.map( a => Math.round( a * 2000 ) ).join(); W.push( w ); if ( ! at.has( k ) ) at.set( k, i ); rep.push( at.get( k ) ); }
		const f = rep.map( ( _, i ) => i ), g = a => { while ( f[ a ] !== a ) a = f[ a ] = f[ f[ a ] ]; return a; };
		for ( let t = 0; t < I.length; t += 3 ) { const a = g( rep[ I[ t ] ] ); f[ g( rep[ I[ t + 1 ] ] ) ] = a; f[ g( rep[ I[ t + 2 ] ] ) ] = a; }
		const box = new Map(); for ( const i of I ) { const r = g( rep[ i ] ); let b = box.get( r ); if ( ! b ) box.set( r, b = { a: [ 9, 9, 9 ], b: [ - 9, - 9, - 9 ] } ); for ( let e = 0; e < 3; e ++ ) { b.a[ e ] = Math.min( b.a[ e ], W[ i ][ e ] ); b.b[ e ] = Math.max( b.b[ e ], W[ i ][ e ] ); } }
		const flip = n.getWorldMatrix(), det = flip[ 0 ] * ( flip[ 5 ] * flip[ 10 ] - flip[ 6 ] * flip[ 9 ] ) - flip[ 4 ] * ( flip[ 1 ] * flip[ 10 ] - flip[ 2 ] * flip[ 9 ] ) + flip[ 8 ] * ( flip[ 1 ] * flip[ 6 ] - flip[ 2 ] * flip[ 5 ] );
		for ( let t = 0; t < I.length; t += 3 ) {

			const b = box.get( g( rep[ I[ t ] ] ) ), cz = ( W[ I[ t ] ][ 2 ] + W[ I[ t + 1 ] ][ 2 ] + W[ I[ t + 2 ] ][ 2 ] ) / 3, front = cz > 0.6;
			let grp = 'body';
			if ( /^(disk_0|shina|spici|vtylka|tormoznoi disk)/.test( name ) ) grp = front ? 'wheel_0' : 'wheel_2';
			else if ( /^zvesdz/.test( name ) ) grp = 'wheel_2';
			else if ( /^(perednie tormoz|bolti 1 tormoz)/.test( name ) ) grp = front ? 'slide' : 'swing';
			else if ( /^bolt 1 koleso_4/.test( name ) ) grp = 'slide';
			else if ( /^(bolt 1 koleso\.001|zadnii rama|zadnii kojyx|sep_)/.test( name ) ) grp = 'swing';
			else if ( /^(amortizator|provod|derjatel|RYCHKI|knopki|bolti ryl|BezierCurve)/.test( name ) ) grp = 'fork';
			else if ( /^nomer/.test( name ) ) { if ( b.a[ 2 ] > 1.25 ) grp = 'slide'; else if ( b.a[ 1 ] > 1.05 || b.a[ 2 ] > 0.72 ) grp = 'fork'; }
			const keep = front && /^(tormoznoi disk|perednie tormoz|bolti 1 tormoz|vtylka|provod)/.test( name ) || /^provod/.test( name ), sx = keep ? 1 : - 1; // (the front brake stays on the left)
			const V = [ 0, 1, 2 ].map( k => { const w = W[ I[ t + k ] ]; return [ w[ 0 ] * S * sx, w[ 1 ] * S + TY, w[ 2 ] * S + TZ ]; } );
			if ( ( det < 0 ) !== ( sx < 0 ) ) V.reverse();
			put( grp, matOf( name, sm ), ...V );

		}

	}

}
// ---- ours ----
const sub = ( a, b ) => a.map( ( v, i ) => v - b[ i ] ), add = ( a, b, k = 1 ) => a.map( ( v, i ) => v + b[ i ] * k ), cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], nrm = a => { const l = Math.hypot( ...a ) || 1; return a.map( v => v / l ); };
// a tube along points [ x, y, z, r ] through a smooth curve, its ends closed. flat: squeeze across x
function tube( grp, mat, pts, { seg = 18, n = 6, sq = 1 } = {} ) {

	const C = []; for ( let i = 0; i < pts.length - 1; i ++ ) for ( let k = 0; k < n; k ++ ) { const [ a, b, c, d ] = [ pts[ Math.max( 0, i - 1 ) ], pts[ i ], pts[ i + 1 ], pts[ Math.min( pts.length - 1, i + 2 ) ] ], t = k / n; C.push( b.map( ( _, e ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ) ) ); }
	C.push( pts.at( - 1 ) );
	let u = null; const R = C.map( ( p, i ) => { const d = nrm( sub( C[ Math.min( C.length - 1, i + 1 ) ], C[ Math.max( 0, i - 1 ) ] ).slice( 0, 3 ) ); u = nrm( u ? add( u, d, - dot( u, d ) ) : cross( d, Math.abs( d[ 0 ] ) > 0.9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ] ) ); const v = cross( d, u ); return Array.from( { length: seg }, ( _, k ) => { const a = k / seg * 2 * Math.PI, o = [ 0, 1, 2 ].map( e => ( u[ e ] * Math.cos( a ) + v[ e ] * Math.sin( a ) ) * p[ 3 ] ); o[ 0 ] *= sq; return add( p.slice( 0, 3 ), o ); } ); } );
	for ( let i = 0; i < R.length - 1; i ++ ) for ( let k = 0; k < seg; k ++ ) { const q = ( k + 1 ) % seg; put( grp, mat, R[ i ][ k ], R[ i ][ q ], R[ i + 1 ][ k ] ); put( grp, mat, R[ i ][ q ], R[ i + 1 ][ q ], R[ i + 1 ][ k ] ); }
	for ( const [ r, c, s ] of [ [ R[ 0 ], C[ 0 ], 1 ], [ R.at( - 1 ), C.at( - 1 ), 0 ] ] ) for ( let k = 0; k < seg; k ++ ) { const q = ( k + 1 ) % seg; s ? put( grp, mat, c.slice( 0, 3 ), r[ q ], r[ k ] ) : put( grp, mat, c.slice( 0, 3 ), r[ k ], r[ q ] ); }

}
// a plate of the outline [ [ a, b ] ... ] in the plane given by origin, A, B, thick along A x B, bowed
function plate( grp, mat, O, A, B, out, th, bow = 0 ) {

	const N = nrm( cross( A, B ) ), c = [ 0, 1 ].map( e => out.reduce( ( s, p ) => s + p[ e ], 0 ) / out.length ), P = ( a, b, h ) => add( add( add( O, A, a ), B, b ), N, h + bow * a * a ), n = out.length;
	for ( let i = 0; i < n; i ++ ) { const p = out[ i ], q = out[ ( i + 1 ) % n ]; put( grp, mat, P( ...c, th / 2 ), P( ...p, th / 2 ), P( ...q, th / 2 ) ); put( grp, mat, P( ...c, - th / 2 ), P( ...q, - th / 2 ), P( ...p, - th / 2 ) ); put( grp, mat, P( ...p, - th / 2 ), P( ...q, - th / 2 ), P( ...q, th / 2 ) ); put( grp, mat, P( ...p, - th / 2 ), P( ...q, th / 2 ), P( ...p, th / 2 ) ); }

}
// the expansion chamber: out of the cylinder's front, a loop down, the fat belly past the clutch cover on the right, the stinger, the silencer
tube( 'body', 'pipe', [ [ 0, 0.63, 0.22, 0.021 ], [ - 0.012, 0.615, 0.3, 0.022 ], [ - 0.045, 0.53, 0.352, 0.027 ], [ - 0.095, 0.42, 0.345, 0.036 ], [ - 0.15, 0.345, 0.27, 0.05 ], [ - 0.19, 0.375, 0.17, 0.06 ], [ - 0.205, 0.475, 0.105, 0.06 ], [ - 0.19, 0.58, 0.05, 0.047 ], [ - 0.17, 0.655, - 0.03, 0.03 ], [ - 0.16, 0.7, - 0.13, 0.0165 ], [ - 0.165, 0.735, - 0.25, 0.015 ], [ - 0.18, 0.775, - 0.36, 0.016 ] ], { seg: 22, n: 7 } );
tube( 'body', 'alu', [ [ - 0.18, 0.77, - 0.345, 0.02 ], [ - 0.181, 0.777, - 0.37, 0.04 ], [ - 0.182, 0.785, - 0.4, 0.045 ], [ - 0.19, 0.838, - 0.62, 0.045 ] ], { seg: 20, n: 4 } );
tube( 'body', 'black', [ [ - 0.19, 0.838, - 0.62, 0.046 ], [ - 0.191, 0.846, - 0.655, 0.044 ], [ - 0.192, 0.85, - 0.672, 0.03 ] ], { seg: 20, n: 3 } );
tube( 'body', 'dark', [ [ - 0.192, 0.849, - 0.668, 0.013 ], [ - 0.193, 0.858, - 0.705, 0.013 ] ], { seg: 12, n: 1 } );
// the cylinder: cooled by water, small and plain, with its head
tube( 'body', 'alu', [ [ 0, 0.56, 0.12, 0.058 ], [ 0, 0.63, 0.16, 0.058 ], [ 0, 0.7, 0.2, 0.06 ], [ 0, 0.725, 0.214, 0.05 ] ], { seg: 20, n: 2 } );
// head lamp in the front plate, tail lamp under the rear mudguard
const fw = nrm( [ 0, 0.25, 1 ] ), fu = nrm( cross( fw, [ 1, 0, 0 ] ) );
plate( 'fork', 'black', [ 0, 1.03, 0.497 ], [ 1, 0, 0 ], fu, [ [ - 0.085, 0.045 ], [ - 0.075, - 0.045 ], [ - 0.045, - 0.075 ], [ 0.045, - 0.075 ], [ 0.075, - 0.045 ], [ 0.085, 0.045 ], [ 0.05, 0.062 ], [ - 0.05, 0.062 ] ], 0.03 );
plate( 'fork', 'lens', [ 0, 1.033, 0.514 ], [ 1, 0, 0 ], fu, [ [ - 0.07, 0.035 ], [ - 0.062, - 0.036 ], [ - 0.036, - 0.06 ], [ 0.036, - 0.06 ], [ 0.062, - 0.036 ], [ 0.07, 0.035 ], [ 0.04, 0.048 ], [ - 0.04, 0.048 ] ], 0.012, - 1.2 );
plate( 'body', 'tail', [ 0, 0.945, - 0.875 ], [ - 1, 0, 0 ], nrm( [ 0, 1, - 0.35 ] ), [ [ - 0.045, 0.02 ], [ - 0.04, - 0.02 ], [ 0.04, - 0.02 ], [ 0.045, 0.02 ] ], 0.025 );
// hand guards: a plate before each grip on an arm from the bar
for ( const s of [ 1, - 1 ] ) {

	const O = [ s * 0.44, 1.215, 0.355 ], A = nrm( [ s, 0, - 0.22 ] ), B = nrm( [ 0, 1, - 0.15 ] ), out = [ [ - 0.12, - 0.03 ], [ - 0.06, - 0.075 ], [ 0.06, - 0.07 ], [ 0.12, - 0.025 ], [ 0.115, 0.03 ], [ 0.02, 0.06 ], [ - 0.09, 0.045 ] ];
	plate( 'fork', 'paint', O, A, B, s > 0 ? out : out.map( p => p ).reverse(), 0.008, ( s > 0 ? - 1 : 1 ) * 2.2 );
	tube( 'fork', 'black', [ [ s * 0.3, 1.225, 0.295, 0.009 ], [ s * 0.33, 1.222, 0.335, 0.009 ], [ s * 0.38, 1.216, 0.36, 0.009 ] ], { seg: 8, n: 3 } );

}
// the two spare wheels
for ( const [ g, z ] of [ [ 'wheel_1', 0.79 ], [ 'wheel_3', - 0.69 ] ] ) { const e = 0.004; for ( const s of [ 1, - 1 ] ) put( g, 'dark', [ - e, 0.35 - e, z - e * s ], [ e, 0.35 + e, z - e * s ], [ - e, 0.35 + e, z + e * s ] ); }

const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), mats = {}; doc.getRoot().getAsset().extras = { author: 'Zaborchik (https://sketchfab.com/Zaborchik), changed', license: 'CC-BY-4.0', source: 'https://sketchfab.com/3d-models/enduro-bike-5bb654aed341477b8878f1e2ffd6fcd2' };
let total = 0;
for ( const g in tri ) {

	const top = doc.createNode( g ); scene.addChild( top );
	for ( const m in tri[ g ] ) {

		// normals: shared where faces meet under 40 degrees
		const T = tri[ g ][ m ], n = T.length / 9, FN = [], at = new Map(), pos = new Float32Array( T ), nor = new Float32Array( T.length );
		for ( let i = 0; i < n; i ++ ) { const v = k => T.slice( i * 9 + k * 3, i * 9 + k * 3 + 3 ), c = cross( sub( v( 1 ), v( 0 ) ), sub( v( 2 ), v( 0 ) ) ); FN.push( c ); for ( let k = 0; k < 3; k ++ ) { const q = v( k ).map( a => Math.round( a * 1e4 ) ).join(); at.has( q ) ? at.get( q ).push( i ) : at.set( q, [ i ] ); } }
		const U = FN.map( nrm ), cs = Math.cos( ( m === 'paint' ? 48 : 40 ) * Math.PI / 180 );
		for ( let i = 0; i < n; i ++ ) for ( let k = 0; k < 3; k ++ ) { const o = i * 9 + k * 3, q = T.slice( o, o + 3 ).map( a => Math.round( a * 1e4 ) ).join(); let s = [ 0, 0, 0 ]; for ( const j of at.get( q ) ) if ( dot( U[ i ], U[ j ] ) > cs ) s = add( s, FN[ j ] ); nor.set( nrm( s ), o ); }
		if ( ! mats[ m ] ) { const [ c, me, ro ] = MAT[ m ]; mats[ m ] = doc.createMaterial( m ).setBaseColorFactor( [ ...c, 1 ] ).setMetallicFactor( me ).setRoughnessFactor( ro ); }
		const prim = doc.createPrimitive().setMaterial( mats[ m ] ).setAttribute( 'POSITION', doc.createAccessor().setType( 'VEC3' ).setArray( pos ).setBuffer( buf ) ).setAttribute( 'NORMAL', doc.createAccessor().setType( 'VEC3' ).setArray( nor ).setBuffer( buf ) );
		top.addChild( doc.createNode( g + '_' + m ).setMesh( doc.createMesh().addPrimitive( prim ) ) ); total += n;

	}

}
await doc.transform( weld(), dedup(), prune( { keepLeaves: true } ), meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
await io.write( OUT, doc ); console.log( 'triangles', total, Object.fromEntries( Object.entries( tri ).map( ( [ k, v ] ) => [ k, Object.keys( v ).join() ] ) ) );
