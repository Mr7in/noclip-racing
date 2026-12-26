import * as THREE from 'three';

// The car's state, the cars' factory data, the driver aids and the collision with buildings, trees and walls.
// What moves the car is drive.js (the driving model: tyres, driveline and steering) on the Jolt body of jolt-vehicle.js.
// Local frame: +Z forward, +Y up, +X left. Origin = centre of mass.
const V3 = THREE.Vector3;
export const IDLE = 850; // engine idle, rpm

// three real cars (factory data; curve = full-load torque in Nm against rpm, turbo curves at full boost):
//   rally   - Subaru Impreza 22B STi (1998): EJ22G 2.2 flat-4 turbo, 280 PS @ 6000, 363 Nm @ 3200, 1270 kg, AWD (DCCD centre diff, ~36:64 front:rear),
//             5MT, wheelbase 2520 mm, track 1480/1500 mm, 0-100 km/h ~4.7 s
//   touring - Volvo 850 T-5R estate (1995): B5234T5 2.3 five-cylinder turbo, 240 PS @ 5600, 330 Nm @ 2100 (overboost),
//             1451 kg, FWD, 5MT, wheelbase 2664 mm, track 1470/1460 mm, 0-100 km/h 6.9 s
//   coupe   - BMW M3 E30 (1986): S14 2.3 four, 195 PS @ 6750, 230 Nm @ 4750, 1200 kg, RWD with limited-slip, Getrag 265
//             dog-leg 5MT, wheelbase 2565 mm, track 1412/1424 mm, 0-100 km/h 6.7 s, 7250 rpm redline
//   sierra  - Ford Sierra RS500 Cosworth (1987): YB 2.0 four turbo, 224 PS @ 6000, 278 Nm @ 4500, 1220 kg, RWD with
//             viscous limited-slip, Borg-Warner T5 5MT, wheelbase 2609 mm, track 1450/1470 mm, 0-100 km/h 6.2 s
//   porsche - Porsche 911 Turbo (930, 1975): 3.0 flat-six turbo, 260 PS @ 5500, 343 Nm @ 4000, 1140 kg, rear engine,
//             RWD, 4-speed 930/30, wheelbase 2272 mm, track 1432/1501 mm, 0-100 km/h 5.5 s
//   evo     - Mitsubishi Lancer Evolution VI Tommi Makinen Edition (1999/2000): 4G63T 2.0 four turbo, 280 PS @ 6500,
//             373 Nm @ 3000, 1360 kg (GSR), AWD (viscous centre diff 50:50, AYC rear), 5MT 2.785/1.950/1.407/1.031/0.761,
//             final 4.529, wheelbase 2510 mm, track 1495/1490 mm (TME, lowered), 225/45 R17, 0-100 km/h 4.4..5.0 s
//   zx      - Nissan 300ZX / Fairlady Z Twin Turbo (Z32, 1989): VG30DETT 3.0 V6 twin turbo, 280 PS @ 6400, 388 Nm @ 3600,
//             RWD with viscous LSD, 5MT RS5R30A 3.214/1.925/1.302/1.000/0.752, R230 final 3.692, 2-seater (the model):
//             wheelbase 2450 mm, ~1510 kg, track 1495/1535 mm, 225/50 R16 (245/45 rear), 0-60 mph 5.0..5.5 s
// axle = distance of the front / rear axle from the centre of mass (front-heavy cars sit closer to the front axle)
export const CAR_SPECS = [
	{ id: 'rally', name: 'Subaru Impreza 22B', drive: 'awd', split: 0.36, mass: 1270, axle: [ 1.06, - 1.46 ], track: 0.753, r: 0.3, turbo: true, redline: 7900, limit: 8100, final: 4.444, gears: [ 3.083, 2.062, 1.545, 1.151, 0.825 ],
		curve: [ [ 800, 140 ], [ 2000, 230 ], [ 2800, 330 ], [ 3200, 363 ], [ 4500, 360 ], [ 6000, 328 ], [ 7000, 285 ], [ 8100, 215 ] ], hp: 280, grip: 1.04, lsd: 0.5, cda: 0.4, arb: [ 15000, 17000 ], arc: { aGrip: 17, aDrift: 11.5, b0: 20, b1: 14, power: 1.2, powerDrift: 0 } },
	{ id: 'touring', name: 'Volvo 850 T-5R', drive: 'fwd', split: 1, mass: 1451, axle: [ 1.02, - 1.64 ], track: 0.735, r: 0.299, turbo: true, redline: 6500, limit: 6700, final: 4.0, gears: [ 3.07, 1.77, 1.19, 0.87, 0.7 ],
		curve: [ [ 800, 160 ], [ 1500, 250 ], [ 2100, 330 ], [ 4000, 330 ], [ 5000, 320 ], [ 5600, 307 ], [ 6200, 275 ], [ 6700, 235 ] ], hp: 240, grip: 0.98, lsd: 0, cda: 0.43, arb: [ 16000, 20000 ], arc: { aGrip: 16.2, aDrift: 10.5, b0: 19, b1: 13, power: 1.32, powerDrift: 0 } },
	{ id: 'coupe', name: 'BMW M3 E30', drive: 'rwd', split: 0, mass: 1200, axle: [ 1.26, - 1.31 ], track: 0.718, r: 0.303, turbo: false, redline: 7250, limit: 7400, final: 3.25, gears: [ 3.72, 2.4, 1.77, 1.26, 1.0 ],
		curve: [ [ 800, 130 ], [ 2500, 185 ], [ 3500, 205 ], [ 4750, 230 ], [ 6000, 218 ], [ 6750, 202 ], [ 7400, 175 ] ], hp: 195, grip: 1.0, lsd: 0.25, cda: 0.38, arb: [ 14000, 17000 ], arc: { aGrip: 16.6, aDrift: 10.5, b0: 25, b1: 20, power: 1.42, powerDrift: 1 } },
	{ id: 'sierra', name: 'Ford Sierra RS500', drive: 'rwd', split: 0, mass: 1220, axle: [ 1.17, - 1.44 ], track: 0.73, r: 0.302, turbo: true, redline: 6500, limit: 6800, final: 3.64, gears: [ 2.95, 1.94, 1.34, 1.0, 0.8 ],
		curve: [ [ 800, 120 ], [ 2000, 170 ], [ 3000, 240 ], [ 4500, 278 ], [ 5500, 270 ], [ 6000, 262 ], [ 6800, 220 ] ], hp: 224, grip: 0.99, lsd: 0.4, cda: 0.4, arb: [ 14000, 19000 ], arc: { aGrip: 16.4, aDrift: 10.5, b0: 24, b1: 19, power: 1.4, powerDrift: 1 } },
	{ id: 'porsche', slide: { keep: 0.45, power: 1.3, ask: 1, spin: 0.75, front: 0 }, name: 'Porsche 911 Turbo', drive: 'rwd', split: 0, mass: 1140, axle: [ 1.41, - 0.86 ], track: 0.72, r: 0.317, turbo: true, redline: 6800, limit: 7000, final: 4.222, gears: [ 2.25, 1.304, 0.893, 0.656 ],
		curve: [ [ 800, 130 ], [ 2500, 200 ], [ 3200, 290 ], [ 4000, 343 ], [ 5000, 335 ], [ 5500, 332 ], [ 6200, 300 ], [ 7000, 255 ] ], hp: 260, grip: 1.03, lsd: 0.3, cda: 0.39, arb: [ 20000, 12000 ], arc: { aGrip: 17, aDrift: 10.5, b0: 25, b1: 20, power: 1.8, powerDrift: 1 } },
	{ id: 'evo', name: 'Lancer Evo VI TME', drive: 'awd', split: 0.42, mass: 1360, axle: [ 1.03, - 1.48 ], track: 0.75, r: 0.317, turbo: true, redline: 7000, limit: 7500, final: 4.529, gears: [ 2.785, 1.95, 1.407, 1.031, 0.761 ],
		curve: [ [ 800, 140 ], [ 2000, 245 ], [ 2600, 340 ], [ 3000, 373 ], [ 4500, 365 ], [ 5500, 340 ], [ 6500, 303 ], [ 7000, 278 ], [ 7500, 235 ] ], hp: 280, grip: 1.05, lsd: 0.5, cda: 0.41, arb: [ 15000, 18500 ], arc: { aGrip: 17, aDrift: 11.5, b0: 20, b1: 14, power: 1.5, powerDrift: 0 } },
	{ id: 'zx', name: 'Nissan 300ZX Twin Turbo', drive: 'rwd', split: 0, mass: 1510, axle: [ 1.08, - 1.37 ], track: 0.757, r: 0.316, turbo: true, redline: 7000, limit: 7200, final: 3.692, gears: [ 3.214, 1.925, 1.302, 1.0, 0.752 ],
		curve: [ [ 800, 150 ], [ 2000, 270 ], [ 3000, 365 ], [ 3600, 388 ], [ 4500, 380 ], [ 5500, 352 ], [ 6400, 308 ], [ 7200, 250 ] ], hp: 280, grip: 1.0, lsd: 0.35, cda: 0.4, arb: [ 18000, 15000 ], arc: { aGrip: 16.6, aDrift: 10.5, b0: 25, b1: 20, power: 1.45, powerDrift: 1 } },
	// unlocked with Tallinn badges (src/badges.js): 25, 50, 75 and 100 found. Liveries as the models came, no repaint.
	// Toyota Celica GT-Four ST185, Carlos Sainz's 1992 Castrol WRC car: 2.0 turbo 3S-GTE on a 38 mm restrictor
	{ id: 'celica', name: 'Toyota Celica GT-Four WRC', drive: 'awd', split: 0.5, mass: 1240, axle: [ 1.06, - 1.465 ], track: 0.75, r: 0.31, turbo: true, redline: 7000, limit: 7300, final: 4.285, gears: [ 3.166, 1.904, 1.392, 1.064, 0.82 ],
		curve: [ [ 800, 150 ], [ 2000, 260 ], [ 2800, 370 ], [ 4000, 400 ], [ 5000, 380 ], [ 6000, 345 ], [ 6800, 300 ], [ 7300, 255 ] ], hp: 299, grip: 1.07, lsd: 0.55, cda: 0.42, arb: [ 15000, 17500 ], arc: { aGrip: 17.4, aDrift: 12, b0: 20, b1: 14, power: 1.5, powerDrift: 0 } },
	// Skyline GT-R R34 in Bayside Blue: RB26DETT twin turbo, ATTESA E-TS (rear-biased AWD), Getrag six-speed
	{ id: 'r34', name: 'Nissan Skyline GT-R R34', drive: 'awd', split: 0.3, mass: 1560, axle: [ 1.2, - 1.465 ], track: 0.78, r: 0.33, turbo: true, redline: 8000, limit: 8200, final: 3.545, gears: [ 3.827, 2.36, 1.685, 1.312, 1.0, 0.793 ],
		curve: [ [ 800, 150 ], [ 2000, 250 ], [ 3000, 360 ], [ 4400, 420 ], [ 5500, 410 ], [ 6500, 380 ], [ 7500, 330 ], [ 8200, 280 ] ], hp: 330, grip: 1.06, lsd: 0.5, cda: 0.41, arb: [ 17000, 17000 ], arc: { aGrip: 17.2, aDrift: 11.5, b0: 20, b1: 14, power: 1.5, powerDrift: 0 } },
	// Toyota GR Yaris Rally1 (2023 WRC): 1.6 turbo plus the 100 kW hybrid boost, five-speed sequential
	{ id: 'gryaris', name: 'Toyota GR Yaris Rally1', drive: 'awd', split: 0.42, mass: 1260, axle: [ 1.08, - 1.46 ], track: 0.8, r: 0.33, turbo: true, redline: 8000, limit: 8500, final: 4.6, gears: [ 2.8, 2.0, 1.55, 1.25, 1.03 ],
		curve: [ [ 800, 200 ], [ 2000, 380 ], [ 3000, 520 ], [ 4500, 560 ], [ 5500, 540 ], [ 6500, 500 ], [ 7500, 440 ], [ 8500, 360 ] ], hp: 500, grip: 1.08, lsd: 0.5, cda: 0.46, arb: [ 15000, 18500 ], arc: { aGrip: 17, aDrift: 11.5, b0: 20, b1: 14, power: 1.25, powerDrift: 0 } },
	// Liberty Walk F40: 2.9 twin-turbo V8 F120A, rear drive, five-speed (shorter final drive than the factory 2.7)
	{ id: 'f40', slide: { keep: 0.6, power: 0.8, ask: 0.6, front: 0.05 }, name: 'Ferrari F40 LB-Works', drive: 'rwd', split: 0, mass: 1250, axle: [ 1.42, - 1.03 ], track: 0.8, r: 0.33, turbo: true, redline: 7750, limit: 8000, final: 3.4, gears: [ 2.769, 1.722, 1.227, 0.963, 0.794 ],
		curve: [ [ 800, 180 ], [ 2000, 300 ], [ 3000, 450 ], [ 4000, 577 ], [ 5500, 560 ], [ 6500, 520 ], [ 7250, 470 ], [ 8000, 400 ] ], hp: 478, grip: 1.12, lsd: 0.4, cda: 0.36, arb: [ 22000, 13000 ], arc: { aGrip: 17.4, aDrift: 10.5, b0: 25, b1: 20, power: 1.3, powerDrift: 1 } },
	// ---- opened with XP levels (src/badges.js XP_UNLOCKS). Factory figures; game power and grip as the other cars ----
	// VW Golf GTI 16V (Mk2, 1992): 1.8 16V KR, 136 hp, close-ratio five-speed
	{ id: 'golf2', name: 'VW Golf GTI 16V Mk2', drive: 'fwd', split: 1, mass: 960, axle: [ 0.94, - 1.535 ], track: 0.714, r: 0.29, turbo: false, redline: 7000, limit: 7200, final: 3.67, gears: [ 3.45, 2.12, 1.44, 1.13, 0.91 ],
		curve: [ [ 800, 110 ], [ 2500, 145 ], [ 3500, 155 ], [ 4600, 168 ], [ 5500, 163 ], [ 6300, 152 ], [ 7200, 125 ] ], hp: 136, grip: 0.97, lsd: 0, cda: 0.39, arb: [ 15000, 18000 ], arc: { aGrip: 16, aDrift: 10.5, b0: 19, b1: 13, power: 1.3, powerDrift: 0 } },
	// BMW M3 E36 (1993): S50B30 3.0 straight six, 286 hp
	{ id: 'm3e36', name: 'BMW M3 E36', drive: 'rwd', split: 0, mass: 1460, axle: [ 1.355, - 1.355 ], track: 0.714, r: 0.312, turbo: false, redline: 7000, limit: 7280, final: 3.15, gears: [ 4.2, 2.49, 1.66, 1.24, 1.0 ],
		curve: [ [ 800, 210 ], [ 2500, 280 ], [ 3600, 320 ], [ 4500, 316 ], [ 5500, 300 ], [ 6200, 292 ], [ 7280, 250 ] ], hp: 286, grip: 1.01, lsd: 0.25, cda: 0.37, arb: [ 16000, 17000 ], arc: { aGrip: 16.8, aDrift: 10.5, b0: 25, b1: 20, power: 1.4, powerDrift: 1 } },
	// Mercedes-Benz 190E 2.5-16 Evolution II (1990): Cosworth-headed 2.5 16V, 235 hp, dog-leg Getrag five-speed
	{ id: 'evo190', name: 'Mercedes 190E 2.5-16 Evo II', drive: 'rwd', split: 0, mass: 1340, axle: [ 1.28, - 1.385 ], track: 0.723, r: 0.318, turbo: false, redline: 7700, limit: 7800, final: 3.27, gears: [ 3.86, 2.18, 1.38, 1.0, 0.8 ],
		curve: [ [ 800, 150 ], [ 2500, 200 ], [ 4000, 232 ], [ 5000, 245 ], [ 6000, 240 ], [ 7200, 229 ], [ 7800, 205 ] ], hp: 235, grip: 1.0, lsd: 0.4, cda: 0.36, arb: [ 15000, 17500 ], arc: { aGrip: 16.6, aDrift: 10.5, b0: 25, b1: 20, power: 1.42, powerDrift: 1 } },
	// Audi RS2 Avant (1995): 2.2 20V five-cylinder turbo built with Porsche, 315 hp, Torsen quattro, six-speed
	// ---- Polt's courier car (Martin, 14 Dec 2026; opens at the courier level Polt Pro, badges.js POLT_CARS) ----
	// VW Golf R32 (Mk4, 2002..2004): 3.2 VR6 24v, 241 PS @ 6250, 320 Nm @ 2800..3200, 1477 kg, Haldex four-wheel drive (front
	// driven, the rear comes in on slip), 6MT 02M 3.36 / 2.09 / 1.47 / 1.10 and the two top gears on the longer final (as
	// ratios on the 4.24 final: 0.87, 0.71), wheelbase 2517 mm, track 1513 / 1494 mm, 225/40 R18, 0-100 km/h 6.6 s, 247 km/h
	{ id: 'golf4', name: 'VW Golf R32 Mk4', drive: 'awd', split: 0.62, mass: 1477, axle: [ 1.007, - 1.51 ], track: 0.75, r: 0.318, turbo: false, redline: 6500, limit: 6800, final: 4.24, gears: [ 3.36, 2.09, 1.47, 1.1, 0.87, 0.71 ],
		curve: [ [ 800, 215 ], [ 2000, 290 ], [ 2800, 320 ], [ 3200, 320 ], [ 4500, 308 ], [ 5500, 292 ], [ 6250, 270 ], [ 6800, 236 ] ], hp: 241, grip: 1.0, lsd: 0.2, cda: 0.42, arb: [ 16000, 18000 ], arc: { aGrip: 16.5, aDrift: 11, b0: 20, b1: 14, power: 1.3, powerDrift: 0 } },
	{ id: 'rs2', name: 'Audi RS2 Avant', drive: 'awd', split: 0.42, mass: 1510, axle: [ 1.07, - 1.53 ], track: 0.725, r: 0.31, turbo: true, redline: 6800, limit: 7000, final: 4.11, gears: [ 3.5, 2.11, 1.43, 1.03, 0.84, 0.68 ],
		curve: [ [ 800, 160 ], [ 2000, 300 ], [ 3000, 410 ], [ 4500, 405 ], [ 5500, 385 ], [ 6500, 340 ], [ 7000, 300 ] ], hp: 315, grip: 1.03, lsd: 0.45, cda: 0.42, arb: [ 16000, 17000 ], arc: { aGrip: 16.8, aDrift: 11.5, b0: 20, b1: 14, power: 1.35, powerDrift: 0 } },
	// BMW M5 E39 (2003): S62 4.9 V8, 400 hp, six-speed
	{ id: 'm5e39', name: 'BMW M5 E39', drive: 'rwd', split: 0, mass: 1795, axle: [ 1.39, - 1.44 ], track: 0.76, r: 0.325, turbo: false, redline: 7000, limit: 7200, final: 3.15, gears: [ 4.23, 2.53, 1.67, 1.23, 1.0, 0.83 ],
		curve: [ [ 800, 300 ], [ 2500, 430 ], [ 3800, 500 ], [ 5000, 480 ], [ 6000, 460 ], [ 6600, 432 ], [ 7200, 380 ] ], hp: 400, grip: 1.02, lsd: 0.25, cda: 0.42, arb: [ 18000, 18000 ], arc: { aGrip: 16.8, aDrift: 10.5, b0: 25, b1: 20, power: 2.0, powerDrift: 1 } },
	// Toyota Supra RZ (A80, 1998): 2JZ-GTE 3.0 twin turbo, 326 hp (JDM figure 280), Getrag six-speed
	{ id: 'supra', name: 'Toyota Supra MK4 Turbo', drive: 'rwd', split: 0, mass: 1570, axle: [ 1.2, - 1.35 ], track: 0.76, r: 0.32, turbo: true, redline: 6800, limit: 7000, final: 3.27, gears: [ 3.83, 2.36, 1.69, 1.31, 1.0, 0.79 ],
		curve: [ [ 800, 200 ], [ 2000, 330 ], [ 3000, 420 ], [ 4000, 441 ], [ 5000, 430 ], [ 5600, 410 ], [ 6400, 360 ], [ 7000, 310 ] ], hp: 326, grip: 1.02, lsd: 0.35, cda: 0.38, arb: [ 18000, 16000 ], arc: { aGrip: 16.8, aDrift: 10.5, b0: 25, b1: 20, power: 1.75, powerDrift: 1 } },
	// Lancia Delta HF Integrale Group A (Martini, 1992): 2.0 turbo on a restrictor, about 295 hp, five-speed (road-car weight)
	{ id: 'delta', name: 'Lancia Delta HF Integrale', drive: 'awd', split: 0.42, mass: 1360, axle: [ 1.0, - 1.48 ], track: 0.75, r: 0.315, turbo: true, redline: 7000, limit: 7400, final: 4.4, gears: [ 2.9, 2.05, 1.55, 1.2, 0.98 ],
		curve: [ [ 800, 150 ], [ 2000, 300 ], [ 3000, 400 ], [ 4000, 420 ], [ 5000, 400 ], [ 6000, 360 ], [ 7000, 300 ], [ 7400, 260 ] ], hp: 295, grip: 1.06, lsd: 0.55, cda: 0.42, arb: [ 15000, 17000 ], arc: { aGrip: 17.2, aDrift: 12, b0: 20, b1: 14, power: 1.45, powerDrift: 0 } },
	// Audi Sport Quattro S1 E2 (1986 Group B): 2.1 five-cylinder turbo, about 470 hp, wings and all
	{ id: 'quattro', name: 'Audi Sport Quattro S1 E2', drive: 'awd', split: 0.36, mass: 1090, axle: [ 1.11, - 1.114 ], track: 0.75, r: 0.318, turbo: true, redline: 8000, limit: 8500, final: 4.6, gears: [ 3.0, 2.1, 1.6, 1.25, 1.0 ],
		curve: [ [ 800, 180 ], [ 2500, 330 ], [ 4000, 450 ], [ 5000, 480 ], [ 6500, 470 ], [ 7500, 430 ], [ 8500, 360 ] ], hp: 470, grip: 1.0, lsd: 0.45, cda: 0.46, arb: [ 15000, 17000 ], arc: { aGrip: 17.2, aDrift: 12, b0: 20, b1: 14, power: 1.3, powerDrift: 0 } },
	// Peugeot 205 T16 Pikes Peak (1988, Vatanen's car): 1.9 turbo, mid engine, about 600 hp
	{ id: 'pikes', name: 'Peugeot 205 T16 Pikes Peak', drive: 'awd', split: 0.35, mass: 1000, axle: [ 1.4, - 1.14 ], track: 0.75, r: 0.319, turbo: true, redline: 7500, limit: 8000, final: 4.4, gears: [ 2.8, 1.9, 1.45, 1.15, 0.95 ],
		curve: [ [ 800, 200 ], [ 2500, 400 ], [ 4000, 580 ], [ 5000, 600 ], [ 6000, 580 ], [ 7000, 520 ], [ 8000, 430 ] ], hp: 600, grip: 1.1, lsd: 0.6, cda: 0.5, arb: [ 17000, 15000 ], arc: { aGrip: 17.4, aDrift: 12, b0: 20, b1: 14, power: 1.05, powerDrift: 0 } },
	// Plymouth Hemi 'Cuda (1971): 426 Hemi, 7.0 l cross-plane V8 with hemispherical chambers, two Carter AFB four-barrels,
	// 425 hp gross at 5000, 490 lb-ft (664 Nm) at 4000. A833 four-speed (2.44 / 1.77 / 1.34 / 1.00), Dana 60 axle with
	// Sure-Grip on 3.54, F60-15 Polyglas tyres, 1720 kg with the driver, ~57 % on the nose. 0-100 about 5.8 s.
	// `wheelie`: on full throttle off the line the nose lifts (drive.js), as the drag-strip Hemi cars did.
	{ id: 'cuda', name: 'Plymouth Hemi ’Cuda', drive: 'rwd', split: 0, mass: 1720, axle: [ 1.18, - 1.563 ], track: 0.766, r: 0.357, turbo: false, redline: 6000, limit: 6300, final: 3.54, gears: [ 2.44, 1.77, 1.34, 1.0 ],
		curve: [ [ 800, 430 ], [ 2000, 580 ], [ 3000, 640 ], [ 4000, 664 ], [ 5000, 605 ], [ 5600, 545 ], [ 6300, 460 ] ], hp: 425, grip: 0.88, lsd: 0.5, cda: 0.52, arb: [ 15000, 7000 ], wheelie: 1, arc: { aGrip: 16.2, aDrift: 10.5, b0: 25, b1: 20, power: 1.3, powerDrift: 1 } },
	// ---- the two towns' cars (Martin, 20 Dec 2026; badges.js TOWNS) ----
	// Opel Omega 3000 24V (A, 1990): C30SE 3.0 24v straight six, 204 PS @ 6000, 270 Nm @ 3600, 1480 kg, rear drive with a 45 %
	// limited slip, 5MT, wheelbase 2730 mm, track 1450 / 1468 mm, 0-100 km/h 7.6 s, 240 km/h. Ratios set to the road speeds.
	{ id: 'omega', name: 'Opel Omega 3000', drive: 'rwd', split: 0, mass: 1480, axle: [ 1.24, - 1.49 ], track: 0.735, r: 0.301, turbo: false, redline: 6500, limit: 6700, final: 3.7, gears: [ 4.04, 2.26, 1.45, 1.0, 0.81 ],
		curve: [ [ 800, 170 ], [ 2000, 232 ], [ 3000, 260 ], [ 3600, 270 ], [ 4500, 266 ], [ 5300, 254 ], [ 6000, 239 ], [ 6700, 205 ] ], hp: 204, grip: 0.97, lsd: 0.35, cda: 0.33, arb: [ 15000, 15000 ], arc: { aGrip: 16.2, aDrift: 10.5, b0: 24, b1: 19, power: 1.4, powerDrift: 1 } },
	// Saab 900 Turbo 16S by RBM Performance (1989, three doors; the car Martin linked, 20 Dec 2026: saab-heritage.fr): B202L 2.0 16v with a
	// GT28RS at 1.6 bar on Trionic 5, 401 PS @ 6006 and 490 Nm @ 5007 on E85 (370 Nm from 3010), 6900 rpm, strengthened 5MT with a limited
	// slip, 25 mm lower, six-pot front brakes, 205/50 ZR16, over 270 km/h. Wheelbase 2517 mm; about 1300 kg (not published). Ratios set to the road speeds.
	{ id: 'saab900', name: 'Saab 900 Turbo 16S', drive: 'fwd', split: 1, mass: 1300, axle: [ 1.01, - 1.507 ], track: 0.75, r: 0.308, turbo: true, redline: 6900, limit: 7000, final: 3.6, gears: [ 3.3, 1.95, 1.35, 1.02, 0.8 ],
		curve: [ [ 800, 130 ], [ 1800, 205 ], [ 2500, 300 ], [ 3010, 370 ], [ 4000, 452 ], [ 5007, 490 ], [ 6006, 469 ], [ 6500, 415 ], [ 7000, 350 ] ], hp: 401, grip: 1.0, lsd: 0.4, cda: 0.4, arb: [ 15000, 19000 ], arc: { aGrip: 16.5, aDrift: 10.5, b0: 21, b1: 15, power: 1.0, powerDrift: 0 } },
	// ---- the daily streak's cars (src/streak.js, 26 Dec 2026) ----
	// BMW M3 (E46, 2001): S54B32 3.2 straight six, 343 PS @ 7900, 365 Nm @ 4900, 8000 rpm, Getrag six-speed, 3.62 axle with the M variable
	// locking differential, 1570 kg, wheelbase 2731 mm, 0-100 km/h 5.2 s, 250 km/h (limited)
	{ id: 'm3e46', name: 'BMW M3 E46', drive: 'rwd', split: 0, mass: 1570, axle: [ 1.37, - 1.361 ], track: 0.75, r: 0.326, turbo: false, redline: 7900, limit: 8000, final: 3.62, gears: [ 4.23, 2.53, 1.67, 1.23, 1.0, 0.83 ],
		curve: [ [ 800, 220 ], [ 2000, 290 ], [ 3000, 325 ], [ 4000, 350 ], [ 4900, 365 ], [ 6000, 352 ], [ 7000, 333 ], [ 7900, 305 ], [ 8000, 296 ] ], hp: 343, grip: 1.03, lsd: 0.35, cda: 0.38, arb: [ 17000, 17500 ], arc: { aGrip: 16.8, aDrift: 10.5, b0: 25, b1: 20, power: 1.6, powerDrift: 1 } },
	// Lancia Stratos HF, Group 4 rally trim (1976): the Dino 2.4 V6 across the car behind the seats, about 270 PS @ 7800, 890 kg, five gears,
	// wheelbase 2180 mm (the shortest in the game: it turns on the spot), 57 % on the rear wheels. Ratios set to the road speeds (rally gearing, ~230 km/h).
	{ id: 'stratos', slide: { keep: 0.6, power: 0.8, ask: 0.6, spin: 0.6, front: 0.05 }, name: 'Lancia Stratos HF', drive: 'rwd', split: 0, mass: 960, axle: [ 1.24, - 0.94 ], track: 0.754, r: 0.32, turbo: false, redline: 7800, limit: 8000, final: 3.82, gears: [ 3.2, 2.1, 1.55, 1.2, 0.98 ],
		curve: [ [ 900, 130 ], [ 2500, 190 ], [ 4000, 235 ], [ 5500, 262 ], [ 6500, 260 ], [ 7800, 243 ], [ 8000, 232 ] ], hp: 270, grip: 1.0, lsd: 0.35, cda: 0.46, arb: [ 13000, 13000 ], arc: { aGrip: 16.5, aDrift: 10.5, b0: 24, b1: 19, power: 1.4, powerDrift: 1 } },
	// Mazda RX-7 (FD, 1999 Type RS): 13B-REW two-rotor with two turbos in sequence, 280 PS @ 6500, 314 Nm @ 5000, 8000 rpm, five gears,
	// Torsen, 1280 kg at 50 / 50, wheelbase 2425 mm, 0-100 km/h about 5.1 s, 250 km/h
	{ id: 'rx7', name: 'Mazda RX-7 FD', drive: 'rwd', split: 0, mass: 1280, axle: [ 1.2, - 1.225 ], track: 0.725, r: 0.324, turbo: true, redline: 7800, limit: 8000, final: 4.1, gears: [ 3.483, 2.015, 1.391, 1.0, 0.719 ],
		curve: [ [ 900, 140 ], [ 2000, 230 ], [ 3000, 285 ], [ 4000, 300 ], [ 5000, 314 ], [ 6000, 308 ], [ 6500, 302 ], [ 7200, 268 ], [ 8000, 222 ] ], hp: 280, grip: 1.04, lsd: 0.4, cda: 0.35, arb: [ 16000, 15000 ], arc: { aGrip: 17, aDrift: 10.5, b0: 25, b1: 20, power: 1.5, powerDrift: 1 } },
	// A GT3 car of no make (the model is its author's own design): the class's usual figures. A flat-plane V8 of 5.2 l behind the seats, about
	// 550 PS, 1300 kg, six-speed paddle box, slicks and real downforce (`down`), about 285 km/h with the wing
	{ id: 'lmgt3', name: 'GT3 R01', drive: 'rwd', split: 0, mass: 1300, axle: [ 1.32, - 1.205 ], track: 0.78, r: 0.344, turbo: false, redline: 8300, limit: 8500, final: 3.9, gears: [ 2.75, 2.05, 1.62, 1.33, 1.12, 0.96 ],
		curve: [ [ 1000, 300 ], [ 3000, 430 ], [ 4500, 510 ], [ 6000, 545 ], [ 7000, 530 ], [ 7600, 505 ], [ 8300, 455 ], [ 8500, 430 ] ], hp: 550, grip: 1.2, lsd: 0.5, cda: 0.62, shiftT: 0.05, down: [ 4500, 0 ], arb: [ 22000, 16000 ], arc: { aGrip: 19, aDrift: 11, b0: 26, b1: 21, power: 1.2, powerDrift: 1 } },
	// Ford GT40 Mk II (1966): the 427 FE V8, 7.0 l, 485 PS @ 6200, 644 Nm @ 3600, four-speed Kar-Kraft box, 1210 kg, wheelbase 95 in,
	// about 330 km/h on the Mulsanne straight. First, second and third at Le Mans in 1966
	{ id: 'gt40', slide: { keep: 0.6, power: 0.8, ask: 0.6, front: 0.05 }, name: 'Ford GT40 Mk II', drive: 'rwd', split: 0, mass: 1210, axle: [ 1.3, - 1.113 ], track: 0.724, r: 0.357, turbo: false, redline: 6400, limit: 6600, final: 2.77, gears: [ 2.22, 1.43, 1.19, 1.0 ],
		curve: [ [ 800, 420 ], [ 2000, 560 ], [ 3000, 630 ], [ 3600, 644 ], [ 4500, 630 ], [ 5500, 590 ], [ 6200, 549 ], [ 6600, 490 ] ], hp: 485, grip: 1.05, lsd: 0.45, cda: 0.4, arb: [ 20000, 13000 ], arc: { aGrip: 17.4, aDrift: 10.5, b0: 25, b1: 20, power: 1.3, powerDrift: 1 } },
	// The third secret car (Martin, 26 Dec 2026: "hide a Mazda 787B in the city"; no clean model of it exists, so its class mate): a prototype
	// of the 80s, its author's own design, with the 787B's engine: the R26B four-rotor, 700 PS @ 9000, 608 Nm @ 6500, five gears, 830 kg
	{ id: 'groupc', slide: { front: 0.05 }, name: 'Le Mans R26', drive: 'rwd', split: 0, mass: 850, axle: [ 1.45, - 1.25 ], track: 0.827, r: 0.332, turbo: false, redline: 9000, limit: 9300, final: 3.25, gears: [ 2.6, 1.85, 1.42, 1.14, 0.95 ],
		curve: [ [ 1200, 300 ], [ 3000, 430 ], [ 5000, 560 ], [ 6500, 608 ], [ 7500, 595 ], [ 8500, 560 ], [ 9000, 535 ], [ 9300, 490 ] ], hp: 700, grip: 1.3, lsd: 0.5, cda: 0.6, shiftT: 0.08, down: [ 6000, 0 ], arb: [ 18000, 13000 ], arc: { aGrip: 19.5, aDrift: 11, b0: 26, b1: 21, power: 1.1, powerDrift: 1 } },
	// The secret car (Martin, 11 Dec 2026): the 1989 film Batmobile. Underneath it was a stretched Chevrolet Impala chassis
	// with a Chevy small-block V8 (350, about 380 hp with the hot cam the stunt cars ran) and a three-speed automatic
	// (TH400: 2.48 / 1.48 / 1.00) on a 3.08 axle. 6.6 m long, about 1 800 kg (glass-fibre body), 52 % on the nose, Mickey Thompson
	// tyres. Hidden: not in the garage until a player finds it parked on the map (src/secret.js). popRpm: it backfires on
	// every lift from 2 300 rpm (others from 3 600): the bangs out of the tail's nozzle are its sound (Martin, 13 Dec 2026).
	// GMC Vandura G-15 (1983), the second secret car (Martin, 23 Dec 2026). First built as the stock van (165 hp, 0-100 in 10.4 s);
	// Martin, 24 Dec 2026: "peab olema telesarja paugupill". So the television van, not the showroom one: the 350 small-block built
	// up (big four-barrel, hot cam, headers into the side pipes: about 385 hp, 570 Nm), THM350 three-speed 2.52 / 1.52 / 1.00 on a
	// 3.73 axle with a limited slip, 1 900 kg, ~55 % on the nose, wide tyres. It bangs out of the side pipes on every lift (popRpm).
	// Still a tall brick: a lot of frontal area. camBack / camUp: main.js moves the chase views back and up.
	{ id: 'vandura', slide: { keep: 0.5, power: 1, ask: 0.75, spin: 0.6 }, name: 'GMC Vandura (1983)', drive: 'rwd', camBack: 1.6, camUp: 0.5, popRpm: 2600, split: 0, mass: 1900, axle: [ 1.43, - 1.745 ], track: 0.898, r: 0.336, turbo: false, redline: 5800, limit: 6100, final: 3.73, gears: [ 2.52, 1.52, 1.0 ],
		curve: [ [ 800, 420 ], [ 2000, 520 ], [ 3000, 560 ], [ 3800, 570 ], [ 4600, 545 ], [ 5200, 510 ], [ 5800, 455 ], [ 6100, 410 ] ], hp: 385, grip: 0.86, lsd: 0.4, cda: 0.8, arb: [ 12000, 12000 ], wheelie: 0.6, arc: { aGrip: 16.4, aDrift: 10.5, b0: 25, b1: 20, power: 1.3, powerDrift: 1 } },
	{ id: 'batmobile', name: 'Batmobile (1989)', drive: 'rwd', popRpm: 2300, split: 0, mass: 1800, axle: [ 1.865, - 2.02 ], track: 0.895, r: 0.43, turbo: false, redline: 5800, limit: 6100, final: 3.08, gears: [ 2.48, 1.48, 1.0 ],
		curve: [ [ 800, 400 ], [ 2000, 500 ], [ 3000, 545 ], [ 3600, 560 ], [ 4500, 530 ], [ 5200, 480 ], [ 6100, 400 ] ], hp: 380, grip: 0.95, lsd: 0.5, cda: 0.58, arb: [ 16000, 9000 ], arc: { aGrip: 16.4, aDrift: 10.5, b0: 25, b1: 20, power: 1.3, powerDrift: 1 } },
	// Ford Fiesta WRC (M-Sport, 2017 to 2019): 1.6 turbo on a 36 mm restrictor, 380 hp, six-speed sequential.
	// Ott Tänak won his first world championship rallies in one (Sardinia and Germany 2017).
	{ id: 'fiesta', name: 'Ford Fiesta WRC (Tänak)', drive: 'awd', split: 0.42, mass: 1190, axle: [ 1.05, - 1.44 ], track: 0.8, r: 0.318, turbo: true, redline: 8000, limit: 8500, final: 4.6, gears: [ 2.8, 2.05, 1.6, 1.32, 1.12, 0.96 ],
		curve: [ [ 800, 200 ], [ 2000, 350 ], [ 3000, 440 ], [ 4500, 450 ], [ 5500, 440 ], [ 6500, 410 ], [ 7500, 360 ], [ 8500, 300 ] ], hp: 380, grip: 1.08, lsd: 0.55, cda: 0.47, arb: [ 15000, 18500 ], arc: { aGrip: 17.2, aDrift: 11.5, b0: 20, b1: 14, power: 1.25, powerDrift: 0 } },
	// ---- Estonian rally cars (Martin, 13 Dec 2026) ----
	// Škoda Fabia RS Rally2, the car Robert Virves and Jakko Viilo won the 2026 WRC2 title in (Toksport WRT): 1.6 turbo behind
	// a 32 mm restrictor, 214 kW / 289 hp and 430 Nm, five-speed sequential, 1230 kg
	{ id: 'fabia', name: 'Škoda Fabia RS Rally2 (Virves)', drive: 'awd', split: 0.45, mass: 1230, axle: [ 1.06, - 1.41 ], track: 0.77, r: 0.325, turbo: true, redline: 7000, limit: 7500, final: 4.6, gears: [ 2.9, 2.1, 1.62, 1.3, 1.06 ],
		curve: [ [ 800, 160 ], [ 2000, 330 ], [ 3000, 420 ], [ 4000, 430 ], [ 5000, 412 ], [ 6000, 345 ], [ 7000, 280 ], [ 7500, 240 ] ], hp: 289, grip: 1.07, lsd: 0.55, cda: 0.45, arb: [ 15000, 18000 ], arc: { aGrip: 17.2, aDrift: 11.5, b0: 20, b1: 14, power: 1.35, powerDrift: 0 } },
	// Hyundai i20 N Rally1 as Ott Tänak and Martin Järveoja drove it in 2025 (no hybrid any more): 1.6 turbo, about 380 hp
	// and 450 Nm, five-speed sequential, 1180 kg
	{ id: 'i20', name: 'Hyundai i20 N Rally1 (Tänak)', drive: 'awd', split: 0.42, mass: 1180, axle: [ 1.12, - 1.415 ], track: 0.8, r: 0.34, turbo: true, redline: 8000, limit: 8500, final: 4.6, gears: [ 2.8, 2.0, 1.55, 1.25, 1.03 ],
		curve: [ [ 800, 200 ], [ 2000, 350 ], [ 3000, 440 ], [ 4500, 455 ], [ 5500, 450 ], [ 6500, 417 ], [ 7500, 360 ], [ 8500, 290 ] ], hp: 380, grip: 1.08, lsd: 0.5, cda: 0.46, arb: [ 15000, 18500 ], arc: { aGrip: 17, aDrift: 11.5, b0: 20, b1: 14, power: 1.25, powerDrift: 0 } },
	// ---- Marko Asmer's F1 car (Martin, 13 Dec 2026) ----
	// BMW Sauber F1.08 (2008), the car of the season Marko Asmer was the team's test driver: BMW P86/8 2.4 V8, about 750 hp
	// at the 19 000 rpm the rules allowed, about 290 Nm, seven-speed, 605 kg with the driver, rear drive, wheelbase 3 130 mm.
	// The game has no downforce: its share is in `grip` and the arcade figures. cda: wings and open wheels.
	// popRpm 1e9: no afterfire (Martin, 14 Dec 2026: an F1 car throws no flames, and the pops sounded like wind on a microphone).
	// bodyK 0.1: a tenth of the body movement (bodymotion.js): the car is stiff.
	// idle: it idles at 4 000 rpm (the pit-lane idle on Martin's clip). shiftT / clutchT / shiftGap: the seamless box, a change in
	// 25 ms with the ignition cut and no gap (measured on his on-board clip: 26 ms, the revs down by a tenth at 18 500).
	// down: the automatic changes down below 12 000 rpm (the clip's driver keeps it above that through the braking zones).
	{ id: 'f108', name: 'BMW Sauber F1.08 (Asmer)', drive: 'rwd', split: 0, mass: 605, axle: [ 1.72, - 1.41 ], track: 0.72, r: 0.332, turbo: false, redline: 18500, limit: 19000, final: 4.0, gears: [ 4.45, 3.55, 2.95, 2.5, 2.2, 1.98, 1.81 ],
		curve: [ [ 800, 110 ], [ 4000, 170 ], [ 8000, 225 ], [ 12000, 265 ], [ 15000, 288 ], [ 17000, 292 ], [ 18000, 286 ], [ 19000, 268 ] ], hp: 750, grip: 1.3, lsd: 0.6, cda: 0.72, engineI: 0.04, calm: 0.3, idle: 4000, bite: 6500, popRpm: 1e9, bodyK: 0.1, shiftT: 0.025, shiftGap: 0.18, clutchT: [ 0.012, 0.02 ], down: [ 12000, 0 ], arb: [ 16000, 12000 ], arc: { aGrip: 21, aDrift: 12, b0: 27, b1: 21, power: 1.0, powerDrift: 1 } },
	// ---- Tesla Roadster, the Rocket version with all ten thrusters (Martin, 16 Dec 2026; after the real car, 20 Dec 2026) ----
	// What Tesla showed on 15 October 2026 (Moravy to Hagerty, Top Gear, InsideEVs; not the 2017 prototype's three motors): rear
	// drive only, one motor per rear wheel and no differential, over 1 MW and 1 400 Nm through 8.4 : 1, just under 1 700 kg,
	// 0-60 mph in under 1.6 s on the tyres with the fans, under 0.59 s with the thrusters, 210 mph (338 km/h) and over 230 mph
	// (370 km/h) with the thrusters. Four fans at the back suck it to the road: over 2 g in a bend up to 50 mph; the rear wing
	// presses with up to 2 g over 200 mph.
	// The reduction is 7.05 here: the model's tyre is 0.308 m, the real 335/30 R21 is 0.367 m (same pull, same motor speed).
	// Torque flat to 6 820 rpm, then 1 000 kW, gone past 21 000 rpm (338 km/h); only the thrusters take it on to `top` m/s.
	// fans, direct (no clutch): see drive.js. ev: no engine voice and no recording, the motor whine is synthesised (main.js audio.evSet). jets: the
	// thrusters (main.js JETS, drive.js `jets`): F the rear thrust in N with the tank open, hop the jump's take-off speed (m/s).
	{ id: 'roadster', slide: { keep: 0.45, power: 1.4, ask: 1.2, spin: 0.75 }, name: 'Tesla Roadster (SpaceX)', drive: 'rwd', split: 0, mass: 1700, axle: [ 1.37, - 1.48 ], track: 0.785, r: 0.308, turbo: false, redline: 23000, limit: 23500, final: 1.0, gears: [ 7.05 ],
		curve: [ [ 0, 1400 ], [ 6820, 1400 ], [ 8000, 1194 ], [ 10000, 955 ], [ 12500, 764 ], [ 15000, 637 ], [ 17500, 546 ], [ 20000, 477 ], [ 20800, 70 ], [ 23000, 20 ], [ 23500, 0 ] ], hp: 1340, grip: 1.15, lsd: 0.6, cda: 0.32, engineI: 0.03, idle: 500, bite: 150, popRpm: 1e9, ev: true, direct: true,
		fans: { g: 1, v0: 22.4, v1: 55, wing: 2, vw: 89.4, rear: 0.66 }, jets: { F: 52000, hop: 9.9, top: 104 }, arb: [ 18000, 18000 ], arc: { aGrip: 19, aDrift: 12, b0: 22, b1: 16, power: 1.0, powerDrift: 1 } },
	// ---- Hyundai Ioniq 5 N NPX1 (Martin, 19 Dec 2026) ----
	// The Ioniq 5 N with the N Performance Parts of the Tokyo Auto Salon 2024 concept (carbon splitter, skirts, diffuser, wing, hybrid
	// carbon wheels, lowering springs; the drivetrain is the production car's). Hyundai's figures: two motors, 478 kW (650 PS) and
	// 770 Nm with N Grin Boost, 0-100 km/h in 3.4 s, 260 km/h, 84 kWh, 2 200 kg, wheelbase 3 000 mm, 275/35 R21.
	// One reduction (10.65) for both motors together: flat 770 Nm to 5 900 rpm, then 478 kW; 19 400 motor rpm is 260 km/h on
	// the model's 0.38 m tyres. split: the front motor is about 37 % of the power. ev: the motor whine is synthesised.
	{ id: 'ioniq5n', name: 'Hyundai Ioniq 5 N NPX1', drive: 'awd', split: 0.37, mass: 2200, axle: [ 1.54, - 1.46 ], track: 0.847, r: 0.38, turbo: false, redline: 19400, limit: 19500, final: 1.0, gears: [ 10.65 ],
		curve: [ [ 0, 770 ], [ 5900, 770 ], [ 7500, 609 ], [ 10000, 456 ], [ 12500, 365 ], [ 15000, 304 ], [ 17500, 261 ], [ 19500, 234 ] ], hp: 650, grip: 1.2, lsd: 0.5, cda: 0.74, engineI: 0.03, idle: 500, bite: 150, popRpm: 1e9, ev: true,
		arb: [ 20000, 20000 ], arc: { aGrip: 19, aDrift: 12, b0: 22, b1: 16, power: 1.0, powerDrift: 0 } },
	// ---- Hyundai N Vision 74 (Martin, 19 Dec 2026) ----
	// Hyundai's rolling lab of 2022 after the 1974 Pony Coupe concept: two motors on the rear axle (one per wheel, torque
	// vectoring), over 500 kW (680 PS) and over 900 Nm, 62.4 kWh battery fed by an 85 kW hydrogen fuel cell, rear drive,
	// 0-100 km/h in about 4 s, over 250 km/h, 2 472 kg, about 40 : 60 front to rear, wheelbase 2 905 mm.
	// In the game it runs on its battery like the other electric cars (Martin: "add these 2 electric cars"); the fuel cell is not modelled.
	// One reduction (9.2, Hyundai publishes none): flat 900 Nm to 5 300 rpm, then 500 kW; 16 850 motor rpm is 255 km/h on 0.369 m tyres.
	{ id: 'nvision74', slide: { keep: 0.55, power: 1, ask: 0.75, spin: 0.6 }, name: 'Hyundai N Vision 74', drive: 'rwd', split: 0, mass: 2472, axle: [ 1.743, - 1.162 ], track: 0.842, r: 0.369, turbo: false, redline: 16850, limit: 17000, final: 1.0, gears: [ 9.2 ],
		curve: [ [ 0, 900 ], [ 5300, 900 ], [ 6500, 735 ], [ 8000, 597 ], [ 10000, 477 ], [ 12000, 398 ], [ 14000, 341 ], [ 17000, 281 ] ], hp: 680, grip: 1.2, lsd: 0.7, cda: 0.7, engineI: 0.03, idle: 500, bite: 150, popRpm: 1e9, ev: true,
		arb: [ 20000, 18000 ], arc: { aGrip: 19, aDrift: 12, b0: 22, b1: 16, power: 1.0, powerDrift: 1 } },
	// ---- the emergency vehicles (Martin, 26 Dec 2026; src/rescue.js): the Rescue Board's fire engine and Tallinn's ambulance ----
	// Scania P450 XT 4x4 of the 2025 series: 12.7 l straight six, 450 hp and 2 350 Nm, Allison automatic (six gears, five here), 2 800 l
	// of water and 200 l of foam. Wheelbase and length read off a square side photograph by the tyre's size (4.33 m, 7.7 m); 16.5 t laden
	// is a guess. tall: src/tank.js. box, spheres: its own size for the body and the collisions. soft: a truck's figures in scripts/drive-test.mjs.
	// (the curve is the real one x 1.35: 60 km/h in 16 s was true to life and dull to drive)
	{ id: 'scania', name: 'Scania P450 XT päästeauto', drive: 'awd', heavy: true, camBack: 5.2, camUp: 2.1, split: 0.4, mass: 16500, axle: [ 2.5, - 1.83 ], track: 1.02, r: 0.54, turbo: true, redline: 2100, limit: 2250, final: 4.56, gears: [ 3.51, 1.91, 1.43, 1.0, 0.74 ],
		curve: [ [ 500, 1750 ], [ 900, 2830 ], [ 1000, 3170 ], [ 1300, 3170 ], [ 1600, 2780 ], [ 1800, 2370 ], [ 2100, 1750 ], [ 2250, 1200 ] ], hp: 450, grip: 0.74, lsd: 0.3, cda: 5.2 * 0.6, engineI: 3, idle: 600, bite: 900, popRpm: 1e9, arb: [ 60000, 60000 ],
		tall: { h: 1.04, water: 0.18, len: 0.75, hz: 0.52, z: 0.1 }, box: [ 1.24, 1.35 ], spheres: [ [ 0.65, 0.1, 3.35 ], [ - 0.65, 0.1, 3.35 ], [ 0, 0.1, 3.4 ], [ 0.65, 0.1, 1.6 ], [ - 0.65, 0.1, 1.6 ], [ 0.65, 0.1, - 0.2 ], [ - 0.65, 0.1, - 0.2 ], [ 0.65, 0.1, - 2 ], [ - 0.65, 0.1, - 2 ], [ 0.65, 0.1, - 3.05 ], [ - 0.65, 0.1, - 3.05 ], [ 0.6, 1.6, 2.6 ], [ - 0.6, 1.6, 2.6 ], [ 0.6, 1.6, - 2.4 ], [ - 0.6, 1.6, - 2.4 ] ],
		arc: { aGrip: 9.6, aDrift: 7.5, b0: 14, b1: 12, power: 2.6, powerDrift: 0 } },
	// Mercedes-Benz Sprinter 319 CDI (906, the model of the evening of 26 Dec 2026) as Tallinna Kiirabi's: 3.0 V6 diesel, 190 hp, 440 Nm, seven-speed automatic, rear drive, wheelbase
	// 3 665 mm; 3 300 kg with the equipment and the crew is a guess.
	{ id: 'sprinter', name: 'Mercedes-Benz Sprinter kiirabi', drive: 'rwd', heavy: true, camBack: 2.4, camUp: 1.0, split: 0, mass: 3300, axle: [ 1.78, - 1.885 ], track: 0.86, r: 0.355, turbo: true, redline: 4400, limit: 4700, final: 3.92, gears: [ 4.38, 2.86, 1.92, 1.37, 1.0, 0.82, 0.73 ],
		curve: [ [ 700, 220 ], [ 1200, 380 ], [ 1400, 440 ], [ 2400, 440 ], [ 3000, 410 ], [ 3800, 350 ], [ 4400, 280 ], [ 4700, 220 ] ], hp: 190, grip: 0.86, lsd: 0.2, cda: 1.5, idle: 750, popRpm: 1e9, arb: [ 20000, 20000 ],
		tall: { h: 0.32 }, box: [ 1.0, 1.05 ], spheres: [ [ 0.4, 0, 2.15 ], [ - 0.4, 0, 2.15 ], [ 0.4, 0, 0.9 ], [ - 0.4, 0, 0.9 ], [ 0.4, 0, - 0.6 ], [ - 0.4, 0, - 0.6 ], [ 0.4, 0, - 2.2 ], [ - 0.4, 0, - 2.2 ], [ 0.35, 1.05, 0.6 ], [ - 0.35, 1.05, 0.6 ], [ 0.35, 1.05, - 2 ], [ - 0.35, 1.05, - 2 ] ],
		arc: { aGrip: 13, aDrift: 9.5, b0: 19, b1: 14, power: 1.45, powerDrift: 0 } },
	// ---- the 4x4s (Martin, 26 Dec 2026): on the detailed wheel contact (src/wheel-contact.js says what tyre, axles, belly, low and intake mean) ----
	// Land Rover Defender 90 300Tdi (1994..98): 2.5 turbo diesel, 111 hp at 4 000, 265 Nm at 1 800, R380 five-speed, LT230 transfer box 1.41 / 3.32, axles 3.54,
	// wheelbase 2 360 mm, track 1 486 mm; 1 850 kg with a snorkel, a roof load and a driver, 265/75 R16 tyres and a 5 cm lift are ours. final = 3.54 x 1.41.
	{ id: 'defender', name: 'Land Rover Defender 90', drive: 'awd', split: 0.5, share: 0.5, mass: 1850, axle: [ 1.13, - 1.23 ], track: 0.702, r: 0.385, turbo: true, redline: 4200, limit: 4500, final: 4.99, gears: [ 3.32, 2.13, 1.4, 1.0, 0.77 ],
		curve: [ [ 600, 120 ], [ 1000, 190 ], [ 1400, 240 ], [ 1800, 265 ], [ 2400, 258 ], [ 3000, 235 ], [ 3500, 215 ], [ 4000, 195 ], [ 4300, 150 ], [ 4500, 80 ] ], hp: 111, lag: 0.1, grip: 0.78, lsd: 0, cda: 1.6, engineI: 0.28, idle: 750, bite: 700, popRpm: 1e9,
		arb: [ 0, 0 ], box: [ 0.86, 0.7 ], hubY: - 0.42, standY: 0.81, rollY: 0.2, low: 2.355, intake: 1.12,
		tyre: { w: 0.22, wall: 0.18, bar: [ 0.8, 2.4, 2.8 ], loose: { 0: 1.5, 3: 1.2, 5: 1.35, 6: 1.5, 8: 1.5, 9: 1.6, 10: 0.86, 11: 1.0, 13: 1.4 } },
		axles: { beam: true, m: 170, seat: 0.47, hz: [ 1.45, 1.6 ], damp: 0.36, bump: 0.1, droop: 0.16, bar: [ 3000, 9000 ] },
		belly: [ [ 0.5, - 0.16, 1.62 ], [ - 0.5, - 0.16, 1.62 ], [ 0, - 0.16, 1.62 ], [ 0.62, - 0.3, 0.45 ], [ - 0.62, - 0.3, 0.45 ], [ 0.62, - 0.3, - 0.5 ], [ - 0.62, - 0.3, - 0.5 ], [ 0, - 0.36, 0.15 ], [ 0.45, - 0.2, - 1.75 ], [ - 0.45, - 0.2, - 1.75 ], [ 0.12, - 0.6, 1.13, 0 ], [ 0.05, - 0.6, - 1.23, 1 ] ],
		spheres: [ [ 0.5, 0.25, 1.35 ], [ - 0.5, 0.25, 1.35 ], [ 0.5, 0.25, - 1.45 ], [ - 0.5, 0.25, - 1.45 ], [ 0.52, 0.25, 0 ], [ - 0.52, 0.25, 0 ], [ 0.4, 0.85, - 0.4 ], [ - 0.4, 0.85, - 0.4 ] ],
		arc: { aGrip: 11, aDrift: 9, b0: 17, b1: 13, power: 1, powerDrift: 0 } },
	// ---- motorcycles (Martin, 26 Dec 2026): src/moto.js says what `moto` means. Each wheel is a pair 6 cm apart (track 0.03) ----
	// KTM 300 EXC, the two-stroke enduro: 293 cc single, 72 x 72 mm, about 54 hp and 48 Nm, six gears, wheelbase 1 487 mm, 103 kg dry; 195 kg with fuel and a
	// rider in his gear. The torque curve, the ratios (14:28 ... 26:20 x 2.81 primary x 50/14) and the tyre figures are put together from memory of the class, not read off a data sheet.
	{ id: 'ktm300', name: 'KTM 300 EXC', drive: 'rwd', split: 0, mass: 195, axle: [ 0.79, - 0.69 ], track: 0.03, r: 0.35, turbo: false, redline: 9300, limit: 9800, final: 10.03, gears: [ 2.0, 1.55, 1.23, 1.02, 0.88, 0.77 ],
		curve: [ [ 1000, 12 ], [ 2500, 24 ], [ 4000, 33 ], [ 5500, 40 ], [ 6500, 46 ], [ 7500, 48 ], [ 8300, 46 ], [ 9000, 39 ], [ 9500, 28 ], [ 9800, 18 ] ], hp: 54, grip: 0.8, lsd: 0, cda: 0.62, engineI: 0.012, wheelI: 0.35, idle: 1500, popRpm: 1e9, shiftT: 0.09,
		camBack: - 1.7, camUp: - 0.35, bodyK: 0, arb: [ 0, 0 ], box: [ 0.2, 0.42 ], len: 1.5, slim: 0.36, hubY: - 0.37, standY: 0.7, intake: 0.24, float: 0.06,
		moto: { a: 9.2, wheelie: 0.62, crown: 0.06, air: 1 },
		tyre: { w: 0.06, wall: 0.1, bar: [ 0.6, 1.0, 1.8 ], loose: { 0: 1.6, 3: 1.25, 5: 1.4, 6: 1.6, 8: 1.55, 9: 1.8, 10: 0.92, 11: 1.0, 13: 1.5 } },
		axles: { beam: false, m: 26, seat: 0.03, hz: [ 1.55, 1.65 ], damp: 0.42, bump: 0.17, droop: 0.11, bar: [ 0, 0 ] },
		belly: [ [ 0, - 0.38, 0.12 ], [ 0.27, - 0.32, - 0.08 ], [ - 0.27, - 0.32, - 0.08 ], [ 0.4, 0.42, 0.42 ], [ - 0.4, 0.42, 0.42 ], [ 0.2, 0.1, 0.3 ], [ - 0.2, 0.1, 0.3 ], [ 0.14, 0.18, - 0.85 ], [ - 0.14, 0.18, - 0.85 ] ],
		spheres: [ [ 0, 0, 0.62 ], [ 0, 0, - 0.6 ], [ 0, 0.4, 0 ] ],
		arc: { aGrip: 11, aDrift: 9, b0: 17, b1: 13, power: 1, powerDrift: 0 } },
];
// The driver aids, each one separate (the handling itself is drive.js):
//   abs    - the brakes never lock
//   tc     - traction control: the driven wheels never spin up far past peak
//   esc    - stability: 0 off, 1 sport (lets you slide, stops a spin), 2 full (keeps the car straight-ish)
//   steer  - steering aid: 0 off, 1 / 2 the wheels stay closer to what the front tyres can use
//   brake  - braking aid: less rear brake while steering, so braking into a corner does not turn the car
//   box    - gearbox: 'auto', 'semi' (you shift up and down, reverse and stall-saving downshifts are automatic), 'manual'
// grip by what the tyre stands on: grass (off the roads, very slippery), asphalt, paving, gravel road, setts,
// sand or bare earth road, a grass track, hard ground off the roads (yards, bare earth)
// 8 loose dry sand, 9 mud, 10 bare rock, 11 wood (roots, stumps, logs), 13 forest floor: only on the off-road trails (src/vanaka.js), the same for every car (12 is left out: a code that
// divides by six is lawn to the tyres, drive.js)
export const GRIP = [ 0.44, 1.0, 0.93, 0.68, 0.86, 0.58, 0.44, 0.8, 0.42, 0.33, 0.82, 0.6, 0.44, 0.56, 0.44, 0.11 ];
// 15 ice: the two slippery tracks (src/ice.js; 14 is left out, it divides by seven: lawn to the robot and the respawn). Studded tyres (the Ice Stud
// wheel, main.js `driveSpec`) hold STUD_GRIP on it; on every other surface they are ordinary tyres
export const ICE = 15, STUD_GRIP = 0.4;
// loose ground also drags on the wheels (share of the wheel load): sand most, then grass and gravel
export const DRAG = [ 0.04, 0, 0, 0.035, 0, 0.09, 0.04, 0.012, 0.2, 0.16, 0, 0, 0.04, 0.03, 0.04, 0 ];
export const ASSIST_PRESETS = {
	easy: { abs: true, tc: true, esc: 2, steer: 2, brake: true, box: 'auto' },
	medium: { abs: true, tc: true, esc: 1, steer: 1, brake: false, box: 'auto' },
	pro: { abs: false, tc: false, esc: 0, steer: 0, brake: false, box: 'auto' },
};
// what every player starts with (Martin, 6 Dec 2026, late): ABS on, every other aid off, automatic box (with the arcade model)
export const DEFAULT_AID = { abs: true, tc: false, esc: 0, steer: 0, brake: false, box: 'auto' };
export const presetOf = a => Object.keys( ASSIST_PRESETS ).find( k => [ 'abs', 'tc', 'esc', 'steer', 'brake', 'box' ].every( f => ASSIST_PRESETS[ k ][ f ] === a[ f ] ) ) || 'custom';
const clamp = ( v, a, b ) => Math.max( a, Math.min( b, v ) );
// a wall or parapet pushes the car sideways, never up into the air: a hit low on its edge gets a normal that is at
// most a little upward (floors and roofs, n.y >= 0.9, stay as they are)
function wallNormal( n ) {

	if ( n.y >= 0.9 ) return n;
	const h = Math.hypot( n.x, n.z );
	if ( h < 1e-6 ) return n.set( 1, 0, 0 );
	const y = Math.min( n.y, 0.2 ), k = Math.sqrt( 1 - y * y ) / h;
	return n.set( n.x * k, y, n.z * k );

}
export class Vehicle {

