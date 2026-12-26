// Turns the Sketchfab car models into game-ready GLBs:
//   - all node transforms baked, uniform scale to the real wheelbase, +Z forward, +X left, +Y up
//   - body-local frame of car.js: ground at y = 0, front axle at z = axle[0], rear axle at z = axle[1]
//   - nodes "body" and "wheel_0..3" (FL, FR, RL, RR), each wheel centred on its hub, axle along X
//   - simplified meshes, webp textures, meshopt compression
// Usage: node build-cars.mjs  (reads raw/*.glb, writes out/*.glb and out/cars.json; CARS=id,id builds only those)
// Measuring lamps and tailpipes: MEASURE=regex prints matching parts in the body frame, TIPS=0.008 the tailpipe ends
import { NodeIO, getBounds, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, compactPrimitive, prune, dedup, join, textureCompress, meshopt, transformMesh, flatten, clearNodeTransform, unpartition, normals } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { trueMesh } from './true-wheels.mjs';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions( ALL_EXTENSIONS ).registerDependencies( { 'meshopt.encoder': MeshoptEncoder } );

// physics axles (from vehicle.js CAR_SPECS): distance of the axles from the centre of mass
const CARS = [
	{ id: 'rally', src: 'raw/ts_subaru_22b.glb', wheelbase: 2.52, axle: [ 1.06, - 1.46 ], tris: 70000,
		// the cabin stays (seats, dash, door cards, steering wheel); only the gauge needles, LEDs and mirror glass go
		drop: /INT_(NEEDLE|LED|MIRROR)|CALIPER|LOD_B|LOD_C/i,
		wheel: n => /TYRE|WHEEL_mm_wheel/i.test( n ), paint: [ 'material' ] },
	{ id: 'touring', src: 'raw/ts_volvo_850.glb', wheelbase: 2.664, axle: [ 1.02, - 1.64 ], tris: 60000,
		drop: /rufrack|rollcage|decal|EnvironmentAmbientLight|licenseplate|shifter|gauges/i, volvo: true, paint: [ 'Volvo850R', 'Volvo850R_nodamage' ] },
	{ id: 'coupe', src: 'raw/ts_bmw_m3_e30.glb', wheelbase: 2.565, axle: [ 1.26, - 1.31 ], tris: 70000,
		bmw: true, paint: [ 'Material.001' ] },
	// textured low-poly model: the black paint is part of the Exterior1 atlas. It is lifted to white in the texture
	// (paintMask) so the game tints it to any colour and the lamps, badges and trim keep their own colours.
	{ id: 'sierra', src: 'raw/sierra.glb', wheelbase: 2.609, axle: [ 1.17, - 1.44 ], tris: 40000,
		drop: /InstrumentPanel|Shifter|Seatbelts|HatHolder|RearViewMirror/i,
		wheel: n => /Wheel(Front|Rear)(Left|Right)_low_Exterior2/i.test( n ), paint: [ 'Exterior1' ], paintMask: 'Exterior1', paintColor: [ 0.03, 0.03, 0.035 ] },
	// untextured model, its body paint (Material.001) came almost black and rough: Guards Red
	{ id: 'porsche', src: 'raw/porsche930.glb', wheelbase: 2.272, axle: [ 1.41, - 0.86 ], tris: 60000,
		wheel: n => /Object_(28|29|30|32|33|34|36|37|38|42|43|44)\b/.test( n ), paint: [ 'Material.001' ], paintColor: [ 0.45, 0.01, 0.02 ], paintPBR: [ 0.25, 0.32 ] },
	// "Mitsubishi Lancer Evolution 6 | www.vecarz.com" (ddiaz-design's 1999 Tommi Makinen Edition, a Real Racing 3 model,
	// laid out like the 22B). Its exterior atlas (material "material") IS the TME livery: colour 0 keeps it as it came.
	{ id: 'evo', src: 'raw/evo6.glb', wheelbase: 2.51, axle: [ 1.03, - 1.48 ], tris: 60000,
		drop: /INT_(NEEDLE|LED|MIRROR)|BONNETCAM|CALIPER|ROTOR|BRAKES_|LOD_B|LOD_C/i,
		wheel: n => /TYRE|WHEEL_mm_wheel/i.test( n ), paint: [ 'material' ],
		// the glass came bottle green, and the same glass covers the tail lamps: a neutral grey tint
		matFix: { windows: m => m.setBaseColorFactor( [ 0.04, 0.05, 0.05, 0.42 ] ) } },
	// "Nissan Fairlady 300ZX (Z32) 1989" by Lexyc16: the 2-seater (length/wheelbase 4310/2450). The export merged
	// all four wheels into one mesh per material (tyres, rims, discs, calipers): splitWheels cuts them by corner.
	// Untextured, white paint: Super Red like the linked car.
	{ id: 'zx', src: 'raw/z32.glb', wheelbase: 2.45, axle: [ 1.08, - 1.37 ], tris: 50000,
		dropMat: /numberplate|plastic\.003/, splitWheels: /rubber|Material\.004$|brake_disc|nothing\./,
		paint: [ 'Material.001' ], paintColor: [ 0.42, 0.012, 0.018 ], paintPBR: [ 0.3, 0.3 ],
		// rims came flat white: the silver alloys of the Twin Turbo
		matFix: { 'Material.004': m => { m.setBaseColorFactor( [ 0.62, 0.63, 0.65, 1 ] ); m.setMetallicFactor( 0.9 ); m.setRoughnessFactor( 0.32 ); } } },
	// ---- unlocked with Tallinn badges: liveries exactly as the models came (no paint, no rim colour) ----
	// "Toyota Celica WRC Carlos Sainz" (ST185, Castrol livery). Millimetres. Every body panel is in the file twice
	// (once facing in), which z-fought into black-and-white noise: dedupTris keeps the outward copy.
	// Dropped: the spare wheel in the boot (meshes 81..87), the 64k-triangle brake discs and calipers ('metal' inside the
	// wheel range) and the three over-detailed tail-lamp lens meshes (148..150, the red and amber lamps stay).
	// skinWheels: the OZ rims were thinned with the cabin and their spokes came out crumpled and faceted (Martin, 10 Dec 2026)
	{ id: 'celica', src: 'raw/celica.glb', wheelbase: 2.525, axle: [ 1.06, - 1.465 ], tris: 70000, err: 0.03, dedupTris: true, paint: [], skinWheels: /material_16|dgray/,
		// the lamp covers came as colourless glass, grey over grey housings: red at the back, amber for the indicators
		matFix: { material: m => m.setBaseColorFactor( [ 0.55, 0.03, 0.04, 0.8 ] ), orange: m => m.setBaseColorFactor( [ 0.85, 0.3, 0.02, 0.8 ] ) },
		pbr: { paint: /^paint$/, tyre: /material_17/, metal: /chrome|metal|material_16/ },
		// the brake discs ('metal' in the wheel range, 24k triangles each) stay now: without them one looked through the spokes
		// into a black hole (10 Dec 2026); the 64k-triangle calipers still go
		drop: n => { const k = +( / Object_(\d+)$/.exec( n ) || [] )[ 1 ]; return k >= 81 && k <= 87 || k >= 148 || [ 99, 116, 129, 146 ].includes( k ); },
		wheel: ( n, m ) => { const k = +( / Object_(\d+)$/.exec( n ) || [] )[ 1 ]; return k >= 88 && k <= 147; } },
	// "Nissan R34 Brians Fast Furious | www.vecarz.com" (ddiaz-design's R34; run r34-blue.mjs on the
	// result: it takes the film livery off, the car is plain Bayside Blue since 25 Dec 2026)
	{ id: 'r34', src: 'raw/r34.glb', trueWheels: true, wheelbase: 2.665, axle: [ 1.2, - 1.465 ], tris: 75000, paint: [],
		wheelMat: /Wheel1A|riminside|^material$/,
		// the side and rear glass came wine red: plain dark-tinted glass instead
		matFix: { 'rNissan_SkylineGTRR34F2_1999Window_Material1.001': m => m.setBaseColorFactor( [ 0.04, 0.05, 0.05, 0.42 ] ) },
		pbr: { paint: /Paint_Material|Coloured_Material/, tyre: /^material$|Wheel1A_Material1\.00[3-5]/, metal: /Wheel1A|riminside|cal_m|Calliper|Grille[24]A|ambar|red_glass/ } },
	// "Toyota GR Yaris Rally WRC | www.vecarz.com" (2023 Rally1, Ogier's #17 Monte livery): four wheel meshes
	{ id: 'gryaris', src: 'raw/gryaris.glb', wheelbase: 2.54, axle: [ 1.08, - 1.46 ], tris: 75000, paint: [],
		wheel: n => /\/ Object_(11|14|17|20) Object_/.test( n ),
		pbr: { paint: /car_paint/, tyre: /^$/, metal: /external_dynamic/ } },
	// "LB-Works Ferrari F40 | www.vecarz.com" (Liberty Walk body, #Slammed livery)
	{ id: 'f40', src: 'raw/f40.glb', wheelbase: 2.45, axle: [ 1.42, - 1.03 ], tris: 75000, paint: [],
		wheelMat: /^(Tires|material)$/,
		pbr: { paint: /^Paint$/, tyre: /^Tires$/, metal: /^material$|Brake|Mechanics|Springs|Grid/ } },
	// ---- opened with XP levels (src/badges.js XP_UNLOCKS). Wheels found by wheelVol (everything inside the tyres) ----
	// "1992 Volkswagen Golf GTI Mk2" (centimetre-scale export; all four of each wheel part in one mesh). Tornado Red.
	{ id: 'golf2', src: 'raw/golf2.glb', wheelbase: 2.475, axle: [ 0.94, - 1.535 ], tris: 50000, wheelVol: /^tire$/, wheelKeep: /^breaks$/,
		paint: [ 'carpaint' ] },
	// "1993 BMW M3 Coupe (E36)": same maker and layout as the Golf. Avus Blue.
	{ id: 'm3e36', src: 'raw/m3e36.glb', wheelbase: 2.71, axle: [ 1.355, - 1.355 ], tris: 50000, wheelVol: /^tire$/, wheelKeep: /^calipers$/,
		paint: [ 'carpainbt' ] },
	// "1990 Mercedes-Benz 190E 2.5-16 Evolution II": textured exterior atlas, kept as it came (blue-black)
	{ id: 'evo190', src: 'raw/evo190.glb', wheelbase: 2.665, axle: [ 1.28, - 1.385 ], tris: 50000, wheelVol: /^Material\.009$/, wheelKeep: /^Material\.002$/,
		paint: [] },
	// "1995 Audi RS2 Avant" (Nogaro Blue)
	{ id: 'rs2', src: 'raw/rs2.glb', wheelbase: 2.6, axle: [ 1.07, - 1.53 ], tris: 75000, err: 0.02, wheelVol: /^Vehicle_Exterior_mm_tyre$/, wheelKeep: /^(caliper|undercarriage)$/,
		// Nogaro Blue (the export's paint is a pure, flat blue). The fuel flap (body_2) and the tyres came with textures
		// that did not survive the export: the flap was white, the rear tyres pale.
		paint: [ 'body', 'body.001', 'body_2' ], paintColor: [ 0.0137, 0.0497, 0.456 ], paintPBR: [ 0.35, 0.3 ],
		matFix: { body_2: m => m.setBaseColorTexture( null ),
			// the arch liners (undercarriage) came almost white and, lying inside the tyre's cylinder, were taken for wheel parts:
			// a pale shell turned with each rear wheel and hid its tyre
			undercarriage: m => m.setBaseColorFactor( [ 0.1, 0.1, 0.11, 1 ] ),
			Vehicle_Exterior_mm_tyre: m => { m.setBaseColorTexture( null ); m.setBaseColorFactor( [ 0.022, 0.022, 0.024, 1 ] ); m.setMetallicFactor( 0 ); m.setRoughnessFactor( 0.9 ); } } },
	// "2003 BMW M5 E39"
	{ id: 'm5e39', src: 'raw/m5e39.glb', wheelbase: 2.83, axle: [ 1.39, - 1.44 ], tris: 75000, err: 0.02, wheelVol: /^tire$/, wheelKeep: /^caliper$/,
		paint: [ 'body', 'body_2' ] },
	// "Toyota Supra MK4" (Renaissance Red)
	// the tyres are two meshes (one per axle) of the material Rubber, which the door seals use too
	{ id: 'supra', src: 'raw/supra.glb', wheelbase: 2.55, axle: [ 1.2, - 1.35 ], tris: 75000, err: 0.02, wheelVol: ( n, m ) => m === 'Rubber' && /Object_(100|128)\b/.test( n ), wheelKeep: /^Brake_Caliper$/,
		paint: [ 'Metal.002' ], paintColor: [ 0.326, 0.005, 0.012 ], paintPBR: [ 0.3, 0.3 ], drop: /\bObject_(62|222)\b/, dropMat: /^(Material\.011|Dookgt|Material\.008)$/,
		// the windows came opaque white: tinted glass like the other cars
		matFix: { Glass: m => { m.setBaseColorFactor( [ 0.04, 0.05, 0.05, 0.42 ] ); m.setAlphaMode( 'BLEND' ); m.setMetallicFactor( 0 ); m.setRoughnessFactor( 0.1 ); },
			// the wheels came with an almost black texture, they read as tyres without rims: the silver five-spoke alloys of the car
			'Material.025': m => { m.setBaseColorTexture( null ); m.setBaseColorFactor( [ 0.62, 0.63, 0.65, 1 ] ); m.setMetallicFactor( 0.9 ); m.setRoughnessFactor( 0.32 ); } } },
	// "Lancia Delta HF Integrale Martini 1992" (Group A, Martini livery kept). Z up, nose towards -Y, centimetres.
	{ id: 'delta', src: 'raw/delta.glb', wheelbase: 2.48, axle: [ 1.0, - 1.48 ], tris: 75000, err: 0.03, renormal: true, rot: [ 1, 0, 0, 0, 0, 0, - 1, 0, 0, 1, 0, 0, 0, 0, 0, 1 ],
		wheelVol: /^tire$/, paint: [],
		// the tyres came mid grey
		// the tyres came mid grey; the cabin (seats, dash, door cards, cage) came 40 % grey and read white in the noon sun, the
		// tailpipe and nuts ('chrome') as plain light grey: a dark cabin as in the Group A car and real steel (Martin, 10 Dec 2026)
		matFix: { tire: m => { m.setBaseColorFactor( [ 0.022, 0.022, 0.024, 1 ] ); m.setRoughnessFactor( 0.9 ); },
			interior: m => { m.setBaseColorFactor( [ 0.03, 0.03, 0.033, 1 ] ); m.setRoughnessFactor( 0.85 ); m.setMetallicFactor( 0 ); },
			chrome: m => { m.setBaseColorFactor( [ 0.24, 0.24, 0.25, 1 ] ); m.setRoughnessFactor( 0.45 ); m.setMetallicFactor( 1 ); } } },
	// "Audi Sport Quattro S1 Group B" (1986 E2, livery kept). Centimetres.
	{ id: 'quattro', src: 'raw/quattro.glb', wheelbase: 2.224, axle: [ 1.11, - 1.114 ], tris: 120000, err: 0.03, renormal: true, wheelVol: /^tire\.089$/, paint: [] },
	// "peugeot_205_pikes_peak" (1988 T16 Pikes Peak, livery kept)
	{ id: 'pikes', src: 'raw/pikes.glb', wheelbase: 2.54, axle: [ 1.4, - 1.14 ], tris: 75000, err: 0.02, wheelVol: /^tarmac_tyre_(tread|wall)\.001$/, wheelKeep: /mud_flaps/, paint: [] },
	// "Ford Fiesta WRC" (2017 M-Sport WRC car; the export has no textures: plain paint)
	{ id: 'fiesta', src: 'raw/fiesta.glb', trueWheels: true, wheelbase: 2.49, axle: [ 1.05, - 1.44 ], tris: 75000, err: 0.02, wheelVol: /^ac3dmat126$/,
		drop: /SPAREWHEEL|SPARETRAP|RIM_BLUR|rim_blur/i, paint: [ 'WCCARBODY' ] },
	// ---- replaces the crosskart (Martin, 9 Dec 2026) ----
	// "Plymouth Hemi Cuda 1971 | www.vecarz.com" (ddiaz-design's 1971 Hemi 'Cuda, Real Racing 3 layout like the Evo and R34).
	// Wheelbase 108 in; a Hemi car carries ~57 % on the nose. CarPaint is a flat Vitamin C orange atlas with the black hood
	// patch: paintKey turns the orange to white so the game tints it, the black stays black. 'colour' is the chrome atlas.
	{ id: 'cuda', src: 'raw/tr-cuda71.glb', wheelbase: 2.743, axle: [ 1.18, - 1.563 ], tris: 75000, err: 0.02,
		wheelMat: /^(material|material_28)$/,
		paint: [ 'CarPaint' ], paintKey: true, paintColor: [ 0.86, 0.11, 0.005 ], paintPBR: [ 0.2, 0.3 ],
		pbr: { paint: /^CarPaint$/, tyre: /^material_28$/, metal: /^(colour|material|mirror|Engine_Badge|Badge)$/ } },
	// ---- Polt's courier car (Martin, 14 Dec 2026) ----
	// "Volkswagen Golf MK4 1.6/1.9TDI/GTI/R32" (CC BY 4.0), a kit of every trim's parts: golf4-prep.mjs puts the R32 together
	// and makes its tyres (material 'tire'). Untextured; the paint came lime green: Deep Blue Pearl. 'hatch' is the suspension.
	{ id: 'golf4', src: 'raw/tr-golf4-prep.glb', wheelbase: 2.517, axle: [ 1.007, - 1.51 ], tris: 75000, err: 0.02, wheelVol: /^tire$/, wheelKeep: /^hatch$/,
		paint: [ 'body' ], paintColor: [ 0.007, 0.018, 0.115 ], paintPBR: [ 0.45, 0.28 ], skinWheels: /^Golf4_silver$/,
		// every material came as plain 80 % grey: silver alloys and tailpipes, real chrome, a black cabin, dark suspension
		matFix: { Golf4_silver: m => { m.setBaseColorFactor( [ 0.62, 0.63, 0.65, 1 ] ); m.setMetallicFactor( 0.9 ); m.setRoughnessFactor( 0.32 ); },
			chrome: m => { m.setBaseColorFactor( [ 0.78, 0.79, 0.8, 1 ] ); m.setMetallicFactor( 1 ); m.setRoughnessFactor( 0.14 ); },
			Golf4_int: m => { m.setBaseColorFactor( [ 0.04, 0.04, 0.045, 1 ] ); m.setRoughnessFactor( 0.85 ); },
			Golf4_ints: m => { m.setBaseColorFactor( [ 0.05, 0.05, 0.055, 1 ] ); m.setRoughnessFactor( 0.85 ); },
			Golf4_gray: m => { m.setBaseColorFactor( [ 0.09, 0.09, 0.1, 1 ] ); m.setRoughnessFactor( 0.7 ); },
			Golf4_eng: m => m.setBaseColorFactor( [ 0.05, 0.05, 0.055, 1 ] ),
			// the grilles, trim and mirror feet: 13 % grey read as light grey in the noon sun
			black: m => { m.setBaseColorFactor( [ 0.018, 0.018, 0.02, 1 ] ); m.setRoughnessFactor( 0.6 ); },
			chrome_exhaust: m => { m.setBaseColorFactor( [ 0.3, 0.3, 0.31, 1 ] ); m.setMetallicFactor( 1 ); m.setRoughnessFactor( 0.35 ); },
			hatch: m => { m.setBaseColorFactor( [ 0.06, 0.06, 0.065, 1 ] ); m.setRoughnessFactor( 0.8 ); } } },
	// ---- Estonian rally cars (Martin, 13 Dec 2026) ----
	// "Skoda Fabia RS WRC | www.vecarz.com" (CC BY 4.0; the body is the 2018 Fabia R5, the export about 10 % under scale
	// and its axles 15 cm closer than the real 2.62 m: `wheelbase` is what brings the body to its real 4.0 x 1.82 m).
	// raw/tr-fabia_rs-livery.glb is the download with its paint atlas repainted (scripts/models/livery/paint-fabia.py),
	// raw/tr-fabia_rs-prep.glb that with the arch tubs dark (fabia-prep.mjs).
	{ id: 'fabia', src: 'raw/tr-fabia_rs-prep.glb', bigTex: /^livery$/, wheelbase: 2.47, axle: [ 1.06, - 1.41 ], tris: 75000, err: 0.02, paint: [],
		rot: [ - 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, - 1, 0, 0, 0, 0, 1 ], // the file has its nose at -z
		wheelMat: /^(disc|imp_wheel|tread|vehicle_generic_black_plastic)$/,
		// the rims came white: his car runs black wheels
		matFix: { imp_wheel: m => m.setBaseColorFactor( [ 0.08, 0.08, 0.085, 1 ] ) },
		pbr: { paint: /^Fabia_r5_2018_external(_plain)?$/, tyre: /^tread$/, metal: /^disc$/ } },
	// "Hyundai i20 Wrc | www.vecarz.com" (CC BY 4.0; the i20 N Rally1). raw/tr-i20_wrc-livery.glb: paint atlas repainted
	// (scripts/models/livery/paint-i20.py). The four wheels are one mesh each (Object_57/59/61/63).
	{ id: 'i20', src: 'raw/tr-i20_wrc-livery.glb', wheelbase: 2.535, axle: [ 1.12, - 1.415 ], tris: 75000, err: 0.02, paint: [],
		wheel: n => /\/ Object_(57|59|61|63)\b/.test( n ),
		pbr: { paint: /external_car_paint/, tyre: /^$/, metal: /^CAR_METAL/ } },
	// ---- Marko Asmer's F1 car (Martin, 13 Dec 2026) ----
	// "2008 BMW Sauber F1.08" by Tyler_Dave (CC BY 4.0). Metres, Y up. The wheels are merged meshes cut at the 65k vertex
	// limit (tread, side, the rims 'material', discs, brake ducts): splitWheels cuts them by corner. raw/tr-f108-livery.glb
	// is the download with the sponsor marks off its three paint atlases (scripts/models/livery/paint-f108.py).
	// Wheelbase 3 130 mm, about 46 % of the weight on the front axle.
	{ id: 'f108', src: process.env.F108_RAW ? 'raw/tr-f108.glb' : 'raw/tr-f108-livery.glb', wheelbase: 3.13, axle: [ 1.72, - 1.41 ], tris: 75000, err: 0.02, paint: [],
		splitWheels: /^(tread|side|material|brake|BMW_BRAKES|calliper)$/,
		skinWheels: /^(material|tread|side)$/, renormalMat: /^(tread|side)$/,
		// Front wheels: the model has the 2008 car's wheel covers (a dish over the rim, open at the bottom: part of the rim
		// mesh, no spokes under it) and its calipers in the same meshes as the wheels, so they went round with them and no
		// spokes showed (Martin, 13 Dec 2026: "the front wheels look put on backwards, brake parts go round inside them").
		// Now the front wheels are the open rear wheels narrowed (frontFromRear), the front calipers go (one that stays on
		// the body would not steer with its wheel) and the rear calipers stay on the body.
		partDrop: ( m, c ) => /^(calliper|BMW_BRAKES)$/.test( m ) && c[ 2 ] > 0,
		frontFromRear: true, wheelClear: /./,
		partStay: ( m, c ) => /^(calliper|BMW_BRAKES)$/.test( m ) && c[ 2 ] <= 0,
		// the tyre pictures are almost black (they drew as flat silhouettes) and the sidewall's normal map carries the tyre
		// maker's lettering: plain dark rubber. The rims came all metal with a dark picture: black magnesium that takes light.
		matFix: { tread: m => { m.setBaseColorTexture( null ); m.setNormalTexture( null ); m.setOcclusionTexture( null ); m.setBaseColorFactor( [ 0.026, 0.026, 0.028, 1 ] ); },
			side: m => { m.setBaseColorTexture( null ); m.setNormalTexture( null ); m.setOcclusionTexture( null ); m.setBaseColorFactor( [ 0.03, 0.03, 0.032, 1 ] ); },
			material: m => { m.setMetallicRoughnessTexture( null ); m.setOcclusionTexture( null ); m.setMetallicFactor( 0.6 ); m.setRoughnessFactor( 0.42 ); } },
		pbr: { paint: /^(side_left|side_right|front_nose)$/, tyre: /^(tread|side)$/, metal: /^(Suspcar|material|mirror)$/ } },
	// ---- Tesla Roadster with the SpaceX package (Martin, 16 Dec 2026) ----
	// "Tesla Roadster (2028)." by morolucky (Sketchfab, CC BY), fetched with the Sketchfab MCP to Martin's
	// Downloads\tallinn-racing-cars\tesla-roadster-2028.glb -> raw/tr-roadster2028.glb: one textured mesh, wheels and all, about
	// a quarter of real size. raw/tr-roadster2028-prep.glb is that readied by roadster-prep.py (the model's rims, tyres made new,
	// the same radius front and rear, normals creased). Tesla has published no wheelbase: 2.85 m gives 4.55 x 1.91 m and 0.65 m tyres. The four cold-gas nozzles
	// are in the black tail panel. Its one atlas is the livery (silver): no repaint.
	{ id: 'roadster', src: 'raw/tr-roadster2028-prep.glb', wheelbase: 2.85, axle: [ 1.37, - 1.48 ], tris: 60000, err: 0.02, paint: [],
		wheelVol: ( n, m ) => m === 'tyre', skinWheels: /^(tyre|rim|tyre_inner)$/,
		pbr: { paint: /^Material\.001$/, tyre: /^tyre(_inner)?$/, metal: /^$/ } },
	// ---- Hyundai's electric N cars (Martin, 19 Dec 2026) ----
	// "2024 Hyundai Ioniq 5 N NPX1 Concept" by ddiaz-design (Sketchfab, CC BY-NC-SA 4.0 in the file; the page says it is based
	// on a CSR2 model), fetched with the Sketchfab MCP to Martin's Downloads\\tallinn-racing-cars\\ioniq5n-npx1.glb ->
	// raw/tr-ioniq5n.glb. The CSR2 layout of his R34: four wheel nodes (rim and tyre in one atlas), the wheels' carbon
	// rings (polySurface322..325) and the calipers as their own nodes. Wheelbase 3 000 mm, 275/35 R21 (0.363 m).
	{ id: 'ioniq5n', src: 'raw/tr-ioniq5n.glb', wheelbase: 3.0, axle: [ 1.54, - 1.46 ], tris: 90000, err: 0.02, paint: [ 'Col_Met' ], trueWheels: true,
		wheel: n => /^polySurface(1|108|215|32[1-5]) \//.test( n ), skinWheels: /Wheel1A|Carbon1/,
		// the seats and door cards came 50 % grey and read white at noon: the N bucket seats are black Alcantara
		matFix: { Int_Color_2: m => m.setBaseColorFactor( [ 0.06, 0.06, 0.065, 1 ] ) },
		pbr: { paint: /^$/, tyre: /^$/, metal: /Wheel1A|Calliper|Caliper|Grille|LightA/ } },
	// "2023 Hyundai N Vision 74 Concept" by outpiston (Sketchfab, CC BY-NC-SA 4.0 in the file; the same CSR2 layout). Martin's
	// first pick (nevskiy's "Hyundai N Vision 74") is not downloadable; of the four that are he chose this one. Fetched to
	// Downloads\\tallinn-racing-cars\\n-vision-74.glb -> raw/tr-nvision74.glb. Real metres, nose at +z, wheelbase 2 905 mm.
	// Staggered wheels (0.355 m front, 0.37 m rear): evenWheels makes the front ones the rear size (the physics has one radius).
	{ id: 'nvision74', src: 'raw/tr-nvision74.glb', wheelbase: 2.905, axle: [ 1.743, - 1.162 ], tris: 115000, err: 0.003, paint: [ 'Paint' ],
		wheelMat: /Wheel2A/, skinWheels: /Wheel2A/, evenWheels: true, trueWheels: true,
		lower: { mat: /Interior/, y0: 1.0, y1: 1.2, d: 0.02 },
		pbr: { paint: /^$/, tyre: /^$/, metal: /Wheel2A|Calliper|Grille|LightA/ } },
	// ---- the two towns' cars (Martin, 20 Dec 2026): ten Keila tokens open the Omega, ten Paldiski tokens the Saab ----
	// "Opel Omega A 1986-1998" by szymonpasterczyk734 (Sketchfab, CC BY 4.0), a kit with the Lotus Omega's parts in it:
	// omega-prep.mjs takes the plain 3000 out of it, colours it and makes four wheels of the one. Real metres, wheelbase 2 730 mm.
	{ id: 'omega', src: 'raw/tr-omega-prep.glb', wheelbase: 2.73, axle: [ 1.24, - 1.49 ], tris: 75000, err: 0.02, wheelVol: /^tire$/, skinWheels: /^rim$/, paint: [ 'carpaint' ] },
	// "Saab 900 T16S Aero" by stefanvanderweele (3D Warehouse, 2015): the three-door Turbo 16S with the Airflow kit and the whale tail,
	// the RBM car Martin linked (saab-heritage.fr, 20 Dec 2026). saab900-prep.py turns the Collada (inches, z up, nose towards -y)
	// into named materials, a cabin lining from SketchUp's back faces, and the RBM car's three-spoke Aero rims on 205/50 R16.
	// The lining is skin here: thinned like the shell it lies 6 mm under, so it never comes through the paint.
	{ id: 'saab900', src: 'raw/tr-saab900-prep.glb', wheelbase: 2.517, axle: [ 1.01, - 1.507 ], tris: 110000, err: 0.02, rot: [ 1, 0, 0, 0, 0, 0, - 1, 0, 0, 1, 0, 0, 0, 0, 0, 1 ],
		wheelVol: /^tire$/, wheelKeep: /^caliper$/, skinWheels: /^(rim|rimlip|rimbarrel|tire)$/, paint: [ 'carpaint' ], paintColor: [ 0.085, 0.088, 0.094 ], paintPBR: [ 0.45, 0.28 ],
		skin: /paint|body|glass|light|lamp|lens|reflector|signal|window|chrome|grill|badge|emblem|mirror|bumper|livery|external|exterior|coloured|plate|rim|wheel|lining|amber|redpanel|repeater/i },
	// ---- the secret car (Martin, 11 Dec 2026) ----
	// "Michael Keaton/1989/Batmobile" by WBUCAROLOPEZ (CC BY): a print model (STL in a GLB), one black material, real metres,
	// length along x with the nose at -x. raw/tr-batmobile89k-prep.glb is that file split by scripts/models/batmobile-prep.py:
	// the four tyres are their own nodes (material 'tyre'), the rest is the body ('paint'). Wheelbase 3.885 m as modelled,
	// about 52 % on the nose. rot turns the nose to +Z.
	{ id: 'batmobile', src: 'raw/tr-batmobile89k-prep.glb', wheelbase: 3.885, axle: [ 1.865, - 2.02 ], tris: 200000, err: 0.01, renormal: true, paint: [],
		rot: [ 0, 0, - 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1 ],
		wheelVol: ( n, m ) => m === 'tyre',
		pbr: { paint: /^paint$/, tyre: /^tyre$/, metal: /^$/ } },
	// ---- the second secret car (Martin, 23 Dec 2026): hidden in the car park under Vabaduse väljak ----
	// "GMC Vandura 1983 A-team van" (3ddd / 3dsky model 2893044, a free model; Martin's own file). An archviz model: one mesh,
	// 550 000 triangles, decimetres, nose at -x. vandura-prep.mjs names its 30 numbered materials, lays the model's own livery
	// picture on the body ('livery': kept at 2048), cuts the tyres off the cabin parts that share their material and thins the
	// file itself, part by part (`tris` here is only a ceiling: budget() must not touch it).
	// Wheelbase 125 in (the long G-15): that scale gives the real 2.02 m width.
	{ id: 'vandura', src: 'raw/tr-vandura-prep.glb', bigTex: /^livery$/, wheelbase: 3.175, axle: [ 1.43, - 1.745 ], tris: 220000, err: 0.03, paint: [],
		rot: [ 0, 0, - 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1 ],
		wheelVol: /^tire$/ },
	// ---- the daily streak's cars (src/streak.js, 26 Dec 2026) ----
	// "Lancia Stratos HF - Rally" by James Slater (his own model, CC BY 4.0). Centimetres, nose at -x, four materials. Its livery picture
	// goes through livery/clean-stratos.py first (every sponsor, crew and rally mark off; the colours, HF, Lancia and the number stay).
	{ id: 'stratos', src: 'raw/tr-stratos-clean.glb', bigTex: /^livery$/, wheelbase: 2.18, axle: [ 1.24, - 0.94 ], tris: 100000, err: 0.02, paint: [],
		rot: [ 0, 0, - 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1 ],
		wheelVol: /^tyre$/, skinWheels: /^(tyre|mechanical)$/ },
	// "BMW M3 E46" by MMC Works / Marcio Meireles (modelled by himself in Blender, CC BY 4.0): 847 000 triangles, no paint picture
	{ id: 'm3e46', src: 'raw/tr-m3e46-prep.glb', wheelbase: 2.731, axle: [ 1.37, - 1.361 ], tris: 110000, err: 0.02,
		wheelVol: /^tire-low$/, wheelKeep: /Calipers/, paint: [ 'Car_Paint_-_All_Colors' ], paintColor: [ 0.02, 0.12, 0.33 ], paintPBR: [ 0.45, 0.28 ],
		matFix: { 'glass-simple': m => m.setBaseColorFactor( [ 0.04, 0.05, 0.05, 0.42 ] ), 'Glass_ext-tinted': m => m.setBaseColorFactor( [ 0.04, 0.05, 0.05, 0.42 ] ) } },
	// "Mazda RX-7 FD" by Lexyc16 (made by himself in Blender, CC BY 4.0): untextured, low windows of black glass, four separate wheels
	{ id: 'rx7', src: 'raw/tr-rx7.glb', wheelbase: 2.425, axle: [ 1.2, - 1.225 ], tris: 60000, wheelMat: /^Material\.01[145]$/,
		paint: [ 'Material.007' ], paintColor: [ 0.62, 0.32, 0.01 ], paintPBR: [ 0.3, 0.3 ],
		// the tyres' picture was the maker's lettering (Bridgestone Potenza): plain rubber; flat white rims: silver alloys
		matFix: { 'Material.011': m => { m.setBaseColorTexture( null ); m.setBaseColorFactor( [ 0.022, 0.022, 0.024, 1 ] ); m.setMetallicFactor( 0 ); m.setRoughnessFactor( 0.9 ); }, 'Material.014': m => { m.setBaseColorFactor( [ 0.58, 0.59, 0.61, 1 ] ); m.setMetallicFactor( 0.85 ); m.setRoughnessFactor( 0.35 ); } } },
	// "Land Rover Defender 90 Lowpoly" by kekomag (CC BY 4.0, made in Blender; the file's names are Blender's own). Dropped: the plate's lettering (31 000 triangles),
	// the bonnet's (12 800), both axle tubes and the prop shaft (Cylinder.007 / .008: they stayed with the body while the wheels moved; car.js draws axles that move)
	{ id: 'defender', src: 'raw/tr-def-keko.glb', wheelbase: 2.36, axle: [ 1.13, - 1.23 ], tris: 62000, err: 0.02,
		drop: /Object_(22|24|64|82)\b/, wheel: n => /Object_(66|67|68|70|71|72|74|75|76|78|79|80)\b/.test( n ), skinWheels: /^Material\.001$/, paint: [ 'Material.002' ], paintColor: [ 0.03, 0.09, 0.05 ], paintPBR: [ 0.1, 0.45 ],
		matFix: { GLASS: m => m.setBaseColorFactor( [ 0.04, 0.05, 0.05, 0.42 ] ), rubber: m => { m.setBaseColorFactor( [ 0.022, 0.022, 0.024, 1 ] ); m.setRoughnessFactor( 0.9 ); }, 'Material.003': m => { m.setBaseColorFactor( [ 0.7, 0.69, 0.64, 1 ] ); m.setMetallicFactor( 0 ); m.setRoughnessFactor( 0.5 ); }, 'Material.001': m => { m.setBaseColorFactor( [ 0.62, 0.62, 0.6, 1 ] ); m.setMetallicFactor( 0.3 ); m.setRoughnessFactor( 0.5 ); } } },
	// "Race Car 01" by toddeppe (a GT3 car of no make, CC BY 4.0): the lettering goes first (livery/clean-lmgt3.py). Metres, nose at +z
	{ id: 'lmgt3', src: 'raw/tr-lmgt3-clean.glb', bigTex: /^BODY$/, wheelbase: 2.525, axle: [ 1.32, - 1.205 ], tris: 170000, thin: { BODY: 50000, CHASSIS: 16000, INTERIOR: 24000, GLASS: 14000, WHEEL: 32000 }, sloppy: /INTERIOR|CHASSIS/, err: 0.02, paint: [],
		wheel: n => /Tire_|Wheel_/.test( n ) && ! /Caliper/.test( n ) },
	// "Ford GT40 MK II" by JEROLDINA (his own high-poly model, CC BY 4.0): 3.15 million triangles, nose at -x
	{ id: 'gt40', src: 'raw/tr-gt40.glb', bigTex: /^Sketch-BODY$/, wheelbase: 2.413, axle: [ 1.3, - 1.113 ], tris: 200000,
		thin: { 'Sketch-BODY': 80000, 'Sketch-INTERIOR': 18000, 'Sketch_-_ENGINE': 14000, 'Sketch-GLASS': 4000, 'Sketch-LIGHTS': 4000, 'Sketch-LIGHTSNOopacity': 4000, 'Sketch-REDLIGHTS': 3000, 'Sketch-WHEELS': 60000 }, sloppy: /ENGINE|INTERIOR|LIGHTS/,
		matFix: { 'Sketch-GLASS': m => { m.setBaseColorTexture( null ); m.setBaseColorFactor( [ 0.04, 0.05, 0.05, 0.42 ] ); } }, err: 0.02, paint: [],
		rot: [ 0, 0, - 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1 ], splitWheels: ( n, m ) => m === 'Sketch-WHEELS' },
	// "Le Mans Race Car" by Naudaff3D (his own design after the prototypes of the 80s, CC BY 4.0): no pictures, nose at +x
	{ id: 'groupc', src: 'raw/tr-lemans.glb', wheelbase: 2.7, axle: [ 1.45, - 1.25 ], tris: 200000, thin: { Tyre: 24000, Rims: 36000, Main_Color: 40000, Black: 20000 },
		rot: [ 0, 0, 1, 0, 0, 1, 0, 0, - 1, 0, 0, 0, 0, 0, 0, 1 ], splitWheels: /^(Tyre|Rims)$/,
		paint: [ 'Main_Color' ], paintColor: [ 0.5, 0.05, 0.01 ], paintPBR: [ 0.3, 0.28 ] },
];
const ONLY = process.env.CARS ? process.env.CARS.split( ',' ) : null;

