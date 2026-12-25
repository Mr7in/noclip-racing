// bench-probe.js : what the frame rate does second by second in a benchmark run, and what each hitch was.
//
// Martin, 25 Dec 2026, after his desktop's fourth run of Läbi linna (134 FPS on average, and the picture still stopped for a second now and
// then): "võib-olla me peaksime mõõtma mitte keskmist FPS-i, aga mingit hetke FPS-i, et näha neid kohti, kus langus tuleb". The run's twelve
// worst gaps said "render, one new program" or "?" and no more, and the test browser (no real graphics card) cannot show these stops at all.
// So the run itself now writes down, on the device:
//   tl    the run second by second: frames drawn and the longest gap in ms (the card's chart)
//   hx    every gap over 50 ms (the 60 longest): [ s, gap ms, the frame's JS ms, cause, flags, MB of textures and of buffers sent to the card in
//         the half second before, MB the JS heap fell by across the gap (a garbage collection), the programs made in that gap (rows of `links`) ]
//         then the meshes let into the picture on that frame (their first draw) and the longest piece of loading that ran in the gap
//   lf    the long tasks' scripts over 30 ms: [ s, ms, kind of callback, function @ file : place, ms of the whole long frame ]
//   idle  the longest pieces of work that followed a wait for idle time (idle.js idleTrace): [ s, ms, who waited ]
//   links every shader program made during the run: [ s, where (r: inside a drawn frame, w: in a warm-up, o: elsewhere), what, ms of that draw ]
//         `what` names the material; for the shadow pass's programs the variant: kind, texture, cut-out, side, normals.
// It hooks the renderer only while a run is on (start / stop), and costs a few property reads a frame.
//
//   const probe = new Probe( renderer, scene );  probe.start();  probe.frame( s, gapMs, jsMs, cause, flags );  const out = probe.stop();

import { idleTrace } from './idle.js';
import { setOnLet } from './reveal.js';

export class Probe {

