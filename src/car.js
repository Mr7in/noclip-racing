import { MotoLook, MOTO, loadRider } from './moto-look.js';
import { tuneOf } from './controls.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshBVH } from 'three-mesh-bvh';
import { splitWheel, makeSteer, helmetMap } from './cockpit.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { BODY_MATS, NO_LOOK, setMatLook, lookOf, PAINTS } from './car-look.js';
import { encode, emblemCanvas } from './emblem.js';
import { tunedWheel, paintRims, wheelsReady, OFFSETS, CAMBERS, wheelSizes, WHEEL_DATA } from './wheels.js';
import { tailpipe, brakeKit, TIP_OUT } from './engine-kit.js';
import { discMesh } from './aero-disc.js';

// a part the model has no triangles for (a material slot left empty) was still a draw call, twice when transparent
const noTris = g => ( g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0 ) < 3;

// Low-poly cars built from real-car proportions (lengths, wheelbase, belt/roof lines, glasshouse):
//   rally   - 90s 4WD turbo rally sedan (GC8-era proportions): blue, yellow stripe, gold wheels, scoop, tall wing
//   touring - 90s boxy touring-car estate (850-era proportions): white race livery, splitter, tailgate spoiler
//   coupe   - 90s six-cylinder sports coupe (E36-era proportions): long bonnet, twin grille, quad lamps
// The body is a chain of cross-sections (stations) from rear to front, joined by flat-shaded quads.
// Model space: +Z forward, +X left, +Y up, ground at y=0; root origin is the centre of mass (0.56 up).
const GROUND = - 0.56;

const lin = keys => z => {

	if ( z <= keys[ 0 ][ 0 ] ) return keys[ 0 ][ 1 ];
	for ( let i = 1; i < keys.length; i ++ ) if ( z <= keys[ i ][ 0 ] ) {

		const [ z0, a ] = keys[ i - 1 ], [ z1, b ] = keys[ i ];
		return a + ( b - a ) * ( z - z0 ) / ( z1 - z0 );

	}

	return keys[ keys.length - 1 ][ 1 ];

};
const inR = ( z, ranges ) => ranges.some( ( [ a, b ] ) => z >= a - 1e-4 && z <= b + 1e-4 );

const DEFS = {

	rally: {
		name: 'Rally 4WD', colors: [ 0x16389a, 0xc8102e, 0xf2f2f0, 0x1c1c20, 0x2b8a4c ], accent: 0xf6c800,
		zR: - 2.18, zF: 2.2, axle: [ 1.06, - 1.46 ], track: 0.753, tyreR: 0.32, archR: 0.4, sill: 0.24,
		belt: [ [ - 2.18, 0.8 ], [ - 2.12, 0.93 ], [ - 1.9, 0.98 ], [ - 1.42, 0.99 ], [ 0.85, 0.95 ], [ 1.6, 0.86 ], [ 2.06, 0.77 ], [ 2.2, 0.62 ] ],
		hw: [ [ - 2.18, 0.7 ], [ - 2.1, 0.8 ], [ - 1.95, 0.85 ], [ - 1.27, 0.885 ], [ - 0.7, 0.85 ], [ 0.7, 0.85 ], [ 1.28, 0.885 ], [ 1.95, 0.84 ], [ 2.12, 0.77 ], [ 2.2, 0.67 ] ],
		gh: [ - 1.42, 0.85 ], roof: [ [ - 1.42, 1.04 ], [ - 0.85, 1.37 ], [ 0.05, 1.4 ], [ 0.85, 1.01 ] ], hwR: [ [ - 1.42, 0.7 ], [ - 0.85, 0.63 ], [ 0.05, 0.63 ], [ 0.85, 0.71 ] ],
		topGlass: [ [ - 1.42, - 0.85 ], [ 0.05, 0.85 ] ], sideGlass: [ [ - 1.08, - 0.34 ], [ - 0.22, 0.78 ] ],
		stripe: 'upper', rim: 0xc9a13b, spokes: 5, extras: [ 'scoop', 'wing', 'fogs', 'flaps', 'vent' ], exhaust: [ [ 0.35, 0.26 ] ],
		lights: { front: 'round', rear: 'wide' },
	},

	touring: {
		name: 'Touring FWD', colors: [ 0xf1f1ee, 0x10254f, 0xb81d24, 0x2a2c31, 0xd9a31a ], accent: 0x1d3f9c,
		zR: - 2.35, zF: 2.36, axle: [ 1.02, - 1.64 ], track: 0.735, tyreR: 0.32, archR: 0.4, sill: 0.15,
		belt: [ [ - 2.35, 0.95 ], [ - 2.3, 0.99 ], [ - 1.3, 0.99 ], [ 0.95, 0.95 ], [ 1.75, 0.84 ], [ 2.26, 0.78 ], [ 2.36, 0.62 ] ],
		hw: [ [ - 2.35, 0.84 ], [ - 2.28, 0.88 ], [ - 1.3, 0.895 ], [ 0, 0.87 ], [ 1.36, 0.895 ], [ 2.22, 0.87 ], [ 2.36, 0.8 ] ],
		gh: [ - 2.28, 0.95 ], roof: [ [ - 2.28, 1.36 ], [ - 2.2, 1.42 ], [ 0.25, 1.44 ], [ 0.95, 1.0 ] ], hwR: [ [ - 2.28, 0.75 ], [ - 2.2, 0.75 ], [ 0.25, 0.73 ], [ 0.95, 0.79 ] ],
		topGlass: [ [ - 2.35, - 2.28 ], [ 0.25, 0.95 ] ], sideGlass: [ [ - 2.14, - 1.42 ], [ - 1.3, - 0.32 ], [ - 0.2, 0.86 ] ],
		stripe: 'lower', rim: 0xe8e8e8, spokes: 6, extras: [ 'splitter', 'tailspoiler' ], exhaust: [ [ 0.55, 0.33 ] ],
		lights: { front: 'rect', rear: 'tall' },
	},

	coupe: {
		name: 'Coupé RWD', colors: [ 0xa8101a, 0x1c3f8c, 0xb5b9be, 0x18191c, 0xe8e8e4 ], accent: 0x111111,
		zR: - 2.2, zF: 2.24, axle: [ 1.26, - 1.31 ], track: 0.718, tyreR: 0.33, archR: 0.41, sill: 0.17,
		belt: [ [ - 2.2, 0.82 ], [ - 2.14, 0.92 ], [ - 1.95, 0.96 ], [ - 1.5, 0.97 ], [ 0.72, 0.92 ], [ 1.6, 0.82 ], [ 2.1, 0.74 ], [ 2.24, 0.6 ] ],
		hw: [ [ - 2.2, 0.72 ], [ - 2.12, 0.82 ], [ - 1.95, 0.86 ], [ - 1.35, 0.895 ], [ - 0.7, 0.86 ], [ 0.7, 0.86 ], [ 1.4, 0.895 ], [ 2.0, 0.86 ], [ 2.16, 0.78 ], [ 2.24, 0.69 ] ],
		gh: [ - 1.5, 0.72 ], roof: [ [ - 1.5, 1.02 ], [ - 0.95, 1.31 ], [ - 0.05, 1.34 ], [ 0.72, 0.97 ] ], hwR: [ [ - 1.5, 0.67 ], [ - 0.95, 0.63 ], [ - 0.05, 0.63 ], [ 0.72, 0.7 ] ],
		topGlass: [ [ - 1.5, - 0.95 ], [ - 0.05, 0.72 ] ], sideGlass: [ [ - 1.18, - 0.6 ], [ - 0.55, 0.62 ] ],
		stripe: null, rim: 0xc3c7cc, spokes: 10, extras: [ 'lip', 'kidney' ], exhaust: [ [ 0.38, 0.23 ], [ 0.49, 0.23 ] ],
		lights: { front: 'quad', rear: 'wide' },
	},

	// fallbacks until the Sketchfab models load (coupe proportions stretched to each car's size)
	sierra: {
		name: 'Sierra RS500', colors: [ 0x0b0b0d, 0xf1f1ee, 0x2c4f7c, 0xa8101a, 0x6f7377 ], accent: 0x111111,
		zR: - 2.45, zF: 2.1, axle: [ 1.17, - 1.44 ], track: 0.73, tyreR: 0.3, archR: 0.4, sill: 0.17,
		belt: [ [ - 2.45, 0.82 ], [ - 2.3, 0.95 ], [ - 1.6, 0.97 ], [ 0.8, 0.92 ], [ 1.6, 0.82 ], [ 2.0, 0.74 ], [ 2.1, 0.6 ] ],
		hw: [ [ - 2.45, 0.76 ], [ - 2.3, 0.84 ], [ - 1.4, 0.89 ], [ 0.7, 0.87 ], [ 1.4, 0.89 ], [ 2.0, 0.84 ], [ 2.1, 0.74 ] ],
		gh: [ - 1.6, 0.74 ], roof: [ [ - 1.6, 1.02 ], [ - 1.0, 1.38 ], [ 0.1, 1.4 ], [ 0.85, 0.97 ] ], hwR: [ [ - 1.6, 0.68 ], [ - 1.0, 0.64 ], [ 0.1, 0.64 ], [ 0.85, 0.7 ] ],
		topGlass: [ [ - 1.6, - 1.0 ], [ 0.1, 0.85 ] ], sideGlass: [ [ - 1.2, - 0.6 ], [ - 0.55, 0.75 ] ],
		stripe: null, rim: 0xd8d8d8, spokes: 7, extras: [ 'wing', 'lip' ], exhaust: [ [ 0.55, 0.29 ] ],
		lights: { front: 'rect', rear: 'wide' },
	},
	porsche: {
		name: '911 Turbo', colors: [ 0xb3121a, 0xf1f1ee, 0x0b0b0d, 0x1c3f8c, 0xb5b9be ], accent: 0x111111,
		zR: - 1.9, zF: 2.33, axle: [ 1.41, - 0.86 ], track: 0.72, tyreR: 0.32, archR: 0.41, sill: 0.17,
		belt: [ [ - 1.9, 0.78 ], [ - 1.7, 0.92 ], [ - 1.0, 0.93 ], [ 0.6, 0.86 ], [ 1.6, 0.74 ], [ 2.33, 0.5 ] ],
		hw: [ [ - 1.9, 0.78 ], [ - 1.7, 0.88 ], [ - 0.86, 0.89 ], [ 0.6, 0.84 ], [ 1.41, 0.86 ], [ 2.2, 0.78 ], [ 2.33, 0.7 ] ],
		gh: [ - 1.6, 0.8 ], roof: [ [ - 1.6, 0.95 ], [ - 0.9, 1.22 ], [ - 0.1, 1.28 ], [ 0.75, 0.92 ] ], hwR: [ [ - 1.6, 0.66 ], [ - 0.9, 0.6 ], [ - 0.1, 0.6 ], [ 0.75, 0.7 ] ],
		topGlass: [ [ - 1.6, - 0.9 ], [ - 0.1, 0.75 ] ], sideGlass: [ [ - 1.0, - 0.5 ], [ - 0.45, 0.6 ] ],
		stripe: null, rim: 0x1a1a1a, spokes: 5, extras: [ 'lip' ], exhaust: [ [ 0.55, 0.28 ], [ - 0.55, 0.22 ] ],
		lights: { front: 'round', rear: 'wide' },
	},
	// colour 0 of the Evo is its own Tommi Makinen Edition livery (the model's texture); the rest repaint it
	evo: {
		name: 'Lancer Evo VI', colors: [ 0xb5121b, 0xf1f1ee, 0x0b0b0d, 0x1b3d8f, 0xb5b9be ], accent: 0x111111,
		zR: - 2.43, zF: 1.92, axle: [ 1.03, - 1.48 ], track: 0.75, tyreR: 0.32, archR: 0.4, sill: 0.17,
		belt: [ [ - 2.43, 0.82 ], [ - 2.3, 0.95 ], [ - 1.6, 0.97 ], [ 0.8, 0.92 ], [ 1.5, 0.82 ], [ 1.85, 0.74 ], [ 1.92, 0.6 ] ],
		hw: [ [ - 2.43, 0.76 ], [ - 2.3, 0.84 ], [ - 1.4, 0.89 ], [ 0.7, 0.87 ], [ 1.4, 0.89 ], [ 1.85, 0.84 ], [ 1.92, 0.74 ] ],
		gh: [ - 1.7, 0.74 ], roof: [ [ - 1.7, 1.02 ], [ - 1.1, 1.4 ], [ 0.1, 1.42 ], [ 0.75, 0.97 ] ], hwR: [ [ - 1.7, 0.68 ], [ - 1.1, 0.64 ], [ 0.1, 0.64 ], [ 0.75, 0.7 ] ],
		topGlass: [ [ - 1.7, - 1.1 ], [ 0.1, 0.75 ] ], sideGlass: [ [ - 1.3, - 0.6 ], [ - 0.55, 0.65 ] ],
		stripe: null, rim: 0xeeeeee, spokes: 8, extras: [ 'wing', 'lip', 'scoop' ], exhaust: [ [ 0.497, 0.351 ] ],
		lights: { front: 'rect', rear: 'wide' },
	},
	// 300ZX Twin Turbo: Super Red, four tailpipes (two each side)
	zx: {
		name: '300ZX Twin Turbo', colors: [ 0xa8101a, 0xf1f1ee, 0x0b0b0d, 0x8a8d91, 0x1c3f8c ], accent: 0x111111,
		zR: - 2.31, zF: 2.02, axle: [ 1.08, - 1.37 ], track: 0.757, tyreR: 0.32, archR: 0.41, sill: 0.15,
		belt: [ [ - 2.31, 0.8 ], [ - 2.15, 0.9 ], [ - 1.4, 0.9 ], [ 0.6, 0.82 ], [ 1.5, 0.7 ], [ 2.02, 0.5 ] ],
		hw: [ [ - 2.31, 0.76 ], [ - 2.15, 0.88 ], [ - 1.37, 0.9 ], [ 0.6, 0.86 ], [ 1.08, 0.9 ], [ 1.9, 0.82 ], [ 2.02, 0.72 ] ],
		gh: [ - 1.9, 0.82 ], roof: [ [ - 1.9, 0.95 ], [ - 0.9, 1.2 ], [ - 0.1, 1.22 ], [ 0.6, 0.86 ] ], hwR: [ [ - 1.9, 0.7 ], [ - 0.9, 0.6 ], [ - 0.1, 0.6 ], [ 0.6, 0.72 ] ],
		topGlass: [ [ - 1.9, - 0.9 ], [ - 0.1, 0.6 ] ], sideGlass: [ [ - 1.1, - 0.4 ], [ - 0.35, 0.5 ] ],
		stripe: null, rim: 0xb5b9be, spokes: 5, extras: [ 'lip' ], exhaust: [ [ 0.513, 0.281 ], [ 0.415, 0.281 ], [ - 0.415, 0.281 ], [ - 0.513, 0.281 ] ],
		lights: { front: 'rect', rear: 'wide' },
	},

	// unlocked with Tallinn badges: each wears its own livery and wheels exactly as the model came (fixed: no repaint,
	// no rim colour). The procedural body below is only the stand-in until the model has loaded.
	celica: {
		name: 'Celica GT-Four WRC', fixed: true, colors: [ 0xf4f4f0 ], accent: 0xd0121b,
		zR: - 2.32, zF: 2.03, axle: [ 1.06, - 1.465 ], track: 0.754, tyreR: 0.31, archR: 0.4, sill: 0.17,
		belt: [ [ - 2.32, 0.8 ], [ - 2.15, 0.9 ], [ - 1.5, 0.9 ], [ 0.6, 0.86 ], [ 1.5, 0.74 ], [ 2.03, 0.55 ] ],
		hw: [ [ - 2.32, 0.76 ], [ - 2.15, 0.86 ], [ - 1.4, 0.89 ], [ 0.7, 0.87 ], [ 1.4, 0.88 ], [ 1.95, 0.82 ], [ 2.03, 0.72 ] ],
		gh: [ - 1.9, 0.75 ], roof: [ [ - 1.9, 0.95 ], [ - 0.9, 1.24 ], [ 0.0, 1.26 ], [ 0.75, 0.9 ] ], hwR: [ [ - 1.9, 0.7 ], [ - 0.9, 0.62 ], [ 0.0, 0.62 ], [ 0.75, 0.72 ] ],
		topGlass: [ [ - 1.9, - 0.9 ], [ 0.0, 0.75 ] ], sideGlass: [ [ - 1.2, - 0.5 ], [ - 0.45, 0.6 ] ],
		stripe: null, rim: 0xe8e8e8, spokes: 5, extras: [ 'lip' ], exhaust: [ [ - 0.43, 0.27 ] ],
		lights: { front: 'rect', rear: 'wide' },
	},
	// paints of the R34 GT-R: Bayside Blue (the model's), Athlete Silver, white, black, Midnight Purple, Millennium Jade
	r34: {
		name: 'Skyline GT-R R34', colors: [ 0x1248a6, 0xb9bcc0, 0xf1f1ee, 0x0d0e12, 0x2c1a4a, 0x7f8c7c ], accent: 0x111111,
		zR: - 2.47, zF: 2.17, axle: [ 1.2, - 1.465 ], track: 0.737, tyreR: 0.33, archR: 0.42, sill: 0.15,
		belt: [ [ - 2.47, 0.84 ], [ - 2.3, 0.96 ], [ - 1.6, 0.98 ], [ 0.8, 0.93 ], [ 1.6, 0.82 ], [ 2.1, 0.74 ], [ 2.17, 0.6 ] ],
		hw: [ [ - 2.47, 0.78 ], [ - 2.3, 0.88 ], [ - 1.4, 0.92 ], [ 0.7, 0.9 ], [ 1.4, 0.92 ], [ 2.05, 0.86 ], [ 2.17, 0.76 ] ],
		gh: [ - 1.75, 0.75 ], roof: [ [ - 1.75, 1.04 ], [ - 1.1, 1.33 ], [ 0.1, 1.34 ], [ 0.75, 0.98 ] ], hwR: [ [ - 1.75, 0.7 ], [ - 1.1, 0.66 ], [ 0.1, 0.66 ], [ 0.75, 0.72 ] ],
		topGlass: [ [ - 1.75, - 1.1 ], [ 0.1, 0.75 ] ], sideGlass: [ [ - 1.35, - 0.6 ], [ - 0.55, 0.65 ] ],
		stripe: null, rim: 0xd8d8d8, spokes: 6, extras: [ 'wing', 'lip' ], exhaust: [ [ 0.407, 0.34 ] ],
		lights: { front: 'rect', rear: 'wide' },
	},
	gryaris: {
		name: 'GR Yaris Rally1', fixed: true, colors: [ 0xf2f2f0 ], accent: 0xd0121b,
		zR: - 2.16, zF: 2.03, axle: [ 1.08, - 1.46 ], track: 0.793, tyreR: 0.34, archR: 0.44, sill: 0.17,
		belt: [ [ - 2.16, 0.9 ], [ - 2.0, 1.0 ], [ - 1.4, 1.02 ], [ 0.6, 0.97 ], [ 1.5, 0.84 ], [ 2.03, 0.62 ] ],
		hw: [ [ - 2.16, 0.86 ], [ - 1.95, 0.98 ], [ - 1.46, 1.0 ], [ 0.6, 0.94 ], [ 1.08, 0.98 ], [ 1.9, 0.9 ], [ 2.03, 0.78 ] ],
		gh: [ - 1.85, 0.7 ], roof: [ [ - 1.85, 1.1 ], [ - 1.4, 1.42 ], [ 0.0, 1.45 ], [ 0.7, 1.05 ] ], hwR: [ [ - 1.85, 0.72 ], [ - 1.4, 0.66 ], [ 0.0, 0.66 ], [ 0.7, 0.74 ] ],
		topGlass: [ [ - 1.85, - 1.4 ], [ 0.0, 0.7 ] ], sideGlass: [ [ - 1.2, - 0.5 ], [ - 0.45, 0.6 ] ],
		stripe: null, rim: 0x151517, spokes: 8, extras: [ 'wing', 'scoop' ], exhaust: [ [ - 0.62, 0.36 ] ],
		lights: { front: 'rect', rear: 'wide' },
	},
	f40: {
		name: 'F40 LB-Works', fixed: true, colors: [ 0xf2f2f2 ], accent: 0xc8102e,
		zR: - 1.93, zF: 2.56, axle: [ 1.42, - 1.03 ], track: 0.759, tyreR: 0.32, archR: 0.42, sill: 0.1,
		belt: [ [ - 1.93, 0.78 ], [ - 1.6, 0.84 ], [ - 0.6, 0.82 ], [ 0.5, 0.76 ], [ 1.6, 0.62 ], [ 2.56, 0.42 ] ],
		hw: [ [ - 1.93, 0.86 ], [ - 1.6, 0.98 ], [ - 1.03, 1.02 ], [ 0.5, 0.94 ], [ 1.42, 0.98 ], [ 2.3, 0.9 ], [ 2.56, 0.78 ] ],
		gh: [ - 0.7, 1.2 ], roof: [ [ - 0.7, 1.0 ], [ - 0.4, 1.1 ], [ 0.3, 1.12 ], [ 1.2, 0.78 ] ], hwR: [ [ - 0.7, 0.62 ], [ - 0.4, 0.6 ], [ 0.3, 0.6 ], [ 1.2, 0.72 ] ],
		topGlass: [ [ - 0.7, - 0.4 ], [ 0.3, 1.2 ] ], sideGlass: [ [ - 0.35, 0.95 ] ],
		stripe: null, rim: 0x2a2b2e, spokes: 5, extras: [ 'wing', 'lip' ], exhaust: [ [ 0.08, 0.31 ], [ 0, 0.31 ], [ - 0.08, 0.31 ] ],
		lights: { front: 'rect', rear: 'wide' },
	},

};

