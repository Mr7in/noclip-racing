// The loading screen: the page's first load and every trip (a race start, the map, the live city). One screen for both
// (Martin, 20 Dec 2026, the manner of Ghost Recon Wildlands): one of his 17 pictures over the whole screen, a hint bottom
// left that the player turns with the arrows, the D-pad or a finger, the place and the progress bottom right.
// This file is NOT a module: vite.config.js puts it into index.html as an inline script, so the hints work while the
// game's own code is still on its way. No imports, no exports; main.js talks to it through window.loadScreen.
// Checked by scripts/loadscreen-test.mjs (npm test): 50 hints, both languages, the keys against controls.js, the pictures.
( () => {

	// picture: file in public/loading (1920 x 1080, <name>-s.webp 960 x 540), where it was taken (game x, z), the runs that always get it
	const PICS = [
		[ 'pirita', 3507, - 1216 ], [ 'vabaduse', 255, 335 ], [ 'laagna', 3119, 142 ],
		[ 'kloostrimetsa', 6176, - 2531, 'kloostrimetsa3' ], [ 'linnaring2006', 4654, - 769, 'linnaring2006' ], [ 'linnaring2007', 3196, 165, 'linnaring2007' ],
		[ 'tabasalu', - 10940, 2861, 'tabasalu' ], [ 'tondi', - 1021, 3342, 'tondiringid2' ], [ 'reidi', 2743, - 705 ],
		[ 'ulemiste', 2949, 1701, 'dz.ulemiste' ], [ 'vanasadam', 1800, - 800, 'vigur-sadam', 'dz.vanasadam' ], [ 'nomme', - 3851, 5329, 'nomme' ],
		[ 'lennurada', 6818, 2543, 'vigur-tll2' ], [ 'harku', - 10188, 4520, 'vigur-harku', 'dz.harku' ], [ 'kakumae', - 7704, - 1374 ],
		[ 'kristiine', - 936, 1039 ], [ 'polt', null, null, 'polt' ],
	];
	const NEAR = 900; // metres: further than this from every picture's place the picture is a random one

	// the hints, in the order they are shown: [ head, text ] in Estonian and English. {id} is the player's own key or pad button
	// for that action (controls.js). `m`: the text on a touch screen, '' = not shown there.
	const K = [ 'Nupud', 'Controls' ], N = [ 'Sõidunipp', 'Driving tip' ];
	const TIPS = [
		{ h: K, et: 'Hoia {nitro} koos gaasiga: nitro annab umbes kolm sekundit lisajõudu.', en: 'Hold {nitro} with the throttle: nitro gives about three seconds of extra power.', m: [ 'Hoia N₂O nuppu koos gaasiga: nitro annab umbes kolm sekundit lisajõudu.', 'Hold the N₂O button with the throttle: nitro gives about three seconds of extra power.' ] },
		{ h: [ 'Kordus', 'Replay' ], et: 'Läks hästi? {replay} näitab viimased 20 sekundit uuesti.', en: 'Nailed it? {replay} plays the last 20 seconds again.', m: [ 'Läks hästi? Paus ja Kordus näitavad viimased 20 sekundit uuesti.', 'Nailed it? Pause and Replay play the last 20 seconds again.' ] },
		{ h: K, et: '{map} avab kaardi. Klõpsa kohale ja oled kohe seal.', en: '{map} opens the map. Click a place and you are there.', m: [ 'Puuduta minikaarti, siis vali suurel kaardil koht ja oled kohe seal.', 'Tap the minimap, then pick a place on the big map and you are there.' ] },
		{ h: N, et: 'Vajuta kurvi alguses korraks {hand} ja hoia gaasi: nii läheb tagaots libisema.', en: 'Tap {hand} as the corner starts and stay on the throttle: that sends the tail sliding.', m: [ 'Vajuta kurvi alguses korraks P ja hoia gaasi: nii läheb tagaots libisema.', 'Tap P as the corner starts and stay on the throttle: that sends the tail sliding.' ] },
		{ h: [ 'Kas teadsid?', 'Did you know?' ], et: 'Kesklinnas on alati vaba parkimiskoht. Jah, see on mäng.', en: 'There is always a free parking space downtown. Yes, this is a game.' },
		{ h: K, et: '{reset} viib kolm sekundit tagasi. Võistlusel jätkad viimasest väravast.', en: '{reset} takes you back three seconds. In a race you go on from the last gate.', m: [ 'Paus ja Tagasi teele päästavad kraavist. Võistlusel jätkad viimasest väravast.', 'Pause and Back on the road get you out of a ditch. In a race you go on from the last gate.' ] },
		{ h: [ 'Vaatekohad', 'Viewpoints' ], et: 'Sinine valgussammas on vaatekoht. Peatu selle sees, vaata ringi ja saad XP-d.', en: 'A blue pillar of light is a viewpoint. Stop inside it, look around and get XP.' },
		{ h: [ 'Jaga', 'Share' ], et: 'Korduse nupp Jaga teeb su parimast hetkest videoklipi. 9:16 raam sobib telefoni ja TikTokki.', en: 'Share in the replay turns your best moment into a video clip. The 9:16 frame fits phones and TikTok.' },
		{ h: N, et: 'Nitro täitub kõige kiiremini õhus ja driftides.', en: 'Nitro refills fastest in the air and in a drift.' },
		{ h: [ 'Polt', 'Polt' ], et: 'Raha otsas? Polt otsib kullereid. Vii toit kohale enne, kui see maha jahtub.', en: 'Short of cash? Polt is hiring couriers. Deliver the food before it goes cold.' },
		{ h: K, et: '{cam} vahetab kaamerat: droonist kuni esistangeni.', en: '{cam} changes the camera: from the drone down to the bumper.', m: '' },
		{ h: [ 'Saladus', 'Secret' ], et: 'Kusagil linnas seisab auto, mida üheski nimekirjas pole. Kui leiad, sõida lähemale.', en: 'Somewhere in town stands a car that is on no list. If you find it, drive closer.' },
		{ h: [ 'Tallinna märgid', 'Tallinn badges' ], et: 'Linna peale on peidetud Tallinna märgid. Osa autosid avaneb ainult nendega.', en: 'Tallinn badges are hidden all over town. Some cars open only with them.' },
		{ h: [ 'Start', 'The start' ], et: 'Hoia stardiloenduse ajal pöörded rohelises alas. Ideaalne start annab hoogu ja XP-d.', en: 'Keep the revs in the green through the countdown. A perfect start gives you a push and XP.' },
		{ h: K, et: 'F1 näitab kõiki nuppe. Sealsamas saad need oma käe järgi ümber panna.', en: 'F1 shows every control. You can set them your own way on the same page.', m: '' },
		{ h: [ 'Navi', 'Navigator' ], et: 'Paremklõps suurel kaardil paneb sihtkoha. Navi juhatab pärisliikluse reeglite järgi.', en: 'Right click on the big map sets a destination. The navigator follows the real traffic rules.', m: [ 'Vajuta suurel kaardil Vali kaardilt ja märgi sihtkoht. Navi juhatab teed.', 'Press Pick on the map on the big map and mark a destination. The navigator shows the way.' ] },
		{ h: [ 'Kiiruskaamerad', 'Speed cameras' ], et: 'Siin linnas kiiruskaamera trahvi ei tee. Ta peab su rekordit.', en: 'In this town a speed camera does not fine you. It keeps your record.' },
		{ h: [ 'Drift', 'Drift' ], et: 'Peatu roosa valgussamba juures ja sul on neli minutit, et punkte koguda.', en: 'Stop at a pink pillar of light and you have four minutes to score.' },
		{ h: [ 'Fotorežiim', 'Photo mode' ], et: '{photo} peatab hetke. Esimene foto igas vaatekohas annab XP-d.', en: '{photo} freezes the moment. The first photo at each viewpoint gives XP.', m: [ 'Paus ja Fotorežiim peatavad hetke. Esimene foto igas vaatekohas annab XP-d.', 'Pause and Photo mode freeze the moment. The first photo at each viewpoint gives XP.' ] },
		{ h: N, et: 'Hoia {spin}, et veojõukontroll välja lülitada. Rattad käivad tühjalt ja suitsu jagub.', en: 'Hold {spin} to switch traction control off. The wheels spin and there is smoke for everyone.', m: '' },
		{ h: [ 'Embleem', 'Emblem' ], et: 'Joonista garaažis oma embleem. Seda näevad teised edetabelis ja sinu auto küljel.', en: 'Draw your own emblem in the garage. Others see it on the boards and on the side of your car.' },
		{ h: [ 'Tankla', 'Fuel' ], et: 'Täis paak annab viieks minutiks 25 % rohkem XP-d.', en: 'A full tank gives you 25 % more XP for five minutes.' },
		{ h: [ 'Kas teadsid?', 'Did you know?' ], et: 'Autoga ujuda ei saa. Oleme korduvalt proovinud.', en: 'Cars do not swim. We have tried, more than once.' },
		{ h: [ 'Kummitus', 'Ghost' ], et: 'Kummitus on sinust järgmise sõitja päris sõit. Püüa ta kinni ja tõused edetabelis.', en: 'The ghost is the real run of the driver just ahead of you. Catch it and you move up the board.' },
		{ h: [ 'Live linn', 'Live city' ], et: 'Teised autod linnas on päris inimesed. Kopeeri toa link ja kutsu sõber samasse linna.', en: 'The other cars in town are real people. Copy the room link and invite a friend to the same city.' },
		{ h: N, et: 'Sidurilöök: hoia {clutch}, tõsta pöörded üles ja lase sidur kurvis järsult lahti.', en: 'Clutch kick: hold {clutch}, raise the revs and let the clutch go hard in the corner.', m: '' },
		{ h: [ 'Osakastid', 'Part crates' ], et: 'Kollane kast minikaardil tähendab, et lähedal on peidetud tuuninguosa.', en: 'A yellow box on the minimap means a hidden tuning part is close.' },
		{ h: [ 'Polt', 'Polt' ], et: 'Kebab elab ühe drifti üle. Kaste mitte. Sõida sujuvalt ja saad viis tärni.', en: 'The kebab survives one drift. The sauce does not. Drive smoothly for five stars.' },
		{ h: [ 'Töökoda', 'Workshop' ], et: 'Sõida autotöökoja uksest sisse ja tuuningu leht avaneb kohapeal.', en: 'Drive in through a car workshop’s door and the tuning page opens right there.' },
		{ h: K, et: '{box} vahetab automaadi ja käsikasti. Käsikastiga käib {up} käigu üles ja {down} alla.', en: '{box} switches between automatic and manual. In manual {up} shifts up and {down} shifts down.', m: '' },
		{ h: [ 'Jalgpall', 'Football' ], et: 'A. Le Coq Arenal ootab autost kõrgem pall. Kaks minutit, nii palju väravaid kui jõuad.', en: 'A ball taller than your car waits at A. Le Coq Arena. Two minutes, as many goals as you can.' },
		{ h: [ 'Pesula', 'Car wash' ], et: 'Auto läheb sõites mustaks, kruusal ja murul palju kiiremini. Sõida pesulasse sisse ja see tuleb puhtana välja.', en: 'The car gets dirty as you drive, much faster on gravel and grass. Drive into a car wash and it comes out clean.' },
		{ h: [ 'Sprint', 'Sprint' ], et: 'Murul, hoovis ja platsil jookseb kell kolm korda kiiremini. Püsi tänaval.', en: 'On grass, in yards and on open lots the clock runs three times faster. Stay on the street.' },
		{ h: [ 'Korduse kaamerad', 'Replay cameras' ], et: 'Proovi korduses kaamerat Tele ja kiirust 0,25x. Iga hüpe näeb välja nagu teleülekanne.', en: 'Try the TV camera and 0.25x speed in the replay. Every jump looks like a broadcast.' },
		{ h: [ 'Vanasadam', 'Old harbour' ], et: 'Silja Europa autotekile saab päriselt sisse sõita. Piletit keegi ei küsi.', en: 'You can really drive onto Silja Europa’s car deck. Nobody asks for a ticket.' },
		{ h: [ 'Hüpped', 'Jumps' ], et: 'Nõmme suusahüppemäelt saab ka autoga hüpata. Loeb ainult ratastele maandumine.', en: 'You can jump off the Nõmme ski hill in a car too. Only landing on the wheels counts.' },
		{ h: [ 'Elektriautod', 'Electric cars' ], et: 'Elektriauto paneb pidurdades osa voolu akusse tagasi. Laadijad on kaardil.', en: 'An electric car puts some charge back when you brake. The chargers are on the map.' },
		{ h: [ 'Päeva sõit', 'Daily drive' ], et: 'Iga päev üks rada, üks auto ja kolm katset. Kõigile samad.', en: 'One route, one car and three tries a day. The same for everyone.' },
		{ h: K, et: 'Hoia paremat hiireklahvi ja liiguta hiirt, et sõidu ajal ringi vaadata.', en: 'Hold the right mouse button and move the mouse to look around while driving.', m: '' },
		{ h: [ 'Tänavarekordid', 'Street records' ], et: 'Pikal tänaval algab rekordikatse ise, kui sõidad selle otsast sisse. Püsi tänaval lõpuni.', en: 'On a long street a record attempt starts by itself when you enter from its end. Stay on it to the finish.' },
		{ h: [ 'Vigursõit', 'Gymkhana' ], et: 'Iga ümber aetud koonus maksab sekundi. Kell peatub alles siis, kui auto seisab kollases kastis.', en: 'Every cone you knock over costs a second. The clock stops only when the car stands in the yellow box.' },
		{ h: [ 'Neljapäev', 'Thursday' ], et: 'Neljapäeva õhtul kell 18 kuni 23 on Ülemiste parklas topelt XP.', en: 'On Thursday evenings from 18 to 23 the Ülemiste car park gives double XP.' },
		{ h: [ 'Käsipesu', 'Self-service wash' ], et: 'Iseteeninduspesulas oled ise survepesuri taga. Ära unusta tagaotsa.', en: 'At a self-service wash you hold the pressure washer yourself. Do not forget the back.' },
		{ h: [ 'Garaaž', 'Garage' ], et: 'Seadistus on igal autol oma: kõrgus, vedrustus, veljed ja summuti.', en: 'Every car keeps its own setup: ride height, suspension, wheels and exhaust.' },
		{ h: [ 'Kindlustuse riskihinnang', 'Insurance risk score' ], et: 'Puhas sõit maksab end ära: avariideta kilomeetrid annavad poolteist korda rohkem XP-d.', en: 'Clean driving pays: kilometres without a crash give one and a half times the XP.' },
		{ h: [ 'Kaardipatrull', 'Map patrol' ], et: 'Nägid viltust maja või auku teel? Paus ja Märgi kaardiviga. Leitud vead annavad XP-d.', en: 'Seen a crooked house or a hole in the road? Pause and Mark a map fault. Faults you find give XP.' },
		{ h: [ 'Muusika', 'Music' ], et: '{next} paneb mängima järgmise loo.', en: '{next} plays the next song.', m: '' },
		{ h: [ 'Lennurada', 'The runway' ], et: 'Lennujaama rajal on neli hüpperampi. Lennuluba pole vaja.', en: 'There are four jump ramps on the airport runway. No pilot’s licence needed.' },
		{ h: [ 'Konto', 'Account' ], et: 'Logi sisse ja su autod, XP ja rekordid on igas seadmes kaasas.', en: 'Sign in and your cars, XP and records follow you to every device.' },
		{ h: [ 'Kas teadsid?', 'Did you know?' ], et: 'Siin Tallinnas pole ummikuid, teetöid ega novembrit. Naudi.', en: 'This Tallinn has no traffic jams, no roadworks and no November. Enjoy.' },
	];
	const KEYS = { nitro: 'Shift', replay: 'K', map: 'M', hand: 'Tühik', reset: 'R', cam: 'C', photo: 'V', spin: 'Z', clutch: 'X', box: 'G', up: 'E', down: 'Q', next: 'N' };

	const $ = id => document.getElementById( id ), el = $( 'loading' ), win = window;
	const ls = { get: ( k, d ) => { try { return localStorage.getItem( k ) ?? d; } catch { return d; } }, set: ( k, v ) => { try { localStorage.setItem( k, v ); } catch { /* private mode */ } } };
	const touch = matchMedia( '(pointer: coarse)' ).matches;
	// the language as i18n.js reads it
	const lang = () => { const q = new URLSearchParams( location.search ).get( 'lang' ); return q === 'et' || q === 'en' ? q : ls.get( 'tsoit2.lang', '' ) || ( ( navigator.language || 'et' ).toLowerCase().startsWith( 'et' ) ? 'et' : 'en' ); };
	const list = TIPS.filter( p => ! touch || p.m !== '' );

	let i = + ls.get( 'tr.tip', 0 ) % list.length || 0, used = false, auto = 0, pad = 0, t0 = 0, p = 0, hideT = 0, sx = null, sy = 0;
	const prev = [ false, false ];

	function paint() {

		const q = list[ i ], l = lang() === 'en' ? 1 : 0;
		$( 'ls-head' ).textContent = q.h[ l ];
		const s = touch && q.m ? q.m[ l ] : l ? q.en : q.et, box = $( 'ls-text' );
		box.textContent = '';
		s.split( /\{(\w+)\}/ ).forEach( ( a, n ) => {

			if ( n % 2 === 0 ) { box.append( a ); return; }
			const k = document.createElement( 'kbd' );
			k.textContent = api.key && api.key( a ) || ( l && a === 'hand' ? 'Space' : KEYS[ a ] );
			box.append( k );

		} );
		$( 'ls-n' ).textContent = ( i + 1 ) + ' / ' + list.length;
		const c = $( 'ls-tip' ); c.classList.remove( 'in' ); void c.offsetWidth; c.classList.add( 'in' );

	}

	function step( d, own = true ) {

		if ( own ) used = true;
		i = ( i + d + list.length ) % list.length;
		paint();

	}

	function picture( o ) {

		let q = o.id && PICS.find( a => a.slice( 3 ).includes( o.id ) );
		if ( ! q && o.x !== undefined ) {

			let best = NEAR;
			for ( const a of PICS ) { const d = a[ 1 ] === null ? 1e9 : Math.hypot( a[ 1 ] - o.x, a[ 2 ] - o.z ); if ( d < best ) { best = d; q = a; } }

		}

		if ( ! q ) { const last = ls.get( 'tr.pic', '' ), rest = PICS.filter( a => a[ 0 ] !== last ); q = rest[ Math.floor( Math.random() * rest.length ) ]; }
		ls.set( 'tr.pic', q[ 0 ] );
		const im = $( 'ls-pic' ), small = '/loading/' + q[ 0 ] + '-s.webp', big = '/loading/' + q[ 0 ] + '.webp';
		const src = Math.max( innerWidth, innerHeight * 16 / 9 ) * ( devicePixelRatio || 1 ) > 1100 && ! ( touch && innerWidth < 500 && ( navigator.connection || {} ).saveData ) ? big : small;
		if ( im.getAttribute( 'src' ) !== src ) { im.classList.remove( 'on' ); im.src = src; }
		if ( im.complete && im.naturalWidth ) im.classList.add( 'on' );
		// the sides of an ultrawide screen: the small file, blurred (the same 16:9 box as the menu in the middle)
		$( 'ls-back' ).style.backgroundImage = innerWidth / innerHeight > 17 / 9 ? `url(${small})` : 'none';

	}

	function open( o ) {

		clearTimeout( hideT );
		api.open = true; used = false; t0 = performance.now(); p = 0;
		el.style.display = 'block'; el.classList.remove( 'out', 'gate' ); el.classList.toggle( 'boot', !! o.boot );
		$( 'ls-kind' ).textContent = o.kind || ''; $( 'ls-title' ).textContent = o.title || '';
		picture( o ); paint(); progress( 0, o.msg || '' );
		clearInterval( auto ); auto = setInterval( () => { if ( ! used && ! document.hidden ) step( 1, false ); }, 9000 );
		clearInterval( pad ); pad = setInterval( () => {

			const now = [ false, false ];
			for ( const g of navigator.getGamepads ? navigator.getGamepads() : [] ) if ( g && g.mapping === 'standard' ) { now[ 0 ] ||= g.buttons[ 14 ]?.pressed; now[ 1 ] ||= g.buttons[ 15 ]?.pressed; }
			for ( const n of [ 0, 1 ] ) { if ( now[ n ] && ! prev[ n ] ) step( n ? 1 : - 1 ); prev[ n ] = now[ n ]; }

		}, 60 );

	}

	function progress( v, msg ) {

		p = Math.max( p, v );
		$( 'loadbar' ).style.width = ( p * 100 ).toFixed( 1 ) + '%';
		$( 'ls-pct' ).textContent = Math.round( p * 100 ) + ' %';
		if ( msg !== undefined ) $( 'loadmsg' ).textContent = msg;

	}

	function hide() {

		if ( ! api.open ) return;
		progress( 1 );
		api.open = false; clearInterval( auto ); clearInterval( pad ); sx = null;
		// the next screen starts with the next hint; a screen that only flashed by has not used its hint up
		ls.set( 'tr.tip', performance.now() - t0 > 1500 ? ( i + 1 ) % list.length : i );
		if ( performance.now() - t0 > 1500 ) i = ( i + 1 ) % list.length;
		el.classList.add( 'out' );
		hideT = setTimeout( () => { el.style.display = 'none'; }, 480 );

	}

	// the gate at the end of the first load (the browser wants a key or a tap before it lets sound play)
	function gate( msg ) { el.classList.add( 'gate' ); $( 'loadmsg' ).textContent = msg; }

	const api = win.loadScreen = { open: false, key: null, show: open, progress, hide, gate, step, tips: TIPS, pics: PICS, keys: KEYS };

	// the arrows turn the hints and nothing else while the screen is up (capture, registered before the game's own listeners)
	const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
	win.addEventListener( 'keydown', e => {

		if ( ! api.open || e.code !== 'ArrowLeft' && e.code !== 'ArrowRight' ) return;
		eat( e );
		if ( ! e.repeat ) step( e.code === 'ArrowRight' ? 1 : - 1 );

	}, true );
	const arrow = e => api.open && e.target.closest && e.target.closest( '#loading button' );
	win.addEventListener( 'pointerdown', e => {

		const b = arrow( e );
		if ( b ) { eat( e ); step( b.id === 'ls-next' ? 1 : - 1 ); return; }
		sx = api.open ? e.clientX : null; sy = e.clientY;

	}, true );
	win.addEventListener( 'pointerup', e => {

		if ( arrow( e ) ) { eat( e ); sx = null; return; }
		if ( ! api.open || sx === null ) return;
		const dx = e.clientX - sx, dy = e.clientY - sy;
		sx = null;
		if ( Math.abs( dx ) > 40 && Math.abs( dx ) > Math.abs( dy ) * 1.4 ) { eat( e ); step( dx < 0 ? 1 : - 1 ); }

	}, true );

	$( 'ls-pic' ).addEventListener( 'load', e => e.target.classList.add( 'on' ) );
	open( { boot: true, msg: lang() === 'en' ? 'Loading the city' : 'Laen linna' } );
	progress( 0.05 );

} )();
