// The load ladder (22 Dec 2026): in a heavy place the game sets a few costly things aside one at a time, and takes them back
// when there is room again. It stands between the frame and the slower rules: the frame pacer (pacing.js) lowers the rate
// after 2 s of late frames, the resolution scaler answers the GPU's clock every 1.5 s, the tier governor (quality.js) changes
// the whole level after 3 s and compiles shaders doing it. A rung here costs nothing to take or give back: no geometry is
// rebuilt, no shader compiled, no target resized. The idea is linnaring.com's `hold` (claude/linnaring-com-tehnikaanaluus.md).
//
// Judged on the work of a drawn frame (the longer of its JS and the GPU's time, what the pacer gets) against the 60 FPS frame
// (33 ms when the governor has capped the game at 30):
//   - down a rung when the median of a second's frames is over 92 % of it, or more than a sixth of them are over it;
//   - up a rung after `calm` seconds with nine frames in ten under 70 % of it. A rung given back that has to be taken again
//     within 12 s doubles `calm` (8 .. 120 s), so a place that sits on the edge does not flip a rung every few seconds; a
//     minute without a step halves it again.
// One loading hitch is neither: the median of a second does not see it.
// Without the GPU's clock (`blind`: Safari, Firefox, most phones) the work is the frame's JS alone and a slow graphics card
// shows only in the pace: there a second that drew fewer than 57 frames a second (the budget's) counts as over, and a rung
// is given back only while the pace holds. Single late frames do not count: on a 72 Hz phone that runs at 62 every missed
// refresh is a 28 ms gap, and the first version took rungs for those while the game was over 60 (22 Dec 2026, evening).
export class Ladder {

	// rungs: [ { name, can(): bool (worth taking on this tier now), on(), off() } ], lightest loss first
	constructor( rungs, onStep ) {

		this.rungs = rungs; this.onStep = onStep || null;
		this.step = 0; // how many rungs are taken
		this.taken = []; // which
		this.ms = []; this.t = 0; this.quiet = 0; this.calm = 8; this.since = 99; this.steady = 0;

	}

	// the tier's values were just put back by applyDetail (or a benchmark starts): nothing is taken any more
	clear( undo ) {

		if ( undo ) for ( const r of this.taken ) r.off();
		this.taken.length = 0; this.step = 0; this.ms.length = 0; this.t = 0; this.quiet = 0;

	}

	// work: ms of the drawn frame; budget: ms a frame may take; dt: seconds since the last drawn frame; live: driving, not loading
	frame( work, budget, dt, live, blind ) {

		if ( ! live || ! ( work > 0 ) ) { this.ms.length = 0; this.t = 0; return; }
		this.ms.push( work ); this.t += dt; this.since += dt;
		if ( this.t < 1 || this.ms.length < 20 ) return;
		const a = this.ms.sort( ( x, y ) => x - y ), n = a.length;
		let over = 0; for ( let i = n - 1; i >= 0 && a[ i ] > budget; i -- ) over ++;
		const med = a[ n >> 1 ], p90 = a[ Math.floor( n * 0.9 ) ], win = this.t;
		const slow = !! blind && win / n * 1000 > budget * 1.05; // (the pace of the window, where no clock tells the card's time)
		this.ms.length = 0; this.t = 0;
		if ( med > 0.92 * budget || over > n / 6 || slow ) {

			this.quiet = 0; this.steady = 0;
			const r = this.rungs.find( r => ! this.taken.includes( r ) && r.can() );
			if ( ! r ) return;
			if ( this.since < 12 ) this.calm = Math.min( 120, this.calm * 2 ); // it was given back too soon
			r.on(); this.taken.push( r ); this.step = this.taken.length; this.since = 99;
			if ( this.onStep ) this.onStep( r.name, true, med );
			return;

		}

		this.steady += win;
		if ( this.steady > 60 ) { this.steady = 0; this.calm = Math.max( 8, this.calm / 2 ); }
		if ( ! this.taken.length ) return;
		if ( p90 < 0.7 * budget && ! ( blind && win / n * 1000 > budget * 1.02 ) ) this.quiet += win; else this.quiet = 0;
		if ( this.quiet >= this.calm ) {

			const r = this.taken.pop(); r.off(); this.step = this.taken.length; this.quiet = 0; this.since = 0;
			if ( this.onStep ) this.onStep( r.name, false, med );

		}

	}

}
