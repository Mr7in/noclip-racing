// One colour language for everything a player can drive to (Martin, 9 Dec 2026: "every kind of place its own colour, on the
// light pillars, the maps, the menus and the leaderboards, so you can find your way by colour"). The pillar in the city, its
// label, the minimap / big map marker, the discipline tile, the event card and the leaderboard row all read their colour here.
// Colour never works alone: every kind also has its own icon (colour-blind players, and the label names the kind in words).
// Yellow is the fuel stations' (Martin's pick); the menu focus stays the warmer --ui-focus.

export const KINDS = {
	circuit: { col: '#9b6bff', name: 'Ringrada', act: 'Peatu ringis, et alustada' },
	gym: { col: '#2fd6d0', name: 'Vigursõit', act: 'Peatu ringis, et alustada' },
	sprint: { col: '#43d16a', name: 'Sprint', act: 'Peatu ringis, et alustada' },
	drift: { col: '#ff4f9a', name: 'Drift', act: 'Peatu ringis: 3-2-1 ja 4 minutit' },
	drag: { col: '#ff8f1f', name: 'Kiirendus', act: '' }, // amber like the start lights; no pillar, it starts from the menu (src/drag.js)
	drone: { col: '#7fe3ff', name: 'Droon', act: '' }, // pale cyan like its screen; no pillar: T, the pause menu or the menu (src/drone.js)
	view: { col: '#3b9dff', name: 'Vaatekoht', act: 'Peatu ringi keskel' },
	jump: { col: '#f4f7fb', name: 'Hüpe', act: 'Peatu ringis: auto viiakse torni tippu' }, // white: the ski jump (src/skijump.js)
	off: { col: '#c98d4b', name: 'Maastik', act: 'Peatu ringis, et alustada' }, // sand brown: the 4x4 trails (src/offroad.js)
	fb: { col: '#c8f03c', name: 'Jalgpall', act: 'Peatu ringis: 2 minutit, löö väravaid' }, // lime: car football in A. Le Coq Arena (src/football.js)
	fuel: { col: '#ffc400', name: 'Tankla', act: 'Peatu katuse all' },
	charge: { col: '#22e07a', name: 'Laadija', act: 'Peatu laadimiskohal elektriautoga' }, // green square with a bolt (map.js drawPoi; was pale mint, 21 Dec 2026): EV chargers (src/charge-stations.js)
	wash: { col: '#2f9bff', name: 'Pesula', act: 'Sõida sisse või peatu boksis' }, // blue drop with waves on the maps: water (src/wash.js)
	shop: { col: '#b8c2d0', name: 'Töökoda', act: 'Sõida uksest sisse' }, // steel; on the maps a dark hexagon (a nut) with an amber edge and a spanner: car repair workshops, the tuning shops (src/workshops.js)
	dealer: { col: '#e8edf5', name: 'Autoesindus', act: 'Peatu esinduse ukse ees' }, // white disc with a car on the maps: the brands' collection (src/dealers.js)
	gig: { col: '#8a2be2', name: 'Kontsert', act: 'Sõida lava ette ja pargi murule' }, // purple disc with a note on the maps: Lil Pilla Palla at Lauluväljak (src/concert.js)
	food: { col: '#ff4a1c', name: 'Söögikoht', act: 'Peatu söögikoha ees' }, // red-orange disc with fork and knife on the maps
	cam: { col: '#f4f6f8', name: 'Kiiruskaamera', act: 'Sõida mööda nii kiiresti kui julged' }, // white box with a lens on the maps: the real cameras (src/speedcams.js)
	courier: { col: '#ff7a1a', name: 'Polt', act: 'Vii toit kliendile' }, // the courier firm (courier.js POLT)
	token: { col: '#3b9dff', name: 'Linnamärk', act: 'Sõida märgist läbi' },
	fire: { col: '#ff2d20', name: 'Päästekomando', act: 'Sõida garaaži: väljakutse' }, // Lilleküla fire station (src/rescue.js)
	med: { col: '#ff9d2e', name: 'Kiirabibaas', act: 'Sõida garaaži: väljakutse' }, // Tallinna Kiirabi's main base
	patrol: { col: '#e5484d', name: 'Kaardipatrull', act: 'Vajuta B: kas viga on parandatud?' }, // map faults (main.js patrol, 14 Dec 2026)
};

export const DONE_COL = '#9aa3ae'; // a place you have already been to (viewpoints, fuel stations, food places): grey, not green

export const kindCol = ( k, done = false ) => done ? DONE_COL : ( KINDS[ k ] || KINDS.circuit ).col;