const meta = {};
mkdirSync( 'out', { recursive: true } );

for ( const C of CARS ) {

	if ( ONLY && ! ONLY.includes( C.id ) ) continue;
	const doc = await io.read( C.src );
	const root = doc.getRoot();
	const scene = root.listScenes()[ 0 ];

	// bake every transform into the geometry (clone meshes that are shared by several nodes first)
	const used = new Map();
	for ( const n of root.listNodes() ) {

		const m = n.getMesh(); if ( ! m ) continue;
		if ( used.has( m ) ) n.setMesh( m.clone() ); else used.set( m, n );

	}

	// name of each mesh node, including the parent name for the FBX/Collada style exports
	const parentName = new Map();
	const nameOf = n => n.getName() + ' ' + ( n.getMesh()?.getName() || '' );
	for ( const p of root.listNodes() ) for ( const c of p.listChildren() ) parentName.set( c, p.getName() );

	// bake world transforms into the meshes and hang every mesh node directly under the scene
	const meshNodes0 = root.listNodes().filter( n => n.getMesh() );
	// C.rot: a 4x4 (column-major) turned in front of every world matrix, for exports that are not Y-up / +Z forward
	const worlds = meshNodes0.map( n => C.rot ? mat( C.rot ).map( ( _, i ) => { const a = C.rot, b = n.getWorldMatrix(), c = i >> 2, r = i & 3; let v = 0; for ( let k = 0; k < 4; k ++ ) v += a[ k * 4 + r ] * b[ c * 4 + k ]; return v; } ) : n.getWorldMatrix() );
	meshNodes0.forEach( ( n, i ) => {

		transformMesh( n.getMesh(), worlds[ i ] );
		// a mirrored part (negative scale: the right-hand tyres of the RS2) comes out of the bake inside out: the outer faces
		// were culled and the pale rim barrel showed where the tyre should be. Turn its triangles round.
		const W = worlds[ i ], det = W[ 0 ] * ( W[ 5 ] * W[ 10 ] - W[ 6 ] * W[ 9 ] ) - W[ 4 ] * ( W[ 1 ] * W[ 10 ] - W[ 2 ] * W[ 9 ] ) + W[ 8 ] * ( W[ 1 ] * W[ 6 ] - W[ 2 ] * W[ 5 ] );
		if ( det < 0 ) for ( const p of n.getMesh().listPrimitives() ) {

			if ( p.getMode() !== 4 ) continue;
			const src = p.getIndices(), idx = src ? Uint32Array.from( src.getArray() ) : Uint32Array.from( { length: p.getAttribute( 'POSITION' ).getCount() }, ( _, k ) => k );
			for ( let t = 0; t + 2 < idx.length; t += 3 ) { const a = idx[ t + 1 ]; idx[ t + 1 ] = idx[ t + 2 ]; idx[ t + 2 ] = a; }
			p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( idx ) );

		}
		const p = n.getParentNode(); if ( p ) p.removeChild( n );
		n.setMatrix( [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ] );
		scene.addChild( n );

	} );
	await doc.transform( weld() );
	if ( C.dedupTris ) dedupTris( doc, root );

	// merged wheels (one mesh holds all four): cut each into four corner meshes by the side and end of every triangle
	if ( C.splitWheels ) for ( const n of root.listNodes().filter( n => n.getMesh() ) ) {

		const mat = n.getMesh().listPrimitives()[ 0 ].getMaterial()?.getName() || '';
		if ( typeof C.splitWheels === 'function' ? ! C.splitWheels( nameOf( n ), mat ) : ! C.splitWheels.test( mat ) ) continue;
		const b = getBounds( n ), xm = ( b.min[ 0 ] + b.max[ 0 ] ) / 2, zm = ( b.min[ 2 ] + b.max[ 2 ] ) / 2;
		for ( let k = 0; k < 4; k ++ ) {

			const m = doc.createMesh( 'wsplit' ), keep0 = [];
			for ( const p of n.getMesh().listPrimitives() ) {

				const q = p.clone(), pos = p.getAttribute( 'POSITION' ), idx = p.getIndices().getArray(), keep = [], v = [];
				for ( let t = 0; t < idx.length; t += 3 ) {

					let x = 0, z = 0;
					for ( let j = 0; j < 3; j ++ ) { pos.getElement( idx[ t + j ], v ); x += v[ 0 ]; z += v[ 2 ]; }
					const c = ( z / 3 > zm ? 0 : 2 ) + ( x / 3 > xm ? 0 : 1 );
					if ( c === k ) keep.push( idx[ t ], idx[ t + 1 ], idx[ t + 2 ] );

				}

				q.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( keep ) ) );
				m.addPrimitive( q ); keep0.push( keep.length );

			}

			if ( ! keep0.some( x => x > 0 ) ) { m.dispose(); continue; } // nothing of this mesh at that corner
			for ( const q of m.listPrimitives() ) if ( ! q.getIndices().getCount() ) { m.removePrimitive( q ); q.dispose(); }
			const tn = doc.createNode( 'wheelpart_' + k ).setMesh( m ); scene.addChild( tn );

		}

		n.dispose();

	}

	// C.wheelVol (material regex of the tyres): the four tyres give four cylinders; every triangle of any mesh that lies
	// wholly inside one (rim, spokes, disc, nuts) becomes part of that wheel. C.wheelKeep (material regex) stays on the
	// body (calipers do not turn). Works whatever the export calls its wheel parts, merged or not.
	if ( C.wheelVol ) {

		const v = [], tri = [];
		const nodes = root.listNodes().filter( n => n.getMesh() );
		for ( const n of nodes ) for ( const p of n.getMesh().listPrimitives() ) {

			const wm = p.getMaterial()?.getName() || '';
			if ( ! ( typeof C.wheelVol === 'function' ? C.wheelVol( nameOf( n ), wm ) : C.wheelVol.test( wm ) ) || ! p.getIndices() ) continue;
			const pos = p.getAttribute( 'POSITION' ), idx = p.getIndices().getArray();
			for ( let t = 0; t < idx.length; t += 3 ) { const c = [ 0, 0, 0 ]; for ( let j = 0; j < 3; j ++ ) { pos.getElement( idx[ t + j ], v ); for ( let k = 0; k < 3; k ++ ) c[ k ] += v[ k ] / 3; } tri.push( c ); }

		}

		const xs = tri.map( c => c[ 0 ] ), zs = tri.map( c => c[ 2 ] );
		// a loop, not Math.min( ...xs ): the print model's tyres are 230 000 triangles, past the call stack's argument limit
		const mm = a => a.reduce( ( r, x ) => [ Math.min( r[ 0 ], x ), Math.max( r[ 1 ], x ) ], [ Infinity, - Infinity ] ), [ x0, x1 ] = mm( xs ), [ z0, z1 ] = mm( zs );
		const xm = ( x0 + x1 ) / 2, zm = ( z0 + z1 ) / 2;
		const corner = c => ( c[ 2 ] > zm ? 0 : 2 ) + ( c[ 0 ] > xm ? 0 : 1 );
		const cyl = [ 0, 1, 2, 3 ].map( () => ( { mn: [ 1e9, 1e9, 1e9 ], mx: [ - 1e9, - 1e9, - 1e9 ] } ) );
		for ( const c of tri ) { const b = cyl[ corner( c ) ]; for ( let k = 0; k < 3; k ++ ) { b.mn[ k ] = Math.min( b.mn[ k ], c[ k ] ); b.mx[ k ] = Math.max( b.mx[ k ], c[ k ] ); } }
		for ( const b of cyl ) { b.c = b.mn.map( ( x, k ) => ( x + b.mx[ k ] ) / 2 ); b.R = Math.max( b.mx[ 1 ] - b.mn[ 1 ], b.mx[ 2 ] - b.mn[ 2 ] ) / 2 * 1.04; const pad = b.R * 0.04; b.x0 = b.mn[ 0 ] - pad; b.x1 = b.mx[ 0 ] + pad; }
		const inside = ( b, p ) => p[ 0 ] >= b.x0 && p[ 0 ] <= b.x1 && Math.hypot( p[ 1 ] - b.c[ 1 ], p[ 2 ] - b.c[ 2 ] ) <= b.R;
		const parts = [ 0, 1, 2, 3 ].map( k => doc.createMesh( 'wvol' + k ) );
		for ( const n of nodes ) for ( const p of n.getMesh().listPrimitives() ) {

			if ( ! p.getIndices() ) continue;
			const mname = p.getMaterial()?.getName() || '';
			if ( C.wheelKeep && C.wheelKeep.test( mname ) ) continue;
			const pos = p.getAttribute( 'POSITION' ), idx = p.getIndices().getArray(), stay = [], go = [ [], [], [], [] ];
			for ( let t = 0; t < idx.length; t += 3 ) {

				let k = - 1;
				const P = [ 0, 1, 2 ].map( j => pos.getElement( idx[ t + j ], [] ) );
				for ( let w = 0; w < 4 && k < 0; w ++ ) if ( P.every( q => inside( cyl[ w ], q ) ) ) k = w;
				( k < 0 ? stay : go[ k ] ).push( idx[ t ], idx[ t + 1 ], idx[ t + 2 ] );

			}

			if ( stay.length === idx.length ) continue;
			go.forEach( ( g, k ) => { if ( g.length ) { const q = p.clone(); q.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( g ) ) ); parts[ k ].addPrimitive( q ); } } );
			if ( stay.length ) p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( stay ) ) ); else { n.getMesh().removePrimitive( p ); p.dispose(); }

		}

		parts.forEach( ( m, k ) => { if ( m.listPrimitives().length ) scene.addChild( doc.createNode( 'wheelpart_' + k ).setMesh( m ) ); else m.dispose(); } );
		for ( const n of nodes ) if ( ! n.getMesh().listPrimitives().length ) n.dispose();

	}

	const meshNodes = root.listNodes().filter( n => n.getMesh() );
	const label = n => ( parentName.get( n ) || '' ) + ' / ' + nameOf( n );
	const bounds = n => getBounds( n );
	const centre = b => b.min.map( ( v, i ) => ( v + b.max[ i ] ) / 2 );
	const size = b => b.max.map( ( v, i ) => v - b.min[ i ] );

	const drop = [], wheelParts = [], body = [];
	for ( const n of meshNodes ) {

		const l = label( n );
		const tc = n.getMesh().listPrimitives().reduce( ( a, p ) => a + ( p.getIndices() ? p.getIndices().getCount() : 0 ) / 3, 0 );
		const nc = centre( bounds( n ) );
		if ( C.bmw && tc > 30000 && Math.abs( nc[ 0 ] ) > 0.9 ) { ( nc[ 2 ] > 2 ? drop : wheelParts ).push( n ); if ( nc[ 2 ] > 2 ) ( C._fw = C._fw || [] ).push( nc[ 2 ] ); continue; }
		if ( C.bmw && /rubber/.test( n.getMesh().listPrimitives()[ 0 ].getMaterial()?.getName() || '' ) && Math.abs( nc[ 0 ] ) < 0.3 ) {

			// all four tyres are one mesh: keep the two rear ones, split by side, as wheel parts
			for ( const side of [ 1, - 1 ] ) {

				const m = doc.createMesh( 'tyre' );
				for ( const p of n.getMesh().listPrimitives() ) {

					const q = p.clone(), pos = p.getAttribute( 'POSITION' ), idx = p.getIndices().getArray(), keep = [], v = [];
					for ( let t = 0; t < idx.length; t += 3 ) {

						let x = 0, z = 0;
						for ( let k = 0; k < 3; k ++ ) { pos.getElement( idx[ t + k ], v ); x += v[ 0 ]; z += v[ 2 ]; }
						if ( Math.sign( x ) === side && z / 3 < nc[ 2 ] ) keep.push( idx[ t ], idx[ t + 1 ], idx[ t + 2 ] );

					}

					q.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( keep ) ) );
					m.addPrimitive( q );

				}

				const tn = doc.createNode( 'tyre' ).setMesh( m ); scene.addChild( tn ); wheelParts.push( tn );

			}

			drop.push( n ); continue;

		}

		if ( C.bmw && /brake_disc/.test( n.getMesh().listPrimitives()[ 0 ].getMaterial()?.getName() || '' ) && Math.abs( nc[ 0 ] ) < 0.3 ) { drop.push( n ); continue; }
		const mname = n.getMesh().listPrimitives()[ 0 ].getMaterial()?.getName() || '';
		// C.partDrop / C.partStay ( material, centre in the file's own frame ): a part that goes altogether / that stays on the
		// body though it lies in a wheel (the F1 car: the front wheel covers go, the rear calipers do not turn with the wheels)
		if ( C.partDrop && C.partDrop( mname, nc ) ) drop.push( n );
		else if ( C.partStay && C.partStay( mname, nc ) ) body.push( n );
		else if ( C.drop && ( typeof C.drop === 'function' ? C.drop( l ) : C.drop.test( l ) ) || C.dropMat && C.dropMat.test( mname ) ) drop.push( n );
		else if ( C.wheel && C.wheel( l, mname ) || C.wheelMat && C.wheelMat.test( mname ) || /wheelpart_/.test( l ) ) wheelParts.push( n );
		else body.push( n );

	}

	// ---- wheels: one source per side, centred, axle along X ----
	// each wheel entry: { prims: [mesh], c: [x,y,z] (centre in model units), side: +1 left / -1 right, front }
	let wheels = [];
	if ( C.volvo ) {

		// the model has one rim (Volvo850R_wheel_17x8, at the origin) and a complete spare wheel lying on the roof rack.
		// Rim from the first, tyre from the spare (rotated upright).
		const rim = body.filter( n => /wheel_17x8/i.test( label( n ) ) );
		const all = root.listNodes().filter( n => n.getMesh() );
		const tyre = all.find( n => /rufrack/i.test( label( n ) ) && /tire/i.test( n.getMesh().listPrimitives()[ 0 ].getMaterial()?.getName() || '' ) );
		for ( const r of rim ) body.splice( body.indexOf( r ), 1 );
		// rim centre, then the spare tyre rotated from axis Y to axis X (about Z) and moved onto it
		const rb = rim.map( r => getBounds( r ) ).reduce( ( a, b ) => ( { min: a.min.map( ( v, k ) => Math.min( v, b.min[ k ] ) ), max: a.max.map( ( v, k ) => Math.max( v, b.max[ k ] ) ) } ) );
		const rc = centre( rb );
		const tyreMesh = tyre.getMesh().clone();
		transformMesh( tyreMesh, [ 0, - 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ] );
		fixTranslate( tyreMesh, rc );
		drop.push( tyre );
		const src = { prims: [ ...rim.map( r => r.getMesh() ), tyreMesh ], c: rc };
		const tyreR = Math.max( ...size( getBoundsMesh( tyreMesh ) ).slice( 1 ) ) / 2;
		C._tyreR = tyreR;
		// arches: front fender centre gives the front axle; real wheelbase gives the rear one
		const fender = body.find( n => /fender_L/i.test( label( n ) ) );
		const fz = centre( bounds( fender ) )[ 2 ];
		const wy = tyreR; // this export stands on y = 0
		const tr = 0.735; // half track (m)
		wheels = [ [ 1, true ], [ - 1, true ], [ 1, false ], [ - 1, false ] ].map( ( [ side, front ] ) => ( {
			src, side, front, at: [ side * tr, wy, front ? fz : fz - C.wheelbase ] } ) );
		C._modelWB = C.wheelbase; // already metres

	} else {

		// group the wheel parts by corner
		const parts = wheelParts.map( n => ( { n, c: centre( bounds( n ) ) } ) );
		const xs = parts.map( p => p.c[ 0 ] ), zs = parts.map( p => p.c[ 2 ] );
		const zMid = ( Math.min( ...zs ) + Math.max( ...zs ) ) / 2, xMid = ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2;
		const corner = p => ( ! C.bmw && p.c[ 2 ] > zMid ? 0 : 2 ) + ( p.c[ 0 ] > xMid ? 0 : 1 );
		const groups = [ [], [], [], [] ];
		for ( const p of parts ) groups[ corner( p ) ].push( p );
		if ( C.bmw ) {

			// only the straight rear wheels are kept; the front axle sits where the (steered) front wheels were
			const fzz = C._fw.reduce( ( a, b ) => a + b, 0 ) / C._fw.length;
			groups[ 0 ] = groups[ 2 ]; groups[ 1 ] = groups[ 3 ];
			C._frontZ = fzz;

		}

		wheels = groups.map( ( g, i ) => {

			const b = g.map( p => bounds( p.n ) ).reduce( ( a, b ) => ( { min: a.min.map( ( v, k ) => Math.min( v, b.min[ k ] ) ), max: a.max.map( ( v, k ) => Math.max( v, b.max[ k ] ) ) } ) );
			const c = centre( b );
			const at = [ ...c ];
			if ( C.bmw && i < 2 ) at[ 2 ] = C._frontZ;
			return { src: { prims: g.map( p => p.n.getMesh() ), c }, side: i % 2 ? - 1 : 1, front: i < 2, at, R: size( b )[ 1 ] / 2 };

		} );
		C._modelWB = ( wheels[ 0 ].at[ 2 ] + wheels[ 1 ].at[ 2 ] ) / 2 - ( wheels[ 2 ].at[ 2 ] + wheels[ 3 ].at[ 2 ] ) / 2;
		C._tyreR = wheels[ 2 ].R;
		// C.frontFromRear: the front wheels are the rear ones of the same side, narrowed to the front tyres' width (the F1 car's
		// front rims are modelled as closed wheel covers with no spokes under them; its rear rims are open nine-spoke wheels)
		if ( C.frontFromRear ) for ( const i of [ 0, 1 ] ) {

			const wd = g => { const b = g.map( p => bounds( p.n ) ); return Math.max( ...b.map( q => q.max[ 0 ] ) ) - Math.min( ...b.map( q => q.min[ 0 ] ) ); };
			for ( const p of groups[ i ] ) drop.push( p.n );
			wheels[ i ].src = wheels[ i + 2 ].src; wheels[ i ].sx = wd( groups[ i ] ) / wd( groups[ i + 2 ] );
			// C.wheelClear (material regex): body triangles wholly inside a front wheel go (the static wheel cover and the
			// upright's caliper sit in the suspension's mesh; a cover that stays on the body would not steer with its wheel)
			if ( C.wheelClear ) {

				const bs = groups[ i ].map( p => bounds( p.n ) ), mn = [ 0, 1, 2 ].map( k => Math.min( ...bs.map( q => q.min[ k ] ) ) ), mx = [ 0, 1, 2 ].map( k => Math.max( ...bs.map( q => q.max[ k ] ) ) );
				const cy = ( mn[ 1 ] + mx[ 1 ] ) / 2, cz = ( mn[ 2 ] + mx[ 2 ] ) / 2, RR = ( mx[ 1 ] - mn[ 1 ] ) / 2 * 0.97;
				const inside = q => q[ 0 ] >= mn[ 0 ] - 0.02 && q[ 0 ] <= mx[ 0 ] + 0.02 && Math.hypot( q[ 1 ] - cy, q[ 2 ] - cz ) <= RR;
				let gone = 0;
				for ( const n of body ) for ( const pr of n.getMesh().listPrimitives() ) {

					if ( ! C.wheelClear.test( pr.getMaterial()?.getName() || '' ) || ! pr.getIndices() ) continue;
					const pos = pr.getAttribute( 'POSITION' ), idx = pr.getIndices().getArray(), keep = [];
					for ( let t = 0; t < idx.length; t += 3 ) { if ( [ 0, 1, 2 ].every( j => inside( pos.getElement( idx[ t + j ], [] ) ) ) ) gone ++; else keep.push( idx[ t ], idx[ t + 1 ], idx[ t + 2 ] ); }
					if ( keep.length < idx.length ) pr.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( keep ) ) );

				}
				console.log( 'wheelClear: front wheel', i, 'took', gone, 'triangles off the body' );

			}

		}

	}

	// ---- global transform: scale to the real wheelbase, front axle to axle[0], wheel centres to y = tyre radius ----
	const s = C.wheelbase / C._modelWB;
	const R = C._tyreR * s;
	const fzModel = ( wheels[ 0 ].at[ 2 ] + wheels[ 1 ].at[ 2 ] ) / 2;
	const yModel = wheels.reduce( ( a, w ) => a + w.at[ 1 ], 0 ) / 4;
	const xModel = wheels.reduce( ( a, w ) => a + w.at[ 0 ], 0 ) / 4;
	const T = [ - xModel * s, R - yModel * s, C.axle[ 0 ] - fzModel * s ];
	const G = mat( [ s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, T[ 0 ], T[ 1 ], T[ 2 ], 1 ] );

	// measuring aid: MEASURE=regex prints the bounds of matching parts (label or material) in the game's body frame
	if ( process.env.MEASURE ) {

		const re = new RegExp( process.env.MEASURE, 'i' );
		for ( const n of body ) {

			const mn = n.getMesh().listPrimitives().map( p => p.getMaterial()?.getName() ).join( ',' );
			if ( ! re.test( label( n ) + ' ' + mn ) ) continue;
			const b = bounds( n ), f = ( v, k ) => ( v * s + T[ k ] ).toFixed( 3 );
			if ( process.env.TIPS ) {

				// rear-most vertices (the tailpipe ends), grouped by x in 4 cm bins: centre x and y of each group
				const pts = [];
				for ( const p of n.getMesh().listPrimitives() ) { const a = p.getAttribute( 'POSITION' ), v = []; for ( let i = 0; i < a.getCount(); i ++ ) { a.getElement( i, v ); pts.push( [ v[ 0 ] * s + T[ 0 ], v[ 1 ] * s + T[ 1 ], v[ 2 ] * s + T[ 2 ] ] ); } }
				const zmin = Math.min( ...pts.map( q => q[ 2 ] ) ), tip = pts.filter( q => q[ 2 ] < zmin + 0.04 ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
				const groups = []; for ( const q of tip ) { const g = groups[ groups.length - 1 ]; if ( g && q[ 0 ] - g[ g.length - 1 ][ 0 ] < ( +process.env.TIPS || 0.04 ) ) g.push( q ); else groups.push( [ q ] ); }
				console.log( 'TIPS', groups.map( g => { const xs = g.map( q => q[ 0 ] ), ys = g.map( q => q[ 1 ] ); return `x ${( ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2 ).toFixed( 3 )} y ${( ( Math.min( ...ys ) + Math.max( ...ys ) ) / 2 ).toFixed( 3 )} d ${( Math.max( ...ys ) - Math.min( ...ys ) ).toFixed( 3 )}`; } ).join( ' | ' ) );

			}

			console.log( 'M', label( n ), mn, 'x', f( b.min[ 0 ], 0 ), f( b.max[ 0 ], 0 ), 'y', f( b.min[ 1 ], 1 ), f( b.max[ 1 ], 1 ), 'z', f( b.min[ 2 ], 2 ), f( b.max[ 2 ], 2 ) );

		}

	}

	// ---- output document ----
	// strays below the ground (the Volvo export keeps a spare rim prototype at the origin)
	for ( const n of body.slice() ) if ( getBounds( n ).min[ 1 ] < - 0.08 && C.volvo ) { body.splice( body.indexOf( n ), 1 ); drop.push( n ); }
	// C.lower { mat, y0, y1, d }: cabin parts sink by up to d (model units) from height y0 to y1 and above. A headliner that lies
	// in the roof skin's own plane came through the paint as dark flecks once either was thinned (the N Vision 74).
	if ( C.lower ) { const done = new Set(), L = C.lower; for ( const n of body ) for ( const p of n.getMesh().listPrimitives() ) {

		const pos = p.getAttribute( 'POSITION' ); if ( ! L.mat.test( p.getMaterial()?.getName() || '' ) || done.has( pos ) ) continue;
		done.add( pos ); const v = [];
		for ( let i = 0; i < pos.getCount(); i ++ ) { pos.getElement( i, v ); const k = Math.min( 1, Math.max( 0, ( v[ 1 ] - L.y0 ) / ( L.y1 - L.y0 ) ) ); if ( k > 0 ) { v[ 1 ] -= L.d * k; pos.setElement( i, v ); } }

	} }
	for ( const n of drop ) n.dispose();
	const bodyMesh = doc.createMesh( 'body' );
	for ( const n of body ) {

		const src = n.getMesh();
		for ( const p of src.listPrimitives() ) { src.removePrimitive( p ); bodyMesh.addPrimitive( p ); }
		n.dispose();

	}

	transformMesh( bodyMesh, G );
	const outScene = doc.createScene( 'car' );
	const bodyNode = doc.createNode( 'body' ).setMesh( bodyMesh );
	outScene.addChild( bodyNode );

	// wheels: geometry in wheel space (centre at origin); right side = left wheel turned 180 deg about Y when the
	// model only has one side; per-corner sources keep their own geometry
	const made = new Map();
	wheels.forEach( ( w, i ) => {

		let key = w.src.prims[ 0 ];
		let m;
		if ( C.volvo && w.side < 0 && made.has( 'L' ) ) {

			m = made.get( 'L' ).clone();
			transformMesh( m, mat( [ - 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, - 1, 0, 0, 0, 0, 1 ] ) );

		} else if ( made.has( key ) ) m = made.get( key ).clone();
		else {

			m = doc.createMesh( 'wheel' );
			for ( const src of w.src.prims ) for ( const p of src.listPrimitives() ) {

				if ( C.volvo ) m.addPrimitive( p.clone() );
				else { src.removePrimitive( p ); m.addPrimitive( p ); }

			}

			const c = w.src.c;
			transformMesh( m, mat( [ s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, - c[ 0 ] * s, - c[ 1 ] * s, - c[ 2 ] * s, 1 ] ) );
			made.set( key, m );
			if ( C.volvo ) made.set( 'L', m );

		}

		if ( w.sx ) { m = m.clone(); transformMesh( m, mat( [ w.sx, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ] ) ); }
		// C.trueWheels: the source has its camber modelled into the wheels, which then wobble as they turn (true-wheels.mjs)
		if ( C.trueWheels ) { m = m.clone(); for ( const p of m.listPrimitives() ) { m.removePrimitive( p ); const q = p.clone(); for ( const sem of q.listSemantics() ) q.setAttribute( sem, q.getAttribute( sem ).clone() ); m.addPrimitive( q ); } trueMesh( m ); }
		// C.evenWheels: staggered wheels, the front ones scaled to the rear radius (the physics and the arches use one radius)
		if ( C.evenWheels && i < 2 ) { const k = wheels[ 2 ].R / w.R; m = m.clone(); transformMesh( m, mat( [ k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1 ] ) ); }
		const node = doc.createNode( 'wheel_' + i ).setMesh( m );
		node.setTranslation( [ w.at[ 0 ] * s + T[ 0 ], R, w.at[ 2 ] * s + T[ 2 ] ] );
		outScene.addChild( node );

	} );

	for ( const sc of root.listScenes() ) if ( sc !== outScene ) sc.dispose();
	root.setDefaultScene( outScene );

	// ---- materials ----
	for ( const m of root.listMaterials() ) {

		const n = m.getName();
		// transmission needs an extra render pass in three.js: plain tinted glass is enough here
		const tr = m.getExtension( 'KHR_materials_transmission' );
		// A lamp lens (red or amber glass) keeps its colour and is nearly opaque, like the coloured plastic it is: it used to
		// come out as the same grey tint as the windows, so tail lamps and indicators looked like empty grey glass.
		const c0 = m.getBaseColorFactor(), lens = c0[ 0 ] > 0.25 && c0[ 0 ] > c0[ 1 ] * 1.5 && c0[ 0 ] > c0[ 2 ] * 2.5 && ! m.getBaseColorTexture();
		if ( tr ) {

			m.setExtension( 'KHR_materials_transmission', null ); m.setAlphaMode( 'BLEND' );
			if ( lens ) { const k = 0.85 / Math.max( c0[ 0 ], 0.5 ); m.setBaseColorFactor( [ Math.min( 0.85, c0[ 0 ] * k ), c0[ 1 ] * k * 0.8, c0[ 2 ] * k * 0.5, 0.9 ] ); m.setRoughnessFactor( 0.15 ); m.setMetallicFactor( 0 ); }
			else { m.setBaseColorFactor( [ c0[ 0 ] * 0.15, c0[ 0 ] * 0.17, c0[ 0 ] * 0.2, 0.45 ] ); m.setRoughnessFactor( 0.05 ); m.setMetallicFactor( 0.3 ); }

		} else if ( lens && m.getAlphaMode() === 'BLEND' && c0[ 3 ] < 0.7 ) { m.setBaseColorFactor( [ c0[ 0 ], c0[ 1 ] * 0.8, c0[ 2 ] * 0.5, 0.9 ] ); m.setRoughnessFactor( 0.15 ); }
		if ( C.volvo ) volvoMaterial( m, C.paint.includes( n ) ? 'paint' : n );
		if ( C.matFix && C.matFix[ n ] ) C.matFix[ n ]( m );
		// Sketchfab exports these cars nearly all metal (metalness ~1): under the game's sky reflection the panels went
		// black. Only real metal stays metal; paint is a clear-coated dielectric, tyres are rubber, glass a little mirror.
		if ( C.pbr ) {

			if ( C.pbr.tyre.test( n ) ) { m.setMetallicFactor( 0 ); m.setRoughnessFactor( 0.9 ); }
			else if ( C.pbr.paint.test( n ) ) { m.setMetallicFactor( 0.25 ); m.setRoughnessFactor( 0.32 ); }
			else if ( /glass|window|light|lamp|shell|hl_inside|transparent|orange/i.test( n ) ) m.setMetallicFactor( Math.min( m.getMetallicFactor(), 0.35 ) );
			else if ( ! C.pbr.metal.test( n ) ) m.setMetallicFactor( Math.min( m.getMetallicFactor(), 0.1 ) );

		}
		if ( C.paint.includes( n ) ) {

			if ( C.paintMask === n ) await paintMask( m );
			if ( C.paintKey ) await paintKey( m );
			if ( C.paintColor ) m.setBaseColorFactor( [ ...C.paintColor, 1 ] );
			if ( C.paintPBR ) { m.setMetallicFactor( C.paintPBR[ 0 ] ); m.setRoughnessFactor( C.paintPBR[ 1 ] ); }
			else if ( C.paintMask ) { m.setMetallicFactor( 0.2 ); m.setRoughnessFactor( 0.35 ); m.setMetallicRoughnessTexture( null ); }
			m.setName( C.paintMask || C.paintKey ? 'paint_tint' : 'paint' );

		}

	}

	await doc.transform(
		prune(), dedup(), join( { keepNamed: true } ), weld(),
		simplify( { simplifier: MeshoptSimplifier, ratio: 1, error: 0.0004 } ),
	);
	// C.thin { material: triangles }: a high-poly source thinned part by part, each material to its own share, before the budget sees it
	if ( C.thin ) for ( const [ name, want ] of Object.entries( C.thin ) ) {

		const l = root.listMeshes().flatMap( m => m.listPrimitives() ).filter( p => p.getIndices() && p.getMaterial()?.getName() === name ), all = l.reduce( ( a, p ) => a + p.getIndices().getCount() / 3, 0 );
		if ( all <= want ) continue;
		let got = 0;
		for ( const p of l ) {

			const idx = new Uint32Array( p.getIndices().getArray() ), pos = p.getAttribute( 'POSITION' ), n = pos.getCount(), P = new Float32Array( n * 3 ), v = [];
			for ( let k = 0; k < n; k ++ ) { pos.getElement( k, v ); P.set( v, k * 3 ); }
			const target = Math.max( 12, Math.floor( idx.length / 3 * want / all ) * 3 ), uv = p.getAttribute( 'TEXCOORD_0' ), nor = p.getAttribute( 'NORMAL' ), st = ( nor ? 3 : 0 ) + ( uv ? 2 : 0 ), A = new Float32Array( n * st ), w = [ ...( nor ? [ 0.3, 0.3, 0.3 ] : [] ), ...( uv ? [ 1, 1 ] : [] ) ];
			for ( let k = 0; k < n; k ++ ) { let o = k * st; if ( nor ) { nor.getElement( k, v ); A.set( v, o ); o += 3; } if ( uv ) { uv.getElement( k, v ); A[ o ] = v[ 0 ]; A[ o + 1 ] = v[ 1 ]; } }
			let out = MeshoptSimplifier.simplifyWithAttributes( idx, P, 3, A, st, w, null, target, 0.01 )[ 0 ];
			// small loose parts (bolts, hoses) stop the simplifier early: drop the smallest pieces, then take what positions alone allow
			if ( out.length > target * 1.2 ) out = MeshoptSimplifier.simplify( out, P, 3, target, 0.02, [ 'Prune' ] )[ 0 ];
			if ( out.length > target * 1.4 && C.sloppy?.test( name ) ) out = MeshoptSimplifier.simplifySloppy( out, P, 3, null, target, 0.03 )[ 0 ];
			p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( out ) ) ); compactPrimitive( p ); got += out.length / 3;

		}
		console.log( 'thin', name, Math.round( all ), '->', Math.round( got ) );

	}

	// bring the triangle count under the budget with an even ratio
	let tris = countTris( doc );
	
	// C.renormal: faceted exports (a normal per face corner) cannot be welded, so nothing simplifies: drop the normals,
	// weld, simplify, then make smooth normals again
	// C.renormalMat (material regex): the same for some parts only (the F1 car's tyres are 133 000 unwelded triangles, its
	// body is low-poly with normals worth keeping)
	if ( tris > C.tris && C.renormalMat ) {

		for ( const p of root.listMeshes().flatMap( m => m.listPrimitives() ) ) if ( C.renormalMat.test( p.getMaterial()?.getName() || '' ) ) { p.setAttribute( 'NORMAL', null ); p.setAttribute( 'TANGENT', null ); }
		await doc.transform( weld() );
		tris = countTris( doc );

	}

	if ( tris > C.tris && C.renormal ) {

		for ( const p of root.listMeshes().flatMap( m => m.listPrimitives() ) ) { const n = p.getAttribute( 'NORMAL' ); if ( n ) { p.setAttribute( 'NORMAL', null ); } }
		await doc.transform( weld() );
		tris = countTris( doc );

	}

	if ( tris > C.tris ) tris = budget( doc, C );
	if ( C.renormal ) await doc.transform( normals( { overwrite: true } ) );
	if ( C.renormalMat ) await doc.transform( normals( { overwrite: false } ) );
	tris = countTris( doc );
	const wb = getBounds( outScene );
	// bigTex: pictures by name that stay at 2048 (a livery whose thin bars went soft at 1024: the Fabia)
	// (textureCompress tests a pattern against the name or the URI: the URI is set to the name so the second pass skips it)
	if ( C.bigTex ) for ( const t of root.listTextures() ) if ( C.bigTex.test( t.getName() ) ) t.setURI( t.getName() );
	if ( C.bigTex ) await doc.transform( textureCompress( { encoder: sharp, targetFormat: 'webp', resize: [ 2048, 2048 ], quality: 86, pattern: C.bigTex } ) );
	await doc.transform(
		textureCompress( { encoder: sharp, targetFormat: 'webp', resize: [ 1024, 1024 ], quality: 82, ...( C.bigTex ? { pattern: new RegExp( `^(?!(${ C.bigTex.source })$)` ) } : {} ) } ),
		prune(), dedup(),
		meshopt( { encoder: MeshoptEncoder, level: 'medium' } ),
	);
	await io.write( `out/${C.id}.glb`, doc );
	meta[ C.id ] = { R: +R.toFixed( 3 ), track: +Math.abs( wheels[ 0 ].at[ 0 ] * s + T[ 0 ] ).toFixed( 3 ), axle: C.axle, tris, length: +( wb.max[ 2 ] - wb.min[ 2 ] ).toFixed( 3 ), width: +( wb.max[ 0 ] - wb.min[ 0 ] ).toFixed( 3 ), height: +( wb.max[ 1 ] - wb.min[ 1 ] ).toFixed( 3 ), zF: +wb.max[ 2 ].toFixed( 3 ), zR: +wb.min[ 2 ].toFixed( 3 ) };
	console.log( C.id, meta[ C.id ] );

}

