// The detailed wheel contact (Martin, 26 Dec 2026: "one driving model in the game, off-road an extension of what is there"; scope and the
// council's answer: project doc claude/maastikusoit-4x4-skoop.md). The driving model (drive.js: engine, driveline, brakes, steering, the tyre's
// force law, the drift layer) is one for every car. What a car's data chooses is only how its wheels meet the ground:
//   the road contact (jolt-vehicle.js tyreGround + a Jolt ray per wheel): smooths kerbs and lumps on purpose; every car without `spec.tyre`
//   this one: some fifty points under each tyre, a tyre that gives by its pressure, axles with a mass of their own, a floor that can ground
// Never picked by terrain or speed: a 4x4 has it on asphalt too, a road car has the road contact in the forest too.
//
// The tyre is a bed of radial springs on a circle: where the ground stands inside the circle it is pressed out along the radius, as hard as
// air and carcass are (Pa per metre pressed in). Softer air: a longer print, the same load, and a stone sinks into the tread instead of
// lifting the wheel. The sum of the radial forces is the wheel's normal force, also against the face of a rock ahead; the tyre law then pulls
// square to that sum, so a wheel against a step climbs it.
// Plain numbers, no three.js: scripts/offroad-test.mjs drives it in Node.
//
// spec.tyre: w tread width (m), wall sidewall height (m), bar [ lowest, street, highest ], loose: grip by surface code, x the game's GRIP
// spec.axles: beam (one solid axle: what lifts one wheel presses the other down), m unsprung mass of a pair (kg), seat half the distance of the
//             springs (m), hz ride frequency, damp, bump / droop travel at the springs (m), bar roll stiffness besides (Nm/rad)
// spec.belly: points of the floor in the body frame; [ x, y, z, axle ] with axle 0 / 1 hangs on that axle (the differentials)
// spec.low:   the low range's ratio; spec.intake: height of the engine's air intake over the body's origin (m)
const clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) );
const SUB = 4, CARC = 0.55e5, BED = 0.055; // the carcass carries as 0.55 bar would; metres pressed in where the bed gives its full pressure
const DA = 0.05, ROWS = [ - 0.38, 0, 0.38 ]; // sample spacing along the tyre (m), rows across it (share of the width)
// ground a tyre sinks into: p0 what it carries before it gives (Pa), kz how fast it firms up (Pa/m), dig how deep a spinning wheel digs (m)
// drag: rolling resistance per metre sunk; long: how much a longer print adds to the pull; surface codes of vehicle.js
export const SOFT = {
	5: { p0: 1.3e5, kz: 1.5e6, dig: 0.03, drag: 1.2, long: 0.3 },
	8: { p0: 1.0e5, kz: 8e5, dig: 0.14, drag: 3.2, long: 1.1 }, // loose dry sand
	9: { p0: 0.8e5, kz: 6e5, dig: 0.16, drag: 2.0, long: 0.25 }, // mud
	13: { p0: 3.0e5, kz: 5e6, dig: 0.02, drag: 1.0, long: 0.2 }, // forest floor
};

// firm but uneven ground: a softer tyre lays itself round it and holds more (how much, by how much longer its print is)
const WRAP = { 3: 0.25, 10: 0.8, 11: 0.7 };
const FULL = 0.62; // share of the print that really carries

export class WheelContact {

	constructor( spec, setup ) {

		this.spec = spec;
		const A = spec.axles, R = spec.r, front = setup.front, n = this.n = 2 * Math.floor( R * 0.96 / DA ) + 1;
		this.off = Float64Array.from( { length: n }, ( _, i ) => ( i - ( n - 1 ) / 2 ) * DA );
		this.g = [ 0, 1, 2, 3 ].map( () => new Float64Array( n * ROWS.length ) );
		this.wh = [ 0, 1, 2, 3 ].map( i => ( { h: 0, vh: 0, on: false, Fz: 0, n: [ 0, 1, 0 ], cp: [ 0, 0, 0 ], f: [ 0, 0, 1 ], T: 0, L: 0, print: 0.2, sink: 0, dig: 0, pen: 0, hit: 0, x: ( i % 2 ? - 1 : 1 ) * spec.track, z: spec.axle[ i < 2 ? 0 : 1 ] } ) );
		const M = spec.mass;
		this.k = [ 0, 1 ].map( a => { const m = M * ( a ? 1 - front : front ) / 2; const w = 2 * Math.PI * A.hz[ a ]; return { F0: m * 9.81, k: m * w * w, c: 2 * A.damp * m * w }; } );
		this.S = [ 0, 0, 0, 0 ];
		this.anchor = null; this.side = [];
		this.belly = 0; // how hard the floor stands on something, in car weights (sound, HUD)

	}

