// Launch control at a race start (14 Dec 2026, Martin: "the countdown 3, 2, 1: you can rev the car, the start depends on the
// revs. Too high and the wheels spin on the spot, too low and it bogs down; hold the sweet spot. Maybe XP for it, like in the
// acceleration games").
//
// How other racing games do it (looked up 14 Dec 2026): a rev gauge with a marked zone appears during the countdown and the
// needle has to sit in it when the lights go green; under it the car bogs, over it the tyres spin and time is lost; each car
// has its own zone; a perfect start gives a small push, not a rocket.
//
// Here: from the first count until LÄKS the clutch is held out and the car stands on the handbrake, so the throttle only revs
// the engine (main.js readInput). The revs are read at LÄKS (smoothed over ~0.15 s, the needle bounces on the limiter):
//  - in the zone          -> "Ideaalne start": +6 % torque for 1.2 s and XP
//  - a little off the zone -> "Hea start": nothing extra
//  - over it              -> the driven tyres lose up to 55 % of their grip along the road for up to 1.8 s (wheelspin on the
//                            spot; traction control and the soft wheelspin limit are let go meanwhile)
//  - under it             -> the engine gives up to 70 % less torque for up to 1.2 s (it bogs)
// drive.js reads `launchSpin`, `launchBog`, `launchBoost` off the input. Only circuits and sprints; the drift, ski jump and
// other runs keep the old hold (throttle cut).

// where the zone sits, as a share of the redline, by drive layout: four-wheel drive can take the most, a rear-drive car the
// least before the tyres go. Half its width the same way.
const ZONE = { awd: 0.6, fwd: 0.46, rwd: 0.44 };
const HALF = 0.075;
const GOOD = 1.6; // up to this many half widths off the middle still counts as a good start
export const LAUNCH_XP = [ 40, 10 ]; // perfect, good
const XP_GAP = 120; // s between two launch awards (restarting a race over and over must not farm XP)

export function launchZone( spec ) {

	const red = spec.redline || 7000, idle = spec.idle || 900;
	// spec.launch [ lo, hi ] rpm overrides (none yet)
	if ( spec.launch ) return spec.launch;
	// an engine that idles high (the F1 car, 4 000) and pulls away slipping its clutch at its bite point: the zone sits just
	// over the bite
	if ( spec.bite ) return [ spec.bite * 0.98, spec.bite * 0.98 + red * HALF * 2 ];
	const mid = Math.max( idle + 1500, red * ( ZONE[ spec.drive ] || 0.5 ) );
	return [ mid - red * HALF, mid + red * HALF ];

}

export class Launch {

	constructor( { xp, el, t = s => s } ) {

		this.xp = xp; this.el = el; this.t = t;
		this.rpm = 0; this.on = false; this.lastXp = - 1e9;
		this.spin = 0; this.bog = 0; this.boost = 0;
		this.left = 0; this.dur = 1; this.kind = '';
		this.showT = 0;
		if ( el ) {

			el.innerHTML = '<div class="lc-bar"><i class="lc-zone"></i><i class="lc-needle"></i></div><small></small>';
			this.zoneEl = el.querySelector( '.lc-zone' ); this.needle = el.querySelector( '.lc-needle' ); this.label = el.querySelector( 'small' );

		}

	}

	// every frame the car is held on the line through the countdown
	hold( dt, v ) {

		const spec = v.spec, lim = spec.limit || spec.redline || 7000;
		if ( ! this.on ) {

			this.on = true; this.rpm = v.rpm || 0; this.left = 0; this.spin = this.bog = this.boost = 0;
			const [ a, b ] = launchZone( spec );
			this.zone = [ a, b ]; this.lim = lim;
			if ( this.el ) {

				this.zoneEl.style.left = ( a / lim * 100 ).toFixed( 1 ) + '%';
				this.zoneEl.style.width = ( ( b - a ) / lim * 100 ).toFixed( 1 ) + '%';
				this.label.textContent = this.t( 'Hoia pöörded rohelises' );
				this.el.className = 'on';

			}

		}

		this.rpm += ( ( v.rpm || 0 ) - this.rpm ) * Math.min( 1, dt / 0.15 );
		if ( this.el ) {

			this.needle.style.left = Math.min( 100, ( v.rpm || 0 ) / this.lim * 100 ).toFixed( 1 ) + '%';
			const [ a, b ] = this.zone, r = v.rpm || 0;
			this.el.classList.toggle( 'in', r >= a && r <= b );
			this.el.classList.toggle( 'hi', r > b );

		}

	}

	// the first frame after LÄKS: grade the start and set the effect going
	go() {

		if ( ! this.on ) return null;
		this.on = false;
		const [ a, b ] = this.zone, mid = ( a + b ) / 2, half = ( b - a ) / 2;
		const x = ( this.rpm - mid ) / half; // -1..1 = in the zone
		let kind, text, xpN = 0;
		if ( Math.abs( x ) <= 1 ) { kind = 'perfect'; text = this.t( 'IDEAALNE START' ); this.boost = 0.06; this.dur = 1.2; xpN = LAUNCH_XP[ 0 ]; }
		else if ( Math.abs( x ) <= GOOD ) { kind = 'good'; text = this.t( 'HEA START' ); this.dur = 0; xpN = LAUNCH_XP[ 1 ]; }
		else if ( x > 0 ) { kind = 'high'; text = this.t( 'LIIGA KÕRGED PÖÖRDED' ); this.spin = Math.min( 1, 0.45 + ( x - GOOD ) * 0.25 ); this.dur = 0.8 + this.spin; }
		else { kind = 'low'; text = this.t( 'LIIGA MADALAD PÖÖRDED' ); this.bog = Math.min( 0.7, 0.3 + ( - x - GOOD ) * 0.2 ); this.dur = 0.6 + this.bog; }
		this.kind = kind; this.left = this.dur;
		this.k0 = { spin: this.spin, bog: this.bog, boost: this.boost };
		const now = performance.now() / 1000;
		let got = 0;
		if ( xpN && this.xp && now - this.lastXp > XP_GAP ) { this.lastXp = now; got = this.xp.award( 'launch', xpN, kind === 'perfect' ? 'Ideaalne start' : 'Hea start' ) || 0; }
		if ( this.el ) {

			this.el.className = 'done ' + kind;
			this.label.textContent = text + ( kind === 'high' ? ' · ' + this.t( 'rattad käivad ringi' ) : kind === 'low' ? ' · ' + this.t( 'mootor vajus' ) : '' );
			this.showT = 1.8;

		}

		return { kind, rpm: Math.round( this.rpm ), x, xp: got };

	}

	// every frame after the start (and in free roam): the effect fades out
	step( dt ) {

		if ( this.left > 0 ) {

			this.left = Math.max( 0, this.left - dt );
			const f = this.dur > 0 ? this.left / this.dur : 0, K = this.k0;
			// the spin and the boost hold, then fade over the last half; the bog lifts steadily
			const hold = Math.min( 1, f * 2 );
			this.spin = K.spin * hold; this.boost = K.boost * hold; this.bog = K.bog * f;

		} else this.spin = this.bog = this.boost = 0;

		if ( this.showT > 0 && ( this.showT -= dt ) <= 0 && this.el ) this.el.className = '';

	}

	// a run stopped or restarted mid count
	reset() {

		this.on = false; this.left = 0; this.spin = this.bog = this.boost = 0;
		if ( this.el && this.showT <= 0 ) this.el.className = '';

	}

}