writeFileSync( 'out/cars.json', JSON.stringify( meta, null, 1 ) );

// ---------- helpers ----------
// Brings a car under its triangle budget without denting it. One even ratio over the whole file (as before Dec 2026)
// spent the budget on tyre treads, engines and cabins and crushed the body: doors and wings came out creased, lamps
// lost their shape. Now the skin (paint, glass, lamps, chrome, grilles, badges: SKIN or C.skin, plus C.paint) is only
// thinned as far as 1.5 mm a metre allows, with normals and texture coordinates kept in the error; everything else
// (cabin, engine, underbody, tyres, brakes) pays for the budget. Only if that is not enough the skin gives a little more.
function budget( doc, C ) {

	const SKIN_RE = /paint|body|glass|light|lamp|lens|reflector|signal|window|chrome|grill|badge|emblem|mirror|bumper|livery|external|exterior|coloured|plate|rim|wheel/i;
	const prims = doc.getRoot().listMeshes().flatMap( m => m.listPrimitives() ).filter( p => p.getIndices() && p.getMode() === 4 );
	// C.skinWheels (material regex): those parts of the four wheels count as skin (rims and spokes crumpled when the rest was thinned)
	const wheelPrims = new Set( C.skinWheels ? doc.getRoot().listNodes().filter( n => /^wheel_\d$/.test( n.getName() ) && n.getMesh() ).flatMap( n => n.getMesh().listPrimitives() ) : [] );
	const skin = C.skin || SKIN_RE, isSkin = p => { const n = p.getMaterial()?.getName() || ''; return wheelPrims.has( p ) && C.skinWheels.test( n ) || n === 'paint' || n === 'paint_tint' || skin.test( n ) && ! ( C.hard && C.hard.test( n ) ); };
	const gone = new Set();
	const count = l => l.reduce( ( a, p ) => a + ( gone.has( p ) ? 0 : p.getIndices().getCount() / 3 ), 0 );
	const run = ( p, ratio, error, plain ) => {

		if ( gone.has( p ) ) return;
		const idx = new Uint32Array( p.getIndices().getArray() ), pos = p.getAttribute( 'POSITION' ), n = pos.getCount();
		if ( idx.length < 36 ) return;
		const P = new Float32Array( n * 3 ), v = [];
		for ( let i = 0; i < n; i ++ ) { pos.getElement( i, v ); P.set( v, i * 3 ); }
		const nor = p.getAttribute( 'NORMAL' ), uv = p.getAttribute( 'TEXCOORD_0' ), st = ( nor ? 3 : 0 ) + ( uv ? 2 : 0 );
		const target = Math.max( 3, Math.floor( idx.length / 3 * ratio ) * 3 );
		let out;
		if ( st && ! plain ) {

			const A = new Float32Array( n * st ), w = [];
			for ( let i = 0; i < n; i ++ ) { let o = i * st; if ( nor ) { nor.getElement( i, v ); A.set( v, o ); o += 3; } if ( uv ) { uv.getElement( i, v ); A[ o ] = v[ 0 ]; A[ o + 1 ] = v[ 1 ]; } }
			if ( nor ) w.push( 0.5, 0.5, 0.5 ); if ( uv ) w.push( 1.5, 1.5 );
			out = MeshoptSimplifier.simplifyWithAttributes( idx, P, 3, A, st, w, null, target, error )[ 0 ];

		} else out = MeshoptSimplifier.simplify( idx, P, 3, target, error )[ 0 ];
		// a part that collapses to nothing (a bolt head at 3 % error) goes altogether: an empty primitive cannot be written
		if ( ! out.length ) { for ( const m of doc.getRoot().listMeshes() ) if ( m.listPrimitives().includes( p ) ) m.removePrimitive( p ); p.dispose(); gone.add( p ); return; }
		if ( out.length < idx.length ) { p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( out ) ) ); compactPrimitive( p ); }

	};
	const S = prims.filter( isSkin ), H = prims.filter( p => ! isSkin( p ) );
	const before = [ count( S ), count( H ) ];
	// the rest first; the skin only as far as needed (0.8 mm, then 1.5 mm a metre)
	for ( const p of H ) run( p, 0, 0.006 );
	let s = count( S ), h = count( H );
	// small skin parts (badges, lamp lenses, the Audi rings) are left whole: there is nothing to win and they crumple first
	const big = S.filter( p => p.getIndices().getCount() / 3 > 6000 );
	for ( const e of [ 0.0005, 0.0008, 0.0015 ] ) if ( s + h > C.tris * 1.25 ) { for ( const p of big ) run( p, 0, e ); s = count( S ); }
	if ( s + h > C.tris ) { const r = Math.max( 0.05, ( C.tris - s ) / h, C.tris * 0.3 / h ); if ( r < 1 ) for ( const p of H ) run( p, r, C.err || 0.02, true ); h = count( H ); }
	if ( s + h > C.tris * 1.25 ) { const r = Math.max( 0.3, ( C.tris * 1.25 - h ) / s ); for ( const p of S ) run( p, r, 0.004 ); s = count( S ); }
	console.log( 'budget: skin', Math.round( before[ 0 ] ), '->', Math.round( s ), 'rest', Math.round( before[ 1 ] ), '->', Math.round( h ) );
	return Math.round( s + h );

}