	reset() { for ( const w of this.wh ) { w.h = w.vh = w.dig = w.sink = 0; w.T = w.L = 0; w.on = false; } this.anchor = null; }

	// one 120 Hz step of the axles over the ground. v: the Vehicle; up, fwd, left: the body's axes. Gives per wheel the load, its direction and
	// where it stands; `force( x, y, z, px, py, pz )` puts a force on the body
	step( v, dt, up, fwd, left, ground, force ) {

		const s = this.spec, A = s.axles, R = s.moto ? leanR( s, left ) : s.r, n = this.n, tr = s.track, p = ( v.bar ?? s.tyre.bar[ 1 ] ) * 1e5 + CARC, bed = p / BED, wRow = s.tyre.w / ROWS.length, h = dt / SUB;
		const wall = s.tyre.wall * 0.7, cs = Math.cos( v.steer ), sn = Math.sin( v.steer );
		const sumN = [ 0, 0, 0, 0 ].map( () => [ 0, 0, 0, 0, 0 ] ), Ssum = [ 0, 0, 0, 0 ];
		for ( let i = 0; i < 4; i ++ ) {

			const w = this.wh[ i ], G = this.g[ i ]; w.h0 = w.h;
			// the hub, and the way the wheel points, on the level (a round tyre does not care how the car is pitched)
			const y0 = s.hubY + w.h;
			w.px = v.pos.x + left.x * w.x + up.x * y0 + fwd.x * w.z; w.py = v.pos.y + left.y * w.x + up.y * y0 + fwd.y * w.z; w.pz = v.pos.z + left.z * w.x + up.z * y0 + fwd.z * w.z;
			let fx = fwd.x, fz = fwd.z; if ( i < 2 ) { fx = fwd.x * cs + left.x * sn; fz = fwd.z * cs + left.z * sn; }
			const l = Math.hypot( fx, fz ) || 1; fx /= l; fz /= l; w.fx = fx; w.fz = fz; // the wheel's left on the level is ( fz, -fx )
			const o = v.angVel, rx = w.px - v.pos.x, ry = w.py - v.pos.y, rz = w.pz - v.pos.z;
			w.vx = v.vel.x + o.y * rz - o.z * ry; w.vy = v.vel.y + o.z * rx - o.x * rz; w.vz = v.vel.z + o.x * ry - o.y * rx; // the body at the hub
			const soft = SOFT[ v.wheels[ i ].surf ], down = soft ? w.sink : 0;
			for ( let r = 0; r < ROWS.length; r ++ ) { const b = ROWS[ r ] * s.tyre.w; for ( let k = 0; k < n; k ++ ) G[ r * n + k ] = ground( w.px + fx * this.off[ k ] + fz * b, w.pz + fz * this.off[ k ] - fx * b, w.py ) - down; }

		}

		for ( let q = 0; q < SUB; q ++ ) for ( let a = 0; a < 2; a ++ ) {

			const Fu = [ 0, 0 ];
			let lat = 0;
			for ( let e = 0; e < 2; e ++ ) {

				const i = a * 2 + e, w = this.wh[ i ], G = this.g[ i ], N = sumN[ i ];
				const hy = w.py + w.vy * h * q + up.y * ( w.h - w.h0 );
				let along = 0, upF = 0, side = 0, cpA = 0, cpB = 0, tot = 0, deep = 0, cells = 0;
				for ( let r = 0; r < ROWS.length; r ++ ) for ( let k = 0; k < n; k ++ ) {

					const o = this.off[ k ], dy0 = G[ r * n + k ] - hy;
					if ( dy0 > 1.2 ) continue; // a wall's top far over it is no ground
					// (ground over the hub: a face beside it pushes it back, never down; right under the hub it always pushes up)
					const dy = Math.min( dy0, Math.abs( o ) < R * 0.5 ? - 0.3 * R : 0 ), d2 = o * o + dy * dy;
					if ( d2 >= R * R ) continue;
					const d = Math.max( 0.05, Math.sqrt( d2 ) ), pen = R - d;
					if ( pen <= 0 ) continue;
					const ny = - dy / d, na = - o / d; // from the ground to the hub
					let f = bed * pen * wRow * DA / Math.max( 0.3, Math.abs( ny ) );
					if ( pen > wall ) f += 4e7 * ( pen - wall ) * wRow * DA; // down on the rim
					along += f * na; upF += f * ny; tot += f; cpA += f * o; cpB += f * ROWS[ r ] * s.tyre.w;
					// how the ground leans across the tyre
					const lo = G[ k ], hi = G[ ( ROWS.length - 1 ) * n + k ]; side -= f * clamp( ( hi - lo ) / ( ( ROWS[ 2 ] - ROWS[ 0 ] ) * s.tyre.w ), - 0.8, 0.8 ) * Math.max( 0, ny );
					if ( pen > deep ) deep = pen; cells ++;

				}
				// the tyre's own damping, along its load
				const vUp = w.vy + up.y * w.vh;
				if ( tot > 0 ) { const c = clamp( - 900 * vUp, - 0.5 * upF, 3000 ); upF += c; }
				const nx = along * w.fx + side * w.fz, nz = along * w.fz - side * w.fx, len = Math.hypot( nx, upF, nz );
				N[ 0 ] += nx; N[ 1 ] += upF; N[ 2 ] += nz; N[ 3 ] += len; w.pen = deep; w.print = cells * DA / ROWS.length;
				if ( tot > 0 ) { w.ca = cpA / tot; w.cb = cpB / tot; }
				// what the axle feels along the body's up: the load, and the last step's grip where the wheel climbs
				Fu[ e ] = nx * up.x + upF * up.y + nz * up.z + ( tot > 0 ? w.T : 0 );
				lat += tot > 0 ? w.L + ( nx * left.x + upF * left.y + nz * left.z ) : 0;

			}

			// springs, dampers, bump and droop stops at the spring seats
			const L = this.wh[ a * 2 ], Q = this.wh[ a * 2 + 1 ], K = this.k[ a ], ratio = A.beam ? A.seat / tr : 1;
			const mid = ( L.h + Q.h ) / 2, dif = ( L.h - Q.h ) / 2, vmid = ( L.vh + Q.vh ) / 2, vdif = ( L.vh - Q.vh ) / 2, S = [ 0, 0 ];
			for ( let e = 0; e < 2; e ++ ) {

				const sg = e ? - 1 : 1, d = mid + sg * dif * ratio, vd = vmid + sg * vdif * ratio;
				let f = K.F0 + K.k * d + K.c * vd * ( vd < 0 ? 1.25 : 0.8 );
				if ( d > A.bump ) f += K.k * 14 * ( d - A.bump ); else if ( d < - A.droop ) f = Math.min( f, 0 ) + K.k * 14 * ( d + A.droop ) + K.c * vd; else f = Math.max( f, 0 );
				S[ e ] = f; Ssum[ a * 2 + e ] += f;

			}
			const barT = A.bar[ a ] * dif / tr; // Nm, against the axle leaning in the body
			if ( A.beam ) {

				const I = A.m * tr * tr * 0.55, am = ( Fu[ 0 ] + Fu[ 1 ] - S[ 0 ] - S[ 1 ] ) / A.m, ad = ( ( Fu[ 0 ] - Fu[ 1 ] ) * tr - ( S[ 0 ] - S[ 1 ] ) * A.seat - barT + lat * R * 0.9 ) / I;
				const vm = vmid + am * h, vf = ( vdif / tr + ad * h ) * tr;
				L.vh = vm + vf; Q.vh = vm - vf;

			} else for ( let e = 0; e < 2; e ++ ) { const w = e ? Q : L, sg = e ? - 1 : 1; w.vh += ( Fu[ e ] - S[ e ] - sg * barT / tr ) / ( A.m / 2 ) * h; }
			L.h += L.vh * h; Q.h += Q.vh * h;
			this.roll = this.roll || [ 0, 0 ]; this.roll[ a ] = ( this.roll[ a ] * q + barT ) / ( q + 1 );

		}

		// the springs' push on the body, each at its seat; the anti-roll bar as a pair of forces at the seats
		for ( let i = 0; i < 4; i ++ ) {

			const w = this.wh[ i ], a = i >> 1, sg = i % 2 ? - 1 : 1, xs = sg * ( A.beam ? A.seat : tr ), F = Ssum[ i ] / SUB + sg * this.roll[ a ] / ( 2 * Math.abs( xs ) );
			this.S[ i ] = F;
			force( up.x * F, up.y * F, up.z * F, v.pos.x + left.x * xs + fwd.x * w.z, v.pos.y + left.y * xs + fwd.y * w.z, v.pos.z + left.z * xs + fwd.z * w.z );
			const N = sumN[ i ], len = Math.hypot( N[ 0 ], N[ 1 ], N[ 2 ] ) / SUB;
			w.on = len > 5; w.Fz = w.on ? len : 0; w.hit = w.vh;
			if ( w.on ) {

				w.n[ 0 ] = N[ 0 ] / SUB / len; w.n[ 1 ] = N[ 1 ] / SUB / len; w.n[ 2 ] = N[ 2 ] / SUB / len;
				w.cp[ 0 ] = w.px + w.fx * w.ca + w.fz * w.cb; w.cp[ 2 ] = w.pz + w.fz * w.ca - w.fx * w.cb; w.cp[ 1 ] = w.py - Math.sqrt( Math.max( 0.01, R * R - w.ca * w.ca ) ) + w.pen;
				// the part of the load that is not along the body's up goes to the body through the axle's arms, at the hub
				const U = ( N[ 0 ] * up.x + N[ 1 ] * up.y + N[ 2 ] * up.z ) / SUB;
				force( N[ 0 ] / SUB - up.x * U, N[ 1 ] / SUB - up.y * U, N[ 2 ] / SUB - up.z * U, w.px, w.py, w.pz );

			}

		}

	}