	constructor( world ) {

		this.world = world;
		this.mass = 1380;
		const w = 1.74, h = 1.25, l = 4.4, k = 1.1;
		this.inertia = new V3();
		this.pos = new V3();
		this.quat = new THREE.Quaternion();
		this.vel = new V3();
		this.angVel = new V3();
		this.radius = 0.32;
		this.rest = 0.3;
		this.spring = 33000;
		this.wheels = [ [ 0.76, 1.28 ], [ - 0.76, 1.28 ], [ 0.77, - 1.27 ], [ - 0.77, - 1.27 ] ].map( ( [ x, z ], i ) => ( {
			local: new V3( x, - 0.05, z ), front: i < 2, left: x > 0,
			comp: 0, omega: 0, kappa: 0, steer: 0, contact: false, Fz: 0, slide: 0, spin: 0, len: this.rest,
		} ) );
		this.steer = 0;
		this.rpm = IDLE;
		this.gear = 1;
		this.assist = { ...ASSIST_PRESETS.medium };
		this.model = 'arcade'; // driving model: 'arcade' or 'drive' (drive.js)
		this.shiftT = 0;
		this.throttle = 0;
		this.spheres = [ [ 0.6, 0, 1.6 ], [ - 0.6, 0, 1.6 ], [ 0.6, 0, - 1.65 ], [ - 0.6, 0, - 1.65 ], [ 0.62, 0.05, 0 ], [ - 0.62, 0.05, 0 ], [ 0, 0.55, - 0.25 ] ].map( a => new V3( ...a ) );
		this.carSpheres = this.spheres;
		this.impact = 0;
		this.drift = 0; this.driftDir = 0; this.slide = 0; this.slideRate = 0; this.acc = 0; this.vpos = new V3(); this.sub = 0;
		this.handT = 0; this.clutch = 1; this.slipT = 0; this.dumpT = 0; this.escCut = 1; this.uCut = 1; this.aids = { abs: 0, tc: 0, esc: 0 }; // aids: how hard each one works right now (for the HUD)
		this.setSpec( CAR_SPECS[ 0 ] );
		this.boost = 0;
		// sim = the simulation (jolt-vehicle.js JoltSim, set when Jolt has loaded); tune = the player's setup changes per car (carsetup.js)
		this.sim = null; this.tune = {};
		this.events = [];
		this.popT = 0;
		this._t = { up: new V3(), fwd: new V3(), left: new V3(), F: new V3(), T: new V3(), a: new V3(), b: new V3(), c: new V3(), d: new V3(), e: new V3(), q: new THREE.Quaternion() };

	}