// the near-black body colour of a texture atlas becomes white, so the material colour paints it; everything
// lighter (lamps, chrome, badges, rubber highlights) keeps its own colour
async function paintMask( m ) {

	const t = m.getBaseColorTexture();
	const { data, info } = await sharp( Buffer.from( t.getImage() ) ).ensureAlpha().raw().toBuffer( { resolveWithObject: true } );
	for ( let i = 0; i < data.length; i += 4 ) {

		const l = 0.3 * data[ i ] + 0.5 * data[ i + 1 ] + 0.2 * data[ i + 2 ];
		if ( l < 26 ) { const v = 255 - l * 2.2; data[ i ] = data[ i + 1 ] = data[ i + 2 ] = v; }

	}

	t.setImage( new Uint8Array( await sharp( data, { raw: info } ).png().toBuffer() ) ).setMimeType( 'image/png' );

}

// a flat coloured paint atlas (the Cuda's orange): the paint's own hue becomes white (keeping its shading) so the
// material colour paints it; dark stripes, panels and anything not of that hue keep their own colours
async function paintKey( m ) {

	const t = m.getBaseColorTexture();
	const { data, info } = await sharp( Buffer.from( t.getImage() ) ).ensureAlpha().raw().toBuffer( { resolveWithObject: true } );
	for ( let i = 0; i < data.length; i += 4 ) {

		const r = data[ i ], g = data[ i + 1 ], b = data[ i + 2 ];
		if ( r > 120 && r > g * 1.6 && r > b * 3 ) { const v = Math.min( 255, Math.round( 255 * r / 228 ) ); data[ i ] = data[ i + 1 ] = data[ i + 2 ] = v; }

	}

	t.setImage( new Uint8Array( await sharp( data, { raw: info } ).png().toBuffer() ) ).setMimeType( 'image/png' );

}