	// how deep the tyre stands in soft ground, and what that costs and gives. slip: how fast the tread runs over the ground (m/s)
	soften( i, surf, slip, dt, vx ) {

		const w = this.wh[ i ], s = SOFT[ surf ];
		const len0 = 0.25 * Math.sqrt( w.Fz / 4500 ) || 0.25, longer = clamp( w.print / len0 - 1, - 0.3, 0.8 );
		if ( ! s || ! w.on ) { w.dig = Math.max( 0, w.dig - dt * 0.4 ); w.sink = Math.max( 0, w.sink - dt * 0.4 ); return { drag: 0, grip: 1 + ( WRAP[ surf ] || 0 ) * longer }; }
		const press = w.Fz / ( this.spec.tyre.w * Math.max( 0.08, w.print ) * FULL ); // what the ground is asked to carry
		const want = clamp( ( press - s.p0 ) / s.kz, 0, 0.16 );
		// a wheel that spins throws the ground out from under itself; rolling on, it climbs out of its hole
		w.dig = clamp( w.dig + ( Math.max( 0, slip - 0.8 ) * 0.05 * s.dig / 0.14 - Math.abs( vx ) * 0.12 * ( w.dig / 0.1 ) ) * dt, 0, s.dig );
		w.sink += clamp( want + w.dig - w.sink, - 0.25 * dt, 0.25 * dt );
		return { drag: s.drag * w.sink, grip: 1 + s.long * longer };

	}