	constructor( renderer, scene ) {

		this.R = renderer; this.S = scene; this.on = false; this.lf = []; this.lets = [];
		// long tasks by the script that ran them: the function's name and its place in the file (the built game's names are short ones; the place
		// finds the function in the build)
		try {

			new PerformanceObserver( L => {

				if ( ! this.on ) return;
				for ( const e of L.getEntries() ) for ( const x of e.scripts || [] ) if ( x.duration >= 30 && this.lf.length < 400 )
					this.lf.push( [ x.startTime, Math.round( x.duration ), ( String( x.invokerType || '' ).replace( 'user-callback', 'cb' ).replace( 'event-listener', 'ev' ).replace( 'resolve-promise', 'then' ) + ' ' + String( x.invoker || '' ).replace( /^.*[/.]/, '' ).slice( 0, 24 ) + ' ' + ( x.sourceFunctionName || '' ) + '@' + String( x.sourceURL || '' ).replace( /^.*\//, '' ).replace( /\?.*$/, '' ).slice( 0, 28 ) + ':' + ( x.sourceCharPosition || 0 ) ).slice( 0, 110 ), Math.round( e.duration ) ] );

			} ).observe( { type: 'long-animation-frame', buffered: false } );

		} catch { /* not in this browser */ }

	}

	start() {

		if ( this.on ) this.stop();
		const R = this.R, S = this.S, P = this;
		this.on = true; this.cnt = []; this.worst = []; this.hx = []; this.links = []; this.pend = []; this.up = []; this.tex = 0; this.buf = 0; this.s = 0;
		this.mode = ''; this.last = null; this.prm = null; this.heap = this.heapNow(); this.undo = [];
		this.lf.length = 0; this.lets = []; this.off = 0;
		idleTrace.rows.length = 0; idleTrace.min = 20; idleTrace.on = true; this.undo.push( () => { idleTrace.on = false; } );
		// meshes let into the picture (reveal.js): a mesh's first draw is where a driver may do its own compiling
		setOnLet( o => { if ( P.lets.length < 4 ) { let n = ''; for ( let q = o; q && n.length < 40; q = q.parent ) if ( q.name ) n += ( n ? '<' : '' ) + q.name.slice( 0, 22 ); const m = [].concat( o.material )[ 0 ]; P.lets.push( ( ( m ? m.type.replace( 'Mesh', '' ).replace( 'Material', '' ) + ( m.name ? ' ' + m.name.slice( 0, 16 ) : '' ) : '' ) + ( n ? ' ' + n : '' ) + ( o.isInstancedMesh ? ' inst' : o.isBatchedMesh ? ' batch' : '' ) ).slice( 0, 70 ) ); } else P.lets.n = ( P.lets.n || 4 ) + 1; } );
		this.undo.push( () => setOnLet( null ) );
		// the material a program is being made for: three.js calls its onBeforeCompile just before (the wrapper answers toString() with the
		// original's text, which is part of the program's key)
		let m = null; S.traverse( o => { if ( ! m && o.isMesh ) m = [].concat( o.material )[ 0 ]; } );
		let proto = m; while ( proto && ! Object.prototype.hasOwnProperty.call( proto, 'onBeforeCompile' ) ) proto = Object.getPrototypeOf( proto );
		if ( proto ) {

			const base = proto.onBeforeCompile, own = new WeakMap();
			Object.defineProperty( proto, 'onBeforeCompile', { configurable: true,
				get() { const f = own.get( this ) || base, self = this; if ( ! P.on ) return f; const w = function ( prm ) { P.last = self; P.prm = prm; return f.apply( self, arguments ); }; w.toString = () => f.toString(); return w; },
				set( f ) { own.set( this, f ); } } );
			// (left in place after the run, as a plain pass-through: materials made meanwhile keep their own functions in `own`)

		}
		const arr = R.info.programs;
		if ( arr ) { const push = arr.push; arr.push = function ( p ) { try { P.made( p ); } catch { /* the probe never breaks a frame */ } return push.apply( this, arguments ); }; this.undo.push( () => { arr.push = push; } ); /* (not `delete`: other watchers of the list sit under this one) */ }
		const render = R.render, compile = R.compile;
		R.render = function ( sc, cam ) { const was = P.mode; if ( ! was ) P.mode = 'r'; const n0 = P.links.length, a = performance.now(); try { return render.call( this, sc, cam ); } finally { if ( ! was ) { const d = Math.round( performance.now() - a ); for ( let i = n0; i < P.links.length; i ++ ) P.links[ i ][ 3 ] = d; } P.mode = was; } };
		R.compile = function ( sc, cam, target ) { const was = P.mode; P.mode = 'w'; try { return compile.call( this, sc, cam, target ); } finally { P.mode = was; } };
		this.undo.push( () => { R.render = render; R.compile = compile; } );
		// what is sent up to the card (bytes, as the calls state them)
		const gl = R.getContext(), wrap = ( name, fn ) => { const f = gl[ name ]; if ( typeof f !== 'function' ) return; gl[ name ] = function () { try { fn.apply( null, arguments ); } catch { /* */ } return f.apply( this, arguments ); }; this.undo.push( () => { delete gl[ name ]; } ); };
		const size = a => a && a.byteLength !== undefined ? a.byteLength : a && a.width ? a.width * a.height * 4 : typeof a === 'number' ? a : 0;
		wrap( 'bufferData', ( t, d ) => { P.buf += size( d ); } );
		wrap( 'bufferSubData', ( t, o, d, so, len ) => { P.buf += len ? len * ( d.BYTES_PER_ELEMENT || 1 ) : size( d ); } ); // (three.js sends a part of a big array as the whole array with a start and a length: the first count read 65 MB for a few kB)
		wrap( 'texImage2D', function () { const a = arguments; P.tex += a.length >= 9 ? a[ 3 ] * a[ 4 ] * 4 : size( a[ 5 ] ); } );
		wrap( 'texSubImage2D', function () { const a = arguments; P.tex += a.length >= 9 ? a[ 4 ] * a[ 5 ] * 4 : size( a[ 6 ] ); } );
		wrap( 'texStorage2D', ( t, l, f, w, h ) => { P.tex += 0 * w * h; } );
		wrap( 'compressedTexImage2D', function () { P.tex += size( arguments[ 6 ] ); } );
		wrap( 'compressedTexSubImage2D', function () { P.tex += size( arguments[ 7 ] ); } );
		wrap( 'texImage3D', function () { const a = arguments; P.tex += a[ 3 ] * a[ 4 ] * a[ 5 ] * 4; } );
		wrap( 'texSubImage3D', function () { const a = arguments; P.tex += a[ 5 ] * a[ 6 ] * a[ 7 ] * 4; } );

	}

	heapNow() { try { return performance.memory ? performance.memory.usedJSHeapSize : 0; } catch { return 0; } }

	// a program was made: who for
	made( p ) {

		const mat = this.last, q = this.prm || {}; this.last = null; this.prm = null;
		const key = String( p.cacheKey || '' ), depth = /^(depth|distanceRGBA)/.test( key );
		let what;
		if ( depth ) what = 'vari:' + ( q.skinning ? 'skin' : q.batching ? 'batch' : q.instancing ? ( q.instancingColor ? 'inst+värv' : 'inst' ) : 'mesh' ) + ( q.map ? '+tekstuur' : '' ) + ( q.alphaTest ? '+lõige' : '' ) + ( q.alphaMap ? '+alfa' : '' ) + ( q.doubleSided ? '+2külge' : q.flipSided ? '+tagakülg' : '+esikülg' ) + ( q.vertexNormals === false ? '+normaalideta' : '' ) + ( q.morphTargets ? '+morf' : '' ) + ( q.numClippingPlanes ? '+clip' : '' ) + ( mat && mat.type !== 'MeshDepthMaterial' ? ' ' + mat.type : '' );
		else {

			let own = ''; if ( mat ) { let hit = null; this.S.traverse( o => { if ( ! hit && o.material && [].concat( o.material ).includes( mat ) ) hit = o; } ); for ( let o = hit; o && ! own; o = o.parent ) if ( o.name ) own = o.name; if ( hit && ! own ) own = '@' + Math.round( hit.matrixWorld.elements[ 12 ] ) + ',' + Math.round( hit.matrixWorld.elements[ 14 ] ); }
			let ck = ''; try { ck = mat && mat.customProgramCacheKey ? String( mat.customProgramCacheKey() ) : ''; } catch { /* */ } if ( /^(function|\(|[a-z]+\s*=>|onBeforeCompile)/.test( ck ) ) ck = '';
			what = ( mat ? mat.type.replace( 'Mesh', '' ).replace( 'Material', '' ) : p.name || '?' ) + ( mat && mat.name ? ' ' + mat.name : '' ) + ( ck ? ' ' + ck.slice( 0, 18 ) : '' ) + ( own ? ' <' + own.slice( 0, 22 ) + '>' : '' )
				+ ( q.instancing ? ' inst' : '' ) + ( q.skinning ? ' skin' : '' ) + ( q.map ? ' map' : '' ) + ( q.envMap ? ' env' : '' ) + ( q.shadowMapEnabled ? '' : ' varjuta' ) + ( q.numPointLights ? ' pt' + q.numPointLights : '' ) + ( q.numSpotLights ? ' spot' + q.numSpotLights : '' );

		}
		if ( this.links.length < 160 ) { this.links.push( [ Math.round( this.s * 10 ) / 10, this.mode || 'o', what.slice( 0, 90 ), 0 ] ); this.pend.push( this.links.length - 1 ); }

	}

	// one frame of the run: s seconds in, the gap before it, the frame's own JS, the cause and flags bench.js found (for gaps it calls hitches)
	frame( s, gap, js, cause, flags ) {

		if ( ! this.on ) return;
		this.s = s;
		const i = Math.max( 0, Math.floor( s ) ); this.cnt[ i ] = ( this.cnt[ i ] || 0 ) + 1; if ( gap > ( this.worst[ i ] || 0 ) ) this.worst[ i ] = gap;
		const heap = this.heapNow(), fell = this.heap - heap; this.heap = heap;
		const now = performance.now(), U = this.up; U.push( [ now, this.tex, this.buf ] ); this.tex = 0; this.buf = 0; while ( U.length && now - U[ 0 ][ 0 ] > 500 + gap ) U.shift();
		const links = this.pend; this.pend = [];
		const lets = this.lets; this.lets = [];
		const pnow = performance.now(); this.off = pnow - s * 1000;
		if ( gap > 50 ) {

			let t = 0, b = 0; for ( const u of U ) { t += u[ 1 ]; b += u[ 2 ]; }
			const H = this.hx, r1 = v => Math.round( v * 10 ) / 10;
			// the longest piece of loading that ran in this gap outside the frame's own account (idle.js idleTrace)
			let piece = ''; { let best = 0; for ( const q of idleTrace.rows ) if ( q[ 0 ] > pnow - gap - 30 && q[ 1 ] > best ) { best = q[ 1 ]; piece = Math.round( q[ 1 ] ) + ' ms ' + String( q[ 2 ] ).slice( 0, 120 ); } }
			H.push( [ r1( s ), Math.round( gap ), r1( js ), cause || '', flags || '', r1( t / 1e6 ), r1( b / 1e6 ), fell > 8e6 ? Math.round( fell / 1e6 ) : 0, links, lets.length ? lets.concat( lets.n ? [ '+' + ( lets.n - 4 ) ] : [] ) : 0, piece || 0 ] );
			if ( H.length > 60 ) { H.sort( ( a, b ) => b[ 1 ] - a[ 1 ] ); H.length = 60; }

		}

	}

	stop() {

		if ( ! this.on ) return null;
		this.on = false; for ( const f of this.undo ) { try { f(); } catch { /* */ } } this.undo = [];
		const n = Math.max( this.cnt.length, this.worst.length ), f = [], w = [];
		for ( let i = 0; i < n; i ++ ) { f.push( this.cnt[ i ] || 0 ); w.push( Math.round( this.worst[ i ] || 0 ) ); }
		const sec = v => Math.round( ( v - this.off ) / 100 ) / 10;
		const lf = this.lf.sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 30 ).map( r => [ sec( r[ 0 ] ), r[ 1 ], r[ 2 ], r[ 3 ] ] ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		const idle = idleTrace.rows.slice().sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 30 ).map( r => [ sec( r[ 0 ] ), Math.round( r[ 1 ] ), String( r[ 2 ] ).slice( 0, 130 ) ] ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		return { tl: { f, w }, hx: this.hx.sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), links: this.links, lf, idle };

	}

}