// ---- the cars opened with XP levels: their models load on demand (LAZY_CARS), the stand-in until then is another
// car's profile stretched to this one's length. Exhausts measured on the models (TIPS), rear views on a 10 cm grid.
const stand = ( base, o ) => {

	const B = DEFS[ base ], k = z => z < 0 ? z * o.zR / B.zR : z * o.zF / B.zF, P = a => a.map( ( [ z, y ] ) => [ k( z ), y ] );
	return { ...B, belt: P( B.belt ), hw: P( B.hw ), gh: [ k( B.gh[ 0 ] ), B.gh[ 1 ] ], roof: P( B.roof ), hwR: P( B.hwR ), topGlass: B.topGlass.map( r => r.map( k ) ), sideGlass: B.sideGlass.map( r => r.map( k ) ), extras: [], ...o };

};
Object.assign( DEFS, {
	golf2: stand( 'coupe', { name: 'Golf GTI 16V', colors: [ 0xc4161c, 0xf1f1ee, 0x111214, 0x23407a, 0xa9adb2 ], accent: 0x111111, zR: - 2.25, zF: 1.75, axle: [ 0.94, - 1.535 ], track: 0.714, tyreR: 0.29, archR: 0.38, sill: 0.17, rim: 0xc3c7cc, spokes: 20, exhaust: [ [ 0.5, 0.22 ] ] } ),
	m3e36: stand( 'coupe', { name: 'M3 E36', colors: [ 0x1e3f8f, 0xb3121b, 0xf1f1ee, 0x111214, 0xe0b62e ], accent: 0x111111, zR: - 2.34, zF: 2.12, axle: [ 1.355, - 1.355 ], track: 0.714, tyreR: 0.31, archR: 0.4, sill: 0.15, rim: 0xc3c7cc, spokes: 10, exhaust: [ [ 0.42, 0.22 ], [ 0.52, 0.22 ] ] } ),
	evo190: stand( 'coupe', { name: '190E Evo II', fixed: true, colors: [ 0x16181d ], accent: 0x111111, zR: - 2.4, zF: 2.03, axle: [ 1.28, - 1.385 ], track: 0.723, tyreR: 0.32, archR: 0.41, sill: 0.15, rim: 0x2a2b2e, spokes: 5, exhaust: [ [ 0.351, 0.251 ] ] } ),
	// Polt's courier car: VW Golf R32 Mk4 (Deep Blue Pearl first, then the R32's other colours)
	// the two towns' cars (Martin, 20 Dec 2026): Keila's Omega, Paldiski's Saab
	m3e46: stand( 'coupe', { name: 'M3 E46', sit: 0.05, colors: [ 0x1f5fa8, 0xe8c51c, 0x9c1420, 0xb9bcc0, 0x111214, 0xf1f1ee ], accent: 0x111111, zR: - 2.342, zF: 2.15, axle: [ 1.37, - 1.361 ], track: 0.75, tyreR: 0.326, archR: 0.42, sill: 0.15, rim: 0xc3c7cc, spokes: 10, exhaust: [ [ 0.25, 0.23 ], [ 0.33, 0.23 ], [ - 0.25, 0.23 ], [ - 0.33, 0.23 ] ] } ),
	stratos: stand( 'rally', { name: 'Stratos HF', fixed: true, sit: 0.047, colors: [ 0xf2f2f0 ], accent: 0x0a7a35, zR: - 1.72, zF: 2.1, axle: [ 1.24, - 0.94 ], track: 0.754, tyreR: 0.32, archR: 0.41, sill: 0.17, rim: 0xe2c21a, spokes: 5, exhaust: [ [ 0.355, 0.215 ], [ - 0.355, 0.215 ] ] } ),
	omega: stand( 'coupe', { name: 'Omega 3000', colors: [ 0x0b0c10, 0xf1f1ee, 0x8f1220, 0xb9bcc0, 0x16264f ], accent: 0x111111, zR: - 2.424, zF: 2.17, axle: [ 1.24, - 1.49 ], track: 0.735, tyreR: 0.301, archR: 0.38, sill: 0.2, rim: 0xc3c7cc, spokes: 15, exhaust: [ [ 0.35, 0.25 ] ] } ),
	saab900: stand( 'coupe', { name: 'Saab 900 Turbo 16S', colors: [ 0x3b3e43, 0x0a0a0b, 0x8c1518, 0xf1f1ee, 0xb9bcc0 ], accent: 0x111111, zR: - 2.64, zF: 2.052, axle: [ 1.01, - 1.507 ], track: 0.731, tyreR: 0.308, archR: 0.39, sill: 0.16, rim: 0xc3c7cc, spokes: 3, sit: 0.038, exhaust: [ [ 0.434, 0.245 ], [ 0.509, 0.245 ] ] } ),
	golf4: stand( 'coupe', { name: 'Golf R32', colors: [ 0x14245e, 0xb9bcc0, 0x101114, 0xb3131b, 0xf1f1ee ], accent: 0x111111, zR: - 2.24, zF: 1.9, axle: [ 1.007, - 1.51 ], track: 0.75, tyreR: 0.318, archR: 0.39, sill: 0.14, rim: 0xc3c7cc, spokes: 14, sit: 0.055, exhaust: [ [ - 0.44, 0.22 ], [ 0.44, 0.22 ] ] } ),
	rs2: stand( 'touring', { name: 'RS2 Avant', colors: [ 0x1f3fb4, 0x2f4f3a, 0xb5b9be, 0x111214, 0xf1f1ee ], accent: 0x111111, zR: - 2.5, zF: 2.0, axle: [ 1.07, - 1.53 ], track: 0.725, tyreR: 0.31, archR: 0.4, sill: 0.15, rim: 0xc3c7cc, spokes: 5, exhaust: [ [ 0.38, 0.2 ], [ 0.46, 0.2 ] ] } ),
	m5e39: stand( 'coupe', { name: 'M5 E39', colors: [ 0x14181f, 0xb5b9be, 0x7a0f17, 0x1e2f5c, 0xf1f1ee ], accent: 0x111111, zR: - 2.53, zF: 2.24, axle: [ 1.39, - 1.44 ], track: 0.76, tyreR: 0.33, archR: 0.42, sill: 0.15, rim: 0xc3c7cc, spokes: 10, exhaust: [ [ 0.39, 0.24 ], [ 0.46, 0.24 ], [ - 0.39, 0.24 ], [ - 0.46, 0.24 ] ] } ),
	supra: stand( 'coupe', { name: 'Supra MK4 Turbo', colors: [ 0x9b0f1c, 0xf1f1ee, 0x111214, 0x3a3d42, 0xb5b9be ], accent: 0x111111, zR: - 2.36, zF: 2.13, axle: [ 1.2, - 1.35 ], track: 0.76, tyreR: 0.32, archR: 0.41, sill: 0.13, rim: 0xc3c7cc, spokes: 5, exhaust: [ [ 0.553, 0.281 ] ] } ),
	delta: stand( 'rally', { name: 'Delta HF Integrale', fixed: true, colors: [ 0xf2f2f0 ], accent: 0xc8102e, zR: - 2.13, zF: 1.78, axle: [ 1.0, - 1.48 ], track: 0.75, tyreR: 0.32, archR: 0.41, sill: 0.17, rim: 0xe8e8e8, spokes: 8, exhaust: [ [ 0.619, 0.354 ] ] } ),
	quattro: stand( 'rally', { name: 'Sport Quattro S1 E2', fixed: true, colors: [ 0xf2f2f0 ], accent: 0xf2a400, zR: - 2.05, zF: 2.2, axle: [ 1.11, - 1.114 ], track: 0.75, tyreR: 0.32, archR: 0.42, sill: 0.17, rim: 0xe8e8e8, spokes: 8, exhaust: [ [ - 0.15, 0.22 ], [ - 0.25, 0.22 ] ] } ),
	pikes: stand( 'rally', { name: '205 T16 Pikes Peak', fixed: true, colors: [ 0xf2c200 ], accent: 0x111111, zR: - 1.73, zF: 2.42, axle: [ 1.4, - 1.14 ], track: 0.75, tyreR: 0.32, archR: 0.42, sill: 0.17, rim: 0xe8e8e8, spokes: 8, exhaust: [ [ 0, 0.3 ] ] } ),
	fiesta: stand( 'rally', { name: 'Fiesta WRC', livery: 'tanak', colors: [ 0xf1f1ee, 0x111214, 0x0a2f6b, 0xc8102e, 0x6f7377 ], accent: 0xc8102e, zR: - 2.19, zF: 1.91, axle: [ 1.05, - 1.44 ], track: 0.8, tyreR: 0.32, archR: 0.42, sill: 0.17, rim: 0x151517, spokes: 8, exhaust: [ [ 0.008, 0.37 ] ] } ),
	// Estonian rally cars (Martin, 13 Dec 2026): fixed liveries painted into the models' atlases (scripts/models/livery/paint-*.py)
	fabia: stand( 'rally', { name: 'Fabia RS Rally2', fixed: true, wells: false, colors: [ 0xf2f2f0 ], accent: 0x0e3a2f, zR: - 2.1, zF: 1.9, axle: [ 1.06, - 1.41 ], track: 0.77, tyreR: 0.325, archR: 0.42, sill: 0.17, rim: 0x151517, spokes: 8, exhaust: [ [ 0, 0.25 ] ] } ),
	i20: stand( 'rally', { name: 'i20 N Rally1', fixed: true, colors: [ 0x1c4fa0 ], accent: 0xe4002b, zR: - 2.14, zF: 1.98, axle: [ 1.12, - 1.415 ], track: 0.8, tyreR: 0.34, archR: 0.44, sill: 0.17, rim: 0x151517, spokes: 8, exhaust: [ [ 0, 0.27 ] ] } ),
	// "Plymouth Hemi Cuda 1971 | www.vecarz.com" (ddiaz-design): replaced the crosskart (Martin, 9 Dec 2026). High-impact
	// paints of 1971: Vitamin C orange (the model's), Plum Crazy, Lemon Twist, Sassy Grass Green, B5 Blue, black
	cuda: stand( 'coupe', { name: 'Hemi ’Cuda', colors: [ 0xef5e12, 0x5b2a86, 0xf2cf1f, 0x4fae2c, 0x2e5eaa, 0x111214 ], accent: 0x111111, zR: - 2.59, zF: 2.12, axle: [ 1.18, - 1.563 ], track: 0.766, tyreR: 0.357, archR: 0.45, sill: 0.18, rim: 0x3a3c40, spokes: 5, exhaust: [ [ 0.36, 0.505 ], [ - 0.36, 0.505 ] ] } ),
	// "Michael Keaton/1989/Batmobile" by WBUCAROLOPEZ (CC BY): the secret car (src/secret.js). Gloss black, as the model came.
	// sit: its 0.43 m tyres put the physics body 0.14 m higher than the model's own ride (the centre of mass rests at
	// 0.05 + spring + r over the road, the model is drawn for 0.56), so the shell stood high over hanging wheels (Martin,
	// 13 Dec 2026). The driven car's shell is drawn that much lower and the wheels follow the physics as before.
	// "2008 BMW Sauber F1.08" by Tyler_Dave (CC BY 4.0), sponsor marks off, Marko Asmer's name on the cockpit sides.
	// noRev: a Formula 1 car has no reversing lamp; its one red lamp is the rain light in the middle of the tail.
	// open: open wheels, no arch liners. sit: the physics body rests 5.5 cm over the height the model is drawn for.
	rx7: stand( 'coupe', { name: 'RX-7 FD', sit: 0.047, colors: [ 0xd99a10, 0x9c1420, 0xf1f1ee, 0x111214, 0x1f4fa8, 0xb9bcc0 ], accent: 0x111111, zR: - 2.226, zF: 2.038, axle: [ 1.2, - 1.225 ], track: 0.725, tyreR: 0.324, archR: 0.41, sill: 0.13, rim: 0xc3c7cc, spokes: 5, exhaust: [ [ - 0.52, 0.2 ], [ - 0.43, 0.2 ] ] } ),
	lmgt3: stand( 'coupe', { name: 'GT3 R01', fixed: true, noRev: true, sit: 0.047, colors: [ 0x111214 ], accent: 0x62c400, zR: - 2.398, zF: 2.289, axle: [ 1.32, - 1.205 ], track: 0.78, tyreR: 0.344, archR: 0.42, sill: 0.08, rim: 0x1a1a1c, spokes: 10, exhaust: [ [ 0.12, 0.585 ], [ - 0.12, 0.585 ] ] } ),
	gt40: stand( 'coupe', { name: 'GT40 Mk II', fixed: true, noRev: true, sit: 0.047, colors: [ 0x5f87a6 ], accent: 0xa03028, zR: - 1.821, zF: 2.402, axle: [ 1.3, - 1.113 ], track: 0.724, tyreR: 0.357, archR: 0.44, sill: 0.13, rim: 0x55504c, spokes: 6, exhaust: [ [ 0.1, 0.36 ], [ - 0.1, 0.36 ] ] } ),
	groupc: stand( 'coupe', { name: 'Le Mans R26', noRev: true, sit: 0.047, colors: [ 0xb8380f, 0xf1f1ee, 0x111214, 0x17508f, 0x2f7a3a, 0xe8c51c ], accent: 0x111111, zR: - 2.369, zF: 2.427, axle: [ 1.45, - 1.25 ], track: 0.827, tyreR: 0.332, archR: 0.41, sill: 0.08, rim: 0x2a2a2c, spokes: 6, exhaust: [ [ 0, 0.59 ] ] } ),
	f108: stand( 'coupe', { name: 'BMW Sauber F1.08', fixed: true, noRev: true, open: true, sit: 0.055, colors: [ 0xf2f2f0 ], accent: 0x0c1c4a, zR: - 1.957, zF: 2.673, axle: [ 1.72, - 1.41 ], track: 0.72, tyreR: 0.332, archR: 0.42, sill: 0.1, rim: 0x1a1a1c, spokes: 7, exhaust: [ [ 0.25, 0.47 ], [ - 0.25, 0.47 ] ] } ),
	// Tesla Roadster (2nd generation) with the SpaceX package (Martin, 16 Dec 2026). jets: four cold-gas nozzles in the tail
	// (Tesla hides them behind the rear plate): white jets of gas in place of nitro flames, pointed down for the jump's
	// take-off and landing (car.jets). Until its model is in, the stand-in is the coupe's profile stretched to its length.
	roadster: stand( 'coupe', { name: 'Tesla Roadster', jets: true, fixed: true, frontWell: false, noRev: true, colors: [ 0xd8dadd ], accent: 0x111111, zR: - 2.261, zF: 2.289, axle: [ 1.37, - 1.48 ], track: 0.785, tyreR: 0.308, archR: 0.42, sill: 0.13, rim: 0x2a2b2e, spokes: 10, exhaust: [ [ 0.35, 0.38 ], [ 0.17, 0.38 ], [ - 0.17, 0.38 ], [ - 0.35, 0.38 ] ] } ),
	// Hyundai's electric N cars (Martin, 19 Dec 2026). No tailpipes (exhaust: []), so no flames either.
	// ioniq5n: ddiaz-design's "2024 Hyundai Ioniq 5 N NPX1 Concept"; the concept's grey first (as the model came), then Performance Blue and other Ioniq 5 N paints.
	ioniq5n: stand( 'touring', { name: 'Ioniq 5 N NPX1', colors: [ 0x6f7477, 0x9cc4e0, 0xf1f1ee, 0x0e0f12, 0xd9541e, 0x8a1218 ], accent: 0xd0121b, zR: - 2.303, zF: 2.527, axle: [ 1.54, - 1.46 ], track: 0.847, tyreR: 0.38, archR: 0.47, sill: 0.16, rim: 0x1a1a1c, spokes: 10, sit: 0.11, wells: false, exhaust: [] } ),
	// nvision74: outpiston's "2023 Hyundai N Vision 74 Concept"; the concept's silver first.
	nvision74: stand( 'coupe', { name: 'N Vision 74', colors: [ 0xb9bcbf, 0xf1f1ee, 0x0e0f12, 0x9cc4e0, 0xd9541e, 0x8a1218 ], accent: 0xd0121b, zR: - 2.386, zF: 2.745, axle: [ 1.743, - 1.162 ], track: 0.842, tyreR: 0.369, archR: 0.46, sill: 0.12, rim: 0x1a1a1c, spokes: 5, sit: 0.085, wells: false, noRev: true, exhaust: [] } ),
	// the A-team's van, the second secret car: the livery is the model's own picture, so no repaint; side pipes under the sills (no tail pipe)
	vandura: stand( 'touring', { name: 'GMC Vandura', fixed: true, colors: [ 0x0b0b0d ], accent: 0x8a1218, zR: - 3.147, zF: 2.197, axle: [ 1.43, - 1.745 ], track: 0.898, tyreR: 0.336, archR: 0.45, sill: 0.3, rim: 0x8a1218, spokes: 12, sit: 0.048, exhaust: [] } ),
	// the rescue mode's two (src/rescue.js, 26 Dec 2026), modelled by hand from Martin's photographs (scripts/models/rescue): the livery is the
	// model's own picture, so no repaint. sit: how much lower than the others' 0.56 m the shell stands under its centre of mass
	scania: stand( 'touring', { name: 'Scania P450 XT', fixed: true, wells: false, noRev: true, colors: [ 0xc4161c ], accent: 0xf2c200, zR: - 4.05, zF: 3.95, axle: [ 2.5, - 1.83 ], track: 1.02, tyreR: 0.54, archR: 0.66, sill: 0.5, rim: 0x96989b, spokes: 10, sit: 0.288, exhaust: [] } ),
	sprinter: stand( 'touring', { name: 'Mercedes-Benz Sprinter', fixed: true, wells: false, noRev: true, colors: [ 0xf2f2f0 ], accent: 0xc8202a, zR: - 3.2, zF: 2.85, axle: [ 1.78, - 1.885 ], track: 0.86, tyreR: 0.355, archR: 0.46, sill: 0.3, rim: 0x9ea0a3, spokes: 10, sit: 0.091, exhaust: [] } ),
	// (sit: a 5 cm lift: the shell stands that much higher over its wheels than the model was drawn. axles: solid axles that move with the wheels, car.axles)
	defender: stand( 'touring', { name: 'Defender 90', sit: 0.195, colors: [ 0x24452f, 0xe9e7df, 0x1b2a3d, 0x111214, 0xb59a6a, 0x7a1a17 ], accent: 0x111111, zR: - 1.963, zF: 1.719, axle: [ 1.13, - 1.23 ], track: 0.702, tyreR: 0.385, archR: 0.52, sill: 0.4, rim: 0xc3c7cc, spokes: 8, exhaust: [], beams: true } ),
	// the first motorcycle (src/moto.js how it rides, src/moto-look.js how it is drawn). open: no arches, no parts from the tuning shop
	ktm300: stand( 'coupe', { name: 'KTM 300 EXC', moto: true, open: true, noRev: true, sit: 0.16, colors: [ 0xf2590c, 0xf1f1ee, 0x111214, 0x1f4fa8, 0x9c1420, 0xe8c51c ], accent: 0x111111, zR: - 1.05, zF: 1.15, axle: [ 0.79, - 0.69 ], track: 0.03, tyreR: 0.35, archR: 0.5, sill: 0.4, rim: 0x1a1a1c, spokes: 18, exhaust: [] } ),
	batmobile: stand( 'coupe', { name: 'Batmobile', sit: 0.14, fixed: true, colors: [ 0x0b0b0d ], accent: 0x111111, zR: - 3.371, zF: 3.079, axle: [ 1.865, - 2.02 ], track: 0.895, tyreR: 0.43, archR: 0.52, sill: 0.2, rim: 0x1a1a1c, spokes: 6, exhaust: [ [ 0, 0.36 ] ] } ),
} );

export const CAR_IDS = Object.keys( DEFS );
// the Roadster's thruster plume (buildCar, D.jets): an open tube 1 m long along -Z from its nozzle at 0, 7 cm across there and
// 0.42 m at the end; its picture fades along the length (v) in streaks round it (u)
let JET_GEO = null, JET_TEX = null;
function jetGeo() {

	if ( JET_GEO ) return JET_GEO;
	return JET_GEO = new THREE.CylinderGeometry( 0.42, 0.035, 1, 20, 6, true ).rotateX( - Math.PI / 2 ).translate( 0, 0, - 0.5 );

}
function jetTex() {

	if ( JET_TEX ) return JET_TEX;
	const W = 64, H = 128, c = document.createElement( 'canvas' ); c.width = W; c.height = H;
	const g = c.getContext( '2d' ), img = g.createImageData( W, H ), d = img.data;
	let seed = 11; const rnd = () => ( seed = ( seed * 16807 ) % 2147483647 ) / 2147483647;
	const streak = Array.from( { length: W }, () => 0.55 + 0.45 * rnd() );
	for ( let y = 0; y < H; y ++ ) for ( let x = 0; x < W; x ++ ) {

		// row 0 is the far end (v = 1), the last row the nozzle: bright at the nozzle, gone by the end
		const t = y / ( H - 1 ), fade = Math.pow( t, 1.6 ), s = streak[ x ] * 0.7 + streak[ ( x + 1 ) % W ] * 0.3;
		const a = Math.min( 1, fade * ( 0.35 + 0.65 * s ) * ( 0.8 + 0.2 * rnd() ) ), i = ( y * W + x ) * 4;
		d[ i ] = d[ i + 1 ] = d[ i + 2 ] = 255 * a; d[ i + 3 ] = 255;

	}
	g.putImageData( img, 0, 0 );
	JET_TEX = new THREE.CanvasTexture( c ); JET_TEX.colorSpace = THREE.SRGBColorSpace;
	return JET_TEX;

}
export const carColors = id => ( DEFS[ id ] || DEFS.rally ).colors; // the factory paints, for the garage swatches
export const carTunable = id => !! ( DEFS[ id ] && ! DEFS[ id ].open ); // tuning shop wheels: every car with arches (not the F1 car)
export const carFixed = id => !! ( DEFS[ id ] && DEFS[ id ].fixed ); // livery and wheels as the model came: no paint or rim choice