	setSpec( spec ) {

		this.spec = spec;
		this.mass = spec.mass;
		this.radius = spec.r || 0.32;
		this.redline = spec.redline;
		this.limit = spec.limit;
		const w = 1.78, h = 1.25, l = spec.axle[ 0 ] - spec.axle[ 1 ] + 1.8, k = 1.1;
		this.inertia.set( this.mass / 12 * ( h * h + l * l ) * k, this.mass / 12 * ( w * w + l * l ) * k, this.mass / 12 * ( w * w + h * h ) * k );
		if ( spec.moto ) { const [ a, b ] = spec.box, c = spec.len; this.inertia.set( b * b * 4 + c * c, a * a * 4 + c * c, a * a * 4 + b * b * 4 ).multiplyScalar( this.mass / 12 * k ); }
		this.wheels.forEach( ( wh, i ) => wh.local.set( ( i % 2 ? - 1 : 1 ) * spec.track, - 0.05, spec.axle[ i < 2 ? 0 : 1 ] ) );
		this.spheres = spec.spheres ? spec.spheres.map( a => new V3( ...a ) ) : this.carSpheres;
		this.gearSet = { '-1': - 3.3, 0: 0 };
		spec.gears.forEach( ( g, i ) => { this.gearSet[ i + 1 ] = g; } );
		this.boost = 0;

	}

