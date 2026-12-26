// Motorcycles (Martin, 26 Dec 2026: "the bike keeps itself upright; build the first one, a two-stroke 300 KTM"). Not a second physics: driveStep
// (drive.js) runs them, on the detailed wheel contact (wheel-contact.js). This file is what a car has no use for: the lean, the steering that goes
// with it, the front wheel that comes up, the flight, the fall. A car (no `spec.moto`) never gets here: scripts/golden-test.mjs holds that.
//
// Two wheels are four here: each wheel is a pair 6 cm apart, so the engine, brakes, tyre law, skid marks, sounds and the live room see what they
// always see. The lean is real: the body rolls, the tyres' side force and the weight balance it (tan lean = side acceleration / g); `hold` only
// takes the rider's part, the small corrections that keep it there.
//
// spec.moto: a side acceleration the rider asks for at full stick on good ground (m/s2), wheelie the angle he holds with the button (rad),
//            crown the tyre's round shoulder (m), air how strongly he turns the bike in the air
// inp.lean: where the rider puts his weight, -1 over the bars .. +1 over the rear wheel (Martin, 26 Dec 2026: the left stick up and down). It is a real
//            shift of the load; with throttle, weight back brings the front wheel up as far as the stick is pulled. inp.wheelie (the button) = all the way
// v.moto (for the picture, the sound and the HUD): lean (rad, + = left), lift (front wheel over the ground, rad), fall 0 riding, 1 down, 2 getting up,
//            t seconds in that state, side the side it lies on, air seconds in the air
const clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) ), G = 9.81;
export const FALL = { hit: 0.42, tilt: 0.95, drop: 14, slide: 1.25, down: 1.3, most: 3.5, up: 0.55 };

export function motoReset( k, v ) {

	k.mt = { slope: 0, cut: 1, front: 1, lift: 0, imp: v.impact || 0, air: 0, fall: 0, t: 0, side: 1, leanT: 0, wl: 0, wt: 0, walk: 0, step: 0, q0: null, p0: null };
	v.moto = { lean: 0, lift: 0, fall: 0, t: 0, side: 1, air: 0, hands: 0, wt: 0, walk: 0, step: 0 };

}

// the pedals (Martin, 26 Dec 2026): the brake is the front one, the handbrake the rear one, and there is no reverse gear: with the brake held at a standstill
// he sits down, puts both feet on the ground and pushes the bike back, the engine idling in neutral. Returns [ throttle, brake ]
export function motoPedals( sim, inp, vF, auto ) {

	const v = sim.v, k = sim.wk.mt; if ( v.gear === - 1 ) v.gear = 0;
	k.back = ! k.fall && ! inp.park && inp.brake > 0.1 && inp.throttle < 0.1 && vF < 0.5 && ( auto || v.gear === 0 );
	if ( k.back ) { v.gear = 0; return [ 0, 0 ]; }
	if ( auto && v.gear === 0 ) v.gear = 1;
	return [ inp.throttle, inp.brake ];

}

