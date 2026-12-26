// The rescue mode's rules with no scene in them (Martin, 26 Dec 2026): the two homes, the callouts, what a knock costs, the patient. Notes: .claude/rules/rescue.md
const F = ( ox, oz, ux, uz ) => { const l = Math.hypot( ux, uz ); ux /= l; uz /= l; return { at: ( s, t ) => [ ox + ux * s - uz * t, oz + uz * s + ux * t ], u: [ ux, uz ], n: [ - uz, ux ] }; };
const LK = F( - 1448.23, 554.57, 0.841, - 0.541 ), RT = F( - 1828, 3838, 0.816, 0.579 ); // the same axes as scripts/landmarks/town4.py
const pose = ( f, s, t, dx, dz ) => { const [ x, z ] = f.at( s, t ); return { x, z, yaw: Math.atan2( dx, dz ) }; };

// bay: where the vehicle stands and the callout starts; gate: the open bay beside it with the pillar; out: a point on the forecourt; near: where the menu puts a player who still has to find it
export const SITES = {
	fire: { id: 'fire', car: 'scania', name: 'Lilleküla päästekomando', y: 5.7, bay: pose( LK, 34.15, 8.25, - LK.n[ 0 ], - LK.n[ 1 ] ), gate: pose( LK, 29.4, 7.6, - LK.n[ 0 ], - LK.n[ 1 ] ), out: pose( LK, 31.8, - 1.5, LK.n[ 0 ], LK.n[ 1 ] ), near: { x: - 1290, z: 440 }, cam: [ ...LK.at( 25.5, - 12.5 ), 7.6 ] },
	med: { id: 'med', car: 'sprinter', name: 'Tallinna Kiirabi, Retke tee 1', y: 21.45, bay: pose( RT, 40, 4.4, RT.u[ 0 ], RT.u[ 1 ] ), gate: pose( RT, 40, 9.2, RT.u[ 0 ], RT.u[ 1 ] ), out: pose( RT, 47.5, 6.8, - RT.u[ 0 ], - RT.u[ 1 ] ), near: { x: - 1868, z: 3800 }, cam: [ ...RT.at( 55, - 3.5 ), 23.4 ] },
};

// the emergency departments an ambulance takes the patient to (the last street of the navigator before each door)
export const HOSPITALS = [
	{ id: 'perh', name: 'Regionaalhaigla EMO', x: - 2143, z: 4417 },
	{ id: 'itk', name: 'Ida-Tallinna Keskhaigla EMO', x: 807.3, z: 985.7 },
	{ id: 'ltkh', name: 'Lääne-Tallinna Keskhaigla', x: - 2735.8, z: 799.7 },
];
export const hospitalFor = ( x, z ) => HOSPITALS.reduce( ( a, h ) => Math.hypot( h.x - x, h.z - z ) < Math.hypot( a.x - x, a.z - z ) ? h : a );

