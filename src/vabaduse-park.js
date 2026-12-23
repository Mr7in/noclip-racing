import * as THREE from 'three';

// The car park under Vabaduse väljak (Alver Architects, 2009: about 200 places under the square) and its ramp (Martin, 23 Dec 2026:
// "ehita ka Vabaduse väljakule maa-alune parkla. Vaata, kus see korrektne sissesõit on").
// Sources: the architects' two plans (eestiarhitektuur.ee/projekt/freedom-square: the underground level and the ground level), the 10 cm orthophoto
// of 2023 and the 1 m lidar surface (sheet 588542). Game x = E - 542000, z = 6589000 - N.
//   - the way in: an open concrete trench in the middle of Kaarli pst, along the south rim of the glass triangle. Its mouth is at the WEST end
//     (lidar 18.5 at x 213, 17.6 at 222, 16.8 at 230, 15.8 at 238, 15.1 at 245, 14.6 at 250: about 10.5 %), the portal at the east end, under the
//     island's rounded nose. There the lane turns north and runs under the street and the strip of planters along the square's east edge into the hall.
//   - the hall: under the granite square (x 199 .. 259, z 287 .. the top of the south stairs), the west wing under the paving in front of the
//     bastion, where the limestone face of the Ingeri bastion stands inside the car park (photos). Round columns with mushroom heads, bare
//     ventilation ducts under the slab, bays 2.5 x 5 m in rows along x.
// Guesses (no source): the floor's level (14.2: the passage beside it is 13.6, the portal 14.5), the clear height (2.6; the sign at the portal
// says 2.4 m), where exactly the columns stand, the bays' rows. Marked `guess` in the place notes.

export const FLOOR = 14.2, CLEAR = 2.6, CEIL = FLOOR + CLEAR;
const inPoly = ( Q, x, z ) => { let c = false; for ( let i = 0, j = Q.length - 1; i < Q.length; j = i ++ ) if ( ( Q[ i ][ 1 ] > z ) !== ( Q[ j ][ 1 ] > z ) && x < ( Q[ j ][ 0 ] - Q[ i ][ 0 ] ) * ( z - Q[ i ][ 1 ] ) / ( Q[ j ][ 1 ] - Q[ i ][ 1 ] ) + Q[ i ][ 0 ] ) c = ! c; return c; };

// the open trench: north wall (the glass triangle's rim), south wall, the mouth between their west ends, the portal between their east ends
export const RAMP = [ [ 209.5, 419.4 ], [ 252.5, 411.6 ], [ 252.5, 419.6 ], [ 214.5, 425.8 ] ];
const RA = [ 212.0, 422.6 ], RB = [ 252.5, 415.6 ], RL = Math.hypot( RB[ 0 ] - RA[ 0 ], RB[ 1 ] - RA[ 1 ] ), RU = [ ( RB[ 0 ] - RA[ 0 ] ) / RL, ( RB[ 1 ] - RA[ 1 ] ) / RL ];
const MOUTH_Y = 18.93, PORTAL_Y = 14.5;
const ease = t => { const a = 0.14; t = Math.max( 0, Math.min( 1, t ) ); return t < a ? t * t / ( a * ( 2 - a ) ) : ( 2 * t - a ) / ( 2 - a ); }; // (level with the street at the mouth, then one slope)
export function rampY( x, z ) {

	if ( x < 208 || x > 252.5 || z < 411 || z > 427 || ! inPoly( RAMP, x, z ) ) return null;
	return MOUTH_Y - ( MOUTH_Y - PORTAL_Y ) * ease( ( ( x - RA[ 0 ] ) * RU[ 0 ] + ( z - RA[ 1 ] ) * RU[ 1 ] ) / RL );

}

