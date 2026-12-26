// Engine voices for the synthesised engine (public/engine-worklet.js): how each car's engine is laid out and how its
// exhaust is tuned. Layout gives the firing order, the crank angles and which bank each cylinder blows into; the rest
// is the car's character (all numbers ours, set by ear and checked with scripts/audio/engine-render.mjs).
//
// Keys: order (firing order), fire (crank angles, else even), banks (per cylinder: 0 / 1, two banks = two pipes), delay
// (ms per cylinder: unequal headers), spread (ms: every runner a little different), cylGain, bias (how unlike the
// cylinders are), pipes [ { len m, fb, damp } ], res [ [ Hz, Q, gain ] ] (silencer and body), dry, lp0 / lpRpm / lpLoad
// (how far up the tone reaches: Hz at 0 rpm, per 1000 rpm, at full load), base (a firing's strength at no load),
// pulseDeg / pulseMax / rise (the pulse: blowdown in crank degrees, longest s, rise share), noise, rough, roughIdle,
// floor (rumble between the harmonics), roar / roarF and hiss / hissF / hissTop (the gas flow's noise: mids and top),
// mech (mechanical noise with revs), intake / intakeF (induction noise), intakeTone (the intake's own note: throttle
// bodies), tick (valvetrain), rasp / raspF / raspDrive, overrun (strength of a firing on the overrun), cutAmp / bark
// (limiter), pops (afterfire: how readily it bangs on a lift, on an upshift and on the limiter; the sport exhaust nearly
// doubles it), als (anti-lag runs), bang (their level), bangF (the thump's pitch), crack.
// Turbo: turbo, whistle (the narrow band of air) and whoosh (the rush under it), whF (pitch scale: a big turbo is
// lower), spool (s, the wheel's inertia), chop, muffle (Hz a turbo takes off the top when off boost), bov (level) and
// bovType: 'vta' vents to the air (pssh), 'chirp' a trumpet valve (pssh and a falling whistle), 'flutter' the compressor
// stalls against the shut throttle (stu-tu-tu, flutF = stalls a second at the start), 'soft' recirculates. idleVol, gain.

const LAYOUT = {
	i3: { order: [ 1, 3, 2 ] },
	i4: { order: [ 1, 3, 4, 2 ] },
	// a Subaru flat-four: cylinders 1 and 3 on one side, 2 and 4 on the other, headers of unequal length meeting in one
	// pipe, so the four pulses do not reach it evenly: the boxer burble
	boxer4: { order: [ 1, 3, 2, 4 ], delay: [ 0, 1.35, 0.25, 1.05 ], cylGain: [ 1.12, 0.9, 1.04, 0.94 ] },
	i5: { order: [ 1, 2, 4, 5, 3 ] },
	i6: { order: [ 1, 5, 3, 6, 2, 4 ] },
	// VW's VR6: a straight six's order in one narrow 15 degree block, the front and rear rows of three each into a manifold of
	// their own with runners of unequal length: the hollow, slightly uneven howl
	vr6: { order: [ 1, 5, 3, 6, 2, 4 ], banks: [ 0, 1, 0, 1, 0, 1 ], delay: [ 0, 0.55, 0.1, 0.7, 0.2, 0.45 ], cylGain: [ 1.06, 0.95, 1.02, 0.93, 1.04, 0.97 ] },
	flat6: { order: [ 1, 6, 2, 4, 3, 5 ], banks: [ 0, 0, 0, 1, 1, 1 ] },
	v6: { order: [ 1, 2, 3, 4, 5, 6 ], banks: [ 0, 1, 0, 1, 0, 1 ] },
	// flat-plane V8: the banks take turns, each bank an even four-cylinder (the scream)
	v8flat: { order: [ 1, 5, 3, 7, 4, 8, 2, 6 ], banks: [ 0, 0, 0, 0, 1, 1, 1, 1 ] },
	// cross-plane V8: each bank gets its pulses unevenly (the burble)
	v8cross: { order: [ 1, 5, 4, 8, 6, 3, 7, 2 ], banks: [ 0, 0, 0, 0, 1, 1, 1, 1 ] },
	// Chrysler cross-plane V8 (426 Hemi): 1-8-4-3-6-5-7-2, odd cylinders on the left bank, even on the right. Each bank's
	// pipe gets L R R L R L L R: two pulses in a row on one side, the American V8 burble
	v8chrysler: { order: [ 1, 8, 4, 3, 6, 5, 7, 2 ], banks: [ 0, 1, 0, 1, 0, 1, 0, 1 ] },
	// Wankel: every rotor fires once a turn of the shaft, so two rotors beat like a four and four rotors like an eight, dead even
	// and all alike (one pipe, no valves: the ports open at once, hence the hard short pulse in the voices)
	// a two-stroke single: it fires every turn of the crank, and it is always the same cylinder
	two1: { order: [ 1, 2 ] },
	rotor2: { order: [ 1, 2, 3, 4 ] },
	rotor4: { order: [ 1, 2, 3, 4, 5, 6, 7, 8 ] }
};

