// Map health detector 2: holes and pokes in the carriageway, read off the meshes the game has built (runs in the game's page, see holes.py).
// Half metre cells inside the car ways' own width. Every triangle of the drawn streets and of the ground goes into two rasters, at the way's own level:
//   hole   nothing is drawn there, neither street nor ground (the sky or the river shows through)
//   bare   no street, but ground of no road class (lawn, field ...) lies there
//   poke   the ground stands over the drawn street
//   lake   water in a pit of the terrain model on land (nodes under -0.75 m: the marked sea is exactly -0.6)
export async function rollHoles( g, T, x0, z0, radius ) {

	const R = g.roads, W = g.world, S = 0.5, M = Math.round( radius * 2 / S ), ax = x0 - radius, az = z0 - radius, K = M * M;
	const near = [ ...R.chunks.values() ].filter( c => c.group && Math.abs( c.e0 + 125 - x0 - 542000 ) < radius + 135 && Math.abs( c.n0 + 125 - 6589000 + z0 ) < radius + 135 );
	const out = { ways: 0, area: 0, holes: [], missing: 0, other: 0 };
	// the ways' cells: level 0 ground, 1 deck. ref: the way's height there, way: its id
	const L = [ 0, 1 ].map( () => ( { ref: new Float32Array( K ).fill( NaN ), d: new Float32Array( K ).fill( 1e9 ), way: new Int32Array( K ), any: false, gap: null } ) );
	for ( const c of near ) for ( const w of c.data?.w || [] ) {

		if ( w[ 0 ] > 3 || w[ 4 ] > 1 || w[ 6 ] || w[ 10 ] || w[ 7 ].length < 4 ) continue;
		const f = w[ 7 ], ys = Array.isArray( w[ 9 ] ) ? w[ 9 ] : null, wAt = widthFn( w ), V = L[ w[ 4 ] ];
		let s = w[ 11 ]?.[ 1 ] || 0, seen = false;
		for ( let k = 0; k + 3 < f.length; k += 2 ) {

			const dx = f[ k + 2 ] - f[ k ], dz = f[ k + 3 ] - f[ k + 1 ], l = Math.hypot( dx, dz ), hA = ( wAt ? wAt( s ) : w[ 1 ] ) / 2 - 0.4, hB = ( wAt ? wAt( s + l ) : w[ 1 ] ) / 2 - 0.4, h = Math.max( hA, hB );
			s += l; if ( l < 0.01 || h <= 0 ) continue;
			const i0 = Math.max( 0, Math.floor( ( Math.min( f[ k ], f[ k + 2 ] ) - h - ax ) / S ) ), i1 = Math.min( M - 1, Math.ceil( ( Math.max( f[ k ], f[ k + 2 ] ) + h - ax ) / S ) );
			const j0 = Math.max( 0, Math.floor( ( Math.min( f[ k + 1 ], f[ k + 3 ] ) - h - az ) / S ) ), j1 = Math.min( M - 1, Math.ceil( ( Math.max( f[ k + 1 ], f[ k + 3 ] ) + h - az ) / S ) );
			for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

				const px = ax + ( i + 0.5 ) * S, pz = az + ( j + 0.5 ) * S, t = ( ( px - f[ k ] ) * dx + ( pz - f[ k + 1 ] ) * dz ) / ( l * l );
				if ( t < 0 || t > 1 ) continue;
				const d = Math.hypot( f[ k ] + dx * t - px, f[ k + 1 ] + dz * t - pz ), q = j * M + i;
				if ( d > hA + ( hB - hA ) * t || d >= V.d[ q ] ) continue;
				V.d[ q ] = d; V.way[ q ] = w[ 12 ] ?? - 1; V.any = seen = true;
				V.ref[ q ] = ys ? ys[ k / 2 ] + ( ys[ k / 2 + 1 ] - ys[ k / 2 ] ) * t : W.height( px, pz );

			}

		}
		if ( seen ) out.ways ++;

	}
	// the strip between two carriageways, up to 14 m across at about one level, has something drawn in it (a median, a deck's filling) or is open from side to side
	// (two bridges): only a hole with drawn surface within 2 m on both sides counts there (the chequerboard at 5175,-3328, the slits at 1862,1616)
	for ( const V of L ) if ( V.any ) {

		const A = V.ref.slice(), n6 = 28; V.gap = new Uint8Array( K );
		for ( const o of [ 1, M ] ) for ( let q = 0; q < K; q ++ ) {

			if ( A[ q ] !== A[ q ] ) continue;
			let n = 1; while ( n <= n6 && q + n * o < K && A[ q + n * o ] !== A[ q + n * o ] ) n ++;
			const e = q + n * o;
			if ( n < 2 || n > n6 || e >= K || Math.abs( A[ e ] - A[ q ] ) > 0.6 || o === 1 && Math.floor( e / M ) !== Math.floor( q / M ) ) continue;
			for ( let r = 1; r < n; r ++ ) if ( V.ref[ q + r * o ] !== V.ref[ q + r * o ] ) { const t = q + r * o; V.ref[ t ] = A[ q ]; V.way[ t ] = V.way[ q ]; V.gap[ t ] = 1; }

		}

	}
	// the meshes
	const tops = L.map( () => ( { road: new Float32Array( K ).fill( NaN ), soil: new Float32Array( K ).fill( NaN ) } ) );
	const CAR = new Set( Object.entries( R.mats ).filter( ( [ k ] ) => ! [ 'tunnel', 'tunpanel', 'tunlamp', 'mark', 'wear', 'iron' ].includes( k ) ).map( e => e[ 1 ] ) );
	const BODY = new Set( [ 'kerb', 'rwall', 'pae', 'verge' ].map( k => R.mats[ k ] ) ); // (a deck's underside is of the kerb's material, a metre down)
	const raster = ( o, key, mask, under = 1.6 ) => {

		const G = o.geometry, P = G?.attributes.position; if ( ! P ) return;
		o.updateWorldMatrix( true, false );
		const e = o.matrixWorld.elements, I = G.index, n = I ? I.count : P.count, v = new Float64Array( P.count * 3 );
		for ( let i = 0; i < P.count; i ++ ) { const x = P.getX( i ), y = P.getY( i ), z = P.getZ( i ); v[ i * 3 ] = e[ 0 ] * x + e[ 4 ] * y + e[ 8 ] * z + e[ 12 ]; v[ i * 3 + 1 ] = e[ 1 ] * x + e[ 5 ] * y + e[ 9 ] * z + e[ 13 ]; v[ i * 3 + 2 ] = e[ 2 ] * x + e[ 6 ] * y + e[ 10 ] * z + e[ 14 ]; }
		for ( let t = 0; t + 2 < n; t += 3 ) {

			const a = ( I ? I.getX( t ) : t ) * 3, b = ( I ? I.getX( t + 1 ) : t + 1 ) * 3, c = ( I ? I.getX( t + 2 ) : t + 2 ) * 3;
			const X0 = v[ a ], Z0 = v[ a + 2 ], X1 = v[ b ], Z1 = v[ b + 2 ], X2 = v[ c ], Z2 = v[ c + 2 ], det = ( Z1 - Z2 ) * ( X0 - X2 ) + ( X2 - X1 ) * ( Z0 - Z2 );
			if ( Math.abs( det ) < 1e-7 ) continue;
			const i0 = Math.max( 0, Math.ceil( ( Math.min( X0, X1, X2 ) - ax ) / S - 0.5 ) ), i1 = Math.min( M - 1, Math.floor( ( Math.max( X0, X1, X2 ) - ax ) / S - 0.5 ) ), j0 = Math.max( 0, Math.ceil( ( Math.min( Z0, Z1, Z2 ) - az ) / S - 0.5 ) ), j1 = Math.min( M - 1, Math.floor( ( Math.max( Z0, Z1, Z2 ) - az ) / S - 0.5 ) );
			for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

				const q = j * M + i;
				if ( L[ 0 ].ref[ q ] !== L[ 0 ].ref[ q ] && L[ 1 ].ref[ q ] !== L[ 1 ].ref[ q ] ) continue;
				const px = ax + ( i + 0.5 ) * S, pz = az + ( j + 0.5 ) * S, u = ( ( Z1 - Z2 ) * ( px - X2 ) + ( X2 - X1 ) * ( pz - Z2 ) ) / det, w = ( ( Z2 - Z0 ) * ( px - X2 ) + ( X0 - X2 ) * ( pz - Z2 ) ) / det;
				if ( u < - 1e-6 || w < - 1e-6 || u + w > 1 + 1e-6 || mask && mask( px, pz ) ) continue;
				const y = u * v[ a + 1 ] + w * v[ b + 1 ] + ( 1 - u - w ) * v[ c + 1 ];
				for ( let l = 0; l < 2; l ++ ) { const r = L[ l ].ref[ q ], B = tops[ l ][ key ]; if ( r === r && y - r < 1.6 && r - y < under && ! ( B[ q ] >= y ) ) B[ q ] = y; }

			}

		}

	};
	for ( const c of near ) c.group.traverse( o => { if ( o.isMesh && ! o.isInstancedMesh && CAR.has( o.material ) ) raster( o, 'road', null, BODY.has( o.material ) ? 0.35 : 0.8 ); } );
	const soils = new Set(); for ( const c of near ) if ( c.wallMat ) c.group.traverse( o => { if ( o.isMesh && o.material === c.wallMat ) soils.add( o ); } ); // (the fine ground beside walls, src/walls.js: 7 of the first 22 "holes" were it)
	for ( const c of W.chunks.values() ) if ( c.ground ) soils.add( c.ground ); for ( const p of W.patches.values() ) if ( p.mesh && p.mesh.visible ) soils.add( p.mesh );
	for ( const m of soils ) {

		const b = ( m.geometry.boundingBox || ( m.geometry.computeBoundingBox(), m.geometry.boundingBox ) ); if ( b.max.x < ax || b.min.x > ax + M * S || b.max.z < az || b.min.z > az + M * S ) continue;
		const D = m.material.userData.mask?.value?.image, o = m.material.userData.mo?.value, n = D?.width || 1, st = D?.data ? D.data.length / ( n * D.height ) : 0;
		raster( m, 'soil', st && n > 1 ? ( x, z ) => { const i = Math.floor( ( x - o.x ) / 250 * n ), j = Math.floor( ( o.y - z ) / 250 * n ); return i >= 0 && j >= 0 && i < n && j < n && D.data[ ( j * n + i ) * st ] > 127; } : null );

	}
	const cls = ( x, z ) => { const [ a, b ] = W.chunkOf( x, z ), G = W.gclass.get( a + '_' + b ); if ( ! G || ! G.arr ) return - 1; const n = G.size, i = Math.floor( ( x + 542000 - W.manifest.gridE - a * 250 ) / 250 * n ), j = Math.floor( ( 6589000 - z - W.manifest.gridN - b * 250 ) / 250 * n ); return G.arr[ j * n + i ]; };
	const HARD = new Set( [ 5, 6, 7, 8, 12, 13, 14 ] ), KIND = [ '', 'hole', 'bare', 'poke' ];
	for ( let l = 0; l < 2; l ++ ) {

		const V = L[ l ], A = tops[ l ], bad = new Uint8Array( K );
		if ( ! V.any ) continue;
		for ( let q = 0; q < K; q ++ ) {

			if ( V.ref[ q ] !== V.ref[ q ] ) continue;
			out.area += S * S;
			const px = ax + ( q % M + 0.5 ) * S, pz = az + ( Math.floor( q / M ) + 0.5 ) * S;
			if ( ! R.at( px, pz )?.group ) { out.missing ++; continue; }
			const r = A.road[ q ], s = A.soil[ q ];
			if ( r !== r ) bad[ q ] = s !== s ? 1 : V.gap[ q ] || HARD.has( cls( px, pz ) ) ? 0 : 2;
			else if ( s > r + 0.03 && ! V.gap[ q ] && ! HARD.has( cls( px, pz ) ) ) bad[ q ] = 3;

		}
		if ( V.gap ) for ( let q = 0; q < K; q ++ ) if ( V.gap[ q ] && bad[ q ] === 1 ) {

			let shut = false;
			for ( const o of [ 1, M, M + 1, M - 1 ] ) { let a = false, b = false; for ( let r = 1; r <= 4; r ++ ) { if ( A.road[ q + r * o ] === A.road[ q + r * o ] ) a = true; if ( A.road[ q - r * o ] === A.road[ q - r * o ] ) b = true; } if ( a && b ) { shut = true; break; } }
			if ( ! shut ) bad[ q ] = 4;

		}
		// patches of one kind (cells up to 1 m apart), the ray asks the whole scene what really lies there
		const done = new Uint8Array( K );
		for ( let q = 0; q < K; q ++ ) {

			if ( ! bad[ q ] || bad[ q ] === 4 || done[ q ] ) continue;
			const k = bad[ q ]; let P = [ q ], open = false; done[ q ] = 1;
			for ( let h = 0; h < P.length; h ++ ) { const i = P[ h ] % M, j = ( P[ h ] - i ) / M; for ( let b = - 2; b <= 2; b ++ ) for ( let a = - 2; a <= 2; a ++ ) { const r = ( j + b ) * M + i + a; if ( i + a < 0 || j + b < 0 || i + a >= M || j + b >= M || done[ r ] ) continue; if ( k === 1 && bad[ r ] === 4 ) open = true; if ( bad[ r ] !== k ) continue; done[ r ] = 1; P.push( r ); } }
			if ( open ) P = P.filter( r => ! V.gap[ r ] ); // (the narrow end of the opening between two bridges)
			if ( P.length < 4 ) continue; // under 1 m2
			const at = r => [ ax + ( r % M + 0.5 ) * S, az + ( Math.floor( r / M ) + 0.5 ) * S ];
			let n = 0, m = 0; const tried = P.filter( ( _, i ) => i % Math.ceil( P.length / 12 ) === 0 );
			if ( k < 3 ) for ( const r of tried ) { // another module's own floor (a garage ramp, the stunt park, a hand tunnel's box)?

				const [ px, pz ] = at( r ), y = V.ref[ r ], rc = new T.Raycaster( new T.Vector3( px, y + 1.6, pz ), new T.Vector3( 0, - 1, 0 ), 0, 3.2 ); rc.camera = g.camera; m ++;
				if ( rc.intersectObjects( g.scene.children.filter( c => c !== g.car?.group && c !== W.group ), true ).some( h => h.object.visible && ! soils.has( h.object ) ) ) n ++;

			}
			if ( m && n > m / 2 ) { out.other ++; continue; }
			const mid = P.map( at ), cx = mid.reduce( ( s, p ) => s + p[ 0 ], 0 ) / P.length, cz = mid.reduce( ( s, p ) => s + p[ 1 ], 0 ) / P.length, c = mid.reduce( ( a, p ) => Math.hypot( p[ 0 ] - cx, p[ 1 ] - cz ) < Math.hypot( a[ 0 ] - cx, a[ 1 ] - cz ) ? p : a );
			const top = k === 3 ? Math.max( ...P.map( r => A.soil[ r ] - A.road[ r ] ) ) : 0;
			out.holes.push( [ + c[ 0 ].toFixed( 1 ), + c[ 1 ].toFixed( 1 ), KIND[ k ], + ( P.length * S * S ).toFixed( 1 ), V.way[ P[ 0 ] ], l, + top.toFixed( 2 ) ] );

		}

	}
	// false lakes, 5 m nodes
	const n5 = Math.floor( radius * 2 / 5 ), low = new Uint8Array( n5 * n5 );
	for ( let j = 0; j < n5; j ++ ) for ( let i = 0; i < n5; i ++ ) if ( W.heightRaw( ax + i * 5, az + j * 5 ) < - 0.75 && ( ! W.harbour || W.harbourWater( ax + i * 5, az + j * 5 ) === null ) ) low[ j * n5 + i ] = 1;
	for ( let q = 0; q < n5 * n5; q ++ ) if ( low[ q ] ) { const P = [ q ]; low[ q ] = 0; for ( let h = 0; h < P.length; h ++ ) { const i = P[ h ] % n5; for ( const r of [ i ? P[ h ] - 1 : - 1, i < n5 - 1 ? P[ h ] + 1 : - 1, P[ h ] - n5, P[ h ] + n5 ] ) if ( low[ r ] ) { low[ r ] = 0; P.push( r ); } } if ( P.length >= 12 ) { const m = P[ P.length >> 1 ]; out.holes.push( [ ax + m % n5 * 5, az + Math.floor( m / n5 ) * 5, 'lake', P.length * 25, - 1, 0, 0 ] ); } }
	out.area = Math.round( out.area );
	return out;

}