// what the bike is doing, and what of the rider's throttle and brake gets through (called before the engine and the brakes)
export function motoSense( sim, dt, inp, { up, fwd, left, vF } ) {

	const v = sim.v, k = sim.wk.mt, s = v.spec, m = s.moto, W = v.wheels, world = v.world;
	const front = W[ 0 ].contact || W[ 1 ].contact, rear = W[ 2 ].contact || W[ 3 ].contact, L = s.axle[ 0 ] - s.axle[ 1 ];
	// the ground's own slope along the bike, smoothed over a couple of metres so a stone is no hill
	const fh = Math.hypot( fwd.x, fwd.z ) || 1, fx = fwd.x / fh, fz = fwd.z / fh, at = z => world.ground( v.pos.x + fx * z, v.pos.z + fz * z, v.pos.y );
	const sl = Math.atan2( at( s.axle[ 0 ] ) - at( s.axle[ 1 ] ), L ); if ( Math.abs( sl ) < 1.1 ) k.slope += ( sl - k.slope ) * Math.min( 1, dt * 14 );
	const pitch = Math.asin( clamp( fwd.y, - 1, 1 ) ), rate = - v.angVel.dot( left );
	k.lift = pitch - k.slope; k.rate = rate; k.on = front || rear; k.rear = rear; k.frontOn = front;
	const was = k.air; k.air = k.on ? 0 : k.air + dt;

	// ---- falls: only a big mistake ----
	if ( ! k.fall ) {

		const roll = Math.atan2( left.y, up.y ), hit = v.impact > k.imp + 0.01 && v.impact > FALL.hit;
		const land = was > 0.35 && k.on && ( Math.abs( roll ) > FALL.tilt || Math.abs( k.lift ) > FALL.tilt || - ( k.vy || 0 ) > FALL.drop );
		k.side90 = Math.abs( v.slide ) > FALL.slide && v.vel.length() > 9 && k.on ? ( k.side90 || 0 ) + dt : 0; // (a moment across the road is not a fall yet: he may catch it)
		const flip = Math.abs( roll ) > 1.25 && k.on, spun = k.side90 > 0.3;
		if ( hit || land || flip || spun ) { k.fall = 1; k.t = 0; k.side = roll < 0 ? 1 : - 1; k.why = hit ? 'hit' : land ? 'land' : flip ? 'flip' : 'spun'; v.events.push( [ 'fall', Math.min( 1, v.vel.length() / 15 ) ] ); }

	}
	k.imp = v.impact; k.vy = v.vel.y;
	if ( k.fall ) k.t += dt;

	// ---- the front wheel: the throttle never throws the rider off backwards, the front brake never over the bars ----
	const wt = k.fall ? 0 : clamp( inp.lean || 0, - 1, 1 ); k.wt += clamp( wt - k.wt, - dt * 5, dt * 5 ); // (0.2 s from the middle to the end: a body moves)
	// (in a bend the thumb wanders down with the stick: the pull counts less the more he steers)
	const pull = inp.wheelie ? 1 : clamp( ( k.wt - 0.2 ) / 0.8, 0, 1 ) * clamp( 1.5 - 1.5 * Math.abs( inp.steer ), 0, 1 );
	const want = ! k.fall && rear && inp.throttle > 0.25 && sim.wk.clutch > 0.9 && vF > 1.5 ? pull : 0;
	k.wl += clamp( want - k.wl, - dt / 0.25, dt / 0.35 );
	const aim = 0.1 + ( m.wheelie - 0.1 ) * k.wl;
	const cut = k.fall || v.flooded ? 0 : ! front && rear ? clamp( 1 - ( k.lift - aim ) * 5 - Math.max( 0, rate ) * 0.35, 0, 1 ) : 1;
	k.cut += clamp( cut - k.cut, - dt * 25, dt * 8 );
	k.walk += clamp( ( k.back ? 1 : 0 ) - k.walk, - dt * 4, dt * 4 ); k.step = k.back ? ( k.step + dt / 0.85 ) % 1 : k.walk > 0 ? k.step : 0;
	k.front = front && ! rear ? clamp( 1 + ( k.lift + 0.12 ) * 5, 0.1, 1 ) : 1; // (share of the front brake)
	return k;

}

// the front wheel's angle. The stick asks for a bend: tight at a walk, at speed as much as the tyres carry on this ground
export function motoSteer( sim, dt, inp, { fwd, left, vF, t } ) {

	const v = sim.v, k = sim.wk.mt, s = v.spec, m = s.moto, L = s.axle[ 0 ] - s.axle[ 1 ], W = v.wheels;
	let st = clamp( inp.steer, - 1, 1 ); st = Math.sign( st ) * Math.pow( Math.abs( st ), inp.analog === false ? 1 : 1.25 );
	if ( k.fall ) st = 0;
	const mu = Math.min( 1, ( ( W[ 0 ].mu || 1 ) + ( W[ 2 ].mu || 1 ) ) / 2 ), v2 = Math.max( vF * vF, 1 ), most = m.a * mu;
	const kap = st * Math.min( Math.tan( sim.lock ) / L, most / v2 );
	let d = Math.atan( kap * L );
	// the rear steps out: the bars turn into the slide by themselves, as the trail of a fork does; the stick adds to it
	const ra = t.a.copy( fwd ).multiplyScalar( s.axle[ 0 ] ), vf = t.b.crossVectors( v.angVel, ra ).add( v.vel );
	const thF = Math.atan2( vf.dot( left ), Math.max( vf.dot( fwd ), 3 ) ), sl = clamp( ( Math.abs( v.slide ) - 0.07 ) / 0.15, 0, 1 );
	d += ( thF + st * 0.1 - d ) * sl;
	d = clamp( d, - sim.lock, sim.lock );
	const r = 3.2 + 3 * sl; v.steer += clamp( d - v.steer, - r * dt, r * dt );
	// the lean that goes with the bend it is really in
	const acc = clamp( vF * v.angVel.y, - 1.15 * most, 1.15 * most ), ask = kap * v2 * Math.sign( vF || 1 );
	const lt = k.on ? Math.atan( ( 0.35 * ask + 0.65 * acc ) / G ) : st * 0.35 * m.air;
	if ( k.back ) k.leanT *= 1 - Math.min( 1, dt * 6 );
	else k.leanT += ( lt - k.leanT ) * Math.min( 1, dt * 9 );

}

