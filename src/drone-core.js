// The drone's flight, battery, signal and the photo test: plain numbers, no three.js, so node can fly it (scripts/drone-test.mjs).
// Martin, 23 Dec 2026: "kasuta drooni", in the manner of the drone in Ghost Recon Wildlands: a limited range from its pilot,
// a limited battery, it takes pictures, and a "follow me" mode in which it flies after the car. Notes: .claude/rules/drone.md
//
// Frame: the game's own (y up, a heading's forward is ( sin yaw, cos yaw ), a turn to the right makes the yaw smaller).

export const RANGE = 300; // metres from the car, in a straight line: past it the picture is gone
export const WEAK = 0.8; // of the range: static in the picture from here on
export const CEIL = 120; // metres over the ground (the height a real drone may fly at in the EU's open category)
export const FLOOR = 0.6;
export const BATT_SECS = 210; // a full battery in a hover; flying fast and climbing take more
export const BATT_LOW = 0.2, BATT_START = 0.15; // the warning; under this it does not take off
export const CHARGE_SECS = 40; // empty to full on the car's roof
export const V_MAX = 17, V_BOOST = 27, V_UP = 7, V_FOLLOW = 46, V_HOME = 32; // m/s: by hand, with the boost held, up and down, after the car, on its way back
export const FOV = [ 4, 74 ], FOV0 = 60; // 4 degrees: a long telephoto, fifteen times the picture it takes off with
export const PITCH = [ - 1.45, 0.5 ];
export const F_DIST = [ 5, 45 ], F_ELEV = [ 0.06, 1.3 ];
export const BOARD = 'drone.fotod';

// What there is to photograph: Tallinn's landmarks as the game has them (src/landmarks-data.json, the TV tower, Pakri's lighthouse).
// x, z: the middle, r: about half its width, h: the height the picture is aimed at over the ground there.
export const TARGETS = [
	{ id: 'raekoda', name: 'Raekoda', x: 294, z: - 31, r: 22, h: 22 },
	{ id: 'oleviste', name: 'Oleviste kirik', x: 434, z: - 511, r: 37, h: 40 },
	{ id: 'niguliste', name: 'Niguliste kirik', x: 151, z: 93, r: 41, h: 32 },
	{ id: 'toompea', name: 'Toompea loss', x: - 154, z: 112, r: 79, h: 18 },
	{ id: 'margareeta', name: 'Paks Margareeta', x: 521, z: - 652, r: 21, h: 9 },
	{ id: 'kadriorg', name: 'Kadrioru loss', x: 2884, z: - 227, r: 28, h: 9 },
	{ id: 'kumu', name: 'Kumu', x: 3187, z: 21, r: 57, h: 10 },
	{ id: 'estonia', name: 'Estonia teater', x: 601, z: 219, r: 67, h: 12 },
	{ id: 'lennusadam', name: 'Lennusadam', x: - 115, z: - 1669, r: 68, h: 12 },
	{ id: 'baltijaam', name: 'Balti jaam', x: - 163, z: - 362, r: 70, h: 8 },
	{ id: 'patarei', name: 'Patarei merekindlus', x: 94, z: - 1517, r: 126, h: 8 },
	{ id: 'glehn', name: 'Glehni loss', x: - 4841, z: 5494, r: 20, h: 9 },
	{ id: 'bussijaam', name: 'Tallinna bussijaam', x: 1914, z: 1023, r: 55, h: 6 },
	{ id: 'tornimae', name: 'Tornimäe tornid', x: 1196, z: 417, r: 40, h: 55 },
	{ id: 'raamat', name: 'Rahvusraamatukogu', x: - 66, z: 717, r: 104, h: 16 },
	{ id: 'linnahall', name: 'Linnahall', x: 746, z: - 1087, r: 204, h: 8 },
	{ id: 'purje', name: 'Pirita purjespordikeskus', x: 4748, z: - 3253, r: 226, h: 12 },
	{ id: 'klooster', name: 'Pirita klooster', x: 5391, z: - 3379, r: 35, h: 16 },
	{ id: 'piritasild', name: 'Pirita sild', x: 5163, z: - 3297, r: 58, h: 4 },
	{ id: 'obelisk', name: 'Maarjamäe obelisk', x: 3995, z: - 2121, r: 12, h: 18 },
	{ id: 'teekond', name: 'Kommunismiohvrite memoriaal', x: 4127, z: - 2269, r: 101, h: 4 },
	{ id: 'laululava', name: 'Lauluväljaku laulukaar', x: 3771, z: - 915, r: 64, h: 16 },
	{ id: 'loomaaed', name: 'Loomaaia põhjavärav', x: - 4560, z: 1254, r: 9, h: 4 },
	{ id: 'teletorn', name: 'Teletorn', x: 8307, z: - 3940, r: 40, h: 150, far: 1200 },
	{ id: 'keilajoa', name: 'Keila-Joa loss', x: - 25206, z: 4622, r: 21, h: 9 },
	{ id: 'vaanasild', name: 'Vääna-Jõesuu sild', x: - 22497, z: 1384, r: 34, h: 8 },
	{ id: 'pakri', name: 'Pakri tuletorn', x: - 39856.7, z: 5726.3, r: 14, h: 26, far: 700 },
];
export const TARGET_BY = new Map( TARGETS.map( T => [ T.id, T ] ) );