// Sketchfab models (prepared by scripts/models/build-cars.mjs): body + four wheels in this file's body frame
// (ground y = 0, +Z forward, +X left, wheel hubs at the physics axles). Until they arrive the procedural cars show.
//   rally   - "1998 Subaru Impreza 22B STi" by ddiaz-design
//   touring - "Volvo 850 T5 R Estate 1995" by szymonpasterczyk
//   coupe   - "BMW M3 Coupe (E30) 1986" by Lexyc16
//   sierra  - "Ford Sierra Cosworth RS500" by TheTallOne
//   porsche - "Porsche 911 (930) Turbo 1975" by Lexyc16
//   evo     - "Mitsubishi Lancer Evolution 6 | www.vecarz.com" by heynic (ddiaz-design's 1999 Tommi Makinen Edition)
//   zx      - "Nissan Fairlady 300ZX (Z32) 1989" by Lexyc16
//   celica  - "Toyota Celica WRC Carlos Sainz" (ST185, Castrol livery)
//   r34     - "Nissan R34 Brians Fast Furious | www.vecarz.com" by heynic (ddiaz-design / DRIVER-FIRE)
//   gryaris - "Toyota GR Yaris Rally WRC | www.vecarz.com" by heynic (BOOST7)
//   f40     - "LB-Works Ferrari F40 | www.vecarz.com" by heynic (bohmerang)
//   golf4   - "Volkswagen Golf MK4 1.6/1.9TDI/GTI/R32" by szymonpasterczyk734, CC BY 4.0; put together as the R32, tyres added
//   omega   - "Opel Omega A 1986-1998" by szymonpasterczyk734, CC BY 4.0; put together as the 3000 (scripts/models/omega-prep.mjs)
//   saab900 - "Saab 900 T16S Aero" by stefanvanderweele (3D Warehouse); prepared by scripts/models/saab900-prep.py (Aero rims built there)
//   m3e46   - "BMW M3 E46" by MMC Works (Marcio Meireles), CC BY 4.0; stratos - "Lancia Stratos HF - Rally" by James Slater, CC BY 4.0
//   XP cars (Sketchfab, downloadable): golf2 "1992 Volkswagen Golf GTI Mk2", m3e36 "1993 BMW M3 Coupe (E36)",
//   evo190 "1990 Mercedes-Benz 190E 2.5-16 Evolution II", rs2 "1995 Audi RS2 Avant", m5e39 "2003 BMW M5 E39",
//   supra "Toyota Supra MK4", delta "Lancia Delta HF Integrale Martini 1992", quattro "Audi Sport Quattro S1 Group B",
//   pikes "peugeot_205_pikes_peak", fiesta "Ford Fiesta WRC" (see CREDITS.md)
//   cuda    - "Plymouth Hemi Cuda 1971 | www.vecarz.com" by heynic (ddiaz-design)
//   fabia   - "Skoda Fabia RS WRC | www.vecarz.com" by heynic (BOOST7), CC BY 4.0; livery repainted
//   i20     - "Hyundai i20 Wrc | www.vecarz.com" by heynic (BOOST7), CC BY 4.0; livery repainted
//   rx7     - "Mazda RX-7 FD" by Lexyc16, CC BY 4.0; lmgt3 - "Race Car 01" by toddeppe, CC BY 4.0, lettering taken off
//   gt40    - "Ford GT40 MK II" by JEROLDINA, CC BY 4.0; groupc - "Le Mans Race Car" by Naudaff3D, CC BY 4.0
//   f108    - "2008 BMW Sauber F1.08" by Tyler_Dave, CC BY 4.0; sponsor marks taken off
//   batmobile - "Michael Keaton/1989/Batmobile" by WBUCAROLOPEZ (the secret car)
//   vandura - "GMC Vandura 1983 A-team van", 3ddd / 3dsky model 2893044 (the second secret car; scripts/models/vandura-prep.mjs)
const MODELS = {};

// Painted liveries for models that came without one, drawn in the paint shader from the body-frame position
// (colour 0; any other colour repaints). tanak: Ott Tänak and Martin Järveoja's 2017 M-Sport Fiesta WRC, white with
// the blue facets of the 'disguise' test livery, thickest low down and towards the nose and tail.
const LIVERY_GLSL = {
	tanak: `
	#define LIV_DZ - 0.12
	#define LIV_DY 0.6
	#define LIV_RZ - 0.45
	vec3 livery( vec3 p, vec3 n ) {
		bool top = abs( n.y ) > 0.7, end = ! top && abs( n.z ) > abs( n.x );
		vec2 q = ( top ? vec2( p.z, abs( p.x ) ) : end ? vec2( abs( p.x ) + p.z, p.y ) : vec2( p.z, p.y ) ) * 3.0;
		vec2 s = vec2( q.x + q.y * 0.57735, q.y * 1.1547 ), c = floor( s ), f = fract( s );
		vec2 id = c * 2.0 + step( 1.0, f.x + f.y );
		float h = fract( sin( dot( id, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), h2 = fract( h * 17.31 + 0.13 );
		// the race number (Martin, 7 Dec 2026: Tänak's number and nothing else, no sponsors, no lettering): a white
		// panel with a black edge on both doors and across the roof, Tänak's 8 in black
		bool side = ! top && abs( n.x ) > 0.6;
		vec2 nc = side ? vec2( p.z - LIV_DZ, p.y - LIV_DY ) : top ? vec2( p.z - LIV_RZ, p.x ) : vec2( 9.0 );
		vec2 hs = side ? vec2( 0.21, 0.16 ) : vec2( 0.24, 0.19 );
		vec2 bq = abs( nc ) - hs + 0.03;
		float box = length( max( bq, 0.0 ) ) + min( max( bq.x, bq.y ), 0.0 ) - 0.03;
		if ( box < 0.0 ) {
			if ( box > - 0.014 ) return vec3( 0.02 );
			float k = side ? 1.0 : 1.15; // digit size
			vec2 nq = side ? nc : vec2( nc.y, nc.x ); // on the roof it reads from the car's left
			nq /= k;
			vec2 d1 = ( nq - vec2( 0.0, 0.058 ) ) / vec2( 0.05, 0.052 ), d2 = ( nq - vec2( 0.0, - 0.06 ) ) / vec2( 0.058, 0.062 );
			float r8 = min( abs( length( d1 ) - 1.0 ) * 0.05, abs( length( d2 ) - 1.0 ) * 0.058 );
			return r8 < 0.017 ? vec3( 0.015 ) : vec3( 0.93, 0.93, 0.92 );
		}
		float d = top ? 0.08 + 0.35 * smoothstep( 1.1, 1.9, abs( p.z + 0.1 ) )
			: 0.1 + 0.75 * smoothstep( 0.95, 0.3, p.y ) + 0.35 * smoothstep( 0.8, 1.8, abs( p.z + 0.1 ) );
		if ( h > d ) return vec3( 0.86, 0.87, 0.86 );
		return h2 < 0.35 ? vec3( 0.0, 0.017, 0.12 ) : h2 < 0.7 ? vec3( 0.006, 0.07, 0.45 ) : h2 < 0.9 ? vec3( 0.07, 0.34, 0.74 ) : vec3( 0.36, 0.6, 0.85 );
	}`,
};
function livery( mat, toBody, name ) {

	const liv = { value: 1 };
	mat.userData.liv = liv;
	mat.onBeforeCompile = sh => {

		sh.uniforms.uLiv = liv; sh.uniforms.uLM = { value: toBody };
		sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>\nuniform mat4 uLM; varying vec3 vLP; varying vec3 vLN;' )
			.replace( '#include <begin_vertex>', '#include <begin_vertex>\nvLP = ( uLM * vec4( position, 1.0 ) ).xyz; vLN = normalize( mat3( uLM ) * objectNormal );' );
		sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>\nuniform float uLiv; varying vec3 vLP; varying vec3 vLN;' + LIVERY_GLSL[ name ] )
			.replace( '#include <color_fragment>', '#include <color_fragment>\nif ( uLiv > 0.5 ) diffuseColor.rgb = livery( vLP, normalize( vLN ) );' );

	};
	mat.customProgramCacheKey = () => 'livery-' + name;

}

// Estonian number plates: front and rear plate centre [ height, z, x, tilt ] in the body frame of each model. z and tilt were
// found with rays at the plate's edges and corners (scripts/icons/carcheck.html plates(), 9 Dec 2026): several plates floated
// up to 10 cm off their panel or had a corner inside it (the E36 and RS2 rear plates lost their blue EU strip in the body)
const PLATES = { rally: { f: [ 0.47, 1.882 ], r: [ 0.37, - 2.369, 0, 0.093 ] }, touring: { f: [ 0.396, 2 ], r: [ 0.73, - 2.58, 0, 0.096 ] }, coupe: { f: [ 0.4, 2.017, 0, - 0.018 ], r: [ 0.605, - 2.186, 0, 0.202 ] }, sierra: { f: [ 0.42, 2.095, 0, 0.24 ], r: [ 0.7, - 2.39, 0, 0.134 ] }, porsche: { f: [ 0.275, 2.233, 0, 0.158 ], r: [ 0.355, - 1.895, 0, - 0.061 ] },
	// the Tommi Makinen Edition carries its front plate on a pad off to the left of the bumper (third number: x)
	evo: { f: [ 0.368, 1.896, 0.37, 0.074 ], r: [ 0.55, - 2.422, 0, - 0.163 ] }, zx: { f: [ 0.36, 2.006, 0, - 0.09 ], r: [ 0.42, - 2.304, 0, 0.029 ] }, // the 300ZX's rear recess is cut for a short US plate: the EU plate sits over it
	// XP cars, read off orthographic front and rear views with a 5 cm grid and ray-cast depth (Dec 2026)
	// the R34's rear recess is cut for a short Japanese plate: the EU plate sits over it, low enough to leave the reversing lamps free
	scania: { f: [ 0.62, 3.93, 0, 0 ], r: [ 0.76, - 4.0, 0, 0 ] }, sprinter: { f: [ 0.37, 2.8, 0, 0 ], r: [ 0.585, - 3.11, 0.43, 0 ] },
	r34: { f: [ 0.505, 2.174, 0, 0 ], r: [ 0.465, - 2.447, 0, 0 ] },
	rx7: { f: [ 0.27, 1.995, 0, 0 ], r: [ 0.4, - 2.205, 0, 0 ] },
	m3e46: { f: [ 0.42, 2.142, 0, 0 ], r: [ 0.72, - 2.292, 0, 0.1 ] },
	omega: { f: [ 0.4, 2.17, 0, 0.06 ], r: [ 0.735, - 2.347, 0, - 0.02 ] }, saab900: { f: [ 0.4, 2.042, 0, 0 ], r: [ 0.57, - 2.503, 0, 0 ] },
	golf4: { f: [ 0.45, 1.897, 0, - 0.138 ], r: [ 0.4, - 2.197, 0, 0.221 ] }, golf2: { f: [ 0.43, 1.752, 0, - 0.012 ], r: [ 0.83, - 2.129, 0, 0.301 ] }, m3e36: { f: [ 0.34, 2.041, 0, 0.121 ], r: [ 0.758, - 2.242, 0, 0.102 ] }, rs2: { f: [ 0.43, 2.008, 0, - 0.014 ], r: [ 0.38, - 2.446, 0, - 0.109 ] },
	m5e39: { f: [ 0.39, 2.239, 0, 0.035 ], r: [ 0.61, - 2.463, 0, 0.307 ] }, supra: { f: [ 0.41, 2.11, 0, 0.241 ], r: [ 0.565, - 2.308, 0, - 0.015 ] }, fiesta: { f: [ 0.53, 1.809 ], r: [ 0.756, - 2.007, 0, 0.074 ] } };
// puts a plate on its spot: [ y, z, x, tilt ] in the body frame; tilt = atan2( z of the panel at the plate's top edge - z at its
// bottom edge, their height apart ), the lean of the panel it is bolted to, so it lies flat on it
const _pb = new THREE.Matrix4(), _px = new THREE.Vector3(), _py = new THREE.Vector3(), _pz = new THREE.Vector3();
// drops the upright triangles facing the driver in a box above the Volvo's cluster (body frame, before BODY_SHIFT) from a
// glass mesh's index; the geometry is shared by every copy of the model, so once per geometry
// PANES: per car, the box ( x, y, z ranges in the body frame ) the stray pane sits in
const PANES = { touring: [ 0.15, 0.55, 1.05, 1.26, 0.15, 0.3 ],
	// the Golf R32's glass has the same kind of upright pane at the driver's eye line, a rounded rectangle 30 cm behind the
	// windscreen: from the cockpit it read as a pale smudge in the middle of the view (Martin, 15 Dec 2026)
	golf4: [ 0.05, 0.65, 0.92, 1.22, 0.28, 0.46 ] };
function dropPane( o, B = PANES.touring ) {

	const g = o.geometry;
	if ( g.userData.paneDropped || ! g.index ) return;
	g.userData.paneDropped = true;
	const pos = g.attributes.position, idx = g.index, M = o.matrixWorld, keep = [];
	const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
	for ( let t = 0; t < idx.count; t += 3 ) {

		const i0 = idx.getX( t ), i1 = idx.getX( t + 1 ), i2 = idx.getX( t + 2 );
		a.fromBufferAttribute( pos, i0 ).applyMatrix4( M ); b.fromBufferAttribute( pos, i1 ).applyMatrix4( M ); c.fromBufferAttribute( pos, i2 ).applyMatrix4( M );
		n.subVectors( c, b ).cross( e.subVectors( a, b ) ).normalize();
		const x = ( a.x + b.x + c.x ) / 3, y = ( a.y + b.y + c.y ) / 3, z = ( a.z + b.z + c.z ) / 3;
		const pane = Math.abs( n.z ) > 0.8 && x > B[ 0 ] && x < B[ 1 ] && y > B[ 2 ] && y < B[ 3 ] && z > B[ 4 ] && z < B[ 5 ];
		if ( ! pane ) keep.push( i0, i1, i2 );

	}
	g.setIndex( keep );

}

function placePlate( m, [ y, z, x = 0, tilt = 0 ], back ) {

	m.position.set( x, y, z );
	const s = back ? 1 : - 1;
	_px.set( - s, 0, 0 ); _py.set( 0, Math.cos( tilt ), Math.sin( tilt ) ); _pz.crossVectors( _px, _py );
	m.quaternion.setFromRotationMatrix( _pb.makeBasis( _px, _py, _pz ) );

}
// the player's Volvo is Martin's own car (white 1996 850 T-5 estate): it wears its real plate
const OWN_PLATE = { touring: '676 BHX' };
const plateText = id => {

	// one random plate per car, kept in this browser: three digits and three letters ("123 ABC")
	const key = 'tsoit2.plate.' + id;
	try { const v = localStorage.getItem( key ); if ( v ) return v; } catch { /* private mode */ }
	const L = 'ABCDEFGHJKLMNOPRSTUVXYZ', r = n => Math.floor( Math.random() * n );
	const t = String( 100 + r( 900 ) ) + ' ' + L[ r( L.length ) ] + L[ r( L.length ) ] + L[ r( L.length ) ];
	try { localStorage.setItem( key, t ); } catch { /* private mode */ }
	return t;

};
const plateTex = new Map();
function plateTexture( text ) {

	if ( plateTex.has( text ) ) return plateTex.get( text );
	const c = document.createElement( 'canvas' );
	c.width = 1040; c.height = 226; // 520 x 113 mm, 2 px to the millimetre
	const x = c.getContext( '2d' );
	const t = new THREE.CanvasTexture( c );
	const draw = () => {

		// white reflective plate, thin black edge with round corners
		x.fillStyle = '#111'; x.beginPath(); x.roundRect( 0, 0, 1040, 226, 16 ); x.fill();
		x.fillStyle = '#f7f7f2'; x.beginPath(); x.roundRect( 5, 5, 1030, 216, 12 ); x.fill();
		// EU band (40 mm): blue, ring of stars, EST
		x.fillStyle = '#1b3d9c'; x.beginPath(); x.roundRect( 5, 5, 84, 216, [ 12, 0, 0, 12 ] ); x.fill();
		x.fillStyle = '#ffd200';
		for ( let i = 0; i < 12; i ++ ) {

			const a = i / 12 * Math.PI * 2, sx = 47 + Math.cos( a ) * 24, sy = 64 + Math.sin( a ) * 24;
			x.beginPath();
			for ( let k = 0; k < 10; k ++ ) { const r = k % 2 ? 2.4 : 6, b = - Math.PI / 2 + k * Math.PI / 5; x.lineTo( sx + Math.cos( b ) * r, sy + Math.sin( b ) * r ); }
			x.fill();

		}

		x.fillStyle = '#fff'; x.font = '600 40px Barlow, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
		x.fillText( 'EST', 47, 188 );
		// the number: 75 mm tall characters that fill the plate, three digits, a gap, three letters,
		// each in its own cell as on a pressed plate
		x.fillStyle = '#141414'; x.font = '600 212px Barlow, "DIN Alternate", Arial, sans-serif';
		const groups = text.trim().split( /\s+/ ), chars = groups.join( '' ).length, gaps = groups.length - 1;
		const left = 104, right = 1022, gapW = 74, cell = Math.min( 150, ( right - left - gaps * gapW ) / Math.max( 1, chars ) );
		let cx = ( left + right ) / 2 - ( chars * cell + gaps * gapW ) / 2;
		for ( const [ gi, g ] of groups.entries() ) {

			if ( gi ) cx += gapW;
			for ( const ch of g ) { x.fillText( ch, cx + cell / 2, 188, cell - 12 ); cx += cell; }

		}

		t.needsUpdate = true;

	};

	draw();
	// the plate font may still be on its way: draw again when it is here
	if ( document.fonts && document.fonts.load ) document.fonts.load( '600 212px Barlow' ).then( draw, () => {} );
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	plateTex.set( text, t );
	return t;

}
// The cars opened with XP levels load on demand (garage peek, unlock, ghost): about 17 MB nobody needs at the start.
// So do the four badge cars (13 Dec 2026): 9.6 MB of the first load, locked for a new player; their own drawn body stands in.
// material of a model's cabin -> [ colour (null: its own), roughness ]
const CABIN = { coupe: { interior: [ 0x1d1e21, 0.85 ] }, zx: { 'Material.015': [ 0x1c1d20, 0.85 ] }, sierra: { Interior1: [ 0x77787e, 0.95 ] }, quattro: { 'interior.084': [ 0x141416, 0.95 ] }, m3e36: { phong13: [ null, 0.75 ] }, rs2: { material_4: [ 0x6a6b70, 0.5 ] } };
export const LAZY_CARS = new Set( [ 'golf2', 'm3e36', 'evo190', 'rs2', 'm5e39', 'supra', 'delta', 'quattro', 'pikes', 'fiesta', 'cuda', 'batmobile', 'vandura', 'celica', 'r34', 'gryaris', 'f40', 'fabia', 'i20', 'f108', 'golf4', 'roadster', 'ioniq5n', 'nvision74', 'omega', 'saab900', 'm3e46', 'stratos', 'rx7', 'lmgt3', 'gt40', 'groupc', 'scania', 'sprinter', 'defender', 'ktm300' ] );
const loader = new GLTFLoader();
loader.setMeshoptDecoder( MeshoptDecoder );
const loading = {};
// the model of one car (resolves when it is in, also when it failed: the procedural car stands in)
export function carModel( id ) {

	if ( MODELS[ id ] ) return Promise.resolve( true );
	return loading[ id ] = loading[ id ] || loader.loadAsync( `./models/${id}.glb` ).then( g => {

		g.scene.traverse( o => { if ( o.isMesh ) { o.userData.shared = true; if ( noTris( o.geometry ) ) o.visible = false; if ( o.material.map ) o.material.map.anisotropy = 8; } } );
		g.scene.updateMatrixWorld( true );
		// the steering wheel out of the shell, once per model and before anything builds a bounds tree on it (cockpit.js)
		try { splitWheel( g.scene, id ); } catch ( e ) { console.warn( 'steering wheel', id, e ); }
		MODELS[ id ] = g.scene;
		if ( MOTO[ id ] ) return loadRider().then( () => true ); // a bike comes with its rider
		return true;

	} ).catch( e => { console.warn( 'car model', id, e ); return false; } );

}
export const hasCarModel = id => !! MODELS[ id ];
// The models of the cars open from the start: 7 MB, of which the start needs only the player's own (makeCar asks for that one by
// itself). The rest waits for `loadCars`: main.js calls it once the city round the car is in (23 Dec 2026).
let goCars;
export const loadCars = () => goCars();
const carsAsked = new Promise( r => { goCars = r; } );
export const carModelsReady = ( async () => {

	await carsAsked;

	await Promise.all( CAR_IDS.filter( id => ! LAZY_CARS.has( id ) ).map( id => carModel( id ) ) );
	return Object.keys( MODELS ).length;

} )();