// the icons (48 x 48, stroked with currentColor like the menu's)
const P = {
	fire: '<path d="M25 5c2 8 11 11 11 22a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 3-4 5-9 4-16z"/><path d="M24 39c-4 0-5-3-5-5 0-3 3-4 5-8 2 4 5 5 5 8 0 2-1 5-5 5z"/>',
	med: '<path d="M5 14h24v20H5zM29 20h7l7 7v7H29M17 18v10M12 23h10"/><circle cx="13" cy="37" r="3.5"/><circle cx="36" cy="37" r="3.5"/>',
	circuit: '<path d="M10 34C5 24 12 10 24 10s15 4 14 12-8 6-8 12 8 6 8 6"/>',
	off: '<path d="M4 38c6 0 7-9 13-9s6 5 11 5 8-14 16-14"/><circle cx="15" cy="18" r="8"/><circle cx="15" cy="18" r="2.4"/>',
	drag: '<path d="M16 5h16v38H16z"/><circle cx="24" cy="13" r="3.6"/><circle cx="24" cy="24" r="3.6"/><circle cx="24" cy="35" r="3.6"/>',
	drone: '<rect x="18" y="19" width="12" height="10" rx="2"/><path d="M18 21L11 14M30 21l7-7M18 27l-7 7M30 27l7 7"/><circle cx="10" cy="13" r="5"/><circle cx="38" cy="13" r="5"/><circle cx="10" cy="35" r="5"/><circle cx="38" cy="35" r="5"/>',
	sprint: '<circle cx="10" cy="36" r="4"/><circle cx="38" cy="12" r="4"/><path d="M13 33Q30 30 24 24T35 15" stroke-dasharray="4 3.5"/>',
	gym: '<path d="M19 9h10l8 27H11zM15.5 21h17M13 30h22M6 40h36"/>',
	drift: '<circle cx="24" cy="24" r="16" stroke-dasharray="4 3.5"/><path d="M13 32Q22 10 36 28"/><path d="M33 22l3 6-6 1"/>',
	view: '<path d="M24 43C12 29 11 14 24 7c13 7 12 22 0 36z"/><circle cx="24" cy="21" r="5"/>',
	jump: '<path d="M8 9v6l14 14h6M6 40c10-2 20-8 32-22"/><circle cx="38" cy="10" r="3"/>',
	wash: '<path d="M6 34h36M10 34l3-10h22l3 10M14 24l3-7h14l3 7"/><circle cx="15" cy="38" r="3"/><circle cx="33" cy="38" r="3"/><path d="M14 6v4M24 4v6M34 6v4"/>',
	fb: '<circle cx="24" cy="24" r="17"/><path d="M24 15l8.5 6.2-3.2 10h-10.6l-3.2-10zM24 7v8M40.2 18.8l-7.7 2.4M34 37.8l-4.7-6.6M14 37.8l4.7-6.6M7.8 18.8l7.7 2.4"/>',
	charge: '<path d="M27 5L11 27h11l-3 16 18-24H25z"/>',
	dealer: '<path d="M7 31v-6l5-3 4-8h16l5 8 4 3v6zM12 22h25"/><circle cx="15" cy="32" r="4"/><circle cx="34" cy="32" r="4"/>',
	gig: '<path d="M4 40Q24 2 44 40M21 34V17l11-3v16"/><circle cx="17" cy="34" r="4"/><circle cx="28" cy="30" r="4"/>',
	fuel: '<rect x="9" y="8" width="20" height="32" rx="2.5"/><path d="M13 14h12v8H13zM6 40h26M29 26h4a3 3 0 0 1 3 3v6a3 3 0 0 0 6 0V18l-5-5"/>',
	food: '<path d="M8 22a16 11 0 0 1 32 0z"/><path d="M7 27h34M9 33h30a3 3 0 0 1-3 4H12a3 3 0 0 1-3-4z"/>',
	cam: '<rect x="6" y="14" width="36" height="24" rx="4"/><circle cx="21" cy="26" r="7"/><path d="M33 21h4"/>',
	courier: '<rect x="8" y="14" width="22" height="18" rx="2"/><path d="M30 20h6l5 6v6H30M14 36a3 3 0 1 0 0.1 0M34 36a3 3 0 1 0 0.1 0"/>',
	shop: '<path d="M31 6a9 9 0 0 0-8.6 11.8L7 33.2a4 4 0 0 0 0 5.8l2 2a4 4 0 0 0 5.8 0L30.2 25.6A9 9 0 0 0 42 17l-6 6-7-1.5L27.5 14.5l6-6A9 9 0 0 0 31 6z"/>',
	token: '<path d="M10 8h28v14c0 10-6 16-14 20C16 38 10 32 10 22z"/>',
	patrol: '<circle cx="21" cy="21" r="12"/><path d="M30 30l11 11M21 14v8M21 27v1"/>',
};
P.step = P.view;

export const kindIcon = k => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${P[ k ] || P.circuit}</svg>`;

// CSS: --k-<kind> on :root, and [data-k=<kind>] sets --k for the element and its children (ui.css uses var(--k))
export function kindCSS() {

	if ( typeof document === 'undefined' || document.getElementById( 'kind-css' ) ) return;
	const s = document.createElement( 'style' );
	s.id = 'kind-css';
	s.textContent = ':root{' + Object.entries( KINDS ).map( ( [ k, v ] ) => `--k-${k}:${v.col};` ).join( '' ) + `--k-done:${DONE_COL};}` +
		Object.keys( KINDS ).map( k => `[data-k="${k}"]{--k:var(--k-${k})}` ).join( '' ) + '[data-k="done"]{--k:var(--k-done)}';
	document.head.append( s );

}
