// The achievements' engine (Martin, 20 Dec 2026): counts what the player does and works out which of the 200 (achieve-list.js)
// are bronze, silver or gold. It draws nothing and pays no XP: a silver opens the achievement's icon as an emblem shape, a gold
// its name as a title (achieve-page.js, emblem-editor.js). See "Achievements" in .claude/rules/achievements.md.
//
//   ach = new Achievements( c )         c: what main.js hands in (see the constructor)
//   ach.tick( dt )                      once a frame while the player drives
//   ach.ev( kind, data )                something happened (the list under EVENTS)
//   ach.value( a ), ach.tier( n )       where an achievement stands
//
// Kept: store `ach` { c: counters, t: one digit per achievement (0..3), p: up to three shown on the profile, ti: title } and
// `achs` { sets of places }, both in the account's save (cloudsave.js). Tiers never go down: a number may (a rating), a medal not.
import { FOUNT, GLEHN, onBridge, inMarket } from './nomme-turg-rules.js';
import { ECO } from './fuel-use.js';
import { viewsAll, viewsIn } from './view-flight.js';
import { ACH, ACH_BY } from './achieve-list.js';
import { STATIONS, CHAIN_TOTAL } from './fuel-stations.js';
import { WASHES } from './wash.js';
import { CHARGERS } from './charge-stations.js';
import { DISTRICTS, tlnCount } from './badges.js';
import SIGNS from './signs-data.json';
import { STOPS } from './stops-rules.js';
import { trainTime } from './railrace.js';
import { FARMS, inMuseum } from './evm-rules.js';

const N = ACH.length;
const BMW = new Set( [ 'coupe', 'm3e36', 'm5e39' ] );
const RALLY = new Set( [ 'celica', 'gryaris', 'delta', 'quattro', 'pikes', 'fiesta', 'fabia', 'i20' ] );
const TALLINN = new Set( [ 'Kesklinn', 'Põhja-Tallinn', 'Haabersti', 'Kristiine', 'Mustamäe', 'Nõmme', 'Lasnamäe', 'Pirita' ] );
const WEST = new Set( [ 'Keila', 'Paldiski' ] );
const ROLL = Math.PI * 2 * 0.85; // a whole turn in the air, less what the landing takes
// shopping centres [ name, x, z, r ] (malls-data.json: the places called a centre)
const MALLS = [ [ 'Kristiine', - 896, 1138, 165 ], [ 'Rocca', - 5007, 1175, 221 ], [ 'Mustika', - 3252, 2961, 153 ], [ 'Ülemiste', 3094, 1654, 202 ], [ 'Nautica', 1261, - 522, 146 ], [ 'Lasnamäe Centrum', 7041, - 476, 152 ], [ 'Sikupilli', 2505, 1123, 146 ], [ 'Järve', - 1106, 4843, 186 ], [ 'Magistral', - 2370, 3966, 95 ], [ 'Mustamäe', - 2883, 3170, 105 ], [ 'Viimsi', 4827, - 7639, 92 ], [ 'Arsenal', - 1318, - 1625, 119 ], [ 'Peetri', 3759, 4310, 78 ], [ 'IKEA', 5096, 10879, 124 ], [ 'Tabasalu', - 10785, 966, 68 ], [ 'Lasnamäe', 4667, - 9, 84 ] ];
// street furniture by props.js number, and everything that counts as a kind of it ('wire', 'plank' ... are the fences: fences.js; the rest raceway.js MOB)
const TYPE_KIND = { 6: 'bin', 10: 'hedge', 11: 'concfence', 7: 'sign', 8: 'sign', 13: 'sign', 30: 'sign', 31: 'sign', 34: 'sign', 35: 'sign' };
const FURNITURE = new Set( [ 'lgate', 'plank', 'wire', 'ironfence', 'hedge', 'bin', 'bollard', 'sign', 'hydrant', 'locker', 'rack', 'recyc', 'planter', 'picnic', 'postbox', 'cabinet', 'concfence' ] );
const night = () => { const h = new Date().getHours(); return h >= 22 || h < 6; }; // the player's own clock: the city's is always noon
const dayNo = () => { const d = new Date(); return Math.round( Date.UTC( d.getFullYear(), d.getMonth(), d.getDate() ) / 864e5 ); };
const near = ( p, x, z, r ) => Math.abs( p.x - x ) < r && Math.abs( p.z - z ) < r && Math.hypot( p.x - x, p.z - z ) < r;

export class Achievements {

	// c: { store, game, vehicle, career, boonus, xp, live, roads, world, account, ctl, lane(), district(), street(), ground( x, z, y ),
	//      carId(), piClass(), stock(), lowest(), life(), open: { wheels(), discs(), engine(), cars(), carsAll(), shops(), shopsAll, crates(), secret() },
	//      layers(), terrace( p ), runway( x, z ), buses(), isEv( id ), dirt(), places: { name: { x, z } }, onTier( list, first ) }
	constructor( c ) {

		this.c = c;
		const s = c.store.get( 'ach', null ) || {}, q = c.store.get( 'achs', null ) || {};
		this.fresh = ! s.t; // never counted before: what is reached already is told in one line
		this.n = {}; for ( const k in s.c || {} ) if ( Number.isFinite( s.c[ k ] ) ) this.n[ k ] = s.c[ k ];
		this.t = String( s.t || '' ).replace( /[^0-3]/g, '0' ).padEnd( N, '0' ).slice( 0, N ).split( '' ).map( Number );
		this.pins = Array.isArray( s.p ) ? s.p.filter( n => ACH_BY.has( n ) ).slice( 0, 3 ) : [];
		this.title = ACH_BY.has( s.ti ) ? s.ti : 0;
		this.sets = {}; for ( const k of [ 'sinkcars', 'malls', 'pitches', 'fooddist', 'classes', 'cells', 'cartchains', 'stopsn', 'evmfarms', 'furnkinds' ] ) this.sets[ k ] = new Set( Array.isArray( q[ k ] ) ? q[ k ] : [] );
		this.cars = q.cars && typeof q.cars === 'object' ? { ...q.cars } : {}; // kilometres per car
		this.top = { one: s.o1 | 0, three: s.o3 | 0 }; // places on the boards, from the server (topRows)
		this.dirty = false; this.saveT = 0; this.checkT = 0; this.halfT = 0; this.slowT = 0; this.d = null;
		this.x = { down: new Map(), hist: [], fells: [], trees: [], sinks: [], foods: [], run6: new Set(), runways: new Set(), yaw: null, spinYaw: 0, rndYaw: 0, air: null, inside: {}, tags: {}, stopT: 0, dryKm: 0 };
		addEventListener( 'pagehide', () => this.save( true ) );

	}

