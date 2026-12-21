// Map health detector 4: near-coplanar surfaces (framework 2, project doc claude/kaardiagent-skoop.md), read off the meshes the game has
// built (runs in the game's page, see flat.py). Two drawn surfaces of different materials within TOL of each other show as blotches of one
// through the other, crawling as the camera moves, where they CROSS: draped on grids of different sizes, one lies a cm over the other here
// and a cm under it a metre on, and no lift or polygon offset picks a winner (the OSM parking over the paved yard at -2300,1612 before
// cc2146c5, mark mxlvrkho). A layer that stays on one side all over the place (paint, a kerb's top, a decal with its offset) is not counted,
// nor two surfaces closer than EQ with offsets that differ; two with the same offset closer than EQ fight anyway (z-fighting).
//   flat   two up-facing surfaces (normal.y > 0.5) over one half metre cell within TOL, crossing (or level with one offset) in the place
// Cells up to 1 m apart make one place: [ x, z, m2, material A, material B, largest gap in cm, m2 of it level with one offset ].
export async function rollFlat( g, T, x0, z0, radius ) {

	const R = g.roads, W = g.world, S = 0.5, M = Math.round( radius * 2 / S ), ax = x0 - radius, az = z0 - radius, K = M * M, TOL = 0.03, EQ = 0.003;
	const out = { meshes: 0, tris: 0, area: 0, flat: [], missing: 0 };
	for ( let k = 0; k < 9; k ++ ) { const px = x0 + ( k % 3 - 1 ) * radius * 0.9, pz = z0 + ( Math.floor( k / 3 ) - 1 ) * radius * 0.9; if ( R.at( px, pz ) && ! R.at( px, pz ).group ) out.missing ++; }
	// names for the report: the streets' own materials by their key, else the material's or mesh's name, else type and colour
	const NAME = new Map( Object.entries( R.mats || {} ).map( ( [ k, m ] ) => [ m, 'roads.' + k ] ) );
	const OWN = new Map(); for ( const c of W.chunks.values() ) if ( c.ground ) OWN.set( c.ground, 'world.ground' ); for ( const p of W.patches?.values() || [] ) if ( p.mesh ) OWN.set( p.mesh, 'world.patch' );
	for ( const c of R.chunks.values() ) if ( c.wallMat ) NAME.set( c.wallMat, 'walls.soil' );
	// materials drawn alike on purpose: one surface showing through the other is not seen (streets.md "Asphalt patches": one asphalt tone for
	// carriageways and car parks; the 5 m ground mesh and the fine ground beside walls draw the same class map)
	const LOOK = new Map( [ [ R.mats.asphalt, 1 ], [ R.mats.parking, 1 ] ] ); for ( const [ m, k ] of NAME ) if ( k === 'walls.soil' ) LOOK.set( m, 2 );
	for ( const c of W.chunks.values() ) if ( c.ground?.material ) LOOK.set( c.ground.material, 2 ); for ( const p of W.patches?.values() || [] ) if ( p.mesh?.material ) LOOK.set( p.mesh.material, 2 );
	const HOUSE = new Set(); for ( const c of W.chunks.values() ) if ( c.bmat ) HOUSE.add( c.bmat ); // (a house's floor on the ground is shut in by its walls)
	const TOP = new Map(); for ( const k of Object.keys( g ) ) { try { const v = g[ k ]; for ( const f of [ 'group', 'root', 'mesh', 'obj', 'g' ] ) if ( v?.[ f ]?.isObject3D && ! TOP.has( v[ f ] ) ) TOP.set( v[ f ], k ); } catch ( e ) {} }
	const owner = o => { for ( let p = o; p; p = p.parent ) { if ( TOP.has( p ) ) return TOP.get( p ); if ( p.name ) return p.name; } return ''; };
	const name = ( m, o ) => NAME.get( m ) || OWN.get( o ) || ( owner( o ) ? owner( o ) + ':' : '' ) + ( m.name || m.type.replace( 'Mesh', '' ).replace( 'Material', '' ) + '#' + ( m.color ? m.color.getHexString() : '' ) + ( m.map ? '+map' : '' ) );
	const skip = new Set(); for ( const c of [ g.car?.group, g.car?.mesh ] ) if ( c ) c.traverse( o => skip.add( o ) );
	const shown = o => { for ( let p = o; p; p = p.parent ) if ( ! p.visible ) return false; return true; };
	// the samples: cell, height, surface (mesh x material)
	let cap = 1 << 22, n = 0, C = new Int32Array( cap ), Y = new Float32Array( cap ), I = new Int32Array( cap ), F = new Int8Array( cap );
	const push = ( q, y, s, f ) => { if ( n === cap ) { cap *= 2; const c = new Int32Array( cap ), yy = new Float32Array( cap ), ii = new Int32Array( cap ), ff = new Int8Array( cap ); c.set( C ); yy.set( Y ); ii.set( I ); ff.set( F ); C = c; Y = yy; I = ii; F = ff; } C[ n ] = q; Y[ n ] = y; I[ n ] = s; F[ n ++ ] = f; };
	const SURF = [], sid = new Map();
	const surface = ( o, m ) => { const k = o.uuid + m.uuid; let s = sid.get( k ); if ( s === undefined ) { s = SURF.length; sid.set( k, s ); SURF.push( { mat: m, look: LOOK.get( m ), off: m.polygonOffset ? m.polygonOffsetFactor + '|' + m.polygonOffsetUnits : '0', name: name( m, o ) } ); } return s; };
	const maskOf = m => { const D = m.userData?.mask?.value?.image, o = m.userData?.mo?.value, w = D?.width || 1, st = D?.data ? D.data.length / ( w * D.height ) : 0; return st && w > 1 && o ? ( x, z ) => { const i = Math.floor( ( x - o.x ) / 250 * w ), j = Math.floor( ( o.y - z ) / 250 * w ); return i >= 0 && j >= 0 && i < w && j < w && D.data[ ( j * w + i ) * st ] > 127; } : null; };
	const raster = o => {

		const G = o.geometry, P = G?.attributes?.position; if ( ! P || P.itemSize !== 3 ) return;
		const b = G.boundingBox || ( G.computeBoundingBox(), G.boundingBox ); o.updateWorldMatrix( true, false );
		const bb = b.clone().applyMatrix4( o.matrixWorld ); if ( bb.max.x < ax || bb.min.x > ax + M * S || bb.max.z < az || bb.min.z > az + M * S ) return;
		const mats = Array.isArray( o.material ) ? o.material : [ o.material ], groups = Array.isArray( o.material ) && G.groups.length ? G.groups : [ { start: 0, count: Infinity, materialIndex: 0 } ];
		const e = o.matrixWorld.elements, X = G.index, cnt = X ? X.count : P.count, v = new Float64Array( P.count * 3 );
		for ( let i = 0; i < P.count; i ++ ) { const x = P.getX( i ), y = P.getY( i ), z = P.getZ( i ); v[ i * 3 ] = e[ 0 ] * x + e[ 4 ] * y + e[ 8 ] * z + e[ 12 ]; v[ i * 3 + 1 ] = e[ 1 ] * x + e[ 5 ] * y + e[ 9 ] * z + e[ 13 ]; v[ i * 3 + 2 ] = e[ 2 ] * x + e[ 6 ] * y + e[ 10 ] * z + e[ 14 ]; }
		out.meshes ++;
		for ( const gr of groups ) {

			const m = mats[ gr.materialIndex || 0 ];
			if ( ! m || HOUSE.has( m ) || m.visible === false || m.colorWrite === false || m.depthTest === false || m.transparent && ! m.depthWrite || m.opacity === 0 ) continue;
			const s = surface( o, m ), mask = maskOf( m ), end = Math.min( cnt, gr.start + gr.count ), UV = G.attributes.uv;
			const AM = m.alphaMap && m.alphaTest > 0 && UV ? m.alphaMap.image : null, aw = AM?.width, ah = AM?.height, ast = AM?.data ? AM.data.length / ( aw * ah ) : 0;
			const cutA = ast ? ( u, v ) => { const i = Math.min( aw - 1, Math.max( 0, Math.floor( u * aw ) ) ), j = Math.min( ah - 1, Math.max( 0, Math.floor( v * ah ) ) ); return AM.data[ ( j * aw + i ) * ast + ( ast > 1 ? 1 : 0 ) ] < 128; } : null;
			for ( let t = gr.start; t + 2 < end; t += 3 ) {

				const a = ( X ? X.getX( t ) : t ) * 3, bI = ( X ? X.getX( t + 1 ) : t + 1 ) * 3, c = ( X ? X.getX( t + 2 ) : t + 2 ) * 3;
				const X0 = v[ a ], Y0 = v[ a + 1 ], Z0 = v[ a + 2 ], X1 = v[ bI ], Y1 = v[ bI + 1 ], Z1 = v[ bI + 2 ], X2 = v[ c ], Y2 = v[ c + 1 ], Z2 = v[ c + 2 ];
				// up-facing only (either winding: double sided pieces are laid both ways)
				const ux = X1 - X0, uy = Y1 - Y0, uz = Z1 - Z0, wx = X2 - X0, wy = Y2 - Y0, wz = Z2 - Z0, nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.hypot( nx, ny, nz );
				if ( nl < 1e-9 || Math.abs( ny ) / nl < 0.5 ) continue;
				out.tris ++;
				// which way it is seen from: +1 from above, -1 from below, 0 both (a double sided material). Two faces seen from opposite sides never
				// show at once (the top of a sign's accent strip against the bottom of the box over it, 21 Dec 2026): they do not fight
				const f = m.side === T.DoubleSide ? 0 : Math.sign( ny ) * ( m.side === T.BackSide ? - 1 : 1 );
				const det = ( Z1 - Z2 ) * ( X0 - X2 ) + ( X2 - X1 ) * ( Z0 - Z2 ); if ( Math.abs( det ) < 1e-7 ) continue;
				const i0 = Math.max( 0, Math.ceil( ( Math.min( X0, X1, X2 ) - ax ) / S - 0.5 ) ), i1 = Math.min( M - 1, Math.floor( ( Math.max( X0, X1, X2 ) - ax ) / S - 0.5 ) ), j0 = Math.max( 0, Math.ceil( ( Math.min( Z0, Z1, Z2 ) - az ) / S - 0.5 ) ), j1 = Math.min( M - 1, Math.floor( ( Math.max( Z0, Z1, Z2 ) - az ) / S - 0.5 ) );
				for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

					const px = ax + ( i + 0.5 ) * S, pz = az + ( j + 0.5 ) * S, u = ( ( Z1 - Z2 ) * ( px - X2 ) + ( X2 - X1 ) * ( pz - Z2 ) ) / det, w = ( ( Z2 - Z0 ) * ( px - X2 ) + ( X0 - X2 ) * ( pz - Z2 ) ) / det;
					if ( u < 1e-4 || w < 1e-4 || u + w > 1 - 1e-4 || mask && mask( px, pz ) ) continue;
					if ( cutA ) { const ia = a / 3, ib = bI / 3, ic = c / 3; if ( cutA( u * UV.getX( ia ) + w * UV.getX( ib ) + ( 1 - u - w ) * UV.getX( ic ), u * UV.getY( ia ) + w * UV.getY( ib ) + ( 1 - u - w ) * UV.getY( ic ) ) ) continue; } // (strictly inside: two pieces that only share an edge are not one over the other)
					push( j * M + i, u * Y0 + w * Y1 + ( 1 - u - w ) * Y2, s, f );

				}

			}

		}

	};
	g.scene.traverse( o => { if ( o.isMesh && ! o.isInstancedMesh && ! o.isSkinnedMesh && ! skip.has( o ) && shown( o ) ) raster( o ); } );
	// by cell (counting sort), then every pair in a cell
	const start = new Int32Array( K + 1 ); for ( let k = 0; k < n; k ++ ) start[ C[ k ] + 1 ] ++; for ( let q = 0; q < K; q ++ ) start[ q + 1 ] += start[ q ];
	const ord = new Int32Array( n ), fill = start.slice( 0, K ); for ( let k = 0; k < n; k ++ ) ord[ fill[ C[ k ] ] ++ ] = k;
	// per cell the pair of materials (by name, then id) and on which side the first one lies: +1 over, -1 under, 2 level with one offset
	const pair = new Map(), gap = new Float32Array( K ), side = new Int8Array( K ), mid = new Map(); let nid = 0;
	const idOf = m => mid.get( m ) ?? ( mid.set( m, ++ nid ), nid );
	for ( let q = 0; q < K; q ++ ) {

		if ( start[ q + 1 ] > start[ q ] ) out.area += S * S;
		for ( let a = start[ q ]; a < start[ q + 1 ]; a ++ ) for ( let b = a + 1; b < start[ q + 1 ]; b ++ ) {

			let A = SURF[ I[ ord[ a ] ] ], B = SURF[ I[ ord[ b ] ] ], d = Y[ ord[ a ] ] - Y[ ord[ b ] ];
			if ( Math.abs( d ) >= TOL || A.mat === B.mat || pair.has( q ) || A.look && A.look === B.look || F[ ord[ a ] ] * F[ ord[ b ] ] < 0 ) continue;
			if ( A.name > B.name || A.name === B.name && idOf( A.mat ) > idOf( B.mat ) ) { [ A, B ] = [ B, A ]; d = - d; } // (a fixed order, so a pair always reads the same way)
			const s = Math.abs( d ) < EQ ? ( A.off === B.off ? 2 : 0 ) : Math.sign( d );
			if ( ! s ) continue;
			pair.set( q, [ A, B ] ); side[ q ] = s; gap[ q ] = Math.abs( d );

		}

	}
	const done = new Uint8Array( K );
	for ( const q0 of pair.keys() ) {

		if ( done[ q0 ] ) continue;
		const [ A0, B0 ] = pair.get( q0 ), same = r => { const p = pair.get( r ); return p && p[ 0 ] === A0 && p[ 1 ] === B0; };
		const P = [ q0 ]; done[ q0 ] = 1;
		for ( let h = 0; h < P.length; h ++ ) { const i = P[ h ] % M, j = ( P[ h ] - i ) / M; for ( let b = - 2; b <= 2; b ++ ) for ( let a = - 2; a <= 2; a ++ ) { const r = ( j + b ) * M + i + a; if ( i + a < 0 || j + b < 0 || i + a >= M || j + b >= M || done[ r ] || ! same( r ) ) continue; done[ r ] = 1; P.push( r ); } }
		const up = P.filter( r => side[ r ] === 1 ).length, dn = P.filter( r => side[ r ] === - 1 ).length, lv = P.filter( r => side[ r ] === 2 ).length;
		const fight = lv + Math.min( up, dn ); // cells where the other one shows: the minority side of a crossing, and the level ones
		if ( fight < 2 ) continue; // (under half a square metre)
		const at = r => [ ax + ( r % M + 0.5 ) * S, az + ( Math.floor( r / M ) + 0.5 ) * S ], pts = P.map( at );
		const cx = pts.reduce( ( s, p ) => s + p[ 0 ], 0 ) / P.length, cz = pts.reduce( ( s, p ) => s + p[ 1 ], 0 ) / P.length, c = pts.reduce( ( a, p ) => Math.hypot( p[ 0 ] - cx, p[ 1 ] - cz ) < Math.hypot( a[ 0 ] - cx, a[ 1 ] - cz ) ? p : a );
		out.flat.push( [ + c[ 0 ].toFixed( 1 ), + c[ 1 ].toFixed( 1 ), + ( fight * S * S ).toFixed( 1 ), A0.name, B0.name, + ( Math.max( ...P.map( r => gap[ r ] ) ) * 100 ).toFixed( 1 ), + ( lv * S * S ).toFixed( 1 ) ] );

	}
	out.flat.sort( ( a, b ) => b[ 2 ] - a[ 2 ] );
	out.area = Math.round( out.area ); out.samples = n;
	return out;

}
