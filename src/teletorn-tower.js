import * as THREE from 'three';
import { Mass, farSeen, lit, canvas, rnd } from './pakri.js';
import { RAIL_LOW } from './teletorn-climb.js';

// The TV tower itself and what stands round its foot (Martin, 20 Dec 2026: "Tallinna teletorni ehitab välja 3D mudeliks, see ümbrus ja torn ise").
// The map had a brown prism 75 m wide. Built by hand after:
//   - teletorn.ee: 314 m, concrete to 190 m, 15.2 m across at the foot, 8.2 m at 140 m, view floor 170 m, open terrace 175 m
//   - photographs on Commons (15 June 2010, the 2000s from the air, from below): the pairs of round windows, the ringed neck, the white ribs, the mast's bands
//   - the 10 cm orthophoto of 14 April 2023: the terrace, the red steel on top, the dishes and coolers on the podium, the outbuildings
//   - Maa-amet's 1 m surface model: the podium (25.4 m radius round 8307,-3940, roof 35 m), the outbuildings' heights
// The bowl's radius, 17 m, is measured (its shadow 16.2, from the air 17.3); the tower's site says 38 m across, which no photograph bears out.
// Notes: .claude/rules/places/teletorn.md
export const T = { x: 8307, z: - 3940, y: 24, r: 25.2, roof: 35 };
const { x: X, z: Z, y: Y } = T, PI = Math.PI;
const DECK = 175, WALK = [ 11.7, 16.8 ]; // the open terrace: height over the foot, inner and outer radius (for the games to come)
export { DECK, WALK };
const ring = ( r, n = 12 ) => Array.from( { length: n }, ( _, k ) => [ X + Math.cos( k / n * PI * 2 ) * r, Z + Math.sin( k / n * PI * 2 ) * r ] );

// ---------- the outbuildings: centre, the long side's direction, length, width, height, colours ----------
const B = [
	// the technical house south of the tower: red trim, grey felt, red steel frame with dishes over it (two blocks set off from each other)
	{ c: [ 8318.6, - 3901.5 ], u: [ 0.23, 0.973 ], L: 11.5, W: 5.4, h: 3.2, trim: 0xb23a2c, wall: 0xb9b4a8, roof: 0x51565a, win: 3 },
	{ c: [ 8322, - 3891.6 ], u: [ 0.23, 0.973 ], L: 13, W: 9.6, h: 4, trim: 0xb23a2c, wall: 0xb9b4a8, roof: 0x51565a, win: 4 },
	// the garage row by the wood
	{ c: [ 8388, - 3871.6 ], u: [ 1, 0.005 ], L: 25, W: 6.6, h: 3.9, trim: 0xb23a2c, wall: 0xc2bdb0, roof: 0x4b5055, doors: 5 },
	// the stores south of it
	{ c: [ 8367.6, - 3845.6 ], u: [ 0.1, 0.995 ], L: 11.5, W: 4.6, h: 2.7, trim: 0x9a5a3c, wall: 0x9aa0a0, roof: 0xb7aa9c, win: 0 },
	{ c: [ 8376, - 3846.8 ], u: [ 0.06, 0.998 ], L: 13, W: 5, h: 2.8, trim: 0x8d4a34, wall: 0xa35e45, roof: 0xb0664a, win: 0 },
];
const rect = ( b, d ) => { const u = b.u, v = [ - u[ 1 ], u[ 0 ] ], a = b.L / 2 + d, c = b.W / 2 + d; return [ [ a, c ], [ - a, c ], [ - a, - c ], [ a, - c ] ].map( ( [ p, q ] ) => [ b.c[ 0 ] + u[ 0 ] * p + v[ 0 ] * q, b.c[ 1 ] + u[ 1 ] * p + v[ 1 ] * q ] ); };
const CAGE = { c: [ 8345.4, - 3939.4 ], u: [ 0.09, 0.996 ], L: 13, W: 6.4 };
const DUCT = [ 8306.6, - 3907.5, 8308.4, - 3838.5 ]; // the concrete cable duct on posts, from the tower to the south car park

// the map's own blocks that go (world.js passages)
export const CUTS = [ ring( 28 ), rect( { c: [ 8320.5, - 3896 ], u: [ 0.23, 0.973 ], L: 28, W: 15 }, 0 ), rect( B[ 2 ], 1.5 ) ].map( h => [ 'P', 1000, ...h.flat().map( v => + v.toFixed( 2 ) ) ] );
export const clearAt = ( x, z ) => {

	if ( x < 8230 || x > 8405 || z < - 4025 || z > - 3830 ) return false;
	if ( Math.hypot( x - X, z - Z ) < T.r + 1.5 ) return true;
	for ( const b of [ ...B, CAGE ] ) { const dx = x - b.c[ 0 ], dz = z - b.c[ 1 ]; if ( Math.abs( dx * b.u[ 0 ] + dz * b.u[ 1 ] ) < b.L / 2 + 1 && Math.abs( dz * b.u[ 0 ] - dx * b.u[ 1 ] ) < b.W / 2 + 1 ) return true; }
	if ( Math.abs( x - 8307.5 ) < 3 && z > - 3910 && z < - 3836 ) return true;
	return PADS.some( p => Math.hypot( x - p[ 0 ], z - p[ 1 ] ) < p[ 2 ] + 0.5 );

};
// the playground's rubber pads west of the ramp: x, z, radius, colours of the rings from the outside in
const PADS = [ [ 8272.9, - 3983.3, 4.7, 0x4a5a86, 0x3a3f4a, 0x56699a ], [ 8252.1, - 3997.2, 4.6, 0x4a5a94, 0x4a5a94, 0x7c86a0 ], [ 8239.2, - 3992.7, 4.2, 0x3c3d40, 0x3c3d40, 0x6b6a66 ], [ 8276.6, - 3999.4, 3.4, 0x4a5a94, 0x35383f, 0x35383f ], [ 8278.2, - 3992.2, 2.3, 0x4a5a94, 0x35383f, 0x4a5a94 ], [ 8257, - 4016.2, 3, 0x3f7f7c, 0x3f7f7c, 0x9fb5a8 ] ];