// what lies under a roof: the turning bay behind the portal, the lane north under the street, the hall, the west wing
const DIAG = x => 369.5 - ( x - 206.5 ) * 0.5203; // the hall's south wall: 2.5 m north of the top edge of the south stairs
export const PARK = [ [ 199, 287 ], [ 265.5, 287 ], [ 265.5, 406 ], [ 268, 409.5 ], [ 268, 421.5 ], [ 252.5, 421.5 ], [ 252.5, 411 ], [ 259.3, 409 ], [ 259.3, 345.2 ], [ 253.2, 345.2 ], [ 206.5, 369.5 ], [ 206.5, 373 ], [ 185, 373 ], [ 169.6, 342.6 ], [ 193.7, 329 ], [ 199, 329 ] ];
const BB = [ 168, 286, 270, 423 ];
export const inPark = ( x, z ) => x > 169.6 && x < 268 && z > 287 && z < 421.5 && inPoly( PARK, x, z );
const bay = z => 0.3 * Math.max( 0, Math.min( 1, ( z - 398 ) / 14 ) ) ** 2 * ( 3 - 2 * Math.max( 0, Math.min( 1, ( z - 398 ) / 14 ) ) ); // the floor rises 0.3 m to the portal
export function parkY( x, z ) { return inPark( x, z ) ? FLOOR + ( x > 252.4 && z > 398 ? bay( z ) : 0 ) : null; }
export const ceilY = ( x, z ) => CEIL + ( x > 252.4 && z > 398 ? bay( z ) : 0 );

// rows of bays: [ z of the bays' open end, z of their closed end ]; bays 2.5 m wide from x 207.5; the west wing's rows start at x 171
const ROWS = [ [ 293, 288 ], [ 301, 306 ], [ 311, 306 ], [ 319, 324 ], [ 329, 324 ], [ 337, 342 ], [ 347, 342 ], [ 355, 360 ] ], WROWS = [ [ 344, 349 ], [ 361, 356 ], [ 361, 366 ] ];
const fits = ( x, za, zb ) => [ [ x + 0.3, za ], [ x + 2.2, za ], [ x + 0.3, zb ], [ x + 2.2, zb ] ].every( ( [ a, b ] ) => inPark( a, b + ( b > ( za + zb ) / 2 ? 0.4 : - 0.4 ) ) );
function bays() {

	const out = [];
	for ( const [ za, zb ] of ROWS ) for ( let x = 207.5; x < 256; x += 2.5 ) if ( fits( x, za, zb ) ) out.push( [ x, za, zb ] );
	for ( const [ za, zb ] of WROWS ) for ( let x = 171; x < 197; x += 2.5 ) if ( fits( x, za, zb ) ) out.push( [ x, za, zb ] );
	return out;

}
// columns: on the bays' lines, every third bay (7.5 m), where the slab needs them; a few in the west wing
export function columns() {

	const out = [];
	for ( const z of [ 293, 306, 324, 342, 360 ] ) for ( let x = 207.5; x < 258; x += 7.5 ) if ( inPark( x - 1.6, z - 1.6 ) && inPark( x + 1.6, z + 1.6 ) && inPark( x + 1.6, z - 1.6 ) && inPark( x - 1.6, z + 1.6 ) ) out.push( [ x, z ] );
	for ( const p of [ [ 178.5, 349 ], [ 186, 349 ], [ 193.5, 349 ], [ 183.5, 361 ], [ 191, 361 ], [ 193.5, 338 ] ] ) out.push( p );
	return out;

}

// trees, lamps and benches of the map stand on the roof: none over the trench, none where a post would stand in a lane below
export const parkWallGone = ( x, z ) => x > 205 && x < 270 && z > 408 && z < 430;
export const parkClear = ( x, z ) => rampY( x, z ) !== null || ( x > 205 && x < 270 && z > 409 && z < 428 );