// ---------- body ----------
function buildBody( D ) {

	const belt = lin( D.belt ), hw = lin( D.hw ), roof = lin( D.roof ), hwR = lin( D.hwR );
	const bot = z => {

		let y = D.sill;
		for ( const a of D.axle ) {

			const dz = Math.abs( z - a );
			if ( dz < D.archR + 1e-4 ) y = Math.max( y, D.tyreR - 0.02 + Math.sqrt( Math.max( 0, D.archR * D.archR - dz * dz ) ) * 0.95 );

		}

		return y;

	};

	// stations: every key position, glass/greenhouse edges and points around each wheel arch
	const zs = new Set();
	const add = z => { if ( z >= D.zR - 1e-6 && z <= D.zF + 1e-6 ) zs.add( Math.round( z * 1000 ) / 1000 ); };
	[ D.belt, D.hw, D.roof, D.hwR ].forEach( k => k.forEach( p => add( p[ 0 ] ) ) );
	[ ...D.topGlass, ...D.sideGlass ].forEach( r => { add( r[ 0 ] ); add( r[ 1 ] ); } );
	add( D.gh[ 0 ] ); add( D.gh[ 1 ] );
	for ( const a of D.axle ) for ( const t of [ - 1, - 0.97, - 0.8, - 0.5, - 0.2, 0.2, 0.5, 0.8, 0.97, 1 ] ) add( a + t * D.archR );
	for ( const a of D.axle ) { add( a - D.archR - 0.01 ); add( a + D.archR + 0.01 ); }
	const Z = [ ...zs ].sort( ( a, b ) => a - b );

	// cross-section (right side, x>0... mirrored later), bottom centre to roof centre
	const ring = z => {

		const b = bot( z ), bl = belt( z ), w = hw( z );
		const inGH = z >= D.gh[ 0 ] - 1e-4 && z <= D.gh[ 1 ] + 1e-4;
		const inner = Math.min( D.track - 0.17, w - 0.06 );
		const p = [ [ 0, D.sill + 0.02 ], [ inner, D.sill + 0.02 ], [ w - 0.03, b ], [ w, Math.min( b + 0.06, bl - 0.3 ) ], [ w, bl - 0.27 ], [ w, bl - 0.1 ], [ w - 0.025, bl ] ];
		if ( inGH ) {

			const r = roof( z ), wr = hwR( z );
			p.push( [ w - 0.07, bl + 0.03 ], [ wr, Math.max( bl + 0.04, r - 0.07 ) ], [ wr - 0.06, r - 0.005 ], [ 0, r ] );

		} else p.push( [ w - 0.1, bl + 0.025 ], [ w - 0.22, bl + 0.04 ], [ w - 0.34, bl + 0.05 ], [ 0, bl + 0.065 ] );
		return p;

	};

	// ring segment index -> part: 0 under, 1 liner, 2 rocker, 3 lower door, 4 upper door, 5 shoulder, 6 sill, 7 side window, 8 rail, 9 roof/top
	const part = ( z, s ) => {

		if ( s === 0 || s === 1 ) return 'black';
		if ( s === 2 ) return 'trim';
		if ( s === 3 ) return D.stripe === 'lower' ? 'accent' : 'paint';
		if ( s === 4 ) return D.stripe === 'upper' ? 'accent' : 'paint';
		if ( s === 7 ) return inR( z, D.sideGlass ) ? 'glass' : 'paint';
		if ( s === 9 ) return inR( z, D.topGlass ) ? 'glass' : 'paint';
		return 'paint';

	};

	const buf = { paint: [], accent: [], glass: [], black: [], trim: [] };
	const tri = ( m, a, b, c ) => buf[ m ].push( ...a, ...b, ...c );
	const rings = Z.map( z => ring( z ).map( ( [ x, y ] ) => [ x, y, z ] ) );
	for ( let i = 0; i + 1 < Z.length; i ++ ) {

		const A = rings[ i ], B = rings[ i + 1 ], zm = ( Z[ i ] + Z[ i + 1 ] ) / 2;
		for ( let s = 0; s + 1 < A.length; s ++ ) {

			const m = part( zm, s );
			for ( const sx of [ 1, - 1 ] ) {

				const a = [ A[ s ][ 0 ] * sx, A[ s ][ 1 ], A[ s ][ 2 ] ], b = [ A[ s + 1 ][ 0 ] * sx, A[ s + 1 ][ 1 ], A[ s + 1 ][ 2 ] ];
				const c = [ B[ s + 1 ][ 0 ] * sx, B[ s + 1 ][ 1 ], B[ s + 1 ][ 2 ] ], d = [ B[ s ][ 0 ] * sx, B[ s ][ 1 ], B[ s ][ 2 ] ];
				if ( sx > 0 ) { tri( m, a, c, d ); tri( m, a, b, c ); } else { tri( m, a, d, c ); tri( m, a, c, b ); }

			}

		}

	}

	// end caps (front and rear faces)
	for ( const [ R, front ] of [ [ rings[ 0 ], false ], [ rings[ rings.length - 1 ], true ] ] ) {

		const full = [ ...R.slice( 0, - 1 ), ...R.slice( 1 ).reverse().map( ( [ x, y, z ] ) => [ - x, y, z ] ) ];
		const c = [ 0, full.reduce( ( s, p ) => s + p[ 1 ], 0 ) / full.length, R[ 0 ][ 2 ] ];
		for ( let k = 0; k < full.length; k ++ ) {

			const a = full[ k ], b = full[ ( k + 1 ) % full.length ];
			tri( 'paint', c, b, a ); tri( 'paint', c, a, b ); // both sides, so the face shows whichever way it winds

		}

	}

	return { buf, belt, hw, roof, hwR, bot };

}

function geo( arr ) {

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( arr, 3 ) );
	g.computeVertexNormals();
	return g;

}

// Where a ray from outside meets a car's body, per car id (see `surfaceZ` in buildCar): every car of an id has the same body.
const SURF = new Map();
// per car id: the emblem sticker's geometry (body frame), or null where no panel was found
const STICK = new Map();
// per car: the sticker [ further back (m), rows lower (2.5 cm each) ] where the front door starts further back than the arch
// says (the 'Cuda's long wing) or the mirror's foot covers the door's corner (looked over with scripts/icons/emblem-check.py)
// [ 2 ]: a height (m, body frame) to put it at instead, where the widest band is the Sierra's flared sill and not the door
const STICK_ADJ = { cuda: [ 0.32, 0 ], touring: [ 0.08, 3 ], delta: [ 0.04, 3 ], sierra: [ 0.02, 0, 0.8 ], ioniq5n: [ 0.05, 7 ], saab900: [ 0.1, 0 ] }; // ioniq5n: under the black wedge of the NPX1's side graphic
// emblem code -> its texture (the sticker); kept small, every car with the same emblem shares one
const EMB_TEX = new Map();
function emblemTex( L ) {

	const code = encode( L );
	let t = EMB_TEX.get( code );
	if ( t ) return t;
	if ( EMB_TEX.size > 48 ) { const k = EMB_TEX.keys().next().value; EMB_TEX.get( k ).dispose(); EMB_TEX.delete( k ); }
	const c = emblemCanvas( L, 256, () => { t.needsUpdate = true; } );
	t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	EMB_TEX.set( code, t );
	return t;

}
// which cars take the aero parts (tuning.js AERO): every car with a model but the F1 car (open wheels, its own aero)
export const carAero = id => !! ( DEFS[ id ] && ! DEFS[ id ].open );
// no splitter: the Pikes Peak 205's own front wing is in its model, the Batmobile's nose has no bumper to hang one on
const NO_SPLITTER = new Set( [ 'pikes', 'batmobile' ] );
export const aeroFits = ( id, part ) => carAero( id ) && ! ( part === 'splitter' && NO_SPLITTER.has( id ) );
// the exhaust part's tips: cars whose tailpipe is something else (the Batmobile's nozzle, the Roadster's jets); a tip moved off
// the measured place: [ x out, y up, z back, the pipe's end when the rays find none ] in metres; the brake's place on a factory wheel, out from the hub
const TIPS_NO = new Set( [ 'batmobile', 'roadster', 'vandura', 'scania', 'sprinter', 'defender' ] ), TIPS_AT = { celica: [ 0, 0, - 0.1 ], golf2: [ 0, 0, - 0.05 ], quattro: [ 0, 0, - 0.05 ], m3e36: [ 0.05, 0.07, 0, - 2.19 ], gryaris: [ - 0.13, 0.07, 0, - 2.07 ] }, TIP_Z = new Map(), BRAKE_X = 0.02;
// the splitter's carbon
const CARBON = new THREE.MeshStandardMaterial( { color: 0x17181b, roughness: 0.42, metalness: 0.25 } );
const DISC_IDS = [ 'discs', 'dslot', 'dring' ], DISC_R = {}; // DISC_R: a factory rim's radius over its tyre's where 0.66 does not fit
const ROOM = new Map(); // per car id: the highest each wheel's centre may go into its arch (body frame)