// the viewpoint's own camera: from the treetops up to the bowl (main.js, the viewpoint shot)
export const SHOT = { dur: 13, p0: [ 8452, 44, - 4092 ], p1: [ 8392, 138, - 4020 ], a0: [ 8307, 96, - 3940 ], a1: [ 8307, 190, - 3940 ], fov0: 62, fov1: 56 };

// ---------- the shaft ----------
const SH = [ [ 7.6, 0 ], [ 7.15, 20 ], [ 6.45, 45 ], [ 5.75, 70 ], [ 5.05, 97 ], [ 4.45, 122 ], [ 4.1, 140 ], [ 4.1, 152 ] ]; // radius, height
export const rAt = h => { let k = 0; while ( k + 2 < SH.length && h > SH[ k + 1 ][ 1 ] ) k ++; return SH[ k ][ 0 ] + ( SH[ k + 1 ][ 0 ] - SH[ k ][ 0 ] ) * ( h - SH[ k ][ 1 ] ) / ( SH[ k + 1 ][ 1 ] - SH[ k ][ 1 ] ); };

// slip-formed concrete: a joint every 2.6 m, rain streaks from each, patches (one picture = the whole way round, 41.6 m up)
const concreteTex = () => canvas( 1024, 1024, ( g, W, H ) => {

	const R = rnd( 1980 );
	g.fillStyle = '#b3afa3'; g.fillRect( 0, 0, W, H );
	for ( let k = 0; k < 900; k ++ ) { const v = R() < 0.5 ? '70,68,62' : '232,229,220'; g.fillStyle = `rgba(${v},${0.03 + R() * 0.07})`; g.fillRect( R() * W, R() * H, 20 + R() * 90, 8 + R() * 50 ); }
	for ( let y = 0; y < H; y += 64 ) {

		const v = 1 - R() * 0.12; g.fillStyle = `rgba(60,58,52,${0.1 * v + R() * 0.07})`; g.fillRect( 0, y, W, 64 );
		g.fillStyle = 'rgba(48,46,42,0.55)'; g.fillRect( 0, y, W, 2.5 ); g.fillStyle = 'rgba(240,237,228,0.35)'; g.fillRect( 0, y + 2.5, W, 2 );
		for ( let k = 0; k < 46; k ++ ) { const x = R() * W, l = 12 + R() * 60, q = g.createLinearGradient( 0, y, 0, y + l ); q.addColorStop( 0, `rgba(52,50,45,${0.12 + R() * 0.26})` ); q.addColorStop( 1, 'rgba(52,50,45,0)' ); g.fillStyle = q; g.fillRect( x, y, 1.5 + R() * 7, l ); }

	}
	for ( let x = 0; x < W; x += 32 ) { g.fillStyle = 'rgba(60,58,52,0.12)'; g.fillRect( x, 0, 1.5, H ); }

} );

const WHITE = 0xe4e1d8, CONC = 0xb5b1a5, DARK = 0x23282b, GLASS = 0x2b3b45, RED = 0xab5540, RUST = 0x94513d, STEEL = 0x8d9396, DECKC = 0xcbbf9f;

