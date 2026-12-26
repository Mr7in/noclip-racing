// What the car's world sounds like (Martin, 22 Dec 2026: "more sound: foliage, effects, hits on different surfaces, driving on
// different materials; a richer world"). Recordings only, in their own sprite (public/audio/world.mp3, loaded after the start;
// cuts in scripts/audio/fx.json with "sprite": "world", packed by `python3 scripts/audio/pack.py --world`):
//   rolling   ras asphalt, rcb setts, rgv gravel, rdt earth and sand, rgr grass: each wheel on the ground counts for its own
//             surface, so two wheels on a verge are half gravel, half asphalt
//   stones    peb: thrown at the floor and the arches on gravel and earth, and for a second or two after, off the tread
//   suspension  thp: a wheel pushed up fast (kerbs, holes, rails) and a landing
//   scrapes   scm metal, scs stone: as long as the body slides along a wall, a rail, a car or the ground
//   foliage   bsh / rgr / twg: hedges, bushes, low branches driven through; twg, bsh, lvs: a tree that is hit, its leaves coming down after
//   debris    deb plaster and stone, jnk loose metal: what falls after a hard hit
// The audio engine (main.js `audio`) owns the context, the takes (vary: never the same twice) and the looped slots (slotRun).

// world.surface: 0 grass, 1 asphalt, 2 paving, 3 gravel road, 4 setts, 5 sand or earth road, 6 grass track, 7 hard ground, 15 ice
export const KIND = [ 'grass', 'asphalt', 'asphalt', 'gravel', 'setts', 'earth', 'grass', 'earth' ];
KIND[ 15 ] = 'asphalt'; // ice: a quiet, smooth roll
// each family: its takes, its level at full speed, the speed (m/s) it is full at, how fast it comes in (exponent), low-pass standing / fast
export const ROLL = {
	asphalt: { g: 'ras', v: 0.42, full: 38, e: 1.3, lp: [ 900, 5200 ] },
	setts: { g: 'rcb', v: 0.95, full: 17, e: 0.8, lp: [ 1400, 7000 ] },
	gravel: { g: 'rgv', v: 0.72, full: 20, e: 0.8, lp: [ 2600, 9500 ] },
	earth: { g: 'rdt', v: 0.6, full: 20, e: 0.9, lp: [ 1200, 5200 ] },
	grass: { g: 'rgr', v: 0.42, full: 20, e: 0.9, lp: [ 1300, 4200 ] },
};
const clamp01 = x => Math.max( 0, Math.min( 1, x ) );

// the share of each family under the wheels: { grass: 0.5, asphalt: 0.5 }; wheels in the air count for nothing
export function shares( wheels, out = {} ) {

	for ( const k in ROLL ) out[ k ] = 0;
	for ( const w of wheels ) if ( w.contact ) out[ KIND[ w.surf ?? 1 ] || 'grass' ] += 1 / wheels.length;
	return out;

}

export function rollLevel( kind, share, speed ) {

	const R = ROLL[ kind ];
	return share <= 0 || speed < 0.4 ? 0 : R.v * Math.sqrt( share ) * Math.pow( clamp01( speed / R.full ), R.e );

}

// a wheel's knock: up = how fast the spring is pressed together (m/s). 0 = nothing to hear
export function knock( up, speed ) { return up < 0.9 || speed < 2 ? 0 : clamp01( ( up - 0.9 ) / 2.2 ) * ( 0.55 + 0.45 * clamp01( speed / 20 ) ); }

export class WorldSounds {

	constructor( audio, world ) {

		this.a = audio; this.world = world; this.ready = false;
		this.sh = {}; this.dust = 0; this.pebT = 0; this.air = 0; this.lens = [ null, null, null, null ]; this.knockT = 0; this.bushT = 0; this.bush = [ - 1, - 1 ]; this.leaf = 0; this.scr = 0; this.scrKind = 'wall';

	}

	// after the start, like the ambience
	async load() {

		const a = this.a, W = a.am && a.am.world;
		if ( ! W || this.loading ) return;
		this.loading = true;
		try {

			const buf = await a.sprite( W.file );
			for ( const [ n, m ] of Object.entries( W.seg ) ) a.bufs[ n ] = a.slice( buf, m, W.sr );

		} catch { this.loading = false; return; }

		// the meadow joins the ambience (main.js ambience(), which owns its level)
		if ( a.bufs.amb_meadow ) {

			const src = a.ctx.createBufferSource(), g = a.ctx.createGain(); src.buffer = a.bufs.amb_meadow; src.loop = true; g.gain.value = 0;
			src.connect( g ).connect( a.ambG ); src.start( 0, Math.random() * src.buffer.duration ); this.meadow = { src, g };

		}

		a.takeC = {}; // the take lists were made before these came
		this.roll = {};
		for ( const k in ROLL ) this.roll[ k ] = a.slot( ROLL[ k ].g, ROLL[ k ].lp[ 0 ] );
		this.metal = a.slot( 'scm', 6000 ); this.stone = a.slot( 'scs', 6000 ); this.leaves = a.slot( 'rgr', 7000 );
		this.ready = true;

	}