const BASE = {
	seed: 7, base: 0.33, rough: 0.06, roughIdle: 0.06, noise: 0.22, bias: 0.24, spread: 0.22, pulseDeg: 46, pulseMax: 0.005, rise: 0.1, jitter: 0.6,
	pipes: [ { len: 2.2, fb: - 0.45, damp: 0.5 } ], res: [ [ 90, 1.4, 0.7 ], [ 200, 2, 0.45 ], [ 450, 2.6, 0.2 ], [ 1100, 3, 0.08 ] ], dry: 0.4,
	lp0: 560, lpRpm: 115, lpLoad: 600, hp: 30, floor: 0.17, roar: 0.55, roarF: 750, hiss: 0.3, hissF: 1500, hissTop: 3800, mech: 0.02,
	intake: 0.25, intakeF: 480, intakeQ: 1.3, intakeTone: 0, tick: 0.02, tickF: 3200,
	rasp: 0.15, raspF: 1000, raspDrive: 5, overrun: 0.45, cutAmp: 0.3, bark: 0.6, pops: 0.1, als: 0, bang: 1, bangF: 150, crack: 0.8,
	turbo: false, whistle: 1, whoosh: 1, whF: 1, spool: 0.3, chop: 0.3, muffle: 0, bov: 1, bovType: 'vta', flutF: 24, idleVol: 0.45, gain: 1, lope: 12
};

const TWO = ( a, b ) => [ { len: a, fb: - 0.45, damp: 0.5 }, { len: b, fb: - 0.45, damp: 0.5 } ];