	// ---------- counters ----------
	add( k, n = 1 ) { if ( n > 0 ) { this.n[ k ] = ( this.n[ k ] || 0 ) + n; this.dirty = true; } }
	max( k, v ) { if ( v > ( this.n[ k ] || 0 ) ) { this.n[ k ] = v; this.dirty = true; } }
	put( k, v ) { const s = this.sets[ k ]; if ( ! s.has( v ) ) { s.add( v ); this.dirty = true; } }

	save( now ) {

		if ( ! this.dirty && ! now ) return;
		this.dirty = false;
		const c = {}; for ( const k in this.n ) c[ k ] = Math.round( this.n[ k ] * 100 ) / 100;
		this.c.store.set( 'ach', { c, t: this.t.join( '' ), p: this.pins, ti: this.title, o1: this.top.one, o3: this.top.three } );
		const q = {}; for ( const k in this.sets ) q[ k ] = [ ...this.sets[ k ] ];
		q.cars = {}; for ( const k in this.cars ) q.cars[ k ] = Math.round( this.cars[ k ] * 100 ) / 100;
		this.c.store.set( 'achs', q );

	}

	// ---------- what the game keeps already ----------
	// { key: value or [ value, total ] }; null = not known yet (the city's data still loading)
	derive( slow ) {

		const { c } = this, g = c.game, S = c.store, D = g.data, J = g.jumpBest || {}, L = c.life(), cr = c.career, O = c.open, F = g.found;
		const d = this.d || ( this.d = {} );
		d.km = L.km; d.hours = L.ms / 36e5; d.races = L.races;
		d.jumpd = J.dist ? J.dist.v : 0; d.jumpt = J.air ? J.air.v : 0; d.jumph = J.h ? J.h.v : 0;
		d.camv = Math.max( 0, ...Object.values( g.camBest || {} ) );
		d.driftbest = g.driftBest ? g.driftBest.v : 0;
		d.sinkcars = this.sets.sinkcars.size; d.malls = this.sets.malls.size; d.cells = this.sets.cells.size; d.classes = this.sets.classes.size; d.cartchains = this.sets.cartchains.size; d.furnkinds = [ this.sets.furnkinds.size, FURNITURE.size ]; d.stopsn = [ this.sets.stopsn.size, STOPS.length ]; d.evmfarms = [ this.sets.evmfarms.size, FARMS.length ];
		d.pitches = [ this.sets.pitches.size, 91 ]; d.fooddist = [ this.sets.fooddist.size, DISTRICTS.length ];
		d.top1 = this.top.one; d.top3 = this.top.three;
		const P = S.get( 'polt', null ) || {}, O2 = S.get( 'cour', null ) || {};
		d.orders = O2.n || 0; d.eur = P.eur || 0; d.poltlv = P.lvl || 0;
		d.streak = c.boonus.best / 1000;
		const km = Object.entries( this.cars ), sum = f => km.reduce( ( a, [ id, v ] ) => f( id ) ? a + v : a, 0 );
		d.cars10 = km.filter( q => q[ 1 ] >= 10 ).length; d.carmax = Math.max( 0, ...km.map( q => q[ 1 ] ) );
		d.kmvolvo = this.cars.touring || 0; d.kmbmw = sum( id => BMW.has( id ) ); d.kmrally = sum( id => RALLY.has( id ) ); d.kmev = sum( id => c.isEv( id ) );
		d.wheels = O.wheels(); d.discs = O.discs(); d.engine = O.engine(); d.cars = [ O.cars(), O.carsAll() ]; d.shops = [ O.shops(), O.shopsAll ]; d.crates = O.crates(); d.secret = O.secret();
		d.layers = c.layers();
		d.fuel = [ STATIONS.filter( s => F.fuel.has( s.k ) ).length, STATIONS.length ];
		const ch = Object.keys( CHAIN_TOTAL ).filter( k => CHAIN_TOTAL[ k ] > 1 );
		d.chains = [ ch.filter( k => STATIONS.every( s => s.chain !== k || F.fuel.has( s.k ) ) ).length, ch.length ];
		d.charge = [ CHARGERS.filter( s => F.charge.has( s.k ) ).length, CHARGERS.length ];
		d.wash = [ WASHES.filter( s => F.wash.has( s.k ) ).length, WASHES.length ];
		d.golds = this.t.filter( ( v, i ) => v === 3 && i !== 199 ).length;
		if ( D && D.tracks.length ) {

			const T = D.tracks.filter( q => ! q.gym ), G = D.tracks.filter( q => q.gym ), done = q => !! ( g.best( q.id ) || g.best( q.id + '.r' ) );
			d.tokens = tlnCount( F.tokens ); d.views = [ viewsIn( D, F.views ), viewsAll( D ) ]; d.photos = [ viewsIn( D, cr.found.photo ), viewsAll( D ) ];
			d.zones = [ D.zones.filter( z => g.dzBest[ z.id ] ).length, D.zones.length ];
			d.tracks = [ T.filter( done ).length, T.length ]; d.gyms = [ G.filter( done ).length, G.length ];
			const tw = g.best( 'vigur-trepijooks' ); d.towert = tw ? tw.t : 0;

		}
		if ( cr.food.length ) d.food = [ cr.found.food.size, cr.food.length ];
		d.dist = [ cr.distDone.size, DISTRICTS.length ];
		if ( slow && cr.streets.length ) {

			let one = 0, two = 0;
			for ( const s of cr.streets ) { const a = !! g.best( s.id + '.a' ), b = !! g.best( s.id + '.b' ); if ( a || b ) one ++; if ( a && b ) two ++; }
			d.streets = one; d.streets2 = two;

		}
		return d;

	}

