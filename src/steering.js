// High-detail steering wheels for the cockpit view (Martin, 14 Dec 2026: "the wheels must be exactly as in real life, high
// detail"; the models' own wheels were 8..12-sided low-poly rims, the Fiesta's worst). Every car except the F1 car (its
// model wheel is detailed and carries the display) gets a wheel built here from the real car's wheel, looked up online:
// diameter, number and shape of the spokes, dish, rim section and material (leather, suede, wood), stitching (BMW M
// tricolour, red Momo / Nardi thread), thumb rests, the pad or horn boss with its badge, a rally wheel's 12 o'clock stripe
// and button panel. Table: WHEELS below; notes in .claude/rules/cars.md "Steering wheels from the real cars".
//
// Frame of a built wheel: +z towards the driver (the column axis N), +y up, +x the driver's right. The rim's centre line
// lies in z = 0 (where cockpit-data.json fitted the model's rim); a dished wheel's hub sits `dish` metres behind it.

import * as THREE from 'three';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;

// ---------- the real wheels ----------
// D: outer diameter (m). rim: [ half width in the wheel plane, half depth along the axis ] of the grip.
// mat: leather | suede | wood | plastic. st: stitching colour (null: none), m: BMW M tricolour at the bottom.
// spokes: [ angle deg (0 = 3 o'clock, 90 = 12, -90 = 6), width at the hub, width at the rim, thickness, slots ].
// hub: { k: 'pad' w h r d | 'boss' r d }, badge: emblem on it, sb: lettering on the bottom spoke.
// thumb: rest bumps above the side spokes. mark: 12 o'clock stripe colour. panel: rally button panel. pods: spoke buttons.
export const WHEELS = {
	// Subaru 22B STi: Nardi three-spoke (the 22B's own), black leather, red thread, round STi pad
	rally: { D: 0.365, rim: [ 0.0135, 0.016 ], mat: 'leather', st: 0x9a1b22, dish: 0.035, thumb: 0.22,
		spokes: [ [ - 4, 0.05, 0.034, 0.012 ], [ 184, 0.05, 0.034, 0.012 ], [ - 90, 0.05, 0.04, 0.012 ] ], spokeCol: 0x151517,
		hub: { k: 'boss', r: 0.048, d: 0.035 }, badge: 'sti', sb: 'NARDI' },
	// Volvo 850 T-5R: the 850's four-spoke airbag wheel, big rounded pad with VOLVO lettering, leather rim
	touring: { D: 0.38, rim: [ 0.014, 0.017 ], mat: 'leather', st: 0x2a2a2c, dish: 0.05, thumb: 0.12,
		spokes: [ [ - 12, 0.07, 0.04, 0.014 ], [ 192, 0.07, 0.04, 0.014 ], [ - 72, 0.05, 0.034, 0.014 ], [ - 108, 0.05, 0.034, 0.014 ] ], spokeCol: 0x1b1b1d,
		hub: { k: 'pad', w: 0.15, h: 0.115, r: 0.03, d: 0.045 }, badge: 'volvo' },
	// BMW M3 E30: M-Technic II three-spoke, thick leather rim, M tricolour stitching, round pad with the M badge
	coupe: { D: 0.37, rim: [ 0.0145, 0.018 ], mat: 'leather', st: 0x1c1c1e, m: true, dish: 0.04, thumb: 0.18,
		spokes: [ [ - 6, 0.075, 0.045, 0.014 ], [ 186, 0.075, 0.045, 0.014 ], [ - 90, 0.06, 0.042, 0.014 ] ], spokeCol: 0x18181a,
		hub: { k: 'boss', r: 0.06, d: 0.04 }, badge: 'm' },
	// Ford Sierra RS500: Ford RS three-spoke leather wheel, square horn push with the Ford oval
	sierra: { D: 0.37, rim: [ 0.0135, 0.016 ], mat: 'leather', st: 0x2a2a2c, dish: 0.045, thumb: 0.12,
		spokes: [ [ - 8, 0.06, 0.04, 0.013 ], [ 188, 0.06, 0.04, 0.013 ], [ - 90, 0.05, 0.036, 0.013 ] ], spokeCol: 0x161618,
		hub: { k: 'pad', w: 0.085, h: 0.08, r: 0.018, d: 0.04 }, badge: 'ford', sb: 'RS' },
	// Porsche 911 Turbo (930): four-spoke leather wheel with the big padded horn and the Porsche crest
	porsche: { D: 0.38, off: [ - 0.015, - 0.1 ], rim: [ 0.0135, 0.016 ], mat: 'leather', st: 0x2a2a2c, dish: 0.05, thumb: 0.08,
		spokes: [ [ 12, 0.06, 0.036, 0.013 ], [ 168, 0.06, 0.036, 0.013 ], [ - 42, 0.06, 0.036, 0.013 ], [ - 138, 0.06, 0.036, 0.013 ] ], spokeCol: 0x161618,
		hub: { k: 'pad', w: 0.135, h: 0.11, r: 0.035, d: 0.05 }, badge: 'porsche' },
	// Lancer Evo VI TME: Momo three-spoke (the Evo's own), leather with red thread, silver hub ring, Mitsubishi pad
	evo: { D: 0.365, rim: [ 0.0135, 0.0165 ], mat: 'leather', st: 0xa01c22, dish: 0.04, thumb: 0.25,
		spokes: [ [ - 8, 0.062, 0.036, 0.013 ], [ 188, 0.062, 0.036, 0.013 ], [ - 90, 0.052, 0.04, 0.013 ] ], spokeCol: 0x151517,
		hub: { k: 'boss', r: 0.055, d: 0.04, ring: 0xb9bcc2 }, badge: 'mitsu', sb: 'MOMO' },
	// Nissan 300ZX (Z32): four-spoke airbag wheel, oval pad with the Nissan badge
	zx: { D: 0.37, rim: [ 0.0135, 0.016 ], mat: 'leather', st: 0x2a2a2c, dish: 0.05, thumb: 0.12,
		spokes: [ [ - 10, 0.07, 0.04, 0.014 ], [ 190, 0.07, 0.04, 0.014 ], [ - 70, 0.05, 0.034, 0.014 ], [ - 110, 0.05, 0.034, 0.014 ] ], spokeCol: 0x18181a,
		hub: { k: 'pad', w: 0.14, h: 0.105, r: 0.045, d: 0.045 }, badge: 'nissan' },
	// Celica GT-Four WRC (ST185): Sparco dished three-spoke, suede, drilled black spokes, yellow 12 o'clock stripe
	celica: { D: 0.35, rim: [ 0.0125, 0.015 ], mat: 'suede', st: null, dish: 0.07, thumb: 0, mark: 0xf2c218,
		spokes: [ [ 0, 0.05, 0.03, 0.005, 2 ], [ 180, 0.05, 0.03, 0.005, 2 ], [ - 90, 0.05, 0.03, 0.005, 2 ] ], spokeCol: 0x111113, metal: true,
		hub: { k: 'boss', r: 0.035, d: 0.045, qr: true }, badge: 'toyota' },
	// Skyline GT-R R34: Nissan three-spoke leather airbag wheel, silver spoke trims, GT-R badge
	r34: { D: 0.37, rim: [ 0.014, 0.017 ], mat: 'leather', st: 0x2a2a2c, dish: 0.045, thumb: 0.2,
		spokes: [ [ - 5, 0.075, 0.042, 0.014 ], [ 185, 0.075, 0.042, 0.014 ], [ - 90, 0.06, 0.04, 0.014 ] ], spokeCol: 0x1a1a1c, trim: 0xa9acb2,
		hub: { k: 'pad', w: 0.11, h: 0.1, r: 0.04, d: 0.042 }, badge: 'gtr' },
	// GR Yaris Rally1: Sparco suede rim with the team's carbon button panel
	gryaris: { D: 0.33, rim: [ 0.0125, 0.015 ], mat: 'suede', st: null, dish: 0.05, thumb: 0, mark: 0xd81f26,
		spokes: [ [ 0, 0.05, 0.03, 0.005 ], [ 180, 0.05, 0.03, 0.005 ], [ - 90, 0.05, 0.03, 0.005 ] ], spokeCol: 0x111113, metal: true,
		hub: { k: 'boss', r: 0.035, d: 0.045, qr: true }, badge: null,
		panel: { w: 0.2, h: 0.1, z: 0.012, logo: 'toyota', btn: [ [ - 0.075, 0.02, 0xd81f26 ], [ - 0.075, - 0.012, 0x1e8bff ], [ - 0.05, 0.03, 0x2fb34a ], [ - 0.05, - 0.025, 0xf2c218 ], [ 0.075, 0.02, 0xd81f26 ], [ 0.075, - 0.012, 0xf2c218 ], [ 0.05, 0.03, 0x1e8bff ], [ 0.05, - 0.025, 0x2fb34a ], [ 0, - 0.035, 0xeeeeee ] ], knobs: [ [ - 0.028, - 0.03 ], [ 0.028, - 0.03 ] ] } },
	// Ferrari F40: Momo three-spoke, black suede rim, black spokes with slots, the yellow prancing-horse shield
	f40: { D: 0.36, rim: [ 0.013, 0.0155 ], mat: 'suede', st: 0x222224, dish: 0.045, thumb: 0.1,
		spokes: [ [ - 4, 0.06, 0.03, 0.008, 1 ], [ 184, 0.06, 0.03, 0.008, 1 ], [ - 90, 0.06, 0.03, 0.008, 1 ] ], spokeCol: 0x18181a, metal: true,
		hub: { k: 'boss', r: 0.042, d: 0.04 }, badge: 'ferrari', sb: 'MOMO' },
	// VW Golf GTI 16V Mk2: the GTI four-spoke leather wheel, GTI badge in the middle
	golf2: { D: 0.37, rim: [ 0.0145, 0.018 ], mat: 'leather', st: 0x2a2a2c, dish: 0.045, thumb: 0.15,
		spokes: [ [ - 12, 0.06, 0.04, 0.014 ], [ 192, 0.06, 0.04, 0.014 ], [ - 68, 0.045, 0.032, 0.014 ], [ - 112, 0.045, 0.032, 0.014 ] ], spokeCol: 0x17171a,
		hub: { k: 'pad', w: 0.1, h: 0.085, r: 0.025, d: 0.04 }, badge: 'gti' },
	// BMW M3 E36: M three-spoke airbag wheel, tricolour stitching, BMW roundel
	m3e36: { D: 0.37, rim: [ 0.0145, 0.0175 ], mat: 'leather', st: 0x1c1c1e, m: true, dish: 0.045, thumb: 0.22,
		spokes: [ [ - 6, 0.08, 0.045, 0.014 ], [ 186, 0.08, 0.045, 0.014 ], [ - 90, 0.06, 0.042, 0.014 ] ], spokeCol: 0x18181a,
		hub: { k: 'pad', w: 0.115, h: 0.1, r: 0.045, d: 0.045 }, badge: 'bmw', sb: 'M' },
	// Mercedes 190E 2.5-16 Evo II: four-spoke leather sports wheel, big square pad with the star
	evo190: { D: 0.38, rim: [ 0.014, 0.0165 ], mat: 'leather', st: 0x2a2a2c, dish: 0.05, thumb: 0.1,
		spokes: [ [ - 14, 0.06, 0.038, 0.014 ], [ 194, 0.06, 0.038, 0.014 ], [ - 62, 0.05, 0.034, 0.014 ], [ - 118, 0.05, 0.034, 0.014 ] ], spokeCol: 0x18181a,
		hub: { k: 'pad', w: 0.14, h: 0.11, r: 0.02, d: 0.045 }, badge: 'merc' },
	// Audi RS2: Audi three-spoke leather sports wheel with the RS2 lettering, rings on the pad
	rs2: { D: 0.37, rim: [ 0.014, 0.0165 ], mat: 'leather', st: 0x2a2a2c, dish: 0.045, thumb: 0.2,
		spokes: [ [ - 4, 0.075, 0.042, 0.014 ], [ 184, 0.075, 0.042, 0.014 ], [ - 90, 0.06, 0.04, 0.014 ] ], spokeCol: 0x18181a,
		hub: { k: 'pad', w: 0.12, h: 0.095, r: 0.04, d: 0.045 }, badge: 'rings', sb: 'RS2' },
	// BMW M5 E39: M sport three-spoke, tricolour stitching, multifunction buttons on the spokes, roundel
	m5e39: { D: 0.38, rim: [ 0.015, 0.018 ], mat: 'leather', st: 0x1c1c1e, m: true, dish: 0.045, thumb: 0.25,
		spokes: [ [ - 6, 0.085, 0.045, 0.014 ], [ 186, 0.085, 0.045, 0.014 ], [ - 90, 0.06, 0.042, 0.014 ] ], spokeCol: 0x18181a,
		hub: { k: 'pad', w: 0.115, h: 0.1, r: 0.045, d: 0.045 }, badge: 'bmw', sb: 'M',
		pods: [ { a: - 6, r: 0.105, n: 3 }, { a: 186, r: 0.105, n: 3 } ] },
	// Toyota Supra MK4: four-spoke airbag wheel with the Toyota badge
	supra: { D: 0.38, rim: [ 0.014, 0.0165 ], mat: 'leather', st: 0x2a2a2c, dish: 0.05, thumb: 0.12,
		spokes: [ [ - 10, 0.07, 0.04, 0.014 ], [ 190, 0.07, 0.04, 0.014 ], [ - 66, 0.05, 0.034, 0.014 ], [ - 114, 0.05, 0.034, 0.014 ] ], spokeCol: 0x18181a,
		hub: { k: 'pad', w: 0.14, h: 0.11, r: 0.05, d: 0.045 }, badge: 'toyota' },
	// Lancia Delta Integrale: Momo three-spoke leather wheel, slotted black spokes, Lancia shield on the horn
	delta: { D: 0.365, rim: [ 0.0135, 0.016 ], mat: 'leather', st: 0x2a2a2c, dish: 0.045, thumb: 0.15,
		spokes: [ [ - 6, 0.06, 0.032, 0.008, 1 ], [ 186, 0.06, 0.032, 0.008, 1 ], [ - 90, 0.06, 0.032, 0.008, 1 ] ], spokeCol: 0x18181a, metal: true,
		hub: { k: 'boss', r: 0.045, d: 0.04 }, badge: 'lancia', sb: 'MOMO' },
	// Audi Sport Quattro S1 E2: dished rally three-spoke, suede, Audi rings on the boss
	quattro: { D: 0.35, rim: [ 0.0125, 0.015 ], mat: 'suede', st: null, dish: 0.07, thumb: 0, mark: 0xeeeeee,
		spokes: [ [ 0, 0.05, 0.03, 0.005, 2 ], [ 180, 0.05, 0.03, 0.005, 2 ], [ - 90, 0.05, 0.03, 0.005, 2 ] ], spokeCol: 0x111113, metal: true,
		hub: { k: 'boss', r: 0.04, d: 0.045 }, badge: 'rings' },
	// Peugeot 205 T16 Pikes Peak: dished rally three-spoke, suede, lion on the boss
	pikes: { D: 0.35, rim: [ 0.0125, 0.015 ], mat: 'suede', st: null, dish: 0.075, thumb: 0, mark: 0xf2c218,
		spokes: [ [ 0, 0.05, 0.03, 0.005, 2 ], [ 180, 0.05, 0.03, 0.005, 2 ], [ - 90, 0.05, 0.03, 0.005, 2 ] ], spokeCol: 0x111113, metal: true,
		hub: { k: 'boss', r: 0.04, d: 0.045 }, badge: 'peugeot' },
	// Plymouth Hemi 'Cuda (1971): Rallye three-spoke, woodgrain rim, brushed spokes with three slots each
	cuda: { D: 0.38, rim: [ 0.0115, 0.0135 ], mat: 'wood', st: null, dish: 0.06, thumb: 0,
		spokes: [ [ 0, 0.05, 0.028, 0.005, 3 ], [ 180, 0.05, 0.028, 0.005, 3 ], [ - 90, 0.05, 0.028, 0.005, 3 ] ], spokeCol: 0xc9ccd1, metal: true, brushed: true,
		hub: { k: 'boss', r: 0.05, d: 0.04, ring: 0xc9ccd1 }, badge: 'plymouth' },
	// Ford Fiesta WRC (Tänak): Sparco R383 (330 mm) in suede with M-Sport's carbon button module
	fiesta: { D: 0.33, rim: [ 0.0125, 0.015 ], mat: 'suede', st: null, dish: 0.045, thumb: 0, mark: 0xf2c218,
		spokes: [ [ 0, 0.055, 0.032, 0.005 ], [ 180, 0.055, 0.032, 0.005 ], [ - 90, 0.05, 0.03, 0.005 ] ], spokeCol: 0x111113, metal: true,
		hub: { k: 'boss', r: 0.035, d: 0.045, qr: true }, badge: null,
		panel: { w: 0.15, h: 0.085, z: 0.012, logo: 'msport', btn: [ [ - 0.05, 0.018, 0xd81f26 ], [ - 0.05, - 0.012, 0x2fb34a ], [ - 0.025, 0.026, 0xeeeeee ], [ - 0.025, - 0.022, 0x1e8bff ], [ 0.05, 0.018, 0x1e8bff ], [ 0.05, - 0.012, 0xf2c218 ], [ 0.025, 0.026, 0xeeeeee ], [ 0.025, - 0.022, 0xd81f26 ], [ 0, - 0.03, 0xf28a18 ] ], screen: [ 0, 0.008, 0.03, 0.018 ] } },
	// Škoda Fabia RS Rally2 (Virves): Sparco 350 suede, yellow 12 o'clock stripe, button pods on the spokes
	fabia: { D: 0.35, rim: [ 0.0125, 0.015 ], mat: 'suede', st: null, dish: 0.06, thumb: 0, mark: 0xf2c218,
		spokes: [ [ 0, 0.05, 0.03, 0.005, 2 ], [ 180, 0.05, 0.03, 0.005, 2 ], [ - 90, 0.05, 0.03, 0.005, 2 ] ], spokeCol: 0x111113, metal: true,
		hub: { k: 'boss', r: 0.035, d: 0.045, qr: true }, badge: 'skoda',
		pods: [ { a: 0, r: 0.075, n: 2, col: [ 0xd81f26, 0x2fb34a ] }, { a: 180, r: 0.075, n: 2, col: [ 0xf2c218, 0x1e8bff ] } ] },
	// Hyundai i20 N Rally1 (Tänak): round suede rim with Hyundai's big carbon button panel
	i20: { D: 0.33, rim: [ 0.0125, 0.015 ], mat: 'suede', st: null, dish: 0.045, thumb: 0, mark: 0xf2c218,
		spokes: [ [ 0, 0.055, 0.032, 0.005 ], [ 180, 0.055, 0.032, 0.005 ], [ - 90, 0.05, 0.03, 0.005 ] ], spokeCol: 0x111113, metal: true,
		hub: { k: 'boss', r: 0.035, d: 0.045, qr: true }, badge: null,
		panel: { w: 0.18, h: 0.1, z: 0.012, logo: 'hyundai', btn: [ [ - 0.065, 0.025, 0xd81f26 ], [ - 0.065, 0, 0x2fb34a ], [ - 0.065, - 0.025, 0x1e8bff ], [ - 0.04, 0.034, 0xeeeeee ], [ - 0.04, - 0.034, 0xf2c218 ], [ 0.065, 0.025, 0x1e8bff ], [ 0.065, 0, 0xf2c218 ], [ 0.065, - 0.025, 0xd81f26 ], [ 0.04, 0.034, 0xeeeeee ], [ 0.04, - 0.034, 0x2fb34a ] ], knobs: [ [ - 0.018, - 0.03 ], [ 0.018, - 0.03 ] ] } },
	// VW Golf R32 Mk4: three-spoke leather wheel, matt aluminium lower spoke with the R32 badge, VW pad
	golf4: { D: 0.37, rim: [ 0.0145, 0.0175 ], mat: 'leather', st: 0x2a2a2c, dish: 0.045, thumb: 0.22,
		spokes: [ [ - 6, 0.075, 0.042, 0.014 ], [ 186, 0.075, 0.042, 0.014 ], [ - 90, 0.06, 0.04, 0.014 ] ], spokeCol: 0x1a1a1c, trim: 0xa9acb2, trimBottom: true,
		hub: { k: 'pad', w: 0.11, h: 0.095, r: 0.04, d: 0.045 }, badge: 'vw', sb: 'R32' },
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
	TEX = { grain: tex( g ), suede: tex( sd ), wood: tex( wd ), carbon: tex( cb, [ 6, 6 ] ), brushed: tex( br ) };
	TEX.wood.colorSpace = TEX.carbon.colorSpace = TEX.brushed.colorSpace = THREE.SRGBColorSpace;
	return TEX;

}