export const VOICES = {
	// Subaru EJ22 flat-four turbo: lumpy idle, the burble, a turbo that whistles and flutters on a lift
	rally: { layout: 'boxer4', seed: 22, turbo: true, noise: 0.26, rough: 0.07, roughIdle: 0.14, pulseDeg: 52, pipes: [ { len: 2.6, fb: - 0.5, damp: 0.45 } ],
		res: [ [ 68, 1.3, 0.85 ], [ 150, 1.8, 0.55 ], [ 360, 2.4, 0.25 ], [ 900, 3, 0.1 ] ], lp0: 520, lpRpm: 110, lpLoad: 600, intake: 0.3,
		rasp: 0.2, whistle: 1.0, whF: 1.0, spool: 0.3, muffle: 220, bov: 1, bovType: 'flutter', flutF: 26, pops: 0.4, gain: 1.05, lope: 18 },
	// Volvo B5234T five, turbo: the five's warble, a small quick turbo, a vent's sigh
	touring: { layout: 'i5', seed: 850, turbo: true, pipes: [ { len: 2.4, fb: - 0.45, damp: 0.5 } ], rasp: 0.12, whistle: 0.8, whoosh: 1.1, whF: 1.1, spool: 0.25, muffle: 200,
		bov: 0.75, bovType: 'vta', pops: 0.14, intake: 0.22 },
	// BMW S14, four throttle bodies: induction howl, a hard rasp at the top
	coupe: { layout: 'i4', seed: 14, intake: 0.6, intakeF: 620, intakeTone: 0.5, rasp: 0.32, lp0: 380, lpRpm: 150, lpLoad: 900, pulseDeg: 42, pops: 0.3, gain: 0.95 },
	// Cosworth YB: a big turbo (low, loud, slow to come), the wastegate's chatter, pops
	sierra: { layout: 'i4', seed: 500, turbo: true, whistle: 1.3, whoosh: 1.2, whF: 0.8, spool: 0.5, muffle: 260, bov: 1.1, bovType: 'flutter', flutF: 20, pops: 0.55, rasp: 0.2 },
	// 930 flat-six: the turbo muffles it, a long wait for the boost, no blow-off valve: it surges
	porsche: { bias: 0.14, layout: 'flat6', seed: 930, turbo: true, pipes: TWO( 1.8, 1.9 ), base: 0.4, muffle: 400, whistle: 1.0, whF: 0.78, spool: 0.6, bov: 1, bovType: 'flutter', flutF: 18,
		pops: 0.3, res: [ [ 80, 1.4, 0.7 ], [ 230, 2, 0.45 ], [ 520, 2.6, 0.2 ], [ 1300, 3, 0.08 ] ], intake: 0.2 },
	// 4G63: the trumpet blow-off every Evo ends up with
	evo: { layout: 'i4', seed: 63, turbo: true, whistle: 1.0, whF: 1.05, spool: 0.28, muffle: 200, bov: 1, bovType: 'chirp', pops: 0.4, rasp: 0.16 },
	// VG30DETT: an even, deep V6, two small turbos
	zx: { bias: 0.14, layout: 'v6', seed: 300, turbo: true, pipes: TWO( 2.2, 2.3 ), res: [ [ 82, 1.4, 0.8 ], [ 190, 2, 0.5 ], [ 430, 2.6, 0.22 ], [ 1000, 3, 0.08 ] ], whistle: 0.9, whF: 1.2, spool: 0.22,
		muffle: 180, bov: 0.9, bovType: 'vta', rasp: 0.14, pops: 0.3 },
	// works rally cars: anti-lag, a hard bright note
	celica: { layout: 'i4', seed: 185, turbo: true, als: 0.7, pops: 0.6, rasp: 0.36, lp0: 380, lpRpm: 150, lpLoad: 1000, pulseMax: 0.0035, whistle: 1.0, whF: 1.05, spool: 0.2,
		bovType: 'flutter', flutF: 28, bov: 0.9, gain: 1.1, base: 0.4 },
	// RB26DETT: the straight six's smooth howl, twin ceramic turbos, the trumpet valves
	r34: { bias: 0.14, layout: 'i6', seed: 26, turbo: true, whistle: 1.0, whF: 1.15, spool: 0.25, muffle: 180, bov: 1, bovType: 'chirp', rasp: 0.2, pops: 0.35, intake: 0.25 },
	gryaris: { layout: 'i4', seed: 2023, turbo: true, als: 0.85, pops: 0.65, rasp: 0.45, lp0: 420, lpRpm: 160, lpLoad: 1100, pulseMax: 0.003, whistle: 1.0, whF: 1.2, spool: 0.15,
		bovType: 'flutter', flutF: 30, bov: 0.9, gain: 1.15, base: 0.42, idleVol: 0.38 },
	// F120A: a flat-plane V8's scream, two IHI turbos, wastegates that chatter
	f40: { layout: 'v8flat', seed: 40, turbo: true, pipes: TWO( 1.9, 1.95 ), rasp: 0.35, lp0: 360, lpRpm: 140, lpLoad: 950, whistle: 1.2, whF: 1.0, spool: 0.3, muffle: 150,
		bov: 1, bovType: 'flutter', flutF: 22, pops: 0.6, gain: 1.05 },
	golf2: { layout: 'i4', seed: 16, intake: 0.35, intakeTone: 0.2, rasp: 0.1, lp0: 270, lpRpm: 105, gain: 0.85, pops: 0.08 },
	// Opel C30SE: a big soft straight six, 24 valves and a two-stage intake that opens up at the top
	omega: { bias: 0.14, layout: 'i6', seed: 3000, intake: 0.4, intakeF: 460, intakeTone: 0.28, rasp: 0.13, lp0: 290, lpRpm: 120, pops: 0.12, gain: 0.95 },
	// Saab B202L sixteen-valve on a GT28RS at 1.6 bar (RBM's 401 hp 900): a hard four through a straight 3-inch pipe, a ball-bearing
	// turbo that whistles early, the dump valve's chirp, bangs on the overrun
	saab900: { layout: 'i4', seed: 902, turbo: true, pipes: [ { len: 2.5, fb: - 0.5, damp: 0.42 } ], rasp: 0.24, lp0: 470, lpRpm: 130, lpLoad: 800, whistle: 1.35, whoosh: 1.25, whF: 0.95, spool: 0.36, muffle: 170, bov: 1, bovType: 'chirp', pops: 0.45, intake: 0.28, gain: 1.05 },
	// Golf R32: 3.2 VR6 24v, a deep hollow howl through two centre-less pipes, a burble on the overrun
	golf4: { bias: 0.14, layout: 'vr6', seed: 32, intake: 0.4, intakeF: 430, intakeTone: 0.3, rasp: 0.16, lp0: 260, lpRpm: 115, gain: 0.95, pops: 0.2 },
	// S54B32: the hardest-revving of BMW's straight sixes: six throttle plates right behind the headlamp, a metallic rasp over 5 000
	m3e46: { bias: 0.14, layout: 'i6', seed: 54, intake: 0.6, intakeF: 620, intakeTone: 0.42, rasp: 0.34, lp0: 330, lpRpm: 145, pops: 0.28, gain: 1.02 },
	// Ferrari's Dino 2.4 V6 with three twin-choke Webers just behind the driver's ears, two short open pipes: a hard bark, bangs on the lift
	stratos: { bias: 0.14, layout: 'v6', seed: 246, pipes: TWO( 1.5, 1.6 ), res: [ [ 96, 1.4, 0.75 ], [ 230, 2, 0.5 ], [ 520, 2.6, 0.26 ], [ 1200, 3, 0.1 ] ], intake: 0.7, intakeF: 560, intakeTone: 0.45, rasp: 0.42, lp0: 400, lpRpm: 160, pops: 0.6, gain: 1.05 },
	// 13B-REW: the rotary's brap at idle (rough, uneven burns), a hard buzzing drone above it, two small turbos in turn, flames on the lift
	rx7: { bias: 0.08, layout: 'rotor2', seed: 13, turbo: true, roughIdle: 0.3, rough: 0.05, lope: 10, pulseDeg: 34, pulseMax: 0.003, rise: 0.06, pipes: [ { len: 2.3, fb: - 0.5, damp: 0.4 } ], res: [ [ 88, 1.4, 0.7 ], [ 240, 2, 0.5 ], [ 620, 2.6, 0.32 ], [ 1500, 3, 0.14 ] ],
		tick: 0, rasp: 0.42, lp0: 420, lpRpm: 160, lpLoad: 950, whistle: 1.1, whF: 1.15, spool: 0.25, muffle: 160, bov: 1.1, bovType: 'vta', pops: 0.7, gain: 1.02 },
	// a GT3 car's flat-plane V8: short open pipes, bangs on the lift
	lmgt3: { bias: 0.1, layout: 'v8flat', seed: 52, pipes: TWO( 1.0, 1.05 ), res: [ [ 120, 1.4, 0.6 ], [ 320, 2, 0.5 ], [ 820, 2.5, 0.32 ], [ 2000, 3, 0.16 ] ], intake: 0.55, intakeF: 640, intakeTone: 0.4, rasp: 0.46, lp0: 460, lpRpm: 170, lpLoad: 1000, pops: 0.55, gain: 1.05 },
	// Ford's 427 FE, seven litres, through the GT40's crossed-over headers (each pipe takes from both banks: even pulses, hence the flat-plane order): a deep even bellow
	gt40: { bias: 0.18, layout: 'v8flat', seed: 427, pipes: TWO( 1.7, 1.8 ), res: [ [ 62, 1.3, 0.95 ], [ 145, 1.8, 0.6 ], [ 340, 2.3, 0.32 ], [ 900, 2.8, 0.12 ] ], intake: 0.6, intakeF: 420, intakeTone: 0.35, rasp: 0.36, lp0: 360, lpRpm: 170, lpLoad: 950, roughIdle: 0.14, pops: 0.5, gain: 1.08 },
	// R26B, four rotors with peripheral ports and an open pipe: the loudest thing that ever raced at Le Mans, a scream with no bass under it
	groupc: { bias: 0.05, layout: 'rotor4', seed: 787, roughIdle: 0.24, pulseDeg: 30, pulseMax: 0.0022, rise: 0.05, pipes: [ { len: 1.0, fb: - 0.5, damp: 0.35 } ], res: [ [ 170, 1.4, 0.55 ], [ 480, 2, 0.55 ], [ 1250, 2.4, 0.42 ], [ 2900, 2.6, 0.24 ] ],
		tick: 0, intake: 0.6, intakeF: 760, intakeTone: 0.45, rasp: 0.55, lp0: 520, lpRpm: 190, lpLoad: 1200, pops: 0.7, gain: 1.1 },
	m3e36: { bias: 0.14, layout: 'i6', seed: 50, intake: 0.45, intakeF: 560, intakeTone: 0.35, rasp: 0.2, lp0: 320, lpRpm: 130, pops: 0.22 },
	evo190: { layout: 'i4', seed: 190, intake: 0.45, intakeF: 580, intakeTone: 0.35, rasp: 0.25, lp0: 330, lpRpm: 135, pops: 0.22 },
	rs2: { layout: 'i5', seed: 2, turbo: true, whistle: 1.1, whF: 0.95, spool: 0.4, muffle: 200, bov: 1, bovType: 'vta', rasp: 0.15, pops: 0.22 },
	m5e39: { bias: 0.14, layout: 'v8cross', seed: 62, pipes: TWO( 2.8, 3.05 ), res: [ [ 62, 1.3, 0.85 ], [ 140, 1.8, 0.5 ], [ 330, 2.4, 0.22 ], [ 850, 3, 0.08 ] ],
		rasp: 0.15, intake: 0.35, lp0: 260, lpRpm: 110, pops: 0.14, gain: 1.05, bangF: 110 },
	// 2JZ-GTE on one big turbo: a long spool, a loud trumpet
	supra: { bias: 0.14, layout: 'i6', seed: 80, turbo: true, whistle: 1.3, whoosh: 1.2, whF: 0.85, spool: 0.5, muffle: 220, bov: 1.2, bovType: 'chirp', rasp: 0.18, pops: 0.35 },
	delta: { layout: 'i4', seed: 1992, turbo: true, whistle: 1.0, whF: 1.0, spool: 0.3, muffle: 200, bov: 0.9, bovType: 'flutter', flutF: 26, pops: 0.5, als: 0.25, rasp: 0.22 },
	quattro: { layout: 'i5', seed: 1985, turbo: true, als: 0.9, pops: 0.7, rasp: 0.42, lp0: 400, lpRpm: 150, lpLoad: 1050, pulseMax: 0.0035, whistle: 1.4, whoosh: 1.2, whF: 0.85, spool: 0.35,
		bovType: 'flutter', flutF: 22, bov: 1.1, gain: 1.15, base: 0.42 },
	pikes: { layout: 'i4', seed: 205, turbo: true, als: 0.9, pops: 0.7, rasp: 0.4, lp0: 400, lpRpm: 150, lpLoad: 1050, pulseMax: 0.0035, whistle: 1.3, whoosh: 1.2, whF: 0.9, spool: 0.35,
		bovType: 'flutter', flutF: 24, bov: 1, gain: 1.15, base: 0.42 },
	// 426 Hemi (1971 'Cuda): 7.0 l cross-plane V8, solid-lifter cam with a long overlap (the lumpy idle that hunts), two Carter
	// AFB four-barrels (a deep suck and roar when the secondaries open), cast iron manifolds into two long pipes with
	// turbo mufflers. Low, heavy and loud, a short rev range (6000): bass and burble, no rasp up top; carburettor crackle
	// on a lift, never the bangs of a turbo car
	cuda: { bias: 0.2, layout: 'v8chrysler', seed: 426, pipes: TWO( 3.4, 3.62 ), res: [ [ 48, 1.2, 0.95 ], [ 110, 1.7, 0.6 ], [ 260, 2.3, 0.26 ], [ 700, 3, 0.08 ] ],
		base: 0.4, roughIdle: 0.2, rough: 0.08, lope: 55, pulseDeg: 54, pulseMax: 0.006, floor: 0.24, roar: 0.65, roarF: 620, hiss: 0.22, hissF: 1300,
		lp0: 240, lpRpm: 120, lpLoad: 700, intake: 0.6, intakeF: 380, intakeQ: 1.1, rasp: 0.1, raspF: 800, overrun: 0.55, pops: 0.22, bangF: 95, crack: 0.6,
		idleVol: 0.48, gain: 1.12, mech: 0.03, tick: 0.035, tickF: 2600 },
	// Batmobile (1989): a Chevy small-block 350 under the film body. GM fires it 1-8-4-3-6-5-7-2 with the odd cylinders on
	// the left bank, the same pattern as the Hemi (v8chrysler). Hot street cam (a lope at idle, less than the Hemi's), one
	// four-barrel, short side pipes ending in the tail's nozzle: a harder, higher bark than the 'Cuda, and it bangs on a lift
	batmobile: { bias: 0.18, layout: 'v8chrysler', seed: 1989, pipes: TWO( 2.6, 2.78 ), res: [ [ 58, 1.3, 0.9 ], [ 135, 1.8, 0.55 ], [ 320, 2.3, 0.26 ], [ 820, 3, 0.1 ] ],
		base: 0.42, roughIdle: 0.16, rough: 0.07, lope: 40, pulseDeg: 50, pulseMax: 0.0055, floor: 0.22, roar: 0.7, roarF: 700, hiss: 0.26, hissF: 1500,
		lp0: 260, lpRpm: 135, lpLoad: 760, intake: 0.55, intakeF: 420, intakeQ: 1.1, rasp: 0.16, raspF: 900, overrun: 0.6, pops: 0.45, bangF: 90, crack: 0.75,
		idleVol: 0.5, gain: 1.14, mech: 0.03, tick: 0.03, tickF: 2700 },
	// GMC Vandura, the television van (24 Dec 2026: no longer the stock engine): a built 350 small-block (same firing pattern as
	// above), hot cam with a lope at idle, a big four-barrel, headers into short side pipes under the sills: a hard, open bark,
	// and it bangs on every lift
	vandura: { bias: 0.18, layout: 'v8chrysler', seed: 1983, pipes: TWO( 2.1, 2.25 ), res: [ [ 60, 1.3, 0.95 ], [ 140, 1.8, 0.6 ], [ 330, 2.3, 0.3 ], [ 850, 3, 0.12 ] ],
		base: 0.42, roughIdle: 0.18, rough: 0.08, lope: 45, pulseDeg: 52, pulseMax: 0.0058, floor: 0.23, roar: 0.72, roarF: 680, hiss: 0.25, hissF: 1450,
		lp0: 260, lpRpm: 135, lpLoad: 780, intake: 0.6, intakeF: 400, intakeQ: 1.1, rasp: 0.18, raspF: 880, overrun: 0.6, pops: 0.5, bangF: 88, crack: 0.8,
		idleVol: 0.4, gain: 1.12, mech: 0.03, tick: 0.03, tickF: 2600 },
	// Scania P450 XT (26 Dec 2026): a 12.7 l straight six diesel, 500 rpm at idle and 2100 at the most, so everything is an octave and a half lower than a
	// car's six: slow, separate knocks at idle, a deep even drone under load, the timing gears' and injectors' clatter, a big lazy turbo that whistles over
	// it and a wastegate's sigh. A diesel does not bang on a lift: no pops
	scania: { diesel: true, layout: 'i6', seed: 450, turbo: true, pipes: [ { len: 3.4, fb: - 0.5, damp: 0.5 } ], res: [ [ 48, 1.2, 1.0 ], [ 96, 1.6, 0.75 ], [ 210, 2.2, 0.35 ], [ 620, 2.6, 0.16 ] ],
		base: 0.3, rough: 0.05, roughIdle: 0.1, pulseDeg: 40, pulseMax: 0.0075, rise: 0.05, noise: 0.3, floor: 0.2, roar: 0.6, roarF: 420, hiss: 0.3, hissF: 1300, lp0: 420, lpRpm: 260, lpLoad: 620,
		mech: 0.05, tick: 0.07, tickF: 2300, intake: 0.35, intakeF: 260, rasp: 0.1, raspF: 700, overrun: 0.5, pops: 0, whistle: 1.15, whoosh: 1.2, whF: 0.62, spool: 0.75, muffle: 120, bov: 0.6, bovType: 'vta', idleVol: 0.4, gain: 1.3 },
	// Land Rover's 300Tdi (26 Dec 2026): a 2.5 l direct injection diesel four: hard, separate knocks at idle, a flat drone under load, a small turbo
	// KTM 300 EXC, a two-stroke single of 293 cc: one hard short pulse a turn (the port opens at once), a tuned chamber that rings and turns the pulses into the
	// "ring-ding" bark, a dry silencer with hardly any bass, uneven firing at idle (it misses every few turns), no valves to hear, piston slap and gears. No bangs.
	ktm300: { bias: 0.05, spread: 0.05, layout: 'two1', seed: 293, pipes: [ { len: 0.95, fb: - 0.62, damp: 0.32 } ], res: [ [ 170, 1.6, 0.55 ], [ 430, 2.4, 0.6 ], [ 980, 2.8, 0.42 ], [ 2300, 2.6, 0.24 ] ],
		base: 0.4, rough: 0.09, roughIdle: 0.42, pulseDeg: 62, pulseMax: 0.0032, rise: 0.06, noise: 0.3, floor: 0.08, roar: 0.4, roarF: 1300, hiss: 0.32, hissF: 3200, lp0: 620, lpRpm: 260, lpLoad: 1700,
		mech: 0.06, tick: 0, intake: 0.5, intakeF: 620, intakeQ: 1.5, rasp: 0.5, raspF: 1900, overrun: 0.35, pops: 0, bang: 0.4, crack: 0.5, idleVol: 0.5, gain: 1.1, lope: 26 },
	defender: { diesel: true, layout: 'i4', seed: 300, turbo: true, pipes: [ { len: 2.7, fb: - 0.5, damp: 0.45 } ], res: [ [ 60, 1.2, 1.0 ], [ 125, 1.7, 0.65 ], [ 290, 2.3, 0.3 ], [ 820, 2.7, 0.16 ] ],
		base: 0.36, rough: 0.09, roughIdle: 0.16, pulseDeg: 36, pulseMax: 0.0066, rise: 0.045, noise: 0.32, floor: 0.2, roar: 0.52, roarF: 480, hiss: 0.3, hissF: 1500, lp0: 460, lpRpm: 170, lpLoad: 560,
		mech: 0.06, tick: 0.12, tickF: 2500, intake: 0.3, intakeF: 300, rasp: 0.12, raspF: 760, overrun: 0.45, pops: 0, whistle: 0.7, whoosh: 0.7, whF: 0.9, spool: 0.45, muffle: 150, bov: 0.2, bovType: 'soft', idleVol: 0.52, gain: 1.1 },
	// Mercedes Sprinter with the OM642, a 3.0 l V6 diesel: quicker and smoother than the truck, a light clatter, a small quick turbo
	sprinter: { diesel: true, layout: 'v6', seed: 319, turbo: true, pipes: TWO( 2.8, 2.95 ), res: [ [ 66, 1.3, 0.9 ], [ 140, 1.8, 0.55 ], [ 330, 2.4, 0.25 ], [ 900, 2.8, 0.12 ] ],
		base: 0.45, rough: 0.05, roughIdle: 0.09, pulseDeg: 42, pulseMax: 0.0055, rise: 0.06, noise: 0.28, floor: 0.2, roar: 0.5, roarF: 560, hiss: 0.28, lp0: 460, lpRpm: 150, lpLoad: 560,
		mech: 0.05, tick: 0.09, tickF: 2700, intake: 0.22, overrun: 0.4, pops: 0, whistle: 0.9, whoosh: 0.9, whF: 0.95, spool: 0.4, muffle: 180, bov: 0.3, bovType: 'soft', idleVol: 0.5, gain: 1.05 },
	fiesta: { layout: 'i4', seed: 2017, turbo: true, als: 0.8, pops: 0.65, rasp: 0.45, lp0: 420, lpRpm: 160, lpLoad: 1100, pulseMax: 0.003, whistle: 1.0, whF: 1.2, spool: 0.15,
		bovType: 'flutter', flutF: 30, bov: 0.9, gain: 1.15, base: 0.42, idleVol: 0.38 },
	// Rally2: the same 1.6 four behind a smaller restrictor, a little lower and less anti-lag than the Rally1 cars
	fabia: { layout: 'i4', seed: 2026, turbo: true, als: 0.7, pops: 0.6, rasp: 0.42, lp0: 400, lpRpm: 155, lpLoad: 1050, pulseMax: 0.0032, whistle: 0.95, whF: 1.15, spool: 0.18,
		bovType: 'flutter', flutF: 28, bov: 0.9, gain: 1.12, base: 0.42, idleVol: 0.38 },
	i20: { layout: 'i4', seed: 8, turbo: true, als: 0.85, pops: 0.7, rasp: 0.47, lp0: 425, lpRpm: 160, lpLoad: 1100, pulseMax: 0.003, whistle: 1.0, whF: 1.2, spool: 0.15,
		bovType: 'flutter', flutF: 31, bov: 0.9, gain: 1.15, base: 0.42, idleVol: 0.38 },
	// BMW Sauber F1.08: the P86/8, a 2.4 flat-plane V8 to 19 000 rpm, each bank an even four into its own short pipe ending
	// in the open: no silencer, the tone reaches far up, short hard pulses, loud intake trumpets. In the game the car plays
	// Martin's recording (audio.json `clip`, scripts/audio/f108-clip.py); this voice is the entry `npm test` asks for and
	// what would play if the recording were taken away.
	f108: { bias: 0.1, layout: 'v8flat', seed: 2008, pipes: TWO( 0.75, 0.78 ), res: [ [ 180, 1.4, 0.5 ], [ 520, 2, 0.5 ], [ 1400, 2.4, 0.4 ], [ 3200, 2.5, 0.25 ] ],
		base: 0.45, roughIdle: 0.05, rough: 0.04, pulseDeg: 46, pulseMax: 0.0016, floor: 0.12, roar: 0.6, roarF: 1800, hiss: 0.4, hissF: 4200,
		lp0: 900, lpRpm: 330, lpLoad: 2600, intake: 0.7, intakeF: 1100, intakeQ: 1.2, rasp: 0.5, raspF: 2600, overrun: 0.5, pops: 0.25, bangF: 160, crack: 0.8,
		idleVol: 0.45, gain: 1.1, mech: 0.05, tick: 0.02, tickF: 4200 }
};

