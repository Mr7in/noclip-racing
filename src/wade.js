// Shallow water a car can drive through (a ford), the same for every car (Martin, 26 Dec 2026). world.pool( x, z ) gives the water's level where there is
// such a ford, else null; the sea, lakes and rivers of the map still drown a car (main.js updateWater).
// The water holds the car back, lifts it a little, and gets into the engine once it stands over the air intake (spec.intake over the body's
// origin; a road car's is behind the grille, about 0.6 m over the ground; a snorkel's is at the roof).
const RHO = 1000;
export function wade( v, dt, up, fwd, left, force ) {

	const W = v.world; if ( ! W.pool ) return;
	const lv = W.pool( v.pos.x, v.pos.z ); if ( lv === null ) { v.wet = 0; v.wetT = 0; return; }
	const s = v.spec, floor = v.pos.y - 0.38, d = Math.max( 0, Math.min( 1.5, lv - floor ) ), w = s.box ? s.box[ 0 ] * 2 : 1.7, l = s.axle[ 0 ] - s.axle[ 1 ] + 1.3;
	v.wet = Math.max( 0, lv - ( v.pos.y - 0.75 ) );
	const at = v.pos.y + up.y * ( s.intake ?? - 0.02 );
	v.wetT = lv > at ? ( v.wetT || 0 ) + dt : Math.max( 0, ( v.wetT || 0 ) - dt );
	if ( v.wetT > 0.5 && ! v.flooded ) { v.flooded = true; v.events.push( [ 'flood', 1 ] ); }
	if ( v.wet <= 0 ) return;
	const m = s.mass, vl = v.vel.length(), deep = Math.max( d, 0.25 * Math.min( 1, v.wet / 0.4 ) );
	const k = Math.min( 0.5 * RHO * 0.9 * w * deep * vl + 500 * deep, m / dt * 0.2 );
	force( - v.vel.x * k, - v.vel.y * k * 0.6, - v.vel.z * k, v.pos.x, v.pos.y - 0.2, v.pos.z );
	const lift = RHO * 9.81 * w * l * d * ( s.float ?? 0.32 ); // (the cabin and the bay fill up: a third of the hull floats; spec.float: a motorcycle has no hull)
	force( 0, lift, 0, v.pos.x + up.x * 0.1, v.pos.y + up.y * 0.1, v.pos.z + up.z * 0.1 );

}
