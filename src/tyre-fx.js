// What a tyre does to the street: the black mark, the smoke and the squeal (23 Dec 2026, Martin: marks, smoke and squeal
// came far too easily, every turn at low speed made them; they belong only to a tyre that really slides or spins, as in
// the real world). One rule for all three, from how fast the rubber really rubs over the surface (drive.js `w.sl` along
// the tyre, `w.st` across it, in m/s) once the whole print slides (`w.rho` past 1). A tyre steered past its peak at town
// speed rubs at 1..3 m/s: that is scrub, it draws nothing and makes no sound. A locked wheel, a spinning wheel and a tyre
// going sideways rub at 5..25 m/s. No extra terms for "a drift is on" or "a hard start": if the rubber rubs, it shows.
//   squeal from 3.5 m/s, full by 11    marks from 4.5 m/s, full black by 12.5    smoke from 7.5 m/s (6 hot), full by 20
// Checked by scripts/tyre-fx-test.mjs (in npm test): ordinary driving must give nothing, real slides must give all three.
const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const FX = { whole: [ 0.95, 1.3 ], squeal: [ 3.5, 11 ], mark: [ 4.5, 12.5 ], smoke: [ 7.5, 20 ], smokeHot: 1.5 };

// w: a wheel of the Vehicle (rho, sl, st, Fz, temp). out: { mark, half, lat, smoke, squeal, rub }
export function tyreFx( w, out ) {

	const lonV = Math.abs( w.sl || 0 ), latV = Math.abs( w.st || 0 ), v = Math.hypot( lonV, latV );
	const whole = c01( ( ( w.rho || 0 ) - FX.whole[ 0 ] ) / ( FX.whole[ 1 ] - FX.whole[ 0 ] ) ); // 1 = no part of the print holds
	const hot = c01( ( ( w.temp || 60 ) - 60 ) / 70 ); // a hot tyre lays more rubber and smokes sooner
	const load = Math.min( 1.15, 0.4 + ( w.Fz || 0 ) / 4500 ); // an unloaded tyre (the inside ones in a corner) does little
	out.rub = v; out.lat = latV / ( latV + lonV + 0.01 );
	out.squeal = whole * c01( ( v - FX.squeal[ 0 ] ) / ( FX.squeal[ 1 ] - FX.squeal[ 0 ] ) ) * Math.min( 1, 0.3 + ( w.Fz || 0 ) / 3000 );
	// the mark: a grey trace at slow rubbing, a black band at fast; once it runs it carries on a little below where it starts
	const m = whole * c01( ( v - FX.mark[ 0 ] ) / ( FX.mark[ 1 ] - FX.mark[ 0 ] ) );
	out.mark = 0; out.half = 0.115;
	if ( m > ( w.marking ? 0.02 : 0.07 ) ) {

		out.mark = ( 0.16 + 0.94 * m ) * load * ( 0.92 + 0.16 * hot );
		// the width: a tyre going along its own line prints its tread width; sideways the print is its width seen across
		// the slide plus its length (about 17 cm), and a heavily loaded, hard slid tyre smears wider still
		const ang = Math.atan2( latV, lonV + 0.01 );
		out.half = 0.5 * ( 0.23 * Math.abs( Math.cos( ang ) ) + 0.17 * Math.abs( Math.sin( ang ) ) ) * ( 0.85 + 0.2 * m ) * Math.min( 1.1, 0.8 + ( w.Fz || 0 ) / 15000 );

	}

	w.marking = out.mark > 0;
	const s0 = FX.smoke[ 0 ] - FX.smokeHot * hot;
	const fume = whole * c01( ( v - s0 ) / ( FX.smoke[ 1 ] - s0 ) ) * ( 0.65 + 0.5 * hot ) * Math.min( 1, load );
	out.smoke = fume > 0.03 ? fume : 0;
	return out;

}
