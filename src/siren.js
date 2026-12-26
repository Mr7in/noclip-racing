// The siren of the fire engine and the ambulance, made from scratch in WebAudio (Martin, 26 Dec 2026). No recording: the figures are the data sheets of Federal
// Signal's PA300, the make Estonian rescuers' forum names on their vehicles (725..1800 Hz; wail 12..15 a minute, yelp 180..220, priority 1300; hi-lo 435 / 585 Hz, 60 a minute).
// 'mad' is ours: yelp and priority from two loudspeakers a little apart, with the air horn stabbing in between.
export const TONES = [ 'wail', 'yelp', 'prio', 'hilo', 'mad' ];
export const TONE_NAME = { wail: 'Ulg', yelp: 'Kiire ulg', prio: 'Laser', hilo: 'Tatüü-tataa', mad: 'HULL' };
const LO = 725, HI = 1650;

// one period of a tone's pitch: [ rate a second, f( 0..1 ) -> Hz ]
export const PITCH = {
	wail: [ 13 / 60, u => LO + ( HI - LO ) * ( u < 0.42 ? 1 - ( 1 - u / 0.42 ) ** 2 : ( 1 - ( u - 0.42 ) / 0.58 ) ** 1.5 ) ],
	yelp: [ 200 / 60, u => LO + ( HI - LO ) * ( u < 0.55 ? ( u / 0.55 ) ** 0.8 : 1 - ( u - 0.55 ) / 0.45 ) ],
	prio: [ 1300 / 60, u => 900 + 800 * ( 1 - u ) ],
	hilo: [ 1, u => u < 0.5 ? 435 : 585 ],
};
const curve = tone => { const [ rate, f ] = PITCH[ tone ], n = tone === 'wail' ? 128 : 48, c = new Float32Array( n + 1 ); for ( let i = 0; i <= n; i ++ ) c[ i ] = f( ( i % n ) / n ); return { c, T: 1 / rate }; };

export class Siren {

	// out: () => { ctx, out } or null
	constructor( out ) { this.out = out; this.tone = 'wail'; this.on = false; this.vol = 0; this.voices = []; this.hornT = 0; this.G = null; }

	// the horn loudspeaker: a mouth that rings at 0.9 and 2.2 kHz and has no bass; a hard-driven amplifier in front of it
	build( ctx, out ) {

		const g = ctx.createGain(); g.gain.value = 0;
		const drive = ctx.createWaveShaper(), k = new Float32Array( 257 ); for ( let i = 0; i < 257; i ++ ) { const x = i / 128 - 1; k[ i ] = Math.tanh( 3.2 * x ); } drive.curve = k;
		const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420;
		const a = ctx.createBiquadFilter(); a.type = 'peaking'; a.frequency.value = 950; a.Q.value = 1.3; a.gain.value = 7;
		const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = 2200; b.Q.value = 1.6; b.gain.value = 5;
		const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
		drive.connect( hp ).connect( a ).connect( b ).connect( lp ).connect( g ).connect( out );
		// the street answers: one echo off the house fronts
		const d = ctx.createDelay( 0.5 ), dg = ctx.createGain(); d.delayTime.value = 0.16; dg.gain.value = 0.22; lp.connect( d ).connect( dg ).connect( g );
		this.G = { ctx, g, drive };

	}

	voice( tone, detune = 0, level = 0.5 ) {

		const { ctx, drive } = this.G, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.detune.value = detune; g.gain.value = level; o.connect( g ).connect( drive ); o.start();
		const { c, T } = curve( tone ), v = { o, g, c, T, at: ctx.currentTime + 0.02 }; o.frequency.setValueAtTime( c[ 0 ], ctx.currentTime ); return v;

	}

	stopVoices() { for ( const v of this.voices ) { try { v.o.stop(); } catch { /* not started */ } v.g.disconnect(); } this.voices = []; }

	set( tone ) { this.tone = tone; this.stopVoices(); }

	// the air horns on the roof: two trumpets, reeds a third apart that take a moment to speak
	horn( dur = 0.9 ) {

		const S = this.out(); if ( ! S || this.vol <= 0.01 && ! this.want ) return; if ( ! this.G ) this.build( S.ctx, S.out );
		const { ctx } = this.G, t = ctx.currentTime, g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime( 500, t ); lp.frequency.exponentialRampToValueAtTime( 2600, t + 0.09 );
		g.gain.setValueAtTime( 0.0001, t ); g.gain.exponentialRampToValueAtTime( 0.5 * ( this.want || 0.4 ), t + 0.05 ); g.gain.setValueAtTime( 0.5 * ( this.want || 0.4 ), t + dur - 0.12 ); g.gain.exponentialRampToValueAtTime( 0.0001, t + dur );
		for ( const f of [ 196, 247, 392 ] ) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime( f * 0.94, t ); o.frequency.exponentialRampToValueAtTime( f, t + 0.08 ); const q = ctx.createGain(); q.gain.value = f > 300 ? 0.2 : 0.4; o.connect( q ).connect( lp ); o.start( t ); o.stop( t + dur + 0.02 ); }
		lp.connect( g ).connect( S.out ); setTimeout( () => g.disconnect(), ( dur + 0.3 ) * 1000 );

	}

	// every frame: want = the loudness asked for (0 = silent: menu, pause, off)
	update( dt, want ) {

		this.want = want;
		const live = this.on && want > 0.01, S = live || this.G ? this.out() : null;
		if ( ! S ) { return; }
		if ( ! this.G ) this.build( S.ctx, S.out );
		const { ctx, g } = this.G, now = ctx.currentTime, v = live ? want * 0.2 : 0;
		if ( v !== this.vol ) { this.vol = v; g.gain.setTargetAtTime( v, now, 0.03 ); }
		if ( ! live ) { if ( this.voices.length && ( this.offT = ( this.offT || 0 ) + dt ) > 0.4 ) { this.stopVoices(); this.offT = 0; } return; }
		this.offT = 0;
		if ( ! this.voices.length ) this.voices = this.tone === 'mad' ? [ this.voice( 'yelp', 0, 0.42 ), this.voice( 'prio', 35, 0.4 ) ] : [ this.voice( this.tone ), this.voice( this.tone, 9, 0.18 ) ];
		// the pitch is laid down half a second ahead, one period after another
		for ( const q of this.voices ) { if ( q.at < now ) q.at = now + 0.01; while ( q.at < now + 0.5 ) { q.o.frequency.setValueCurveAtTime( q.c, q.at, q.T * 0.995 ); q.at += q.T; } }
		if ( this.tone === 'mad' && ( this.hornT -= dt ) <= 0 ) { this.hornT = 1.9; this.horn( 0.55 ); }

	}

}