	// the floor: bumpers, sills, gearbox and the two differentials against the ground (a stump between the wheels stops the car)
	floor( v, up, fwd, left, ground, force ) {

		const s = this.spec; let sum = 0;
		for ( let q = 0; q < s.belly.length; q ++ ) {

			const [ x, y, z, ax ] = s.belly[ q ];

			let yy = y; if ( ax !== undefined ) { const a = this.wh[ ax * 2 ], b = this.wh[ ax * 2 + 1 ]; yy += ( a.h + b.h ) / 2 + ( a.h - b.h ) / 2 * x / s.track; }
			const rx = left.x * x + up.x * yy + fwd.x * z, ry = left.y * x + up.y * yy + fwd.y * z, rz = left.z * x + up.z * yy + fwd.z * z;
			const px = v.pos.x + rx, py = v.pos.y + ry, pz = v.pos.z + rz, pen = ground( px, pz, py ) - py;
			if ( pen <= 0 || pen > 0.9 ) { this.side[ q ] = null; continue; }
			const e = 0.07, dx = ground( px + e, pz, py ) - ground( px - e, pz, py ), dz = ground( px, pz + e, py ) - ground( px, pz - e, py ), l = Math.hypot( dx, 2 * e, dz ), was = this.side[ q ], st = ! was && 2 * e / l < 0.5 && pen > 0.08, h = st ? Math.hypot( dx, dz ) : l;
			if ( st ) this.side[ q ] = [ - dx / h, - dz / h ]; // (kept until it is clear: inside a stump there is no slope to read)
			const k = this.side[ q ], nx = k ? k[ 0 ] : - dx / l, ny = k ? 0 : 2 * e / l, nz = k ? k[ 1 ] : - dz / l; // (the side of a stump or a stone pushes back, not up)
			const o = v.angVel, vx = v.vel.x + o.y * rz - o.z * ry, vy = v.vel.y + o.z * rx - o.x * rz, vz = v.vel.z + o.x * ry - o.y * rx, vn = vx * nx + vy * ny + vz * nz;
			const F = clamp( Math.min( Math.max( pen * ny, Math.min( pen, 0.12 ) ), 0.25 ) * s.mass * 110 - vn * s.mass * 4, 0, s.mass * 22 ); if ( F <= 0 ) continue;
			const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, vt = Math.hypot( tx, ty, tz ), fr = Math.min( 0.4 * F, vt * s.mass * 6 ) / ( vt || 1 );
			force( nx * F - tx * fr, ny * F - ty * fr, nz * F - tz * fr, px, py, pz ); sum += F;
			if ( vt > 0.4 && vt > ( v.scrapeV || 0 ) ) { v.scrapeV = vt; v.scrapeKind = 'ground'; }

		}
		this.belly = sum / ( s.mass * 9.81 );

	}

