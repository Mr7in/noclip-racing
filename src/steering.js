// High-detail steering wheels for the cockpit view (Martin, 14 Dec 2026: "exactly as in real life, high detail"; 20 Dec 2026:
// "you have used one generic wheel; put the right wheel in every car"). The first set was one pattern with other numbers: bar
// spokes, a round rim and a rounded box. Now every car's hub and spokes are cut from the outline of its own wheel, read off
// photographs of the real one, with its own airbag pad, horn button, bolts and buttons. The F1 car keeps its model's wheel.
// No brand badges or lettering on them (Martin, 14 Dec 2026: "korja autode brändimärgid ära"): caps and pads are plain.
// Table: WHEELS below; notes in .claude/rules/cars.md "Steering wheels cut from each car's own outline".
//
// Frame of a built wheel: +z towards the driver (the column axis N), +y up, +x the driver's right. The rim's centre line
// lies in z = 0 (where cockpit-data.json fitted the model's rim); a dished wheel's hub sits `dish` metres behind it.

import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

// ---------- the real wheels ----------
// D: outer diameter (m). rim: [ half width in the wheel plane, half depth along the axis ] of the grip.
// mat: leather | suede | wood. st: stitching colour (null: none), m: BMW M tricolour at the bottom. flat: a flat-bottomed rim
// (its depth in radii). thumb: rest bumps above the side spokes (thumbAt: their height, radians). mark: 12 o'clock stripe.
// off: [ up, forward ] metres the whole wheel is moved in the car. hub: radius that stays flat at the dish's depth.
// Everything below is in radii of the rim (1 = the rim's centre line):
// plates: { o: outline, z: front face over the dish (m), t: thickness (m), e: rounded edge (m), dome: [ height m, radius ],
//   m: material, rot: degrees, holes: [ [ x, y, rx, ry ] ] }. An outline is the right half, from the top middle clockwise to the
//   bottom middle, mirrored; a point with a third value is a corner, the others are joined by a smooth curve. `whole`: an outline
//   that is complete as written (a single spoke).
// discs: [ x, y, radius, height m, material or colour, z m ]. rings: [ x, y, radius, tube m, colour, z m ].
// bars: [ x, y, w, h, material or colour, z m, height m ]. btn: [ x, y, colour, radius m ] lit buttons, at `btnZ`.
const ENDS = ( a, b ) => [ [ 0.98, a, 1 ], [ 0.98, b, 1 ] ]; // a side spoke running into the rim
const FOOT = w => [ [ w, - 0.98, 1 ], [ 0, - 0.98, 1 ] ]; // the lower spoke's end in the rim
const RED = 0xd81f26, GRN = 0x2fb34a, BLU = 0x1e8bff, YEL = 0xf2c218, WHT = 0xeeeeee, ORG = 0xf28a18;
const bolts = ( n, r, size, z, m, a0 = Math.PI / 2 ) => Array.from( { length: n }, ( _, i ) => [ r * Math.cos( a0 + i / n * TAU ), r * Math.sin( a0 + i / n * TAU ), size, 0.0025, m, z ] );
const both = list => list.concat( list.map( ( [ x, ...r ] ) => [ - x, ...r ] ) );