// everything that is seen from kilometres off; returns the mesh of fine parts
export function buildTower( group ) {

	const pos = [], uv = [], idx = [], n = 56;
	SH.forEach( ( [ r, h ] ) => { for ( let i = 0; i <= n; i ++ ) { const a = i / n * PI * 2; pos.push( X + Math.sin( a ) * r, T.roof - 11 + h, Z + Math.cos( a ) * r ); uv.push( i / n, h / 41.6 ); } } );
	for ( let k = 0; k + 1 < SH.length; k ++ ) for ( let i = 0; i < n; i ++ ) { const a = k * ( n + 1 ) + i, b = a + n + 1; idx.push( a, a + 1, b + 1, a, b + 1, b ); }
	const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) ); g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) ); g.setIndex( idx ); g.computeVertexNormals();
	const shaft = new THREE.Mesh( g, farSeen( new THREE.MeshStandardMaterial( { map: concreteTex(), roughness: 0.95, metalness: 0 } ), 29 ) );

	const M = new Mass(), F = new Mass(), turn = ( P, k, col, t ) => M.turn( X, Z, Y, P, k, col, t );
	const at = ( a, r, h ) => [ X + Math.sin( a ) * r, Y + h, Z + Math.cos( a ) * r ];
	const hoop = ( r, h, w, col, k = 48 ) => { for ( let i = 0; i < k; i ++ ) F.bar( at( i / k * PI * 2, r, h ), at( ( i + 1 ) / k * PI * 2, r, h ), w, col ); };
	const disc = ( a, h, r, s, col, k = 12 ) => { const q = i => { const t = i / k * PI * 2, b = a + Math.cos( t ) * s / r; return at( b, rAt( h + Math.sin( t ) * s ) + ( r - rAt( h ) ), h + Math.sin( t ) * s ); }; for ( let i = 1; i + 1 < k; i ++ ) F.tri( q( 0 ), q( i ), q( i + 1 ), col ); };

	// the round windows: pairs on four sides up to 72 m, single ones above, each in a pale steel ring
	for ( let s = 0; s < 4; s ++ ) {

		const a0 = s * PI / 2 + 0.06;
		for ( let h = 15; h < 73; h += 5.2 ) for ( const d of [ - 1, 1 ] ) { const a = a0 + d * 1.15 / rAt( h ), y = h + ( d > 0 ? 0 : 0.5 ); disc( a, y, rAt( y ) + 0.05, 0.74, 0x8c8980 ); disc( a, y, rAt( y ) + 0.09, 0.58, 0x15191c ); }
		for ( const h of [ 84, 98, 112, 126, 141 ] ) { const a = a0 + 0.12, y = h + s * 1.1; disc( a, y, rAt( y ) + 0.05, 0.6, 0x8c8980 ); disc( a, y, rAt( y ) + 0.09, 0.46, 0x15191c ); }
		// phone masts' panels bolted on
		for ( const h of [ 61, 68, 78 ] ) { const a = a0 + 0.5, r = rAt( h ) + 0.45; F.bar( at( a, r, h ), at( a, r - 0.05, h + 2.2 ), 0.34, 0xdcdcd6 ); F.bar( at( a, r - 0.5, h + 1 ), at( a, r, h + 1 ), 0.1, STEEL ); }

	}

	// the neck: dark rings of concrete under the bowl
	for ( let k = 0; k < 7; k ++ ) turn( [ [ 4.15, 150.6 + k * 1.15 ], [ 4.72 + k * 0.05, 150.75 + k * 1.15 ], [ 4.72 + k * 0.05, 151.45 + k * 1.15 ], [ 4.2, 151.6 + k * 1.15 ] ], 40, 0x7d7b73 );
	turn( [ [ 4.15, 150.6 ], [ 4.3, 159 ] ], 40, 0x5a5953 );
	// the bowl: dark glazing with twenty white ribs before it, widening upwards
	const CONE = [ [ 4.9, 158.4 ], [ 6.7, 160.6 ], [ 8.9, 163.4 ], [ 11.2, 166.4 ] ];
	turn( CONE, 60, [ 0x1d2326, 0x22292d, 0x262e33 ] ); for ( const k of [ 1, 2 ] ) hoop( CONE[ k ][ 0 ] + 0.06, CONE[ k ][ 1 ], 0.16, 0x4d5252, 60 );
	for ( let i = 0; i < 20; i ++ ) {

		const a = ( i + 0.5 ) / 20 * PI * 2, w = [ 0.085, 0.084, 0.083, 0.082 ], p = ( k, s, o ) => at( a + s * w[ k ], CONE[ k ][ 0 ] + o * 0.75, CONE[ k ][ 1 ] - o * 0.55 );
		for ( let k = 0; k < 3; k ++ ) { M.quad( p( k, - 1, 0.5 ), p( k, 1, 0.5 ), p( k + 1, 1, 0.5 ), p( k + 1, - 1, 0.5 ), WHITE ); for ( const s of [ - 1, 1 ] ) M.quad( p( k, s, 0 ), p( k, s, 0.5 ), p( k + 1, s, 0.5 ), p( k + 1, s, 0 ), 0xbdbab0 ); }

	}
	// the soffit in pale slabs with a hatch in every third, the white edge, the view floor's windows, the terrace's slab
	const SO = [ [ 11.15, 166.2 ], [ 14.3, 167.1 ], [ 16.6, 168.2 ] ];
	for ( let i = 0; i < 60; i ++ ) { const a = i / 60 * PI * 2, b = ( i + 1 ) / 60 * PI * 2, c = [ 0xb9b5a8, 0xb1ada0, 0xbebaae ][ Math.floor( i / 3 ) % 3 ]; for ( let k = 0; k < 2; k ++ ) M.quad( at( a, ...SO[ k ] ), at( b, ...SO[ k ] ), at( b, ...SO[ k + 1 ] ), at( a, ...SO[ k + 1 ] ), c ); }
	for ( let i = 0; i < 20; i ++ ) { const a = ( i + 0.5 ) / 20 * PI * 2; F.bar( at( a, 14.2, 166.95 ), at( a, 14.2, 167.1 ), 0.5, 0x3a3a37 ); }
	turn( [ [ 16.6, 168.2 ], [ 16.95, 168.5 ], [ 16.95, 170.1 ], [ 16.5, 170.2 ] ], 60, [ 0xcfccc2, WHITE, 0xd6d3c9 ] );
	turn( [ [ 16.45, 170.2 ], [ 16.2, 173.5 ] ], 60, GLASS ); turn( [ [ 16.45, 171.15 ], [ 16.5, 171.25 ] ], 60, 0x6d7475 );
	for ( let i = 0; i < 60; i ++ ) { const a = i / 60 * PI * 2; F.bar( at( a, 16.5, 170.2 ), at( a, 16.25, 173.5 ), 0.14, 0x3b4347 ); }
	turn( [ [ 16.2, 173.5 ], [ 17, 173.7 ], [ 17, 174.85 ], [ 16.8, 175 ] ], 60, [ 0x97948a, 0x4f5455, 0xc9c5b9 ] );
	turn( [ [ 16.8, 175 ], [ 14.2, 175.02 ], [ 11.6, 175.04 ] ], 60, [ DECKC, 0xc4b998 ] );
	// the terrace's railing (one leans on it 175 m up), the café's glass wall and its metal roof, the well inside
	for ( const h of [ 175.45, 175.85, 176.25 ] ) hoop( 16.75, h, h > 176 ? 0.09 : 0.04, 0x9ba1a3, 60 );
	for ( let i = 0; i < 60; i ++ ) { const a = i / 60 * PI * 2; F.bar( at( a, 16.75, 175 ), at( a, 16.75, 176.25 ), 0.06, 0x8b9193 ); }
	turn( [ [ 11.6, 175 ], [ 11.6, 175.3 ], [ 11.75, 178 ], [ 12.1, 178.1 ], [ 12.1, 178.6 ], [ 10.1, 178.9 ], [ 10.1, 177.4 ], [ 3, 177.5 ] ], 48, [ 0x8c9092, 0x52707c, 0x9aa1a4, 0xc5cacb, 0xaeb5b8, 0x9fa5a7, DECKC ] );
	for ( let i = 0; i < 48; i ++ ) { const a = i / 48 * PI * 2; F.bar( at( a, 11.65, 175.2 ), at( a, 11.8, 178 ), 0.09, 0xb7bdbf ); }

	// the red steel: a conical skirt, three platforms round the concrete's last metres, hoops, struts
	turn( [ [ 6.9, 178.4 ], [ 3.3, 181.2 ] ], 24, RUST ); for ( let i = 0; i < 24; i ++ ) { const a = i / 24 * PI * 2; F.bar( at( a, 7, 178.35 ), at( a, 3.3, 181.3 ), 0.14, RED ); }
	turn( [ [ 3.2, 177.4 ], [ 3.1, 192 ], [ 2.1, 193.6 ] ], 24, [ 0xa9a497, RED ] );
	for ( const [ h, r ] of [ [ 182.6, 7.3 ], [ 186.4, 6.3 ], [ 190.2, 5.2 ] ] ) {

		turn( [ [ 3, h ], [ r, h ], [ r, h + 0.18 ], [ 3, h + 0.2 ] ], 24, [ 0x7c3526, RED, 0x8f4432 ] ); hoop( r, h + 1.1, 0.09, RED, 24 ); hoop( r, h + 0.6, 0.06, RED, 24 );
		for ( let i = 0; i < 24; i ++ ) { const a = i / 24 * PI * 2; F.bar( at( a, r, h ), at( a, r, h + 1.1 ), 0.07, RED ); if ( i % 3 === 0 ) { F.bar( at( a, r - 0.2, h ), at( a, 3.1, h - 2.6 ), 0.14, RED ); F.bar( at( a + 0.06, r + 0.1, h - 0.6 ), at( a + 0.06, r + 0.1, h + 2.4 ), 0.26, i % 2 ? 0xdcdcd6 : 0xb9bcbc ); } }

	}
	// eight steel cages on the well's floor and the dishes between them
	for ( let i = 0; i < 8; i ++ ) { const a = ( i + 0.4 ) / 8 * PI * 2, c = at( a, 8.6, 177.5 ); for ( const h of [ 0.1, 1.4, 2.7 ] ) for ( let k = 0; k < 8; k ++ ) { const q = j => [ c[ 0 ] + Math.sin( j / 8 * PI * 2 ) * 1.05, c[ 1 ] + h, c[ 2 ] + Math.cos( j / 8 * PI * 2 ) * 1.05 ]; F.bar( q( k ), q( k + 1 ), 0.09, RED ); if ( h < 1 && k % 2 === 0 ) { const b = q( k ); F.bar( b, [ b[ 0 ], b[ 1 ] + 2.6, b[ 2 ] ], 0.08, RED ); } } }
	for ( const [ a, r, h, s ] of [ [ 1, 8.9, 180.6, 1.2 ], [ 2.6, 7.9, 184.4, 0.9 ], [ 4.1, 8.7, 180.4, 1.1 ], [ 5.5, 7.6, 184.2, 0.8 ], [ 0.2, 6.6, 188.2, 0.7 ], [ 3.4, 6.6, 188.2, 0.7 ] ] ) dish( F, at( a, r, h ), a, 0.1, s );

	// the mast: red and white by turns, stepped thinner, ringed platforms, dipoles up its sides
	const MAST = [ [ 2.1, 193.6, 209, RED ], [ 2.0, 209, 221, WHITE ], [ 1.9, 221, 235, RED ], [ 1.5, 235, 248, WHITE ], [ 1.45, 248, 262, RED ], [ 1.4, 262, 272, WHITE ], [ 0.85, 272, 290, RED ], [ 0.5, 290, 300, 0xc46a55 ], [ 0.22, 300, 308, WHITE ], [ 0.1, 308, 314, RED ] ];
	for ( const [ r, a, b, c ] of MAST ) turn( [ [ r, a ], [ r, b ], [ 0.05, b + 0.02 ] ], 28, c );
	for ( const [ h, r ] of [ [ 235, 3.3 ], [ 262, 2.4 ], [ 272, 2.3 ], [ 290, 1.8 ] ] ) { turn( [ [ 0.6, h ], [ r, h + 0.3 ], [ r, h + 0.6 ], [ 0.6, h + 0.65 ] ], 16, 0x4d4f50 ); hoop( r, h + 1.6, 0.1, 0x5a5d5e, 16 ); for ( let i = 0; i < 8; i ++ ) { const a = i / 8 * PI * 2; F.bar( at( a, r, h + 0.5 ), at( a, r, h + 1.6 ), 0.09, 0x5a5d5e ); } }
	for ( const [ a, b, r, s ] of [ [ 197, 233, 2.1, 3.4 ], [ 239, 260, 1.5, 2.8 ], [ 274, 288, 0.85, 2.6 ] ] ) for ( let h = a; h < b; h += s ) for ( let i = 0; i < 4; i ++ ) { const q = i * PI / 2 + PI / 4; F.bar( at( q, r, h ), at( q, r + 0.95, h ), 0.1, 0x6a6d6e ); F.bar( at( q, r + 0.95, h - 0.9 ), at( q, r + 0.95, h + 0.9 ), 0.12, 0xb4b7b6 ); }
	// the cable ladder up one side
	for ( const s of [ - 0.35, 0.35 ] ) F.bar( [ X + s, Y + 182, Z - 3.6 ], [ X + s, Y + 234, Z - 2.6 ], 0.09, 0x7d8182 );

	// ---- the podium: two glazed floors between pale pillars (its walls are an assumption: the photographs show them from inside), a deep edge ----
	const r = T.r, top = T.roof - Y; // 11
	turn( [ [ r - 0.9, - 1.5 ], [ r - 0.9, 0.9 ], [ r - 1.3, 0.95 ] ], 72, CONC ); turn( [ [ r - 1.3, 0.9 ], [ r - 1.3, 4.3 ] ], 72, GLASS ); turn( [ [ r - 1.3, 4.3 ], [ r - 0.4, 4.4 ], [ r - 0.4, 5.6 ], [ r - 1.3, 5.7 ] ], 72, [ 0x8d8a81, WHITE, 0xc5c1b5 ] );
	turn( [ [ r - 1.3, 5.6 ], [ r - 1.3, 9.2 ] ], 72, GLASS ); turn( [ [ r - 1.3, 9.2 ], [ r, 9.45 ], [ r, 11.05 ], [ r - 0.35, 11.05 ], [ r - 0.35, top - 0.5 ] ], 72, [ 0x8d8a81, WHITE, 0xb7b4aa, CONC ] );
	for ( let i = 0; i < 36; i ++ ) { const a = i / 36 * PI * 2; F.bar( at( a, r - 1.05, - 1 ), at( a, r - 1.05, 9.4 ), 0.62, 0xd3d0c6 ); const b = ( i + 0.5 ) / 36 * PI * 2; F.bar( at( b, r - 1.28, 0.9 ), at( b, r - 1.28, 9.2 ), 0.12, 0x596064 ); }
	// the roof: grey felt, a slight fall to the middle, the dark gutter round the shaft
	turn( [ [ r - 0.35, top - 0.45 ], [ 17, top - 0.45 ], [ 8.6, top - 0.6 ] ], 72, [ 0x6c7476, 0x687072 ] ); turn( [ [ 8.6, top - 0.6 ], [ 8.5, top - 0.2 ], [ 7, top - 0.2 ] ], 40, [ 0x4b423c, 0x554a42 ] );

	const body = new THREE.Mesh( M.geo(), farSeen( new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide } ), 29 ) );
	const fine = new THREE.Mesh( F.geo(), body.material ); fine.name = 'fine'; // railings, bars, dishes, round windows: only from near (teletorn.js)
	for ( const m of [ shaft, body, fine ] ) { m.castShadow = m.receiveShadow = true; group.add( m ); }
	return fine;

}