// opt.still: a car that only stands (parked in town, at the car meet, in the paddock): no brake or reversing lamp glows.
export function buildCar( id = 'rally', colorIndex = 0, opt = {} ) {

	const D = DEFS[ id ] || DEFS.rally;
	// a colour index is the player's own car (game, garage); a colour string is one of the car-meet cars
	const own = typeof colorIndex !== 'string';
	const root = new THREE.Group();
	const body = new THREE.Group();
	body.position.y = GROUND;
	root.add( body );

	const flat = { flatShading: true };
	const M = {
		paint: new THREE.MeshPhysicalMaterial( { color: D.colors[ 0 ], metalness: 0.15, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.08, ...flat } ),
		accent: new THREE.MeshStandardMaterial( { color: D.accent, metalness: 0.1, roughness: 0.4, ...flat } ),
		glass: new THREE.MeshStandardMaterial( { color: 0x0d141b, metalness: 0.6, roughness: 0.08, ...flat } ),
		black: new THREE.MeshStandardMaterial( { color: 0x0c0d0f, roughness: 0.9, side: THREE.DoubleSide } ),
		trim: new THREE.MeshStandardMaterial( { color: 0x1d1f23, roughness: 0.6, ...flat } ),
		chrome: new THREE.MeshStandardMaterial( { color: 0xd6dade, metalness: 1, roughness: 0.18 } ),
		lamp: new THREE.MeshStandardMaterial( { color: 0xfff4dc, emissive: 0xffd28a, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.2 } ), // daytime: lamps only glint
		tail: new THREE.MeshStandardMaterial( { color: 0x8a0d12, emissive: 0xff2020, emissiveIntensity: 0.45, roughness: 0.2 } ),
		amber: new THREE.MeshStandardMaterial( { color: 0xff9a1a, emissive: 0xff8000, emissiveIntensity: 0.3, roughness: 0.2 } ),
		rim: new THREE.MeshStandardMaterial( { color: D.rim, metalness: 0.75, roughness: 0.3, ...flat } ),
		tyre: new THREE.MeshStandardMaterial( { color: 0x151517, roughness: 0.95, ...flat } ),
	};

	const B = buildBody( D );
	for ( const k in B.buf ) {

		if ( ! B.buf[ k ].length ) continue;
		const m = new THREE.Mesh( geo( B.buf[ k ] ), M[ k ] );
		m.castShadow = k !== 'glass';
		body.add( m );

	}

	const box = ( w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0 ) => {

		const b = new THREE.Mesh( new THREE.BoxGeometry( w, h, d ), mat );
		b.position.set( x, y, z ); b.rotation.set( rx, ry, rz ); b.castShadow = true;
		body.add( b );
		return b;

	};

	const cyl = ( r, len, mat, x, y, z, seg = 12 ) => {

		const c = new THREE.Mesh( new THREE.CylinderGeometry( r, r, len, seg ).rotateX( Math.PI / 2 ), mat );
		c.position.set( x, y, z );
		body.add( c );
		return c;

	};

	const zF = D.zF, zR = D.zR, wF = B.hw( zF ), wR = B.hw( zR ), bF = B.belt( zF ), bR = B.belt( zR );

	// ---- front face: bumper, grille, lights ----
	box( wF * 2 - 0.06, 0.12, 0.05, M.trim, 0, D.sill + 0.12, zF + 0.01 ); // lower bumper / intake
	if ( D.lights.front === 'round' ) {

		box( 0.42, 0.09, 0.03, M.black, 0, bF - 0.12, zF + 0.012 ); // small grille
		for ( const s of [ - 1, 1 ] ) {

			box( 0.34, 0.12, 0.03, M.lamp, s * ( wF - 0.24 ), bF - 0.1, zF + 0.012 );
			box( 0.1, 0.07, 0.03, M.amber, s * ( wF - 0.06 ), bF - 0.12, zF - 0.02 );

		}

	} else if ( D.lights.front === 'rect' ) {

		box( wF * 2 - 0.12, 0.16, 0.03, M.black, 0, bF - 0.12, zF + 0.012 ); // full-width grille band
		for ( const s of [ - 1, 1 ] ) {

			box( 0.36, 0.14, 0.035, M.lamp, s * ( wF - 0.25 ), bF - 0.12, zF + 0.014 );
			box( 0.12, 0.14, 0.035, M.amber, s * ( wF - 0.03 ), bF - 0.12, zF + 0.01 );

		}

		box( 0.16, 0.1, 0.04, M.chrome, 0, bF - 0.12, zF + 0.02 );

	} else {

		for ( const s of [ - 1, 1 ] ) {

			box( 0.13, 0.13, 0.03, M.chrome, s * 0.09, bF - 0.13, zF + 0.012 ); // twin grille
			box( 0.11, 0.11, 0.035, M.black, s * 0.09, bF - 0.13, zF + 0.016 );
			box( 0.5, 0.14, 0.03, M.black, s * ( wF - 0.29 ), bF - 0.12, zF + 0.01 ); // lamp housing
			for ( const k of [ 0, 1 ] ) cyl( 0.055, 0.03, M.lamp, s * ( wF - 0.15 - k * 0.2 ), bF - 0.12, zF + 0.02, 14 );

		}

	}

	// ---- rear face: lights, plate ----
	for ( const s of [ - 1, 1 ] ) {

		if ( D.lights.rear === 'tall' ) box( 0.12, 0.5, 0.03, M.tail, s * ( wR - 0.08 ), bR + 0.12, zR - 0.012 );
		else box( 0.44, 0.13, 0.03, M.tail, s * ( wR - 0.24 ), bR - 0.12, zR - 0.012 );

	}

	box( 0.5, 0.11, 0.02, new THREE.MeshStandardMaterial( { color: 0xf2f2ee, roughness: 0.6 } ), 0, D.sill + 0.3, zR - 0.015 );
	box( wR * 2 - 0.04, 0.1, 0.05, M.trim, 0, D.sill + 0.1, zR - 0.01 );
	for ( const [ ex, ey ] of D.exhaust ) cyl( 0.045, 0.16, M.chrome, ex, ey, zR - 0.03, 10 );

	// ---- mirrors, door handles ----
	const zA = D.gh[ 1 ] - 0.12;
	for ( const s of [ - 1, 1 ] ) {

		box( 0.1, 0.1, 0.16, M.paint, s * ( B.hw( zA ) + 0.06 ), B.belt( zA ) + 0.09, zA );
		box( 0.03, 0.08, 0.12, M.glass, s * ( B.hw( zA ) + 0.11 ), B.belt( zA ) + 0.09, zA - 0.01 );
		box( 0.02, 0.025, 0.12, M.trim, s * ( B.hw( 0.1 ) + 0.005 ), B.belt( 0.1 ) - 0.09, 0.1 );

	}

	// ---- extras ----
	const X = new Set( D.extras );
	if ( X.has( 'scoop' ) ) {

		const g = new THREE.BufferGeometry();
		const y0 = B.belt( 1.35 ) + 0.06, y1 = B.belt( 0.95 ) + 0.065;
		const v = [ - 0.28, y0, 1.35, 0.28, y0, 1.35, 0.25, y1 + 0.08, 0.95, - 0.25, y1 + 0.08, 0.95, - 0.25, y1, 0.95, 0.25, y1, 0.95 ];
		g.setAttribute( 'position', new THREE.Float32BufferAttribute( v, 3 ) );
		g.setIndex( [ 0, 2, 1, 0, 3, 2, 0, 4, 3, 1, 2, 5, 3, 4, 5, 3, 5, 2 ] );
		g.computeVertexNormals();
		const sc = new THREE.Mesh( g, M.paint ); sc.castShadow = true; body.add( sc );
		box( 0.44, 0.06, 0.02, M.black, 0, y1 + 0.045, 0.94 );

	}

	if ( X.has( 'wing' ) ) {

		const zw = zR + 0.22, yw = B.belt( zw ) + 0.3;
		box( 1.6, 0.03, 0.32, M.paint, 0, yw, zw, 0.08 );
		box( 1.6, 0.02, 0.1, M.black, 0, yw + 0.04, zw - 0.17, 0.5 );
		for ( const s of [ - 1, 1 ] ) { box( 0.04, 0.3, 0.12, M.black, s * 0.55, yw - 0.15, zw ); box( 0.02, 0.2, 0.4, M.paint, s * 0.8, yw + 0.02, zw ); }

	}

	if ( X.has( 'vent' ) ) box( 0.3, 0.05, 0.2, M.black, 0, B.roof( - 0.3 ) + 0.02, - 0.3 );
	if ( X.has( 'fogs' ) ) for ( const s of [ - 1, 1 ] ) cyl( 0.075, 0.04, M.lamp, s * 0.5, D.sill + 0.2, zF + 0.03, 14 );
	if ( X.has( 'flaps' ) ) for ( const [ x, z ] of [ [ 0.72, D.axle[ 0 ] - 0.48 ], [ - 0.72, D.axle[ 0 ] - 0.48 ], [ 0.72, D.axle[ 1 ] - 0.48 ], [ - 0.72, D.axle[ 1 ] - 0.48 ] ] ) box( 0.28, 0.22, 0.012, new THREE.MeshStandardMaterial( { color: 0xd01c22, roughness: 0.8 } ), x, 0.17, z );
	if ( X.has( 'splitter' ) ) box( wF * 2 + 0.06, 0.03, 0.2, M.black, 0, D.sill - 0.02, zF - 0.02 );
	if ( X.has( 'tailspoiler' ) ) box( B.hwR( D.gh[ 0 ] ) * 2 + 0.1, 0.03, 0.26, M.black, 0, B.roof( D.gh[ 0 ] ) + 0.06, D.gh[ 0 ] - 0.08, - 0.18 );
	if ( X.has( 'lip' ) ) box( 1.1, 0.03, 0.1, M.paint, 0, B.belt( zR + 0.1 ) + 0.07, zR + 0.12, - 0.25 );

	// ---- wheel wells: a dark liner over each wheel and a half disc on its inner side, so the arch reads dark at
	// noon instead of showing sky or the street through the body (the sun and sky light reach in there otherwise)
	const wellMat = new THREE.MeshBasicMaterial( { color: 0x060606, side: THREE.DoubleSide } );
	const wells = [], WP = [], WI = [];
	const well = ( hx, hy, hz, r, w ) => {

		const g = new THREE.BufferGeometry(), P = [], I = [], N = 14, a0 = - 0.25, a1 = Math.PI + 0.25, sx = Math.sign( hx );
		for ( let k = 0; k <= N; k ++ ) {

			const a = a0 + ( a1 - a0 ) * k / N, y = Math.sin( a ) * r, z = Math.cos( a ) * r;
			P.push( - w / 2, y, z, w / 2, y, z );
			if ( k ) I.push( 2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k );

		}

		// the half disc goes into the liner's own geometry: one draw call a well, not two (Mootor 2.0, 16 Dec 2026)
		const dg = new THREE.CircleGeometry( r, 14, 0, Math.PI ).rotateY( Math.PI / 2 ).translate( - sx * w / 2, 0, 0 );
		const base = P.length / 3, dp = dg.attributes.position.array, di = dg.index.array;
		for ( let k = 0; k < dp.length; k ++ ) P.push( dp[ k ] );
		for ( let k = 0; k < di.length; k ++ ) I.push( base + di[ k ] );
		dg.dispose();
		g.dispose();
		// all four wells are one mesh in the body's frame: one draw call, not four (Mootor 2.0, 16 Dec 2026)
		const b0 = WP.length / 3;
		for ( let k = 0; k < P.length; k += 3 ) WP.push( P[ k ] + hx, P[ k + 1 ] + hy, P[ k + 2 ] + hz );
		for ( let k = 0; k < I.length; k ++ ) WI.push( b0 + I[ k ] );
		if ( ! wells.length ) { const m = new THREE.Mesh( new THREE.BufferGeometry(), wellMat ); m.userData.sh = 1; body.add( m ); wells.push( m ); }
		const wg = new THREE.BufferGeometry(); wg.setAttribute( 'position', new THREE.Float32BufferAttribute( WP, 3 ) ); wg.setIndex( WI );
		wells[ 0 ].geometry.dispose(); wells[ 0 ].geometry = wg;

	};
	// ---- wheels ----
	const R = D.tyreR;
	const tyreGeo = new THREE.CylinderGeometry( R, R, 0.24, 16 ).rotateZ( Math.PI / 2 );
	const rimGeo = new THREE.CylinderGeometry( R - 0.09, R - 0.09, 0.02, 16 ).rotateZ( Math.PI / 2 );
	const hubGeo = new THREE.CylinderGeometry( 0.05, 0.05, 0.05, 8 ).rotateZ( Math.PI / 2 );
	const spokeGeo = new THREE.BoxGeometry( 0.025, R - 0.12, 0.05 ).translate( 0, ( R - 0.12 ) / 2 + 0.03, 0 );
	const wheels = [];
	for ( const [ x, z ] of [ [ D.track, D.axle[ 0 ] ], [ - D.track, D.axle[ 0 ] ], [ D.track, D.axle[ 1 ] ], [ - D.track, D.axle[ 1 ] ] ] ) {

		const pivot = new THREE.Group(), spin = new THREE.Group();
		pivot.position.set( x, R, z );
		const t = new THREE.Mesh( tyreGeo, M.tyre ); t.castShadow = true; spin.add( t );
		const sx = Math.sign( x );
		const dish = new THREE.Mesh( rimGeo, new THREE.MeshStandardMaterial( { color: 0x101114, roughness: 0.6 } ) ); dish.position.x = sx * 0.1; spin.add( dish );
		const lip = new THREE.Mesh( new THREE.TorusGeometry( R - 0.085, 0.014, 4, 16 ).rotateY( Math.PI / 2 ), M.rim ); lip.position.x = sx * 0.115; spin.add( lip );
		const hub = new THREE.Mesh( hubGeo, M.rim ); hub.position.x = sx * 0.115; spin.add( hub );
		for ( let k = 0; k < D.spokes; k ++ ) {

			const s = new THREE.Mesh( spokeGeo, M.rim );
			s.position.x = sx * 0.112; s.rotation.x = k / D.spokes * Math.PI * 2; spin.add( s );

		}

		const disc = new THREE.Mesh( new THREE.CylinderGeometry( R - 0.13, R - 0.13, 0.02, 12 ).rotateZ( Math.PI / 2 ), M.chrome ); disc.position.x = sx * 0.06; pivot.add( disc );
		const cal = new THREE.Mesh( new THREE.BoxGeometry( 0.05, 0.12, 0.14 ), new THREE.MeshStandardMaterial( { color: id === 'rally' ? 0xc9a13b : 0xc81e24 } ) );
		cal.position.set( sx * 0.08, 0.1, z > 0 ? - 0.08 : 0.08 ); pivot.add( cal );
		pivot.add( spin );
		body.add( pivot );
		wheels.push( { pivot, spin, baseY: R } );
		well( x - Math.sign( x ) * 0.02, R, z, R + 0.06, 0.3 );

	}

	// ---- exhaust flame for pops ----
	const flameMat = new THREE.MeshBasicMaterial( { color: 0xff9a2e, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false } );
	const flameGeo = new THREE.ConeGeometry( 0.1, 0.6, 10, 1, true ).rotateX( - Math.PI / 2 ).translate( 0, 0, - 0.3 );
	// one flame per tailpipe (exhaust: [ x, y ] in the body frame, +x = the car's left; measured on each model)
	const coreMat = new THREE.MeshBasicMaterial( { color: 0xbfd8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false } );
	const flames = D.exhaust.map( ( [ ex, ey ] ) => {

		const f = new THREE.Mesh( flameGeo, flameMat );
		f.position.set( ex, ey, zR - 0.1 );
		const core = new THREE.Mesh( flameGeo, coreMat );
		core.scale.set( 0.5, 0.5, 0.55 ); f.add( core );
		body.add( f );
		return f;

	} );
	let flameT = 0, nosK = 0;
	// the Roadster's ten cold-gas thrusters (Tesla, Oct 2026): four in the tail push it along (the flames above, nitro), one at
	// each corner points down (lift, the roll, the landing) and two at the nose point out sideways (yaw). Each jet is the
	// flame cone in white, its own material so it fades on its own.
	const jetK = [ 0, 0, 0, 0, 0, 0 ], jetM = [];
	if ( D.jets ) {

		// a plume of cold gas, not a flame: narrow at the nozzle, opening out to about six times as wide, fading out along its
		// length in streaks (an open tube, additive: it reads as a soft white rush). The tail's four use it too.
		const geo = jetGeo();
		for ( const f of flames ) { f.geometry = geo; f.children[ 0 ].geometry = geo; }

		const zf = D.zF - 0.36, zr = D.zR + 0.38, xc = D.track + 0.06;
		const at = [ [ xc, 0.3, zf, - Math.PI / 2, 0 ], [ - xc, 0.3, zf, - Math.PI / 2, 0 ], [ xc, 0.3, zr, - Math.PI / 2, 0 ], [ - xc, 0.3, zr, - Math.PI / 2, 0 ],
			[ 0.56, 0.42, D.zF - 0.16, 0, - Math.PI / 2 ], [ - 0.56, 0.42, D.zF - 0.16, 0, Math.PI / 2 ] ];
		for ( const [ x, y, z, rx, ry ] of at ) {

			const m = new THREE.MeshBasicMaterial( { color: 0xe6eef7, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false } );
			m.map = jetTex(); m.alphaMap = null;
			const f = new THREE.Mesh( geo, m ); f.position.set( x, y, z ); f.rotation.set( rx, ry, 0, 'YXZ' ); f.visible = false;
			const core = new THREE.Mesh( geo, m ); core.scale.set( 0.45, 0.45, 0.6 ); f.add( core );
			body.add( f ); flames.push( f ); jetM.push( { f, m } );

		}

	}

	// ---- the real car model replaces the procedural body and wheels when it has loaded ----
	const model = MODELS[ id ];
	const paints = [], inners = [], lookMats = []; // lookMats: what takes a special paint, a wrap and the door sticker (car-look.js)
	let shell = null, steer = null;
	const plates = []; // they are bolted to the shell: they drop with it in the garage
	const rims = [];
	if ( model ) {

		for ( const o of body.children.slice() ) if ( ! flames.includes( o ) ) body.remove( o );
		const src = model.children.find( c => c.name === 'body' ).clone();
		src.updateMatrixWorld( true ); // no parent yet: matrixWorld = mesh to body frame
		src.traverse( o => {

			if ( ! o.isMesh ) return;
			o.castShadow = true; o.receiveShadow = true;
			o.material = o.material.clone(); // per car: the game and the showroom set different reflections
			const isPaint = o.material.name === 'paint' || o.material.name === 'paint_tint';
			if ( NO_LOOK.has( id ) ) { /* service colours */ } else if ( isPaint || BODY_MATS[ id ] && BODY_MATS[ id ].test( o.material.name ) ) lookMats.push( { m: o.material, toBody: o.matrixWorld.clone(), atlas: ! isPaint } );
			if ( isPaint ) {

				// paint_tint: the paint lives in a texture atlas (made white where the body colour was), so a colour
				// tints it and the map stays on
				if ( D.livery ) livery( o.material, o.matrixWorld.clone(), D.livery );
				// one gloss for every car (visual target, 11 Dec 2026): the models came with clearcoat 0..1 and roughness
				// 0.08..0.94 (the Fiesta's paint was matte); a clear lacquer with a sharp sky reflection on all of them
				if ( o.material.isMeshPhysicalMaterial ) { o.material.clearcoat = 1; o.material.clearcoatRoughness = Math.min( o.material.clearcoatRoughness || 0.05, 0.05 ); o.material.roughness = Math.min( o.material.roughness, 0.45 ); }
				else o.material.roughness = Math.min( o.material.roughness, 0.3 );
				paints.push( { m: o.material, color: o.material.color.clone(), map: o.material.map, tint: o.material.name === 'paint_tint', liv: o.material.userData.liv } );

			}

			// paint_inner (scripts/models/split-paint.mjs): the painted inside of the shell (door shuts, cabin, engine bay)
			// follows the body colour a shade darker; the Fiesta's cage and cabin keep their own grey. Tailpipes, trim and
			// tyres are other materials and never take the paint (Martin, 7 Dec 2026).
			if ( o.material.name === 'paint_inner' && id !== 'fiesta' ) inners.push( { m: o.material, color: o.material.color.clone(), map: o.material.map } );

			// cabins that read wrong from the driver's seat (Martin, 20 Dec 2026, all cars looked over): pitch black with no shape left
			// (E30, 300ZX), a fabric marked as metal that mirrored the sky pale blue (Sierra), a polished dash (S1, E36), white inlays (RS2)
			const cab = CABIN[ id ] && CABIN[ id ][ o.material.name ];
			if ( cab ) { if ( cab[ 0 ] != null ) o.material.color.setHex( cab[ 0 ] ); o.material.roughness = cab[ 1 ]; o.material.metalness = 0; }

			if ( o.material.transparent ) o.castShadow = false;
			// the Volvo's glass carries a stray upright pane (28 triangles, 25 cm wide) half a metre in front of the driver's
			// eyes, above the cluster: from the cockpit it read as a dark smudge on the windscreen (Martin, 14 Dec 2026)
			if ( id === 'touring' && o.material.name === 'Volvo850R_glass' ) dropPane( o );
			if ( id === 'golf4' && o.material.name === 'glass' ) dropPane( o, PANES.golf4 );
			// the Celica's cabin (roll cage, dash, floor) holds every face twice, front and back, with normals smoothed apart:
			// the two copies lit differently and fought, so the dash read as a patchwork of grey triangles and the cage as
			// stripes (Martin, 14 Dec 2026: "all one colour"). Shaded flat, both copies light the same.
			if ( id === 'celica' && /^(dgray|dgray1|metal|metal1|black|blk_refl)$/.test( o.material.name ) ) { o.material.flatShading = true; o.material.needsUpdate = true; }
			// the BMW's tailpipes came out pale grey
			if ( id === 'coupe' ) {

				// and its lamps had clear dark glass over grey housings: red lenses at the back, clear bright glass in front
				const n = o.material.name;
				if ( n === 'Material.014' ) { o.material.color.setRGB( 0.5, 0.015, 0.02 ); o.material.transmission = 0; o.material.transparent = true; o.material.opacity = 0.88; o.material.roughness = 0.12; o.material.emissive = new THREE.Color( 0x2a0000 ); }
				if ( n === 'Material' || n === 'Material.022' ) { o.material.color.setRGB( 0.8, 0.86, 0.92 ); o.material.opacity = 0.38; o.material.roughness = 0.04; o.material.metalness = 0.6; }

			}

			if ( id === 'coupe' && o.material.name === 'Material.026' ) { o.material.color.setHex( 0x0a0a0b ); o.material.roughness = 0.45; o.material.metalness = 0.7; }

		} );
		// the Volvo export places its body about 8 cm behind the axles (measured: arch centres at z 0.94 and -1.73,
		// hubs at 1.02 and -1.64), so the wheels sat in the front of the arches. Move the shell, not the physics axles.
		const BODY_SHIFT = { touring: 0.083 };
		src.position.z += BODY_SHIFT[ id ] || 0;
		// the steering wheel on its own pivot (cockpit.js), dropped with the shell in the garage like the plates
		{

			const meshes = []; src.traverse( o => { if ( o.isMesh ) meshes.push( o ); } );
			steer = makeSteer( id, model, body, meshes, new THREE.Vector3( 0, 0, BODY_SHIFT[ id ] || 0 ) );
			if ( steer ) { steer.pivot.userData.y0 = steer.pivot.position.y; plates.push( steer.pivot ); }

		}
				body.add( src );
		shell = src;
		wheels.length = 0;
		for ( const m of wells.splice( 0 ) ) { body.remove( m ); m.geometry.dispose(); } WP.length = 0; WI.length = 0;
		for ( let i = 0; i < 4; i ++ ) {

			const w = model.children.find( c => c.name === 'wheel_' + i ); // top level only: sub-meshes of a wheel are named wheel_1, wheel_2 too
			const pivot = new THREE.Group(), spin = new THREE.Group();
			// the hub is the centre of the wheel's bounds (the node transform also carries mesh quantization)
			const hub = new THREE.Box3().setFromObject( w ).getCenter( new THREE.Vector3() );
			pivot.position.copy( hub );
			// the tread is whatever reaches the wheel's outer radius: the 'Cuda's tyre is a mid grey material named
			// material_28 and took the garage's rim colour with the rims (Martin, 15 Dec 2026). Rims stop short of it.
			const wsz = new THREE.Box3().setFromObject( w ).getSize( new THREE.Vector3() ), outer = Math.max( wsz.y, wsz.z ) / 2, tread = [];
			w.traverse( o => { if ( o.isMesh ) { const s = new THREE.Box3().setFromObject( o ).getSize( new THREE.Vector3() ); tread.push( Math.max( s.y, s.z ) / 2 > outer * 0.95 ); } } );
			let ti = 0;
			const wm = w.clone(); wm.position.sub( hub );
			wm.traverse( o => {

				if ( ! o.isMesh ) return;
				const isTread = tread[ ti ++ ];
				o.castShadow = true; o.material = o.material.clone();
				// the bright parts of a wheel are the rim: they take the garage's rim colour. The tyre never does,
				// whatever its material looks like (the Subaru's tyre is a white material under a dark texture, so
				// it used to be taken for a rim and was painted along with it).
				const c = o.material.color, lum = c.r * 0.3 + c.g * 0.5 + c.b * 0.2;
				if ( isTread || /tire|tyre|rubber/i.test( o.material.name ) ) return;
				if ( lum > 0.12 || o.material.metalness > 0.6 ) rims.push( { m: o.material, color: c.clone(), map: o.material.map } );

			} );
			spin.add( wm ); pivot.add( spin ); body.add( pivot );
			const sz = new THREE.Box3().setFromObject( w ).getSize( new THREE.Vector3() );
			wheels.push( { pivot, spin, baseY: hub.y, r: sz.y / 2, w: sz.x, own: wm, x0: hub.x } );
			// open wheels (the F1 car) have no arches to line; frontWell false: none at the front (the Roadster's front wings are
			// lower than a liner's top and it stood out through them as black boxes); wells false: none at all (the Fabia's own arch
			// tubs are dark since 17 Dec 2026 and the drawn liners hung below its flared arches like loose mud flaps)
			if ( ! D.open && D.wells !== false && ( D.frontWell !== false || hub.z < 0 ) ) well( hub.x - Math.sign( hub.x ) * 0.03, hub.y, hub.z, sz.y / 2 + 0.06, sz.x + 0.04 );

		}

		const box = new THREE.Box3().setFromObject( src );
		flames.forEach( ( f, i ) => { if ( i < D.exhaust.length ) f.position.set( D.exhaust[ i ][ 0 ], D.exhaust[ i ][ 1 ], box.min.z - 0.02 ); } ); // (the Roadster's other thrusters after them keep their places)
		const P = PLATES[ id ];
		if ( P ) {

			const mat = new THREE.MeshStandardMaterial( { map: plateTexture( own && OWN_PLATE[ id ] || plateText( id ) ), roughness: 0.45, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } );
			const geo = new THREE.PlaneGeometry( 0.52, 0.112 );
			for ( const [ at, back ] of [ [ P.f, false ], [ P.r, true ] ] ) {

				const m = new THREE.Mesh( geo, mat );
				placePlate( m, at, back );
				m.userData.y0 = at[ 0 ]; m.userData.plate = back ? 'r' : 'f';
				body.add( m ); plates.push( m );

			}

		}

		// front seats for the models that came with an empty cabin (BMW E30, Porsche 930, Supra): sports seats of
		// the period, measured to each cabin (hip point, floor, seat spacing).
		const SEATS = { coupe: { z: - 0.36, floor: 0.24, x: 0.37, col: 0x1d1e22, cloth: 0x3a3c42, round: true }, porsche: { z: - 0.22, floor: 0.2, x: 0.36, col: 0x121214, cloth: 0x1f2023, round: true }, supra: { z: - 0.58, floor: 0.22, x: 0.36, col: 0x101011, cloth: 0x4a1e04, s: 0.88, round: true } }[ id ];
		if ( SEATS ) for ( const sx of [ 1, - 1 ] ) {

			const g = new THREE.Group(), leather = new THREE.MeshStandardMaterial( { color: SEATS.col, roughness: 0.55 } ), cloth = new THREE.MeshStandardMaterial( { color: SEATS.cloth, roughness: 0.95 } );
			const box = ( w, h, d ) => SEATS.round ? new RoundedBoxGeometry( w, h, d, 2, Math.min( w, h, d ) * 0.4 ) : new THREE.BoxGeometry( w, h, d );
			const part = ( w, h, d, m, x, y, z, rx = 0 ) => { const b = new THREE.Mesh( box( w, h, d ), m ); b.position.set( x, y, z ); b.rotation.x = rx; b.castShadow = true; g.add( b ); };
			// cushion (front edge a little higher), its bolsters, the backrest leaning back with its bolsters, headrest
			part( 0.34, 0.08, 0.48, cloth, 0, 0.2, 0.22, - 0.1 );
			for ( const bx of [ 0.2, - 0.2 ] ) part( 0.08, 0.13, 0.5, leather, bx, 0.22, 0.22, - 0.1 );
			const back = new THREE.Group(); back.position.set( 0, 0.2, - 0.02 ); back.rotation.x = - 0.3; g.add( back );
			const bpart = ( w, h, d, m, x, y, z ) => { const b = new THREE.Mesh( box( w, h, d ), m ); b.position.set( x, y, z ); b.castShadow = true; back.add( b ); };
			bpart( 0.34, 0.6, 0.08, cloth, 0, 0.32, 0 );
			for ( const bx of [ 0.2, - 0.2 ] ) bpart( 0.08, 0.5, 0.15, leather, bx, 0.28, 0.02 );
			bpart( 0.24, 0.16, 0.09, leather, 0, 0.72, - 0.01 );
			part( 0.42, 0.1, 0.42, leather, 0, 0.08, 0.2 ); // the base and runners
			// eleven pieces, two materials: two draws a seat
			g.updateMatrixWorld( true );
			for ( const m of [ leather, cloth ] ) {

				const ps = []; g.traverse( o => { if ( o.isMesh && o.material === m ) ps.push( o ); } );
				const one = new THREE.Mesh( mergeGeometries( ps.map( o => { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; q.clearGroups(); return q.applyMatrix4( o.matrixWorld ); } ) ), m );
				for ( const o of ps ) o.removeFromParent();
				one.castShadow = true; g.add( one );

			}
			back.removeFromParent();
			g.position.set( sx * SEATS.x, SEATS.floor, SEATS.z ); g.scale.setScalar( SEATS.s || 1 );
			g.traverse( o => { if ( o.isMesh ) o.userData.sh = 1; } );
			// in the body frame like the plates (the shell's node carries the mesh quantization scale), and dropped with it
			g.userData.y0 = SEATS.floor;
			body.add( g ); plates.push( g );

		}

		// The F1 car came without a driver and its open cockpit showed an empty tub: Marko Asmer's helmet over the cockpit
		// rim with his shoulders under it (Martin, 13 Dec 2026). The design is drawn after the photographs Martin sent of his
		// 2008 BMW Sauber helmet: a silver crown with black-edged orange blades sweeping forward from an orange back, the BMW
		// roundel on the forehead, a white strip over a mirrored visor, a blue panel behind the visor on each side, an orange
		// band down behind the ear, a white chin, a dark blue band at the bottom of the sides. No sponsor marks (rule of 7 Dec).
		// This drawn helmet and body are the stand-in (garage, ghosts, until driver.glb is in): the car the player drives gets
		// the posed driver figure in the same overalls and helmet (cockpit.js Driver.setSuit; main.js updateCockpit hides this).
		const HELM = { f108: { at: [ 0, 0.63, 0.1 ] } }[ id ];
		if ( HELM ) {

			const g = new THREE.Group();
			const hcanvas = ( w, h, draw ) => { const c = document.createElement( 'canvas' ); c.width = w; c.height = h; draw( c.getContext( '2d' ) ); const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
			const paint = new THREE.MeshStandardMaterial( { roughness: 0.2, metalness: 0.15, map: helmetMap( id ) } );
			const shell = new THREE.Mesh( new THREE.SphereGeometry( 0.135, 40, 24 ), paint ); shell.scale.set( 0.94, 1, 1.12 );
			// the visor (mirrored) and the white strip across its top
			const visor = new THREE.Mesh( new THREE.SphereGeometry( 0.138, 24, 6, Math.PI / 2 - 1.05, 2.1, 1.26, 0.46 ), new THREE.MeshStandardMaterial( { color: 0xc3cad2, roughness: 0.2, metalness: 0.8 } ) ); visor.scale.copy( shell.scale );
			const strip = new THREE.Mesh( new THREE.SphereGeometry( 0.1385, 24, 2, Math.PI / 2 - 1.0, 2.0, 1.1, 0.17 ), new THREE.MeshStandardMaterial( { color: 0xf4f4f2, roughness: 0.4 } ) ); strip.scale.copy( shell.scale );
			// his body in the tub, in the team's 2008 overalls as on the photographs: white, a dark blue band edged in red across
			// the chest and over the shoulders, white gloves. Shoulders, chest and the arms down to the wheel (the hands rest
			// where the rim's sides are; from outside the arms stay as the wheel turns).
			const cloth = hcanvas( 256, 128, x => {

				x.fillStyle = '#f1f1ee'; x.fillRect( 0, 0, 256, 128 );
				x.fillStyle = '#c8102e'; x.fillRect( 0, 40, 256, 48 ); x.fillStyle = '#0c1c4a'; x.fillRect( 0, 45, 256, 38 );

			} );
			const suit = new THREE.MeshStandardMaterial( { color: 0xf1f1ee, roughness: 0.9 } ), band = new THREE.MeshStandardMaterial( { map: cloth, roughness: 0.9 } );
			const glove = new THREE.MeshStandardMaterial( { color: 0xe6e6e2, roughness: 0.8 } );
			const limb = ( a, b, r, m ) => { const A = new THREE.Vector3( ...a ), B = new THREE.Vector3( ...b ), d = B.clone().sub( A ), o = new THREE.Mesh( new THREE.CapsuleGeometry( r, d.length(), 4, 10 ), m ); o.position.copy( A ).addScaledVector( d, 0.5 ); o.quaternion.setFromUnitVectors( new THREE.Vector3( 0, 1, 0 ), d.normalize() ); return o; };
			const sh = limb( [ - 0.15, - 0.2, - 0.06 ], [ 0.15, - 0.2, - 0.06 ], 0.085, suit );
			const chest = new THREE.Mesh( new THREE.CylinderGeometry( 0.15, 0.14, 0.24, 16 ), band ); chest.scale.set( 1.25, 1, 0.8 ); chest.position.set( 0, - 0.33, - 0.03 );
			const body2 = [ sh, chest ];
			for ( const sx of [ 1, - 1 ] ) body2.push( limb( [ sx * 0.2, - 0.21, - 0.05 ], [ sx * 0.215, - 0.37, 0.24 ], 0.052, suit ), limb( [ sx * 0.215, - 0.37, 0.24 ], [ sx * 0.14, - 0.265, 0.5 ], 0.045, suit ), limb( [ sx * 0.14, - 0.265, 0.5 ], [ sx * 0.135, - 0.255, 0.55 ], 0.042, glove ) );
			const neck = new THREE.Mesh( new THREE.CylinderGeometry( 0.07, 0.09, 0.1, 12 ), new THREE.MeshStandardMaterial( { color: 0x0c0c0e, roughness: 0.8 } ) ); neck.position.set( 0, - 0.12, - 0.03 );
			g.add( shell, visor, strip, neck, ...body2 );
			g.traverse( o => { if ( o.isMesh ) { o.userData.sh = 1; o.castShadow = true; } } );
			g.position.set( ...HELM.at ); g.userData.y0 = HELM.at[ 1 ];
			body.add( g ); plates.push( g ); body.userData.helmet = g;

		}

	}

	// ---- soft contact shadow ----
	const sc = document.createElement( 'canvas' );
	sc.width = sc.height = 128;
	const ctx = sc.getContext( '2d' );
	const grd = ctx.createRadialGradient( 64, 64, 8, 64, 64, 62 );
	grd.addColorStop( 0, 'rgba(0,0,0,0.55)' ); grd.addColorStop( 1, 'rgba(0,0,0,0)' );
	ctx.fillStyle = grd; ctx.fillRect( 0, 0, 128, 128 );
	const shadow = new THREE.Mesh( new THREE.PlaneGeometry( 2.4, 5.0 ), new THREE.MeshBasicMaterial( { map: new THREE.CanvasTexture( sc ), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 6, polygonOffsetUnits: - 20 } ) );
	shadow.rotation.x = - Math.PI / 2;
	shadow.renderOrder = 6;

	// brake lights: two soft red glows at the rear corners
	const glowTex = ( () => { const c = document.createElement( 'canvas' ); c.width = c.height = 64; const x = c.getContext( '2d' ), g = x.createRadialGradient( 32, 32, 1, 32, 32, 31 ); g.addColorStop( 0, 'rgba(255,255,255,1)' ); g.addColorStop( 0.35, 'rgba(255,255,255,0.45)' ); g.addColorStop( 1, 'rgba(255,255,255,0)' ); x.fillStyle = g; x.fillRect( 0, 0, 64, 64 ); return new THREE.CanvasTexture( c ); } )();
	// forceSinglePass: additive and no depth written, so the two faces need no pass each
	const brakeMat = new THREE.MeshBasicMaterial( { map: glowTex, color: 0xff2414, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, forceSinglePass: true } );
	// a glow that is out is not drawn: the four of them were 8 draw calls a frame at opacity 0. Each stays in the scene until
	// it has been drawn once, so its shader is compiled with the car and not at the first touch of the brake
	const glows = new Map(), glowShow = mat => { const on = mat.opacity > 0.01; for ( const b of glows.get( mat ) || [] ) b.visible = on || ! b.userData.drawn; };
	// brake glows sit on the tail lamps themselves. Lamp boxes are measured from the models (the red lens of each
	// car, body frame): centre x, centre y, width, height. The Subaru's lamps are low, level with the number
	// plate (y 0.62 to 0.78); its glow used to be drawn 23 cm higher, on the boot lid, where the body hid it.
	const LAMPS = {
		// read off straight rear views of each model with a 10 cm grid in the body frame (scripts/icons/carcheck.py, 9 Dec 2026):
		// the red brake / tail section only, never the amber indicators or the clear reversing lamps beside it
		rally: [ 0.6, 0.725, 0.4, 0.08 ], touring: [ 0.69, 0.92, 0.09, 0.17 ], coupe: [ 0.56, 0.645, 0.27, 0.13 ], sierra: [ 0.6, 0.68, 0.32, 0.14 ],
		porsche: [ 0.49, 0.55, 0.09, 0.07 ], evo: [ 0.56, 0.83, 0.34, 0.11 ], zx: [ 0.512, 0.813, 0.39, 0.05 ],
		celica: [ 0.47, 0.76, 0.25, 0.14 ], r34: [ 0.57, 0.84, 0.35, 0.18 ], gryaris: [ 0.64, 0.99, 0.18, 0.15 ], f40: [ 0.567, 0.593, 0.14, 0.14 ],
		m3e46: [ 0.62, 0.77, 0.2, 0.1 ], stratos: [ 0.65, 0.647, 0.18, 0.18 ], rx7: [ 0.66, 0.76, 0.2, 0.08 ], lmgt3: [ 0.56, 0.61, 0.3, 0.1 ], gt40: [ 0.72, 0.6, 0.1, 0.2 ], groupc: [ 0.76, 0.75, 0.18, 0.07 ],
		omega: [ 0.68, 0.865, 0.19, 0.07 ], saab900: [ 0.59, 0.52, 0.38, 0.09 ], // saab900: sheet height + sit
		golf4: [ 0.62, 0.775, 0.24, 0.05 ], golf2: [ 0.645, 0.78, 0.24, 0.09 ], m3e36: [ 0.6, 0.74, 0.3, 0.09 ], evo190: [ 0.535, 0.655, 0.18, 0.1 ], rs2: [ 0.65, 0.685, 0.2, 0.17 ], m5e39: [ 0.62, 0.71, 0.32, 0.11 ],
		supra: [ 0.455, 0.78, 0.2, 0.08 ], delta: [ 0.685, 0.69, 0.15, 0.09 ], quattro: [ 0.69, 0.7, 0.14, 0.09 ], pikes: [ 0.69, 0.645, 0.18, 0.13 ], fiesta: [ 0.54, 0.84, 0.36, 0.13 ],
		scania: [ 1.14, 0.95, 0.13, 0.16 ], sprinter: [ 0.93, 0.88, 0.13, 0.2 ], defender: [ 0.72, 0.555, 0.07, 0.07 ],
		ktm300: [ 0.012, 0.945, 0.05, 0.035 ], cuda: [ 0.7, 0.795, 0.14, 0.09 ], batmobile: [ 0.6, 0.36, 0.3, 0.1 ], vandura: [ 0.78, 1.02, 0.1, 0.07 ], fabia: [ 0.62, 0.76, 0.22, 0.17 ], i20: [ 0.6, 0.84, 0.3, 0.09 ], f108: [ 0.02, 0.33, 0.05, 0.12 ], roadster: [ 0.52, 0.815, 0.3, 0.04 ],
		ioniq5n: [ 0.57, 0.92, 0.42, 0.055 ], nvision74: [ 0.56, 0.71, 0.36, 0.045 ] }[ id ] // (these two: sheet height + the car's `sit`) || [ 0.56, 0.9, 0.46, 0.26 ];
	// Each glow is a small grid that follows the lamp: a ray from behind finds the body under every point of the
	// grid, so the glow wraps round the corner with the lens and floats 3 cm clear of it, never inside the body.
	body.updateMatrixWorld( true );
	const inv = new THREE.Matrix4().copy( body.matrixWorld ).invert(), rc = new THREE.Raycaster();
	const back = new THREE.Vector3( 0, 0, 1 ).transformDirection( body.matrixWorld );
	// These rays were the whole cost of a car: about 150 of them, each tried against every triangle of the model (60 000 to
	// 90 000), 0.2 to 0.8 s a car on a fast desktop. Every parked city car built while driving froze the picture that long.
	// So the model's geometry gets a bounds tree the first time a ray is needed (the geometry is shared by all cars of
	// the id; `indirect` leaves its buffers alone), and every answer is remembered per car id: the next car of the id
	// casts no ray at all. A standing car (`opt.still`) has no glows and asks for a point or two at most (the Volvo's
	// lettering): not worth a tree, which itself takes some tens of milliseconds to build.
	const seen = SURF.get( id + ( model ? '' : '~' ) ) || new Map();
	SURF.set( id + ( model ? '' : '~' ), seen );
	let treed = false;
	const hit = ( origin, dir ) => {

		if ( ! treed && ! opt.still ) {

			treed = true;
			body.traverse( o => {

				const g = o.isMesh && ! o.userData.sh ? o.geometry : null;
				if ( g && o.userData.shared && ! g.boundsTree && g.attributes.position.count > 300 ) try { g.boundsTree = new MeshBVH( g, { indirect: true } ); } catch { /* the plain ray test still works */ }

			} );

		}

		rc.set( origin.applyMatrix4( body.matrixWorld ), dir ); rc.far = 4;
		// meshes only: the Volvo carries a few line objects, and a ray 'hits' a line from a metre away
		const h = rc.intersectObject( body, true ).find( q => q.object.isMesh && ! q.object.userData.sh );
		return h ? h.point.applyMatrix4( inv ) : null;

	};
	// ---- how far each wheel may rise into its arch ----
	// The suspension lifts a wheel up to 10 cm over a kerb, and the ride height setting another 4.5 to 8 cm: without a limit
	// the tyre came up through the wing and the bonnet (Martin, 9 Dec 2026: "the wheels show through the arches and the
	// body"). Rays from the hub, at the tyre's outer face, a quarter in and its middle (the inner half is hidden, and struts
	// stand there), fanned over the top of the arch, find the arch; `top` is the highest the wheel's centre may go (body frame) with 1 cm to spare. Hits inside the tyre
	// itself (brake calipers kept on the body, hub parts) are not the arch. Measured once per car id.
	const archRoom = () => {

		if ( ! model ) return wheels.map( w => w.pivot.position.y + Math.max( 0, D.archR - D.tyreR - 0.012 ) );
		if ( ROOM.has( id ) ) return ROOM.get( id );
		const t0 = performance.now();
		hit( new THREE.Vector3( 0, 0.5, 0 ), back ); // builds the bounds trees
		const o = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Raycaster();
		const tops = wheels.map( w => {

			const hub = w.pivot.position, sx = Math.sign( hub.x ), R = w.r;
			let near = Infinity;
			for ( const xo of [ w.w / 2 - 0.015, w.w / 4, 0 ] ) for ( let a = 35; a <= 145; a += 10 ) {

				const ang = a * Math.PI / 180;
				o.set( hub.x + sx * xo, hub.y, hub.z ).applyMatrix4( body.matrixWorld );
				d.set( 0, Math.sin( ang ), Math.cos( ang ) ).transformDirection( body.matrixWorld );
				q.set( o, d ); q.far = R + 0.4;
				const h = q.intersectObject( shell, true ).find( k => k.object.isMesh && ! k.object.material.transparent && k.distance > R - 0.02 );
				// the rise that keeps the tyre's top clear of this point, straight up
				if ( h ) near = Math.min( near, ( h.distance - R - 0.01 ) / Math.max( 0.5, Math.sin( ang ) ) );

			}

			return hub.y + Math.max( 0, Math.min( near, 0.25 ) );

		} );
		ROOM.set( id, tops );
		if ( typeof window !== 'undefined' ) ( window.__archMs = window.__archMs || {} )[ id ] = performance.now() - t0;
		return tops;

	};
	// solid axles that go up and down and lean with their wheels (main.js), and the snorkel beside the windscreen: ours, the model has neither
	let axles = null;
	if ( D.beams && ! opt.still ) {

		const dark = new THREE.MeshStandardMaterial( { color: 0x17181a, roughness: 0.75, metalness: 0.3 } ), to = wheels[ 0 ].pivot.parent;
		axles = [ 0, 1 ].map( a => { const p = wheels[ a * 2 ].pivot.position, g = new THREE.Group(), tube = new THREE.Mesh( new THREE.CylinderGeometry( 0.045, 0.045, Math.abs( p.x ) * 2 - 0.16, 10 ).rotateZ( Math.PI / 2 ), dark ), pot = new THREE.Mesh( new THREE.SphereGeometry( 0.145, 14, 10 ).scale( 0.9, 1, 1 ), dark ); pot.position.x = a ? 0.05 : 0.12; tube.castShadow = pot.castShadow = true; g.add( tube, pot ); g.position.set( 0, p.y, p.z ); to.add( g ); return g; } );
		const pts = [ [ - 0.79, 0.98, 1.02 ], [ - 0.865, 1.02, 0.98 ], [ - 0.87, 1.12, 0.8 ], [ - 0.86, 1.2, 0.68 ], [ - 0.8, 1.6, 0.5 ], [ - 0.76, 1.93, 0.38 ] ].map( p => new THREE.Vector3( ...p ) );
		const pipe = new THREE.Mesh( new THREE.TubeGeometry( new THREE.CatmullRomCurve3( pts ), 24, 0.036, 10 ), dark ), head = new THREE.Mesh( new THREE.BoxGeometry( 0.1, 0.12, 0.15 ), dark ); head.position.set( - 0.755, 1.98, 0.42 ); pipe.castShadow = head.castShadow = true;
		const sn = new THREE.Group(); sn.add( pipe, head ); if ( shell ) { shell.updateMatrix(); sn.applyMatrix4( shell.matrix.clone().invert() ); shell.add( sn ); } else body.add( sn ); // (the shell's node carries the mesh's quantization: a scale and a shift)

	}
	const wheelTop = opt.still || D.moto ? null : archRoom();

	// ---- the player's emblem as a sticker under the driver's mirror (14 Dec 2026, Martin: where tuning stickers go) ----
	// Found once per car id with rays from the driver's side (+X: the driver sits on the left): a third of the wheelbase
	// behind the front axle, just under the belt line (the highest point where the door is still at its full width; above
	// it the glass leans in). The decal is projected onto the panel the ray hit, kept in the body frame with the plates.
	// 15 Dec 2026 (Martin): moved forward to the front door's top front corner, under the mirror, and put on the passenger's
	// door too. s = +1 the driver's side (+X), - 1 the passenger's; rays come in from that side.
	const stickers = [];
	const stickerGeo = ( s = 1 ) => {

		const key = id + ( s > 0 ? '' : ':p' );
		if ( STICK.has( key ) ) return STICK.get( key );
		if ( ! model || ! shell ) return null;
		let out = null;
		try {

			hit( new THREE.Vector3( 0, 0.5, 0 ), back ); // builds the bounds trees
			const q = new THREE.Raycaster(), side = new THREE.Vector3( - s, 0, 0 ).transformDirection( body.matrixWorld );
			// the door's front edge stands about 12 cm behind the front arch; the sticker's middle 16 cm behind that
			const adj = STICK_ADJ[ id ] || [ 0, 0 ], z = D.axle[ 0 ] - ( D.archR || 0.4 ) - 0.28 - adj[ 0 ], rows = [];
			const solid = k => k.object.isMesh && ! k.object.material.transparent && ! /glass|window|chrome|tyre|tire|wheel/i.test( k.object.material.name + ' ' + k.object.name );
			for ( let y = 0.3; y <= 1.5; y += 0.025 ) {

				q.set( new THREE.Vector3( 3 * s, y, z ).applyMatrix4( body.matrixWorld ), side ); q.far = 6;
				const h = q.intersectObject( shell, true ).find( solid );
				rows.push( h ? { y, x: s * h.point.clone().applyMatrix4( inv ).x, h } : null );

			}

			// the door's width: the widest point under 0.85 m (the mirror stands out higher up and is not the door)
			// a row that stands out 4 cm past the rows 12 cm under and over it is the mirror (or a spoiler lip), never the door
			const spike = i => { const r = rows[ i ], a = rows[ i - 5 ], b = rows[ i + 5 ]; return !! r && ( ! a || r.x > a.x + 0.04 ) && ( ! b || r.x > b.x + 0.04 ) && !! ( a || b ); };
			let top = - 1, best = - 1;
			rows.forEach( ( r, i ) => { if ( r && r.y < 0.85 && ! spike( i ) && ( best < 0 || r.x > rows[ best ].x ) ) best = i; } );
			if ( best >= 0 ) {

				const xmax = rows[ best ].x, ok = i => rows[ i ] && ! spike( i ) && rows[ i ].x > xmax - 0.07 && rows[ i ].x < xmax + 0.03;
				top = best; while ( ok( top + 1 ) ) top ++;
				let bot = best; while ( ok( bot - 1 ) ) bot --;
				// the sticker's middle 9 cm under the belt line, inside the full-width band
				// per car: rows lower where the mirror's foot reaches down over the door (looked over with scripts/icons/emblem-check.py)
				const want = Math.max( bot + 3, top - 4 - ( { supra: 4 }[ id ] || 0 ) - adj[ 1 ] ), r = adj[ 2 ] ? rows.reduce( ( a, b ) => b && ( ! a || Math.abs( b.y - adj[ 2 ] ) < Math.abs( a.y - adj[ 2 ] ) ) ? b : a, null ) : rows[ Math.min( top, want ) ];
				if ( r && xmax > 0.4 ) {

					const n = r.h.face.normal.clone().transformDirection( r.h.object.matrixWorld );
					if ( n.x * s < 0 ) n.negate();
					const helper = new THREE.Object3D(); helper.position.copy( r.h.point ); helper.lookAt( r.h.point.clone().add( n ) );
					const g = new DecalGeometry( r.h.object, r.h.point, helper.rotation, new THREE.Vector3( 0.17, 0.17, 0.12 ) );
					g.applyMatrix4( inv );
					if ( g.attributes.position.count ) out = g;

				}

			}

		} catch ( e ) { out = null; }
		STICK.set( key, out );
		return out;

	};


	const surfaceZ = ( x, y ) => {

		const key = Math.round( x * 1e4 ) + '_' + Math.round( y * 1e4 );
		if ( ! seen.has( key ) ) { const h = hit( new THREE.Vector3( x, y, D.zR - 2 ), back ); seen.set( key, h ? h.z : null ); }
		return seen.get( key );

	};
	// reversing lamps (white), measured per model like the brake lamps (Martin, 9 Dec 2026: on many cars they lit up the
	// boot lid or the bumper beside the lamps)
	const REV = {
		// the clear lens of each car's reversing lamps, from the same rear views: in the tail lamp (22B lower inner, 850 the
		// clear band between the red ones, E30 / Sierra / 930 / E36 / M5 / 190E / Supra the clear section or ring), in the bumper
		// (R34, F40)
		rally: [ 0.46, 0.65, 0.12, 0.06 ], touring: [ 0.69, 0.8, 0.09, 0.05 ], coupe: [ 0.37, 0.645, 0.07, 0.12 ], sierra: [ 0.59, 0.68, 0.07, 0.13 ],
		porsche: [ 0.565, 0.55, 0.05, 0.07 ], evo: [ 0.52, 0.92, 0.2, 0.05 ], zx: [ 0.222, 0.784, 0.12, 0.1 ], celica: [ 0.475, 0.77, 0.08, 0.05 ],
		r34: [ 0.26, 0.566, 0.16, 0.06 ], gryaris: [ 0.585, 1.0, 0.06, 0.05 ], f40: [ 0.735, 0.3, 0.12, 0.05 ], golf2: [ 0.59, 0.88, 0.1, 0.07 ], golf4: [ 0.63, 0.725, 0.24, 0.05 ],
		omega: [ 0.68, 0.625, 0.19, 0.04 ], saab900: [ 0.67, 0.585, 0.18, 0.035 ],
		m3e46: [ 0.43, 0.785, 0.1, 0.02 ], stratos: [ 0.4, 0.647, 0.11, 0.045 ], rx7: [ 0.7, 0.4, 0.1, 0.04 ],
		m3e36: [ 0.53, 0.82, 0.11, 0.05 ], evo190: [ 0.4, 0.655, 0.07, 0.1 ], rs2: [ 0.52, 0.7, 0.12, 0.08 ], m5e39: [ 0.52, 0.81, 0.12, 0.04 ],
		supra: [ 0.3, 0.78, 0.07, 0.07 ], delta: [ 0.63, 0.67, 0.05, 0.05 ], quattro: [ 0.69, 0.8, 0.12, 0.08 ], pikes: [ 0.62, 0.62, 0.05, 0.06 ],
		fiesta: [ 0.42, 0.84, 0.08, 0.05 ], cuda: [ 0.56, 0.795, 0.05, 0.08 ], batmobile: [ 0.88, 0.24, 0.08, 0.08 ], vandura: [ 0.78, 0.91, 0.09, 0.03 ],
		fabia: [ 0.56, 0.77, 0.07, 0.06 ], i20: [ 0.62, 0.845, 0.12, 0.04 ], defender: [ 0.81, 0.86, 0.06, 0.06 ],
		ioniq5n: [ 0.62, 0.44, 0.2, 0.05 ], // the Ioniq 5's reversing lamps are in the pixel strip of the rear bumper
	}[ id ] || [ LAMPS[ 0 ] - LAMPS[ 2 ] / 2 - 0.05, LAMPS[ 1 ], 0.13, Math.min( 0.12, LAMPS[ 3 ] ) ];
	const revMat = brakeMat.clone(); revMat.color.set( 0xfff4e0 );
	const glow = ( LAMPS, mat ) => { for ( const sx of [ - 1, 1 ] ) {

		const NX = 8, NY = 3, g = new THREE.PlaneGeometry( LAMPS[ 2 ], LAMPS[ 3 ], NX, NY ), pos = g.attributes.position;
		const zc = surfaceZ( sx * LAMPS[ 0 ], LAMPS[ 1 ] ) ?? D.zR;
		// the plane faces backwards (turned half a turn about Y), so its local x runs the other way
		const X = i => sx * LAMPS[ 0 ] - pos.getX( i ), Y = i => LAMPS[ 1 ] + pos.getY( i ), at = ( c, r ) => r * ( NX + 1 ) + c;
		// Walk outwards from the lamp's centre and keep a point only while the surface carries on smoothly from
		// its neighbour. A ray that slips past the edge of the body lands deep inside the car (on a window, a
		// seat): such a point stays at its neighbour's depth instead of dragging the glow into the cabin.
		const Z = new Float32Array( pos.count ), step = ( c, r, from ) => { const z = surfaceZ( X( at( c, r ) ), Y( at( c, r ) ) ); Z[ at( c, r ) ] = z !== null && Math.abs( z - from ) < 0.1 ? z : from; return Z[ at( c, r ) ]; };
		const mc = NX / 2, mr = [ 1, 2 ];
		for ( const r0 of mr ) step( mc, r0, zc );
		for ( let r = mr[ 0 ] - 1; r >= 0; r -- ) step( mc, r, Z[ at( mc, r + 1 ) ] );
		for ( let r = mr[ 1 ] + 1; r <= NY; r ++ ) step( mc, r, Z[ at( mc, r - 1 ) ] );
		for ( let r = 0; r <= NY; r ++ ) { for ( let c = mc + 1; c <= NX; c ++ ) step( c, r, Z[ at( c - 1, r ) ] ); for ( let c = mc - 1; c >= 0; c -- ) step( c, r, Z[ at( c + 1, r ) ] ); }
		for ( let i = 0; i < pos.count; i ++ ) pos.setXYZ( i, X( i ), Y( i ), Z[ i ] - 0.03 );
		g.computeBoundingSphere();
		const b = new THREE.Mesh( g, mat );
		b.userData.sh = 1; b.renderOrder = 8; body.add( b );
		b.onAfterRender = () => { b.userData.drawn = true; };
		if ( ! glows.has( mat ) ) glows.set( mat, [] ); glows.get( mat ).push( b );

	} };
	if ( ! opt.still ) { glow( LAMPS, brakeMat ); if ( ! D.noRev ) glow( REV, revMat ); }

	// ---- Martin's 850 (from his photos): what the model file cannot carry ----
	if ( id === 'touring' && model ) {

		// brake discs and blue calipers behind the thin spokes; on the pivots, so they steer but do not spin
		const discMat = new THREE.MeshStandardMaterial( { color: 0x8d9094, metalness: 0.9, roughness: 0.42 } );
		const calMat = new THREE.MeshStandardMaterial( { color: own ? 0x1a4fd0 : 0x55585c, metalness: 0.25, roughness: 0.4 } );
		wheels.forEach( ( w, i ) => {

			const sx = Math.sign( w.pivot.position.x ), front = i < 2;
			const disc = new THREE.Mesh( new THREE.CylinderGeometry( front ? 0.152 : 0.142, front ? 0.152 : 0.142, 0.014, 28 ).rotateZ( Math.PI / 2 ), discMat );
			disc.position.x = sx * 0.02;
			// the caliper wraps an arc of the disc: ahead of the axle in front, behind it at the back
			const a0 = front ? - 0.55 : Math.PI - 0.42, a1 = front ? 0.55 : Math.PI + 0.42, ro = front ? 0.166 : 0.154, ri = 0.092;
			const sh = new THREE.Shape(); sh.absarc( 0, 0, ro, a0, a1, false ); sh.absarc( 0, 0, ri, a1, a0, true ); sh.closePath();
			// the shape is drawn in ( z, y ) and pushed out along the axle
			const cal = new THREE.Mesh( new THREE.ExtrudeGeometry( sh, { depth: 0.05, bevelEnabled: false, curveSegments: 10 } ).rotateY( - Math.PI / 2 ), calMat );
			cal.position.x = sx * 0.026 + 0.025;
			for ( const m of [ disc, cal ] ) { m.userData.sh = 1; w.pivot.add( m ); }

		} );

		// decals lie on the shell; like the plates they are kept in the body frame and drop with the shell in the garage
		const decal = ( tex, w, h, x, y, z, ry ) => {

			const m = new THREE.Mesh( new THREE.PlaneGeometry( w, h ), new THREE.MeshStandardMaterial( { map: tex, transparent: true, roughness: 0.5, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: - 3, polygonOffsetUnits: - 6 } ) );
			m.position.set( x, y, z ); m.rotation.y = ry; m.userData.sh = 1; m.userData.y0 = y;
			body.add( m ); plates.push( m );
			return m;

		};
		const canvas = ( w, h, draw ) => { const c = document.createElement( 'canvas' ); c.width = w; c.height = h; draw( c.getContext( '2d' ) ); const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
		// VOLVO, spaced out on the tailgate above the plate
		const zt = surfaceZ( 0, 0.812 );
		if ( zt !== null ) decal( canvas( 512, 48, x => {

			x.fillStyle = '#4a4e53'; x.font = '700 44px Barlow, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
			[ ...'VOLVO' ].forEach( ( ch, i ) => x.fillText( ch, 56 + i * 100, 26 ) );

		} ), 0.3, 0.028, 0, 0.812, zt - 0.004, Math.PI );

		if ( own ) {

			// the moose shield on both front wings, behind the wheel under the moulding
			const moose = canvas( 200, 248, x => {

				const shield = () => { x.beginPath(); x.moveTo( 14, 10 ); x.lineTo( 186, 10 ); x.lineTo( 186, 120 ); x.quadraticCurveTo( 186, 200, 100, 240 ); x.quadraticCurveTo( 14, 200, 14, 120 ); x.closePath(); };
				x.lineJoin = 'round';
				shield(); x.fillStyle = '#f4f4f0'; x.fill(); x.lineWidth = 10; x.strokeStyle = '#111'; x.stroke();
				x.fillStyle = '#111'; x.font = '800 34px Barlow, Arial, sans-serif'; x.textAlign = 'center'; x.fillText( 'VOLVO', 100, 50 );
				// a rearing moose, in silhouette
				x.beginPath();
				x.moveTo( 62, 196 ); x.lineTo( 74, 160 ); x.lineTo( 66, 132 ); x.lineTo( 84, 104 ); x.lineTo( 108, 90 ); // hind leg, rump, back
				x.lineTo( 118, 72 ); x.lineTo( 108, 60 ); x.lineTo( 124, 64 ); x.lineTo( 128, 54 ); x.lineTo( 138, 66 ); x.lineTo( 154, 60 ); x.lineTo( 144, 74 ); // antlers
				x.lineTo( 158, 82 ); x.lineTo( 164, 98 ); x.lineTo( 152, 100 ); x.lineTo( 140, 92 ); // head, muzzle
				x.lineTo( 132, 106 ); x.lineTo( 152, 118 ); x.lineTo( 168, 110 ); x.lineTo( 170, 118 ); x.lineTo( 150, 130 ); x.lineTo( 128, 122 ); // raised foreleg
				x.lineTo( 122, 134 ); x.lineTo( 140, 150 ); x.lineTo( 150, 144 ); x.lineTo( 154, 152 ); x.lineTo( 138, 162 ); x.lineTo( 112, 146 ); // second foreleg
				x.lineTo( 100, 160 ); x.lineTo( 104, 196 ); x.lineTo( 94, 196 ); x.lineTo( 88, 166 ); x.lineTo( 80, 174 ); x.lineTo( 72, 196 );
				x.closePath(); x.fill();

			} );
			const side = new THREE.Vector3();
			for ( const sx of [ 1, - 1 ] ) {

				// the wing's surface at the sticker: rays in from the side at its top and bottom, so it leans with the panel
				const at = y => { const h = hit( new THREE.Vector3( sx * 3, y, 0.555 ), side.set( - sx, 0, 0 ).transformDirection( body.matrixWorld ) ); return h ? h.x : null; };
				const xb = at( 0.335 ), xt = at( 0.435 );
				if ( xb === null || xt === null ) continue;
				const m = decal( moose, 0.095, 0.118, ( xb + xt ) / 2 + sx * 0.004, 0.385, 0.555, sx * Math.PI / 2 );
				m.rotateOnWorldAxis( new THREE.Vector3( 0, 0, 1 ), Math.atan2( xb - xt, 0.1 ) );

			}

			// the LED bar under the front plate
			const fp = plates[ 0 ];
			if ( fp ) {

				const bar = new THREE.Mesh( new THREE.BoxGeometry( 0.5, 0.026, 0.03 ), new THREE.MeshStandardMaterial( { color: 0x0b0b0c, roughness: 0.5 } ) );
				bar.position.set( 0, - 0.056 - 0.015, 0.012 ); bar.userData.sh = 1;
				const led = new THREE.Mesh( new THREE.PlaneGeometry( 0.47, 0.014 ), new THREE.MeshStandardMaterial( { emissiveMap: canvas( 256, 8, x => { x.fillStyle = '#000'; x.fillRect( 0, 0, 256, 8 ); x.fillStyle = '#fff'; for ( let i = 0; i < 9; i ++ ) x.fillRect( 4 + i * 28, 1, 22, 6 ); } ), emissive: 0xfff6e0, emissiveIntensity: 1.6, color: 0x111111 } ) );
				led.position.z = 0.0155; led.userData.sh = 1;
				bar.add( led ); fp.add( bar );

			}

		}

	}

		let ci = 0, tuned = null, rimHex = null, aero = {}, lookBox = null, inHex = false, lastHex = null; // inHex: a special paint has coloured the inner panels
		const kit = [], kitMats = new Map(); // kit: the engine parts' pieces (setEngine)
	// a motorcycle: the fork, the swingarm and the rider (until its model is in, the stand-in is a box with wheels: never shown for long)
	const moto = D.moto && model ? new MotoLook( id, body, Object.fromEntries( [ 'fork', 'slide', 'swing' ].map( n => { const g = model.children.find( c => c.name === n ).clone(); g.traverse( o => { if ( o.isMesh ) { o.castShadow = o.receiveShadow = true; o.material = o.material.clone(); if ( o.material.name === 'paint' ) paints.push( { m: o.material, color: o.material.color.clone(), map: null } ); } } ); return [ n, g ]; } ) ), wheels, ! opt.still ) : null;
	const car = { moto,
		// garage: the shell drops over the wheels by this much (metres)
		setDrop( d ) { if ( shell ) { if ( shell.userData.y0 === undefined ) shell.userData.y0 = shell.position.y; shell.position.y = shell.userData.y0 - d; for ( const m of plates ) m.position.y = m.userData.y0 - d; } },
		setBrake( k ) { brakeMat.opacity += ( Math.min( 1, k * 1.6 ) * 0.95 - brakeMat.opacity ) * 0.4; glowShow( brakeMat ); },
		setReverse( k ) { revMat.opacity += ( k * 0.9 - revMat.opacity ) * 0.4; glowShow( revMat ); },
		id, root, body, wheels, shadow, colors: D.colors, steer, axles,
		// wheelTop[ i ]: the highest wheel i's centre may be drawn (body frame); lowRoom: how far the ride height may come
		// down in the game (the wheels then stand 0.265 up in the body frame at rest, measured on all cars), showRoom: how
		// far the shell may drop over the wheels in the garage (they stand at their hubs there)
		wheelTop,
		lowRoom: wheelTop ? Math.max( 0, Math.min( ...wheelTop ) - 0.265 - ( D.sit || 0 ) - 0.01 ) : 0.08,
		sit: D.sit || 0, // the driven car's shell is drawn this much lower (main.js), the wheels' rest pivots that much higher
		showRoom: wheelTop ? Math.max( 0, Math.min( ...wheelTop.map( ( t, i ) => t - wheels[ i ].pivot.position.y ) ) ) : 0.08,
		setColor( i ) {

			lastHex = null;
			ci = ( ( i % D.colors.length ) + D.colors.length ) % D.colors.length;
			M.paint.color.setHex( D.colors[ ci ] );
			// model paint: colour 0 is the car's own livery, the others repaint it
			for ( const p of paints ) {

				if ( ci === 0 ) { p.m.color.copy( p.color ); p.m.map = p.map; } else { p.m.color.setHex( D.colors[ ci ] ); p.m.map = p.tint ? p.map : null; }
				if ( p.liv ) p.liv.value = ci === 0 ? 1 : 0;
				p.m.needsUpdate = true;

			}

			for ( const p of inners ) { if ( ci === 0 ) { p.m.color.copy( p.color ); p.m.map = p.map; } else { p.m.color.setHex( D.colors[ ci ] ).multiplyScalar( 0.6 ); p.m.map = null; } p.m.needsUpdate = true; }

			return ci;

		},
				// rim colour: null = as the model came
		// false when the model's wheels are one texture (rims and tyre in one material): nothing to recolour without the tyre
		get hasRims() { return tuned ? tuned.rims.length > 0 : rims.length > 0; },
		setRim( hex ) {

			rimHex = hex ?? null;
			if ( tuned ) paintRims( tuned.rims, rimHex );
			for ( const r of rims ) { if ( hex === null || hex === undefined ) { r.m.color.copy( r.color ); r.m.map = r.map; } else { r.m.color.setHex( hex ); r.m.map = null; } r.m.needsUpdate = true; }

		},
		// ---- aero parts (20 Dec 2026, Martin: a front splitter and Hiireform aero discs; tuning.js AERO, PART_FX) ----
		// The splitter is built here for each car from its own shell, in the body's frame as it stands: rays find the front
		// bumper's underside and face. A disc (aero-disc.js) goes on the outer face of whatever front wheel is fitted and turns
		// with it. set: { splitter: 1, discs | dslot | dring: 1 }
		canAero: !! model && carAero( id ),
		setAero( set ) {

			for ( const k in aero ) { const g = aero[ k ]; g.removeFromParent(); const i = plates.indexOf( g ); if ( i >= 0 ) plates.splice( i, 1 ); g.traverse( o => { if ( o.isMesh ) o.geometry.dispose(); } ); }
			aero = {};
			if ( ! model || ! carAero( id ) || ! set ) return;
			body.updateMatrixWorld( true );
			const inv = new THREE.Matrix4().copy( body.matrixWorld ).invert(), rc = new THREE.Raycaster(), mm = new THREE.Matrix4(), mb = new THREE.Box3();
			const drop = shell.userData.y0 === undefined ? 0 : shell.userData.y0 - shell.position.y;
			const dir = v => v.clone().transformDirection( body.matrixWorld );
			const ray = ( o, d, far = 4 ) => { rc.set( o.clone().applyMatrix4( body.matrixWorld ), dir( d ) ); rc.far = far; const h = rc.intersectObject( shell, true ).find( q => q.object.isMesh && ! q.object.userData.sh ); return h ? h.point.applyMatrix4( inv ) : null; };
			const box = new THREE.Box3();
			shell.traverse( o => { if ( ! o.isMesh || o.userData.sh ) return; if ( ! o.geometry.boundingBox ) o.geometry.computeBoundingBox(); box.union( mb.copy( o.geometry.boundingBox ).applyMatrix4( mm.multiplyMatrices( inv, o.matrixWorld ) ) ); } );
			const V = ( x, y, z ) => new THREE.Vector3( x, y, z ), UP = V( 0, 1, 0 ), BK = V( 0, 0, - 1 );
			const zF = Math.max( ...wheels.map( w => w.pivot.position.z ) ), zR = Math.min( ...wheels.map( w => w.pivot.position.z ) ), R = Math.max( ...wheels.map( w => w.r || D.tyreR || 0.32 ) );
			const hang = g => { g.position.y = - drop; g.userData.y0 = 0; body.add( g ); plates.push( g ); };
			const mesh = ( geo, mat ) => { const m = new THREE.Mesh( geo, mat ); m.castShadow = true; m.receiveShadow = true; return m; };
			if ( set.splitter && aeroFits( id, 'splitter' ) ) {

				// the bumper's underside straight up from below, then its face along the width at that height
				const low = [];
				for ( const x of [ 0, 0.2, 0.4, - 0.2, - 0.4 ] ) for ( const d of [ 0.08, 0.13, 0.2, 0.27 ] ) { const u = ray( V( x, box.min.y - 0.3, box.max.z - d ), UP, 1.2 ); if ( u ) low.push( u.y ); }
				low.sort( ( p, q ) => p - q ); // the chin, not the roof of an opening over it (Supra, Delta) and not a tow hook under it
				const yb = low.length ? low[ low.length >> 2 ] : box.min.y + 0.12;
				const pts = [];
				for ( let x = 0; x < box.max.x; x += 0.05 ) { const h = ray( V( x, yb + 0.035, box.max.z + 0.5 ), BK, 1.4 ); if ( ! h ) break; pts.push( [ x, h.z ] ); }
				if ( pts.length > 6 ) {

					pts.pop(); const sh = new THREE.Shape(), out = 0.06, depth = 0.3, xe = pts[ pts.length - 1 ][ 0 ] + 0.02;
					const all = [ ...pts.slice().reverse().map( ( [ x, z ] ) => [ - x, z ] ), ...pts.slice( 1 ) ], edge = [];
					// one clean lip: the points' outer hull (rays that went into an opening left it ragged on the Delta, the 'Cuda, the R32)
					for ( const p of all ) { while ( edge.length > 1 ) { const [ a, b ] = edge.slice( - 2 ); if ( ( b[ 0 ] - a[ 0 ] ) * ( p[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( p[ 0 ] - a[ 0 ] ) < 0 ) break; edge.pop(); } edge.push( p ); }
					sh.moveTo( - xe, edge[ 0 ][ 1 ] - depth );
					for ( const [ x, z ] of edge ) sh.lineTo( x, z + out );
					sh.lineTo( xe, edge[ edge.length - 1 ][ 1 ] - depth );
					const g = new THREE.ExtrudeGeometry( sh, { depth: 0.022, bevelEnabled: false } ).rotateX( Math.PI / 2 ).translate( 0, yb + 0.004, 0 );
					const grp = new THREE.Group(); grp.add( mesh( g, CARBON ) );
					// the end plates
					for ( const sx of [ - 1, 1 ] ) { const e = new THREE.BoxGeometry( 0.018, 0.07, depth * 0.9 ).translate( sx * ( xe - 0.01 ), yb - 0.012, edge[ sx < 0 ? 0 : edge.length - 1 ][ 1 ] + out - depth * 0.45 ); grp.add( mesh( e, CARBON ) ); }
					hang( grp ); aero.splitter = grp;

				}

			}
			const disc = DISC_IDS.find( k => set[ k ] );
			if ( disc ) {

				// front wheels only (they cool the front brakes). The plate covers the rim to its lip; its back stands clear of the
				// spokes and the hub (the farthest point inside the rim), its face about level with the tyre's side
				const grp = [], v = new THREE.Vector3();
				// lit as the wheels are: main.js gives a car its reflection once, when it is built
				let ref = null; wheels[ 0 ].own.traverse( o => { if ( o.isMesh && ! ref ) ref = Array.isArray( o.material ) ? o.material[ 0 ] : o.material; } );
				wheels.forEach( ( w, i ) => {

					if ( i > 1 ) return;
					w.spin.updateMatrixWorld( true );
					const toSpin = new THREE.Matrix4().copy( w.spin.matrixWorld ).invert(), sx = Math.sign( w.x0 ) || 1, R = w.r || D.tyreR, r = tuned ? tuned.lip || R * 0.63 : R * ( DISC_R[ id ] || 0.66 );
					let face = - 1, inner = - 1;
					w.spin.traverse( o => {

						if ( ! o.isMesh || o.userData.aero ) return;
						for ( let q = o; q && q !== w.spin; q = q.parent ) if ( ! q.visible ) return;
						mm.multiplyMatrices( toSpin, o.matrixWorld ); const P = o.geometry.attributes.position;
						for ( let k = 0; k < P.count; k ++ ) { v.fromBufferAttribute( P, k ).applyMatrix4( mm ); const x = v.x * sx; if ( x > face ) face = x; if ( x > inner && Math.hypot( v.y, v.z ) < r ) inner = x; }

					} );
					if ( face < 0 ) return;
					const m = discMesh( disc, sx ); m.material = m.material.clone(); if ( ref ) { m.material.envMap = ref.envMap || null; m.material.envMapIntensity = ref.envMapIntensity ?? 1; }
					m.scale.setScalar( r ); m.position.x = sx * ( Math.max( inner, face - 0.02 ) + 0.001 );
					w.spin.add( m ); grp.push( m );

				} );
				if ( grp.length ) aero[ disc ] = { removeFromParent: () => grp.forEach( m => { m.removeFromParent(); m.material.dispose(); } ), traverse: () => {} }; // (the plates are shared, never disposed)

			}

		},
		get aeroSet() { return Object.keys( aero ); },
		// ---- engine parts that show (20 Dec 2026, Martin: "the tailpipe gets bigger, the brakes get bigger"; engine-kit.js): the
		// exhaust's tips where the car's own tailpipes are (DEFS exhaust), the brakes behind the spokes. set: { exhaust, brakes }
		// stages 0..3. Call it again after setWheels: the disc has to fit the rim that is on
		setEngine( set ) {

			for ( const g of kit ) { g.removeFromParent(); const i = plates.indexOf( g ); if ( i >= 0 ) plates.splice( i, 1 ); }
			kit.length = 0;
			const x = ( set && set.exhaust ) || 0, b = ( set && set.brakes ) || 0;
			if ( tuned ) for ( const p of tuned.parts ) for ( const m of p.brake || [] ) m.visible = ! b;
			if ( ! model || D.open ) return;
			// lit as the wheels are (main.js gives a car its reflection once, when it is built); the geometry is shared by every car
			let ref = null; wheels[ 0 ].own.traverse( o => { if ( o.isMesh && ! ref ) ref = o; } );
			for ( const m of kitMats.values() ) m.dispose(); kitMats.clear();
			const mine = m => { if ( ! kitMats.has( m ) ) { const c = m.clone(); if ( ref ) { const r = Array.isArray( ref.material ) ? ref.material[ 0 ] : ref.material; c.envMap = r.envMap || null; c.envMapIntensity = r.envMapIntensity ?? 1; } kitMats.set( m, c ); } return kitMats.get( m ); };
			const flagged = g => g.traverse( o => { if ( o.isMesh ) { o.material = mine( o.material ); o.userData.sh = 1; o.userData.shared = true; o.castShadow = false; o.receiveShadow = true; } } );
			if ( x && ! TIPS_NO.has( id ) ) {

				const grp = new THREE.Group(), fix = TIPS_AT[ id ] || [ 0, 0, 0 ], drop = shell.userData.y0 === undefined ? 0 : shell.userData.y0 - shell.position.y;
				// where the car's own pipe ends: rays from behind round its lip, the rearmost hit (the car's rearmost point is a wing or a
				// tow hook on many). Measured once per car
				if ( ! TIP_Z.has( id ) ) {

					body.updateMatrixWorld( true );
					const inv = new THREE.Matrix4().copy( body.matrixWorld ).invert(), rc = new THREE.Raycaster(), ahead = new THREE.Vector3( 0, 0, 1 ).transformDirection( body.matrixWorld );
					TIP_Z.set( id, D.exhaust.map( ( [ ex, ey ] ) => {

						const Z = [];
						for ( const r of [ 0, 0.02, 0.032, 0.042 ] ) for ( let a = 0; a < ( r ? 8 : 1 ); a ++ ) {

							rc.set( new THREE.Vector3( ex + Math.cos( a * 0.785 ) * r, ey - drop + Math.sin( a * 0.785 ) * r, - 4.5 ).applyMatrix4( body.matrixWorld ), ahead ); rc.far = 5;
							const h = rc.intersectObject( shell, true ).find( q => q.object.isMesh && ! q.object.userData.sh );
							if ( h ) Z.push( h.point.applyMatrix4( inv ).z );

						}
						Z.sort( ( p, q ) => p - q );
						return Z.length ? Z[ Math.min( 2, Z.length - 1 ) ] : null;

					} ) );

				}
				const zs = TIP_Z.get( id ), zt = Math.min( ...zs.filter( z => z !== null ), 0 );
				for ( const [ n, [ ex, ey ] ] of D.exhaust.entries() ) { if ( zs[ n ] === null && ! zt && ! fix[ 3 ] ) continue; const t = tailpipe( x ); t.position.set( ex + Math.sign( ex ) * fix[ 0 ], ey + fix[ 1 ], ( fix[ 3 ] ?? zs[ n ] ?? zt ) + fix[ 2 ] - TIP_OUT[ x - 1 ] ); grp.add( t ); }
				grp.position.y = shell.userData.y0 === undefined ? 0 : shell.position.y - shell.userData.y0;
				grp.userData.y0 = 0; flagged( grp ); body.add( grp ); plates.push( grp ); kit.push( grp );

			}

			if ( b ) wheels.forEach( ( w, i ) => {

				const s = Math.sign( w.x0 ) || 1, R = w.r || D.tyreR, k = brakeKit( b, R, i < 2, tuned ? ( tuned.lip || R * 0.63 ) * 0.95 : R * 0.6 ), off = s * ( tuned ? - w.w * 0.08 : BRAKE_X );
				// the right-hand side is the left one turned half round; its caliper then turned back over the axle
				for ( const g of [ k.disc, k.cal ] ) { if ( s < 0 ) g.rotation.y = Math.PI; g.position.x = off; flagged( g ); }
				if ( s < 0 ) k.cal.rotation.set( 0, 0, Math.PI );
				w.spin.add( k.disc ); w.pivot.add( k.cal ); kit.push( k.disc, k.cal );

			} );

		},
		// ---- tuning shop wheels (src/wheels.js, 19 Dec 2026) ----
		// Every car with a model and arches takes them (the F1 car's open wheels do not). wid null: the car's own wheels back.
		// st = [ rim size, width, track, camber ] steps (wheels.js wheelSizes, OFFSETS, CAMBERS); track and camber move
		// the car's own wheels too. False when the wheel file is not in yet: call again when wheelPack() has resolved.
		canTune: !! model && ! D.open,
		// the rim and tyre sizes this car can take, for the garage's buttons (wheels.js wheelSizes)
		get wheelSizes() { return this.canTune ? wheelSizes( wheels ) : null; },
		get wheelId() { return tuned ? tuned.id : null; },
		setWheels( wid, st ) {

			if ( ! model || D.open ) return true;
			st = st || [];
			wheels.forEach( w => { const s = Math.sign( w.x0 ) || 1; w.pivot.position.x = w.x0 + s * ( OFFSETS[ st[ 2 ] ] || 0 ); w.pivot.rotation.z = w.pivot.userData.cam = s * ( CAMBERS[ st[ 3 ] ] || 0 ); if ( w.pivot.userData.x0 !== undefined ) w.pivot.userData.x0 = w.pivot.position.x; } ); // (userData: bodymotion.js sets the pivots while driving)
			const key = wid ? [ wid, st[ 0 ] ?? 1, st[ 1 ] || 0 ].join() : '';
			if ( ( tuned ? tuned.key : '' ) === key ) return true;
			if ( tuned ) {

				for ( const p of tuned.parts ) { p.spin.removeFromParent(); if ( p.still ) p.still.removeFromParent(); p.spin.traverse( o => { if ( o.isMesh && ! o.userData.shared ) o.geometry.dispose(); } ); }
				for ( const m of tuned.mats.values() ) m.dispose();
				for ( const w of wheels ) w.own.visible = true;
				tuned = null;

			}

			if ( ! wid ) return true;
			if ( ! wheelsReady( wid ) ) return false;
			// lit and flagged like the wheels they replace (main.js sets the reflection and the shadow flags once, on the whole car)
			let ref = null; wheels[ 0 ].own.traverse( o => { if ( o.isMesh && ! ref ) ref = o; } );
			const mats = new Map(), parts = [], tr = [], Z = wheelSizes( wheels );
			wheels.forEach( ( w, i ) => {

				const t = tunedWheel( wid, { R: w.r, W: w.w, lip: Z.lip[ st[ 0 ] ?? 1 ], mm: Z.mm[ st[ 1 ] || 0 ][ i < 2 ? 0 : 1 ], side: Math.sign( w.x0 ) || 1, front: i < 2, mats, brakes: id !== 'touring' } );
				if ( ! t ) return;
				for ( const g of [ t.spin, t.still ] ) if ( g ) g.traverse( o => { if ( o.isMesh && ref ) { o.castShadow = ref.castShadow; o.receiveShadow = ref.receiveShadow; if ( ref.userData.sh ) o.userData.sh = 1; } } );
				w.own.visible = false; w.spin.add( t.spin ); if ( t.still ) w.pivot.add( t.still );
				parts.push( t ); for ( const m of t.rims ) if ( ! tr.includes( m ) ) tr.push( m );

			} );
			if ( ! parts.length ) return false;
			if ( ref ) for ( const m of mats.values() ) { m.envMap = ref.material.envMap; m.envMapIntensity = ref.material.envMapIntensity; m.needsUpdate = true; }
			tuned = { id: wid, key, parts, mats, rims: tr, lip: WHEEL_DATA[ wid ].whole ? 0 : Z.lip[ st[ 0 ] ?? 1 ] };
			paintRims( tr, rimHex );
			return true;

		},
		// any paint colour (garage colour picker)
		setHex( hex ) {

			lastHex = hex;
			M.paint.color.set( hex );
			for ( const p of paints ) { p.m.color.set( hex ); p.m.map = p.tint ? p.map : null; if ( p.liv ) p.liv.value = 0; p.m.needsUpdate = true; }
			for ( const p of inners ) { p.m.color.set( hex ).multiplyScalar( 0.6 ); p.m.map = null; p.m.needsUpdate = true; }

		},
		// a special paint, a wrap and the sticker on both doors, on whatever paint the car has ('gold.topo.gull', '' takes them off).
		// Put on before the dirt (dirt.attach), whose shader lines go round these
		setLook( code ) {

			if ( ! lookMats.length || ! shell ) return;
			if ( ! lookBox ) {

				const b = new THREE.Box3(), q = new THREE.Box3();
				shell.traverse( o => { const L = o.isMesh && lookMats.find( k => k.m === o.material ); if ( ! L ) return; if ( ! o.geometry.boundingBox ) o.geometry.computeBoundingBox(); b.union( q.copy( o.geometry.boundingBox ).applyMatrix4( L.toBody ) ); } );
				lookBox = { z: ( D.axle[ 0 ] + D.axle[ 1 ] ) / 2 - 0.08, y: Math.max( 0.46, b.max.y * 0.42 ), tail: b.min.z, len: Math.max( 1, b.max.z - b.min.z ) };

			}
			setMatLook( id, lookMats, code, lookBox );
			const p = PAINTS[ lookOf( code )[ 0 ] ];
			if ( p ) for ( const k of inners ) { k.m.color.setHex( p.c ).multiplyScalar( 0.5 ); k.m.map = null; k.m.needsUpdate = true; }
			else if ( inHex ) { inHex = false; if ( lastHex ) car.setHex( lastHex ); else car.setColor( ci ); }
			if ( p ) inHex = true;

		},
		hasLook: lookMats.length > 0,
		// the emblem sticker on the driver's door (layers from src/emblem.js; null takes it off)
		setEmblem( L ) {

			if ( ! L || ! L.length ) { for ( const k of stickers ) if ( k ) k.visible = false; return; }
			[ 1, - 1 ].forEach( ( s, i ) => {

				const g = stickerGeo( s );
				if ( ! g ) return;
				let k = stickers[ i ];
				if ( ! k ) {

					k = stickers[ i ] = new THREE.Mesh( g, new THREE.MeshStandardMaterial( { transparent: true, depthWrite: false, roughness: 0.45, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: - 4, polygonOffsetUnits: - 8 } ) );
					k.userData.sh = 1; k.userData.shared = true; k.userData.y0 = 0; k.renderOrder = 7;
					body.add( k ); plates.push( k );

				}

				k.material.map = emblemTex( L ); k.material.needsUpdate = true;
				k.visible = true;

			} );

		},
		nextColor() { return car.setColor( ci + 1 ); },
		pop( k = 1 ) { buzz( k ); flameT = 0.07 + 0.05 * k; for ( const f of flames ) f.scale.set( 0.8 + Math.random() * 0.6, 0.8 + Math.random() * 0.6, 0.6 + k * ( 0.6 + Math.random() ) ); },
		// nitro (11 Dec 2026): a steady blue flame out of every tailpipe while it flows, flickering in length
		nitro( k ) { nosK = k; },
		// the other six thrusters (drive.js jetStep): C the four corner ones that point down out of the floor (FL, FR, RL, RR),
		// Y the two at the nose that point out sideways (left, right), each 0..1
		jets: D.jets ? ( C, Y ) => { for ( let i = 0; i < 4; i ++ ) jetK[ i ] = C ? C[ i ] : 0; jetK[ 4 ] = Y ? Y[ 0 ] : 0; jetK[ 5 ] = Y ? Y[ 1 ] : 0; } : null,
		animate( dt ) {

			flameT = Math.max( 0, flameT - dt );
			if ( D.jets ) {

				// cold gas: white, see-through, long, flickering. The tail's four with the nitro button, the others as drive.js
				// fires them
				const nr = D.exhaust.length;
				for ( let i = 0; i < nr; i ++ ) { const f = flames[ i ]; f.visible = nosK > 0.02; const b = 0.8 + Math.random() * 0.3; f.scale.set( b, b, 2.2 + Math.random() * 0.8 ); }
				if ( ! flameMat.map ) { flameMat.map = jetTex(); coreMat.map = flameMat.map; flameMat.needsUpdate = coreMat.needsUpdate = true; }
				flameMat.color.setHex( 0xe6eef7 ); coreMat.color.setHex( 0xffffff );
				flameMat.opacity = nosK * 0.55; coreMat.opacity = nosK * 0.6;
				jetM.forEach( ( { f, m }, i ) => {

					const k = jetK[ i ], side = i >= 4;
					f.visible = k > 0.03;
					if ( ! f.visible ) return;
					m.opacity = Math.min( 0.7, 0.25 + 0.5 * k );
					const b = 0.75 + 0.35 * k + Math.random() * 0.2;
					f.scale.set( b, b, ( side ? 0.7 + 0.9 * k : 0.9 + 1.6 * k ) + Math.random() * 0.4 );

				} );
				return;

			}
			let o = Math.min( 1, flameT * 12 );
			if ( nosK > 0.02 && flameT <= 0 ) {

				o = nosK;
				for ( const f of flames ) f.scale.set( 0.9 + Math.random() * 0.25, 0.9 + Math.random() * 0.25, 1.3 + Math.random() * 0.9 );

			}

			flameMat.color.setHex( nosK > 0.02 && flameT <= 0 ? 0x3d7bff : 0xff9a2e );
			flameMat.opacity = o * 0.9; coreMat.opacity = o * 0.8; for ( const f of flames ) f.visible = o > 0;

		},
		dispose() { if ( moto ) moto.dispose(); root.traverse( o => { if ( o.isMesh && ! o.userData.shared ) o.geometry.dispose(); } ); },
	};
	if ( typeof colorIndex === 'string' ) car.setHex( colorIndex ); else car.setColor( colorIndex );
	return car;

}

// ---------- parked copies ----------
// The street cars standing in car parks around town are light copies (public/models/lod/<id>.glb, scripts/models/build-lod.mjs):
// the whole car in one piece, a tenth to a third of the triangles, 3 to 15 draw calls instead of 45 to 90. No wheels that
// turn, no lamp glows, no flames, nothing to compute when one appears: clone, paint, place.
export const LOD_CARS = new Set( [ 'touring', 'golf2', 'm5e39', 'm3e36', 'rs2', 'coupe', 'sierra', 'zx', 'porsche', 'rally', 'evo', 'supra',
	'celica', 'gryaris', 'fiesta', 'delta', 'pikes' ] ); // the last five only stand in the circuits' paddocks (src/raceway.js)
const LODS = {}, lodLoading = {};
export function carLod( id ) {

	if ( LODS[ id ] ) return Promise.resolve( true );
	if ( ! LOD_CARS.has( id ) ) return Promise.resolve( false );
	return lodLoading[ id ] = lodLoading[ id ] || loader.loadAsync( `./models/lod/${id}.glb` ).then( g => {

		g.scene.traverse( o => { if ( o.isMesh ) { o.userData.shared = true; if ( noTris( o.geometry ) ) o.visible = false; if ( o.material.map ) o.material.map.anisotropy = 4; } } );
		g.scene.updateMatrixWorld( true );
		LODS[ id ] = g.scene;
		return true;

	} ).catch( e => { console.warn( 'parked car model', id, e ); return false; } );

}

let stillShadow = null;
// color: a colour string repaints the car, 0 leaves the model's own paint. Call after carLod( id ) said yes.
export function buildStill( id, color = 0 ) {

	const root = new THREE.Group(), body = LODS[ id ].clone();
	body.position.y = GROUND;
	const mats = [];
	body.traverse( o => {

		if ( ! o.isMesh ) return;
		const m = o.material = o.material.clone(); // per car: the paint, and the caller sets the sky reflection on each
		mats.push( m );
		o.castShadow = ! m.transparent; o.receiveShadow = true;
		if ( color && ( m.name === 'paint' || m.name === 'paint_tint' ) ) { m.color.set( color ); if ( m.name === 'paint' ) m.map = null; }

	} );
	const P = PLATES[ id ];
	if ( P ) {

		const mat = new THREE.MeshStandardMaterial( { map: plateTexture( plateText( id ) ), roughness: 0.45, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: - 2, polygonOffsetUnits: - 4 } );
		mats.push( mat );
		stillShadow = stillShadow || { plate: new THREE.PlaneGeometry( 0.52, 0.112 ) };
		for ( const [ at, back ] of [ [ P.f, false ], [ P.r, true ] ] ) {

			const m = new THREE.Mesh( stillShadow.plate, mat );
			placePlate( m, at, back ); m.position.y += GROUND;
			m.userData.shared = true;
			root.add( m );

		}

	}

	root.add( body );
	// the soft contact shadow, one texture for all of them
	if ( ! stillShadow || ! stillShadow.mat ) {

		const sc = document.createElement( 'canvas' ); sc.width = sc.height = 128;
		const ctx = sc.getContext( '2d' ), grd = ctx.createRadialGradient( 64, 64, 8, 64, 64, 62 );
		grd.addColorStop( 0, 'rgba(0,0,0,0.55)' ); grd.addColorStop( 1, 'rgba(0,0,0,0)' );
		ctx.fillStyle = grd; ctx.fillRect( 0, 0, 128, 128 );
		stillShadow = Object.assign( stillShadow || {}, { geo: new THREE.PlaneGeometry( 2.4, 5.0 ), mat: new THREE.MeshBasicMaterial( { map: new THREE.CanvasTexture( sc ), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 6, polygonOffsetUnits: - 20 } ) } );

	}

	const shadow = new THREE.Mesh( stillShadow.geo, stillShadow.mat );
	shadow.rotation.x = - Math.PI / 2;
	shadow.renderOrder = 6;
	return { id, root, body, shadow, still: true, dispose() { for ( const m of mats ) m.dispose(); } };

}

// haptics for exhaust pops: phone vibration (Android browsers) and gamepad rumble
let buzzT = 0;
function buzz( k ) {

	const now = performance.now();
	if ( now - buzzT < 60 ) return;
	buzzT = now;
	try { if ( navigator.vibrate ) navigator.vibrate( Math.round( 18 + k * 30 ) ); } catch { /* not allowed */ }
	rumble( 0.3 + 0.5 * k, 0.6, 70 );

}

export function rumble( strong, weak, ms ) {

	try {

		const k = tuneOf( 'rum' ); // Seaded > Kontroller > Pult > Vibratsioon
		if ( ! ( k > 0 ) ) return;
		strong *= k; weak *= k;
		const pad = navigator.getGamepads ? [ ...navigator.getGamepads() ].find( g => g && g.vibrationActuator ) : null;
		if ( pad && ms > 0 && strong === strong && weak === weak ) pad.vibrationActuator.playEffect( 'dual-rumble', { duration: Math.min( 400, ms ), strongMagnitude: Math.max( 0, Math.min( 1, strong ) ), weakMagnitude: Math.max( 0, Math.min( 1, weak ) ) } );

	} catch { /* no rumble */ }

}

// Every motor off, now (7 Dec 2026: the pad stayed shaking when the game stalled right after a knock). Called when the
// car is taken somewhere else, when the game is paused or the map opened, and when the page is hidden or loses focus.
export function rumbleStop() {

	try {

		for ( const pad of navigator.getGamepads ? navigator.getGamepads() : [] ) {

			const v = pad && pad.vibrationActuator;
			if ( ! v ) continue;
			if ( v.reset ) v.reset(); else v.playEffect( 'dual-rumble', { duration: 1, strongMagnitude: 0, weakMagnitude: 0 } );

		}

	} catch { /* no rumble */ }

}
