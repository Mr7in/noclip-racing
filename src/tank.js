// A tall, heavy vehicle's weight and the water in its tank (Martin, 26 Dec 2026: the fire engine is top heavy, the water moves, it can go
// over and cannot take a bend fast). The Jolt body keeps its centre of mass low (the cars' suspension is tuned on that); what
// the real height does is worked out here and laid on as a torque (drive.js tallStep). Pure numbers: scripts/tank-test.mjs.
//
// spec.tall: h     how far the real centre of mass stands over the body's origin (m)
//            water share of the mass that is free to move (0: a van without a tank)
//            len   how far its weight can wander to either side per rad of its surface (m)
//            hz, z the swing of the water across the tank: frequency and damping
export const G = 9.81, MAX_A = 2.2 * G, TH = 0.8;
export const tankReset = () => ( { th: 0, w: 0, ax: 0, ay: G, az: 0, risk: 0 } );

// s: state; ax, ay, az: the vehicle's acceleration plus gravity's reaction, in its own frame (x left, y up, z forward), m/s2.
// Gives the torque per kg of mass: about the nose axis (roll, + = the left side goes up) and about the left axis (pitch, + = nose down).
export function tankStep( s, T, dt, ax, ay, az ) {

	const n = Math.hypot( ax, ay, az ), c = n > MAX_A ? MAX_A / n : 1, k = 1 - Math.exp( - dt / 0.035 );
	s.ax += ( ax * c - s.ax ) * k; s.ay += ( ay * c - s.ay ) * k; s.az += ( az * c - s.az ) * k;
	const pull = Math.hypot( s.ax, s.ay );
	// the water's surface goes to lie across the pull it feels (+ = the water has run to the right), swings past it and back; with no pull (in the air) it floats
	const want = Math.atan2( s.ax, Math.max( 0.2 * G, s.ay ) ), w0 = 2 * Math.PI * ( T.hz || 0.6 ) * Math.sqrt( Math.min( 1.5, pull / G ) );
	s.w += ( w0 * w0 * ( want - s.th ) - 2 * ( T.z || 0.12 ) * w0 * s.w ) * dt;
	s.th += s.w * dt;
	if ( s.th > TH || s.th < - TH ) { s.th = Math.sign( s.th ) * TH; s.w *= - 0.25; } // it hits the tank's side
	const side = ( T.water || 0 ) * ( T.len || 0 ) * Math.sin( s.th );
	return [ T.h * s.ax + side * s.ay, - T.h * s.az * 0.3 ];

}

// how near it is to going over, 0..1: the share of the inner wheels' load that is gone, from the wheel loads (left, right)
export const tipRisk = ( L, R ) => L + R > 0 ? Math.min( 1, Math.abs( L - R ) / ( L + R ) ) : 0;