// a dish looking out along angle a, tilted up by e
function dish( M, p, a, e, s, col = 0xe3e4e0 ) {

	const f = [ Math.sin( a ) * Math.cos( e ), Math.sin( e ), Math.cos( a ) * Math.cos( e ) ], u = [ Math.cos( a ), 0, - Math.sin( a ) ], v = [ - Math.sin( a ) * Math.sin( e ), Math.cos( e ), - Math.cos( a ) * Math.sin( e ) ];
	const q = ( r, d, i ) => { const t = i / 14 * PI * 2; return [ 0, 1, 2 ].map( k => p[ k ] + f[ k ] * d + ( u[ k ] * Math.cos( t ) + v[ k ] * Math.sin( t ) ) * r ); };
	for ( const [ r0, d0, r1, d1 ] of [ [ 0.02, - 0.3 * s, 0.6 * s, - 0.17 * s ], [ 0.6 * s, - 0.17 * s, s, 0.05 * s ] ] ) for ( let i = 0; i < 14; i ++ ) M.quad( q( r0, d0, i ), q( r0, d0, i + 1 ), q( r1, d1, i + 1 ), q( r1, d1, i ), col );
	M.bar( q( 0, - 0.2 * s, 0 ), q( 0, 0.5 * s, 0 ), 0.07, 0x6d7274 );

}