	// yRef: the level to put it on (a car park floor, a deck); by default the street on the terrain
	place( x, z, yaw, yRef ) {

		const y = this.world.ground( x, z, yRef === undefined ? this.world.height( x, z ) + 3 : yRef );
		this.pos.set( x, y + ( this.spec.standY || 0.62 ), z );
		this.quat.setFromAxisAngle( new V3( 0, 1, 0 ), yaw );
		if ( this.spec.tyre ) { const n = this.world.groundNormal( x, z, y + 0.5, new V3() ); this.quat.premultiply( new THREE.Quaternion().setFromUnitVectors( new V3( 0, 1, 0 ), n ) ); this.pos.set( x, y, z ).addScaledVector( n, this.spec.standY ); } // (set down along the slope it stands on)
		this.vel.set( 0, 0, 0 );
		this.angVel.set( 0, 0, 0 );
		for ( const w of this.wheels ) { w.omega = 0; w.comp = 0; w.kappa = 0; }
		this.drift = 0; this.slide = 0; this.slideRate = 0; this.handT = 0; this.acc = 0; this.vpos.copy( this.pos );
		this.gear = 1;
		this.hop = null; this.jetDown = 0; // a thruster jump in the air ends with a reset (drive.js jetStep)
		if ( this.sim ) this.sim.reset();

	}