	// { v: where it stands, T: [ bronze, silver, gold ] as numbers (a null total = not known yet) }
	value( a ) {

		const d = this.d || this.derive( true );
		let v, all = null;
		if ( a.src[ 0 ] === '=' ) { v = d[ a.src.slice( 1 ) ]; if ( Array.isArray( v ) ) [ v, all ] = v; } else v = this.n[ a.src ];
		const T = a.tiers.map( q => q === 'all' ? all : q === 'half' ? all && Math.max( 1, Math.ceil( all / 2 ) ) : q );
		return { v: v === undefined ? ( a.low ? null : 0 ) : v, T };

	}

	// 0..3 by the numbers alone
	reached( a ) {

		const { v, T } = this.value( a );
		if ( v === null || ( a.low && a.unit === 's' && ! ( v > 0 ) ) ) return 0;
		let k = 0;
		for ( let i = 0; i < T.length; i ++ ) if ( T[ i ] !== null && ( a.low ? v <= T[ i ] : v >= T[ i ] && T[ i ] >= 0 ) ) k = i + 1;
		return T.length === 1 ? k * 3 : k;

	}

	tier( n ) { return this.t[ n - 1 ]; }
	counts() { const q = [ 0, 0, 0, 0 ]; for ( const v of this.t ) q[ v ] ++; return { bronze: q[ 1 ], silver: q[ 2 ], gold: q[ 3 ], any: N - q[ 0 ], all: N }; }

	// how far towards the next tier (0..1), that tier (1..3) and its number; null when all is done
	next( a ) {

		const k = this.tier( a.n ); if ( k >= 3 ) return null;
		const { v, T } = this.value( a ), i = T.length === 1 ? 0 : k, to = T[ i ];
		const f = to === null || v === null ? 0 : a.low ? ( a.unit === 'bk' ? ( 13 - v ) / ( 13 - to ) : v > 0 ? to / v : 0 ) : v / to;
		return { f: Math.max( 0, Math.min( 1, f ) ), v, to, tier: T.length === 1 ? 3 : i + 1 };

	}

	check( slow ) {

		this.derive( slow );
		const won = [];
		for ( let r = 0; r < 2; r ++ ) { // (the gold count of nr 200 moves with the rest)

			for ( const a of ACH ) { const k = this.reached( a ); if ( k > this.t[ a.n - 1 ] ) { this.t[ a.n - 1 ] = k; won.push( [ a, k ] ); } }
			this.d.golds = this.t.filter( ( v, i ) => v === 3 && i !== 199 ).length;

		}
		const first = this.fresh; if ( this.c.game.data ) this.fresh = false;
		if ( won.length ) { this.save( true ); this.c.onTier( won, first ); } else if ( first ) this.dirty = true;

	}

	// the server's tiers (another device may be further): never down
	merge( t ) { let up = false; for ( let i = 0; i < N && i < t.length; i ++ ) { const v = + t[ i ]; if ( v > this.t[ i ] && v <= 3 ) { this.t[ i ] = v; up = true; } } if ( up ) this.save( true ); }

	// what the server's player page says about the boards
	topRows( rows ) { const a = rows.filter( r => r.rank === 1 ).length, b = rows.filter( r => r.rank <= 3 ).length; if ( a !== this.top.one || b !== this.top.three ) { this.top = { one: a, three: b }; this.dirty = true; } }

	pin( n ) { if ( this.pins.includes( n ) ) this.pins = this.pins.filter( q => q !== n ); else if ( this.tier( n ) ) this.pins = [ ...this.pins, n ].slice( - 3 ); this.save( true ); }
	setTitle( n ) { this.title = this.title === n || this.tier( n ) < 3 ? 0 : n; this.save( true ); }

