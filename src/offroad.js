import './offroad.css';
import * as V from './vanaka-core.js';
import { t } from './i18n.js';


// The 4x4 at the wheel (trial behind ?offroad, 26 Dec 2026): the panel with the tyre pressure, the low range and the locks, and the trail's clock with
// its gates. No leaderboard and nothing kept but the best time on this device: Martin drives it first.
const STEP = 0.2, STEPS = [ 'ofr1' ];
const clock = s => `${Math.floor( s / 60 )}:${( s % 60 ).toFixed( 1 ).padStart( 4, '0' )}`;

export class Offroad {

	constructor( { vehicle, store, toast, audio } ) {

		Object.assign( this, { vehicle, store, toast, audio } );
		this.gate = 0; this.time = 0; this.on = false; this.best = store.get( STEPS[ 0 ], 0 ); this.wait = 0;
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

		const p = this.vehicle.pos, [ , d ] = V.along( p.x, p.z ); if ( ! this.mine || d > 40 ) return false;
		this.put( Math.max( 0, this.gate - 1 ) ); return true;

	}
	put( n ) { const g = V.GATES[ n ], v = this.vehicle; v.place( g[ 0 ], g[ 1 ], Math.atan2( g[ 2 ], g[ 3 ] ) ); v.flooded = false; v.wetT = 0; this.wait = 0; this.onPut && this.onPut(); }

	tick( dt, live ) {

		const v = this.vehicle, show = live && this.mine; this.near = v.pos && Math.hypot( v.pos.x - V.CX, v.pos.z - V.CZ ) < V.REACH + 20; // (no insurance class for hitting stumps here)
	 if ( this.el.hidden === show ) this.el.hidden = ! show; if ( ! live ) return;
		if ( v.flooded ) { if ( ! this.wait ) this.toast( t( 'Mootor sai vett. Tagasi viimase värava juurde.' ) ); this.wait += dt; if ( this.wait > 2.5 && ! this.reset() ) { v.flooded = false; v.wetT = 0; this.wait = 0; } }
		if ( ! show ) return;
		const wet = v.wet > 0.1; if ( wet && ! this.wasWet && this.onSplash ) this.onSplash(); this.wasWet = wet;
		const n = ( v.bar ?? v.spec.tyre.bar[ 1 ] ).toFixed( 1 ).replace( '.', ',' ); if ( this.num.textContent !== n ) this.num.textContent = n;
		this.lamps[ 0 ].classList.toggle( 'on', !! v.low ); this.lamps[ 1 ].classList.toggle( 'on', !! ( v.locks && ( v.locks[ 1 ] || v.locks[ 2 ] ) ) );
		// the gates in their order; the first one starts the clock (driving back through it starts again)
		const p = v.pos, thru = q => { const g = V.GATES[ q ], dx = p.x - g[ 0 ], dz = p.z - g[ 1 ]; return Math.abs( dx * g[ 2 ] + dz * g[ 3 ] ) < 1.4 && Math.abs( dx * g[ 3 ] - dz * g[ 2 ] ) < 3.4; };
		if ( this.gate !== 1 && thru( 0 ) ) { this.gate = 1; this.time = 0; this.on = true; }
		else if ( this.on ) {

			if ( this.gate > 1 || ! thru( 0 ) ) this.time += dt;
			if ( thru( this.gate ) ) {

				this.gate ++;
				if ( this.gate === V.GATES.length ) { this.on = false; const s = this.time, rec = ! this.best || s < this.best; if ( rec ) { this.best = s; this.store.set( STEPS[ 0 ], s ); } this.toast( `${t( 'Vanaka läbitud' )}: ${clock( s )}${rec ? ' ' + t( 'Rekord!' ) : ''}` ); }

			}

		}
		const c = this.on || this.gate ? clock( this.time ) : '0:00.0', s = `${t( 'Värav' )} ${Math.min( this.gate, V.GATES.length )}/${V.GATES.length}`;
		if ( this.clk.textContent !== c ) this.clk.textContent = c; if ( this.sub.textContent !== s ) this.sub.textContent = s;

	}

}
