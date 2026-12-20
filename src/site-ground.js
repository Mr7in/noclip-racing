import * as THREE from 'three';

// A piece of ground a place lays itself, finer than the game's 5 m terrain: a 2 m height grid from its data file
// ( { x0, z0, cell, base, rows: [ row, first column, cm over base, then differences ] }, rows going north ).
//   at( x, z )    the height there, on the same triangles as the picture; null outside
//   settle( W )   the outermost nodes ease into the world's own ground, so there is no step at the rim
//   build( ... )  the picture in the world's own ground material, one piece per map chunk; `skip( x, z )` leaves cells out (a track lays a strip there)
//   maskCells()   the 1 m cells the world's ground is not drawn in (two cells inside the rim, so the two overlap)
export class SiteGround {

	constructor( D ) {

		this.D = D;
		let w = 0, h = 0; for ( const r of D.rows ) { w = Math.max( w, r[ 1 ] + r.length - 2 ); h = Math.max( h, r[ 0 ] + 1 ); }
		this.w = w; this.h = h; this.Y = new Float32Array( w * h ).fill( NaN );
		for ( const r of D.rows ) for ( let k = 2, z = 0; k < r.length; k ++ ) { z += r[ k ]; this.Y[ r[ 0 ] * w + r[ 1 ] + k - 2 ] = D.base + z / 100; }
		// how many nodes in from the rim (1 = on it)
		this.rim = new Uint8Array( w * h );
		for ( let k = 0; k < w * h; k ++ ) if ( this.Y[ k ] === this.Y[ k ] ) this.rim[ k ] = 5;
		for ( let pass = 1; pass < 5; pass ++ ) for ( let j = 0; j < h; j ++ ) for ( let i = 0; i < w; i ++ ) {

			const k = j * w + i; if ( this.rim[ k ] !== 5 ) continue;
			const out = ( a, b ) => a < 0 || b < 0 || a >= w || b >= h ? pass === 1 : this.rim[ b * w + a ] === pass - 1;
			if ( out( i - 1, j ) || out( i + 1, j ) || out( i, j - 1 ) || out( i, j + 1 ) ) this.rim[ k ] = pass;

		}

	}

	settle( W ) {

		const { D, w, h, Y, rim } = this; this.W = W;
		for ( let j = 0; j < h; j ++ ) for ( let i = 0; i < w; i ++ ) { const k = j * w + i; if ( rim[ k ] && rim[ k ] < 4 ) { const t = Math.max( 0, rim[ k ] - 2 ) / 2; Y[ k ] = Y[ k ] * t + W.height( D.x0 + i * D.cell, D.z0 - j * D.cell ) * ( 1 - t ); } }

	}

	at( x, z ) {

		const { D, w, h, Y } = this, a = ( x - D.x0 ) / D.cell, b = ( D.z0 - z ) / D.cell, i = Math.floor( a ), j = Math.floor( b );
		if ( i < 0 || j < 0 || i >= w - 1 || j >= h - 1 ) return null;
		const f = a - i, g = b - j, k = j * w + i, p = Y[ k ], r = Y[ k + w + 1 ];
		const y = f > g ? p + ( Y[ k + 1 ] - p ) * f + ( r - Y[ k + 1 ] ) * g : p + ( Y[ k + w ] - p ) * g + ( r - Y[ k + w ] ) * f;
		return y === y ? y : null;

	}

	normal( x, z, out ) {

		const W = this.W, q = ( a, b ) => this.at( a, b ) ?? W.height( a, b ), d = 1.5, l = q( x - d, z ), r = q( x + d, z ), n = q( x, z - d ), s = q( x, z + d ); // past the rim: the world's own
		return out.set( ( l - r ) / ( 2 * d ), 1, ( n - s ) / ( 2 * d ) ).normalize();

	}

	// the map chunk a place is in
	static key( W, x, z ) { const m = W.manifest; return Math.floor( ( x + 542000 - m.gridE ) / m.chunk ) + '_' + Math.floor( ( 6589000 - z - m.gridN ) / m.chunk ); }