function mat( a ) { return a; }
function getBoundsMesh( m ) {

	const min = [ Infinity, Infinity, Infinity ], max = [ - Infinity, - Infinity, - Infinity ];
	for ( const p of m.listPrimitives() ) {

		const a = p.getAttribute( 'POSITION' ); const v = [];
		for ( let i = 0; i < a.getCount(); i ++ ) { a.getElement( i, v ); for ( let k = 0; k < 3; k ++ ) { min[ k ] = Math.min( min[ k ], v[ k ] ); max[ k ] = Math.max( max[ k ], v[ k ] ); } }

	}

	return { min, max };

}

function fixTranslate( m, target ) {

	const b = getBoundsMesh( m ), c = b.min.map( ( v, i ) => ( v + b.max[ i ] ) / 2 );
	transformMesh( m, [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, target[ 0 ] - c[ 0 ], target[ 1 ] - c[ 1 ], target[ 2 ] - c[ 2 ], 1 ] );

}

function countTris( doc ) {

	let t = 0;
	for ( const m of doc.getRoot().listMeshes() ) for ( const p of m.listPrimitives() ) { const i = p.getIndices(); t += ( i ? i.getCount() : p.getAttribute( 'POSITION' ).getCount() ) / 3; }
	return Math.round( t );

}