export const WHEELS = {
	// Subaru 22B STi: the STi's own Nardi: one leather-covered star, thin waists, spokes flaring into the rim, a small round horn
	rally: { D: 0.375, rim: [ 0.0135, 0.016 ], mat: 'leather', st: 0x9a1b22, dish: 0.035, hub: 0.3, thumb: 0.2,
		plates: [ { o: [ [ 0, 0.25 ], [ 0.22, 0.24 ], [ 0.5, 0.16 ], [ 0.75, 0.16 ], ...ENDS( 0.22, - 0.13 ), [ 0.78, - 0.06 ], [ 0.52, - 0.1 ], [ 0.31, - 0.3 ], [ 0.2, - 0.55 ], [ 0.19, - 0.75 ], ...FOOT( 0.27 ) ], z: 0.01, t: 0.026, e: 0.008, dome: [ 0.012, 0.5 ], m: 'hide' } ],
		discs: [ [ 0, 0.02, 0.155, 0.006, 'pad', 0.021 ], [ 0, 0.02, 0.12, 0.003, 'gloss', 0.027 ] ], rings: [ [ 0, 0.02, 0.15, 0.0016, 0x9a9da3, 0.0275 ] ] },
	// Volvo 850 T-5R (Martin's photo of a real 850, 14 Dec 2026): the four-spoke airbag wheel. One black moulding: a big padded
	// cover shaped like a rounded trapezoid, wide at the top, two broad side spokes from its upper corners, two legs to 5 and 7
	touring: { D: 0.385, rim: [ 0.0135, 0.0165 ], mat: 'leather', st: null, dish: 0.04, hub: 0.35, thumb: 0.06,
		plates: [
			{ o: [ [ 0, 0.13 ], [ 0.46, 0.11 ], [ 0.7, 0.06 ], ...ENDS( 0.05, - 0.21 ), [ 0.72, - 0.21 ], [ 0.54, - 0.34 ], [ 0.5, - 0.52 ], [ 0.6, - 0.78, 1 ], [ 0.32, - 0.93, 1 ], [ 0.24, - 0.78 ], [ 0, - 0.75 ] ], z: 0.006, t: 0.022, e: 0.007, m: 'hide' },
			{ o: [ [ 0, 0.14 ], [ 0.36, 0.12 ], [ 0.48, 0.02 ], [ 0.42, - 0.3 ], [ 0.33, - 0.6 ], [ 0.22, - 0.69 ], [ 0, - 0.7 ] ], z: 0.022, t: 0.03, e: 0.01, dome: [ 0.008, 0.7 ], m: 'pad' } ] },
	// BMW M3 E30: M-Technic II: a shield-shaped pad, separate straight leather spokes standing a little above the middle
	coupe: { D: 0.375, rim: [ 0.0155, 0.019 ], mat: 'leather', st: 0x101011, dish: 0.04, hub: 0.35, thumb: 0.2, thumbAt: 0.32,
		plates: [
			{ o: [ [ 0, 0.28 ], [ 0.32, 0.25 ], [ 0.46, 0.21 ], [ 0.7, 0.2 ], ...ENDS( 0.22, - 0.1 ), [ 0.7, - 0.07 ], [ 0.45, - 0.09 ], [ 0.24, - 0.35 ], [ 0.17, - 0.55 ], [ 0.16, - 0.75 ], ...FOOT( 0.19 ) ], z: 0.006, t: 0.022, e: 0.007, m: 'hide' },
			{ o: [ [ 0, 0.36 ], [ 0.24, 0.33 ], [ 0.4, 0.22 ], [ 0.44, 0.05 ], [ 0.38, - 0.14 ], [ 0.25, - 0.32 ], [ 0.14, - 0.47 ], [ 0, - 0.5 ] ], z: 0.022, t: 0.032, e: 0.012, dome: [ 0.01, 0.55 ], m: 'pad' } ],
		discs: [ [ 0, 0.08, 0.13, 0.003, 'gloss', 0.031 ] ], bars: [ [ 0, - 0.74, 0.13, 0.07, 'gloss', 0.006, 0.0015 ] ] },
	// Ford Sierra RS500: three thick leather-wrapped spokes of even width from a round hub, a padded button with rounded corners
	sierra: { D: 0.375, rim: [ 0.0135, 0.0165 ], mat: 'leather', st: 0x101011, dish: 0.045, hub: 0.3, thumb: 0.08,
		plates: [
			{ o: [ [ 0, 0.29 ], [ 0.2, 0.25 ], [ 0.36, 0.15 ], [ 0.6, 0.1 ], ...ENDS( 0.13, - 0.15 ), [ 0.6, - 0.1 ], [ 0.36, - 0.14 ], [ 0.2, - 0.32 ], [ 0.14, - 0.55 ], ...FOOT( 0.18 ) ], z: 0.008, t: 0.022, e: 0.009, m: 'hide' },
			{ o: [ [ 0, 0.2 ], [ 0.13, 0.19 ], [ 0.195, 0.12 ], [ 0.205, 0 ], [ 0.195, - 0.12 ], [ 0.13, - 0.19 ], [ 0, - 0.2 ] ], z: 0.02, t: 0.02, e: 0.006, dome: [ 0.004, 0.2 ], m: 'pad' } ] },
	// Porsche 911 Turbo (930), 1984 on: two curved bars across the wheel carrying a wide ribbed horn pad, a slot at each end
	porsche: { D: 0.385, off: [ - 0.015, - 0.1 ], rim: [ 0.0135, 0.016 ], mat: 'leather', st: 0x101011, dish: 0.035, hub: 0.45, thumb: 0.05,
		plates: [
			{ o: [ [ 0, 0.28 ], [ 0.6, 0.27 ], [ 0.82, 0.3 ], [ 0.93, 0.36, 1 ], [ 0.93, - 0.38, 1 ], [ 0.82, - 0.32 ], [ 0.6, - 0.29 ], [ 0, - 0.31 ] ], z: 0.004, t: 0.02, e: 0.006, m: 'hide', holes: both( [ [ 0.79, - 0.01, 0.075, 0.155 ] ] ) },
			{ o: [ [ 0, 0.23, 1 ], [ 0.58, 0.22, 1 ], [ 0.64, 0.16, 1 ], [ 0.64, - 0.18, 1 ], [ 0.58, - 0.24, 1 ], [ 0, - 0.25, 1 ] ], z: 0.018, t: 0.028, e: 0.006, m: 'pad' } ],
		bars: [ 0.15, 0.1, - 0.12, - 0.17 ].map( y => [ 0, y, 1.1, 0.012, 'gloss', 0.018, 0.0012 ] ) },
	// Lancer Evo VI TME: the Momo airbag wheel: broad shoulders running into the side spokes, a silver ring with six bolts
	evo: { D: 0.38, rim: [ 0.014, 0.017 ], mat: 'leather', st: 0xa01c22, dish: 0.035, hub: 0.35, thumb: 0.22,
		plates: [
			{ o: [ [ 0, 0.34 ], [ 0.28, 0.32 ], [ 0.58, 0.22 ], [ 0.78, 0.18 ], ...ENDS( 0.2, - 0.12 ), [ 0.78, - 0.1 ], [ 0.54, - 0.2 ], [ 0.34, - 0.42 ], [ 0.22, - 0.65 ], [ 0.2, - 0.8 ], ...FOOT( 0.25 ) ], z: 0.012, t: 0.03, e: 0.009, dome: [ 0.014, 0.6 ], m: 'hide' } ],
		discs: [ [ 0, 0.02, 0.265, 0.005, 'silver', 0.025 ], [ 0, 0.02, 0.145, 0.006, 'pad', 0.029 ], ...bolts( 6, 0.205, 0.02, 0.0295, 'dark' ).map( ( [ x, y, ...r ] ) => [ x, y + 0.02, ...r ] ) ] },
	// Nissan 300ZX (Z32): one big soft pad falling from the middle to short side spokes and two legs at 5 and 7 o'clock, the
	// cruise control pod on the right
	zx: { D: 0.38, rim: [ 0.0135, 0.0165 ], mat: 'leather', st: 0x101011, dish: 0.04, hub: 0.4, thumb: 0.08,
		plates: [
			{ o: [ [ 0, 0.31 ], [ 0.24, 0.26 ], [ 0.48, 0.12 ], [ 0.72, 0.06 ], ...ENDS( 0.08, - 0.2 ), [ 0.78, - 0.19 ], [ 0.56, - 0.28 ], [ 0.47, - 0.45 ], [ 0.5, - 0.62 ], [ 0.63, - 0.76, 1 ], [ 0.34, - 0.92, 1 ], [ 0.26, - 0.76 ], [ 0.14, - 0.67 ], [ 0, - 0.65 ] ], z: 0.014, t: 0.032, e: 0.01, dome: [ 0.014, 0.65 ], m: 'pad' } ],
		discs: [ [ 0, 0.05, 0.1, 0.003, 'gloss', 0.026 ] ], bars: [ [ 0.53, - 0.05, 0.27, 0.09, 'gloss', 0.0175, 0.003 ], [ 0.47, - 0.05, 0.08, 0.045, 'dark', 0.0205, 0.002 ], [ 0.59, - 0.05, 0.08, 0.045, 'dark', 0.0205, 0.002 ] ] },
	// Celica GT-Four WRC (ST185): the works car's deep suede rally wheel: flat black plate, round holes in the spokes, six bolts
	celica: { D: 0.355, rim: [ 0.014, 0.0165 ], mat: 'suede', st: null, dish: 0.075, hub: 0.26, thumb: 0, mark: YEL,
		plates: [ { o: [ [ 0, 0.27 ], [ 0.18, 0.2 ], [ 0.3, 0.12 ], [ 0.6, 0.09 ], ...ENDS( 0.11, - 0.11 ), [ 0.6, - 0.09 ], [ 0.3, - 0.12 ], [ 0.14, - 0.25 ], [ 0.09, - 0.55 ], ...FOOT( 0.11 ) ], z: 0.0025, t: 0.005, e: 0.0012, m: 'plate', holes: [ ...both( [ [ 0.48, 0, 0.045, 0.045 ], [ 0.65, 0, 0.045, 0.045 ], [ 0.81, 0, 0.045, 0.045 ] ] ), [ 0, - 0.48, 0.045, 0.045 ], [ 0, - 0.65, 0.045, 0.045 ], [ 0, - 0.81, 0.045, 0.045 ] ] } ],
		discs: [ [ 0, 0, 0.14, 0.012, 'pad', 0.0025 ], ...bolts( 6, 0.2, 0.022, 0.0025, 'silver' ) ], qr: true },
	// Skyline GT-R R34: a shield-shaped airbag pad with square shoulders, bright metal pieces between it and the leather spokes
	r34: { D: 0.38, rim: [ 0.014, 0.017 ], mat: 'leather', st: 0x101011, dish: 0.04, hub: 0.35, thumb: 0.18,
		plates: [
			{ o: [ [ 0, 0.26 ], [ 0.4, 0.22 ], [ 0.68, 0.17 ], ...ENDS( 0.2, - 0.14 ), [ 0.7, - 0.11 ], [ 0.46, - 0.22 ], [ 0.3, - 0.46 ], [ 0.23, - 0.68 ], ...FOOT( 0.27 ) ], z: 0.006, t: 0.022, e: 0.007, m: 'hide' },
			{ o: [ [ 0, 0.34 ], [ 0.3, 0.31 ], [ 0.45, 0.24 ], [ 0.49, 0.08 ], [ 0.42, - 0.14 ], [ 0.27, - 0.36 ], [ 0.17, - 0.55 ], [ 0, - 0.58 ] ], z: 0.022, t: 0.032, e: 0.011, dome: [ 0.008, 0.6 ], m: 'pad' },
			{ o: [ [ 0.53, 0.165, 1 ], [ 0.66, 0.135, 1 ], [ 0.66, - 0.065, 1 ], [ 0.53, - 0.09, 1 ] ], whole: true, twice: true, z: 0.01, t: 0.006, e: 0.0015, m: 'silver' } ],
		discs: [ [ 0, 0.06, 0.13, 0.003, 'gloss', 0.029 ] ], rings: [ [ 0, 0.06, 0.13, 0.0012, 0x8e9197, 0.0315 ] ] },
	// GR Yaris Rally1: a suede rim filled by the big button plate
	gryaris: { D: 0.34, rim: [ 0.0145, 0.0165 ], mat: 'suede', st: null, dish: 0.05, hub: 0.6, thumb: 0, mark: YEL,
		plates: [
			{ o: [ [ 0, 0.1 ], [ 0.5, 0.1 ], ...ENDS( 0.1, - 0.12 ), [ 0.5, - 0.12 ], [ 0.14, - 0.6 ], ...FOOT( 0.12 ) ], z: - 0.006, t: 0.005, e: 0.0012, m: 'plate' },
			{ o: [ [ 0, 0.27 ], [ 0.2, 0.3 ], [ 0.42, 0.39 ], [ 0.6, 0.3 ], [ 0.65, 0.05 ], [ 0.56, - 0.24 ], [ 0.4, - 0.46 ], [ 0.26, - 0.64 ], [ 0, - 0.68 ] ], z: 0.012, t: 0.014, e: 0.003, m: 'carbon' } ],
		discs: [ [ 0, - 0.02, 0.13, 0.004, 'pad', 0.012 ] ], btnZ: 0.012,
		btn: [ ...[ [ - 0.43, 0.27, GRN ], [ 0.43, 0.27, RED ], [ - 0.55, 0.1, YEL ], [ 0.55, 0.1, BLU ], [ - 0.53, - 0.07, BLU ], [ 0.53, - 0.07, GRN ], [ - 0.44, - 0.25, RED ], [ 0.44, - 0.25, YEL ], [ - 0.31, - 0.42, WHT ], [ 0.31, - 0.42, WHT ], [ - 0.14, - 0.55, ORG ], [ 0.14, - 0.55, GRN ], [ - 0.27, 0.15, WHT ], [ 0.27, 0.15, ORG ] ] ],
		knobs: [ [ - 0.27, - 0.12 ], [ 0.27, - 0.12 ], [ 0, - 0.34 ] ], qr: true },
	// Ferrari F40: Momo's thin leather wheel: flat black plate with a round middle, six bolts, the yellow horn button
	f40: { D: 0.36, rim: [ 0.0135, 0.016 ], mat: 'leather', st: 0x101011, dish: 0.035, hub: 0.28, thumb: 0.08,
		plates: [ { o: [ [ 0, 0.28 ], [ 0.17, 0.22 ], [ 0.28, 0.12 ], [ 0.42, 0.085 ], [ 0.75, 0.085 ], ...ENDS( 0.11, - 0.11 ), [ 0.75, - 0.085 ], [ 0.42, - 0.085 ], [ 0.27, - 0.13 ], [ 0.15, - 0.24 ], [ 0.095, - 0.4 ], [ 0.095, - 0.75 ], ...FOOT( 0.12 ) ], z: 0.003, t: 0.007, e: 0.002, m: 'plate' } ],
		discs: [ [ 0, 0, 0.165, 0.006, 'dark', 0.003 ], [ 0, 0, 0.135, 0.003, 0xf0c400, 0.009 ], ...bolts( 6, 0.215, 0.018, 0.003, 'silver' ) ] },
	// VW Golf GTI 16V Mk2: the four-spoke GTI wheel with two round openings beside a square pad with slanting ribs
	golf2: { D: 0.38, rim: [ 0.014, 0.017 ], mat: 'leather', st: null, dish: 0.035, hub: 0.4, thumb: 0.05,
		plates: [
			{ o: [ [ 0, 0.18 ], [ 0.4, 0.17 ], [ 0.72, 0.19 ], ...ENDS( 0.26, 0 ), [ 0.83, - 0.02 ], [ 0.62, - 0.04 ], [ 0.43, - 0.14 ], [ 0.37, - 0.33 ], [ 0.45, - 0.51 ], [ 0.62, - 0.6 ], [ 0.78, - 0.6, 1 ], [ 0.5, - 0.85, 1 ], [ 0.36, - 0.7 ], [ 0.22, - 0.56 ], [ 0, - 0.53 ] ], z: 0.006, t: 0.024, e: 0.008, m: 'hide' },
			{ o: [ [ 0, 0.185, 1 ], [ 0.22, 0.18, 1 ], [ 0.25, 0.15, 1 ], [ 0.25, - 0.41, 1 ], [ 0.21, - 0.45, 1 ], [ 0, - 0.455, 1 ] ], z: 0.017, t: 0.022, e: 0.005, m: 'pad' } ],
		bars: [ - 4, - 3, - 2, - 1, 0, 1, 2, 3 ].map( i => [ 0, - 0.105 + i * 0.062, 0.42, 0.01, 'gloss', 0.017, 0.0011, 0.22 ] ) },
	// BMW M3 E36: the M airbag sports wheel: a triangular pad, narrow lower spoke, M tricolour stitching
	m3e36: { D: 0.38, rim: [ 0.015, 0.0185 ], mat: 'leather', st: 0x1c1c1e, m: true, dish: 0.04, hub: 0.35, thumb: 0.22, thumbAt: 0.3,
		plates: [
			{ o: [ [ 0, 0.26 ], [ 0.4, 0.23 ], [ 0.68, 0.16 ], ...ENDS( 0.17, - 0.13 ), [ 0.76, - 0.12 ], [ 0.54, - 0.22 ], [ 0.33, - 0.42 ], [ 0.18, - 0.6 ], [ 0.14, - 0.76 ], ...FOOT( 0.18 ) ], z: 0.006, t: 0.022, e: 0.007, m: 'hide' },
			{ o: [ [ 0, 0.3 ], [ 0.32, 0.27 ], [ 0.54, 0.18 ], [ 0.6, 0.06 ], [ 0.5, - 0.1 ], [ 0.3, - 0.33 ], [ 0.15, - 0.52 ], [ 0, - 0.56 ] ], z: 0.022, t: 0.032, e: 0.011, dome: [ 0.01, 0.6 ], m: 'pad' } ],
		discs: [ [ 0, 0.06, 0.125, 0.003, 'gloss', 0.031 ] ], bars: [ [ 0, - 0.68, 0.16, 0.014, 'dark', 0.006, 0.001 ], [ 0, - 0.72, 0.16, 0.014, 'dark', 0.006, 0.001 ], [ 0, - 0.83, 0.12, 0.06, 'gloss', 0.006, 0.0014 ] ] },
	// BMW M3 E46: the three-spoke M sports wheel: small round pad, two level spokes, one narrow split spoke down
	m3e46: { D: 0.375, rim: [ 0.0155, 0.019 ], mat: 'leather', st: 0x1c1c1e, m: true, dish: 0.04, hub: 0.35, thumb: 0.22, thumbAt: 0.3,
		plates: [
			{ o: [ [ 0, 0.27 ], [ 0.3, 0.23 ], [ 0.6, 0.12 ], ...ENDS( 0.12, - 0.12 ), [ 0.7, - 0.12 ], [ 0.45, - 0.2 ], [ 0.27, - 0.36 ], [ 0.14, - 0.56 ], [ 0.12, - 0.76 ], ...FOOT( 0.13 ) ], z: 0.006, t: 0.022, e: 0.007, m: 'hide' },
			{ o: [ [ 0, 0.3 ], [ 0.24, 0.26 ], [ 0.38, 0.13 ], [ 0.4, 0 ], [ 0.34, - 0.16 ], [ 0.2, - 0.3 ], [ 0, - 0.36 ] ], z: 0.022, t: 0.03, e: 0.011, dome: [ 0.01, 0.6 ], m: 'pad' } ],
		discs: [ [ 0, 0.02, 0.11, 0.003, 'gloss', 0.031 ] ], bars: [ [ 0, - 0.72, 0.1, 0.02, 'dark', 0.006, 0.001 ] ] },
	// Lancia Stratos: a small suede rim on three plain black spokes, plain horn button
	stratos: { D: 0.35, rim: [ 0.0145, 0.0165 ], mat: 'suede', st: null, dish: 0.07, hub: 0.26, thumb: 0,
		plates: [ { o: [ [ 0, 0.27 ], [ 0.2, 0.2 ], [ 0.32, 0.08 ], [ 0.6, 0.06 ], ...ENDS( 0.07, - 0.07 ), [ 0.6, - 0.06 ], [ 0.3, - 0.12 ], [ 0.16, - 0.26 ], [ 0.08, - 0.55 ], ...FOOT( 0.08 ) ], z: 0.0025, t: 0.005, e: 0.0012, m: 'plate' } ],
		discs: [ [ 0, 0, 0.2, 0.016, 'pad', 0.0025 ] ] },
	// Mercedes 190E 2.5-16 Evo II: the big soft airbag wheel: a wide pad arched over the top, side spokes, two splayed legs
	evo190: { D: 0.395, rim: [ 0.0135, 0.0165 ], mat: 'leather', st: 0x101011, dish: 0.04, hub: 0.4, thumb: 0.06,
		plates: [
			{ o: [ [ 0, 0.27 ], [ 0.42, 0.23 ], [ 0.72, 0.16 ], ...ENDS( 0.15, - 0.14 ), [ 0.8, - 0.14 ], [ 0.62, - 0.22 ], [ 0.55, - 0.38 ], [ 0.6, - 0.55 ], [ 0.75, - 0.64, 1 ], [ 0.5, - 0.86, 1 ], [ 0.38, - 0.72 ], [ 0.22, - 0.62 ], [ 0, - 0.6 ] ], z: 0.008, t: 0.024, e: 0.008, m: 'hide' },
			{ o: [ [ 0, 0.28 ], [ 0.38, 0.25 ], [ 0.54, 0.17 ], [ 0.55, 0 ], [ 0.46, - 0.25 ], [ 0.36, - 0.46 ], [ 0.2, - 0.55 ], [ 0, - 0.56 ] ], z: 0.024, t: 0.034, e: 0.012, dome: [ 0.01, 0.65 ], m: 'pad' } ],
		rings: [ [ 0, - 0.06, 0.15, 0.0014, 0xb9bcc2, 0.0335 ] ] },
	// Audi RS2: the airbag sports wheel: a round cover ringed by eight studs in a heavy triangular body
	rs2: { D: 0.38, rim: [ 0.0145, 0.0175 ], mat: 'leather', st: 0x101011, dish: 0.04, hub: 0.38, thumb: 0.16,
		plates: [ { o: [ [ 0, 0.4 ], [ 0.26, 0.37 ], [ 0.5, 0.25 ], [ 0.72, 0.18 ], ...ENDS( 0.2, - 0.15 ), [ 0.76, - 0.14 ], [ 0.56, - 0.28 ], [ 0.38, - 0.5 ], [ 0.26, - 0.7 ], ...FOOT( 0.25 ) ], z: 0.014, t: 0.032, e: 0.01, dome: [ 0.012, 0.6 ], m: 'hide' } ],
		discs: [ [ 0, 0, 0.345, 0.0045, 'pad', 0.022 ], [ 0, 0, 0.225, 0.0025, 'hide', 0.0265 ], ...bolts( 8, 0.285, 0.018, 0.0265, 'dark', Math.PI / 8 ) ], rings: [ [ 0, 0, 0.35, 0.0012, 0x050506, 0.023 ] ], bars: [ [ 0, - 0.78, 0.15, 0.1, 'silver', 0.0115, 0.002 ] ] },
	// BMW M5 E39: the M multifunction wheel: round-shouldered pad, switch pods in the side spokes, M tricolour stitching
	m5e39: { D: 0.385, rim: [ 0.0155, 0.0185 ], mat: 'leather', st: 0x1c1c1e, m: true, dish: 0.04, hub: 0.36, thumb: 0.24, thumbAt: 0.32,
		plates: [
			{ o: [ [ 0, 0.27 ], [ 0.46, 0.26 ], [ 0.74, 0.2 ], ...ENDS( 0.2, - 0.16 ), [ 0.78, - 0.17 ], [ 0.56, - 0.34 ], [ 0.36, - 0.56 ], [ 0.24, - 0.74 ], ...FOOT( 0.25 ) ], z: 0.006, t: 0.024, e: 0.007, m: 'hide' },
			{ o: [ [ 0, 0.35 ], [ 0.28, 0.32 ], [ 0.46, 0.2 ], [ 0.5, 0.02 ], [ 0.42, - 0.22 ], [ 0.27, - 0.44 ], [ 0.14, - 0.58 ], [ 0, - 0.61 ] ], z: 0.024, t: 0.034, e: 0.012, dome: [ 0.01, 0.6 ], m: 'pad' },
			{ o: [ [ 0.55, 0.19, 1 ], [ 0.76, 0.16, 1 ], [ 0.76, - 0.07, 1 ], [ 0.55, - 0.13, 1 ] ], whole: true, twice: true, z: 0.01, t: 0.006, e: 0.002, m: 'gloss' } ],
		discs: [ [ 0, 0.07, 0.125, 0.003, 'gloss', 0.033 ] ], bars: both( [ [ 0.61, 0.09, 0.075, 0.06, 'pad', 0.01, 0.002 ], [ 0.7, 0.08, 0.075, 0.06, 'pad', 0.01, 0.002 ], [ 0.61, 0, 0.075, 0.06, 'pad', 0.01, 0.002 ], [ 0.7, 0, 0.075, 0.06, 'pad', 0.01, 0.002 ] ] ).concat( [ [ 0, - 0.8, 0.15, 0.06, 'gloss', 0.006, 0.0014 ] ] ) },
	// Toyota Supra MK4 (JZA80): the three-spoke airbag wheel: one soft Y, arched over the top, deep curves into the lower spoke,
	// the leather of the rim reaching in over the ends of the spokes
	supra: { D: 0.38, rim: [ 0.0145, 0.017 ], mat: 'leather', st: 0x101011, dish: 0.04, hub: 0.36, thumb: 0.1,
		plates: [
			{ o: [ [ 0, 0.22 ], [ 0.4, 0.15 ], [ 0.7, 0.12 ], ...ENDS( 0.17, - 0.2 ), [ 0.72, - 0.15 ], [ 0.5, - 0.25 ], [ 0.31, - 0.47 ], [ 0.2, - 0.7 ], ...FOOT( 0.25 ) ], z: 0.005, t: 0.024, e: 0.009, m: 'hide' },
			{ o: [ [ 0, 0.31 ], [ 0.2, 0.28 ], [ 0.4, 0.18 ], [ 0.58, 0.125 ], [ 0.69, 0.115, 1 ], [ 0.68, - 0.145, 1 ], [ 0.56, - 0.19 ], [ 0.4, - 0.33 ], [ 0.26, - 0.54 ], [ 0.19, - 0.73, 1 ], [ 0, - 0.745, 1 ] ], z: 0.0135, t: 0.032, e: 0.01, dome: [ 0.016, 0.6 ], m: 'pad' } ] },
	// Lancia Delta Integrale Group A (Martini): the works Momo: two spokes only, suede, a silver hub ring with six bolts
	delta: { D: 0.355, rim: [ 0.0145, 0.0165 ], mat: 'suede', st: null, dish: 0.06, hub: 0.3, thumb: 0, mark: YEL,
		plates: [ { o: [ [ 0, 0.31 ], [ 0.2, 0.27 ], [ 0.33, 0.15 ], [ 0.5, 0.06 ], [ 0.75, 0.05 ], ...ENDS( 0.09, - 0.17 ), [ 0.75, - 0.17 ], [ 0.5, - 0.18 ], [ 0.33, - 0.23 ], [ 0.18, - 0.3 ], [ 0, - 0.33 ] ], z: 0.003, t: 0.006, e: 0.0015, m: 'plate' } ],
		discs: [ [ 0, 0, 0.25, 0.005, 'silver', 0.003 ], [ 0, 0, 0.135, 0.01, 'pad', 0.008 ], ...bolts( 6, 0.195, 0.02, 0.008, 'dark' ) ], qr: true },
	// Audi Sport Quattro S1 E2: the works car's dished wheel: plain tapering spokes, round leather middle, a white top stripe
	quattro: { D: 0.36, rim: [ 0.013, 0.0155 ], mat: 'leather', st: 0x101011, dish: 0.07, hub: 0.3, thumb: 0, mark: 0xeeeeee,
		plates: [ { o: [ [ 0, 0.31 ], [ 0.2, 0.25 ], [ 0.31, 0.13 ], [ 0.6, 0.07 ], ...ENDS( 0.07, - 0.07 ), [ 0.6, - 0.07 ], [ 0.31, - 0.13 ], [ 0.17, - 0.27 ], [ 0.09, - 0.55 ], ...FOOT( 0.08 ) ], z: 0.0025, t: 0.005, e: 0.0012, m: 'steel' } ],
		discs: [ [ 0, 0, 0.24, 0.018, 'pad', 0.0025 ], [ 0, 0, 0.13, 0.003, 'gloss', 0.0205 ] ], rings: [ [ 0, 0, 0.13, 0.0012, 0x9a9da3, 0.023 ] ] },
	// Peugeot 205 T16 Pikes Peak: a thick rim on three broad plain spokes that widen to the rim
	pikes: { D: 0.355, rim: [ 0.0155, 0.0175 ], mat: 'suede', st: null, dish: 0.07, hub: 0.26, thumb: 0,
		plates: [ { o: [ [ 0, 0.25 ], [ 0.2, 0.18 ], [ 0.34, 0.11 ], [ 0.6, 0.12 ], ...ENDS( 0.18, - 0.18 ), [ 0.6, - 0.11 ], [ 0.34, - 0.11 ], [ 0.17, - 0.24 ], [ 0.12, - 0.45 ], [ 0.13, - 0.65 ], ...FOOT( 0.19 ) ], z: 0.0025, t: 0.005, e: 0.0012, m: 'plate' } ],
		discs: [ [ 0, 0, 0.16, 0.012, 'pad', 0.0025 ], ...bolts( 6, 0.205, 0.02, 0.0025, 'silver', 0 ) ] },
	// Plymouth Hemi 'Cuda (1971): the Rallye wheel: thin woodgrain rim, brushed spokes at 10, 2 and 6 o'clock with one long slot
	// each, a black drum of a hub
	cuda: { D: 0.385, rim: [ 0.0105, 0.0125 ], mat: 'wood', st: null, dish: 0.075, hub: 0.3, thumb: 0,
		plates: [ 20, 160, 270 ].map( rot => ( { o: [ [ 0.12, 0.12, 1 ], [ 0.4, 0.105, 1 ], [ 0.99, 0.08, 1 ], [ 0.99, - 0.08, 1 ], [ 0.4, - 0.105, 1 ], [ 0.12, - 0.12, 1 ] ], whole: true, rot, z: 0.0025, t: 0.005, e: 0.0015, m: 'brushed', holes: [ [ 0.62, 0, 0.2, 0.042 ] ] } ) ),
		discs: [ [ 0, 0, 0.3, 0.004, 'brushed', 0.002 ], [ 0, 0, 0.25, 0.032, 'pad', 0.004 ], [ 0, 0, 0.17, 0.003, 'gloss', 0.036 ] ], rings: [ [ 0, 0, 0.245, 0.0022, 0xc9ccd1, 0.036 ], [ 0, 0, 0.17, 0.0011, 0xc9ccd1, 0.0385 ] ] },
	// Ford Fiesta WRC (Tänak): suede, a black winged plate with M-Sport's switches in the wings, the open quick release
	fiesta: { D: 0.345, rim: [ 0.0145, 0.0165 ], mat: 'suede', st: null, dish: 0.05, hub: 0.6, thumb: 0, mark: YEL,
		plates: [ { o: [ [ 0, 0.2 ], [ 0.16, 0.24 ], [ 0.3, 0.36 ], [ 0.56, 0.36 ], [ 0.66, 0.22 ], [ 0.78, 0.12 ], ...ENDS( 0.12, - 0.1 ), [ 0.74, - 0.12 ], [ 0.56, - 0.22 ], [ 0.38, - 0.36 ], [ 0.23, - 0.52 ], [ 0.13, - 0.7 ], ...FOOT( 0.13 ) ], z: 0.004, t: 0.007, e: 0.0016, m: 'plate' } ],
		discs: [ [ 0, 0, 0.17, 0.004, 'dark', 0.004 ], [ 0, 0, 0.11, 0.003, 0x8a6a1c, 0.008 ] ], rings: [ [ 0, 0, 0.165, 0.003, 0xc9921a, 0.008 ] ], btnZ: 0.004,
		btn: [ [ - 0.36, 0.26, RED ], [ - 0.52, 0.25, WHT ], [ - 0.36, 0.1, GRN ], [ - 0.52, 0.09, BLU ], [ - 0.4, - 0.07, YEL ], [ 0.36, 0.26, BLU ], [ 0.52, 0.25, RED ], [ 0.36, 0.1, WHT ], [ 0.52, 0.09, GRN ], [ 0.4, - 0.07, ORG ], [ - 0.16, - 0.36, WHT ], [ 0.16, - 0.36, RED ] ], qr: true },
	// Škoda Fabia RS Rally2 (Virves): suede, a shield-shaped plate edged with coloured buttons, round spokes' ends behind it
	fabia: { D: 0.35, rim: [ 0.0145, 0.0165 ], mat: 'suede', st: null, dish: 0.055, hub: 0.6, thumb: 0, mark: YEL,
		plates: [
			{ o: [ [ 0, 0.1 ], [ 0.4, 0.1 ], ...ENDS( 0.1, - 0.1 ), [ 0.5, - 0.1 ], [ 0.12, - 0.5 ], ...FOOT( 0.11 ) ], z: - 0.006, t: 0.005, e: 0.0012, m: 'steel' },
			{ o: [ [ 0, 0.37 ], [ 0.36, 0.38 ], [ 0.56, 0.28 ], [ 0.58, 0.08 ], [ 0.46, - 0.2 ], [ 0.3, - 0.46 ], [ 0.15, - 0.62 ], [ 0, - 0.65 ] ], z: 0.012, t: 0.014, e: 0.003, m: 'pad' } ],
		discs: [ [ 0, 0.03, 0.17, 0.0025, 'gloss', 0.012 ] ], rings: [ [ 0, 0.03, 0.17, 0.001, 0x8e9197, 0.014 ] ], btnZ: 0.012,
		btn: [ [ - 0.43, 0.26, YEL ], [ 0.43, 0.26, BLU ], [ - 0.48, 0.1, BLU ], [ 0.48, 0.1, RED ], [ - 0.4, - 0.08, GRN ], [ 0.4, - 0.08, WHT ], [ - 0.3, - 0.26, ORG ], [ 0.3, - 0.26, GRN ], [ - 0.17, - 0.44, RED ], [ 0.17, - 0.44, YEL ], [ 0, - 0.54, BLU ], [ - 0.16, 0.29, WHT ], [ 0.16, 0.29, WHT ] ], knobs: [ [ 0, - 0.3 ] ], qr: true },
	// Hyundai i20 N Rally1 (Tänak): suede, a black plate with two horns of switches under the display, a red top stripe
	i20: { D: 0.34, rim: [ 0.015, 0.0165 ], mat: 'suede', st: null, dish: 0.05, hub: 0.6, thumb: 0, mark: RED,
		plates: [ { o: [ [ 0, 0.08 ], [ 0.17, 0.11 ], [ 0.27, 0.27 ], [ 0.4, 0.38 ], [ 0.58, 0.32 ], [ 0.65, 0.16 ], [ 0.8, 0.08 ], ...ENDS( 0.1, - 0.14 ), [ 0.74, - 0.15 ], [ 0.6, - 0.3 ], [ 0.44, - 0.48 ], [ 0.3, - 0.58 ], [ 0.2, - 0.72 ], ...FOOT( 0.2 ) ], z: 0.006, t: 0.01, e: 0.0025, m: 'carbon' } ],
		discs: [ [ 0, - 0.14, 0.13, 0.004, 'pad', 0.006 ] ], btnZ: 0.006,
		btn: [ [ - 0.41, 0.27, RED ], [ 0.41, 0.27, BLU ], [ - 0.53, 0.18, WHT ], [ 0.53, 0.18, YEL ], [ - 0.38, 0.11, GRN ], [ 0.38, 0.11, RED ], [ - 0.5, 0, BLU ], [ 0.5, 0, GRN ], [ - 0.42, - 0.17, YEL ], [ 0.42, - 0.17, WHT ], [ - 0.3, - 0.36, WHT ], [ 0.3, - 0.36, ORG ] ], knobs: [ [ - 0.1, - 0.42 ], [ 0.1, - 0.42 ] ], qr: true },
	// Opel Omega 3000: the four-spoke leather wheel with its wide flat pad (no maker's mark)
	omega: { D: 0.385, rim: [ 0.014, 0.017 ], mat: 'leather', st: 0x101011, dish: 0.04, hub: 0.4, thumb: 0.06,
		plates: [
			{ o: [ [ 0, 0.2 ], [ 0.42, 0.19 ], [ 0.72, 0.13 ], ...ENDS( 0.1, - 0.1 ), [ 0.76, - 0.13 ], [ 0.6, - 0.24 ], [ 0.62, - 0.42 ], [ 0.74, - 0.64, 1 ], [ 0.6, - 0.78, 1 ], [ 0.42, - 0.56 ], [ 0.24, - 0.42 ], [ 0, - 0.4 ] ], z: 0.006, t: 0.022, e: 0.007, m: 'hide' },
			{ o: [ [ 0, 0.25 ], [ 0.36, 0.23 ], [ 0.5, 0.15 ], [ 0.52, - 0.12 ], [ 0.42, - 0.3 ], [ 0.22, - 0.36 ], [ 0, - 0.37 ] ], z: 0.022, t: 0.032, e: 0.01, dome: [ 0.008, 0.6 ], m: 'pad' } ] },
	// Saab 900 Turbo 16S (RBM): the Nardi Classic of the seller's photos (img-8273, img-8275): black leather rim, three flat brushed
	// steel spokes (the side ones just under level, one down), a black hub with a plain blue horn button (no badge)
	saab900: { D: 0.372, rim: [ 0.014, 0.016 ], mat: 'leather', st: 0x101011, dish: 0.06, hub: 0.3, thumb: 0,
		plates: [ 348, 192, 270 ].map( rot => ( { o: [ [ 0.16, 0.15, 1 ], [ 0.5, 0.12, 1 ], [ 0.99, 0.085, 1 ], [ 0.99, - 0.085, 1 ], [ 0.5, - 0.12, 1 ], [ 0.16, - 0.15, 1 ] ], whole: true, rot, z: 0.003, t: 0.005, e: 0.0015, m: 'brushed' } ) ),
		discs: [ [ 0, 0, 0.25, 0.004, 'brushed', 0.003 ], [ 0, 0, 0.205, 0.03, 'pad', 0.006 ], [ 0, 0, 0.14, 0.003, 0x1d3f94, 0.036 ] ], rings: [ [ 0, 0, 0.142, 0.0015, 0xc9ccd1, 0.037 ] ] },
	// GMC Vandura (1983): GM's plain two-spoke truck wheel: a thin hard rim, one broad padded bar across, level with the middle,
	// a flat horn pad on it (no maker's mark)
	vandura: { D: 0.4, rim: [ 0.0125, 0.0145 ], mat: 'leather', st: null, dish: 0.07, hub: 0.34, thumb: 0,
		plates: [
			{ o: [ [ 0, 0.2 ], [ 0.4, 0.19 ], [ 0.72, 0.12 ], ...ENDS( 0.09, - 0.09 ), [ 0.74, - 0.13 ], [ 0.5, - 0.25 ], [ 0.28, - 0.32 ], [ 0, - 0.34 ] ], z: 0.006, t: 0.022, e: 0.007, m: 'hide' },
			{ o: [ [ 0, 0.15 ], [ 0.36, 0.14 ], [ 0.46, 0.08 ], [ 0.46, - 0.12 ], [ 0.34, - 0.22 ], [ 0, - 0.25 ] ], z: 0.022, t: 0.03, e: 0.009, dome: [ 0.006, 0.6 ], m: 'pad' } ] },
	// VW Golf R32 Mk4: the airbag sports wheel: a round-cornered triangular pad, a metal plate in the broad lower spoke
	golf4: { D: 0.38, rim: [ 0.0155, 0.018 ], mat: 'leather', st: 0x2a2a2c, dish: 0.04, hub: 0.36, thumb: 0.24, thumbAt: 0.3,
		plates: [
			{ o: [ [ 0, 0.28 ], [ 0.4, 0.26 ], [ 0.68, 0.18 ], ...ENDS( 0.18, - 0.18 ), [ 0.78, - 0.19 ], [ 0.58, - 0.34 ], [ 0.4, - 0.56 ], [ 0.3, - 0.76 ], ...FOOT( 0.33 ) ], z: 0.006, t: 0.024, e: 0.008, m: 'hide' },
			{ o: [ [ 0, 0.34 ], [ 0.3, 0.31 ], [ 0.52, 0.2 ], [ 0.56, 0.04 ], [ 0.46, - 0.16 ], [ 0.32, - 0.4 ], [ 0.18, - 0.56 ], [ 0, - 0.59 ] ], z: 0.024, t: 0.034, e: 0.012, dome: [ 0.012, 0.6 ], m: 'pad' } ],
		discs: [ [ 0, 0, 0.165, 0.003, 'gloss', 0.035 ] ], rings: [ [ 0, 0, 0.165, 0.002, 0xc4c7cc, 0.0375 ] ], bars: [ [ 0, - 0.8, 0.3, 0.1, 'silver', 0.006, 0.0025 ] ] },
	// Hyundai Ioniq 5 N NPX1: the N wheel: a six-sided pad, switch blocks in the side spokes, the two round N buttons hanging
	// under them, a lower spoke split in two, the blue and the orange lever over the spokes
	ioniq5n: { D: 0.37, rim: [ 0.0155, 0.018 ], mat: 'suede', st: 0x8fbbdd, dish: 0.035, hub: 0.36, thumb: 0.18,
		plates: [
			{ o: [ [ 0, 0.2 ], [ 0.4, 0.19 ], [ 0.74, 0.19 ], ...ENDS( 0.2, - 0.14 ), [ 0.74, - 0.15 ], [ 0.46, - 0.16 ], [ 0.3, - 0.34 ], [ 0.21, - 0.58 ], [ 0.21, - 0.8 ], ...FOOT( 0.26 ) ], z: 0.004, t: 0.02, e: 0.005, m: 'gloss', holes: [ [ 0, - 0.7, 0.075, 0.17 ] ] },
			{ o: [ [ 0, 0.27 ], [ 0.2, 0.26 ], [ 0.32, 0.19 ], [ 0.38, 0.02 ], [ 0.33, - 0.22 ], [ 0.2, - 0.37 ], [ 0, - 0.4 ] ], z: 0.024, t: 0.034, e: 0.011, dome: [ 0.008, 0.45 ], m: 'pad' },
			{ o: [ [ 0.44, 0.15, 1 ], [ 0.82, 0.14, 1 ], [ 0.82, - 0.09, 1 ], [ 0.44, - 0.11, 1 ] ], whole: true, twice: true, z: 0.01, t: 0.008, e: 0.002, m: 'pad' } ],
		discs: both( [ [ 0.46, - 0.31, 0.105, 0.014, 'dark', - 0.002 ], [ 0.46, - 0.31, 0.075, 0.003, 'gloss', 0.012 ] ] ), rings: both( [ [ 0.46, - 0.31, 0.092, 0.0018, 0xc4c7cc, 0.013 ] ] ),
		bars: [ ...both( [ [ 0.53, 0.075, 0.11, 0.06, 'gloss', 0.01, 0.0025 ], [ 0.53, - 0.025, 0.11, 0.06, 'gloss', 0.01, 0.0025 ], [ 0.7, 0.025, 0.13, 0.15, 'gloss', 0.01, 0.0025 ] ] ), [ - 0.63, 0.25, 0.26, 0.075, 0x9fc4e8, - 0.006, 0.006 ], [ 0.63, 0.25, 0.26, 0.075, 0xf0551c, - 0.006, 0.006 ] ] },
	// Hyundai N Vision 74: a flat-bottomed suede wheel filled by a carbon shield, two buttons at the top, two low down
	nvision74: { D: 0.36, rim: [ 0.0155, 0.0175 ], mat: 'suede', st: null, dish: 0.04, hub: 0.6, thumb: 0.12, mark: 0x8fbbdd, flat: 0.84,
		plates: [ { o: [ [ 0, 0.27 ], [ 0.3, 0.33 ], [ 0.52, 0.31 ], [ 0.72, 0.2 ], ...ENDS( 0.18, - 0.2 ), [ 0.74, - 0.2 ], [ 0.58, - 0.32 ], [ 0.44, - 0.52 ], [ 0.34, - 0.72 ], [ 0.34, - 0.84, 1 ], [ 0, - 0.84, 1 ] ], z: 0.006, t: 0.012, e: 0.004, m: 'carbon' } ],
		discs: [ [ 0, 0.02, 0.15, 0.003, 'gloss', 0.006 ] ], btnZ: 0.006,
		btn: [ [ - 0.56, 0.16, RED, 0.0085 ], [ 0.56, 0.16, RED, 0.0085 ], [ - 0.56, - 0.04, 0x8fbbdd, 0.0085 ], [ 0.56, - 0.04, 0x8fbbdd, 0.0085 ], [ - 0.26, - 0.4, 0x2fb3a0, 0.0075 ], [ 0.26, - 0.4, 0x2fb3a0, 0.0075 ] ] },
};