// ---------- badges (drawn, 256 px) ----------
const badgeCache = {};
function badge( kind ) {

	if ( badgeCache[ kind ] ) return badgeCache[ kind ];
	const c = canvas( 256, 256 ), x = c.getContext( '2d' );
	const circle = ( r, fill ) => { x.fillStyle = fill; x.beginPath(); x.arc( 128, 128, r, 0, TAU ); x.fill(); };
	const text = ( t, size, fill, y = 128, font = 'bold', w ) => { x.fillStyle = fill; x.font = `${font} ${size}px Arial, Helvetica, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText( t, 128, y, w ); };
	const ring = ( r, lw, col ) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.arc( 128, 128, r, 0, TAU ); x.stroke(); };
	switch ( kind ) {

		case 'sti': circle( 120, '#1d1d20' ); ring( 112, 6, '#9a9da3' ); x.save(); x.translate( 128, 128 ); x.scale( 1, 0.62 ); x.fillStyle = '#e3477f'; x.beginPath(); x.arc( 0, 0, 92, 0, TAU ); x.fill(); x.restore(); text( 'STi', 74, '#ffffff', 130, 'italic bold' ); break;
		case 'volvo': text( 'VOLVO', 52, '#8c8f95', 128, 'bold', 220 ); break;
		case 'm': circle( 120, '#1a1a1c' ); { const cols = [ '#5bb7ea', '#1d3f9c', '#d6232a' ]; for ( let i = 0; i < 3; i ++ ) { x.fillStyle = cols[ i ]; x.save(); x.translate( 70 + i * 22, 128 ); x.transform( 1, 0, - 0.3, 1, 0, 0 ); x.fillRect( - 8, - 46, 16, 92 ); x.restore(); } } text( 'M', 110, '#e8e8ea', 132, 'italic bold' ); break;
		case 'ford': x.save(); x.translate( 128, 128 ); x.scale( 1, 0.55 ); x.fillStyle = '#c9ccd2'; x.beginPath(); x.arc( 0, 0, 118, 0, TAU ); x.fill(); x.fillStyle = '#163a8a'; x.beginPath(); x.arc( 0, 0, 106, 0, TAU ); x.fill(); x.restore(); text( 'Ford', 74, '#ffffff', 130, 'italic bold' ); break;
		case 'porsche': x.fillStyle = '#d4a63a'; x.beginPath(); x.moveTo( 58, 40 ); x.lineTo( 198, 40 ); x.quadraticCurveTo( 204, 190, 128, 226 ); x.quadraticCurveTo( 52, 190, 58, 40 ); x.fill();
			x.fillStyle = '#1b1b1b'; x.fillRect( 72, 74, 50, 50 ); x.fillRect( 134, 128, 50, 50 ); x.fillStyle = '#b3242a'; x.fillRect( 134, 74, 50, 50 ); x.fillRect( 72, 128, 50, 50 ); x.fillStyle = '#e9c45a'; x.fillRect( 110, 100, 36, 60 ); text( 'PORSCHE', 22, '#1b1b1b', 56, 'bold', 130 ); break;
		case 'mitsu': circle( 118, '#1a1a1c' ); for ( let i = 0; i < 3; i ++ ) { x.save(); x.translate( 128, 128 ); x.rotate( i * TAU / 3 ); x.fillStyle = '#d3242b'; x.beginPath(); x.moveTo( 0, 0 ); x.lineTo( - 24, - 42 ); x.lineTo( 0, - 84 ); x.lineTo( 24, - 42 ); x.closePath(); x.fill(); x.restore(); } break;
		case 'nissan': circle( 120, '#1a1a1c' ); ring( 84, 12, '#c9ccd2' ); x.fillStyle = '#c9ccd2'; x.fillRect( 20, 104, 216, 48 ); text( 'NISSAN', 40, '#1a1a1c', 129, 'bold', 200 ); break;
		case 'toyota': circle( 120, '#1a1a1c' ); x.strokeStyle = '#c9ccd2'; x.lineWidth = 11; x.beginPath(); x.ellipse( 128, 128, 92, 62, 0, 0, TAU ); x.stroke(); x.beginPath(); x.ellipse( 128, 108, 54, 26, 0, 0, TAU ); x.stroke(); x.beginPath(); x.ellipse( 128, 140, 24, 60, 0, 0, TAU ); x.stroke(); break;
		case 'gtr': circle( 118, '#1a1a1c' ); ring( 108, 6, '#c9ccd2' ); text( 'GT-R', 76, '#d0262c', 130, 'italic bold' ); break;
		case 'ferrari': x.fillStyle = '#f1c40f'; x.beginPath(); x.moveTo( 58, 30 ); x.lineTo( 198, 30 ); x.lineTo( 198, 160 ); x.quadraticCurveTo( 198, 210, 128, 236 ); x.quadraticCurveTo( 58, 210, 58, 160 ); x.fill();
			x.fillStyle = '#009246'; x.fillRect( 58, 30, 47, 16 ); x.fillStyle = '#ffffff'; x.fillRect( 105, 30, 46, 16 ); x.fillStyle = '#ce2b37'; x.fillRect( 151, 30, 47, 16 );
			x.fillStyle = '#111'; x.beginPath(); x.moveTo( 110, 190 ); x.lineTo( 118, 120 ); x.lineTo( 100, 92 ); x.lineTo( 128, 70 ); x.lineTo( 150, 98 ); x.lineTo( 142, 130 ); x.lineTo( 158, 186 ); x.lineTo( 138, 150 ); x.lineTo( 124, 150 ); x.closePath(); x.fill(); break;
		case 'gti': circle( 118, '#1a1a1c' ); text( 'GTI', 86, '#e8e8ea', 122, 'bold' ); x.fillStyle = '#d0262c'; x.fillRect( 66, 172, 124, 8 ); break;
		case 'bmw': circle( 124, '#111' ); ring( 118, 4, '#c9ccd2' ); x.fillStyle = '#ffffff'; x.beginPath(); x.arc( 128, 128, 72, 0, TAU ); x.fill();
			x.fillStyle = '#1e6fc4'; x.beginPath(); x.moveTo( 128, 128 ); x.arc( 128, 128, 72, - Math.PI / 2, 0 ); x.fill(); x.beginPath(); x.moveTo( 128, 128 ); x.arc( 128, 128, 72, Math.PI / 2, Math.PI ); x.fill();
			x.font = 'bold 30px Arial'; x.fillStyle = '#e8e8ea'; x.textAlign = 'center'; x.textBaseline = 'middle'; [ 'B', 'M', 'W' ].forEach( ( ch, i ) => { const a = - Math.PI / 2 - 0.62 + i * 0.62; x.save(); x.translate( 128 + Math.cos( a ) * 96, 128 + Math.sin( a ) * 96 ); x.rotate( a + Math.PI / 2 ); x.fillText( ch, 0, 0 ); x.restore(); } ); break;
		case 'merc': circle( 120, '#1a1a1c' ); ring( 96, 9, '#c9ccd2' ); x.fillStyle = '#c9ccd2'; for ( let i = 0; i < 3; i ++ ) { x.save(); x.translate( 128, 128 ); x.rotate( i * TAU / 3 ); x.beginPath(); x.moveTo( 0, - 92 ); x.lineTo( 12, 0 ); x.lineTo( - 12, 0 ); x.closePath(); x.fill(); x.restore(); } break;
		case 'rings': for ( let i = 0; i < 4; i ++ ) { x.strokeStyle = '#c9ccd2'; x.lineWidth = 9; x.beginPath(); x.arc( 62 + i * 44, 128, 34, 0, TAU ); x.stroke(); } break;
		case 'lancia': x.fillStyle = '#c9ccd2'; x.beginPath(); x.moveTo( 66, 40 ); x.lineTo( 190, 40 ); x.lineTo( 190, 150 ); x.quadraticCurveTo( 190, 210, 128, 232 ); x.quadraticCurveTo( 66, 210, 66, 150 ); x.fill();
			x.fillStyle = '#1b3f8f'; x.beginPath(); x.moveTo( 76, 50 ); x.lineTo( 180, 50 ); x.lineTo( 180, 148 ); x.quadraticCurveTo( 180, 200, 128, 220 ); x.quadraticCurveTo( 76, 200, 76, 148 ); x.fill();
			x.fillStyle = '#c9ccd2'; x.fillRect( 70, 112, 116, 34 ); text( 'LANCIA', 28, '#1b3f8f', 130, 'bold', 108 ); break;
		case 'peugeot': circle( 118, '#1a1a1c' ); text( 'PEUGEOT', 36, '#c9ccd2', 128, 'bold', 210 ); break;
		case 'plymouth': circle( 120, '#c9ccd2' ); circle( 104, '#1a1a1c' ); text( 'PLYMOUTH', 30, '#c9ccd2', 128, 'bold', 190 ); break;
		case 'skoda': circle( 118, '#1a1a1c' ); ring( 104, 8, '#4ba82e' ); text( 'ŠKODA', 46, '#4ba82e', 130, 'bold', 190 ); break;
		case 'vw': circle( 120, '#c9ccd2' ); circle( 106, '#1a2c5a' ); x.strokeStyle = '#c9ccd2'; x.lineWidth = 12; x.lineJoin = 'round'; x.beginPath(); x.moveTo( 72, 70 ); x.lineTo( 104, 178 ); x.lineTo( 128, 118 ); x.lineTo( 152, 178 ); x.lineTo( 184, 70 ); x.stroke(); x.beginPath(); x.moveTo( 92, 50 ); x.lineTo( 128, 110 ); x.lineTo( 164, 50 ); x.stroke(); break;
		case 'msport': text( 'M-SPORT', 44, '#e8e8ea', 128, 'bold', 230 ); break;
		case 'hyundai': x.save(); x.translate( 128, 128 ); x.scale( 1, 0.6 ); x.strokeStyle = '#c9ccd2'; x.lineWidth = 14; x.beginPath(); x.arc( 0, 0, 104, 0, TAU ); x.stroke(); x.restore(); text( 'H', 96, '#c9ccd2', 132, 'italic bold' ); break;
		default: text( kind, 120, '#e8e8ea', 128, 'bold', 236 );

	}

	const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return badgeCache[ kind ] = t;

}

// ---------- geometry ----------
// rim: a tube swept round the wheel; section an ellipse (a in the plane, b along the axis), swelling into thumb rests
function rimGeometry( R, a, b, thick, segs = 192, rad = 20 ) {

	const n = ( segs + 1 ) * ( rad + 1 ), P = new Float32Array( n * 3 ), Nn = new Float32Array( n * 3 ), U = new Float32Array( n * 2 ), I = [];
	let k = 0;
	for ( let i = 0; i <= segs; i ++ ) {

		const t = i / segs * TAU, ex = Math.cos( t ), ey = Math.sin( t ), s = thick( t );
		for ( let j = 0; j <= rad; j ++ ) {

			const f = j / rad * TAU, c = Math.cos( f ), sn = Math.sin( f );
			// a slightly squarer section on the driver's side (sn > 0), as a gripped rim is
			const sq = 1 + 0.08 * Math.max( 0, sn ) * Math.abs( c );
			const r = a * s * c * sq, h = b * s * sn;
			P[ k * 3 ] = ( R + r ) * ex; P[ k * 3 + 1 ] = ( R + r ) * ey; P[ k * 3 + 2 ] = h;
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

// a tapered spoke from the hub (r0) into the rim (r1), lying along +x, slots cut in it; then turned to angle a and bent
// back towards the hub by the dish
function spokeGeometry( r0, r1, w0, w1, t, slots, ang, dishAt ) {

	const sh = new THREE.Shape();
	const h0 = w0 / 2, h1 = w1 / 2, cr = Math.min( h1, 0.008 );
	sh.moveTo( r0, - h0 ); sh.lineTo( r1 - cr, - h1 ); sh.quadraticCurveTo( r1, - h1, r1, - h1 + cr ); sh.lineTo( r1, h1 - cr ); sh.quadraticCurveTo( r1, h1, r1 - cr, h1 ); sh.lineTo( r0, h0 ); sh.lineTo( r0, - h0 );
	if ( slots ) {

		const L = r1 - r0, sl = L * 0.6 / slots, x0 = r0 + L * 0.18;
		for ( let i = 0; i < slots; i ++ ) {

			const cx = x0 + ( i + 0.5 ) * ( L * 0.64 / slots ), u = ( cx - r0 ) / L, hw = ( h0 + ( h1 - h0 ) * u ) * 0.42, hl = sl * 0.32;
			const p = new THREE.Path(); p.absellipse( cx, 0, Math.max( hl, hw ), hw, 0, TAU, true ); sh.holes.push( p );

		}

	}

	const g = new THREE.ExtrudeGeometry( sh, { depth: t, bevelEnabled: true, bevelThickness: Math.min( 0.003, t * 0.3 ), bevelSize: Math.min( 0.003, w1 * 0.1 ), bevelSegments: 3, curveSegments: 16 } );
	g.translate( 0, 0, - t / 2 );
	g.rotateZ( ang );
	const p = g.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) { const x = p.getX( i ), y = p.getY( i ); p.setZ( i, p.getZ( i ) + dishAt( Math.hypot( x, y ) ) ); }
	g.computeVertexNormals();
	return g;

}

function roundRect( w, h, r ) {

	const s = new THREE.Shape(), x = - w / 2, y = - h / 2;
	s.moveTo( x + r, y ); s.lineTo( x + w - r, y ); s.quadraticCurveTo( x + w, y, x + w, y + r ); s.lineTo( x + w, y + h - r ); s.quadraticCurveTo( x + w, y + h, x + w - r, y + h );
	s.lineTo( x + r, y + h ); s.quadraticCurveTo( x, y + h, x, y + h - r ); s.lineTo( x, y + r ); s.quadraticCurveTo( x, y, x + r, y );
	return s;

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

	// materials
	const rimMat = S.mat === 'wood'
		? new THREE.MeshStandardMaterial( { map: T.wood, roughness: 0.32, metalness: 0, color: 0xffffff } )
		: S.mat === 'suede'
			? new THREE.MeshStandardMaterial( { color: 0x232325, roughness: 1, bumpMap: T.suede, bumpScale: 0.6 } )
			: new THREE.MeshStandardMaterial( { color: 0x17171a, roughness: 0.58, bumpMap: T.grain, bumpScale: 0.9 } );
	if ( rimMat.bumpMap ) { rimMat.bumpMap = rimMat.bumpMap.clone(); rimMat.bumpMap.repeat.set( 1, 2 ); rimMat.bumpMap.needsUpdate = true; }
	const spokeMat = S.brushed
		? new THREE.MeshStandardMaterial( { map: T.brushed, color: 0xffffff, roughness: 0.28, metalness: 0.9 } )
		: S.metal
			? new THREE.MeshStandardMaterial( { color: S.spokeCol, roughness: 0.42, metalness: 0.6 } )
			: new THREE.MeshStandardMaterial( { color: S.spokeCol, roughness: 0.62, metalness: 0.05, bumpMap: T.grain, bumpScale: 0.3 } );
	const padMat = new THREE.MeshStandardMaterial( { color: 0x19191b, roughness: 0.66, bumpMap: T.grain, bumpScale: 0.35 } );
	const metal = new THREE.MeshStandardMaterial( { color: 0xb9bcc2, roughness: 0.3, metalness: 0.9 } );

	// rim with thumb rests just above the side spokes
	const side = S.spokes.filter( s => Math.abs( Math.sin( s[ 0 ] * D2R ) ) < 0.5 ).map( s => s[ 0 ] * D2R );
	const thick = t => {

		let k = 1;
		for ( const sa of side ) {

			const up = sa + ( Math.cos( sa ) > 0 ? 1 : - 1 ) * 0.2; // 11 degrees above the spoke, towards 12 o'clock
			let d = Math.atan2( Math.sin( t - up ), Math.cos( t - up ) );
			k += S.thumb * Math.exp( - ( d * d ) / 0.012 );

		}

		return k;

	};

	const rim = new THREE.Mesh( rimGeometry( R, a, b, thick ), rimMat );
	g.add( rim );

	// stitching: two rows of short stitches on the inner seam of a leather rim (tiny instanced boxes)
	if ( S.st != null && S.mat !== 'wood' ) {

		const segs = 150, rows = [ - 0.3, 0.3 ];
		const st = new THREE.InstancedMesh( new THREE.BoxGeometry( 0.0042, 0.0011, 0.0011 ), new THREE.MeshStandardMaterial( { roughness: 0.8 } ), segs * rows.length );
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
		let k = 0;
		for ( const fr of rows ) for ( let i = 0; i < segs; i ++ ) {

			const t = ( i + 0.5 ) / segs * TAU, f = Math.PI + fr, s = thick( t ) * 1.03;
			const r = R + a * s * Math.cos( f ), z = b * s * Math.sin( f );
			e.set( 0, 0, t + Math.PI / 2 ); q.setFromEuler( e );
			m.compose( new THREE.Vector3( r * Math.cos( t ), r * Math.sin( t ), z ), q, new THREE.Vector3( 1, 1, 1 ) );
			st.setMatrixAt( k, m );
			// BMW M: blue, violet, red on the rim's lower part
			let c = S.st;
			if ( S.m ) { const d = Math.atan2( Math.sin( t + Math.PI / 2 ), Math.cos( t + Math.PI / 2 ) ); if ( Math.abs( d ) < 0.3 ) c = d < - 0.1 ? 0x5bb7ea : d < 0.1 ? 0x3b3b9c : 0xd6232a; }
			st.setColorAt( k, col.setHex( c ) );
			k ++;

		}

		g.add( st );

	}

	// rally wheels: the 12 o'clock stripe
	if ( S.mark ) {

		const band = new THREE.Mesh( rimGeometry( R, a * 1.04, b * 1.04, () => 1, 192, 20 ), new THREE.MeshStandardMaterial( { color: S.mark, roughness: 0.6 } ) );
		const p = band.geometry.attributes.position, idx = [];
		const full = band.geometry.index.array;
		for ( let i = 0; i < full.length; i += 3 ) { const v = full[ i ]; const t = Math.atan2( p.getY( v ), p.getX( v ) ); if ( Math.abs( t - Math.PI / 2 ) < 0.075 ) idx.push( full[ i ], full[ i + 1 ], full[ i + 2 ] ); }
		band.geometry.setIndex( idx );
		g.add( band );

	}

	// spokes, bent back from the rim to the hub
	const hubR = S.hub.k === 'pad' ? Math.min( S.hub.w, S.hub.h ) * 0.42 : S.hub.r * 0.8;
	const dishAt = r => { const u = Math.min( 1, Math.max( 0, ( r - hubR ) / ( R - hubR ) ) ); const s = u * u * ( 3 - 2 * u ); return - dish * ( 1 - s ); };
	for ( const [ deg, w0, w1, t, slots ] of S.spokes ) {

		const sp = new THREE.Mesh( spokeGeometry( hubR * 0.6, R, w0, w1, t, slots || 0, deg * D2R, dishAt ), spokeMat );
		g.add( sp );
		// silver trims along the side spokes (R34, R32) or the bottom one (R32)
		if ( S.trim && ( S.trimBottom ? deg === - 90 : Math.abs( Math.sin( deg * D2R ) ) < 0.5 ) ) {

			const tr = new THREE.Mesh( spokeGeometry( hubR * 1.15, R - a * 1.4, w0 * 0.42, w1 * 0.46, 0.003, 0, deg * D2R, r => dishAt( r ) + t / 2 + 0.0012 ), new THREE.MeshStandardMaterial( { color: S.trim, roughness: 0.38, metalness: 0.85 } ) );
			g.add( tr );

		}

	}

	// the hub: an airbag / horn pad or a round boss
	const hz = - dish;
	let front = hz;
	if ( S.hub.k === 'pad' ) {

		const { w, h, r, d } = S.hub;
		const geo = new THREE.ExtrudeGeometry( roundRect( w, h, r ), { depth: d - 0.012, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 5, curveSegments: 18 } );
		geo.translate( 0, - h * 0.06, hz - 0.012 );
		g.add( new THREE.Mesh( geo, padMat ) );
		front = hz + d;
		// the seam round the airbag cover
		const seam = new THREE.Mesh( new THREE.ExtrudeGeometry( roundRect( w * 0.82, h * 0.78, r * 0.8 ), { depth: 0.0008, bevelEnabled: false, curveSegments: 18 } ), new THREE.MeshStandardMaterial( { color: 0x0c0c0d, roughness: 0.9 } ) );
		seam.position.set( 0, - h * 0.06, front - 0.0004 ); seam.scale.setScalar( 1 ); g.add( seam );
		const inner = new THREE.Mesh( new THREE.ExtrudeGeometry( roundRect( w * 0.8, h * 0.76, r * 0.78 ), { depth: 0.0012, bevelEnabled: false, curveSegments: 18 } ), padMat );
		inner.position.set( 0, - h * 0.06, front - 0.0004 ); g.add( inner );
		front += 0.0008;

	} else {

		const { r, d } = S.hub;
		const boss = new THREE.Mesh( new THREE.CylinderGeometry( r, r * 1.08, d, 40 ).rotateX( Math.PI / 2 ), padMat );
		boss.position.z = hz + d / 2 - 0.01; g.add( boss );
		front = hz + d - 0.01;
		const cap = new THREE.Mesh( new THREE.CylinderGeometry( r * 0.92, r, 0.008, 40 ).rotateX( Math.PI / 2 ), padMat );
		cap.position.z = front + 0.004; g.add( cap );
		front += 0.008;
		if ( S.hub.ring ) { const ring = new THREE.Mesh( new THREE.TorusGeometry( r * 0.97, 0.0035, 10, 48 ), new THREE.MeshStandardMaterial( { color: S.hub.ring, roughness: 0.3, metalness: 0.9 } ) ); ring.position.z = front - 0.002; g.add( ring ); }
		if ( S.hub.qr ) {

			// a rally wheel's quick release: an aluminium collar behind the boss
			const qr = new THREE.Mesh( new THREE.CylinderGeometry( 0.03, 0.03, 0.05, 32 ).rotateX( Math.PI / 2 ), metal );
			qr.position.z = hz - 0.035; g.add( qr );
			const ring = new THREE.Mesh( new THREE.TorusGeometry( 0.032, 0.004, 10, 40 ), new THREE.MeshStandardMaterial( { color: 0xd8282c, roughness: 0.4, metalness: 0.5 } ) );
			ring.position.z = hz - 0.02; g.add( ring );

		}

	}

	// the column boss behind everything
	const col = new THREE.Mesh( new THREE.CylinderGeometry( 0.032, 0.036, 0.08, 28 ).rotateX( Math.PI / 2 ), padMat );
	col.position.z = hz - 0.05; g.add( col );

	if ( S.badge ) {

		const size = S.hub.k === 'pad' ? Math.min( S.hub.w, S.hub.h ) * ( S.badge === 'volvo' ? 1.05 : 0.42 ) : S.hub.r * 1.5;
		const bm = new THREE.Mesh( new THREE.PlaneGeometry( size, size ), new THREE.MeshStandardMaterial( { map: badge( S.badge ), transparent: true, roughness: 0.35, metalness: 0.3, alphaTest: 0.02 } ) );
		bm.position.set( 0, S.hub.k === 'pad' ? - S.hub.h * 0.06 + ( S.badge === 'volvo' ? 0 : 0 ) : 0, front + 0.0006 );
		bm.renderOrder = 1; g.add( bm );

	}

	// lettering on the bottom spoke (MOMO, NARDI, M, RS2, R32)
	if ( S.sb ) {

		const bot = S.spokes.find( s => s[ 0 ] === - 90 );
		if ( bot ) {

			const c = canvas( 256, 96 ), x = c.getContext( '2d' );
			const fill = S.sb === 'M' ? null : '#d6d8dc';
			x.font = `${S.sb.length > 3 ? 'bold' : 'italic bold'} 64px Arial, Helvetica, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
			if ( fill ) { x.fillStyle = fill; x.fillText( S.sb, 128, 50, 240 ); } else {

				[ '#5bb7ea', '#3b3b9c', '#d6232a' ].forEach( ( cc, i ) => { x.fillStyle = cc; x.save(); x.translate( 80 + i * 18, 48 ); x.transform( 1, 0, - 0.3, 1, 0, 0 ); x.fillRect( - 6, - 30, 12, 60 ); x.restore(); } );
				x.fillStyle = '#e8e8ea'; x.fillText( 'M', 160, 50 );

			}

			const t = new THREE.CanvasTexture( c ); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
			const rr = hubR + ( R - hubR ) * 0.55, wd = Math.min( bot[ 1 ], bot[ 2 ] ) * 0.95;
			const pl = new THREE.Mesh( new THREE.PlaneGeometry( wd, wd * 96 / 256 ), new THREE.MeshStandardMaterial( { map: t, transparent: true, roughness: 0.4, metalness: 0.4, alphaTest: 0.02 } ) );
			pl.position.set( 0, - rr, dishAt( rr ) + bot[ 3 ] / 2 + 0.0035 );
			// tilt it with the spoke's slope
			const sl = ( dishAt( rr + 0.01 ) - dishAt( rr - 0.01 ) ) / 0.02; pl.rotation.x = Math.atan( sl );
			pl.renderOrder = 1; g.add( pl );

		}

	}

	// multifunction buttons on the spokes (M5 E39) or rally button pods (Fabia)
	if ( S.pods ) for ( const p of S.pods ) {

		const an = p.a * D2R, c = Math.cos( an ), s = Math.sin( an ), z = dishAt( p.r ) + 0.012;
		const pod = new THREE.Mesh( new THREE.ExtrudeGeometry( roundRect( 0.03, 0.022 + p.n * 0.004, 0.006 ), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 } ), padMat );
		pod.position.set( c * p.r, s * p.r, z - 0.006 ); g.add( pod );
		for ( let i = 0; i < p.n; i ++ ) {

			const bcol = p.col ? p.col[ i % p.col.length ] : 0x2a2b2e;
			const bt = new THREE.Mesh( new THREE.CylinderGeometry( 0.0045, 0.005, 0.004, 18 ).rotateX( Math.PI / 2 ), new THREE.MeshStandardMaterial( { color: bcol, roughness: 0.4, metalness: 0.2, emissive: p.col ? bcol : 0x000000, emissiveIntensity: p.col ? 0.25 : 0 } ) );
			bt.position.set( c * p.r, s * p.r + ( i - ( p.n - 1 ) / 2 ) * 0.011, z + 0.004 ); g.add( bt );

		}

	}

	// rally button panel: a carbon plate in front of the hub with backlit buttons, rotaries, a small screen and the logo
	if ( S.panel ) {

		const P = S.panel, z0 = hz + S.hub.d - 0.01 + P.z;
		const sh = roundRect( P.w, P.h, P.h * 0.32 );
		const cbm = new THREE.MeshStandardMaterial( { map: T.carbon, roughness: 0.35, metalness: 0.2 } );
		const plate = new THREE.Mesh( new THREE.ExtrudeGeometry( sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 14 } ), cbm );
		plate.position.z = z0 - 0.008; g.add( plate );
		// UVs of an extruded shape are in metres: scale the carbon down
		plate.geometry.attributes.uv.array.forEach( ( v, i, arr ) => { arr[ i ] = v * 12; } );
		const bg = new THREE.CylinderGeometry( 0.0068, 0.0075, 0.005, 20 ).rotateX( Math.PI / 2 );
		for ( const [ bx, by, bc ] of P.btn ) {

			const bt = new THREE.Mesh( bg, new THREE.MeshStandardMaterial( { color: bc, roughness: 0.45, emissive: bc, emissiveIntensity: 0.35 } ) );
			bt.position.set( bx, by, z0 + 0.0045 ); g.add( bt );
			const bz = new THREE.Mesh( new THREE.TorusGeometry( 0.0076, 0.0012, 6, 20 ), metal ); bz.position.set( bx, by, z0 + 0.002 ); g.add( bz );

		}

		if ( P.knobs ) for ( const [ kx, ky ] of P.knobs ) {

			const kn = new THREE.Mesh( new THREE.CylinderGeometry( 0.0085, 0.0095, 0.01, 18 ).rotateX( Math.PI / 2 ), new THREE.MeshStandardMaterial( { color: 0x1a1b1d, roughness: 0.5, metalness: 0.4 } ) );
			kn.position.set( kx, ky, z0 + 0.006 ); g.add( kn );
			const dot = new THREE.Mesh( new THREE.BoxGeometry( 0.0016, 0.006, 0.001 ), new THREE.MeshStandardMaterial( { color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 } ) );
			dot.position.set( kx, ky + 0.004, z0 + 0.0113 ); g.add( dot );

		}

		if ( P.screen ) {

			const [ sx, sy, sw, shh ] = P.screen;
			const sc = new THREE.Mesh( new THREE.PlaneGeometry( sw, shh ), new THREE.MeshStandardMaterial( { color: 0x0a1018, emissive: 0x2a5d8a, emissiveIntensity: 0.25, roughness: 0.15 } ) );
			sc.position.set( sx, sy, z0 + 0.0006 ); g.add( sc );

		}

		if ( P.logo ) {

			const lw = P.w * 0.32;
			const lg = new THREE.Mesh( new THREE.PlaneGeometry( lw, lw ), new THREE.MeshStandardMaterial( { map: badge( P.logo ), transparent: true, roughness: 0.35, metalness: 0.3, alphaTest: 0.02 } ) );
			lg.position.set( 0, P.screen ? - 0.022 : 0.004, z0 + 0.0007 ); if ( P.screen ) lg.scale.setScalar( 0.6 ); lg.renderOrder = 1; g.add( lg );

		}

	}

	g.traverse( o => { if ( o.isMesh ) { o.castShadow = false; o.receiveShadow = true; o.userData.sh = 1; } } );
	return g;

}