// the rider's balance: torques on the body. Ix, Ip: roll and pitch inertia. Returns true when it stood the bike up again this step (the state was moved)
export function motoHold( sim, dt, inp, { up, fwd, left, Ix, Ip, torque, force } ) {

	const v = sim.v, k = sim.wk.mt, m = v.spec.moto, roll = Math.atan2( left.y, up.y ), wr = v.angVel.dot( fwd ), wp = - v.angVel.dot( left ), wy = v.angVel.dot( up );
	let R = 0, P = 0, Y = 0;
	if ( k.fall === 1 ) { R = Ix * ( 26 * ( - k.side * 1.4 - roll ) - 7 * wr ); P = - Ip * 3 * wp; Y = - Ip * 1.2 * wy; } // it goes down on its side and slides out
	else if ( ! k.fall ) {

		const e = Math.atan2( Math.sin( - k.leanT - roll ), Math.cos( - k.leanT - roll ) );
		R = Ix * ( ( k.on ? 420 : 34 ) * e - ( k.on ? 38 : 9 ) * wr );
		if ( k.on ) {

			// the tail (Martin, 26 Dec 2026: full lock and full throttle threw it from side to side until he fell off; the cars' drift layer was at work on it and
			// is off for a bike): it may hang out on the side he steers to, as far as stick and throttle ask, further on the rear brake. Past that, or on the
			// other side, he brings it back without swinging over
			const s = v.slide, st = clamp( inp.steer, - 1, 1 ), most = Math.sign( st ) * Math.max( Math.abs( st ) * inp.throttle * 0.5, v.handT * 0.55 * Math.min( 1, Math.abs( st ) * 3 ) );
			const ex = s - clamp( s, Math.min( 0, most ), Math.max( 0, most ) ), act = clamp( ( Math.abs( s ) - 0.03 ) / 0.09, 0, 1 );
			if ( v.vel.length() > 3 ) Y = - v.inertia.y * act * ( 45 * ex + ( ex ? 13 : 4 ) * clamp( v.slideRate, - 12, 12 ) );
			// on the brakes, the bars straight: he keeps it in line (the light rear would come round)
			const bk = inp.brake * ( 1 - Math.min( 1, Math.abs( inp.steer ) * 2 ) ) * ( 1 - v.handT ); if ( bk > 0.05 && v.vel.length() > 3 ) Y -= v.inertia.y * bk * ( 16 * v.slide + 7 * v.slideRate );
			const aim = 0.1 + ( m.wheelie - 0.1 ) * k.wl;
			if ( k.wl > 0.05 && k.rear ) { // weight back, the bars pulled: the front comes up and stays where he holds it
				P = Math.max( 0, v.spec.mass * G * - v.spec.axle[ 1 ] * Math.cos( k.slope + k.lift ) * 0.8 * k.wl * ( k.lift < aim ? 1 : 0.5 ) + Ip * ( 45 * ( aim - k.lift ) - 13 * wp ) );
				if ( k.lift > aim + 0.1 ) P = - Ip * ( 45 * ( k.lift - aim ) + 9 * wp );
			} else if ( ! k.frontOn && k.lift > 0.12 ) P = - Ip * ( 40 * ( k.lift - 0.12 ) + 9 * Math.max( 0, wp ) );
			else if ( ! k.rear && k.lift < - 0.18 ) P = Ip * ( 60 * ( - 0.18 - k.lift ) - 10 * Math.min( 0, wp ) );
			P += v.spec.mass * G * 0.16 * k.wt * ( k.wt > 0 ? k.frontOn ? 1 : 0 : k.lift > - 0.1 ? 1 : 0 ); // the weight itself: 75 kg moved 0.4 m

		} else {

			// in the air: the nose follows the flight by itself, a little; throttle lifts it, the brake drops it, the wheelie button leans him back
			const h = Math.hypot( v.vel.x, v.vel.z ), way = h > 2 ? clamp( Math.atan2( v.vel.y, h ), - 0.8, 0.6 ) : 0;
			const aim = way * 0.6 + m.air * ( 0.3 * ( inp.throttle > 0.9 ? 0.35 : 0 ) + 0.5 * ( inp.wheelie ? 1 : k.wt ) - 0.55 * inp.brake ), p = Math.asin( clamp( fwd.y, - 1, 1 ) );
			P = Ip * ( 11 * ( aim - p ) - 5 * wp ); Y = Ip * ( 1.4 * clamp( inp.steer, - 1, 1 ) * m.air - 1.2 * wy );
			if ( Math.abs( v.slide ) > 0.2 && v.vel.length() > 4 ) Y -= v.inertia.y * clamp( ( Math.abs( v.slide ) - 0.2 ) / 0.2, 0, 1 ) * ( 14 * v.slide + 6 * wy ) * ( 1 - Math.min( 1, k.air / 0.5 ) ); // off a bump with the tail out: he turns it back before it lands (a real jump is his to turn)

		}

	}
	// both feet push it back, one shove after the other
	if ( k.back && k.on ) { const go = 0.6 + 0.8 * inp.brake, vF = v.vel.dot( fwd ); force( - v.spec.mass * clamp( ( vF + go ) * 5, 0, 2.6 ) * ( k.step < 0.55 ? Math.sin( k.step / 0.55 * Math.PI ) * 1.4 : 0 ) ); }
	torque( fwd.x * R - left.x * P + up.x * Y, fwd.y * R - left.y * P + up.y * Y, fwd.z * R - left.z * P + up.z * Y );

}