// ---------- textures (made once) ----------
let TEX = null;
function canvas( w, h ) { const c = document.createElement( 'canvas' ); c.width = w; c.height = h; return c; }
function tex( c, rep ) {

	const t = new THREE.CanvasTexture( c );
	t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
	if ( rep ) t.repeat.set( rep[ 0 ], rep[ 1 ] );
	return t;

}

function textures() {

	if ( TEX ) return TEX;
	// leather grain: small cells (bump)
	const g = canvas( 128, 128 ), x = g.getContext( '2d' );
	x.fillStyle = '#808080'; x.fillRect( 0, 0, 128, 128 );
	let s = 7; const rnd = () => ( s = ( s * 16807 ) % 2147483647 ) / 2147483647;
	for ( let i = 0; i < 900; i ++ ) { const v = 90 + rnd() * 90 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc( rnd() * 128, rnd() * 128, 1 + rnd() * 2.2, 0, TAU ); x.fill(); }
	// suede: fine fibre noise
	const sd = canvas( 128, 128 ), y = sd.getContext( '2d' ), img = y.createImageData( 128, 128 );
	for ( let i = 0; i < img.data.length; i += 4 ) { const v = 110 + rnd() * 60 | 0; img.data[ i ] = img.data[ i + 1 ] = img.data[ i + 2 ] = v; img.data[ i + 3 ] = 255; }
	y.putImageData( img, 0, 0 );
	// wood: dark lines along the rim (u)
	const wd = canvas( 512, 64 ), z = wd.getContext( '2d' );
	z.fillStyle = '#7a3e18'; z.fillRect( 0, 0, 512, 64 );
	for ( let i = 0; i < 46; i ++ ) {

		const y0 = rnd() * 64, a = 0.15 + rnd() * 0.35; z.strokeStyle = `rgba(40,14,4,${a})`; z.lineWidth = 0.6 + rnd() * 2.2; z.beginPath();
		for ( let u = 0; u <= 512; u += 8 ) z.lineTo( u, y0 + Math.sin( u * 0.02 + i ) * 3 + Math.sin( u * 0.07 + i * 3 ) * 1.2 );
		z.stroke();

	}

	// carbon twill
	const cb = canvas( 64, 64 ), w = cb.getContext( '2d' );
	for ( let i = 0; i < 8; i ++ ) for ( let j = 0; j < 8; j ++ ) {

		const on = ( i + j ) % 4 < 2; const gr = w.createLinearGradient( i * 8, j * 8, i * 8 + ( on ? 8 : 0 ), j * 8 + ( on ? 0 : 8 ) );
		gr.addColorStop( 0, on ? '#2c2d30' : '#131416' ); gr.addColorStop( 1, on ? '#18191b' : '#26272a' );
		w.fillStyle = gr; w.fillRect( i * 8, j * 8, 8, 8 );

	}

	// brushed metal: streaks
	const br = canvas( 256, 16 ), v = br.getContext( '2d' );
	v.fillStyle = '#c4c7cc'; v.fillRect( 0, 0, 256, 16 );
	for ( let i = 0; i < 60; i ++ ) { v.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '90,95,100'},${0.15 + rnd() * 0.2})`; v.fillRect( 0, rnd() * 16, 256, 0.6 ); }
	TEX = { grain: tex( g ), suede: tex( sd ), wood: tex( wd ), carbon: tex( cb, [ 1.5, 1.5 ] ), brushed: tex( br ) };
	TEX.wood.colorSpace = TEX.carbon.colorSpace = TEX.brushed.colorSpace = THREE.SRGBColorSpace;
	return TEX;

}

// ---------- geometry ----------
// rim: a tube swept round the wheel; section an ellipse (a in the plane, b along the axis), swelling into thumb rests
function rimGeometry( R, a, b, thick, segs = 192, rad = 20, flat = null ) {

	const n = ( segs + 1 ) * ( rad + 1 ), P = new Float32Array( n * 3 ), Nn = new Float32Array( n * 3 ), U = new Float32Array( n * 2 ), I = [];
	let k = 0;
	for ( let i = 0; i <= segs; i ++ ) {

		const t = i / segs * TAU, ex = Math.cos( t ), ey = Math.sin( t ), s = thick( t ), Rt = flat ? R * flat( t ) : R;
		for ( let j = 0; j <= rad; j ++ ) {

			const f = j / rad * TAU, c = Math.cos( f ), sn = Math.sin( f );
			// a slightly squarer section on the driver's side (sn > 0), as a gripped rim is
			const sq = 1 + 0.08 * Math.max( 0, sn ) * Math.abs( c );
			const r = a * ( c < 0 ? s : 1 + ( s - 1 ) * 0.2 ) * c * sq, h = b * s * sn;
			P[ k * 3 ] = ( Rt + r ) * ex; P[ k * 3 + 1 ] = ( Rt + r ) * ey; P[ k * 3 + 2 ] = h;
			let nx = c / a, nz = sn / b; const l = Math.hypot( nx, nz ); nx /= l; nz /= l;
			Nn[ k * 3 ] = nx * ex; Nn[ k * 3 + 1 ] = nx * ey; Nn[ k * 3 + 2 ] = nz;
			U[ k * 2 ] = i / segs * 24; U[ k * 2 + 1 ] = j / rad;
			k ++;

		}

	}

	for ( let i = 0; i < segs; i ++ ) for ( let j = 0; j < rad; j ++ ) {

		const p = i * ( rad + 1 ) + j, q = p + rad + 1;
		I.push( p, q, p + 1, q, q + 1, p + 1 );

	}

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.BufferAttribute( P, 3 ) );
	g.setAttribute( 'normal', new THREE.BufferAttribute( Nn, 3 ) );
	g.setAttribute( 'uv', new THREE.BufferAttribute( U, 2 ) );
	g.setIndex( I );
	return g;

}

// the outline of a plate, in metres: smooth runs (centripetal Catmull-Rom) between the corner points
function outline( p, R ) {

	let pts = p.o.map( q => [ q[ 0 ], q[ 1 ], !! q[ 2 ] ] );
	if ( ! p.whole ) pts = pts.concat( pts.filter( q => q[ 0 ] > 1e-6 ).reverse().map( q => [ - q[ 0 ], q[ 1 ], q[ 2 ] ] ) );
	const n = pts.length, v = pts.map( q => new THREE.Vector3( q[ 0 ] * R, q[ 1 ] * R, 0 ) ), out = [];
	const per = k => Math.max( 4, Math.round( k / 0.004 ) ); // a point every 4 mm
	const s0 = pts.findIndex( q => q[ 2 ] );
	if ( s0 < 0 ) { const c = new THREE.CatmullRomCurve3( v, true ); return c.getSpacedPoints( per( c.getLength() ) ).slice( 0, - 1 ); }
	for ( let i = 0; i < n; ) {

		const run = [ v[ ( s0 + i ) % n ] ]; let j = i + 1;
		for ( ; j <= n; j ++ ) { run.push( v[ ( s0 + j ) % n ] ); if ( pts[ ( s0 + j ) % n ][ 2 ] ) break; }
		if ( run.length === 2 ) out.push( run[ 0 ] );
		else { const c = new THREE.CatmullRomCurve3( run, false ); out.push( ...c.getSpacedPoints( per( c.getLength() ) ).slice( 0, - 1 ) ); }
		i = j;

	}
	return out;

}

const TESS = new TessellateModifier( 0.016, 16 );
// a plate cut from its outline with rounded edges, laid on the dish (depth), bulging by its dome
function plateGeometry( p, R, surf, sx = 1 ) {

	let pts = outline( p, R ).map( q => new THREE.Vector2( q.x * sx, q.y ) );
	if ( THREE.ShapeUtils.isClockWise( pts ) ) pts.reverse();
	const sh = new THREE.Shape( pts ), e = p.e;
	for ( const [ x, y, rx, ry ] of p.holes || [] ) { // a slot with round ends, or a circle

		const h = new THREE.Path(), X = x * R, Y = y * R, a = rx * R, b = ry * R, r = Math.min( a, b ), dx = a - r, dy = b - r;
		for ( let i = 0; i < 40; i ++ ) { const t = - i / 40 * TAU, c = Math.cos( t ), s = Math.sin( t ), px = X + r * c + Math.sign( Math.abs( c ) < 1e-9 ? 0 : c ) * dx, py = Y + r * s + Math.sign( Math.abs( s ) < 1e-9 ? 0 : s ) * dy; if ( i ) h.lineTo( px, py ); else h.moveTo( px, py ); }
		h.closePath(); sh.holes.push( h );

	}
	let g = new THREE.ExtrudeGeometry( sh, { depth: p.t - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: - e, bevelSegments: e > 0.004 ? 5 : 2, curveSegments: 8 } );
	g.translate( 0, 0, e - p.t ); // front face at z = 0
	if ( p.rot ) g.rotateZ( p.rot * Math.PI / 180 );
	g.clearGroups(); g = TESS.modify( g );
	g.deleteAttribute( 'normal' ); g.deleteAttribute( 'uv' );
	g = mergeVertices( g, 1e-5 ); g.computeVertexNormals();
	// laid on the dish and the dome. The normals are worked out, not taken from the bent mesh: the flat face is cut in long
	// thin triangles and read as scratches
	const lift = ( x, y ) => { const r = Math.hypot( x, y ) / R, u = p.dome ? Math.max( 0, 1 - ( r / p.dome[ 1 ] ) ** 2 ) : 0; return surf( r ) + p.z + ( p.dome ? p.dome[ 0 ] * u * u * ( 3 - 2 * u ) : 0 ); };
	const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array( P.count * 2 ), n = new THREE.Vector3(), d = 0.0005;
	for ( let i = 0; i < P.count; i ++ ) {

		const x = P.getX( i ), y = P.getY( i ), z = P.getZ( i );
		if ( z > - 1e-5 ) n.set( 0, 0, 1 ); else n.fromBufferAttribute( N, i );
		const gx = ( lift( x + d, y ) - lift( x - d, y ) ) / ( 2 * d ), gy = ( lift( x, y + d ) - lift( x, y - d ) ) / ( 2 * d );
		n.set( n.x - n.z * gx, n.y - n.z * gy, n.z ).normalize(); N.setXYZ( i, n.x, n.y, n.z );
		P.setZ( i, z + lift( x, y ) ); uv[ i * 2 ] = x * 14; uv[ i * 2 + 1 ] = y * 14;

	}
	g.setAttribute( 'uv', new THREE.BufferAttribute( uv, 2 ) );
	return g;

}

// ---------- the wheel ----------
export function hasWheel( id ) { return !! WHEELS[ id ]; }
// the rim's centre-line radius (where the hands hold it)
export function wheelOff( id ) { const s = WHEELS[ id ]; return s && s.off || [ 0, 0 ]; }
export function wheelR( id ) { const s = WHEELS[ id ]; return s ? s.D / 2 - s.rim[ 0 ] : 0; }

export function buildWheel( id ) {

	const S = WHEELS[ id ];
	if ( ! S ) return null;
	const T = textures();
	const g = new THREE.Group(); g.name = 'steering-wheel';
	const [ a, b ] = S.rim, R = S.D / 2 - a, dish = S.dish;

	// materials, made when first used; every part of one material ends up in one mesh
	const std = o => new THREE.MeshStandardMaterial( o ), MADE = new Map(), PARTS = new Map();
	const MAT = {
		hide: () => std( { color: 0x19191b, roughness: 0.6, bumpMap: T.grain, bumpScale: 0.5 } ), // leather over the spokes
		pad: () => std( { color: 0x1d1d1f, roughness: 0.72, bumpMap: T.grain, bumpScale: 0.35 } ), // the airbag cover's soft plastic
		gloss: () => std( { color: 0x0c0c0d, roughness: 0.34 } ),
		dark: () => std( { color: 0x070708, roughness: 0.6 } ),
		plate: () => std( { color: 0x141416, roughness: 0.42, metalness: 0.5 } ), // anodised black
		steel: () => std( { color: 0x3a3c40, roughness: 0.4, metalness: 0.8 } ),
		silver: () => std( { color: 0xb4b7bd, roughness: 0.34, metalness: 0.85 } ),
		brushed: () => std( { map: T.brushed, roughness: 0.3, metalness: 0.85 } ),
		carbon: () => std( { map: T.carbon, roughness: 0.35, metalness: 0.2 } ),
	};
	const mat = m => { if ( ! MADE.has( m ) ) MADE.set( m, typeof m === 'number' ? std( { color: m, roughness: 0.42, metalness: 0.1 } ) : MAT[ m ]() ); return MADE.get( m ); };
	const put = ( geo, m ) => { let q = geo.index ? geo.toNonIndexed() : geo; q.clearGroups(); const M = m.isMaterial ? m : mat( m ); if ( ! PARTS.has( M ) ) PARTS.set( M, [] ); PARTS.get( M ).push( q ); };

	const ringMat = c => { if ( ! MADE.has( 'r' + c ) ) MADE.set( 'r' + c, std( { color: c, roughness: 0.32, metalness: 0.8 } ) ); return MADE.get( 'r' + c ); };

	// the rim: round or with a flat foot, thumb rests above the side spokes
	const flat = S.flat ? t => { const s = - Math.sin( t ); return s > 0.3 ? 1 / ( 1 + ( ( s / S.flat ) ** 18 ) ) ** ( 1 / 18 ) : 1; } : null; // smooth minimum of the circle and the chord
	const up = S.thumbAt || 0.26;
	const thick = t => { let k = 1; for ( const at of [ up, Math.PI - up ] ) { const d = Math.atan2( Math.sin( t - at ), Math.cos( t - at ) ); k += S.thumb * Math.exp( - ( d * d ) / 0.012 ); } return k; };
	const rimMat = S.mat === 'wood' ? std( { map: T.wood, roughness: 0.32 } ) : S.mat === 'suede' ? std( { color: 0x232325, roughness: 1, bumpScale: 0.6 } ) : std( { color: 0x17171a, roughness: 0.56, bumpScale: 0.9 } );
	if ( S.mat !== 'wood' ) { rimMat.bumpMap = ( S.mat === 'suede' ? T.suede : T.grain ).clone(); rimMat.bumpMap.repeat.set( 1, 2 ); rimMat.bumpMap.needsUpdate = true; }
	put( rimGeometry( R, a, b, thick, 192, 20, flat ), rimMat );

	// stitching: two rows of short stitches on the inner seam of a leather rim (tiny instanced boxes)
	if ( S.st != null ) {

		const segs = 150, rows = [ - 0.3, 0.3 ];
		const st = new THREE.InstancedMesh( new THREE.BoxGeometry( 0.0042, 0.0011, 0.0011 ), std( { roughness: 0.8 } ), segs * rows.length );
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
		let k = 0;
		for ( const fr of rows ) for ( let i = 0; i < segs; i ++ ) {

			const t = ( i + 0.5 ) / segs * TAU, f = Math.PI + fr, s = thick( t ) * 1.03;
			const r = R * ( flat ? flat( t ) : 1 ) + a * s * Math.cos( f ), z = b * s * Math.sin( f );
			e.set( 0, 0, t + Math.PI / 2 ); q.setFromEuler( e );
			m.compose( new THREE.Vector3( r * Math.cos( t ), r * Math.sin( t ), z ), q, new THREE.Vector3( 1, 1, 1 ) );
			st.setMatrixAt( k, m );
			// BMW M: blue, violet, red going round the rim
			let c = S.st;
			if ( S.m ) { const w = ( i % 12 ); c = w < 2 ? 0x5bb7ea : w < 4 ? 0x3b3b9c : w < 6 ? 0xd6232a : S.st; }
			st.setColorAt( k, col.setHex( c ) );
			k ++;

		}

		g.add( st );

	}

	// the 12 o'clock stripe
	if ( S.mark ) {

		const band = rimGeometry( R, a * 1.04, b * 1.04, () => 1, 192, 20 ), full = band.index.array, idx = [];
		const per = 20 * 6, seg = 192, mid = seg / 4;
		for ( let s = mid - 3; s < mid + 3; s ++ ) for ( let i = 0; i < per; i ++ ) idx.push( full[ s * per + i ] );
		band.setIndex( idx ); put( band, std( { color: S.mark, roughness: 0.6 } ) );

	}

	// the dish: flat over the hub, then rising to the rim
	const surf = r => { const u = Math.min( 1, Math.max( 0, ( r - S.hub ) / ( 0.97 - S.hub ) ) ); return - dish * ( 1 - u * u * ( 3 - 2 * u ) ); };
	for ( const p of S.plates ) { put( plateGeometry( p, R, surf ), p.m ); if ( p.twice ) put( plateGeometry( p, R, surf, - 1 ), p.m ); }
	const on = ( x, y, z ) => surf( Math.hypot( x, y ) ) + z;
	for ( const [ x, y, r, h, m, z ] of S.discs || [] ) {

		const rr = r * R, e = Math.min( h * 0.4, 0.0015 ), seg = rr < 0.008 ? 14 : 48;
		put( new THREE.LatheGeometry( [ [ rr, - 0.004 ], [ rr, h - e ], [ rr - e, h ], [ 0, h ] ].map( q => new THREE.Vector2( ...q ) ), seg ).rotateX( Math.PI / 2 ).translate( x * R, y * R, on( x, y, z ) ), m );

	}
	for ( const [ x, y, r, t, c, z ] of S.rings || [] ) put( new THREE.TorusGeometry( r * R, t, 10, 56 ).translate( x * R, y * R, on( x, y, z ) ), ringMat( c ) );
	for ( const [ x, y, w, h, m, z, d, rot ] of S.bars || [] ) { const q = new THREE.BoxGeometry( w * R, h * R, d + 0.004 ); if ( rot ) q.rotateZ( rot ); put( q.translate( x * R, y * R, on( x, y, z ) + d / 2 - 0.002 ), m ); }

	// switches: lit buttons in bright collars, rotary knobs with a white line
	const bz = S.btnZ || 0;
	for ( const [ x, y, c, r = 0.0062 ] of S.btn || [] ) {

		const z = on( x, y, bz );
		if ( ! MADE.has( 'b' + c ) ) MADE.set( 'b' + c, std( { color: c, roughness: 0.45, emissive: c, emissiveIntensity: 0.3 } ) );
		put( new THREE.CylinderGeometry( r, r * 1.1, 0.005, 20 ).rotateX( Math.PI / 2 ).translate( x * R, y * R, z + 0.002 ), MADE.get( 'b' + c ) );
		put( new THREE.TorusGeometry( r * 1.14, 0.0011, 6, 20 ).translate( x * R, y * R, z ), 'silver' );

	}
	for ( const [ x, y ] of S.knobs || [] ) {

		const z = on( x, y, bz );
		put( new THREE.CylinderGeometry( 0.008, 0.009, 0.01, 18 ).rotateX( Math.PI / 2 ).translate( x * R, y * R, z + 0.005 ), 'dark' );
		put( new THREE.BoxGeometry( 0.0016, 0.006, 0.001 ).translate( x * R, y * R + 0.004, z + 0.0103 ), 0xffffff );

	}

	// behind the wheel: the column boss, on a rally wheel the quick release with its red collar
	put( new THREE.CylinderGeometry( 0.034, 0.038, 0.08, 28 ).rotateX( Math.PI / 2 ).translate( 0, 0, - dish - 0.055 ), 'pad' );
	if ( S.qr ) { put( new THREE.CylinderGeometry( 0.03, 0.03, 0.03, 32 ).rotateX( Math.PI / 2 ).translate( 0, 0, - dish - 0.012 ), 'silver' ); put( new THREE.TorusGeometry( 0.036, 0.004, 10, 40 ).translate( 0, 0, - dish - 0.02 ), 0xd8282c ); }

	for ( const [ m, list ] of PARTS ) g.add( new THREE.Mesh( list.length > 1 ? mergeGeometries( list ) : list[ 0 ], m ) );
	g.traverse( o => { if ( o.isMesh ) { o.castShadow = false; o.receiveShadow = true; o.userData.sh = 1; } } );
	return g;

}