function floorTex() {

	const P = 10, W = ( BB[ 2 ] - BB[ 0 ] ) * P, H = ( BB[ 3 ] - BB[ 1 ] ) * P, c = document.createElement( 'canvas' ); c.width = W; c.height = H;
	const g = c.getContext( '2d' ), X = x => ( x - BB[ 0 ] ) * P, Z = z => ( z - BB[ 1 ] ) * P;
	let s = 11; const rnd = () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;
	g.fillStyle = '#8b8e92'; g.fillRect( 0, 0, W, H );
	for ( let k = 0; k < 60000; k ++ ) { const v = rnd(); g.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)'; g.fillRect( rnd() * W, rnd() * H, 2 + rnd() * 6, 2 + rnd() * 6 ); }
	// tyre polish down the lanes, a darker bay floor
	g.fillStyle = 'rgba(60,62,66,0.16)';
	for ( const [ x, za, zb ] of bays() ) g.fillRect( X( x ), Z( Math.min( za, zb ) ), 2.5 * P, 5 * P );
	g.strokeStyle = '#eef0ee'; g.lineWidth = 1.3; g.lineCap = 'butt';
	for ( const [ x, za, zb ] of bays() ) { g.beginPath(); g.moveTo( X( x ), Z( za ) ); g.lineTo( X( x ), Z( zb ) ); g.lineTo( X( x + 2.5 ), Z( zb ) ); g.lineTo( X( x + 2.5 ), Z( za ) ); g.stroke(); }
	// the lanes' arrows (blue, as painted floors of Tallinn's car parks have them) and the way out
	const arrow = ( x, z, a, col = '#2f6fb5' ) => { g.save(); g.translate( X( x ), Z( z ) ); g.rotate( a ); g.fillStyle = col; g.beginPath(); g.moveTo( 0, - 22 ); g.lineTo( 9, - 6 ); g.lineTo( 3, - 6 ); g.lineTo( 3, 22 ); g.lineTo( - 3, 22 ); g.lineTo( - 3, - 6 ); g.lineTo( - 9, - 6 ); g.closePath(); g.fill(); g.restore(); };
	for ( const z of [ 297, 315, 333, 351 ] ) for ( const x of [ 214, 229, 244 ] ) if ( inPark( x, z ) ) arrow( x, z, z % 4 === 1 ? Math.PI / 2 : - Math.PI / 2 );
	for ( const z of [ 300, 330, 360, 385 ] ) { arrow( 260.9, z, 0 ); arrow( 263.9, z + 6, Math.PI ); }
	for ( const z of [ 300, 325, 350 ] ) arrow( 202.5, z, Math.PI );
	// the lane's centre line in the passage under the street, yellow edges at the walls
	g.fillStyle = '#e8c53a'; for ( let z = 348; z < 408; z += 3 ) g.fillRect( X( 262.4 ) - 0.6, Z( z ), 1.2, 1.5 * P );
	g.fillStyle = '#eef0ee'; g.font = '600 20px Arial, sans-serif'; g.textAlign = 'center';
	g.save(); g.translate( X( 262.4 ), Z( 392 ) ); g.fillText( 'VÄLJA', - 16, 0 ); g.restore();
	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	return t;

}