// the Volvo export lost its textures and has placeholder colours: give each part a sensible material
function volvoMaterial( m, n ) {

	const set = ( c, met, rough, a = 1 ) => { m.setBaseColorFactor( [ ...c, a ] ); m.setMetallicFactor( met ); m.setRoughnessFactor( rough ); if ( a < 1 ) m.setAlphaMode( 'BLEND' ); };
	if ( n === 'paint' ) set( [ 0.9, 0.62, 0.05 ], 0.3, 0.35 );
	else if ( /silver|Mirror|S60R_rim|Volvo850R_gray$/.test( n ) ) set( [ 0.75, 0.76, 0.78 ], 1, 0.25 );
	else if ( /black|gray2|undercarriage|underbody|interior|pessima|wood|alt$/.test( n ) ) set( [ 0.03, 0.03, 0.035 ], 0, 0.7 );
	else if ( /tire/.test( n ) ) set( [ 0.025, 0.025, 0.027 ], 0, 0.9 );
	else if ( /glass/.test( n ) && ! /lights/.test( n ) ) set( [ 0.05, 0.06, 0.07 ], 0.3, 0.05, 0.55 );
	else if ( /lights_glass/.test( n ) ) set( [ 0.9, 0.92, 0.95 ], 0.2, 0.05, 0.35 );
	else if ( /taillight|chmsl/.test( n ) ) { set( [ 0.55, 0.02, 0.03 ], 0, 0.3 ); m.setEmissiveFactor( [ 0.5, 0.02, 0.02 ] ); }
	else if ( /signal|foglight/.test( n ) ) set( [ 0.95, 0.5, 0.05 ], 0, 0.3 );
	else if ( /headlight|beam|reverselight|lights_misc/.test( n ) ) set( [ 0.9, 0.92, 0.95 ], 0.6, 0.15 );
	else set( [ 0.1, 0.1, 0.11 ], 0, 0.6 );

}