const clamp = ( v, a, b ) => v < a ? a : v > b ? b : v;
const wrap = a => Math.atan2( Math.sin( a ), Math.cos( a ) );

// mode: 'dock' on the car (charging), 'pilot' flown by hand (the car stands), 'follow' after the car (the car is driven),
// 'home' on its own way back. ev: what happened in a step, for the sounds and the words (emptied by whoever reads it).
export function makeState() {

	return { mode: 'dock', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: - 0.15, fov: FOV0, batt: 1, sig: 1, dist: 0, alt: 0, speed: 0,
		ang: 0, elev: 0.35, fd: 11, head: 0, lx: 0, ly: 0, lz: 0, lostT: 0, homeT: 0, low: false, weak: false, bump: 0, why: '', ev: [] };

}

export const flying = s => s.mode !== 'dock';
export const canLaunch = s => s.mode === 'dock' && s.batt >= BATT_START;

// car: { x, y, z, yaw, vx, vz }. moving: the car is being driven, so the drone goes straight into follow.
export function launch( s, car, moving ) {

	if ( ! canLaunch( s ) ) return false;
	const fx = Math.sin( car.yaw ), fz = Math.cos( car.yaw );
	s.x = car.x - fx * 1.2; s.y = car.y + 2.4; s.z = car.z - fz * 1.2;
	s.vx = car.vx || 0; s.vy = 2.5; s.vz = car.vz || 0;
	s.yaw = car.yaw; s.pitch = - 0.15; s.fov = FOV0; s.lostT = 0; s.homeT = 0; s.low = s.batt < BATT_LOW; s.weak = false; s.why = '';
	s.head = car.yaw; s.lx = car.x; s.ly = car.y + 0.7; s.lz = car.z;
	if ( moving ) { s.mode = 'follow'; s.ang = 0; s.elev = 0.35; s.fd = 11; } else s.mode = 'pilot';
	s.ev.push( 'up' );
	return true;

}

// from the hand into follow: it keeps the place it has round the car, as near as the limits let it
export function follow( s, car ) {

	if ( s.mode !== 'pilot' ) return false;
	const dx = s.x - car.x, dy = s.y - car.y - 0.8, dz = s.z - car.z, h = Math.hypot( dx, dz ), d = Math.hypot( h, dy );
	s.head = car.yaw;
	s.ang = wrap( Math.atan2( - dx, - dz ) - car.yaw );
	s.elev = clamp( Math.atan2( dy, h ), F_ELEV[ 0 ], F_ELEV[ 1 ] );
	s.fd = clamp( d, F_DIST[ 0 ], F_DIST[ 1 ] );
	s.lx = car.x; s.ly = car.y + 0.7; s.lz = car.z;
	s.mode = 'follow'; s.fov = Math.min( s.fov, FOV0 ); s.ev.push( 'follow' );
	return true;

}