	get yaw() {

		const f = new V3( 0, 0, 1 ).applyQuaternion( this.quat );
		return Math.atan2( f.x, f.z );

	}

	get speed() { return this.vel.dot( new V3( 0, 0, 1 ).applyQuaternion( this.quat ) ); }

	get box() { return this.assist.box; }
	get auto() { return this.assist.box === 'auto'; }

	setAssist( a ) {

		const was = this.assist.box;
		this.assist = { ...this.assist, ...a };
		// a gearbox change at a standstill starts in first (the automatic may have left it in reverse)
		if ( this.gear <= 0 && ( this.assist.box !== was || this.assist.box !== 'manual' ) && Math.abs( this.vel.length() ) < 2 ) this.gear = 1;

	}

	shift( d ) {

		if ( this.auto ) return;
		const g = Math.max( - 1, Math.min( this.spec.gears.length, this.gear + d ) );
		// a drag race (modes.js dragShift) takes the lever at the start and grades every change: false = no change, a number = the seconds it takes
		const q = this.onShift ? this.onShift( d, g !== this.gear ) : null;
		if ( q === false ) return;
		if ( g !== this.gear ) { this.gear = g; this.shiftT = q || this.spec.shiftT || 0.12; this.events.push( [ 'shift', 1 ] ); }

	}