// What the engine parts do to a voice (20 Dec 2026, Martin: the sound, the turbo's whistle and the bangs follow the parts).
// e: { turbo, exhaust, ecu } stages 0..3.
//   exhaust: less silencer at each stage (the tone reaches higher, more rasp and roar, louder, the pipe bangs more)
//   turbo: a bigger wheel: lower, louder, slower to come, a heavier blow-off; the Race one surges against the shut throttle.
//   An engine without a turbo gets a supercharger: a belt-driven whine that follows the revs at once and no blow-off
//   ecu: fuel on the overrun: crackle, then bangs; the Race map gives a turbo engine a little anti-lag
function tuneVoice( v, e, hasTurbo ) {

	const x = e.exhaust || 0, b = e.turbo || 0, m = e.ecu || 0;
	if ( x ) {

		v.lp0 *= 1 + 0.12 * x; v.lpRpm *= 1 + 0.1 * x; v.lpLoad *= 1 + 0.14 * x;
		v.rasp += 0.07 * x; v.roar *= 1 + 0.12 * x; v.hiss *= 1 + 0.12 * x; v.floor *= 1 + 0.08 * x;
		v.muffle = ( v.muffle || 0 ) * ( 1 - 0.25 * x ); v.gain *= v.gain >= 1.09 ? 1 - 0.065 * x : 1 - 0.01 * x; /* the layers above add the loudness; the loudest voices have no headroom left */ v.idleVol = Math.min( 0.62, v.idleVol * ( 1 + 0.06 * x ) );
		v.pops += 0.08 * x; v.overrun *= 1 + 0.1 * x; v.bang *= 1 + 0.08 * x; v.bangF *= 1 - 0.07 * x;
		v.pipes = v.pipes.map( p => ( { ...p, fb: p.fb * ( 1 + 0.06 * x ) } ) );

	}
	if ( b && hasTurbo ) {

		v.whistle *= 1 + 0.22 * b; v.whoosh *= 1 + 0.25 * b; v.whF *= 1 - 0.07 * b; v.spool *= 1 + 0.28 * b;
		v.bov *= 1 + 0.16 * b; v.pops += 0.04 * b; v.flutF *= 1 - 0.06 * b;
		if ( b === 2 && v.bovType === 'soft' ) v.bovType = 'vta';
		if ( b === 3 ) v.bovType = 'flutter';

	} else if ( b ) {

		v.turbo = true; v.charger = true; v.whistle = 0.45 + 0.3 * b; v.whoosh = 0.5 + 0.15 * b; v.whF = 1.35 - 0.1 * b; v.spool = 0.05;
		v.bov = 0; v.bovType = 'soft'; v.muffle = v.muffle || 0; v.intake *= 1 + 0.15 * b;

	}
	if ( m ) { v.pops += 0.1 * m; v.bark = ( v.bark || 0.6 ) * ( 1 + 0.12 * m ); v.roughIdle += 0.015 * m; if ( m === 3 && hasTurbo ) v.als = Math.max( v.als || 0, 0.3 ); }
	v.pops = Math.min( 0.95, v.pops );
	return v;

}

// the full settings for a car (a car without its own voice: a plain four, turbo if the car has one), with its engine parts
export function voiceFor( id, spec = {}, parts = null ) {

	const v = VOICES[ id ] || { layout: 'i4', turbo: !! spec.turbo };
	const out = { ...BASE, ...LAYOUT[ v.layout || 'i4' ], ...v };
	if ( out.turbo && v.muffle === undefined ) out.muffle = 200;
	return parts && ( parts.turbo || parts.exhaust || parts.ecu ) ? tuneVoice( out, parts, !! out.turbo ) : out;

}