const tile = ( w, h, draw ) => { const c = document.createElement( 'canvas' ); c.width = w; c.height = h; draw( c.getContext( '2d' ), w, h ); const t = new THREE.CanvasTexture( c ); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// board-marked concrete: the walls and the slab
const concreteTex = () => tile( 256, 256, ( x, w, h ) => {

	let s = 5; const rnd = () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;
	x.fillStyle = '#c3c2bc'; x.fillRect( 0, 0, w, h );
	for ( let k = 0; k < 5000; k ++ ) { x.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'; x.fillRect( rnd() * w, rnd() * h, 1 + rnd() * 10, 1 + rnd() * 2 ); }
	x.fillStyle = 'rgba(40,40,40,0.25)'; x.fillRect( 0, 0, w, 1.5 ); x.fillRect( 0, 128, w, 1 ); x.fillRect( 0, 0, 1.5, h );
	x.fillStyle = 'rgba(40,40,40,0.4)'; for ( const [ a, b ] of [ [ 40, 40 ], [ 216, 40 ], [ 40, 168 ], [ 216, 168 ] ] ) { x.beginPath(); x.arc( a, b, 3, 0, 7 ); x.fill(); } // the formwork's tie holes

} );
// the bastion's face inside the car park: coursed limestone, warm in the lamps
const stoneTex = () => tile( 256, 256, ( x, w, h ) => {

	let s = 3; const rnd = () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;
	x.fillStyle = '#8f866f'; x.fillRect( 0, 0, w, h );
	for ( let r = 0, y = 0; y < h; r ++ ) { const rh = 14 + ( rnd() * 14 | 0 ); for ( let cx = - ( rnd() * 30 | 0 ); cx < w; ) { const cw = 24 + ( rnd() * 44 | 0 ), l = 0.82 + rnd() * 0.3; x.fillStyle = `rgb(${ 214 * l | 0 },${ 200 * l | 0 },${ 168 * l | 0 })`; x.fillRect( cx + 1, y + 1, cw - 2, rh - 2 ); cx += cw; } y += rh; }
	for ( let k = 0; k < 3000; k ++ ) { x.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)'; x.fillRect( rnd() * w, rnd() * h, 2, 2 ); }

} );
// the portal's board: blue, a white P, the clear height
const signTex = () => { const c = document.createElement( 'canvas' ); c.width = 1024; c.height = 192; const x = c.getContext( '2d' ); x.fillStyle = '#c9c8c2'; x.fillRect( 0, 0, 1024, 192 ); x.fillStyle = '#1d59a8'; x.fillRect( 380, 16, 264, 160 ); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect( 392, 28, 240, 136 ); x.fillStyle = '#fff'; x.font = '700 120px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( 'P', 512, 100 );
	x.fillStyle = '#fff'; x.beginPath(); x.arc( 200, 96, 62, 0, 7 ); x.fill(); x.strokeStyle = '#d22'; x.lineWidth = 14; x.beginPath(); x.arc( 200, 96, 55, 0, 7 ); x.stroke(); x.fillStyle = '#111'; x.font = '700 44px Arial, sans-serif'; x.fillText( '2,4 m', 200, 98 );
	x.fillStyle = '#1f2a33'; x.font = '600 40px Arial, sans-serif'; x.fillText( 'VABADUSE VÄLJAK', 830, 98 ); const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------- the build: v is the Vabaduse instance ( v.Geo, v.add, v.solid, v.base, v.group ) ----------
export function buildPark( v ) {

	const Geo = v.Geo, C = h => new THREE.Color( h ), S = v.solid, WHITE = C( 0xffffff );
	// inside nothing is lit by the sun: plain materials, the shade painted in
	const mFloor = new THREE.MeshBasicMaterial( { map: floorTex() } ), mCon = new THREE.MeshBasicMaterial( { map: concreteTex(), vertexColors: true, side: THREE.DoubleSide } );
	const mStone = new THREE.MeshBasicMaterial( { map: stoneTex(), vertexColors: true, side: THREE.DoubleSide } ), mPlain = new THREE.MeshBasicMaterial( { vertexColors: true, side: THREE.DoubleSide } );
	const inAdd = ( g, m ) => { const o = new THREE.Mesh( g, m ); o.matrixAutoUpdate = false; v.parkGroup.add( o ); return o; };
	const tri = v.tessellate( PARK, 6 );
	// floor (up) and slab (down)
	{ const P = [], U = [], Pc = [], Uc = [];
		for ( const [ a, b, c ] of tri ) { for ( const p of [ a, c, b ] ) { P.push( p[ 0 ], parkY( p[ 0 ] * 0.999 + 0.2, p[ 1 ] * 0.999 + 0.3 ) ?? FLOOR, p[ 1 ] ); U.push( ( p[ 0 ] - BB[ 0 ] ) / ( BB[ 2 ] - BB[ 0 ] ), 1 - ( p[ 1 ] - BB[ 1 ] ) / ( BB[ 3 ] - BB[ 1 ] ) ); } for ( const p of [ a, b, c ] ) { Pc.push( p[ 0 ], ceilY( p[ 0 ], p[ 1 ] ), p[ 1 ] ); Uc.push( p[ 0 ] / 2.5, p[ 1 ] / 2.5 ); } }
		for ( let k = 0; k < P.length; k += 3 ) P[ k + 1 ] = FLOOR + ( P[ k ] > 252.4 && P[ k + 2 ] > 398 ? bay( P[ k + 2 ] ) : 0 ) + 0.01;
		const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( P, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( U, 2 ) ); inAdd( g, mFloor );
		const gc = new THREE.BufferGeometry(); gc.setAttribute( 'position', new THREE.Float32BufferAttribute( Pc, 3 ) ); gc.setAttribute( 'uv', new THREE.Float32BufferAttribute( Uc, 2 ) ); gc.setAttribute( 'color', new THREE.Float32BufferAttribute( new Float32Array( Pc.length ).fill( 0.78 ), 3 ) ); inAdd( gc, mCon );
		// the slab for the camera's ray (not for the car's body: a car on the square is 1 m over it)
		v.roofGeo = gc; }
	// walls: every edge of the outline, the portal left open; the bastion's face in limestone
	const con = new Geo(), lime = new Geo(), PALE = C( 0xd8d8d2 ), DADO = C( 0x9a9b9d );
	const wallTo = ( geo, a, b, col ) => { const fy = p => ( parkY( p[ 0 ], p[ 1 ] ) ?? FLOOR + ( p[ 0 ] > 252.4 && p[ 1 ] > 398 ? bay( p[ 1 ] ) : 0 ) ), ya = FLOOR + ( a[ 0 ] > 252.4 && a[ 1 ] > 398 ? bay( a[ 1 ] ) : 0 ), yb = FLOOR + ( b[ 0 ] > 252.4 && b[ 1 ] > 398 ? bay( b[ 1 ] ) : 0 ); void fy;
		geo.strip( a, b, ya - 0.2, ya + CLEAR, yb - 0.2, yb + CLEAR, 0.3, col, 2.56 ); S.strip( a, b, ya - 0.2, ya + CLEAR, yb - 0.2, yb + CLEAR, 0.3, WHITE ); };
	for ( let i = 0; i < PARK.length; i ++ ) {

		const a = PARK[ i ], b = PARK[ ( i + 1 ) % PARK.length ];
		if ( i === 5 ) { wallTo( con, a, [ 252.5, 419.6 ], PALE ); wallTo( con, [ 252.5, 411.6 ], b, PALE ); continue; } // the portal
		if ( i === 13 ) { wallTo( lime, a, b, WHITE ); continue; } // the Ingeri bastion's face
		wallTo( con, a, b, PALE );

	}
	// a dark dado along the hall's long walls (the painted band of car parks), the yellow kerb line in the passage
	for ( const [ a, b ] of [ [ [ 199.2, 287.2 ], [ 265.3, 287.2 ] ], [ [ 265.3, 287.2 ], [ 265.3, 406 ] ], [ [ 259.5, 408.8 ], [ 259.5, 345.4 ] ], [ [ 199.2, 329 ], [ 199.2, 287.2 ] ] ] ) con.strip( a, b, FLOOR, FLOOR + 0.5, FLOOR, FLOOR + 0.5, 0.34, DADO );
	// a piece of the old wall kept standing in the west wing, a slab on a mushroom column over it (photo)
	lime.strip( [ 176.5, 352.5 ], [ 184.5, 356 ], FLOOR - 0.1, FLOOR + 1.9, FLOOR - 0.1, FLOOR + 1.5, 1.3, WHITE, 2.56 ); S.strip( [ 176.5, 352.5 ], [ 184.5, 356 ], FLOOR - 0.1, FLOOR + 1.9, FLOOR - 0.1, FLOOR + 1.5, 1.3, WHITE );
	// columns with their mushroom heads
	const col = new Geo(), CC = C( 0xcfcfca ), CS = C( 0xa9aaa8 );
	for ( const [ x, z ] of columns() ) {

		col.cyl( x, z, FLOOR, CLEAR - 0.18, 0.32, 0.32, 10, CC ); if ( x < 199 ) col.cyl( x, z, CEIL - 0.2, 0.19, 1.25, 1.25, 16, CS ); // (mushroom heads in the old part, as on the photo) col.cyl( x, z, FLOOR, 0.9, 0.34, 0.34, 10, C( 0xd9b23c ) ); // (a yellow band at bumper height)
		S.box( x, z, FLOOR, 1, 0, 0.6, 0.6, CLEAR, WHITE );

	}
	// bare ducts under the slab along the bays' rows, lamp strips over the lanes
	const duct = new Geo(), lamp = new Geo(), SIL = C( 0xb9bdc0 ), LIT = C( 0xfffbe8 );
	const tube = ( x0, x1, z, r ) => { for ( let i = 0; i < 8; i ++ ) { const a = i / 8 * 6.2832, b = ( i + 1 ) / 8 * 6.2832, y = CEIL - r - 0.12, k = 0.72 + 0.28 * Math.max( 0, - Math.sin( ( a + b ) / 2 ) ) * 0.6 + 0.2 * Math.cos( ( a + b ) / 2 ); duct.quad( [ x0, y + Math.sin( a ) * r, z + Math.cos( a ) * r ], [ x1, y + Math.sin( a ) * r, z + Math.cos( a ) * r ], [ x1, y + Math.sin( b ) * r, z + Math.cos( b ) * r ], [ x0, y + Math.sin( b ) * r, z + Math.cos( b ) * r ], SIL.clone().multiplyScalar( Math.min( 1.15, k ) ) ); } };
	tube( 208, 257, 304.2, 0.42 ); tube( 208, 257, 322.2, 0.42 ); tube( 208, 252, 340.2, 0.36 ); tube( 201, 258, 289.6, 0.3 );
	for ( const z of [ 297, 315, 333 ] ) for ( let x = 209; x < 257; x += 6 ) lamp.box( x + 1.5, z, CEIL - 0.07, 1, 0, 1.5, 0.16, 0.06, LIT );
	for ( let x = 209; x < 240; x += 6 ) if ( inPark( x + 1.5, 351 ) ) lamp.box( x + 1.5, 351, CEIL - 0.07, 1, 0, 1.5, 0.16, 0.06, LIT );
	for ( let z = 291; z < 420; z += 6 ) lamp.box( 262.4, z, ceilY( 262.4, z ) - 0.07, 0, 1, 1.5, 0.16, 0.06, LIT );
	for ( let z = 291; z < 368; z += 6 ) lamp.box( 202.5, z, CEIL - 0.07, 0, 1, 1.5, 0.16, 0.06, LIT );
	for ( const [ x, z ] of [ [ 182, 345 ], [ 188, 353 ], [ 181, 358 ], [ 192, 366 ], [ 196, 340 ] ] ) lamp.box( x, z, CEIL - 0.07, 1, 0, 1.5, 0.16, 0.06, LIT );
	// warm lamps at the foot of the bastion's face
	for ( let t = 0.08; t < 1; t += 0.12 ) lamp.box( 169.6 + 24.1 * t + 0.35, 342.6 - 13.6 * t + 0.6, FLOOR + 0.02, 0.87, - 0.49, 0.5, 0.2, 0.05, C( 0xffd9a0 ) );
	for ( const o of [ duct, lamp ] ) { col.p.push( ...o.p ); col.c.push( ...o.c ); col.u.push( ...o.u ); }
	inAdd( con.build( false ), mCon ); inAdd( lime.build( false ), mStone ); inAdd( col.build( false ), mPlain );

	// ---------- the trench ----------
	const tr = new Geo(), ASPH = C( 0x3a3c40 ), CONC = C( 0xbdbbb3 ), YEL = C( 0xe8c53a );
	const N0 = RAMP[ 0 ], N1 = RAMP[ 1 ], S1 = RAMP[ 2 ], S0 = RAMP[ 3 ], mix = ( a, b, t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ];
	const fy = p => MOUTH_Y - ( MOUTH_Y - PORTAL_Y ) * ease( ( ( p[ 0 ] - RA[ 0 ] ) * RU[ 0 ] + ( p[ 1 ] - RA[ 1 ] ) * RU[ 1 ] ) / RL );
	const n = 42;
	for ( let k = 0; k < n; k ++ ) {

		const a = mix( N0, N1, k / n ), b = mix( N0, N1, ( k + 1 ) / n ), c = mix( S0, S1, ( k + 1 ) / n ), d = mix( S0, S1, k / n ), V = p => [ p[ 0 ], fy( p ) + 0.02, p[ 1 ] ];
		tr.quad( V( a ), V( d ), V( c ), V( b ), ASPH );
		if ( k % 3 === 0 && k > 2 ) { const m0 = mix( a, d, 0.49 ), m1 = mix( a, d, 0.51 ), m2 = mix( b, c, 0.51 ), m3 = mix( b, c, 0.49 ), L = p => [ p[ 0 ], fy( p ) + 0.035, p[ 1 ] ]; tr.quad( L( m0 ), L( m1 ), L( m2 ), L( m3 ), YEL ); }
		// the walls: from under the floor to a parapet 0.95 m over the street beside them
		for ( const [ p, q, o ] of [ [ a, b, - 1 ], [ d, c, 1 ] ] ) {

			const top = w => Math.max( v.base( w[ 0 ] + RU[ 1 ] * o * - 1.4, w[ 1 ] + RU[ 0 ] * o * 1.4 ), fy( w ) ) + 0.95, tp = top( p ), tq = top( q );
			tr.strip( p, q, fy( p ) - 0.3, tp, fy( q ) - 0.3, tq, 0.4, CONC, 2.56 ); S.strip( p, q, fy( p ) - 0.3, tp, fy( q ) - 0.3, tq, 0.4, WHITE );

		}

	}
	// the pavement between the walls and the 1 m cells of the world's ground the trench takes (else the sea shows through beside the walls)
	{ const out = ( p, c ) => { const dx = p[ 0 ] - c[ 0 ], dz = p[ 1 ] - c[ 1 ], l = Math.hypot( dx, dz ); return [ p[ 0 ] + dx / l * 4, p[ 1 ] + dz / l * 4 ]; }, cen = [ 232, 419.5 ], R = RAMP, O = R.map( p => out( p, cen ) ), PAVE = C( 0x9a9892 );
		for ( const i of [ 0, 1, 2 ] ) { const a = R[ i ], b = R[ ( i + 1 ) % 4 ], c = O[ ( i + 1 ) % 4 ], d = O[ i ], m = Math.ceil( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) / 2 );
			for ( let k = 0; k < m; k ++ ) { const q = [ mix( a, b, k / m ), mix( a, b, ( k + 1 ) / m ), mix( d, c, ( k + 1 ) / m ), mix( d, c, k / m ) ], y = [ v.base( ...q[ 3 ] ) - 0.03, v.base( ...q[ 2 ] ) - 0.03 ]; tr.quad( [ q[ 0 ][ 0 ], y[ 0 ], q[ 0 ][ 1 ] ], [ q[ 3 ][ 0 ], y[ 0 ], q[ 3 ][ 1 ] ], [ q[ 2 ][ 0 ], y[ 1 ], q[ 2 ][ 1 ] ], [ q[ 1 ][ 0 ], y[ 1 ], q[ 1 ][ 1 ] ], PAVE ); } } }
	for ( const [ x, z ] of [ RAMP[ 3 ], RAMP[ 0 ] ] ) { const y = v.base( x - 2.5, z + 1.5 ) - 0.03, q = ( dx, dz ) => [ x + dx, y, z + dz ]; tr.quad( q( - 3.5, - 3 ), q( - 3.5, 3.5 ), q( 3.5, 3.5 ), q( 3.5, - 3 ), C( 0x9a9892 ) ); } // (and under the mouth's corners)
	// the portal: the wall over the opening, the board on it
	{ const top = Math.max( v.base( 254.5, 416 ), 18.0 ) + 0.95, y0 = PORTAL_Y + CLEAR;
		tr.strip( [ 252.5, 411.4 ], [ 252.5, 419.8 ], y0, top, y0, top, 0.5, CONC, 2.56 ); S.strip( [ 252.5, 411.4 ], [ 252.5, 419.8 ], y0, top + 0.2, y0, top + 0.2, 0.5, WHITE );
		const h = Math.min( 1.25, top - y0 - 0.1 ), sg = new THREE.Mesh( new THREE.PlaneGeometry( h * 1024 / 192, h ), new THREE.MeshBasicMaterial( { map: signTex() } ) );
		sg.position.set( 252.2, y0 + ( top - y0 ) / 2, 415.6 ); sg.rotation.y = - Math.PI / 2; v.group.add( sg );
		// the nose's parapet round the bay's roof is the street's own kerb; a P post at the mouth
		const PX = 216.2, PZ = 427.0, post = new Geo(), my = v.base( PX, PZ );
		post.box( PX, PZ, my, 1, 0, 0.12, 0.12, 3.2, C( 0x8f979d ) ); post.box( PX, PZ, my + 2.3, RU[ 1 ], - RU[ 0 ], 0.9, 0.08, 0.9, C( 0x1d59a8 ) ); post.box( PX, PZ, my + 2.52, RU[ 1 ], - RU[ 0 ], 0.34, 0.1, 0.46, C( 0xffffff ) );
		v.add( post.build(), v.mats.vc ); S.box( PX, PZ, my, 1, 0, 0.2, 0.2, 3.2, WHITE ); }
	v.add( tr.build(), new THREE.MeshStandardMaterial( { map: concreteTex(), vertexColors: true, roughness: 0.9, emissive: 0x3a3a36, side: THREE.DoubleSide } ), false );

}

// the 1 m cells of the world's ground the trench takes
export function rampCells() { const out = []; for ( let x = 207; x < 254; x ++ ) for ( let z = 410; z < 428; z ++ ) if ( [ [ 0.5, 0.5 ], [ 0.05, 0.05 ], [ 0.95, 0.05 ], [ 0.05, 0.95 ], [ 0.95, 0.95 ] ].some( ( [ a, b ] ) => rampY( x + a, z + b ) !== null ) ) out.push( [ x + 0.5, z + 0.5 ] ); return out; }