	// ---------- EVENTS ----------
	ev( kind, o = {} ) {

		const { c, x } = this, v = c.vehicle, p = v.pos, g = c.game, spec = v.spec, now = performance.now() / 1000;
		switch ( kind ) {

			// something came down (vehicle.js onFell): o.tr the post, tree or stack, o.kind its sound
			case 'fell': {

				// several of the body's spheres meet the same thing in one step, and a board stands on five posts: each thing once
				const tr = o.tr, what = tr.tyres ? 'tyres' : tr.what, key = tr.item || tr.x.toFixed( 1 ) + ',' + tr.z.toFixed( 1 );
				x.fellAt = now;
				for ( const [ k, q ] of x.down ) if ( now - q > 3 ) x.down.delete( k );
				const seen = x.down.has( key ); x.down.set( key, now ); if ( seen ) return;
				// trolley shelters (trolleys.js): a line counts every trolley in it; the most within ten seconds; whose shelters
				if ( what === 'carts' ) { this.add( 'carts', tr.n ); x.carts = ( x.carts || [] ).filter( q => now - q[ 0 ] < 10 ); x.carts.push( [ now, tr.n ] ); this.max( 'cartburst', x.carts.reduce( ( s, q ) => s + q[ 1 ], 0 ) ); }
				else if ( what === 'cartshed' ) { this.add( 'cartshed' ); if ( tr.chain ) this.put( 'cartchains', tr.chain ); }
				else if ( what === 'thuja' ) this.smashed( 'bench' ); // (the café's hedge at Nõmme turg)
				else if ( what === 'stall' ) this.add( 'stall' );
				else if ( what ) this.add( what );
				else if ( o.kind === 'wood' ) { if ( tr.type === 5 ) this.smashed( 'bench' ); }
				else if ( o.kind === 'plastic' ) { if ( tr.type === - 1 ) this.add( 'board' ); }
				else this.smashed( o.kind );
				// street furniture and fences by kind (26 Dec 2026): what has no counter of its own above
				if ( what === 'bollard' ) this.smashed( 'metal' );
				const sort = what || ( tr.item || tr.c !== undefined ? '' : TYPE_KIND[ tr.type ] || ( tr.type >= 23 && tr.type <= 29 ? 'sign' : '' ) );
				const plate = what === 'yield' || what === 'stopsign' || what === 'limitsign'; // (they have counters of their own and are traffic signs all the same)
				if ( plate ) this.add( 'sign' ); else if ( sort && ! what ) this.add( sort );
				if ( plate || FURNITURE.has( sort ) ) this.put( 'furnkinds', plate ? 'sign' : sort );
				if ( sort === 'plank' || sort === 'wire' || sort === 'ironfence' || sort === 'concfence' || sort === 'hedge' ) { x.panels = ( x.panels || [] ).filter( q => now - q < 10 ); x.panels.push( now ); this.max( 'fenceburst', x.panels.length ); }
				this.add( 'smash' );
				x.fells = x.fells.filter( q => now - q < 10 ); x.fells.push( now ); this.max( 'burst', x.fells.length );
				return;

			}

			// a hit (the rising edge of vehicle.impact): the kind, the speed just before it
			case 'hit': {

				if ( now - ( x.hitAt || - 9 ) < 0.4 ) return; // one crash, several contacts
				x.hitAt = now; x.runHits = ( x.runHits || 0 ) + 1; x.lapHits = ( x.lapHits || 0 ) + 1;
				if ( o.kind === 'ground' ) return;
				if ( x.vBack ) this.add( 'revhit' );
				if ( now - ( x.fellAt || - 9 ) < 0.15 ) return; // already counted as it fell
				if ( o.kind === 'wood' ) return;
				this.smashed( o.kind === 'wall' ? 'house' : o.kind );
				if ( o.kind === 'wall' ) this.max( 'wallv', Math.max( ...x.hist, 0 ) );
				if ( o.kind === 'wall' && inMuseum( p.x, p.z ) ) this.add( 'evmlog' );
				this.add( 'smash' );
				return;

			}

			case 'sink': {

				if ( x.wet ) return; // it bobs in and out: one sinking until it stands on dry land again (half)
				x.wet = true;
				this.add( 'sink' ); this.put( 'sinkcars', spec.id );
				if ( near( p, c.places.port.x, c.places.port.z, 1100 ) ) this.add( 'sinkport' );
				if ( night() ) this.add( 'sinknight' );
				if ( c.district() === 'Pirita' ) this.add( 'sinkpirita' );
				if ( near( p, c.places.fall.x, c.places.fall.z, 450 ) ) this.add( 'sinkfall' );
				if ( c.career.courier ) this.add( 'sinkfood' );
				if ( spec.ev ) this.add( 'sinkev' );
				const J = g.jump; if ( J && J.air && J.t > 0.4 ) this.max( 'waterjump', J.d );
				x.dryKm = 0;
				x.sinks = x.sinks.filter( q => now - q < 300 ); x.sinks.push( now ); this.max( 'sink3', x.sinks.length >= 3 ? 1 : 0 );
				return;

			}

			// a jump ended (modes.js jumps): ok = on its wheels, K = { t, d, h, x, z }, ski = the ski hill's distance or null
			case 'land': {

				const { ok, K, ski } = o, A = x.air;
				if ( ski !== null ) this.add( 'ski' );
				if ( ! ok ) { x.landRow = 0; if ( ski !== null ) x.skiRow = 0; return; }
				this.add( 'jump' ); this.add( 'airmin', K.t / 60 );
				x.landRow = ( x.landRow || 0 ) + 1; this.max( 'landrow', x.landRow );
				if ( ski !== null ) { x.skiRow = ( x.skiRow || 0 ) + 1; this.max( 'skirow', x.skiRow ); }
				if ( g.zone && g.zone.stunt ) this.add( 'stunt' );
				if ( spec.id === 'touring' ) this.max( 'volvojump', K.d );
				{ const lip = c.runway( K.x, K.z ); if ( lip >= 0 ) { x.runways.add( lip ); this.max( 'runway', x.runways.size ); } }
				for ( const b of c.buses() ) { // the buses under the flight's line

					const dx = p.x - K.x, dz = p.z - K.z, l2 = dx * dx + dz * dz || 1, u = ( ( b[ 0 ] - K.x ) * dx + ( b[ 1 ] - K.z ) * dz ) / l2;
					if ( u > 0.05 && u < 0.95 && Math.hypot( K.x + dx * u - b[ 0 ], K.z + dz * u - b[ 1 ] ) < 5 ) this.add( 'busjump' );

				}

				if ( A ) {

					if ( Math.abs( A.roll ) > ROLL ) this.add( 'roll', Math.max( 1, Math.floor( Math.abs( A.roll ) / ROLL ) ) );
					if ( Math.abs( A.pitch ) > ROLL ) this.add( 'flip', Math.max( 1, Math.floor( Math.abs( A.pitch ) / ROLL ) ) );
					if ( A.fwd && v.speed < - 3 ) this.add( 'landback' );

				}
				this.trick( 'jump' );
				return;

			}

			// a drift combo banked (modes.js): the result of driftscore.js
			case 'combo': {

				const s = o.score;
				this.add( 'driftpts', s );
				if ( g.zone && g.zone.id === 'ulemiste' ) this.add( 'driftule', s );
				if ( spec.drive === 'fwd' ) this.max( 'combofwd', s ); else if ( spec.drive === 'awd' ) this.max( 'comboawd', s );
				if ( o.maxDeg > 60 ) this.add( 'drift60' );
				this.trick( 'drift' );
				return;

			}

			// the railway (src/railway.js tricks, src/crossings.js, src/stops.js): metres are kept in kilometres
			case 'rail': {

				const k = o.what; if ( k === 'trainside' ) this.add( 'trainside', o.n / 1000 ); else if ( k === 'raildrive' ) this.add( 'raildrive', o.n / 1000 ); else if ( k === 'stop' ) this.put( 'stopsn', o.n );
				else if ( k === 'trainpass' ) this.add( 'trainpass' ); else if ( k === 'trainclose' ) this.add( 'trainclose' ); else if ( k === 'trainhit' ) this.add( 'trainhit' ); else if ( k === 'trainover' ) this.add( 'trainover' ); else if ( k === 'gate' ) this.add( 'gates' );
				return;

			}

			// the lights (src/road-rules.js): 'redlight', 'amberlight' and 'noentry' are plain counters
			case 'greenlight': if ( o.waited ) this.add( 'waitgreen' ); return;

			// what the XP ledger hears (xp.js award)
			case 'xp':
				if ( o.kind === 'cam' ) this.add( 'cam' ); else if ( o.kind === 'best' ) this.add( 'pb' ); else if ( o.kind === 'rival' ) this.add( 'rival' );
				else if ( o.kind === 'daily' ) this.add( 'daily1' ); else if ( o.kind === 'daily_drive' ) this.add( 'dailyrun' );
				return;

			// a lap, a sprint or a stunt run is done (modes.js finishXp): r the run, t its seconds, isBest
			case 'finish': {

				const { r, t, isBest } = o, id = r.type === 'sprint' ? r.id : r.T.id.replace( /\.r$/, '' ), gym = r.type !== 'sprint' && r.T.gym;
				if ( r.type === 'sprint' ) { this.add( 'sprints' ); if ( r.S.train && t < trainTime( r.S ) ) this.add( 'trainwin' ); }
				else if ( ! gym ) {

					this.add( 'laps' );
					const k = id.startsWith( 'linnaring' ) ? 'lapcity' : id === 'oismae-kart' ? 'lapkart' : id.startsWith( 'laitse' ) ? 'laplaitse' : id.startsWith( 'kloostrimetsa' ) ? 'lapklooster' : '';
					if ( k ) this.add( k );

				} else {

					if ( ! r.cones && ! r.falls ) this.add( 'gymclean' );
					const k = id.startsWith( 'vigur-bussipark' ) ? 'gymbus' : id === 'vigur-trepijooks' ? 'gymtower' : id === 'vigur-harku' ? 'gymharku' : id.startsWith( 'vigur-sadam' ) || id.startsWith( 'vigur-kopli' ) ? 'gymport' : ''; // (Kopli vigursõit jumps onto a ship too: it counts for the harbour's)
					if ( k ) this.add( k );
					this.add( 'pensec', ( r.cones || 0 ) + ( r.falls || 0 ) * 5 );
					if ( ! r.T.tower && ! x.boxOut ) this.add( 'stopbox' );

				}
				if ( ! gym && ! x.lapHits ) this.add( 'clean' );
				x.lapHits = 0;
				if ( ! isBest && r.best && t - r.best.t <= 0.1 ) this.add( 'close' );
				this.put( 'classes', c.piClass() ); if ( c.piClass() === 'D' ) this.add( 'dclass' );
				this.max( 'hitrun', x.runHits || 0 ); x.runHits = 0;
				x.row = x.rowId === id ? x.row + 1 : 1; x.rowId = id; this.max( 'samerow', x.row );
				return;

			}

			// a drift session is over
			case 'driftrun': if ( o.stunt ) this.add( 'freestyle' ); return;
			case 'run': x.runHits = 0; x.lapHits = 0; x.boxOut = false; x.boxIn = false; return;

			// an order delivered (career.js): { stars, left, warm, bag, x, z, tip, n, day }
			case 'order':
				if ( o.market ) this.add( 'turgfood' );
				if ( o.stars >= 4.95 ) this.add( 'star5' ); if ( o.stars < 2 ) this.add( 'star1' );
				if ( o.left >= 0 && o.left <= 5 ) this.add( 'lastsec' ); if ( o.left < 0 ) this.add( 'cold' );
				if ( o.bag.some( q => q === 'K' || q === 'R' ) ) this.add( 'kebab' ); if ( o.bag.includes( 'B' ) ) this.add( 'burger' );
				if ( spec.id === 'f108' ) this.add( 'f1food' ); if ( night() ) this.add( 'nightfood' );
				this.put( 'fooddist', c.career.districtOf( o.x, o.z ) );
				this.add( 'tips', o.tip ); this.max( 'shift', o.n ); if ( o.day ) this.add( 'poltday' );
				return;
			case 'food': x.foods = x.foods.filter( q => now - q < 600 ); x.foods.push( now ); this.max( 'lunch', x.foods.length ); return;

			case 'washed': if ( o.dirty ) { this.add( 'washed' ); if ( o.self ) this.add( 'selfwash' ); } if ( o.full ) x.washT = now; return;
			case 'goal': this.add( 'goal' ); if ( o.pitch !== undefined ) this.put( 'pitches', o.pitch ); if ( o.game ) this.max( 'goals1', o.game ); return;
			case 'horn': {

				if ( now - ( x.hornAt || - 9 ) < 0.4 ) return;
				x.hornAt = now; this.add( 'horn' );
				if ( near( p, c.places.song.x, c.places.song.z, 260 ) ) this.add( 'songhorn' );
				if ( this.nearest() < 60 ) this.add( 'hello' );
				return;

			}

			case 'trip': x.runways.clear(); x.run6.clear(); x.fromTown = false; x.yaw = null; return; // the car was put somewhere else
			case 'own': this.add( 'owngoal' ); return;
			default: this.add( kind, o.n || 1 ); // plain counters: restart, dropfood, mark, check, refuel, charged, nav, song, reset, paint, fbwin, ballout

		}

	}