	setAuto( on ) { this.setAssist( { box: on === true ? 'auto' : on === false ? 'manual' : on } ); }

	// The car is driven by the driving model (drive.js, on the Jolt body and suspension of jolt-vehicle.js): `sim` is
	// set once Jolt's WASM has loaded. Until then the car stands where it was placed.
	update( dt, input ) {

		if ( this.sim ) this.sim.update( dt, input );
		else this.vpos.copy( this.pos );

	}

	// body spheres vs buildings and terrain
	collide() {

		const world = this.world;
		const cp = new V3(), SR = this.spec.slim || 0.62, ST = this.spec.slim || 0.6; // (spec.slim: a motorcycle is narrower than a car)
		for ( const s of this.spheres ) {

			const c = s.clone().applyQuaternion( this.quat ).add( this.pos );
			// buildings
			const hit = world.closest( c, SR, cp );
			if ( hit && hit.distance > 1e-4 ) {

				const n = c.clone().sub( cp ).divideScalar( hit.distance );
				// a building is a wall: a hit low on its edge must not throw the car up into the air
				wallNormal( n );
				this._kind = 'wall';
				this.resolve( c, n, SR - hit.distance, 0.08, 0.06, true );

			}

			// bridge parapets and tunnel walls
			if ( world.barrier ) { const pen = world.barrier( c, cp, this.pos ); if ( pen > 0 ) { const n = wallNormal( cp.clone() ); this._kind = 'rail'; this.resolve( c, n, pen, 0.08, 0.06, true ); } }
			// crash barriers that give (src/guardrail.js): the hit dents the beam and takes speed off; then it is a smooth wall
			if ( world.railHit ) { const pen = world.railHit( c, cp, this.vel ); if ( pen > 0 ) { const n = new V3( c.x - cp.x, 0, c.z - cp.z ); const l = n.length(); if ( l > 1e-4 ) { n.divideScalar( l ); this._kind = 'rail'; this.resolve( c, n, pen, 0.03, 0.1, true ); } } }

			// trees: big enough hit knocks them over, otherwise they act like a post
			for ( const tr of this.trees || [] ) {

				// a trail's rock, stump or log (src/vanaka-core.js): it stops what is lower than its top, 15 cm over the ground under a road car's sill. A car on the
				// detailed wheel contact meets them with its tyres and its floor instead
				if ( tr.rock ) {

					if ( this.spec.tyre || c.y - this.pos.y > 0.3 || c.y - 0.42 > tr.y + tr.h || c.y < tr.y - 1 ) continue;
					const dx = c.x - tr.x, dz = c.z - tr.z, d = Math.hypot( dx, dz ); if ( d >= 0.32 + tr.r || d < 1e-4 ) continue;
					this._kind = tr.kind; this.resolve( c, new V3( dx / d, 0, dz / d ), 0.32 + tr.r - d, 0.1, 0.3 );
					continue;

				}
				if ( c.y > tr.y + tr.h || c.y < tr.y - 1 ) continue;
				const dx = c.x - tr.x, dz = c.z - tr.z, d = Math.hypot( dx, dz ), min = ST + tr.r;
				if ( d >= min || d < 1e-4 ) continue;
				const n = new V3( dx / d, 0, dz / d );
				const vn = this.vel.dot( n );
				// what was hit, for the sound: a tree, a parked car, a bus shelter (glass), a bench or fence (wood), a trackside board (plastic), else a metal pole
				this._kind = tr.kind ? tr.kind : tr.c !== undefined ? 'tree' : tr.solid ? 'car' : tr.type === 3 ? 'glass' : tr.type === 5 || ( tr.type >= 7 && tr.type <= 11 ) ? 'wood' : tr.type === - 1 || tr.type === 6 ? 'plastic' : 'metal';
				// A tyre stack (tyrescatter.js) is never a wall (Martin, 13 Dec 2026: "the tyres were a stone wall, every tyre wall must
				// be one you drive through"). The old rule asked each sphere for 10 km/h straight at the stack: in a wall the stacks
				// stand 0.7 m apart, so a car going in knocked the one ahead and met its neighbours from the side; those stayed up and
				// wedged it, and a car that had spun to a stop beside a wall could not push through at all. Now every stack a moving
				// car touches flies, whatever the speed or angle; one already knocked this step is skipped.
				// So does a trolley shelter and a line of trolleys (trolleys.js), from `crash` m/s on; slower than that they are solid.
				// So do the posts of traffic lights and sign portals (signals-fall.js, `heavy`): a heavier car needs less speed, and one caught on a corner turns the car.
				if ( tr.tyres || tr.crash && ( tr.fallen || Math.hypot( this.vel.x, this.vel.z ) >= tr.crash * ( tr.heavy ? Math.sqrt( 1400 / this.mass ) : 1 ) ) ) {

					const sp = Math.hypot( this.vel.x, this.vel.z );
					if ( ! tr.fallen && sp > 0.3 ) {

						world.fellTree( tr, this.vel.x / sp, this.vel.z / sp, sp );
						if ( this.onFell ) this.onFell( tr, this._kind ); // the achievements count it (achievements.js)
						// the speed a stack takes: all of `loss` met head on, a quarter of it when the car only brushes along the wall
						this.vel.multiplyScalar( 1 - tr.loss * Math.min( 1, Math.max( 0.25, - vn / sp ) ) );
						if ( tr.heavy ) { const J = 0.6 * tr.loss * this.mass; this.angVel.y += ( ( c.z - this.pos.z ) * - this.vel.x + ( c.x - this.pos.x ) * this.vel.z ) * J / this.inertia.y; }
						if ( sp > 2 ) { this.impact = Math.max( this.impact, tr.heavy ? 0.3 + tr.loss * 1.8 : 0.35 ); this.hitKind = this._kind; this.hitSound = tr.snd || 'tyres'; }

					}

					continue;

				}

				if ( ! tr.solid && ( - vn > 2.5 + tr.h * 0.25 || tr.r < 0.27 && - vn > 1.5 ) ) { // parked cars are solid: they never fall over

					const sp = Math.hypot( this.vel.x, this.vel.z ) || 1;
					world.fellTree( tr, this.vel.x / sp, this.vel.z / sp, sp );
					if ( this.onFell ) this.onFell( tr, this._kind );
					this.vel.multiplyScalar( 1 - ( tr.loss !== undefined ? tr.loss : tr.r < 0.27 ? 0.03 : 0.2 * Math.min( 1, tr.h / 20 ) ) );
					this.impact = Math.max( this.impact, 0.35 ); this.hitKind = this._kind;
					if ( tr.type === 10 || tr.type === 11 ) this.hitSound = tr.type === 10 ? 'hedge' : 'stone'; // a hedge and a stone wall's panel, only for the ear: hitKind stays 'wood'

				} else this.resolve( c, n, min - d, 0.2, 0.3 );

			}

			// ground (only when the body itself touches it, e.g. upside down)
			const gy = world.ground( c.x, c.z, c.y );
			if ( c.y - 0.32 < gy ) {

				const n = world.groundNormal( c.x, c.z, c.y, new V3() );
				this._kind = 'ground';
				this.resolve( c, n, ( gy - ( c.y - 0.32 ) ) * n.y, 0.05, 0.6 );

			}

		}

	}