// back into the hand (the car has to stand: main.js asks that)
export function pilot( s ) {

	if ( s.mode !== 'follow' ) return false;
	const dx = s.lx - s.x, dy = s.ly - s.y, dz = s.lz - s.z;
	s.yaw = Math.atan2( dx, dz ); s.pitch = clamp( Math.atan2( dy, Math.hypot( dx, dz ) ), PITCH[ 0 ], PITCH[ 1 ] );
	s.mode = 'pilot'; s.ev.push( 'pilot' );
	return true;

}

export function recall( s, why = 'hand' ) {

	if ( s.mode === 'dock' || s.mode === 'home' ) return false;
	s.mode = 'home'; s.homeT = 0; s.why = why; s.ev.push( 'home:' + why );
	return true;

}

// on the car at once (a trip across the map, a race starting, the replay)
export function dock( s ) { if ( s.mode === 'dock' ) return false; s.mode = 'dock'; s.vx = s.vy = s.vz = 0; s.sig = 1; s.dist = 0; s.ev.push( 'dock' ); return true; }

// orbit and distance of the follow shot (the look-around stick, the mouse, the wheel)
export function orbit( s, dAng, dElev, kDist = 1 ) {

	s.ang = wrap( s.ang + dAng ); s.elev = clamp( s.elev + dElev, F_ELEV[ 0 ], F_ELEV[ 1 ] ); s.fd = clamp( s.fd * kDist, F_DIST[ 0 ], F_DIST[ 1 ] );

}