	smashed( k ) {

		const x = this.x, now = performance.now() / 1000, key = { metal: 'post', glass: 'shelter', car: 'parked', plastic: '' }[ k ] ?? k;
		if ( key ) this.add( key );
		if ( k === 'tree' ) { x.trees = x.trees.filter( q => now - q < 5 ); x.trees.push( now ); if ( x.trees.length >= 3 ) this.max( 'tree3', 1 ); if ( this.c.vehicle.spec.ev ) this.add( 'evtree' ); }
		if ( [ 'tree', 'metal', 'bench', 'glass', 'rail', 'car' ].includes( k ) ) { x.run6.add( k ); if ( x.run6.size === 6 ) this.max( 'combo6', 1 ); }

	}

	// a drift, a jump and a full circle within 15 seconds
	trick( k ) {

		const T = this.x.tags, now = performance.now() / 1000; T[ k ] = now;
		if ( [ 'drift', 'jump', 'donut' ].every( q => now - ( T[ q ] ?? - 99 ) < 15 ) ) { this.add( 'three' ); this.x.tags = {}; }

	}

	nearest() { const L = this.c.live, p = this.c.vehicle.pos; let b = Infinity; if ( L && L.R ) for ( const r of L.R.values() ) { const q = L.at ? L.at( r ) : null; if ( q ) b = Math.min( b, Math.hypot( q.x - p.x, q.z - p.z ) ); } return b; }

	// a place counts when the car comes into it, again only after it has been well away from it
	visit( k, p, x, z, r ) { const I = this.x.inside, d = Math.hypot( p.x - x, p.z - z ); if ( ! I[ k ] && d < r ) { I[ k ] = true; this.add( k ); } else if ( I[ k ] && d > r * 2 + 150 ) I[ k ] = false; }