	// every call of audio.update (menu, pause, replay, driving). wheels: only while the car really drives; a replay gives
	// none and rolls on asphalt
	update( t, speed, slide, mute, wheels ) {

		if ( ! this.ready ) return;
		const a = this.a, S = wheels ? shares( wheels, this.sh ) : null, f = clamp01( speed / 30 );
		for ( const k in ROLL ) {

			const R = ROLL[ k ], lv = S ? rollLevel( k, S[ k ], speed ) : k === 'asphalt' ? rollLevel( k, 1, speed ) : 0;
			a.slotRun( this.roll[ k ], lv * mute, 0.82 + 0.34 * f, t, R.lp[ 0 ] + ( R.lp[ 1 ] - R.lp[ 0 ] ) * f );

		}

		if ( ! wheels || ! mute ) { a.slotRun( this.metal, 0, 1, t ); a.slotRun( this.stone, 0, 1, t ); a.slotRun( this.leaves, 0, 1, t ); this.lens.fill( null ); this.air = 0; this.scr = 0; this.leaf = 0; }

	}

	// once a frame while the car drives
	drive( dt, v, slide ) {

		if ( ! this.ready || ! this.a.ctx || this.a.muted || dt <= 0 ) return;
		const t = this.a.ctx.currentTime, sp = Math.abs( v.speed );
		this.stones( dt, sp, slide ); this.wheels( dt, v, sp ); this.scrape( dt, v, t ); this.foliage( dt, v, sp, t );

	}

	stones( dt, sp, slide ) {

		const loose = ( this.sh.gravel || 0 ) + 0.55 * ( this.sh.earth || 0 );
		// the tread carries stones on to the asphalt and throws them off over the next second or two
		this.dust = Math.max( loose, this.dust - dt * 0.6 );
		if ( this.dust < 0.05 || sp < 4 ) return;
		this.pebT -= dt * this.dust * ( 1.5 + 9 * clamp01( sp / 28 ) + 5 * slide );
		if ( this.pebT > 0 ) return;
		this.pebT = - Math.log( 1 - Math.random() * 0.98 ); // no beat: the gaps are those of rain
		const hard = Math.random();
		this.a.vary( 'peb', ( 0.08 + 0.3 * hard * hard ) * ( 0.4 + 0.6 * clamp01( sp / 25 ) ), 0.3, { pan: Math.random() * 1.4 - 0.7, lp: 2500 + 6000 * hard } );

	}

	wheels( dt, v, sp ) {

		const W = v.wheels, on = W.some( w => w.contact );
		this.knockT -= dt;
		let k = 0, side = 0, surf = 1;
		for ( let i = 0; i < W.length; i ++ ) {

			const w = W[ i ], was = this.lens[ i ];
			if ( w.contact && was !== null ) { const q = knock( w.kick ?? ( was - w.len ) / dt, sp ); if ( q > k ) { k = q; side = i % 2 ? 1 : - 1; surf = w.surf ?? 1; } }
			this.lens[ i ] = w.contact ? w.len : null; if ( w.kick ) w.kick = 0;

		}

		if ( ! on ) { this.air += dt; return; }
		const air = this.air; this.air = 0;
		const soft = KIND[ surf ] !== 'asphalt' && KIND[ surf ] !== 'setts';
		if ( air > 0.28 ) {

			// down again: the whole suspension at once, and what it landed on
			const q = clamp01( air / 1.4 ), g = KIND[ ( W.find( w => w.contact ) || W[ 0 ] ).surf ?? 1 ];
			this.a.vary( 'thp', 0.5 + 0.5 * q, 0.08, { rate: 0.8 } );
			this.a.vary( 'bump', 0.25 + 0.6 * q, 0.08, { rate: 0.8, lp: 1500, delay: 0.015 } );
			if ( g === 'gravel' || g === 'earth' ) this.a.vary( 'deb', 0.2 + 0.4 * q, 0.1, { lp: 5000, delay: 0.03 } );
			if ( g === 'grass' ) this.a.vary( 'bsh', 0.2 + 0.3 * q, 0.1, { rate: 0.8, lp: 3000, delay: 0.02 } );
			this.knockT = 0.3;

		} else if ( k > 0 && this.knockT <= 0 ) { this.a.vary( 'thp', ( soft ? 0.6 : 1 ) * ( 0.16 + 0.6 * k ), 0.12, { rate: soft ? 0.8 : 1, lp: soft ? 1400 : 6000, pan: side * 0.25 } ); this.knockT = soft ? 0.2 : 0.11; }

	}

