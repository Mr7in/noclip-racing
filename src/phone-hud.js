// The driving HUD on a touch screen (Martin, 23 Dec 2026: "too noisy, too many elements overlap").
// One rule: a place on the screen holds ONE card. pick() says which; phone-hud.css hides the rest by #hud's data attributes.
//   a  the card slot: upright under the pause button and the status strip, on its side the left column
//   b  the second row under it: only the navigator, when something that cannot wait holds a
//   n  the notice in the middle (new car, zoo train, start prompt, replay offer): the most important one alone
// On its side the phone has the top centre free: the mode box (#mode) and the achievement stand there and are not in a.

export const ZONE_SECS = 6; // how long "you are in a drift area" holds the slot before the next goal gets it back

// s: { land, ach, mode: '' | 'run' | 'live' | 'zone', zoneT, task, nav, song, goal, unlock, zoo, prompt, replay }
export function pick( s ) {

	const zone = s.mode === 'zone', busy = s.mode && ! zone;
	const top = s.land ? '' : s.ach ? 'ach' : busy ? 'mode' : '';
	const rest = s.task ? 'task' : s.nav ? 'nav' : ! s.land && zone && s.zoneT < ZONE_SECS ? 'mode' : s.song ? 'song' : s.goal ? 'goal' : ! s.land && zone ? 'mode' : '';
	const a = top || rest;
	return { a, b: s.nav && a !== 'nav' ? 'nav' : '', n: s.unlock ? 'unlock' : s.zoo ? 'zoo' : s.prompt ? 'prompt' : s.replay ? 'replay' : '' };

}

const CARD = { ach: 'achn', mode: 'mode', task: 'ctask', nav: 'navcard', song: 'np', goal: 'goal' };

const NOTE = { unlock: 'unlock', zoo: 'zprompt', prompt: 'cprompt', replay: 'rp-offer' };
const PANELS = [ 'ofr', 'resc' ];

export class PhoneHud {

	// place( y ): puts the notices, toasts and XP lines at y; $: element by id, game: Game (run, banner), auto(): the gearbox shifts by itself
	constructor( { $, game, auto, place } ) { Object.assign( this, { $, game, auto, place, T: 0, zoneT: 0, free: 0, key: '', now: { a: '', b: '', n: '' } } ); }

	update( dt ) {

		if ( ( this.T -= dt ) > 0 ) return;
		const step = 0.1 - this.T; this.T = 0.1;
		const $ = this.$, on = id => $( id ).classList.contains( 'on' ), shown = $( 'mode' ).style.display === 'block';
		const mode = ! shown ? '' : this.game.run ? 'run' : this.game.banner === 'zone' ? 'zone' : 'live';
		this.zoneT = mode === 'zone' ? this.zoneT + step : mode === '' ? 0 : this.zoneT;
		const p = pick( { land: innerWidth > innerHeight, mode, zoneT: this.zoneT, ach: on( 'achn' ), task: on( 'ctask' ), nav: on( 'navcard' ), song: on( 'np' ), goal: on( 'goal' ),
			unlock: on( 'unlock' ), zoo: on( 'zprompt' ), prompt: on( 'cprompt' ), replay: on( 'rp-offer' ) } );
		if ( p.b ) { const r = $( CARD[ p.a ] ).getBoundingClientRect(), y = Math.round( Math.max( 62, r.bottom ) + 6 ) + 'px'; if ( y !== this.row ) document.body.style.setProperty( '--hrow', this.row = y ); }
		const auto = !! this.auto(), key = p.a + '|' + p.b + '|' + p.n + '|' + auto;
		if ( key !== this.key ) {

			this.key = key; this.now = p;
			const d = document.body.dataset;
			d.ha = p.a; d.hb = p.b; d.hn = p.n;
			document.body.classList.toggle( 'autobox', auto );

		}

		// the 4x4's and the rescue vehicles' panel (26 Dec 2026): the row under the cards, everything else goes under it
		const row = this.cards() + 'px'; if ( row !== this.pan && PANELS.some( id => this.low( id ) ) ) document.body.style.setProperty( '--hpan', this.pan = row );
		if ( p.n || on( 'fd-xp' ) || on( 'fd-bk' ) || $( 'xpfeed' ).firstChild || $( 'toast' ).style.opacity === '1' ) this.place( this.slot() );
		// the marks' labels in the world stay under all of it; on its side also under the left column and the map
		this.free = Math.max( this.slot(), innerWidth > innerHeight ? 134 : 0, p.n ? this.low( NOTE[ p.n ] ) + 6 : 0, $( 'toast' ).style.opacity === '1' ? this.low( 'toast' ) + 6 : 0, this.low( 'fdmeters' ) + 6 );

	}

	low( id ) { const e = this.$( id ), r = e && e.getBoundingClientRect(); return r && r.height ? r.bottom : 0; }

	// the first free row under the top of the screen, for toasts, XP lines and notices
	slot() { return Math.round( Math.max( this.cards(), ...PANELS.map( id => this.low( id ) + 8 ) ) ); }

	// the first row under the cards
	cards() {

		const low = id => this.low( id );
		if ( innerWidth > innerHeight ) return Math.round( Math.max( 4, low( 'mode' ), this.$( 'achn' ).classList.contains( 'on' ) ? low( 'achn' ) : 0 ) + 8 );
		const p = this.now;
		return Math.round( Math.max( 146, p.a ? low( CARD[ p.a ] ) : 0, p.b ? low( CARD[ p.b ] ) : 0 ) + 8 );

	}

}