// inp: { fwd, right, up: -1..1, yaw, pitch: radians this step (left and up positive), boost, zoom: a factor on the field of view }
// env: { car, ground( x, z, yRef ) -> y, ray( ox, oy, oz, dx, dy, dz, far ) -> distance | null }
export function step( s, dt, inp, env ) {

	const car = env.car;
	if ( s.mode === 'dock' ) { s.batt = Math.min( 1, s.batt + dt / CHARGE_SECS ); s.x = car.x; s.y = car.y + 1.4; s.z = car.z; s.speed = 0; s.alt = 0; s.dist = 0; s.sig = 1; return s; }
	const px = s.x, py = s.y, pz = s.z;
	const cvx = car.vx || 0, cvz = car.vz || 0, carV = Math.hypot( cvx, cvz );
	let solid = true;

	if ( s.mode === 'pilot' ) {

		s.yaw = wrap( s.yaw + ( inp.yaw || 0 ) );
		s.pitch = clamp( s.pitch + ( inp.pitch || 0 ), PITCH[ 0 ], PITCH[ 1 ] );
		if ( inp.zoom ) s.fov = clamp( s.fov * inp.zoom, FOV[ 0 ], FOV[ 1 ] );
		const fx = Math.sin( s.yaw ), fz = Math.cos( s.yaw ), rx = - fz, rz = fx;
		let f = clamp( inp.fwd || 0, - 1, 1 ), r = clamp( inp.right || 0, - 1, 1 );
		const m = Math.hypot( f, r ); if ( m > 1 ) { f /= m; r /= m; }
		const top = inp.boost ? V_BOOST : V_MAX;
		const tx = ( fx * f + rx * r ) * top, tz = ( fz * f + rz * r ) * top, ty = clamp( inp.up || 0, - 1, 1 ) * V_UP;
		const k = Math.min( 1, dt * 3.2 );
		s.vx += ( tx - s.vx ) * k; s.vz += ( tz - s.vz ) * k; s.vy += ( ty - s.vy ) * Math.min( 1, dt * 4.5 );

	} else if ( s.mode === 'follow' ) {

		// behind the way the car travels (so it trails the car through a corner and a slide shows), the car's own heading at a crawl
		const want = carV > 3 ? Math.atan2( cvx, cvz ) : car.yaw;
		s.head = wrap( s.head + wrap( want - s.head ) * Math.min( 1, dt * 1.6 ) );
		const a = s.head + s.ang, c = Math.cos( s.elev );
		const tx = car.x - Math.sin( a ) * c * s.fd, ty = car.y + 0.8 + Math.sin( s.elev ) * s.fd, tz = car.z - Math.cos( a ) * c * s.fd;
		let wx = ( tx - s.x ) * 2.4 + cvx, wy = ( ty - s.y ) * 2.4 + ( car.vy || 0 ) * 0.5, wz = ( tz - s.z ) * 2.4 + cvz;
		const w = Math.hypot( wx, wy, wz ); if ( w > V_FOLLOW ) { wx *= V_FOLLOW / w; wy *= V_FOLLOW / w; wz *= V_FOLLOW / w; }
		const k = Math.min( 1, dt * 5 );
		s.vx += ( wx - s.vx ) * k; s.vy += ( wy - s.vy ) * k; s.vz += ( wz - s.vz ) * k;

	} else {

		// home: straight to the car's roof, through anything (nobody is looking through it any more)
		solid = false; s.homeT += dt;
		const dx = car.x - s.x, dy = car.y + 1.4 - s.y, dz = car.z - s.z, d = Math.hypot( dx, dy, dz );
		const v = Math.max( V_HOME, carV + 15 );
		if ( d < Math.max( 2.5, v * dt * 1.5 ) || s.homeT > 8 ) { dock( s ); return s; }
		s.vx = dx / d * v; s.vy = dy / d * v; s.vz = dz / d * v;

	}

	let nx = s.x + s.vx * dt, ny = s.y + s.vy * dt, nz = s.z + s.vz * dt;
	// walls, roofs, bridges: it stops short of what it would fly into
	if ( solid && env.ray ) {

		const mx = nx - px, my = ny - py, mz = nz - pz, m = Math.hypot( mx, my, mz );
		if ( m > 1e-4 ) {

			const hit = env.ray( px, py, pz, mx / m, my / m, mz / m, m + 0.7 );
			if ( hit !== null && hit < m + 0.7 ) {

				const go = Math.max( 0, hit - 0.7 );
				nx = px + mx / m * go; ny = py + my / m * go; nz = pz + mz / m * go;
				const hard = Math.hypot( s.vx, s.vy, s.vz );
				if ( s.mode === 'follow' ) { s.vx *= 0.2; s.vz *= 0.2; s.vy = Math.max( s.vy, 4 ); ny += 4 * dt; } // over it, not through it
				else { s.vx = s.vy = s.vz = 0; }
				if ( hard > 4 && s.bump <= 0 ) { s.bump = 0.5; s.ev.push( 'bump' ); }

			}

		}

	}

	// the ground under it and the ceiling over that
	const g = env.ground( nx, nz, ny + 2 );
	if ( ny < g + FLOOR ) { ny = g + FLOOR; if ( s.vy < 0 ) s.vy = 0; }
	if ( solid && ny > g + CEIL ) { ny = g + CEIL; if ( s.vy > 0 ) s.vy = 0; }

	// the range: by hand it cannot be flown past it; after the car it can fall behind, and then the picture goes
	let dx = nx - car.x, dy = ny - car.y, dz = nz - car.z, d = Math.hypot( dx, dy, dz );
	if ( s.mode === 'pilot' && d > RANGE ) {

		const k = RANGE / d; nx = car.x + dx * k; ny = Math.max( g + FLOOR, car.y + dy * k ); nz = car.z + dz * k;
		const ux = dx / d, uy = dy / d, uz = dz / d, vn = s.vx * ux + s.vy * uy + s.vz * uz;
		if ( vn > 0 ) { s.vx -= ux * vn; s.vy -= uy * vn; s.vz -= uz * vn; }
		d = RANGE;

	}

	s.x = nx; s.y = ny; s.z = nz;
	s.dist = d; s.alt = ny - g; s.speed = Math.hypot( s.vx, s.vy, s.vz );
	s.sig = clamp( 1 - d / RANGE, 0, 1 );
	s.bump = Math.max( 0, s.bump - dt );
	if ( s.mode === 'home' ) return s;

	const weak = d > RANGE * WEAK;
	if ( weak && ! s.weak ) s.ev.push( 'weak' );
	s.weak = weak;
	if ( s.mode === 'follow' ) {

		s.lostT = d > RANGE ? s.lostT + dt : 0;
		if ( s.lostT > 1.5 ) { recall( s, 'sig' ); return s; }
		// what it looks at: the car, a touch ahead of it at speed
		const k = Math.min( 1, dt * 8 );
		s.lx += ( car.x + cvx * 0.12 - s.lx ) * k; s.ly += ( car.y + 0.7 - s.ly ) * k; s.lz += ( car.z + cvz * 0.12 - s.lz ) * k;
		if ( inp.zoom ) s.fd = clamp( s.fd * inp.zoom, F_DIST[ 0 ], F_DIST[ 1 ] );

	}

	// the battery: a hover is 1, flat out by hand half as much again, climbing and chasing a fast car more
	const load = 1 + 0.5 * Math.min( 2.4, ( s.speed / V_MAX ) ** 2 ) + ( s.vy > 0 ? 0.4 * s.vy / V_UP : 0 );
	s.batt = Math.max( 0, s.batt - dt / BATT_SECS * load );
	if ( s.batt < BATT_LOW && ! s.low ) { s.low = true; s.ev.push( 'low' ); }
	if ( s.batt <= 0 ) recall( s, 'batt' );
	return s;

}