	// what the engine drinks (src/fuel-use.js); per 100 km counts petrol only, a battery has no L/100
	fuel( km, sp, kmh, dt ) {

		const { x } = this, g = this.c.game, U = g.use, free = ! g.run, cell = g.cell;
		if ( ! U || ! cell ) return;
		if ( ! U.ev ) {

			this.add( 'litres', U.used );
			const q = x.use1 || ( x.use1 = { km: 0, l: 0 } ); q.km += km; q.l += U.used; // kilometre by kilometre
			if ( q.km >= 1 ) { this.max( 'thirst', Math.round( q.l / q.km * 100 ) ); q.km = q.l = 0; }
			if ( free ) { const e = x.eco || ( x.eco = { km: 0, l: 0 } ); e.km += km; e.l += U.used; if ( e.km > 0.3 && e.l / e.km * 100 > ECO ) e.km = e.l = 0; else if ( e.km > 0.3 ) this.max( 'ecorun', e.km ); }

		} else if ( x.eco ) x.eco.km = x.eco.l = 0;
		if ( g.gas > 0.97 && kmh > 30 ) { x.brick = ( x.brick || 0 ) + dt; this.max( 'brick', x.brick ); } else x.brick = 0;
		if ( free && g.gas < 0.02 && g.brk < 0.02 && sp > 5 ) { x.coast = ( x.coast || 0 ) + km * 1000; this.max( 'coast', x.coast ); } else x.coast = 0;
		if ( x.cellKey !== undefined && x.cellKey !== cell.key || cell.lvl > ( x.cellLvl ?? 1 ) + 0.3 ) this.n.tkm = 0; // filled up, or the other kind of car
		x.cellKey = cell.key; x.cellLvl = cell.lvl;
		if ( free && cell.lvl > 0 ) { this.add( 'tkm', km ); this.max( 'tankkm', this.n.tkm ); }

	}

	// ---------- every frame ----------
	// the speed limit under the car (src/speed-limits.js, 26 Dec 2026)
	signs( km, kmh ) {

		const { c, x } = this, L = c.limits && c.limits(), lane = c.lane && c.lane(); if ( ! L || ! L.limit || ! lane || ! lane.on ) return;
		if ( L.over > 0 ) {

			this.add( 'overkm', km ); this.max( 'overmax', Math.min( L.over, 300 ) ); x.obey = 0;
			if ( L.flags & 1 && kmh > 90 ) { if ( ! x.yard ) { x.yard = true; this.add( 'yard90' ); } }

		} else if ( kmh > 8 && kmh <= L.limit + 5 ) {

			this.add( 'limitkm', km ); if ( L.limit <= 30 ) this.add( 'slowkm', km );
			x.obey = ( x.obey || 0 ) + km; this.max( 'limitrow', x.obey );

		}
		if ( kmh < 60 ) x.yard = false;

	}