	*cells() { const { w, h, rim } = this; for ( let j = 0; j + 1 < h; j ++ ) for ( let i = 0; i + 1 < w; i ++ ) { const k = j * w + i, m = Math.min( rim[ k ], rim[ k + 1 ], rim[ k + w ], rim[ k + w + 1 ] ); if ( m ) yield [ i, j, m ]; } }

	maskCells() {

		const { D } = this, out = [];
		for ( const [ i, j, m ] of this.cells() ) if ( m > 2 ) for ( let a = 0; a < D.cell; a ++ ) for ( let b = 0; b < D.cell; b ++ ) out.push( [ D.x0 + i * D.cell + a + 0.5, D.z0 - j * D.cell - b - 0.5 ] );
		return out;

	}

	// strips: extra triangles [ [ x, y, z ] x 3 ... ] in the same material (the banks along a track's edge)
	build( W, skip, strips = [] ) {

		const { D, w, Y } = this, by = new Map(), v = new THREE.Vector3(), group = new THREE.Group();
		const put = ( x, y, z, P ) => { P.p.push( x, y, z ); this.normal( x, z, v ); P.n.push( v.x, v.y, v.z ); };
		const piece = ( x, z ) => { const k = SiteGround.key( W, x, z ); let P = by.get( k ); if ( ! P ) by.set( k, P = { p: [], n: [] } ); return P; };
		for ( const [ i, j ] of this.cells() ) {

			const X = D.x0 + i * D.cell, Z = D.z0 - j * D.cell, c = D.cell, k = j * w + i;
			if ( skip( X, Z ) || skip( X + c, Z ) || skip( X, Z - c ) || skip( X + c, Z - c ) ) continue;
			const P = piece( X + c / 2, Z - c / 2 );
			for ( const [ a, b ] of [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 0 ], [ 1, 1 ], [ 0, 1 ] ] ) put( X + a * c, Y[ k + a + b * w ], Z - b * c, P );

		}

		// a skirt down from the rim: seen across the edge at a low angle the overlap alone let the sky through
		for ( const [ i, j, m ] of this.cells() ) if ( m === 1 ) {

			const C = [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ].map( ( [ a, b ] ) => { const k = ( j + b ) * w + i + a; return [ D.x0 + ( i + a ) * D.cell, Y[ k ], D.z0 - ( j + b ) * D.cell, this.rim[ k ] ]; } );
			const P = piece( C[ 0 ][ 0 ] + 1, C[ 0 ][ 2 ] - 1 ), low = p => [ p[ 0 ], p[ 1 ] - 0.7, p[ 2 ] ];
			for ( let e = 0; e < 4; e ++ ) { const a = C[ e ], b = C[ ( e + 1 ) % 4 ]; if ( a[ 3 ] === 1 && b[ 3 ] === 1 ) for ( const q of [ a, b, low( b ), a, low( b ), low( a ), b, a, low( a ), b, low( a ), low( b ) ] ) put( q[ 0 ], q[ 1 ], q[ 2 ], P ); }

		}
		for ( const t of strips ) { const P = piece( ( t[ 0 ][ 0 ] + t[ 1 ][ 0 ] + t[ 2 ][ 0 ] ) / 3, ( t[ 0 ][ 2 ] + t[ 1 ][ 2 ] + t[ 2 ][ 2 ] ) / 3 ); for ( const q of t ) put( ...q, P ); }
		for ( const [ key, P ] of by ) {

			const g = new THREE.BufferGeometry();
			g.setAttribute( 'position', new THREE.Float32BufferAttribute( P.p, 3 ) ); g.setAttribute( 'normal', new THREE.Float32BufferAttribute( P.n, 3 ) );
			const m = new THREE.Mesh( g, W.groundMat( key ) ); m.receiveShadow = true; m.userData.sh = 1;
			group.add( m );

		}

		return group;

	}

}