// where the camera looks: [ dx, dy, dz ] of unit length
export function aim( s, out = [ 0, 0, 1 ] ) {

	if ( s.mode === 'follow' ) {

		const dx = s.lx - s.x, dy = s.ly - s.y, dz = s.lz - s.z, d = Math.hypot( dx, dy, dz ) || 1;
		out[ 0 ] = dx / d; out[ 1 ] = dy / d; out[ 2 ] = dz / d;

	} else { const c = Math.cos( s.pitch ); out[ 0 ] = Math.sin( s.yaw ) * c; out[ 1 ] = Math.sin( s.pitch ); out[ 2 ] = Math.cos( s.yaw ) * c; }

	return out;

}

// Is the landmark in the picture: in front, inside the middle three quarters of the frame, big enough to be the subject and
// not so near that only a wall of it shows. ty: the height of the point the picture is judged by (ground + T.h).
export function inFrame( cam, T, ty ) {

	const [ fx, fy, fz ] = cam.dir;
	const vx = T.x - cam.x, vy = ty - cam.y, vz = T.z - cam.z, dist = Math.hypot( vx, vy, vz );
	if ( dist > ( T.far || 480 ) || dist < T.r * 0.9 ) return false;
	const depth = vx * fx + vy * fy + vz * fz;
	if ( depth < 5 ) return false;
	// the camera's right and up (no roll)
	const h = Math.hypot( fx, fz ) || 1e-6, rx = - fz / h, rz = fx / h;
	const ux = - fy * fx / h, uy = h, uz = - fy * fz / h;
	const tv = Math.tan( cam.fov * Math.PI / 360 ), th = tv * cam.aspect;
	const sx = ( vx * rx + vz * rz ) / ( depth * th ), sy = ( vx * ux + vy * uy + vz * uz ) / ( depth * tv );
	if ( Math.abs( sx ) > 0.75 || Math.abs( sy ) > 0.75 ) return false;
	const size = Math.max( T.r, T.h * 0.5 ) / ( depth * tv );
	return size >= 0.09;

}