	tick( dt ) {

		const { c, x } = this, v = c.vehicle, p = v.pos, g = c.game, W = v.wheels, sp = v.speed, kmh = Math.hypot( v.vel.x, v.vel.z ) * 3.6, hold = g.hold || g.cine;
		let on = 0; for ( const w of W ) if ( w.contact ) on ++;
		// moved further than it can drive: a trip, a reset
		if ( x.px !== undefined && Math.hypot( p.x - x.px, p.z - x.pz ) > 60 + kmh * dt ) this.ev( 'trip' );
		x.px = p.x; x.pz = p.z;
		x.vBack = sp < - 1.2 || ( x.vBack && x.hist[ x.hist.length - 1 ] > 4 && sp < 1 );
		x.hist.push( kmh ); if ( x.hist.length > 12 ) x.hist.shift();

		// the wheel and the levers
		if ( c.ctl.handbrake && ! x.hb && kmh > 5 ) this.add( 'handbrake' ); x.hb = c.ctl.handbrake;

		const km = hold || kmh > 430 ? 0 : kmh * dt / 3600;
		if ( on && km > 0 && kmh > 1 ) {

			const id = v.spec.id, surf = W[ 2 ].surf ?? 1;
			this.cars[ id ] = ( this.cars[ id ] || 0 ) + km; this.dirty = true;
			this.fuel( km, sp, kmh, dt );
			if ( kmh > 130 ) this.add( 'km130', km );
			this.signs( km, kmh );
			if ( on === 4 ) this.max( 'vmax', Math.min( kmh, 420 ) );
			if ( surf === 0 || surf === 6 ) this.add( 'kmgrass', km ); else if ( surf === 3 ) this.add( 'kmgravel', km );
			if ( x.night ) this.add( 'kmnight', km ); if ( x.sea ) this.add( 'kmsea', km );
			if ( x.street === 'Laagna tee' ) this.add( 'kmlaagna', km );
			if ( x.ule ) this.add( 'kmulemiste', km ); if ( x.west ) this.add( 'kmwest', km );
			if ( x.stock ) this.add( 'kmstock', km ); if ( x.low ) this.add( 'kmlow', km );
			if ( x.conv ) this.add( 'kmconvoy', km );
			if ( x.wrong ) this.add( 'kmwrong', km ); if ( x.walk ) this.add( 'kmwalk', km );
			if ( sp < - 1 ) { this.add( 'kmrev', km ); x.rev = ( x.rev || 0 ) + km * 1000; this.max( 'revrun', x.rev ); }
			if ( v.drift > 0 && Math.abs( v.slide ) > 0.2 ) this.add( 'kmdrift', km );
			if ( kmh >= 45 && kmh <= 50.5 ) { x.st = ( x.st || 0 ) + km; this.max( 'steady', x.st ); } else x.st = 0;
			x.dryKm += km; this.max( 'drybest', x.dryKm );
			if ( x.washT && ( surf === 0 || surf === 5 || surf === 6 ) ) { if ( performance.now() / 1000 - x.washT < 60 ) this.add( 'remud' ); x.washT = 0; }

		}
		if ( sp > - 0.3 ) x.rev = 0;
		// one drift held
		if ( v.drift > 0 && Math.abs( v.slide ) > 0.15 && kmh > 15 && on ) { x.dr = ( x.dr || 0 ) + dt; x.drOff = 0; this.max( 'driftsec', x.dr ); } else if ( ( x.drOff = ( x.drOff || 0 ) + dt ) > 0.6 ) x.dr = 0;

		this.fountain( dt, p, v, kmh, on );
		// turning: full circles on the spot, and rounds of the same circle
		if ( x.yaw !== null ) {

			let dy = v.yaw - x.yaw; if ( dy > Math.PI ) dy -= 2 * Math.PI; else if ( dy < - Math.PI ) dy += 2 * Math.PI;
			const tight = on >= 2 && kmh > 4 && Math.abs( dy ) / dt > 0.9 && ( kmh / 3.6 ) / ( Math.abs( dy ) / dt + 1e-4 ) < 8;
			if ( tight && ( ! x.spinYaw || Math.sign( dy ) === Math.sign( x.spinYaw ) ) ) { x.spinYaw += dy; x.spinOff = 0; if ( Math.abs( x.spinYaw ) >= 2 * Math.PI ) { x.spinYaw = dy * 0.01 || 0; this.add( 'donut' ); if ( x.evm ) this.add( 'evmdance' ); this.trick( 'donut' ); } }
			else if ( ( x.spinOff = ( x.spinOff || 0 ) + dt ) > 0.5 ) x.spinYaw = 0;
			if ( kmh < 8 || ! x.c0 || Math.hypot( p.x - x.c0.x, p.z - x.c0.z ) > 130 || x.rndYaw * dy < - 0.004 ) { x.rndYaw = 0; x.c0 = { x: p.x, z: p.z }; }
			else { x.rndYaw += dy; if ( ! tight ) this.max( 'round', Math.floor( Math.abs( x.rndYaw ) / ( 2 * Math.PI ) ) ); }

		}
		x.yaw = v.yaw;

		// in the air: rolls about the car's length, flips about its width
		if ( ! on ) {

			if ( ! x.air ) x.air = { roll: 0, pitch: 0, fwd: sp > 3 };
			const q = v.quat, w = v.angVel; // the spin in the car's own axes (a row of the rotation matrix each)
			const ax = ( 1 - 2 * ( q.y * q.y + q.z * q.z ) ) * w.x + 2 * ( q.x * q.y + q.w * q.z ) * w.y + 2 * ( q.x * q.z - q.w * q.y ) * w.z;
			const az = 2 * ( q.x * q.z + q.w * q.y ) * w.x + 2 * ( q.y * q.z - q.w * q.x ) * w.y + ( 1 - 2 * ( q.x * q.x + q.y * q.y ) ) * w.z;
			x.air.pitch += ax * dt; x.air.roll += az * dt; x.airOff = 0;

		} else if ( x.air && ( x.airOff = ( x.airOff || 0 ) + dt ) > 0.1 ) x.air = null; // (the landing is judged in game.update, before this)

		const upY = 1 - 2 * ( v.quat.x * v.quat.x + v.quat.z * v.quat.z );
		if ( upY < - 0.5 && kmh < 8 ) { x.roofT = ( x.roofT || 0 ) + dt; if ( x.roofT > 0.8 && ! x.roofed ) { x.roofed = true; this.add( 'roof' ); } } else { x.roofT = 0; if ( upY > 0.5 ) x.roofed = false; }
		// on the two wheels of one side (wheel order: front left, front right, rear left, rear right)
		const L = W[ 0 ].contact && W[ 2 ].contact, R = W[ 1 ].contact && W[ 3 ].contact;
		if ( on === 2 && ( L || R ) && kmh > 10 && upY > 0.25 && upY < 0.93 ) { x.two = ( x.two || 0 ) + dt; x.twoOff = 0; this.max( 'twowheel', x.two ); } else if ( ( x.twoOff = ( x.twoOff || 0 ) + dt ) > 0.15 ) x.two = 0;

		if ( kmh < 1 && ! hold ) this.add( 'idle', dt / 60 );

		// the run: the stop box, falls off the tower's ramp
		const r = g.run;
		if ( r && r.box && ! r.T.tower ) { if ( r.inBox ) x.boxIn = true; else if ( x.boxIn ) x.boxOut = true; if ( r.dist > 30 ) x.boxOut = true; }
		if ( r && r.T && r.T.tower ) { const f = r.falls || 0; if ( f > ( x.falls || 0 ) ) this.add( 'falls' ); x.falls = f; } else x.falls = 0;

		// the tank
		const cell = g.cell;
		if ( cell ) { if ( cell.dry && ! x.dry ) this.add( 'dry' ); x.dry = cell.dry; if ( cell.lvl < 0.02 ) x.fumes = true; else if ( x.fumes && cell.lvl > 0.5 ) { x.fumes = false; this.add( 'fumes' ); } }
		const dl = c.dirt(); if ( dl >= 0.85 && x.dl < 0.85 && x.dl !== undefined ) this.add( 'filthy' ); x.dl = dl;

		if ( ( this.halfT -= dt ) <= 0 ) { this.half( 0.5 - this.halfT, p, kmh, on ); this.halfT = 0.5; }
		if ( ( this.checkT -= dt ) <= 0 ) { this.checkT = 2; this.slowT -= 2; const slow = this.slowT <= 0; if ( slow ) this.slowT = 60; this.check( slow ); }
		if ( ( this.saveT -= dt ) <= 0 ) { this.saveT = 15; this.save(); }

	}

	// laps round the market's fountain at Nõmme, in a row: at least 40 % of a lap's time sideways, never slower than a walk for long, never further than 34 m
	fountain( dt, p, v, kmh, on ) {

		const x = this.x, dx = p.x - FOUNT[ 0 ], dz = p.z - FOUNT[ 1 ];
		if ( Math.abs( dx ) > 34 || Math.abs( dz ) > 34 ) { x.fl = null; return; }
		const a = Math.atan2( dx, dz ), F = x.fl || ( x.fl = { a, sum: 0, t: 0, side: 0, n: 0, slow: 0 } );
		let d = a - F.a; if ( d > Math.PI ) d -= 2 * Math.PI; else if ( d < - Math.PI ) d += 2 * Math.PI; F.a = a;
		F.slow = kmh < 6 ? F.slow + dt : 0; if ( F.slow > 2 ) { x.fl = null; return; }
		F.sum += d; F.t += dt; if ( on && kmh > 12 && Math.abs( v.slide || 0 ) > 0.15 ) F.side += dt;
		if ( Math.abs( F.sum ) < 2 * Math.PI ) return;
		F.n = F.side > F.t * 0.4 ? F.n + 1 : 0; F.sum = 0; F.t = 0; F.side = 0;
		if ( F.n ) this.max( 'fountlap', F.n );

	}