	// vehicle.js resolve() says how fast the body slides along what it touches (scrapeV) and what that is (scrapeKind)
	scrape( dt, v, t ) {

		const s = v.scrapeV || 0; v.scrapeV = 0;
		if ( s > 1.5 ) { this.scr = Math.max( this.scr * Math.exp( - dt * 9 ), clamp01( s / 22 ) ); this.scrKind = v.scrapeKind; } else this.scr *= Math.exp( - dt * 9 );
		const q = this.scr < 0.02 ? 0 : 0.25 + 0.75 * this.scr, k = this.scrKind, m = k === 'rail' || k === 'metal' || k === 'car' ? 1 : k === 'wall' ? 0.45 : k === 'ground' ? 0.7 : 0, st = k === 'wall' || k === 'ground' ? 1 : 0;
		const on = this.scr < 0.02 ? 0 : 1, r = 0.8 + 0.4 * this.scr;
		this.a.slotRun( this.metal, 0.75 * q * m * on, r, t, 2500 + 5500 * this.scr ); this.a.slotRun( this.stone, 0.9 * q * st * on, r, t, 3000 + 6000 * this.scr );

	}

	foliage( dt, v, sp, t ) {

		this.bushT -= dt; this.leaf *= Math.exp( - dt * 5 );
		if ( this.bushT <= 0 && this.world.bushAt ) {

			this.bushT = 0.05;
			// the two front corners: which side the branches are on is heard
			const fx = Math.sin( v.yaw ), fz = Math.cos( v.yaw ), back = v.speed < 0 ? - 1 : 1;
			for ( let i = 0; i < 2; i ++ ) {

				const sd = i ? 0.8 : - 0.8, b = this.world.bushAt( v.pos.x + fx * 1.7 * back + fz * sd, v.pos.z + fz * 1.7 * back - fx * sd, v.pos.y );
				if ( b >= 0 && sp > 1.2 ) {

					this.leaf = Math.max( this.leaf, clamp01( sp / 14 ) );
					if ( b !== this.bush[ i ] && b !== this.bush[ 1 - i ] ) {

						const q = clamp01( sp / 18 ), pan = i ? - 0.45 : 0.45;
						this.a.vary( 'bsh', 0.25 + 0.6 * q, 0.15, { pan, rate: 0.85 + 0.3 * q } );
						if ( Math.random() < 0.35 + 0.6 * q ) this.a.vary( 'twg', 0.12 + 0.2 * q, 0.2, { pan, rate: 0.7, lp: 3000, delay: Math.random() * 0.12 } );

					}

				}

				this.bush[ i ] = b;

			}

		}

		this.a.slotRun( this.leaves, this.leaf < 0.03 ? 0 : 0.8 * this.leaf, 0.9 + 0.3 * clamp01( sp / 20 ), t, 7000 );

	}

	// a hit (audio.bang), over the crash itself: what breaks off and falls. s 0..1
	hit( s, kind ) {

		if ( ! this.ready ) return;
		const a = this.a, q = clamp01( s );
		if ( kind === 'hedge' ) for ( let i = 0; i < 2; i ++ ) a.vary( 'twg', 0.18 + 0.15 * q, 0.2, { rate: 0.7, lp: 3000, delay: 0.02 + i * 0.07 + Math.random() * 0.05, pan: Math.random() - 0.5 } );
		else if ( kind === 'stone' ) a.vary( 'deb', 0.4 + 0.5 * q, 0.12, { delay: 0.02 } );
		else if ( kind === 'tree' ) {

			// a trunk is a dull heavy thud, never a row of bright dry clicks: four twigs 60 ms apart and the 'wood' takes sounded like
			// a flagpole's rope slapping the mast (Martin, 23 Dec 2026). The branch that breaks is one, low and under the leaves
			a.vary( 'trk', 0.6 + 0.4 * q, 0.1, { rate: 0.85, lp: 2200 + 1800 * q } );
			if ( q > 0.5 ) a.vary( 'twg', 0.22, 0.15, { delay: 0.05 + Math.random() * 0.06, rate: 0.55, lp: 2200 } );
			a.vary( 'bsh', 0.3 + 0.4 * q, 0.12, { delay: 0.03 } );
			a.vary( 'lvs', 0.35, 0.15, { delay: 0.5 + Math.random() * 0.3, lp: 6000 } );

		} else if ( kind === 'wall' && q > 0.3 ) a.vary( 'deb', 0.25 + 0.6 * q, 0.12, { delay: 0.05 } );
		else if ( kind === 'ground' ) a.vary( 'deb', 0.15 + 0.35 * q, 0.12, { delay: 0.02, lp: 3500 } );
		else if ( kind === 'wood' ) a.vary( 'twg', 0.3 + 0.4 * q, 0.15, { delay: 0.05, rate: 0.75 } );
		if ( q > 0.55 && ( kind === 'wall' || kind === 'rail' || kind === 'car' || kind === 'metal' ) ) a.vary( 'jnk', 0.2 + 0.4 * ( q - 0.55 ), 0.1, { delay: 0.12 + Math.random() * 0.1 } );
		if ( q > 0.7 && ( kind === 'wall' || kind === 'car' ) ) a.vary( 'glass', 0.25 + 0.3 * q, 0.1, { delay: 0.04 } );

	}

}
