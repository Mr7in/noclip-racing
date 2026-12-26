import './offroad.css';
import * as V from './vanaka-core.js';
import { t } from './i18n.js';


// The 4x4 at the wheel (26 Dec 2026; live the same day): the panel with the tyre pressure, the low range and the locks, and the trail's clock with its
// gates. The clock is free roam's own, like a street record: the first gate starts it, the last one stops it (main.js offDone: board off.vanaka).
const STEP = 0.2;
const clock = s => `${Math.floor( s / 60 )}:${( s % 60 ).toFixed( 1 ).padStart( 4, '0' )}`;

export class Offroad {

	constructor( { vehicle, toast } ) {

		Object.assign( this, { vehicle, toast } );
		this.gate = 0; this.time = 0; this.on = false; this.wait = 0; this.rec = []; this.recT = 0;
		const e = this.el = document.createElement( 'div' ); e.id = 'ofr'; e.hidden = true;
		e.innerHTML = `<div class="b"><button data-d="-1" aria-label="${t( 'Lase rehvidest õhku välja' )}">−</button><div class="v"><b></b>${t( 'bar rehvides' )}</div><button data-d="1" aria-label="${t( 'Pumpa rehve juurde' )}">+</button></div><div class="t"><i>${t( 'Aeglusti' )}</i><i>${t( 'Lukud' )}</i></div><div class="c"><b></b><span></span></div>`;
		for ( const b of e.querySelectorAll( 'button' ) ) b.addEventListener( 'pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); this.press( + b.dataset.d ); } );
		document.body.appendChild( e );
		this.num = e.querySelector( '.v b' ); this.lamps = e.querySelectorAll( 'i' ); this.clk = e.querySelector( '.c b' ); this.sub = e.querySelector( '.c span' );

	}

	get mine() { return !! this.vehicle.spec.tyre; }

	// a press moves the pressure asked for by a step; the tyres follow over a few seconds (drive.js)
	press( d ) {

		if ( ! this.mine ) return false;
		const v = this.vehicle, [ lo, street, hi ] = v.spec.tyre.bar;
		v.barT = Math.round( Math.max( lo, Math.min( hi, ( v.barT ?? v.bar ?? street ) + d * STEP ) ) * 10 ) / 10;
		return true;

	}

	// R: back to the last gate, on its wheels, facing up the trail
	reset() {

		const p = this.vehicle.pos; if ( ! this.mine || ! this.on || V.along( p.x, p.z )[ 1 ] > 45 ) return false;
		this.put( Math.max( 0, this.gate - 1 ) ); return true;

	}
	fresh() { this.on = false; this.gate = 0; this.time = 0; this.armed = false; this.still = 0; } // on the way to the start from the menu
	put( n ) { const g = V.GATES[ n ], v = this.vehicle; v.place( g[ 0 ], g[ 1 ], Math.atan2( g[ 2 ], g[ 3 ] ) ); v.flooded = false; v.wetT = 0; this.wait = 0; this.armed = false; this.onPut && this.onPut(); }

	// free: no race or mode is on (the trail keeps no time then)
	tick( dt, live, free = true ) {

		const v = this.vehicle, show = live && this.mine; this.near = v.pos && Math.hypot( v.pos.x - V.CX, v.pos.z - V.CZ ) < V.REACH + 20; // (no insurance class for hitting stumps here)
	 if ( this.el.hidden === show ) this.el.hidden = ! show; if ( ! live ) return;
		if ( v.flooded ) { if ( ! this.wait ) this.toast( t( 'Mootor sai vett. Tagasi viimase värava juurde.' ) ); this.wait += dt; if ( this.wait > 2.5 && ! this.reset() ) this.put( 0 ); }
		// the light pillar in the first gate: stop in its ring, in any car, and the trail starts (as at every other pillar; Martin, 26 Dec 2026: "valgussambast rada ei läinud
		// käima": only a 4x4 driven through the gate started it, a road car stood there and nothing happened)
		if ( free ) {

			const g = V.GATES[ 0 ], d = Math.hypot( v.pos.x - g[ 0 ], v.pos.z - g[ 1 ] ); if ( d > 12 ) this.armed = true;
			this.still = this.armed && ! this.on && d < 6.6 && v.vel.length() < 1.1 ? ( this.still || 0 ) + dt : 0;
			if ( this.still > 0.8 ) { this.fresh(); this.onStart && this.onStart(); return; }

		}
		if ( ! show ) return;
		const wet = v.wet > 0.1; if ( wet && ! this.wasWet && this.onSplash ) this.onSplash(); this.wasWet = wet;
		const n = ( v.bar ?? v.spec.tyre.bar[ 1 ] ).toFixed( 1 ).replace( '.', ',' ); if ( this.num.textContent !== n ) this.num.textContent = n;
		this.lamps[ 0 ].parentNode.hidden = !! v.spec.moto; // (a motorcycle has neither a low range nor locks)
		this.lamps[ 0 ].classList.toggle( 'on', !! v.low ); this.lamps[ 1 ].classList.toggle( 'on', !! ( v.locks && ( v.locks[ 1 ] || v.locks[ 2 ] ) ) );
		// the gates in their order; the first one starts the clock (driving back through it starts again)
		this.clk.parentNode.hidden = ! this.near; if ( ! this.near || ! free ) { this.on = false; this.gate = 0; return; }
		const p = v.pos, thru = q => { const g = V.GATES[ q ], dx = p.x - g[ 0 ], dz = p.z - g[ 1 ]; return Math.abs( dx * g[ 2 ] + dz * g[ 3 ] ) < 1.4 && Math.abs( dx * g[ 3 ] - dz * g[ 2 ] ) < 3.4; };
		if ( this.gate !== 1 && thru( 0 ) ) { this.gate = 1; this.time = 0; this.on = true; this.rec.length = 0; this.recT = 0; }
		else if ( this.on ) {

			// the clock and its recording (x, y, z, quaternion every 0.1 s, as a sprint's: the server wants one with a new best) run from where the gate is left
			if ( this.gate > 1 || ! thru( 0 ) ) { this.time += dt; if ( ( this.recT -= dt ) <= 0 && this.rec.length < 7 * 36000 ) { this.recT += 0.1; const q = v.quat; this.rec.push( p.x, p.y, p.z, q.x, q.y, q.z, q.w ); } }
			if ( thru( this.gate ) ) {

				this.gate ++;
				if ( this.gate === V.GATES.length ) { this.on = false; this.onDone && this.onDone( this.time, this.rec ); }

			}

		}
		const c = this.on || this.gate ? clock( this.time ) : '0:00.0', s = `${t( 'Värav' )} ${Math.min( this.gate, V.GATES.length )}/${V.GATES.length}`;
		if ( this.clk.textContent !== c ) this.clk.textContent = c; if ( this.sub.textContent !== s ) this.sub.textContent = s;

	}

}
