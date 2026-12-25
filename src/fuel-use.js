// What the engine drinks right now (Martin, 25 Dec 2026: a consumption gauge on the tacho; calm driving is cheap, flat out
// empties the tank faster). No three.js, no DOM: the game (modes.js), the dial (main.js) and scripts/fuel-use-test.mjs share it.
//   litres an hour = friction with the revs + the power the foot asks for x L_KWH; foot off in gear above idle = the injectors
//   shut (0.0, as in a real car). An electric car counts kWh the same way, and braking puts some back (below zero).
// `now` is what the gauge shows (smoothed), per 100 km; under 5 km/h it is per hour, as in a real car.
// The tank is not in litres: it empties by the metre, x burnK( now ), so a player gets far on it. 1 = the old average.
const L_KWH = 0.33; // litres of petrol per kWh of work at the crank
const NORM = 15; // L/100 km that empties the tank at the old pace (38 km a tank)
const EXP = 0.75, K_MAX = 3.2;
export const ECO = 12, THIRSTY = 22, FULL = 60; // gauge: green up to ECO, red from THIRSTY, the end of the scale
export const EV_K = 2.2; // kWh on the same scale: 2.2 kWh reads as a litre
const SHOW = 0.35, BURN = 1.2; // seconds of smoothing: the needle, the tank

const torque = ( C, rpm ) => { // the curve as src/drive.js reads it

	if ( rpm <= C[ 0 ][ 0 ] ) return C[ 0 ][ 1 ];
	for ( let i = 1; i < C.length; i ++ ) if ( rpm <= C[ i ][ 0 ] ) { const [ a, p ] = C[ i - 1 ], [ b, q ] = C[ i ]; return p + ( q - p ) * ( rpm - a ) / ( b - a ); }
	return C[ C.length - 1 ][ 1 ];

};
export const burnK = l100 => l100 <= 0 ? 0 : Math.min( K_MAX, ( l100 / NORM ) ** EXP );
export const gaugeK = l100 => Math.max( 0, Math.min( 1, Math.sqrt( Math.max( 0, l100 ) / FULL ) ) ); // 0..1 along the scale, wide at the calm end

// litres (or kWh) an hour. o: { spec, rpm, gas 0..1, brake 0..1, nitro 0..1, inGear, kmh }
export function perHour( o ) {

	const { spec } = o, gas = Math.max( 0, Math.min( 1, o.gas || 0 ) );
	// a small foot and low revs are cheaper than the plain power: the game's cars need more throttle to hold 50 than real ones
	const rev = Math.max( 0, Math.min( 1, ( o.rpm / ( spec.redline || 7000 ) - 0.3 ) / 0.5 ) ), rich = 0.35 + 0.65 * rev * rev * ( 3 - 2 * rev );
	const kw = torque( spec.curve, o.rpm ) * o.rpm * Math.PI / 30 / 1000 * gas ** 1.3 * rich;
	if ( spec.ev ) return ( o.kmh > 3 ? kw / 0.9 : 0 ) + 0.6 - ( o.kmh > 8 ? 60 * ( o.brake || 0 ) * Math.min( 1, o.kmh / 80 ) : 0 );
	const idle = spec.idle || 850, peak = Math.max( ...spec.curve.map( c => c[ 1 ] ) );
	if ( gas < 0.02 && o.inGear && o.rpm > idle * 1.35 && o.kmh > 5 ) return 0;
	const friction = 0.9 * Math.sqrt( peak / 330 ) * ( 0.6 + 0.4 * o.rpm / 850 ); // a two litre turbo idles at about 1 L/h
	return friction + ( o.inGear ? kw * ( 1 + 0.45 * ( o.nitro || 0 ) ) * L_KWH : 0 );

}

export class FuelUse {

	constructor() { this.now = 0; this.burn = 0; this.hour = 0; this.total = 0; this.used = 0; this.ev = false; this.moving = false; }

	// once a frame; m = metres driven. total counts litres (kWh) since the page opened
	tick( dt, o ) {

		if ( ! ( dt > 0 ) ) return;
		if ( this.ev !== !! o.spec.ev ) { this.ev = !! o.spec.ev; this.now = this.burn = this.hour = 0; }
		const h = perHour( o ), kmh = Math.max( 5, o.kmh ), per = Math.max( - 100, Math.min( 250, h / kmh * 100 ) ) / ( this.ev ? EV_K : 1 );
		this.used = Math.max( 0, h ) * dt / 3600; this.total += this.used;
		this.hour += ( h - this.hour ) * Math.min( 1, dt / SHOW );
		this.now += ( ( o.kmh >= 5 ? per : h / ( this.ev ? EV_K : 1 ) ) - this.now ) * Math.min( 1, dt / SHOW );
		this.burn += ( per - this.burn ) * Math.min( 1, dt / BURN );
		this.moving = o.kmh >= 5;

	}

	// what the gauge writes: [ number, unit ]
	text() {

		const v = this.moving ? this.now * ( this.ev ? EV_K : 1 ) : this.hour, a = Math.min( this.ev ? 250 : 99, Math.abs( v ) );
		return [ ( v < - 0.05 ? '−' : '' ) + ( a < 9.95 ? a.toFixed( 1 ).replace( '.', ',' ) : Math.round( a ) ), ( this.ev ? 'kWh' : 'L' ) + ( this.moving ? '/100' : '/h' ) ];

	}
	color() { return this.now <= ECO ? '#5fd08a' : this.now < THIRSTY ? '#f4c27a' : '#e0442e'; }

}