	// a car that stands on a slope stands: grip has no speed to work with at a standstill, so it is held to the spot like a tread is, up to what the tyres hold
	hold( v, still, grip, force ) {

		if ( ! still ) { this.anchor = null; return; }
		const p = v.pos, a = this.anchor || ( this.anchor = [ p.x, p.y, p.z ] ), m = this.spec.mass;
		let nx = 0, ny = 0, nz = 0; for ( const w of this.wh ) if ( w.on ) { nx += w.n[ 0 ] * w.Fz; ny += w.n[ 1 ] * w.Fz; nz += w.n[ 2 ] * w.Fz; }
		const l = Math.hypot( nx, ny, nz ) || 1; nx /= l; ny /= l; nz /= l;
		let fx = ( a[ 0 ] - p.x ) * 90 - v.vel.x * 14, fy = ( a[ 1 ] - p.y ) * 90 - v.vel.y * 14, fz = ( a[ 2 ] - p.z ) * 90 - v.vel.z * 14; const d = fx * nx + fy * ny + fz * nz; fx -= d * nx; fy -= d * ny; fz -= d * nz;
		const f = Math.hypot( fx, fy, fz ) * m, k = f > grip ? grip / f : 1;
		if ( k < 0.98 ) { a[ 0 ] += ( p.x - a[ 0 ] ) * 0.1; a[ 1 ] += ( p.y - a[ 1 ] ) * 0.1; a[ 2 ] += ( p.z - a[ 2 ] ) * 0.1; }
		force( fx * m * k, fy * m * k, fz * m * k, p.x, p.y, p.z );

	}

}

// a leaning bike stands on its tyre's round shoulder: the hub comes down as the wheel goes over
const leanR = ( s, left ) => { const c = Math.sqrt( Math.max( 0, 1 - left.y * left.y ) ); return ( s.r - s.moto.crown ) * c + s.moto.crown; };

// The low range and the locks by themselves (Martin: real physics, easy to drive). Low: slowly on loose or steep ground; high again past
// 26 km/h or on a level street. Locks: the centre with the low range; across the axles while one wheel of a pair spins, the front one only
// with the wheel near straight (a locked front axle does not steer).
export function range( k, spec, dt, { kmh, hard, slope, om, steer, hand } ) {

	const want = k.low ? ! ( kmh > 26 || hard && slope < 0.12 && kmh > 9 ) : kmh < 11 && ( ! hard || slope > 0.2 );
	k.lowT = want !== !! k.low ? ( k.lowT || 0 ) + dt : 0;
	let ev = false; if ( k.lowT > 0.35 ) { k.low = want; k.lowT = 0; ev = true; }
	const st = Math.abs( steer ), dF = Math.abs( om[ 0 ] - om[ 1 ] ), dR = Math.abs( om[ 2 ] - om[ 3 ] );
	k.lockRT = k.low && ! hand && dR > 0.8 ? 2.5 : Math.max( 0, ( k.lockRT || 0 ) - dt ); k.lockFT = k.low && ! hand && dF > 0.8 && st < 0.5 ? 2 : Math.max( 0, ( k.lockFT || 0 ) - dt * ( st > 0.5 ? 6 : 1 ) );
	k.lockC = !! k.low; k.lockR = k.low && k.lockRT > 0; k.lockF = k.low && k.lockFT > 0;
	return ev;

}