// Fixed callouts: each its own leaderboard ('resc.<id>'). The streets are real, the events are made up, so no house number is named
// what: house (a burning house front), car (a burning car), crash (two cars), ill (a patient)
export const JOBS = [
	{ id: 'f1', site: 'fire', what: 'house', name: 'Korter põleb', street: 'Telliskivi tänav', x: - 971.5, z: - 45 },
	{ id: 'f2', site: 'fire', what: 'car', name: 'Auto põleb', street: 'Mustamäe tee', x: - 2743.8, z: 2437.3 },
	{ id: 'f3', site: 'fire', what: 'house', name: 'Laohoone põleb', street: 'Põhja puiestee', x: 490.1, z: - 821.2 },
	{ id: 'f4', site: 'fire', what: 'crash', name: 'Avarii, inimene kinni', street: 'Õismäe tee', x: - 5686.1, z: 2421.1 },
	{ id: 'm1', site: 'med', what: 'ill', name: 'Rindkerevalu', street: 'Eduard Vilde tee', x: - 3596.7, z: 3590.7 },
	{ id: 'm2', site: 'med', what: 'ill', name: 'Rattur kukkus', street: 'Sõpruse puiestee', x: - 2052.1, z: 3258.5 },
	{ id: 'm3', site: 'med', what: 'crash', name: 'Avarii', street: 'Pärnu maantee', x: - 137.9, z: 2907.6 },
	{ id: 'm4', site: 'med', what: 'ill', name: 'Allergiahoog', street: 'Männiku tee', x: - 1198.4, z: 6509.9 },
];
export const boardOf = j => 'resc.' + j.id;
export const JOB = Object.fromEntries( JOBS.map( j => [ j.id, j ] ) );
export const jobsOf = site => JOBS.filter( j => j.site === site );
const RANDOM = { fire: [ [ 'house', 'Korter põleb' ], [ 'car', 'Auto põleb' ], [ 'crash', 'Avarii, inimene kinni' ], [ 'house', 'Kuur põleb' ] ], med: [ [ 'ill', 'Rindkerevalu' ], [ 'ill', 'Kõrge palavik' ], [ 'crash', 'Avarii' ], [ 'ill', 'Kukkumine trepil' ], [ 'ill', 'Hingamisraskus' ] ] };
// a random callout for XP: a street address 0.9 .. 4 km from the station ( addr: [ { x, z, s: street } ] ), no board
export function randomJob( site, addr, rnd = Math.random ) {

	const S = SITES[ site ], L = addr.filter( q => { const d = Math.hypot( q.x - S.bay.x, q.z - S.bay.z ); return d > 900 && d < 4000; } );
	if ( ! L.length ) return null;
	const q = L[ Math.floor( rnd() * L.length ) ], [ what, name ] = RANDOM[ site ][ Math.floor( rnd() * RANDOM[ site ].length ) ];
	return { id: null, site, what, name, street: q.s, x: q.x, z: q.z };

}

export const STOP_R = 11, STOP_KMH = 4, STOP_S = 0.7; // the box: this near, this slow, this long
export const WORK_S = { house: 5.5, car: 4.5, crash: 5, ill: 4.5 }; // the crew at work; the clock stands
export const KNOCK = 3, KNOCK_MIN = 0.16, KNOCK_GAP = 1.2, ROLL = 6; // seconds for a knock, from how hard (vehicle.impact), how far apart; seconds for a roll-over
export const DRIVE_G = 0.5; // sideways g a patient lies through without harm

// The patient on the way to hospital: 100 at the start. A knock takes 6..20, a bend over DRIVE_G or a stamp on the brake a few a second, time a little.
// What is missing at the door costs time: `lossS`. At 0 the callout is lost
export function patientStep( c, dt, latG, brakeG ) {

	const over = Math.max( 0, Math.abs( latG ) - DRIVE_G ), br = Math.max( 0, brakeG - 0.6 );
	return Math.max( 0, c - dt * ( 0.06 + over * 16 + br * 10 ) );

}
export const patientKnock = ( c, imp ) => Math.max( 0, c - ( 6 + 14 * Math.min( 1, imp ) ) );
export const lossS = c => Math.round( ( 100 - c ) * 0.3 * 10 ) / 10;

// the vehicle goes into the garage after so many callouts (badges.js RESCUE_CARS)
export class RescueBook {

	constructor( store ) { this.store = store; const s = store.get( 'resc', null ) || {}; this.f = { fire: 0, med: 0, ...s.f }; this.n = { fire: 0, med: 0, ...s.n }; }
	save() { this.store.set( 'resc', { f: this.f, n: this.n } ); }
	found( site ) { return !! this.f[ site ]; }
	find( site ) { if ( this.f[ site ] ) return false; this.f[ site ] = 1; this.save(); return true; }
	done( site ) { return this.n[ site ] || 0; }
	add( site ) { this.n[ site ] = this.done( site ) + 1; this.save(); return this.n[ site ]; }

}