// after the step: down, still or long enough: he picks it up. Returns true when the body was moved
export function motoAfter( sim, dt, Q ) {

	const v = sim.v, k = sim.wk.mt, o = v.moto;
	let moved = false;
	if ( k.fall === 1 && k.t > FALL.down && ( v.vel.length() < 2.5 || k.t > FALL.most ) ) { k.fall = 2; k.t = 0; k.q0 = v.quat.clone(); k.p0 = v.pos.clone(); k.yaw = v.yaw; }
	if ( k.fall === 2 ) {

		const u = Math.min( 1, k.t / FALL.up ), e = u * u * ( 3 - 2 * u ), n = v.world.groundNormal( k.p0.x, k.p0.z, k.p0.y + 0.5, v.vel.clone() );
		const q1 = new Q().setFromUnitVectors( n.clone().set( 0, 1, 0 ), n ).multiply( new Q().setFromAxisAngle( n.clone().set( 0, 1, 0 ), k.yaw ) ), y = v.world.ground( k.p0.x, k.p0.z, k.p0.y + 0.5 );
		v.quat.copy( k.q0 ).slerp( q1, e ); v.pos.copy( k.p0 ).lerp( n.multiplyScalar( v.spec.standY ).add( { x: k.p0.x, y, z: k.p0.z } ), e );
		v.vel.set( 0, 0, 0 ); v.angVel.set( 0, 0, 0 ); v.steer = 0; if ( v.gear > 1 ) v.gear = 1;
		for ( let i = 0; i < 4; i ++ ) sim.wk.om[ i ] = 0;
		if ( u >= 1 ) { k.fall = 0; k.t = 0; k.imp = v.impact; k.leanT = 0; k.air = 0; k.slope = 0; }
		moved = true;

	}
	const f = v._t.a.set( 1, 0, 0 ).applyQuaternion( v.quat );
	o.lean = - Math.asin( clamp( f.y, - 1, 1 ) ); o.lift = k.frontOn ? 0 : k.lift; o.fall = k.fall; o.t = k.t; o.side = k.side; o.air = k.air; o.wl = k.wl; o.wt = k.wt; o.walk = k.walk; o.step = k.step; o.why = k.why;
	return moved;

}