	resolve( point, n, pen, e, fr, wall ) {


		this.pos.addScaledVector( n, Math.min( pen, 0.4 ) );
		const r = point.clone().sub( this.pos );
		// a wall brushed at a shallow angle: push at the centre of mass, so the car slides along it and keeps its nose
		if ( wall ) { const sp = this.vel.length(); if ( sp > 3 && - this.vel.dot( n ) < sp * 0.55 ) r.multiplyScalar( 0.15 ); }
		const v = new V3().crossVectors( this.angVel, r ).add( this.vel );
		const vn = v.dot( n );
		if ( vn >= 0 ) return;
		const qi = this._t.q.copy( this.quat ).invert();
		const invI = x => {

			const l = x.clone().applyQuaternion( qi );
			return l.set( l.x / this.inertia.x, l.y / this.inertia.y, l.z / this.inertia.z ).applyQuaternion( this.quat );

		};

		const rn = new V3().crossVectors( r, n );
		const k = 1 / this.mass + n.dot( new V3().crossVectors( invI( rn ), r ) );
		const j = - ( 1 + e ) * vn / k;
		// friction impulse
		const vt = v.clone().addScaledVector( n, - vn );
		const vtl = vt.length();
		// for the ear (world-sounds.js scrape): the body slides along something
		if ( vtl > ( this.scrapeV || 0 ) && this._kind !== 'tree' ) { this.scrapeV = vtl; this.scrapeKind = this._kind || 'wall'; }
		const J = n.clone().multiplyScalar( j );
		if ( vtl > 1e-3 ) J.addScaledVector( vt, - Math.min( fr * j, vtl * this.mass * 0.5 ) / vtl );
		this.vel.addScaledVector( J, 1 / this.mass );
		this.angVel.add( invI( new V3().crossVectors( r, J ) ) );
		if ( - vn > 4 && Math.min( 1, - vn / 15 ) > this.impact ) { this.impact = Math.min( 1, - vn / 15 ); this.hitKind = this._kind || 'wall'; }

	}

}