	// Glehn's memorial, the footbridge (on it or under it) and the market on one day
	nomme( p ) {

		if ( p.x < - 3260 || p.x > - 3040 || p.z < 5240 || p.z > 5440 ) return;
		const n = this.n, d = dayNo(), b = onBridge( p.x, p.z ); if ( n.lennd !== d ) { n.lennd = d; n.lennm = 0; }
		const m = n.lennm | ( near( p, GLEHN[ 0 ], GLEHN[ 1 ], 16 ) ? 1 : 0 ) | ( b[ 0 ] > - 4 && b[ 0 ] < 76 && Math.abs( b[ 1 ] ) < 8 ? 2 : 0 ) | ( inMarket( p.x, p.z ) ? 4 : 0 );
		if ( m === n.lennm ) return;
		n.lennm = m; this.dirty = true; if ( m === 7 ) this.add( 'lenn' );

	}

	// twice a second: where the car is
	half( dt, p, kmh, on ) {

		const { c, x } = this, g = c.game, P = c.places, D = c.district(), now = performance.now() / 1000;
		x.night = night(); x.street = c.street(); x.west = WEST.has( D ); x.stock = c.stock(); x.low = c.lowest();
		x.ule = near( p, P.ulemiste.x, P.ulemiste.z, 1300 );
		const l = c.lane(); x.wrong = ! g.run && !! ( l && l.wrong ) && kmh > 10; x.walk = ! g.run && !! ( l && l.off ) && kmh > 5;
		const gap = this.nearest(), others = c.live ? c.live.others : 0;
		x.conv = gap < 50 && kmh > 15;
		if ( others > 0 ) this.add( 'livehrs', dt / 3600 );
		// the sea
		let sea = false, edge = false;
		if ( kmh > 5 || x.brakeT ) for ( let i = 0; i < 8; i ++ ) { const a = i * Math.PI / 4, s = Math.sin( a ), q = Math.cos( a ); if ( ! sea && c.roads.waterLevel( p.x + s * 45, p.z + q * 45 ) !== null ) sea = true; if ( x.brakeT && kmh < 3 && ! edge && c.roads.waterLevel( p.x + s * 4.5, p.z + q * 4.5 ) !== null ) edge = true; }
		x.sea = sea;
		if ( x.wet && on >= 2 && c.roads.waterLevel( p.x, p.z ) === null ) x.wet = false;
		if ( kmh > 100 ) x.brakeT = now; else if ( x.brakeT && now - x.brakeT > 9 ) x.brakeT = 0;
		if ( edge && kmh < 3 && on ) { x.brakeT = 0; this.add( 'seabrake' ); }
		// places
		if ( on ) {

			const k = Math.floor( ( p.x + 45000 ) / 1000 ) * 100 + Math.floor( ( p.z + 30000 ) / 1000 ); this.put( 'cells', k );
			if ( TALLINN.has( D ) && kmh > 5 ) x.fromTown = true; else if ( D === 'Paldiski' && x.fromTown ) { x.fromTown = false; this.add( 'paldiski' ); }
			this.nomme( p );
			if ( kmh > 5 ) {

				this.visit( 'viru', p, P.viru.x, P.viru.z, 14 ); this.visit( 'toompea', p, P.toompea.x, P.toompea.z, 170 );
				this.visit( 'pakri', p, P.pakri.x, P.pakri.z, 160 ); this.visit( 'fall', p, P.fall.x, P.fall.z, 220 );
				for ( let i = 0; i < SIGNS.length; i ++ ) if ( SIGNS[ i ].t < 2 && near( p, SIGNS[ i ].x, SIGNS[ i ].z, 22 ) ) { if ( now - ( x.signAt || - 99 ) > 20 ) this.add( 'border' ); x.signAt = now; break; }

			}
			if ( kmh < 3 && ! g.run ) {

				x.stopT += dt;
				if ( near( p, P.freedom.x, P.freedom.z, 75 ) ) { if ( x.stopT >= 10 && ! x.free ) { x.free = true; this.add( 'freedom' ); } }
				if ( x.stopT >= 1.5 ) for ( const [ n, mx, mz, mr ] of MALLS ) if ( near( p, mx, mz, mr + 30 ) ) { this.put( 'malls', n ); if ( c.vehicle.spec.id === 'f108' && ! x.f1 ) { x.f1 = true; this.add( 'f1mall' ); } }
				if ( x.stopT >= 1 && ! x.cliffed && P.cliff && near( p, P.cliff.x, P.cliff.z, 1500 ) ) for ( let i = 0; i < 8; i ++ ) { const a = i * Math.PI / 4; if ( c.world.height( p.x + Math.sin( a ) * 8, p.z + Math.cos( a ) * 8 ) < p.y - 7 ) { x.cliffed = true; this.add( 'cliff' ); break; } }

			} else if ( kmh > 25 ) { x.stopT = 0; x.f1 = false; x.cliffed = false; if ( ! near( p, P.freedom.x, P.freedom.z, 250 ) ) x.free = false; }
			if ( c.terrace( p ) && kmh > 2 ) this.add( 'terrace', dt );

		}
		// the Open Air Museum (evm-rules.js): kilometres, farms, the longest go at a horse's pace
		x.evm = inMuseum( p.x, p.z );
		if ( x.evm && on ) {

			if ( kmh > 2 ) this.add( 'evmkm', kmh / 3600 * dt );
			for ( const [ n, fx, fz, r ] of FARMS ) if ( near( p, fx, fz, r ) ) this.put( 'evmfarms', n );
			if ( kmh > 15 ) x.trot = 0; else if ( kmh > 2 ) { x.trot = ( x.trot || 0 ) + kmh / 3.6 * dt; this.max( 'evmslow', x.trot ); }

		} else x.trot = 0;
		// days, the Thursday meet
		const d = dayNo();
		if ( d !== this.n.day ) { this.n.row = d - ( this.n.day || 0 ) === 1 ? ( this.n.row || 0 ) + 1 : 1; this.n.day = d; this.max( 'dayrow', this.n.row ); this.dirty = true; }
		if ( c.career.mult() > 1 && this.n.meet !== d ) { this.n.meet = d; this.add( 'thursday' ); }
		// the insurance score, once it stands on some driving
		const B = c.boonus; if ( B.km() >= 5 ) { this.max( 'bkmax', B.cls ); if ( this.n.bkmin === undefined || B.cls < this.n.bkmin ) { this.n.bkmin = B.cls; this.dirty = true; } }

	}

}
