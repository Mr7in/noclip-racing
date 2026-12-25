// The loading screen: the page's first load and every trip (a race start, the map, the live city). One screen for both
// (Martin, 20 Dec 2026, the manner of Ghost Recon Wildlands): his 17 pictures over the whole screen, one after the other in slow motion, a hint bottom left
// that the player turns with the arrows, the D-pad or a finger, the place and the progress bottom right.
// What is on the screen is src/loadframe.html, a page in a sandboxed frame that runs in its own process (Chrome, Edge); this file
// is the game's side of it: it picks the picture, sends what to show and takes the keys back. NOT a module: vite.config.js puts
// both into index.html inline, so the screen works while the game's own code is still on its way. main.js uses window.loadScreen.
// Checked by scripts/loadscreen-test.mjs (npm test).
( () => {

	// picture: file in public/loading (1920 x 1080, <name>-s.webp 960 x 540), where it was taken (game x, z), the runs that always get it
	const PICS = [
		[ 'pirita', 3507, - 1216 ], [ 'vabaduse', 255, 335 ], [ 'laagna', 3119, 142 ],
		[ 'kloostrimetsa', 6176, - 2531, 'kloostrimetsa4' ], [ 'linnaring2006', 4654, - 769, 'linnaring2006' ], [ 'linnaring2007', 3196, 165, 'linnaring2007' ],
		[ 'tabasalu', - 10940, 2861, 'tabasalu' ], [ 'tondi', - 1021, 3342, 'tondiringid2' ], [ 'reidi', 2743, - 705 ],
		[ 'ulemiste', 2949, 1701, 'dz.ulemiste' ], [ 'vanasadam', 1800, - 800, 'vigur-sadam', 'dz.vanasadam' ], [ 'nomme', - 3851, 5329, 'nomme' ],
		[ 'lennurada', 6818, 2543, 'vigur-tll2' ], [ 'harku', - 10188, 4520, 'vigur-harku', 'dz.harku' ], [ 'kakumae', - 7704, - 1374 ],
		[ 'kristiine', - 936, 1039 ], [ 'polt', null, null, 'polt' ],
	];
	const ALL = PICS.map( a => a[ 0 ] ); // the frame goes on through these while the screen is up
	const NEAR = 900; // metres: further than this from every picture's place the picture is a random one

	const FRAME = /*FRAME*/''; // vite.config.js: src/loadframe.html as a string
	const box = document.getElementById( 'loading' ), f = document.createElement( 'iframe' );
	const ls = { get: ( k, d ) => { try { return localStorage.getItem( k ) ?? d; } catch { return d; } }, set: ( k, v ) => { try { localStorage.setItem( k, v ); } catch { /* private mode */ } } };
	// the language as i18n.js reads it
	const en = () => { const q = new URLSearchParams( location.search ).get( 'lang' ); return ( q === 'et' || q === 'en' ? q : ls.get( 'tsoit2.lang', '' ) || document.documentElement.dataset.geo || ( ( navigator.language || 'et' ).toLowerCase().startsWith( 'et' ) ? 'et' : 'en' ) ) === 'en'; };
	let ready = false, queue = [], hideT = 0;
	const send = m => { if ( ready ) f.contentWindow.postMessage( m, '*' ); else queue.push( m ); };

	function picture( o ) {

		let q = o.id && PICS.find( a => a.slice( 3 ).includes( o.id ) );
		if ( ! q && o.x !== undefined ) {

			let best = NEAR;
			for ( const a of PICS ) { const d = a[ 1 ] === null ? 1e9 : Math.hypot( a[ 1 ] - o.x, a[ 2 ] - o.z ); if ( d < best ) { best = d; q = a; } }

		}

		if ( ! q ) { const last = ls.get( 'tr.pic', '' ), rest = PICS.filter( a => a[ 0 ] !== last ); q = rest[ Math.floor( Math.random() * rest.length ) ]; }
		ls.set( 'tr.pic', q[ 0 ] );
		return q[ 0 ];

	}

	// `names`: function id -> the player's own key or pad button for a hint's {id}; `press`: a key or a tap that is not for the hints;
	// `held`: the keys down while the screen is up (the frame has the keyboard then, the game does not hear them)
	// `pic`: the picture that is up (main.js: the menu stands on it until the city behind it is whole)
	const api = window.loadScreen = { open: false, pic: '', names: null, press: null, release: null, held: new Set(), pics: PICS,
		show( o ) {

			clearTimeout( hideT );
			api.open = true; api.held.clear();
			box.style.display = 'block'; box.classList.remove( 'out', 'gate' );
			const names = {};
			if ( api.names ) for ( const id of [ 'nitro', 'replay', 'map', 'hand', 'reset', 'cam', 'photo', 'spin', 'clutch', 'box', 'up', 'down', 'next', 'drone' ] ) names[ id ] = api.names( id );
			send( { t: 'show', pic: api.pic = picture( o ), pics: ALL, title: o.title, kind: o.kind, msg: o.msg, names, en: en() } );
			f.focus();

		},
		progress( p, msg ) { send( { t: 'progress', p, msg } ); },
		// the gate at the end of the first load (the browser wants a key or a tap before it lets sound play)
		gate( msg ) { box.classList.add( 'gate' ); send( { t: 'gate', msg } ); },
		hide() {

			if ( ! api.open ) return;
			api.open = false;
			send( { t: 'hide' } );
			box.classList.add( 'out' );
			f.blur(); window.focus(); // the keyboard goes back to the game at once, not after the fade
			hideT = setTimeout( () => { box.style.display = 'none'; }, 480 );

		},
	};

	addEventListener( 'message', e => {

		const m = e.data;
		if ( e.source !== f.contentWindow || ! m || ! m.loadscreen ) return;
		if ( m.t === 'ready' ) { ready = true; for ( const q of queue ) send( q ); queue = []; if ( api.open ) f.focus(); }
		else if ( m.t === 'pic' ) { if ( ALL.includes( m.pic ) ) ls.set( 'tr.pic', api.pic = m.pic ); }
		else if ( m.t === 'key' ) {

			if ( m.down ) api.held.add( m.code ); else { api.held.delete( m.code ); if ( ! api.open && api.release ) api.release( m.code ); }
			if ( m.down && m.press && api.open && api.press ) api.press();

		} else if ( m.t === 'press' && api.open && api.press ) api.press();

	} );
	// a key that still reached the page itself (the frame lost the keyboard): the frame takes it from here on
	addEventListener( 'keydown', e => { if ( api.open && ( e.code === 'ArrowLeft' || e.code === 'ArrowRight' ) ) { e.preventDefault(); e.stopImmediatePropagation(); f.focus(); } }, true );

	api.open = true;
	const first = { pic: api.pic = picture( {} ), pics: ALL, boot: true, p: 0.05, msg: en() ? 'Loading the city' : 'Laen linna', en: en() };
	f.setAttribute( 'sandbox', 'allow-scripts' ); f.allow = 'gamepad'; f.title = 'Tallinn Racing';
	f.srcdoc = FRAME.replace( '<script>', () => '<script>window.FIRST=' + JSON.stringify( first ) + ';<\/script><script>' );
	box.append( f );

} )();