// what is only seen from near: the podium's roof kit, the outbuildings, the duct, the playground's pads, the banners, the name on the wall.
// G( x, z ): the ground; solid: gets the plain shapes a car runs into
export function buildPlace( group, G, solid ) {

	const M = new Mass(), R = rnd( 58 );
	const block = ( c, u, L, W, y0, h, col, top = col ) => { const l = Math.hypot( ...u ), p = u[ 0 ] / l, q = u[ 1 ] / l, P = ( a, b, y ) => [ c[ 0 ] + p * a - q * b, y, c[ 1 ] + q * a + p * b ], a = L / 2, b = W / 2, K = [ [ a, b ], [ - a, b ], [ - a, - b ], [ a, - b ] ]; for ( let i = 0; i < 4; i ++ ) { const s = K[ i ], t = K[ ( i + 1 ) & 3 ]; M.quad( P( ...s, y0 ), P( ...t, y0 ), P( ...t, y0 + h ), P( ...s, y0 + h ), col ); } M.quad( ...K.map( k => P( ...k, y0 + h ) ), top ); return P; };
	const hit = ( c, u, L, W, y0, h ) => solid.push( new THREE.BoxGeometry( L, h, W ).rotateY( - Math.atan2( u[ 1 ], u[ 0 ] ) ).translate( c[ 0 ], y0 + h / 2, c[ 1 ] ) );
	const cyl = ( r, y0, h ) => solid.push( new THREE.CylinderGeometry( r, r, h, 48 ).translate( X, y0 + h / 2, Z ) );
	cyl( T.r - 0.5, Y - 2, 11.8 ); cyl( 7, 30, 60 ); // (the podium's top stays under its roof: one drives on it, teletorn.js)
	cyl( 11.7, Y + 174, 4.1 ); // up on the terrace: the café
	// and the railing: a car must not climb it, so it is 2.2 m to a car, but low where the stair run's ramp comes in over it (RAIL_LOW, teletorn-climb.js)
	{ const [ a, l ] = RAIL_LOW, rail = ( from, len, h ) => solid.push( new THREE.CylinderGeometry( 16.85, 16.85, h, 40, 1, true, from, len ).translate( X, DECK + Y - 0.1 + h / 2, Z ) ); rail( a, l, 1.05 ); rail( a + l, PI * 2 - l, 2.3 ); }

	// ---- on the podium's roof (off the 2023 photo): seven coolers in a fan, air ducts, eight dishes at the shaft's foot ----
	const roof = T.roof - 0.5;
	for ( let k = 0; k < 7; k ++ ) {

		const t = k / 6, c = [ X - 17 + t * 7.8, Z + 3.6 + t * 11.6 ], u = [ 0.93, - 0.37 + t * - 0.35 ]; block( c, u, 3, 1.35, roof + 0.5, 1.5, k % 2 ? 0xb9bfc1 : 0xe4e6e4, 0x9aa1a3 );
		for ( let i = - 1; i < 2; i ++ ) { const l = Math.hypot( ...u ), x = c[ 0 ] + u[ 0 ] / l * i * 0.95, z = c[ 1 ] + u[ 1 ] / l * i * 0.95; M.turn( x, z, roof + 2, [ [ 0.4, 0 ], [ 0.4, 0.08 ], [ 0, 0.09 ] ], 10, [ 0x70777a, 0x2b2f31 ] ); }

	}
	block( [ X - 10.6, Z + 7.2 ], [ 0.6, 0.8 ], 13, 0.8, roof + 0.4, 0.5, 0x9aa1a3 ); block( [ X - 8.6, Z + 8.4 ], [ 0.72, - 0.7 ], 5.5, 1.1, roof + 0.4, 0.7, 0xa8aeb0 );
	for ( const [ x, z, L, W, u, h ] of [ [ 9.5, - 9.6, 7, 1, [ 1, - 0.1 ], 1 ], [ 9.3, - 8, 6.4, 0.9, [ 1, - 0.1 ], 1 ], [ 13, - 6.6, 5, 1.2, [ 0.15, 1 ], 1.2 ], [ 14, - 2.8, 4.6, 1.7, [ 0.2, 1 ], 1.7 ], [ 10.2, - 3.6, 4, 1.8, [ 0.12, 1 ], 1.5 ], [ 10.4, - 0.6, 3, 0.9, [ 1, 0.1 ], 0.9 ], [ - 10.8, - 3.2, 5, 1.2, [ 0.6, - 0.8 ], 1.2 ], [ - 11.3, - 5.6, 1.2, 1.2, [ 1, 0.3 ], 1 ], [ - 10.6, 1.8, 2.6, 1.3, [ 0.2, 1 ], 1.3 ], [ 10.9, 7, 1.4, 1.2, [ 1, 0.5 ], 1 ] ] ) block( [ X + x, Z + z ], u, L, W, roof + 0.3, h, 0xa9b0b3, 0xbcc2c4 );
	for ( const [ x, z, s ] of [ [ - 9.4, 0.4, 1.2 ], [ - 8.4, 3.8, 1.2 ], [ - 6.4, 6.6, 0.9 ], [ - 3.6, 8.9, 1 ], [ 0, 9.4, 0.9 ], [ 3.5, 8.6, 1.35 ], [ 7, 7, 1.1 ], [ 9, 3.6, 1.1 ] ] ) { const a = Math.atan2( x, z ) * 0.4; dish( M, [ X + x, roof + 1.5, Z + z ], a, 0.5, s ); M.bar( [ X + x, roof, Z + z ], [ X + x - Math.sin( a ) * 0.2, roof + 1.4, Z + z - Math.cos( a ) * 0.2 ], 0.14, 0x777d7f ); }
	M.turn( X - 9.4, Z - 7.6, roof, [ [ 0.6, 0 ], [ 0.6, 1.3 ], [ 0.75, 1.4 ], [ 0.3, 1.8 ], [ 0, 1.85 ] ], 12, 0xc3c8c9 );
	// the upper entrance at the head of the ramp (29 m)
	{ const a = Math.atan2( - 6, - 24 ), q = ( k, h ) => [ X + Math.sin( a ) * ( T.r - 0.2 ) + Math.cos( a ) * k, h, Z + Math.cos( a ) * ( T.r - 0.2 ) - Math.sin( a ) * k ]; M.quad( q( - 2.6, 29 ), q( 2.6, 29 ), q( 2.6, 32.4 ), q( - 2.6, 32.4 ), 0x1c2529 ); for ( const k of [ - 2.6, - 0.9, 0.9, 2.6 ] ) M.bar( q( k, 29 ), q( k, 32.4 ), 0.14, 0xaab0b2 ); M.bar( q( - 2.8, 32.5 ), q( 2.8, 32.5 ), 0.3, WHITE ); }

	// ---- the outbuildings ----
	for ( const b of B ) {

		const g = Math.min( ...rect( b, 0 ).map( p => G( ...p ) ) ), y = G( ...b.c ), P = block( b.c, b.u, b.L, b.W, g - 0.4, y - g + 0.4 + b.h, b.wall, b.roof ), a = b.L / 2, w = b.W / 2, t = y + b.h;
		for ( const [ p, q ] of [ [ [ a, w ], [ - a, w ] ], [ [ - a, w ], [ - a, - w ] ], [ [ - a, - w ], [ a, - w ] ], [ [ a, - w ], [ a, w ] ] ] ) M.bar( P( ...p, t + 0.05 ), P( ...q, t + 0.05 ), 0.42, b.trim );
		for ( const s of [ 1, - 1 ] ) {

			for ( let k = 0; k < ( b.win || 0 ); k ++ ) { const c = ( k - ( b.win - 1 ) / 2 ) * b.L / b.win, o = s * ( w + 0.04 ); M.quad( P( c - 0.8, o, y + 1.1 ), P( c + 0.8, o, y + 1.1 ), P( c + 0.8, o, y + 2.4 ), P( c - 0.8, o, y + 2.4 ), GLASS ); M.bar( P( c, o, y + 1.1 ), P( c, o, y + 2.4 ), 0.08, WHITE ); }
			if ( b.doors && s > 0 ) for ( let k = 0; k < b.doors; k ++ ) { const c = ( k - ( b.doors - 1 ) / 2 ) * b.L / b.doors, o = w + 0.04; M.quad( P( c - 1.6, o, y + 0.05 ), P( c + 1.6, o, y + 0.05 ), P( c + 1.6, o, y + 2.9 ), P( c - 1.6, o, y + 2.9 ), 0x7e4436 ); for ( const h of [ 0.75, 1.45, 2.15 ] ) M.bar( P( c - 1.6, o, y + h ), P( c + 1.6, o, y + h ), 0.05, 0x5f3227 ); }

		}
		hit( b.c, b.u, b.L, b.W, g - 0.5, b.h + 0.9 );

	}
	// the red steel frame over the technical house, its dishes look south
	{

		const u = [ 0.23, 0.973 ], v = [ - 0.973, 0.23 ], o = [ 8319.8, - 3895.4 ], y = G( ...o ), P = ( a, b, h ) => [ o[ 0 ] + u[ 0 ] * a + v[ 0 ] * b, y + h, o[ 1 ] + u[ 1 ] * a + v[ 1 ] * b ];
		for ( const a of [ - 5, - 1, 3, 7 ] ) { for ( const b of [ - 3, 3.4 ] ) M.bar( P( a, b, 3 ), P( a, b, 5.6 ), 0.22, RED ); M.bar( P( a, - 3, 5.6 ), P( a, 3.4, 5.6 ), 0.22, RED ); } for ( const b of [ - 3, 0.2, 3.4 ] ) M.bar( P( - 5, b, 5.6 ), P( 7, b, 5.6 ), 0.22, RED );
		for ( const [ a, b, s ] of [ [ - 3, 2, 0.8 ], [ 1, 2.4, 1.1 ], [ 4.4, 2.2, 1.3 ], [ 6.6, 0.4, 1.1 ], [ 2, - 1.6, 0.9 ] ] ) dish( M, P( a, b, 5.5 + s ), 0.3 + R() * 0.5, 0.45, s, b > 2.3 ? 0x8b9092 : 0xe3e4e0 );

	}
	// the caged coolers east of the podium
	{

		const { c, u, L, W } = CAGE, y = G( ...c ), p = u, v = [ - u[ 1 ], u[ 0 ] ], P = ( a, b, h ) => [ c[ 0 ] + p[ 0 ] * a + v[ 0 ] * b, y + h, c[ 1 ] + p[ 1 ] * a + v[ 1 ] * b ];
		for ( const a of [ - 4.1, 0, 4.1 ] ) { block( [ P( a, 0, 0 )[ 0 ], P( a, 0, 0 )[ 2 ] ], [ - u[ 1 ], u[ 0 ] ], 4.6, 2.2, y + 0.2, 1.5, 0xd5d9d8, 0x9da3a5 ); for ( const b of [ - 1.3, 0, 1.3 ] ) { const q = P( a, b, 0 ); M.turn( q[ 0 ], q[ 2 ], y + 1.7, [ [ 0.5, 0 ], [ 0.5, 0.1 ], [ 0, 0.11 ] ], 10, [ 0x7b8284, 0x2c3032 ] ); } }
		for ( let k = 0; k <= 6; k ++ ) for ( const s of [ - 1, 1 ] ) M.bar( P( - L / 2 + k * L / 6, s * W / 2, 0 ), P( - L / 2 + k * L / 6, s * W / 2, 2.6 ), 0.09, 0x7f8688 );
		for ( let h = 0.2; h < 2.7; h += 0.4 ) { for ( const s of [ - 1, 1 ] ) { M.bar( P( - L / 2, s * W / 2, h ), P( L / 2, s * W / 2, h ), 0.035, 0x7f8688 ); M.bar( P( s * L / 2, - W / 2, h ), P( s * L / 2, W / 2, h ), 0.035, 0x7f8688 ); } }
		hit( c, u, L, W, y - 0.5, 3.1 );

	}
	// the concrete cable duct on its posts, every 6 m a pair of legs and a crossbeam
	{

		const [ x0, z0, x1, z1 ] = DUCT, L = Math.hypot( x1 - x0, z1 - z0 ), u = [ ( x1 - x0 ) / L, ( z1 - z0 ) / L ], at = t => [ x0 + u[ 0 ] * t, z0 + u[ 1 ] * t ], mid = at( L / 2 );
		const y = 26.2; block( mid, u, L, 2.3, y, 0.75, 0xb0aa9b, 0xa39b89 );
		for ( let t = 2; t < L; t += 5.9 ) { const c = at( t ), g = G( ...c ); block( c, u, 0.5, 3, y - 0.3, 0.3, 0x9a9588 ); for ( const s of [ - 1, 1 ] ) { const q = [ c[ 0 ] - u[ 1 ] * s, c[ 1 ] + u[ 0 ] * s ]; block( q, u, 0.4, 0.4, g - 0.3, y - g, 0xa8a396 ); } hit( c, u, 0.6, 2.6, g - 0.3, y - g ); }
		hit( mid, u, L, 2.3, y, 0.75 );

	}
	// ---- the playground: rubber pads, the climbing dome, the track between them; the banners on the round plaza ----
	for ( const [ x, z, r, ...c ] of PADS ) { const n = 28, q = ( s, i ) => { const a = i / n * PI * 2, px = x + Math.sin( a ) * s, pz = z + Math.cos( a ) * s; return [ px, G( px, pz ) + 0.09, pz ]; }, S = [ r, r * 0.7, r * 0.35, 0.01 ]; for ( let k = 0; k < 3; k ++ ) for ( let i = 0; i < n; i ++ ) M.quad( q( S[ k ], i ), q( S[ k ], i + 1 ), q( S[ k + 1 ], i + 1 ), q( S[ k + 1 ], i ), c[ k ] ); }
	{ const a = [ 8255.4, - 4013.6 ], b = [ 8241, - 3996.2 ], n = 16, q = ( t, s ) => { const x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t - s * 0.77 * 0.8, z = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + s * 0.64 * 0.8; return [ x, G( x, z ) + 0.08, z ]; }; for ( let k = 0; k < n; k ++ ) M.quad( q( k / n, - 1 ), q( ( k + 1 ) / n, - 1 ), q( ( k + 1 ) / n, 1 ), q( k / n, 1 ), 0x3d4650 ); }
	{ const [ x, z ] = PADS[ 1 ], y = G( x, z ), q = ( k, i ) => { const e = k / 3 * PI / 2, a = ( i + ( k & 1 ) / 2 ) / 8 * PI * 2; return [ x + Math.sin( a ) * Math.cos( e ) * 2.6, y + Math.sin( e ) * 2.7, z + Math.cos( a ) * Math.cos( e ) * 2.6 ]; }; for ( let k = 0; k < 3; k ++ ) for ( let i = 0; i < 8; i ++ ) { M.bar( q( k, i ), q( k, i + 1 ), 0.07, 0x9aa7b4 ); M.bar( q( k, i ), q( k + 1, i ), 0.07, 0x6f7f95 ); M.bar( q( k, i + ( k & 1 ) ), q( k + 1, i ), 0.05, 0x6f7f95 ); } solid.push( new THREE.CylinderGeometry( 2, 2.5, 2.4, 12 ).translate( x, y + 1.2, z ) ); }
	for ( const [ x, z, c ] of [ [ 8282.5, - 3964.5, 0xeceeee ], [ 8285.2, - 3967.2, 0x2f6fb5 ], [ 8288, - 3969.8, 0xeceeee ] ] ) { const y = G( x, z ); M.bar( [ x, y, z ], [ x, y + 4.6, z ], 0.06, 0x8b9092 ); for ( let k = 0; k < 8; k ++ ) { const h = i => y + 0.9 + i * 0.46, w = i => 1.05 * Math.sqrt( Math.max( 0, 1 - ( i / 8 ) ** 3 ) ), p = ( i, s ) => [ x + s * w( i ) * 0.75, h( i ), z + s * w( i ) * 0.66 ]; M.quad( p( k, 0 ), p( k, 1 ), p( k + 1, 1 ), p( k + 1, 0 ), c ); } }

	const m = new THREE.Mesh( M.geo(), lit( new THREE.MeshStandardMaterial( { vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide } ), 0.24 ) ); m.castShadow = m.receiveShadow = true; group.add( m );

	// the name in steel letters on the concrete wall by the square
	const t = canvas( 512, 160, ( g, W, H ) => { g.clearRect( 0, 0, W, H ); g.fillStyle = '#4a4d4e'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = '9px'; g.font = '500 46px Barlow, Arial, sans-serif'; g.fillText( 'TALLINNA', 10, 52 ); g.letterSpacing = '4px'; g.font = '700 98px Barlow, Arial, sans-serif'; g.fillText( 'TELETORN', 6, 144 ); } );
	const sign = new THREE.Mesh( new THREE.PlaneGeometry( 4.8, 1.5 ).rotateY( PI ).translate( 8301.6, 27.6, - 4048.06 ), new THREE.MeshStandardMaterial( { map: t, transparent: true, roughness: 0.5, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 2 } ) ); sign.receiveShadow = true; group.add( sign );

}