// panels stored twice (the second copy wound the other way, facing into the car) z-fight: keep, of every set of
// triangles on the same three corners, the one that faces away from the middle of the car
function dedupTris( doc, root ) {

	const all = root.listNodes().filter( n => n.getMesh() ).map( n => getBounds( n ) );
	const C = [ 0, 1, 2 ].map( k => ( Math.min( ...all.map( b => b.min[ k ] ) ) + Math.max( ...all.map( b => b.max[ k ] ) ) ) / 2 );
	const span = Math.max( ...[ 0, 1, 2 ].map( k => Math.max( ...all.map( b => b.max[ k ] ) ) - Math.min( ...all.map( b => b.min[ k ] ) ) ) );
	const q = 2000 / span, a = [], b = [], c = [];
	let removed = 0;
	for ( const m of root.listMeshes() ) for ( const p of m.listPrimitives() ) {

		const pos = p.getAttribute( 'POSITION' ), idx = p.getIndices().getArray(), best = new Map();
		for ( let t = 0; t < idx.length; t += 3 ) {

			pos.getElement( idx[ t ], a ); pos.getElement( idx[ t + 1 ], b ); pos.getElement( idx[ t + 2 ], c );
			const key = [ a, b, c ].map( v => v.map( x => Math.round( x * q ) ).join( ',' ) ).sort().join( '|' );
			const n = [ ( b[ 1 ] - a[ 1 ] ) * ( c[ 2 ] - a[ 2 ] ) - ( b[ 2 ] - a[ 2 ] ) * ( c[ 1 ] - a[ 1 ] ), ( b[ 2 ] - a[ 2 ] ) * ( c[ 0 ] - a[ 0 ] ) - ( b[ 0 ] - a[ 0 ] ) * ( c[ 2 ] - a[ 2 ] ), ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( c[ 0 ] - a[ 0 ] ) ];
			const out = [ 0, 1, 2 ].reduce( ( s, k ) => s + n[ k ] * ( ( a[ k ] + b[ k ] + c[ k ] ) / 3 - C[ k ] ), 0 );
			const o = best.get( key );
			if ( ! o || out > o.out ) best.set( key, { t, out } );

		}

		const keep = [];
		for ( const { t } of best.values() ) keep.push( idx[ t ], idx[ t + 1 ], idx[ t + 2 ] );
		removed += idx.length / 3 - keep.length / 3;
		p.setIndices( doc.createAccessor().setType( 'SCALAR' ).setArray( new Uint32Array( keep ) ) );

	}

	console.log( 'dedupTris: removed', removed );

}
